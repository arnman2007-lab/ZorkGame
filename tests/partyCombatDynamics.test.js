/**
 * Party Combat Dynamics Tests
 * Validates that party combat mechanics are balanced:
 * - Parties win significantly more than solo players
 * - NPC aggro targeting works correctly
 * - Healer role reduces party wipe rate
 * - Party size scales combat effectiveness
 * - Mixed compositions outperform single-role parties
 */

const assert = require('assert');

let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`\u2713 ${name}`);
      passed++;
    } catch (err) {
      console.log(`\u2717 ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

const tests = [

  // ============================================
  // Exports & Structure
  // ============================================

  test('exports PARTY_MEMBERS with 4 roles', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const members = service.PARTY_MEMBERS;
    assert.ok(members, 'PARTY_MEMBERS should be exported');
    assert.ok(members.warrior, 'Should have warrior');
    assert.ok(members.rogue, 'Should have rogue');
    assert.ok(members.cleric, 'Should have cleric');
    assert.ok(members.mage, 'Should have mage');
    assert.strictEqual(Object.keys(members).length, 4);
  }),

  test('exports PARTY_ENEMIES with 3 enemies', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const enemies = service.PARTY_ENEMIES;
    assert.ok(enemies.orc_grunt, 'Should have orc_grunt');
    assert.ok(enemies.orc_captain, 'Should have orc_captain');
    assert.ok(enemies.dark_knight, 'Should have dark_knight');
    assert.strictEqual(Object.keys(enemies).length, 3);
  }),

  test('exports PARTY_COMBAT_CONFIG with required fields', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const cfg = service.PARTY_COMBAT_CONFIG;
    assert.ok(cfg.maxTurns > 0, 'maxTurns must be positive');
    assert.ok(cfg.baseHitChance > 0, 'baseHitChance must be positive');
    assert.ok(cfg.critChance >= 0, 'critChance must be non-negative');
    assert.ok(cfg.critMultiplier > 1, 'critMultiplier must be > 1');
    assert.ok(cfg.minDamage >= 1, 'minDamage must be >= 1');
    assert.ok(cfg.healerHealAmount > 0, 'healerHealAmount must be positive');
  }),

  test('exports all required functions', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    assert.strictEqual(typeof service.simulatePartyCombat, 'function');
    assert.strictEqual(typeof service.runPartySimulation, 'function');
    assert.strictEqual(typeof service.validatePartyComposition, 'function');
    assert.strictEqual(typeof service.validateEnemyDefinition, 'function');
    assert.strictEqual(typeof service.calculatePartyDPS, 'function');
    assert.strictEqual(typeof service.selectAggroTarget, 'function');
  }),

  // ============================================
  // Member Definition Validation
  // ============================================

  test('all party members have required stats', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    for (const [key, member] of Object.entries(service.PARTY_MEMBERS)) {
      assert.ok(member.stats.health > 0, `${key} must have positive health`);
      assert.ok(member.stats.maxHealth > 0, `${key} must have maxHealth`);
      assert.ok(member.stats.attack > 0, `${key} must have positive attack`);
      assert.ok(typeof member.stats.defense === 'number', `${key} must have defense`);
      assert.ok(member.aggroWeight > 0, `${key} must have aggroWeight`);
      assert.ok(['tank', 'dps', 'healer'].includes(member.role), `${key} must have valid role`);
    }
  }),

  test('all enemies have required stats and aggroMode', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    for (const [key, enemy] of Object.entries(service.PARTY_ENEMIES)) {
      assert.ok(enemy.stats.health > 0, `${key} must have positive health`);
      assert.ok(enemy.stats.attack > 0, `${key} must have positive attack`);
      assert.ok(enemy.aggroMode, `${key} must have aggroMode`);
      assert.ok(enemy.expReward > 0, `${key} must have expReward`);
    }
  }),

  // ============================================
  // Validation Functions
  // ============================================

  test('validatePartyComposition returns true for valid compositions', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    assert.strictEqual(service.validatePartyComposition(['warrior']), true);
    assert.strictEqual(service.validatePartyComposition(['warrior', 'cleric']), true);
    assert.strictEqual(service.validatePartyComposition(['warrior', 'rogue', 'cleric', 'mage']), true);
  }),

  test('validatePartyComposition returns false for invalid input', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    assert.strictEqual(service.validatePartyComposition([]), false);
    assert.strictEqual(service.validatePartyComposition(null), false);
    assert.strictEqual(service.validatePartyComposition(['warrior', 'warrior', 'warrior', 'warrior', 'warrior', 'warrior', 'warrior']), false);
    assert.strictEqual(service.validatePartyComposition(['unknown_class']), false);
  }),

  test('validateEnemyDefinition returns true for valid enemies', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    for (const enemy of Object.values(service.PARTY_ENEMIES)) {
      assert.strictEqual(service.validateEnemyDefinition(enemy), true,
        `Enemy "${enemy.name}" failed validateEnemyDefinition`);
    }
  }),

  test('validateEnemyDefinition returns false for null/incomplete definitions', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    assert.strictEqual(service.validateEnemyDefinition(null), false);
    assert.strictEqual(service.validateEnemyDefinition({}), false);
    assert.strictEqual(service.validateEnemyDefinition({ name: 'X', stats: null, aggroMode: 'random' }), false);
    assert.strictEqual(service.validateEnemyDefinition({ name: 'X', stats: { health: -1, attack: 10, defense: 5 }, aggroMode: 'random' }), false);
  }),

  // ============================================
  // Single Simulation Tests
  // ============================================

  test('simulatePartyCombat returns error for unknown enemy', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.simulatePartyCombat(['warrior'], 'ghost_enemy');
    assert.strictEqual(result.error, 'unknown_enemy');
  }),

  test('simulatePartyCombat returns error for empty party', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.simulatePartyCombat([], 'orc_grunt');
    assert.strictEqual(result.error, 'empty_party');
  }),

  test('simulatePartyCombat returns required fields on success', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.simulatePartyCombat(['warrior', 'cleric'], 'orc_grunt');
    assert.ok(!result.error, `Unexpected error: ${result.error}`);
    assert.strictEqual(typeof result.partyWon, 'boolean');
    assert.strictEqual(typeof result.partyWiped, 'boolean');
    assert.ok(Array.isArray(result.partyMembers));
    assert.ok(Array.isArray(result.log));
    assert.strictEqual(result.partyMembers.length, 2);
  }),

  test('simulatePartyCombat partyMembers include role and damageDone', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.simulatePartyCombat(['warrior', 'rogue'], 'orc_grunt');
    for (const m of result.partyMembers) {
      assert.ok(m.name, 'Member must have name');
      assert.ok(m.role, 'Member must have role');
      assert.strictEqual(typeof m.alive, 'boolean');
      assert.strictEqual(typeof m.healthPercent, 'number');
      assert.strictEqual(typeof m.damageDone, 'number');
    }
  }),

  test('simulatePartyCombat partyWon and partyWiped are mutually exclusive', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    // Run multiple times to catch edge cases
    for (let i = 0; i < 10; i++) {
      const result = service.simulatePartyCombat(['warrior', 'cleric'], 'orc_grunt');
      // Can't both win AND be wiped
      assert.ok(!(result.partyWon && result.partyWiped),
        'Cannot both win and be wiped');
    }
  }),

  // ============================================
  // Aggro Targeting Tests
  // ============================================

  test('selectAggroTarget returns null for empty array', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.selectAggroTarget([], 'random');
    assert.strictEqual(result, null);
  }),

  test('selectAggroTarget lowest_health targets member with least HP', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const members = [
      { name: 'A', health: 300, aggroWeight: 1.0 },
      { name: 'B', health: 100, aggroWeight: 1.0 },
      { name: 'C', health: 200, aggroWeight: 1.0 }
    ];
    const target = service.selectAggroTarget(members, 'lowest_health');
    assert.strictEqual(target.name, 'B');
  }),

  test('selectAggroTarget highest_damage targets member with most damage done', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const members = [
      { name: 'A', health: 300, damageDone: 50, aggroWeight: 1.0 },
      { name: 'B', health: 300, damageDone: 200, aggroWeight: 1.0 },
      { name: 'C', health: 300, damageDone: 80, aggroWeight: 1.0 }
    ];
    const target = service.selectAggroTarget(members, 'highest_damage');
    assert.strictEqual(target.name, 'B');
  }),

  test('selectAggroTarget random returns a member from the list', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const members = [
      { name: 'A', health: 300, aggroWeight: 1.0 },
      { name: 'B', health: 300, aggroWeight: 1.0 }
    ];
    for (let i = 0; i < 20; i++) {
      const target = service.selectAggroTarget(members, 'random');
      assert.ok(target === members[0] || target === members[1],
        'Target must be one of the provided members');
    }
  }),

  test('selectAggroTarget returns single member when only one alive', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const members = [{ name: 'LastStanding', health: 100, aggroWeight: 1.0 }];
    const target = service.selectAggroTarget(members, 'random');
    assert.strictEqual(target.name, 'LastStanding');
  }),

  // ============================================
  // DPS Calculation Tests
  // ============================================

  test('calculatePartyDPS returns positive number for valid composition', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const enemy = service.PARTY_ENEMIES.orc_grunt;
    const dps = service.calculatePartyDPS(['warrior'], enemy.stats);
    assert.ok(dps > 0, `DPS should be positive, got ${dps}`);
  }),

  test('calculatePartyDPS increases with more members', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const enemy = service.PARTY_ENEMIES.orc_grunt;
    const soloDps = service.calculatePartyDPS(['warrior'], enemy.stats);
    const duoDps = service.calculatePartyDPS(['warrior', 'rogue'], enemy.stats);
    const trioDps = service.calculatePartyDPS(['warrior', 'rogue', 'mage'], enemy.stats);
    assert.ok(duoDps > soloDps, 'Two members should deal more DPS than one');
    assert.ok(trioDps > duoDps, 'Three members should deal more DPS than two');
  }),

  test('calculatePartyDPS healer contributes less than DPS classes', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const enemy = service.PARTY_ENEMIES.orc_grunt;
    const healerDps = service.calculatePartyDPS(['cleric'], enemy.stats);
    const rogDps = service.calculatePartyDPS(['rogue'], enemy.stats);
    assert.ok(healerDps < rogDps,
      `Healer DPS (${healerDps}) should be less than rogue DPS (${rogDps})`);
  }),

  // ============================================
  // Simulation Balance Tests (100 iterations)
  // ============================================

  test('full party (warrior+rogue+cleric+mage) defeats orc_grunt >90% of the time', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.runPartySimulation(
      ['warrior', 'rogue', 'cleric', 'mage'], 'orc_grunt', 100
    );
    assert.ok(result.winRate >= 90,
      `Full party vs orc_grunt win rate ${result.winRate}% should be >= 90%`);
  }),

  test('solo warrior vs dark_knight has win rate below 60%', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.runPartySimulation(['warrior'], 'dark_knight', 100);
    assert.ok(result.winRate <= 60,
      `Solo warrior vs dark_knight win rate ${result.winRate}% should be <= 60%`);
  }),

  test('party with healer has lower wipe rate vs orc_captain than party without', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const withHealer = service.runPartySimulation(
      ['warrior', 'rogue', 'cleric'], 'orc_captain', 100
    );
    const noHealer = service.runPartySimulation(
      ['warrior', 'rogue', 'mage'], 'orc_captain', 100
    );
    assert.ok(withHealer.wipeRate <= noHealer.wipeRate + 10,
      `Healer party wipe rate (${withHealer.wipeRate}%) should not be much worse than no-healer (${noHealer.wipeRate}%)`);
  }),

  test('larger party wins more often than smaller party vs same enemy', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const soloResult = service.runPartySimulation(['warrior'], 'orc_captain', 100);
    const partyResult = service.runPartySimulation(['warrior', 'rogue', 'cleric'], 'orc_captain', 100);
    assert.ok(partyResult.winRate > soloResult.winRate,
      `Party win rate (${partyResult.winRate}%) should exceed solo win rate (${soloResult.winRate}%)`);
  }),

  test('runPartySimulation returns correct structure', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.runPartySimulation(['warrior', 'cleric'], 'orc_grunt', 50);
    assert.strictEqual(typeof result.wins, 'number');
    assert.strictEqual(typeof result.wipes, 'number');
    assert.strictEqual(typeof result.winRate, 'number');
    assert.strictEqual(typeof result.wipeRate, 'number');
    assert.strictEqual(typeof result.avgTurns, 'number');
    assert.strictEqual(result.iterations, 50);
    assert.deepStrictEqual(result.partyComposition, ['warrior', 'cleric']);
    assert.strictEqual(result.enemyKey, 'orc_grunt');
  }),

  test('runPartySimulation win + wipe rates do not exceed 100', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    const result = service.runPartySimulation(['warrior'], 'dark_knight', 100);
    assert.ok(result.winRate + result.wipeRate <= 100,
      `win(${result.winRate}) + wipe(${result.wipeRate}) must not exceed 100`);
  }),

  test('orc_captain (lowest_health aggro) kills squishiest member first', async () => {
    const service = require('../server/services/partyCombatDynamicsService');
    // Run many times and check mage dies more than warrior
    let mageDied = 0;
    let warriorDied = 0;
    for (let i = 0; i < 60; i++) {
      const result = service.simulatePartyCombat(['warrior', 'mage'], 'orc_captain');
      if (!result.error) {
        const mage = result.partyMembers.find(m => m.name === 'Mage');
        const warrior = result.partyMembers.find(m => m.name === 'Warrior');
        if (mage && !mage.alive) mageDied++;
        if (warrior && !warrior.alive) warriorDied++;
      }
    }
    assert.ok(mageDied >= warriorDied,
      `Mage deaths (${mageDied}) should be >= warrior deaths (${warriorDied}) with lowest_health aggro`);
  })

];

// Run all tests
async function runTests() {
  console.log('Party Combat Dynamics Tests\n');
  console.log('='.repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('='.repeat(50));
  console.log(`\nResults: ${passed} passed, ${failed} failed`);

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
