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

// ============================================
// Test Helpers
// ============================================

// Mock character IDs
const CHAR_1 = 2001;
const CHAR_2 = 2002;

// Mock recipe data
const mockRecipes = {
  'iron-sword': {
    id: 'iron-sword',
    name: 'Iron Sword',
    rarity: 'common',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 5,
    outputItemId: 101,
    outputQuantity: 1,
    materials: [
      { itemId: 1, quantity: 3 },  // Iron ore
      { itemId: 2, quantity: 1 }   // Coal
    ]
  },
  'health-potion': {
    id: 'health-potion',
    name: 'Health Potion',
    rarity: 'common',
    skillRequired: 'alchemy',
    skillLevelRequired: 1,
    outputItemId: 201,
    outputQuantity: 1,
    materials: [
      { itemId: 10, quantity: 2 }  // Herbs
    ]
  },
  'steel-dagger': {
    id: 'steel-dagger',
    name: 'Steel Dagger',
    rarity: 'uncommon',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 10,
    outputItemId: 102,
    outputQuantity: 1,
    materials: [
      { itemId: 3, quantity: 2 },  // Steel ingot
      { itemId: 4, quantity: 1 }   // Leather
    ]
  },
  'no-material-item': {
    id: 'no-material-item',
    name: 'Magical Creation',
    rarity: 'common',
    skillRequired: 'magic',
    skillLevelRequired: 1,
    outputItemId: 301,
    outputQuantity: 1,
    materials: []
  }
};

// Mock character recipes
const mockCharacterRecipes = {
  [CHAR_1]: ['iron-sword', 'health-potion', 'no-material-item'],
  [CHAR_2]: ['health-potion']
};

// Mock character skills
const mockCharacterSkills = {
  [CHAR_1]: { blacksmithing: 10, alchemy: 5, magic: 3 },
  [CHAR_2]: { alchemy: 2, blacksmithing: 1 }
};

// Mock inventory
const mockInventory = {
  [CHAR_1]: {
    1: 20,   // Iron ore
    2: 10,   // Coal
    10: 30   // Herbs
  },
  [CHAR_2]: {
    10: 5    // Herbs
  }
};

// Store original functions
let originalGetRecipe;
let originalHasRecipe;
let originalGetCraftCount;
let originalIncrementCraftCount;
let originalGetCharacterSkillLevel;
let originalValidateMaterials;
let originalConsumeMaterials;
let originalRestoreMaterials;
let originalGetMaxCraftableQuantity;
let originalPerformCraftingRoll;
let originalCalculateBatchCraftingExperience;
let originalAwardBatchCraftingExperience;
let originalDetermineCraftingQuality;
let originalAddItemToInventory;
let originalCheckCraftingCooldowns;
let originalRecordCraftingAction;
let originalCalculateBatchDelay;

// ============================================
// Setup and Teardown
// ============================================

