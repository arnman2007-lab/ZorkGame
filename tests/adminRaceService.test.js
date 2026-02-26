/**
 * Tests for adminRaceService.js
 */

const race = require('../server/services/adminRaceService');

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

// ─── createRace ───────────────────────────────────────────────────────────────

section('createRace - valid');
race.reset();

let r = race.createRace('admin1', {
  name: 'Elf',
  description: 'Graceful and wise',
  stat_bonuses: { agility: 2, intelligence: 1 },
  available_classes: ['ranger', 'mage']
});
assert(r.success, 'creates valid race');
assert(r.race !== undefined, 'returns race object');
assert(typeof r.race.id === 'number', 'id is number');
assertEqual(r.race.name, 'Elf', 'name stored');
assertEqual(r.race.description, 'Graceful and wise', 'description stored');
assertEqual(r.race.stat_bonuses.agility, 2, 'stat bonus agility stored');
assertEqual(r.race.stat_bonuses.intelligence, 1, 'stat bonus intelligence stored');
assert(Array.isArray(r.race.available_classes), 'available_classes is array');
assertEqual(r.race.available_classes.length, 2, 'two available classes');
assertEqual(r.race.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.race.createdAt === 'string', 'createdAt set');

// Minimal data (defaults)
r = race.createRace('admin1', { name: 'Human' });
assert(r.success, 'creates with minimal data');
assert(typeof r.race.stat_bonuses === 'object', 'stat_bonuses defaults to object');
assert(Array.isArray(r.race.available_classes), 'available_classes defaults to array');
assertEqual(Object.keys(r.race.stat_bonuses).length, 0, 'default stat_bonuses is empty');
assertEqual(r.race.available_classes.length, 0, 'default available_classes is empty');

// ─── createRace - validation ───────────────────────────────────────────────────

section('createRace - validation');
race.reset();

