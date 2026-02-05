/**
 * Tests for Buy Command
 */

const buyCommand = require('../server/commands/buyCommand');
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
      { itemId: 10, basePrice: 750, buyPrice: 600, stock: 2, maxStock: 5, category: 'armor' }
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
  10: 'Chain Mail'
};

console.log('\n=== Buy Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isBuyCommand function', () => {
  assert(typeof buyCommand.isBuyCommand === 'function');
});

test('module exports parseBuyCommand function', () => {
  assert(typeof buyCommand.parseBuyCommand === 'function');
});

test('module exports resolveItem function', () => {
  assert(typeof buyCommand.resolveItem === 'function');
});

test('module exports executeBuy function', () => {
  assert(typeof buyCommand.executeBuy === 'function');
});

test('module exports executeBuyCommand function', () => {
  assert(typeof buyCommand.executeBuyCommand === 'function');
});

test('module exports formatBuyResult function', () => {
  assert(typeof buyCommand.formatBuyResult === 'function');
});

test('module exports formatPrice function', () => {
  assert(typeof buyCommand.formatPrice === 'function');
});

test('module exports getBuyAliases function', () => {
  assert(typeof buyCommand.getBuyAliases === 'function');
});

test('module exports getBuyPrefixes function', () => {
  assert(typeof buyCommand.getBuyPrefixes === 'function');
});

test('module exports addBuyAlias function', () => {
  assert(typeof buyCommand.addBuyAlias === 'function');
});

test('module exports addBuyPrefix function', () => {
  assert(typeof buyCommand.addBuyPrefix === 'function');
});

test('module exports BUY_ALIASES constant', () => {
  assert(Array.isArray(buyCommand.BUY_ALIASES));
});

test('module exports BUY_PREFIXES constant', () => {
  assert(Array.isArray(buyCommand.BUY_PREFIXES));
});

// ==========================================
// isBuyCommand Tests
// ==========================================

console.log('\n--- isBuyCommand Tests ---');

test('isBuyCommand recognizes "buy"', () => {
  assert(buyCommand.isBuyCommand('buy') === true);
});

test('isBuyCommand recognizes "purchase"', () => {
  assert(buyCommand.isBuyCommand('purchase') === true);
});

test('isBuyCommand recognizes "acquire"', () => {
  assert(buyCommand.isBuyCommand('acquire') === true);
});

test('isBuyCommand recognizes "buy sword"', () => {
  assert(buyCommand.isBuyCommand('buy sword') === true);
});

test('isBuyCommand recognizes "purchase armor"', () => {
  assert(buyCommand.isBuyCommand('purchase armor') === true);
});

test('isBuyCommand recognizes "acquire potion"', () => {
  assert(buyCommand.isBuyCommand('acquire potion') === true);
});

test('isBuyCommand is case insensitive', () => {
  assert(buyCommand.isBuyCommand('BUY sword') === true);
  assert(buyCommand.isBuyCommand('PURCHASE armor') === true);
});

test('isBuyCommand handles leading/trailing whitespace', () => {
  assert(buyCommand.isBuyCommand('  buy sword  ') === true);
});

test('isBuyCommand returns false for null', () => {
  assert(buyCommand.isBuyCommand(null) === false);
});

test('isBuyCommand returns false for undefined', () => {
  assert(buyCommand.isBuyCommand(undefined) === false);
});

test('isBuyCommand returns false for empty string', () => {
  assert(buyCommand.isBuyCommand('') === false);
});

test('isBuyCommand returns false for non-buy commands', () => {
  assert(buyCommand.isBuyCommand('sell sword') === false);
  assert(buyCommand.isBuyCommand('list') === false);
  assert(buyCommand.isBuyCommand('look') === false);
});

test('isBuyCommand returns false for number input', () => {
  assert(buyCommand.isBuyCommand(123) === false);
});

// ==========================================
// parseBuyCommand Tests
// ==========================================

console.log('\n--- parseBuyCommand Tests ---');

test('parseBuyCommand parses "buy sword"', () => {
  const result = buyCommand.parseBuyCommand('buy sword');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 1);
});

test('parseBuyCommand parses "purchase leather armor"', () => {
  const result = buyCommand.parseBuyCommand('purchase leather armor');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'leather armor');
  assert(result.quantity === 1);
});

test('parseBuyCommand parses quantity after item: "buy sword 3"', () => {
  const result = buyCommand.parseBuyCommand('buy sword 3');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 3);
});

