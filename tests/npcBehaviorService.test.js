/**
 * Tests for NPC Behavior State Machine Service
 * Covers: getState, transitionState, setIdle, markDead, respawn,
 *         startPatrol, advancePatrol, getCurrentPatrolLocation,
 *         enterCombat, exitCombat, getAllStates, getNpcsInState
 */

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

console.log('\n=== NPC Behavior State Machine Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports NPC_STATES', () => {
  const s = npcBehaviorService.NPC_STATES;
  assertEqual(s.IDLE, 'idle');
  assertEqual(s.PATROL, 'patrol');
  assertEqual(s.COMBAT, 'combat');
  assertEqual(s.FLEEING, 'fleeing');
  assertEqual(s.DEAD, 'dead');
});

test('exports BEHAVIOR_RESULTS', () => {
  const r = npcBehaviorService.BEHAVIOR_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INSTANCE_NOT_FOUND === 'instance_not_found');
  assert(r.INVALID_STATE === 'invalid_state');
  assert(r.INVALID_TRANSITION === 'invalid_transition');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports VALID_TRANSITIONS', () => {
  const t = npcBehaviorService.VALID_TRANSITIONS;
  assert(t['idle'] instanceof Set);
  assert(t['idle'].has('patrol'));
  assert(t['idle'].has('combat'));
  assert(t['dead'].has('idle')); // respawn
});

test('exports all required functions', () => {
  const fns = ['getState', 'transitionState', 'setIdle', 'markDead', 'respawn',
    'startPatrol', 'advancePatrol', 'getCurrentPatrolLocation', 'getPatrolRoute',
    'enterCombat', 'exitCombat', 'getAllStates', 'getNpcsInState', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcBehaviorService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// getState
// ==========================================
console.log('\n--- getState Tests ---');

test('fails for invalid instanceId', () => {
  const r = npcBehaviorService.getState('');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_DATA);
});

test('returns idle state for new NPC', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.getState('npc_inst_1');
  assert(r.success);
  assertEqual(r.state.state, 'idle');
  assertEqual(r.state.previousState, null);
  assertEqual(r.state.combatTargetId, null);
});

// ==========================================
// transitionState
// ==========================================
console.log('\n--- transitionState Tests ---');

test('fails for invalid instanceId', () => {
  const r = npcBehaviorService.transitionState('', 'patrol');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_DATA);
});

test('fails for invalid state', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.transitionState('npc_1', 'dancing');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_STATE);
});

test('fails for invalid transition (idle -> dead not valid by default? check)', () => {
  npcBehaviorService.reset();
  // idle -> dead IS valid
  const r = npcBehaviorService.transitionState('npc_1', 'dead');
  assert(r.success);
});

test('fails for invalid transition (dead -> patrol)', () => {
  npcBehaviorService.reset();
  npcBehaviorService.transitionState('npc_1', 'dead');
  const r = npcBehaviorService.transitionState('npc_1', 'patrol');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_TRANSITION);
});

test('transitions idle -> patrol', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.transitionState('npc_1', 'patrol');
  assert(r.success);
  assertEqual(r.state.state, 'patrol');
  assertEqual(r.state.previousState, 'idle');
});

test('transitions idle -> combat', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.transitionState('npc_1', 'combat');
  assert(r.success);
  assertEqual(r.state.state, 'combat');
});

test('transitions combat -> fleeing', () => {
  npcBehaviorService.reset();
  npcBehaviorService.transitionState('npc_1', 'combat');
  const r = npcBehaviorService.transitionState('npc_1', 'fleeing');
  assert(r.success);
  assertEqual(r.state.state, 'fleeing');
});

test('clears combatTargetId when leaving combat', () => {
  npcBehaviorService.reset();
  npcBehaviorService.enterCombat('npc_1', 42);
  const s1 = npcBehaviorService.getState('npc_1');
  assertEqual(s1.state.combatTargetId, 42);
  npcBehaviorService.transitionState('npc_1', 'idle');
  const s2 = npcBehaviorService.getState('npc_1');
  assertEqual(s2.state.combatTargetId, null);
});

