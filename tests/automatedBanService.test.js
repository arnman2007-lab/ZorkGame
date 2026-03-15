'use strict';

/**
 * Tests for automatedBanService
 */

const assert = require('assert');

// ─── Stubs ────────────────────────────────────────────────────────────────────

// Stub suspicious activity detector
const flaggedStore = [];
require.cache[require.resolve('../server/middleware/suspiciousActivityDetector')] = {
  id: require.resolve('../server/middleware/suspiciousActivityDetector'),
  filename: require.resolve('../server/middleware/suspiciousActivityDetector'),
  loaded: true,
  exports: {
    listFlagged: () => [...flaggedStore],
  }
};

// Track banIp calls
const bannedIps = [];
require.cache[require.resolve('../server/middleware/ipBanMiddleware')] = {
  id: require.resolve('../server/middleware/ipBanMiddleware'),
  filename: require.resolve('../server/middleware/ipBanMiddleware'),
  loaded: true,
  exports: {
    banIp: (ip, reason, durationMs) => {
      bannedIps.push({ ip, reason, durationMs });
    }
  }
};

const {
  evaluateFlag,
  processFlaggedEntities,
  banAccount,
  unbanAccount,
  getBanInfo,
  isBanned,
  listBannedAccounts,
  clearAll,
  updateConfig,
  resetConfig,
  getConfig,
  DEFAULT_CONFIG,
} = require('../server/services/automatedBanService');

// ─── Test Harness ─────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    clearAll();
    resetConfig();
    flaggedStore.length = 0;
    bannedIps.length = 0;
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failed++;
  }
}

// ─── evaluateFlag ─────────────────────────────────────────────────────────────

test('evaluateFlag returns not-banned for null inputs', () => {
  const result = evaluateFlag(null, null);
  assert.strictEqual(result.banned, false);
  assert.strictEqual(result.reason, null);
});

test('evaluateFlag returns not-banned when count is below all thresholds', () => {
  const result = evaluateFlag('user:1', { count: 1, severity: 'low', reasons: [] });
  assert.strictEqual(result.banned, false);
});

test('evaluateFlag bans on high-severity threshold (count >= 3)', () => {
  const result = evaluateFlag('user:1', { count: 3, severity: 'high', reasons: ['some issue'] });
  assert.strictEqual(result.banned, true);
  assert.ok(result.reason.includes('high-severity'));
  assert.strictEqual(result.durationMs, DEFAULT_CONFIG.highSeverityBanDurationMs);
});

test('evaluateFlag does not ban high-severity if count < threshold', () => {
  const result = evaluateFlag('user:2', { count: 2, severity: 'high', reasons: [] });
  assert.strictEqual(result.banned, false);
});

test('evaluateFlag bans on excessive flags threshold (count >= 10, low severity)', () => {
  const result = evaluateFlag('user:3', { count: 10, severity: 'low', reasons: [] });
  assert.strictEqual(result.banned, true);
  assert.ok(result.reason.includes('excessive flags'));
  assert.strictEqual(result.durationMs, DEFAULT_CONFIG.excessiveFlagsBanDurationMs);
});

test('evaluateFlag applies permanent ban for item duplication trigger', () => {
  const result = evaluateFlag('user:4', {
    count: 1,
    severity: 'medium',
    reasons: ['item duplication detected']
  });
  assert.strictEqual(result.banned, true);
  assert.strictEqual(result.durationMs, null); // permanent
  assert.ok(result.reason.includes('permanent trigger'));
});

test('evaluateFlag applies permanent ban for speed hack trigger', () => {
  const result = evaluateFlag('user:5', {
    count: 1,
    severity: 'low',
    reasons: ['speed hack: 15 moves in 3s']
  });
  assert.strictEqual(result.banned, true);
  assert.strictEqual(result.durationMs, null);
});

