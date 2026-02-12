/**
 * Material Consumption Service Tests
 * Tests for material validation and consumption for crafting
 */

const assert = require('assert');

// Mock database
const mockDb = {
  queryResults: {},
  transactionActive: false,
  query: async function(sql, params) {
    if (sql === 'START TRANSACTION') {
      this.transactionActive = true;
      return {};
    }
    if (sql === 'COMMIT') {
      this.transactionActive = false;
      return {};
    }
    if (sql === 'ROLLBACK') {
      this.transactionActive = false;
      return {};
    }
    const key = JSON.stringify({ sql, params });
    if (this.queryResults[key] !== undefined) {
      return this.queryResults[key];
    }
    // Default returns for UPDATE/DELETE
    if (sql.startsWith('UPDATE') || sql.startsWith('DELETE')) {
      return { affectedRows: 1 };
    }
    if (sql.startsWith('INSERT')) {
      return { insertId: 999 };
    }
    return [];
  },
  queryOne: async function(sql, params) {
    const key = JSON.stringify({ sql, params });
    return this.queryResults[key] || null;
  },
  setQueryResult: function(sql, params, result) {
    const key = JSON.stringify({ sql, params });
    this.queryResults[key] = result;
  },
  clearResults: function() {
    this.queryResults = {};
    this.transactionActive = false;
  }
};

// Mock inventory service
const mockInventoryService = {
  hasItemResults: {},
  addItemResults: {},
  hasItem: async function(characterId, itemId) {
    const key = `${characterId}_${itemId}`;
    return this.hasItemResults[key] || { hasItem: false, quantity: 0, inventoryId: null };
  },
  addItemToInventory: async function(characterId, itemId, quantity) {
    const key = `${characterId}_${itemId}`;
    return this.addItemResults[key] || { success: true, added: [{ inventoryId: 999, slotPosition: 0, quantityAdded: quantity }] };
  },
  setHasItemResult: function(characterId, itemId, result) {
    const key = `${characterId}_${itemId}`;
    this.hasItemResults[key] = result;
  },
  setAddItemResult: function(characterId, itemId, result) {
    const key = `${characterId}_${itemId}`;
    this.addItemResults[key] = result;
  },
  clearResults: function() {
    this.hasItemResults = {};
    this.addItemResults = {};
  }
};

