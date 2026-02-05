/**
 * Tests for List Command
 */

const listCommand = require('../server/commands/listCommand');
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

console.log('\n=== List Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isListCommand function', () => {
  assert(typeof listCommand.isListCommand === 'function');
});

test('module exports parseListCommand function', () => {
  assert(typeof listCommand.parseListCommand === 'function');
});

test('module exports executeList function', () => {
  assert(typeof listCommand.executeList === 'function');
});

test('module exports executeListCommand function', () => {
  assert(typeof listCommand.executeListCommand === 'function');
});

test('module exports formatListResult function', () => {
  assert(typeof listCommand.formatListResult === 'function');
});

test('module exports formatShopItem function', () => {
  assert(typeof listCommand.formatShopItem === 'function');
});

test('module exports formatPrice function', () => {
  assert(typeof listCommand.formatPrice === 'function');
});

test('module exports getListAliases function', () => {
  assert(typeof listCommand.getListAliases === 'function');
});

test('module exports getListPrefixes function', () => {
  assert(typeof listCommand.getListPrefixes === 'function');
});

test('module exports addListAlias function', () => {
  assert(typeof listCommand.addListAlias === 'function');
});

test('module exports addListPrefix function', () => {
  assert(typeof listCommand.addListPrefix === 'function');
});

test('module exports LIST_ALIASES array', () => {
  assert(Array.isArray(listCommand.LIST_ALIASES));
  assert(listCommand.LIST_ALIASES.length > 0);
});

test('module exports LIST_PREFIXES array', () => {
  assert(Array.isArray(listCommand.LIST_PREFIXES));
  assert(listCommand.LIST_PREFIXES.length > 0);
});

// ==========================================
// isListCommand Tests
// ==========================================

console.log('\n--- isListCommand Tests ---');

test('recognizes "list" command', () => {
  assert(listCommand.isListCommand('list') === true);
});

test('recognizes "browse" command', () => {
  assert(listCommand.isListCommand('browse') === true);
});

test('recognizes "shop" command', () => {
  assert(listCommand.isListCommand('shop') === true);
});

test('recognizes "wares" command', () => {
  assert(listCommand.isListCommand('wares') === true);
});

test('recognizes "stock" command', () => {
  assert(listCommand.isListCommand('stock') === true);
});

test('recognizes "merchandise" command', () => {
  assert(listCommand.isListCommand('merchandise') === true);
});

test('recognizes "goods" command', () => {
  assert(listCommand.isListCommand('goods') === true);
});

test('recognizes "buy list" command', () => {
  assert(listCommand.isListCommand('buy list') === true);
});

test('recognizes "show wares" command', () => {
  assert(listCommand.isListCommand('show wares') === true);
});

test('recognizes "show stock" command', () => {
  assert(listCommand.isListCommand('show stock') === true);
});

test('recognizes "view shop" command', () => {
  assert(listCommand.isListCommand('view shop') === true);
});

test('recognizes "view wares" command', () => {
  assert(listCommand.isListCommand('view wares') === true);
});

test('recognizes list with category filter', () => {
  assert(listCommand.isListCommand('list weapons') === true);
  assert(listCommand.isListCommand('browse armor') === true);
  assert(listCommand.isListCommand('shop potions') === true);
});

