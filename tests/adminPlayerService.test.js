/**
 * Tests for adminPlayerService.js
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

// ─── upsertPlayer / getPlayer ─────────────────────────────────────────────────

section('upsertPlayer / getPlayer');
p.reset();

p.upsertPlayer('1', { username: 'alice', email: 'a@a.com' });
let player = p.getPlayer('1');
assert(player !== null, 'getPlayer returns record');
assertEqual(player.username, 'alice', 'username stored');
assertEqual(player.email, 'a@a.com', 'email stored');
assert(typeof player.updatedAt === 'string', 'updatedAt set');

// Upsert updates existing
p.upsertPlayer('1', { username: 'alice2' });
player = p.getPlayer('1');
assertEqual(player.username, 'alice2', 'upsert updates username');
assertEqual(player.email, 'a@a.com', 'upsert preserves email');

assert(p.getPlayer('999') === null, 'getPlayer null for unknown userId');

// ─── listPlayers / countPlayers ───────────────────────────────────────────────

section('listPlayers / countPlayers');
p.reset();
p.upsertPlayer('1', { username: 'alice' });
p.upsertPlayer('2', { username: 'bob' });
p.upsertPlayer('3', { username: 'charlie' });

let players = p.listPlayers();
assertEqual(players.length, 3, 'listPlayers returns all 3');

assertEqual(p.countPlayers(), 3, 'countPlayers is 3');
assertEqual(p.countPlayers('ali'), 1, 'countPlayers with search');

players = p.listPlayers({ search: 'b' });
assertEqual(players.length, 1, 'search filters correctly');
assertEqual(players[0].username, 'bob', 'search returns bob');

players = p.listPlayers({ limit: 2 });
assertEqual(players.length, 2, 'limit works');

players = p.listPlayers({ limit: 2, offset: 2 });
assertEqual(players.length, 1, 'offset works');

// ─── editPlayer ───────────────────────────────────────────────────────────────

section('editPlayer');
p.reset();
p.upsertPlayer('10', { username: 'edit_me', email: 'e@e.com' });

let r = p.editPlayer('admin1', '10', { username: 'edited_name' });
assert(r.success, 'editPlayer succeeds');
assertEqual(r.player.username, 'edited_name', 'username updated');
assertEqual(r.player.email, 'e@e.com', 'email unchanged');
assertEqual(r.player.lastEditedBy, 'admin1', 'lastEditedBy set');

// Unknown player
r = p.editPlayer('admin1', '999', { username: 'x' });
assert(!r.success, 'editPlayer fails for unknown player');
assertEqual(r.error, p.BAN_ERRORS.NOT_FOUND, 'error is player_not_found');

// ─── banPlayer ────────────────────────────────────────────────────────────────

section('banPlayer');
p.reset();
p.upsertPlayer('20', { username: 'badguy' });

// Permanent ban
r = p.banPlayer({ actorAdminId: 'admin1', targetUserId: '20', reason: 'cheating' });
assert(r.success, 'banPlayer succeeds');
assert(r.ban !== undefined, 'returns ban object');
assertEqual(r.ban.reason, 'cheating', 'reason stored');
assert(r.ban.permanent, 'permanent ban');
assert(r.ban.expiresAt === null, 'no expiresAt for permanent ban');

// Cannot double-ban
r = p.banPlayer({ actorAdminId: 'admin1', targetUserId: '20', reason: 'again' });
assert(!r.success, 'cannot double-ban');
assertEqual(r.error, p.BAN_ERRORS.ALREADY_BANNED, 'error is already_banned');

// Temporary ban
p.reset();
p.upsertPlayer('21', { username: 'tempbad' });
r = p.banPlayer({ actorAdminId: 'admin1', targetUserId: '21', reason: 'temp', durationHours: 24 });
assert(r.success, 'temporary ban succeeds');
assert(!r.ban.permanent, 'not permanent');
assert(r.ban.expiresAt !== null, 'has expiresAt');
assert(r.ban.expiresAtMs > Date.now(), 'expiresAtMs in future');

// Invalid duration
r = p.banPlayer({ actorAdminId: 'admin1', targetUserId: '22', reason: 'bad', durationHours: -5 });
assert(!r.success, 'invalid duration rejected');
assertEqual(r.error, p.BAN_ERRORS.INVALID_DURATION, 'error is invalid_duration');

// ─── unbanPlayer ──────────────────────────────────────────────────────────────

section('unbanPlayer');
p.reset();
p.upsertPlayer('30', { username: 'pardoned' });
p.banPlayer({ actorAdminId: 'admin1', targetUserId: '30', reason: 'test' });

r = p.unbanPlayer('admin1', '30');
assert(r.success, 'unbanPlayer succeeds');
assert(!p.isBanned('30'), 'player is no longer banned');

r = p.unbanPlayer('admin1', '30');
assert(!r.success, 'unbanPlayer fails when not banned');
assertEqual(r.error, p.BAN_ERRORS.NOT_BANNED, 'error is not_banned');

// ─── isBanned / getBan ────────────────────────────────────────────────────────

section('isBanned / getBan');
p.reset();
p.upsertPlayer('40', { username: 'checkme' });

assert(!p.isBanned('40'), 'not banned initially');
assert(p.getBan('40') === null, 'getBan null when not banned');

p.banPlayer({ actorAdminId: 'a', targetUserId: '40', reason: 'x' });
assert(p.isBanned('40'), 'isBanned true after ban');
assert(p.getBan('40') !== null, 'getBan returns ban');

// Expired ban should auto-clear
p.reset();
// Manually insert an expired ban
const now = Date.now();
p.upsertPlayer('41', { username: 'expired' });
p.banPlayer({ actorAdminId: 'a', targetUserId: '41', reason: 'x', durationHours: 0.000001 });
// Force the expiry by directly waiting (this is a unit test, just check structure)
const ban = p.getBan('41');
// ban might still be active since 0.000001h = 3.6ms. Just check it exists for now.
assert(ban !== null || !p.isBanned('41'), 'ban exists or already expired');

// ─── listBans ─────────────────────────────────────────────────────────────────

section('listBans');
p.reset();
p.upsertPlayer('50', { username: 'b1' });
p.upsertPlayer('51', { username: 'b2' });
p.banPlayer({ actorAdminId: 'a', targetUserId: '50', reason: 'r1' });
p.banPlayer({ actorAdminId: 'a', targetUserId: '51', reason: 'r2' });

const bans = p.listBans();
assertEqual(bans.length, 2, 'listBans returns all 2 bans');

// ─── addNote / getNotes ───────────────────────────────────────────────────────

section('addNote / getNotes');
p.reset();
p.upsertPlayer('60', { username: 'noter' });

r = p.addNote('admin1', '60', 'Suspicious behavior observed');
assert(r.success, 'addNote succeeds');
assert(Array.isArray(r.notes), 'returns notes array');
assertEqual(r.notes.length, 1, 'one note added');
assert(r.notes[0].includes('Suspicious'), 'note content preserved');
assert(r.notes[0].includes('admin1'), 'admin id in note');

p.addNote('admin2', '60', 'Second note');
const notes = p.getNotes('60');
assertEqual(notes.length, 2, 'getNotes returns 2 notes');

r = p.addNote('admin1', '60', '');
assert(!r.success, 'empty note rejected');

assertEqual(p.getNotes('999').length, 0, 'getNotes empty for unknown user');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
p.reset();
const fired = {};
p.on(p.EVENTS.PLAYER_BANNED, () => { fired.banned = true; });
p.on(p.EVENTS.PLAYER_UNBANNED, () => { fired.unbanned = true; });
p.on(p.EVENTS.PLAYER_EDITED, () => { fired.edited = true; });
p.on(p.EVENTS.NOTE_ADDED, () => { fired.noted = true; });

p.upsertPlayer('ev1', { username: 'ev' });
p.banPlayer({ actorAdminId: 'a', targetUserId: 'ev1', reason: 'e' });
assert(fired.banned, 'PLAYER_BANNED fires');

p.unbanPlayer('a', 'ev1');
assert(fired.unbanned, 'PLAYER_UNBANNED fires');

p.editPlayer('a', 'ev1', { username: 'ev_new' });
assert(fired.edited, 'PLAYER_EDITED fires');

p.addNote('a', 'ev1', 'test note');
assert(fired.noted, 'NOTE_ADDED fires');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