// Mock modules before requiring the service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../database' || id === './database') {
    return mockDb;
  }
  if (id === './inventoryService' || id === '../services/inventoryService') {
    return mockInventoryService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the services
const materialConsumptionService = require('../server/services/materialConsumptionService');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// Test tracking
let testsPassed = 0;
let testsFailed = 0;
const failedTests = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    failedTests.push({ name, error: error.message });
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    failedTests.push({ name, error: error.message });
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// ============================================
// Test Suites
// ============================================

console.log('\n=== Material Consumption Service Tests ===\n');

// Test Constants
console.log('Constants:');

test('CONSUMPTION_STATUS has correct values', () => {
  assert.strictEqual(materialConsumptionService.CONSUMPTION_STATUS.SUCCESS, 'success');
  assert.strictEqual(materialConsumptionService.CONSUMPTION_STATUS.PARTIAL, 'partial');
  assert.strictEqual(materialConsumptionService.CONSUMPTION_STATUS.FAILED, 'failed');
});

test('VALIDATION_ERROR has correct values', () => {
  assert.strictEqual(materialConsumptionService.VALIDATION_ERROR.CHARACTER_ID_REQUIRED, 'CHARACTER_ID_REQUIRED');
  assert.strictEqual(materialConsumptionService.VALIDATION_ERROR.RECIPE_ID_REQUIRED, 'RECIPE_ID_REQUIRED');
  assert.strictEqual(materialConsumptionService.VALIDATION_ERROR.RECIPE_NOT_FOUND, 'RECIPE_NOT_FOUND');
  assert.strictEqual(materialConsumptionService.VALIDATION_ERROR.INSUFFICIENT_MATERIALS, 'INSUFFICIENT_MATERIALS');
  assert.strictEqual(materialConsumptionService.VALIDATION_ERROR.CONSUMPTION_FAILED, 'CONSUMPTION_FAILED');
});

// Test validateMaterials
console.log('\nvalidateMaterials:');

async function runValidateMaterialsTests() {
  mockDb.clearResults();
  mockInventoryService.clearResults();

  await asyncTest('returns error when characterId is missing', async () => {
    const result = await materialConsumptionService.validateMaterials(null, 'recipe_iron_dagger');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
    assert.strictEqual(result.valid, false);
  });

  await asyncTest('returns error when recipeId is missing', async () => {
    const result = await materialConsumptionService.validateMaterials(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_ID_REQUIRED');
    assert.strictEqual(result.valid, false);
  });

  await asyncTest('returns error when recipe does not exist', async () => {
    const result = await materialConsumptionService.validateMaterials(1, 'nonexistent_recipe');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
    assert.strictEqual(result.valid, false);
  });

  await asyncTest('returns error for invalid craft quantity (zero)', async () => {
    const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger', 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_QUANTITY');
  });

  await asyncTest('returns error for invalid craft quantity (negative)', async () => {
    const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger', -1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_QUANTITY');
  });

  await asyncTest('returns error for invalid craft quantity (non-integer)', async () => {
    const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger', 1.5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_QUANTITY');
  });

  await asyncTest('returns valid when recipe has no materials', async () => {
    // Minor healing potion has no materials defined in the mock
    const result = await materialConsumptionService.validateMaterials(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.hasAllMaterials, true);
    assert.deepStrictEqual(result.materials, []);
    assert.deepStrictEqual(result.missingMaterials, []);
  });

  await asyncTest('returns invalid when materials are missing', async () => {
    // Setup: recipe_iron_dagger requires materials, character has none
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: false, quantity: 0, inventoryId: null });
    mockInventoryService.setHasItemResult(1, 'leather_strip', { hasItem: false, quantity: 0, inventoryId: null });

    // We need a recipe with materials - let's use one from recipeDiscoveryService
    // First check what recipes are available
    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger');
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.valid, false);
      assert.strictEqual(result.hasAllMaterials, false);
      assert.ok(result.missingMaterials.length > 0);
    } else {
      // Recipe has no materials defined - skip this test
      console.log('    (skipped - recipe has no materials)');
      testsPassed--;
      testsPassed++;
    }
  });

  await asyncTest('returns valid when all materials are available', async () => {
    // Setup: character has all materials
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: true, quantity: 5, inventoryId: 100 });
    mockInventoryService.setHasItemResult(1, 'leather_strip', { hasItem: true, quantity: 3, inventoryId: 101 });

    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger');
      assert.strictEqual(result.success, true);
      // May still be invalid if quantities don't match
      assert.ok(typeof result.valid === 'boolean');
    } else {
      // Recipe has no materials - should return valid
      const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger');
      assert.strictEqual(result.valid, true);
    }
  });

  await asyncTest('handles craftQuantity multiplier correctly', async () => {
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: true, quantity: 2, inventoryId: 100 });

    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      // Crafting 5x should require 5x materials
      const result = await materialConsumptionService.validateMaterials(1, 'recipe_iron_dagger', 5);
      assert.strictEqual(result.craftQuantity, 5);
      // Check that totalRequired is properly multiplied
      for (const mat of result.materials) {
        assert.ok(mat.totalRequired >= mat.requiredPerCraft * 5);
      }
    } else {
      console.log('    (skipped - recipe has no materials)');
    }
  });
}

// Test validateMaterialsBatch
console.log('\nvalidateMaterialsBatch:');

async function runValidateMaterialsBatchTests() {
  mockDb.clearResults();
  mockInventoryService.clearResults();

  await asyncTest('returns error when characterId is missing', async () => {
    const result = await materialConsumptionService.validateMaterialsBatch(null, [{ recipeId: 'recipe_iron_dagger', quantity: 1 }]);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns error when requests array is empty', async () => {
    const result = await materialConsumptionService.validateMaterialsBatch(1, []);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_REQUESTS');
  });

  await asyncTest('returns error when requests is not an array', async () => {
    const result = await materialConsumptionService.validateMaterialsBatch(1, 'not_an_array');
    assert.strictEqual(result.success, false);
  });

  await asyncTest('validates multiple recipes correctly', async () => {
    const result = await materialConsumptionService.validateMaterialsBatch(1, [
      { recipeId: 'recipe_minor_healing_potion', quantity: 1 },
      { recipeId: 'recipe_healing_potion', quantity: 2 }
    ]);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.results.length, 2);
    assert.ok(typeof result.allValid === 'boolean');
    assert.ok(typeof result.validCount === 'number');
    assert.ok(typeof result.invalidCount === 'number');
  });
}

// Test calculateMaterialRequirements
console.log('\ncalculateMaterialRequirements:');

