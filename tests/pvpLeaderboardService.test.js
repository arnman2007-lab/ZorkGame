/**
 * Tests for pvpLeaderboardService.js
 */

const lb = require('../server/services/pvpLeaderboardService');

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

// ─── module constants ─────────────────────────────────────────────────────────

section('module constants');
assertEqual(lb.LEADERBOARD_TYPE, 'pvp', 'LEADERBOARD_TYPE is pvp');
assertEqual(lb.MAX_ENTRIES, 100, 'MAX_ENTRIES is 100');
assert(typeof lb.ERRORS === 'object', 'exports ERRORS');
assert(typeof lb.EVENTS === 'object', 'exports EVENTS');

// ─── upsertEntry - valid ──────────────────────────────────────────────────────

section('upsertEntry - valid');
lb.reset();

let r = lb.upsertEntry(1, 'Slayer', 42);
assert(r.success, 'upserts valid entry');
assert(r.entry !== undefined, 'returns entry');
assertEqual(r.entry.character_id, '1', 'character_id stored as string');
assertEqual(r.entry.character_name, 'Slayer', 'character_name stored');
assertEqual(r.entry.score, 42, 'score (kills) stored');
assertEqual(r.entry.season, 'all-time', 'default season is all-time');
assertEqual(r.entry.leaderboard_type, 'pvp', 'leaderboard_type is pvp');
assertEqual(r.entry.rank, 1, 'rank is 1 for first entry');
assert(typeof r.entry.updated_at === 'string', 'updated_at set');

// Update existing entry
r = lb.upsertEntry(1, 'Slayer', 100);
assert(r.success, 'updates existing entry');
assertEqual(r.entry.score, 100, 'kills updated');
assertEqual(r.entry.rank, 1, 'rank still 1 after update');

// Zero kills is valid
r = lb.upsertEntry(2, 'Pacifist', 0);
assert(r.success, 'upserts entry with zero kills');
assertEqual(r.entry.score, 0, 'zero kills stored');

// Named season
r = lb.upsertEntry(3, 'Warlord', 999, 'season-1');
assert(r.success, 'upserts with named season');
assertEqual(r.entry.season, 'season-1', 'season stored');

// ─── upsertEntry - validation ─────────────────────────────────────────────────

section('upsertEntry - validation');
lb.reset();

r = lb.upsertEntry(null, 'Hero', 10);
assert(!r.success, 'rejects null characterId');
assertEqual(r.error, lb.ERRORS.INVALID_CHARACTER_ID, 'error is invalid_character_id');

r = lb.upsertEntry(1, '', 10);
assert(!r.success, 'rejects empty characterName');
assertEqual(r.error, lb.ERRORS.INVALID_CHARACTER_NAME, 'error is invalid_character_name');

r = lb.upsertEntry(1, '   ', 10);
assert(!r.success, 'rejects whitespace-only characterName');

r = lb.upsertEntry(1, 'Hero', -1);
assert(!r.success, 'rejects negative kills');
assertEqual(r.error, lb.ERRORS.INVALID_SCORE, 'error is invalid_score');

r = lb.upsertEntry(1, 'Hero', 'many');
assert(!r.success, 'rejects string kills');

r = lb.upsertEntry(1, 'Hero', NaN);
assert(!r.success, 'rejects NaN kills');

r = lb.upsertEntry(1, 'Hero', Infinity);
assert(!r.success, 'rejects Infinity kills');

r = lb.upsertEntry(1, 'Hero', 5.5);
assert(!r.success, 'rejects non-integer kills');

r = lb.upsertEntry(1, 'Hero', 10, '');
assert(!r.success, 'rejects empty season');
assertEqual(r.error, lb.ERRORS.INVALID_SEASON, 'error is invalid_season');

// ─── getTopPlayers ────────────────────────────────────────────────────────────

section('getTopPlayers');
lb.reset();