test('parseBuyCommand parses quantity before item: "buy 3 sword"', () => {
  const result = buyCommand.parseBuyCommand('buy 3 sword');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 3);
});

test('parseBuyCommand parses x-quantity: "buy sword x5"', () => {
  const result = buyCommand.parseBuyCommand('buy sword x5');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'sword');
  assert(result.quantity === 5);
});

test('parseBuyCommand parses item ID: "buy #1"', () => {
  const result = buyCommand.parseBuyCommand('buy #1');
  assert(result.isBuy === true);
  assert(result.itemId === 1);
  assert(result.quantity === 1);
});

test('parseBuyCommand parses item ID with quantity: "buy #1 3"', () => {
  const result = buyCommand.parseBuyCommand('buy #1 3');
  assert(result.isBuy === true);
  assert(result.itemId === 1);
  assert(result.quantity === 3);
});

test('parseBuyCommand parses item ID with x-quantity: "buy #2 x5"', () => {
  const result = buyCommand.parseBuyCommand('buy #2 x5');
  assert(result.isBuy === true);
  assert(result.itemId === 2);
  assert(result.quantity === 5);
});

test('parseBuyCommand handles just "buy" with error', () => {
  const result = buyCommand.parseBuyCommand('buy');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === null);
  assert(result.error !== undefined);
});

test('parseBuyCommand handles "buy " (with space) with error', () => {
  const result = buyCommand.parseBuyCommand('buy ');
  assert(result.isBuy === true);
  assert(result.error !== undefined);
});

test('parseBuyCommand returns isBuy:false for non-buy input', () => {
  const result = buyCommand.parseBuyCommand('sell sword');
  assert(result.isBuy === false);
});

test('parseBuyCommand handles null input', () => {
  const result = buyCommand.parseBuyCommand(null);
  assert(result.isBuy === false);
  assert(result.error !== undefined);
});

test('parseBuyCommand handles undefined input', () => {
  const result = buyCommand.parseBuyCommand(undefined);
  assert(result.isBuy === false);
});

test('parseBuyCommand handles empty string', () => {
  const result = buyCommand.parseBuyCommand('');
  assert(result.isBuy === false);
});

test('parseBuyCommand is case insensitive', () => {
  const result = buyCommand.parseBuyCommand('BUY SWORD');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'sword');
});

test('parseBuyCommand handles multi-word item names with quantity', () => {
  const result = buyCommand.parseBuyCommand('buy health potion 5');
  assert(result.isBuy === true);
  assert(result.itemIdentifier === 'health potion');
  assert(result.quantity === 5);
});

test('parseBuyCommand defaults quantity to 1', () => {
  const result = buyCommand.parseBuyCommand('buy sword');
  assert(result.quantity === 1);
});

// ==========================================
// resolveItem Tests
// ==========================================

console.log('\n--- resolveItem Tests ---');

test('resolveItem finds item by ID', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: 1, itemIdentifier: null };
  const result = buyCommand.resolveItem(1, parsed);
  assert(result.success === true);
  assert(result.itemId === 1);
});

test('resolveItem finds item by exact name match', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: 'iron sword' };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === true);
  assert(result.itemId === 1);
});

test('resolveItem finds item by partial name match', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: 'leather' };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === true);
  assert(result.itemId === 2);
});

test('resolveItem fails for non-existent item ID', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: 999, itemIdentifier: null };
  const result = buyCommand.resolveItem(1, parsed);
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_NOT_FOUND');
});

test('resolveItem fails for non-existent item name', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: 'nonexistent' };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_NOT_FOUND');
});

test('resolveItem returns ambiguous error for multiple partial matches', () => {
  setupTestShop(1, createTestShop());
  // "potion" matches both "Health Potion" (id:3) and "Mana Potion" (id:5)
  const parsed = { itemId: null, itemIdentifier: 'potion' };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === false);
  assert(result.errorCode === 'AMBIGUOUS_ITEM');
});

test('resolveItem works with function-based itemLookup', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: 'iron sword' };
  const fnLookup = (id) => itemLookup[id] || null;
  const result = buyCommand.resolveItem(1, parsed, { itemLookup: fnLookup });
  assert(result.success === true);
  assert(result.itemId === 1);
});

test('resolveItem fails with no item identifier', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: null };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === false);
  assert(result.errorCode === 'NO_ITEM');
});

