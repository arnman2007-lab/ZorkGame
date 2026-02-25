/**
 * Tests for kick functionality in adminPlayerService.js
 */

const p = require('../server/services/adminPlayerService');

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

// ─── kickPlayer — basic ──────────────────────────────────────────────────────

section('kickPlayer — basic success');
p.reset();

let r = p.kickPlayer({ actorAdminId: 'admin1', targetUserId: 'user1', reason: 'AFK farming', username: 'Alice' });
assert(r.success, 'kickPlayer returns success');
assert(r.kick !== undefined, 'kick record returned');
assertEqual(r.kick.targetUserId, 'user1', 'targetUserId stored');
assertEqual(r.kick.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.kick.reason, 'AFK farming', 'reason stored');
assertEqual(r.kick.username, 'Alice', 'username stored');
assert(typeof r.kick.kickedAt === 'string', 'kickedAt is a string timestamp');
assert(typeof r.kick.id === 'number', 'kick has numeric id');

section('kickPlayer — IDs are stringified');
p.reset();
r = p.kickPlayer({ actorAdminId: 42, targetUserId: 99, reason: 'test' });
assert(r.success, 'numeric IDs accepted');
assertEqual(r.kick.actorAdminId, '42', 'actorAdminId stringified');
assertEqual(r.kick.targetUserId, '99', 'targetUserId stringified');

section('kickPlayer — default reason');
p.reset();
r = p.kickPlayer({ actorAdminId: 'admin1', targetUserId: 'user2' });
assert(r.success, 'kick without reason succeeds');
assertEqual(r.kick.reason, 'No reason provided', 'default reason applied');
assertEqual(r.kick.username, null, 'username null when not provided');

section('kickPlayer — missing actor');
p.reset();
r = p.kickPlayer({ targetUserId: 'user1', reason: 'test' });
assert(!r.success, 'fails when actorAdminId missing');
assertEqual(r.error, 'actor_required', 'actor_required error code');

r = p.kickPlayer({ actorAdminId: null, targetUserId: 'user1' });
assert(!r.success, 'fails when actorAdminId null');

section('kickPlayer — missing target');
p.reset();
r = p.kickPlayer({ actorAdminId: 'admin1' });
assert(!r.success, 'fails when targetUserId missing');
assertEqual(r.error, 'target_required', 'target_required error code');

r = p.kickPlayer({ actorAdminId: 'admin1', targetUserId: null });
assert(!r.success, 'fails when targetUserId null');

section('kickPlayer — ID auto-increment');
p.reset();
const k1 = p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u1' });
const k2 = p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u2' });
const k3 = p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u3' });
assertEqual(k1.kick.id, 1, 'first kick id = 1');
assertEqual(k2.kick.id, 2, 'second kick id = 2');
assertEqual(k3.kick.id, 3, 'third kick id = 3');

// ─── getKickLog — no filter ──────────────────────────────────────────────────

section('getKickLog — no filter');
p.reset();
p.kickPlayer({ actorAdminId: 'a1', targetUserId: 'u1', reason: 'r1' });
p.kickPlayer({ actorAdminId: 'a2', targetUserId: 'u2', reason: 'r2' });
p.kickPlayer({ actorAdminId: 'a1', targetUserId: 'u3', reason: 'r3' });

const all = p.getKickLog();
assertEqual(all.length, 3, 'getKickLog returns all 3 entries');
// Newest first
assertEqual(all[0].targetUserId, 'u3', 'newest entry first');
assertEqual(all[2].targetUserId, 'u1', 'oldest entry last');

section('getKickLog — filter by targetUserId');
p.reset();
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'alice', reason: '1' });
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'bob', reason: '2' });
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'alice', reason: '3' });

const aliceKicks = p.getKickLog({ targetUserId: 'alice' });
assertEqual(aliceKicks.length, 2, 'filters by targetUserId — 2 alice kicks');
assert(aliceKicks.every(k => k.targetUserId === 'alice'), 'all entries are alice');

section('getKickLog — filter by adminId');
p.reset();
p.kickPlayer({ actorAdminId: 'mod1', targetUserId: 'u1' });
p.kickPlayer({ actorAdminId: 'mod2', targetUserId: 'u2' });
p.kickPlayer({ actorAdminId: 'mod1', targetUserId: 'u3' });

const mod1Kicks = p.getKickLog({ adminId: 'mod1' });
assertEqual(mod1Kicks.length, 2, 'filters by adminId — 2 mod1 kicks');
assert(mod1Kicks.every(k => k.actorAdminId === 'mod1'), 'all entries by mod1');

section('getKickLog — pagination (limit/offset)');
p.reset();
for (let i = 1; i <= 10; i++) {
  p.kickPlayer({ actorAdminId: 'a', targetUserId: `u${i}` });
}

