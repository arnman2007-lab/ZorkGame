/**
 * Tests for adminNpcService.js
 */

const npc = require('../server/services/adminNpcService');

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

// ─── createNpc ────────────────────────────────────────────────────────────────

section('createNpc - valid');
npc.reset();

let r = npc.createNpc('admin1', { name: 'Grigor the Guard', npc_type: 'guard', level: 5, is_hostile: false });
assert(r.success, 'creates valid NPC');
assert(r.npc !== undefined, 'returns npc');
assert(typeof r.npc.id === 'number', 'id is number');
assertEqual(r.npc.name, 'Grigor the Guard', 'name stored');
assertEqual(r.npc.npc_type, 'guard', 'type stored');
assertEqual(r.npc.level, 5, 'level stored');
assertEqual(r.npc.is_hostile, false, 'is_hostile stored');
assertEqual(r.npc.createdBy, 'admin1', 'createdBy stored');
assert(typeof r.npc.createdAt === 'string', 'createdAt set');

// Defaults
r = npc.createNpc('admin1', { name: 'Minimal NPC' });
assert(r.success, 'creates with minimal data');
assertEqual(r.npc.npc_type, 'neutral', 'default type is neutral');
assertEqual(r.npc.level, 1, 'default level is 1');
assertEqual(r.npc.is_hostile, false, 'default is_hostile is false');

// ─── createNpc - validation ───────────────────────────────────────────────────

section('createNpc - validation');
npc.reset();

r = npc.createNpc('a', { name: '' });
assert(!r.success, 'rejects empty name');
assertEqual(r.error, npc.NPC_ERRORS.MISSING_NAME, 'error is name_required');

r = npc.createNpc('a', {});
assert(!r.success, 'rejects missing name');

r = npc.createNpc('a', { name: 'x', npc_type: 'dragon_god' });
assert(!r.success, 'rejects invalid type');
assertEqual(r.error, npc.NPC_ERRORS.INVALID_TYPE, 'error is invalid_npc_type');

r = npc.createNpc('a', { name: 'x', level: 0 });
assert(!r.success, 'rejects level 0');
assertEqual(r.error, npc.NPC_ERRORS.INVALID_VALUE, 'error is invalid_value');

// Duplicate name
npc.createNpc('a', { name: 'Unique Guard' });
r = npc.createNpc('a', { name: 'Unique Guard' });
assert(!r.success, 'rejects duplicate name');
assertEqual(r.error, npc.NPC_ERRORS.DUPLICATE_NAME, 'error is duplicate_name');

r = npc.createNpc('a', { name: 'UNIQUE GUARD' });
assert(!r.success, 'rejects case-insensitive duplicate');

// ─── updateNpc ────────────────────────────────────────────────────────────────

section('updateNpc');
npc.reset();

r = npc.createNpc('admin1', { name: 'Old Name', npc_type: 'enemy', level: 3 });
const id1 = r.npc.id;

r = npc.updateNpc('admin1', id1, { name: 'New Name', level: 10 });
assert(r.success, 'updateNpc succeeds');
assertEqual(r.npc.name, 'New Name', 'name updated');
assertEqual(r.npc.level, 10, 'level updated');
assertEqual(r.npc.npc_type, 'enemy', 'type unchanged');
assertEqual(r.npc.lastEditedBy, 'admin1', 'lastEditedBy set');

// Not found
r = npc.updateNpc('admin1', 9999, { name: 'x' });
assert(!r.success, 'updateNpc fails for unknown id');
assertEqual(r.error, npc.NPC_ERRORS.NOT_FOUND, 'error is npc_not_found');

// Duplicate name on update
npc.createNpc('admin1', { name: 'Other NPC' });
r = npc.updateNpc('admin1', id1, { name: 'Other NPC' });
assert(!r.success, 'rejects rename to existing name');

// Same name is fine
r = npc.updateNpc('admin1', id1, { name: 'New Name' });
assert(r.success, 'same name update succeeds');

// ─── deleteNpc ────────────────────────────────────────────────────────────────

section('deleteNpc');
npc.reset();
r = npc.createNpc('a', { name: 'Delete Me' });
const delId = r.npc.id;

r = npc.deleteNpc('a', delId);
assert(r.success, 'deleteNpc succeeds');
assert(npc.getNpc(delId) === null, 'NPC removed after delete');

r = npc.deleteNpc('a', delId);
assert(!r.success, 'deleteNpc fails for unknown id');

// ─── getNpc / listNpcs / countNpcs ───────────────────────────────────────────

section('getNpc / listNpcs / countNpcs');
npc.reset();
npc.createNpc('a', { name: 'Guard A', npc_type: 'guard', is_hostile: false });
npc.createNpc('a', { name: 'Bandit B', npc_type: 'enemy', is_hostile: true });
npc.createNpc('a', { name: 'Merchant C', npc_type: 'merchant' });

let npcs = npc.listNpcs();
assertEqual(npcs.length, 3, 'listNpcs returns all 3');
assertEqual(npc.countNpcs(), 3, 'countNpcs is 3');

npcs = npc.listNpcs({ search: 'guard' });
assertEqual(npcs.length, 1, 'search returns 1');

npcs = npc.listNpcs({ npc_type: 'enemy' });
assertEqual(npcs.length, 1, 'type filter returns 1');

npcs = npc.listNpcs({ is_hostile: true });
assertEqual(npcs.length, 1, 'hostile filter returns 1');

npcs = npc.listNpcs({ is_hostile: false });
assertEqual(npcs.length, 2, 'non-hostile filter returns 2');

assertEqual(npc.countNpcs('bandit'), 1, 'countNpcs with search');
assertEqual(npc.countNpcs('', 'merchant'), 1, 'countNpcs with type');

// ─── JSON fields ──────────────────────────────────────────────────────────────

section('JSON fields');
npc.reset();
r = npc.createNpc('a', {
  name: 'Shopkeeper',
  npc_type: 'merchant',
  dialogue_json: { greeting: 'Welcome!' },
  shop_inventory_json: { items: [1, 2] },
  loot_table_json: { gold: 10 },
  stats_json: { hp: 50 }
});
assert(r.success, 'creates with JSON fields');
assertEqual(r.npc.dialogue_json.greeting, 'Welcome!', 'dialogue_json stored');
assert(Array.isArray(r.npc.shop_inventory_json.items), 'shop_inventory_json stored');
assertEqual(r.npc.loot_table_json.gold, 10, 'loot_table_json stored');
assertEqual(r.npc.stats_json.hp, 50, 'stats_json stored');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
npc.reset();
const fired = {};
npc.on(npc.EVENTS.NPC_CREATED, () => { fired.created = true; });
npc.on(npc.EVENTS.NPC_UPDATED, () => { fired.updated = true; });
npc.on(npc.EVENTS.NPC_DELETED, () => { fired.deleted = true; });

r = npc.createNpc('a', { name: 'Event NPC' });
assert(fired.created, 'NPC_CREATED fires');

npc.updateNpc('a', r.npc.id, { level: 2 });
assert(fired.updated, 'NPC_UPDATED fires');

npc.deleteNpc('a', r.npc.id);
assert(fired.deleted, 'NPC_DELETED fires');

// ─── NPC_TYPES constant ───────────────────────────────────────────────────────

section('NPC_TYPES');
assert(npc.NPC_TYPES.includes('enemy'), 'enemy type exists');
assert(npc.NPC_TYPES.includes('merchant'), 'merchant type exists');
assert(npc.NPC_TYPES.includes('boss'), 'boss type exists');
assert(npc.NPC_TYPES.length >= 7, 'at least 7 NPC types');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
