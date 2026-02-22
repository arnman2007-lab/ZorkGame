/**
 * Tests for NPC Interaction Service
 * Covers: talkToNpc, tradeWithNpc, attackNpc, getNpcsAvailableForInteraction
 */

const npcInteractionService = require('../server/services/npcInteractionService');
const npcSpawningService = require('../server/services/npcSpawningService');
const npcDialogueService = require('../server/services/npcDialogueService');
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
  npcInteractionService.reset();
  npcSpawningService.reset();
  npcDialogueService.reset();
  npcBehaviorService.reset();
}

// Helper: define + spawn a friendly NPC at a location
function spawnFriendlyNpc(locationId = 'village', type = 'generic') {
  const npc = npcSpawningService.defineNpc({ name: 'Bob', type, isHostile: false });
  const inst = npcSpawningService.spawnNpc(npc.npc.id, locationId);
  return { npcDef: npc.npc, instance: inst.instance };
}

// Helper: define + spawn hostile NPC at a location
function spawnHostileNpc(locationId = 'dungeon') {
  const npc = npcSpawningService.defineNpc({ name: 'Goblin', type: 'enemy', isHostile: true });
  const inst = npcSpawningService.spawnNpc(npc.npc.id, locationId);
  return { npcDef: npc.npc, instance: inst.instance };
}

// Helper: register minimal dialogue for an NPC
function registerDialogue(npcId) {
  return npcDialogueService.registerDialogue({
    npcId,
    rootNodeId: 'n1',
    nodes: [
      { id: 'n1', text: 'Hello!', choices: [{ id: 'c1', text: 'Bye', nextNodeId: null }] }
    ]
  });
}

console.log('\n=== NPC Interaction Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports INTERACTION_RESULTS', () => {
  const r = npcInteractionService.INTERACTION_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.NPC_NOT_FOUND === 'npc_not_found');
  assert(r.NPC_NOT_IN_LOCATION === 'npc_not_in_location');
  assert(r.NPC_DEAD === 'npc_dead');
  assert(r.NPC_HOSTILE === 'npc_hostile');
  assert(r.NO_DIALOGUE === 'no_dialogue');
});

test('exports INTERACTION_EVENTS', () => {
  const e = npcInteractionService.INTERACTION_EVENTS;
  assert(e.TALK_STARTED === 'talk_started');
  assert(e.TRADE_INITIATED === 'trade_initiated');
  assert(e.ATTACK_INITIATED === 'attack_initiated');
});

test('exports all required functions', () => {
  const fns = ['talkToNpc', 'tradeWithNpc', 'attackNpc', 'getNpcsAvailableForInteraction', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcInteractionService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// talkToNpc
// ==========================================
console.log('\n--- talkToNpc Tests ---');

test('fails for invalid characterId', () => {
  const r = npcInteractionService.talkToNpc(0, 'inst_1', 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.INVALID_CHARACTER);
});

test('fails for missing npcInstanceId', () => {
  const r = npcInteractionService.talkToNpc(1, '', 'village');
  assert(!r.success);
});

test('fails for missing locationId', () => {
  const r = npcInteractionService.talkToNpc(1, 'inst_1', '');
  assert(!r.success);
});

test('fails for unknown NPC instance', () => {
  resetAll();
  const r = npcInteractionService.talkToNpc(1, 'npc_instance_9999', 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_FOUND);
});

test('fails when NPC is dead', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('village');
  // Mark dead by updating instance health manually — use spawning's internal
  // We can despawn and check, but better: spawn with health=0
  const npcDef = npcSpawningService.defineNpc({ name: 'DeadNpc', isHostile: false });
  const deadInst = npcSpawningService.spawnNpc(npcDef.npc.id, 'village', { health: 0 });
  const r = npcInteractionService.talkToNpc(1, deadInst.instance.instanceId, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_DEAD);
});

test('fails when NPC not in character location', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('dungeon');
  registerDialogue(instance.npcId);
  const r = npcInteractionService.talkToNpc(1, instance.instanceId, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_IN_LOCATION);
});

test('fails when NPC is hostile', () => {
  resetAll();
  const { instance } = spawnHostileNpc('dungeon');
  const r = npcInteractionService.talkToNpc(1, instance.instanceId, 'dungeon');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_HOSTILE);
});

