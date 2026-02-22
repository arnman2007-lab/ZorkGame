/**
 * Tests for NPC Respawn Service
 * Covers: scheduleRespawn, cancelRespawn, processDueRespawns,
 *         getRespawnEntry, getAllScheduledRespawns,
 *         isScheduledForRespawn, getRespawnTimeRemaining
 */

const npcRespawnService = require('../server/services/npcRespawnService');
const npcSpawningService = require('../server/services/npcSpawningService');
const npcBehaviorService = require('../server/services/npcBehaviorService');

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

function resetAll() {
  npcRespawnService.reset();
  npcSpawningService.reset();
  npcBehaviorService.reset();
}

// Helper: spawn a dead NPC (health=0)
function spawnDeadNpc(locationId = 'dungeon') {
  const npc = npcSpawningService.defineNpc({ name: 'Goblin', type: 'enemy', isHostile: true });
  const inst = npcSpawningService.spawnNpc(npc.npc.id, locationId, { health: 0 });
  return inst.instance;
}

// Helper: spawn an alive NPC
function spawnAliveNpc(locationId = 'dungeon') {
  const npc = npcSpawningService.defineNpc({ name: 'Orc', type: 'enemy', isHostile: true, maxHealth: 100 });
  const inst = npcSpawningService.spawnNpc(npc.npc.id, locationId);
  return inst.instance;
}

const MIN = 60 * 1000;

console.log('\n=== NPC Respawn Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports RESPAWN_RESULTS', () => {
  const r = npcRespawnService.RESPAWN_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INSTANCE_NOT_FOUND === 'instance_not_found');
  assert(r.NPC_ALIVE === 'npc_alive');
  assert(r.ALREADY_SCHEDULED === 'already_scheduled');
  assert(r.NOT_SCHEDULED === 'not_scheduled');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports RESPAWN_EVENTS', () => {
  const e = npcRespawnService.RESPAWN_EVENTS;
  assert(e.RESPAWN_SCHEDULED === 'respawn_scheduled');
  assert(e.RESPAWN_CANCELLED === 'respawn_cancelled');
  assert(e.NPC_RESPAWNED === 'npc_respawned');
});

test('exports DEFAULT_RESPAWN_DELAY_MS', () => {
  assert(typeof npcRespawnService.DEFAULT_RESPAWN_DELAY_MS === 'number');
  assert(npcRespawnService.DEFAULT_RESPAWN_DELAY_MS > 0);
});

test('exports all required functions', () => {
  const fns = ['scheduleRespawn', 'cancelRespawn', 'processDueRespawns',
    'getRespawnEntry', 'getAllScheduledRespawns', 'isScheduledForRespawn',
    'getRespawnTimeRemaining', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcRespawnService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// scheduleRespawn
// ==========================================
console.log('\n--- scheduleRespawn Tests ---');

test('fails for empty instanceId', () => {
  const r = npcRespawnService.scheduleRespawn('');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.INVALID_DATA);
});

test('fails for unknown instance', () => {
  resetAll();
  const r = npcRespawnService.scheduleRespawn('npc_instance_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.INSTANCE_NOT_FOUND);
});

test('fails when NPC is still alive', () => {
  resetAll();
  const inst = spawnAliveNpc();
  const r = npcRespawnService.scheduleRespawn(inst.instanceId);
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.NPC_ALIVE);
});

test('fails when already scheduled', () => {
  resetAll();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN });
  const r = npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN });
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.ALREADY_SCHEDULED);
});

test('schedules dead NPC for respawn', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc('dungeon');
  const r = npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 10 * MIN, now });
  assert(r.success, r.reason);
  assertEqual(r.entry.instanceId, inst.instanceId);
  assertEqual(r.entry.locationId, 'dungeon');
  assertEqual(r.entry.delayMs, 10 * MIN);
  assertEqual(r.entry.respawnAt, now + 10 * MIN);
});

