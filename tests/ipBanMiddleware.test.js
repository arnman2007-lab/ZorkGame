'use strict';

/**
 * Tests for server/middleware/ipBanMiddleware.js
 */

const assert = require('assert');
const {
  ipBanMiddleware,
  banIp,
  unbanIp,
  getBanInfo,
  isIpBanned,
  listBans,
  clearAll
} = require('../server/middleware/ipBanMiddleware');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    clearAll();
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function makeReq(ip, forwardedFor) {
  return {
    headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
    socket: { remoteAddress: ip }
  };
}

function makeRes() {
  return {
    _status: null,
    _json: null,
    status(code) { this._status = code; return this; },
    json(body) { this._json = body; return this; }
  };
}

// ─── banIp / getBanInfo ───────────────────────────────────────────────────────

test('getBanInfo returns null for unknown IP', () => {
  assert.strictEqual(getBanInfo('1.2.3.4'), null);
});

test('banIp creates a permanent ban (expiresAt null)', () => {
  banIp('1.2.3.4', 'spammer');
  const info = getBanInfo('1.2.3.4');
  assert.ok(info !== null);
  assert.strictEqual(info.reason, 'spammer');
  assert.strictEqual(info.expiresAt, null);
  assert.ok(info.bannedAt <= Date.now());
});

test('banIp creates a temporary ban with correct expiresAt', () => {
  const before = Date.now();
  banIp('2.3.4.5', 'temp', 60000);
  const info = getBanInfo('2.3.4.5');
  assert.ok(info !== null);
  assert.ok(info.expiresAt >= before + 60000 - 5); // allow 5ms drift
  assert.ok(info.expiresAt <= Date.now() + 60001);
});

test('temporary ban is treated as expired after expiresAt', () => {
  banIp('3.4.5.6', 'short', 1); // 1ms duration
  // Manually backdate the ban so it's expired
  const ban = require('../server/middleware/ipBanMiddleware');
  // Simulate expiry by using a past timestamp via re-ban trick
  banIp('3.4.5.6', 'expired', -1000); // negative duration = already expired
  const info = getBanInfo('3.4.5.6');
  assert.strictEqual(info, null);
});

test('getBanInfo returns a copy, not internal reference', () => {
  banIp('4.5.6.7', 'test');
  const info = getBanInfo('4.5.6.7');
  info.reason = 'mutated';
  const info2 = getBanInfo('4.5.6.7');
  assert.strictEqual(info2.reason, 'test');
});

// ─── unbanIp ─────────────────────────────────────────────────────────────────

test('unbanIp removes ban and returns true', () => {
  banIp('5.6.7.8', 'reason');
  const result = unbanIp('5.6.7.8');
  assert.strictEqual(result, true);
  assert.strictEqual(getBanInfo('5.6.7.8'), null);
});

test('unbanIp returns false for unknown IP', () => {
  const result = unbanIp('9.9.9.9');
  assert.strictEqual(result, false);
});

// ─── isIpBanned ──────────────────────────────────────────────────────────────

test('isIpBanned returns true for banned IP', () => {
  banIp('10.0.0.1', 'banned');
  assert.strictEqual(isIpBanned('10.0.0.1'), true);
});

test('isIpBanned returns false for unbanned IP', () => {
  assert.strictEqual(isIpBanned('10.0.0.2'), false);
});

test('isIpBanned returns false after unban', () => {
  banIp('10.0.0.3');
  unbanIp('10.0.0.3');
  assert.strictEqual(isIpBanned('10.0.0.3'), false);
});

// ─── listBans ────────────────────────────────────────────────────────────────

test('listBans returns empty array when no bans', () => {
  const bans = listBans();
  assert.ok(Array.isArray(bans));
  assert.strictEqual(bans.length, 0);
});

test('listBans returns all active bans', () => {
  banIp('11.0.0.1', 'first');
  banIp('11.0.0.2', 'second');
  const bans = listBans();
  assert.strictEqual(bans.length, 2);
  const ips = bans.map(b => b.ip);
  assert.ok(ips.includes('11.0.0.1'));
  assert.ok(ips.includes('11.0.0.2'));
});

