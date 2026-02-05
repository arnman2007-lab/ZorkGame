/**
 * Tests for Sell Command
 */

const sellCommand = require('../server/commands/sellCommand');
const shopInventoryService = require('../server/services/shopInventoryService');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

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
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
  asyncTests.push(promise);
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Setup helper - create a test shop
function setupTestShop(npcId, shopData) {
  shopInventoryService.reset();
  shopInventoryService.loadShopInventory(npcId, shopData);
}

// Default test shop data
function createTestShop() {
  return {
    isShop: true,
    shopName: 'Test General Store',
    shopType: 'general',
    isOpen: true,
    buyMultiplier: 1.0,
    sellMultiplier: 0.5,
    currency: 100000,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, maxStock: 50, category: 'weapons' },
      { itemId: 2, basePrice: 500, stock: 5, maxStock: 20, category: 'armor' },
      { itemId: 3, basePrice: 50, stock: 0, maxStock: 10, category: 'potions' },
      { itemId: 4, basePrice: 1000, stock: 3, maxStock: 5, category: 'weapons', requiresLevel: 10 },
      { itemId: 5, basePrice: 200, unlimitedStock: true, category: 'potions' },
      { itemId: 6, basePrice: 300, stock: 5, maxStock: 10, hidden: true, category: 'special' },
      { itemId: 7, basePrice: 150, stock: 5, maxStock: 10, disabled: true, category: 'weapons' },
      { itemId: 8, basePrice: 25000, stock: 1, maxStock: 1, category: 'legendary' },
      { itemId: 9, basePrice: 0, stock: 10, maxStock: 10, category: 'misc' },
      { itemId: 10, basePrice: 750, buyPrice: 600, sellPrice: 400, stock: 2, maxStock: 5, category: 'armor' }
    ]
  };
}

const itemLookup = {
  1: 'Iron Sword',
  2: 'Leather Armor',
  3: 'Health Potion',
  4: 'Steel Greatsword',
  5: 'Mana Potion',
  6: 'Secret Scroll',
  7: 'Broken Shield',
  8: 'Dragon Scale Mail',
  9: 'Pebble',
  10: 'Chain Mail',
  11: 'Ruby Ring',
  12: 'Wooden Staff'
};

// A standard player inventory
function createTestInventory() {
  return [
    { itemId: 1, quantity: 3 },
    { itemId: 2, quantity: 1 },
    { itemId: 5, quantity: 10 },
    { itemId: 11, quantity: 2 },
    { itemId: 12, quantity: 1 }
  ];
}

console.log('\n=== Sell Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isSellCommand function', () => {
  assert(typeof sellCommand.isSellCommand === 'function');
});

test('module exports parseSellCommand function', () => {
  assert(typeof sellCommand.parseSellCommand === 'function');
});

test('module exports resolveItemFromInventory function', () => {
  assert(typeof sellCommand.resolveItemFromInventory === 'function');
});

test('module exports executeSell function', () => {
  assert(typeof sellCommand.executeSell === 'function');
});

test('module exports executeSellCommand function', () => {
  assert(typeof sellCommand.executeSellCommand === 'function');
});

test('module exports formatSellResult function', () => {
  assert(typeof sellCommand.formatSellResult === 'function');
});

test('module exports formatPrice function', () => {
  assert(typeof sellCommand.formatPrice === 'function');
});

test('module exports getSellAliases function', () => {
  assert(typeof sellCommand.getSellAliases === 'function');
});

test('module exports getSellPrefixes function', () => {
  assert(typeof sellCommand.getSellPrefixes === 'function');
});

test('module exports addSellAlias function', () => {
  assert(typeof sellCommand.addSellAlias === 'function');
});

test('module exports addSellPrefix function', () => {
  assert(typeof sellCommand.addSellPrefix === 'function');
});

test('module exports SELL_ALIASES constant', () => {
  assert(Array.isArray(sellCommand.SELL_ALIASES));
});

test('module exports SELL_PREFIXES constant', () => {
  assert(Array.isArray(sellCommand.SELL_PREFIXES));
});

// ==========================================
// isSellCommand Tests
// ==========================================

