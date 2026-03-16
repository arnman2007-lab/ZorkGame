/**
 * Tests for adminClassService.js
 */

const cls = require('../server/services/adminClassService');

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

// ─── createClass ──────────────────────────────────────────────────────────────

section('createClass - valid');
cls.reset();

let r = cls.createClass('admin1', {
  name: 'Warrior',
  description: 'A mighty fighter',
  starting_stats: { strength: 15, constitution: 12 },
  starting_skills: ['sword_fighting', 'shield_block']
});
assert(r.success, 'creates valid class');
assert(r.class !== undefined, 'returns class');
assert(typeof r.class.id === 'number', 'id is number');
assertEqual(r.class.name, 'Warrior', 'name stored');
assertEqual(r.class.description, 'A mighty fighter', 'description stored');
assertEqual(r.class.starting_stats.strength, 15, 'starting_stats stored');
assertEqual(r.class.starting_skills.length, 2, 'starting_skills stored');
assertEqual(r.class.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.class.createdAt === 'string', 'createdAt set');

// Defaults
r = cls.createClass('admin1', { name: 'Mage' });
assert(r.success, 'creates with minimal data');
assert(typeof r.class.starting_stats === 'object', 'default starting_stats is object');
assert(Array.isArray(r.class.starting_skills), 'default starting_skills is array');
assertEqual(r.class.starting_skills.length, 0, 'default starting_skills is empty');

// ─── createClass - validation ─────────────────────────────────────────────────

section('createClass - validation');
cls.reset();

