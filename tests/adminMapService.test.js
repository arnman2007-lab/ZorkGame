/**
 * Tests for adminMapService.js
 */

const map = require('../server/services/adminMapService');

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

// ─── createMap ────────────────────────────────────────────────────────────────

section('createMap - valid');
map.reset();

let r = map.createMap('admin1', { name: 'Main Island', width: 1000, height: 1000 });
assert(r.success, 'creates valid map');
assert(r.map !== undefined, 'returns map');
assert(typeof r.map.id === 'number', 'id is number');
assertEqual(r.map.name, 'Main Island', 'name stored');
assertEqual(r.map.width, 1000, 'width stored');
assertEqual(r.map.height, 1000, 'height stored');
assertEqual(r.map.is_instance, false, 'is_instance defaults to false');
assertEqual(r.map.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.map.createdAt === 'string', 'createdAt set');

r = map.createMap('admin1', { name: 'Dungeon', is_instance: true });
assert(r.success, 'creates instance map');
assertEqual(r.map.is_instance, true, 'is_instance stored');
assertEqual(r.map.width, 100, 'default width is 100');
assertEqual(r.map.height, 100, 'default height is 100');

// ─── createMap - validation ───────────────────────────────────────────────────

section('createMap - validation');
map.reset();

r = map.createMap('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, map.MAP_ERRORS.MISSING_NAME, 'error is name_required');

r = map.createMap('a', {});
assert(!r.success, 'rejects missing name');

r = map.createMap('a', { name: 'x', width: 0 });
assert(!r.success, 'rejects width 0');
assertEqual(r.error, map.MAP_ERRORS.INVALID_DIMENSIONS, 'error is invalid_dimensions');

r = map.createMap('a', { name: 'x', height: -5 });
assert(!r.success, 'rejects negative height');

r = map.createMap('a', { name: 'x', width: 10001 });
assert(!r.success, 'rejects width > 10000');

// Duplicate name
map.createMap('a', { name: 'Unique Map' });
r = map.createMap('a', { name: 'Unique Map' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, map.MAP_ERRORS.DUPLICATE_NAME, 'error is duplicate_map_name');

r = map.createMap('a', { name: 'UNIQUE MAP' });
assert(!r.success, 'rejects case-insensitive duplicate');

// ─── updateMap ────────────────────────────────────────────────────────────────

section('updateMap');
map.reset();

r = map.createMap('admin1', { name: 'Old Name', width: 50, height: 50 });
const mapId1 = r.map.id;

r = map.updateMap('admin1', mapId1, { name: 'New Name', width: 200 });
assert(r.success, 'updateMap succeeds');
assertEqual(r.map.name, 'New Name', 'name updated');
assertEqual(r.map.width, 200, 'width updated');
assertEqual(r.map.height, 50, 'height unchanged');
assertEqual(r.map.lastEditedBy, 'admin1', 'lastEditedBy set');

r = map.updateMap('admin1', 9999, { name: 'x' });
assert(!r.success, 'updateMap fails for unknown id');
assertEqual(r.error, map.MAP_ERRORS.NOT_FOUND, 'error is map_not_found');

// Duplicate name
map.createMap('admin1', { name: 'Another Map' });
r = map.updateMap('admin1', mapId1, { name: 'Another Map' });
assert(!r.success, 'rejects rename to existing name');

r = map.updateMap('admin1', mapId1, { name: 'New Name' });
assert(r.success, 'same name update succeeds');

// ─── deleteMap ────────────────────────────────────────────────────────────────

section('deleteMap');
map.reset();

r = map.createMap('a', { name: 'Delete Me' });
const delId = r.map.id;

r = map.deleteMap('a', delId);
assert(r.success, 'deleteMap succeeds');
assert(map.getMap(delId) === null, 'map removed after delete');

r = map.deleteMap('a', delId);
assert(!r.success, 'deleteMap fails for unknown id');

// ─── getMap / listMaps / countMaps ───────────────────────────────────────────

section('getMap / listMaps / countMaps');
map.reset();

map.createMap('a', { name: 'Island', width: 1000, height: 1000 });
map.createMap('a', { name: 'Dungeon Level 1', is_instance: true });
map.createMap('a', { name: 'Town Square', width: 20, height: 20 });

let maps = map.listMaps();
assertEqual(maps.length, 3, 'listMaps returns all 3');
assertEqual(map.countMaps(), 3, 'countMaps is 3');

maps = map.listMaps({ search: 'dungeon' });
assertEqual(maps.length, 1, 'search returns 1');

assertEqual(map.countMaps('island'), 1, 'countMaps with search');

// ─── getMap includes locations ────────────────────────────────────────────────

section('getMap includes locations');
map.reset();

r = map.createMap('a', { name: 'Test Map', width: 50, height: 50 });
const testMapId = r.map.id;

map.createLocation('a', testMapId, { x: 0, y: 0, title: 'Start' });
map.createLocation('a', testMapId, { x: 1, y: 0, title: 'East of Start' });

const full = map.getMap(testMapId);
assert(full !== null, 'getMap returns map');
assertEqual(full.name, 'Test Map', 'name correct');
assert(Array.isArray(full.locations), 'locations is array');
assertEqual(full.locations.length, 2, 'has 2 locations');

// ─── createLocation ───────────────────────────────────────────────────────────

section('createLocation - valid');
map.reset();

r = map.createMap('a', { name: 'Loc Map', width: 100, height: 100 });
const locMapId = r.map.id;

r = map.createLocation('admin1', locMapId, { x: 0, y: 0, title: 'Town Center', is_safe_zone: true });
assert(r.success, 'creates valid location');
assert(r.location !== undefined, 'returns location');
assertEqual(r.location.map_id, locMapId, 'map_id stored');
assertEqual(r.location.x, 0, 'x stored');
assertEqual(r.location.y, 0, 'y stored');
assertEqual(r.location.title, 'Town Center', 'title stored');
assertEqual(r.location.is_safe_zone, true, 'is_safe_zone stored');
assertEqual(r.location.createdBy, 'admin1', 'createdBy stored');

r = map.createLocation('admin1', locMapId, { x: 5, y: 3 });
assert(r.success, 'creates with defaults');
assertEqual(r.location.title, 'Location (5,3)', 'default title uses coords');
assertEqual(r.location.is_safe_zone, false, 'default safe zone is false');

// ─── createLocation - validation ─────────────────────────────────────────────

section('createLocation - validation');
map.reset();
r = map.createMap('a', { name: 'Validate Map' });
const vlMapId = r.map.id;

r = map.createLocation('a', vlMapId, { x: 0 });
assert(!r.success, 'rejects missing y');
assertEqual(r.error, map.MAP_ERRORS.INVALID_COORDS, 'error is invalid_coordinates');

r = map.createLocation('a', vlMapId, { y: 0 });
assert(!r.success, 'rejects missing x');

r = map.createLocation('a', vlMapId, { x: -1, y: 0 });
assert(!r.success, 'rejects negative x');

r = map.createLocation('a', 9999, { x: 0, y: 0 });
assert(!r.success, 'rejects unknown map');
assertEqual(r.error, map.MAP_ERRORS.NOT_FOUND, 'error is map_not_found');

// Duplicate coordinates
map.createLocation('a', vlMapId, { x: 2, y: 2 });
r = map.createLocation('a', vlMapId, { x: 2, y: 2 });
assert(!r.success, 'rejects duplicate coordinates');
assertEqual(r.error, map.MAP_ERRORS.DUPLICATE_LOCATION, 'error is duplicate_location');

// ─── updateLocation ───────────────────────────────────────────────────────────

section('updateLocation');
map.reset();

r = map.createMap('a', { name: 'Update Map' });
const upMapId = r.map.id;
r = map.createLocation('a', upMapId, { x: 0, y: 0, title: 'Old Title', is_safe_zone: false });
const locId1 = r.location.id;

r = map.updateLocation('admin1', upMapId, locId1, { title: 'New Title', is_safe_zone: true });
assert(r.success, 'updateLocation succeeds');
assertEqual(r.location.title, 'New Title', 'title updated');
assertEqual(r.location.is_safe_zone, true, 'is_safe_zone updated');
assertEqual(r.location.lastEditedBy, 'admin1', 'lastEditedBy set');

r = map.updateLocation('a', upMapId, 9999, { title: 'x' });
assert(!r.success, 'fails for unknown locId');
assertEqual(r.error, map.MAP_ERRORS.LOCATION_NOT_FOUND, 'error is location_not_found');

// Wrong map
r = map.createMap('a', { name: 'Other Map' });
const otherMapId = r.map.id;
r = map.updateLocation('a', otherMapId, locId1, { title: 'x' });
assert(!r.success, 'fails when locId belongs to different map');

// ─── deleteLocation ───────────────────────────────────────────────────────────

section('deleteLocation');
map.reset();

r = map.createMap('a', { name: 'Del Loc Map' });
const dlMapId = r.map.id;
r = map.createLocation('a', dlMapId, { x: 1, y: 1 });
const dlLocId = r.location.id;

r = map.deleteLocation('a', dlMapId, dlLocId);
assert(r.success, 'deleteLocation succeeds');
assert(map.getLocationAt(dlMapId, 1, 1) === null, 'location removed');

r = map.deleteLocation('a', dlMapId, dlLocId);
assert(!r.success, 'deleteLocation fails for unknown locId');

// ─── deleteMap cascades to locations ─────────────────────────────────────────

section('deleteMap cascades');
map.reset();

r = map.createMap('a', { name: 'Cascade Map' });
const cascadeId = r.map.id;
map.createLocation('a', cascadeId, { x: 0, y: 0 });
map.createLocation('a', cascadeId, { x: 1, y: 0 });

assertEqual(map.getLocationsForMap(cascadeId).length, 2, 'map has 2 locations before delete');

map.deleteMap('a', cascadeId);
assertEqual(map.getLocationsForMap(cascadeId).length, 0, 'locations removed after map delete');

// ─── getLocationAt ────────────────────────────────────────────────────────────

section('getLocationAt');
map.reset();

r = map.createMap('a', { name: 'Lookup Map' });
const lkMapId = r.map.id;
map.createLocation('a', lkMapId, { x: 3, y: 7, title: 'Found' });

const found = map.getLocationAt(lkMapId, 3, 7);
assert(found !== null, 'getLocationAt finds location');
assertEqual(found.title, 'Found', 'correct location returned');

assert(map.getLocationAt(lkMapId, 0, 0) === null, 'returns null for empty cell');
assert(map.getLocationAt(9999, 3, 7) === null, 'returns null for unknown map');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
map.reset();

const fired = {};
map.on(map.EVENTS.MAP_CREATED, () => { fired.mapCreated = true; });
map.on(map.EVENTS.MAP_UPDATED, () => { fired.mapUpdated = true; });
map.on(map.EVENTS.MAP_DELETED, () => { fired.mapDeleted = true; });
map.on(map.EVENTS.LOCATION_CREATED, () => { fired.locCreated = true; });
map.on(map.EVENTS.LOCATION_UPDATED, () => { fired.locUpdated = true; });
map.on(map.EVENTS.LOCATION_DELETED, () => { fired.locDeleted = true; });

r = map.createMap('a', { name: 'Event Map' });
assert(fired.mapCreated, 'MAP_CREATED fires');

map.updateMap('a', r.map.id, { description: 'updated' });
assert(fired.mapUpdated, 'MAP_UPDATED fires');

const eMapId = r.map.id;
r = map.createLocation('a', eMapId, { x: 0, y: 0 });
assert(fired.locCreated, 'LOCATION_CREATED fires');

map.updateLocation('a', eMapId, r.location.id, { title: 'updated' });
assert(fired.locUpdated, 'LOCATION_UPDATED fires');

map.deleteLocation('a', eMapId, r.location.id);
assert(fired.locDeleted, 'LOCATION_DELETED fires');

map.deleteMap('a', eMapId);
assert(fired.mapDeleted, 'MAP_DELETED fires');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