// ==========================================
// setIdle / markDead / respawn
// ==========================================
console.log('\n--- setIdle / markDead / respawn Tests ---');

test('setIdle from patrol', () => {
  npcBehaviorService.reset();
  npcBehaviorService.transitionState('npc_1', 'patrol');
  const r = npcBehaviorService.setIdle('npc_1');
  assert(r.success);
  assertEqual(r.state.state, 'idle');
});

test('markDead from idle', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.markDead('npc_1');
  assert(r.success);
  assertEqual(r.state.state, 'dead');
});

test('respawn transitions dead -> idle', () => {
  npcBehaviorService.reset();
  npcBehaviorService.markDead('npc_1');
  const r = npcBehaviorService.respawn('npc_1');
  assert(r.success);
  assertEqual(r.state.state, 'idle');
});

// ==========================================
// startPatrol
// ==========================================
console.log('\n--- startPatrol Tests ---');

test('fails for invalid instanceId', () => {
  const r = npcBehaviorService.startPatrol('', ['zone_a', 'zone_b']);
  assert(!r.success);
});

test('fails for route with fewer than 2 locations', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.startPatrol('npc_1', ['zone_a']);
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_DATA);
});

test('fails for non-array route', () => {
  const r = npcBehaviorService.startPatrol('npc_1', 'zone_a');
  assert(!r.success);
});

test('fails for empty location in route', () => {
  const r = npcBehaviorService.startPatrol('npc_1', ['zone_a', '']);
  assert(!r.success);
});

test('starts patrol with valid route', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.startPatrol('npc_1', ['zone_a', 'zone_b', 'zone_c']);
  assert(r.success, r.reason);
  assertEqual(r.state.state, 'patrol');
});

test('fails to start patrol from dead state', () => {
  npcBehaviorService.reset();
  npcBehaviorService.markDead('npc_1');
  const r = npcBehaviorService.startPatrol('npc_1', ['zone_a', 'zone_b']);
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_TRANSITION);
});

// ==========================================
// advancePatrol
// ==========================================
console.log('\n--- advancePatrol Tests ---');

test('fails for invalid instanceId', () => {
  const r = npcBehaviorService.advancePatrol('');
  assert(!r.success);
});

test('fails when NPC not patrolling', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.advancePatrol('npc_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_TRANSITION);
});

test('returns next patrol location', () => {
  npcBehaviorService.reset();
  npcBehaviorService.startPatrol('npc_1', ['zone_a', 'zone_b', 'zone_c']);
  const r = npcBehaviorService.advancePatrol('npc_1');
  assert(r.success);
  assertEqual(r.nextLocation, 'zone_b');
  assertEqual(r.patrolIndex, 1);
});

test('wraps around patrol route', () => {
  npcBehaviorService.reset();
  npcBehaviorService.startPatrol('npc_1', ['zone_a', 'zone_b']);
  npcBehaviorService.advancePatrol('npc_1'); // -> zone_b (index 1)
  const r = npcBehaviorService.advancePatrol('npc_1'); // -> zone_a (index 0)
  assert(r.success);
  assertEqual(r.nextLocation, 'zone_a');
  assertEqual(r.patrolIndex, 0);
});

// ==========================================
// getCurrentPatrolLocation
// ==========================================
console.log('\n--- getCurrentPatrolLocation Tests ---');

test('fails when not patrolling', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.getCurrentPatrolLocation('npc_1');
  assert(!r.success);
});

test('returns current location', () => {
  npcBehaviorService.reset();
  npcBehaviorService.startPatrol('npc_1', ['zone_a', 'zone_b']);
  const r = npcBehaviorService.getCurrentPatrolLocation('npc_1');
  assert(r.success);
  assertEqual(r.currentLocation, 'zone_a');
  assertEqual(r.patrolIndex, 0);
});

