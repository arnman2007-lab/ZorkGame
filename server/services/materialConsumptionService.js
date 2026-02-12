/**
 * Material Consumption Service
 * Validates and consumes materials from inventory for crafting recipes
 * Handles validation, consumption, and rollback on failure
 */

const db = require('../database');
const recipeDiscoveryService = require('./recipeDiscoveryService');
const inventoryService = require('./inventoryService');

// ============================================
// Constants
// ============================================

const CONSUMPTION_STATUS = {
  SUCCESS: 'success',
  PARTIAL: 'partial',
  FAILED: 'failed'
};

const VALIDATION_ERROR = {
  CHARACTER_ID_REQUIRED: 'CHARACTER_ID_REQUIRED',
  RECIPE_ID_REQUIRED: 'RECIPE_ID_REQUIRED',
  RECIPE_NOT_FOUND: 'RECIPE_NOT_FOUND',
  NO_MATERIALS_REQUIRED: 'NO_MATERIALS_REQUIRED',
  INSUFFICIENT_MATERIALS: 'INSUFFICIENT_MATERIALS',
  INVALID_QUANTITY: 'INVALID_QUANTITY',
  CONSUMPTION_FAILED: 'CONSUMPTION_FAILED',
  ROLLBACK_FAILED: 'ROLLBACK_FAILED'
};

// ============================================
// Material Validation Functions
// ============================================

/**
 * Validate that a character has all required materials for a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} [craftQuantity=1] - Number of times to craft (multiplies material requirements)
 * @returns {Promise<Object>} Validation result with detailed material info
 */
async function validateMaterials(characterId, recipeId, craftQuantity = 1) {
  // Parameter validation
  if (!characterId) {
    return {
      success: false,
      valid: false,
      error: VALIDATION_ERROR.CHARACTER_ID_REQUIRED,
      message: 'Character ID is required.'
    };
  }

  if (!recipeId) {
    return {
      success: false,
      valid: false,
      error: VALIDATION_ERROR.RECIPE_ID_REQUIRED,
      message: 'Recipe ID is required.'
    };
  }

  if (craftQuantity < 1 || !Number.isInteger(craftQuantity)) {
    return {
      success: false,
      valid: false,
      error: VALIDATION_ERROR.INVALID_QUANTITY,
      message: 'Craft quantity must be a positive integer.'
    };
  }

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      valid: false,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND,
      message: 'Recipe does not exist.'
    };
  }

  // Get materials from recipe
  const materials = recipe.materials || [];

  if (materials.length === 0) {
    return {
      success: true,
      valid: true,
      recipeId: recipe.id,
      recipeName: recipe.name,
      craftQuantity,
      materials: [],
      missingMaterials: [],
      hasAllMaterials: true,
      message: 'This recipe requires no materials.'
    };
  }

  // Check each material
  const materialResults = [];
  const missingMaterials = [];
  let hasAllMaterials = true;

  for (const material of materials) {
    const itemId = material.itemId;
    const requiredPerCraft = material.quantity || 1;
    const totalRequired = requiredPerCraft * craftQuantity;

    // Get item info
    let itemInfo;
    try {
      itemInfo = await db.queryOne(
        'SELECT id, name, type FROM items WHERE id = ?',
        [itemId]
      );
    } catch {
      itemInfo = null;
    }

    // Check inventory
    const hasItemResult = await inventoryService.hasItem(characterId, itemId);
    const currentQuantity = hasItemResult.quantity || 0;
    const hasSufficient = currentQuantity >= totalRequired;

    const materialResult = {
      itemId,
      itemName: itemInfo ? itemInfo.name : `Item #${itemId}`,
      itemType: itemInfo ? itemInfo.type : 'unknown',
      requiredPerCraft,
      totalRequired,
      currentQuantity,
      hasSufficient,
      shortage: hasSufficient ? 0 : totalRequired - currentQuantity,
      excess: hasSufficient ? currentQuantity - totalRequired : 0
    };

    materialResults.push(materialResult);

    if (!hasSufficient) {
      hasAllMaterials = false;
      missingMaterials.push(materialResult);
    }
  }

  return {
    success: true,
    valid: hasAllMaterials,
    recipeId: recipe.id,
    recipeName: recipe.name,
    craftQuantity,
    materials: materialResults,
    missingMaterials,
    hasAllMaterials,
    totalMaterialTypes: materials.length,
    sufficientCount: materialResults.filter(m => m.hasSufficient).length,
    insufficientCount: missingMaterials.length,
    message: hasAllMaterials
      ? `All ${materials.length} material(s) available for crafting ${craftQuantity}x ${recipe.name}.`
      : `Missing ${missingMaterials.length} material(s) for crafting ${craftQuantity}x ${recipe.name}.`
  };
}

