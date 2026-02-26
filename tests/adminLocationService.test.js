/**
 * Tests for adminLocationService.js
 */

const svc = require('../server/services/adminLocationService');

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

// ─── createLocation ───────────────────────────────────────────────────────────

section('createLocation - valid');
svc.reset();

let r = svc.createLocation('admin1', {
  title: 'Village Square',
  description: 'The bustling center of the village.',
  is_safe_zone: true,
  map_id: 1,
  x_coord: 10,
  y_coord: 20,
  exits: [
    { direction: 'n', target_location_id: 2, requires_key: false },
    { direction: 's', target_location_id: 3, requires_key: true }
  ]
});
assert(r.success, 'creates valid location');
assert(r.location !== undefined, 'returns location');
assert(typeof r.location.id === 'number', 'id is number');
assertEqual(r.location.title, 'Village Square', 'title stored');
assertEqual(r.location.description, 'The bustling center of the village.', 'description stored');
assertEqual(r.location.is_safe_zone, true, 'is_safe_zone stored');
assertEqual(r.location.map_id, 1, 'map_id stored');
assertEqual(r.location.x_coord, 10, 'x_coord stored');
assertEqual(r.location.y_coord, 20, 'y_coord stored');
assert(Array.isArray(r.location.exits), 'exits is array');
assertEqual(r.location.exits.length, 2, 'exits has 2 entries');
assertEqual(r.location.exits[0].direction, 'n', 'exit direction n stored');
assertEqual(r.location.exits[1].direction, 's', 'exit direction s stored');
assertEqual(r.location.exits[1].requires_key, true, 'requires_key stored');
assertEqual(r.location.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.location.createdAt === 'string', 'createdAt set');
assert(typeof r.location.updatedAt === 'string', 'updatedAt set');

section('createLocation - defaults');
svc.reset();
r = svc.createLocation('admin1', { title: 'Dark Cave' });
assert(r.success, 'creates with minimal data');
assertEqual(r.location.description, '', 'default description is empty string');
assertEqual(r.location.is_safe_zone, false, 'default is_safe_zone is false');
assertEqual(r.location.map_id, null, 'default map_id is null');
assertEqual(r.location.x_coord, null, 'default x_coord is null');
assertEqual(r.location.y_coord, null, 'default y_coord is null');
assert(Array.isArray(r.location.exits), 'default exits is empty array');
assertEqual(r.location.exits.length, 0, 'default exits has 0 entries');

section('createLocation - title validation');
svc.reset();
r = svc.createLocation('admin1', {});
assert(!r.success, 'rejects missing title');
assertEqual(r.error, svc.LOCATION_ERRORS.MISSING_TITLE, 'MISSING_TITLE error');

r = svc.createLocation('admin1', { title: '' });
assert(!r.success, 'rejects empty title');

r = svc.createLocation('admin1', { title: '   ' });
assert(!r.success, 'rejects whitespace-only title');

r = svc.createLocation('admin1', { title: '  Trimmed  ' });
assert(r.success, 'creates with title that needs trimming');
assertEqual(r.location.title, 'Trimmed', 'title is trimmed');

section('createLocation - map_id validation');
svc.reset();
r = svc.createLocation('admin1', { title: 'X', map_id: 0 });
assert(!r.success, 'rejects map_id of 0');
assertEqual(r.error, svc.LOCATION_ERRORS.INVALID_MAP_ID, 'INVALID_MAP_ID error');

r = svc.createLocation('admin1', { title: 'X', map_id: -1 });
assert(!r.success, 'rejects negative map_id');

r = svc.createLocation('admin1', { title: 'X', map_id: 1.5 });
assert(!r.success, 'rejects float map_id');

r = svc.createLocation('admin1', { title: 'X', map_id: 'abc' });
assert(!r.success, 'rejects string map_id');

r = svc.createLocation('admin1', { title: 'X', map_id: null });
assert(r.success, 'allows null map_id');
assertEqual(r.location.map_id, null, 'stores null map_id');

section('createLocation - coord validation');
svc.reset();
r = svc.createLocation('admin1', { title: 'X', x_coord: 1.5 });
assert(!r.success, 'rejects float x_coord');
assertEqual(r.error, svc.LOCATION_ERRORS.INVALID_COORDS, 'INVALID_COORDS error');