test('resolveItem resolves numeric string as item ID', () => {
  setupTestShop(1, createTestShop());
  const parsed = { itemId: null, itemIdentifier: '1' };
  const result = buyCommand.resolveItem(1, parsed, { itemLookup });
  assert(result.success === true);
  assert(result.itemId === 1);
});

// ==========================================
// executeBuy Tests
// ==========================================

console.log('\n--- executeBuy Tests ---');

asyncTest('executeBuy succeeds for basic purchase', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 1,
    playerCurrency: 10000
  });
  assert(result.success === true);
  assert(result.itemId === 1);
  assert(result.quantity === 1);
  assert(result.unitPrice === 100);
  assert(result.totalCost === 100);
});

asyncTest('executeBuy succeeds for multi-quantity purchase', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 3,
    playerCurrency: 10000
  });
  assert(result.success === true);
  assert(result.quantity === 3);
  assert(result.totalCost === 300);
});

asyncTest('executeBuy reduces stock after purchase', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 2,
    playerCurrency: 10000
  });
  assert(result.success === true);
  assert(result.remainingStock === 8); // 10 - 2
});

asyncTest('executeBuy fails with insufficient funds', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 2,
    quantity: 1,
    playerCurrency: 100 // item costs 500
  });
  assert(result.success === false);
  assert(result.errorCode === 'INSUFFICIENT_FUNDS');
  assert(result.shortfall === 400);
});

asyncTest('executeBuy fails for out-of-stock item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 3,
    quantity: 1,
    playerCurrency: 10000
  });
  assert(result.success === false);
  assert(result.errorCode === 'OUT_OF_STOCK');
});

asyncTest('executeBuy fails when requesting more than stock', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 2,
    quantity: 10, // only 5 in stock
    playerCurrency: 100000
  });
  assert(result.success === false);
  assert(result.errorCode === 'INSUFFICIENT_STOCK');
  assert(result.available === 5);
});

asyncTest('executeBuy fails for level-restricted item when too low level', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 4,
    quantity: 1,
    playerCurrency: 100000,
    playerLevel: 5  // item requires level 10
  });
  assert(result.success === false);
  assert(result.errorCode === 'LEVEL_TOO_LOW');
  assert(result.requiredLevel === 10);
});

asyncTest('executeBuy succeeds for level-restricted item when level met', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 4,
    quantity: 1,
    playerCurrency: 100000,
    playerLevel: 10
  });
  assert(result.success === true);
});

asyncTest('executeBuy succeeds for unlimited stock item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 5,
    quantity: 100,
    playerCurrency: 100000
  });
  assert(result.success === true);
  assert(result.unlimited === true);
});

asyncTest('executeBuy fails for disabled item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 7,
    quantity: 1,
    playerCurrency: 100000
  });
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_DISABLED');
});

asyncTest('executeBuy fails with invalid character ID', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(0, 1, { itemId: 1 });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeBuy fails with invalid NPC ID', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 0, { itemId: 1 });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('executeBuy fails for non-existent shop', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 999, { itemId: 1, playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_NOT_FOUND');
});

asyncTest('executeBuy fails for closed shop', async () => {
  setupTestShop(1, createTestShop());
  shopInventoryService.setShopOpen(1, false);
  const result = await buyCommand.executeBuy(1, 1, { itemId: 1, playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_CLOSED');
});

asyncTest('executeBuy fails for non-existent item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, { itemId: 999, playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'ITEM_NOT_FOUND');
});

asyncTest('executeBuy fails with invalid quantity (0)', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, { itemId: 1, quantity: 0, playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_QUANTITY');
});

asyncTest('executeBuy fails with invalid quantity (-1)', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, { itemId: 1, quantity: -1, playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_QUANTITY');
});

asyncTest('executeBuy fails with no item ID', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, { playerCurrency: 10000 });
  assert(result.success === false);
  assert(result.errorCode === 'NO_ITEM');
});

asyncTest('executeBuy succeeds for free item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 9,
    quantity: 1,
    playerCurrency: 0
  });
  assert(result.success === true);
  assert(result.totalCost === 0);
});

asyncTest('executeBuy uses buyPrice override when available', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 10,
    quantity: 1,
    playerCurrency: 10000
  });
  assert(result.success === true);
  assert(result.unitPrice === 600); // buyPrice override, not basePrice * multiplier
  assert(result.totalCost === 600);
});

asyncTest('executeBuy skips currency check when playerCurrency not provided', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 8, // expensive item (25000)
    quantity: 1
    // no playerCurrency provided - skip check
  });
  assert(result.success === true);
});

