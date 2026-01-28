/**
 * Tests for Inventory Command
 */

const inventoryCommand = require('../server/commands/inventoryCommand');

// Track test results
let passed = 0;
let failed = 0;

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Inventory Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('inventoryCommand module exports isInventoryCommand function', () => {
  assert(typeof inventoryCommand.isInventoryCommand === 'function');
});

test('inventoryCommand module exports parseInventoryCommand function', () => {
  assert(typeof inventoryCommand.parseInventoryCommand === 'function');
});

test('inventoryCommand module exports executeInventory function', () => {
  assert(typeof inventoryCommand.executeInventory === 'function');
});

test('inventoryCommand module exports executeInventoryCommand function', () => {
  assert(typeof inventoryCommand.executeInventoryCommand === 'function');
});

test('inventoryCommand module exports formatInventoryResult function', () => {
  assert(typeof inventoryCommand.formatInventoryResult === 'function');
});

test('inventoryCommand module exports formatInventoryItem function', () => {
  assert(typeof inventoryCommand.formatInventoryItem === 'function');
});

test('inventoryCommand module exports formatCurrency function', () => {
  assert(typeof inventoryCommand.formatCurrency === 'function');
});

test('inventoryCommand module exports getInventoryAliases function', () => {
  assert(typeof inventoryCommand.getInventoryAliases === 'function');
});

test('inventoryCommand module exports getInventoryPrefixes function', () => {
  assert(typeof inventoryCommand.getInventoryPrefixes === 'function');
});

test('inventoryCommand module exports getKnownItemTypes function', () => {
  assert(typeof inventoryCommand.getKnownItemTypes === 'function');
});

test('inventoryCommand module exports addInventoryAlias function', () => {
  assert(typeof inventoryCommand.addInventoryAlias === 'function');
});

test('inventoryCommand module exports addInventoryPrefix function', () => {
  assert(typeof inventoryCommand.addInventoryPrefix === 'function');
});

test('inventoryCommand module exports addKnownItemType function', () => {
  assert(typeof inventoryCommand.addKnownItemType === 'function');
});

test('inventoryCommand module exports INVENTORY_ALIASES constant', () => {
  assert(Array.isArray(inventoryCommand.INVENTORY_ALIASES));
});

test('inventoryCommand module exports INVENTORY_PREFIXES constant', () => {
  assert(Array.isArray(inventoryCommand.INVENTORY_PREFIXES));
});

test('inventoryCommand module exports SUBCOMMAND_TYPES constant', () => {
  assert(typeof inventoryCommand.SUBCOMMAND_TYPES === 'object');
});

test('inventoryCommand module exports SUBCOMMAND_ALIASES constant', () => {
  assert(typeof inventoryCommand.SUBCOMMAND_ALIASES === 'object');
});

test('inventoryCommand module exports KNOWN_ITEM_TYPES constant', () => {
  assert(Array.isArray(inventoryCommand.KNOWN_ITEM_TYPES));
});

// ==========================================
// isInventoryCommand Tests
// ==========================================

console.log('\n--- isInventoryCommand Tests ---');

test('isInventoryCommand returns false for null input', () => {
  assert(inventoryCommand.isInventoryCommand(null) === false);
});

test('isInventoryCommand returns false for undefined input', () => {
  assert(inventoryCommand.isInventoryCommand(undefined) === false);
});

test('isInventoryCommand returns false for empty string', () => {
  assert(inventoryCommand.isInventoryCommand('') === false);
});

test('isInventoryCommand returns false for non-string input', () => {
  assert(inventoryCommand.isInventoryCommand(123) === false);
});

test('isInventoryCommand returns true for "inventory"', () => {
  assert(inventoryCommand.isInventoryCommand('inventory') === true);
});

test('isInventoryCommand returns true for "inv"', () => {
  assert(inventoryCommand.isInventoryCommand('inv') === true);
});

test('isInventoryCommand returns true for "i"', () => {
  assert(inventoryCommand.isInventoryCommand('i') === true);
});

test('isInventoryCommand returns true for "items"', () => {
  assert(inventoryCommand.isInventoryCommand('items') === true);
});

test('isInventoryCommand returns true for "bag"', () => {
  assert(inventoryCommand.isInventoryCommand('bag') === true);
});