test('fails when NPC has no dialogue', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('village');
  const r = npcInteractionService.talkToNpc(1, instance.instanceId, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NO_DIALOGUE);
});

test('starts conversation with friendly NPC', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('village');
  registerDialogue(instance.npcId);
  const r = npcInteractionService.talkToNpc(1, instance.instanceId, 'village');
  assert(r.success, r.reason);
  assert(typeof r.dialogueId === 'string');
  assertEqual(r.npcName, 'Bob');
  assert(r.node !== null);
  assertEqual(r.node.id, 'n1');
  assertEqual(r.node.text, 'Hello!');
});

// ==========================================
// tradeWithNpc
// ==========================================
console.log('\n--- tradeWithNpc Tests ---');

test('fails for invalid characterId', () => {
  const r = npcInteractionService.tradeWithNpc(0, 'inst_1', 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.INVALID_CHARACTER);
});

test('fails for unknown NPC instance', () => {
  resetAll();
  const r = npcInteractionService.tradeWithNpc(1, 'npc_instance_9999', 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_FOUND);
});

test('fails when NPC not in location', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('market', 'merchant');
  const r = npcInteractionService.tradeWithNpc(1, instance.instanceId, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_IN_LOCATION);
});

test('fails when NPC is hostile', () => {
  resetAll();
  const { instance } = spawnHostileNpc('dungeon');
  const r = npcInteractionService.tradeWithNpc(1, instance.instanceId, 'dungeon');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_HOSTILE);
});

test('fails when NPC is not a merchant', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('village', 'generic');
  const r = npcInteractionService.tradeWithNpc(1, instance.instanceId, 'village');
  assert(!r.success);
});

test('succeeds with merchant NPC', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('market', 'merchant');
  const r = npcInteractionService.tradeWithNpc(1, instance.instanceId, 'market');
  assert(r.success, r.reason);
  assertEqual(r.npcName, 'Bob');
  assertEqual(r.npcInstanceId, instance.instanceId);
});

test('fails when merchant is dead', () => {
  resetAll();
  const npcDef = npcSpawningService.defineNpc({ name: 'DeadMerchant', type: 'merchant', isHostile: false });
  const inst = npcSpawningService.spawnNpc(npcDef.npc.id, 'market', { health: 0 });
  const r = npcInteractionService.tradeWithNpc(1, inst.instance.instanceId, 'market');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_DEAD);
});

// ==========================================
// attackNpc
// ==========================================
console.log('\n--- attackNpc Tests ---');

test('fails for invalid characterId', () => {
  const r = npcInteractionService.attackNpc(0, 'inst_1', 'dungeon');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.INVALID_CHARACTER);
});

test('fails for unknown NPC instance', () => {
  resetAll();
  const r = npcInteractionService.attackNpc(1, 'npc_instance_9999', 'dungeon');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_FOUND);
});

test('fails when NPC not in location', () => {
  resetAll();
  const { instance } = spawnHostileNpc('dungeon');
  const r = npcInteractionService.attackNpc(1, instance.instanceId, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_NOT_IN_LOCATION);
});

test('fails when NPC already dead', () => {
  resetAll();
  const npcDef = npcSpawningService.defineNpc({ name: 'DeadNpc', type: 'enemy', isHostile: true });
  const inst = npcSpawningService.spawnNpc(npcDef.npc.id, 'dungeon', { health: 0 });
  const r = npcInteractionService.attackNpc(1, inst.instance.instanceId, 'dungeon');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.NPC_DEAD);
});

test('attacks hostile NPC successfully', () => {
  resetAll();
  const { instance } = spawnHostileNpc('dungeon');
  const r = npcInteractionService.attackNpc(1, instance.instanceId, 'dungeon');
  assert(r.success, r.reason);
  assertEqual(r.npcInstanceId, instance.instanceId);
  assertEqual(r.npcName, 'Goblin');
  assert(typeof r.npcHealth === 'number');
});