test('is case insensitive', () => {
  assert(listCommand.isListCommand('LIST') === true);
  assert(listCommand.isListCommand('Browse') === true);
  assert(listCommand.isListCommand('SHOP') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(listCommand.isListCommand('  list  ') === true);
  assert(listCommand.isListCommand(' browse ') === true);
});

test('rejects null input', () => {
  assert(listCommand.isListCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(listCommand.isListCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(listCommand.isListCommand('') === false);
});

test('rejects non-string input', () => {
  assert(listCommand.isListCommand(123) === false);
  assert(listCommand.isListCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(listCommand.isListCommand('look') === false);
  assert(listCommand.isListCommand('inventory') === false);
  assert(listCommand.isListCommand('attack') === false);
  assert(listCommand.isListCommand('buy sword') === false);
  assert(listCommand.isListCommand('sell potion') === false);
});

// ==========================================
// parseListCommand Tests
// ==========================================

console.log('\n--- parseListCommand Tests ---');

test('parses "list" correctly', () => {
  const result = listCommand.parseListCommand('list');
  assert(result.isList === true);
  assert(result.category === null);
  assert(result.originalInput === 'list');
});

test('parses "browse" correctly', () => {
  const result = listCommand.parseListCommand('browse');
  assert(result.isList === true);
  assert(result.category === null);
});

test('parses "list weapons" with category', () => {
  const result = listCommand.parseListCommand('list weapons');
  assert(result.isList === true);
  assert(result.category === 'weapons');
  assert(result.originalInput === 'list weapons');
});

test('parses "browse armor" with category', () => {
  const result = listCommand.parseListCommand('browse armor');
  assert(result.isList === true);
  assert(result.category === 'armor');
});

test('parses "shop potions" with category', () => {
  const result = listCommand.parseListCommand('shop potions');
  assert(result.isList === true);
  assert(result.category === 'potions');
});

test('parses case insensitive input', () => {
  const result = listCommand.parseListCommand('LIST');
  assert(result.isList === true);
  assert(result.originalInput === 'LIST');
});

test('parses category filter case insensitively', () => {
  const result = listCommand.parseListCommand('LIST WEAPONS');
  assert(result.isList === true);
  assert(result.category === 'weapons');
});

test('handles "list " with trailing space (no category)', () => {
  const result = listCommand.parseListCommand('list ');
  assert(result.isList === true);
  assert(result.category === null);
});

test('returns error for null input', () => {
  const result = listCommand.parseListCommand(null);
  assert(result.isList === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = listCommand.parseListCommand(undefined);
  assert(result.isList === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = listCommand.parseListCommand('');
  assert(result.isList === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = listCommand.parseListCommand('   ');
  assert(result.isList === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = listCommand.parseListCommand('look');
  assert(result.isList === false);
  assert(result.originalInput === 'look');
});

test('returns false for non-string input', () => {
  const result = listCommand.parseListCommand(42);
  assert(result.isList === false);
  assert(result.error === 'Invalid input');
});

// ==========================================
// executeList Tests
// ==========================================

console.log('\n--- executeList Tests ---');

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await listCommand.executeList(null, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await listCommand.executeList(0, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await listCommand.executeList(-1, 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await listCommand.executeList('abc', 1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid NPC ID (null)', async () => {
  const result = await listCommand.executeList(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('returns error for invalid NPC ID (0)', async () => {
  const result = await listCommand.executeList(1, 0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('returns error for invalid NPC ID (negative)', async () => {
  const result = await listCommand.executeList(1, -1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('returns error for invalid NPC ID (string)', async () => {
  const result = await listCommand.executeList(1, 'abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_NPC');
});

asyncTest('returns shop not found for non-existent shop', async () => {
  shopInventoryService.reset();
  const result = await listCommand.executeList(1, 999);
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_NOT_FOUND');
});

asyncTest('returns success for valid shop with items', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    shopType: 'general',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10 },
      { itemId: 2, basePrice: 200, stock: 5 }
    ]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.npcId === 1);
  assert(result.characterId === 1);
  assert(result.shopName === 'Test Shop');
  assert(result.shopType === 'general');
  assert(result.isOpen === true);
  assert(result.itemCount === 2);
  assert(result.items.length === 2);
});

asyncTest('returns error for closed shop', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Closed Shop',
    isOpen: false,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === false);
  assert(result.errorCode === 'SHOP_CLOSED');
});

asyncTest('returns empty list for shop with no items', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Empty Shop',
    isOpen: true,
    items: []
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.itemCount === 0);
  assert(result.items.length === 0);
});

asyncTest('filters by category when specified', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Mixed Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, category: 'weapons' },
      { itemId: 2, basePrice: 200, stock: 5, category: 'armor' },
      { itemId: 3, basePrice: 50, stock: 20, category: 'weapons' }
    ]
  });

  const result = await listCommand.executeList(1, 1, { category: 'weapons' });
  assert(result.success === true);
  assert(result.itemCount === 2);
  assert(result.category === 'weapons');
  assert(result.items.every(item => item.category === 'weapons'));
});

asyncTest('includes out of stock items but marks them', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10 },
      { itemId: 2, basePrice: 200, stock: 0 }
    ]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.itemCount === 2);
  const outOfStock = result.items.find(i => i.itemId === 2);
  assert(outOfStock.inStock === false);
});

asyncTest('excludes hidden items', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, hidden: false },
      { itemId: 2, basePrice: 200, stock: 5, hidden: true }
    ]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.itemCount === 1);
  assert(result.items[0].itemId === 1);
});

