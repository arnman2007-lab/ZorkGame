'use strict';

const assert = require('assert');

// ─── Stubs ────────────────────────────────────────────────────────────────────

const clearedFlags = [];
const bannedAccounts = [];

require.cache[require.resolve('../server/middleware/suspiciousActivityDetector')] = {
  id: require.resolve('../server/middleware/suspiciousActivityDetector'),
  filename: require.resolve('../server/middleware/suspiciousActivityDetector'),
  loaded: true,
  exports: {
    clearFlag: (key) => clearedFlags.push(key),
    getFlagInfo: () => null,
  },
};

require.cache[require.resolve('../server/services/automatedBanService')] = {
  id: require.resolve('../server/services/automatedBanService'),
  filename: require.resolve('../server/services/automatedBanService'),
  loaded: true,
  exports: {
    banAccount: (key, reason, durationMs, autoBanned) => {
      bannedAccounts.push({ key, reason, durationMs, autoBanned });
    },
  },
};

const service = require('../server/services/manualReviewQueueService');

// ─── Test runner ──────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    service.clearAll();
    clearedFlags.length = 0;
    bannedAccounts.length = 0;
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ─── addToQueue ───────────────────────────────────────────────────────────────

console.log('\nmanualReviewQueueService');

test('addToQueue adds item and returns id', () => {
  const result = service.addToQueue('user:42', { reasons: ['speed hack'], severity: 'high', count: 3 });
  assert.strictEqual(result.updated, false);
  assert.strictEqual(typeof result.id, 'number');
});

test('addToQueue updates existing item for same key', () => {
  const r1 = service.addToQueue('user:42', { reasons: ['speed hack'], severity: 'medium', count: 2 });
  const r2 = service.addToQueue('user:42', { reasons: ['speed hack', 'teleport hack'], severity: 'high', count: 5 });
  assert.strictEqual(r2.updated, true);
  assert.strictEqual(r1.id, r2.id);
  const item = service.getItem(r1.id);
  assert.strictEqual(item.severity, 'high');
  assert.strictEqual(item.flagCount, 5);
});

test('addToQueue throws if key is missing', () => {
  assert.throws(
    () => service.addToQueue(null, { reasons: [], severity: 'low', count: 1 }),
    /required/
  );
});

test('addToQueue throws if flagInfo is missing', () => {
  assert.throws(
    () => service.addToQueue('user:1', null),
    /required/
  );
});

test('addToQueue stores source from options', () => {
  const { id } = service.addToQueue(
    'user:200',
    { reasons: ['a'], severity: 'low', count: 1 },
    { source: 'manual' }
  );
  assert.strictEqual(service.getItem(id).source, 'manual');
});

test('addToQueue defaults source to automated', () => {
  const { id } = service.addToQueue('user:201', { reasons: ['a'], severity: 'low', count: 1 });
  assert.strictEqual(service.getItem(id).source, 'automated');
});

test('addToQueue assigns sequential numeric ids', () => {
  const r1 = service.addToQueue('user:10', { reasons: ['a'], severity: 'low', count: 1 });
  const r2 = service.addToQueue('user:11', { reasons: ['b'], severity: 'low', count: 1 });
  assert.strictEqual(r2.id, r1.id + 1);
});

// ─── getQueue ─────────────────────────────────────────────────────────────────

test('getQueue returns items sorted high severity first', () => {
  service.addToQueue('user:1', { reasons: ['a'], severity: 'low', count: 1 });
  service.addToQueue('user:2', { reasons: ['b'], severity: 'high', count: 5 });
  service.addToQueue('user:3', { reasons: ['c'], severity: 'medium', count: 3 });
  const q = service.getQueue();
  assert.strictEqual(q[0].key, 'user:2');
  assert.strictEqual(q[1].key, 'user:3');
  assert.strictEqual(q[2].key, 'user:1');
});

test('getQueue returns empty array when queue is empty', () => {
  assert.deepStrictEqual(service.getQueue(), []);
});

test('getQueue can filter by severity', () => {
  service.addToQueue('user:1', { reasons: ['a'], severity: 'low', count: 1 });
  service.addToQueue('user:2', { reasons: ['b'], severity: 'high', count: 5 });
  const q = service.getQueue({ severity: 'high' });
  assert.strictEqual(q.length, 1);
  assert.strictEqual(q[0].key, 'user:2');
});

test('getQueue can filter by status', () => {
  const { id } = service.addToQueue('user:1', { reasons: ['a'], severity: 'low', count: 1 });
  service.assignItem(id, 'mod1');
  service.addToQueue('user:2', { reasons: ['b'], severity: 'medium', count: 2 });
  const pending = service.getQueue({ status: 'pending' });
  assert.strictEqual(pending.length, 1);
  assert.strictEqual(pending[0].key, 'user:2');
});

// ─── getItem ──────────────────────────────────────────────────────────────────

