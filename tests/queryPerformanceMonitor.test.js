/**
 * Tests for query performance monitoring utility
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertExists(value, message) {
  if (value === undefined || value === null) {
    throw new Error(`${message}: value is ${value}`);
  }
}

function assertType(value, type, message) {
  if (typeof value !== type) {
    throw new Error(`${message}: expected type ${type}, got ${typeof value}`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy, got ${value}`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy, got ${value}`);
  }
}

const monitor = require('../server/utils/queryPerformanceMonitor');

console.log('\n=== Query Performance Monitor Tests ===\n');

// Reset before each logical group
monitor.reset();

// ─── Module structure ─────────────────────────────────────────────────────────

test('module exports required functions', () => {
  assertType(monitor.recordQuery, 'function', 'recordQuery');
  assertType(monitor.getStats, 'function', 'getStats');
  assertType(monitor.getSlowQueries, 'function', 'getSlowQueries');
  assertType(monitor.getTopSlowPatterns, 'function', 'getTopSlowPatterns');
  assertType(monitor.getTopPatternsByCount, 'function', 'getTopPatternsByCount');
  assertType(monitor.getRecentHistory, 'function', 'getRecentHistory');
  assertType(monitor.wrapQuery, 'function', 'wrapQuery');
  assertType(monitor.configure, 'function', 'configure');
  assertType(monitor.reset, 'function', 'reset');
  assertType(monitor.normalizeSql, 'function', 'normalizeSql');
});

// ─── normalizeSql ─────────────────────────────────────────────────────────────

test('normalizeSql replaces numeric literals with ?', () => {
  const result = monitor.normalizeSql('SELECT * FROM users WHERE id = 42');
  assertTrue(result.includes('?'), 'should have placeholder');
  assertFalse(result.includes('42'), 'should not have literal 42');
});

test('normalizeSql replaces string literals with ?', () => {
  const result = monitor.normalizeSql("SELECT * FROM users WHERE name = 'Alice'");
  assertTrue(result.includes('?'), 'should have placeholder');
  assertFalse(result.includes('Alice'), 'should not have literal string');
});

test('normalizeSql uppercases the result', () => {
  const result = monitor.normalizeSql('select * from users');
  assertEqual(result, result.toUpperCase(), 'should be uppercase');
});

test('normalizeSql collapses whitespace', () => {
  const result = monitor.normalizeSql('SELECT  *   FROM   users');
  assertFalse(result.includes('  '), 'should not have double spaces');
});

test('normalizeSql groups similar queries to same pattern', () => {
  const a = monitor.normalizeSql('SELECT * FROM users WHERE id = 1');
  const b = monitor.normalizeSql('SELECT * FROM users WHERE id = 999');
  assertEqual(a, b, 'similar queries should normalize to same pattern');
});

// ─── recordQuery & getStats ───────────────────────────────────────────────────

test('getStats returns zeros when no queries recorded', () => {
  monitor.reset();
  const s = monitor.getStats();
  assertEqual(s.totalQueries, 0, 'totalQueries');
  assertEqual(s.avgDurationMs, 0, 'avgDurationMs');
  assertEqual(s.slowQueryCount, 0, 'slowQueryCount');
  assertEqual(s.failedQueryCount, 0, 'failedQueryCount');
});

test('recordQuery increments totalQueries', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 10, true);
  monitor.recordQuery('SELECT 2', 20, true);
  const s = monitor.getStats();
  assertEqual(s.totalQueries, 2, 'totalQueries');
});

test('recordQuery accumulates duration and computes avg', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 10, true);
  monitor.recordQuery('SELECT 2', 30, true);
  const s = monitor.getStats();
  assertEqual(s.totalDurationMs, 40, 'totalDurationMs');
  assertEqual(s.avgDurationMs, 20, 'avgDurationMs');
});

test('recordQuery tracks min and max duration', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 5, true);
  monitor.recordQuery('SELECT 2', 200, true);
  const s = monitor.getStats();
  assertEqual(s.minDurationMs, 5, 'minDurationMs');
  assertEqual(s.maxDurationMs, 200, 'maxDurationMs');
});

test('recordQuery counts failed queries', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 10, true);
  monitor.recordQuery('SELECT 2', 10, false);
  const s = monitor.getStats();
  assertEqual(s.failedQueryCount, 1, 'failedQueryCount');
});

test('recordQuery counts slow queries based on threshold', () => {
  monitor.reset();
  monitor.configure({ slowQueryThreshold: 50 });
  monitor.recordQuery('SELECT 1', 30, true);  // fast
  monitor.recordQuery('SELECT 2', 60, true);  // slow
  monitor.recordQuery('SELECT 3', 100, true); // slow
  const s = monitor.getStats();
  assertEqual(s.slowQueryCount, 2, 'slowQueryCount');
  assertEqual(s.slowQueryPct, 67, 'slowQueryPct');
});

// ─── getSlowQueries ───────────────────────────────────────────────────────────

test('getSlowQueries returns only slow queries', () => {
  monitor.reset();
  monitor.configure({ slowQueryThreshold: 50 });
  monitor.recordQuery('SELECT 1', 30, true);
  monitor.recordQuery('SELECT 2', 80, true);
  monitor.recordQuery('SELECT 3', 200, true);
  const slow = monitor.getSlowQueries();
  assertEqual(slow.length, 2, 'should have 2 slow queries');
  assertTrue(slow.every(q => q.durationMs >= 50), 'all should be slow');
});

test('getSlowQueries accepts custom threshold override', () => {
  monitor.reset();
  monitor.configure({ slowQueryThreshold: 50 });
  monitor.recordQuery('SELECT 1', 30, true);
  monitor.recordQuery('SELECT 2', 80, true);
  const slow = monitor.getSlowQueries(25);
  assertEqual(slow.length, 2, 'both queries exceed 25ms');
});

test('getSlowQueries returns empty array when no slow queries', () => {
  monitor.reset();
  monitor.configure({ slowQueryThreshold: 1000 });
  monitor.recordQuery('SELECT 1', 10, true);
  const slow = monitor.getSlowQueries();
  assertEqual(slow.length, 0, 'no slow queries');
});

// ─── getTopSlowPatterns ───────────────────────────────────────────────────────

test('getTopSlowPatterns groups similar queries', () => {
  monitor.reset();
  // Same pattern, different id values
  monitor.recordQuery('SELECT * FROM users WHERE id = 1', 10, true);
  monitor.recordQuery('SELECT * FROM users WHERE id = 2', 20, true);
  monitor.recordQuery('SELECT * FROM items WHERE id = 1', 5, true);
  const patterns = monitor.getTopSlowPatterns(10);
  // Should have 2 patterns (users and items)
  assertTrue(patterns.length <= 2, 'should group into patterns');
});

test('getTopSlowPatterns returns patterns sorted by avgMs descending', () => {
  monitor.reset();
  monitor.recordQuery('SELECT * FROM fast_table WHERE id = 1', 5, true);
  monitor.recordQuery('SELECT * FROM slow_table WHERE id = 1', 100, true);
  const patterns = monitor.getTopSlowPatterns(10);
  assertTrue(patterns[0].avgMs >= patterns[1].avgMs, 'sorted by avgMs desc');
});

test('getTopSlowPatterns respects n limit', () => {
  monitor.reset();
  for (let i = 0; i < 20; i++) {
    monitor.recordQuery(`SELECT * FROM table_${i} WHERE id = 1`, i * 10, true);
  }
  const patterns = monitor.getTopSlowPatterns(5);
  assertEqual(patterns.length, 5, 'should return max 5');
});

// ─── getTopPatternsByCount ────────────────────────────────────────────────────

test('getTopPatternsByCount returns most frequent patterns first', () => {
  monitor.reset();
  // Query A: 3 times
  monitor.recordQuery('SELECT * FROM users WHERE id = 1', 10, true);
  monitor.recordQuery('SELECT * FROM users WHERE id = 2', 10, true);
  monitor.recordQuery('SELECT * FROM users WHERE id = 3', 10, true);
  // Query B: 1 time
  monitor.recordQuery('SELECT * FROM items WHERE id = 1', 10, true);
  const patterns = monitor.getTopPatternsByCount(10);
  assertEqual(patterns[0].count, 3, 'first pattern has count 3');
});

// ─── getRecentHistory ─────────────────────────────────────────────────────────

test('getRecentHistory returns most recent queries', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 5, true);
  monitor.recordQuery('SELECT 2', 10, true);
  monitor.recordQuery('SELECT 3', 15, true);
  const recent = monitor.getRecentHistory(2);
  assertEqual(recent.length, 2, 'should return 2 entries');
  assertEqual(recent[1].sql, 'SELECT 3', 'last entry should be SELECT 3');
});

test('getRecentHistory includes required fields', () => {
  monitor.reset();
  monitor.recordQuery('SELECT 1', 42, true);
  const recent = monitor.getRecentHistory(1);
  const entry = recent[0];
  assertExists(entry.sql, 'sql field');
  assertType(entry.durationMs, 'number', 'durationMs type');
  assertType(entry.success, 'boolean', 'success type');
  assertType(entry.isSlow, 'boolean', 'isSlow type');
  assertExists(entry.timestamp, 'timestamp field');
});

// ─── History max size ─────────────────────────────────────────────────────────

test('history is bounded by maxHistory config', () => {
  monitor.reset();
  monitor.configure({ maxHistory: 5 });
  for (let i = 0; i < 10; i++) {
    monitor.recordQuery(`SELECT ${i}`, 5, true);
  }
  const history = monitor.getRecentHistory(100);
  assertEqual(history.length, 5, 'history should not exceed maxHistory');
});

// ─── wrapQuery ────────────────────────────────────────────────────────────────

asyncTest('wrapQuery records successful query duration', async () => {
  const uniqueSql = 'SELECT * FROM wraptest_success_unique_marker';
  const mockFn = async () => [{ id: 1 }];
  const wrapped = monitor.wrapQuery(mockFn, uniqueSql);
  await wrapped();
  const history = monitor.getRecentHistory(1000);
  const matching = history.filter(h => h.sql === uniqueSql);
  assertEqual(matching.length, 1, 'should have recorded 1 query');
  assertEqual(matching[0].success, true, 'should be successful');
});

asyncTest('wrapQuery records failed query and rethrows error', async () => {
  const uniqueSql = 'SELECT * FROM wraptest_fail_unique_marker';
  const mockFn = async () => { throw new Error('DB error'); };
  const wrapped = monitor.wrapQuery(mockFn, uniqueSql);
  let threw = false;
  try {
    await wrapped();
  } catch (e) {
    threw = true;
  }
  assertTrue(threw, 'should rethrow error');
  const history = monitor.getRecentHistory(1000);
  const matching = history.filter(h => h.sql === uniqueSql);
  assertEqual(matching.length, 1, 'should have recorded query');
  assertEqual(matching[0].success, false, 'should count failure');
});

asyncTest('wrapQuery passes arguments to wrapped function', async () => {
  let receivedArgs;
  const mockFn = async (...args) => { receivedArgs = args; return []; };
  const wrapped = monitor.wrapQuery(mockFn, 'SELECT * FROM wraptest_args_unique_marker');
  await wrapped('arg1', 'arg2');
  assertEqual(receivedArgs[0], 'arg1', 'first arg');
  assertEqual(receivedArgs[1], 'arg2', 'second arg');
});

// ─── configure & reset ────────────────────────────────────────────────────────

test('configure updates slow query threshold', () => {
  monitor.reset();
  monitor.configure({ slowQueryThreshold: 200 });
  monitor.recordQuery('SELECT 1', 150, true);
  const s = monitor.getStats();
  assertEqual(s.slowQueryCount, 0, 'not slow at 200ms threshold');
  assertEqual(s.slowQueryThreshold, 200, 'threshold updated');
});

test('configure can disable monitoring', () => {
  monitor.reset();
  monitor.configure({ enabled: false });
  monitor.recordQuery('SELECT 1', 10, true);
  const s = monitor.getStats();
  assertEqual(s.totalQueries, 0, 'should not record when disabled');
  monitor.configure({ enabled: true });
});

test('reset clears all stats and history', () => {
  monitor.recordQuery('SELECT 1', 500, false);
  monitor.reset();
  const s = monitor.getStats();
  assertEqual(s.totalQueries, 0, 'totalQueries reset');
  assertEqual(s.slowQueryCount, 0, 'slowQueryCount reset');
  assertEqual(s.failedQueryCount, 0, 'failedQueryCount reset');
  const history = monitor.getRecentHistory(100);
  assertEqual(history.length, 0, 'history cleared');
  const patterns = monitor.getTopSlowPatterns();
  assertEqual(patterns.length, 0, 'patterns cleared');
});

// ─── database.js integration ──────────────────────────────────────────────────

test('database.js exports queryPerformanceMonitor', () => {
  const db = require('../server/database');
  assertExists(db.queryPerformanceMonitor, 'queryPerformanceMonitor export');
  assertType(db.queryPerformanceMonitor.recordQuery, 'function', 'recordQuery on export');
  assertType(db.queryPerformanceMonitor.getStats, 'function', 'getStats on export');
});

// ─── Final report ─────────────────────────────────────────────────────────────

setTimeout(() => {
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}, 100);