beforeAll(() => {
  // Mock recipeDiscoveryService
  originalGetRecipe = recipeDiscoveryService.getRecipe;
  originalHasRecipe = recipeDiscoveryService.hasRecipe;
  originalGetCraftCount = recipeDiscoveryService.getCraftCount;
  originalIncrementCraftCount = recipeDiscoveryService.incrementCraftCount;

  recipeDiscoveryService.getRecipe = (recipeId) => mockRecipes[recipeId] || null;

  recipeDiscoveryService.hasRecipe = async (characterId, recipeId) => {
    const charRecipes = mockCharacterRecipes[characterId] || [];
    return { known: charRecipes.includes(recipeId) };
  };

  recipeDiscoveryService.getCraftCount = async (characterId, recipeId) => {
    return { success: true, count: 0 };
  };

  recipeDiscoveryService.incrementCraftCount = async () => ({ success: true });

  // Mock craftingSuccessService
  originalGetCharacterSkillLevel = craftingSuccessService.getCharacterSkillLevel;
  originalPerformCraftingRoll = craftingSuccessService.performCraftingRoll;

  craftingSuccessService.getCharacterSkillLevel = async (characterId, skillName) => {
    const skills = mockCharacterSkills[characterId] || {};
    return skills[skillName] || 1;
  };

  craftingSuccessService.performCraftingRoll = async (characterId, recipeId, options) => {
    // Simulate mostly successful crafts
    const roll = Math.random();
    if (roll < 0.7) {
      return {
        success: true,
        isSuccess: true,
        producesOutput: true,
        outcome: 'success',
        outcomeData: { name: 'Success' },
        isCritical: false,
        qualityBonus: 0,
        materialRefund: 0
      };
    } else if (roll < 0.85) {
      return {
        success: true,
        isSuccess: true,
        producesOutput: true,
        outcome: 'critical_success',
        outcomeData: { name: 'Critical Success' },
        isCritical: true,
        qualityBonus: 25,
        materialRefund: 0.25
      };
    } else {
      return {
        success: true,
        isSuccess: false,
        producesOutput: false,
        outcome: 'failure',
        outcomeData: { name: 'Failure' },
        isCritical: false,
        qualityBonus: 0,
        materialRefund: 0.5
      };
    }
  };

  // Mock materialConsumptionService
  originalValidateMaterials = materialConsumptionService.validateMaterials;
  originalConsumeMaterials = materialConsumptionService.consumeMaterials;
  originalRestoreMaterials = materialConsumptionService.restoreMaterials;
  originalGetMaxCraftableQuantity = materialConsumptionService.getMaxCraftableQuantity;

  materialConsumptionService.validateMaterials = async (characterId, recipeId, quantity) => {
    const recipe = mockRecipes[recipeId];
    if (!recipe) return { success: false, valid: false, error: 'RECIPE_NOT_FOUND' };

    const inv = mockInventory[characterId] || {};
    const missingMaterials = [];
    let valid = true;

    const materials = recipe.materials.map(mat => {
      const have = inv[mat.itemId] || 0;
      const need = mat.quantity * quantity;
      const hasSufficient = have >= need;
      if (!hasSufficient) {
        valid = false;
        missingMaterials.push({
          itemId: mat.itemId,
          itemName: `Item #${mat.itemId}`,
          currentQuantity: have,
          totalRequired: need,
          shortage: need - have,
          hasSufficient: false
        });
      }
      return {
        itemId: mat.itemId,
        itemName: `Item #${mat.itemId}`,
        currentQuantity: have,
        totalRequired: need,
        hasSufficient
      };
    });

    return {
      success: true,
      valid,
      recipeId: recipe.id,
      recipeName: recipe.name,
      craftQuantity: quantity,
      materials,
      missingMaterials,
      hasAllMaterials: valid
    };
  };

  materialConsumptionService.consumeMaterials = async (characterId, recipeId, quantity) => {
    const recipe = mockRecipes[recipeId];
    if (!recipe) return { success: false, error: 'RECIPE_NOT_FOUND' };

    const inv = mockInventory[characterId] || {};

    // Check if we have enough
    for (const mat of recipe.materials) {
      const have = inv[mat.itemId] || 0;
      const need = mat.quantity * quantity;
      if (have < need) {
        return { success: false, error: 'INSUFFICIENT_MATERIALS' };
      }
    }

    // Consume
    const consumed = [];
    for (const mat of recipe.materials) {
      const qty = mat.quantity * quantity;
      inv[mat.itemId] = (inv[mat.itemId] || 0) - qty;
      consumed.push({ itemId: mat.itemId, quantity: qty });
    }

    return {
      success: true,
      recipeId: recipe.id,
      recipeName: recipe.name,
      craftQuantity: quantity,
      consumed
    };
  };

  materialConsumptionService.restoreMaterials = async (characterId, materials) => {
    const inv = mockInventory[characterId] || {};
    for (const mat of materials) {
      inv[mat.itemId] = (inv[mat.itemId] || 0) + mat.quantity;
    }
    return { success: true };
  };

  materialConsumptionService.getMaxCraftableQuantity = async (characterId, recipeId) => {
    const recipe = mockRecipes[recipeId];
    if (!recipe) return { success: false };

    const inv = mockInventory[characterId] || {};
    let maxQuantity = Infinity;

    for (const mat of recipe.materials) {
      const have = inv[mat.itemId] || 0;
      const canCraft = Math.floor(have / mat.quantity);
      if (canCraft < maxQuantity) {
        maxQuantity = canCraft;
      }
    }

    if (recipe.materials.length === 0) {
      maxQuantity = Infinity;
    }

    return { success: true, maxQuantity };
  };

  // Mock craftingExperienceService
  originalCalculateBatchCraftingExperience = craftingExperienceService.calculateBatchCraftingExperience;
  originalAwardBatchCraftingExperience = craftingExperienceService.awardBatchCraftingExperience;

  craftingExperienceService.calculateBatchCraftingExperience = (options) => {
    const baseExp = 25;
    const totalExp = options.quantity * baseExp;
    return {
      success: true,
      totalExp,
      itemExp: options.outcomes.map((o, i) => ({ index: i, baseExp, outcome: o }))
    };
  };

  craftingExperienceService.awardBatchCraftingExperience = async () => {
    return {
      success: true,
      leveledUp: false,
      levelsGained: 0,
      newLevel: 10
    };
  };

  // Mock craftedItemQualityService
  originalDetermineCraftingQuality = craftedItemQualityService.determineCraftingQuality;

  craftedItemQualityService.determineCraftingQuality = (craftingResult, options) => {
    if (!craftingResult.producesOutput) {
      return { success: true, producesOutput: false, qualityTier: null };
    }
    return {
      success: true,
      producesOutput: true,
      qualityTier: 'normal',
      qualityTierName: 'Normal',
      qualityScore: 50
    };
  };

  // Mock inventoryService
  originalAddItemToInventory = inventoryService.addItemToInventory;

  inventoryService.addItemToInventory = async (characterId, itemId, quantity) => {
    return { success: true, added: { itemId, quantity } };
  };

  // Mock craftingTimeDelayService
  originalCheckCraftingCooldowns = craftingTimeDelayService.checkCraftingCooldowns;
  originalRecordCraftingAction = craftingTimeDelayService.recordCraftingAction;
  originalCalculateBatchDelay = craftingTimeDelayService.calculateBatchDelay;

  craftingTimeDelayService.checkCraftingCooldowns = (characterId, recipeId, options) => {
    return { canCraft: true, cooldownInfo: { craftsRemaining: 20 } };
  };

  craftingTimeDelayService.recordCraftingAction = () => ({ success: true });

  craftingTimeDelayService.calculateBatchDelay = (recipeId, quantity, options) => {
    return {
      success: true,
      totalDelayMs: quantity * 2000,
      totalDelaySeconds: quantity * 2,
      perItemDelayMs: 2000
    };
  };
});

