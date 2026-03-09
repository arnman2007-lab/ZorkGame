/**
 * Tests for wealthLeaderboardService.js
 */

const lb = require('../server/services/wealthLeaderboardService');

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
assertEqual(lb.LEADERBOARD_TYPE, 'wealth', 'LEADERBOARD_TYPE is wealth');
assertEqual(lb.MAX_ENTRIES, 100, 'MAX_ENTRIES is 100');
assert(typeof lb.ERRORS === 'object', 'exports ERRORS');
assert(typeof lb.EVENTS === 'object', 'exports EVENTS');

// ─── upsertEntry - valid ──────────────────────────────────────────────────────

section('upsertEntry - valid');
lb.reset();

let r = lb.upsertEntry(1, 'Scrooge', 50000);
assert(r.success, 'upserts valid entry');
assert(r.entry !== undefined, 'returns entry');
assertEqual(r.entry.character_id, '1', 'character_id stored as string');
assertEqual(r.entry.character_name, 'Scrooge', 'character_name stored');
assertEqual(r.entry.score, 50000, 'score (copper) stored');
assertEqual(r.entry.season, 'all-time', 'default season is all-time');
assertEqual(r.entry.leaderboard_type, 'wealth', 'leaderboard_type is wealth');
assertEqual(r.entry.rank, 1, 'rank is 1 for first entry');
assert(typeof r.entry.updated_at === 'string', 'updated_at set');

// Update existing entry
r = lb.upsertEntry(1, 'Scrooge', 100000);
assert(r.success, 'updates existing entry');
assertEqual(r.entry.score, 100000, 'score updated');
assertEqual(r.entry.rank, 1, 'rank still 1 after update');

// Zero wealth is valid
r = lb.upsertEntry(2, 'Pauper', 0);
assert(r.success, 'upserts entry with zero wealth');
assertEqual(r.entry.score, 0, 'zero wealth stored');

// Named season
r = lb.upsertEntry(3, 'Midas', 999999, 'season-1');
assert(r.success, 'upserts with named season');
assertEqual(r.entry.season, 'season-1', 'season stored');

// ─── upsertEntry - validation ─────────────────────────────────────────────────

section('upsertEntry - validation');
lb.reset();

r = lb.upsertEntry(null, 'Hero', 1000);
assert(!r.success, 'rejects null characterId');
assertEqual(r.error, lb.ERRORS.INVALID_CHARACTER_ID, 'error is invalid_character_id');

r = lb.upsertEntry(1, '', 1000);
assert(!r.success, 'rejects empty characterName');
assertEqual(r.error, lb.ERRORS.INVALID_CHARACTER_NAME, 'error is invalid_character_name');

r = lb.upsertEntry(1, '   ', 1000);
assert(!r.success, 'rejects whitespace-only characterName');

r = lb.upsertEntry(1, 'Hero', -1);
assert(!r.success, 'rejects negative copper amount');
assertEqual(r.error, lb.ERRORS.INVALID_SCORE, 'error is invalid_score');

r = lb.upsertEntry(1, 'Hero', 'rich');
assert(!r.success, 'rejects string copper amount');

r = lb.upsertEntry(1, 'Hero', NaN);
assert(!r.success, 'rejects NaN copper amount');

r = lb.upsertEntry(1, 'Hero', Infinity);
assert(!r.success, 'rejects Infinity copper amount');

r = lb.upsertEntry(1, 'Hero', 1000, '');
assert(!r.success, 'rejects empty season');
assertEqual(r.error, lb.ERRORS.INVALID_SEASON, 'error is invalid_season');

// ─── getTopPlayers ────────────────────────────────────────────────────────────

section('getTopPlayers');
lb.reset();

lb.upsertEntry(1, 'Midas', 500000);
lb.upsertEntry(2, 'Merchant', 200000);
lb.upsertEntry(3, 'Peasant', 100);

let top = lb.getTopPlayers();
assertEqual(top.length, 3, 'returns all 3 entries');
assertEqual(top[0].character_name, 'Midas', 'wealthiest is first');
assertEqual(top[1].character_name, 'Merchant', 'second wealthiest next');
assertEqual(top[2].character_name, 'Peasant', 'poorest is last');
assertEqual(top[0].rank, 1, 'rank 1 for wealthiest player');
assertEqual(top[1].rank, 2, 'rank 2 for second player');
assertEqual(top[2].rank, 3, 'rank 3 for third player');

// Season isolation
lb.upsertEntry(1, 'Midas', 9999999, 'season-2');
top = lb.getTopPlayers('all-time');
assertEqual(top.length, 3, 'all-time leaderboard unaffected by season-2 entry');

top = lb.getTopPlayers('season-2');
assertEqual(top.length, 1, 'season-2 has 1 entry');
assertEqual(top[0].character_name, 'Midas', 'season-2 entry correct');

// ─── getTopPlayers - top 100 cap ──────────────────────────────────────────────

section('getTopPlayers - capped at 100');
lb.reset();

for (let i = 1; i <= 120; i++) {
  lb.upsertEntry(i, `Merchant${i}`, i * 1000);
}

