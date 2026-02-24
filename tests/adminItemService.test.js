/**
 * Tests for adminItemService.js
 */

const item = require('../server/services/adminItemService');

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

// ─── createItem ───────────────────────────────────────────────────────────────

section('createItem - valid');
item.reset();

let r = item.createItem('admin1', { name: 'Iron Sword', type: 'weapon', weight: 3, value_copper: 50 });
assert(r.success, 'creates valid item');
assert(r.item !== undefined, 'returns item');
assert(typeof r.item.id === 'number', 'id is number');
assertEqual(r.item.name, 'Iron Sword', 'name stored');
assertEqual(r.item.type, 'weapon', 'type stored');
assertEqual(r.item.weight, 3, 'weight stored');
assertEqual(r.item.value_copper, 50, 'value_copper stored');
assertEqual(r.item.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.item.createdAt === 'string', 'createdAt set');

// Defaults
r = item.createItem('admin1', { name: 'Basic Item' });
assert(r.success, 'creates with minimal data');
assertEqual(r.item.type, 'misc', 'default type is misc');
assertEqual(r.item.weight, 1, 'default weight is 1');
assertEqual(r.item.value_copper, 0, 'default value is 0');
assertEqual(r.item.max_stack_size, 1, 'default stack size is 1');

// ─── createItem - validation ──────────────────────────────────────────────────

section('createItem - validation');
item.reset();

