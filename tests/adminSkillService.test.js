/**
 * Tests for adminSkillService.js
 */

const svc = require('../server/services/adminSkillService');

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

// ─── createSkill ──────────────────────────────────────────────────────────────

section('createSkill - valid');
svc.reset();

let r = svc.createSkill('admin1', {
  name: 'Swordfighting',
  description: 'Mastery of bladed weapons',
  category: 'combat',
  max_level: 100,
  base_experience: 200
});
assert(r.success, 'creates valid skill');
assert(r.skill !== undefined, 'returns skill');
assert(typeof r.skill.id === 'number', 'id is number');
assertEqual(r.skill.name, 'Swordfighting', 'name stored');
assertEqual(r.skill.description, 'Mastery of bladed weapons', 'description stored');
assertEqual(r.skill.category, 'combat', 'category stored');
assertEqual(r.skill.max_level, 100, 'max_level stored');
assertEqual(r.skill.base_experience, 200, 'base_experience stored');
assertEqual(r.skill.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.skill.createdAt === 'string', 'createdAt set');
assert(typeof r.skill.updatedAt === 'string', 'updatedAt set');

// Defaults
r = svc.createSkill('admin1', { name: 'Mining' });
assert(r.success, 'creates with minimal data');
assertEqual(r.skill.category, 'other', 'default category is other');
assertEqual(r.skill.max_level, 100, 'default max_level is 100');
assertEqual(r.skill.base_experience, 100, 'default base_experience is 100');
assertEqual(r.skill.description, '', 'default description is empty string');

// All valid categories
section('createSkill - all valid categories');
svc.reset();
for (const cat of svc.VALID_CATEGORIES) {
  r = svc.createSkill('admin1', { name: 'Skill_' + cat, category: cat });
  assert(r.success, `accepts category: ${cat}`);
}

// ─── createSkill - validation ─────────────────────────────────────────────────

section('createSkill - validation');
svc.reset();

r = svc.createSkill('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, svc.SKILL_ERRORS.MISSING_NAME, 'error is name_required');

r = svc.createSkill('a', { name: '   ' });
assert(!r.success, 'rejects whitespace-only name');
assertEqual(r.error, svc.SKILL_ERRORS.MISSING_NAME, 'error is name_required for whitespace');

r = svc.createSkill('a', { name: 'Archery', category: 'badcat' });
assert(!r.success, 'rejects invalid category');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_CATEGORY, 'error is invalid_category');

r = svc.createSkill('a', { name: 'Archery', category: 123 });
assert(!r.success, 'rejects non-string category');

r = svc.createSkill('a', { name: 'Archery', max_level: 0 });
assert(!r.success, 'rejects max_level of 0');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_MAX_LEVEL, 'error is invalid_max_level');

r = svc.createSkill('a', { name: 'Archery', max_level: -5 });
assert(!r.success, 'rejects negative max_level');

r = svc.createSkill('a', { name: 'Archery', max_level: 1.5 });
assert(!r.success, 'rejects non-integer max_level');

r = svc.createSkill('a', { name: 'Archery', max_level: 'fifty' });
assert(!r.success, 'rejects string max_level');

r = svc.createSkill('a', { name: 'Archery', base_experience: -1 });
assert(!r.success, 'rejects negative base_experience');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_BASE_EXPERIENCE, 'error is invalid_base_experience');

r = svc.createSkill('a', { name: 'Archery', base_experience: 'lots' });
assert(!r.success, 'rejects string base_experience');

r = svc.createSkill('a', { name: 'Archery', base_experience: 0 });
assert(r.success, 'allows base_experience of 0');

// ─── createSkill - duplicate name ─────────────────────────────────────────────

section('createSkill - duplicate name');
svc.reset();

