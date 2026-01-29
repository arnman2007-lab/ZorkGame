/**
 * Tests for Combat Initiation Service
 * Tests for combat initiation between players and NPCs
 */

const assert = require('assert');

// Test counter
let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('combatInitiationService exports COMBAT_STATES constant', async () => {
    const service = require('../server/services/combatInitiationService');
    assert.strictEqual(typeof service.COMBAT_STATES, 'object');
    assert.strictEqual(service.COMBAT_STATES.INITIATING, 'initiating');
    assert.strictEqual(service.COMBAT_STATES.ACTIVE, 'active');
    assert.strictEqual(service.COMBAT_STATES.PLAYER_TURN, 'player_turn');
    assert.strictEqual(service.COMBAT_STATES.NPC_TURN, 'npc_turn');
    assert.strictEqual(service.COMBAT_STATES.ENDING, 'ending');
    assert.strictEqual(service.COMBAT_STATES.COMPLETED, 'completed');
  }),

  test('combatInitiationService exports INITIATION_RESULTS constant', async () => {
    const service = require('../server/services/combatInitiationService');
    assert.strictEqual(typeof service.INITIATION_RESULTS, 'object');
    assert.strictEqual(service.INITIATION_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.INITIATION_RESULTS.PLAYER_NOT_FOUND, 'player_not_found');
    assert.strictEqual(service.INITIATION_RESULTS.NPC_NOT_FOUND, 'npc_not_found');
    assert.strictEqual(service.INITIATION_RESULTS.NPC_NOT_HOSTILE, 'npc_not_hostile');
    assert.strictEqual(service.INITIATION_RESULTS.NOT_SAME_LOCATION, 'not_same_location');
    assert.strictEqual(service.INITIATION_RESULTS.ALREADY_IN_COMBAT, 'already_in_combat');
    assert.strictEqual(service.INITIATION_RESULTS.PLAYER_DEAD, 'player_dead');
    assert.strictEqual(service.INITIATION_RESULTS.NPC_DEAD, 'npc_dead');
    assert.strictEqual(service.INITIATION_RESULTS.IN_SAFE_ZONE, 'in_safe_zone');
    assert.strictEqual(service.INITIATION_RESULTS.INVALID_CHARACTER, 'invalid_character');
    assert.strictEqual(service.INITIATION_RESULTS.INVALID_NPC, 'invalid_npc');
  }),

  test('combatInitiationService exports PARTICIPANT_TYPES constant', async () => {
    const service = require('../server/services/combatInitiationService');
    assert.strictEqual(typeof service.PARTICIPANT_TYPES, 'object');
    assert.strictEqual(service.PARTICIPANT_TYPES.PLAYER, 'player');
    assert.strictEqual(service.PARTICIPANT_TYPES.NPC, 'npc');
  }),

  test('combatInitiationService exports COMBAT_EVENTS constant', async () => {
    const service = require('../server/services/combatInitiationService');
    assert.strictEqual(typeof service.COMBAT_EVENTS, 'object');
    assert.strictEqual(service.COMBAT_EVENTS.COMBAT_INITIATED, 'combat_initiated');
    assert.strictEqual(service.COMBAT_EVENTS.COMBAT_ENDED, 'combat_ended');
    assert.strictEqual(service.COMBAT_EVENTS.COMBAT_STATE_CHANGED, 'combat_state_changed');
  }),

  test('combatInitiationService exports all required functions', async () => {
    const service = require('../server/services/combatInitiationService');
    assert.strictEqual(typeof service.initiateCombat, 'function');
    assert.strictEqual(typeof service.endCombat, 'function');
    assert.strictEqual(typeof service.validateCombatInitiation, 'function');
    assert.strictEqual(typeof service.getCharacterById, 'function');
    assert.strictEqual(typeof service.getNpcById, 'function');
    assert.strictEqual(typeof service.getLocationById, 'function');
    assert.strictEqual(typeof service.isCharacterInCombat, 'function');
    assert.strictEqual(typeof service.isNpcInCombat, 'function');
    assert.strictEqual(typeof service.getCharacterCombat, 'function');
    assert.strictEqual(typeof service.getNpcCombat, 'function');
    assert.strictEqual(typeof service.getCombatById, 'function');
    assert.strictEqual(typeof service.getActiveCombats, 'function');
    assert.strictEqual(typeof service.getActiveCombatCount, 'function');
    assert.strictEqual(typeof service.getCombatsAtLocation, 'function');
    assert.strictEqual(typeof service.on, 'function');
    assert.strictEqual(typeof service.off, 'function');
    assert.strictEqual(typeof service.getStats, 'function');
    assert.strictEqual(typeof service.reset, 'function');
    assert.strictEqual(typeof service.formatCombatStatus, 'function');
    assert.strictEqual(typeof service.formatCombatInitiationMessage, 'function');
    assert.strictEqual(typeof service.generateCombatId, 'function');
  }),

  // ============================================
  // generateCombatId Tests
  // ============================================

  test('generateCombatId returns unique IDs', async () => {
    const service = require('../server/services/combatInitiationService');
    const id1 = service.generateCombatId();
    const id2 = service.generateCombatId();
    const id3 = service.generateCombatId();

    assert.strictEqual(typeof id1, 'string');
    assert.ok(id1.startsWith('combat_'));
    assert.notStrictEqual(id1, id2);
    assert.notStrictEqual(id2, id3);
    assert.notStrictEqual(id1, id3);
  }),

  // ============================================
  // isCharacterInCombat Tests
  // ============================================

  test('isCharacterInCombat returns false for non-combat character', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.isCharacterInCombat(999);
    assert.strictEqual(result, false);
  }),

  // ============================================
  // isNpcInCombat Tests
  // ============================================

  test('isNpcInCombat returns false for non-combat NPC', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.isNpcInCombat(999);
    assert.strictEqual(result, false);
  }),

  // ============================================
  // getCharacterCombat Tests
  // ============================================

  test('getCharacterCombat returns null for non-combat character', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getCharacterCombat(999);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // getNpcCombat Tests
  // ============================================

  test('getNpcCombat returns null for non-combat NPC', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getNpcCombat(999);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // getCombatById Tests
  // ============================================

  test('getCombatById returns null for non-existent combat', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getCombatById('combat_nonexistent');
    assert.strictEqual(result, null);
  }),

  // ============================================
  // getActiveCombats Tests
  // ============================================

  test('getActiveCombats returns empty array when no combats', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getActiveCombats();
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  }),

  // ============================================
  // getActiveCombatCount Tests
  // ============================================

  test('getActiveCombatCount returns 0 when no combats', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getActiveCombatCount();
    assert.strictEqual(result, 0);
  }),

  // ============================================
  // getCombatsAtLocation Tests
  // ============================================

  test('getCombatsAtLocation returns empty array when no combats at location', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getCombatsAtLocation(999);
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  }),

  // ============================================
  // getStats Tests
  // ============================================

  test('getStats returns stats object', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const stats = service.getStats();
    assert.strictEqual(typeof stats, 'object');
    assert.strictEqual(stats.activeCombats, 0);
    assert.strictEqual(stats.playersInCombat, 0);
    assert.strictEqual(stats.npcsInCombat, 0);
  }),

  // ============================================
  // reset Tests
  // ============================================

  test('reset clears all combat state', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const stats = service.getStats();
    assert.strictEqual(stats.activeCombats, 0);
    assert.strictEqual(stats.playersInCombat, 0);
    assert.strictEqual(stats.npcsInCombat, 0);
  }),

  // ============================================
  // validateCombatInitiation Tests
  // ============================================

  test('validateCombatInitiation returns invalid for null characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(null, 1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('validateCombatInitiation returns invalid for undefined characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(undefined, 1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('validateCombatInitiation returns invalid for non-number characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation('string', 1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('validateCombatInitiation returns invalid for zero characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(0, 1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('validateCombatInitiation returns invalid for negative characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(-1, 1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('validateCombatInitiation returns invalid for null npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(1, null);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  test('validateCombatInitiation returns invalid for undefined npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(1, undefined);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  test('validateCombatInitiation returns invalid for non-number npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(1, 'string');
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  test('validateCombatInitiation returns invalid for zero npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(1, 0);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  test('validateCombatInitiation returns invalid for negative npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.validateCombatInitiation(1, -1);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  // ============================================
  // initiateCombat Tests
  // ============================================

  test('initiateCombat returns error for invalid characterId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.initiateCombat(null, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.INITIATION_RESULTS.INVALID_CHARACTER);
  }),

  test('initiateCombat returns error for invalid npcId', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = await service.initiateCombat(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.INITIATION_RESULTS.INVALID_NPC);
  }),

  // ============================================
  // endCombat Tests
  // ============================================

  test('endCombat returns error for non-existent combat', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.endCombat('combat_nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'COMBAT_NOT_FOUND');
  }),

  // ============================================
  // Event System Tests
  // ============================================

  test('on and off register and unregister event listeners', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    let eventReceived = false;
    const listener = () => { eventReceived = true; };

    service.on('test_event', listener);
    // Internally emit won't work for test_event, but we can verify registration
    service.off('test_event', listener);

    // Just verify no errors occur
    assert.ok(true);
  }),

  // ============================================
  // formatCombatStatus Tests
  // ============================================

  test('formatCombatStatus returns no combat message for non-existent combat', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.formatCombatStatus('combat_nonexistent');
    assert.strictEqual(result, 'No active combat.');
  }),

  // ============================================
  // formatCombatInitiationMessage Tests
  // ============================================

  test('formatCombatInitiationMessage formats message correctly', async () => {
    const service = require('../server/services/combatInitiationService');

    const combat = {
      player: { characterName: 'TestPlayer' },
      npc: { npcName: 'Goblin' }
    };

    const result = service.formatCombatInitiationMessage(combat);
    assert.strictEqual(result, 'TestPlayer engages Goblin in combat!');
  }),

  // ============================================
  // getCharacterById Tests
  // ============================================

  test('getCharacterById returns null for null input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getCharacterById(null);
    assert.strictEqual(result, null);
  }),

  test('getCharacterById returns null for undefined input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getCharacterById(undefined);
    assert.strictEqual(result, null);
  }),

  test('getCharacterById returns null for non-number input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getCharacterById('string');
    assert.strictEqual(result, null);
  }),

  test('getCharacterById returns null for zero input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getCharacterById(0);
    assert.strictEqual(result, null);
  }),

  test('getCharacterById returns null for negative input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getCharacterById(-1);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // getNpcById Tests
  // ============================================

  test('getNpcById returns null for null input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getNpcById(null);
    assert.strictEqual(result, null);
  }),

  test('getNpcById returns null for undefined input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getNpcById(undefined);
    assert.strictEqual(result, null);
  }),

  test('getNpcById returns null for non-number input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getNpcById('string');
    assert.strictEqual(result, null);
  }),

  test('getNpcById returns null for zero input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getNpcById(0);
    assert.strictEqual(result, null);
  }),

  test('getNpcById returns null for negative input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getNpcById(-1);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // getLocationById Tests
  // ============================================

  test('getLocationById returns null for null input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getLocationById(null);
    assert.strictEqual(result, null);
  }),

  test('getLocationById returns null for undefined input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getLocationById(undefined);
    assert.strictEqual(result, null);
  }),

  test('getLocationById returns null for non-number input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getLocationById('string');
    assert.strictEqual(result, null);
  }),

  test('getLocationById returns null for zero input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getLocationById(0);
    assert.strictEqual(result, null);
  }),

  test('getLocationById returns null for negative input', async () => {
    const service = require('../server/services/combatInitiationService');

    const result = await service.getLocationById(-1);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // Combat State Tracking Tests
  // ============================================

  test('COMBAT_STATES contains all expected states', async () => {
    const service = require('../server/services/combatInitiationService');

    const states = service.COMBAT_STATES;
    const expectedStates = ['initiating', 'active', 'player_turn', 'npc_turn', 'ending', 'completed'];
    const actualStates = Object.values(states);

    for (const expected of expectedStates) {
      assert.ok(actualStates.includes(expected), `Missing state: ${expected}`);
    }
  }),

  test('INITIATION_RESULTS contains all expected results', async () => {
    const service = require('../server/services/combatInitiationService');

    const results = service.INITIATION_RESULTS;
    const expectedResults = [
      'success', 'player_not_found', 'npc_not_found', 'npc_not_hostile',
      'not_same_location', 'already_in_combat', 'player_dead', 'npc_dead',
      'in_safe_zone', 'invalid_character', 'invalid_npc'
    ];
    const actualResults = Object.values(results);

    for (const expected of expectedResults) {
      assert.ok(actualResults.includes(expected), `Missing result: ${expected}`);
    }
  }),

  // ============================================
  // Multiple Combat Prevention Tests
  // ============================================

  test('cannot initiate combat with invalid inputs - consistency check', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    // All these should fail validation
    const invalidInputs = [
      { char: null, npc: 1 },
      { char: undefined, npc: 1 },
      { char: 0, npc: 1 },
      { char: -1, npc: 1 },
      { char: 'str', npc: 1 },
      { char: 1, npc: null },
      { char: 1, npc: undefined },
      { char: 1, npc: 0 },
      { char: 1, npc: -1 },
      { char: 1, npc: 'str' }
    ];

    for (const input of invalidInputs) {
      const result = await service.initiateCombat(input.char, input.npc);
      assert.strictEqual(result.success, false);
    }
  }),

  // ============================================
  // Stats Tracking Tests
  // ============================================

  test('getStats returns object with expected properties', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const stats = service.getStats();

    assert.ok('activeCombats' in stats);
    assert.ok('playersInCombat' in stats);
    assert.ok('npcsInCombat' in stats);

    assert.strictEqual(typeof stats.activeCombats, 'number');
    assert.strictEqual(typeof stats.playersInCombat, 'number');
    assert.strictEqual(typeof stats.npcsInCombat, 'number');
  }),

  // ============================================
  // Combat ID Generation Tests
  // ============================================

  test('combat IDs are sequential and unique', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      const id = service.generateCombatId();
      assert.ok(!ids.has(id), `Duplicate ID found: ${id}`);
      ids.add(id);
    }

    assert.strictEqual(ids.size, 100);
  }),

  test('combat IDs have correct format', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const id = service.generateCombatId();
    const parts = id.split('_');

    assert.strictEqual(parts[0], 'combat');
    assert.ok(!isNaN(parseInt(parts[1], 10)), 'Second part should be timestamp');
    assert.ok(!isNaN(parseInt(parts[2], 10)), 'Third part should be counter');
  }),

  // ============================================
  // Event Listener Tests
  // ============================================

  test('event listeners can be registered and removed', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const calls = [];
    const listener1 = (data) => calls.push({ listener: 1, data });
    const listener2 = (data) => calls.push({ listener: 2, data });

    // Register listeners
    service.on(service.COMBAT_EVENTS.COMBAT_INITIATED, listener1);
    service.on(service.COMBAT_EVENTS.COMBAT_INITIATED, listener2);

    // Remove one listener
    service.off(service.COMBAT_EVENTS.COMBAT_INITIATED, listener1);

    // Verify no errors when removing non-existent listener
    service.off(service.COMBAT_EVENTS.COMBAT_INITIATED, () => {});
    service.off('nonexistent_event', listener1);

    assert.ok(true, 'Event registration/removal completed without errors');
  }),

  // ============================================
  // Combat Lookup by Location Tests
  // ============================================

  test('getCombatsAtLocation returns array', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    const result = service.getCombatsAtLocation(1);
    assert.ok(Array.isArray(result));
  }),

  test('getCombatsAtLocation handles various location IDs', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    // All should return empty arrays without errors
    assert.ok(Array.isArray(service.getCombatsAtLocation(1)));
    assert.ok(Array.isArray(service.getCombatsAtLocation(0)));
    assert.ok(Array.isArray(service.getCombatsAtLocation(-1)));
    assert.ok(Array.isArray(service.getCombatsAtLocation(999999)));
  }),

  // ============================================
  // Format Functions Tests
  // ============================================

  test('formatCombatStatus handles various combat states', async () => {
    const service = require('../server/services/combatInitiationService');
    service.reset();

    // Non-existent combat should return appropriate message
    const result = service.formatCombatStatus(null);
    assert.strictEqual(typeof result, 'string');
    assert.ok(result.includes('No active combat'));
  }),

  test('formatCombatInitiationMessage handles combat with special characters', async () => {
    const service = require('../server/services/combatInitiationService');

    const combat = {
      player: { characterName: "Player's Name" },
      npc: { npcName: 'Goblin "Boss"' }
    };

    const result = service.formatCombatInitiationMessage(combat);
    assert.ok(result.includes("Player's Name"));
    assert.ok(result.includes('Goblin "Boss"'));
  }),

  // ============================================
  // Cleanup/Reset Tests
  // ============================================

  test('reset clears all internal state', async () => {
    const service = require('../server/services/combatInitiationService');

    // Generate some IDs to increment counter
    service.generateCombatId();
    service.generateCombatId();

    service.reset();

    // Verify state is cleared
    assert.strictEqual(service.getActiveCombatCount(), 0);
    assert.strictEqual(service.getActiveCombats().length, 0);
    assert.strictEqual(service.getStats().activeCombats, 0);
    assert.strictEqual(service.getStats().playersInCombat, 0);
    assert.strictEqual(service.getStats().npcsInCombat, 0);
  })
];

// Run tests
async function runTests() {
  console.log('Combat Initiation Service Tests');
  console.log('================================\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log('\n================================');
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('================================');

  // Clean up
  const service = require('../server/services/combatInitiationService');
  service.reset();

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
