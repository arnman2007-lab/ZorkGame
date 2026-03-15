/**
 * Database Backup Scheduler Service
 *
 * Automates daily MySQL database backups. Uses setTimeout to schedule
 * backups at a configured time each day and spawns mysqldump for execution.
 * Supports backup file rotation (keep last N days).
 *
 * Usage:
 *   const scheduler = require('./backupSchedulerService');
 *   scheduler.start({ hour: 2, minute: 0, backupDir: '/var/backups/db', keepDays: 7 });
 *   // ... later
 *   scheduler.stop();
 */

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const DEFAULT_HOUR = 2;        // 2 AM
const DEFAULT_MINUTE = 0;
const DEFAULT_KEEP_DAYS = 7;
const DEFAULT_BACKUP_DIR = path.join(process.cwd(), 'backups');
const BACKUP_FILENAME_PREFIX = 'db-backup-';
const BACKUP_FILENAME_EXT = '.sql.gz';

let _timer = null;
let _running = false;
let _lastResult = null;
let _config = null;

/**
 * Format a Date as YYYY-MM-DD_HH-MM-SS for use in filenames.
 * @param {Date} date
 * @returns {string}
 */
function formatDateForFilename(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_` +
    `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

/**
 * Calculate milliseconds until the next occurrence of hour:minute.
 * Always returns a positive value (at least 1 ms in the future).
 *
 * @param {number} hour   - 0-23
 * @param {number} minute - 0-59
 * @param {Date} [now]    - Override current time (for testing)
 * @returns {number} milliseconds until next scheduled time
 */
function msUntilNext(hour, minute, now = new Date()) {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);

  if (next <= now) {
    // Already past today's scheduled time — aim for tomorrow
    next.setDate(next.getDate() + 1);
  }

  return next.getTime() - now.getTime();
}

/**
 * Compute the next backup Date given hour/minute.
 *
 * @param {number} hour
 * @param {number} minute
 * @param {Date} [now]
 * @returns {Date}
 */
function getNextBackupTime(hour, minute, now = new Date()) {
  return new Date(now.getTime() + msUntilNext(hour, minute, now));
}

/**
 * Build the mysqldump command arguments from database config.
 *
 * @param {Object} dbConfig
 * @param {string} dbConfig.host
 * @param {string} dbConfig.user
 * @param {string} [dbConfig.password]
 * @param {string} dbConfig.name
 * @param {string} outputPath - File to write (will be piped through gzip)
 * @returns {{ cmd: string, args: string[], env: Object }}
 */
function buildDumpCommand(dbConfig, outputPath) {
  const args = [
    `--host=${dbConfig.host}`,
    `--user=${dbConfig.user}`,
    '--single-transaction',
    '--routines',
    '--triggers',
    dbConfig.name
  ];

  // Pass password via MYSQL_PWD env var to avoid shell exposure
  const env = Object.assign({}, process.env);
  if (dbConfig.password) {
    env.MYSQL_PWD = dbConfig.password;
  }

  return { cmd: 'mysqldump', args, env, outputPath };
}

/**
 * Execute a backup: runs mysqldump and pipes output through gzip to outputPath.
 * Returns a Promise resolving to { success, filePath, error }.
 *
 * @param {Object} dbConfig
 * @param {string} outputPath
 * @returns {Promise<{ success: boolean, filePath?: string, error?: string }>}
 */
function executeBackup(dbConfig, outputPath) {
  return new Promise((resolve) => {
    const { cmd, args, env } = buildDumpCommand(dbConfig, outputPath);

    let dumpProcess;
    let gzipProcess;

    try {
      // Ensure output directory exists
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });

      const outFile = fs.createWriteStream(outputPath);

      dumpProcess = spawn(cmd, args, { env });
      gzipProcess = spawn('gzip', ['-c'], { stdio: ['pipe', 'pipe', 'pipe'] });

      // Pipe: mysqldump -> gzip -> file
      dumpProcess.stdout.pipe(gzipProcess.stdin);
      gzipProcess.stdout.pipe(outFile);

      let dumpError = '';
      let gzipError = '';

      dumpProcess.stderr.on('data', chunk => { dumpError += chunk.toString(); });
      gzipProcess.stderr.on('data', chunk => { gzipError += chunk.toString(); });

      dumpProcess.on('error', err => {
        resolve({ success: false, error: `mysqldump spawn error: ${err.message}` });
      });

      gzipProcess.on('close', code => {
        if (code !== 0) {
          resolve({ success: false, error: `gzip exited with code ${code}: ${gzipError}` });
          return;
        }
        dumpProcess.on('close', dumpCode => {
          if (dumpCode !== 0) {
            resolve({ success: false, error: `mysqldump exited with code ${dumpCode}: ${dumpError}` });
          } else {
            resolve({ success: true, filePath: outputPath });
          }
        });
      });

      outFile.on('error', err => {
        resolve({ success: false, error: `File write error: ${err.message}` });
      });
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
}

/**
 * Delete backup files older than keepDays in backupDir.
 *
 * @param {string} backupDir
 * @param {number} keepDays
 * @returns {{ deleted: string[], errors: string[] }}
 */
function rotateOldBackups(backupDir, keepDays) {
  const deleted = [];
  const errors = [];

  if (!fs.existsSync(backupDir)) {
    return { deleted, errors };
  }

  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  let files;

  try {
    files = fs.readdirSync(backupDir);
  } catch (err) {
    errors.push(`Could not read backup directory: ${err.message}`);
    return { deleted, errors };
  }

  for (const file of files) {
    if (!file.startsWith(BACKUP_FILENAME_PREFIX)) continue;

    const filePath = path.join(backupDir, file);
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(filePath);
        deleted.push(filePath);
      }
    } catch (err) {
      errors.push(`Could not delete ${filePath}: ${err.message}`);
    }
  }

  return { deleted, errors };
}