/**
 * Validate materials for multiple crafts (batch validation)
 * @param {number|string} characterId - Character ID
 * @param {Array<{recipeId, quantity}>} craftRequests - Array of craft requests
 * @returns {Promise<Object>} Batch validation results
 */
async function validateMaterialsBatch(characterId, craftRequests) {
  if (!characterId) {
    return {
      success: false,
      error: VALIDATION_ERROR.CHARACTER_ID_REQUIRED
    };
  }

  if (!Array.isArray(craftRequests) || craftRequests.length === 0) {
    return {
      success: false,
      error: 'INVALID_REQUESTS',
      message: 'Craft requests must be a non-empty array.'
    };
  }

  const results = [];
  let allValid = true;

  for (const request of craftRequests) {
    const result = await validateMaterials(
      characterId,
      request.recipeId,
      request.quantity || 1
    );

    results.push({
      recipeId: request.recipeId,
      quantity: request.quantity || 1,
      ...result
    });

    if (!result.valid) {
      allValid = false;
    }
  }

  return {
    success: true,
    characterId,
    results,
    allValid,
    validCount: results.filter(r => r.valid).length,
    invalidCount: results.filter(r => !r.valid).length
  };
}

/**
 * Calculate total material requirements for a recipe at a given quantity
 * @param {string|number} recipeId - Recipe ID
 * @param {number} [quantity=1] - Craft quantity
 * @returns {Object} Material requirements with totals
 */
function calculateMaterialRequirements(recipeId, quantity = 1) {
  const recipe = recipeDiscoveryService.getRecipe(recipeId);

  if (!recipe) {
    return {
      success: false,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND
    };
  }

  const materials = recipe.materials || [];

  const requirements = materials.map(material => ({
    itemId: material.itemId,
    perCraft: material.quantity || 1,
    total: (material.quantity || 1) * quantity
  }));

  return {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    craftQuantity: quantity,
    requirements,
    totalMaterialTypes: requirements.length,
    totalItemsNeeded: requirements.reduce((sum, r) => sum + r.total, 0)
  };
}

// ============================================
// Material Consumption Functions
// ============================================

/**
 * Consume materials from character inventory for crafting
 * Uses transaction to ensure atomicity
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} [craftQuantity=1] - Number of times to craft
 * @param {Object} [options={}] - Additional options
 * @param {boolean} [options.validateFirst=true] - Whether to validate before consuming
 * @param {boolean} [options.dryRun=false] - If true, only validate without consuming
 * @returns {Promise<Object>} Consumption result
 */