console.log('\n--- isSellCommand Tests ---');

test('isSellCommand recognizes "sell"', () => {
  assert(sellCommand.isSellCommand('sell') === true);
});

test('isSellCommand recognizes "vend"', () => {
  assert(sellCommand.isSellCommand('vend') === true);
});

test('isSellCommand recognizes "pawn"', () => {
  assert(sellCommand.isSellCommand('pawn') === true);
});

test('isSellCommand recognizes "sell sword"', () => {
  assert(sellCommand.isSellCommand('sell sword') === true);
});

test('isSellCommand recognizes "vend armor"', () => {
  assert(sellCommand.isSellCommand('vend armor') === true);
});

test('isSellCommand recognizes "pawn ring"', () => {
  assert(sellCommand.isSellCommand('pawn ring') === true);
});

test('isSellCommand is case insensitive', () => {
  assert(sellCommand.isSellCommand('SELL sword') === true);
  assert(sellCommand.isSellCommand('VEND armor') === true);
});

test('isSellCommand handles leading/trailing whitespace', () => {
  assert(sellCommand.isSellCommand('  sell sword  ') === true);
});

test('isSellCommand returns false for null', () => {
  assert(sellCommand.isSellCommand(null) === false);
});

test('isSellCommand returns false for undefined', () => {
  assert(sellCommand.isSellCommand(undefined) === false);
});

test('isSellCommand returns false for empty string', () => {
  assert(sellCommand.isSellCommand('') === false);
});

test('isSellCommand returns false for non-string', () => {
  assert(sellCommand.isSellCommand(123) === false);
  assert(sellCommand.isSellCommand({}) === false);
});

test('isSellCommand returns false for unrelated commands', () => {
  assert(sellCommand.isSellCommand('buy sword') === false);
  assert(sellCommand.isSellCommand('look') === false);
  assert(sellCommand.isSellCommand('attack') === false);
});

// ==========================================
// parseSellCommand Tests
// ==========================================

console.log('\n--- parseSellCommand Tests ---');

test('parseSellCommand returns isSell false for null', () => {
  const result = sellCommand.parseSellCommand(null);
  assert(result.isSell === false);
});

test('parseSellCommand returns isSell false for undefined', () => {
  const result = sellCommand.parseSellCommand(undefined);
  assert(result.isSell === false);
});

test('parseSellCommand returns isSell false for empty string', () => {
  const result = sellCommand.parseSellCommand('');
  assert(result.isSell === false);
});

test('parseSellCommand returns isSell false for non-string', () => {
  const result = sellCommand.parseSellCommand(123);
  assert(result.isSell === false);
});

test('parseSellCommand returns error for bare "sell"', () => {
  const result = sellCommand.parseSellCommand('sell');
  assert(result.isSell === true);
  assert(result.error !== undefined);
  assert(result.itemIdentifier === null);
});

test('parseSellCommand parses "sell sword"', () => {
  const result = sellCommand.parseSellCommand('sell sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 1);
  assert(!result.error);
});

test('parseSellCommand parses "sell sword 3"', () => {
  const result = sellCommand.parseSellCommand('sell sword 3');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 3);
});

test('parseSellCommand parses "sell 3 sword"', () => {
  const result = sellCommand.parseSellCommand('sell 3 sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 3);
});

test('parseSellCommand parses "sell sword x5"', () => {
  const result = sellCommand.parseSellCommand('sell sword x5');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 5);
});

test('parseSellCommand parses "sell #1"', () => {
  const result = sellCommand.parseSellCommand('sell #1');
  assert(result.isSell === true);
  assert(result.itemId === 1);
  assert(result.quantity === 1);
});

test('parseSellCommand parses "sell #1 3"', () => {
  const result = sellCommand.parseSellCommand('sell #1 3');
  assert(result.isSell === true);
  assert(result.itemId === 1);
  assert(result.quantity === 3);
});

test('parseSellCommand parses "sell #1 x5"', () => {
  const result = sellCommand.parseSellCommand('sell #1 x5');
  assert(result.isSell === true);
  assert(result.itemId === 1);
  assert(result.quantity === 5);
});

