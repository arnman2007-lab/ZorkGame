/**
 * Tests for adminGodmodeService.js
 */

const svc = require('../server/services/adminGodmodeService');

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

// ─── enableGodmode - basic success ────────────────────────────────────────────

section('enableGodmode - basic success');
svc.reset();

let r = svc.enableGodmode('admin1', 42, { characterName: 'Gandalf', reason: 'testing' });
assert(r.success, 'enables godmode successfully');
assert(r.record !== undefined, 'returns record');
assertEqual(r.record.characterId, 42, 'characterId stored');
assertEqual(r.record.characterName, 'Gandalf', 'characterName stored');
assertEqual(r.record.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.record.action, 'enable', 'action is enable');
assertEqual(r.record.reason, 'testing', 'reason stored');
assert(typeof r.record.id === 'number', 'id is a number');
assert(typeof r.record.toggledAt === 'string', 'toggledAt is set');

// ─── enableGodmode - defaults ─────────────────────────────────────────────────

section('enableGodmode - defaults');
svc.reset();

r = svc.enableGodmode('admin1', 5);
assert(r.success, 'enables with no options');
assertEqual(r.record.characterName, null, 'characterName defaults to null');
assertEqual(r.record.reason, null, 'reason defaults to null');

// ─── enableGodmode - already active ───────────────────────────────────────────

section('enableGodmode - already active');
svc.reset();

svc.enableGodmode('admin1', 10);
r = svc.enableGodmode('admin1', 10);
assert(!r.success, 'rejects if already in godmode');
assertEqual(r.error, svc.GODMODE_ERRORS.ALREADY_ACTIVE, 'error: godmode_already_active');

// ─── enableGodmode - validation errors ────────────────────────────────────────

section('enableGodmode - validation errors');
svc.reset();