r = item.createItem('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, item.ITEM_ERRORS.MISSING_NAME, 'error is name_required');

r = item.createItem('a', {});
assert(!r.success, 'rejects missing name');

r = item.createItem('a', { name: 'x', type: 'dragon' });
assert(!r.success, 'rejects invalid type');
assertEqual(r.error, item.ITEM_ERRORS.INVALID_TYPE, 'error is invalid_item_type');

r = item.createItem('a', { name: 'x', weight: -1 });
assert(!r.success, 'rejects negative weight');
assertEqual(r.error, item.ITEM_ERRORS.INVALID_VALUE, 'error is invalid_value');

r = item.createItem('a', { name: 'x', value_copper: -10 });
assert(!r.success, 'rejects negative value_copper');

r = item.createItem('a', { name: 'x', max_stack_size: 0 });
assert(!r.success, 'rejects zero max_stack_size');

// Duplicate name
item.createItem('a', { name: 'Unique Sword' });
r = item.createItem('a', { name: 'Unique Sword' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, item.ITEM_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

// Case-insensitive duplicate
r = item.createItem('a', { name: 'UNIQUE SWORD' });
assert(!r.success, 'rejects case-insensitive duplicate name');

// ─── updateItem ───────────────────────────────────────────────────────────────

section('updateItem');
item.reset();

r = item.createItem('admin1', { name: 'Shield', type: 'armor', weight: 5 });
const id1 = r.item.id;

r = item.updateItem('admin1', id1, { name: 'Iron Shield', weight: 6 });
assert(r.success, 'updateItem succeeds');
assertEqual(r.item.name, 'Iron Shield', 'name updated');
assertEqual(r.item.weight, 6, 'weight updated');
assertEqual(r.item.type, 'armor', 'unchanged field preserved');
assertEqual(r.item.lastEditedBy, 'admin1', 'lastEditedBy set');

// Not found
r = item.updateItem('admin1', 9999, { name: 'x' });
assert(!r.success, 'updateItem fails for unknown id');
assertEqual(r.error, item.ITEM_ERRORS.NOT_FOUND, 'error is item_not_found');

// Duplicate name on update
item.createItem('admin1', { name: 'Other Item' });
r = item.updateItem('admin1', id1, { name: 'Other Item' });
assert(!r.success, 'rejects rename to existing name');
assertEqual(r.error, item.ITEM_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

// Same name (no-op rename) should be fine
r = item.updateItem('admin1', id1, { name: 'Iron Shield' });
assert(r.success, 'same name update succeeds');

// ─── deleteItem ───────────────────────────────────────────────────────────────

section('deleteItem');
item.reset();
r = item.createItem('a', { name: 'Delete Me' });
const delId = r.item.id;

r = item.deleteItem('a', delId);
assert(r.success, 'deleteItem succeeds');
assert(item.getItem(delId) === null, 'item removed after delete');

r = item.deleteItem('a', delId);
assert(!r.success, 'deleteItem fails for unknown id');

// ─── getItem ──────────────────────────────────────────────────────────────────

section('getItem');
item.reset();
r = item.createItem('a', { name: 'Get Me' });
const getRes = item.getItem(r.item.id);
assert(getRes !== null, 'getItem returns item');
assertEqual(getRes.name, 'Get Me', 'correct item returned');
assert(item.getItem(9999) === null, 'getItem null for unknown id');

// ─── listItems / countItems ───────────────────────────────────────────────────

section('listItems / countItems');
item.reset();
item.createItem('a', { name: 'Iron Sword', type: 'weapon' });
item.createItem('a', { name: 'Iron Shield', type: 'armor' });
item.createItem('a', { name: 'Health Potion', type: 'consumable' });
item.createItem('a', { name: 'Iron Ore', type: 'material' });

let items = item.listItems();
assertEqual(items.length, 4, 'listItems returns all 4');
assertEqual(item.countItems(), 4, 'countItems is 4');

items = item.listItems({ search: 'iron' });
assertEqual(items.length, 3, 'search "iron" returns 3');

items = item.listItems({ type: 'weapon' });
assertEqual(items.length, 1, 'type filter returns 1 weapon');
assertEqual(items[0].name, 'Iron Sword', 'correct weapon returned');

items = item.listItems({ search: 'iron', type: 'armor' });
assertEqual(items.length, 1, 'combined search+type filter works');

items = item.listItems({ limit: 2 });
assertEqual(items.length, 2, 'limit works');

items = item.listItems({ limit: 2, offset: 2 });
assertEqual(items.length, 2, 'offset works');

assertEqual(item.countItems('iron'), 3, 'countItems with search');
assertEqual(item.countItems('', 'consumable'), 1, 'countItems with type');

// ─── stats_json / effects_json / requirements_json stored ────────────────────

section('JSON fields');
item.reset();
r = item.createItem('a', {
  name: 'Magic Staff',
  type: 'weapon',
  stats_json: { damage: 10, magic: 5 },
  effects_json: { burn: true },
  requirements_json: { level: 5 }
});
assert(r.success, 'creates with JSON fields');
assert(r.item.stats_json.damage === 10, 'stats_json stored');
assert(r.item.effects_json.burn === true, 'effects_json stored');
assert(r.item.requirements_json.level === 5, 'requirements_json stored');

// ─── ITEM_TYPES constant ──────────────────────────────────────────────────────

section('ITEM_TYPES');
assert(item.ITEM_TYPES.includes('weapon'), 'weapon type exists');
assert(item.ITEM_TYPES.includes('armor'), 'armor type exists');
assert(item.ITEM_TYPES.includes('consumable'), 'consumable type exists');
assert(item.ITEM_TYPES.includes('material'), 'material type exists');
assert(item.ITEM_TYPES.length >= 7, 'at least 7 item types defined');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
item.reset();
const fired = {};
item.on(item.EVENTS.ITEM_CREATED, () => { fired.created = true; });
item.on(item.EVENTS.ITEM_UPDATED, () => { fired.updated = true; });
item.on(item.EVENTS.ITEM_DELETED, () => { fired.deleted = true; });

r = item.createItem('a', { name: 'Event Item' });
assert(fired.created, 'ITEM_CREATED fires');

item.updateItem('a', r.item.id, { weight: 2 });
assert(fired.updated, 'ITEM_UPDATED fires');

item.deleteItem('a', r.item.id);
assert(fired.deleted, 'ITEM_DELETED fires');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