async function consumeMaterials(characterId, recipeId, craftQuantity = 1, options = {}) {
  const { validateFirst = true, dryRun = false } = options;

  // Validate first if requested
  if (validateFirst) {
    const validation = await validateMaterials(characterId, recipeId, craftQuantity);

    if (!validation.success) {
      return {
        success: false,
        status: CONSUMPTION_STATUS.FAILED,
        error: validation.error,
        message: validation.message
      };
    }

    if (!validation.valid) {
      return {
        success: false,
        status: CONSUMPTION_STATUS.FAILED,
        error: VALIDATION_ERROR.INSUFFICIENT_MATERIALS,
        message: validation.message,
        missingMaterials: validation.missingMaterials
      };
    }

    // If dry run, return validation result
    if (dryRun) {
      return {
        success: true,
        status: CONSUMPTION_STATUS.SUCCESS,
        dryRun: true,
        wouldConsume: validation.materials.map(m => ({
          itemId: m.itemId,
          itemName: m.itemName,
          quantity: m.totalRequired
        })),
        message: `Would consume materials for ${craftQuantity}x ${validation.recipeName}.`
      };
    }
  }

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      status: CONSUMPTION_STATUS.FAILED,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND,
      message: 'Recipe does not exist.'
    };
  }

  const materials = recipe.materials || [];

  if (materials.length === 0) {
    return {
      success: true,
      status: CONSUMPTION_STATUS.SUCCESS,
      recipeId: recipe.id,
      recipeName: recipe.name,
      craftQuantity,
      consumed: [],
      message: 'No materials required.'
    };
  }

  // Track what we consume for rollback
  const consumptionLog = [];

  // Start transaction
  try {
    await db.query('START TRANSACTION');

    for (const material of materials) {
      const itemId = material.itemId;
      const requiredPerCraft = material.quantity || 1;
      const totalRequired = requiredPerCraft * craftQuantity;

      // Find inventory entries for this item
      const inventoryItems = await db.query(
        `SELECT id, quantity FROM inventory
         WHERE character_id = ? AND item_id = ? AND equipped = FALSE
         ORDER BY quantity ASC`,
        [characterId, itemId]
      );

      let remainingToConsume = totalRequired;
      const consumedFromStacks = [];

      for (const invItem of inventoryItems) {
        if (remainingToConsume <= 0) break;

        const toConsume = Math.min(remainingToConsume, invItem.quantity);

        if (toConsume >= invItem.quantity) {
          // Delete the entire stack
          await db.query('DELETE FROM inventory WHERE id = ?', [invItem.id]);
          consumedFromStacks.push({
            inventoryId: invItem.id,
            consumed: invItem.quantity,
            removed: true
          });
        } else {
          // Reduce the stack
          await db.query(
            'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
            [toConsume, invItem.id]
          );
          consumedFromStacks.push({
            inventoryId: invItem.id,
            consumed: toConsume,
            removed: false,
            previousQuantity: invItem.quantity,
            newQuantity: invItem.quantity - toConsume
          });
        }

        remainingToConsume -= toConsume;
      }

      // Check if we consumed enough
      if (remainingToConsume > 0) {
        // Rollback will happen in catch block
        throw new Error(`Not enough ${itemId} - needed ${totalRequired}, could only find ${totalRequired - remainingToConsume}`);
      }

      consumptionLog.push({
        itemId,
        totalConsumed: totalRequired,
        stacks: consumedFromStacks
      });
    }

    // Commit transaction
    await db.query('COMMIT');

    return {
      success: true,
      status: CONSUMPTION_STATUS.SUCCESS,
      recipeId: recipe.id,
      recipeName: recipe.name,
      craftQuantity,
      consumed: consumptionLog.map(c => ({
        itemId: c.itemId,
        quantity: c.totalConsumed
      })),
      details: consumptionLog,
      message: `Consumed materials for ${craftQuantity}x ${recipe.name}.`
    };

  } catch (error) {
    // Rollback transaction
    try {
      await db.query('ROLLBACK');
    } catch (rollbackError) {
      return {
        success: false,
        status: CONSUMPTION_STATUS.FAILED,
        error: VALIDATION_ERROR.ROLLBACK_FAILED,
        message: `Consumption failed and rollback failed: ${rollbackError.message}`,
        originalError: error.message
      };
    }

    return {
      success: false,
      status: CONSUMPTION_STATUS.FAILED,
      error: VALIDATION_ERROR.CONSUMPTION_FAILED,
      message: `Failed to consume materials: ${error.message}`
    };
  }
}

/**
 * Restore materials to inventory (reverse of consumption)
 * Used for crafting failure refunds or testing
 * @param {number|string} characterId - Character ID
 * @param {Array<{itemId, quantity}>} materials - Materials to restore
 * @returns {Promise<Object>} Restoration result
 */