/**
 * Run a single backup cycle: execute dump + rotate old files.
 * Updates _lastResult.
 *
 * @param {Object} cfg - Same shape as start() config
 * @returns {Promise<{ success: boolean, filePath?: string, error?: string, rotated: string[] }>}
 */
async function runBackup(cfg) {
  const now = new Date();
  const filename = `${BACKUP_FILENAME_PREFIX}${formatDateForFilename(now)}${BACKUP_FILENAME_EXT}`;
  const outputPath = path.join(cfg.backupDir, filename);

  const result = await executeBackup(cfg.db, outputPath);
  const rotation = rotateOldBackups(cfg.backupDir, cfg.keepDays);

  _lastResult = {
    timestamp: now.toISOString(),
    success: result.success,
    filePath: result.filePath || null,
    error: result.error || null,
    rotated: rotation.deleted
  };

  return Object.assign({}, _lastResult);
}

/**
 * Schedule the next backup. Reschedules itself after each run.
 * @param {Object} cfg
 */
function _scheduleNext(cfg) {
  if (!_running) return;

  const delay = msUntilNext(cfg.hour, cfg.minute);

  _timer = setTimeout(async () => {
    if (!_running) return;
    await runBackup(cfg);
    _scheduleNext(cfg);
  }, delay);
}

/**
 * Start the daily backup scheduler.
 *
 * @param {Object} options
 * @param {Object} options.db           - Database connection config { host, user, password, name }
 * @param {number} [options.hour=2]     - Hour to run backup (0-23, local time)
 * @param {number} [options.minute=0]   - Minute to run backup (0-59)
 * @param {string} [options.backupDir]  - Directory to store backups
 * @param {number} [options.keepDays=7] - Number of days to retain backups
 */
function start(options = {}) {
  if (_running) return;

  _config = {
    db: options.db || {},
    hour: typeof options.hour === 'number' ? options.hour : DEFAULT_HOUR,
    minute: typeof options.minute === 'number' ? options.minute : DEFAULT_MINUTE,
    backupDir: options.backupDir || DEFAULT_BACKUP_DIR,
    keepDays: typeof options.keepDays === 'number' ? options.keepDays : DEFAULT_KEEP_DAYS
  };

  _running = true;
  _scheduleNext(_config);
}

/**
 * Stop the scheduler.
 */
function stop() {
  _running = false;
  if (_timer) {
    clearTimeout(_timer);
    _timer = null;
  }
}

/**
 * Check if the scheduler is running.
 * @returns {boolean}
 */
function isRunning() {
  return _running;
}

/**
 * Get the result of the last backup run (null if never run).
 * @returns {Object|null}
 */
function getLastResult() {
  return _lastResult;
}

/**
 * Get the current scheduler config (null if not started).
 * @returns {Object|null}
 */
function getConfig() {
  return _config;
}

/**
 * Reset internal state (for testing).
 */
function reset() {
  stop();
  _lastResult = null;
  _config = null;
}

module.exports = {
  BACKUP_FILENAME_PREFIX,
  BACKUP_FILENAME_EXT,
  DEFAULT_HOUR,
  DEFAULT_MINUTE,
  DEFAULT_KEEP_DAYS,

  formatDateForFilename,
  msUntilNext,
  getNextBackupTime,
  buildDumpCommand,
  executeBackup,
  rotateOldBackups,
  runBackup,
  start,
  stop,
  isRunning,
  getLastResult,
  getConfig,
  reset
};