test('attacks friendly NPC (aggressor choice)', () => {
  resetAll();
  const { instance } = spawnFriendlyNpc('village');
  const r = npcInteractionService.attackNpc(1, instance.instanceId, 'village');
  assert(r.success);
});

test('NPC enters combat state after being attacked', () => {
  resetAll();
  const { instance } = spawnHostileNpc('dungeon');
  npcInteractionService.attackNpc(1, instance.instanceId, 'dungeon');
  const state = npcBehaviorService.getState(instance.instanceId);
  assertEqual(state.state.state, 'combat');
  assertEqual(state.state.combatTargetId, 1);
});

// ==========================================
// getNpcsAvailableForInteraction
// ==========================================
console.log('\n--- getNpcsAvailableForInteraction Tests ---');

test('fails for invalid characterId', () => {
  const r = npcInteractionService.getNpcsAvailableForInteraction(0, 'village');
  assert(!r.success);
  assertEqual(r.errorCode, npcInteractionService.INTERACTION_RESULTS.INVALID_CHARACTER);
});

test('fails for missing locationId', () => {
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, '');
  assert(!r.success);
});

test('returns empty for location with no NPCs', () => {
  resetAll();
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, 'empty_zone');
  assert(r.success);
  assertEqual(r.npcs.length, 0);
});

test('returns alive NPCs with interaction flags', () => {
  resetAll();
  spawnFriendlyNpc('village', 'generic');
  spawnFriendlyNpc('village', 'merchant');
  spawnHostileNpc('village');
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, 'village');
  assert(r.success);
  assertEqual(r.npcs.length, 3);
});

test('canTalk false for hostile NPCs', () => {
  resetAll();
  spawnHostileNpc('dungeon');
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, 'dungeon');
  assert(r.success);
  assertEqual(r.npcs[0].canTalk, false);
  assertEqual(r.npcs[0].canAttack, true);
});

test('canTrade true only for merchant NPCs', () => {
  resetAll();
  spawnFriendlyNpc('market', 'merchant');
  spawnFriendlyNpc('market', 'generic');
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, 'market');
  assert(r.success);
  const merchant = r.npcs.find(n => n.type === 'merchant');
  const generic = r.npcs.find(n => n.type === 'generic');
  assert(merchant.canTrade);
  assert(!generic.canTrade);
});

test('excludes dead NPCs', () => {
  resetAll();
  spawnFriendlyNpc('village', 'generic');
  const npcDef = npcSpawningService.defineNpc({ name: 'Dead', type: 'enemy', isHostile: false });
  npcSpawningService.spawnNpc(npcDef.npc.id, 'village', { health: 0 });
  const r = npcInteractionService.getNpcsAvailableForInteraction(1, 'village');
  assert(r.success);
  assertEqual(r.npcs.length, 1); // only the alive one
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits TALK_STARTED on talkToNpc', () => {
  resetAll();
  let fired = null;
  npcInteractionService.on(npcInteractionService.INTERACTION_EVENTS.TALK_STARTED, (d) => { fired = d; });
  const { instance } = spawnFriendlyNpc('village');
  registerDialogue(instance.npcId);
  npcInteractionService.talkToNpc(1, instance.instanceId, 'village');
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
});

test('emits TRADE_INITIATED on tradeWithNpc', () => {
  resetAll();
  let fired = false;
  npcInteractionService.on(npcInteractionService.INTERACTION_EVENTS.TRADE_INITIATED, () => { fired = true; });
  const { instance } = spawnFriendlyNpc('market', 'merchant');
  npcInteractionService.tradeWithNpc(1, instance.instanceId, 'market');
  assert(fired);
});

test('emits ATTACK_INITIATED on attackNpc', () => {
  resetAll();
  let fired = false;
  npcInteractionService.on(npcInteractionService.INTERACTION_EVENTS.ATTACK_INITIATED, () => { fired = true; });
  const { instance } = spawnHostileNpc('dungeon');
  npcInteractionService.attackNpc(1, instance.instanceId, 'dungeon');
  assert(fired);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
