/**
 * Tests for serverMonitorService
 */

const assert = require('assert');
const monitor = require('../server/services/serverMonitorService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// getUptimeSeconds
// ---------------------------------------------------------------------------
console.log('\ngetUptimeSeconds');

test('returns 0 when start and now are equal', () => {
  const t = new Date(2026, 0, 1, 12, 0, 0);
  assert.strictEqual(monitor.getUptimeSeconds(t, t), 0);
});

test('returns correct seconds between two dates', () => {
  const start = new Date(2026, 0, 1, 12, 0, 0);
  const now   = new Date(2026, 0, 1, 12, 1, 45); // 105 seconds later
  assert.strictEqual(monitor.getUptimeSeconds(start, now), 105);
});

// ---------------------------------------------------------------------------
// getProcessUptime
// ---------------------------------------------------------------------------
console.log('\ngetProcessUptime');

test('uses injected uptimeFn', () => {
  const result = monitor.getProcessUptime(() => 42.9);
  assert.strictEqual(result, 42);
});

test('returns integer (floor)', () => {
  const result = monitor.getProcessUptime(() => 1000.7);
  assert.strictEqual(result, 1000);
});

// ---------------------------------------------------------------------------
// getCpuPercent
// ---------------------------------------------------------------------------
console.log('\ngetCpuPercent');

test('returns 0 when load avg is 0', () => {
  const cpusFn = () => [{}, {}, {}, {}]; // 4 CPUs
  const loadavgFn = () => [0, 0, 0];
  assert.strictEqual(monitor.getCpuPercent(cpusFn, loadavgFn), 0);
});

test('returns 25 when 1 of 4 CPUs fully loaded', () => {
  const cpusFn = () => [{}, {}, {}, {}];
  const loadavgFn = () => [1, 0, 0];
  assert.strictEqual(monitor.getCpuPercent(cpusFn, loadavgFn), 25);
});

test('returns 100 when all 4 CPUs fully loaded', () => {
  const cpusFn = () => [{}, {}, {}, {}];
  const loadavgFn = () => [4, 0, 0];
  assert.strictEqual(monitor.getCpuPercent(cpusFn, loadavgFn), 100);
});

test('handles single CPU', () => {
  const cpusFn = () => [{}];
  const loadavgFn = () => [0.5, 0, 0];
  assert.strictEqual(monitor.getCpuPercent(cpusFn, loadavgFn), 50);
});

// ---------------------------------------------------------------------------
// getMemoryMetrics
// ---------------------------------------------------------------------------
console.log('\ngetMemoryMetrics');

test('correctly calculates usedBytes', () => {
  const result = monitor.getMemoryMetrics(() => 1000, () => 400);
  assert.strictEqual(result.usedBytes, 600);
});

test('correctly calculates usedPercent', () => {
  const result = monitor.getMemoryMetrics(() => 1000, () => 250);
  assert.strictEqual(result.usedPercent, 75);
});

test('returns totalBytes and freeBytes', () => {
  const result = monitor.getMemoryMetrics(() => 8192, () => 2048);
  assert.strictEqual(result.totalBytes, 8192);
  assert.strictEqual(result.freeBytes, 2048);
});

test('handles 0 total memory gracefully', () => {
  const result = monitor.getMemoryMetrics(() => 0, () => 0);
  assert.strictEqual(result.usedPercent, 0);
});

// ---------------------------------------------------------------------------
// getProcessMemory
// ---------------------------------------------------------------------------
console.log('\ngetProcessMemory');

test('extracts heapUsed, heapTotal, rss', () => {
  const memUsageFn = () => ({ heapUsed: 100, heapTotal: 200, rss: 300, external: 50 });
  const result = monitor.getProcessMemory(memUsageFn);
  assert.strictEqual(result.heapUsedBytes, 100);
  assert.strictEqual(result.heapTotalBytes, 200);
  assert.strictEqual(result.rssBytes, 300);
});

// ---------------------------------------------------------------------------
// buildSnapshot
// ---------------------------------------------------------------------------
console.log('\nbuildSnapshot');

test('snapshot has required keys', () => {
  const snap = monitor.buildSnapshot({
    now: new Date(2026, 2, 15, 10, 0, 0),
    uptimeFn: () => 500,
    cpusFn: () => [{}, {}],
    loadavgFn: () => [1, 0, 0],
    totalMemFn: () => 4096,
    freeMemFn: () => 1024,
    memUsageFn: () => ({ heapUsed: 50, heapTotal: 100, rss: 150 })
  });
  assert.ok(snap.timestamp, 'has timestamp');
  assert.ok('uptimeSeconds' in snap, 'has uptimeSeconds');
  assert.ok('processUptimeSeconds' in snap, 'has processUptimeSeconds');
  assert.ok(snap.cpu, 'has cpu');
  assert.ok(snap.memory, 'has memory');
  assert.ok(snap.processMemory, 'has processMemory');
});

test('snapshot cpu.numCpus matches injected cpus array', () => {
  const snap = monitor.buildSnapshot({
    now: new Date(),
    uptimeFn: () => 0,
    cpusFn: () => [{}, {}, {}, {}],
    loadavgFn: () => [2, 0, 0],
    totalMemFn: () => 1000,
    freeMemFn: () => 500,
    memUsageFn: () => ({ heapUsed: 10, heapTotal: 20, rss: 30 })
  });
  assert.strictEqual(snap.cpu.numCpus, 4);
});

test('snapshot timestamp is ISO string', () => {
  const now = new Date(2026, 2, 15, 12, 0, 0);
  const snap = monitor.buildSnapshot({
    now,
    uptimeFn: () => 0,
    cpusFn: () => [{}],
    loadavgFn: () => [0, 0, 0],
    totalMemFn: () => 100,
    freeMemFn: () => 50,
    memUsageFn: () => ({ heapUsed: 10, heapTotal: 20, rss: 30 })
  });
  assert.ok(typeof snap.timestamp === 'string');
  assert.ok(snap.timestamp.includes('T'));
});

// ---------------------------------------------------------------------------
// start / stop / isRunning
// ---------------------------------------------------------------------------
console.log('\nstart / stop / isRunning');

test('isRunning returns false before start', () => {
  monitor.reset();
  assert.strictEqual(monitor.isRunning(), false);
});

test('isRunning returns true after start', () => {
  monitor.reset();
  monitor.start({ intervalMs: 60000, historyLimit: 5 });
  assert.strictEqual(monitor.isRunning(), true);
  monitor.stop();
});

test('isRunning returns false after stop', () => {
  monitor.reset();
  monitor.start({ intervalMs: 60000 });
  monitor.stop();
  assert.strictEqual(monitor.isRunning(), false);
});

// ---------------------------------------------------------------------------
// getMetrics
// ---------------------------------------------------------------------------
console.log('\ngetMetrics');

test('getMetrics returns null latest before start', () => {
  monitor.reset();
  const m = monitor.getMetrics();
  assert.strictEqual(m.latest, null);
});

test('getMetrics has a snapshot after start', () => {
  monitor.reset();
  monitor.start({ intervalMs: 60000, historyLimit: 10 });
  const m = monitor.getMetrics();
  assert.ok(m.latest !== null, 'latest snapshot exists');
  assert.ok(Array.isArray(m.history), 'history is array');
  assert.ok(m.history.length >= 1, 'history has at least one entry');
  monitor.stop();
});

test('getMetrics config reflects start options', () => {
  monitor.reset();
  monitor.start({ intervalMs: 5000, historyLimit: 20 });
  const m = monitor.getMetrics();
  assert.strictEqual(m.config.intervalMs, 5000);
  assert.strictEqual(m.config.historyLimit, 20);
  monitor.stop();
});

test('history does not exceed historyLimit', () => {
  monitor.reset();
  monitor.start({ intervalMs: 60000, historyLimit: 3 });
  // manually inject 5 snapshots
  for (let i = 0; i < 5; i++) {
    monitor._collectSnapshot();
  }
  const m = monitor.getMetrics();
  assert.ok(m.history.length <= 3, `history length ${m.history.length} should be <= 3`);
  monitor.stop();
});

test('getMetrics returns copy of history (mutation safe)', () => {
  monitor.reset();
  monitor.start({ intervalMs: 60000, historyLimit: 10 });
  const m1 = monitor.getMetrics();
  m1.history.push({ fake: true });
  const m2 = monitor.getMetrics();
  assert.ok(!m2.history.some(s => s.fake), 'external mutation does not affect internal history');
  monitor.stop();
});

// ---------------------------------------------------------------------------
// reset
// ---------------------------------------------------------------------------
console.log('\nreset');

test('reset clears all state', () => {
  monitor.start({ intervalMs: 60000, historyLimit: 10 });
  monitor.reset();
  assert.strictEqual(monitor.isRunning(), false);
  const m = monitor.getMetrics();
  assert.strictEqual(m.latest, null);
  assert.deepStrictEqual(m.history, []);
  assert.strictEqual(m.config, null);
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