afterAll(() => {
  // Restore original functions
  recipeDiscoveryService.getRecipe = originalGetRecipe;
  recipeDiscoveryService.hasRecipe = originalHasRecipe;
  recipeDiscoveryService.getCraftCount = originalGetCraftCount;
  recipeDiscoveryService.incrementCraftCount = originalIncrementCraftCount;
  craftingSuccessService.getCharacterSkillLevel = originalGetCharacterSkillLevel;
  craftingSuccessService.performCraftingRoll = originalPerformCraftingRoll;
  materialConsumptionService.validateMaterials = originalValidateMaterials;
  materialConsumptionService.consumeMaterials = originalConsumeMaterials;
  materialConsumptionService.restoreMaterials = originalRestoreMaterials;
  materialConsumptionService.getMaxCraftableQuantity = originalGetMaxCraftableQuantity;
  craftingExperienceService.calculateBatchCraftingExperience = originalCalculateBatchCraftingExperience;
  craftingExperienceService.awardBatchCraftingExperience = originalAwardBatchCraftingExperience;
  craftedItemQualityService.determineCraftingQuality = originalDetermineCraftingQuality;
  inventoryService.addItemToInventory = originalAddItemToInventory;
  craftingTimeDelayService.checkCraftingCooldowns = originalCheckCraftingCooldowns;
  craftingTimeDelayService.recordCraftingAction = originalRecordCraftingAction;
  craftingTimeDelayService.calculateBatchDelay = originalCalculateBatchDelay;
});