r = cls.createClass('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, cls.CLASS_ERRORS.MISSING_NAME, 'error is name_required');

r = cls.createClass('a', { name: '   ' });
assert(!r.success, 'rejects whitespace-only name');

r = cls.createClass('a', { name: 'Warrior', starting_stats: 'invalid' });
assert(!r.success, 'rejects string starting_stats');
assertEqual(r.error, cls.CLASS_ERRORS.INVALID_STARTING_STATS, 'error is invalid_starting_stats');

r = cls.createClass('a', { name: 'Warrior', starting_stats: [1, 2] });
assert(!r.success, 'rejects array starting_stats');

r = cls.createClass('a', { name: 'Warrior', starting_stats: { unknown_stat: 5 } });
assert(!r.success, 'rejects unknown stat key');

r = cls.createClass('a', { name: 'Warrior', starting_stats: { strength: 'ten' } });
assert(!r.success, 'rejects non-numeric stat value');

r = cls.createClass('a', { name: 'Warrior', starting_skills: 'swordfighting' });
assert(!r.success, 'rejects string starting_skills');
assertEqual(r.error, cls.CLASS_ERRORS.INVALID_STARTING_SKILLS, 'error is invalid_starting_skills');

r = cls.createClass('a', { name: 'Warrior', starting_skills: [123] });
assert(!r.success, 'rejects non-string skills');

r = cls.createClass('a', { name: 'Warrior', starting_skills: [''] });
assert(!r.success, 'rejects empty string skill');

// ─── duplicate name ───────────────────────────────────────────────────────────

section('createClass - duplicate name');
cls.reset();

cls.createClass('admin1', { name: 'Rogue' });
r = cls.createClass('admin2', { name: 'Rogue' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, cls.CLASS_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = cls.createClass('admin2', { name: 'rogue' });
assert(!r.success, 'rejects duplicate name case-insensitive');

// ─── getClass ─────────────────────────────────────────────────────────────────

section('getClass');
cls.reset();

r = cls.createClass('admin1', { name: 'Cleric', description: 'Holy warrior' });
const clericId = r.class.id;

const found = cls.getClass(clericId);
assert(found !== null, 'retrieves class by id');
assertEqual(found.name, 'Cleric', 'correct class returned');

const missing = cls.getClass(9999);
assert(missing === null, 'returns null for unknown id');

// ─── listClasses ──────────────────────────────────────────────────────────────

section('listClasses');
cls.reset();

cls.createClass('admin1', { name: 'Warrior', description: 'melee fighter' });
cls.createClass('admin1', { name: 'Mage', description: 'spell caster' });
cls.createClass('admin1', { name: 'Ranger', description: 'ranged fighter' });

let list = cls.listClasses();
assertEqual(list.length, 3, 'lists all classes');

list = cls.listClasses({ search: 'fighter' });
assertEqual(list.length, 2, 'filters by description text');

list = cls.listClasses({ search: 'mage' });
assertEqual(list.length, 1, 'filters by name case-insensitive');
assertEqual(list[0].name, 'Mage', 'correct class filtered');

list = cls.listClasses({ limit: 2, offset: 0 });
assertEqual(list.length, 2, 'respects limit');

list = cls.listClasses({ limit: 2, offset: 2 });
assertEqual(list.length, 1, 'respects offset');

// ─── countClasses ─────────────────────────────────────────────────────────────

section('countClasses');
assertEqual(cls.countClasses(), 3, 'counts all classes');
assertEqual(cls.countClasses('fighter'), 2, 'counts with search filter');
assertEqual(cls.countClasses('wizard'), 0, 'returns 0 for no matches');

// ─── updateClass ──────────────────────────────────────────────────────────────

section('updateClass - valid');
cls.reset();

r = cls.createClass('admin1', { name: 'Paladin', description: 'Holy knight' });
const paladinId = r.class.id;

r = cls.updateClass('admin2', paladinId, { description: 'Blessed warrior' });
assert(r.success, 'updates description');
assertEqual(r.class.description, 'Blessed warrior', 'description updated');
assertEqual(r.class.lastEditedBy, 'admin2', 'lastEditedBy set');
assert(typeof r.class.updatedAt === 'string', 'updatedAt set');

r = cls.updateClass('admin2', paladinId, { starting_stats: { strength: 12, wisdom: 14 } });
assert(r.success, 'updates starting_stats');
assertEqual(r.class.starting_stats.strength, 12, 'starting_stats updated');

r = cls.updateClass('admin2', paladinId, { starting_skills: ['holy_strike'] });
assert(r.success, 'updates starting_skills');
assertEqual(r.class.starting_skills[0], 'holy_strike', 'starting_skills updated');

section('updateClass - validation');

r = cls.updateClass('admin1', 9999, { name: 'Ghost' });
assert(!r.success, 'rejects unknown class id');
assertEqual(r.error, cls.CLASS_ERRORS.NOT_FOUND, 'error is class_not_found');

r = cls.updateClass('admin1', paladinId, { name: '' });
assert(!r.success, 'rejects empty name on update');

r = cls.updateClass('admin1', paladinId, { starting_stats: { badStat: 5 } });
assert(!r.success, 'rejects invalid stat on update');

section('updateClass - duplicate name');
cls.reset();

cls.createClass('admin1', { name: 'Monk' });
r = cls.createClass('admin1', { name: 'Shaman' });
const shamanId = r.class.id;

r = cls.updateClass('admin1', shamanId, { name: 'Monk' });
assert(!r.success, 'rejects rename to existing name');
assertEqual(r.error, cls.CLASS_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = cls.updateClass('admin1', shamanId, { name: 'Shaman' });
assert(r.success, 'allows update keeping same name');

// ─── deleteClass ──────────────────────────────────────────────────────────────

section('deleteClass');
cls.reset();

r = cls.createClass('admin1', { name: 'Necromancer' });
const necroId = r.class.id;

r = cls.deleteClass('admin1', necroId);
assert(r.success, 'deletes existing class');
assert(cls.getClass(necroId) === null, 'class no longer retrievable');

r = cls.deleteClass('admin1', necroId);
assert(!r.success, 'rejects delete of non-existent class');
assertEqual(r.error, cls.CLASS_ERRORS.NOT_FOUND, 'error is class_not_found');

// ─── events ───────────────────────────────────────────────────────────────────

section('events');
cls.reset();

let createdEvent = null;
let updatedEvent = null;
let deletedEvent = null;

cls.on(cls.EVENTS.CLASS_CREATED, e => { createdEvent = e; });
cls.on(cls.EVENTS.CLASS_UPDATED, e => { updatedEvent = e; });
cls.on(cls.EVENTS.CLASS_DELETED, e => { deletedEvent = e; });

r = cls.createClass('admin1', { name: 'Bard' });
const bardId = r.class.id;
assert(createdEvent !== null, 'CLASS_CREATED event fired');
assertEqual(createdEvent.name, 'Bard', 'event includes name');

cls.updateClass('admin1', bardId, { description: 'Musical hero' });
assert(updatedEvent !== null, 'CLASS_UPDATED event fired');

cls.deleteClass('admin1', bardId);
assert(deletedEvent !== null, 'CLASS_DELETED event fired');

// ─── module exports ───────────────────────────────────────────────────────────

section('module exports');
assert(typeof cls.createClass === 'function', 'exports createClass');
assert(typeof cls.updateClass === 'function', 'exports updateClass');
assert(typeof cls.deleteClass === 'function', 'exports deleteClass');
assert(typeof cls.getClass === 'function', 'exports getClass');
assert(typeof cls.listClasses === 'function', 'exports listClasses');
assert(typeof cls.countClasses === 'function', 'exports countClasses');
assert(typeof cls.reset === 'function', 'exports reset');
assert(typeof cls.CLASS_ERRORS === 'object', 'exports CLASS_ERRORS');
assert(typeof cls.EVENTS === 'object', 'exports EVENTS');
assert(Array.isArray(cls.VALID_STATS), 'exports VALID_STATS array');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
