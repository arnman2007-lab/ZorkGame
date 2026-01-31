/**
 * Tests for Combat Item Use Command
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
// Combat Item Use Command Tests
// ============================================

console.log('\n=== Combat Item Use Command Tests ===\n');

const combatItemUseCommand = require('../server/commands/combatItemUseCommand');

// Test constants exports
test('exports COMBAT_USE_ALIASES constant', () => {
  assertDefined(combatItemUseCommand.COMBAT_USE_ALIASES);
  assertTrue(Array.isArray(combatItemUseCommand.COMBAT_USE_ALIASES));
  assertIncludes(combatItemUseCommand.COMBAT_USE_ALIASES, 'use');
  assertIncludes(combatItemUseCommand.COMBAT_USE_ALIASES, 'consume');
  assertIncludes(combatItemUseCommand.COMBAT_USE_ALIASES, 'drink');
  assertIncludes(combatItemUseCommand.COMBAT_USE_ALIASES, 'quaff');
});

test('exports COMBAT_USE_PREFIXES constant', () => {
  assertDefined(combatItemUseCommand.COMBAT_USE_PREFIXES);
  assertTrue(Array.isArray(combatItemUseCommand.COMBAT_USE_PREFIXES));
  assertIncludes(combatItemUseCommand.COMBAT_USE_PREFIXES, 'use ');
  assertIncludes(combatItemUseCommand.COMBAT_USE_PREFIXES, 'drink ');
  assertIncludes(combatItemUseCommand.COMBAT_USE_PREFIXES, 'quaff ');
});

test('exports ITEM_LIST_ALIASES constant', () => {
  assertDefined(combatItemUseCommand.ITEM_LIST_ALIASES);
  assertTrue(Array.isArray(combatItemUseCommand.ITEM_LIST_ALIASES));
  assertIncludes(combatItemUseCommand.ITEM_LIST_ALIASES, 'items');
  assertIncludes(combatItemUseCommand.ITEM_LIST_ALIASES, 'potions');
  assertIncludes(combatItemUseCommand.ITEM_LIST_ALIASES, 'consumables');
});

// Test isCombatUseCommand
test('isCombatUseCommand returns true for "use health potion"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('use health potion'));
});

test('isCombatUseCommand returns true for "drink mana potion"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('drink mana potion'));
});

test('isCombatUseCommand returns true for "quaff elixir"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('quaff elixir'));
});

test('isCombatUseCommand returns true for "consume scroll"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('consume scroll'));
});

test('isCombatUseCommand returns true for "apply bandage"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('apply bandage'));
});

test('isCombatUseCommand returns true for bare "use"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('use'));
});

test('isCombatUseCommand returns true for bare "drink"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('drink'));
});

test('isCombatUseCommand returns true for uppercase "USE POTION"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('USE POTION'));
});

test('isCombatUseCommand returns true for mixed case "Drink Potion"', () => {
  assertTrue(combatItemUseCommand.isCombatUseCommand('Drink Potion'));
});

test('isCombatUseCommand returns false for "attack"', () => {
  assertFalse(combatItemUseCommand.isCombatUseCommand('attack'));
});

test('isCombatUseCommand returns false for "flee"', () => {
  assertFalse(combatItemUseCommand.isCombatUseCommand('flee'));
});

test('isCombatUseCommand returns false for empty string', () => {
  assertFalse(combatItemUseCommand.isCombatUseCommand(''));
});

test('isCombatUseCommand returns false for null', () => {
  assertFalse(combatItemUseCommand.isCombatUseCommand(null));
});

test('isCombatUseCommand returns false for undefined', () => {
  assertFalse(combatItemUseCommand.isCombatUseCommand(undefined));
});

// Test isItemListCommand
test('isItemListCommand returns true for "items"', () => {
  assertTrue(combatItemUseCommand.isItemListCommand('items'));
});

test('isItemListCommand returns true for "potions"', () => {
  assertTrue(combatItemUseCommand.isItemListCommand('potions'));
});

test('isItemListCommand returns true for "consumables"', () => {
  assertTrue(combatItemUseCommand.isItemListCommand('consumables'));
});

test('isItemListCommand returns true for "usables"', () => {
  assertTrue(combatItemUseCommand.isItemListCommand('usables'));
});

test('isItemListCommand returns true for uppercase "ITEMS"', () => {
  assertTrue(combatItemUseCommand.isItemListCommand('ITEMS'));
});

test('isItemListCommand returns false for "use"', () => {
  assertFalse(combatItemUseCommand.isItemListCommand('use'));
});

test('isItemListCommand returns false for empty string', () => {
  assertFalse(combatItemUseCommand.isItemListCommand(''));
});

// Test parseCombatUseCommand
test('parseCombatUseCommand parses "use health potion" correctly', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('use health potion');
  assertTrue(result.isUse);
  assertTrue(result.hasTarget);
  assertEqual(result.verb, 'use');
  assertEqual(result.target, 'health potion');
});

test('parseCombatUseCommand parses "drink mana elixir" correctly', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('drink mana elixir');
  assertTrue(result.isUse);
  assertTrue(result.hasTarget);
  assertEqual(result.verb, 'drink');
  assertEqual(result.target, 'mana elixir');
});

test('parseCombatUseCommand parses "quaff potion" correctly', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('quaff potion');
  assertTrue(result.isUse);
  assertTrue(result.hasTarget);
  assertEqual(result.verb, 'quaff');
  assertEqual(result.target, 'potion');
});

test('parseCombatUseCommand handles bare "use" without target', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('use');
  assertTrue(result.isUse);
  assertFalse(result.hasTarget);
  assertContains(result.error, 'What do you want to use');
});

test('parseCombatUseCommand handles "use " with trailing space but no target', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('use ');
  assertTrue(result.isUse);
  assertFalse(result.hasTarget);
  assertContains(result.error, 'What do you want to use');
});

test('parseCombatUseCommand recognizes "items" as list command', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('items');
  assertFalse(result.isUse);
  assertTrue(result.isList);
});

test('parseCombatUseCommand recognizes "potions" as list command', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('potions');
  assertFalse(result.isUse);
  assertTrue(result.isList);
});

test('parseCombatUseCommand returns error for invalid input', () => {
  const result = combatItemUseCommand.parseCombatUseCommand(null);
  assertFalse(result.isUse);
  assertContains(result.error, 'Invalid');
});

test('parseCombatUseCommand returns error for empty string', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('');
  assertFalse(result.isUse);
  // Empty string after trim triggers the length check
  assertDefined(result.error);
});

test('parseCombatUseCommand returns not use for "attack"', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('attack');
  assertFalse(result.isUse);
  assertContains(result.error, 'Not a use command');
});

test('parseCombatUseCommand preserves original input', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('USE Health Potion');
  assertEqual(result.originalInput, 'USE Health Potion');
});

test('parseCombatUseCommand normalizes target to lowercase', () => {
  const result = combatItemUseCommand.parseCombatUseCommand('USE HEALTH POTION');
  assertEqual(result.target, 'health potion');
});

// Test help functions
test('getCombatUseHelp returns help text', () => {
  const help = combatItemUseCommand.getCombatUseHelp();
  assertContains(help, 'use <item name>');
  assertContains(help, 'drink');
  assertContains(help, 'quaff');
  assertContains(help, 'items');
  assertContains(help, 'Examples');
});

test('getCombatUseQuickRef returns quick reference', () => {
  const ref = combatItemUseCommand.getCombatUseQuickRef();
  assertContains(ref, 'use');
  assertContains(ref, 'potion');
});

// Test alias management
test('getCombatUseAliases returns array of aliases', () => {
  const aliases = combatItemUseCommand.getCombatUseAliases();
  assertTrue(Array.isArray(aliases));
  assertIncludes(aliases, 'use');
  assertIncludes(aliases, 'drink');
});

test('getCombatUsePrefixes returns array of prefixes', () => {
  const prefixes = combatItemUseCommand.getCombatUsePrefixes();
  assertTrue(Array.isArray(prefixes));
  assertIncludes(prefixes, 'use ');
  assertIncludes(prefixes, 'drink ');
});

test('getItemListAliases returns array of list aliases', () => {
  const aliases = combatItemUseCommand.getItemListAliases();
  assertTrue(Array.isArray(aliases));
  assertIncludes(aliases, 'items');
  assertIncludes(aliases, 'potions');
});

test('addCombatUseAlias adds new alias', () => {
  const before = combatItemUseCommand.getCombatUseAliases().length;
  combatItemUseCommand.addCombatUseAlias('gulp');
  const after = combatItemUseCommand.getCombatUseAliases();
  assertIncludes(after, 'gulp');
  assertTrue(after.length >= before);
});

test('addCombatUseAlias ignores duplicate', () => {
  const before = combatItemUseCommand.getCombatUseAliases().length;
  combatItemUseCommand.addCombatUseAlias('use');
  const after = combatItemUseCommand.getCombatUseAliases().length;
  assertEqual(before, after);
});

test('addCombatUseAlias ignores null', () => {
  const before = combatItemUseCommand.getCombatUseAliases().length;
  combatItemUseCommand.addCombatUseAlias(null);
  const after = combatItemUseCommand.getCombatUseAliases().length;
  assertEqual(before, after);
});

test('addCombatUsePrefix adds new prefix with space', () => {
  combatItemUseCommand.addCombatUsePrefix('swallow');
  const prefixes = combatItemUseCommand.getCombatUsePrefixes();
  assertIncludes(prefixes, 'swallow ');
});

test('addCombatUsePrefix adds trailing space if missing', () => {
  combatItemUseCommand.addCombatUsePrefix('sip');
  const prefixes = combatItemUseCommand.getCombatUsePrefixes();
  assertIncludes(prefixes, 'sip ');
});

// Test function exports
test('exports isCombatUseCommand function', () => {
  assertDefined(combatItemUseCommand.isCombatUseCommand);
  assertEqual(typeof combatItemUseCommand.isCombatUseCommand, 'function');
});

test('exports isItemListCommand function', () => {
  assertDefined(combatItemUseCommand.isItemListCommand);
  assertEqual(typeof combatItemUseCommand.isItemListCommand, 'function');
});

test('exports parseCombatUseCommand function', () => {
  assertDefined(combatItemUseCommand.parseCombatUseCommand);
  assertEqual(typeof combatItemUseCommand.parseCombatUseCommand, 'function');
});

test('exports executeCombatItemUse function', () => {
  assertDefined(combatItemUseCommand.executeCombatItemUse);
  assertEqual(typeof combatItemUseCommand.executeCombatItemUse, 'function');
});

test('exports executeCombatItemList function', () => {
  assertDefined(combatItemUseCommand.executeCombatItemList);
  assertEqual(typeof combatItemUseCommand.executeCombatItemList, 'function');
});

test('exports executeCombatUseCommand function', () => {
  assertDefined(combatItemUseCommand.executeCombatUseCommand);
  assertEqual(typeof combatItemUseCommand.executeCombatUseCommand, 'function');
});

test('exports handleUseCommand function', () => {
  assertDefined(combatItemUseCommand.handleUseCommand);
  assertEqual(typeof combatItemUseCommand.handleUseCommand, 'function');
});

test('exports formatCombatUseResult function', () => {
  assertDefined(combatItemUseCommand.formatCombatUseResult);
  assertEqual(typeof combatItemUseCommand.formatCombatUseResult, 'function');
});

test('exports getFullCombatUseOutput function', () => {
  assertDefined(combatItemUseCommand.getFullCombatUseOutput);
  assertEqual(typeof combatItemUseCommand.getFullCombatUseOutput, 'function');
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