beforeEach(() => {
  // Reset mock inventory - use string keys since service converts characterId to string
  const char1Str = String(CHAR_1);
  const char2Str = String(CHAR_2);

  mockInventory[char1Str] = {
    1: 20,   // Iron ore
    2: 10,   // Coal
    10: 30   // Herbs
  };
  mockInventory[char2Str] = {
    10: 5    // Herbs
  };

  // Also set numeric keys for compatibility with some tests
  mockInventory[CHAR_1] = mockInventory[char1Str];
  mockInventory[CHAR_2] = mockInventory[char2Str];

  // Clear active batches
  batchCraftingService.clearCompletedBatches(CHAR_1);
  batchCraftingService.clearCompletedBatches(CHAR_2);
});

// ============================================
// Constants Tests
// ============================================

describe('Constants', () => {
  test('BATCH_CONFIG has expected default values', () => {
    const config = batchCraftingService.getBatchConfig();
    expect(config.minQuantity).toBe(1);
    expect(config.maxQuantity).toBe(100);
    expect(config.defaultQuantity).toBe(1);
    expect(config.maxQueuedBatches).toBe(5);
  });

  test('BATCH_STATUS has expected values', () => {
    const { BATCH_STATUS } = batchCraftingService;
    expect(BATCH_STATUS.PENDING).toBe('pending');
    expect(BATCH_STATUS.IN_PROGRESS).toBe('in_progress');
    expect(BATCH_STATUS.COMPLETED).toBe('completed');
    expect(BATCH_STATUS.FAILED).toBe('failed');
    expect(BATCH_STATUS.CANCELLED).toBe('cancelled');
    expect(BATCH_STATUS.PARTIAL).toBe('partial');
  });

  test('BATCH_ERROR has expected values', () => {
    const { BATCH_ERROR } = batchCraftingService;
    expect(BATCH_ERROR.INVALID_CHARACTER_ID).toBe('INVALID_CHARACTER_ID');
    expect(BATCH_ERROR.INVALID_RECIPE_ID).toBe('INVALID_RECIPE_ID');
    expect(BATCH_ERROR.INVALID_QUANTITY).toBe('INVALID_QUANTITY');
    expect(BATCH_ERROR.RECIPE_NOT_FOUND).toBe('RECIPE_NOT_FOUND');
    expect(BATCH_ERROR.INSUFFICIENT_MATERIALS).toBe('INSUFFICIENT_MATERIALS');
  });
});

// ============================================
// Validation Tests
// ============================================

describe('validateBatchRequest', () => {
  test('validates valid batch request', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 3);
    expect(result.valid).toBe(true);
    expect(result.characterId).toBe(CHAR_1);
    expect(result.recipeId).toBe('iron-sword');
    expect(result.quantity).toBe(3);
  });

  test('rejects missing character ID', async () => {
    const result = await batchCraftingService.validateBatchRequest(null, 'iron-sword', 1);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_CHARACTER_ID');
  });

  test('rejects missing recipe ID', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, null, 1);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_RECIPE_ID');
  });

  test('rejects invalid quantity (zero)', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 0);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_QUANTITY');
  });

  test('rejects invalid quantity (negative)', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', -1);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_QUANTITY');
  });

  test('rejects quantity exceeding max', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 101);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_QUANTITY');
  });

  test('rejects non-existent recipe', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'fake-recipe', 1);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('RECIPE_NOT_FOUND');
  });

  test('rejects unknown recipe', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'steel-dagger', 1);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('RECIPE_NOT_KNOWN');
  });

  test('rejects insufficient skill level', async () => {
    // CHAR_2 has low blacksmithing skill
    const result = await batchCraftingService.validateBatchRequest(CHAR_2, 'iron-sword', 1, {
      checkKnown: false // Skip known check for this test
    });
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INSUFFICIENT_SKILL');
  });

  test('rejects insufficient materials', async () => {
    // Try to craft more than materials allow
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'iron-sword', 10);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INSUFFICIENT_MATERIALS');
  });

  test('allows skipping known check', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_2, 'iron-sword', 1, {
      checkKnown: false,
      checkSkill: false,
      checkMaterials: false
    });
    expect(result.valid).toBe(true);
  });

  test('defaults quantity to 1', async () => {
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'health-potion', undefined);
    expect(result.valid).toBe(true);
    expect(result.quantity).toBe(1);
  });
});

