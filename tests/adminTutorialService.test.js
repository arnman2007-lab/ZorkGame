/**
 * Tests for adminTutorialService.js
 */

const tut = require('../server/services/adminTutorialService');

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

// ─── createTutorial - valid ───────────────────────────────────────────────────

section('createTutorial - valid');
tut.reset();

let r = tut.createTutorial('admin1', {
  title: 'Getting Started',
  description: 'Learn the basics',
  category: 'general',
  steps_json: [{ text: 'Welcome!' }, { text: 'Move with n/s/e/w' }],
  is_active: true,
  order_index: 1
});
assert(r.success, 'creates valid tutorial');
assert(r.tutorial !== undefined, 'returns tutorial');
assert(typeof r.tutorial.id === 'number', 'id is number');
assertEqual(r.tutorial.title, 'Getting Started', 'title stored');
assertEqual(r.tutorial.category, 'general', 'category stored');
assertEqual(r.tutorial.is_active, true, 'is_active stored');
assertEqual(r.tutorial.order_index, 1, 'order_index stored');
assertEqual(r.tutorial.steps_json.length, 2, 'steps stored');
assertEqual(r.tutorial.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.tutorial.createdAt === 'string', 'createdAt set');

// Defaults
r = tut.createTutorial('admin1', { title: 'Minimal Tutorial' });
assert(r.success, 'creates with minimal data');
assertEqual(r.tutorial.category, 'general', 'default category is general');
assertEqual(r.tutorial.is_active, false, 'default is_active is false');
assert(Array.isArray(r.tutorial.steps_json), 'steps_json defaults to array');
assertEqual(r.tutorial.steps_json.length, 0, 'steps_json starts empty');

// ─── createTutorial - validation ──────────────────────────────────────────────

section('createTutorial - validation');
tut.reset();

r = tut.createTutorial('a', { title: '' });
assert(!r.success, 'rejects empty title');
assertEqual(r.error, tut.TUTORIAL_ERRORS.MISSING_TITLE, 'error is title_required');

r = tut.createTutorial('a', {});
assert(!r.success, 'rejects missing title');

r = tut.createTutorial('a', { title: 'x', category: 'invalid_cat' });
assert(!r.success, 'rejects invalid category');
assertEqual(r.error, tut.TUTORIAL_ERRORS.INVALID_CATEGORY, 'error is invalid_category');

r = tut.createTutorial('a', { title: 'x', steps_json: 'not an array' });
assert(!r.success, 'rejects non-array steps_json');
assertEqual(r.error, tut.TUTORIAL_ERRORS.INVALID_STEPS, 'error is invalid_steps');

r = tut.createTutorial('a', { title: 'x', steps_json: [{ no_text: true }] });
assert(!r.success, 'rejects step without text field');
assertEqual(r.error, tut.TUTORIAL_ERRORS.INVALID_STEPS, 'step must have text');

r = tut.createTutorial('a', { title: 'x', order_index: -1 });
assert(!r.success, 'rejects negative order_index');
assertEqual(r.error, tut.TUTORIAL_ERRORS.INVALID_ORDER, 'error is invalid_order_index');

// Duplicate title
tut.createTutorial('a', { title: 'Unique Tutorial' });
r = tut.createTutorial('a', { title: 'Unique Tutorial' });
assert(!r.success, 'rejects duplicate title');
assertEqual(r.error, tut.TUTORIAL_ERRORS.DUPLICATE_TITLE, 'error is duplicate_title');

r = tut.createTutorial('a', { title: 'UNIQUE TUTORIAL' });
assert(!r.success, 'rejects case-insensitive duplicate');

// ─── updateTutorial ──────────────────────────────────────────────────────────

section('updateTutorial');
tut.reset();

r = tut.createTutorial('admin1', { title: 'Old Title', category: 'combat', is_active: false });
const id1 = r.tutorial.id;

r = tut.updateTutorial('admin1', id1, { title: 'New Title', is_active: true });
assert(r.success, 'updateTutorial succeeds');
assertEqual(r.tutorial.title, 'New Title', 'title updated');
assertEqual(r.tutorial.is_active, true, 'is_active updated');
assertEqual(r.tutorial.category, 'combat', 'category unchanged');
assertEqual(r.tutorial.lastEditedBy, 'admin1', 'lastEditedBy set');