test('evaluateFlag permanent trigger takes priority over excessive-flags threshold', () => {
  const result = evaluateFlag('user:6', {
    count: 15,
    severity: 'high',
    reasons: ['item duplication detected']
  });
  assert.strictEqual(result.banned, true);
  assert.strictEqual(result.durationMs, null); // permanent, not 7-day
});

test('evaluateFlag stores the ban after triggering', () => {
  evaluateFlag('user:7', { count: 3, severity: 'high', reasons: [] });
  assert.strictEqual(isBanned('user:7'), true);
});

test('evaluateFlag for IP key also calls banIp', () => {
  evaluateFlag('10.0.0.1', { count: 10, severity: 'low', reasons: [] });
  assert.ok(bannedIps.some(b => b.ip === '10.0.0.1'));
});

test('evaluateFlag for user key does NOT call banIp', () => {
  evaluateFlag('user:8', { count: 10, severity: 'low', reasons: [] });
  assert.strictEqual(bannedIps.length, 0);
});

// ─── banAccount / unbanAccount ─────────────────────────────────────────────────

test('banAccount creates a permanent ban when durationMs is null', () => {
  banAccount('user:10', 'manual ban', null, false);
  const info = getBanInfo('user:10');
  assert.ok(info);
  assert.strictEqual(info.expiresAt, null);
  assert.strictEqual(info.autoBanned, false);
});

test('banAccount creates a temporary ban with correct expiresAt', () => {
  const before = Date.now();
  banAccount('user:11', 'temp ban', 3600000, true);
  const info = getBanInfo('user:11');
  assert.ok(info);
  assert.ok(info.expiresAt >= before + 3600000);
  assert.ok(info.expiresAt <= Date.now() + 3600000 + 100);
});

test('banAccount for IP key calls banIp', () => {
  banAccount('192.168.1.1', 'bad actor', 86400000);
  assert.ok(bannedIps.some(b => b.ip === '192.168.1.1'));
});

test('unbanAccount removes a ban and returns true', () => {
  banAccount('user:12', 'test', null);
  const removed = unbanAccount('user:12');
  assert.strictEqual(removed, true);
  assert.strictEqual(isBanned('user:12'), false);
});

test('unbanAccount returns false when key was not banned', () => {
  const result = unbanAccount('user:99');
  assert.strictEqual(result, false);
});

// ─── getBanInfo / isBanned ─────────────────────────────────────────────────────

test('getBanInfo returns null for unknown key', () => {
  assert.strictEqual(getBanInfo('user:unknown'), null);
});

test('getBanInfo returns ban data for an active ban', () => {
  banAccount('user:20', 'reason', null);
  const info = getBanInfo('user:20');
  assert.strictEqual(info.key, 'user:20');
  assert.strictEqual(info.reason, 'reason');
});

test('getBanInfo returns null and prunes an expired temporary ban', () => {
  banAccount('user:21', 'expired', -1); // expiresAt = now - 1 ms
  const info = getBanInfo('user:21');
  assert.strictEqual(info, null);
  assert.strictEqual(isBanned('user:21'), false);
});

test('isBanned returns true for an active ban', () => {
  banAccount('user:22', 'test', null);
  assert.strictEqual(isBanned('user:22'), true);
});

test('isBanned returns false when not banned', () => {
  assert.strictEqual(isBanned('user:99'), false);
});

// ─── listBannedAccounts ────────────────────────────────────────────────────────

test('listBannedAccounts returns empty array when no bans', () => {
  const result = listBannedAccounts();
  assert.deepStrictEqual(result, []);
});

test('listBannedAccounts returns all active bans', () => {
  banAccount('user:30', 'a', null);
  banAccount('user:31', 'b', null);
  const result = listBannedAccounts();
  assert.strictEqual(result.length, 2);
});

test('listBannedAccounts excludes expired bans', () => {
  banAccount('user:32', 'active', null);
  banAccount('user:33', 'expired', -1);
  const result = listBannedAccounts();
  assert.strictEqual(result.length, 1);
  assert.strictEqual(result[0].key, 'user:32');
});