// ============================================
// Batch Execution Tests
// ============================================

describe('executeBatchCraft', () => {
  test('executes successful batch craft', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);

    expect(result.success).toBe(true);
    expect(result.batchId).toBeDefined();
    expect(result.recipe.name).toBe('Health Potion');
    expect(result.crafting.totalQuantity).toBe(5);
    expect(result.crafting.completedCount).toBe(5);
  });

  test('reports success and failure counts', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 10);

    expect(result.success).toBe(true);
    expect(result.crafting.successCount + result.crafting.failureCount).toBe(result.crafting.totalQuantity);
    expect(result.crafting.successRate).toBeGreaterThanOrEqual(0);
    expect(result.crafting.successRate).toBeLessThanOrEqual(100);
  });

  test('handles partial success status', async () => {
    // This test may have varying results due to random crafting outcomes
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 15);

    expect(result.success).toBe(true);
    expect(['completed', 'partial', 'failed']).toContain(result.status);
  });

  test('returns experience information', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);

    expect(result.success).toBe(true);
    expect(result.experience).toBeDefined();
    expect(result.experience.totalExp).toBeGreaterThan(0);
    expect(result.experience.skill).toBe('alchemy');
  });

  test('returns output information', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);

    expect(result.success).toBe(true);
    expect(result.output).toBeDefined();
    expect(result.output.qualityBreakdown).toBeDefined();
  });

  test('returns timing information', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    expect(result.success).toBe(true);
    expect(result.timing).toBeDefined();
    expect(result.timing.startedAt).toBeDefined();
    expect(result.timing.completedAt).toBeDefined();
    expect(result.timing.durationMs).toBeGreaterThanOrEqual(0);
  });

  test('fails for missing character ID', async () => {
    const result = await batchCraftingService.executeBatchCraft(null, 'health-potion', 1);
    expect(result.success).toBe(false);
    expect(result.error).toBe('INVALID_CHARACTER_ID');
  });

  test('fails for unknown recipe', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'unknown-recipe', 1);
    expect(result.success).toBe(false);
    expect(result.error).toBe('RECIPE_NOT_FOUND');
  });

  test('consumes materials from inventory', async () => {
    // The service converts characterId to string, so mock inventory needs to match
    const charIdStr = String(CHAR_1);
    mockInventory[charIdStr] = { ...mockInventory[CHAR_1] };
    const initialHerbs = mockInventory[charIdStr][10];

    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);

    // Health potion needs 2 herbs per craft
    const expectedRemaining = initialHerbs - (5 * 2);
    expect(mockInventory[charIdStr][10]).toBe(expectedRemaining);
  });

  test('handles recipes with no materials', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'no-material-item', 3);
    expect(result.success).toBe(true);
    expect(result.crafting.totalQuantity).toBe(3);
  });
});

// ============================================
// Batch Preview Tests
// ============================================

