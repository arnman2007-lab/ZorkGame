/**
 * Tests for adminTeleportService.js
 */

const svc = require('../server/services/adminTeleportService');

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

// ─── recordTeleport - valid ────────────────────────────────────────────────────

section('recordTeleport - valid');
svc.reset();

let r = svc.recordTeleport('admin1', {
  characterId: 10,
  locationId: 5,
  characterName: 'Thorin',
  locationTitle: 'Town Square',
  fromLocationId: 3,
  fromLocationTitle: 'Dark Forest',
  reason: 'stuck in terrain'
});
assert(r.success, 'records valid teleport');
assert(r.record !== undefined, 'returns record');
assertEqual(r.record.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.record.characterId, 10, 'characterId stored');
assertEqual(r.record.locationId, 5, 'locationId stored');
assertEqual(r.record.characterName, 'Thorin', 'characterName stored');
assertEqual(r.record.locationTitle, 'Town Square', 'locationTitle stored');
assertEqual(r.record.fromLocationId, 3, 'fromLocationId stored');
assertEqual(r.record.fromLocationTitle, 'Dark Forest', 'fromLocationTitle stored');
assertEqual(r.record.reason, 'stuck in terrain', 'reason stored');
assert(typeof r.record.id === 'number', 'id is number');
assert(typeof r.record.teleportedAt === 'string', 'teleportedAt set');

// Minimal required fields
r = svc.recordTeleport(42, { characterId: 1, locationId: 2 });
assert(r.success, 'accepts numeric admin id');
assertEqual(r.record.fromLocationId, null, 'fromLocationId defaults to null');
assertEqual(r.record.reason, null, 'reason defaults to null');
assertEqual(r.record.characterName, null, 'characterName defaults to null');

// IDs increment
svc.reset();
const r1 = svc.recordTeleport('a', { characterId: 1, locationId: 1 });
const r2 = svc.recordTeleport('a', { characterId: 1, locationId: 2 });
assertEqual(r1.record.id, 1, 'first id is 1');
assertEqual(r2.record.id, 2, 'second id is 2');

// ─── recordTeleport - validation ──────────────────────────────────────────────

section('recordTeleport - validation');
svc.reset();

r = svc.recordTeleport(null, { characterId: 1, locationId: 1 });
assert(!r.success, 'rejects null actor');
assertEqual(r.error, svc.TELEPORT_ERRORS.MISSING_ACTOR, 'error is actor_required');

r = svc.recordTeleport(undefined, { characterId: 1, locationId: 1 });
assert(!r.success, 'rejects undefined actor');

r = svc.recordTeleport('admin1', null);
assert(!r.success, 'rejects null data');
assertEqual(r.error, svc.TELEPORT_ERRORS.MISSING_CHARACTER, 'error is character_id_required');

r = svc.recordTeleport('admin1', { locationId: 5 });
assert(!r.success, 'rejects missing characterId');
assertEqual(r.error, svc.TELEPORT_ERRORS.MISSING_CHARACTER, 'error is character_id_required');

r = svc.recordTeleport('admin1', { characterId: 1 });
assert(!r.success, 'rejects missing locationId');
assertEqual(r.error, svc.TELEPORT_ERRORS.MISSING_LOCATION, 'error is location_id_required');

r = svc.recordTeleport('admin1', { characterId: 0, locationId: 1 });
assert(!r.success, 'rejects characterId 0');
assertEqual(r.error, svc.TELEPORT_ERRORS.INVALID_CHARACTER, 'error is invalid_character_id');

r = svc.recordTeleport('admin1', { characterId: -5, locationId: 1 });
assert(!r.success, 'rejects negative characterId');

r = svc.recordTeleport('admin1', { characterId: 1.5, locationId: 1 });
assert(!r.success, 'rejects float characterId');

r = svc.recordTeleport('admin1', { characterId: 1, locationId: 0 });
assert(!r.success, 'rejects locationId 0');
assertEqual(r.error, svc.TELEPORT_ERRORS.INVALID_LOCATION, 'error is invalid_location_id');

r = svc.recordTeleport('admin1', { characterId: 1, locationId: -1 });
assert(!r.success, 'rejects negative locationId');

r = svc.recordTeleport('admin1', { characterId: 1, locationId: 2.5 });
assert(!r.success, 'rejects float locationId');

r = svc.recordTeleport('admin1', { characterId: 'abc', locationId: 1 });
assert(!r.success, 'rejects string characterId');

r = svc.recordTeleport('admin1', { characterId: 1, locationId: 'loc5' });
assert(!r.success, 'rejects string locationId');

// ─── getTeleportLog ────────────────────────────────────────────────────────────

section('getTeleportLog - unfiltered');
svc.reset();

svc.recordTeleport('adm1', { characterId: 10, locationId: 1, characterName: 'Alice' });
svc.recordTeleport('adm2', { characterId: 20, locationId: 2, characterName: 'Bob' });
svc.recordTeleport('adm1', { characterId: 10, locationId: 3, characterName: 'Alice' });