test('getItem returns item by id', () => {
  const { id } = service.addToQueue('user:5', { reasons: ['test'], severity: 'medium', count: 2 });
  const item = service.getItem(id);
  assert.strictEqual(item.key, 'user:5');
  assert.strictEqual(item.severity, 'medium');
});

test('getItem returns null for unknown id', () => {
  assert.strictEqual(service.getItem(9999), null);
});

// ─── assignItem ───────────────────────────────────────────────────────────────

test('assignItem sets assignedTo and status to in_progress', () => {
  const { id } = service.addToQueue('user:10', { reasons: ['a'], severity: 'low', count: 1 });
  const ok = service.assignItem(id, 'mod1');
  assert.strictEqual(ok, true);
  const item = service.getItem(id);
  assert.strictEqual(item.assignedTo, 'mod1');
  assert.strictEqual(item.status, 'in_progress');
});

test('assignItem returns false for unknown id', () => {
  assert.strictEqual(service.assignItem(9999, 'mod1'), false);
});

// ─── reviewItem — dismiss ─────────────────────────────────────────────────────

test('reviewItem dismiss clears flag and removes from queue', () => {
  const { id } = service.addToQueue('user:20', { reasons: ['test'], severity: 'medium', count: 3 });
  const result = service.reviewItem(id, 'mod1', 'dismiss', { notes: 'False positive' });
  assert.strictEqual(result.success, true);
  assert.ok(clearedFlags.includes('user:20'));
  assert.strictEqual(service.getItem(id), null);
});

test('reviewItem dismiss records in history with outcome flag_cleared', () => {
  const { id } = service.addToQueue('user:21', { reasons: ['x'], severity: 'low', count: 1 });
  service.reviewItem(id, 'mod1', 'dismiss');
  const history = service.getReviewHistory();
  assert.strictEqual(history[0].outcome, 'flag_cleared');
  assert.strictEqual(history[0].action, 'dismiss');
});

// ─── reviewItem — ban ─────────────────────────────────────────────────────────

test('reviewItem ban calls banAccount and removes from queue', () => {
  const { id } = service.addToQueue('user:30', { reasons: ['cheating'], severity: 'high', count: 5 });
  const result = service.reviewItem(id, 'mod2', 'ban', { notes: 'Confirmed cheat', banDurationMs: 86400000 });
  assert.strictEqual(result.success, true);
  assert.strictEqual(bannedAccounts.length, 1);
  assert.strictEqual(bannedAccounts[0].key, 'user:30');
  assert.strictEqual(bannedAccounts[0].durationMs, 86400000);
  assert.strictEqual(bannedAccounts[0].autoBanned, false);
  assert.ok(clearedFlags.includes('user:30'));
  assert.strictEqual(service.getItem(id), null);
});

test('reviewItem ban with null durationMs creates permanent ban', () => {
  const { id } = service.addToQueue('user:31', { reasons: ['cheat'], severity: 'high', count: 5 });
  service.reviewItem(id, 'mod2', 'ban', { banDurationMs: null });
  assert.strictEqual(bannedAccounts[0].durationMs, null);
});

test('reviewItem ban defaults to permanent when banDurationMs not provided', () => {
  const { id } = service.addToQueue('user:32', { reasons: ['cheat'], severity: 'high', count: 5 });
  service.reviewItem(id, 'mod2', 'ban');
  assert.strictEqual(bannedAccounts[0].durationMs, null);
});

test('reviewItem ban records in history with outcome banned', () => {
  const { id } = service.addToQueue('user:33', { reasons: ['x'], severity: 'high', count: 4 });
  service.reviewItem(id, 'mod2', 'ban', { banDurationMs: 3600000 });
  const history = service.getReviewHistory();
  assert.strictEqual(history[0].outcome, 'banned');
  assert.strictEqual(history[0].banDurationMs, 3600000);
});

// ─── reviewItem — escalate ────────────────────────────────────────────────────

test('reviewItem escalate updates severity to high and keeps in queue', () => {
  const { id } = service.addToQueue('user:40', { reasons: ['minor'], severity: 'low', count: 1 });
  const result = service.reviewItem(id, 'mod3', 'escalate', { notes: 'Pattern looks bad' });
  assert.strictEqual(result.success, true);
  const item = service.getItem(id);
  assert.ok(item, 'item should still be in queue');
  assert.strictEqual(item.severity, 'high');
});

test('reviewItem escalate resets status to pending and clears assignee', () => {
  const { id } = service.addToQueue('user:41', { reasons: ['y'], severity: 'medium', count: 2 });
  service.assignItem(id, 'mod1');
  service.reviewItem(id, 'mod2', 'escalate');
  const item = service.getItem(id);
  assert.strictEqual(item.status, 'pending');
  assert.strictEqual(item.assignedTo, null);
});

// ─── reviewItem — watchlist ───────────────────────────────────────────────────

