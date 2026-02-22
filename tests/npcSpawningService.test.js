/**
 * Tests for NPC Spawning Service
 * Covers: defineNpc, getNpcById, getAllNpcs, getNpcsByType,
 *         spawnNpc, despawnNpc, getNpcsAtLocation, getNpcInstance,
 *         moveNpcInstance, getAllInstances
 */

const npcSpawningService = require('../server/services/npcSpawningService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function makeNpcData(overrides = {}) {
  return {
    name: 'Goblin',
    type: 'enemy',
    description: 'A small green creature',
    level: 1,
    maxHealth: 50,
    isHostile: true,
    isActive: true,
    stats: { attack: 5, defense: 2 },
    dialogue: [],
    ...overrides
  };
}

console.log('\n=== NPC Spawning Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports NPC_TYPES', () => {
  const t = npcSpawningService.NPC_TYPES;
  assert(t.MERCHANT === 'merchant');
  assert(t.QUEST_GIVER === 'quest_giver');
  assert(t.GUARD === 'guard');
  assert(t.ENEMY === 'enemy');
  assert(t.TRAINER === 'trainer');
  assert(t.INNKEEPER === 'innkeeper');
  assert(t.GENERIC === 'generic');
});

test('exports NPC_RESULTS', () => {
  const r = npcSpawningService.NPC_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.NPC_NOT_FOUND === 'npc_not_found');
  assert(r.INSTANCE_NOT_FOUND === 'instance_not_found');
  assert(r.INVALID_DATA === 'invalid_data');
  assert(r.INVALID_TYPE === 'invalid_type');
  assert(r.INVALID_LOCATION === 'invalid_location');
});

test('exports all required functions', () => {
  const fns = ['defineNpc', 'getNpcById', 'getAllNpcs', 'getNpcsByType',
    'spawnNpc', 'despawnNpc', 'getNpcsAtLocation', 'getNpcInstance',
    'moveNpcInstance', 'getAllInstances', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcSpawningService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// defineNpc
// ==========================================
console.log('\n--- defineNpc Tests ---');

test('fails with no data', () => {
  const r = npcSpawningService.defineNpc(null);
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_DATA);
});

test('fails with missing name', () => {
  const r = npcSpawningService.defineNpc({ type: 'enemy' });
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_DATA);
});

test('fails with invalid type', () => {
  const r = npcSpawningService.defineNpc(makeNpcData({ type: 'dragon_lord' }));
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_TYPE);
});

test('fails with non-integer level', () => {
  const r = npcSpawningService.defineNpc(makeNpcData({ level: 2.5 }));
  assert(!r.success);
});

test('fails with negative maxHealth', () => {
  const r = npcSpawningService.defineNpc(makeNpcData({ maxHealth: -10 }));
  assert(!r.success);
});

test('creates NPC with all fields', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.defineNpc(makeNpcData());
  assert(r.success, r.reason);
  assertEqual(r.npc.name, 'Goblin');
  assertEqual(r.npc.type, 'enemy');
  assertEqual(r.npc.level, 1);
  assertEqual(r.npc.maxHealth, 50);
  assertEqual(r.npc.isHostile, true);
  assert(Number.isInteger(r.npc.id));
  assert(r.npc.id > 0);
});

test('creates NPC with defaults', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.defineNpc({ name: 'Unnamed' });
  assert(r.success);
  assertEqual(r.npc.type, 'generic');
  assertEqual(r.npc.level, 1);
  assertEqual(r.npc.maxHealth, 100);
  assertEqual(r.npc.isHostile, false);
  assertEqual(r.npc.description, '');
});

test('assigns sequential IDs', () => {
  npcSpawningService.reset();
  const r1 = npcSpawningService.defineNpc(makeNpcData({ name: 'A' }));
  const r2 = npcSpawningService.defineNpc(makeNpcData({ name: 'B' }));
  assert(r2.npc.id > r1.npc.id);
});

// ==========================================
// getNpcById
// ==========================================
console.log('\n--- getNpcById Tests ---');

test('returns NPC by ID', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.defineNpc(makeNpcData({ name: 'Troll' }));
  const got = npcSpawningService.getNpcById(r.npc.id);
  assert(got.success);
  assertEqual(got.npc.name, 'Troll');
});

test('fails for unknown ID', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.getNpcById(9999);
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.NPC_NOT_FOUND);
});

// ==========================================
// getAllNpcs
// ==========================================
console.log('\n--- getAllNpcs Tests ---');