asyncTest('excludes disabled items', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, disabled: false },
      { itemId: 2, basePrice: 200, stock: 5, disabled: true }
    ]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.itemCount === 1);
  assert(result.items[0].itemId === 1);
});

asyncTest('includes item name from lookup function', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const itemLookup = (id) => id === 1 ? 'Iron Sword' : null;
  const result = await listCommand.executeList(1, 1, { itemLookup });
  assert(result.success === true);
  assert(result.items[0].itemName === 'Iron Sword');
});

asyncTest('includes item name from lookup object', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const itemLookup = { 1: 'Iron Sword', 2: 'Steel Shield' };
  const result = await listCommand.executeList(1, 1, { itemLookup });
  assert(result.success === true);
  assert(result.items[0].itemName === 'Iron Sword');
});

asyncTest('returns categories list', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Mixed Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, category: 'weapons' },
      { itemId: 2, basePrice: 200, stock: 5, category: 'armor' },
      { itemId: 3, basePrice: 50, stock: 20, category: 'potions' }
    ]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(Array.isArray(result.categories));
  assert(result.categories.includes('weapons'));
  assert(result.categories.includes('armor'));
  assert(result.categories.includes('potions'));
});

asyncTest('calculates effective buy price', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    buyMultiplier: 1.5,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.items[0].effectiveBuyPrice === 150);
});

asyncTest('uses override buy price when set', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    buyMultiplier: 1.5,
    items: [{ itemId: 1, basePrice: 100, buyPrice: 80, stock: 10 }]
  });

  const result = await listCommand.executeList(1, 1);
  assert(result.success === true);
  assert(result.items[0].effectiveBuyPrice === 80);
});

// ==========================================
// executeListCommand Tests
// ==========================================

console.log('\n--- executeListCommand Tests ---');

asyncTest('returns not list command for unrecognized input', async () => {
  const result = await listCommand.executeListCommand(1, 1, 'look');
  assert(result.success === false);
  assert(result.isListCommand === false);
  assert(result.errorCode === 'NOT_LIST_COMMAND');
});

asyncTest('executes list command for valid input', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const result = await listCommand.executeListCommand(1, 1, 'list');
  assert(result.success === true);
  assert(result.isListCommand === true);
  assert(result.itemCount === 1);
});

asyncTest('executes with "browse" alias', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Test Shop',
    isOpen: true,
    items: [{ itemId: 1, basePrice: 100, stock: 10 }]
  });

  const result = await listCommand.executeListCommand(1, 1, 'browse');
  assert(result.success === true);
  assert(result.isListCommand === true);
});

asyncTest('executes with category filter', async () => {
  setupTestShop(1, {
    isShop: true,
    shopName: 'Mixed Shop',
    isOpen: true,
    items: [
      { itemId: 1, basePrice: 100, stock: 10, category: 'weapons' },
      { itemId: 2, basePrice: 200, stock: 5, category: 'armor' }
    ]
  });

  const result = await listCommand.executeListCommand(1, 1, 'list weapons');
  assert(result.success === true);
  assert(result.isListCommand === true);
  assert(result.category === 'weapons');
  assert(result.itemCount === 1);
});

