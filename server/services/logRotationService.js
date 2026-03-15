/**
 * Log Rotation Service
 *
 * Manages application log file rotation: size-based and daily triggers,
 * compression of rotated files, and retention of the last N rotated logs.
 *
 * Usage:
 *   const logRotation = require('./services/logRotationService');
 *   logRotation.start({ logDir: 'logs', maxSizeBytes: 10 * 1024 * 1024, keepFiles: 14 });
 *   // ... later
 *   logRotation.stop();
 */

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const LOG_FILENAME_PREFIX = 'app-';
const LOG_FILENAME_EXT = '.log';
const ROTATED_EXT = '.log.gz';

const DEFAULT_LOG_DIR = path.join(process.cwd(), 'logs');
const DEFAULT_MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const DEFAULT_KEEP_FILES = 14;                    // 14 rotated archives
const DEFAULT_CHECK_INTERVAL_MS = 60 * 60 * 1000; // check every hour

let _timer = null;
let _running = false;
let _config = null;
let _lastResult = null;

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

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
 * Return true if the file at filePath meets the size threshold.
 * @param {string} filePath
 * @param {number} maxSizeBytes
 * @returns {boolean}
 */
function shouldRotateBySize(filePath, maxSizeBytes) {
  try {
    const stat = fs.statSync(filePath);
    return stat.size >= maxSizeBytes;
  } catch (_) {
    return false;
  }
}

/**
 * Return true if the file was last modified on a different calendar day than `now`.
 * @param {string} filePath
 * @param {Date} [now]
 * @returns {boolean}
 */
function shouldRotateByDay(filePath, now = new Date()) {
  try {
    const stat = fs.statSync(filePath);
    const mtime = stat.mtime;
    return mtime.toDateString() !== now.toDateString();
  } catch (_) {
    return false;
  }
}

/**
 * Build the archive filename for a rotated log.
 * @param {string} logDir
 * @param {string} baseName  - e.g. "app-error"
 * @param {Date}   date
 * @returns {string}
 */
function buildArchivePath(logDir, baseName, date) {
  return path.join(logDir, `${baseName}-${formatDateForFilename(date)}.gz`);
}

// ---------------------------------------------------------------------------
// Filesystem operations
// ---------------------------------------------------------------------------

/**
 * Compress `sourcePath` to `destPath` using gzip, then delete the source.
 * Returns a Promise resolving to { success, destPath, error }.
 *
 * @param {string} sourcePath
 * @param {string} destPath
 * @returns {Promise<{ success: boolean, destPath?: string, error?: string }>}
 */
