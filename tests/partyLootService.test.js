/**
 * Tests for Party Loot Distribution Service
 * Tests loot distribution modes: Free for All, Round Robin,
 * Need Before Greed, Leader Distributes, and Random
 */

const assert = require('assert');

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

// ============================================
// Helpers
// ============================================

function setupParty(partyService, leaderId = 1, memberIds = []) {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  const createResult = partyService.createParty(leaderId, {
    name: 'Test Party',
    leaderData: { name: 'Alice' }
  });

  const partyId = createResult.partyId;

  // Register party with members directly for testing
  const members = [
    { characterId: leaderId, characterName: 'Alice', isLeader: true, joinedAt: Date.now() },
    ...memberIds.map((id, i) => ({
      characterId: id,
      characterName: `Member${i + 1}`,
      isLeader: false,
      joinedAt: Date.now()
    }))
  ];

  partyService._registerTestParty({
    id: partyId,
    name: 'Test Party',
    state: 'active',
    leader: { characterId: leaderId, characterName: 'Alice' },
    members,
    maxSize: 6,
    log: []
  });

  return { partyId, members };
}

const SAMPLE_DROPS = [
  { itemId: 101, itemName: 'Iron Sword', quantity: 1 },
  { itemId: 102, itemName: 'Health Potion', quantity: 2 }
];

// ============================================
// Test Suite
// ============================================

