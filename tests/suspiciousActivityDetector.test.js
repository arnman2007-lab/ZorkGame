'use strict';

const assert = require('assert');
const {
  suspiciousActivityMiddleware,
  isFlagged,
  getFlagInfo,
  listFlagged,
  reportSuspiciousActivity,
  clearFlag,
  clearAll,
  updateConfig,
  resetConfig,
  getConfig,
  checkUserAgent,
  checkPath,
  checkRequestRate,
  checkCredentialStuffing,
  DEFAULT_CONFIG,
} = require('../server/middleware/suspiciousActivityDetector');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeReq(overrides = {}) {
  return {
    method: 'GET',
    originalUrl: '/api/test',
    url: '/api/test',
    headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': '10.0.0.1' },
    body: null,
    socket: { remoteAddress: '10.0.0.1' },
    ...overrides,
  };
}

function makeRes(statusCode = 200) {
  const res = { statusCode, _ended: false, _args: null };
  res.end = function (...args) {
    res._ended = true;
    res._args = args;
  };
  return res;
}

function runMiddleware(req, res) {
  return new Promise((resolve) => {
    suspiciousActivityMiddleware(req, res, () => {
      // Simulate response completion
      res.end();
      resolve();
    });
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

clearAll();
resetConfig();

// checkUserAgent
assert.strictEqual(checkUserAgent('sqlmap/1.0'), 'Suspicious User-Agent: sqlmap');
assert.strictEqual(checkUserAgent('Nikto/2.1'), 'Suspicious User-Agent: nikto');
assert.strictEqual(checkUserAgent('Mozilla/5.0'), null);
assert.strictEqual(checkUserAgent(''), null);
assert.strictEqual(checkUserAgent(null), null);
assert.ok(checkUserAgent('gobuster/3.0').includes('gobuster'));
console.log('checkUserAgent: 6 tests passed');

// checkPath
assert.ok(checkPath('../etc/passwd').includes('path'));
assert.ok(checkPath('/etc/passwd').includes('path'));
assert.ok(checkPath('/proc/version').includes('path'));
assert.ok(checkPath('/?q=<script>alert(1)</script>').includes('path'));
assert.ok(checkPath('/search?q=union+select+1').includes('path'));
assert.ok(checkPath('/wp-admin/').includes('path'));
assert.ok(checkPath('/.git/config').includes('path'));
assert.ok(checkPath('/.env').includes('path'));
assert.strictEqual(checkPath('/api/characters'), null);
assert.strictEqual(checkPath('/api/auth/login'), null);
assert.strictEqual(checkPath(''), null);
assert.strictEqual(checkPath(null), null);
console.log('checkPath: 12 tests passed');

// checkRequestRate — normal traffic
{
  clearAll();
  const ip = '1.2.3.4';
  for (let i = 0; i < 10; i++) checkRequestRate(ip, 200);
  const reasons = checkRequestRate(ip, 200);
  assert.strictEqual(reasons.length, 0, 'Low request count should not trigger');
}
console.log('checkRequestRate - low traffic: passed');

// checkRequestRate — high traffic
{
  clearAll();
  updateConfig({ maxRequestsPerWindow: 5, windowMs: 60000 });
  const ip = '1.2.3.5';
  for (let i = 0; i < 6; i++) checkRequestRate(ip, 200);
  const reasons = checkRequestRate(ip, 200);
  assert.ok(reasons.some(r => r.includes('High request rate')));
  resetConfig();
}
console.log('checkRequestRate - high traffic: passed');

// checkRequestRate — high error rate
{
  clearAll();
  updateConfig({ maxErrorsPerWindow: 5, windowMs: 60000 });
  const ip = '1.2.3.6';
  for (let i = 0; i < 6; i++) checkRequestRate(ip, 404);
  const reasons = checkRequestRate(ip, 400);
  assert.ok(reasons.some(r => r.includes('High error rate')));
  resetConfig();
}
console.log('checkRequestRate - high error rate: passed');

// checkCredentialStuffing — below threshold
{
  clearAll();
  updateConfig({ maxUniqueUsernamesPerIp: 3, credentialStuffingWindowMs: 60000 });
  const ip = '2.2.2.1';
  checkCredentialStuffing(ip, 'alice');
  checkCredentialStuffing(ip, 'bob');
  const result = checkCredentialStuffing(ip, 'carol');
  assert.strictEqual(result, null, 'At-threshold (3) should not flag yet');
  resetConfig();
}
console.log('checkCredentialStuffing - below threshold: passed');

// checkCredentialStuffing — above threshold
{
  clearAll();
  updateConfig({ maxUniqueUsernamesPerIp: 3, credentialStuffingWindowMs: 60000 });
  const ip = '2.2.2.2';
  checkCredentialStuffing(ip, 'alice');
  checkCredentialStuffing(ip, 'bob');
  checkCredentialStuffing(ip, 'carol');
  const result = checkCredentialStuffing(ip, 'dave');
  assert.ok(result && result.includes('Credential stuffing'));
  resetConfig();
}
console.log('checkCredentialStuffing - above threshold: passed');

// checkCredentialStuffing — case insensitive dedup
{
  clearAll();
  updateConfig({ maxUniqueUsernamesPerIp: 3, credentialStuffingWindowMs: 60000 });
  const ip = '2.2.2.3';
  checkCredentialStuffing(ip, 'Alice');
  checkCredentialStuffing(ip, 'ALICE');
  const result = checkCredentialStuffing(ip, 'alice');
  assert.strictEqual(result, null, 'Same username in different cases should be deduplicated');
  resetConfig();
}
console.log('checkCredentialStuffing - case dedup: passed');

// checkCredentialStuffing — null username
{
  clearAll();
  const result = checkCredentialStuffing('3.3.3.3', null);
  assert.strictEqual(result, null);
}
console.log('checkCredentialStuffing - null username: passed');

// reportSuspiciousActivity
{
  clearAll();
  reportSuspiciousActivity('5.5.5.5', 'Test reason', 'low');
  assert.ok(isFlagged('5.5.5.5'));
  const info = getFlagInfo('5.5.5.5');
  assert.strictEqual(info.severity, 'low');
  assert.ok(info.reasons.includes('Test reason'));
  assert.strictEqual(info.count, 1);
}
console.log('reportSuspiciousActivity: passed');

// Multiple flags accumulate
{
  clearAll();
  reportSuspiciousActivity('6.6.6.6', 'Reason A', 'low');
  reportSuspiciousActivity('6.6.6.6', 'Reason B', 'medium');
  const info = getFlagInfo('6.6.6.6');
  assert.strictEqual(info.reasons.length, 2);
  assert.strictEqual(info.severity, 'medium'); // escalated
  assert.strictEqual(info.count, 2);
}
console.log('Multiple flags accumulate: passed');

// Severity escalation to high
{
  clearAll();
  reportSuspiciousActivity('7.7.7.7', 'low reason', 'low');
  reportSuspiciousActivity('7.7.7.7', 'high reason', 'high');
  const info = getFlagInfo('7.7.7.7');
  assert.strictEqual(info.severity, 'high');
}
console.log('Severity escalation to high: passed');

// Duplicate reason dedup
{
  clearAll();
  reportSuspiciousActivity('8.8.8.8', 'Same reason', 'medium');
  reportSuspiciousActivity('8.8.8.8', 'Same reason', 'medium');
  const info = getFlagInfo('8.8.8.8');
  assert.strictEqual(info.reasons.length, 1);
  assert.strictEqual(info.count, 2);
}
console.log('Duplicate reason dedup: passed');

// clearFlag
{
  clearAll();
  reportSuspiciousActivity('9.9.9.9', 'test', 'low');
  assert.ok(isFlagged('9.9.9.9'));
  clearFlag('9.9.9.9');
  assert.ok(!isFlagged('9.9.9.9'));
}
console.log('clearFlag: passed');

// listFlagged
{
  clearAll();
  reportSuspiciousActivity('10.0.0.1', 'reason A', 'low');
  reportSuspiciousActivity('10.0.0.2', 'reason B', 'high');
  const all = listFlagged();
  assert.strictEqual(all.length, 2);
  const high = listFlagged({ severity: 'high' });
  assert.strictEqual(high.length, 1);
  assert.strictEqual(high[0].key, '10.0.0.2');
}
console.log('listFlagged: passed');

// isFlagged returns false for unknown key
{
  clearAll();
  assert.ok(!isFlagged('0.0.0.0'));
}
console.log('isFlagged - unknown key: passed');

// getFlagInfo returns null for unknown key
{
  clearAll();
  assert.strictEqual(getFlagInfo('0.0.0.0'), null);
}
console.log('getFlagInfo - unknown key: passed');

// TTL expiry
{
  clearAll();
  updateConfig({ flagTtlMs: 1 }); // expire after 1ms
  reportSuspiciousActivity('11.0.0.1', 'old reason', 'low');
  // Wait 2ms (in Node.js this is synchronous but setImmediate ensures event loop ticks)
  const start = Date.now();
  while (Date.now() - start < 5) { /* busy wait 5ms */ }
  assert.ok(!isFlagged('11.0.0.1'), 'Should have expired');
  resetConfig();
}
console.log('TTL expiry: passed');

// updateConfig / getConfig / resetConfig
{
  updateConfig({ maxRequestsPerWindow: 999 });
  assert.strictEqual(getConfig().maxRequestsPerWindow, 999);
  resetConfig();
  assert.strictEqual(getConfig().maxRequestsPerWindow, DEFAULT_CONFIG.maxRequestsPerWindow);
}
console.log('updateConfig/getConfig/resetConfig: passed');

// Middleware — allows request through (non-blocking)
(async () => {
  clearAll();
  const req = makeReq();
  const res = makeRes(200);
  let nextCalled = false;
  await new Promise(resolve => {
    suspiciousActivityMiddleware(req, res, () => {
      nextCalled = true;
      res.end();
      resolve();
    });
  });
  assert.ok(nextCalled, 'Middleware must call next()');
  console.log('Middleware non-blocking: passed');

  // Middleware — flags suspicious User-Agent
  clearAll();
  const req2 = makeReq({ headers: { 'user-agent': 'sqlmap/1.4', 'x-forwarded-for': '20.0.0.1' } });
  const res2 = makeRes(200);
  await runMiddleware(req2, res2);
  assert.ok(isFlagged('20.0.0.1'), 'sqlmap UA should flag the IP');
  console.log('Middleware flags sqlmap UA: passed');

  // Middleware — flags suspicious path
  clearAll();
  const req3 = makeReq({
    originalUrl: '/api/search?q=<script>alert(1)</script>',
    headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': '21.0.0.1' }
  });
  const res3 = makeRes(200);
  await runMiddleware(req3, res3);
  assert.ok(isFlagged('21.0.0.1'), 'XSS path should flag the IP');
  console.log('Middleware flags XSS path: passed');

  // Middleware — does not flag clean request
  clearAll();
  const req4 = makeReq({ headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': '22.0.0.1' } });
  const res4 = makeRes(200);
  await runMiddleware(req4, res4);
  assert.ok(!isFlagged('22.0.0.1'), 'Clean request should not be flagged');
  console.log('Middleware clean request: passed');

  // Middleware — flags high request rate after threshold
  clearAll();
  updateConfig({ maxRequestsPerWindow: 3, windowMs: 60000 });
  const ip5 = '23.0.0.1';
  for (let i = 0; i < 5; i++) {
    const r = makeReq({ headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': ip5 } });
    const s = makeRes(200);
    await runMiddleware(r, s);
  }
  assert.ok(isFlagged(ip5), 'High request rate should flag IP');
  resetConfig();
  console.log('Middleware flags high request rate: passed');

  // Middleware — credential stuffing via auth endpoint
  clearAll();
  updateConfig({ maxUniqueUsernamesPerIp: 2, credentialStuffingWindowMs: 60000 });
  const ip6 = '24.0.0.1';
  const users = ['alice', 'bob', 'carol'];
  for (const user of users) {
    const r = makeReq({
      method: 'POST',
      originalUrl: '/api/auth/login',
      headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': ip6 },
      body: { login: user }
    });
    const s = makeRes(401);
    await runMiddleware(r, s);
  }
  assert.ok(isFlagged(ip6), 'Credential stuffing should flag IP');
  resetConfig();
  console.log('Middleware flags credential stuffing: passed');

  // reportSuspiciousActivity via game logic
  clearAll();
  reportSuspiciousActivity('user:42', 'Movement speed too high', 'high');
  assert.ok(isFlagged('user:42'));
  const info = getFlagInfo('user:42');
  assert.strictEqual(info.severity, 'high');
  console.log('reportSuspiciousActivity for game logic: passed');

  console.log('\nAll suspicious activity detector tests passed!');
})().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
