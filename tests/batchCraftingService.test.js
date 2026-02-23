/**
 * Tests for Batch Crafting Service
 * Tests batch crafting operations including validation, execution, and management
 */

const batchCraftingService = require('../server/services/batchCraftingService');
const materialConsumptionService = require('../server/services/materialConsumptionService');
const craftingSuccessService = require('../server/services/craftingSuccessService');
const craftingExperienceService = require('../server/services/craftingExperienceService');
const craftedItemQualityService = require('../server/services/craftedItemQualityService');
const craftingTimeDelayService = require('../server/services/craftingTimeDelayService');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');
const inventoryService = require('../server/services/inventoryService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Mock character IDs
const CHAR_1 = 2001;
const CHAR_2 = 2002;

// Mock recipe data
const mockRecipes = {
  'iron-sword': {
    id: 'iron-sword', name: 'Iron Sword', rarity: 'common',
    skillRequired: 'blacksmithing', skillLevelRequired: 5,
    outputItemId: 101, outputQuantity: 1,
    materials: [{ itemId: 1, quantity: 3 }, { itemId: 2, quantity: 1 }]
  },
  'health-potion': {
    id: 'health-potion', name: 'Health Potion', rarity: 'common',
    skillRequired: 'alchemy', skillLevelRequired: 1,
    outputItemId: 201, outputQuantity: 1,
    materials: [{ itemId: 10, quantity: 2 }]
  },
  'steel-dagger': {
    id: 'steel-dagger', name: 'Steel Dagger', rarity: 'uncommon',
    skillRequired: 'blacksmithing', skillLevelRequired: 10,
    outputItemId: 102, outputQuantity: 1,
    materials: [{ itemId: 3, quantity: 2 }, { itemId: 4, quantity: 1 }]
  },
  'no-material-item': {
    id: 'no-material-item', name: 'Magical Creation', rarity: 'common',
    skillRequired: 'magic', skillLevelRequired: 1,
    outputItemId: 301, outputQuantity: 1,
    materials: []
  }
};

const mockCharacterRecipes = {
  [CHAR_1]: ['iron-sword', 'health-potion', 'no-material-item'],
  [CHAR_2]: ['health-potion']
};

const mockCharacterSkills = {
  [CHAR_1]: { blacksmithing: 10, alchemy: 5, magic: 3 },
  [CHAR_2]: { alchemy: 2, blacksmithing: 1 }
};

let mockInventory = {};

function resetInventory() {
  mockInventory = {};
  mockInventory[String(CHAR_1)] = { 1: 20, 2: 10, 10: 30 };
  mockInventory[String(CHAR_2)] = { 10: 5 };
  mockInventory[CHAR_1] = mockInventory[String(CHAR_1)];
  mockInventory[CHAR_2] = mockInventory[String(CHAR_2)];
}

// Store originals for restoration
const originals = {
  getRecipe: recipeDiscoveryService.getRecipe,
  hasRecipe: recipeDiscoveryService.hasRecipe,
  getCraftCount: recipeDiscoveryService.getCraftCount,
  incrementCraftCount: recipeDiscoveryService.incrementCraftCount,
  getCharacterSkillLevel: craftingSuccessService.getCharacterSkillLevel,
  performCraftingRoll: craftingSuccessService.performCraftingRoll,
  validateMaterials: materialConsumptionService.validateMaterials,
  consumeMaterials: materialConsumptionService.consumeMaterials,
  restoreMaterials: materialConsumptionService.restoreMaterials,
  getMaxCraftableQuantity: materialConsumptionService.getMaxCraftableQuantity,
  calculateBatchCraftingExperience: craftingExperienceService.calculateBatchCraftingExperience,
  awardBatchCraftingExperience: craftingExperienceService.awardBatchCraftingExperience,
  determineCraftingQuality: craftedItemQualityService.determineCraftingQuality,
  addItemToInventory: inventoryService.addItemToInventory,
  checkCraftingCooldowns: craftingTimeDelayService.checkCraftingCooldowns,
  recordCraftingAction: craftingTimeDelayService.recordCraftingAction,
  calculateBatchDelay: craftingTimeDelayService.calculateBatchDelay
};

// Install mocks
recipeDiscoveryService.getRecipe = (recipeId) => mockRecipes[recipeId] || null;
recipeDiscoveryService.hasRecipe = async (characterId, recipeId) => {
  const charRecipes = mockCharacterRecipes[characterId] || [];
  return { known: charRecipes.includes(recipeId) };
};
recipeDiscoveryService.getCraftCount = async () => ({ success: true, count: 0 });
recipeDiscoveryService.incrementCraftCount = async () => ({ success: true });

craftingSuccessService.getCharacterSkillLevel = async (characterId, skillName) => {
  const skills = mockCharacterSkills[characterId] || {};
  return skills[skillName] || 1;
};
craftingSuccessService.performCraftingRoll = async () => ({
  success: true, isSuccess: true, producesOutput: true,
  outcome: 'success', outcomeData: { name: 'Success' },
  isCritical: false, qualityBonus: 0, materialRefund: 0
});

materialConsumptionService.validateMaterials = async (characterId, recipeId, quantity) => {
  const recipe = mockRecipes[recipeId];
  if (!recipe) return { success: false, valid: false, error: 'RECIPE_NOT_FOUND' };
  const inv = mockInventory[String(characterId)] || {};
  const missingMaterials = [];
  let valid = true;
  const materials = recipe.materials.map(mat => {
    const have = inv[mat.itemId] || 0;
    const need = mat.quantity * quantity;
    const hasSufficient = have >= need;
    if (!hasSufficient) { valid = false; missingMaterials.push({ itemId: mat.itemId, itemName: `Item #${mat.itemId}`, currentQuantity: have, totalRequired: need, shortage: need - have, hasSufficient: false }); }
    return { itemId: mat.itemId, itemName: `Item #${mat.itemId}`, currentQuantity: have, totalRequired: need, hasSufficient };
  });
  return { success: true, valid, recipeId: recipe.id, recipeName: recipe.name, craftQuantity: quantity, materials, missingMaterials, hasAllMaterials: valid };
};

materialConsumptionService.consumeMaterials = async (characterId, recipeId, quantity) => {
  const recipe = mockRecipes[recipeId];
  if (!recipe) return { success: false, error: 'RECIPE_NOT_FOUND' };
  const inv = mockInventory[String(characterId)] || {};
  for (const mat of recipe.materials) {
    if ((inv[mat.itemId] || 0) < mat.quantity * quantity) return { success: false, error: 'INSUFFICIENT_MATERIALS' };
  }
  const consumed = [];
  for (const mat of recipe.materials) {
    const qty = mat.quantity * quantity;
    inv[mat.itemId] = (inv[mat.itemId] || 0) - qty;
    consumed.push({ itemId: mat.itemId, quantity: qty });
  }
  return { success: true, recipeId: recipe.id, recipeName: recipe.name, craftQuantity: quantity, consumed };
};

materialConsumptionService.restoreMaterials = async (characterId, materials) => {
  const inv = mockInventory[String(characterId)] || {};
  for (const mat of materials) inv[mat.itemId] = (inv[mat.itemId] || 0) + mat.quantity;
  return { success: true };
};

materialConsumptionService.getMaxCraftableQuantity = async (characterId, recipeId) => {
  const recipe = mockRecipes[recipeId];
  if (!recipe) return { success: false };
  const inv = mockInventory[String(characterId)] || {};
  let maxQuantity = Infinity;
  for (const mat of recipe.materials) {
    const canCraft = Math.floor((inv[mat.itemId] || 0) / mat.quantity);
    if (canCraft < maxQuantity) maxQuantity = canCraft;
  }
  if (recipe.materials.length === 0) maxQuantity = Infinity;
  return { success: true, maxQuantity };
};

craftingExperienceService.calculateBatchCraftingExperience = (options) => {
  const baseExp = 25;
  const totalExp = options.quantity * baseExp;
  return { success: true, totalExp, itemExp: options.outcomes.map((o, i) => ({ index: i, baseExp, outcome: o })) };
};
craftingExperienceService.awardBatchCraftingExperience = async () => ({
  success: true, leveledUp: false, levelsGained: 0, newLevel: 10
});

craftedItemQualityService.determineCraftingQuality = (craftingResult) => {
  if (!craftingResult.producesOutput) return { success: true, producesOutput: false, qualityTier: null };
  return { success: true, producesOutput: true, qualityTier: 'normal', qualityTierName: 'Normal', qualityScore: 50 };
};

inventoryService.addItemToInventory = async (characterId, itemId, quantity) => ({
  success: true, added: { itemId, quantity }
});

craftingTimeDelayService.checkCraftingCooldowns = () => ({ canCraft: true, cooldownInfo: { craftsRemaining: 20 } });
craftingTimeDelayService.recordCraftingAction = () => ({ success: true });
craftingTimeDelayService.calculateBatchDelay = (recipeId, quantity) => ({
  success: true, totalDelayMs: quantity * 2000, totalDelaySeconds: quantity * 2, perItemDelayMs: 2000
});

// Run all tests in an async IIFE to support await
(async () => {
  async function runTest(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`✓ ${name}`);
    } catch (err) {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${err.message}`);
    }
  }

  console.log('\n=== Batch Crafting Service Tests ===\n');

  // ==========================================
  // Constants
  // ==========================================
  console.log('--- Constants Tests ---');

  await runTest('BATCH_CONFIG has expected default values', () => {
    const config = batchCraftingService.getBatchConfig();
    assertEqual(config.minQuantity, 1);
    assertEqual(config.maxQuantity, 100);
    assertEqual(config.defaultQuantity, 1);
    assertEqual(config.maxQueuedBatches, 5);
  });

  await runTest('BATCH_STATUS has expected values', () => {
    const { BATCH_STATUS } = batchCraftingService;
    assertEqual(BATCH_STATUS.PENDING, 'pending');
    assertEqual(BATCH_STATUS.IN_PROGRESS, 'in_progress');
    assertEqual(BATCH_STATUS.COMPLETED, 'completed');
    assertEqual(BATCH_STATUS.FAILED, 'failed');
    assertEqual(BATCH_STATUS.CANCELLED, 'cancelled');
    assertEqual(BATCH_STATUS.PARTIAL, 'partial');
  });

  await runTest('BATCH_ERROR has expected values', () => {
    const { BATCH_ERROR } = batchCraftingService;
    assertEqual(BATCH_ERROR.INVALID_CHARACTER_ID, 'INVALID_CHARACTER_ID');
    assertEqual(BATCH_ERROR.INVALID_RECIPE_ID, 'INVALID_RECIPE_ID');
    assertEqual(BATCH_ERROR.INVALID_QUANTITY, 'INVALID_QUANTITY');
    assertEqual(BATCH_ERROR.RECIPE_NOT_FOUND, 'RECIPE_NOT_FOUND');
    assertEqual(BATCH_ERROR.INSUFFICIENT_MATERIALS, 'INSUFFICIENT_MATERIALS');
  });

  // ==========================================
  // validateBatchRequest
  // ==========================================
  console.log('\n--- validateBatchRequest Tests ---');

  await runTest('validates valid batch request', async () => {
    resetInventory();
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 3);
    assert(result.valid);
    assertEqual(result.characterId, CHAR_1);
    assertEqual(result.recipeId, 'iron-sword');
    assertEqual(result.quantity, 3);
  });

  await runTest('rejects missing character ID', async () => {
    const result = await batchCraftingService.validateBatchRequest(null, 'iron-sword', 1);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_CHARACTER_ID');
  });

  await runTest('rejects missing recipe ID', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, null, 1);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_RECIPE_ID');
  });

  await runTest('rejects invalid quantity (zero)', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 0);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_QUANTITY');
  });

  await runTest('rejects invalid quantity (negative)', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', -1);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_QUANTITY');
  });

  await runTest('rejects quantity exceeding max', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 101);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_QUANTITY');
  });

  await runTest('rejects non-existent recipe', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'fake-recipe', 1);
    assert(!result.valid);
    assertEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await runTest('rejects unknown recipe (not learned)', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'steel-dagger', 1);
    assert(!result.valid);
    assertEqual(result.error, 'RECIPE_NOT_KNOWN');
  });

  await runTest('allows skipping known check', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_2, 'iron-sword', 1, {
      checkKnown: false, checkSkill: false, checkMaterials: false
    });
    assert(result.valid);
  });

  await runTest('defaults quantity to 1', async () => {
    resetInventory();
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'health-potion', undefined);
    assert(result.valid);
    assertEqual(result.quantity, 1);
  });

  await runTest('rejects decimal quantity', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'health-potion', 2.5);
    assert(!result.valid);
    assertEqual(result.error, 'INVALID_QUANTITY');
  });

  // ==========================================
  // executeBatchCraft
  // ==========================================
  console.log('\n--- executeBatchCraft Tests ---');

  await runTest('executes successful batch craft', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);
    assert(result.success);
    assert(result.batchId !== undefined);
    assertEqual(result.recipe.name, 'Health Potion');
    assertEqual(result.crafting.totalQuantity, 5);
    assertEqual(result.crafting.completedCount, 5);
  });

  await runTest('reports success and failure counts', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 10);
    assert(result.success);
    assertEqual(result.crafting.successCount + result.crafting.failureCount, result.crafting.totalQuantity);
    assert(result.crafting.successRate >= 0);
    assert(result.crafting.successRate <= 100);
  });

  await runTest('handles batch status', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);
    assert(result.success);
    assert(['completed', 'partial', 'failed'].includes(result.status));
  });

  await runTest('returns experience information', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    assert(result.success);
    assert(result.experience !== undefined);
    assert(result.experience.totalExp > 0);
    assertEqual(result.experience.skill, 'alchemy');
  });

  await runTest('returns output information', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    assert(result.success);
    assert(result.output !== undefined);
    assert(result.output.qualityBreakdown !== undefined);
  });

  await runTest('returns timing information', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    assert(result.success);
    assert(result.timing !== undefined);
    assert(result.timing.startedAt !== undefined);
    assert(result.timing.completedAt !== undefined);
    assert(result.timing.durationMs >= 0);
  });

  await runTest('fails for missing character ID', async () => {
    const result = await batchCraftingService.executeBatchCraft(null, 'health-potion', 1);
    assert(!result.success);
    assertEqual(result.error, 'INVALID_CHARACTER_ID');
  });

  await runTest('fails for unknown recipe', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'unknown-recipe', 1);
    assert(!result.success);
    assertEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await runTest('consumes materials from inventory', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const charIdStr = String(CHAR_1);
    const initialHerbs = mockInventory[charIdStr][10];
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);
    const expectedRemaining = initialHerbs - (5 * 2);
    assertEqual(mockInventory[charIdStr][10], expectedRemaining);
  });

  await runTest('handles recipes with no materials', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'no-material-item', 3);
    assert(result.success);
    assertEqual(result.crafting.totalQuantity, 3);
  });

  // ==========================================
  // previewBatchCraft
  // ==========================================
  console.log('\n--- previewBatchCraft Tests ---');

  await runTest('returns preview for valid batch', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.success);
    assertEqual(preview.recipe.name, 'Health Potion');
    assertEqual(preview.quantity, 5);
    assert(preview.character.skillLevel !== undefined);
  });

  await runTest('includes material information', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.materials !== undefined);
    assert(preview.materials.hasAll);
    assert(preview.materials.maxCraftable > 0);
  });

  await runTest('includes probability information', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.probabilities !== undefined);
    assert(preview.probabilities.success >= 0);
    assert(preview.probabilities.difficulty !== undefined);
  });

  await runTest('includes expected output', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.expectedOutput !== undefined);
    assert(preview.expectedOutput.minItems !== undefined);
    assert(preview.expectedOutput.maxItems !== undefined);
    assert(preview.expectedOutput.expectedItems !== undefined);
  });

  await runTest('includes experience estimate', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.experience !== undefined);
    assert(preview.experience.estimatedTotal > 0);
  });

  await runTest('includes timing estimate', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.timing !== undefined);
    assert(preview.timing.estimatedDelayMs > 0);
    assert(preview.timing.estimatedDelaySeconds > 0);
  });

  await runTest('includes cooldown information', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    assert(preview.cooldown !== undefined);
    assert(preview.cooldown.canCraft);
  });

  await runTest('shows missing materials', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'iron-sword', 100);
    assert(preview.success);
    assert(!preview.materials.hasAll);
    assert(preview.materials.missing.length > 0);
  });

  await runTest('fails for unknown recipe', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'unknown', 5);
    assert(!preview.success);
    assertEqual(preview.error, 'RECIPE_NOT_FOUND');
  });

  await runTest('defaults quantity to 1', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion');
    assert(preview.success);
    assertEqual(preview.quantity, 1);
  });

  // ==========================================
  // Batch Management
  // ==========================================
  console.log('\n--- Batch Management Tests ---');

  await runTest('getActiveBatches returns empty for new character', () => {
    const result = batchCraftingService.getActiveBatches(9999);
    assert(result.success);
    assertEqual(result.batches.length, 0);
    assertEqual(result.activeBatchCount, 0);
  });

  await runTest('tracks batches after crafting', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const result = batchCraftingService.getActiveBatches(CHAR_1);
    assert(result.success);
    assert(result.totalBatchCount > 0);
  });

  await runTest('returns batch details', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const result = batchCraftingService.getActiveBatches(CHAR_1);
    const batch = result.batches[0];
    assert(batch.id !== undefined);
    assertEqual(batch.recipeId, 'health-potion');
    assertEqual(batch.recipeName, 'Health Potion');
    assertEqual(batch.totalQuantity, 2);
    assert(batch.status !== undefined);
  });

  await runTest('getBatch returns specific batch by ID', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const craftResult = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const batchId = craftResult.batchId;
    const result = batchCraftingService.getBatch(CHAR_1, batchId);
    assert(result.success);
    assertEqual(result.batch.id, batchId);
  });

  await runTest('getBatch fails for unknown batch ID', () => {
    const result = batchCraftingService.getBatch(CHAR_1, 'unknown-batch-id');
    assert(!result.success);
    assertEqual(result.error, 'BATCH_NOT_FOUND');
  });

  await runTest('clearCompletedBatches clears batches', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const beforeClear = batchCraftingService.getActiveBatches(CHAR_1);
    assertEqual(beforeClear.totalBatchCount, 2);
    const clearResult = batchCraftingService.clearCompletedBatches(CHAR_1);
    assert(clearResult.success);
    assertEqual(clearResult.cleared, 2);
    const afterClear = batchCraftingService.getActiveBatches(CHAR_1);
    assertEqual(afterClear.totalBatchCount, 0);
  });

  // ==========================================
  // Utility Functions
  // ==========================================
  console.log('\n--- Utility Tests ---');

  await runTest('aggregateMaterials by item ID', () => {
    const materials = [
      { itemId: 1, quantity: 5 }, { itemId: 2, quantity: 3 },
      { itemId: 1, quantity: 3 }, { itemId: 2, quantity: 2 }
    ];
    const result = batchCraftingService.aggregateMaterials(materials);
    assertEqual(result.length, 2);
    const item1 = result.find(m => m.itemId === 1);
    const item2 = result.find(m => m.itemId === 2);
    assertEqual(item1.quantity, 8);
    assertEqual(item2.quantity, 5);
  });

  await runTest('aggregateMaterials handles empty array', () => {
    const result = batchCraftingService.aggregateMaterials([]);
    assertEqual(result.length, 0);
  });

  await runTest('aggregateProducedItems by quality', () => {
    const items = [
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 50 },
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 52 },
      { itemId: 101, quantity: 1, quality: 'exceptional', qualityScore: 75 }
    ];
    const result = batchCraftingService.aggregateProducedItems(items);
    assertEqual(result.length, 2);
    const normal = result.find(i => i.quality === 'normal');
    const exceptional = result.find(i => i.quality === 'exceptional');
    assertEqual(normal.quantity, 2);
    assertEqual(exceptional.quantity, 1);
  });

  // ==========================================
  // Formatting
  // ==========================================
  console.log('\n--- Formatting Tests ---');

  await runTest('formatBatchResult for successful batch', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    const formatted = batchCraftingService.formatBatchResult(result);
    assert(formatted.includes('Batch Crafting Complete'));
    assert(formatted.includes('Health Potion'));
    assert(formatted.includes('Experience gained'));
  });

  await runTest('formatBatchResult for failure', () => {
    const failedResult = { success: false, message: 'Not enough materials' };
    const formatted = batchCraftingService.formatBatchResult(failedResult);
    assert(formatted.includes('failed'));
    assert(formatted.includes('Not enough materials'));
  });

  await runTest('formatBatchPreview includes key sections', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    const formatted = batchCraftingService.formatBatchPreview(preview);
    assert(formatted.includes('Preview'));
    assert(formatted.includes('Health Potion'));
    assert(formatted.includes('Quantity: 5'));
    assert(formatted.includes('Success rate'));
    assert(formatted.includes('Expected output'));
    assert(formatted.includes('experience'));
  });

  await runTest('formatBatchPreview shows MISSING for insufficient materials', async () => {
    resetInventory();
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'iron-sword', 100);
    const formatted = batchCraftingService.formatBatchPreview(preview);
    assert(formatted.includes('MISSING'));
  });

  await runTest('formatActiveBatches shows batches', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const batches = batchCraftingService.getActiveBatches(CHAR_1);
    const formatted = batchCraftingService.formatActiveBatches(batches);
    assert(formatted.includes('Crafting Batches'));
    assert(formatted.includes('Health Potion'));
  });

  await runTest('formatActiveBatches shows empty message', () => {
    const batches = batchCraftingService.getActiveBatches(9999);
    const formatted = batchCraftingService.formatActiveBatches(batches);
    assert(formatted.includes('No active'));
  });

  // ==========================================
  // Configuration
  // ==========================================
  console.log('\n--- Configuration Tests ---');

  await runTest('getBatchConfig returns configuration', () => {
    const config = batchCraftingService.getBatchConfig();
    assert(config.minQuantity !== undefined);
    assert(config.maxQuantity !== undefined);
  });

  await runTest('updateBatchConfig updates valid values', () => {
    const originalConfig = batchCraftingService.getBatchConfig();
    const originalMax = originalConfig.maxQuantity;
    batchCraftingService.updateBatchConfig({ maxQuantity: 50 });
    const newConfig = batchCraftingService.getBatchConfig();
    assertEqual(newConfig.maxQuantity, 50);
    batchCraftingService.updateBatchConfig({ maxQuantity: originalMax });
  });

  await runTest('updateBatchConfig ignores invalid values', () => {
    const originalConfig = batchCraftingService.getBatchConfig();
    batchCraftingService.updateBatchConfig({ maxQuantity: -10 });
    const newConfig = batchCraftingService.getBatchConfig();
    assertEqual(newConfig.maxQuantity, originalConfig.maxQuantity);
  });

  await runTest('updateBatchConfig returns applied changes', () => {
    const result = batchCraftingService.updateBatchConfig({ minQuantity: 2 });
    assert(result.success);
    assertEqual(result.applied.minQuantity, 2);
    batchCraftingService.updateBatchConfig({ minQuantity: 1 });
  });

  // ==========================================
  // Edge Cases
  // ==========================================
  console.log('\n--- Edge Cases Tests ---');

  await runTest('handles crafting quantity of 1', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 1);
    assert(result.success);
    assertEqual(result.crafting.totalQuantity, 1);
  });

  await runTest('handles string character ID', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    const result = await batchCraftingService.executeBatchCraft(String(CHAR_1), 'health-potion', 2);
    assert(result.success);
  });

  await runTest('multiple characters craft independently', async () => {
    resetInventory();
    batchCraftingService.clearCompletedBatches(CHAR_1);
    batchCraftingService.clearCompletedBatches(CHAR_2);
    const result1 = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    const result2 = await batchCraftingService.executeBatchCraft(CHAR_2, 'health-potion', 2);
    assert(result1.success);
    assert(result2.success);
    const batches1 = batchCraftingService.getActiveBatches(CHAR_1);
    const batches2 = batchCraftingService.getActiveBatches(CHAR_2);
    assertEqual(batches1.totalBatchCount, 1);
    assertEqual(batches2.totalBatchCount, 1);
  });

  // Restore original functions
  Object.assign(recipeDiscoveryService, {
    getRecipe: originals.getRecipe,
    hasRecipe: originals.hasRecipe,
    getCraftCount: originals.getCraftCount,
    incrementCraftCount: originals.incrementCraftCount
  });
  Object.assign(craftingSuccessService, {
    getCharacterSkillLevel: originals.getCharacterSkillLevel,
    performCraftingRoll: originals.performCraftingRoll
  });
  Object.assign(materialConsumptionService, {
    validateMaterials: originals.validateMaterials,
    consumeMaterials: originals.consumeMaterials,
    restoreMaterials: originals.restoreMaterials,
    getMaxCraftableQuantity: originals.getMaxCraftableQuantity
  });
  Object.assign(craftingExperienceService, {
    calculateBatchCraftingExperience: originals.calculateBatchCraftingExperience,
    awardBatchCraftingExperience: originals.awardBatchCraftingExperience
  });
  craftedItemQualityService.determineCraftingQuality = originals.determineCraftingQuality;
  inventoryService.addItemToInventory = originals.addItemToInventory;
  Object.assign(craftingTimeDelayService, {
    checkCraftingCooldowns: originals.checkCraftingCooldowns,
    recordCraftingAction: originals.recordCraftingAction,
    calculateBatchDelay: originals.calculateBatchDelay
  });

  // ==========================================
  // Summary
  // ==========================================
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

  if (failed > 0) {
    process.exit(1);
  }
})();
