/**
 * Currency Drop Rate Balance Tests
 * Validates that currency drop rates are fair and properly scaled by level and NPC type.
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

const tests = [
  // ============================================
  // Level Scaling Tests
  // ============================================

  test('Level 1 humanoid drops 3-10 copper with ~60% chance', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(1, 'humanoid');
    assert.strictEqual(config.minCopper, 3, `Expected minCopper=3, got ${config.minCopper}`);
    assert.strictEqual(config.maxCopper, 10, `Expected maxCopper=10, got ${config.maxCopper}`);
    assert.ok(config.dropChance >= 59 && config.dropChance <= 62,
      `Expected ~60% drop chance, got ${config.dropChance}`);
  }),

  test('Level 5 humanoid drops appropriately more than level 1', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const l1 = service.generateLevelScaledConfig(1, 'humanoid');
    const l5 = service.generateLevelScaledConfig(5, 'humanoid');
    assert.ok(l5.minCopper > l1.minCopper, 'Level 5 should have higher min drops');
    assert.ok(l5.maxCopper > l1.maxCopper, 'Level 5 should have higher max drops');
    assert.ok(l5.dropChance >= l1.dropChance, 'Level 5 should have equal or higher drop chance');
  }),

  test('Level 10 humanoid drops 30-100 copper', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(10, 'humanoid');
    assert.strictEqual(config.minCopper, 30, `Expected minCopper=30, got ${config.minCopper}`);
    assert.strictEqual(config.maxCopper, 100, `Expected maxCopper=100, got ${config.maxCopper}`);
  }),

  test('Drop chance never exceeds 90% regardless of level', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    for (const level of [25, 50, 75, 100]) {
      const config = service.generateLevelScaledConfig(level, 'humanoid');
      assert.ok(config.dropChance <= 90,
        `Level ${level} humanoid drop chance ${config.dropChance}% exceeds 90%`);
    }
  }),

  test('Drop chance is non-negative for all types at level 1', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    for (const type of ['beast', 'humanoid', 'undead', 'boss']) {
      const config = service.generateLevelScaledConfig(1, type);
      assert.ok(config.dropChance >= 0,
        `${type} type has negative drop chance ${config.dropChance}`);
    }
  }),

  // ============================================
  // NPC Type Differentiation Tests
  // ============================================

  test('Beast type drops less copper than humanoid at same level', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const beast = service.generateLevelScaledConfig(5, 'beast');
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    assert.ok(beast.maxCopper < humanoid.maxCopper,
      `Beast maxCopper ${beast.maxCopper} should be less than humanoid ${humanoid.maxCopper}`);
  }),

  test('Beast type has lower drop chance than humanoid', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const beast = service.generateLevelScaledConfig(5, 'beast');
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    assert.ok(beast.dropChance < humanoid.dropChance,
      `Beast dropChance ${beast.dropChance} should be lower than humanoid ${humanoid.dropChance}`);
  }),

  test('Undead drops between beast and humanoid amounts', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const beast = service.generateLevelScaledConfig(5, 'beast');
    const undead = service.generateLevelScaledConfig(5, 'undead');
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    assert.ok(undead.maxCopper > beast.maxCopper,
      `Undead ${undead.maxCopper} should drop more than beast ${beast.maxCopper}`);
    assert.ok(undead.maxCopper < humanoid.maxCopper,
      `Undead ${undead.maxCopper} should drop less than humanoid ${humanoid.maxCopper}`);
  }),

  test('Boss type drops significantly more than humanoid', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    const boss = service.generateLevelScaledConfig(5, 'boss');
    assert.ok(boss.maxCopper > humanoid.maxCopper * 3,
      `Boss ${boss.maxCopper} should be more than 3x humanoid ${humanoid.maxCopper}`);
  }),

  test('Boss drop chance is higher than humanoid', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    const boss = service.generateLevelScaledConfig(5, 'boss');
    assert.ok(boss.dropChance > humanoid.dropChance,
      `Boss dropChance ${boss.dropChance} should exceed humanoid ${humanoid.dropChance}`);
  }),

  test('Unknown/null NPC type defaults to humanoid behavior', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const humanoid = service.generateLevelScaledConfig(5, 'humanoid');
    const noType = service.generateLevelScaledConfig(5, null);
    const unknownType = service.generateLevelScaledConfig(5, 'unknown_monster');
    assert.strictEqual(noType.minCopper, humanoid.minCopper,
      'null type should behave like humanoid');
    assert.strictEqual(unknownType.minCopper, humanoid.minCopper,
      'unknown type should behave like humanoid');
  }),

  // ============================================
  // Economy Calibration Tests
  // ============================================

  test('Level 1 beast drops at most 5 copper (meager for animals)', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(1, 'beast');
    assert.ok(config.maxCopper <= 5,
      `Level 1 beast maxCopper ${config.maxCopper} should be <= 5`);
  }),

  test('Level 3 humanoid earns Rusty Sword (50 copper) in ~3-15 kills', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(3, 'humanoid');
    const avgDrop = (config.minCopper + config.maxCopper) / 2 * config.dropChance / 100;
    const killsForSword = 50 / avgDrop;
    assert.ok(killsForSword >= 3,
      `Sword too easy to buy: ${killsForSword.toFixed(1)} kills (floor is 3)`);
    assert.ok(killsForSword <= 15,
      `Sword too hard to buy: ${killsForSword.toFixed(1)} kills (ceiling is 15)`);
  }),

  test('minCopper is always at least 1 for all types', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    for (const type of ['beast', 'humanoid', 'undead', 'boss']) {
      const config = service.generateLevelScaledConfig(1, type);
      assert.ok(config.minCopper >= 1,
        `${type} type at level 1 has minCopper=${config.minCopper} < 1`);
    }
  }),

  test('maxCopper >= minCopper for all types and levels', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    for (const type of ['beast', 'humanoid', 'undead', 'boss']) {
      for (const level of [1, 5, 10, 25, 50]) {
        const config = service.generateLevelScaledConfig(level, type);
        assert.ok(config.maxCopper >= config.minCopper,
          `${type} level ${level}: maxCopper ${config.maxCopper} < minCopper ${config.minCopper}`);
      }
    }
  }),

  // ============================================
  // Integration Tests
  // ============================================

  test('generateCurrencyLoot passes npcType from npcData.enemy_type', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const result = await service.generateCurrencyLoot(1, {
      npcData: { name: 'Test Rat', level: 5, enemy_type: 'beast' },
      npcType: 'beast'
    });
    assert.strictEqual(result.success, true);
    assert.ok(typeof result.amount === 'number');
  }),

  test('NPC_TYPE_MODIFIERS exported with beast, humanoid, undead, boss keys', async () => {
    const service = require('../server/services/currencyLootService');
    assert.ok(service.NPC_TYPE_MODIFIERS, 'NPC_TYPE_MODIFIERS should be exported');
    assert.ok(service.NPC_TYPE_MODIFIERS.beast, 'Should have beast modifier');
    assert.ok(service.NPC_TYPE_MODIFIERS.humanoid, 'Should have humanoid modifier');
    assert.ok(service.NPC_TYPE_MODIFIERS.undead, 'Should have undead modifier');
    assert.ok(service.NPC_TYPE_MODIFIERS.boss, 'Should have boss modifier');
    assert.ok(typeof service.NPC_TYPE_MODIFIERS.beast.copperMultiplier === 'number');
    assert.ok(typeof service.NPC_TYPE_MODIFIERS.beast.dropChanceBonus === 'number');
  }),

  test('LEVEL_SCALING defaults match balanced values', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const scaling = service.getLevelScaling();
    assert.strictEqual(scaling.copperPerLevel, 3);
    assert.strictEqual(scaling.maxCopperPerLevel, 10);
    assert.strictEqual(scaling.dropChanceBase, 60);
    assert.strictEqual(scaling.dropChancePerLevel, 0.5);
    assert.strictEqual(scaling.maxDropChance, 90,
      'maxDropChance should be 90 — always some uncertainty');
  }),

  test('DEFAULT_CURRENCY_CONFIG has 60% base drop chance', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(service.DEFAULT_CURRENCY_CONFIG.dropChance, 60,
      'Default drop chance should be 60%, not 75%');
  }),

  test('Level 50 boss has capped drop chance and high copper amount', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(50, 'boss');
    assert.ok(config.dropChance <= 90, `Boss drop chance ${config.dropChance}% should not exceed 90%`);
    assert.ok(config.maxCopper > 1000, `Level 50 boss maxCopper ${config.maxCopper} should exceed 1000`);
  }),
];

async function runTests() {
  console.log('Currency Drop Rate Balance Tests');
  console.log('='.repeat(60));

  for (const t of tests) {
    await t();
  }

  console.log('='.repeat(60));
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
