/**
 * Tests for adminSessionService.js
 */

const s = require('../server/services/adminSessionService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── createSession ────────────────────────────────────────────────────────────

section('createSession');
s.reset();

let r = s.createSession('1', 'admin');
assert(r.success, 'createSession succeeds');
assert(r.session !== undefined, 'returns session');
assert(typeof r.session.sessionId === 'string', 'sessionId is string');
assertEqual(r.session.userId, '1', 'userId stored');
assertEqual(r.session.level, 'admin', 'level stored');
assert(typeof r.session.createdAt === 'string', 'createdAt is string');
assert(typeof r.session.expiresAt === 'string', 'expiresAt is string');
assert(r.session.expiresAtMs > Date.now(), 'expiresAtMs is in the future');

r = s.createSession('2', 'super-admin', { ip: '10.0.0.1' });
assert(r.success, 'createSession with meta');
assertEqual(r.session.meta.ip, '10.0.0.1', 'meta stored');

// ─── validateSession ─────────────────────────────────────────────────────────

section('validateSession - valid');
s.reset();

r = s.createSession('1', 'admin');
const sid = r.session.sessionId;

const v = s.validateSession(sid);
assert(v.success, 'validateSession succeeds for valid session');
assertEqual(v.session.sessionId, sid, 'returns correct session');
assert(v.session.expiresAtMs >= r.session.expiresAtMs, 'expiresAtMs refreshed on validate (>=)');

// ─── validateSession - not found ─────────────────────────────────────────────

section('validateSession - not found');
s.reset();

r = s.validateSession('nonexistent_session_id');
assert(!r.success, 'fails for unknown sessionId');
assertEqual(r.error, s.SESSION_ERRORS.NOT_FOUND, 'error is session_not_found');

// ─── validateSession - expired ───────────────────────────────────────────────

section('validateSession - expired');
s.reset();
s.configure({ timeoutMs: 1 }); // 1ms timeout

r = s.createSession('1', 'admin');
const expiredId = r.session.sessionId;

// Wait for it to expire
const result = new Promise(resolve => setTimeout(() => {
  const v = s.validateSession(expiredId);
  resolve(v);
}, 5));

result.then(v => {
  assert(!v.success, 'expired session fails validation');
  assertEqual(v.error, s.SESSION_ERRORS.EXPIRED, 'error is session_expired');
  assert(s.getSession(expiredId) === null, 'expired session removed from store');

  s.configure({ timeoutMs: 30 * 60 * 1000 }); // restore
  runRemainingTests();
});

function runRemainingTests() {

// ─── terminateSession ─────────────────────────────────────────────────────────

section('terminateSession');
s.reset();

r = s.createSession('1', 'admin');
const toTerminate = r.session.sessionId;

let tr = s.terminateSession(toTerminate);
assert(tr.success, 'terminateSession succeeds');
assert(s.getSession(toTerminate) === null, 'session removed after termination');

tr = s.terminateSession(toTerminate);
assert(!tr.success, 'terminateSession fails for already-terminated session');
assertEqual(tr.error, s.SESSION_ERRORS.NOT_FOUND, 'error is session_not_found');

// ─── terminateUserSessions ────────────────────────────────────────────────────

section('terminateUserSessions');
s.reset();

s.createSession('10', 'admin');
s.createSession('10', 'admin');
s.createSession('20', 'moderator');

const count = s.terminateUserSessions('10');
assertEqual(count, 2, 'terminates all sessions for user 10');
assertEqual(s.getUserSessions('10').length, 0, 'no sessions remain for user 10');
assertEqual(s.getUserSessions('20').length, 1, 'user 20 sessions unaffected');

// ─── getSession ───────────────────────────────────────────────────────────────

section('getSession');
s.reset();

r = s.createSession('1', 'admin');
const sess = s.getSession(r.session.sessionId);
assert(sess !== null, 'getSession returns session');
assertEqual(sess.userId, '1', 'userId correct');

assert(s.getSession('nonexistent') === null, 'getSession null for unknown id');

// ─── getUserSessions ──────────────────────────────────────────────────────────

section('getUserSessions');
s.reset();

s.createSession('5', 'admin');
s.createSession('5', 'admin');
s.createSession('6', 'moderator');

const u5 = s.getUserSessions('5');
assertEqual(u5.length, 2, 'getUserSessions returns 2 sessions for user 5');
assert(u5.every(x => x.userId === '5'), 'all sessions belong to user 5');

assertEqual(s.getUserSessions('99').length, 0, 'getUserSessions returns empty for unknown user');

// ─── getActiveSessionCount ────────────────────────────────────────────────────

section('getActiveSessionCount');
s.reset();
assertEqual(s.getActiveSessionCount(), 0, 'starts at 0');
s.createSession('1', 'admin');
s.createSession('2', 'moderator');
assertEqual(s.getActiveSessionCount(), 2, 'count is 2 after 2 creations');

// ─── cleanupExpired ───────────────────────────────────────────────────────────

section('cleanupExpired');
s.reset();
s.configure({ timeoutMs: 1 });

s.createSession('1', 'admin');
s.createSession('2', 'moderator');

setTimeout(() => {
  const removed = s.cleanupExpired();
  assertEqual(removed, 2, 'cleanupExpired removes 2 expired sessions');
  assertEqual(s.getActiveSessionCount(), 0, 'no active sessions after cleanup');

  s.configure({ timeoutMs: 30 * 60 * 1000 });

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
s.reset();

const fired = {};
s.on(s.EVENTS.SESSION_CREATED, () => { fired.created = true; });
s.on(s.EVENTS.SESSION_REFRESHED, () => { fired.refreshed = true; });
s.on(s.EVENTS.SESSION_TERMINATED, () => { fired.terminated = true; });

const ev = s.createSession('1', 'admin');
assert(fired.created, 'SESSION_CREATED fires');

s.validateSession(ev.session.sessionId);
assert(fired.refreshed, 'SESSION_REFRESHED fires on validate');

s.terminateSession(ev.session.sessionId);
assert(fired.terminated, 'SESSION_TERMINATED fires');

// ─── configure / getConfig ───────────────────────────────────────────────────

section('configure / getConfig');
s.reset();
s.configure({ timeoutMs: 5000, maxSessions: 50 });
const cfg = s.getConfig();
assertEqual(cfg.timeoutMs, 5000, 'timeoutMs configured');
assertEqual(cfg.maxSessions, 50, 'maxSessions configured');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);

}, 5); // end cleanupExpired setTimeout
} // end runRemainingTests