test('returns empty when no NPCs defined', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.getAllNpcs();
  assertEqual(r.total, 0);
  assertEqual(r.npcs.length, 0);
});

test('returns all defined NPCs', () => {
  npcSpawningService.reset();
  npcSpawningService.defineNpc(makeNpcData({ name: 'A' }));
  npcSpawningService.defineNpc(makeNpcData({ name: 'B' }));
  const r = npcSpawningService.getAllNpcs();
  assertEqual(r.total, 2);
  assertEqual(r.npcs.length, 2);
});

// ==========================================
// getNpcsByType
// ==========================================
console.log('\n--- getNpcsByType Tests ---');

test('fails for invalid type', () => {
  const r = npcSpawningService.getNpcsByType('wizard_lord');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_TYPE);
});

test('returns NPCs of matching type', () => {
  npcSpawningService.reset();
  npcSpawningService.defineNpc(makeNpcData({ name: 'Goblin', type: 'enemy' }));
  npcSpawningService.defineNpc(makeNpcData({ name: 'Orc', type: 'enemy' }));
  npcSpawningService.defineNpc({ name: 'Bob', type: 'merchant' });
  const r = npcSpawningService.getNpcsByType('enemy');
  assert(r.success);
  assertEqual(r.npcs.length, 2);
});

test('returns empty array for type with no NPCs', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.getNpcsByType('trainer');
  assert(r.success);
  assertEqual(r.npcs.length, 0);
});

// ==========================================
// spawnNpc
// ==========================================
console.log('\n--- spawnNpc Tests ---');

test('fails for invalid npcId', () => {
  const r = npcSpawningService.spawnNpc(0, 'zone_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_DATA);
});

test('fails for missing locationId', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const r = npcSpawningService.spawnNpc(npc.npc.id, '');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_LOCATION);
});

test('fails for nonexistent NPC', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.spawnNpc(9999, 'zone_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.NPC_NOT_FOUND);
});

test('spawns NPC at location', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const r = npcSpawningService.spawnNpc(npc.npc.id, 'zone_entrance');
  assert(r.success, r.reason);
  assertEqual(r.instance.npcId, npc.npc.id);
  assertEqual(r.instance.locationId, 'zone_entrance');
  assertEqual(r.instance.health, 50); // maxHealth
  assertEqual(r.instance.isAlive, true);
  assert(typeof r.instance.instanceId === 'string');
});

test('spawns with custom health', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData({ maxHealth: 100 }));
  const r = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1', { health: 30 });
  assert(r.success);
  assertEqual(r.instance.health, 30);
});

test('health capped at maxHealth', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData({ maxHealth: 50 }));
  const r = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1', { health: 9999 });
  assert(r.success);
  assertEqual(r.instance.health, 50);
});

test('spawns multiple instances of same NPC', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const r1 = npcSpawningService.spawnNpc(npc.npc.id, 'zone_a');
  const r2 = npcSpawningService.spawnNpc(npc.npc.id, 'zone_a');
  assert(r1.instance.instanceId !== r2.instance.instanceId);
});

// ==========================================
// despawnNpc
// ==========================================
console.log('\n--- despawnNpc Tests ---');

test('fails for unknown instance', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.despawnNpc('npc_instance_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INSTANCE_NOT_FOUND);
});

test('despawns instance', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  const r = npcSpawningService.despawnNpc(inst.instance.instanceId);
  assert(r.success);
  const check = npcSpawningService.getNpcInstance(inst.instance.instanceId);
  assert(!check.success);
});

test('despawned NPC removed from location', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  npcSpawningService.despawnNpc(inst.instance.instanceId);
  const atLoc = npcSpawningService.getNpcsAtLocation('zone_1');
  assertEqual(atLoc.instances.length, 0);
});

// ==========================================
// getNpcsAtLocation
// ==========================================
console.log('\n--- getNpcsAtLocation Tests ---');

test('fails for empty locationId', () => {
  const r = npcSpawningService.getNpcsAtLocation('');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_LOCATION);
});

test('returns empty for location with no NPCs', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.getNpcsAtLocation('empty_zone');
  assert(r.success);
  assertEqual(r.instances.length, 0);
});

test('returns all NPCs at location', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  npcSpawningService.spawnNpc(npc.npc.id, 'dungeon_1');
  npcSpawningService.spawnNpc(npc.npc.id, 'dungeon_1');
  npcSpawningService.spawnNpc(npc.npc.id, 'dungeon_2');
  const r = npcSpawningService.getNpcsAtLocation('dungeon_1');
  assert(r.success);
  assertEqual(r.instances.length, 2);
});

