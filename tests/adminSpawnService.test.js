/**
 * Tests for adminSpawnService.js
 */

const svc = require('../server/services/adminSpawnService');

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

// ─── recordSpawn - item at location ───────────────────────────────────────────

section('recordSpawn - item at location');
svc.reset();

let r = svc.recordSpawn('admin1', {
  spawnType: 'item',
  subjectId: 42,
  locationId: 5,
  subjectName: 'Iron Sword',
  locationTitle: 'Town Square',
  quantity: 3,
  reason: 'testing'
});
assert(r.success, 'records valid item spawn at location');
assert(r.record !== undefined, 'returns record');
assertEqual(r.record.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.record.spawnType, 'item', 'spawnType stored');
assertEqual(r.record.subjectId, 42, 'subjectId stored');
assertEqual(r.record.locationId, 5, 'locationId stored');
assertEqual(r.record.subjectName, 'Iron Sword', 'subjectName stored');
assertEqual(r.record.locationTitle, 'Town Square', 'locationTitle stored');
assertEqual(r.record.quantity, 3, 'quantity stored');
assertEqual(r.record.reason, 'testing', 'reason stored');
assertEqual(r.record.characterId, null, 'characterId is null for location spawn');
assert(typeof r.record.id === 'number', 'id is number');
assert(typeof r.record.spawnedAt === 'string', 'spawnedAt set');

// ─── recordSpawn - item given to character ─────────────────────────────────────

section('recordSpawn - item given to character');
svc.reset();

r = svc.recordSpawn('admin2', {
  spawnType: 'item',
  subjectId: 10,
  characterId: 7,
  quantity: 1
});
assert(r.success, 'records item spawn to character');
assertEqual(r.record.characterId, 7, 'characterId stored');
assertEqual(r.record.locationId, null, 'locationId is null for character spawn');
assertEqual(r.record.quantity, 1, 'default-like quantity stored');

// Default quantity
r = svc.recordSpawn('admin2', {
  spawnType: 'item',
  subjectId: 5,
  locationId: 3
});
assert(r.success, 'records item with default quantity');
assertEqual(r.record.quantity, 1, 'quantity defaults to 1');

// ─── recordSpawn - NPC ────────────────────────────────────────────────────────

section('recordSpawn - NPC');
svc.reset();

r = svc.recordSpawn('admin1', {
  spawnType: 'npc',
  subjectId: 15,
  locationId: 8,
  subjectName: 'Goblin Scout',
  locationTitle: 'Dark Forest',
  reason: 'populate dungeon'
});
assert(r.success, 'records valid NPC spawn');
assertEqual(r.record.spawnType, 'npc', 'spawnType is npc');
assertEqual(r.record.subjectId, 15, 'subjectId stored');
assertEqual(r.record.locationId, 8, 'locationId stored');
assertEqual(r.record.quantity, null, 'quantity is null for NPC spawn');
assertEqual(r.record.characterId, null, 'characterId is null for NPC spawn');

// ─── recordSpawn - ID increment ───────────────────────────────────────────────

section('ID increment');
svc.reset();

const r1 = svc.recordSpawn('a', { spawnType: 'item', subjectId: 1, locationId: 1 });
const r2 = svc.recordSpawn('a', { spawnType: 'npc', subjectId: 2, locationId: 1 });
assertEqual(r1.record.id, 1, 'first id is 1');
assertEqual(r2.record.id, 2, 'second id is 2');

// ─── recordSpawn - validation ─────────────────────────────────────────────────

section('recordSpawn - validation: actor');
svc.reset();

r = svc.recordSpawn(null, { spawnType: 'item', subjectId: 1, locationId: 1 });
assert(!r.success, 'rejects null actor');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_ACTOR, 'error is actor_required');

r = svc.recordSpawn(undefined, { spawnType: 'item', subjectId: 1, locationId: 1 });
assert(!r.success, 'rejects undefined actor');

// Actor = 0 is allowed (valid ID edge case)
r = svc.recordSpawn(0, { spawnType: 'item', subjectId: 1, locationId: 1 });
assert(r.success, 'accepts actor id 0');

section('recordSpawn - validation: spawnType');
svc.reset();

r = svc.recordSpawn('admin', null);
assert(!r.success, 'rejects null data');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_TYPE, 'error is spawn_type_required');

r = svc.recordSpawn('admin', {});
assert(!r.success, 'rejects missing spawnType');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_TYPE, 'error is spawn_type_required');

r = svc.recordSpawn('admin', { spawnType: 'dragon', subjectId: 1, locationId: 1 });
assert(!r.success, 'rejects invalid spawnType');
assertEqual(r.error, svc.SPAWN_ERRORS.INVALID_TYPE, 'error is invalid_spawn_type');

section('recordSpawn - validation: subjectId');
svc.reset();

