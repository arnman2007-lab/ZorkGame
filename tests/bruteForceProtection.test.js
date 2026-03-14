'use strict';

/**
 * Tests for server/middleware/bruteForceProtection.js
 */

const assert = require('assert');
const {
  loginBruteForceMiddleware,
  resetForUsername,
  resetForIp,
  getAttemptInfo,
  clearAll,
  MAX_ATTEMPTS,
  LOCKOUT_DURATION_MS
} = require('../server/middleware/bruteForceProtection');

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

// Helpers to simulate Express req/res/next
function makeReq(login, ip = '127.0.0.1') {
  return {
    body: { login },
    headers: {},
    socket: { remoteAddress: ip }
  };
}

function makeRes() {
  const res = {
    _status: null,
    _json: null,
    _headers: {},
    status(code) { this._status = code; return this; },
    json(body) { this._json = body; return this; },
    set(name, value) { this._headers[name] = value; }
  };
  return res;
}

function runMiddleware(req, res) {
  return new Promise((resolve) => {
    loginBruteForceMiddleware(req, res, () => resolve('next'));
    // If res._status is set, the middleware short-circuited
    if (res._status) resolve('blocked');
  });
}

// ─── Constants ───────────────────────────────────────────────────────────────

test('MAX_ATTEMPTS is 5', () => {
  assert.strictEqual(MAX_ATTEMPTS, 5);
});

test('LOCKOUT_DURATION_MS is 15 minutes', () => {
  assert.strictEqual(LOCKOUT_DURATION_MS, 15 * 60 * 1000);
});

// ─── Pass-through (no history) ───────────────────────────────────────────────

test('allows request with no prior failures', () => {
  const req = makeReq('alice');
  const res = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.strictEqual(res._status, null);
});

test('attaches loginSuccess to req', () => {
  const req = makeReq('alice');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  assert.strictEqual(typeof req.loginSuccess, 'function');
});

test('attaches loginFailure to req', () => {
  const req = makeReq('alice');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  assert.strictEqual(typeof req.loginFailure, 'function');
});

// ─── Failure tracking ─────────────────────────────────────────────────────────

test('records failed attempts via loginFailure', () => {
  const req = makeReq('bob');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  req.loginFailure('bob');
  req.loginFailure('bob');
  const info = getAttemptInfo('bob');
  assert.strictEqual(info.count, 2);
  assert.strictEqual(info.lockedUntil, null);
});

test('no lock before MAX_ATTEMPTS failures', () => {
  const req = makeReq('carol');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  for (let i = 0; i < MAX_ATTEMPTS - 1; i++) {
    req.loginFailure('carol');
  }
  const info = getAttemptInfo('carol');
  assert.strictEqual(info.count, MAX_ATTEMPTS - 1);
  assert.strictEqual(info.lockedUntil, null);
});

test('locks account after MAX_ATTEMPTS failures', () => {
  const req = makeReq('dave');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    req.loginFailure('dave');
  }
  const info = getAttemptInfo('dave');
  assert.ok(info.lockedUntil > Date.now(), 'lockedUntil should be in the future');
});

// ─── Blocking locked accounts ─────────────────────────────────────────────────

test('blocks login when account is locked', () => {
  // First pass to get loginFailure attached
  const req1 = makeReq('eve', '10.0.0.1');
  const res1 = makeRes();
  loginBruteForceMiddleware(req1, res1, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    req1.loginFailure('eve');
  }

  // Second attempt should be blocked
  const req2 = makeReq('eve', '10.0.0.2'); // different IP to isolate username lock
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res2._status, 429);
  assert.strictEqual(res2._json.error.code, 'BRUTE_FORCE_ACCOUNT_LOCKED');
});

test('blocked response includes retryAfterSeconds', () => {
  const req1 = makeReq('frank', '10.0.1.1');
  const res1 = makeRes();
  loginBruteForceMiddleware(req1, res1, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    req1.loginFailure('frank');
  }

  const req2 = makeReq('frank', '10.0.1.2');
  const res2 = makeRes();
  loginBruteForceMiddleware(req2, res2, () => {});
  assert.ok(res2._json.error.retryAfterSeconds > 0);
  assert.ok(res2._headers['Retry-After']);
});