r = svc.createLocation('admin1', { title: 'X', y_coord: 'abc' });
assert(!r.success, 'rejects string y_coord');

r = svc.createLocation('admin1', { title: 'X', x_coord: 0 });
assert(r.success, 'allows x_coord of 0');

r = svc.createLocation('admin1', { title: 'X', x_coord: -5, y_coord: -10 });
assert(r.success, 'allows negative coords');

section('createLocation - exits validation');
svc.reset();
r = svc.createLocation('admin1', { title: 'X', exits: 'not-array' });
assert(!r.success, 'rejects non-array exits');
assertEqual(r.error, svc.LOCATION_ERRORS.INVALID_EXITS, 'INVALID_EXITS error');

r = svc.createLocation('admin1', { title: 'X', exits: [{ direction: 'bad' }] });
assert(!r.success, 'rejects invalid direction');
assertEqual(r.error, svc.LOCATION_ERRORS.INVALID_DIRECTION, 'INVALID_DIRECTION error');

r = svc.createLocation('admin1', { title: 'X', exits: [{ direction: 'n' }, { direction: 'n' }] });
assert(!r.success, 'rejects duplicate direction');
assertEqual(r.error, svc.LOCATION_ERRORS.DUPLICATE_DIRECTION, 'DUPLICATE_DIRECTION error');

r = svc.createLocation('admin1', { title: 'X', exits: [null] });
assert(!r.success, 'rejects null exit object');

r = svc.createLocation('admin1', { title: 'X', exits: [{ direction: 'n', target_location_id: 0 }] });
assert(!r.success, 'rejects target_location_id of 0');

r = svc.createLocation('admin1', { title: 'X', exits: [{ direction: 'n', target_location_id: 1.5 }] });
assert(!r.success, 'rejects float target_location_id');

r = svc.createLocation('admin1', { title: 'X', exits: [{ direction: 'up' }, { direction: 'down' }] });
assert(r.success, 'allows up/down directions');

r = svc.createLocation('admin1', { title: 'X', exits: [] });
assert(r.success, 'allows empty exits array');

section('createLocation - all valid directions');
svc.reset();
const allDirs = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'up', 'down'];
allDirs.forEach(dir => {
  svc.reset();
  const res = svc.createLocation('admin1', { title: 'X', exits: [{ direction: dir }] });
  assert(res.success, `allows direction ${dir}`);
});

// ─── getLocation ──────────────────────────────────────────────────────────────

section('getLocation');
svc.reset();
r = svc.createLocation('admin1', { title: 'Library' });
const locId = r.location.id;
const fetched = svc.getLocation(locId);
assert(fetched !== null, 'returns location by id');
assertEqual(fetched.title, 'Library', 'returned title matches');
assert(svc.getLocation(9999) === null, 'returns null for unknown id');

// ─── updateLocation ───────────────────────────────────────────────────────────

section('updateLocation - valid');
svc.reset();
r = svc.createLocation('admin1', { title: 'Old Title', description: 'Old desc', is_safe_zone: false });
const lid = r.location.id;

let u = svc.updateLocation('admin2', lid, { title: 'New Title' });
assert(u.success, 'updates title');
assertEqual(u.location.title, 'New Title', 'title updated');
assertEqual(u.location.description, 'Old desc', 'description unchanged');
assertEqual(u.location.lastEditedBy, 'admin2', 'lastEditedBy updated');

u = svc.updateLocation('admin2', lid, { is_safe_zone: true });
assert(u.success, 'updates is_safe_zone');
assertEqual(u.location.is_safe_zone, true, 'is_safe_zone updated');

u = svc.updateLocation('admin2', lid, { description: 'New desc' });
assert(u.success, 'updates description');
assertEqual(u.location.description, 'New desc', 'description updated');

u = svc.updateLocation('admin2', lid, { map_id: 5, x_coord: 3, y_coord: 7 });
assert(u.success, 'updates coords');
assertEqual(u.location.map_id, 5, 'map_id updated');
assertEqual(u.location.x_coord, 3, 'x_coord updated');
assertEqual(u.location.y_coord, 7, 'y_coord updated');