r = svc.recordSpawn('admin', { spawnType: 'item', locationId: 1 });
assert(!r.success, 'rejects missing subjectId');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_SUBJECT_ID, 'error is subject_id_required');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 0, locationId: 1 });
assert(!r.success, 'rejects subjectId 0');
assertEqual(r.error, svc.SPAWN_ERRORS.INVALID_SUBJECT_ID, 'error is invalid_subject_id');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: -1, locationId: 1 });
assert(!r.success, 'rejects negative subjectId');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1.5, locationId: 1 });
assert(!r.success, 'rejects float subjectId');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 'sword', locationId: 1 });
assert(!r.success, 'rejects string subjectId');

section('recordSpawn - validation: locationId');
svc.reset();

r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1 });
assert(!r.success, 'rejects NPC spawn without locationId');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_LOCATION, 'error is location_id_required');

r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1, locationId: 0 });
assert(!r.success, 'rejects locationId 0');
assertEqual(r.error, svc.SPAWN_ERRORS.INVALID_LOCATION, 'error is invalid_location_id');

r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1, locationId: -5 });
assert(!r.success, 'rejects negative locationId');

r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1, locationId: 2.5 });
assert(!r.success, 'rejects float locationId');

r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1, locationId: 'here' });
assert(!r.success, 'rejects string locationId');

// Item can omit locationId if characterId is provided
r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1 });
assert(!r.success, 'rejects item spawn without locationId or characterId');
assertEqual(r.error, svc.SPAWN_ERRORS.MISSING_LOCATION, 'error is location_id_required');

section('recordSpawn - validation: characterId');
svc.reset();

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, characterId: 0 });
assert(!r.success, 'rejects characterId 0');
assertEqual(r.error, svc.SPAWN_ERRORS.INVALID_CHARACTER, 'error is invalid_character_id');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, characterId: -2 });
assert(!r.success, 'rejects negative characterId');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, characterId: 1.5 });
assert(!r.success, 'rejects float characterId');

section('recordSpawn - validation: quantity');
svc.reset();

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, locationId: 1, quantity: 0 });
assert(!r.success, 'rejects quantity 0');
assertEqual(r.error, svc.SPAWN_ERRORS.INVALID_QUANTITY, 'error is invalid_quantity');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, locationId: 1, quantity: -1 });
assert(!r.success, 'rejects negative quantity');

r = svc.recordSpawn('admin', { spawnType: 'item', subjectId: 1, locationId: 1, quantity: 1.5 });
assert(!r.success, 'rejects float quantity');

// NPC quantity field is ignored (no validation)
r = svc.recordSpawn('admin', { spawnType: 'npc', subjectId: 1, locationId: 1, quantity: 0 });
assert(r.success, 'NPC spawn ignores quantity field');

// ─── getSpawnLog ──────────────────────────────────────────────────────────────

section('getSpawnLog - unfiltered');
svc.reset();

svc.recordSpawn('adm1', { spawnType: 'item', subjectId: 1, locationId: 10, subjectName: 'Sword' });
svc.recordSpawn('adm2', { spawnType: 'npc',  subjectId: 2, locationId: 20, subjectName: 'Goblin' });
svc.recordSpawn('adm1', { spawnType: 'item', subjectId: 1, locationId: 30, subjectName: 'Sword' });

let log = svc.getSpawnLog();
assertEqual(log.length, 3, 'returns all 3 entries');
assertEqual(log[0].locationId, 30, 'newest entry is first');
assertEqual(log[2].locationId, 10, 'oldest entry is last');

section('getSpawnLog - filter by spawnType');
log = svc.getSpawnLog({ spawnType: 'item' });
assertEqual(log.length, 2, 'item filter returns 2');
assert(log.every(e => e.spawnType === 'item'), 'all entries are items');

log = svc.getSpawnLog({ spawnType: 'npc' });
assertEqual(log.length, 1, 'npc filter returns 1');

section('getSpawnLog - filter by subjectId');
log = svc.getSpawnLog({ subjectId: 1 });
assertEqual(log.length, 2, 'subjectId filter returns 2');

log = svc.getSpawnLog({ subjectId: 2 });
assertEqual(log.length, 1, 'subjectId=2 returns 1');

log = svc.getSpawnLog({ subjectId: 99 });
assertEqual(log.length, 0, 'unknown subjectId returns 0');

section('getSpawnLog - filter by adminId');
log = svc.getSpawnLog({ adminId: 'adm1' });
assertEqual(log.length, 2, 'adm1 entries');

log = svc.getSpawnLog({ adminId: 'adm2' });
assertEqual(log.length, 1, 'adm2 entries');

section('getSpawnLog - filter by locationId');
log = svc.getSpawnLog({ locationId: 10 });
assertEqual(log.length, 1, 'locationId=10 returns 1');

section('getSpawnLog - pagination');
svc.reset();
for (let i = 1; i <= 5; i++) {
  svc.recordSpawn('adm', { spawnType: 'item', subjectId: i, locationId: 1 });
}