// ─── IP-based locking ─────────────────────────────────────────────────────────

test('locks IP after MAX_ATTEMPTS failures from same IP', () => {
  const ip = '192.168.1.100';
  // Record failures without a known username to force IP tracking
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const req = makeReq(`attempt${i}@example.com`, ip);
    const res = makeRes();
    loginBruteForceMiddleware(req, res, () => {});
    req.loginFailure(`attempt${i}@example.com`);
  }

  // Next request from same IP should be blocked
  const req2 = makeReq('newuser', ip);
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res2._status, 429);
  assert.strictEqual(res2._json.error.code, 'BRUTE_FORCE_IP_LOCKED');
});

// ─── Success reset ─────────────────────────────────────────────────────────────

test('loginSuccess resets username attempt counter', () => {
  const req = makeReq('grace');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  req.loginFailure('grace');
  req.loginFailure('grace');
  req.loginSuccess('grace');
  const info = getAttemptInfo('grace');
  assert.strictEqual(info, null);
});

test('account not locked after loginSuccess clears failures', () => {
  const req1 = makeReq('henry', '10.2.0.1');
  const res1 = makeRes();
  loginBruteForceMiddleware(req1, res1, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    req1.loginFailure('henry');
  }
  // Simulate admin unlock or success
  resetForUsername('henry');
  resetForIp('10.2.0.1');

  // Should now pass
  const req2 = makeReq('henry', '10.2.0.1');
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.strictEqual(res2._status, null);
});

// ─── Admin reset functions ────────────────────────────────────────────────────

test('resetForUsername clears attempts for that user', () => {
  const req = makeReq('ivan');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  req.loginFailure('ivan');
  req.loginFailure('ivan');
  resetForUsername('ivan');
  assert.strictEqual(getAttemptInfo('ivan'), null);
});

test('resetForIp clears IP attempts', () => {
  const ip = '10.3.0.1';
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const req = makeReq('user' + i, ip);
    const res = makeRes();
    loginBruteForceMiddleware(req, res, () => {});
    req.loginFailure('user' + i);
  }
  resetForIp(ip);

  // Should pass now
  const req2 = makeReq('newattempt', ip);
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

// ─── clearAll ────────────────────────────────────────────────────────────────

test('clearAll resets all state', () => {
  const req = makeReq('jill');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) req.loginFailure('jill');

  clearAll();
  assert.strictEqual(getAttemptInfo('jill'), null);

  // Should pass now
  const req2 = makeReq('jill');
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

// ─── Case insensitivity ───────────────────────────────────────────────────────

test('username matching is case-insensitive', () => {
  const req = makeReq('Alice');
  const res = makeRes();
  loginBruteForceMiddleware(req, res, () => {});
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    req.loginFailure('Alice');
  }

  // Check with different case
  const req2 = makeReq('alice', '10.4.0.2');
  const res2 = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req2, res2, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res2._status, 429);
});

// ─── Missing / empty login ────────────────────────────────────────────────────

test('allows request when login field is empty (no username to lock)', () => {
  const req = makeReq('', '127.0.0.2');
  const res = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

test('allows request when req.body is missing', () => {
  const req = { headers: {}, socket: { remoteAddress: '127.0.0.3' } };
  const res = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

// ─── X-Forwarded-For ─────────────────────────────────────────────────────────

test('uses X-Forwarded-For header for IP when present', () => {
  const ip = '203.0.113.1';
  const req = {
    body: { login: 'kate' },
    headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` },
    socket: { remoteAddress: '10.0.0.1' }
  };

  // Record enough failures from that forwarded IP
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const r = {
      body: { login: `user${i}` },
      headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` },
      socket: { remoteAddress: '10.0.0.1' }
    };
    const s = makeRes();
    loginBruteForceMiddleware(r, s, () => {});
    r.loginFailure(`user${i}`);
  }

  // Now try from same forwarded IP
  const res = makeRes();
  let nextCalled = false;
  loginBruteForceMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res._status, 429);
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\nBrute Force Protection Tests');
console.log('='.repeat(40));
// tests run above via test() calls
console.log('='.repeat(40));
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
