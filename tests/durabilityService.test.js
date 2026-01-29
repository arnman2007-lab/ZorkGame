/**
 * Tests for Durability Service
 * Tests for item decay and durability management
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

  test('durabilityService exports DURABILITY_THRESHOLDS constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.DURABILITY_THRESHOLDS, 'object');
    assert.strictEqual(service.DURABILITY_THRESHOLDS.PERFECT, 100);
    assert.strictEqual(service.DURABILITY_THRESHOLDS.GOOD, 75);
    assert.strictEqual(service.DURABILITY_THRESHOLDS.FAIR, 50);
    assert.strictEqual(service.DURABILITY_THRESHOLDS.POOR, 25);
    assert.strictEqual(service.DURABILITY_THRESHOLDS.BROKEN, 0);
  }),

  test('durabilityService exports CONDITION_NAMES constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.CONDITION_NAMES, 'object');
    assert.strictEqual(service.CONDITION_NAMES.perfect, 'Perfect');
    assert.strictEqual(service.CONDITION_NAMES.good, 'Good');
    assert.strictEqual(service.CONDITION_NAMES.fair, 'Fair');
    assert.strictEqual(service.CONDITION_NAMES.poor, 'Poor');
    assert.strictEqual(service.CONDITION_NAMES.broken, 'Broken');
  }),

  test('durabilityService exports DEFAULT_MAX_DURABILITY constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.DEFAULT_MAX_DURABILITY, 100);
  }),

  test('durabilityService exports DEFAULT_DURABILITY_LOSS_RATE constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.DEFAULT_DURABILITY_LOSS_RATE, 1.0);
  }),

  test('durabilityService exports DURABLE_ITEM_TYPES constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(Array.isArray(service.DURABLE_ITEM_TYPES), true);
    assert.strictEqual(service.DURABLE_ITEM_TYPES.includes('weapon'), true);
    assert.strictEqual(service.DURABLE_ITEM_TYPES.includes('sword'), true);
    assert.strictEqual(service.DURABLE_ITEM_TYPES.includes('armor'), true);
    assert.strictEqual(service.DURABLE_ITEM_TYPES.includes('helmet'), true);
    assert.strictEqual(service.DURABLE_ITEM_TYPES.includes('shield'), true);
  }),

  test('durabilityService exports DURABILITY_TRIGGERS constant', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.DURABILITY_TRIGGERS, 'object');
    assert.strictEqual(service.DURABILITY_TRIGGERS.COMBAT_ATTACK, 'combat_attack');
    assert.strictEqual(service.DURABILITY_TRIGGERS.COMBAT_DEFEND, 'combat_defend');
    assert.strictEqual(service.DURABILITY_TRIGGERS.COMBAT_BLOCK, 'combat_block');
    assert.strictEqual(service.DURABILITY_TRIGGERS.ITEM_USE, 'item_use');
    assert.strictEqual(service.DURABILITY_TRIGGERS.TIME_DECAY, 'time_decay');
  }),

  test('durabilityService exports all required functions', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.canHaveDurability, 'function');
    assert.strictEqual(typeof service.calculateDurabilityPercent, 'function');
    assert.strictEqual(typeof service.getCondition, 'function');
    assert.strictEqual(typeof service.getConditionDisplayName, 'function');
    assert.strictEqual(typeof service.isBroken, 'function');
    assert.strictEqual(typeof service.calculateDurabilityLoss, 'function');
    assert.strictEqual(typeof service.parseItemWithDurability, 'function');
    assert.strictEqual(typeof service.getItemDurability, 'function');
    assert.strictEqual(typeof service.getEquippedItemsDurability, 'function');
    assert.strictEqual(typeof service.getItemsNeedingRepair, 'function');
    assert.strictEqual(typeof service.initializeDurability, 'function');
    assert.strictEqual(typeof service.reduceDurability, 'function');
    assert.strictEqual(typeof service.reduceCombatAttackDurability, 'function');
    assert.strictEqual(typeof service.reduceCombatDefendDurability, 'function');
    assert.strictEqual(typeof service.reduceCombatBlockDurability, 'function');
    assert.strictEqual(typeof service.repairItem, 'function');
    assert.strictEqual(typeof service.repairItemPartial, 'function');
    assert.strictEqual(typeof service.repairAllEquipped, 'function');
    assert.strictEqual(typeof service.formatDurability, 'function');
    assert.strictEqual(typeof service.formatDurabilityBar, 'function');
  }),

  // ============================================
  // canHaveDurability Tests
  // ============================================

  test('canHaveDurability returns true for weapon type', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('weapon'), true);
  }),

  test('canHaveDurability returns true for sword type', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('sword'), true);
  }),

  test('canHaveDurability returns true for armor type', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('armor'), true);
  }),

  test('canHaveDurability returns true for helmet type', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('helmet'), true);
  }),

  test('canHaveDurability returns true for shield type', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('shield'), true);
  }),

  test('canHaveDurability returns true for accessories', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('ring'), true);
    assert.strictEqual(service.canHaveDurability('necklace'), true);
    assert.strictEqual(service.canHaveDurability('amulet'), true);
  }),

  test('canHaveDurability returns false for consumables', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('potion'), false);
    assert.strictEqual(service.canHaveDurability('scroll'), false);
    assert.strictEqual(service.canHaveDurability('food'), false);
  }),

  test('canHaveDurability is case insensitive', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability('SWORD'), true);
    assert.strictEqual(service.canHaveDurability('Armor'), true);
    assert.strictEqual(service.canHaveDurability('HELMET'), true);
  }),

  test('canHaveDurability returns false for null', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability(null), false);
  }),

  test('canHaveDurability returns false for undefined', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability(undefined), false);
  }),

  test('canHaveDurability returns false for non-string', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.canHaveDurability(123), false);
    assert.strictEqual(service.canHaveDurability({}), false);
  }),

  // ============================================
  // calculateDurabilityPercent Tests
  // ============================================

  test('calculateDurabilityPercent returns 100 for full durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(100, 100), 100);
  }),

  test('calculateDurabilityPercent returns 50 for half durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(50, 100), 50);
  }),

  test('calculateDurabilityPercent returns 0 for zero durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(0, 100), 0);
  }),

  test('calculateDurabilityPercent returns 25 for quarter durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(25, 100), 25);
  }),

  test('calculateDurabilityPercent rounds to nearest integer', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(33, 100), 33);
    assert.strictEqual(service.calculateDurabilityPercent(67, 100), 67);
  }),

  test('calculateDurabilityPercent returns 100 for null max (indestructible)', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(50, null), 100);
    assert.strictEqual(service.calculateDurabilityPercent(50, 0), 100);
  }),

  test('calculateDurabilityPercent returns 100 for null current (new item)', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(null, 100), 100);
    assert.strictEqual(service.calculateDurabilityPercent(undefined, 100), 100);
  }),

  test('calculateDurabilityPercent handles non-100 max values', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(50, 200), 25);
    assert.strictEqual(service.calculateDurabilityPercent(30, 50), 60);
  }),

  // ============================================
  // getCondition Tests
  // ============================================

  test('getCondition returns perfect for 100%', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getCondition(100), 'perfect');
  }),

  test('getCondition returns good for 75-99%', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getCondition(99), 'good');
    assert.strictEqual(service.getCondition(75), 'good');
  }),

  test('getCondition returns fair for 50-74%', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getCondition(74), 'fair');
    assert.strictEqual(service.getCondition(50), 'fair');
  }),

  test('getCondition returns poor for 25-49%', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getCondition(49), 'poor');
    assert.strictEqual(service.getCondition(25), 'poor');
  }),

  test('getCondition returns broken for 0-24%', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getCondition(24), 'broken');
    assert.strictEqual(service.getCondition(1), 'broken');
    assert.strictEqual(service.getCondition(0), 'broken');
  }),

  // ============================================
  // getConditionDisplayName Tests
  // ============================================

  test('getConditionDisplayName returns correct display names', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getConditionDisplayName('perfect'), 'Perfect');
    assert.strictEqual(service.getConditionDisplayName('good'), 'Good');
    assert.strictEqual(service.getConditionDisplayName('fair'), 'Fair');
    assert.strictEqual(service.getConditionDisplayName('poor'), 'Poor');
    assert.strictEqual(service.getConditionDisplayName('broken'), 'Broken');
  }),

  test('getConditionDisplayName returns Unknown for invalid condition', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.getConditionDisplayName('invalid'), 'Unknown');
    assert.strictEqual(service.getConditionDisplayName(null), 'Unknown');
  }),

  // ============================================
  // isBroken Tests
  // ============================================

  test('isBroken returns true for 0 durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.isBroken(0, 100), true);
  }),

  test('isBroken returns true for negative durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.isBroken(-1, 100), true);
  }),

  test('isBroken returns false for positive durability', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.isBroken(1, 100), false);
    assert.strictEqual(service.isBroken(50, 100), false);
    assert.strictEqual(service.isBroken(100, 100), false);
  }),

  test('isBroken returns false for indestructible items (null max)', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.isBroken(0, null), false);
    assert.strictEqual(service.isBroken(0, 0), false);
  }),

  // ============================================
  // calculateDurabilityLoss Tests
  // ============================================

  test('calculateDurabilityLoss returns base loss with default rate', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityLoss(5), 5);
    assert.strictEqual(service.calculateDurabilityLoss(10), 10);
  }),

  test('calculateDurabilityLoss applies loss rate multiplier', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityLoss(10, 0.5), 5);
    assert.strictEqual(service.calculateDurabilityLoss(10, 2.0), 20);
  }),

  test('calculateDurabilityLoss rounds up fractional loss', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityLoss(3, 0.5), 2); // 1.5 rounds up to 2
    assert.strictEqual(service.calculateDurabilityLoss(1, 0.5), 1); // 0.5 rounds up to 1
  }),

  // ============================================
  // parseItemWithDurability Tests
  // ============================================

  test('parseItemWithDurability returns null for null input', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.parseItemWithDurability(null), null);
  }),

  test('parseItemWithDurability parses item with full durability', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 1,
      item_id: 10,
      name: 'Iron Sword',
      type: 'sword',
      quantity: 1,
      equipped: true,
      equipment_slot: 'main_hand',
      current_durability: 100,
      durability_initialized: true,
      max_durability: 100,
      durability_loss_rate: 1.0
    };

    const result = service.parseItemWithDurability(item);

    assert.strictEqual(result.inventoryId, 1);
    assert.strictEqual(result.itemId, 10);
    assert.strictEqual(result.name, 'Iron Sword');
    assert.strictEqual(result.durability.current, 100);
    assert.strictEqual(result.durability.max, 100);
    assert.strictEqual(result.durability.percent, 100);
    assert.strictEqual(result.durability.condition, 'perfect');
    assert.strictEqual(result.durability.isIndestructible, false);
    assert.strictEqual(result.durability.isBroken, false);
  }),

  test('parseItemWithDurability parses item with partial durability', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 2,
      item_id: 10,
      name: 'Worn Sword',
      type: 'sword',
      current_durability: 30,
      durability_initialized: true,
      max_durability: 100,
      durability_loss_rate: 1.5
    };

    const result = service.parseItemWithDurability(item);

    assert.strictEqual(result.durability.current, 30);
    assert.strictEqual(result.durability.percent, 30);
    assert.strictEqual(result.durability.condition, 'poor');
    assert.strictEqual(result.durability.conditionName, 'Poor');
    assert.strictEqual(result.durability.durabilityLossRate, 1.5);
  }),

  test('parseItemWithDurability parses indestructible item', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 3,
      item_id: 20,
      name: 'Legendary Blade',
      type: 'sword',
      current_durability: null,
      durability_initialized: false,
      max_durability: null,
      durability_loss_rate: null
    };

    const result = service.parseItemWithDurability(item);

    assert.strictEqual(result.durability.isIndestructible, true);
    assert.strictEqual(result.durability.percent, 100);
    assert.strictEqual(result.durability.isBroken, false);
  }),

  test('parseItemWithDurability handles uninitialized durability', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 4,
      item_id: 10,
      name: 'New Sword',
      type: 'sword',
      current_durability: null,
      durability_initialized: false,
      max_durability: 100,
      durability_loss_rate: 1.0
    };

    const result = service.parseItemWithDurability(item);

    // Uninitialized items should show max durability
    assert.strictEqual(result.durability.current, 100);
    assert.strictEqual(result.durability.percent, 100);
    assert.strictEqual(result.durability.condition, 'perfect');
  }),

  test('parseItemWithDurability parses broken item', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 5,
      item_id: 10,
      name: 'Broken Sword',
      type: 'sword',
      current_durability: 0,
      durability_initialized: true,
      max_durability: 100,
      durability_loss_rate: 1.0
    };

    const result = service.parseItemWithDurability(item);

    assert.strictEqual(result.durability.current, 0);
    assert.strictEqual(result.durability.percent, 0);
    assert.strictEqual(result.durability.condition, 'broken');
    assert.strictEqual(result.durability.isBroken, true);
  }),

  // ============================================
  // formatDurability Tests
  // ============================================

  test('formatDurability formats full durability', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurability(100, 100);
    assert.strictEqual(result, '100/100 (Perfect)');
  }),

  test('formatDurability formats partial durability', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurability(50, 100);
    assert.strictEqual(result, '50/100 (Fair)');
  }),

  test('formatDurability formats zero durability', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurability(0, 100);
    assert.strictEqual(result, '0/100 (Broken)');
  }),

  test('formatDurability formats indestructible items', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.formatDurability(50, null), 'Indestructible');
    assert.strictEqual(service.formatDurability(50, undefined), 'Indestructible');
  }),

  // ============================================
  // formatDurabilityBar Tests
  // ============================================

  test('formatDurabilityBar formats full durability bar', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurabilityBar(100, 100);
    assert.strictEqual(result, '[██████████] 100%');
  }),

  test('formatDurabilityBar formats empty durability bar', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurabilityBar(0, 100);
    assert.strictEqual(result, '[░░░░░░░░░░] 0%');
  }),

  test('formatDurabilityBar formats half durability bar', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurabilityBar(50, 100);
    assert.strictEqual(result, '[█████░░░░░] 50%');
  }),

  test('formatDurabilityBar respects custom length', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurabilityBar(50, 100, 20);
    assert.strictEqual(result, '[██████████░░░░░░░░░░] 50%');
  }),

  test('formatDurabilityBar formats indestructible items', async () => {
    const service = require('../server/services/durabilityService');
    const result = service.formatDurabilityBar(50, null);
    assert.strictEqual(result, '[INDESTRUCTIBLE]');
  }),

  // ============================================
  // Database-dependent functions - Unit tests only
  // These tests verify the function exists and basic validation
  // Full integration tests would require database connection
  // ============================================

  test('getItemDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.getItemDurability, 'function');
  }),

  test('getEquippedItemsDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.getEquippedItemsDurability, 'function');
  }),

  test('getItemsNeedingRepair function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.getItemsNeedingRepair, 'function');
  }),

  test('initializeDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.initializeDurability, 'function');
  }),

  test('reduceDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.reduceDurability, 'function');
  }),

  test('reduceCombatAttackDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.reduceCombatAttackDurability, 'function');
  }),

  test('reduceCombatDefendDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.reduceCombatDefendDurability, 'function');
  }),

  test('reduceCombatBlockDurability function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.reduceCombatBlockDurability, 'function');
  }),

  test('repairItem function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.repairItem, 'function');
  }),

  test('repairItemPartial function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.repairItemPartial, 'function');
  }),

  test('repairAllEquipped function exists and is callable', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(typeof service.repairAllEquipped, 'function');
  }),

  // ============================================
  // Edge Case Tests
  // ============================================

  test('calculateDurabilityPercent handles large values', async () => {
    const service = require('../server/services/durabilityService');
    assert.strictEqual(service.calculateDurabilityPercent(5000, 10000), 50);
    assert.strictEqual(service.calculateDurabilityPercent(10000, 10000), 100);
  }),

  test('getCondition handles boundary values correctly', async () => {
    const service = require('../server/services/durabilityService');
    // Exact boundaries
    assert.strictEqual(service.getCondition(100), 'perfect');
    assert.strictEqual(service.getCondition(75), 'good');
    assert.strictEqual(service.getCondition(50), 'fair');
    assert.strictEqual(service.getCondition(25), 'poor');
    assert.strictEqual(service.getCondition(0), 'broken');
  }),

  test('DURABLE_ITEM_TYPES includes all equipment types', async () => {
    const service = require('../server/services/durabilityService');
    const types = service.DURABLE_ITEM_TYPES;

    // Weapons
    assert.strictEqual(types.includes('sword'), true);
    assert.strictEqual(types.includes('dagger'), true);
    assert.strictEqual(types.includes('axe'), true);
    assert.strictEqual(types.includes('mace'), true);
    assert.strictEqual(types.includes('staff'), true);
    assert.strictEqual(types.includes('wand'), true);
    assert.strictEqual(types.includes('bow'), true);

    // Armor
    assert.strictEqual(types.includes('helmet'), true);
    assert.strictEqual(types.includes('armor'), true);
    assert.strictEqual(types.includes('gloves'), true);
    assert.strictEqual(types.includes('boots'), true);
    assert.strictEqual(types.includes('pants'), true);

    // Accessories
    assert.strictEqual(types.includes('ring'), true);
    assert.strictEqual(types.includes('necklace'), true);
    assert.strictEqual(types.includes('cloak'), true);
    assert.strictEqual(types.includes('belt'), true);
  }),

  test('parseItemWithDurability uses default loss rate when not specified', async () => {
    const service = require('../server/services/durabilityService');
    const item = {
      inventory_id: 6,
      item_id: 10,
      name: 'Simple Sword',
      type: 'sword',
      current_durability: 50,
      durability_initialized: true,
      max_durability: 100,
      durability_loss_rate: null
    };

    const result = service.parseItemWithDurability(item);
    assert.strictEqual(result.durability.durabilityLossRate, 1.0);
  }),
];

// Run tests
async function runTests() {
  console.log('Running Durability Service Tests...\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests();