test('isInventoryCommand returns true for "backpack"', () => {
  assert(inventoryCommand.isInventoryCommand('backpack') === true);
});

test('isInventoryCommand returns true for "carrying"', () => {
  assert(inventoryCommand.isInventoryCommand('carrying') === true);
});

test('isInventoryCommand returns true for "possessions"', () => {
  assert(inventoryCommand.isInventoryCommand('possessions') === true);
});

test('isInventoryCommand is case-insensitive', () => {
  assert(inventoryCommand.isInventoryCommand('INVENTORY') === true);
  assert(inventoryCommand.isInventoryCommand('Inv') === true);
  assert(inventoryCommand.isInventoryCommand('I') === true);
});

test('isInventoryCommand trims whitespace', () => {
  assert(inventoryCommand.isInventoryCommand('  inventory  ') === true);
  assert(inventoryCommand.isInventoryCommand('\tinv\t') === true);
});

test('isInventoryCommand returns true for prefixed commands', () => {
  assert(inventoryCommand.isInventoryCommand('inventory equipped') === true);
  assert(inventoryCommand.isInventoryCommand('inv weight') === true);
  assert(inventoryCommand.isInventoryCommand('i weapons') === true);
});

test('isInventoryCommand returns false for unrelated commands', () => {
  assert(inventoryCommand.isInventoryCommand('look') === false);
  assert(inventoryCommand.isInventoryCommand('take sword') === false);
  assert(inventoryCommand.isInventoryCommand('drop potion') === false);
});

// ==========================================
// parseInventoryCommand Tests
// ==========================================

console.log('\n--- parseInventoryCommand Tests ---');

test('parseInventoryCommand returns error for null input', () => {
  const result = inventoryCommand.parseInventoryCommand(null);
  assert(result.isInventory === false);
  assert(result.error === 'Invalid input');
});

test('parseInventoryCommand returns error for empty string', () => {
  const result = inventoryCommand.parseInventoryCommand('');
  assert(result.isInventory === false);
  // After trimming empty string, we get empty string with length 0
  assert(result.error !== undefined);
});

test('parseInventoryCommand parses basic inventory command', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory');
  assert(result.isInventory === true);
  assert(result.subcommand === 'all');
});

test('parseInventoryCommand parses "inv" alias', () => {
  const result = inventoryCommand.parseInventoryCommand('inv');
  assert(result.isInventory === true);
  assert(result.subcommand === 'all');
});

test('parseInventoryCommand parses "i" alias', () => {
  const result = inventoryCommand.parseInventoryCommand('i');
  assert(result.isInventory === true);
  assert(result.subcommand === 'all');
});

test('parseInventoryCommand parses equipped subcommand', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory equipped');
  assert(result.isInventory === true);
  assert(result.subcommand === 'equipped');
});

test('parseInventoryCommand parses worn as equipped alias', () => {
  const result = inventoryCommand.parseInventoryCommand('inv worn');
  assert(result.isInventory === true);
  assert(result.subcommand === 'equipped');
});

test('parseInventoryCommand parses gear as equipped alias', () => {
  const result = inventoryCommand.parseInventoryCommand('i gear');
  assert(result.isInventory === true);
  assert(result.subcommand === 'equipped');
});

test('parseInventoryCommand parses equipment as equipped alias', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory equipment');
  assert(result.isInventory === true);
  assert(result.subcommand === 'equipped');
});

test('parseInventoryCommand parses weight subcommand', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory weight');
  assert(result.isInventory === true);
  assert(result.subcommand === 'weight');
});

test('parseInventoryCommand parses encumbrance as weight alias', () => {
  const result = inventoryCommand.parseInventoryCommand('inv encumbrance');
  assert(result.isInventory === true);
  assert(result.subcommand === 'weight');
});

test('parseInventoryCommand parses capacity as weight alias', () => {
  const result = inventoryCommand.parseInventoryCommand('i capacity');
  assert(result.isInventory === true);
  assert(result.subcommand === 'weight');
});

test('parseInventoryCommand parses type filter - weapon', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory weapon');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'weapon');
});