top = lb.getTopPlayers();
assertEqual(top.length, 100, 'returns exactly 100 entries');
assertEqual(top[0].score, 120000, 'wealthiest (120000) is first');
assertEqual(top[99].score, 21000, 'rank 100 has score 21000');

// ─── getPlayerRank ────────────────────────────────────────────────────────────

section('getPlayerRank');
lb.reset();

lb.upsertEntry(1, 'Midas', 500000);
lb.upsertEntry(2, 'Merchant', 200000);
lb.upsertEntry(3, 'Peasant', 100);

let entry = lb.getPlayerRank(1);
assert(entry !== null, 'finds player in leaderboard');
assertEqual(entry.rank, 1, 'rank 1 for wealthiest');
assertEqual(entry.character_name, 'Midas', 'correct player returned');

entry = lb.getPlayerRank(2);
assertEqual(entry.rank, 2, 'rank 2 for second player');

entry = lb.getPlayerRank(9999);
assert(entry === null, 'returns null for unknown player');

// Outside top 100
lb.reset();
for (let i = 1; i <= 101; i++) {
  lb.upsertEntry(i, `Merchant${i}`, i * 1000);
}
// Merchant1 has 1000 copper — rank 101 (outside top 100)
entry = lb.getPlayerRank(1);
assert(entry === null, 'returns null for player outside top 100');

// Merchant101 has 101000 copper — rank 1
entry = lb.getPlayerRank(101);
assert(entry !== null, 'finds top-ranked player');
assertEqual(entry.rank, 1, 'rank 1 for wealthiest player');

// ─── removeEntry ──────────────────────────────────────────────────────────────

section('removeEntry');
lb.reset();

lb.upsertEntry(1, 'Midas', 500000);
lb.upsertEntry(2, 'Merchant', 200000);

r = lb.removeEntry(1);
assert(r.success, 'removes existing entry');
assert(lb.getPlayerRank(1) === null, 'player no longer in leaderboard');

// Ranks recalculated after removal
top = lb.getTopPlayers();
assertEqual(top.length, 1, 'leaderboard has 1 entry after removal');
assertEqual(top[0].rank, 1, 'remaining player has rank 1');

r = lb.removeEntry(9999);
assert(!r.success, 'returns false for unknown player');

// Season-specific removal
lb.reset();
lb.upsertEntry(1, 'Midas', 500000, 'season-1');
lb.upsertEntry(1, 'Midas', 500000, 'all-time');

r = lb.removeEntry(1, 'season-1');
assert(r.success, 'removes season-specific entry');
assert(lb.getPlayerRank(1, 'season-1') === null, 'removed from season-1');
assert(lb.getPlayerRank(1, 'all-time') !== null, 'all-time entry unaffected');

// ─── getEntryCount ────────────────────────────────────────────────────────────

section('getEntryCount');
lb.reset();

lb.upsertEntry(1, 'Midas', 500000);
lb.upsertEntry(2, 'Merchant', 200000);
lb.upsertEntry(3, 'Peasant', 100, 'season-1');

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

lb.upsertEntry(1, 'Midas', 500000);
assert(updatedEvent !== null, 'ENTRY_UPDATED event fired on upsert');
assertEqual(updatedEvent.character_id, '1', 'event includes character_id');
assertEqual(updatedEvent.score, 500000, 'event includes score');
assertEqual(updatedEvent.season, 'all-time', 'event includes season');

lb.removeEntry(1);
assert(removedEvent !== null, 'ENTRY_REMOVED event fired');
assertEqual(removedEvent.character_id, '1', 'remove event includes character_id');

// ─── rank tie-breaking ────────────────────────────────────────────────────────

section('rank stability for tied wealth');
lb.reset();

lb.upsertEntry(1, 'Hero1', 50000);
lb.upsertEntry(2, 'Hero2', 50000);
lb.upsertEntry(3, 'Hero3', 50000);

top = lb.getTopPlayers();
assertEqual(top.length, 3, 'all tied entries returned');
// All have same score — ranks are 1, 2, 3 in some order
assert(top[0].rank === 1 && top[1].rank === 2 && top[2].rank === 3, 'tied entries get consecutive ranks');

// ─── string vs numeric characterId ───────────────────────────────────────────

section('string vs numeric characterId');
lb.reset();

lb.upsertEntry('42', 'Bilbo', 20000);
lb.upsertEntry(42, 'Bilbo Updated', 25000);

top = lb.getTopPlayers();
assertEqual(top.length, 1, 'string and numeric ids treated as same character');
assertEqual(top[0].score, 25000, 'entry updated when ids match');

// ─── wealth-specific: large copper values ─────────────────────────────────────

section('large copper values');
lb.reset();

// 1 gold = 10000 copper, test large amounts
lb.upsertEntry(1, 'Billionaire', 10000 * 10000); // 1000 gold
assert(lb.getPlayerRank(1) !== null, 'handles very large copper amounts');
assertEqual(lb.getPlayerRank(1).score, 100000000, 'large score stored correctly');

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