test('listBannedAccounts is sorted newest first', () => {
  // Force different bannedAt by directly calling with staggered timestamps via
  // two separate evaluateFlag calls using the service's public API.
  // We use the processFlaggedEntities path to trigger bans at slightly
  // different times; however, to guarantee ordering we manipulate the test
  // to check that the result contains both keys rather than relying on
  // sub-millisecond ordering.
  banAccount('user:40', 'first', null);
  banAccount('user:41', 'second', null);
  const result = listBannedAccounts();
  const keys = result.map(r => r.key);
  assert.ok(keys.includes('user:40'));
  assert.ok(keys.includes('user:41'));
  assert.strictEqual(result.length, 2);
  // Verify bannedAt is non-decreasing (sorted descending)
  assert.ok(result[0].bannedAt >= result[1].bannedAt);
});

// ─── processFlaggedEntities ────────────────────────────────────────────────────

test('processFlaggedEntities returns empty array when no flagged entities', () => {
  const result = processFlaggedEntities();
  assert.deepStrictEqual(result, []);
});

test('processFlaggedEntities bans entities meeting thresholds', () => {
  flaggedStore.push({ key: 'user:50', count: 10, severity: 'low', reasons: [] });
  const result = processFlaggedEntities();
  assert.strictEqual(result.length, 1);
  assert.strictEqual(result[0].key, 'user:50');
  assert.strictEqual(isBanned('user:50'), true);
});

test('processFlaggedEntities skips entities already banned', () => {
  flaggedStore.push({ key: 'user:51', count: 10, severity: 'low', reasons: [] });
  banAccount('user:51', 'pre-existing ban', null);
  const result = processFlaggedEntities();
  assert.strictEqual(result.length, 0);
});

test('processFlaggedEntities skips entities below thresholds', () => {
  flaggedStore.push({ key: 'user:52', count: 2, severity: 'medium', reasons: [] });
  const result = processFlaggedEntities();
  assert.strictEqual(result.length, 0);
  assert.strictEqual(isBanned('user:52'), false);
});

test('processFlaggedEntities handles multiple flagged entities', () => {
  flaggedStore.push({ key: 'user:60', count: 10, severity: 'low', reasons: [] });
  flaggedStore.push({ key: 'user:61', count: 3, severity: 'high', reasons: [] });
  flaggedStore.push({ key: 'user:62', count: 1, severity: 'low', reasons: [] });
  const result = processFlaggedEntities();
  assert.strictEqual(result.length, 2);
  assert.ok(isBanned('user:60'));
  assert.ok(isBanned('user:61'));
  assert.ok(!isBanned('user:62'));
});

// ─── Configuration ─────────────────────────────────────────────────────────────

test('updateConfig changes thresholds', () => {
  updateConfig({ highSeverityThreshold: 1 });
  const result = evaluateFlag('user:70', { count: 1, severity: 'high', reasons: [] });
  assert.strictEqual(result.banned, true);
});

test('resetConfig restores defaults', () => {
  updateConfig({ highSeverityThreshold: 1 });
  resetConfig();
  const cfg = getConfig();
  assert.strictEqual(cfg.highSeverityThreshold, DEFAULT_CONFIG.highSeverityThreshold);
});

test('getConfig returns a copy of config', () => {
  const cfg = getConfig();
  cfg.highSeverityThreshold = 999;
  assert.strictEqual(getConfig().highSeverityThreshold, DEFAULT_CONFIG.highSeverityThreshold);
});

// ─── clearAll ─────────────────────────────────────────────────────────────────

test('clearAll removes all bans', () => {
  banAccount('user:80', 'a', null);
  banAccount('user:81', 'b', null);
  clearAll();
  assert.strictEqual(listBannedAccounts().length, 0);
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('');
console.log('automatedBanService tests:');
console.log(`  ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