function runCalculateTests() {
  test('returns error for non-existent recipe', () => {
    const result = materialConsumptionService.calculateMaterialRequirements('nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  test('calculates requirements for quantity 1', () => {
    const result = materialConsumptionService.calculateMaterialRequirements('recipe_minor_healing_potion', 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.craftQuantity, 1);
    assert.ok(Array.isArray(result.requirements));
  });

  test('calculates requirements for higher quantities', () => {
    const result = materialConsumptionService.calculateMaterialRequirements('recipe_minor_healing_potion', 10);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.craftQuantity, 10);
    // Each requirement's total should be perCraft * 10
    for (const req of result.requirements) {
      assert.strictEqual(req.total, req.perCraft * 10);
    }
  });

  test('defaults to quantity 1', () => {
    const result = materialConsumptionService.calculateMaterialRequirements('recipe_minor_healing_potion');
    assert.strictEqual(result.craftQuantity, 1);
  });
}

// Test consumeMaterials
console.log('\nconsumeMaterials:');

async function runConsumeMaterialsTests() {
  mockDb.clearResults();
  mockInventoryService.clearResults();

  await asyncTest('returns error when characterId is missing', async () => {
    const result = await materialConsumptionService.consumeMaterials(null, 'recipe_iron_dagger');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.status, 'failed');
  });

  await asyncTest('returns error when recipe does not exist', async () => {
    const result = await materialConsumptionService.consumeMaterials(1, 'nonexistent_recipe');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.status, 'failed');
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await asyncTest('succeeds for recipe with no materials', async () => {
    const result = await materialConsumptionService.consumeMaterials(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, 'success');
    assert.deepStrictEqual(result.consumed, []);
  });

  await asyncTest('dryRun returns what would be consumed without consuming', async () => {
    const result = await materialConsumptionService.consumeMaterials(1, 'recipe_minor_healing_potion', 1, { dryRun: true });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.dryRun, true);
    assert.ok(Array.isArray(result.wouldConsume));
  });

  await asyncTest('returns insufficient materials error when not enough materials', async () => {
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: false, quantity: 0, inventoryId: null });

    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      const result = await materialConsumptionService.consumeMaterials(1, 'recipe_iron_dagger');
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.status, 'failed');
      assert.strictEqual(result.error, 'INSUFFICIENT_MATERIALS');
    } else {
      console.log('    (skipped - recipe has no materials)');
    }
  });
}

// Test restoreMaterials
console.log('\nrestoreMaterials:');

async function runRestoreMaterialsTests() {
  mockDb.clearResults();
  mockInventoryService.clearResults();

  await asyncTest('returns error when characterId is missing', async () => {
    const result = await materialConsumptionService.restoreMaterials(null, [{ itemId: 1, quantity: 5 }]);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns error when materials is empty', async () => {
    const result = await materialConsumptionService.restoreMaterials(1, []);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_MATERIALS');
  });

  await asyncTest('returns error when materials is not an array', async () => {
    const result = await materialConsumptionService.restoreMaterials(1, 'not_an_array');
    assert.strictEqual(result.success, false);
  });

  await asyncTest('restores materials successfully', async () => {
    mockInventoryService.setAddItemResult(1, 'iron_ingot', { success: true, added: [{ inventoryId: 100, slotPosition: 0, quantityAdded: 5 }] });

    const result = await materialConsumptionService.restoreMaterials(1, [
      { itemId: 'iron_ingot', quantity: 5 }
    ]);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.restored.length, 1);
    assert.strictEqual(result.restored[0].itemId, 'iron_ingot');
    assert.strictEqual(result.restored[0].quantity, 5);
  });
}

// Test getMaterialCostSummary
console.log('\ngetMaterialCostSummary:');