let log = svc.getTeleportLog();
assertEqual(log.length, 3, 'returns all 3 entries');
// Newest first
assertEqual(log[0].locationId, 3, 'newest entry is first');
assertEqual(log[2].locationId, 1, 'oldest entry is last');

section('getTeleportLog - filtered by characterId');
log = svc.getTeleportLog({ characterId: 10 });
assertEqual(log.length, 2, 'filters to 2 entries for char 10');
assert(log.every(e => e.characterId === 10), 'all entries are for char 10');

log = svc.getTeleportLog({ characterId: 20 });
assertEqual(log.length, 1, 'one entry for char 20');

log = svc.getTeleportLog({ characterId: 99 });
assertEqual(log.length, 0, 'zero entries for unknown char');

section('getTeleportLog - filtered by adminId');
log = svc.getTeleportLog({ adminId: 'adm1' });
assertEqual(log.length, 2, 'filters to adm1 entries');

log = svc.getTeleportLog({ adminId: 'adm2' });
assertEqual(log.length, 1, 'one entry for adm2');

section('getTeleportLog - pagination');
svc.reset();
for (let i = 1; i <= 5; i++) {
  svc.recordTeleport('adm', { characterId: i, locationId: 10 });
}

log = svc.getTeleportLog({ limit: 2 });
assertEqual(log.length, 2, 'limit=2 returns 2 entries');

log = svc.getTeleportLog({ limit: 2, offset: 2 });
assertEqual(log.length, 2, 'offset=2 skips first 2');

log = svc.getTeleportLog({ limit: 10, offset: 4 });
assertEqual(log.length, 1, 'offset=4 returns last entry');

log = svc.getTeleportLog({ offset: 10 });
assertEqual(log.length, 0, 'offset beyond length returns empty');

// ─── countTeleports ────────────────────────────────────────────────────────────

section('countTeleports');
svc.reset();
svc.recordTeleport('adm1', { characterId: 10, locationId: 1 });
svc.recordTeleport('adm2', { characterId: 20, locationId: 2 });
svc.recordTeleport('adm1', { characterId: 10, locationId: 3 });

assertEqual(svc.countTeleports(), 3, 'total count is 3');
assertEqual(svc.countTeleports({ characterId: 10 }), 2, 'char 10 count is 2');
assertEqual(svc.countTeleports({ characterId: 20 }), 1, 'char 20 count is 1');
assertEqual(svc.countTeleports({ adminId: 'adm1' }), 2, 'adm1 count is 2');
assertEqual(svc.countTeleports({ characterId: 99 }), 0, 'unknown char count is 0');

// ─── getLastTeleport ───────────────────────────────────────────────────────────

section('getLastTeleport');
svc.reset();
svc.recordTeleport('adm', { characterId: 10, locationId: 1, locationTitle: 'Forest' });
svc.recordTeleport('adm', { characterId: 10, locationId: 5, locationTitle: 'Castle' });
svc.recordTeleport('adm', { characterId: 20, locationId: 3, locationTitle: 'Cave' });

let last = svc.getLastTeleport(10);
assert(last !== null, 'returns record for char 10');
assertEqual(last.locationId, 5, 'returns most recent for char 10');
assertEqual(last.locationTitle, 'Castle', 'correct location title');

last = svc.getLastTeleport(20);
assertEqual(last.locationId, 3, 'returns record for char 20');

assertEqual(svc.getLastTeleport(99), null, 'returns null for unknown char');
assertEqual(svc.getLastTeleport('bad'), null, 'returns null for string id');

// ─── getTeleportById ───────────────────────────────────────────────────────────

section('getTeleportById');
svc.reset();
const rA = svc.recordTeleport('adm', { characterId: 1, locationId: 2 });
const rB = svc.recordTeleport('adm', { characterId: 3, locationId: 4 });

assert(svc.getTeleportById(rA.record.id) !== null, 'finds record by id');
assertEqual(svc.getTeleportById(rA.record.id).characterId, 1, 'correct record returned');
assertEqual(svc.getTeleportById(rB.record.id).locationId, 4, 'second record correct');
assertEqual(svc.getTeleportById(9999), null, 'returns null for unknown id');

// ─── reset ─────────────────────────────────────────────────────────────────────

section('reset');
svc.reset();
svc.recordTeleport('adm', { characterId: 1, locationId: 1 });
svc.reset();
assertEqual(svc.countTeleports(), 0, 'reset clears log');
const rAfter = svc.recordTeleport('adm', { characterId: 1, locationId: 1 });
assertEqual(rAfter.record.id, 1, 'IDs restart at 1 after reset');

// ─── events ────────────────────────────────────────────────────────────────────

section('TELEPORT_RECORDED event');
svc.reset();
let eventData = null;
svc.on(svc.EVENTS.TELEPORT_RECORDED, (data) => { eventData = data; });
svc.recordTeleport('adm', { characterId: 7, locationId: 9 });
assert(eventData !== null, 'event fired');
assert(eventData.record !== undefined, 'event contains record');
assertEqual(eventData.record.characterId, 7, 'event record has characterId');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