test('uses default delay when not specified', () => {
  resetAll();
  const inst = spawnDeadNpc();
  const r = npcRespawnService.scheduleRespawn(inst.instanceId);
  assert(r.success);
  assertEqual(r.entry.delayMs, npcRespawnService.DEFAULT_RESPAWN_DELAY_MS);
});

// ==========================================
// cancelRespawn
// ==========================================
console.log('\n--- cancelRespawn Tests ---');

test('fails for empty instanceId', () => {
  const r = npcRespawnService.cancelRespawn('');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.INVALID_DATA);
});

test('fails when not scheduled', () => {
  resetAll();
  const r = npcRespawnService.cancelRespawn('npc_instance_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.NOT_SCHEDULED);
});

test('cancels scheduled respawn', () => {
  resetAll();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN });
  const r = npcRespawnService.cancelRespawn(inst.instanceId);
  assert(r.success);
  assert(!npcRespawnService.isScheduledForRespawn(inst.instanceId));
});

// ==========================================
// processDueRespawns
// ==========================================
console.log('\n--- processDueRespawns Tests ---');

test('returns empty when no respawns due', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 60 * MIN, now });
  const r = npcRespawnService.processDueRespawns(now + 1000); // 1 second later
  assertEqual(r.count, 0);
  assertEqual(r.respawned.length, 0);
});

test('processes due respawn', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcBehaviorService.markDead(inst.instanceId); // put in dead state
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN, now });
  // Process 6 minutes later
  const r = npcRespawnService.processDueRespawns(now + 6 * MIN);
  assertEqual(r.count, 1);
  assertEqual(r.respawned[0].instanceId, inst.instanceId);
});

test('removes from schedule after processing', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcBehaviorService.markDead(inst.instanceId);
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN, now });
  npcRespawnService.processDueRespawns(now + 6 * MIN);
  assert(!npcRespawnService.isScheduledForRespawn(inst.instanceId));
});

test('resets behavior state to idle after respawn', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcBehaviorService.markDead(inst.instanceId);
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN, now });
  npcRespawnService.processDueRespawns(now + 2 * MIN);
  const state = npcBehaviorService.getState(inst.instanceId);
  assertEqual(state.state.state, 'idle');
});

test('processes multiple due respawns', () => {
  resetAll();
  const now = Date.now();
  const inst1 = spawnDeadNpc('zone_a');
  const inst2 = spawnDeadNpc('zone_b');
  npcBehaviorService.markDead(inst1.instanceId);
  npcBehaviorService.markDead(inst2.instanceId);
  npcRespawnService.scheduleRespawn(inst1.instanceId, { delayMs: MIN, now });
  npcRespawnService.scheduleRespawn(inst2.instanceId, { delayMs: MIN, now });
  const r = npcRespawnService.processDueRespawns(now + 2 * MIN);
  assertEqual(r.count, 2);
});

test('only processes due respawns, skips future ones', () => {
  resetAll();
  const now = Date.now();
  const inst1 = spawnDeadNpc('zone_a');
  const inst2 = spawnDeadNpc('zone_b');
  npcBehaviorService.markDead(inst1.instanceId);
  npcBehaviorService.markDead(inst2.instanceId);
  npcRespawnService.scheduleRespawn(inst1.instanceId, { delayMs: MIN, now });
  npcRespawnService.scheduleRespawn(inst2.instanceId, { delayMs: 60 * MIN, now });
  const r = npcRespawnService.processDueRespawns(now + 2 * MIN);
  assertEqual(r.count, 1);
  assert(npcRespawnService.isScheduledForRespawn(inst2.instanceId)); // still pending
});

// ==========================================
// getRespawnEntry
// ==========================================
console.log('\n--- getRespawnEntry Tests ---');