test('reviewItem watchlist keeps item in queue with in_progress status', () => {
  const { id } = service.addToQueue('user:50', { reasons: ['borderline'], severity: 'medium', count: 2 });
  const result = service.reviewItem(id, 'mod4', 'watchlist', { notes: 'Monitoring' });
  assert.strictEqual(result.success, true);
  const item = service.getItem(id);
  assert.ok(item, 'item should still be in queue');
  assert.strictEqual(item.status, 'in_progress');
  assert.strictEqual(item.assignedTo, 'mod4');
});

test('reviewItem watchlist records in history with outcome watchlisted', () => {
  const { id } = service.addToQueue('user:51', { reasons: ['z'], severity: 'low', count: 1 });
  service.reviewItem(id, 'mod4', 'watchlist');
  const history = service.getReviewHistory();
  assert.strictEqual(history[0].outcome, 'watchlisted');
});

// ─── reviewItem — error cases ─────────────────────────────────────────────────

test('reviewItem returns error for unknown id', () => {
  const result = service.reviewItem(9999, 'mod1', 'dismiss');
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('not found'));
});

test('reviewItem returns error for missing moderatorId', () => {
  const { id } = service.addToQueue('user:60', { reasons: ['x'], severity: 'low', count: 1 });
  const result = service.reviewItem(id, '', 'dismiss');
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('moderatorId'));
});

test('reviewItem returns error for invalid action', () => {
  const { id } = service.addToQueue('user:70', { reasons: ['x'], severity: 'low', count: 1 });
  const result = service.reviewItem(id, 'mod1', 'delete');
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('Invalid action'));
});

// ─── getReviewHistory ─────────────────────────────────────────────────────────

test('getReviewHistory returns completed reviews most recent first', () => {
  const { id } = service.addToQueue('user:80', { reasons: ['x'], severity: 'low', count: 1 });
  service.reviewItem(id, 'mod1', 'dismiss', { notes: 'OK' });
  const history = service.getReviewHistory();
  assert.strictEqual(history.length, 1);
  assert.strictEqual(history[0].action, 'dismiss');
  assert.strictEqual(history[0].moderatorId, 'mod1');
  assert.strictEqual(history[0].notes, 'OK');
});

test('getReviewHistory can filter by moderatorId', () => {
  const { id: id1 } = service.addToQueue('user:81', { reasons: ['a'], severity: 'low', count: 1 });
  service.reviewItem(id1, 'mod1', 'dismiss');
  const { id: id2 } = service.addToQueue('user:82', { reasons: ['b'], severity: 'medium', count: 2 });
  service.reviewItem(id2, 'mod2', 'dismiss');
  const mod1History = service.getReviewHistory({ moderatorId: 'mod1' });
  assert.strictEqual(mod1History.length, 1);
  assert.strictEqual(mod1History[0].moderatorId, 'mod1');
});

test('getReviewHistory can filter by action', () => {
  const { id: id1 } = service.addToQueue('user:83', { reasons: ['a'], severity: 'medium', count: 2 });
  service.reviewItem(id1, 'mod1', 'ban', { banDurationMs: null });
  const { id: id2 } = service.addToQueue('user:84', { reasons: ['b'], severity: 'low', count: 1 });
  service.reviewItem(id2, 'mod1', 'dismiss');
  const bans = service.getReviewHistory({ action: 'ban' });
  assert.strictEqual(bans.length, 1);
  assert.strictEqual(bans[0].action, 'ban');
});

test('getReviewHistory returns empty array when no reviews', () => {
  assert.deepStrictEqual(service.getReviewHistory(), []);
});

// ─── getQueueStats ────────────────────────────────────────────────────────────

test('getQueueStats returns correct counts', () => {
  service.addToQueue('user:90', { reasons: ['a'], severity: 'high', count: 5 });
  service.addToQueue('user:91', { reasons: ['b'], severity: 'medium', count: 3 });
  const { id } = service.addToQueue('user:92', { reasons: ['c'], severity: 'low', count: 1 });
  service.assignItem(id, 'mod1');
  const stats = service.getQueueStats();
  assert.strictEqual(stats.total, 3);
  assert.strictEqual(stats.pending, 2);
  assert.strictEqual(stats.inProgress, 1);
  assert.strictEqual(stats.bySeverity.high, 1);
  assert.strictEqual(stats.bySeverity.medium, 1);
  assert.strictEqual(stats.bySeverity.low, 1);
});

test('getQueueStats returns zeros for empty queue', () => {
  const stats = service.getQueueStats();
  assert.strictEqual(stats.total, 0);
  assert.strictEqual(stats.pending, 0);
  assert.strictEqual(stats.inProgress, 0);
});

// ─── removeFromQueue ──────────────────────────────────────────────────────────

test('removeFromQueue removes item without review', () => {
  const { id } = service.addToQueue('user:100', { reasons: ['test'], severity: 'low', count: 1 });
  const ok = service.removeFromQueue(id);
  assert.strictEqual(ok, true);
  assert.strictEqual(service.getItem(id), null);
});

test('removeFromQueue returns false for unknown id', () => {
  assert.strictEqual(service.removeFromQueue(9999), false);
});

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