u = svc.updateLocation('admin2', lid, { exits: [{ direction: 'e', target_location_id: 10 }] });
assert(u.success, 'updates exits');
assertEqual(u.location.exits.length, 1, 'exits updated');
assertEqual(u.location.exits[0].direction, 'e', 'exit direction updated');

section('updateLocation - not found');
svc.reset();
u = svc.updateLocation('admin1', 9999, { title: 'X' });
assert(!u.success, 'rejects unknown id');
assertEqual(u.error, svc.LOCATION_ERRORS.NOT_FOUND, 'NOT_FOUND error');

section('updateLocation - invalid fields');
svc.reset();
r = svc.createLocation('admin1', { title: 'Place' });
const placeId = r.location.id;

u = svc.updateLocation('admin1', placeId, { title: '' });
assert(!u.success, 'rejects empty title on update');

u = svc.updateLocation('admin1', placeId, { map_id: -1 });
assert(!u.success, 'rejects invalid map_id on update');

u = svc.updateLocation('admin1', placeId, { exits: [{ direction: 'north' }] });
assert(!u.success, 'rejects invalid direction on update');

u = svc.updateLocation('admin1', placeId, { x_coord: 1.1 });
assert(!u.success, 'rejects float x_coord on update');

section('updateLocation - title trimming');
svc.reset();
r = svc.createLocation('admin1', { title: 'Place' });
u = svc.updateLocation('admin1', r.location.id, { title: '  New Name  ' });
assert(u.success, 'updates with trimmable title');
assertEqual(u.location.title, 'New Name', 'title trimmed on update');

// ─── deleteLocation ───────────────────────────────────────────────────────────

section('deleteLocation');
svc.reset();
r = svc.createLocation('admin1', { title: 'Dungeon' });
const dId = r.location.id;
let d = svc.deleteLocation('admin1', dId);
assert(d.success, 'deletes existing location');
assert(svc.getLocation(dId) === null, 'location no longer retrievable');

d = svc.deleteLocation('admin1', dId);
assert(!d.success, 'rejects double-delete');
assertEqual(d.error, svc.LOCATION_ERRORS.NOT_FOUND, 'NOT_FOUND error on second delete');

// ─── listLocations ────────────────────────────────────────────────────────────

section('listLocations');
svc.reset();
svc.createLocation('admin1', { title: 'Forest Path', description: 'A winding path.', map_id: 1 });
svc.createLocation('admin1', { title: 'Mountain Peak', description: 'Cold and windy.', map_id: 2 });
svc.createLocation('admin1', { title: 'Village Inn', description: 'Warm and cozy.', map_id: 1 });

let list = svc.listLocations();
assertEqual(list.length, 3, 'lists all locations');

list = svc.listLocations({ search: 'forest' });
assertEqual(list.length, 1, 'search filters by title case-insensitive');
assertEqual(list[0].title, 'Forest Path', 'search returns correct item');

list = svc.listLocations({ search: 'winding' });
assertEqual(list.length, 1, 'search filters by description');

list = svc.listLocations({ map_id: 1 });
assertEqual(list.length, 2, 'map_id filter works');

list = svc.listLocations({ map_id: 2 });
assertEqual(list.length, 1, 'map_id filter returns correct count');

list = svc.listLocations({ map_id: 99 });
assertEqual(list.length, 0, 'unknown map_id returns empty');

list = svc.listLocations({ search: 'Village', map_id: 1 });
assertEqual(list.length, 1, 'combined search and map_id filter');

list = svc.listLocations({ limit: 2 });
assertEqual(list.length, 2, 'limit works');

list = svc.listLocations({ limit: 2, offset: 2 });
assertEqual(list.length, 1, 'offset works');

section('listLocations - empty');
svc.reset();
list = svc.listLocations();
assertEqual(list.length, 0, 'empty catalog returns empty array');

// ─── countLocations ───────────────────────────────────────────────────────────

section('countLocations');
svc.reset();
svc.createLocation('admin1', { title: 'Cave', map_id: 1 });
svc.createLocation('admin1', { title: 'Crypt', map_id: 1 });
svc.createLocation('admin1', { title: 'Tower', map_id: 2 });