svc.createSkill('admin1', { name: 'Fishing' });
r = svc.createSkill('admin2', { name: 'Fishing' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, svc.SKILL_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = svc.createSkill('admin2', { name: 'fishing' });
assert(!r.success, 'rejects duplicate name case-insensitive');
assertEqual(r.error, svc.SKILL_ERRORS.DUPLICATE_NAME, 'error is duplicate_name case-insensitive');

r = svc.createSkill('admin2', { name: 'FISHING' });
assert(!r.success, 'rejects all-caps duplicate');

// ─── getSkill ─────────────────────────────────────────────────────────────────

section('getSkill');
svc.reset();

r = svc.createSkill('admin1', { name: 'Alchemy', description: 'Potion making' });
const alchemyId = r.skill.id;

const found = svc.getSkill(alchemyId);
assert(found !== null, 'retrieves skill by id');
assertEqual(found.name, 'Alchemy', 'correct skill returned');

const missing = svc.getSkill(9999);
assert(missing === null, 'returns null for unknown id');

// ─── listSkills ───────────────────────────────────────────────────────────────

section('listSkills');
svc.reset();

svc.createSkill('admin1', { name: 'Swordfighting', description: 'melee combat', category: 'combat' });
svc.createSkill('admin1', { name: 'Archery', description: 'ranged combat', category: 'combat' });
svc.createSkill('admin1', { name: 'Blacksmithing', description: 'craft weapons', category: 'crafting' });
svc.createSkill('admin1', { name: 'Fishing', description: 'catch fish', category: 'other' });

let list = svc.listSkills();
assertEqual(list.length, 4, 'lists all skills');

list = svc.listSkills({ search: 'combat' });
assertEqual(list.length, 2, 'filters by description text');

list = svc.listSkills({ search: 'arch' });
assertEqual(list.length, 1, 'filters by name text');
assertEqual(list[0].name, 'Archery', 'correct skill filtered');

list = svc.listSkills({ category: 'combat' });
assertEqual(list.length, 2, 'filters by category');

list = svc.listSkills({ category: 'crafting' });
assertEqual(list.length, 1, 'filters single category');
assertEqual(list[0].name, 'Blacksmithing', 'correct category skill returned');

list = svc.listSkills({ search: 'combat', category: 'combat' });
assertEqual(list.length, 2, 'combines search and category filters');

list = svc.listSkills({ limit: 2, offset: 0 });
assertEqual(list.length, 2, 'respects limit');

list = svc.listSkills({ limit: 2, offset: 2 });
assertEqual(list.length, 2, 'respects offset');

list = svc.listSkills({ limit: 2, offset: 3 });
assertEqual(list.length, 1, 'offset near end returns remaining items');

// ─── countSkills ──────────────────────────────────────────────────────────────

section('countSkills');
assertEqual(svc.countSkills(), 4, 'counts all skills');
assertEqual(svc.countSkills('combat'), 2, 'counts with search filter');
assertEqual(svc.countSkills('', 'crafting'), 1, 'counts with category filter');
assertEqual(svc.countSkills('combat', 'combat'), 2, 'counts with both filters');
assertEqual(svc.countSkills('wizard'), 0, 'returns 0 for no matches');

// ─── updateSkill ──────────────────────────────────────────────────────────────

section('updateSkill - valid');
svc.reset();

r = svc.createSkill('admin1', { name: 'Herbalism', description: 'Gathering herbs', category: 'crafting' });
const herbalismId = r.skill.id;

r = svc.updateSkill('admin2', herbalismId, { description: 'Gathering and processing herbs' });
assert(r.success, 'updates description');
assertEqual(r.skill.description, 'Gathering and processing herbs', 'description updated');
assertEqual(r.skill.lastEditedBy, 'admin2', 'lastEditedBy set');
assert(typeof r.skill.updatedAt === 'string', 'updatedAt set');

r = svc.updateSkill('admin2', herbalismId, { category: 'magic' });
assert(r.success, 'updates category');
assertEqual(r.skill.category, 'magic', 'category updated');

r = svc.updateSkill('admin2', herbalismId, { max_level: 50 });
assert(r.success, 'updates max_level');
assertEqual(r.skill.max_level, 50, 'max_level updated');

r = svc.updateSkill('admin2', herbalismId, { base_experience: 300 });
assert(r.success, 'updates base_experience');
assertEqual(r.skill.base_experience, 300, 'base_experience updated');

r = svc.updateSkill('admin2', herbalismId, { name: 'Advanced Herbalism' });
assert(r.success, 'updates name');
assertEqual(r.skill.name, 'Advanced Herbalism', 'name updated');

section('updateSkill - validation');

r = svc.updateSkill('admin1', 9999, { name: 'Ghost Skill' });
assert(!r.success, 'rejects unknown skill id');
assertEqual(r.error, svc.SKILL_ERRORS.NOT_FOUND, 'error is skill_not_found');

r = svc.updateSkill('admin1', herbalismId, { name: '' });
assert(!r.success, 'rejects empty name on update');
assertEqual(r.error, svc.SKILL_ERRORS.MISSING_NAME, 'error is name_required on update');

r = svc.updateSkill('admin1', herbalismId, { category: 'invalid_cat' });
assert(!r.success, 'rejects invalid category on update');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_CATEGORY, 'error is invalid_category on update');

r = svc.updateSkill('admin1', herbalismId, { max_level: 0 });
assert(!r.success, 'rejects max_level 0 on update');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_MAX_LEVEL, 'error is invalid_max_level on update');