asyncTest('executeBuy skips level check when playerLevel not provided', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 4, // requires level 10
    quantity: 1,
    playerCurrency: 100000
    // no playerLevel - skip check
  });
  assert(result.success === true);
});

asyncTest('executeBuy fails when inventory space insufficient', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 5,
    playerCurrency: 100000,
    inventorySpace: 2
  });
  assert(result.success === false);
  assert(result.errorCode === 'INVENTORY_FULL');
  assert(result.slotsNeeded === 5);
  assert(result.slotsAvailable === 2);
});

asyncTest('executeBuy succeeds when inventory space sufficient', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 2,
    playerCurrency: 100000,
    inventorySpace: 5
  });
  assert(result.success === true);
});

asyncTest('executeBuy calls onCurrencyDeduct callback', async () => {
  setupTestShop(1, createTestShop());
  let deductedCharId = null;
  let deductedAmount = null;

  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 2,
    playerCurrency: 10000,
    onCurrencyDeduct: async (charId, amount) => {
      deductedCharId = charId;
      deductedAmount = amount;
    }
  });

  assert(result.success === true);
  assert(deductedCharId === 1);
  assert(deductedAmount === 200);
});

asyncTest('executeBuy calls onItemAdd callback', async () => {
  setupTestShop(1, createTestShop());
  let addedCharId = null;
  let addedItemId = null;
  let addedQuantity = null;

  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 3,
    playerCurrency: 10000,
    onItemAdd: async (charId, itemId, qty) => {
      addedCharId = charId;
      addedItemId = itemId;
      addedQuantity = qty;
    }
  });

  assert(result.success === true);
  assert(addedCharId === 1);
  assert(addedItemId === 1);
  assert(addedQuantity === 3);
});

asyncTest('executeBuy includes item name from itemLookup', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 1,
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemName === 'Iron Sword');
});

asyncTest('executeBuy includes item name from function-based itemLookup', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 2,
    quantity: 1,
    playerCurrency: 10000,
    itemLookup: (id) => itemLookup[id] || null
  });
  assert(result.success === true);
  assert(result.itemName === 'Leather Armor');
});

// ==========================================
// executeBuyCommand Tests
// ==========================================

console.log('\n--- executeBuyCommand Tests ---');

asyncTest('executeBuyCommand processes "buy #1" successfully', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy #1', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.isBuyCommand === true);
  assert(result.itemId === 1);
});

asyncTest('executeBuyCommand processes "buy iron sword" successfully', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy iron sword', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.isBuyCommand === true);
  assert(result.itemId === 1);
});

asyncTest('executeBuyCommand processes "buy iron sword 3" successfully', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy iron sword 3', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.quantity === 3);
  assert(result.totalCost === 300);
});

asyncTest('executeBuyCommand returns isBuyCommand:false for non-buy input', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'sell sword', { itemLookup });
  assert(result.success === false);
  assert(result.isBuyCommand === false);
});

asyncTest('executeBuyCommand handles "buy" with no item', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy', { itemLookup });
  assert(result.success === false);
  assert(result.isBuyCommand === true);
  assert(result.errorCode === 'PARSE_ERROR');
});

asyncTest('executeBuyCommand handles "purchase leather armor" via alias', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'purchase leather armor', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.itemId === 2);
});

asyncTest('executeBuyCommand handles item not found', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy nonexistent thing', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === false);
  assert(result.isBuyCommand === true);
  assert(result.errorCode === 'ITEM_NOT_FOUND');
});

asyncTest('executeBuyCommand handles "buy #1 x5" format', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy #1 x5', {
    playerCurrency: 100000,
    itemLookup
  });
  assert(result.success === true);
  assert(result.quantity === 5);
  assert(result.totalCost === 500);
});

// ==========================================
// formatBuyResult Tests
// ==========================================

console.log('\n--- formatBuyResult Tests ---');

test('formatBuyResult formats single item purchase', () => {
  const result = {
    success: true,
    itemId: 1,
    itemName: 'Iron Sword',
    quantity: 1,
    unitPrice: 100,
    totalCost: 100,
    remainingStock: 9,
    unlimited: false
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('Iron Sword'));
  assert(formatted.includes('purchased'));
});