describe('previewBatchCraft', () => {
  test('returns preview for valid batch', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.success).toBe(true);
    expect(preview.recipe.name).toBe('Health Potion');
    expect(preview.quantity).toBe(5);
    expect(preview.character.skillLevel).toBeDefined();
  });

  test('includes material information', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.materials).toBeDefined();
    expect(preview.materials.hasAll).toBe(true);
    expect(preview.materials.maxCraftable).toBeGreaterThan(0);
  });

  test('includes probability information', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.probabilities).toBeDefined();
    expect(preview.probabilities.success).toBeGreaterThanOrEqual(0);
    expect(preview.probabilities.difficulty).toBeDefined();
  });

  test('includes expected output', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.expectedOutput).toBeDefined();
    expect(preview.expectedOutput.minItems).toBeDefined();
    expect(preview.expectedOutput.maxItems).toBeDefined();
    expect(preview.expectedOutput.expectedItems).toBeDefined();
  });

  test('includes experience estimate', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.experience).toBeDefined();
    expect(preview.experience.estimatedTotal).toBeGreaterThan(0);
  });

  test('includes timing estimate', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.timing).toBeDefined();
    expect(preview.timing.estimatedDelayMs).toBeGreaterThan(0);
    expect(preview.timing.estimatedDelaySeconds).toBeGreaterThan(0);
  });

  test('includes cooldown information', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);

    expect(preview.cooldown).toBeDefined();
    expect(preview.cooldown.canCraft).toBe(true);
  });

  test('shows missing materials', async () => {
    // Try to preview crafting more than we have materials for
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'iron-sword', 100);

    expect(preview.success).toBe(true);
    expect(preview.materials.hasAll).toBe(false);
    expect(preview.materials.missing.length).toBeGreaterThan(0);
  });

  test('fails for unknown recipe', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'unknown', 5);
    expect(preview.success).toBe(false);
    expect(preview.error).toBe('RECIPE_NOT_FOUND');
  });

  test('defaults quantity to 1', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion');
    expect(preview.success).toBe(true);
    expect(preview.quantity).toBe(1);
  });
});

// ============================================
// Batch Management Tests
// ============================================

describe('getActiveBatches', () => {
  test('returns empty for new character', () => {
    const result = batchCraftingService.getActiveBatches(9999);
    expect(result.success).toBe(true);
    expect(result.batches).toHaveLength(0);
    expect(result.activeBatchCount).toBe(0);
  });

  test('tracks batches after crafting', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    const result = batchCraftingService.getActiveBatches(CHAR_1);
    expect(result.success).toBe(true);
    expect(result.totalBatchCount).toBeGreaterThan(0);
  });

  test('returns batch details', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    const result = batchCraftingService.getActiveBatches(CHAR_1);
    const batch = result.batches[0];

    expect(batch.id).toBeDefined();
    expect(batch.recipeId).toBe('health-potion');
    expect(batch.recipeName).toBe('Health Potion');
    expect(batch.totalQuantity).toBe(2);
    expect(batch.status).toBeDefined();
  });
});

describe('getBatch', () => {
  test('returns specific batch by ID', async () => {
    const craftResult = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    const batchId = craftResult.batchId;

    const result = batchCraftingService.getBatch(CHAR_1, batchId);
    expect(result.success).toBe(true);
    expect(result.batch.id).toBe(batchId);
  });

  test('fails for unknown batch ID', () => {
    const result = batchCraftingService.getBatch(CHAR_1, 'unknown-batch-id');
    expect(result.success).toBe(false);
    expect(result.error).toBe('BATCH_NOT_FOUND');
  });
});

describe('clearCompletedBatches', () => {
  test('clears completed batches', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    const beforeClear = batchCraftingService.getActiveBatches(CHAR_1);
    expect(beforeClear.totalBatchCount).toBe(2);

    const clearResult = batchCraftingService.clearCompletedBatches(CHAR_1);
    expect(clearResult.success).toBe(true);
    expect(clearResult.cleared).toBe(2);

    const afterClear = batchCraftingService.getActiveBatches(CHAR_1);
    expect(afterClear.totalBatchCount).toBe(0);
  });

  test('returns count of cleared batches', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 1);

    const result = batchCraftingService.clearCompletedBatches(CHAR_1);
    expect(result.cleared).toBe(1);
  });
});

// ============================================
// Utility Function Tests
// ============================================