assertEqual(svc.countLocations(), 3, 'counts all');
assertEqual(svc.countLocations('cave'), 1, 'counts by search');
assertEqual(svc.countLocations('', 1), 2, 'counts by map_id');
assertEqual(svc.countLocations('ca', 1), 1, 'counts by search and map_id');

// ─── Events ───────────────────────────────────────────────────────────────────

section('events');
svc.reset();
let createdEvent = null;
let updatedEvent = null;
let deletedEvent = null;

svc.on(svc.EVENTS.LOCATION_CREATED, e => { createdEvent = e; });
svc.on(svc.EVENTS.LOCATION_UPDATED, e => { updatedEvent = e; });
svc.on(svc.EVENTS.LOCATION_DELETED, e => { deletedEvent = e; });

r = svc.createLocation('admin1', { title: 'Event Hall' });
assert(createdEvent !== null, 'LOCATION_CREATED event fired');
assertEqual(createdEvent.actorAdminId, 'admin1', 'event has actorAdminId');
assertEqual(createdEvent.title, 'Event Hall', 'event has title');

svc.updateLocation('admin2', r.location.id, { title: 'Grand Hall' });
assert(updatedEvent !== null, 'LOCATION_UPDATED event fired');
assertEqual(updatedEvent.actorAdminId, 'admin2', 'update event has actorAdminId');

svc.deleteLocation('admin3', r.location.id);
assert(deletedEvent !== null, 'LOCATION_DELETED event fired');
assertEqual(deletedEvent.actorAdminId, 'admin3', 'delete event has actorAdminId');

section('off() removes listener');
svc.reset();
let count = 0;
const handler = () => { count++; };
svc.on(svc.EVENTS.LOCATION_CREATED, handler);
svc.createLocation('admin1', { title: 'A' });
assertEqual(count, 1, 'handler called once');
svc.off(svc.EVENTS.LOCATION_CREATED, handler);
svc.createLocation('admin1', { title: 'B' });
assertEqual(count, 1, 'handler not called after off');

// ─── reset ────────────────────────────────────────────────────────────────────

section('reset');
svc.reset();
svc.createLocation('admin1', { title: 'Place A' });
svc.createLocation('admin1', { title: 'Place B' });
svc.reset();
assertEqual(svc.countLocations(), 0, 'reset clears all locations');
r = svc.createLocation('admin1', { title: 'After Reset' });
assertEqual(r.location.id, 1, 'id counter resets to 1');

// ─── exits normalization ─────────────────────────────────────────────────────

section('exits normalization');
svc.reset();
r = svc.createLocation('admin1', {
  title: 'Crossroads',
  exits: [
    { direction: 'n', target_location_id: 5 },
    { direction: 's' }
  ]
});
assert(r.success, 'creates with partial exit data');
assertEqual(r.location.exits[0].requires_key, false, 'missing requires_key defaults to false');
assertEqual(r.location.exits[1].target_location_id, null, 'missing target_location_id defaults to null');
assertEqual(r.location.exits[1].requires_key, false, 'second exit requires_key defaults to false');

// ─── module exports ───────────────────────────────────────────────────────────

section('module exports');
assert(typeof svc.createLocation === 'function', 'exports createLocation');
assert(typeof svc.updateLocation === 'function', 'exports updateLocation');
assert(typeof svc.deleteLocation === 'function', 'exports deleteLocation');
assert(typeof svc.getLocation === 'function', 'exports getLocation');
assert(typeof svc.listLocations === 'function', 'exports listLocations');
assert(typeof svc.countLocations === 'function', 'exports countLocations');
assert(typeof svc.reset === 'function', 'exports reset');
assert(typeof svc.on === 'function', 'exports on');
assert(typeof svc.off === 'function', 'exports off');
assert(typeof svc.LOCATION_ERRORS === 'object', 'exports LOCATION_ERRORS');
assert(typeof svc.EVENTS === 'object', 'exports EVENTS');
assert(Array.isArray(svc.VALID_DIRECTIONS), 'exports VALID_DIRECTIONS array');
assert(svc.VALID_DIRECTIONS.includes('n'), 'VALID_DIRECTIONS includes n');
assert(svc.VALID_DIRECTIONS.includes('up'), 'VALID_DIRECTIONS includes up');
assert(svc.VALID_DIRECTIONS.includes('down'), 'VALID_DIRECTIONS includes down');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