const page1 = p.getKickLog({ limit: 3, offset: 0 });
assertEqual(page1.length, 3, 'limit=3 returns 3 entries');

const page2 = p.getKickLog({ limit: 3, offset: 3 });
assertEqual(page2.length, 3, 'offset=3 returns next 3 entries');
assert(page1[0].id !== page2[0].id, 'pages are non-overlapping');

const lastPage = p.getKickLog({ limit: 5, offset: 8 });
assertEqual(lastPage.length, 2, 'last page returns remaining 2');

// ─── countKicks ───────────────────────────────────────────────────────────────

section('countKicks — no filter');
p.reset();
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u1' });
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u2' });
assertEqual(p.countKicks(), 2, 'countKicks returns 2');

section('countKicks — filtered');
p.reset();
p.kickPlayer({ actorAdminId: 'admin1', targetUserId: 'user1' });
p.kickPlayer({ actorAdminId: 'admin1', targetUserId: 'user2' });
p.kickPlayer({ actorAdminId: 'admin2', targetUserId: 'user1' });

assertEqual(p.countKicks({ targetUserId: 'user1' }), 2, 'countKicks by targetUserId=2');
assertEqual(p.countKicks({ adminId: 'admin1' }), 2, 'countKicks by adminId=2');
assertEqual(p.countKicks({ adminId: 'admin2' }), 1, 'countKicks by adminId=1');
assertEqual(p.countKicks({ targetUserId: 'user2' }), 1, 'countKicks by targetUserId=1');

// ─── getLastKick ──────────────────────────────────────────────────────────────

section('getLastKick');
p.reset();
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'alice', reason: 'first' });
p.kickPlayer({ actorAdminId: 'b', targetUserId: 'bob', reason: 'bob kick' });
p.kickPlayer({ actorAdminId: 'c', targetUserId: 'alice', reason: 'second' });

const last = p.getLastKick('alice');
assert(last !== null, 'getLastKick finds record');
assertEqual(last.reason, 'second', 'getLastKick returns most recent kick');
assertEqual(last.actorAdminId, 'c', 'correct admin on last kick');

assert(p.getLastKick('nobody') === null, 'getLastKick null for unknown user');

section('getLastKick — numeric userId');
p.reset();
p.kickPlayer({ actorAdminId: 1, targetUserId: 5, reason: 'test' });
const lk = p.getLastKick(5);
assert(lk !== null, 'getLastKick works with numeric userId');
assertEqual(lk.targetUserId, '5', 'id stringified in record');

// ─── reset clears kick log ────────────────────────────────────────────────────

section('reset clears kick data');
p.reset();
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u' });
assertEqual(p.countKicks(), 1, 'kick recorded before reset');
p.reset();
assertEqual(p.countKicks(), 0, 'countKicks 0 after reset');
assert(p.getLastKick('u') === null, 'getLastKick null after reset');

// ID resets after reset
const rk = p.kickPlayer({ actorAdminId: 'a', targetUserId: 'u' });
assertEqual(rk.kick.id, 1, 'id restarts at 1 after reset');

// ─── PLAYER_KICKED event ──────────────────────────────────────────────────────

section('PLAYER_KICKED event');
p.reset();
let kickedEvent = null;
p.on(p.EVENTS.PLAYER_KICKED, (data) => { kickedEvent = data; });
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'ev_user', reason: 'event test' });
assert(kickedEvent !== null, 'PLAYER_KICKED event fires');
assertEqual(kickedEvent.targetUserId, 'ev_user', 'event carries targetUserId');
assert(kickedEvent.kick !== undefined, 'event carries kick record');

// ─── kick does not affect ban status ──────────────────────────────────────────

section('kick is independent of ban');
p.reset();
p.kickPlayer({ actorAdminId: 'a', targetUserId: 'player1', reason: 'disruptive' });
assert(!p.isBanned('player1'), 'kick does not ban player');
assertEqual(p.countKicks({ targetUserId: 'player1' }), 1, 'kick recorded');
assertEqual(p.listBans().length, 0, 'ban list still empty');

// ─── multiple kicks for same player ──────────────────────────────────────────

section('multiple kicks for same player');
p.reset();
for (let i = 1; i <= 5; i++) {
  p.kickPlayer({ actorAdminId: 'admin', targetUserId: 'repeat_offender', reason: `offense ${i}` });
}
assertEqual(p.countKicks({ targetUserId: 'repeat_offender' }), 5, '5 kicks recorded for repeat offender');
const lastRepeat = p.getLastKick('repeat_offender');
assertEqual(lastRepeat.reason, 'offense 5', 'last kick is offense 5');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