// Not found
r = tut.updateTutorial('admin1', 9999, { title: 'x' });
assert(!r.success, 'updateTutorial fails for unknown id');
assertEqual(r.error, tut.TUTORIAL_ERRORS.NOT_FOUND, 'error is tutorial_not_found');

// Duplicate title on update
tut.createTutorial('admin1', { title: 'Other Tutorial' });
r = tut.updateTutorial('admin1', id1, { title: 'Other Tutorial' });
assert(!r.success, 'rejects rename to existing title');

// Same title is fine
r = tut.updateTutorial('admin1', id1, { title: 'New Title' });
assert(r.success, 'same title update succeeds');

// Update steps
r = tut.updateTutorial('admin1', id1, { steps_json: [{ text: 'Step one' }] });
assert(r.success, 'updates steps_json');
assertEqual(r.tutorial.steps_json.length, 1, 'steps_json updated');

// ─── deleteTutorial ──────────────────────────────────────────────────────────

section('deleteTutorial');
tut.reset();
r = tut.createTutorial('a', { title: 'Delete Me' });
const delId = r.tutorial.id;

r = tut.deleteTutorial('a', delId);
assert(r.success, 'deleteTutorial succeeds');
assert(tut.getTutorial(delId) === null, 'tutorial removed after delete');

r = tut.deleteTutorial('a', delId);
assert(!r.success, 'deleteTutorial fails for unknown id');

// ─── getTutorial / listTutorials / countTutorials ────────────────────────────

section('getTutorial / listTutorials / countTutorials');
tut.reset();
tut.createTutorial('a', { title: 'Combat Basics', category: 'combat', is_active: true, order_index: 2 });
tut.createTutorial('a', { title: 'Movement Guide', category: 'movement', is_active: true, order_index: 1 });
tut.createTutorial('a', { title: 'Crafting 101', category: 'crafting', is_active: false, order_index: 3 });

let tutorials = tut.listTutorials();
assertEqual(tutorials.length, 3, 'listTutorials returns all 3');
assertEqual(tut.countTutorials(), 3, 'countTutorials is 3');

// Sorted by order_index
assertEqual(tutorials[0].title, 'Movement Guide', 'sorted by order_index ascending');
assertEqual(tutorials[1].title, 'Combat Basics', 'second by order_index');

tutorials = tut.listTutorials({ search: 'combat' });
assertEqual(tutorials.length, 1, 'search returns 1');

tutorials = tut.listTutorials({ category: 'crafting' });
assertEqual(tutorials.length, 1, 'category filter returns 1');

tutorials = tut.listTutorials({ is_active: true });
assertEqual(tutorials.length, 2, 'active filter returns 2');

tutorials = tut.listTutorials({ is_active: false });
assertEqual(tutorials.length, 1, 'inactive filter returns 1');

assertEqual(tut.countTutorials('movement'), 1, 'countTutorials with search');
assertEqual(tut.countTutorials('', 'crafting'), 1, 'countTutorials with category');

// ─── TUTORIAL_CATEGORIES constant ────────────────────────────────────────────

section('TUTORIAL_CATEGORIES');
assert(tut.TUTORIAL_CATEGORIES.includes('general'), 'general category exists');
assert(tut.TUTORIAL_CATEGORIES.includes('combat'), 'combat category exists');
assert(tut.TUTORIAL_CATEGORIES.includes('movement'), 'movement category exists');
assert(tut.TUTORIAL_CATEGORIES.includes('crafting'), 'crafting category exists');
assert(tut.TUTORIAL_CATEGORIES.length >= 4, 'at least 4 categories');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
tut.reset();
const fired = {};
tut.on(tut.EVENTS.TUTORIAL_CREATED, () => { fired.created = true; });
tut.on(tut.EVENTS.TUTORIAL_UPDATED, () => { fired.updated = true; });
tut.on(tut.EVENTS.TUTORIAL_DELETED, () => { fired.deleted = true; });

r = tut.createTutorial('a', { title: 'Event Tutorial' });
assert(fired.created, 'TUTORIAL_CREATED fires');

tut.updateTutorial('a', r.tutorial.id, { is_active: true });
assert(fired.updated, 'TUTORIAL_UPDATED fires');

tut.deleteTutorial('a', r.tutorial.id);
assert(fired.deleted, 'TUTORIAL_DELETED fires');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