lb.upsertEntry(1, 'Warlord', 500);
lb.upsertEntry(2, 'Warrior', 200);
lb.upsertEntry(3, 'Novice', 5);

let top = lb.getTopPlayers();
assertEqual(top.length, 3, 'returns all 3 entries');
assertEqual(top[0].character_name, 'Warlord', 'most kills is first');
assertEqual(top[1].character_name, 'Warrior', 'second most kills next');
assertEqual(top[2].character_name, 'Novice', 'fewest kills is last');
assertEqual(top[0].rank, 1, 'rank 1 for top killer');
assertEqual(top[1].rank, 2, 'rank 2 for second player');
assertEqual(top[2].rank, 3, 'rank 3 for third player');

// Season isolation
lb.upsertEntry(1, 'Warlord', 9999, 'season-2');
top = lb.getTopPlayers('all-time');
assertEqual(top.length, 3, 'all-time leaderboard unaffected by season-2 entry');

top = lb.getTopPlayers('season-2');
assertEqual(top.length, 1, 'season-2 has 1 entry');
assertEqual(top[0].character_name, 'Warlord', 'season-2 entry correct');

// ─── getTopPlayers - top 100 cap ──────────────────────────────────────────────

section('getTopPlayers - capped at 100');
lb.reset();

for (let i = 1; i <= 120; i++) {
  lb.upsertEntry(i, `Fighter${i}`, i * 10);
}

top = lb.getTopPlayers();
assertEqual(top.length, 100, 'returns exactly 100 entries');
assertEqual(top[0].score, 1200, 'most kills (1200) is first');
assertEqual(top[99].score, 210, 'rank 100 has score 210');

// ─── getPlayerRank ────────────────────────────────────────────────────────────

section('getPlayerRank');
lb.reset();

lb.upsertEntry(1, 'Warlord', 500);
lb.upsertEntry(2, 'Warrior', 200);
lb.upsertEntry(3, 'Novice', 5);

let entry = lb.getPlayerRank(1);
assert(entry !== null, 'finds player in leaderboard');
assertEqual(entry.rank, 1, 'rank 1 for top killer');
assertEqual(entry.character_name, 'Warlord', 'correct player returned');

entry = lb.getPlayerRank(2);
assertEqual(entry.rank, 2, 'rank 2 for second player');

entry = lb.getPlayerRank(9999);
assert(entry === null, 'returns null for unknown player');

// Outside top 100
lb.reset();
for (let i = 1; i <= 101; i++) {
  lb.upsertEntry(i, `Fighter${i}`, i * 10);
}
// Fighter1 has 10 kills — rank 101 (outside top 100)
entry = lb.getPlayerRank(1);
assert(entry === null, 'returns null for player outside top 100');

// Fighter101 has 1010 kills — rank 1
entry = lb.getPlayerRank(101);
assert(entry !== null, 'finds top-ranked player');
assertEqual(entry.rank, 1, 'rank 1 for top killer');

// ─── removeEntry ──────────────────────────────────────────────────────────────

section('removeEntry');
lb.reset();

lb.upsertEntry(1, 'Warlord', 500);
lb.upsertEntry(2, 'Warrior', 200);

r = lb.removeEntry(1);
assert(r.success, 'removes existing entry');
assert(lb.getPlayerRank(1) === null, 'player no longer in leaderboard');

top = lb.getTopPlayers();
assertEqual(top.length, 1, 'leaderboard has 1 entry after removal');
assertEqual(top[0].rank, 1, 'remaining player has rank 1');

r = lb.removeEntry(9999);
assert(!r.success, 'returns false for unknown player');

// Season-specific removal
lb.reset();
lb.upsertEntry(1, 'Warlord', 500, 'season-1');
lb.upsertEntry(1, 'Warlord', 500, 'all-time');