describe('aggregateMaterials', () => {
  test('aggregates materials by item ID', () => {
    const materials = [
      { itemId: 1, quantity: 5 },
      { itemId: 2, quantity: 3 },
      { itemId: 1, quantity: 3 },
      { itemId: 2, quantity: 2 }
    ];

    const result = batchCraftingService.aggregateMaterials(materials);

    expect(result).toHaveLength(2);
    const item1 = result.find(m => m.itemId === 1);
    const item2 = result.find(m => m.itemId === 2);
    expect(item1.quantity).toBe(8);
    expect(item2.quantity).toBe(5);
  });

  test('handles empty array', () => {
    const result = batchCraftingService.aggregateMaterials([]);
    expect(result).toHaveLength(0);
  });

  test('handles single material', () => {
    const result = batchCraftingService.aggregateMaterials([{ itemId: 1, quantity: 10 }]);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(10);
  });
});

describe('aggregateProducedItems', () => {
  test('aggregates items by quality', () => {
    const items = [
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 50 },
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 52 },
      { itemId: 101, quantity: 1, quality: 'exceptional', qualityScore: 75 }
    ];

    const result = batchCraftingService.aggregateProducedItems(items);

    expect(result).toHaveLength(2);
    const normal = result.find(i => i.quality === 'normal');
    const exceptional = result.find(i => i.quality === 'exceptional');
    expect(normal.quantity).toBe(2);
    expect(exceptional.quantity).toBe(1);
  });

  test('averages quality scores', () => {
    const items = [
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 50 },
      { itemId: 101, quantity: 1, quality: 'normal', qualityScore: 60 }
    ];

    const result = batchCraftingService.aggregateProducedItems(items);
    const normal = result.find(i => i.quality === 'normal');

    // Average of 50 and 55 (first avg) = ~52-53
    expect(normal.qualityScore).toBeGreaterThanOrEqual(50);
    expect(normal.qualityScore).toBeLessThanOrEqual(60);
  });
});

// ============================================
// Formatting Tests
// ============================================

describe('formatBatchResult', () => {
  test('formats successful batch result', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    const formatted = batchCraftingService.formatBatchResult(result);

    expect(formatted).toContain('Batch Crafting Complete');
    expect(formatted).toContain('Health Potion');
    expect(formatted).toContain('Experience gained');
  });

  test('formats failure message', () => {
    const failedResult = {
      success: false,
      message: 'Not enough materials'
    };

    const formatted = batchCraftingService.formatBatchResult(failedResult);
    expect(formatted).toContain('failed');
    expect(formatted).toContain('Not enough materials');
  });
});

describe('formatBatchPreview', () => {
  test('formats preview with all sections', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    const formatted = batchCraftingService.formatBatchPreview(preview);

    expect(formatted).toContain('Preview');
    expect(formatted).toContain('Health Potion');
    expect(formatted).toContain('Quantity: 5');
    expect(formatted).toContain('Success rate');
    expect(formatted).toContain('Expected output');
    expect(formatted).toContain('experience');
  });

  test('formats preview with missing materials', async () => {
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'iron-sword', 100);
    const formatted = batchCraftingService.formatBatchPreview(preview);

    expect(formatted).toContain('MISSING');
  });

  test('formats failure message', () => {
    const failedPreview = {
      success: false,
      message: 'Recipe not found'
    };

    const formatted = batchCraftingService.formatBatchPreview(failedPreview);
    expect(formatted).toContain('failed');
    expect(formatted).toContain('Recipe not found');
  });
});

describe('formatActiveBatches', () => {
  test('formats batch list', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    const batches = batchCraftingService.getActiveBatches(CHAR_1);
    const formatted = batchCraftingService.formatActiveBatches(batches);

    expect(formatted).toContain('Crafting Batches');
    expect(formatted).toContain('Health Potion');
  });

  test('shows empty message', () => {
    const batches = batchCraftingService.getActiveBatches(9999);
    const formatted = batchCraftingService.formatActiveBatches(batches);

    expect(formatted).toContain('No active');
  });
});

// ============================================
// Configuration Tests
// ============================================

describe('getBatchConfig', () => {
  test('returns configuration copy', () => {
    const config = batchCraftingService.getBatchConfig();
    expect(config.minQuantity).toBeDefined();
    expect(config.maxQuantity).toBeDefined();
  });
});

