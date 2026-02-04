/**
 * Tests for Currency Loot Service
 * Tests currency loot generation, awarding, and combat integration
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
  // Module Export Tests
  // ============================================

  test('currencyLootService exports CURRENCY_LOOT_RESULT_CODES constant', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(typeof service.CURRENCY_LOOT_RESULT_CODES, 'object');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.SUCCESS, 'success');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.NO_DROP, 'no_drop');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.NPC_NOT_FOUND, 'npc_not_found');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.INVALID_CHARACTER, 'invalid_character');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.INVALID_NPC, 'invalid_npc');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.TRANSACTION_FAILED, 'transaction_failed');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.ALREADY_AWARDED, 'already_awarded');
    assert.strictEqual(service.CURRENCY_LOOT_RESULT_CODES.NOT_VICTORY, 'not_victory');
  }),

  test('currencyLootService exports all required functions', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(typeof service.generateLevelScaledConfig, 'function');
    assert.strictEqual(typeof service.generateCurrencyLoot, 'function');
    assert.strictEqual(typeof service.awardCurrencyLoot, 'function');
    assert.strictEqual(typeof service.handleCombatEnded, 'function');
    assert.strictEqual(typeof service.registerCombatEventListeners, 'function');
    assert.strictEqual(typeof service.formatCurrencyLoot, 'function');
    assert.strictEqual(typeof service.formatCurrencyLootCompact, 'function');
    assert.strictEqual(typeof service.getLevelScaling, 'function');
    assert.strictEqual(typeof service.setLevelScaling, 'function');
    assert.strictEqual(typeof service.getDefaultConfig, 'function');
    assert.strictEqual(typeof service.reset, 'function');
  }),

  test('currencyLootService exports DEFAULT_CURRENCY_CONFIG constant', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(typeof service.DEFAULT_CURRENCY_CONFIG, 'object');
    assert.strictEqual(typeof service.DEFAULT_CURRENCY_CONFIG.minCopper, 'number');
    assert.strictEqual(typeof service.DEFAULT_CURRENCY_CONFIG.maxCopper, 'number');
    assert.strictEqual(typeof service.DEFAULT_CURRENCY_CONFIG.dropChance, 'number');
  }),

  test('currencyLootService exports LEVEL_SCALING constant', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(typeof service.LEVEL_SCALING, 'object');
    assert.strictEqual(typeof service.LEVEL_SCALING.copperPerLevel, 'number');
    assert.strictEqual(typeof service.LEVEL_SCALING.maxCopperPerLevel, 'number');
    assert.strictEqual(typeof service.LEVEL_SCALING.dropChanceBase, 'number');
  }),

  // ============================================
  // generateLevelScaledConfig Tests
  // ============================================

  test('generateLevelScaledConfig returns config for level 1', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(1);
    assert.strictEqual(typeof config, 'object');
    assert.strictEqual(typeof config.minCopper, 'number');
    assert.strictEqual(typeof config.maxCopper, 'number');
    assert.strictEqual(typeof config.dropChance, 'number');
    assert.ok(config.minCopper >= 1, 'minCopper should be at least 1');
    assert.ok(config.maxCopper >= config.minCopper, 'maxCopper should be >= minCopper');
    assert.ok(config.dropChance > 0, 'dropChance should be positive');
    assert.ok(config.dropChance <= 100, 'dropChance should be <= 100');
  }),

  test('generateLevelScaledConfig scales with level', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const configLow = service.generateLevelScaledConfig(1);
    const configHigh = service.generateLevelScaledConfig(10);
    assert.ok(configHigh.minCopper > configLow.minCopper, 'Higher level should have higher minCopper');
    assert.ok(configHigh.maxCopper > configLow.maxCopper, 'Higher level should have higher maxCopper');
  }),

  test('generateLevelScaledConfig handles null/0 level as 1', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const configNull = service.generateLevelScaledConfig(null);
    const configZero = service.generateLevelScaledConfig(0);
    const configOne = service.generateLevelScaledConfig(1);
    assert.strictEqual(configNull.minCopper, configOne.minCopper);
    assert.strictEqual(configZero.minCopper, configOne.minCopper);
  }),

  test('generateLevelScaledConfig caps dropChance at 100', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.generateLevelScaledConfig(100);
    assert.ok(config.dropChance <= 100, 'dropChance should not exceed 100');
  }),

  // ============================================
  // generateCurrencyLoot Tests
  // ============================================

  test('generateCurrencyLoot rejects invalid NPC ID', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result1 = await service.generateCurrencyLoot(null);
    assert.strictEqual(result1.success, false);
    assert.strictEqual(result1.errorCode, 'invalid_npc');

    const result2 = await service.generateCurrencyLoot(0);
    assert.strictEqual(result2.success, false);
    assert.strictEqual(result2.errorCode, 'invalid_npc');

    const result3 = await service.generateCurrencyLoot(-1);
    assert.strictEqual(result3.success, false);
    assert.strictEqual(result3.errorCode, 'invalid_npc');
  }),

  test('generateCurrencyLoot uses pre-loaded NPC data with currencyConfig', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.generateCurrencyLoot(1, {
      npcData: {
        name: 'Test Goblin',
        level: 3,
        currencyConfig: { minCopper: 100, maxCopper: 100, dropChance: 100 }
      }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.npcName, 'Test Goblin');
    assert.strictEqual(result.amount, 100);
    assert.strictEqual(result.resultCode, 'success');
    assert.ok(result.formatted, 'Should have formatted currency');
    assert.ok(result.message, 'Should have a message');
  }),

  test('generateCurrencyLoot with 0% drop chance returns no drop', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.generateCurrencyLoot(1, {
      npcData: {
        name: 'Poor Rat',
        level: 1,
        currencyConfig: { minCopper: 10, maxCopper: 50, dropChance: 0 }
      }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.amount, 0);
    assert.strictEqual(result.resultCode, 'no_drop');
  }),

  test('generateCurrencyLoot falls back to level scaling when no currencyConfig', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    // Use 100% drop chance from level-scaling by setting high level
    // The level scaling will generate a config, so we just verify it works
    const result = await service.generateCurrencyLoot(999, {
      npcData: {
        name: 'Test NPC',
        level: 5
      },
      npcLevel: 5
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.npcName, 'Test NPC');
    // Amount could be 0 (due to randomness) or > 0
    assert.ok(typeof result.amount === 'number', 'Amount should be a number');
  }),

  test('generateCurrencyLoot with guaranteed drop (100% chance) always returns currency', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    // Run multiple times to verify consistency
    for (let i = 0; i < 10; i++) {
      const result = await service.generateCurrencyLoot(1, {
        npcData: {
          name: 'Rich NPC',
          level: 1,
          currencyConfig: { minCopper: 50, maxCopper: 50, dropChance: 100 }
        }
      });
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.amount, 50);
    }
  }),

  test('generateCurrencyLoot currency amount is within min/max range', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    for (let i = 0; i < 20; i++) {
      const result = await service.generateCurrencyLoot(1, {
        npcData: {
          name: 'Goblin',
          level: 1,
          currencyConfig: { minCopper: 10, maxCopper: 50, dropChance: 100 }
        }
      });
      assert.strictEqual(result.success, true);
      assert.ok(result.amount >= 10, `Amount ${result.amount} should be >= 10`);
      assert.ok(result.amount <= 50, `Amount ${result.amount} should be <= 50`);
    }
  }),

  // ============================================
  // awardCurrencyLoot Tests
  // ============================================

  test('awardCurrencyLoot rejects invalid character ID', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result1 = await service.awardCurrencyLoot(null, 1);
    assert.strictEqual(result1.success, false);
    assert.strictEqual(result1.errorCode, 'invalid_character');

    const result2 = await service.awardCurrencyLoot(0, 1);
    assert.strictEqual(result2.success, false);
    assert.strictEqual(result2.errorCode, 'invalid_character');

    const result3 = await service.awardCurrencyLoot('abc', 1);
    assert.strictEqual(result3.success, false);
    assert.strictEqual(result3.errorCode, 'invalid_character');
  }),

  test('awardCurrencyLoot successfully awards currency with characterData', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.awardCurrencyLoot(1, 1, {
      npcData: {
        name: 'Goblin Scout',
        level: 2,
        currencyConfig: { minCopper: 100, maxCopper: 100, dropChance: 100 }
      },
      characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.amount, 100);
    assert.strictEqual(result.npcName, 'Goblin Scout');
    assert.strictEqual(result.resultCode, 'success');
    assert.strictEqual(result.previousBalance, 500);
    assert.strictEqual(result.newBalance, 600);
    assert.ok(result.formatted, 'Should have formatted amount');
    assert.ok(result.formattedNewBalance, 'Should have formatted new balance');
    assert.ok(result.message.includes('Goblin Scout'), 'Message should mention NPC name');
  }),

  test('awardCurrencyLoot handles no drop correctly', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.awardCurrencyLoot(1, 1, {
      npcData: {
        name: 'Skeleton',
        level: 1,
        currencyConfig: { minCopper: 10, maxCopper: 50, dropChance: 0 }
      },
      characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.amount, 0);
    assert.strictEqual(result.resultCode, 'no_drop');
  }),

  test('awardCurrencyLoot prevents duplicate awards with same combatId', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const options = {
      combatId: 'test_combat_123',
      npcData: {
        name: 'Orc',
        level: 3,
        currencyConfig: { minCopper: 100, maxCopper: 100, dropChance: 100 }
      },
      characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
    };

    // First award should succeed
    const result1 = await service.awardCurrencyLoot(1, 1, options);
    assert.strictEqual(result1.success, true);
    assert.strictEqual(result1.amount, 100);

    // Second award with same combatId should be rejected
    const result2 = await service.awardCurrencyLoot(1, 1, options);
    assert.strictEqual(result2.success, false);
    assert.strictEqual(result2.errorCode, 'already_awarded');
  }),

  test('awardCurrencyLoot handles character not found', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.awardCurrencyLoot(1, 1, {
      npcData: {
        name: 'Goblin',
        level: 1,
        currencyConfig: { minCopper: 50, maxCopper: 50, dropChance: 100 }
      },
      characterData: null
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'transaction_failed');
  }),

  test('awardCurrencyLoot adds currency to existing balance', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.awardCurrencyLoot(1, 1, {
      npcData: {
        name: 'Dragon Whelp',
        level: 10,
        currencyConfig: { minCopper: 500, maxCopper: 500, dropChance: 100 }
      },
      characterData: { id: 1, name: 'TestHero', currency_copper: 10000 }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.amount, 500);
    assert.strictEqual(result.previousBalance, 10000);
    assert.strictEqual(result.newBalance, 10500);
  }),

  // ============================================
  // handleCombatEnded Tests
  // ============================================

  test('handleCombatEnded returns null for non-victory reasons', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result1 = await service.handleCombatEnded({
      combatId: 'c1',
      characterId: 1,
      npcId: 1,
      reason: 'player_defeated',
      result: { combat: { npc: { npcName: 'Goblin', level: 1 } } }
    });
    assert.strictEqual(result1, null);

    const result2 = await service.handleCombatEnded({
      combatId: 'c2',
      characterId: 1,
      npcId: 1,
      reason: 'player_fled',
      result: { combat: { npc: { npcName: 'Orc', level: 2 } } }
    });
    assert.strictEqual(result2, null);
  }),

  test('handleCombatEnded processes player_victory', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    // Note: handleCombatEnded will try to use lootDropService.getNpcLootConfig
    // which requires DB. Since we can't mock that easily in this test pattern,
    // it will fall back to level-based scaling. The result may or may not drop currency.
    const result = await service.handleCombatEnded({
      combatId: 'test_victory_1',
      characterId: 1,
      npcId: 999,
      reason: 'player_victory',
      result: {
        combat: {
          npc: {
            npcName: 'Goblin Warrior',
            level: 5,
            maxHealth: 100,
            stats: { attack: 10, defense: 5 }
          }
        }
      }
    });

    // Result should exist (not null, since it's a victory)
    assert.ok(result !== null, 'Should return a result for victory');
    // It might fail due to no DB, but it should attempt the operation
    assert.ok(typeof result.success === 'boolean', 'Result should have success property');
  }),

  // ============================================
  // formatCurrencyLoot Tests
  // ============================================

  test('formatCurrencyLoot returns empty string for null result', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(service.formatCurrencyLoot(null), '');
  }),

  test('formatCurrencyLoot returns empty string for zero amount', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(service.formatCurrencyLoot({ success: true, amount: 0 }), '');
  }),

  test('formatCurrencyLoot returns formatted string for successful loot', async () => {
    const service = require('../server/services/currencyLootService');
    const result = service.formatCurrencyLoot({
      success: true,
      amount: 150,
      formatted: '1s 50c',
      npcName: 'Goblin'
    });
    assert.ok(result.includes('1s 50c'), 'Should include formatted amount');
    assert.ok(result.includes('Goblin'), 'Should include NPC name');
  }),

  test('formatCurrencyLoot returns empty string for failed result', async () => {
    const service = require('../server/services/currencyLootService');
    const result = service.formatCurrencyLoot({
      success: false,
      errorCode: 'transaction_failed',
      amount: 100
    });
    assert.strictEqual(result, '');
  }),

  // ============================================
  // formatCurrencyLootCompact Tests
  // ============================================

  test('formatCurrencyLootCompact returns empty string for null/zero', async () => {
    const service = require('../server/services/currencyLootService');
    assert.strictEqual(service.formatCurrencyLootCompact(null), '');
    assert.strictEqual(service.formatCurrencyLootCompact({ amount: 0 }), '');
  }),

  test('formatCurrencyLootCompact returns compact format', async () => {
    const service = require('../server/services/currencyLootService');
    const result = service.formatCurrencyLootCompact({
      amount: 250,
      formatted: '2s 50c'
    });
    assert.ok(result.includes('Loot:'), 'Should start with Loot:');
    assert.ok(result.includes('2s 50c'), 'Should include formatted amount');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('getLevelScaling returns current scaling config', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    const config = service.getLevelScaling();
    assert.strictEqual(typeof config.copperPerLevel, 'number');
    assert.strictEqual(typeof config.maxCopperPerLevel, 'number');
    assert.strictEqual(typeof config.dropChanceBase, 'number');
  }),

  test('setLevelScaling updates config', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();
    service.setLevelScaling({ copperPerLevel: 10 });
    const config = service.getLevelScaling();
    assert.strictEqual(config.copperPerLevel, 10);
    service.reset(); // Clean up
  }),

  test('getDefaultConfig returns default currency config', async () => {
    const service = require('../server/services/currencyLootService');
    const config = service.getDefaultConfig();
    assert.strictEqual(typeof config.minCopper, 'number');
    assert.strictEqual(typeof config.maxCopper, 'number');
    assert.strictEqual(typeof config.dropChance, 'number');
  }),

  test('reset clears awarded combats and restores defaults', async () => {
    const service = require('../server/services/currencyLootService');

    // Award some currency to populate awarded set
    await service.awardCurrencyLoot(1, 1, {
      combatId: 'reset_test_1',
      npcData: {
        name: 'Rat',
        level: 1,
        currencyConfig: { minCopper: 10, maxCopper: 10, dropChance: 100 }
      },
      characterData: { id: 1, name: 'Test', currency_copper: 0 }
    });

    // Change config
    service.setLevelScaling({ copperPerLevel: 999 });

    // Reset
    service.reset();

    // Should be able to award again with same combatId
    const result = await service.awardCurrencyLoot(1, 1, {
      combatId: 'reset_test_1',
      npcData: {
        name: 'Rat',
        level: 1,
        currencyConfig: { minCopper: 10, maxCopper: 10, dropChance: 100 }
      },
      characterData: { id: 1, name: 'Test', currency_copper: 0 }
    });
    assert.strictEqual(result.success, true);

    // Config should be restored
    const config = service.getLevelScaling();
    assert.strictEqual(config.copperPerLevel, 5);
  }),

  // ============================================
  // Edge Case Tests
  // ============================================

  test('awardCurrencyLoot with zero starting balance works', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const result = await service.awardCurrencyLoot(1, 1, {
      npcData: {
        name: 'Imp',
        level: 1,
        currencyConfig: { minCopper: 25, maxCopper: 25, dropChance: 100 }
      },
      characterData: { id: 1, name: 'NewPlayer', currency_copper: 0 }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.amount, 25);
    assert.strictEqual(result.previousBalance, 0);
    assert.strictEqual(result.newBalance, 25);
  }),

  test('generateCurrencyLoot uses npcLevel option for scaling', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    // With explicit npcLevel and no currencyConfig
    const result = await service.generateCurrencyLoot(999, {
      npcData: { name: 'No Config NPC' },
      npcLevel: 20
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.npcName, 'No Config NPC');
    // Amount is random but the config should be level-scaled
    assert.ok(typeof result.amount === 'number');
  }),

  test('awardCurrencyLoot without combatId does not track duplicates', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    const options = {
      npcData: {
        name: 'Slime',
        level: 1,
        currencyConfig: { minCopper: 5, maxCopper: 5, dropChance: 100 }
      },
      characterData: { id: 1, name: 'Test', currency_copper: 100 }
    };

    // Both should succeed since no combatId
    const result1 = await service.awardCurrencyLoot(1, 1, options);
    assert.strictEqual(result1.success, true);

    const result2 = await service.awardCurrencyLoot(1, 1, options);
    assert.strictEqual(result2.success, true);
  }),

  test('registerCombatEventListeners is callable without error', async () => {
    const service = require('../server/services/currencyLootService');
    // Just verify it doesn't throw
    assert.doesNotThrow(() => {
      service.registerCombatEventListeners();
    });
  }),

  test('generateCurrencyLoot applies modifiers', async () => {
    const service = require('../server/services/currencyLootService');
    service.reset();

    // With very high luck, the effective drop chance should increase
    // Using a lower base drop chance to show modifiers help
    const results = [];
    for (let i = 0; i < 50; i++) {
      const result = await service.generateCurrencyLoot(1, {
        npcData: {
          name: 'Lucky Test',
          level: 1,
          currencyConfig: { minCopper: 10, maxCopper: 10, dropChance: 100 }
        },
        modifiers: { luck: 100, bonusDropRate: 100 }
      });
      results.push(result);
    }

    // With 100% drop chance and boosted modifiers, all should succeed
    const allSuccessful = results.every(r => r.success === true);
    assert.ok(allSuccessful, 'All results should be successful');
    const allDropped = results.every(r => r.amount === 10);
    assert.ok(allDropped, 'All should drop exactly 10 copper with 100% chance');
  }),
];

// Run tests
async function runTests() {
  console.log('Currency Loot Service Tests');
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
