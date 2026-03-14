'use strict';

/**
 * Tests for currencyTransactionAuditService
 */

const assert = require('assert');

// Stub suspiciousActivityDetector before requiring the service
const reportedActivities = [];
require.cache[require.resolve('../server/middleware/suspiciousActivityDetector')] = {
  id: require.resolve('../server/middleware/suspiciousActivityDetector'),
  filename: require.resolve('../server/middleware/suspiciousActivityDetector'),
  loaded: true,
  exports: {
    reportSuspiciousActivity: (key, reason, severity) => {
      reportedActivities.push({ key, reason, severity });
    }
  }
};

const {
  recordTransaction,
  getAuditLog,
  getRecentTransactions,
  getLargeTransactions,
  getFailedTransactions,
  getAllTransactions,
  getCharacterRate,
  clearAll,
  config
} = require('../server/services/currencyTransactionAuditService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    clearAll();
    reportedActivities.length = 0;
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// recordTransaction — basic recording
// ---------------------------------------------------------------------------

test('recordTransaction returns recorded:false for missing params', () => {
  const r = recordTransaction(null);
  assert.strictEqual(r.recorded, false);
  assert.deepStrictEqual(r.anomalies, []);
});

test('recordTransaction returns recorded:false when amount is missing', () => {
  const r = recordTransaction({ type: 'add', characterId: 1 });
  assert.strictEqual(r.recorded, false);
});

test('recordTransaction records a successful add transaction', () => {
  const r = recordTransaction({ type: 'add', characterId: 1, amount: 100, previousBalance: 0, newBalance: 100, reason: 'quest reward' });
  assert.strictEqual(r.recorded, true);
  const log = getAuditLog(1);
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].type, 'add');
  assert.strictEqual(log[0].amount, 100);
  assert.strictEqual(log[0].reason, 'quest reward');
  assert.strictEqual(log[0].success, true);
});

test('recordTransaction records a failed transaction', () => {
  recordTransaction({ type: 'remove', characterId: 2, amount: 50, success: false });
  const log = getAuditLog(2);
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].success, false);
});

test('recordTransaction records a transfer with from/to character IDs', () => {
  recordTransaction({ type: 'transfer', fromCharacterId: 10, toCharacterId: 20, amount: 500 });
  assert.strictEqual(getAuditLog(10).length, 1);
  assert.strictEqual(getAuditLog(20).length, 1);
});

test('recordTransaction returns empty anomalies for small normal transaction', () => {
  const r = recordTransaction({ type: 'add', characterId: 3, amount: 50 });
  assert.deepStrictEqual(r.anomalies, []);
  assert.strictEqual(reportedActivities.length, 0);
});

// ---------------------------------------------------------------------------
// Large transaction detection
// ---------------------------------------------------------------------------

test('recordTransaction flags large transaction with low severity', () => {
  const large = config.LARGE_TRANSACTION_THRESHOLD_COPPER + 1;
  const r = recordTransaction({ type: 'add', characterId: 5, amount: large, success: true });
  assert.ok(r.anomalies.some(a => a.startsWith('LARGE_TRANSACTION')));
  assert.ok(reportedActivities.some(a => a.severity === 'low' && a.key === 'character:5'));
});

test('large transaction anomaly uses fromCharacterId when available', () => {
  const large = config.LARGE_TRANSACTION_THRESHOLD_COPPER + 1;
  recordTransaction({ type: 'transfer', fromCharacterId: 7, toCharacterId: 8, amount: large, success: true });
  assert.ok(reportedActivities.some(a => a.key === 'character:7'));
});

test('failed large transaction does NOT trigger large-transaction anomaly', () => {
  const large = config.LARGE_TRANSACTION_THRESHOLD_COPPER + 1;
  const r = recordTransaction({ type: 'remove', characterId: 6, amount: large, success: false });
  assert.ok(!r.anomalies.some(a => a.startsWith('LARGE_TRANSACTION')));
});

// ---------------------------------------------------------------------------
// Rapid transaction detection
// ---------------------------------------------------------------------------