r = race.createRace('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, race.RACE_ERRORS.MISSING_NAME, 'error is name_required');

r = race.createRace('a', {});
assert(!r.success, 'rejects missing name');

r = race.createRace('a', { name: 'x', stat_bonuses: 'not-an-object' });
assert(!r.success, 'rejects non-object stat_bonuses');
assertEqual(r.error, race.RACE_ERRORS.INVALID_STAT_BONUSES, 'error is invalid_stat_bonuses');

r = race.createRace('a', { name: 'x', stat_bonuses: ['strength', 2] });
assert(!r.success, 'rejects array stat_bonuses');

r = race.createRace('a', { name: 'x', stat_bonuses: { unknownStat: 5 } });
assert(!r.success, 'rejects unknown stat key');

r = race.createRace('a', { name: 'x', stat_bonuses: { strength: 'high' } });
assert(!r.success, 'rejects non-number stat value');

r = race.createRace('a', { name: 'x', available_classes: 'warrior' });
assert(!r.success, 'rejects non-array available_classes');
assertEqual(r.error, race.RACE_ERRORS.INVALID_AVAILABLE_CLASSES, 'error is invalid_available_classes');

r = race.createRace('a', { name: 'x', available_classes: [123] });
assert(!r.success, 'rejects non-string class entry');

// Duplicate name
race.createRace('a', { name: 'Dwarf' });
r = race.createRace('a', { name: 'Dwarf' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, race.RACE_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = race.createRace('a', { name: 'DWARF' });
assert(!r.success, 'rejects case-insensitive duplicate');

// ─── updateRace ───────────────────────────────────────────────────────────────

section('updateRace');
race.reset();

r = race.createRace('admin1', { name: 'Gnome', description: 'Tiny folk', stat_bonuses: { intelligence: 3 } });
const id1 = r.race.id;

r = race.updateRace('admin1', id1, { name: 'Gnome Updated', description: 'Tiny but clever' });
assert(r.success, 'updateRace succeeds');
assertEqual(r.race.name, 'Gnome Updated', 'name updated');
assertEqual(r.race.description, 'Tiny but clever', 'description updated');
assertEqual(r.race.stat_bonuses.intelligence, 3, 'stat_bonuses unchanged');
assertEqual(r.race.lastEditedBy, 'admin1', 'lastEditedBy set');

// Stat bonus update
r = race.updateRace('admin1', id1, { stat_bonuses: { wisdom: 1, constitution: -1 } });
assert(r.success, 'stat_bonuses update succeeds');
assertEqual(r.race.stat_bonuses.wisdom, 1, 'wisdom bonus stored');
assertEqual(r.race.stat_bonuses.constitution, -1, 'negative bonus stored');

// Not found
r = race.updateRace('admin1', 9999, { name: 'Ghost' });
assert(!r.success, 'updateRace fails for unknown id');
assertEqual(r.error, race.RACE_ERRORS.NOT_FOUND, 'error is race_not_found');

// Duplicate name on update
race.createRace('admin1', { name: 'Orc' });
r = race.updateRace('admin1', id1, { name: 'Orc' });
assert(!r.success, 'rejects rename to existing name');

// Same name is fine
r = race.updateRace('admin1', id1, { name: 'Gnome Updated' });
assert(r.success, 'same name update succeeds');

// ─── deleteRace ───────────────────────────────────────────────────────────────

section('deleteRace');
race.reset();
r = race.createRace('a', { name: 'Delete Me' });
const delId = r.race.id;

r = race.deleteRace('a', delId);
assert(r.success, 'deleteRace succeeds');
assert(race.getRace(delId) === null, 'race removed after delete');

r = race.deleteRace('a', delId);
assert(!r.success, 'deleteRace fails for unknown id');
assertEqual(r.error, race.RACE_ERRORS.NOT_FOUND, 'error is race_not_found');

// ─── getRace / listRaces / countRaces ─────────────────────────────────────────

section('getRace / listRaces / countRaces');
race.reset();
race.createRace('a', { name: 'Elf', description: 'Forest dweller', stat_bonuses: { agility: 2 } });
race.createRace('a', { name: 'Dwarf', description: 'Mountain folk', stat_bonuses: { constitution: 2 } });
race.createRace('a', { name: 'Human', description: 'Versatile' });

let races = race.listRaces();
assertEqual(races.length, 3, 'listRaces returns all 3');
assertEqual(race.countRaces(), 3, 'countRaces is 3');

races = race.listRaces({ search: 'elf' });
assertEqual(races.length, 1, 'search by name returns 1');

races = race.listRaces({ search: 'mountain' });
assertEqual(races.length, 1, 'search by description returns 1');

races = race.listRaces({ limit: 2 });
assertEqual(races.length, 2, 'limit works');

races = race.listRaces({ offset: 2 });
assertEqual(races.length, 1, 'offset works');

assertEqual(race.countRaces('elf'), 1, 'countRaces with search');

const found = race.getRace(races[0].id);
assert(found !== null, 'getRace returns race');

// ─── Events ───────────────────────────────────────────────────────────────────

section('Events');
race.reset();
const fired = {};
race.on(race.EVENTS.RACE_CREATED, () => { fired.created = true; });
race.on(race.EVENTS.RACE_UPDATED, () => { fired.updated = true; });
race.on(race.EVENTS.RACE_DELETED, () => { fired.deleted = true; });

r = race.createRace('a', { name: 'Event Race' });
assert(fired.created, 'RACE_CREATED fires');

race.updateRace('a', r.race.id, { description: 'Updated' });
assert(fired.updated, 'RACE_UPDATED fires');

race.deleteRace('a', r.race.id);
assert(fired.deleted, 'RACE_DELETED fires');

// ─── VALID_STATS constant ─────────────────────────────────────────────────────

section('VALID_STATS');
assert(race.VALID_STATS.includes('strength'), 'strength is valid');
assert(race.VALID_STATS.includes('agility'), 'agility is valid');
assert(race.VALID_STATS.includes('intelligence'), 'intelligence is valid');
assert(race.VALID_STATS.includes('health'), 'health is valid');
assert(race.VALID_STATS.length >= 9, 'at least 9 valid stats');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