r = lb.removeEntry(1, 'season-1');
assert(r.success, 'removes season-specific entry');
assert(lb.getPlayerRank(1, 'season-1') === null, 'removed from season-1');
assert(lb.getPlayerRank(1, 'all-time') !== null, 'all-time entry unaffected');

// ─── getEntryCount ────────────────────────────────────────────────────────────

section('getEntryCount');
lb.reset();

lb.upsertEntry(1, 'Warlord', 500);
lb.upsertEntry(2, 'Warrior', 200);
lb.upsertEntry(3, 'Novice', 5, 'season-1');

assertEqual(lb.getEntryCount(), 2, 'counts all-time entries');
assertEqual(lb.getEntryCount('season-1'), 1, 'counts season-1 entries');
assertEqual(lb.getEntryCount('season-2'), 0, 'returns 0 for empty season');

// ─── events ───────────────────────────────────────────────────────────────────

section('events');
lb.reset();

let updatedEvent = null;
let removedEvent = null;

lb.on(lb.EVENTS.ENTRY_UPDATED, e => { updatedEvent = e; });
lb.on(lb.EVENTS.ENTRY_REMOVED, e => { removedEvent = e; });

lb.upsertEntry(1, 'Warlord', 500);
assert(updatedEvent !== null, 'ENTRY_UPDATED event fired on upsert');
assertEqual(updatedEvent.character_id, '1', 'event includes character_id');
assertEqual(updatedEvent.score, 500, 'event includes score');
assertEqual(updatedEvent.season, 'all-time', 'event includes season');

lb.removeEntry(1);
assert(removedEvent !== null, 'ENTRY_REMOVED event fired');
assertEqual(removedEvent.character_id, '1', 'remove event includes character_id');

// ─── rank tie-breaking ────────────────────────────────────────────────────────

section('rank stability for tied kills');
lb.reset();

lb.upsertEntry(1, 'Hero1', 100);
lb.upsertEntry(2, 'Hero2', 100);
lb.upsertEntry(3, 'Hero3', 100);

top = lb.getTopPlayers();
assertEqual(top.length, 3, 'all tied entries returned');
assert(top[0].rank === 1 && top[1].rank === 2 && top[2].rank === 3, 'tied entries get consecutive ranks');

// ─── string vs numeric characterId ───────────────────────────────────────────

section('string vs numeric characterId');
lb.reset();

lb.upsertEntry('42', 'Archer', 30);
lb.upsertEntry(42, 'Archer Updated', 50);

top = lb.getTopPlayers();
assertEqual(top.length, 1, 'string and numeric ids treated as same character');
assertEqual(top[0].score, 50, 'entry updated when ids match');

// ─── pvp-specific: integer kills only ────────────────────────────────────────

section('pvp-specific: kills must be non-negative integers');
lb.reset();

r = lb.upsertEntry(1, 'Hero', 0);
assert(r.success, 'zero kills accepted');

r = lb.upsertEntry(1, 'Hero', 1);
assert(r.success, 'one kill accepted');

r = lb.upsertEntry(1, 'Hero', 9999);
assert(r.success, 'large kill count accepted');

r = lb.upsertEntry(1, 'Hero', 2.5);
assert(!r.success, 'fractional kills rejected');
assertEqual(r.error, lb.ERRORS.INVALID_SCORE, 'error is invalid_score for fraction');

// ─── module exports ───────────────────────────────────────────────────────────

section('module exports');
assert(typeof lb.upsertEntry === 'function', 'exports upsertEntry');
assert(typeof lb.getTopPlayers === 'function', 'exports getTopPlayers');
assert(typeof lb.getPlayerRank === 'function', 'exports getPlayerRank');
assert(typeof lb.removeEntry === 'function', 'exports removeEntry');
assert(typeof lb.getEntryCount === 'function', 'exports getEntryCount');
assert(typeof lb.reset === 'function', 'exports reset');
assert(typeof lb.on === 'function', 'exports on');
assert(typeof lb.off === 'function', 'exports off');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
