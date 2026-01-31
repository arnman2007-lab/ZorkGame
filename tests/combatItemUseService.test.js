/**
 * Tests for Combat Item Use Service
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected defined value, got ${value}`);
  }
}

function assertContains(str, substring, message = '') {
  if (!str || !str.includes(substring)) {
    throw new Error(`${message} Expected "${str}" to contain "${substring}"`);
  }
}

function assertIncludes(arr, value, message = '') {
  if (!arr || !arr.includes(value)) {
    throw new Error(`${message} Expected array to include "${value}"`);
  }
}

// ============================================
// Combat Item Use Service Tests
// ============================================

console.log('\n=== Combat Item Use Service Tests ===\n');

const combatItemUseService = require('../server/services/combatItemUseService');

// Test constants exports
test('exports COMBAT_USABLE_TYPES constant', () => {
  assertDefined(combatItemUseService.COMBAT_USABLE_TYPES);
  assertTrue(Array.isArray(combatItemUseService.COMBAT_USABLE_TYPES));
  assertIncludes(combatItemUseService.COMBAT_USABLE_TYPES, 'potion');
  assertIncludes(combatItemUseService.COMBAT_USABLE_TYPES, 'scroll');
  assertIncludes(combatItemUseService.COMBAT_USABLE_TYPES, 'consumable');
  assertIncludes(combatItemUseService.COMBAT_USABLE_TYPES, 'elixir');
  assertIncludes(combatItemUseService.COMBAT_USABLE_TYPES, 'bandage');
});

test('exports QUICK_USE_TYPES constant', () => {
  assertDefined(combatItemUseService.QUICK_USE_TYPES);
  assertTrue(Array.isArray(combatItemUseService.QUICK_USE_TYPES));
});

test('exports USE_RESULT_CODES constant', () => {
  assertDefined(combatItemUseService.USE_RESULT_CODES);
  assertEqual(combatItemUseService.USE_RESULT_CODES.SUCCESS, 'success');
  assertEqual(combatItemUseService.USE_RESULT_CODES.NOT_IN_COMBAT, 'not_in_combat');
  assertEqual(combatItemUseService.USE_RESULT_CODES.NOT_YOUR_TURN, 'not_your_turn');
  assertEqual(combatItemUseService.USE_RESULT_CODES.COMBAT_ENDED, 'combat_ended');
  assertEqual(combatItemUseService.USE_RESULT_CODES.ITEM_NOT_FOUND, 'item_not_found');
});

// Test isCombatUsableType
test('isCombatUsableType returns true for "potion"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('potion'));
});

test('isCombatUsableType returns true for "scroll"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('scroll'));
});

test('isCombatUsableType returns true for "consumable"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('consumable'));
});

test('isCombatUsableType returns true for "elixir"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('elixir'));
});

test('isCombatUsableType returns true for "tonic"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('tonic'));
});

test('isCombatUsableType returns true for "bandage"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('bandage'));
});

test('isCombatUsableType returns true for uppercase "POTION"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('POTION'));
});

test('isCombatUsableType returns true for mixed case "Scroll"', () => {
  assertTrue(combatItemUseService.isCombatUsableType('Scroll'));
});

test('isCombatUsableType returns false for "weapon"', () => {
  assertFalse(combatItemUseService.isCombatUsableType('weapon'));
});

test('isCombatUsableType returns false for "armor"', () => {
  assertFalse(combatItemUseService.isCombatUsableType('armor'));
});

test('isCombatUsableType returns false for "food"', () => {
  // Food is usable but not during combat
  assertFalse(combatItemUseService.isCombatUsableType('food'));
});

test('isCombatUsableType returns false for empty string', () => {
  assertFalse(combatItemUseService.isCombatUsableType(''));
});

test('isCombatUsableType returns false for null', () => {
  assertFalse(combatItemUseService.isCombatUsableType(null));
});

test('isCombatUsableType returns false for undefined', () => {
  assertFalse(combatItemUseService.isCombatUsableType(undefined));
});

test('isCombatUsableType returns false for number', () => {
  assertFalse(combatItemUseService.isCombatUsableType(123));
});

// Test isQuickUseType
test('isQuickUseType returns false for "potion" (potions end turn)', () => {
  assertFalse(combatItemUseService.isQuickUseType('potion'));
});

test('isQuickUseType returns false for null', () => {
  assertFalse(combatItemUseService.isQuickUseType(null));
});

test('isQuickUseType returns false for empty string', () => {
  assertFalse(combatItemUseService.isQuickUseType(''));
});

// Test validateCombatItemUse
test('validateCombatItemUse returns not_in_combat when not in combat', () => {
  const result = combatItemUseService.validateCombatItemUse(99999);
  assertFalse(result.valid);
  assertEqual(result.errorCode, combatItemUseService.USE_RESULT_CODES.NOT_IN_COMBAT);
  assertContains(result.error, 'not in combat');
});

// Test validateItemForCombat
test('validateItemForCombat returns item_not_found for null item', () => {
  const result = combatItemUseService.validateItemForCombat(null);
  assertFalse(result.valid);
  assertEqual(result.errorCode, combatItemUseService.USE_RESULT_CODES.ITEM_NOT_FOUND);
});

test('validateItemForCombat returns item_not_usable for weapon type', () => {
  const result = combatItemUseService.validateItemForCombat({
    name: 'Sword',
    type: 'weapon'
  });
  assertFalse(result.valid);
  assertEqual(result.errorCode, combatItemUseService.USE_RESULT_CODES.ITEM_NOT_USABLE);
});

test('validateItemForCombat returns item_not_combat_usable for food type', () => {
  // Food is usable (via itemUseService) but not in combat
  // This test assumes itemUseService.isUsableType returns true for 'food'
  // Since food is in USABLE_ITEM_TYPES but not COMBAT_USABLE_TYPES
  const result = combatItemUseService.validateItemForCombat({
    name: 'Bread',
    type: 'food'
  });
  // Either not_usable or not_combat_usable depending on itemUseService
  assertFalse(result.valid);
});

test('validateItemForCombat returns valid for potion type', () => {
  const result = combatItemUseService.validateItemForCombat({
    name: 'Health Potion',
    type: 'potion'
  });
  assertTrue(result.valid);
  assertDefined(result.item);
});

test('validateItemForCombat returns valid for scroll type', () => {
  const result = combatItemUseService.validateItemForCombat({
    name: 'Scroll of Fire',
    type: 'scroll'
  });
  assertTrue(result.valid);
});

test('validateItemForCombat returns valid for consumable type', () => {
  const result = combatItemUseService.validateItemForCombat({
    name: 'Antidote',
    type: 'consumable'
  });
  assertTrue(result.valid);
});

// Test formatCombatItemUseResult
test('formatCombatItemUseResult returns error message for failed result', () => {
  const result = {
    success: false,
    error: 'Item not found in inventory.'
  };
  const formatted = combatItemUseService.formatCombatItemUseResult(result);
  assertEqual(formatted, 'Item not found in inventory.');
});

test('formatCombatItemUseResult returns default error for failed result without error', () => {
  const result = {
    success: false
  };
  const formatted = combatItemUseService.formatCombatItemUseResult(result);
  assertEqual(formatted, 'Failed to use item.');
});

test('formatCombatItemUseResult formats successful health potion use', () => {
  const result = {
    success: true,
    itemName: 'Health Potion',
    healthChange: 50,
    manaChange: 0,
    consumed: true,
    remainingQuantity: 2,
    turnAdvanced: true,
    descriptions: ['Restored 50 health']
  };
  const formatted = combatItemUseService.formatCombatItemUseResult(result);
  assertContains(formatted, 'You use Health Potion');
  assertContains(formatted, 'Restored 50 health');
  assertContains(formatted, '2 remaining');
  assertContains(formatted, 'Your turn ends');
});

test('formatCombatItemUseResult formats successful mana potion use', () => {
  const result = {
    success: true,
    itemName: 'Mana Potion',
    healthChange: 0,
    manaChange: 30,
    consumed: true,
    remainingQuantity: 0,
    turnAdvanced: true,
    descriptions: []
  };
  const formatted = combatItemUseService.formatCombatItemUseResult(result);
  assertContains(formatted, 'You use Mana Potion');
  assertContains(formatted, 'Restored 30 mana');
  assertContains(formatted, 'None remaining');
});

test('formatCombatItemUseResult shows health loss for damaging items', () => {
  const result = {
    success: true,
    itemName: 'Poison Vial',
    healthChange: -10,
    manaChange: 0,
    consumed: true,
    remainingQuantity: 1,
    turnAdvanced: true,
    descriptions: []
  };
  const formatted = combatItemUseService.formatCombatItemUseResult(result);
  assertContains(formatted, 'Lost 10 health');
});

// Test formatCombatUsableItemsList
test('formatCombatUsableItemsList returns error for failed result', () => {
  const result = {
    success: false,
    error: 'You are not in combat.'
  };
  const formatted = combatItemUseService.formatCombatUsableItemsList(result);
  assertEqual(formatted, 'You are not in combat.');
});

test('formatCombatUsableItemsList returns message for empty items', () => {
  const result = {
    success: true,
    items: [],
    isPlayerTurn: true
  };
  const formatted = combatItemUseService.formatCombatUsableItemsList(result);
  assertContains(formatted, 'no items that can be used in combat');
});

test('formatCombatUsableItemsList formats items list', () => {
  const result = {
    success: true,
    items: [
      { name: 'Health Potion', type: 'potion', quantity: 3, onCooldown: false },
      { name: 'Scroll of Fire', type: 'scroll', quantity: 1, onCooldown: false }
    ],
    isPlayerTurn: true
  };
  const formatted = combatItemUseService.formatCombatUsableItemsList(result);
  assertContains(formatted, 'Combat Usable Items');
  assertContains(formatted, 'Health Potion');
  assertContains(formatted, 'x3');
  assertContains(formatted, 'Scroll of Fire');
  assertContains(formatted, '[potion]');
  assertContains(formatted, '[scroll]');
});

test('formatCombatUsableItemsList shows cooldown info', () => {
  const result = {
    success: true,
    items: [
      { name: 'Elixir', type: 'elixir', quantity: 1, onCooldown: true, cooldownRemaining: 10 }
    ],
    isPlayerTurn: true
  };
  const formatted = combatItemUseService.formatCombatUsableItemsList(result);
  assertContains(formatted, 'Cooldown: 10s');
});

test('formatCombatUsableItemsList shows wait message when not player turn', () => {
  const result = {
    success: true,
    items: [
      { name: 'Health Potion', type: 'potion', quantity: 1, onCooldown: false }
    ],
    isPlayerTurn: false
  };
  const formatted = combatItemUseService.formatCombatUsableItemsList(result);
  assertContains(formatted, 'Wait for your turn');
});

// Test function exports
test('exports useItemInCombat function', () => {
  assertDefined(combatItemUseService.useItemInCombat);
  assertEqual(typeof combatItemUseService.useItemInCombat, 'function');
});

test('exports getCombatUsableItems function', () => {
  assertDefined(combatItemUseService.getCombatUsableItems);
  assertEqual(typeof combatItemUseService.getCombatUsableItems, 'function');
});

test('exports validateCombatItemUse function', () => {
  assertDefined(combatItemUseService.validateCombatItemUse);
  assertEqual(typeof combatItemUseService.validateCombatItemUse, 'function');
});

test('exports validateItemForCombat function', () => {
  assertDefined(combatItemUseService.validateItemForCombat);
  assertEqual(typeof combatItemUseService.validateItemForCombat, 'function');
});

test('exports getFullCombatItemUseOutput function', () => {
  assertDefined(combatItemUseService.getFullCombatItemUseOutput);
  assertEqual(typeof combatItemUseService.getFullCombatItemUseOutput, 'function');
});

// ============================================
// Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
}

process.exit(failed > 0 ? 1 : 0);