function compressLog(sourcePath, destPath) {
  return new Promise((resolve) => {
    try {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const inStream = fs.createReadStream(sourcePath);
      const outStream = fs.createWriteStream(destPath);
      const gzip = spawn('gzip', ['-c'], { stdio: ['pipe', 'pipe', 'pipe'] });

      inStream.pipe(gzip.stdin);
      gzip.stdout.pipe(outStream);

      let gzipError = '';
      gzip.stderr.on('data', chunk => { gzipError += chunk.toString(); });

      gzip.on('error', err => {
        resolve({ success: false, error: `gzip spawn error: ${err.message}` });
      });

      gzip.on('close', code => {
        if (code !== 0) {
          resolve({ success: false, error: `gzip exited with code ${code}: ${gzipError}` });
          return;
        }
        try {
          fs.unlinkSync(sourcePath);
          resolve({ success: true, destPath });
        } catch (err) {
          resolve({ success: false, error: `Could not remove source: ${err.message}` });
        }
      });

      outStream.on('error', err => {
        resolve({ success: false, error: `Write error: ${err.message}` });
      });
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
}

/**
 * Delete oldest rotated archives beyond keepFiles count.
 * Archives must match the prefix pattern baseName + '-*.gz'.
 *
 * @param {string} logDir
 * @param {string} baseName
 * @param {number} keepFiles
 * @returns {{ deleted: string[], errors: string[] }}
 */
function pruneOldArchives(logDir, baseName, keepFiles) {
  const deleted = [];
  const errors = [];

  if (!fs.existsSync(logDir)) return { deleted, errors };

  let files;
  try {
    files = fs.readdirSync(logDir);
  } catch (err) {
    errors.push(`Could not read log directory: ${err.message}`);
    return { deleted, errors };
  }

  const prefix = `${baseName}-`;
  const archives = files
    .filter(f => f.startsWith(prefix) && f.endsWith('.gz'))
    .map(f => {
      const fp = path.join(logDir, f);
      try {
        return { name: f, mtime: fs.statSync(fp).mtimeMs, path: fp };
      } catch (_) {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.mtime - b.mtime); // oldest first

  const toDelete = archives.slice(0, Math.max(0, archives.length - keepFiles));
  for (const entry of toDelete) {
    try {
      fs.unlinkSync(entry.path);
      deleted.push(entry.path);
    } catch (err) {
      errors.push(`Could not delete ${entry.path}: ${err.message}`);
    }
  }

  return { deleted, errors };
}

// ---------------------------------------------------------------------------
// Rotation orchestration
// ---------------------------------------------------------------------------

/**
 * Rotate a single log file: copy it to an archive, truncate the original,
 * compress the archive, then prune old archives.
 *
 * @param {string} logFilePath  - Active log file path
 * @param {Object} cfg          - Same shape as start() config
 * @returns {Promise<{ rotated: boolean, archivePath?: string, pruned: string[], error?: string }>}
 */
async function rotateFile(logFilePath, cfg) {
  const now = new Date();
  const baseName = path.basename(logFilePath, LOG_FILENAME_EXT);
  const archivePath = buildArchivePath(cfg.logDir, baseName, now);

  // Copy active log to a temp file, then truncate the original
  const tmpPath = logFilePath + '.rotating';
  try {
    fs.copyFileSync(logFilePath, tmpPath);
    fs.truncateSync(logFilePath, 0);
  } catch (err) {
    return { rotated: false, pruned: [], error: `Could not stage rotation: ${err.message}` };
  }

  const compressed = await compressLog(tmpPath, archivePath);
  if (!compressed.success) {
    // Restore original content on failure
    try { fs.copyFileSync(tmpPath, logFilePath); } catch (_) {}
    try { fs.unlinkSync(tmpPath); } catch (_) {}
    return { rotated: false, pruned: [], error: compressed.error };
  }

  const prune = pruneOldArchives(cfg.logDir, baseName, cfg.keepFiles);
  return { rotated: true, archivePath, pruned: prune.deleted };
}

/**
 * Check all watched log files and rotate those that meet criteria.
 *
 * @param {Object} cfg
 * @returns {Promise<{ files: Array }>}
 */
async function runRotation(cfg) {
  const results = [];

  for (const logFile of cfg.logFiles) {
    const filePath = path.isAbsolute(logFile) ? logFile : path.join(cfg.logDir, logFile);

    if (!fs.existsSync(filePath)) {
      results.push({ file: filePath, rotated: false, reason: 'file not found' });
      continue;
    }

    const needsSize = shouldRotateBySize(filePath, cfg.maxSizeBytes);
    const needsDay  = shouldRotateByDay(filePath);

    if (!needsSize && !needsDay) {
      results.push({ file: filePath, rotated: false, reason: 'no rotation needed' });
      continue;
    }

    const reason = needsSize ? 'size' : 'daily';
    const result = await rotateFile(filePath, cfg);
    results.push(Object.assign({ file: filePath, reason }, result));
  }

  _lastResult = { timestamp: new Date().toISOString(), files: results };
  return { files: results };
}

// ---------------------------------------------------------------------------
// Scheduler
// ---------------------------------------------------------------------------

function _scheduleNext(cfg) {
  if (!_running) return;
  _timer = setTimeout(async () => {
    if (!_running) return;
    await runRotation(cfg);
    _scheduleNext(cfg);
  }, cfg.checkIntervalMs);
}

/**
 * Start the log rotation scheduler.
 *
 * @param {Object} options
 * @param {string}   [options.logDir]              - Directory containing log files
 * @param {string[]} [options.logFiles]            - Log file names (relative to logDir or absolute)
 * @param {number}   [options.maxSizeBytes]        - Rotate when file exceeds this size
 * @param {number}   [options.keepFiles=14]        - Number of rotated archives to keep per log
 * @param {number}   [options.checkIntervalMs]     - How often to check (ms)
 */
function start(options = {}) {
  if (_running) return;

  _config = {
    logDir:          options.logDir || DEFAULT_LOG_DIR,
    logFiles:        options.logFiles || ['app.log', 'error.log'],
    maxSizeBytes:    typeof options.maxSizeBytes === 'number' ? options.maxSizeBytes : DEFAULT_MAX_SIZE_BYTES,
    keepFiles:       typeof options.keepFiles === 'number' ? options.keepFiles : DEFAULT_KEEP_FILES,
    checkIntervalMs: typeof options.checkIntervalMs === 'number' ? options.checkIntervalMs : DEFAULT_CHECK_INTERVAL_MS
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

/** @returns {boolean} */
function isRunning() { return _running; }

/** @returns {Object|null} */
function getConfig() { return _config; }

/** @returns {Object|null} */
function getLastResult() { return _lastResult; }

/**
 * Reset internal state (for testing).
 */
function reset() {
  stop();
  _config = null;
  _lastResult = null;
}

module.exports = {
  LOG_FILENAME_PREFIX,
  LOG_FILENAME_EXT,
  ROTATED_EXT,
  DEFAULT_MAX_SIZE_BYTES,
  DEFAULT_KEEP_FILES,
  DEFAULT_CHECK_INTERVAL_MS,

  formatDateForFilename,
  shouldRotateBySize,
  shouldRotateByDay,
  buildArchivePath,
  compressLog,
  pruneOldArchives,
  rotateFile,
  runRotation,
  start,
  stop,
  isRunning,
  getConfig,
  getLastResult,
  reset
};