test('listBans prunes expired temporary bans', () => {
  banIp('12.0.0.1', 'permanent');
  banIp('12.0.0.2', 'expired', -1000); // already expired
  const bans = listBans();
  assert.strictEqual(bans.length, 1);
  assert.strictEqual(bans[0].ip, '12.0.0.1');
});

test('listBans entries have ip, reason, bannedAt, expiresAt fields', () => {
  banIp('13.0.0.1', 'test');
  const bans = listBans();
  assert.strictEqual(bans.length, 1);
  assert.ok('ip' in bans[0]);
  assert.ok('reason' in bans[0]);
  assert.ok('bannedAt' in bans[0]);
  assert.ok('expiresAt' in bans[0]);
});

// ─── clearAll ────────────────────────────────────────────────────────────────

test('clearAll removes all bans', () => {
  banIp('14.0.0.1');
  banIp('14.0.0.2');
  clearAll();
  assert.strictEqual(listBans().length, 0);
});

// ─── Middleware ───────────────────────────────────────────────────────────────

test('middleware calls next() for non-banned IP', () => {
  const req = makeReq('20.0.0.1');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.strictEqual(res._status, null);
});

test('middleware returns 403 for banned IP', () => {
  banIp('20.0.0.2', 'cheater');
  const req = makeReq('20.0.0.2');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res._status, 403);
});

test('middleware 403 response includes IP_BANNED code', () => {
  banIp('20.0.0.3', 'bot');
  const req = makeReq('20.0.0.3');
  const res = makeRes();
  ipBanMiddleware(req, res, () => {});
  assert.strictEqual(res._json.status, 'error');
  assert.strictEqual(res._json.error.code, 'IP_BANNED');
});

test('middleware includes ban reason in response', () => {
  banIp('20.0.0.4', 'abusive player');
  const req = makeReq('20.0.0.4');
  const res = makeRes();
  ipBanMiddleware(req, res, () => {});
  assert.strictEqual(res._json.error.reason, 'abusive player');
});

test('middleware allows request after unban', () => {
  banIp('20.0.0.5');
  unbanIp('20.0.0.5');
  const req = makeReq('20.0.0.5');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

test('middleware allows request after temporary ban expires', () => {
  banIp('20.0.0.6', 'temp', -1000); // already expired
  const req = makeReq('20.0.0.6');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

// ─── X-Forwarded-For ─────────────────────────────────────────────────────────

test('middleware uses X-Forwarded-For header for IP check', () => {
  banIp('30.0.0.1', 'vpn abuser');
  const req = makeReq('10.0.0.1', '30.0.0.1, 10.0.0.1');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res._status, 403);
});

test('middleware uses socket address when no X-Forwarded-For', () => {
  banIp('40.0.0.1', 'direct');
  const req = makeReq('40.0.0.1');
  const res = makeRes();
  let nextCalled = false;
  ipBanMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
});

// ─── IP normalisation ─────────────────────────────────────────────────────────

test('banIp and getBanInfo trim whitespace from IP', () => {
  banIp('  50.0.0.1  ', 'test');
  const info = getBanInfo('50.0.0.1');
  assert.ok(info !== null);
});

test('unbanIp with trimmed IP removes ban stored with spaces', () => {
  banIp('  51.0.0.1  ');
  const removed = unbanIp('51.0.0.1');
  assert.strictEqual(removed, true);
});

// ─── Edge cases ──────────────────────────────────────────────────────────────

test('banIp with no reason stores empty string', () => {
  banIp('60.0.0.1');
  const info = getBanInfo('60.0.0.1');
  assert.strictEqual(info.reason, '');
});

test('re-banning an IP overwrites the previous ban', () => {
  banIp('61.0.0.1', 'first reason');
  banIp('61.0.0.1', 'second reason');
  const info = getBanInfo('61.0.0.1');
  assert.strictEqual(info.reason, 'second reason');
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\nIP Ban Middleware Tests');
console.log('='.repeat(40));
console.log('='.repeat(40));
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