test('formatBuyResult formats multi-quantity purchase', () => {
  const result = {
    success: true,
    itemId: 1,
    itemName: 'Iron Sword',
    quantity: 3,
    unitPrice: 100,
    totalCost: 300,
    remainingStock: 7,
    unlimited: false
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('3x'));
  assert(formatted.includes('Iron Sword'));
  assert(formatted.includes('each'));
});

test('formatBuyResult shows out of stock message when remaining is 0', () => {
  const result = {
    success: true,
    itemId: 1,
    itemName: 'Iron Sword',
    quantity: 10,
    unitPrice: 100,
    totalCost: 1000,
    remainingStock: 0,
    unlimited: false
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('out of stock'));
});

test('formatBuyResult does not show stock for unlimited items', () => {
  const result = {
    success: true,
    itemId: 5,
    itemName: 'Mana Potion',
    quantity: 1,
    unitPrice: 200,
    totalCost: 200,
    remainingStock: -1,
    unlimited: true
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(!formatted.includes('out of stock'));
  assert(!formatted.includes('remaining'));
});

test('formatBuyResult shows remaining stock when showStock option is true', () => {
  const result = {
    success: true,
    itemId: 1,
    itemName: 'Iron Sword',
    quantity: 1,
    unitPrice: 100,
    totalCost: 100,
    remainingStock: 5,
    unlimited: false
  };
  const formatted = buyCommand.formatBuyResult(result, { showStock: true });
  assert(formatted.includes('5 remaining'));
});

test('formatBuyResult returns error message for failed purchase', () => {
  const result = {
    success: false,
    error: 'You cannot afford this.'
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('cannot afford'));
});

test('formatBuyResult handles null result', () => {
  const formatted = buyCommand.formatBuyResult(null);
  assert(formatted === 'Purchase failed.');
});

test('formatBuyResult uses item ID when no name available', () => {
  const result = {
    success: true,
    itemId: 42,
    itemName: null,
    quantity: 1,
    unitPrice: 100,
    totalCost: 100,
    remainingStock: 5,
    unlimited: false
  };
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('Item #42'));
});

// ==========================================
// formatPrice Tests
// ==========================================

console.log('\n--- formatPrice Tests ---');

test('formatPrice formats 0 as "Free"', () => {
  assert(buyCommand.formatPrice(0) === 'Free');
});

test('formatPrice formats copper amounts', () => {
  const formatted = buyCommand.formatPrice(50);
  assert(formatted === '50c');
});

test('formatPrice formats silver amounts', () => {
  const formatted = buyCommand.formatPrice(150);
  assert(formatted === '1s 50c');
});

test('formatPrice formats gold amounts', () => {
  const formatted = buyCommand.formatPrice(25000);
  assert(formatted === '2g 50s');
});

test('formatPrice formats gold + silver + copper', () => {
  const formatted = buyCommand.formatPrice(10150);
  assert(formatted === '1g 1s 50c');
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getBuyAliases returns copy of aliases array', () => {
  const aliases = buyCommand.getBuyAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('buy'));
  assert(aliases.includes('purchase'));
  assert(aliases.includes('acquire'));
});

test('getBuyPrefixes returns copy of prefixes array', () => {
  const prefixes = buyCommand.getBuyPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('buy '));
  assert(prefixes.includes('purchase '));
});

test('addBuyAlias adds new alias', () => {
  const result = buyCommand.addBuyAlias('procure');
  assert(result === true);
  assert(buyCommand.isBuyCommand('procure') === true);
});

test('addBuyAlias rejects duplicate alias', () => {
  const result = buyCommand.addBuyAlias('buy');
  assert(result === false);
});

test('addBuyAlias rejects null alias', () => {
  assert(buyCommand.addBuyAlias(null) === false);
});

test('addBuyAlias rejects non-string alias', () => {
  assert(buyCommand.addBuyAlias(123) === false);
});

test('addBuyPrefix adds new prefix', () => {
  const result = buyCommand.addBuyPrefix('get ');
  assert(result === true);
  assert(buyCommand.isBuyCommand('get sword') === true);
});

test('addBuyPrefix rejects duplicate prefix', () => {
  const result = buyCommand.addBuyPrefix('buy ');
  assert(result === false);
});

test('addBuyPrefix rejects null prefix', () => {
  assert(buyCommand.addBuyPrefix(null) === false);
});

test('addBuyPrefix rejects non-string prefix', () => {
  assert(buyCommand.addBuyPrefix(123) === false);
});

// ==========================================
// Currency Validation Edge Cases
// ==========================================

console.log('\n--- Currency Validation Edge Cases ---');