// ==========================================
// getNpcInstance
// ==========================================
console.log('\n--- getNpcInstance Tests ---');

test('fails for unknown instance', () => {
  const r = npcSpawningService.getNpcInstance('npc_instance_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INSTANCE_NOT_FOUND);
});

test('returns instance by ID', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData({ name: 'Ogre' }));
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'cave');
  const r = npcSpawningService.getNpcInstance(inst.instance.instanceId);
  assert(r.success);
  assertEqual(r.instance.name, 'Ogre');
  assertEqual(r.instance.locationId, 'cave');
});

// ==========================================
// moveNpcInstance
// ==========================================
console.log('\n--- moveNpcInstance Tests ---');

test('fails for unknown instance', () => {
  const r = npcSpawningService.moveNpcInstance('npc_instance_9999', 'new_zone');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INSTANCE_NOT_FOUND);
});

test('fails for empty newLocationId', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  const r = npcSpawningService.moveNpcInstance(inst.instance.instanceId, '');
  assert(!r.success);
  assertEqual(r.errorCode, npcSpawningService.NPC_RESULTS.INVALID_LOCATION);
});

test('moves instance to new location', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_a');
  const r = npcSpawningService.moveNpcInstance(inst.instance.instanceId, 'zone_b');
  assert(r.success, r.reason);
  assertEqual(r.instance.locationId, 'zone_b');
});

test('old location cleared after move', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_a');
  npcSpawningService.moveNpcInstance(inst.instance.instanceId, 'zone_b');
  const atA = npcSpawningService.getNpcsAtLocation('zone_a');
  const atB = npcSpawningService.getNpcsAtLocation('zone_b');
  assertEqual(atA.instances.length, 0);
  assertEqual(atB.instances.length, 1);
});

// ==========================================
// getAllInstances
// ==========================================
console.log('\n--- getAllInstances Tests ---');

test('returns empty when none spawned', () => {
  npcSpawningService.reset();
  const r = npcSpawningService.getAllInstances();
  assertEqual(r.total, 0);
  assertEqual(r.instances.length, 0);
});

test('returns all spawned instances', () => {
  npcSpawningService.reset();
  const npc = npcSpawningService.defineNpc(makeNpcData());
  npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  npcSpawningService.spawnNpc(npc.npc.id, 'zone_2');
  const r = npcSpawningService.getAllInstances();
  assertEqual(r.total, 2);
  assertEqual(r.instances.length, 2);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits NPC_DEFINED event on defineNpc', () => {
  npcSpawningService.reset();
  let fired = null;
  npcSpawningService.on(npcSpawningService.NPC_EVENTS.NPC_DEFINED, (data) => { fired = data; });
  npcSpawningService.defineNpc(makeNpcData({ name: 'EventNpc' }));
  assert(fired !== null);
  assertEqual(fired.npc.name, 'EventNpc');
});

test('emits NPC_SPAWNED event on spawnNpc', () => {
  npcSpawningService.reset();
  let fired = null;
  npcSpawningService.on(npcSpawningService.NPC_EVENTS.NPC_SPAWNED, (data) => { fired = data; });
  const npc = npcSpawningService.defineNpc(makeNpcData());
  npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  assert(fired !== null);
  assertEqual(fired.instance.locationId, 'zone_1');
});

test('emits NPC_DESPAWNED event on despawnNpc', () => {
  npcSpawningService.reset();
  let fired = null;
  npcSpawningService.on(npcSpawningService.NPC_EVENTS.NPC_DESPAWNED, (data) => { fired = data; });
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_1');
  npcSpawningService.despawnNpc(inst.instance.instanceId);
  assert(fired !== null);
  assertEqual(fired.instanceId, inst.instance.instanceId);
});

test('emits NPC_MOVED event on moveNpcInstance', () => {
  npcSpawningService.reset();
  let fired = null;
  npcSpawningService.on(npcSpawningService.NPC_EVENTS.NPC_MOVED, (data) => { fired = data; });
  const npc = npcSpawningService.defineNpc(makeNpcData());
  const inst = npcSpawningService.spawnNpc(npc.npc.id, 'zone_a');
  npcSpawningService.moveNpcInstance(inst.instance.instanceId, 'zone_b');
  assert(fired !== null);
  assertEqual(fired.from, 'zone_a');
  assertEqual(fired.to, 'zone_b');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