test('fails when not scheduled', () => {
  resetAll();
  const r = npcRespawnService.getRespawnEntry('npc_instance_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.NOT_SCHEDULED);
});

test('returns scheduled entry', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 5 * MIN, now });
  const r = npcRespawnService.getRespawnEntry(inst.instanceId);
  assert(r.success);
  assertEqual(r.entry.instanceId, inst.instanceId);
  assertEqual(r.entry.delayMs, 5 * MIN);
});

// ==========================================
// getAllScheduledRespawns
// ==========================================
console.log('\n--- getAllScheduledRespawns Tests ---');

test('returns empty when none scheduled', () => {
  resetAll();
  const r = npcRespawnService.getAllScheduledRespawns();
  assertEqual(r.total, 0);
  assertEqual(r.entries.length, 0);
});

test('returns all scheduled with remainingMs', () => {
  resetAll();
  const now = Date.now();
  const inst1 = spawnDeadNpc('zone_a');
  const inst2 = spawnDeadNpc('zone_b');
  npcRespawnService.scheduleRespawn(inst1.instanceId, { delayMs: 5 * MIN, now });
  npcRespawnService.scheduleRespawn(inst2.instanceId, { delayMs: 10 * MIN, now });
  const r = npcRespawnService.getAllScheduledRespawns(now);
  assertEqual(r.total, 2);
  assert(r.entries.every(e => typeof e.remainingMs === 'number'));
});

// ==========================================
// isScheduledForRespawn
// ==========================================
console.log('\n--- isScheduledForRespawn Tests ---');

test('returns false when not scheduled', () => {
  resetAll();
  assertEqual(npcRespawnService.isScheduledForRespawn('npc_instance_1'), false);
});

test('returns true when scheduled', () => {
  resetAll();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN });
  assertEqual(npcRespawnService.isScheduledForRespawn(inst.instanceId), true);
});

// ==========================================
// getRespawnTimeRemaining
// ==========================================
console.log('\n--- getRespawnTimeRemaining Tests ---');

test('fails when not scheduled', () => {
  resetAll();
  const r = npcRespawnService.getRespawnTimeRemaining('npc_instance_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcRespawnService.RESPAWN_RESULTS.NOT_SCHEDULED);
});

test('returns remaining ms', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: 10 * MIN, now });
  const r = npcRespawnService.getRespawnTimeRemaining(inst.instanceId, now + 3 * MIN);
  assert(r.success);
  assertEqual(r.remainingMs, 7 * MIN);
});

test('returns 0 when overdue', () => {
  resetAll();
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN, now });
  const r = npcRespawnService.getRespawnTimeRemaining(inst.instanceId, now + 60 * MIN);
  assert(r.success);
  assertEqual(r.remainingMs, 0);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits RESPAWN_SCHEDULED on scheduleRespawn', () => {
  resetAll();
  let fired = null;
  npcRespawnService.on(npcRespawnService.RESPAWN_EVENTS.RESPAWN_SCHEDULED, (d) => { fired = d; });
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN });
  assert(fired !== null);
  assertEqual(fired.instanceId, inst.instanceId);
});

test('emits RESPAWN_CANCELLED on cancelRespawn', () => {
  resetAll();
  let fired = false;
  npcRespawnService.on(npcRespawnService.RESPAWN_EVENTS.RESPAWN_CANCELLED, () => { fired = true; });
  const inst = spawnDeadNpc();
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN });
  npcRespawnService.cancelRespawn(inst.instanceId);
  assert(fired);
});

test('emits NPC_RESPAWNED on processDueRespawns', () => {
  resetAll();
  let fired = null;
  npcRespawnService.on(npcRespawnService.RESPAWN_EVENTS.NPC_RESPAWNED, (d) => { fired = d; });
  const now = Date.now();
  const inst = spawnDeadNpc();
  npcBehaviorService.markDead(inst.instanceId);
  npcRespawnService.scheduleRespawn(inst.instanceId, { delayMs: MIN, now });
  npcRespawnService.processDueRespawns(now + 2 * MIN);
  assert(fired !== null);
  assertEqual(fired.instanceId, inst.instanceId);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