test('parseInventoryCommand parses type filter - weapons (plural)', () => {
  const result = inventoryCommand.parseInventoryCommand('inv weapons');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'weapon');
});

test('parseInventoryCommand parses type filter - armor', () => {
  const result = inventoryCommand.parseInventoryCommand('i armor');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'armor');
});

test('parseInventoryCommand parses type filter - consumable', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory consumable');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'consumable');
});

test('parseInventoryCommand parses type filter - potion', () => {
  const result = inventoryCommand.parseInventoryCommand('inv potion');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'potion');
});

test('parseInventoryCommand parses unknown type filter', () => {
  const result = inventoryCommand.parseInventoryCommand('inventory magical');
  assert(result.isInventory === true);
  assert(result.subcommand === 'type');
  assert(result.itemType === 'magical');
});

test('parseInventoryCommand is case-insensitive', () => {
  const result = inventoryCommand.parseInventoryCommand('INVENTORY EQUIPPED');
  assert(result.isInventory === true);
  assert(result.subcommand === 'equipped');
});

test('parseInventoryCommand trims whitespace', () => {
  const result = inventoryCommand.parseInventoryCommand('  inventory  weight  ');
  assert(result.isInventory === true);
  assert(result.subcommand === 'weight');
});

test('parseInventoryCommand returns isInventory false for non-inventory commands', () => {
  const result = inventoryCommand.parseInventoryCommand('look');
  assert(result.isInventory === false);
});

test('parseInventoryCommand preserves original input', () => {
  const result = inventoryCommand.parseInventoryCommand('INVENTORY');
  assert(result.originalInput === 'INVENTORY');
});

// ==========================================
// formatCurrency Tests
// ==========================================

console.log('\n--- formatCurrency Tests ---');

test('formatCurrency formats 0 copper', () => {
  assert(inventoryCommand.formatCurrency(0) === '0 copper');
});

test('formatCurrency formats copper only', () => {
  assert(inventoryCommand.formatCurrency(50) === '50 copper');
});

test('formatCurrency formats silver only', () => {
  assert(inventoryCommand.formatCurrency(500) === '5 silver');
});

test('formatCurrency formats gold only', () => {
  assert(inventoryCommand.formatCurrency(10000) === '1 gold');
});

test('formatCurrency formats mixed currency (silver and copper)', () => {
  assert(inventoryCommand.formatCurrency(350) === '3 silver, 50 copper');
});

test('formatCurrency formats mixed currency (gold and silver)', () => {
  assert(inventoryCommand.formatCurrency(15000) === '1 gold, 50 silver');
});

test('formatCurrency formats mixed currency (gold and copper)', () => {
  assert(inventoryCommand.formatCurrency(10050) === '1 gold, 50 copper');
});

test('formatCurrency formats all three currencies', () => {
  assert(inventoryCommand.formatCurrency(12345) === '1 gold, 23 silver, 45 copper');
});

test('formatCurrency handles large amounts', () => {
  assert(inventoryCommand.formatCurrency(1234567) === '123 gold, 45 silver, 67 copper');
});

// ==========================================
// formatInventoryItem Tests
// ==========================================

console.log('\n--- formatInventoryItem Tests ---');

test('formatInventoryItem formats basic item', () => {
  const item = { name: 'Iron Sword', quantity: 1, slotPosition: 0 };
  const result = inventoryCommand.formatInventoryItem(item);
  assert(result === '[00] Iron Sword');
});

test('formatInventoryItem formats item with quantity', () => {
  const item = { name: 'Health Potion', quantity: 5, slotPosition: 3 };
  const result = inventoryCommand.formatInventoryItem(item);
  assert(result === '[03] Health Potion (x5)');
});

test('formatInventoryItem formats equipped item', () => {
  const item = { name: 'Steel Helmet', quantity: 1, slotPosition: 2, equipped: true };
  const result = inventoryCommand.formatInventoryItem(item);
  assert(result === '[02] Steel Helmet [EQUIPPED]');
});

test('formatInventoryItem formats item without slot', () => {
  const item = { name: 'Magic Ring', quantity: 1, slotPosition: null };
  const result = inventoryCommand.formatInventoryItem(item, { showSlot: false });
  assert(result === 'Magic Ring');
});