log = svc.getSpawnLog({ limit: 2 });
assertEqual(log.length, 2, 'limit=2 returns 2');

log = svc.getSpawnLog({ limit: 2, offset: 2 });
assertEqual(log.length, 2, 'offset=2 skips 2');

log = svc.getSpawnLog({ limit: 10, offset: 4 });
assertEqual(log.length, 1, 'offset=4 returns last entry');

log = svc.getSpawnLog({ offset: 10 });
assertEqual(log.length, 0, 'offset beyond length returns empty');

// ─── countSpawns ──────────────────────────────────────────────────────────────

section('countSpawns');
svc.reset();
svc.recordSpawn('adm1', { spawnType: 'item', subjectId: 5, locationId: 1 });
svc.recordSpawn('adm2', { spawnType: 'npc',  subjectId: 6, locationId: 2 });
svc.recordSpawn('adm1', { spawnType: 'item', subjectId: 5, locationId: 3 });

assertEqual(svc.countSpawns(), 3, 'total count is 3');
assertEqual(svc.countSpawns({ spawnType: 'item' }), 2, 'item count is 2');
assertEqual(svc.countSpawns({ spawnType: 'npc' }), 1, 'npc count is 1');
assertEqual(svc.countSpawns({ subjectId: 5 }), 2, 'subjectId 5 count is 2');
assertEqual(svc.countSpawns({ adminId: 'adm1' }), 2, 'adm1 count is 2');
assertEqual(svc.countSpawns({ subjectId: 99 }), 0, 'unknown subjectId count is 0');

// ─── getSpawnById ─────────────────────────────────────────────────────────────

section('getSpawnById');
svc.reset();
const rA = svc.recordSpawn('adm', { spawnType: 'item', subjectId: 1, locationId: 2 });
const rB = svc.recordSpawn('adm', { spawnType: 'npc', subjectId: 3, locationId: 4 });

assert(svc.getSpawnById(rA.record.id) !== null, 'finds record by id');
assertEqual(svc.getSpawnById(rA.record.id).subjectId, 1, 'correct record returned');
assertEqual(svc.getSpawnById(rB.record.id).spawnType, 'npc', 'second record is npc');
assertEqual(svc.getSpawnById(9999), null, 'returns null for unknown id');

// ─── getLastSpawn ─────────────────────────────────────────────────────────────

section('getLastSpawn');
svc.reset();
svc.recordSpawn('adm', { spawnType: 'item', subjectId: 10, locationId: 1, locationTitle: 'Cave' });
svc.recordSpawn('adm', { spawnType: 'item', subjectId: 10, locationId: 5, locationTitle: 'Castle' });
svc.recordSpawn('adm', { spawnType: 'npc',  subjectId: 10, locationId: 3, locationTitle: 'Forest' });

let last = svc.getLastSpawn(10);
assert(last !== null, 'returns last spawn for subjectId 10');
assertEqual(last.locationId, 3, 'returns most recent spawn overall');

last = svc.getLastSpawn(10, 'item');
assertEqual(last.locationId, 5, 'returns most recent item spawn');
assertEqual(last.locationTitle, 'Castle', 'correct location title');

last = svc.getLastSpawn(10, 'npc');
assertEqual(last.locationId, 3, 'returns most recent npc spawn');

assertEqual(svc.getLastSpawn(99), null, 'returns null for unknown subjectId');
assertEqual(svc.getLastSpawn('bad'), null, 'returns null for string id');

// ─── reset ────────────────────────────────────────────────────────────────────

section('reset');
svc.reset();
svc.recordSpawn('adm', { spawnType: 'item', subjectId: 1, locationId: 1 });
svc.reset();
assertEqual(svc.countSpawns(), 0, 'reset clears log');
const rAfter = svc.recordSpawn('adm', { spawnType: 'item', subjectId: 1, locationId: 1 });
assertEqual(rAfter.record.id, 1, 'IDs restart at 1 after reset');

// ─── SPAWN_RECORDED event ─────────────────────────────────────────────────────

section('SPAWN_RECORDED event');
svc.reset();
let eventData = null;
svc.on(svc.EVENTS.SPAWN_RECORDED, (data) => { eventData = data; });
svc.recordSpawn('adm', { spawnType: 'npc', subjectId: 7, locationId: 9 });
assert(eventData !== null, 'event fired');
assert(eventData.record !== undefined, 'event contains record');
assertEqual(eventData.record.subjectId, 7, 'event record has subjectId');
assertEqual(eventData.record.spawnType, 'npc', 'event record has spawnType');

// ─── SPAWN_TYPES constant ─────────────────────────────────────────────────────

section('SPAWN_TYPES');
assert(svc.SPAWN_TYPES.ITEM === 'item', 'ITEM type is item');
assert(svc.SPAWN_TYPES.NPC === 'npc', 'NPC type is npc');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