r = svc.updateSkill('admin1', herbalismId, { base_experience: -10 });
assert(!r.success, 'rejects negative base_experience on update');
assertEqual(r.error, svc.SKILL_ERRORS.INVALID_BASE_EXPERIENCE, 'error is invalid_base_experience on update');

section('updateSkill - duplicate name');
svc.reset();

svc.createSkill('admin1', { name: 'Mining' });
r = svc.createSkill('admin1', { name: 'Cooking' });
const cookingId = r.skill.id;

r = svc.updateSkill('admin1', cookingId, { name: 'Mining' });
assert(!r.success, 'rejects rename to existing name');
assertEqual(r.error, svc.SKILL_ERRORS.DUPLICATE_NAME, 'error is duplicate_name on rename');

r = svc.updateSkill('admin1', cookingId, { name: 'Cooking' });
assert(r.success, 'allows update keeping same name');

r = svc.updateSkill('admin1', cookingId, { name: 'cooking' });
assert(r.success, 'allows update keeping same name different case');

// ─── deleteSkill ──────────────────────────────────────────────────────────────

section('deleteSkill');
svc.reset();

r = svc.createSkill('admin1', { name: 'Necromancy' });
const necroId = r.skill.id;

r = svc.deleteSkill('admin1', necroId);
assert(r.success, 'deletes existing skill');
assert(svc.getSkill(necroId) === null, 'skill no longer retrievable');

r = svc.deleteSkill('admin1', necroId);
assert(!r.success, 'rejects delete of non-existent skill');
assertEqual(r.error, svc.SKILL_ERRORS.NOT_FOUND, 'error is skill_not_found');

r = svc.deleteSkill('admin1', 9999);
assert(!r.success, 'rejects delete of unknown id');

// ─── events ───────────────────────────────────────────────────────────────────

section('events');
svc.reset();

let createdEvent = null;
let updatedEvent = null;
let deletedEvent = null;

svc.on(svc.EVENTS.SKILL_CREATED, e => { createdEvent = e; });
svc.on(svc.EVENTS.SKILL_UPDATED, e => { updatedEvent = e; });
svc.on(svc.EVENTS.SKILL_DELETED, e => { deletedEvent = e; });

r = svc.createSkill('admin1', { name: 'Tracking' });
const trackingId = r.skill.id;
assert(createdEvent !== null, 'SKILL_CREATED event fired');
assertEqual(createdEvent.name, 'Tracking', 'event includes name');
assertEqual(createdEvent.actorAdminId, 'admin1', 'event includes actorAdminId');

svc.updateSkill('admin2', trackingId, { description: 'Follow tracks' });
assert(updatedEvent !== null, 'SKILL_UPDATED event fired');
assertEqual(updatedEvent.id, trackingId, 'update event includes id');

svc.deleteSkill('admin3', trackingId);
assert(deletedEvent !== null, 'SKILL_DELETED event fired');
assertEqual(deletedEvent.id, trackingId, 'delete event includes id');
assertEqual(deletedEvent.actorAdminId, 'admin3', 'delete event includes actorAdminId');

// ─── reset ────────────────────────────────────────────────────────────────────

section('reset');
svc.reset();
svc.createSkill('admin1', { name: 'Skill A' });
svc.createSkill('admin1', { name: 'Skill B' });
assertEqual(svc.countSkills(), 2, 'two skills before reset');
svc.reset();
assertEqual(svc.countSkills(), 0, 'reset clears all skills');

// IDs restart after reset
r = svc.createSkill('admin1', { name: 'Fresh Skill' });
assertEqual(r.skill.id, 1, 'IDs restart from 1 after reset');

// ─── module exports ───────────────────────────────────────────────────────────

section('module exports');
assert(typeof svc.createSkill === 'function', 'exports createSkill');
assert(typeof svc.updateSkill === 'function', 'exports updateSkill');
assert(typeof svc.deleteSkill === 'function', 'exports deleteSkill');
assert(typeof svc.getSkill === 'function', 'exports getSkill');
assert(typeof svc.listSkills === 'function', 'exports listSkills');
assert(typeof svc.countSkills === 'function', 'exports countSkills');
assert(typeof svc.reset === 'function', 'exports reset');
assert(typeof svc.on === 'function', 'exports on');
assert(typeof svc.off === 'function', 'exports off');
assert(typeof svc.SKILL_ERRORS === 'object', 'exports SKILL_ERRORS');
assert(typeof svc.EVENTS === 'object', 'exports EVENTS');
assert(Array.isArray(svc.VALID_CATEGORIES), 'exports VALID_CATEGORIES array');
assert(svc.VALID_CATEGORIES.includes('combat'), 'VALID_CATEGORIES includes combat');
assert(svc.VALID_CATEGORIES.includes('crafting'), 'VALID_CATEGORIES includes crafting');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
