/**
 * Tests for backupSchedulerService
 * Tests scheduling logic, filename formatting, rotation, and command building
 * without spawning real processes or touching the filesystem.
 */

const os = require('os');
const path = require('path');
const fs = require('fs');

const scheduler = require('../server/services/backupSchedulerService');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${description}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function asyncTest(description, fn) {
  try {
    await fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${description}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertApprox(actual, expected, tolerance, message) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(message || `Expected ~${expected} (±${tolerance}), got ${actual}`);
  }
}

// ── formatDateForFilename ─────────────────────────────────────────────────────

console.log('\nformatDateForFilename tests');

test('formats date with zero-padded parts', () => {
  const d = new Date(2025, 0, 5, 2, 3, 9); // Jan 5 2025 02:03:09
  const result = scheduler.formatDateForFilename(d);
  assertEqual(result, '2025-01-05_02-03-09');
});

test('formats date with double-digit parts', () => {
  const d = new Date(2025, 11, 31, 23, 59, 59); // Dec 31 2025 23:59:59
  const result = scheduler.formatDateForFilename(d);
  assertEqual(result, '2025-12-31_23-59-59');
});

// ── msUntilNext ───────────────────────────────────────────────────────────────

console.log('\nmsUntilNext tests');

test('returns positive ms when target is later today', () => {
  const now = new Date(2025, 0, 15, 1, 0, 0); // 01:00:00
  const ms = scheduler.msUntilNext(2, 0, now);   // target: 02:00
  assertApprox(ms, 60 * 60 * 1000, 1000, 'Should be ~1 hour');
});

test('returns ms for tomorrow when target already passed today', () => {
  const now = new Date(2025, 0, 15, 3, 0, 0); // 03:00:00
  const ms = scheduler.msUntilNext(2, 0, now);   // target: 02:00 (already passed)
  // Should be ~23 hours until 02:00 tomorrow
  const expected = 23 * 60 * 60 * 1000;
  assertApprox(ms, expected, 60 * 1000, 'Should be ~23 hours');
});

test('returns positive ms even when exactly at target time', () => {
  const now = new Date(2025, 0, 15, 2, 0, 0, 0); // exactly 02:00:00.000
  const ms = scheduler.msUntilNext(2, 0, now);
  // Because now <= next (equal), it should schedule for tomorrow
  assert(ms > 0, 'Should be positive ms');
  assert(ms > 23 * 60 * 60 * 1000 - 1000, 'Should be close to 24 hours');
});

test('handles minute offset correctly', () => {
  const now = new Date(2025, 0, 15, 1, 30, 0); // 01:30:00
  const ms = scheduler.msUntilNext(2, 15, now);   // target: 02:15
  assertApprox(ms, 45 * 60 * 1000, 1000, 'Should be ~45 minutes');
});

// ── getNextBackupTime ─────────────────────────────────────────────────────────

console.log('\ngetNextBackupTime tests');

test('returns a Date in the future', () => {
  const now = new Date(2025, 0, 15, 1, 0, 0);
  const next = scheduler.getNextBackupTime(2, 0, now);
  assert(next instanceof Date, 'Should be a Date');
  assert(next > now, 'Should be in the future');
});

test('returns correct time for today when target is ahead', () => {
  const now = new Date(2025, 0, 15, 1, 0, 0); // 01:00
  const next = scheduler.getNextBackupTime(2, 0, now); // target 02:00
  assertEqual(next.getHours(), 2, 'Hours should be 2');
  assertEqual(next.getMinutes(), 0, 'Minutes should be 0');
});

// ── buildDumpCommand ──────────────────────────────────────────────────────────

console.log('\nbuildDumpCommand tests');

test('builds correct mysqldump command', () => {
  const dbConfig = { host: 'localhost', user: 'zork', password: 'secret', name: 'zorkdb' };
  const { cmd, args, env } = scheduler.buildDumpCommand(dbConfig, '/tmp/backup.sql.gz');

  assertEqual(cmd, 'mysqldump');
  assert(args.includes('--host=localhost'), 'Should include host');
  assert(args.includes('--user=zork'), 'Should include user');
  assert(args.includes('--single-transaction'), 'Should include single-transaction flag');
  assert(args.includes('zorkdb'), 'Should include database name');
  assertEqual(env.MYSQL_PWD, 'secret', 'Password should be in env');
});

test('omits MYSQL_PWD when no password provided', () => {
  const dbConfig = { host: 'localhost', user: 'zork', name: 'zorkdb' };
  const { env } = scheduler.buildDumpCommand(dbConfig, '/tmp/backup.sql.gz');
  assert(!env.MYSQL_PWD, 'MYSQL_PWD should not be set when no password');
});

test('includes --routines and --triggers flags', () => {
  const dbConfig = { host: 'localhost', user: 'u', name: 'db' };
  const { args } = scheduler.buildDumpCommand(dbConfig, '/tmp/x.sql.gz');
  assert(args.includes('--routines'), 'Should include --routines');
  assert(args.includes('--triggers'), 'Should include --triggers');
});

// ── rotateOldBackups ──────────────────────────────────────────────────────────

console.log('\nrotateOldBackups tests');

test('returns empty deleted when directory does not exist', () => {
  const result = scheduler.rotateOldBackups('/nonexistent/path/xyz', 7);
  assert(Array.isArray(result.deleted), 'deleted should be array');
  assertEqual(result.deleted.length, 0, 'Should have no deleted files');
});