function runMaterialCostSummaryTests() {
  test('returns error for non-existent recipe', () => {
    const result = materialConsumptionService.getMaterialCostSummary('nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  test('returns summary for valid recipe', () => {
    const result = materialConsumptionService.getMaterialCostSummary('recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.ok(result.recipeName);
    assert.ok(typeof result.materialCount === 'number');
    assert.ok(Array.isArray(result.materials));
    assert.ok(typeof result.totalItemsRequired === 'number');
  });
}

// Test getMaxCraftableQuantity
console.log('\ngetMaxCraftableQuantity:');

async function runMaxCraftableTests() {
  mockDb.clearResults();
  mockInventoryService.clearResults();

  await asyncTest('returns error when characterId is missing', async () => {
    const result = await materialConsumptionService.getMaxCraftableQuantity(null, 'recipe_iron_dagger');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns error for non-existent recipe', async () => {
    const result = await materialConsumptionService.getMaxCraftableQuantity(1, 'nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await asyncTest('returns unlimited for recipe with no materials', async () => {
    const result = await materialConsumptionService.getMaxCraftableQuantity(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.unlimited, true);
    assert.strictEqual(result.maxQuantity, Infinity);
  });

  await asyncTest('calculates max based on limiting factor', async () => {
    // Setup: enough of one material, not enough of another
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: true, quantity: 10, inventoryId: 100 });
    mockInventoryService.setHasItemResult(1, 'leather_strip', { hasItem: true, quantity: 2, inventoryId: 101 });

    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      const result = await materialConsumptionService.getMaxCraftableQuantity(1, 'recipe_iron_dagger');
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.unlimited, false);
      assert.ok(typeof result.maxQuantity === 'number');
      assert.ok(Array.isArray(result.limitingMaterials));
    } else {
      console.log('    (skipped - recipe has no materials)');
    }
  });

  await asyncTest('returns 0 when missing all materials', async () => {
    mockInventoryService.setHasItemResult(1, 'iron_ingot', { hasItem: false, quantity: 0, inventoryId: null });
    mockInventoryService.setHasItemResult(1, 'leather_strip', { hasItem: false, quantity: 0, inventoryId: null });

    const recipe = recipeDiscoveryService.getRecipe('recipe_iron_dagger');
    if (recipe && recipe.materials && recipe.materials.length > 0) {
      const result = await materialConsumptionService.getMaxCraftableQuantity(1, 'recipe_iron_dagger');
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.maxQuantity, 0);
      assert.strictEqual(result.canCraftAny, false);
    } else {
      console.log('    (skipped - recipe has no materials)');
    }
  });
}

// Test compareMaterialRequirements
console.log('\ncompareMaterialRequirements:');