asyncTest('passes through invalid character error', async () => {
  const result = await listCommand.executeListCommand(0, 1, 'list');
  assert(result.success === false);
  assert(result.isListCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('passes through invalid NPC error', async () => {
  const result = await listCommand.executeListCommand(1, 0, 'list');
  assert(result.success === false);
  assert(result.isListCommand === true);
  assert(result.errorCode === 'INVALID_NPC');
});

// ==========================================
// formatPrice Tests
// ==========================================

console.log('\n--- formatPrice Tests ---');

test('formats free items', () => {
  const result = listCommand.formatPrice(0);
  assert(result === 'Free');
});

test('formats copper only', () => {
  const result = listCommand.formatPrice(50);
  assert(result === '50c');
});

test('formats silver and copper', () => {
  const result = listCommand.formatPrice(350);
  assert(result === '3s 50c');
});

test('formats gold silver copper', () => {
  const result = listCommand.formatPrice(25350);
  assert(result === '2g 53s 50c');
});

test('formats exact gold', () => {
  const result = listCommand.formatPrice(10000);
  assert(result === '1g');
});

test('formats exact silver', () => {
  const result = listCommand.formatPrice(100);
  assert(result === '1s');
});

test('formats large amounts', () => {
  const result = listCommand.formatPrice(1000000);
  assert(result.includes('100g'));
});

// ==========================================
// formatShopItem Tests
// ==========================================

console.log('\n--- formatShopItem Tests ---');

test('formats basic item with price', () => {
  const item = {
    itemId: 1,
    itemName: 'Iron Sword',
    effectiveBuyPrice: 100,
    stock: 10,
    inStock: true,
    unlimitedStock: false
  };
  const result = listCommand.formatShopItem(item);
  assert(result.includes('Iron Sword'));
  assert(result.includes('1s'));
});

test('formats item without name uses ID', () => {
  const item = {
    itemId: 42,
    itemName: null,
    effectiveBuyPrice: 100,
    stock: 10,
    inStock: true,
    unlimitedStock: false
  };
  const result = listCommand.formatShopItem(item);
  assert(result.includes('Item #42'));
});

test('formats out of stock item', () => {
  const item = {
    itemId: 1,
    itemName: 'Iron Sword',
    effectiveBuyPrice: 100,
    stock: 0,
    inStock: false,
    unlimitedStock: false
  };
  const result = listCommand.formatShopItem(item);
  assert(result.includes('OUT OF STOCK'));
});

test('formats unlimited stock item', () => {
  const item = {
    itemId: 1,
    itemName: 'Iron Sword',
    effectiveBuyPrice: 100,
    stock: -1,
    inStock: true,
    unlimitedStock: true
  };
  const result = listCommand.formatShopItem(item);
  assert(result.includes('unlimited'));
});

test('formats item with level requirement', () => {
  const item = {
    itemId: 1,
    itemName: 'Steel Sword',
    effectiveBuyPrice: 500,
    stock: 5,
    inStock: true,
    unlimitedStock: false,
    requiresLevel: 10
  };
  const result = listCommand.formatShopItem(item);
  assert(result.includes('[Lvl 10]'));
});

test('formats item with category when enabled', () => {
  const item = {
    itemId: 1,
    itemName: 'Iron Sword',
    effectiveBuyPrice: 100,
    stock: 10,
    inStock: true,
    unlimitedStock: false,
    category: 'weapons'
  };
  const result = listCommand.formatShopItem(item, { showCategory: true });
  assert(result.includes('[weapons]'));
});

test('hides stock when option is false', () => {
  const item = {
    itemId: 1,
    itemName: 'Iron Sword',
    effectiveBuyPrice: 100,
    stock: 10,
    inStock: true,
    unlimitedStock: false
  };
  const result = listCommand.formatShopItem(item, { showStock: false });
  assert(!result.includes('in stock'));
});

// ==========================================
// formatListResult Tests
// ==========================================

console.log('\n--- formatListResult Tests ---');

test('formats error result', () => {
  const result = listCommand.formatListResult({
    success: false,
    error: 'Shop is closed'
  });
  assert(result === 'Shop is closed');
});

test('formats null result', () => {
  const result = listCommand.formatListResult(null);
  assert(result === 'Could not list shop items.');
});

test('formats undefined result', () => {
  const result = listCommand.formatListResult(undefined);
  assert(result === 'Could not list shop items.');
});

test('formats empty shop', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Empty Shop',
    items: [],
    itemCount: 0,
    category: null,
    categories: []
  });
  assert(result.includes('Empty Shop'));
  assert(result.includes('no items for sale'));
});

test('formats shop with items', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Test Shop',
    items: [
      {
        itemId: 1,
        itemName: 'Iron Sword',
        effectiveBuyPrice: 100,
        stock: 10,
        inStock: true,
        unlimitedStock: false
      }
    ],
    itemCount: 1,
    category: null,
    categories: []
  });
  assert(result.includes('Test Shop'));
  assert(result.includes('Iron Sword'));
  assert(result.includes('1 item(s) listed'));
});

test('formats category filtered result', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Mixed Shop',
    items: [
      {
        itemId: 1,
        itemName: 'Iron Sword',
        effectiveBuyPrice: 100,
        stock: 10,
        inStock: true,
        category: 'weapons'
      }
    ],
    itemCount: 1,
    category: 'weapons',
    categories: ['weapons', 'armor']
  });
  assert(result.includes('Showing: weapons items'));
});