test('formatInventoryItem formats item with weight', () => {
  const item = { name: 'Iron Sword', quantity: 1, slotPosition: 0, weight: 5.5, totalWeight: 5.5 };
  const result = inventoryCommand.formatInventoryItem(item, { showWeight: true });
  assert(result === '[00] Iron Sword - 5.5 lbs');
});

test('formatInventoryItem formats stacked item with weight', () => {
  const item = { name: 'Arrow', quantity: 20, slotPosition: 5, weight: 0.1, totalWeight: 2.0 };
  const result = inventoryCommand.formatInventoryItem(item, { showWeight: true });
  assert(result === '[05] Arrow (x20) - 2.0 lbs (0.1 each)');
});

test('formatInventoryItem formats item with value', () => {
  const item = { name: 'Ruby', quantity: 1, slotPosition: 10, totalValueCopper: 5000 };
  const result = inventoryCommand.formatInventoryItem(item, { showValue: true });
  assert(result === '[10] Ruby - 50 silver');
});

test('formatInventoryItem formats item with double-digit slot', () => {
  const item = { name: 'Bread', quantity: 1, slotPosition: 15 };
  const result = inventoryCommand.formatInventoryItem(item);
  assert(result === '[15] Bread');
});

// ==========================================
// formatInventoryResult Tests
// ==========================================

console.log('\n--- formatInventoryResult Tests ---');

test('formatInventoryResult returns error message for failed result', () => {
  const result = { success: false, error: 'Character not found' };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted === 'Character not found');
});

test('formatInventoryResult returns default message for null result', () => {
  const formatted = inventoryCommand.formatInventoryResult(null);
  assert(formatted === 'Could not retrieve inventory.');
});