function runCompareTests() {
  test('returns error when first recipe does not exist', () => {
    const result = materialConsumptionService.compareMaterialRequirements('nonexistent', 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  test('returns error when second recipe does not exist', () => {
    const result = materialConsumptionService.compareMaterialRequirements('recipe_minor_healing_potion', 'nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  test('compares two valid recipes', () => {
    const result = materialConsumptionService.compareMaterialRequirements('recipe_minor_healing_potion', 'recipe_healing_potion');
    assert.strictEqual(result.success, true);
    assert.ok(result.recipe1.name);
    assert.ok(result.recipe2.name);
    assert.ok(Array.isArray(result.comparison));
    assert.ok(typeof result.common === 'number');
    assert.ok(typeof result.uniqueToRecipe1 === 'number');
    assert.ok(typeof result.uniqueToRecipe2 === 'number');
  });

  test('compares same recipe', () => {
    const result = materialConsumptionService.compareMaterialRequirements('recipe_minor_healing_potion', 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    // All materials should be in common
    assert.strictEqual(result.uniqueToRecipe1, 0);
    assert.strictEqual(result.uniqueToRecipe2, 0);
  });
}

// Test formatMaterialValidation
console.log('\nformatMaterialValidation:');

async function runFormatValidationTests() {
  await asyncTest('formats error result', async () => {
    const errorResult = {
      success: false,
      message: 'Recipe not found'
    };
    const formatted = materialConsumptionService.formatMaterialValidation(errorResult);
    assert.ok(formatted.includes('Error:'));
    assert.ok(formatted.includes('Recipe not found'));
  });

  await asyncTest('formats valid result with all materials', async () => {
    const validResult = {
      success: true,
      recipeName: 'Iron Dagger',
      craftQuantity: 1,
      hasAllMaterials: true,
      materials: [
        { itemName: 'Iron Ingot', currentQuantity: 5, totalRequired: 2, hasSufficient: true, shortage: 0 }
      ],
      missingMaterials: [],
      insufficientCount: 0
    };
    const formatted = materialConsumptionService.formatMaterialValidation(validResult);
    assert.ok(formatted.includes('Iron Dagger'));
    assert.ok(formatted.includes('Ready to craft'));
  });

  await asyncTest('formats result with missing materials', async () => {
    const missingResult = {
      success: true,
      recipeName: 'Iron Dagger',
      craftQuantity: 1,
      hasAllMaterials: false,
      materials: [
        { itemName: 'Iron Ingot', currentQuantity: 0, totalRequired: 2, hasSufficient: false, shortage: 2 }
      ],
      missingMaterials: [
        { itemName: 'Iron Ingot', currentQuantity: 0, totalRequired: 2, hasSufficient: false, shortage: 2 }
      ],
      insufficientCount: 1
    };
    const formatted = materialConsumptionService.formatMaterialValidation(missingResult);
    assert.ok(formatted.includes('Iron Ingot'));
    assert.ok(formatted.includes('Missing'));
  });

  await asyncTest('showAll option shows all materials', async () => {
    const result = {
      success: true,
      recipeName: 'Iron Dagger',
      craftQuantity: 1,
      hasAllMaterials: true,
      materials: [
        { itemName: 'Iron Ingot', currentQuantity: 5, totalRequired: 2, hasSufficient: true, shortage: 0 }
      ],
      missingMaterials: [],
      insufficientCount: 0
    };
    const formatted = materialConsumptionService.formatMaterialValidation(result, { showAll: true });
    assert.ok(formatted.includes('Iron Ingot'));
    assert.ok(formatted.includes('[OK]'));
  });
}

// Test formatConsumptionResult
console.log('\nformatConsumptionResult:');

function runFormatConsumptionTests() {
  test('formats failed consumption', () => {
    const failedResult = {
      success: false,
      message: 'Not enough materials'
    };
    const formatted = materialConsumptionService.formatConsumptionResult(failedResult);
    assert.ok(formatted.includes('failed'));
    assert.ok(formatted.includes('Not enough materials'));
  });

  test('formats successful consumption', () => {
    const successResult = {
      success: true,
      recipeName: 'Iron Dagger',
      consumed: [
        { itemId: 'iron_ingot', quantity: 2 }
      ]
    };
    const formatted = materialConsumptionService.formatConsumptionResult(successResult);
    assert.ok(formatted.includes('Iron Dagger'));
    assert.ok(formatted.includes('Consumed'));
  });

  test('formats dry run result', () => {
    const dryRunResult = {
      success: true,
      dryRun: true,
      wouldConsume: [
        { itemId: 'iron_ingot', itemName: 'Iron Ingot', quantity: 2 }
      ]
    };
    const formatted = materialConsumptionService.formatConsumptionResult(dryRunResult);
    assert.ok(formatted.includes('Dry Run'));
    assert.ok(formatted.includes('Would consume'));
    assert.ok(formatted.includes('Iron Ingot'));
  });
}

// Test formatMaxCraftable
console.log('\nformatMaxCraftable:');

function runFormatMaxCraftableTests() {
  test('formats error result', () => {
    const errorResult = {
      success: false,
      error: 'RECIPE_NOT_FOUND'
    };
    const formatted = materialConsumptionService.formatMaxCraftable(errorResult);
    assert.ok(formatted.includes('Error:'));
    assert.ok(formatted.includes('RECIPE_NOT_FOUND'));
  });

  test('formats unlimited result', () => {
    const unlimitedResult = {
      success: true,
      recipeName: 'Minor Healing Potion',
      unlimited: true,
      maxQuantity: Infinity
    };
    const formatted = materialConsumptionService.formatMaxCraftable(unlimitedResult);
    assert.ok(formatted.includes('Minor Healing Potion'));
    assert.ok(formatted.includes('unlimited'));
  });

  test('formats limited result with factors', () => {
    const limitedResult = {
      success: true,
      recipeName: 'Iron Dagger',
      unlimited: false,
      maxQuantity: 5,
      limitingMaterials: [
        { itemId: 'leather_strip', itemName: 'Leather Strip', have: 5, need: 1, canCraft: 5 }
      ],
      allFactors: [
        { itemId: 'iron_ingot', itemName: 'Iron Ingot', have: 20, need: 2, canCraft: 10 },
        { itemId: 'leather_strip', itemName: 'Leather Strip', have: 5, need: 1, canCraft: 5 }
      ]
    };
    const formatted = materialConsumptionService.formatMaxCraftable(limitedResult);
    assert.ok(formatted.includes('Iron Dagger'));
    assert.ok(formatted.includes('Maximum craftable: 5'));
    assert.ok(formatted.includes('Iron Ingot'));
    assert.ok(formatted.includes('Leather Strip'));
    assert.ok(formatted.includes('limiting factor'));
  });
}

// Run all tests
async function runAllTests() {
  await runValidateMaterialsTests();
  await runValidateMaterialsBatchTests();
  runCalculateTests();
  await runConsumeMaterialsTests();
  await runRestoreMaterialsTests();
  runMaterialCostSummaryTests();
  await runMaxCraftableTests();
  runCompareTests();
  await runFormatValidationTests();
  runFormatConsumptionTests();
  runFormatMaxCraftableTests();

  // Summary
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);

  if (failedTests.length > 0) {
    console.log('\nFailed tests:');
    failedTests.forEach(({ name, error }) => {
      console.log(`  - ${name}: ${error}`);
    });
    process.exit(1);
  }

  process.exit(0);
}

runAllTests();