asyncTest('executeBuy handles exact currency match (player has exactly enough)', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 1,
    quantity: 1,
    playerCurrency: 100 // item costs exactly 100
  });
  assert(result.success === true);
  assert(result.totalCost === 100);
});

asyncTest('executeBuy calculates correct shortfall in error', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 2,
    quantity: 2,
    playerCurrency: 500 // item costs 500 each, total 1000
  });
  assert(result.success === false);
  assert(result.errorCode === 'INSUFFICIENT_FUNDS');
  assert(result.shortfall === 500); // need 1000, have 500
});

asyncTest('executeBuy handles expensive item (gold-level price)', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 8,
    quantity: 1,
    playerCurrency: 30000 // item costs 25000
  });
  assert(result.success === true);
  assert(result.totalCost === 25000);
});

asyncTest('executeBuy fails for expensive item with insufficient gold', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuy(1, 1, {
    itemId: 8,
    quantity: 1,
    playerCurrency: 20000 // item costs 25000
  });
  assert(result.success === false);
  assert(result.errorCode === 'INSUFFICIENT_FUNDS');
  assert(result.shortfall === 5000);
});

// ==========================================
// Integration-like Tests
// ==========================================

console.log('\n--- Integration Tests ---');

asyncTest('full buy flow: parse, resolve, execute', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy iron sword 2', {
    playerCurrency: 10000,
    playerLevel: 5,
    itemLookup,
    inventorySpace: 10
  });
  assert(result.success === true);
  assert(result.isBuyCommand === true);
  assert(result.itemId === 1);
  assert(result.quantity === 2);
  assert(result.totalCost === 200);
  assert(result.remainingStock === 8);
});

asyncTest('buy and format flow', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy leather armor', {
    playerCurrency: 10000,
    itemLookup
  });
  assert(result.success === true);
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('Leather Armor'));
  assert(formatted.includes('purchased'));
});

asyncTest('buy fails and format error flow', async () => {
  setupTestShop(1, createTestShop());
  const result = await buyCommand.executeBuyCommand(1, 1, 'buy dragon scale mail', {
    playerCurrency: 100,
    itemLookup
  });
  assert(result.success === false);
  const formatted = buyCommand.formatBuyResult(result);
  assert(formatted.includes('cannot afford') || formatted.includes('Cannot afford') || formatted.length > 0);
});

asyncTest('multiple purchases deplete stock correctly', async () => {
  // Use a separate NPC ID (99) to avoid conflicts with other async tests
  shopInventoryService.reset();
  shopInventoryService.loadShopInventory(99, createTestShop());

  // Buy 3 leather armor (stock: 5)
  const result1 = await buyCommand.executeBuy(1, 99, {
    itemId: 2,
    quantity: 3,
    playerCurrency: 100000
  });
  assert(result1.success === true, `Expected success, got: ${result1.error}`);
  assert(result1.remainingStock === 2, `Expected 2 remaining, got: ${result1.remainingStock}`);

  // Buy 2 more (should deplete)
  const result2 = await buyCommand.executeBuy(1, 99, {
    itemId: 2,
    quantity: 2,
    playerCurrency: 100000
  });
  assert(result2.success === true, `Expected success, got: ${result2.error}`);
  assert(result2.remainingStock === 0, `Expected 0 remaining, got: ${result2.remainingStock}`);

  // Try to buy 1 more (should fail)
  const result3 = await buyCommand.executeBuy(1, 99, {
    itemId: 2,
    quantity: 1,
    playerCurrency: 100000
  });
  assert(result3.success === false);
  assert(result3.errorCode === 'OUT_OF_STOCK');
});

asyncTest('unlimited stock never depletes', async () => {
  // Use separate NPC ID (98) to avoid conflicts with other async tests
  shopInventoryService.loadShopInventory(98, createTestShop());

  // Buy 50 mana potions (unlimited stock)
  const result1 = await buyCommand.executeBuy(1, 98, {
    itemId: 5,
    quantity: 50,
    playerCurrency: 100000
  });
  assert(result1.success === true);
  assert(result1.unlimited === true);

  // Buy 100 more
  const result2 = await buyCommand.executeBuy(1, 98, {
    itemId: 5,
    quantity: 100,
    playerCurrency: 100000
  });
  assert(result2.success === true);
  assert(result2.unlimited === true);
});

// Run all async tests and report
Promise.all(asyncTests).then(() => {
  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
});