test('formatInventoryResult formats empty inventory', () => {
  const result = {
    success: true,
    subcommand: 'all',
    characterName: 'Hero',
    items: [],
    count: 0,
    stats: {},
    weight: { totalWeight: 0, maxWeight: 100, percentUsed: 0 },
    slots: { used: 0, total: 50, available: 50, isFull: false }
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's Inventory"));
  assert(formatted.includes('Your inventory is empty'));
});

test('formatInventoryResult formats inventory with items', () => {
  const result = {
    success: true,
    subcommand: 'all',
    characterName: 'Hero',
    items: [
      { name: 'Sword', quantity: 1, slotPosition: 0, equipped: false, totalWeight: 5 },
      { name: 'Shield', quantity: 1, slotPosition: 1, equipped: true, totalWeight: 8 }
    ],
    count: 2,
    stats: {},
    weight: { totalWeight: 13, maxWeight: 100, percentUsed: 13 },
    slots: { used: 2, total: 50, available: 48, isFull: false }
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's Inventory"));
  assert(formatted.includes('Sword'));
  assert(formatted.includes('Shield'));
  assert(formatted.includes('[EQUIPPED]'));
  assert(formatted.includes('Items: 2/50'));
  assert(formatted.includes('Weight: 13/100'));
});

test('formatInventoryResult formats equipped items view', () => {
  const result = {
    success: true,
    subcommand: 'equipped',
    characterName: 'Hero',
    items: [
      { name: 'Sword', quantity: 1, equipped: true },
      { name: 'Shield', quantity: 1, equipped: true }
    ],
    count: 2
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's Equipment"));
  assert(formatted.includes('Sword'));
  assert(formatted.includes('Shield'));
});

test('formatInventoryResult formats empty equipped view', () => {
  const result = {
    success: true,
    subcommand: 'equipped',
    characterName: 'Hero',
    items: [],
    count: 0
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's Equipment"));
  assert(formatted.includes('You have nothing equipped'));
});

test('formatInventoryResult formats weight breakdown', () => {
  const result = {
    success: true,
    subcommand: 'weight',
    characterName: 'Hero',
    weight: { totalWeight: 45, maxWeight: 100, remainingCapacity: 55, percentUsed: 45 },
    breakdown: {
      weapon: { weight: 20, count: 2 },
      armor: { weight: 25, count: 3 }
    }
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's Encumbrance"));
  assert(formatted.includes('Total Weight: 45/100'));
  assert(formatted.includes('Remaining Capacity: 55'));
  assert(formatted.includes('Load: 45%'));
  assert(formatted.includes('weapon: 20 lbs (2 items)'));
  assert(formatted.includes('armor: 25 lbs (3 items)'));
});

test('formatInventoryResult formats type-filtered inventory', () => {
  const result = {
    success: true,
    subcommand: 'type',
    characterName: 'Hero',
    itemType: 'weapon',
    items: [
      { name: 'Sword', quantity: 1, slotPosition: 0, weight: 5, totalWeight: 5, totalValueCopper: 100 },
      { name: 'Dagger', quantity: 2, slotPosition: 5, weight: 1, totalWeight: 2, totalValueCopper: 50 }
    ],
    count: 2
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's weapon Items"));
  assert(formatted.includes('Sword'));
  assert(formatted.includes('Dagger (x2)'));
  assert(formatted.includes('Total: 2 weapon item(s)'));
});

test('formatInventoryResult formats empty type-filtered inventory', () => {
  const result = {
    success: true,
    subcommand: 'type',
    characterName: 'Hero',
    itemType: 'scroll',
    items: [],
    count: 0
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes("Hero's scroll Items"));
  assert(formatted.includes('You have no scroll items'));
});

test('formatInventoryResult shows overweight warning', () => {
  const result = {
    success: true,
    subcommand: 'all',
    characterName: 'Hero',
    items: [],
    count: 0,
    stats: {},
    weight: { totalWeight: 120, maxWeight: 100, percentUsed: 120, isOverweight: true },
    slots: { used: 0, total: 50, available: 50, isFull: false }
  };
  const formatted = inventoryCommand.formatInventoryResult(result);
  assert(formatted.includes('overburdened'));
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getInventoryAliases returns array of aliases', () => {
  const aliases = inventoryCommand.getInventoryAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('inventory'));
  assert(aliases.includes('inv'));
  assert(aliases.includes('i'));
});

test('getInventoryPrefixes returns array of prefixes', () => {
  const prefixes = inventoryCommand.getInventoryPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('inventory '));
  assert(prefixes.includes('inv '));
  assert(prefixes.includes('i '));
});

test('getKnownItemTypes returns array of types', () => {
  const types = inventoryCommand.getKnownItemTypes();
  assert(Array.isArray(types));
  assert(types.includes('weapon'));
  assert(types.includes('armor'));
  assert(types.includes('potion'));
});

test('addInventoryAlias adds new alias', () => {
  const result = inventoryCommand.addInventoryAlias('stuff');
  assert(result === true);
  assert(inventoryCommand.isInventoryCommand('stuff') === true);
});

test('addInventoryAlias rejects duplicate alias', () => {
  const result = inventoryCommand.addInventoryAlias('inventory');
  assert(result === false);
});

test('addInventoryAlias rejects null alias', () => {
  const result = inventoryCommand.addInventoryAlias(null);
  assert(result === false);
});

test('addInventoryPrefix adds new prefix', () => {
  const originalCount = inventoryCommand.getInventoryPrefixes().length;
  const result = inventoryCommand.addInventoryPrefix('examine ');
  assert(result === true);
  assert(inventoryCommand.getInventoryPrefixes().length === originalCount + 1);
});

test('addInventoryPrefix rejects duplicate prefix', () => {
  // Use 'examine ' which was just added in the previous test
  const result = inventoryCommand.addInventoryPrefix('examine ');
  assert(result === false);
});

test('addKnownItemType adds new type', () => {
  const result = inventoryCommand.addKnownItemType('artifact');
  assert(result === true);
  const types = inventoryCommand.getKnownItemTypes();
  assert(types.includes('artifact'));
});

test('addKnownItemType rejects duplicate type', () => {
  const result = inventoryCommand.addKnownItemType('weapon');
  assert(result === false);
});

// ==========================================
// executeInventory Tests
// ==========================================

console.log('\n--- executeInventory Tests ---');

asyncTest('executeInventory returns error for invalid character ID', async () => {
  const result = await inventoryCommand.executeInventory(null, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeInventory returns error for zero character ID', async () => {
  const result = await inventoryCommand.executeInventory(0, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeInventory returns error for negative character ID', async () => {
  const result = await inventoryCommand.executeInventory(-1, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeInventory returns error for invalid user ID', async () => {
  const result = await inventoryCommand.executeInventory(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_USER');
});

asyncTest('executeInventory returns error for zero user ID', async () => {
  const result = await inventoryCommand.executeInventory(1, 0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_USER');
});

asyncTest('executeInventory returns error for negative user ID', async () => {
  const result = await inventoryCommand.executeInventory(1, -1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_USER');
});

// These tests will fail gracefully without DB connection
asyncTest('executeInventory handles database errors gracefully for full inventory', async () => {
  const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'all' });
  // Either succeeds or returns proper error structure
  assert(typeof result === 'object');
  assert(typeof result.success === 'boolean');
});

asyncTest('executeInventory handles database errors gracefully for equipped inventory', async () => {
  const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'equipped' });
  assert(typeof result === 'object');
  assert(typeof result.success === 'boolean');
});

asyncTest('executeInventory handles database errors gracefully for weight inventory', async () => {
  const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'weight' });
  assert(typeof result === 'object');
  assert(typeof result.success === 'boolean');
});

asyncTest('executeInventory handles database errors gracefully for type filter', async () => {
  const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'type', itemType: 'weapon' });
  assert(typeof result === 'object');
  assert(typeof result.success === 'boolean');
});

asyncTest('executeInventory returns error for type filter without itemType', async () => {
  const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'type' });
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

// ==========================================
// executeInventoryCommand Tests
// ==========================================

console.log('\n--- executeInventoryCommand Tests ---');

asyncTest('executeInventoryCommand returns not inventory command for invalid input', async () => {
  const result = await inventoryCommand.executeInventoryCommand(1, 1, 'look');
  assert(result.success === false);
  assert(result.isInventoryCommand === false);
  assert(result.errorCode === 'NOT_INVENTORY_COMMAND');
});

asyncTest('executeInventoryCommand sets isInventoryCommand true for valid input', async () => {
  const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inventory');
  assert(result.isInventoryCommand === true);
});

asyncTest('executeInventoryCommand parses subcommand from input', async () => {
  const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inv equipped');
  assert(result.isInventoryCommand === true);
  // Result will have error because no DB, but structure is correct
  assert(typeof result.success === 'boolean');
});

asyncTest('executeInventoryCommand parses type filter from input', async () => {
  const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inventory weapon');
  assert(result.isInventoryCommand === true);
  assert(typeof result.success === 'boolean');
});

// ==========================================
// SUBCOMMAND_TYPES Tests
// ==========================================

console.log('\n--- SUBCOMMAND_TYPES Tests ---');

test('SUBCOMMAND_TYPES contains ALL', () => {
  assert(inventoryCommand.SUBCOMMAND_TYPES.ALL === 'all');
});

test('SUBCOMMAND_TYPES contains EQUIPPED', () => {
  assert(inventoryCommand.SUBCOMMAND_TYPES.EQUIPPED === 'equipped');
});

test('SUBCOMMAND_TYPES contains WEIGHT', () => {
  assert(inventoryCommand.SUBCOMMAND_TYPES.WEIGHT === 'weight');
});

test('SUBCOMMAND_TYPES contains TYPE', () => {
  assert(inventoryCommand.SUBCOMMAND_TYPES.TYPE === 'type');
});

// ==========================================
// SUBCOMMAND_ALIASES Tests
// ==========================================

console.log('\n--- SUBCOMMAND_ALIASES Tests ---');

test('SUBCOMMAND_ALIASES maps worn to equipped', () => {
  assert(inventoryCommand.SUBCOMMAND_ALIASES.worn === 'equipped');
});

test('SUBCOMMAND_ALIASES maps gear to equipped', () => {
  assert(inventoryCommand.SUBCOMMAND_ALIASES.gear === 'equipped');
});

test('SUBCOMMAND_ALIASES maps encumbrance to weight', () => {
  assert(inventoryCommand.SUBCOMMAND_ALIASES.encumbrance === 'weight');
});

test('SUBCOMMAND_ALIASES maps capacity to weight', () => {
  assert(inventoryCommand.SUBCOMMAND_ALIASES.capacity === 'weight');
});

test('SUBCOMMAND_ALIASES maps all to all', () => {
  assert(inventoryCommand.SUBCOMMAND_ALIASES.all === 'all');
});

// ==========================================
// KNOWN_ITEM_TYPES Tests
// ==========================================

console.log('\n--- KNOWN_ITEM_TYPES Tests ---');

test('KNOWN_ITEM_TYPES includes weapon', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('weapon'));
});