test('parseSellCommand parses "vend sword"', () => {
  const result = sellCommand.parseSellCommand('vend sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
});

test('parseSellCommand parses "pawn ring"', () => {
  const result = sellCommand.parseSellCommand('pawn ring');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'ring');
});

test('parseSellCommand is case insensitive', () => {
  const result = sellCommand.parseSellCommand('SELL Iron Sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'iron sword');
});

test('parseSellCommand returns isSell false for non-sell commands', () => {
  const result = sellCommand.parseSellCommand('buy sword');
  assert(result.isSell === false);
});

test('parseSellCommand parses "sell all sword"', () => {
  const result = sellCommand.parseSellCommand('sell all sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.sellAll === true);
  assert(result.quantity === -1);
});

test('parseSellCommand parses "sell all #1"', () => {
  const result = sellCommand.parseSellCommand('sell all #1');
  assert(result.isSell === true);
  assert(result.itemId === 1);
  assert(result.sellAll === true);
});

test('parseSellCommand parses multi-word items', () => {
  const result = sellCommand.parseSellCommand('sell iron sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'iron sword');
  assert(result.quantity === 1);
});

test('parseSellCommand parses multi-word items with quantity', () => {
  const result = sellCommand.parseSellCommand('sell iron sword 2');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'iron sword');
  assert(result.quantity === 2);
});

test('parseSellCommand handles whitespace in sell prefix', () => {
  const result = sellCommand.parseSellCommand('sell   sword');
  assert(result.isSell === true);
  assert(result.itemIdentifier === 'sword');
});

test('parseSellCommand returns error for "sell "', () => {
  const result = sellCommand.parseSellCommand('sell ');
  assert(result.isSell === true);
  assert(result.error !== undefined);
});

test('parseSellCommand preserves originalInput', () => {
  const result = sellCommand.parseSellCommand('Sell Iron Sword 3');
  assert(result.originalInput === 'Sell Iron Sword 3');
});

// ==========================================
// resolveItemFromInventory Tests
// ==========================================

console.log('\n--- resolveItemFromInventory Tests ---');

test('resolveItemFromInventory resolves by item ID', () => {
  const parsed = { itemId: 1, itemIdentifier: null };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 1);
  assert(result.itemName === 'Iron Sword');
  assert(result.availableQuantity === 3);
});

test('resolveItemFromInventory fails for item not in inventory (by ID)', () => {
  const parsed = { itemId: 99, itemIdentifier: null };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_NOT_IN_INVENTORY');
});

test('resolveItemFromInventory resolves by exact name', () => {
  const parsed = { itemId: null, itemIdentifier: 'iron sword' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 1);
  assert(result.itemName === 'Iron Sword');
});

test('resolveItemFromInventory resolves by partial name', () => {
  const parsed = { itemId: null, itemIdentifier: 'leather' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 2);
  assert(result.itemName === 'Leather Armor');
});

test('resolveItemFromInventory returns error for no item specified', () => {
  const parsed = { itemId: null, itemIdentifier: null };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_ITEM');
});

test('resolveItemFromInventory returns error for no itemLookup', () => {
  const parsed = { itemId: null, itemIdentifier: 'sword' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory()
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_ITEM_LOOKUP');
});

test('resolveItemFromInventory returns error for item not found by name', () => {
  const parsed = { itemId: null, itemIdentifier: 'nonexistent' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_NOT_IN_INVENTORY');
});

test('resolveItemFromInventory returns ambiguous error for multiple matches', () => {
  // Create inventory with two items that both match "sword"
  const inventory = [
    { itemId: 1, quantity: 3 },
    { itemId: 4, quantity: 1 }
  ];
  const parsed = { itemId: null, itemIdentifier: 'sword' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: inventory,
    itemLookup
  });
  assert(result.success === false);
  assert(result.errorCode === 'AMBIGUOUS_ITEM');
});

test('resolveItemFromInventory uses function-based itemLookup', () => {
  const parsed = { itemId: null, itemIdentifier: 'iron sword' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup: (id) => itemLookup[id]
  });
  assert(result.success === true);
  assert(result.itemId === 1);
});

test('resolveItemFromInventory resolves by numeric ID string', () => {
  const parsed = { itemId: null, itemIdentifier: '5' };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 5);
});