describe('updateBatchConfig', () => {
  test('updates valid configuration values', () => {
    const originalConfig = batchCraftingService.getBatchConfig();
    const originalMax = originalConfig.maxQuantity;

    batchCraftingService.updateBatchConfig({ maxQuantity: 50 });

    const newConfig = batchCraftingService.getBatchConfig();
    expect(newConfig.maxQuantity).toBe(50);

    // Restore
    batchCraftingService.updateBatchConfig({ maxQuantity: originalMax });
  });

  test('ignores invalid configuration values', () => {
    const originalConfig = batchCraftingService.getBatchConfig();

    batchCraftingService.updateBatchConfig({ maxQuantity: -10 });

    const newConfig = batchCraftingService.getBatchConfig();
    expect(newConfig.maxQuantity).toBe(originalConfig.maxQuantity);
  });

  test('returns applied changes', () => {
    const result = batchCraftingService.updateBatchConfig({ minQuantity: 2 });

    expect(result.success).toBe(true);
    expect(result.applied.minQuantity).toBe(2);

    // Restore
    batchCraftingService.updateBatchConfig({ minQuantity: 1 });
  });
});

// ============================================
// Edge Cases Tests
// ============================================

describe('Edge Cases', () => {
  test('handles crafting quantity of 1', async () => {
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 1);
    expect(result.success).toBe(true);
    expect(result.crafting.totalQuantity).toBe(1);
  });

  test('handles maximum quantity', async () => {
    // Set up enough materials
    mockInventory[CHAR_1][10] = 1000;

    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 100);
    expect(result.success).toBe(true);
    expect(result.crafting.totalQuantity).toBe(100);
  });

  test('handles string character ID', async () => {
    const result = await batchCraftingService.executeBatchCraft(String(CHAR_1), 'health-potion', 2);
    expect(result.success).toBe(true);
  });

  test('handles multiple batches for same recipe', async () => {
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);
    await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 2);

    const batches = batchCraftingService.getActiveBatches(CHAR_1);
    expect(batches.totalBatchCount).toBe(2);
  });

  test('handles decimal quantity (floors to integer)', async () => {
    // Validation should reject non-integers
    const result = await batchCraftingService.validateBatchRequest(CHAR_1, 'health-potion', 2.5);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('INVALID_QUANTITY');
  });
});

// ============================================
// Integration Tests
// ============================================

describe('Integration', () => {
  test('full batch crafting workflow', async () => {
    // 1. Preview
    const preview = await batchCraftingService.previewBatchCraft(CHAR_1, 'health-potion', 5);
    expect(preview.success).toBe(true);
    expect(preview.materials.hasAll).toBe(true);

    // 2. Validate
    const validation = await batchCraftingService.validateBatchRequest(CHAR_1, 'health-potion', 5);
    expect(validation.valid).toBe(true);

    // 3. Execute
    const result = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 5);
    expect(result.success).toBe(true);

    // 4. Check batches
    const batches = batchCraftingService.getActiveBatches(CHAR_1);
    expect(batches.totalBatchCount).toBe(1);

    // 5. Get batch details
    const batchDetails = batchCraftingService.getBatch(CHAR_1, result.batchId);
    expect(batchDetails.success).toBe(true);
    expect(batchDetails.batch.status).not.toBe('pending');

    // 6. Clear completed
    const cleared = batchCraftingService.clearCompletedBatches(CHAR_1);
    expect(cleared.cleared).toBe(1);
  });

  test('multiple characters crafting independently', async () => {
    // Both characters craft
    const result1 = await batchCraftingService.executeBatchCraft(CHAR_1, 'health-potion', 3);
    const result2 = await batchCraftingService.executeBatchCraft(CHAR_2, 'health-potion', 2);

    expect(result1.success).toBe(true);
    expect(result2.success).toBe(true);

    // Check each character's batches
    const batches1 = batchCraftingService.getActiveBatches(CHAR_1);
    const batches2 = batchCraftingService.getActiveBatches(CHAR_2);

    expect(batches1.totalBatchCount).toBe(1);
    expect(batches2.totalBatchCount).toBe(1);
  });
});