test('recordTransaction flags rapid transactions over limit', () => {
  const limit = config.RAPID_TRANSACTION_LIMIT;
  const nowMs = Date.now();
  // Submit limit+1 transactions within the window
  for (let i = 0; i <= limit; i++) {
    recordTransaction({ type: 'add', characterId: 9, amount: 1, success: true }, nowMs + i);
  }
  assert.ok(reportedActivities.some(a => a.key === 'character:9' && a.reason.includes('Rapid currency transactions')));
});

test('rapid detection uses medium severity just over limit', () => {
  const limit = config.RAPID_TRANSACTION_LIMIT;
  const nowMs = Date.now();
  for (let i = 0; i <= limit; i++) {
    recordTransaction({ type: 'add', characterId: 11, amount: 1, success: true }, nowMs + i);
  }
  const flag = reportedActivities.find(a => a.key === 'character:11' && a.reason.includes('Rapid'));
  assert.ok(flag);
  assert.strictEqual(flag.severity, 'medium');
});

test('rapid detection uses high severity at double the limit', () => {
  const limit = config.RAPID_TRANSACTION_LIMIT;
  const nowMs = Date.now();
  for (let i = 0; i <= limit * 2; i++) {
    recordTransaction({ type: 'add', characterId: 12, amount: 1, success: true }, nowMs + i);
  }
  const flags = reportedActivities.filter(a => a.key === 'character:12' && a.reason.includes('Rapid'));
  assert.ok(flags.some(f => f.severity === 'high'));
});

test('transactions outside the window are not counted for rapid detection', () => {
  const limit = config.RAPID_TRANSACTION_LIMIT;
  const nowMs = Date.now();
  const windowMs = config.RAPID_WINDOW_MS;
  // Old transactions
  for (let i = 0; i < limit; i++) {
    recordTransaction({ type: 'add', characterId: 13, amount: 1, success: true }, nowMs - windowMs - 1000 + i);
  }
  reportedActivities.length = 0;
  // One fresh transaction — should not trigger rapid flag
  recordTransaction({ type: 'add', characterId: 13, amount: 1, success: true }, nowMs);
  assert.ok(!reportedActivities.some(a => a.key === 'character:13' && a.reason.includes('Rapid')));
});

// ---------------------------------------------------------------------------
// Failed transaction burst detection
// ---------------------------------------------------------------------------

test('recordTransaction flags failed transaction burst', () => {
  const limit = config.FAILED_BURST_LIMIT;
  const nowMs = Date.now();
  for (let i = 0; i <= limit; i++) {
    recordTransaction({ type: 'remove', characterId: 14, amount: 100, success: false }, nowMs + i);
  }
  assert.ok(reportedActivities.some(a => a.key === 'character:14' && a.reason.includes('Failed transaction burst')));
  assert.ok(reportedActivities.some(a => a.key === 'character:14' && a.severity === 'high'));
});

test('successful transactions do NOT count toward failed burst', () => {
  const limit = config.FAILED_BURST_LIMIT;
  const nowMs = Date.now();
  for (let i = 0; i <= limit; i++) {
    recordTransaction({ type: 'add', characterId: 15, amount: 100, success: true }, nowMs + i);
  }
  assert.ok(!reportedActivities.some(a => a.key === 'character:15' && a.reason.includes('Failed transaction burst')));
});

// ---------------------------------------------------------------------------
// getAuditLog
// ---------------------------------------------------------------------------

test('getAuditLog returns empty array for unknown character', () => {
  assert.deepStrictEqual(getAuditLog(9999), []);
});

test('getAuditLog returns empty array when no characterId provided', () => {
  assert.deepStrictEqual(getAuditLog(null), []);
});

test('getAuditLog returns only records for the given character', () => {
  recordTransaction({ type: 'add', characterId: 20, amount: 10 });
  recordTransaction({ type: 'add', characterId: 21, amount: 20 });
  const log = getAuditLog(20);
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].characterId, 20);
});

// ---------------------------------------------------------------------------
// getRecentTransactions
// ---------------------------------------------------------------------------

test('getRecentTransactions returns records within window', () => {
  const nowMs = Date.now();
  recordTransaction({ type: 'add', characterId: 30, amount: 5 }, nowMs - 1000);
  recordTransaction({ type: 'add', characterId: 30, amount: 5 }, nowMs - 5000);
  const recent = getRecentTransactions(30, 3000, nowMs);
  assert.strictEqual(recent.length, 1);
});