test('resolveItemFromInventory returns availableQuantity correctly', () => {
  const parsed = { itemId: 5, itemIdentifier: null };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: createTestInventory(),
    itemLookup
  });
  assert(result.success === true);
  assert(result.availableQuantity === 10);
});

test('resolveItemFromInventory defaults quantity to 1 when missing', () => {
  const inventory = [{ itemId: 1 }]; // no quantity field
  const parsed = { itemId: 1, itemIdentifier: null };
  const result = sellCommand.resolveItemFromInventory(parsed, {
    playerInventory: inventory,
    itemLookup
  });
  assert(result.success === true);
  assert(result.availableQuantity === 1);
});

// ==========================================
// executeSell Tests
// ==========================================

console.log('\n--- executeSell Tests ---');

asyncTest('executeSell succeeds with valid inputs', async () => {
  setupTestShop(1, createTestShop());

  const result = await sellCommand.executeSell(1, 1, {
    itemId: 1,
    quantity: 1,
    baseValue: 100,
    availableQuantity: 3,
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 1);
  assert(result.itemName === 'Iron Sword');
  assert(result.quantity === 1);
  assert(result.unitPrice === 50, `Expected 50 but got ${result.unitPrice}`); // 100 * 0.5 sell multiplier
  assert(result.totalPrice === 50);
});

asyncTest('executeSell calculates price with sell multiplier', async () => {
  setupTestShop(2, createTestShop());

  const result = await sellCommand.executeSell(1, 2, {
    itemId: 2,
    quantity: 1,
    baseValue: 500,
    availableQuantity: 1,
    itemLookup
  });
  assert(result.success === true);
  assert(result.unitPrice === 250); // 500 * 0.5
  assert(result.totalPrice === 250);
});

asyncTest('executeSell uses shop item sell price override', async () => {
  setupTestShop(3, createTestShop());

  const result = await sellCommand.executeSell(1, 3, {
    itemId: 10,
    quantity: 1,
    baseValue: 750,
    availableQuantity: 1,
    itemLookup
  });
  assert(result.success === true);
  assert(result.unitPrice === 400, `Expected 400 but got ${result.unitPrice}`); // Override sellPrice
  assert(result.totalPrice === 400);
});

asyncTest('executeSell handles multi-quantity sale', async () => {
  setupTestShop(4, createTestShop());

  const result = await sellCommand.executeSell(1, 4, {
    itemId: 1,
    quantity: 3,
    baseValue: 100,
    availableQuantity: 5,
    itemLookup
  });
  assert(result.success === true);
  assert(result.quantity === 3);
  assert(result.unitPrice === 50);
  assert(result.totalPrice === 150);
});

asyncTest('executeSell fails for invalid character ID', async () => {
  setupTestShop(5, createTestShop());

  const result = await sellCommand.executeSell(0, 5, {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeSell fails for invalid NPC ID', async () => {
  const result = await sellCommand.executeSell(1, 0, {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('executeSell fails for non-existent shop', async () => {
  shopInventoryService.reset();

  const result = await sellCommand.executeSell(1, 999, {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_NOT_FOUND');
});

asyncTest('executeSell fails for closed shop', async () => {
  const shopData = createTestShop();
  shopData.isOpen = false;
  setupTestShop(6, shopData);

  const result = await sellCommand.executeSell(1, 6, {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_CLOSED');
});

asyncTest('executeSell fails for no item specified', async () => {
  setupTestShop(7, createTestShop());

  const result = await sellCommand.executeSell(1, 7, {
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_ITEM');
});

asyncTest('executeSell fails for invalid quantity', async () => {
  setupTestShop(8, createTestShop());

  const result = await sellCommand.executeSell(1, 8, {
    itemId: 1,
    quantity: -1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_QUANTITY');
});

asyncTest('executeSell fails for zero quantity', async () => {
  setupTestShop(9, createTestShop());

  const result = await sellCommand.executeSell(1, 9, {
    itemId: 1,
    quantity: 0,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_QUANTITY');
});

asyncTest('executeSell fails when player has insufficient quantity', async () => {
  setupTestShop(10, createTestShop());

  const result = await sellCommand.executeSell(1, 10, {
    itemId: 1,
    quantity: 5,
    baseValue: 100,
    availableQuantity: 3
  });
  assert(result.success === false);
  assert(result.errorCode === 'INSUFFICIENT_QUANTITY');
  assert(result.available === 3);
  assert(result.requested === 5);
});

asyncTest('executeSell fails for no base value', async () => {
  setupTestShop(11, createTestShop());

  const result = await sellCommand.executeSell(1, 11, {
    itemId: 1,
    quantity: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_BASE_VALUE');
});

asyncTest('executeSell fails for negative base value', async () => {
  setupTestShop(12, createTestShop());

  const result = await sellCommand.executeSell(1, 12, {
    itemId: 1,
    quantity: 1,
    baseValue: -100
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_BASE_VALUE');
});

asyncTest('executeSell fails when item has zero sell value', async () => {
  setupTestShop(13, createTestShop());

  // Item 9 has basePrice 0
  const result = await sellCommand.executeSell(1, 13, {
    itemId: 9,
    quantity: 1,
    baseValue: 0
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_VALUE');
});

asyncTest('executeSell fails when shop lacks currency', async () => {
  const shopData = createTestShop();
  shopData.currency = 10; // Only 10 copper
  setupTestShop(14, shopData);

  const result = await sellCommand.executeSell(1, 14, {
    itemId: 1,
    quantity: 1,
    baseValue: 100 // 50 copper sell price, but shop only has 10
  });
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_BROKE' || result.error.includes('currency'));
});

asyncTest('executeSell calculates sell price for items not in shop inventory', async () => {
  setupTestShop(15, createTestShop());

  // Item 11 (Ruby Ring) is not in the shop's items list
  const result = await sellCommand.executeSell(1, 15, {
    itemId: 11,
    quantity: 1,
    baseValue: 200,
    availableQuantity: 2,
    itemLookup
  });
  assert(result.success === true);
  assert(result.unitPrice === 100); // 200 * 0.5 sell multiplier
  assert(result.totalPrice === 100);
  assert(result.itemName === 'Ruby Ring');
});

asyncTest('executeSell calls onCurrencyAdd callback', async () => {
  setupTestShop(16, createTestShop());

  let callbackCalled = false;
  let callbackArgs = {};

  const result = await sellCommand.executeSell(1, 16, {
    itemId: 1,
    quantity: 1,
    baseValue: 100,
    availableQuantity: 3,
    onCurrencyAdd: async (charId, amount) => {
      callbackCalled = true;
      callbackArgs = { charId, amount };
    }
  });
  assert(result.success === true);
  assert(callbackCalled === true);
  assert(callbackArgs.charId === 1);
  assert(callbackArgs.amount === 50);
});

asyncTest('executeSell calls onItemRemove callback', async () => {
  setupTestShop(17, createTestShop());

  let callbackCalled = false;
  let callbackArgs = {};

  const result = await sellCommand.executeSell(1, 17, {
    itemId: 1,
    quantity: 2,
    baseValue: 100,
    availableQuantity: 3,
    onItemRemove: async (charId, iId, qty) => {
      callbackCalled = true;
      callbackArgs = { charId, itemId: iId, quantity: qty };
    }
  });
  assert(result.success === true);
  assert(callbackCalled === true);
  assert(callbackArgs.charId === 1);
  assert(callbackArgs.itemId === 1);
  assert(callbackArgs.quantity === 2);
});

asyncTest('executeSell handles callback errors gracefully', async () => {
  setupTestShop(18, createTestShop());

  const result = await sellCommand.executeSell(1, 18, {
    itemId: 1,
    quantity: 1,
    baseValue: 100,
    availableQuantity: 3,
    onCurrencyAdd: async () => { throw new Error('callback error'); },
    onItemRemove: async () => { throw new Error('callback error'); }
  });
  assert(result.success === true); // Still succeeds despite callback errors
});

asyncTest('executeSell with sellAll uses availableQuantity', async () => {
  setupTestShop(19, createTestShop());

  const result = await sellCommand.executeSell(1, 19, {
    itemId: 1,
    sellAll: true,
    baseValue: 100,
    availableQuantity: 5
  });
  assert(result.success === true);
  assert(result.quantity === 5);
  assert(result.totalPrice === 250); // 5 * 50
});

asyncTest('executeSell defaults quantity to 1 when not specified', async () => {
  setupTestShop(20, createTestShop());

  const result = await sellCommand.executeSell(1, 20, {
    itemId: 1,
    baseValue: 100,
    availableQuantity: 3
  });
  assert(result.success === true);
  assert(result.quantity === 1);
});

asyncTest('executeSell uses item lookup function', async () => {
  setupTestShop(21, createTestShop());

  const result = await sellCommand.executeSell(1, 21, {
    itemId: 1,
    quantity: 1,
    baseValue: 100,
    availableQuantity: 3,
    itemLookup: (id) => itemLookup[id]
  });
  assert(result.success === true);
  assert(result.itemName === 'Iron Sword');
});

asyncTest('executeSell updates shop stock for items in shop inventory', async () => {
  setupTestShop(22, createTestShop());

  // Sell iron sword (item 1, starts at stock 10, maxStock 50)
  const result = await sellCommand.executeSell(1, 22, {
    itemId: 1,
    quantity: 2,
    baseValue: 100,
    availableQuantity: 5
  });
  assert(result.success === true);
  assert(result.newShopStock === 12, `Expected 12 but got ${result.newShopStock}`);
});

// ==========================================
// executeSellCommand Tests
// ==========================================

console.log('\n--- executeSellCommand Tests ---');

asyncTest('executeSellCommand succeeds with "sell iron sword"', async () => {
  setupTestShop(30, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 30, 'sell iron sword', {
    playerInventory: createTestInventory(),
    itemLookup,
    baseValueLookup: { 1: 100, 2: 500, 5: 200, 11: 200, 12: 50 }
  });
  assert(result.success === true);
  assert(result.isSellCommand === true);
  assert(result.itemId === 1);
  assert(result.quantity === 1);
  assert(result.unitPrice === 50);
});

asyncTest('executeSellCommand succeeds with "sell #1 2"', async () => {
  setupTestShop(31, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 31, 'sell #1 2', {
    playerInventory: createTestInventory(),
    itemLookup,
    baseValueLookup: { 1: 100 }
  });
  assert(result.success === true);
  assert(result.quantity === 2);
  assert(result.totalPrice === 100);
});

asyncTest('executeSellCommand succeeds with "sell all mana potion"', async () => {
  setupTestShop(32, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 32, 'sell all mana potion', {
    playerInventory: createTestInventory(),
    itemLookup,
    baseValueLookup: { 5: 200 }
  });
  assert(result.success === true);
  assert(result.quantity === 10); // Player has 10 mana potions
});

asyncTest('executeSellCommand returns isSellCommand false for non-sell input', async () => {
  const result = await sellCommand.executeSellCommand(1, 1, 'buy sword', {});
  assert(result.success === false);
  assert(result.isSellCommand === false);
});

asyncTest('executeSellCommand returns parse error for bare "sell"', async () => {
  const result = await sellCommand.executeSellCommand(1, 1, 'sell', {});
  assert(result.success === false);
  assert(result.isSellCommand === true);
  assert(result.errorCode === 'PARSE_ERROR');
});

asyncTest('executeSellCommand fails when item not in inventory', async () => {
  setupTestShop(33, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 33, 'sell dragon scale mail', {
    playerInventory: createTestInventory(), // no item 8 in inventory
    itemLookup,
    baseValueLookup: { 8: 25000 }
  });
  assert(result.success === false);
  assert(result.isSellCommand === true);
  assert(result.errorCode === 'ITEM_NOT_IN_INVENTORY');
});

asyncTest('executeSellCommand fails when base value not available', async () => {
  setupTestShop(34, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 34, 'sell iron sword', {
    playerInventory: createTestInventory(),
    itemLookup
    // No baseValueLookup provided
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_BASE_VALUE');
});

asyncTest('executeSellCommand uses getBaseValue function', async () => {
  setupTestShop(35, createTestShop());

  const baseValues = { 1: 100 };
  const result = await sellCommand.executeSellCommand(1, 35, 'sell iron sword', {
    playerInventory: createTestInventory(),
    itemLookup,
    getBaseValue: (id) => baseValues[id]
  });
  assert(result.success === true);
  assert(result.unitPrice === 50);
});

asyncTest('executeSellCommand uses inventoryItem.baseValue as fallback', async () => {
  setupTestShop(36, createTestShop());

  const inventory = [{ itemId: 1, quantity: 3, baseValue: 100 }];
  const result = await sellCommand.executeSellCommand(1, 36, 'sell iron sword', {
    playerInventory: inventory,
    itemLookup
  });
  assert(result.success === true);
  assert(result.unitPrice === 50);
});

asyncTest('executeSellCommand with "vend" alias', async () => {
  setupTestShop(37, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 37, 'vend iron sword', {
    playerInventory: createTestInventory(),
    itemLookup,
    baseValueLookup: { 1: 100 }
  });
  assert(result.success === true);
});

asyncTest('executeSellCommand with "pawn" alias', async () => {
  setupTestShop(38, createTestShop());

  const result = await sellCommand.executeSellCommand(1, 38, 'pawn leather armor', {
    playerInventory: createTestInventory(),
    itemLookup,
    baseValueLookup: { 2: 500 }
  });
  assert(result.success === true);
  assert(result.itemName === 'Leather Armor');
});

// ==========================================
// formatSellResult Tests
// ==========================================

console.log('\n--- formatSellResult Tests ---');

test('formatSellResult formats single item sale', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemName: 'Iron Sword',
    itemId: 1,
    quantity: 1,
    unitPrice: 50,
    totalPrice: 50
  });
  assert(result.includes('Iron Sword'));
  assert(result.includes('sold'));
  assert(result.includes('50c'));
});

test('formatSellResult formats multi-quantity sale', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemName: 'Health Potion',
    itemId: 3,
    quantity: 5,
    unitPrice: 25,
    totalPrice: 125
  });
  assert(result.includes('5x'));
  assert(result.includes('Health Potion'));
  assert(result.includes('each'));
});

test('formatSellResult shows error message on failure', () => {
  const result = sellCommand.formatSellResult({
    success: false,
    error: 'Shop is closed'
  });
  assert(result === 'Shop is closed');
});

test('formatSellResult handles null result', () => {
  const result = sellCommand.formatSellResult(null);
  assert(result === 'Sale failed.');
});

test('formatSellResult handles missing itemName', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemId: 1,
    quantity: 1,
    unitPrice: 50,
    totalPrice: 50
  });
  assert(result.includes('Item #1'));
});

test('formatSellResult shows stock when option enabled', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemName: 'Iron Sword',
    itemId: 1,
    quantity: 1,
    unitPrice: 50,
    totalPrice: 50,
    newShopStock: 12
  }, { showStock: true });
  assert(result.includes('12'));
  assert(result.includes('stock'));
});

test('formatSellResult hides stock when option not set', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemName: 'Iron Sword',
    itemId: 1,
    quantity: 1,
    unitPrice: 50,
    totalPrice: 50,
    newShopStock: 12
  });
  assert(!result.includes('stock'));
});

test('formatSellResult formats gold prices correctly', () => {
  const result = sellCommand.formatSellResult({
    success: true,
    itemName: 'Dragon Scale',
    itemId: 8,
    quantity: 1,
    unitPrice: 12500,
    totalPrice: 12500
  });
  assert(result.includes('Dragon Scale'));
  assert(result.includes('sold'));
});

// ==========================================
// formatPrice Tests
// ==========================================

console.log('\n--- formatPrice Tests ---');

test('formatPrice formats 0 as "Free"', () => {
  assert(sellCommand.formatPrice(0) === 'Free');
});

test('formatPrice formats copper amounts', () => {
  const result = sellCommand.formatPrice(50);
  assert(result.includes('50') && result.includes('c'));
});

test('formatPrice formats silver amounts', () => {
  const result = sellCommand.formatPrice(500);
  assert(result.includes('5') && result.includes('s'));
});

test('formatPrice formats gold amounts', () => {
  const result = sellCommand.formatPrice(25000);
  assert(result.includes('2') && result.includes('g'));
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getSellAliases returns array of aliases', () => {
  const aliases = sellCommand.getSellAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('sell'));
  assert(aliases.includes('vend'));
  assert(aliases.includes('pawn'));
});

test('getSellPrefixes returns array of prefixes', () => {
  const prefixes = sellCommand.getSellPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('sell '));
  assert(prefixes.includes('vend '));
  assert(prefixes.includes('pawn '));
});

test('addSellAlias adds new alias', () => {
  const result = sellCommand.addSellAlias('offload');
  assert(result === true);
  assert(sellCommand.SELL_ALIASES.includes('offload'));
  assert(sellCommand.isSellCommand('offload sword') === false); // not a prefix yet
  assert(sellCommand.isSellCommand('offload') === true); // it is an alias
});

test('addSellAlias rejects duplicate alias', () => {
  const result = sellCommand.addSellAlias('sell');
  assert(result === false);
});

test('addSellAlias rejects null/undefined', () => {
  assert(sellCommand.addSellAlias(null) === false);
  assert(sellCommand.addSellAlias(undefined) === false);
  assert(sellCommand.addSellAlias('') === false);
});

test('addSellPrefix adds new prefix', () => {
  const result = sellCommand.addSellPrefix('hawk ');
  assert(result === true);
  assert(sellCommand.isSellCommand('hawk sword') === true);
});

test('addSellPrefix rejects duplicate prefix', () => {
  const result = sellCommand.addSellPrefix('sell ');
  assert(result === false);
});

test('addSellPrefix rejects null/undefined', () => {
  assert(sellCommand.addSellPrefix(null) === false);
  assert(sellCommand.addSellPrefix(undefined) === false);
  assert(sellCommand.addSellPrefix('') === false);
});

test('addSellPrefix handles trailing space normalization', () => {
  // Adding "dump" should work and be checked with space
  const result = sellCommand.addSellPrefix('dump');
  assert(result === true);
  assert(sellCommand.isSellCommand('dump sword') === true);
});

test('getSellAliases returns a copy (not reference)', () => {
  const aliases1 = sellCommand.getSellAliases();
  const aliases2 = sellCommand.getSellAliases();
  assert(aliases1 !== aliases2);
});

test('getSellPrefixes returns a copy (not reference)', () => {
  const prefixes1 = sellCommand.getSellPrefixes();
  const prefixes2 = sellCommand.getSellPrefixes();
  assert(prefixes1 !== prefixes2);
});

// ==========================================
// Edge Case Tests
// ==========================================

console.log('\n--- Edge Case Tests ---');

test('parseSellCommand handles very long input', () => {
  const longName = 'a'.repeat(200);
  const result = sellCommand.parseSellCommand(`sell ${longName}`);
  assert(result.isSell === true);
  assert(result.itemIdentifier === longName);
});

test('parseSellCommand handles special characters in item name', () => {
  const result = sellCommand.parseSellCommand("sell king's crown");
  assert(result.isSell === true);
  assert(result.itemIdentifier === "king's crown");
});

asyncTest('executeSell handles non-integer quantity gracefully', async () => {
  setupTestShop(40, createTestShop());

  const result = await sellCommand.executeSell(1, 40, {
    itemId: 1,
    quantity: 1.5,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_QUANTITY');
});

asyncTest('executeSell handles string character ID', async () => {
  setupTestShop(41, createTestShop());

  const result = await sellCommand.executeSell('abc', 41, {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeSell handles string NPC ID', async () => {
  const result = await sellCommand.executeSell(1, 'abc', {
    itemId: 1,
    quantity: 1,
    baseValue: 100
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

// Run all async tests and report
Promise.all(asyncTests).then(() => {
  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
});