test('KNOWN_ITEM_TYPES includes armor', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('armor'));
});

test('KNOWN_ITEM_TYPES includes consumable', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('consumable'));
});

test('KNOWN_ITEM_TYPES includes material', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('material'));
});

test('KNOWN_ITEM_TYPES includes key', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('key'));
});

test('KNOWN_ITEM_TYPES includes quest', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('quest'));
});

test('KNOWN_ITEM_TYPES includes misc', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('misc'));
});

test('KNOWN_ITEM_TYPES includes potion', () => {
  assert(inventoryCommand.KNOWN_ITEM_TYPES.includes('potion'));
});

// ==========================================
// Run async tests and print summary
// ==========================================

// Collect async tests
const asyncTests = [];

// Find all asyncTest calls above (they return promises)
Promise.all([
  asyncTest('executeInventory returns error for invalid character ID', async () => {
    const result = await inventoryCommand.executeInventory(null, 1);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_CHARACTER');
  }),
  asyncTest('executeInventory returns error for zero character ID', async () => {
    const result = await inventoryCommand.executeInventory(0, 1);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_CHARACTER');
  }),
  asyncTest('executeInventory returns error for negative character ID', async () => {
    const result = await inventoryCommand.executeInventory(-1, 1);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_CHARACTER');
  }),
  asyncTest('executeInventory returns error for invalid user ID', async () => {
    const result = await inventoryCommand.executeInventory(1, null);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_USER');
  }),
  asyncTest('executeInventory returns error for zero user ID', async () => {
    const result = await inventoryCommand.executeInventory(1, 0);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_USER');
  }),
  asyncTest('executeInventory returns error for negative user ID', async () => {
    const result = await inventoryCommand.executeInventory(1, -1);
    assert(result.success === false);
    assert(result.errorCode === 'INVALID_USER');
  }),
  asyncTest('executeInventory handles database errors gracefully for full inventory', async () => {
    const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'all' });
    assert(typeof result === 'object');
    assert(typeof result.success === 'boolean');
  }),
  asyncTest('executeInventory handles database errors gracefully for equipped inventory', async () => {
    const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'equipped' });
    assert(typeof result === 'object');
    assert(typeof result.success === 'boolean');
  }),
  asyncTest('executeInventory handles database errors gracefully for weight inventory', async () => {
    const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'weight' });
    assert(typeof result === 'object');
    assert(typeof result.success === 'boolean');
  }),
  asyncTest('executeInventory handles database errors gracefully for type filter', async () => {
    const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'type', itemType: 'weapon' });
    assert(typeof result === 'object');
    assert(typeof result.success === 'boolean');
  }),
  asyncTest('executeInventory returns error for type filter without itemType', async () => {
    const result = await inventoryCommand.executeInventory(1, 1, { subcommand: 'type' });
    assert(result.success === false);
    assert(result.errorCode === 'VALIDATION_ERROR');
  }),
  asyncTest('executeInventoryCommand returns not inventory command for invalid input', async () => {
    const result = await inventoryCommand.executeInventoryCommand(1, 1, 'look');
    assert(result.success === false);
    assert(result.isInventoryCommand === false);
    assert(result.errorCode === 'NOT_INVENTORY_COMMAND');
  }),
  asyncTest('executeInventoryCommand sets isInventoryCommand true for valid input', async () => {
    const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inventory');
    assert(result.isInventoryCommand === true);
  }),
  asyncTest('executeInventoryCommand parses subcommand from input', async () => {
    const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inv equipped');
    assert(result.isInventoryCommand === true);
    assert(typeof result.success === 'boolean');
  }),
  asyncTest('executeInventoryCommand parses type filter from input', async () => {
    const result = await inventoryCommand.executeInventoryCommand(1, 1, 'inventory weapon');
    assert(result.isInventoryCommand === true);
    assert(typeof result.success === 'boolean');
  })
]).then(() => {
  // Print summary
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}).catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});