test('deletes old backup files beyond keepDays', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-test-'));

  try {
    // Create an old backup file (modified time 10 days ago)
    const oldFile = path.join(tmpDir, `${scheduler.BACKUP_FILENAME_PREFIX}2024-01-01_00-00-00${scheduler.BACKUP_FILENAME_EXT}`);
    fs.writeFileSync(oldFile, 'old data');
    // Set mtime to 10 days ago
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    fs.utimesSync(oldFile, tenDaysAgo, tenDaysAgo);

    // Create a recent backup file
    const newFile = path.join(tmpDir, `${scheduler.BACKUP_FILENAME_PREFIX}2025-01-01_00-00-00${scheduler.BACKUP_FILENAME_EXT}`);
    fs.writeFileSync(newFile, 'new data');
    // mtime defaults to now — keep it

    const result = scheduler.rotateOldBackups(tmpDir, 7);

    assert(result.deleted.includes(oldFile), 'Old file should be deleted');
    assert(!result.deleted.includes(newFile), 'New file should be kept');
    assert(!fs.existsSync(oldFile), 'Old file should be gone from disk');
    assert(fs.existsSync(newFile), 'New file should still exist on disk');
  } finally {
    // cleanup
    try { fs.rmSync(tmpDir, { recursive: true }); } catch (_) {}
  }
});

test('does not delete non-backup files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-test-'));

  try {
    const unrelatedFile = path.join(tmpDir, 'unrelated.log');
    fs.writeFileSync(unrelatedFile, 'log data');
    // Set mtime to 30 days ago
    const old = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    fs.utimesSync(unrelatedFile, old, old);

    const result = scheduler.rotateOldBackups(tmpDir, 7);
    assert(!result.deleted.includes(unrelatedFile), 'Non-backup files should not be deleted');
    assert(fs.existsSync(unrelatedFile), 'Unrelated file should still exist');
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true }); } catch (_) {}
  }
});

// ── start / stop / isRunning ──────────────────────────────────────────────────

console.log('\nscheduler lifecycle tests');

test('isRunning returns false before start', () => {
  scheduler.reset();
  assert(!scheduler.isRunning(), 'Should not be running before start');
});

test('isRunning returns true after start', () => {
  scheduler.reset();
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' }, hour: 2, minute: 0 });
  assert(scheduler.isRunning(), 'Should be running after start');
  scheduler.stop();
});

test('isRunning returns false after stop', () => {
  scheduler.reset();
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' }, hour: 2, minute: 0 });
  scheduler.stop();
  assert(!scheduler.isRunning(), 'Should not be running after stop');
});

test('start is idempotent (double-start does not throw)', () => {
  scheduler.reset();
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' } });
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' } }); // second call ignored
  assert(scheduler.isRunning());
  scheduler.stop();
});

test('getConfig reflects options after start', () => {
  scheduler.reset();
  scheduler.start({
    db: { host: 'db.example.com', user: 'admin', name: 'game' },
    hour: 3,
    minute: 30,
    backupDir: '/var/backups',
    keepDays: 14
  });

  const cfg = scheduler.getConfig();
  assertEqual(cfg.hour, 3);
  assertEqual(cfg.minute, 30);
  assertEqual(cfg.backupDir, '/var/backups');
  assertEqual(cfg.keepDays, 14);
  scheduler.stop();
});

test('getConfig uses defaults when options omitted', () => {
  scheduler.reset();
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' } });

  const cfg = scheduler.getConfig();
  assertEqual(cfg.hour, scheduler.DEFAULT_HOUR);
  assertEqual(cfg.minute, scheduler.DEFAULT_MINUTE);
  assertEqual(cfg.keepDays, scheduler.DEFAULT_KEEP_DAYS);
  scheduler.stop();
});

test('getLastResult is null before any backup runs', () => {
  scheduler.reset();
  assert(scheduler.getLastResult() === null, 'lastResult should be null initially');
});

test('reset clears running state and config', () => {
  scheduler.start({ db: { host: 'localhost', user: 'u', name: 'db' } });
  scheduler.reset();
  assert(!scheduler.isRunning(), 'Should not be running after reset');
  assert(scheduler.getConfig() === null, 'Config should be null after reset');
  assert(scheduler.getLastResult() === null, 'LastResult should be null after reset');
});

// ── constants ─────────────────────────────────────────────────────────────────

console.log('\nconstants tests');

test('BACKUP_FILENAME_PREFIX is a non-empty string', () => {
  assert(typeof scheduler.BACKUP_FILENAME_PREFIX === 'string' && scheduler.BACKUP_FILENAME_PREFIX.length > 0);
});

test('BACKUP_FILENAME_EXT starts with a dot', () => {
  assert(scheduler.BACKUP_FILENAME_EXT.startsWith('.'));
});

test('DEFAULT_HOUR is between 0 and 23', () => {
  assert(scheduler.DEFAULT_HOUR >= 0 && scheduler.DEFAULT_HOUR <= 23);
});

test('DEFAULT_KEEP_DAYS is a positive integer', () => {
  assert(Number.isInteger(scheduler.DEFAULT_KEEP_DAYS) && scheduler.DEFAULT_KEEP_DAYS > 0);
});

// ── summary ───────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}

console.log('\nAll backup scheduler tests passed.');
