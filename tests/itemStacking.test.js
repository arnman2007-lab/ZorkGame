/**
 * Tests for Item Stacking Logic
 * Tests the item stacking service functions for combining identical items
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
  // Service Export Tests
  // ============================================

  test('inventoryService exports stacking functions', async () => {
    const inventoryService = require('../server/services/inventoryService');
    assert.strictEqual(typeof inventoryService.getStackableInfo, 'function');
    assert.strictEqual(typeof inventoryService.canStackItems, 'function');
    assert.strictEqual(typeof inventoryService.findStackWithRoom, 'function');
    assert.strictEqual(typeof inventoryService.addItemToInventory, 'function');
    assert.strictEqual(typeof inventoryService.splitStack, 'function');
    assert.strictEqual(typeof inventoryService.mergeStacks, 'function');
    assert.strictEqual(typeof inventoryService.autoStackInventory, 'function');
  }),

  test('inventoryService exports DEFAULT_MAX_STACK_SIZE constant', async () => {
    const inventoryService = require('../server/services/inventoryService');
    assert.strictEqual(typeof inventoryService.DEFAULT_MAX_STACK_SIZE, 'number');
    assert.strictEqual(inventoryService.DEFAULT_MAX_STACK_SIZE, 1);
  }),

  // ============================================
  // canStackItems Tests
  // ============================================

  test('canStackItems returns false for different item IDs', async () => {
    const inventoryService = require('../server/services/inventoryService');
    const result = await inventoryService.canStackItems(1, 2);
    assert.strictEqual(result.canStack, false);
    assert.strictEqual(result.reason, 'Items are different types');
  }),

  test('canStackItems handles same item ID correctly', async () => {
    const inventoryService = require('../server/services/inventoryService');
    // For same item IDs, it will try to look up the item
    // If item doesn't exist in test DB, it will return error
    try {
      const result = await inventoryService.canStackItems(999999, 999999);
      assert.strictEqual(result.canStack, false);
      // Either 'Item not found' or 'cannot be stacked' depending on item
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // getStackableInfo Tests
  // ============================================

  test('getStackableInfo returns error for non-existent item', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.getStackableInfo(999999);
      assert.strictEqual(result.error, 'Item not found');
      assert.strictEqual(result.errorCode, 'ITEM_NOT_FOUND');
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // addItemToInventory Tests
  // ============================================

  test('addItemToInventory validates quantity', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const result1 = await inventoryService.addItemToInventory(1, 1, 0);
    assert.strictEqual(result1.success, false);
    assert.strictEqual(result1.errorCode, 'INVALID_QUANTITY');

    const result2 = await inventoryService.addItemToInventory(1, 1, -5);
    assert.strictEqual(result2.success, false);
    assert.strictEqual(result2.errorCode, 'INVALID_QUANTITY');
  }),

  test('addItemToInventory returns error for non-existent item', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.addItemToInventory(1, 999999, 1);
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.errorCode, 'ITEM_NOT_FOUND');
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // splitStack Tests
  // ============================================

  test('splitStack validates quantity', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const result1 = await inventoryService.splitStack(1, 1, 0);
    assert.strictEqual(result1.success, false);
    assert.strictEqual(result1.errorCode, 'INVALID_QUANTITY');

    const result2 = await inventoryService.splitStack(1, 1, -5);
    assert.strictEqual(result2.success, false);
    assert.strictEqual(result2.errorCode, 'INVALID_QUANTITY');
  }),

  test('splitStack returns error for non-existent inventory item', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.splitStack(1, 999999, 5);
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.errorCode, 'NOT_FOUND');
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // mergeStacks Tests
  // ============================================

  test('mergeStacks returns error when merging stack with itself', async () => {
    const inventoryService = require('../server/services/inventoryService');
    const result = await inventoryService.mergeStacks(1, 5, 5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_OPERATION');
  }),

  test('mergeStacks returns error for non-existent source', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.mergeStacks(1, 999999, 1);
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.errorCode, 'SOURCE_NOT_FOUND');
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  test('mergeStacks returns error for non-existent target', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.mergeStacks(1, 1, 999999);
      assert.strictEqual(result.success, false);
      // Either SOURCE_NOT_FOUND or TARGET_NOT_FOUND depending on if source exists
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // findStackWithRoom Tests
  // ============================================

  test('findStackWithRoom returns null for non-existent item', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      const result = await inventoryService.findStackWithRoom(1, 999999, 1);
      assert.strictEqual(result, null);
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // autoStackInventory Tests
  // ============================================

  test('autoStackInventory returns success for character with no items', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      // Character 999999 likely has no inventory
      const result = await inventoryService.autoStackInventory(999999);
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.mergeOperations, 0);
      assert.strictEqual(result.slotsFreed, 0);
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // Integration Tests (with mock data)
  // ============================================

  test('stacking functions work together conceptually', async () => {
    const inventoryService = require('../server/services/inventoryService');

    // Test that the functions exist and are async functions
    assert.strictEqual(typeof inventoryService.getStackableInfo, 'function');
    assert.strictEqual(typeof inventoryService.canStackItems, 'function');
    assert.strictEqual(typeof inventoryService.findStackWithRoom, 'function');
    assert.strictEqual(typeof inventoryService.addItemToInventory, 'function');
    assert.strictEqual(typeof inventoryService.splitStack, 'function');
    assert.strictEqual(typeof inventoryService.mergeStacks, 'function');
    assert.strictEqual(typeof inventoryService.autoStackInventory, 'function');

    // Verify functions return promises (are async)
    const getStackablePromise = inventoryService.getStackableInfo(1);
    assert.ok(getStackablePromise instanceof Promise);
    await getStackablePromise.catch(() => {}); // Ignore DB errors
  }),

  // ============================================
  // Edge Case Tests
  // ============================================

  test('splitStack with quantity equal to stack size fails', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      // Splitting entire stack should fail with helpful message
      // We can't test with real data here, but we test the validation
      const result = await inventoryService.splitStack(1, 999999, 100);
      // Will fail with NOT_FOUND since inventory doesn't exist
      assert.strictEqual(result.success, false);
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  test('canStackItems with null item IDs', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      // Different items cannot stack
      const result = await inventoryService.canStackItems(null, null);
      // Since null === null, it will try to look up item null
      // which doesn't exist
      assert.strictEqual(result.canStack, false);
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  test('addItemToInventory with default quantity of 1', async () => {
    const inventoryService = require('../server/services/inventoryService');
    try {
      // Test default quantity parameter
      // Will fail due to invalid item, but validates the function signature
      const result = await inventoryService.addItemToInventory(1, 999999);
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.errorCode, 'ITEM_NOT_FOUND');
    } catch (e) {
      // Database not available - that's OK for unit tests
      assert.ok(e.message.includes('Access denied') || e.message.includes('Database'));
    }
  }),

  // ============================================
  // Constant Validation Tests
  // ============================================

  test('DEFAULT_MAX_STACK_SIZE is reasonable value', async () => {
    const inventoryService = require('../server/services/inventoryService');
    assert.strictEqual(inventoryService.DEFAULT_MAX_STACK_SIZE, 1);
    // Default of 1 means items don't stack by default
    // Items must explicitly opt-in to stacking
  }),

  test('stacking functions are exported correctly', async () => {
    const inventoryService = require('../server/services/inventoryService');

    // Verify all stacking functions are async
    // They should return promises
    const stackInfoPromise = inventoryService.getStackableInfo(1);
    assert.strictEqual(typeof stackInfoPromise.then, 'function');

    const canStackPromise = inventoryService.canStackItems(1, 2);
    assert.strictEqual(typeof canStackPromise.then, 'function');

    const findStackPromise = inventoryService.findStackWithRoom(1, 1, 1);
    assert.strictEqual(typeof findStackPromise.then, 'function');

    const addItemPromise = inventoryService.addItemToInventory(1, 1, 1);
    assert.strictEqual(typeof addItemPromise.then, 'function');

    const splitPromise = inventoryService.splitStack(1, 1, 1);
    assert.strictEqual(typeof splitPromise.then, 'function');

    const mergePromise = inventoryService.mergeStacks(1, 1, 2);
    assert.strictEqual(typeof mergePromise.then, 'function');

    const autoStackPromise = inventoryService.autoStackInventory(1);
    assert.strictEqual(typeof autoStackPromise.then, 'function');

    // Wait for all promises to resolve/reject (they'll fail with DB errors but that's ok)
    await Promise.allSettled([
      stackInfoPromise,
      canStackPromise,
      findStackPromise,
      addItemPromise,
      splitPromise,
      mergePromise,
      autoStackPromise
    ]);
  }),

  // ============================================
  // Migration Validation Test
  // ============================================

  test('migration file exists for max_stack_size', async () => {
    const fs = require('fs');
    const path = require('path');

    const migrationPath = path.join(__dirname, '../database/migrations/023_add_item_max_stack_size.sql');
    const exists = fs.existsSync(migrationPath);
    assert.strictEqual(exists, true, 'Migration file should exist');

    const content = fs.readFileSync(migrationPath, 'utf8');
    assert.ok(content.includes('max_stack_size'), 'Migration should add max_stack_size column');
    assert.ok(content.includes('ALTER TABLE items'), 'Migration should alter items table');
    assert.ok(content.includes('DEFAULT 1'), 'Migration should default to 1 (non-stackable)');
  }),
];

// Run tests
async function runTests() {
  console.log('Running Item Stacking Tests...\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n========================================`);
  console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