// ==========================================
// enterCombat / exitCombat
// ==========================================
console.log('\n--- enterCombat / exitCombat Tests ---');

test('fails enterCombat without targetId', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.enterCombat('npc_1', null);
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_DATA);
});

test('enterCombat sets combatTargetId', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.enterCombat('npc_1', 42);
  assert(r.success, r.reason);
  assertEqual(r.state.combatTargetId, 42);
  assertEqual(r.state.state, 'combat');
});

test('enterCombat from patrol', () => {
  npcBehaviorService.reset();
  npcBehaviorService.startPatrol('npc_1', ['a', 'b']);
  const r = npcBehaviorService.enterCombat('npc_1', 7);
  assert(r.success);
  assertEqual(r.state.state, 'combat');
});

test('exitCombat returns to idle', () => {
  npcBehaviorService.reset();
  npcBehaviorService.enterCombat('npc_1', 99);
  const r = npcBehaviorService.exitCombat('npc_1');
  assert(r.success);
  assertEqual(r.state.state, 'idle');
  assertEqual(r.state.combatTargetId, null);
});

// ==========================================
// getAllStates / getNpcsInState
// ==========================================
console.log('\n--- getAllStates / getNpcsInState Tests ---');

test('getAllStates returns empty initially', () => {
  npcBehaviorService.reset();
  const r = npcBehaviorService.getAllStates();
  assertEqual(r.total, 0);
});

test('getAllStates returns all tracked NPCs', () => {
  npcBehaviorService.reset();
  npcBehaviorService.getState('npc_1');
  npcBehaviorService.getState('npc_2');
  const r = npcBehaviorService.getAllStates();
  assertEqual(r.total, 2);
});

test('getNpcsInState fails for invalid state', () => {
  const r = npcBehaviorService.getNpcsInState('dancing');
  assert(!r.success);
  assertEqual(r.errorCode, npcBehaviorService.BEHAVIOR_RESULTS.INVALID_STATE);
});

test('getNpcsInState returns NPCs in given state', () => {
  npcBehaviorService.reset();
  npcBehaviorService.getState('npc_1'); // idle
  npcBehaviorService.getState('npc_2'); // idle
  npcBehaviorService.enterCombat('npc_2', 1);
  const idleList = npcBehaviorService.getNpcsInState('idle');
  assert(idleList.success);
  assertEqual(idleList.instances.length, 1);
  const combatList = npcBehaviorService.getNpcsInState('combat');
  assertEqual(combatList.instances.length, 1);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits STATE_CHANGED event on transition', () => {
  npcBehaviorService.reset();
  let fired = null;
  npcBehaviorService.on(npcBehaviorService.BEHAVIOR_EVENTS.STATE_CHANGED, (d) => { fired = d; });
  npcBehaviorService.transitionState('npc_1', 'patrol');
  assert(fired !== null);
  assertEqual(fired.from, 'idle');
  assertEqual(fired.to, 'patrol');
});

test('emits COMBAT_ENTERED event on enterCombat', () => {
  npcBehaviorService.reset();
  let fired = false;
  npcBehaviorService.on(npcBehaviorService.BEHAVIOR_EVENTS.COMBAT_ENTERED, () => { fired = true; });
  npcBehaviorService.enterCombat('npc_1', 1);
  assert(fired);
});

test('emits NPC_DIED event on markDead', () => {
  npcBehaviorService.reset();
  let fired = false;
  npcBehaviorService.on(npcBehaviorService.BEHAVIOR_EVENTS.NPC_DIED, () => { fired = true; });
  npcBehaviorService.markDead('npc_1');
  assert(fired);
});

test('emits PATROL_STARTED on startPatrol', () => {
  npcBehaviorService.reset();
  let fired = false;
  npcBehaviorService.on(npcBehaviorService.BEHAVIOR_EVENTS.PATROL_STARTED, () => { fired = true; });
  npcBehaviorService.startPatrol('npc_1', ['a', 'b']);
  assert(fired);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
