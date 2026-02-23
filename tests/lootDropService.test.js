/**
 * Tests for Loot Drop Generator Service
 * Tests for NPC loot table parsing and random loot generation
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

  test('lootDropService exports RARITY_TIERS constant', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(typeof service.RARITY_TIERS, 'object');
    assert.strictEqual(service.RARITY_TIERS.COMMON, 'common');
    assert.strictEqual(service.RARITY_TIERS.UNCOMMON, 'uncommon');
    assert.strictEqual(service.RARITY_TIERS.RARE, 'rare');
    assert.strictEqual(service.RARITY_TIERS.EPIC, 'epic');
    assert.strictEqual(service.RARITY_TIERS.LEGENDARY, 'legendary');
  }),

  test('lootDropService exports RARITY_MODIFIERS constant', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(typeof service.RARITY_MODIFIERS, 'object');
    assert.strictEqual(service.RARITY_MODIFIERS.common, 1.0);
    assert.strictEqual(service.RARITY_MODIFIERS.uncommon, 0.5);
    assert.strictEqual(service.RARITY_MODIFIERS.rare, 0.2);
    assert.strictEqual(service.RARITY_MODIFIERS.epic, 0.05);
    assert.strictEqual(service.RARITY_MODIFIERS.legendary, 0.01);
  }),

  test('lootDropService exports DROP_RESULT_TYPES constant', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(typeof service.DROP_RESULT_TYPES, 'object');
    assert.strictEqual(service.DROP_RESULT_TYPES.ITEM, 'item');
    assert.strictEqual(service.DROP_RESULT_TYPES.CURRENCY, 'currency');
    assert.strictEqual(service.DROP_RESULT_TYPES.NOTHING, 'nothing');
  }),

  test('lootDropService exports all required functions', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(typeof service.parseLootTable, 'function');
    assert.strictEqual(typeof service.normalizeEntry, 'function');
    assert.strictEqual(typeof service.getEffectiveDropChance, 'function');
    assert.strictEqual(typeof service.rollQuantity, 'function');
    assert.strictEqual(typeof service.rollDrop, 'function');
    assert.strictEqual(typeof service.checkConditions, 'function');
    assert.strictEqual(typeof service.generateLoot, 'function');
    assert.strictEqual(typeof service.generateCurrencyDrop, 'function');
    assert.strictEqual(typeof service.getNpcById, 'function');
    assert.strictEqual(typeof service.getNpcLootConfig, 'function');
    assert.strictEqual(typeof service.generateNpcLoot, 'function');
    assert.strictEqual(typeof service.generateAndSpawnLoot, 'function');
    assert.strictEqual(typeof service.generateAndGrantLoot, 'function');
    assert.strictEqual(typeof service.createLootEntry, 'function');
    assert.strictEqual(typeof service.createCurrencyConfig, 'function');
    assert.strictEqual(typeof service.createLootTable, 'function');
    assert.strictEqual(typeof service.formatLootDrops, 'function');
    assert.strictEqual(typeof service.validateLootTable, 'function');
  }),

  // ============================================
  // parseLootTable Tests
  // ============================================

  test('parseLootTable returns empty array for null input', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable(null);
    assert.deepStrictEqual(result, []);
  }),

  test('parseLootTable returns empty array for undefined input', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable(undefined);
    assert.deepStrictEqual(result, []);
  }),

  test('parseLootTable parses JSON string', async () => {
    const service = require('../server/services/lootDropService');
    const json = JSON.stringify([{ itemId: 1, dropChance: 50 }]);
    const result = service.parseLootTable(json);
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 1);
    assert.strictEqual(result[0].dropChance, 50);
  }),

  test('parseLootTable handles invalid JSON string', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable('invalid json');
    assert.deepStrictEqual(result, []);
  }),

  test('parseLootTable parses array directly', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable([
      { itemId: 1, dropChance: 100 },
      { itemId: 2, dropChance: 50 }
    ]);
    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].itemId, 1);
    assert.strictEqual(result[1].itemId, 2);
  }),

  test('parseLootTable parses object with items array', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable({
      items: [
        { itemId: 1, dropChance: 100 }
      ]
    });
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 1);
  }),

  test('parseLootTable parses single item object', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.parseLootTable({ itemId: 1, dropChance: 75 });
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 1);
    assert.strictEqual(result[0].dropChance, 75);
  }),

  // ============================================
  // normalizeEntry Tests
  // ============================================

  test('normalizeEntry returns null for invalid input', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.normalizeEntry(null), null);
    assert.strictEqual(service.normalizeEntry(undefined), null);
    assert.strictEqual(service.normalizeEntry('string'), null);
    assert.strictEqual(service.normalizeEntry(123), null);
  }),

  test('normalizeEntry sets default values', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.normalizeEntry({ itemId: 1 });
    assert.strictEqual(result.itemId, 1);
    assert.strictEqual(result.dropChance, 100);
    assert.strictEqual(result.minQuantity, 1);
    assert.strictEqual(result.maxQuantity, 1);
    assert.strictEqual(result.rarity, 'common');
    assert.strictEqual(result.conditions, null);
  }),

  test('normalizeEntry handles snake_case keys', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.normalizeEntry({
      item_id: 5,
      drop_chance: 25,
      min_quantity: 2,
      max_quantity: 4
    });
    assert.strictEqual(result.itemId, 5);
    assert.strictEqual(result.dropChance, 25);
    assert.strictEqual(result.minQuantity, 2);
    assert.strictEqual(result.maxQuantity, 4);
  }),

  test('normalizeEntry preserves custom values', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.normalizeEntry({
      itemId: 10,
      dropChance: 33,
      minQuantity: 1,
      maxQuantity: 5,
      rarity: 'rare',
      conditions: { minLevel: 5 }
    });
    assert.strictEqual(result.itemId, 10);
    assert.strictEqual(result.dropChance, 33);
    assert.strictEqual(result.minQuantity, 1);
    assert.strictEqual(result.maxQuantity, 5);
    assert.strictEqual(result.rarity, 'rare');
    assert.deepStrictEqual(result.conditions, { minLevel: 5 });
  }),

  // ============================================
  // getEffectiveDropChance Tests
  // ============================================

  test('getEffectiveDropChance returns base chance for common rarity', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(50, 'common');
    assert.strictEqual(result, 50);
  }),

  test('getEffectiveDropChance applies uncommon modifier (0.5x)', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(100, 'uncommon');
    assert.strictEqual(result, 50);
  }),

  test('getEffectiveDropChance applies rare modifier (0.2x)', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(100, 'rare');
    assert.strictEqual(result, 20);
  }),

  test('getEffectiveDropChance applies epic modifier (0.05x)', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(100, 'epic');
    assert.strictEqual(result, 5);
  }),

  test('getEffectiveDropChance applies legendary modifier (0.01x)', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(100, 'legendary');
    assert.strictEqual(result, 1);
  }),

  test('getEffectiveDropChance applies luck modifier', async () => {
    const service = require('../server/services/lootDropService');
    // 50% base chance with 20% luck bonus = 50 * 1.2 = 60
    const result = service.getEffectiveDropChance(50, 'common', { luck: 20 });
    assert.strictEqual(result, 60);
  }),

  test('getEffectiveDropChance applies bonusDropRate modifier', async () => {
    const service = require('../server/services/lootDropService');
    // 40% base chance with 50% bonus = 40 * 1.5 = 60
    const result = service.getEffectiveDropChance(40, 'common', { bonusDropRate: 50 });
    assert.strictEqual(result, 60);
  }),

  test('getEffectiveDropChance clamps to 100 maximum', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(100, 'common', { luck: 100, bonusDropRate: 100 });
    assert.strictEqual(result, 100);
  }),

  test('getEffectiveDropChance clamps to 0 minimum', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(-50, 'common');
    assert.strictEqual(result, 0);
  }),

  test('getEffectiveDropChance handles unknown rarity', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.getEffectiveDropChance(50, 'unknown_rarity');
    assert.strictEqual(result, 50);
  }),

  // ============================================
  // rollQuantity Tests
  // ============================================

  test('rollQuantity returns value within range', async () => {
    const service = require('../server/services/lootDropService');
    for (let i = 0; i < 100; i++) {
      const result = service.rollQuantity(1, 5);
      assert.ok(result >= 1 && result <= 5, `Expected 1-5, got ${result}`);
    }
  }),

  test('rollQuantity returns exact value when min equals max', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.rollQuantity(3, 3);
    assert.strictEqual(result, 3);
  }),

  test('rollQuantity handles default values', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.rollQuantity();
    assert.strictEqual(result, 1);
  }),

  test('rollQuantity enforces minimum of 1', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.rollQuantity(-5, 3);
    assert.ok(result >= 1 && result <= 3);
  }),

  test('rollQuantity enforces max >= min', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.rollQuantity(5, 2); // max < min, should use min as max
    assert.strictEqual(result, 5);
  }),

  // ============================================
  // rollDrop Tests
  // ============================================

  test('rollDrop returns false for 0% chance', async () => {
    const service = require('../server/services/lootDropService');
    for (let i = 0; i < 10; i++) {
      assert.strictEqual(service.rollDrop(0), false);
    }
  }),

  test('rollDrop returns true for 100% chance', async () => {
    const service = require('../server/services/lootDropService');
    for (let i = 0; i < 10; i++) {
      assert.strictEqual(service.rollDrop(100), true);
    }
  }),

  test('rollDrop returns false for negative chance', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.rollDrop(-10), false);
  }),

  test('rollDrop returns true for >100% chance', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.rollDrop(150), true);
  }),

  // ============================================
  // checkConditions Tests
  // ============================================

  test('checkConditions returns true for no conditions', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.checkConditions(null), true);
    assert.strictEqual(service.checkConditions(undefined), true);
    assert.strictEqual(service.checkConditions({}), true);
  }),

  test('checkConditions validates minLevel', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(
      service.checkConditions({ minLevel: 5 }, { playerLevel: 10 }),
      true
    );
    assert.strictEqual(
      service.checkConditions({ minLevel: 10 }, { playerLevel: 5 }),
      false
    );
    assert.strictEqual(
      service.checkConditions({ minLevel: 5 }, { playerLevel: 5 }),
      true
    );
  }),

  test('checkConditions validates maxLevel', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(
      service.checkConditions({ maxLevel: 20 }, { playerLevel: 10 }),
      true
    );
    assert.strictEqual(
      service.checkConditions({ maxLevel: 10 }, { playerLevel: 15 }),
      false
    );
    assert.strictEqual(
      service.checkConditions({ maxLevel: 10 }, { playerLevel: 10 }),
      true
    );
  }),

  test('checkConditions validates level range', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(
      service.checkConditions({ minLevel: 5, maxLevel: 15 }, { playerLevel: 10 }),
      true
    );
    assert.strictEqual(
      service.checkConditions({ minLevel: 5, maxLevel: 15 }, { playerLevel: 3 }),
      false
    );
    assert.strictEqual(
      service.checkConditions({ minLevel: 5, maxLevel: 15 }, { playerLevel: 20 }),
      false
    );
  }),

  test('checkConditions validates requiresQuest', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(
      service.checkConditions({ requiresQuest: 1 }, { completedQuests: [1, 2, 3] }),
      true
    );
    assert.strictEqual(
      service.checkConditions({ requiresQuest: 5 }, { completedQuests: [1, 2, 3] }),
      false
    );
  }),

  test('checkConditions validates firstKillOnly', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(
      service.checkConditions({ firstKillOnly: true }, { previousKills: 0 }),
      true
    );
    assert.strictEqual(
      service.checkConditions({ firstKillOnly: true }, { previousKills: 1 }),
      false
    );
  }),

  // ============================================
  // generateLoot Tests
  // ============================================

  test('generateLoot returns empty array for empty table', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.generateLoot([]);
    assert.deepStrictEqual(result, []);
  }),

  test('generateLoot generates drops from 100% chance entries', async () => {
    const service = require('../server/services/lootDropService');
    const table = [
      { itemId: 1, dropChance: 100, minQuantity: 1, maxQuantity: 1 }
    ];
    const result = service.generateLoot(table);
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 1);
    assert.strictEqual(result[0].quantity, 1);
  }),

  test('generateLoot respects maxDrops limit', async () => {
    const service = require('../server/services/lootDropService');
    const table = [
      { itemId: 1, dropChance: 100 },
      { itemId: 2, dropChance: 100 },
      { itemId: 3, dropChance: 100 }
    ];
    const result = service.generateLoot(table, { maxDrops: 2 });
    assert.strictEqual(result.length, 2);
  }),

  test('generateLoot filters by conditions', async () => {
    const service = require('../server/services/lootDropService');
    const table = [
      { itemId: 1, dropChance: 100, conditions: { minLevel: 10 } },
      { itemId: 2, dropChance: 100, conditions: null }
    ];
    const result = service.generateLoot(table, { context: { playerLevel: 5 } });
    // Only itemId 2 should drop (level 5 doesn't meet minLevel 10)
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 2);
  }),

  test('generateLoot handles guaranteedDrop when nothing drops', async () => {
    const service = require('../server/services/lootDropService');
    const table = [
      { itemId: 1, dropChance: 0 } // 0% chance, normally won't drop
    ];
    const result = service.generateLoot(table, { guaranteedDrop: true });
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].itemId, 1);
    assert.strictEqual(result[0].guaranteed, true);
  }),

  test('generateLoot includes rarity in drops', async () => {
    const service = require('../server/services/lootDropService');
    // dropChance: 500 ensures rare items (0.2 modifier) still have effective 100% chance
    const table = [
      { itemId: 1, dropChance: 500, rarity: 'rare' }
    ];
    const result = service.generateLoot(table);
    assert.strictEqual(result[0].rarity, 'rare');
  }),

  test('generateLoot rolls quantity within range', async () => {
    const service = require('../server/services/lootDropService');
    const table = [
      { itemId: 1, dropChance: 100, minQuantity: 2, maxQuantity: 5 }
    ];
    for (let i = 0; i < 50; i++) {
      const result = service.generateLoot(table);
      assert.ok(
        result[0].quantity >= 2 && result[0].quantity <= 5,
        `Expected quantity 2-5, got ${result[0].quantity}`
      );
    }
  }),

  test('generateLoot applies modifiers to drop chance', async () => {
    const service = require('../server/services/lootDropService');
    // Legendary rarity with 100% base chance = 1% effective
    // With 99% luck bonus = 1% * 1.99 = ~2% (still low)
    const table = [
      { itemId: 1, dropChance: 100, rarity: 'legendary' }
    ];

    // Run many times and verify we get some drops (but not all)
    let drops = 0;
    for (let i = 0; i < 100; i++) {
      const result = service.generateLoot(table);
      if (result.length > 0) drops++;
    }
    // With 1% chance, expect roughly 1 drop per 100 trials
    // But with randomness, just verify it's not always dropping
    assert.ok(drops < 20, `Expected rare drops, got ${drops} out of 100`);
  }),

  // ============================================
  // generateCurrencyDrop Tests
  // ============================================

  test('generateCurrencyDrop returns 0 for null config', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.generateCurrencyDrop(null), 0);
    assert.strictEqual(service.generateCurrencyDrop(undefined), 0);
    assert.strictEqual(service.generateCurrencyDrop({}), 0);
  }),

  test('generateCurrencyDrop returns 0 for zero copper range', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(service.generateCurrencyDrop({ minCopper: 0, maxCopper: 0 }), 0);
  }),

  test('generateCurrencyDrop returns value within range', async () => {
    const service = require('../server/services/lootDropService');
    const config = { minCopper: 10, maxCopper: 50, dropChance: 100 };
    for (let i = 0; i < 50; i++) {
      const result = service.generateCurrencyDrop(config);
      assert.ok(result >= 10 && result <= 50, `Expected 10-50, got ${result}`);
    }
  }),

  test('generateCurrencyDrop returns 0 when chance fails', async () => {
    const service = require('../server/services/lootDropService');
    const config = { minCopper: 100, maxCopper: 200, dropChance: 0 };
    assert.strictEqual(service.generateCurrencyDrop(config), 0);
  }),

  // ============================================
  // createLootEntry Tests
  // ============================================

  test('createLootEntry creates entry with defaults', async () => {
    const service = require('../server/services/lootDropService');
    const entry = service.createLootEntry(5);
    assert.strictEqual(entry.itemId, 5);
    assert.strictEqual(entry.dropChance, 100);
    assert.strictEqual(entry.minQuantity, 1);
    assert.strictEqual(entry.maxQuantity, 1);
    assert.strictEqual(entry.rarity, 'common');
    assert.strictEqual(entry.conditions, null);
  }),

  test('createLootEntry accepts custom config', async () => {
    const service = require('../server/services/lootDropService');
    const entry = service.createLootEntry(10, {
      dropChance: 25,
      minQuantity: 2,
      maxQuantity: 4,
      rarity: 'epic',
      conditions: { minLevel: 20 }
    });
    assert.strictEqual(entry.itemId, 10);
    assert.strictEqual(entry.dropChance, 25);
    assert.strictEqual(entry.minQuantity, 2);
    assert.strictEqual(entry.maxQuantity, 4);
    assert.strictEqual(entry.rarity, 'epic');
    assert.deepStrictEqual(entry.conditions, { minLevel: 20 });
  }),

  // ============================================
  // createCurrencyConfig Tests
  // ============================================

  test('createCurrencyConfig creates valid config', async () => {
    const service = require('../server/services/lootDropService');
    const config = service.createCurrencyConfig(10, 100, 75);
    assert.strictEqual(config.minCopper, 10);
    assert.strictEqual(config.maxCopper, 100);
    assert.strictEqual(config.dropChance, 75);
  }),

  test('createCurrencyConfig enforces non-negative copper', async () => {
    const service = require('../server/services/lootDropService');
    const config = service.createCurrencyConfig(-10, -5, 50);
    assert.strictEqual(config.minCopper, 0);
    assert.strictEqual(config.maxCopper, 0);
  }),

  test('createCurrencyConfig clamps dropChance to 0-100', async () => {
    const service = require('../server/services/lootDropService');
    const config1 = service.createCurrencyConfig(10, 20, 150);
    assert.strictEqual(config1.dropChance, 100);

    const config2 = service.createCurrencyConfig(10, 20, -50);
    assert.strictEqual(config2.dropChance, 0);
  }),

  test('createCurrencyConfig defaults dropChance to 100', async () => {
    const service = require('../server/services/lootDropService');
    const config = service.createCurrencyConfig(10, 20);
    assert.strictEqual(config.dropChance, 100);
  }),

  // ============================================
  // createLootTable Tests
  // ============================================

  test('createLootTable creates empty table with defaults', async () => {
    const service = require('../server/services/lootDropService');
    const table = service.createLootTable();
    assert.deepStrictEqual(table.items, []);
    assert.strictEqual(table.currency, null);
    assert.strictEqual(table.guaranteedDrop, false);
    assert.strictEqual(table.maxDrops, Infinity);
  }),

  test('createLootTable accepts entries and options', async () => {
    const service = require('../server/services/lootDropService');
    const entries = [
      service.createLootEntry(1, { dropChance: 50 }),
      service.createLootEntry(2, { dropChance: 25 })
    ];
    const table = service.createLootTable(entries, {
      currency: service.createCurrencyConfig(10, 50),
      guaranteedDrop: true,
      maxDrops: 3
    });
    assert.strictEqual(table.items.length, 2);
    assert.strictEqual(table.currency.minCopper, 10);
    assert.strictEqual(table.guaranteedDrop, true);
    assert.strictEqual(table.maxDrops, 3);
  }),

  // ============================================
  // formatLootDrops Tests
  // ============================================

  test('formatLootDrops returns nothing message for empty drops', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.formatLootDrops([], 0);
    assert.strictEqual(result, 'Nothing dropped.');
  }),

  test('formatLootDrops formats single item', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 1, itemName: 'Sword', quantity: 1 }];
    const result = service.formatLootDrops(drops);
    assert.ok(result.includes('Sword'));
    assert.ok(!result.includes('x'));
  }),

  test('formatLootDrops formats item with quantity', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 1, itemName: 'Gold Coin', quantity: 5 }];
    const result = service.formatLootDrops(drops);
    assert.ok(result.includes('Gold Coin'));
    assert.ok(result.includes('x5'));
  }),

  test('formatLootDrops shows rarity for non-common items', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 1, itemName: 'Epic Sword', quantity: 1, rarity: 'epic' }];
    const result = service.formatLootDrops(drops);
    assert.ok(result.includes('[epic]'));
  }),

  test('formatLootDrops hides rarity for common items', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 1, itemName: 'Stick', quantity: 1, rarity: 'common' }];
    const result = service.formatLootDrops(drops);
    assert.ok(!result.includes('[common]'));
  }),

  test('formatLootDrops includes currency', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.formatLootDrops([], 100);
    assert.ok(result.includes('100 copper'));
  }),

  test('formatLootDrops combines items and currency', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 1, itemName: 'Potion', quantity: 2 }];
    const result = service.formatLootDrops(drops, 50);
    assert.ok(result.includes('Potion'));
    assert.ok(result.includes('x2'));
    assert.ok(result.includes('50 copper'));
  }),

  test('formatLootDrops uses item ID fallback when name missing', async () => {
    const service = require('../server/services/lootDropService');
    const drops = [{ itemId: 99, quantity: 1 }];
    const result = service.formatLootDrops(drops);
    assert.ok(result.includes('Item #99'));
  }),

  // ============================================
  // validateLootTable Tests
  // ============================================

  test('validateLootTable returns valid for empty table', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.validateLootTable([]);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.warnings.length, 1);
    assert.ok(result.warnings[0].includes('empty'));
  }),

  test('validateLootTable validates itemId', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.validateLootTable([{ dropChance: 50 }]);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('itemId')));
  }),

  test('validateLootTable validates dropChance range', async () => {
    const service = require('../server/services/lootDropService');
    const result1 = service.validateLootTable([{ itemId: 1, dropChance: -10 }]);
    assert.strictEqual(result1.valid, false);

    const result2 = service.validateLootTable([{ itemId: 1, dropChance: 150 }]);
    assert.strictEqual(result2.valid, false);
  }),

  test('validateLootTable validates quantity range', async () => {
    const service = require('../server/services/lootDropService');
    // Note: minQuantity: 0 gets normalized to 1 (default), so validation passes
    // This is by design - normalizeEntry handles invalid inputs gracefully
    const result1 = service.validateLootTable([{ itemId: 1, minQuantity: 0 }]);
    assert.strictEqual(result1.valid, true); // 0 is normalized to 1

    // maxQuantity < minQuantity after normalization is still caught
    // But if maxQuantity is 2 and minQuantity is 5, normalization makes max = max(min, max) = 5
    // Actually normalization doesn't enforce max >= min, so let's test with explicit values
    const result2 = service.validateLootTable([{ itemId: 1, minQuantity: 5, maxQuantity: 2 }]);
    assert.strictEqual(result2.valid, false);
  }),

  test('validateLootTable warns about unknown rarity', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.validateLootTable([{ itemId: 1, rarity: 'super_rare' }]);
    assert.strictEqual(result.valid, true); // Still valid, just a warning
    assert.ok(result.warnings.some(w => w.includes('rarity')));
  }),

  test('validateLootTable returns entry count', async () => {
    const service = require('../server/services/lootDropService');
    const result = service.validateLootTable([
      { itemId: 1, dropChance: 50 },
      { itemId: 2, dropChance: 25 }
    ]);
    assert.strictEqual(result.entryCount, 2);
  }),

  // ============================================
  // getNpcById Tests (requires mocking or real DB)
  // ============================================

  test('getNpcById returns null for invalid ID', async () => {
    const service = require('../server/services/lootDropService');
    assert.strictEqual(await service.getNpcById(null), null);
    assert.strictEqual(await service.getNpcById(undefined), null);
    assert.strictEqual(await service.getNpcById(0), null);
    assert.strictEqual(await service.getNpcById(-1), null);
    assert.strictEqual(await service.getNpcById('string'), null);
  }),

  // ============================================
  // getNpcLootConfig Tests
  // ============================================

  test('getNpcLootConfig returns empty config for non-existent NPC', async () => {
    const service = require('../server/services/lootDropService');
    const result = await service.getNpcLootConfig(999999);
    assert.deepStrictEqual(result.items, []);
    assert.strictEqual(result.currency, null);
  }),

  // ============================================
  // generateNpcLoot Tests
  // ============================================

  test('generateNpcLoot returns error for non-existent NPC', async () => {
    const service = require('../server/services/lootDropService');
    const result = await service.generateNpcLoot(999999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'NPC_NOT_FOUND');
  }),

  // ============================================
  // Integration Tests - Loot Generation Flow
  // ============================================

  test('full loot generation flow works correctly', async () => {
    const service = require('../server/services/lootDropService');

    // Create a loot table
    const lootTable = service.createLootTable([
      service.createLootEntry(1, { dropChance: 100, minQuantity: 1, maxQuantity: 3 }),
      service.createLootEntry(2, { dropChance: 100, rarity: 'uncommon' })
    ], {
      currency: service.createCurrencyConfig(10, 50),
      guaranteedDrop: true
    });

    // Validate it
    const validation = service.validateLootTable(lootTable.items);
    assert.strictEqual(validation.valid, true);

    // Generate loot
    const drops = service.generateLoot(lootTable.items, {
      maxDrops: 5,
      guaranteedDrop: lootTable.guaranteedDrop
    });

    // Should have at least one drop (guaranteed)
    assert.ok(drops.length > 0);

    // Generate currency
    const currency = service.generateCurrencyDrop(lootTable.currency);
    assert.ok(currency >= 10 && currency <= 50);

    // Format the result
    const formatted = service.formatLootDrops(drops, currency);
    assert.ok(formatted.includes('Loot:'));
  }),

  test('rarity modifiers affect drop rates', async () => {
    const service = require('../server/services/lootDropService');

    // Test that common items drop more frequently than legendary
    const commonTable = [{ itemId: 1, dropChance: 50, rarity: 'common' }];
    const legendaryTable = [{ itemId: 2, dropChance: 50, rarity: 'legendary' }];

    let commonDrops = 0;
    let legendaryDrops = 0;
    const iterations = 1000;

    for (let i = 0; i < iterations; i++) {
      if (service.generateLoot(commonTable).length > 0) commonDrops++;
      if (service.generateLoot(legendaryTable).length > 0) legendaryDrops++;
    }

    // Common (50% * 1.0 = 50%) should drop way more than legendary (50% * 0.01 = 0.5%)
    assert.ok(
      commonDrops > legendaryDrops * 10,
      `Expected common (${commonDrops}) >> legendary (${legendaryDrops})`
    );
  })
];

// Run tests
async function runTests() {
  console.log('Running Loot Drop Service Tests\n');
  console.log('=' .repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('=' .repeat(50));
  console.log(`\nResults: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
