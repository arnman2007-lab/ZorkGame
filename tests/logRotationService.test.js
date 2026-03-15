'use strict';

/**
 * Tests for logRotationService.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const svc = require('../server/services/logRotationService');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mkTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'logrot-test-'));
}

function writeFile(filePath, content = 'log line\n') {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

function setMtime(filePath, date) {
  fs.utimesSync(filePath, date, date);
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  svc.reset();
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failed++;
  }
}

async function testAsync(name, fn) {
  svc.reset();
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// formatDateForFilename
// ---------------------------------------------------------------------------

console.log('\nformatDateForFilename');

test('formats date correctly', () => {
  const d = new Date(2026, 2, 15, 3, 4, 5); // 2026-03-15 03:04:05
  assert.strictEqual(svc.formatDateForFilename(d), '2026-03-15_03-04-05');
});

test('pads single-digit values', () => {
  const d = new Date(2026, 0, 1, 0, 0, 0);
  assert.strictEqual(svc.formatDateForFilename(d), '2026-01-01_00-00-00');
});

// ---------------------------------------------------------------------------
// shouldRotateBySize
// ---------------------------------------------------------------------------

console.log('\nshouldRotateBySize');

test('returns true when file size >= maxSizeBytes', () => {
  const dir = mkTmpDir();
  const fp = path.join(dir, 'app.log');
  writeFile(fp, 'x'.repeat(200));
  assert.strictEqual(svc.shouldRotateBySize(fp, 100), true);
});

test('returns false when file size < maxSizeBytes', () => {
  const dir = mkTmpDir();
  const fp = path.join(dir, 'app.log');
  writeFile(fp, 'small');
  assert.strictEqual(svc.shouldRotateBySize(fp, 1024 * 1024), false);
});

test('returns false for missing file', () => {
  assert.strictEqual(svc.shouldRotateBySize('/nonexistent/app.log', 1), false);
});

// ---------------------------------------------------------------------------
// shouldRotateByDay
// ---------------------------------------------------------------------------

console.log('\nshouldRotateByDay');

test('returns true when file mtime is a different day', () => {
  const dir = mkTmpDir();
  const fp = path.join(dir, 'app.log');
  writeFile(fp, 'data');
  const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  setMtime(fp, yesterday);
  assert.strictEqual(svc.shouldRotateByDay(fp, new Date()), true);
});

test('returns false when file mtime is today', () => {
  const dir = mkTmpDir();
  const fp = path.join(dir, 'app.log');
  writeFile(fp, 'data');
  // default mtime is now
  assert.strictEqual(svc.shouldRotateByDay(fp, new Date()), false);
});

test('returns false for missing file', () => {
  assert.strictEqual(svc.shouldRotateByDay('/nonexistent/app.log'), false);
});

// ---------------------------------------------------------------------------
// buildArchivePath
// ---------------------------------------------------------------------------

console.log('\nbuildArchivePath');

test('builds archive path with correct name', () => {
  const d = new Date(2026, 2, 15, 2, 0, 0);
  const result = svc.buildArchivePath('/logs', 'app', d);
  assert.ok(result.includes('app-2026-03-15_02-00-00.gz'));
  assert.ok(result.startsWith('/logs'));
});

// ---------------------------------------------------------------------------
// pruneOldArchives
// ---------------------------------------------------------------------------

console.log('\npruneOldArchives');

test('deletes oldest archives beyond keepFiles', () => {
  const dir = mkTmpDir();
  // Create 5 fake archives
  for (let i = 1; i <= 5; i++) {
    const fp = path.join(dir, `app-2026-01-0${i}_00-00-00.gz`);
    writeFile(fp, 'gz');
    const d = new Date(2026, 0, i);
    setMtime(fp, d);
  }
  const result = svc.pruneOldArchives(dir, 'app', 3);
  assert.strictEqual(result.deleted.length, 2);
  assert.strictEqual(result.errors.length, 0);
  // 3 files should remain
  const remaining = fs.readdirSync(dir).filter(f => f.startsWith('app-') && f.endsWith('.gz'));
  assert.strictEqual(remaining.length, 3);
});

test('does not delete anything when under keepFiles limit', () => {
  const dir = mkTmpDir();
  for (let i = 1; i <= 2; i++) {
    writeFile(path.join(dir, `app-2026-01-0${i}_00-00-00.gz`), 'gz');
  }
  const result = svc.pruneOldArchives(dir, 'app', 5);
  assert.strictEqual(result.deleted.length, 0);
});

test('ignores files that do not match prefix', () => {
  const dir = mkTmpDir();
  writeFile(path.join(dir, 'other-2026-01-01_00-00-00.gz'), 'gz');
  writeFile(path.join(dir, 'app-2026-01-01_00-00-00.gz'), 'gz');
  const result = svc.pruneOldArchives(dir, 'app', 0);
  // Only the app- file should be deleted
  assert.strictEqual(result.deleted.length, 1);
  assert.ok(result.deleted[0].includes('app-'));
});

test('returns empty result for non-existent directory', () => {
  const result = svc.pruneOldArchives('/nonexistent/logs', 'app', 5);
  assert.strictEqual(result.deleted.length, 0);
  assert.strictEqual(result.errors.length, 0);
});

// ---------------------------------------------------------------------------
// runRotation (integration — no gzip dependency, test size trigger path)
// ---------------------------------------------------------------------------

console.log('\nrunRotation');

async function runRotationTests() {
  await testAsync('skips file that needs no rotation', async () => {
    const dir = mkTmpDir();
    const fp = path.join(dir, 'app.log');
    writeFile(fp, 'small');
    // Set mtime to today so daily check passes
    setMtime(fp, new Date());

    const cfg = {
      logDir: dir,
      logFiles: ['app.log'],
      maxSizeBytes: 1024 * 1024,
      keepFiles: 5,
      checkIntervalMs: 999999
    };

    const result = await svc.runRotation(cfg);
    assert.strictEqual(result.files.length, 1);
    assert.strictEqual(result.files[0].rotated, false);
    assert.strictEqual(result.files[0].reason, 'no rotation needed');
  });

  await testAsync('reports missing file gracefully', async () => {
    const dir = mkTmpDir();
    const cfg = {
      logDir: dir,
      logFiles: ['missing.log'],
      maxSizeBytes: 1,
      keepFiles: 5,
      checkIntervalMs: 999999
    };

    const result = await svc.runRotation(cfg);
    assert.strictEqual(result.files[0].rotated, false);
    assert.strictEqual(result.files[0].reason, 'file not found');
  });

  await testAsync('updates lastResult after running', async () => {
    const dir = mkTmpDir();
    const cfg = {
      logDir: dir,
      logFiles: ['noexist.log'],
      maxSizeBytes: 1,
      keepFiles: 5,
      checkIntervalMs: 999999
    };
    await svc.runRotation(cfg);
    const last = svc.getLastResult();
    assert.ok(last !== null);
    assert.ok(last.timestamp);
    assert.ok(Array.isArray(last.files));
  });
}

// ---------------------------------------------------------------------------
// start / stop / isRunning
// ---------------------------------------------------------------------------

console.log('\nstart / stop / isRunning');

test('isRunning returns false before start', () => {
  assert.strictEqual(svc.isRunning(), false);
});

test('isRunning returns true after start', () => {
  svc.start({ checkIntervalMs: 999999, logFiles: [] });
  assert.strictEqual(svc.isRunning(), true);
  svc.stop();
});

test('isRunning returns false after stop', () => {
  svc.start({ checkIntervalMs: 999999, logFiles: [] });
  svc.stop();
  assert.strictEqual(svc.isRunning(), false);
});

test('second start call is a no-op (does not throw)', () => {
  svc.start({ checkIntervalMs: 999999, logFiles: [] });
  svc.start({ checkIntervalMs: 999999, logFiles: [] });
  assert.strictEqual(svc.isRunning(), true);
  svc.stop();
});

test('getConfig returns null before start', () => {
  assert.strictEqual(svc.getConfig(), null);
});

test('getConfig returns config after start', () => {
  svc.start({ maxSizeBytes: 5000, keepFiles: 7, checkIntervalMs: 999999, logFiles: ['x.log'] });
  const cfg = svc.getConfig();
  assert.strictEqual(cfg.maxSizeBytes, 5000);
  assert.strictEqual(cfg.keepFiles, 7);
  assert.deepStrictEqual(cfg.logFiles, ['x.log']);
  svc.stop();
});

test('getLastResult returns null before any rotation', () => {
  assert.strictEqual(svc.getLastResult(), null);
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

console.log('\nConstants');

test('DEFAULT_MAX_SIZE_BYTES is 10 MB', () => {
  assert.strictEqual(svc.DEFAULT_MAX_SIZE_BYTES, 10 * 1024 * 1024);
});

test('DEFAULT_KEEP_FILES is 14', () => {
  assert.strictEqual(svc.DEFAULT_KEEP_FILES, 14);
});

test('DEFAULT_CHECK_INTERVAL_MS is 1 hour', () => {
  assert.strictEqual(svc.DEFAULT_CHECK_INTERVAL_MS, 60 * 60 * 1000);
});

// ---------------------------------------------------------------------------
// logrotate.conf existence
// ---------------------------------------------------------------------------

console.log('\nlogrotate.conf');

test('config/logrotate.conf exists', () => {
  const confPath = path.join(process.cwd(), 'config', 'logrotate.conf');
  assert.ok(fs.existsSync(confPath), 'config/logrotate.conf not found');
});

test('logrotate.conf contains daily directive', () => {
  const confPath = path.join(process.cwd(), 'config', 'logrotate.conf');
  const content = fs.readFileSync(confPath, 'utf8');
  assert.ok(content.includes('daily'), 'Missing daily directive');
});

test('logrotate.conf contains compress directive', () => {
  const confPath = path.join(process.cwd(), 'config', 'logrotate.conf');
  const content = fs.readFileSync(confPath, 'utf8');
  assert.ok(content.includes('compress'), 'Missing compress directive');
});

test('logrotate.conf contains copytruncate directive', () => {
  const confPath = path.join(process.cwd(), 'config', 'logrotate.conf');
  const content = fs.readFileSync(confPath, 'utf8');
  assert.ok(content.includes('copytruncate'), 'Missing copytruncate directive');
});

test('logrotate.conf references pm2 log files', () => {
  const confPath = path.join(process.cwd(), 'config', 'logrotate.conf');
  const content = fs.readFileSync(confPath, 'utf8');
  assert.ok(content.includes('pm2-out.log') || content.includes('pm2'), 'Missing PM2 log reference');
});

// ---------------------------------------------------------------------------
// Run async tests, then report
// ---------------------------------------------------------------------------

runRotationTests().then(() => {
  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