async function restoreMaterials(characterId, materials) {
  if (!characterId) {
    return {
      success: false,
      error: VALIDATION_ERROR.CHARACTER_ID_REQUIRED
    };
  }

  if (!Array.isArray(materials) || materials.length === 0) {
    return {
      success: false,
      error: 'INVALID_MATERIALS',
      message: 'Materials must be a non-empty array.'
    };
  }

  const restored = [];

  try {
    await db.query('START TRANSACTION');

    for (const material of materials) {
      const result = await inventoryService.addItemToInventory(
        characterId,
        material.itemId,
        material.quantity
      );

      if (!result.success) {
        throw new Error(`Failed to restore ${material.itemId}: ${result.error}`);
      }

      restored.push({
        itemId: material.itemId,
        quantity: material.quantity,
        addedDetails: result.added
      });
    }

    await db.query('COMMIT');

    return {
      success: true,
      characterId,
      restored,
      message: `Restored ${materials.length} material type(s).`
    };

  } catch (error) {
    try {
      await db.query('ROLLBACK');
    } catch {
      // Ignore rollback errors
    }

    return {
      success: false,
      error: 'RESTORATION_FAILED',
      message: error.message,
      partiallyRestored: restored
    };
  }
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get a summary of material costs for a recipe
 * @param {string|number} recipeId - Recipe ID
 * @returns {Object} Material cost summary
 */
function getMaterialCostSummary(recipeId) {
  const recipe = recipeDiscoveryService.getRecipe(recipeId);

  if (!recipe) {
    return {
      success: false,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND
    };
  }

  const materials = recipe.materials || [];

  return {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    materialCount: materials.length,
    materials: materials.map(m => ({
      itemId: m.itemId,
      quantity: m.quantity || 1
    })),
    totalItemsRequired: materials.reduce((sum, m) => sum + (m.quantity || 1), 0)
  };
}

/**
 * Check if a character can afford to craft a recipe multiple times
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Promise<Object>} Affordability info including max craftable quantity
 */
async function getMaxCraftableQuantity(characterId, recipeId) {
  if (!characterId) {
    return {
      success: false,
      error: VALIDATION_ERROR.CHARACTER_ID_REQUIRED
    };
  }

  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND
    };
  }

  const materials = recipe.materials || [];

  if (materials.length === 0) {
    return {
      success: true,
      recipeId: recipe.id,
      recipeName: recipe.name,
      maxQuantity: Infinity,
      unlimited: true,
      message: 'Recipe requires no materials, can craft unlimited.'
    };
  }

  let maxQuantity = Infinity;
  const limitingFactors = [];

  for (const material of materials) {
    const itemId = material.itemId;
    const requiredPerCraft = material.quantity || 1;

    // Get item info
    let itemInfo;
    try {
      itemInfo = await db.queryOne(
        'SELECT id, name FROM items WHERE id = ?',
        [itemId]
      );
    } catch {
      itemInfo = null;
    }

    // Check inventory
    const hasItemResult = await inventoryService.hasItem(characterId, itemId);
    const currentQuantity = hasItemResult.quantity || 0;

    const canCraft = Math.floor(currentQuantity / requiredPerCraft);

    limitingFactors.push({
      itemId,
      itemName: itemInfo ? itemInfo.name : `Item #${itemId}`,
      have: currentQuantity,
      need: requiredPerCraft,
      canCraft
    });

    if (canCraft < maxQuantity) {
      maxQuantity = canCraft;
    }
  }

  // Find the actual limiting factor(s)
  const limitingMaterials = limitingFactors.filter(f => f.canCraft === maxQuantity);

  return {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    maxQuantity,
    unlimited: false,
    canCraftAny: maxQuantity > 0,
    limitingMaterials,
    allFactors: limitingFactors,
    message: maxQuantity > 0
      ? `Can craft up to ${maxQuantity}x ${recipe.name}.`
      : `Cannot craft ${recipe.name} - missing materials.`
  };
}

/**
 * Compare material requirements for two recipes
 * @param {string|number} recipeId1 - First recipe ID
 * @param {string|number} recipeId2 - Second recipe ID
 * @returns {Object} Comparison result
 */