test('getRecentTransactions returns empty for unknown character', () => {
  assert.deepStrictEqual(getRecentTransactions(8888), []);
});

// ---------------------------------------------------------------------------
// getLargeTransactions
// ---------------------------------------------------------------------------

test('getLargeTransactions returns records above threshold', () => {
  const large = config.LARGE_TRANSACTION_THRESHOLD_COPPER + 1;
  recordTransaction({ type: 'add', characterId: 40, amount: large, success: true });
  recordTransaction({ type: 'add', characterId: 40, amount: 10, success: true });
  const large_records = getLargeTransactions();
  assert.ok(large_records.length >= 1);
  assert.ok(large_records.every(r => r.amount > config.LARGE_TRANSACTION_THRESHOLD_COPPER));
});

test('getLargeTransactions accepts custom threshold', () => {
  recordTransaction({ type: 'add', characterId: 41, amount: 5000, success: true });
  recordTransaction({ type: 'add', characterId: 41, amount: 10, success: true });
  const big = getLargeTransactions(4999);
  assert.ok(big.some(r => r.amount === 5000));
  assert.ok(!big.some(r => r.amount === 10));
});

// ---------------------------------------------------------------------------
// getFailedTransactions
// ---------------------------------------------------------------------------

test('getFailedTransactions returns only failed records', () => {
  recordTransaction({ type: 'add', characterId: 50, amount: 10, success: true });
  recordTransaction({ type: 'remove', characterId: 50, amount: 5, success: false });
  const failures = getFailedTransactions();
  assert.ok(failures.every(r => !r.success));
  assert.ok(failures.some(r => r.characterId === 50));
});

// ---------------------------------------------------------------------------
// getAllTransactions
// ---------------------------------------------------------------------------

test('getAllTransactions returns a copy of all records', () => {
  recordTransaction({ type: 'add', characterId: 60, amount: 1 });
  recordTransaction({ type: 'add', characterId: 61, amount: 2 });
  const all = getAllTransactions();
  assert.strictEqual(all.length, 2);
});

// ---------------------------------------------------------------------------
// getCharacterRate
// ---------------------------------------------------------------------------

test('getCharacterRate returns zeros for unknown character', () => {
  const rate = getCharacterRate(9999);
  assert.strictEqual(rate.total, 0);
  assert.strictEqual(rate.failures, 0);
});

test('getCharacterRate counts recent transactions correctly', () => {
  const nowMs = Date.now();
  recordTransaction({ type: 'add', characterId: 70, amount: 1, success: true }, nowMs - 1000);
  recordTransaction({ type: 'remove', characterId: 70, amount: 1, success: false }, nowMs - 2000);
  const rate = getCharacterRate(70, nowMs);
  assert.strictEqual(rate.total, 2);
  assert.strictEqual(rate.failures, 1);
});

test('getCharacterRate excludes transactions outside the window', () => {
  const nowMs = Date.now();
  recordTransaction({ type: 'add', characterId: 71, amount: 1, success: true }, nowMs - config.RAPID_WINDOW_MS - 5000);
  recordTransaction({ type: 'add', characterId: 71, amount: 1, success: true }, nowMs - 1000);
  const rate = getCharacterRate(71, nowMs);
  assert.strictEqual(rate.total, 1);
});

// ---------------------------------------------------------------------------
// Timestamp is recorded
// ---------------------------------------------------------------------------

test('audit records contain a timestamp', () => {
  const before = Date.now();
  recordTransaction({ type: 'add', characterId: 80, amount: 1 });
  const log = getAuditLog(80);
  assert.ok(log[0].ts >= before);
});

// ---------------------------------------------------------------------------
// clearAll
// ---------------------------------------------------------------------------

test('clearAll empties the audit log', () => {
  recordTransaction({ type: 'add', characterId: 90, amount: 1 });
  clearAll();
  assert.strictEqual(getAllTransactions().length, 0);
});

test('clearAll resets character history so rate is zero', () => {
  recordTransaction({ type: 'add', characterId: 91, amount: 1 });
  clearAll();
  assert.strictEqual(getCharacterRate(91).total, 0);
});

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

console.log(`\ncurrencyTransactionAuditService: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