r = svc.enableGodmode(null, 1);
assert(!r.success, 'rejects null actorAdminId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_ACTOR, 'error: actor_required');

r = svc.enableGodmode(undefined, 1);
assert(!r.success, 'rejects undefined actorAdminId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_ACTOR, 'error: actor_required');

r = svc.enableGodmode('admin1', null);
assert(!r.success, 'rejects null characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_CHARACTER, 'error: character_id_required');

r = svc.enableGodmode('admin1', undefined);
assert(!r.success, 'rejects undefined characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_CHARACTER, 'error: character_id_required');

r = svc.enableGodmode('admin1', 'abc');
assert(!r.success, 'rejects string characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

r = svc.enableGodmode('admin1', 0);
assert(!r.success, 'rejects characterId of 0');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

r = svc.enableGodmode('admin1', -5);
assert(!r.success, 'rejects negative characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

r = svc.enableGodmode('admin1', 1.5);
assert(!r.success, 'rejects non-integer characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

// numeric actorAdminId is allowed
r = svc.enableGodmode(7, 99);
assert(r.success, 'accepts numeric actorAdminId');
assertEqual(r.record.actorAdminId, 7, 'stores numeric actorAdminId');

// ─── disableGodmode - basic success ───────────────────────────────────────────

section('disableGodmode - basic success');
svc.reset();

svc.enableGodmode('admin1', 20, { characterName: 'Aragorn' });
r = svc.disableGodmode('admin1', 20, { reason: 'done testing' });
assert(r.success, 'disables godmode successfully');
assertEqual(r.record.characterId, 20, 'characterId stored');
assertEqual(r.record.action, 'disable', 'action is disable');
assertEqual(r.record.reason, 'done testing', 'reason stored');
assert(!svc.isGodmode(20), 'character no longer in godmode');

// ─── disableGodmode - not active ──────────────────────────────────────────────

section('disableGodmode - not active');
svc.reset();

r = svc.disableGodmode('admin1', 30);
assert(!r.success, 'rejects if not in godmode');
assertEqual(r.error, svc.GODMODE_ERRORS.ALREADY_INACTIVE, 'error: godmode_already_inactive');

// ─── disableGodmode - validation errors ───────────────────────────────────────

section('disableGodmode - validation errors');
svc.reset();

svc.enableGodmode('admin1', 50);

r = svc.disableGodmode(null, 50);
assert(!r.success, 'rejects null actorAdminId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_ACTOR, 'error: actor_required');

r = svc.disableGodmode('admin1', null);
assert(!r.success, 'rejects null characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_CHARACTER, 'error: character_id_required');

r = svc.disableGodmode('admin1', 'xyz');
assert(!r.success, 'rejects string characterId');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

// ─── toggleGodmode - enable then disable ──────────────────────────────────────

section('toggleGodmode - enable then disable');
svc.reset();

r = svc.toggleGodmode('admin1', 60, { characterName: 'Legolas' });
assert(r.success, 'first toggle enables godmode');
assertEqual(r.active, true, 'active is true after enable');
assert(svc.isGodmode(60), 'isGodmode returns true');

r = svc.toggleGodmode('admin1', 60);
assert(r.success, 'second toggle disables godmode');
assertEqual(r.active, false, 'active is false after disable');
assert(!svc.isGodmode(60), 'isGodmode returns false');

// ─── toggleGodmode - propagates validation errors ─────────────────────────────

section('toggleGodmode - propagates validation errors');
svc.reset();

r = svc.toggleGodmode(null, 1);
assert(!r.success, 'propagates actor_required error');
assertEqual(r.error, svc.GODMODE_ERRORS.MISSING_ACTOR, 'error: actor_required');

r = svc.toggleGodmode('admin1', 'bad');
assert(!r.success, 'propagates invalid_character_id error');
assertEqual(r.error, svc.GODMODE_ERRORS.INVALID_CHARACTER, 'error: invalid_character_id');

// ─── isGodmode ────────────────────────────────────────────────────────────────

section('isGodmode');
svc.reset();

assert(!svc.isGodmode(100), 'returns false for unknown character');
svc.enableGodmode('admin1', 100);
assert(svc.isGodmode(100), 'returns true after enable');
svc.disableGodmode('admin1', 100);
assert(!svc.isGodmode(100), 'returns false after disable');

// ─── getGodmodeInfo ───────────────────────────────────────────────────────────

section('getGodmodeInfo');
svc.reset();

assertEqual(svc.getGodmodeInfo(200), null, 'returns null if not in godmode');

svc.enableGodmode('admin2', 200, { characterName: 'Frodo' });
const info = svc.getGodmodeInfo(200);
assert(info !== null, 'returns info object');
assertEqual(info.characterId, 200, 'characterId correct');
assertEqual(info.characterName, 'Frodo', 'characterName correct');
assertEqual(info.enabledBy, 'admin2', 'enabledBy correct');
assert(typeof info.enabledAt === 'string', 'enabledAt is set');

svc.disableGodmode('admin2', 200);
assertEqual(svc.getGodmodeInfo(200), null, 'returns null after disable');

// ─── listGodmodePlayers ───────────────────────────────────────────────────────

section('listGodmodePlayers');
svc.reset();

assertEqual(svc.listGodmodePlayers().length, 0, 'empty list initially');

svc.enableGodmode('admin1', 301, { characterName: 'Hero1' });
svc.enableGodmode('admin1', 302, { characterName: 'Hero2' });
svc.enableGodmode('admin2', 303, { characterName: 'Hero3' });

const players = svc.listGodmodePlayers();
assertEqual(players.length, 3, 'lists all 3 godmode players');
assert(players.some(p => p.characterId === 301), 'includes character 301');
assert(players.some(p => p.characterId === 302), 'includes character 302');
assert(players.some(p => p.characterId === 303), 'includes character 303');

svc.disableGodmode('admin1', 302);
assertEqual(svc.listGodmodePlayers().length, 2, 'lists 2 after one disabled');

// ─── getToggleLog - basic ─────────────────────────────────────────────────────

section('getToggleLog - basic');
svc.reset();

svc.enableGodmode('admin1', 1, { characterName: 'A' });
svc.disableGodmode('admin1', 1);
svc.enableGodmode('admin2', 2, { characterName: 'B' });

const all = svc.getToggleLog();
assertEqual(all.length, 3, 'returns all 3 entries');
assertEqual(all[0].characterId, 2, 'newest first (enable char 2)');
assertEqual(all[2].characterId, 1, 'oldest last (enable char 1)');

// ─── getToggleLog - filter by characterId ────────────────────────────────────

section('getToggleLog - filter by characterId');
svc.reset();

svc.enableGodmode('admin1', 10);
svc.disableGodmode('admin1', 10);
svc.enableGodmode('admin1', 20);

const char10 = svc.getToggleLog({ characterId: 10 });
assertEqual(char10.length, 2, 'filters to character 10');
assert(char10.every(e => e.characterId === 10), 'all results are char 10');

// ─── getToggleLog - filter by adminId ────────────────────────────────────────

section('getToggleLog - filter by adminId');
svc.reset();

svc.enableGodmode('admin1', 1);
svc.enableGodmode('admin2', 2);
svc.disableGodmode('admin1', 1);

const byAdmin1 = svc.getToggleLog({ adminId: 'admin1' });
assertEqual(byAdmin1.length, 2, 'filters to admin1 entries');
assert(byAdmin1.every(e => String(e.actorAdminId) === 'admin1'), 'all results are admin1');

// ─── getToggleLog - filter by action ─────────────────────────────────────────

section('getToggleLog - filter by action');
svc.reset();

svc.enableGodmode('admin1', 1);
svc.enableGodmode('admin1', 2);
svc.disableGodmode('admin1', 1);

const enables = svc.getToggleLog({ action: 'enable' });
assertEqual(enables.length, 2, 'filters to enable actions');
assert(enables.every(e => e.action === 'enable'), 'all results are enable');

const disables = svc.getToggleLog({ action: 'disable' });
assertEqual(disables.length, 1, 'filters to disable actions');

// ─── getToggleLog - limit and offset ─────────────────────────────────────────

section('getToggleLog - limit and offset');
svc.reset();

for (let i = 1; i <= 5; i++) {
  svc.enableGodmode('admin1', i);
}

const limited = svc.getToggleLog({ limit: 2 });
assertEqual(limited.length, 2, 'limit=2 returns 2 entries');

const offsetted = svc.getToggleLog({ limit: 2, offset: 2 });
assertEqual(offsetted.length, 2, 'offset=2 skips first 2');
assert(limited[0].id !== offsetted[0].id, 'offset results differ from non-offset');

// ─── countToggles ────────────────────────────────────────────────────────────

section('countToggles');
svc.reset();

svc.enableGodmode('admin1', 1);
svc.enableGodmode('admin1', 2);
svc.disableGodmode('admin1', 1);
svc.enableGodmode('admin2', 3);

assertEqual(svc.countToggles(), 4, 'counts all entries');
assertEqual(svc.countToggles({ action: 'enable' }), 3, 'counts enable actions');
assertEqual(svc.countToggles({ action: 'disable' }), 1, 'counts disable actions');
assertEqual(svc.countToggles({ adminId: 'admin1' }), 3, 'counts by adminId');
assertEqual(svc.countToggles({ characterId: 1 }), 2, 'counts by characterId');

// ─── ID auto-increment ────────────────────────────────────────────────────────

section('ID auto-increment');
svc.reset();

const r1 = svc.enableGodmode('admin1', 1);
const r2 = svc.enableGodmode('admin1', 2);
const r3 = svc.disableGodmode('admin1', 1);
assertEqual(r1.record.id, 1, 'first id is 1');
assertEqual(r2.record.id, 2, 'second id is 2');
assertEqual(r3.record.id, 3, 'third id is 3');

// ─── reset() ─────────────────────────────────────────────────────────────────

section('reset()');
svc.enableGodmode('admin1', 99);
svc.reset();

assertEqual(svc.listGodmodePlayers().length, 0, 'godmode registry cleared after reset');
assertEqual(svc.countToggles(), 0, 'toggle log cleared after reset');
assert(!svc.isGodmode(99), 'character no longer in godmode after reset');

const fresh = svc.enableGodmode('admin1', 1);
assertEqual(fresh.record.id, 1, 'id resets to 1 after reset');

// ─── EventEmitter - GODMODE_ENABLED ──────────────────────────────────────────

section('EventEmitter - GODMODE_ENABLED');
svc.reset();

let enableFired = false;
let enablePayload = null;
svc.on(svc.EVENTS.GODMODE_ENABLED, (payload) => {
  enableFired = true;
  enablePayload = payload;
});

svc.enableGodmode('admin1', 77, { characterName: 'EventHero' });
assert(enableFired, 'GODMODE_ENABLED event fired');
assert(enablePayload !== null, 'event carries payload');
assertEqual(enablePayload.characterId, 77, 'event has correct characterId');
assertEqual(enablePayload.actorAdminId, 'admin1', 'event has correct actorAdminId');

// ─── EventEmitter - GODMODE_DISABLED ─────────────────────────────────────────

section('EventEmitter - GODMODE_DISABLED');
svc.reset();

let disableFired = false;
let disablePayload = null;
svc.on(svc.EVENTS.GODMODE_DISABLED, (payload) => {
  disableFired = true;
  disablePayload = payload;
});

svc.enableGodmode('admin1', 88);
svc.disableGodmode('admin2', 88, { reason: 'cleanup' });
assert(disableFired, 'GODMODE_DISABLED event fired');
assertEqual(disablePayload.characterId, 88, 'event has correct characterId');
assertEqual(disablePayload.record.reason, 'cleanup', 'event carries record with reason');

// ─── exported constants ───────────────────────────────────────────────────────

section('exported constants');
assert(typeof svc.GODMODE_ERRORS === 'object', 'GODMODE_ERRORS exported');
assert(typeof svc.EVENTS === 'object', 'EVENTS exported');
assert(typeof svc.GODMODE_ERRORS.MISSING_ACTOR === 'string', 'MISSING_ACTOR error code exported');
assert(typeof svc.GODMODE_ERRORS.MISSING_CHARACTER === 'string', 'MISSING_CHARACTER error code exported');
assert(typeof svc.GODMODE_ERRORS.INVALID_CHARACTER === 'string', 'INVALID_CHARACTER error code exported');
assert(typeof svc.GODMODE_ERRORS.ALREADY_ACTIVE === 'string', 'ALREADY_ACTIVE error code exported');
assert(typeof svc.GODMODE_ERRORS.ALREADY_INACTIVE === 'string', 'ALREADY_INACTIVE error code exported');
assert(typeof svc.EVENTS.GODMODE_ENABLED === 'string', 'GODMODE_ENABLED event exported');
assert(typeof svc.EVENTS.GODMODE_DISABLED === 'string', 'GODMODE_DISABLED event exported');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