function compareMaterialRequirements(recipeId1, recipeId2) {
  const recipe1 = recipeDiscoveryService.getRecipe(recipeId1);
  const recipe2 = recipeDiscoveryService.getRecipe(recipeId2);

  if (!recipe1 || !recipe2) {
    return {
      success: false,
      error: VALIDATION_ERROR.RECIPE_NOT_FOUND,
      message: !recipe1 ? `Recipe ${recipeId1} not found.` : `Recipe ${recipeId2} not found.`
    };
  }

  const materials1 = recipe1.materials || [];
  const materials2 = recipe2.materials || [];

  // Build material maps
  const mat1Map = new Map(materials1.map(m => [m.itemId, m.quantity || 1]));
  const mat2Map = new Map(materials2.map(m => [m.itemId, m.quantity || 1]));

  // Find common and unique materials
  const allItemIds = new Set([...mat1Map.keys(), ...mat2Map.keys()]);

  const comparison = [];
  for (const itemId of allItemIds) {
    const qty1 = mat1Map.get(itemId) || 0;
    const qty2 = mat2Map.get(itemId) || 0;

    comparison.push({
      itemId,
      recipe1Quantity: qty1,
      recipe2Quantity: qty2,
      difference: qty2 - qty1,
      onlyInRecipe1: qty1 > 0 && qty2 === 0,
      onlyInRecipe2: qty2 > 0 && qty1 === 0,
      inBoth: qty1 > 0 && qty2 > 0
    });
  }

  const common = comparison.filter(c => c.inBoth);
  const unique1 = comparison.filter(c => c.onlyInRecipe1);
  const unique2 = comparison.filter(c => c.onlyInRecipe2);

  return {
    success: true,
    recipe1: { id: recipe1.id, name: recipe1.name, materialCount: materials1.length },
    recipe2: { id: recipe2.id, name: recipe2.name, materialCount: materials2.length },
    comparison,
    common: common.length,
    uniqueToRecipe1: unique1.length,
    uniqueToRecipe2: unique2.length,
    totalMaterialTypes: allItemIds.size
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format material validation result for display
 * @param {Object} validationResult - Result from validateMaterials
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showAll=false] - Show all materials, not just missing
 * @returns {string} Formatted string
 */
function formatMaterialValidation(validationResult, options = {}) {
  const { showAll = false } = options;

  if (!validationResult.success) {
    return `Error: ${validationResult.message}`;
  }

  const lines = [];
  lines.push(`=== Materials for ${validationResult.recipeName} ===`);

  if (validationResult.craftQuantity > 1) {
    lines.push(`Crafting: ${validationResult.craftQuantity}x`);
  }

  lines.push('');

  const materialsToShow = showAll
    ? validationResult.materials
    : validationResult.missingMaterials;

  if (materialsToShow.length === 0 && !showAll) {
    lines.push('All materials available!');
  } else {
    for (const mat of materialsToShow) {
      const status = mat.hasSufficient ? '[OK]' : '[NEED]';
      const shortage = mat.hasSufficient ? '' : ` (need ${mat.shortage} more)`;
      lines.push(`${status} ${mat.itemName}: ${mat.currentQuantity}/${mat.totalRequired}${shortage}`);
    }
  }

  lines.push('');
  lines.push(validationResult.hasAllMaterials
    ? 'Ready to craft!'
    : `Missing ${validationResult.insufficientCount} material(s).`);

  return lines.join('\n');
}

/**
 * Format consumption result for display
 * @param {Object} consumptionResult - Result from consumeMaterials
 * @returns {string} Formatted string
 */
function formatConsumptionResult(consumptionResult) {
  if (!consumptionResult.success) {
    return `Consumption failed: ${consumptionResult.message}`;
  }

  const lines = [];

  if (consumptionResult.dryRun) {
    lines.push('=== Dry Run (No materials consumed) ===');
    lines.push('Would consume:');
    for (const item of consumptionResult.wouldConsume) {
      lines.push(`  - ${item.quantity}x ${item.itemName}`);
    }
  } else {
    lines.push(`=== Materials Consumed for ${consumptionResult.recipeName} ===`);
    for (const item of consumptionResult.consumed) {
      lines.push(`  - ${item.quantity}x Item #${item.itemId}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format max craftable result for display
 * @param {Object} maxResult - Result from getMaxCraftableQuantity
 * @returns {string} Formatted string
 */
function formatMaxCraftable(maxResult) {
  if (!maxResult.success) {
    return `Error: ${maxResult.error}`;
  }

  const lines = [];
  lines.push(`=== ${maxResult.recipeName} ===`);
  lines.push('');

  if (maxResult.unlimited) {
    lines.push('No materials required - unlimited crafting!');
  } else {
    lines.push(`Maximum craftable: ${maxResult.maxQuantity}`);
    lines.push('');
    lines.push('Material availability:');

    for (const factor of maxResult.allFactors) {
      const isLimiting = maxResult.limitingMaterials.some(l => l.itemId === factor.itemId);
      const marker = isLimiting ? ' *' : '';
      lines.push(`  ${factor.itemName}: ${factor.have}/${factor.need} per craft (can craft ${factor.canCraft})${marker}`);
    }

    if (maxResult.limitingMaterials.length > 0) {
      lines.push('');
      lines.push('* = limiting factor');
    }
  }

  return lines.join('\n');
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  CONSUMPTION_STATUS,
  VALIDATION_ERROR,

  // Validation functions
  validateMaterials,
  validateMaterialsBatch,
  calculateMaterialRequirements,

  // Consumption functions
  consumeMaterials,
  restoreMaterials,

  // Utility functions
  getMaterialCostSummary,
  getMaxCraftableQuantity,
  compareMaterialRequirements,

  // Formatting functions
  formatMaterialValidation,
  formatConsumptionResult,
  formatMaxCraftable
};