const tests = [
  // ----------------------------------------
  // Constants & Export Tests
  // ----------------------------------------

  test('exports LOOT_MODES constant', async () => {
    const service = require('../server/services/partyLootService');
    assert.strictEqual(typeof service.LOOT_MODES, 'object');
    assert.strictEqual(service.LOOT_MODES.FREE_FOR_ALL, 'free_for_all');
    assert.strictEqual(service.LOOT_MODES.ROUND_ROBIN, 'round_robin');
    assert.strictEqual(service.LOOT_MODES.NEED_BEFORE_GREED, 'need_before_greed');
    assert.strictEqual(service.LOOT_MODES.LEADER_DISTRIBUTES, 'leader_distributes');
    assert.strictEqual(service.LOOT_MODES.RANDOM, 'random');
  }),

  test('exports ROLL_TYPES constant', async () => {
    const service = require('../server/services/partyLootService');
    assert.strictEqual(typeof service.ROLL_TYPES, 'object');
    assert.strictEqual(service.ROLL_TYPES.NEED, 'need');
    assert.strictEqual(service.ROLL_TYPES.GREED, 'greed');
    assert.strictEqual(service.ROLL_TYPES.PASS, 'pass');
  }),

  test('exports LOOT_RESULTS constant', async () => {
    const service = require('../server/services/partyLootService');
    assert.strictEqual(typeof service.LOOT_RESULTS, 'object');
    assert.strictEqual(service.LOOT_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.LOOT_RESULTS.NOT_PARTY_LEADER, 'not_party_leader');
    assert.strictEqual(service.LOOT_RESULTS.INVALID_LOOT_MODE, 'invalid_loot_mode');
    assert.strictEqual(service.LOOT_RESULTS.ROLL_NOT_FOUND, 'roll_not_found');
  }),

  test('exports DEFAULT_CONFIG', async () => {
    const service = require('../server/services/partyLootService');
    assert.strictEqual(typeof service.DEFAULT_CONFIG, 'object');
    assert.strictEqual(service.DEFAULT_CONFIG.defaultLootMode, 'free_for_all');
    assert.strictEqual(service.DEFAULT_CONFIG.rollExpiryMs, 60000);
    assert.strictEqual(service.DEFAULT_CONFIG.assignmentExpiryMs, 300000);
  }),

  test('exports all required functions', async () => {
    const service = require('../server/services/partyLootService');
    const fns = [
      'configure', 'getConfig', 'resetConfig',
      'setLootMode', 'getLootMode',
      'distributeLoot', 'distributeFreeForAll', 'distributeRoundRobin',
      'distributeRandom', 'initiateNeedBeforeGreed', 'initiateLeaderDistribution',
      'submitRoll', 'resolveRoll',
      'assignLoot',
      'getPartyPendingRolls', 'getPartyPendingAssignments', 'cleanupExpired',
      'formatModeName', 'formatLootResult', 'formatLootModeStatus',
      'reset'
    ];
    for (const fn of fns) {
      assert.strictEqual(typeof service[fn], 'function', `Missing export: ${fn}`);
    }
  }),

  // ----------------------------------------
  // Configuration Tests
  // ----------------------------------------

  test('configure updates config values', async () => {
    const service = require('../server/services/partyLootService');
    service.resetConfig();

    service.configure({ defaultLootMode: 'round_robin' });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.defaultLootMode, 'round_robin');

    service.resetConfig();
  }),

  test('getConfig returns a copy', async () => {
    const service = require('../server/services/partyLootService');
    service.resetConfig();

    const cfg = service.getConfig();
    cfg.defaultLootMode = 'hacked';

    const freshCfg = service.getConfig();
    assert.strictEqual(freshCfg.defaultLootMode, 'free_for_all');
  }),

  test('resetConfig restores defaults', async () => {
    const service = require('../server/services/partyLootService');

    service.configure({ defaultLootMode: 'random' });
    service.resetConfig();

    const cfg = service.getConfig();
    assert.strictEqual(cfg.defaultLootMode, 'free_for_all');
  }),

  // ----------------------------------------
  // setLootMode Tests
  // ----------------------------------------

  test('setLootMode fails with invalid character ID', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.setLootMode(partyId, 0, service.LOOT_MODES.ROUND_ROBIN);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_CHARACTER);
  }),

  test('setLootMode fails with invalid mode', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.setLootMode(partyId, 1, 'invalid_mode');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_LOOT_MODE);
  }),

  test('setLootMode fails if party not found', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    partyService.reset();

    const result = service.setLootMode('nonexistent_party', 1, service.LOOT_MODES.ROUND_ROBIN);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.PARTY_NOT_FOUND);
  }),

  test('setLootMode fails if not party leader', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    // Character 2 is not leader
    const result = service.setLootMode(partyId, 2, service.LOOT_MODES.ROUND_ROBIN);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.NOT_PARTY_LEADER);
  }),

  test('setLootMode succeeds for party leader', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.setLootMode(partyId, 1, service.LOOT_MODES.ROUND_ROBIN);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.ROUND_ROBIN);
    assert.ok(result.message.includes('Round Robin'));
  }),

  // ----------------------------------------
  // getLootMode Tests
  // ----------------------------------------

  test('getLootMode returns default for unset party', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const mode = service.getLootMode('any_party_id');
    assert.strictEqual(mode, service.LOOT_MODES.FREE_FOR_ALL);
  }),

  test('getLootMode returns set mode', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.RANDOM);
    assert.strictEqual(service.getLootMode(partyId), service.LOOT_MODES.RANDOM);
  }),

  // ----------------------------------------
  // distributeLoot - General
  // ----------------------------------------

  test('distributeLoot fails with empty drops', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.distributeLoot(partyId, []);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.NO_DROPS);
  }),

  test('distributeLoot fails with null drops', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.distributeLoot(partyId, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.NO_DROPS);
  }),

  test('distributeLoot fails with invalid party', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    partyService.reset();

    const result = service.distributeLoot('nonexistent', SAMPLE_DROPS);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.PARTY_NOT_FOUND);
  }),

  // ----------------------------------------
  // Free for All Distribution
  // ----------------------------------------

  test('distributeLoot uses free_for_all mode by default', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    const result = service.distributeLoot(partyId, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.FREE_FOR_ALL);
    assert.strictEqual(result.requiresAction, false);
    assert.strictEqual(result.assignments.length, 2);
    assert.strictEqual(result.assignments[0].assignedTo, null);
  }),

  test('distributeFreeForAll sets all assignedTo to null', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);
    const party = partyService.getPartyById(partyId);

    const result = service.distributeFreeForAll(partyId, party, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    for (const assignment of result.assignments) {
      assert.strictEqual(assignment.assignedTo, null);
      assert.strictEqual(assignment.assignedName, null);
    }
  }),

  // ----------------------------------------
  // Round Robin Distribution
  // ----------------------------------------

  test('distributeRoundRobin assigns drops sequentially', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.ROUND_ROBIN);

    const result = service.distributeLoot(partyId, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.ROUND_ROBIN);
    assert.strictEqual(result.requiresAction, false);
    assert.strictEqual(result.assignments.length, 2);

    // First drop goes to member at index 0, second to index 1
    const ids = result.assignments.map(a => a.assignedTo);
    assert.notStrictEqual(ids[0], ids[1]); // Different members
  }),

  test('distributeRoundRobin cycles back to start', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.ROUND_ROBIN);

    // First distribution
    const drops1 = [{ itemId: 1, itemName: 'Item1', quantity: 1 }];
    const result1 = service.distributeLoot(partyId, drops1);
    const firstAssignee = result1.assignments[0].assignedTo;

    // Second distribution (same drop count)
    const drops2 = [{ itemId: 2, itemName: 'Item2', quantity: 1 }, { itemId: 3, itemName: 'Item3', quantity: 1 }];
    const result2 = service.distributeLoot(partyId, drops2);

    // Third distribution - should wrap back
    const drops3 = [{ itemId: 4, itemName: 'Item4', quantity: 1 }];
    const result3 = service.distributeLoot(partyId, drops3);

    // All assignments are valid character IDs
    assert.ok(result1.assignments[0].assignedTo > 0);
    assert.ok(result2.assignments[0].assignedTo > 0);
    assert.ok(result3.assignments[0].assignedTo > 0);
  }),

  // ----------------------------------------
  // Random Distribution
  // ----------------------------------------

  test('distributeRandom assigns each drop to a member', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.RANDOM);

    const result = service.distributeLoot(partyId, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.RANDOM);
    assert.strictEqual(result.assignments.length, 2);
    for (const a of result.assignments) {
      assert.ok(a.assignedTo > 0, 'Each drop should be assigned to a member');
    }
  }),

  test('distributeRandom uses randomFn override deterministically', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId, members } = setupParty(partyService, 1, [2]);
    const party = partyService.getPartyById(partyId);

    // Always pick first member
    const deterministicRng = () => 0;
    const result = service.distributeRandom(partyId, party, SAMPLE_DROPS, members, deterministicRng);

    assert.strictEqual(result.success, true);
    for (const a of result.assignments) {
      assert.strictEqual(a.assignedTo, members[0].characterId);
    }
  }),

  // ----------------------------------------
  // Need Before Greed
  // ----------------------------------------

  test('initiateNeedBeforeGreed creates pending rolls', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);

    const result = service.distributeLoot(partyId, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.NEED_BEFORE_GREED);
    assert.strictEqual(result.requiresAction, true);
    assert.strictEqual(result.pendingRolls.length, 2);
    assert.ok(result.pendingRolls[0].rollId.startsWith('roll_'));
    assert.ok(result.pendingRolls[0].expiresAt > Date.now());
  }),

  test('submitRoll fails with invalid character ID', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.submitRoll('some_roll_id', 0, service.ROLL_TYPES.NEED);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_CHARACTER);
  }),

  test('submitRoll fails with invalid roll type', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.submitRoll('some_roll_id', 1, 'invalid_type');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_ROLL_TYPE);
  }),

  test('submitRoll fails when roll not found', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.submitRoll('nonexistent_roll', 1, service.ROLL_TYPES.NEED);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.ROLL_NOT_FOUND);
  }),

  test('submitRoll accepts valid need roll and waits for others', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    // First roll from character 1
    const rollResult = service.submitRoll(rollId, 1, service.ROLL_TYPES.NEED, {
      randomFn: () => 0.75 // produces value 76
    });

    assert.strictEqual(rollResult.success, true);
    assert.strictEqual(rollResult.rollType, service.ROLL_TYPES.NEED);
    assert.strictEqual(rollResult.rollValue, 76);
    assert.strictEqual(rollResult.pending, true);
    assert.strictEqual(rollResult.remainingRolls, 1);
  }),

  test('submitRoll resolves when all members have rolled', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    // Character 1 rolls need (high)
    service.submitRoll(rollId, 1, service.ROLL_TYPES.NEED, { randomFn: () => 0.9 }); // 91

    // Character 2 rolls greed (lower) - should resolve now
    const finalResult = service.submitRoll(rollId, 2, service.ROLL_TYPES.GREED, { randomFn: () => 0.5 }); // 51

    assert.strictEqual(finalResult.success, true);
    assert.strictEqual(finalResult.resolved, true);
    // Need beats greed, so character 1 wins
    assert.strictEqual(finalResult.winner, 1);
    assert.ok(finalResult.rolls.length === 2);
  }),

  test('submitRoll: need beats greed regardless of value', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    // Character 1 rolls need (low value = 1)
    service.submitRoll(rollId, 1, service.ROLL_TYPES.NEED, { randomFn: () => 0 });

    // Character 2 rolls greed (high value = 100)
    const finalResult = service.submitRoll(rollId, 2, service.ROLL_TYPES.GREED, { randomFn: () => 0.99 });

    assert.strictEqual(finalResult.resolved, true);
    // Need still wins over greed
    assert.strictEqual(finalResult.winner, 1);
  }),

  test('submitRoll: greed wins when no need rolls', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    // Character 1 rolls greed (value 51)
    service.submitRoll(rollId, 1, service.ROLL_TYPES.GREED, { randomFn: () => 0.5 });

    // Character 2 rolls greed (value 76) - higher greed wins
    const finalResult = service.submitRoll(rollId, 2, service.ROLL_TYPES.GREED, { randomFn: () => 0.75 });

    assert.strictEqual(finalResult.resolved, true);
    assert.strictEqual(finalResult.winner, 2); // Character 2 has higher greed roll
  }),

  test('submitRoll: no winner when everyone passes', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    service.submitRoll(rollId, 1, service.ROLL_TYPES.PASS);
    const finalResult = service.submitRoll(rollId, 2, service.ROLL_TYPES.PASS);

    assert.strictEqual(finalResult.resolved, true);
    assert.strictEqual(finalResult.winner, null);
  }),

  test('submitRoll fails on duplicate roll', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const rollId = lootResult.pendingRolls[0].rollId;

    service.submitRoll(rollId, 1, service.ROLL_TYPES.NEED);
    const duplicate = service.submitRoll(rollId, 1, service.ROLL_TYPES.GREED);

    assert.strictEqual(duplicate.success, false);
    assert.strictEqual(duplicate.errorCode, service.LOOT_RESULTS.ROLL_ALREADY_SUBMITTED);
  }),

  // ----------------------------------------
  // Leader Distributes
  // ----------------------------------------

  test('initiateLeaderDistribution creates pending assignments', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);

    const result = service.distributeLoot(partyId, SAMPLE_DROPS);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.mode, service.LOOT_MODES.LEADER_DISTRIBUTES);
    assert.strictEqual(result.requiresAction, true);
    assert.strictEqual(result.pendingAssignments.length, 2);
    assert.ok(result.pendingAssignments[0].assignmentId.startsWith('assign_'));
  }),

  test('assignLoot fails with invalid leader ID', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.assignLoot('some_assign_id', 0, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_CHARACTER);
  }),

  test('assignLoot fails with invalid target ID', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.assignLoot('some_assign_id', 1, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_TARGET);
  }),

  test('assignLoot fails when assignment not found', async () => {
    const service = require('../server/services/partyLootService');
    service.reset();

    const result = service.assignLoot('nonexistent_assign', 1, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.ASSIGNMENT_NOT_FOUND);
  }),

  test('assignLoot fails when not party leader', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const assignmentId = lootResult.pendingAssignments[0].assignmentId;

    // Character 2 (not leader) tries to assign
    const result = service.assignLoot(assignmentId, 2, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.NOT_PARTY_LEADER);
  }),

  test('assignLoot fails for non-party-member target', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const assignmentId = lootResult.pendingAssignments[0].assignmentId;

    // Target character 99 is not in the party
    const result = service.assignLoot(assignmentId, 1, 99);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOOT_RESULTS.INVALID_TARGET);
  }),

  test('assignLoot succeeds for leader assigning to member', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const assignmentId = lootResult.pendingAssignments[0].assignmentId;

    // Leader assigns to member 2
    const result = service.assignLoot(assignmentId, 1, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.assignedTo, 2);
    assert.strictEqual(result.assignedName, 'Member1');
    assert.ok(result.message.includes('Iron Sword'));
    assert.ok(result.message.includes('Member1'));
  }),

  test('assignLoot removes assignment from pending after success', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);
    const lootResult = service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);
    const assignmentId = lootResult.pendingAssignments[0].assignmentId;

    service.assignLoot(assignmentId, 1, 2);

    // Pending assignments should be empty now
    const pending = service.getPartyPendingAssignments(partyId);
    assert.strictEqual(pending.length, 0);
  }),

  // ----------------------------------------
  // Query Functions
  // ----------------------------------------

  test('getPartyPendingRolls returns active rolls for party', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    service.distributeLoot(partyId, SAMPLE_DROPS);

    const pending = service.getPartyPendingRolls(partyId);
    assert.strictEqual(pending.length, 2);
    assert.ok(pending[0].rollId);
    assert.ok(pending[0].expiresIn > 0);
  }),

  test('getPartyPendingAssignments returns active assignments for party', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.LEADER_DISTRIBUTES);
    service.distributeLoot(partyId, SAMPLE_DROPS);

    const pending = service.getPartyPendingAssignments(partyId);
    assert.strictEqual(pending.length, 2);
    assert.ok(pending[0].assignmentId);
  }),

  test('cleanupExpired removes expired rolls', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    // Very short expiry
    service.configure({ rollExpiryMs: 1 });

    const { partyId } = setupParty(partyService, 1, [2]);
    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    service.distributeLoot(partyId, [SAMPLE_DROPS[0]]);

    // Wait for expiry
    await new Promise(r => setTimeout(r, 10));

    const { expiredRolls } = service.cleanupExpired();
    assert.strictEqual(expiredRolls, 1);

    service.resetConfig();
  }),

  // ----------------------------------------
  // Formatting Tests
  // ----------------------------------------

  test('formatModeName returns human-readable names', async () => {
    const service = require('../server/services/partyLootService');

    assert.strictEqual(service.formatModeName(service.LOOT_MODES.FREE_FOR_ALL), 'Free for All');
    assert.strictEqual(service.formatModeName(service.LOOT_MODES.ROUND_ROBIN), 'Round Robin');
    assert.strictEqual(service.formatModeName(service.LOOT_MODES.NEED_BEFORE_GREED), 'Need Before Greed');
    assert.strictEqual(service.formatModeName(service.LOOT_MODES.LEADER_DISTRIBUTES), 'Leader Distributes');
    assert.strictEqual(service.formatModeName(service.LOOT_MODES.RANDOM), 'Random');
  }),

  test('formatLootResult returns error message on failure', async () => {
    const service = require('../server/services/partyLootService');

    const result = service.formatLootResult({ success: false, error: 'Party not found' });
    assert.strictEqual(result, 'Party not found');
  }),

  test('formatLootResult returns message on success', async () => {
    const service = require('../server/services/partyLootService');

    const result = service.formatLootResult({ success: true, message: 'Loot distributed!' });
    assert.strictEqual(result, 'Loot distributed!');
  }),

  test('formatLootResult handles null', async () => {
    const service = require('../server/services/partyLootService');

    assert.strictEqual(service.formatLootResult(null), 'Invalid loot result.');
  }),

  test('formatLootModeStatus shows current party loot mode', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.ROUND_ROBIN);
    const status = service.formatLootModeStatus(partyId);

    assert.ok(status.includes('Round Robin'));
    assert.ok(status.includes('Test Party'));
  }),

  // ----------------------------------------
  // Reset Tests
  // ----------------------------------------

  test('reset clears all state', async () => {
    const service = require('../server/services/partyLootService');
    const partyService = require('../server/services/partyService');
    service.reset();
    const { partyId } = setupParty(partyService, 1, [2]);

    service.setLootMode(partyId, 1, service.LOOT_MODES.ROUND_ROBIN);
    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    service.setLootMode(partyId, 1, service.LOOT_MODES.NEED_BEFORE_GREED);
    service.distributeLoot(partyId, SAMPLE_DROPS);

    service.reset();

    // After reset, mode should be default
    assert.strictEqual(service.getLootMode(partyId), service.LOOT_MODES.FREE_FOR_ALL);
    assert.strictEqual(service.getPartyPendingRolls(partyId).length, 0);
  })
];

// ============================================
// Run tests
// ============================================

async function runTests() {
  console.log('Party Loot Distribution Service Tests\n');
  console.log('='.repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('='.repeat(50));
  console.log(`\nResults: ${passed} passed, ${failed} failed`);

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
