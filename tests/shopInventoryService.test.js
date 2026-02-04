/**
 * Tests for Shop Inventory Service
 */

const shopInventoryService = require('../server/services/shopInventoryService');

const {
  SHOP_RESULTS,
  SHOP_EVENTS,
  configure,
  getConfig,
  loadShopInventory,
  getShopInventory,
  hasShop,
  isShopOpen,
  setShopOpen,
  exportShopInventory,
  unloadShop,
  getLoadedShops,
  getShopItems,
  getShopItem,
  addItemToShop,
  removeItemFromShop,
  getShopCategories,
  updateStock,
  setStock,
  checkStock,
  restockShop,
  restockItem,
  calculateBuyPrice,
  calculateSellPrice,
  calculateSellPriceForItem,
  updateItemPrice,
  processPurchase,
  processSale,
  getShopCurrency,
  setShopCurrency,
  createDefaultShopInventory,
  createShopItem,
  getStats,
  reset,
  on,
  off
} = shopInventoryService;

// Test counters
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected truthy value, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected falsy value, got ${value}`);
  }
}

function assertNotNull(value, message = '') {
  if (value === null || value === undefined) {
    throw new Error(`${message} Expected non-null value`);
  }
}

function assertNull(value, message = '') {
  if (value !== null && value !== undefined) {
    throw new Error(`${message} Expected null, got ${value}`);
  }
}

// Reset before each test suite
function beforeEach() {
  reset();
}

console.log('\n=== Shop Inventory Service Tests ===\n');

// ==========================================
// Configuration Tests
// ==========================================
console.log('Configuration Tests:');
beforeEach();

test('configure updates settings', () => {
  beforeEach();
  configure({ defaultBuyMultiplier: 1.5 });
  const config = getConfig();
  assertEqual(config.defaultBuyMultiplier, 1.5);
});

test('getConfig returns copy of config', () => {
  beforeEach();
  const config1 = getConfig();
  config1.defaultBuyMultiplier = 999;
  const config2 = getConfig();
  assertEqual(config2.defaultBuyMultiplier, 1.0); // Should be unchanged
});

test('reset restores default config', () => {
  beforeEach();
  configure({ defaultSellMultiplier: 0.9 });
  reset();
  const config = getConfig();
  assertEqual(config.defaultSellMultiplier, 0.5);
});

// ==========================================
// Shop Inventory Loading Tests
// ==========================================
console.log('\nShop Inventory Loading Tests:');
beforeEach();

test('loadShopInventory with valid JSON object', () => {
  const shopData = {
    isShop: true,
    shopName: 'Test Shop',
    items: [
      { itemId: 1, basePrice: 100, stock: 5 }
    ]
  };

  const result = loadShopInventory(1, shopData);
  assertTrue(result.success);
  assertEqual(result.npcId, 1);
  assertEqual(result.itemCount, 1);
});

test('loadShopInventory with valid JSON string', () => {
  const shopData = JSON.stringify({
    isShop: true,
    shopName: 'String Shop',
    items: [
      { itemId: 1, basePrice: 50 }
    ]
  });

  const result = loadShopInventory(2, shopData);
  assertTrue(result.success);
  assertEqual(result.inventory.shopName, 'String Shop');
});

test('loadShopInventory with invalid NPC ID returns error', () => {
  const result = loadShopInventory(-1, { isShop: true });
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.INVALID_NPC_ID);
});

test('loadShopInventory with null data returns not a shop', () => {
  const result = loadShopInventory(1, null);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.NOT_A_SHOP);
});

test('loadShopInventory with invalid JSON string returns error', () => {
  const result = loadShopInventory(1, 'not valid json');
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.NOT_A_SHOP);
});

test('loadShopInventory normalizes inventory structure', () => {
  const result = loadShopInventory(1, { items: [] });
  assertTrue(result.success);
  assertTrue(result.inventory.isShop);
  assertEqual(result.inventory.buyMultiplier, 1.0);
  assertEqual(result.inventory.sellMultiplier, 0.5);
});

// ==========================================
// Shop Query Tests
// ==========================================
console.log('\nShop Query Tests:');
beforeEach();

test('getShopInventory returns loaded shop', () => {
  loadShopInventory(1, { isShop: true, shopName: 'Test' });
  const inventory = getShopInventory(1);
  assertNotNull(inventory);
  assertEqual(inventory.shopName, 'Test');
});

test('getShopInventory returns null for unloaded shop', () => {
  const inventory = getShopInventory(999);
  assertNull(inventory);
});

test('hasShop returns true for loaded shop', () => {
  loadShopInventory(1, { isShop: true });
  assertTrue(hasShop(1));
});

test('hasShop returns false for unloaded shop', () => {
  assertFalse(hasShop(999));
});

test('isShopOpen returns true for open shop', () => {
  loadShopInventory(1, { isShop: true, isOpen: true });
  const result = isShopOpen(1);
  assertTrue(result.isOpen);
  assertNull(result.reason);
});

test('isShopOpen returns false for closed shop', () => {
  loadShopInventory(1, { isShop: true, isOpen: false });
  const result = isShopOpen(1);
  assertFalse(result.isOpen);
  assertEqual(result.reason, 'Shop is currently closed');
});

test('isShopOpen returns false for non-existent shop', () => {
  const result = isShopOpen(999);
  assertFalse(result.isOpen);
});

test('setShopOpen changes shop status', () => {
  loadShopInventory(1, { isShop: true, isOpen: true });
  const result = setShopOpen(1, false);
  assertTrue(result.success);
  assertFalse(result.isOpen);
  assertFalse(isShopOpen(1).isOpen);
});

test('getLoadedShops returns all shop IDs', () => {
  loadShopInventory(1, { isShop: true });
  loadShopInventory(2, { isShop: true });
  loadShopInventory(3, { isShop: true });
  const shops = getLoadedShops();
  assertEqual(shops.length, 3);
  assertTrue(shops.includes(1));
  assertTrue(shops.includes(2));
  assertTrue(shops.includes(3));
});

test('unloadShop removes shop from memory', () => {
  loadShopInventory(1, { isShop: true });
  assertTrue(hasShop(1));
  unloadShop(1);
  assertFalse(hasShop(1));
});

// ==========================================
// Shop Items Tests
// ==========================================
console.log('\nShop Items Tests:');
beforeEach();

test('getShopItems returns all visible items', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 5 },
      { itemId: 2, basePrice: 200, stock: 3 }
    ]
  });

  const result = getShopItems(1);
  assertTrue(result.success);
  assertEqual(result.itemCount, 2);
});

test('getShopItems filters out hidden items by default', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, basePrice: 100, hidden: false },
      { itemId: 2, basePrice: 200, hidden: true }
    ]
  });

  const result = getShopItems(1);
  assertEqual(result.itemCount, 1);
  assertEqual(result.items[0].itemId, 1);
});

test('getShopItems includes hidden items when requested', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, hidden: false },
      { itemId: 2, hidden: true }
    ]
  });

  const result = getShopItems(1, { includeHidden: true });
  assertEqual(result.itemCount, 2);
});

test('getShopItems filters by category', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, category: 'weapons' },
      { itemId: 2, category: 'armor' },
      { itemId: 3, category: 'weapons' }
    ]
  });

  const result = getShopItems(1, { category: 'weapons' });
  assertEqual(result.itemCount, 2);
});

test('getShopItems calculates effective prices', () => {
  loadShopInventory(1, {
    isShop: true,
    buyMultiplier: 1.0,
    sellMultiplier: 0.5,
    items: [
      { itemId: 1, basePrice: 100, stock: 5 }
    ]
  });

  const result = getShopItems(1);
  assertEqual(result.items[0].effectiveBuyPrice, 100);
  assertEqual(result.items[0].effectiveSellPrice, 50);
});

test('getShopItem returns specific item', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, basePrice: 100 },
      { itemId: 2, basePrice: 200 }
    ]
  });

  const result = getShopItem(1, 2);
  assertTrue(result.success);
  assertEqual(result.item.itemId, 2);
  assertEqual(result.item.basePrice, 200);
});

test('getShopItem returns error for missing item', () => {
  loadShopInventory(1, { isShop: true, items: [] });

  const result = getShopItem(1, 999);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.ITEM_NOT_IN_SHOP);
});

// ==========================================
// Add/Remove Item Tests
// ==========================================
console.log('\nAdd/Remove Item Tests:');
beforeEach();

test('addItemToShop adds new item', () => {
  loadShopInventory(1, { isShop: true, items: [] });

  const result = addItemToShop(1, 100, { basePrice: 500, stock: 10 });
  assertTrue(result.success);
  assertEqual(result.action, 'added');
  assertEqual(result.item.itemId, 100);
  assertEqual(result.item.basePrice, 500);
  assertEqual(result.item.stock, 10);
});

test('addItemToShop updates existing item', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 100, basePrice: 100, stock: 5 }]
  });

  const result = addItemToShop(1, 100, { basePrice: 200 });
  assertTrue(result.success);
  assertEqual(result.action, 'updated');
  assertEqual(result.item.basePrice, 200);
});

test('addItemToShop creates shop if not exists', () => {
  const result = addItemToShop(1, 100, { basePrice: 100 });
  assertTrue(result.success);
  assertTrue(hasShop(1));
});

test('addItemToShop validates NPC ID', () => {
  const result = addItemToShop(-1, 100, {});
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.INVALID_NPC_ID);
});

test('addItemToShop validates item ID', () => {
  const result = addItemToShop(1, -1, {});
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.INVALID_ITEM_ID);
});

test('removeItemFromShop removes item', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 100, basePrice: 100 }]
  });

  const result = removeItemFromShop(1, 100);
  assertTrue(result.success);
  assertEqual(result.itemId, 100);

  const items = getShopItems(1);
  assertEqual(items.itemCount, 0);
});

test('removeItemFromShop returns error for missing item', () => {
  loadShopInventory(1, { isShop: true, items: [] });

  const result = removeItemFromShop(1, 999);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.ITEM_NOT_IN_SHOP);
});

// ==========================================
// Stock Management Tests
// ==========================================
console.log('\nStock Management Tests:');
beforeEach();

test('updateStock increases stock', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 5, maxStock: 100 }]
  });

  const result = updateStock(1, 1, 10);
  assertTrue(result.success);
  assertEqual(result.previousStock, 5);
  assertEqual(result.newStock, 15);
});

test('updateStock decreases stock', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 10 }]
  });

  const result = updateStock(1, 1, -3);
  assertTrue(result.success);
  assertEqual(result.newStock, 7);
});

test('updateStock respects maxStock', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 95, maxStock: 100 }]
  });

  const result = updateStock(1, 1, 20);
  assertEqual(result.newStock, 100);
});

test('updateStock does not go below zero', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 5 }]
  });

  const result = updateStock(1, 1, -100);
  assertEqual(result.newStock, 0);
});

test('updateStock handles unlimited stock', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, unlimitedStock: true }]
  });

  const result = updateStock(1, 1, 10);
  assertTrue(result.success);
  assertTrue(result.unlimited);
});

test('setStock sets absolute value', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 10, maxStock: 100 }]
  });

  const result = setStock(1, 1, 50);
  assertTrue(result.success);
  assertEqual(result.newStock, 50);
});

test('checkStock returns availability', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 10 }]
  });

  const result = checkStock(1, 1, 5);
  assertTrue(result.success);
  assertTrue(result.available);
  assertEqual(result.canBuy, 5);
});

test('checkStock shows shortfall when not enough', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 3 }]
  });

  const result = checkStock(1, 1, 10);
  assertFalse(result.available);
  assertEqual(result.shortfall, 7);
  assertEqual(result.canBuy, 3);
});

test('checkStock handles unlimited stock', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, unlimitedStock: true }]
  });

  const result = checkStock(1, 1, 1000);
  assertTrue(result.available);
  assertTrue(result.unlimited);
  assertEqual(result.canBuy, 1000);
});

// ==========================================
// Restock Tests
// ==========================================
console.log('\nRestock Tests:');
beforeEach();

test('restockShop restocks all items', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, stock: 5, maxStock: 100, restockQuantity: 10 },
      { itemId: 2, stock: 3, maxStock: 100, restockQuantity: 10 }
    ]
  });

  const result = restockShop(1);
  assertTrue(result.success);
  assertEqual(result.itemsRestocked, 2);
  assertNotNull(result.lastRestocked);
});

test('restockShop full restock fills to max', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 5, maxStock: 100 }]
  });

  const result = restockShop(1, { fullRestock: true });
  assertTrue(result.success);
  assertEqual(result.restockedItems[0].newStock, 100);
});

test('restockShop skips unlimited stock items', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, stock: 5, maxStock: 100 },
      { itemId: 2, unlimitedStock: true }
    ]
  });

  const result = restockShop(1);
  assertEqual(result.itemsRestocked, 1);
});

test('restockItem restocks single item', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 5, maxStock: 100 }]
  });

  const result = restockItem(1, 1, 20);
  assertTrue(result.success);
  assertEqual(result.newStock, 25);
});

// ==========================================
// Pricing Tests
// ==========================================
console.log('\nPricing Tests:');
beforeEach();

test('calculateBuyPrice uses multiplier', () => {
  loadShopInventory(1, {
    isShop: true,
    buyMultiplier: 1.5,
    items: [{ itemId: 1, basePrice: 100 }]
  });

  const inventory = getShopInventory(1);
  const item = inventory.items[0];
  const price = calculateBuyPrice(inventory, item);
  assertEqual(price, 150);
});

test('calculateBuyPrice uses override when set', () => {
  loadShopInventory(1, {
    isShop: true,
    buyMultiplier: 1.5,
    items: [{ itemId: 1, basePrice: 100, buyPrice: 200 }]
  });

  const inventory = getShopInventory(1);
  const item = inventory.items[0];
  const price = calculateBuyPrice(inventory, item);
  assertEqual(price, 200);
});

test('calculateSellPrice uses multiplier', () => {
  loadShopInventory(1, {
    isShop: true,
    sellMultiplier: 0.5,
    items: [{ itemId: 1, basePrice: 100 }]
  });

  const inventory = getShopInventory(1);
  const item = inventory.items[0];
  const price = calculateSellPrice(inventory, item);
  assertEqual(price, 50);
});

test('calculateSellPriceForItem calculates for arbitrary item', () => {
  loadShopInventory(1, {
    isShop: true,
    sellMultiplier: 0.4,
    items: []
  });

  const result = calculateSellPriceForItem(1, 100);
  assertTrue(result.success);
  assertEqual(result.sellPrice, 40);
});

test('updateItemPrice changes prices', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, basePrice: 100 }]
  });

  const result = updateItemPrice(1, 1, { basePrice: 200, buyPrice: 250, sellPrice: 80 });
  assertTrue(result.success);
  assertEqual(result.newPrices.basePrice, 200);
  assertEqual(result.newPrices.buyPrice, 250);
  assertEqual(result.newPrices.sellPrice, 80);
});

test('updateItemPrice validates price', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, basePrice: 100 }]
  });

  const result = updateItemPrice(1, 1, { basePrice: -50 });
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.INVALID_PRICE);
});

// ==========================================
// Transaction Tests
// ==========================================
console.log('\nTransaction Tests:');
beforeEach();

test('processPurchase reduces stock and returns details', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const result = processPurchase(1, 1, 3);
  assertTrue(result.success);
  assertEqual(result.quantity, 3);
  assertEqual(result.unitPrice, 100);
  assertEqual(result.totalPrice, 300);
  assertEqual(result.remainingStock, 7);
});

test('processPurchase fails when shop closed', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: false,
    items: [{ itemId: 1, stock: 10 }]
  });

  const result = processPurchase(1, 1, 1);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.SHOP_CLOSED);
});

test('processPurchase fails when out of stock', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, stock: 3 }]
  });

  const result = processPurchase(1, 1, 10);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.OUT_OF_STOCK);
  assertEqual(result.available, 3);
});

test('processPurchase handles unlimited stock', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, basePrice: 50, unlimitedStock: true }]
  });

  const result = processPurchase(1, 1, 100);
  assertTrue(result.success);
  assertEqual(result.quantity, 100);
  assertEqual(result.remainingStock, -1);
  assertTrue(result.unlimited);
});

test('processPurchase increases shop currency', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    currency: 1000,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  processPurchase(1, 1, 5);
  const currencyResult = getShopCurrency(1);
  assertEqual(currencyResult.currency, 1500);
});

test('processSale increases stock and pays player', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    currency: 1000,
    sellMultiplier: 0.5,
    items: [{ itemId: 1, basePrice: 100, stock: 5 }]
  });

  const result = processSale(1, 1, 3, 100);
  assertTrue(result.success);
  assertEqual(result.quantity, 3);
  assertEqual(result.unitPrice, 50);
  assertEqual(result.totalPrice, 150);
  assertEqual(result.newStock, 8);
  assertEqual(result.shopCurrency, 850);
});

test('processSale fails when shop has insufficient currency', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    currency: 50,
    items: [{ itemId: 1, basePrice: 100 }]
  });

  const result = processSale(1, 1, 5, 100);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.OUT_OF_STOCK);
});

test('processSale handles items not in shop inventory', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    currency: 1000,
    sellMultiplier: 0.4,
    items: []
  });

  const result = processSale(1, 999, 2, 100);
  assertTrue(result.success);
  assertEqual(result.unitPrice, 40);
  assertEqual(result.totalPrice, 80);
  assertNull(result.newStock);
});

test('processPurchase validates quantity', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, stock: 10 }]
  });

  const result = processPurchase(1, 1, 0);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.INVALID_QUANTITY);
});

// ==========================================
// Currency Tests
// ==========================================
console.log('\nCurrency Tests:');
beforeEach();

test('getShopCurrency returns shop currency', () => {
  loadShopInventory(1, {
    isShop: true,
    currency: 5000
  });

  const result = getShopCurrency(1);
  assertTrue(result.success);
  assertEqual(result.currency, 5000);
});

test('setShopCurrency updates currency', () => {
  loadShopInventory(1, { isShop: true, currency: 1000 });

  const result = setShopCurrency(1, 5000);
  assertTrue(result.success);
  assertEqual(result.newCurrency, 5000);
});

test('setShopCurrency does not go below zero', () => {
  loadShopInventory(1, { isShop: true, currency: 1000 });

  const result = setShopCurrency(1, -500);
  assertEqual(result.newCurrency, 0);
});

// ==========================================
// Categories Tests
// ==========================================
console.log('\nCategories Tests:');
beforeEach();

test('getShopCategories returns unique categories', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, category: 'weapons' },
      { itemId: 2, category: 'armor' },
      { itemId: 3, category: 'weapons' },
      { itemId: 4, category: 'potions' }
    ]
  });

  const result = getShopCategories(1);
  assertTrue(result.success);
  assertEqual(result.categories.length, 3);
  assertTrue(result.categories.includes('weapons'));
  assertTrue(result.categories.includes('armor'));
  assertTrue(result.categories.includes('potions'));
});

// ==========================================
// Export/Utility Tests
// ==========================================
console.log('\nExport/Utility Tests:');
beforeEach();

test('exportShopInventory returns JSON', () => {
  loadShopInventory(1, {
    isShop: true,
    shopName: 'Test',
    items: [{ itemId: 1 }]
  });

  const result = exportShopInventory(1);
  assertTrue(result.success);
  assertNotNull(result.json);

  const parsed = JSON.parse(result.json);
  assertEqual(parsed.shopName, 'Test');
});

test('createDefaultShopInventory returns valid structure', () => {
  const inventory = createDefaultShopInventory();
  assertTrue(inventory.isShop);
  assertEqual(inventory.buyMultiplier, 1.0);
  assertEqual(inventory.sellMultiplier, 0.5);
  assertTrue(Array.isArray(inventory.items));
});

test('createShopItem returns valid item structure', () => {
  const item = createShopItem(1, { basePrice: 100, stock: 5 });
  assertEqual(item.itemId, 1);
  assertEqual(item.basePrice, 100);
  assertEqual(item.stock, 5);
  assertFalse(item.unlimitedStock);
});

test('getStats returns correct statistics', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [
      { itemId: 1, stock: 10 },
      { itemId: 2, stock: 5 }
    ]
  });
  loadShopInventory(2, {
    isShop: true,
    isOpen: false,
    items: [{ itemId: 3, stock: 20 }]
  });

  const stats = getStats();
  assertEqual(stats.loadedShops, 2);
  assertEqual(stats.openShops, 1);
  assertEqual(stats.closedShops, 1);
  assertEqual(stats.totalItems, 3);
  assertEqual(stats.totalStock, 35);
});

// ==========================================
// Event Tests
// ==========================================
console.log('\nEvent Tests:');
beforeEach();

test('on/off event listeners work', () => {
  let eventReceived = false;
  const handler = () => { eventReceived = true; };

  on(SHOP_EVENTS.ITEM_ADDED, handler);
  loadShopInventory(1, { isShop: true, items: [] });
  addItemToShop(1, 100, { basePrice: 50 });
  assertTrue(eventReceived);

  eventReceived = false;
  off(SHOP_EVENTS.ITEM_ADDED, handler);
  addItemToShop(1, 101, { basePrice: 50 });
  assertFalse(eventReceived);
});

test('ITEM_ADDED event contains item data', () => {
  let receivedData = null;
  on(SHOP_EVENTS.ITEM_ADDED, (data) => { receivedData = data; });

  loadShopInventory(1, { isShop: true, items: [] });
  addItemToShop(1, 100, { basePrice: 200 });

  assertNotNull(receivedData);
  assertEqual(receivedData.npcId, 1);
  assertEqual(receivedData.itemId, 100);
  assertEqual(receivedData.item.basePrice, 200);
});

test('ITEM_PURCHASED event fires on purchase', () => {
  let receivedData = null;
  on(SHOP_EVENTS.ITEM_PURCHASED, (data) => { receivedData = data; });

  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });
  processPurchase(1, 1, 3, { characterId: 42 });

  assertNotNull(receivedData);
  assertEqual(receivedData.quantity, 3);
  assertEqual(receivedData.totalPrice, 300);
  assertEqual(receivedData.buyerCharacterId, 42);
});

test('STOCK_UPDATED event fires on stock change', () => {
  let receivedData = null;
  on(SHOP_EVENTS.STOCK_UPDATED, (data) => { receivedData = data; });

  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 10 }]
  });
  updateStock(1, 1, 5);

  assertNotNull(receivedData);
  assertEqual(receivedData.previousStock, 10);
  assertEqual(receivedData.newStock, 15);
});

// ==========================================
// Edge Cases Tests
// ==========================================
console.log('\nEdge Cases Tests:');
beforeEach();

test('multiple shops can be loaded simultaneously', () => {
  loadShopInventory(1, { isShop: true, shopName: 'Shop A' });
  loadShopInventory(2, { isShop: true, shopName: 'Shop B' });
  loadShopInventory(3, { isShop: true, shopName: 'Shop C' });

  assertEqual(getLoadedShops().length, 3);
  assertEqual(getShopInventory(1).shopName, 'Shop A');
  assertEqual(getShopInventory(2).shopName, 'Shop B');
  assertEqual(getShopInventory(3).shopName, 'Shop C');
});

test('disabled items cannot be purchased', () => {
  loadShopInventory(1, {
    isShop: true,
    isOpen: true,
    items: [{ itemId: 1, stock: 10, disabled: true }]
  });

  const result = processPurchase(1, 1, 1);
  assertFalse(result.success);
  assertEqual(result.errorCode, SHOP_RESULTS.ITEM_NOT_IN_SHOP);
});

test('checkStock shows disabled items as unavailable', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [{ itemId: 1, stock: 10, disabled: true }]
  });

  const result = checkStock(1, 1, 1);
  assertTrue(result.success);
  assertFalse(result.available);
});

test('out of stock items filtered by default', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, stock: 5 },
      { itemId: 2, stock: 0 }
    ]
  });

  const result = getShopItems(1);
  assertEqual(result.itemCount, 1);
  assertEqual(result.items[0].itemId, 1);
});

test('out of stock items included when requested', () => {
  loadShopInventory(1, {
    isShop: true,
    items: [
      { itemId: 1, stock: 5 },
      { itemId: 2, stock: 0 }
    ]
  });

  const result = getShopItems(1, { includeOutOfStock: true });
  assertEqual(result.itemCount, 2);
});

// ==========================================
// Results Summary
// ==========================================
console.log('\n========================================');
console.log(`Tests completed: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
}