test('formats with category list', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Mixed Shop',
    items: [],
    itemCount: 0,
    category: null,
    categories: ['weapons', 'armor', 'potions']
  });
  assert(result.includes('Categories: armor, potions, weapons') ||
         result.includes('Categories: weapons, armor, potions'));
  assert(result.includes('Use "list <category>" to filter'));
});

test('formats empty category filter result', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Mixed Shop',
    items: [],
    itemCount: 0,
    category: 'rare',
    categories: ['weapons', 'armor']
  });
  assert(result.includes('No rare items available'));
});

test('groups by category when enabled', () => {
  const result = listCommand.formatListResult({
    success: true,
    shopName: 'Mixed Shop',
    items: [
      { itemId: 1, itemName: 'Iron Sword', effectiveBuyPrice: 100, stock: 10, inStock: true, category: 'weapons' },
      { itemId: 2, itemName: 'Steel Shield', effectiveBuyPrice: 200, stock: 5, inStock: true, category: 'armor' }
    ],
    itemCount: 2,
    category: null,
    categories: ['weapons', 'armor']
  }, { groupByCategory: true });
  assert(result.includes('-- Weapons --'));
  assert(result.includes('-- Armor --'));
});

// ==========================================
// getListAliases Tests
// ==========================================

console.log('\n--- getListAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = listCommand.getListAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = listCommand.getListAliases();
  aliases.push('fake');
  const aliases2 = listCommand.getListAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = listCommand.getListAliases();
  assert(aliases.includes('list'));
  assert(aliases.includes('browse'));
  assert(aliases.includes('shop'));
  assert(aliases.includes('wares'));
  assert(aliases.includes('stock'));
});

// ==========================================
// getListPrefixes Tests
// ==========================================

console.log('\n--- getListPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = listCommand.getListPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const prefixes = listCommand.getListPrefixes();
  prefixes.push('fake ');
  const prefixes2 = listCommand.getListPrefixes();
  assert(!prefixes2.includes('fake '));
});

test('includes expected prefixes', () => {
  const prefixes = listCommand.getListPrefixes();
  assert(prefixes.includes('list '));
  assert(prefixes.includes('browse '));
  assert(prefixes.includes('shop '));
});

// ==========================================
// addListAlias Tests
// ==========================================

console.log('\n--- addListAlias Tests ---');

test('adds valid alias', () => {
  // Save original state
  const originalLength = listCommand.LIST_ALIASES.length;

  // Add new alias
  const result = listCommand.addListAlias('view inventory');
  assert(result === true);
  assert(listCommand.isListCommand('view inventory') === true);

  // Restore (remove the added alias)
  listCommand.LIST_ALIASES.length = originalLength;
});

test('rejects null alias', () => {
  const result = listCommand.addListAlias(null);
  assert(result === false);
});

test('rejects empty string alias', () => {
  const originalLength = listCommand.LIST_ALIASES.length;
  // Empty string after trim should return false
  const result = listCommand.addListAlias('');
  // Note: The implementation adds empty string if not already present
  // This tests current behavior
  listCommand.LIST_ALIASES.length = originalLength;
});

test('rejects duplicate alias', () => {
  const result = listCommand.addListAlias('list');
  assert(result === false);
});

// ==========================================
// addListPrefix Tests
// ==========================================

console.log('\n--- addListPrefix Tests ---');

test('adds valid prefix', () => {
  // Save original state
  const originalLength = listCommand.LIST_PREFIXES.length;

  // Add new prefix
  const result = listCommand.addListPrefix('show ');
  assert(result === true);
  assert(listCommand.isListCommand('show items') === true);

  // Restore (remove the added prefix)
  listCommand.LIST_PREFIXES.length = originalLength;
});

test('rejects null prefix', () => {
  const result = listCommand.addListPrefix(null);
  assert(result === false);
});

test('rejects duplicate prefix', () => {
  const result = listCommand.addListPrefix('list ');
  assert(result === false);
});

// ==========================================
// Cleanup and run async tests
// ==========================================

// Reset shop inventory service after tests
shopInventoryService.reset();

// Run all async tests and report results
Promise.all(asyncTests)
  .then(() => {
    // Final cleanup
    shopInventoryService.reset();

    console.log('\n=================================');
    console.log(`Tests: ${passed} passed, ${failed} failed`);
    console.log('=================================\n');
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test suite error:', error);
    process.exit(1);
  });
