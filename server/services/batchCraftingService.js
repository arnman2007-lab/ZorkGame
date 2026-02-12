/**
 * Batch Crafting Service
 * Handles batch crafting operations - crafting multiple items in a single action
 * Integrates with material consumption, success calculation, experience, quality, and time delays
 */

const materialConsumptionService = require('./materialConsumptionService');
const craftingSuccessService = require('./craftingSuccessService');
const craftingExperienceService = require('./craftingExperienceService');
const craftedItemQualityService = require('./craftedItemQualityService');
const craftingTimeDelayService = require('./craftingTimeDelayService');
const recipeDiscoveryService = require('./recipeDiscoveryService');
const inventoryService = require('./inventoryService');

// ============================================
// Constants
// ============================================

// Batch crafting configuration
const BATCH_CONFIG = {
  minQuantity: 1,             // Minimum items per batch
  maxQuantity: 100,           // Maximum items per batch (prevent abuse)
  defaultQuantity: 1,         // Default if not specified
  maxQueuedBatches: 5,        // Maximum queued batches per character
  progressUpdateInterval: 1000 // Progress update interval in ms
};

// Batch status constants
const BATCH_STATUS = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  PARTIAL: 'partial'
};

// Batch error constants
const BATCH_ERROR = {
  INVALID_CHARACTER_ID: 'INVALID_CHARACTER_ID',
  INVALID_RECIPE_ID: 'INVALID_RECIPE_ID',
  INVALID_QUANTITY: 'INVALID_QUANTITY',
  RECIPE_NOT_FOUND: 'RECIPE_NOT_FOUND',
  RECIPE_NOT_KNOWN: 'RECIPE_NOT_KNOWN',
  INSUFFICIENT_MATERIALS: 'INSUFFICIENT_MATERIALS',
  COOLDOWN_ACTIVE: 'COOLDOWN_ACTIVE',
  RATE_LIMITED: 'RATE_LIMITED',
  INSUFFICIENT_SKILL: 'INSUFFICIENT_SKILL',
  BATCH_LIMIT_EXCEEDED: 'BATCH_LIMIT_EXCEEDED',
  INVENTORY_FULL: 'INVENTORY_FULL'
};

// ============================================
// Active Batch Tracking
// ============================================

// Track active batches: Map<characterId, Array<BatchState>>
const activeBatches = new Map();

// Batch state structure:
// {
//   id: unique batch ID,
//   characterId: character ID,
//   recipeId: recipe ID,
//   totalQuantity: total items to craft,
//   completedCount: items crafted so far,
//   successCount: successful crafts,
//   failureCount: failed crafts,
//   status: BATCH_STATUS,
//   startedAt: timestamp,
//   completedAt: timestamp or null,
//   results: array of individual craft results,
//   totalExp: accumulated experience,
//   itemsProduced: array of produced items,
//   materialRefunds: array of refunded materials
// }

let batchIdCounter = 0;

/**
 * Generate a unique batch ID
 * @returns {string} Unique batch ID
 */
function generateBatchId() {
  batchIdCounter++;
  return `batch_${Date.now()}_${batchIdCounter}`;
}

// ============================================
// Batch Validation
// ============================================

/**
 * Validate batch crafting request
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} quantity - Number of items to craft
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} Validation result
 */
async function validateBatchRequest(characterId, recipeId, quantity, options = {}) {
  // Validate character ID
  if (!characterId) {
    return {
      valid: false,
      error: BATCH_ERROR.INVALID_CHARACTER_ID,
      message: 'Character ID is required.'
    };
  }

  // Validate recipe ID
  if (!recipeId) {
    return {
      valid: false,
      error: BATCH_ERROR.INVALID_RECIPE_ID,
      message: 'Recipe ID is required.'
    };
  }

  // Validate quantity - explicit check for null/undefined to allow 0 to be rejected
  const qty = quantity !== null && quantity !== undefined ? quantity : BATCH_CONFIG.defaultQuantity;
  if (!Number.isInteger(qty) || qty < BATCH_CONFIG.minQuantity) {
    return {
      valid: false,
      error: BATCH_ERROR.INVALID_QUANTITY,
      message: `Quantity must be at least ${BATCH_CONFIG.minQuantity}.`
    };
  }

  if (qty > BATCH_CONFIG.maxQuantity) {
    return {
      valid: false,
      error: BATCH_ERROR.INVALID_QUANTITY,
      message: `Quantity cannot exceed ${BATCH_CONFIG.maxQuantity}.`
    };
  }

  // Check recipe exists
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      valid: false,
      error: BATCH_ERROR.RECIPE_NOT_FOUND,
      message: `Recipe '${recipeId}' not found.`
    };
  }

  // Check if character knows the recipe
  if (options.checkKnown !== false) {
    const knownResult = await recipeDiscoveryService.hasRecipe(characterId, recipeId);
    if (!knownResult.known) {
      return {
        valid: false,
        error: BATCH_ERROR.RECIPE_NOT_KNOWN,
        message: `You have not learned the recipe for ${recipe.name}.`
      };
    }
  }

  // Check skill level requirement
  if (options.checkSkill !== false) {
    const skillName = recipe.skillRequired || 'crafting';
    const requiredLevel = recipe.skillLevelRequired || 1;
    const skillLevel = await craftingSuccessService.getCharacterSkillLevel(characterId, skillName);

    if (skillLevel < requiredLevel) {
      return {
        valid: false,
        error: BATCH_ERROR.INSUFFICIENT_SKILL,
        message: `You need ${skillName} level ${requiredLevel} to craft ${recipe.name}. (Current: ${skillLevel})`
      };
    }
  }

  // Check cooldowns
  if (options.checkCooldown !== false) {
    const cooldownCheck = craftingTimeDelayService.checkCraftingCooldowns(characterId, recipeId, {
      quantity: qty,
      skillLevel: options.skillLevel
    });

    if (!cooldownCheck.canCraft) {
      return {
        valid: false,
        error: cooldownCheck.reason === 'rate_limited' ? BATCH_ERROR.RATE_LIMITED : BATCH_ERROR.COOLDOWN_ACTIVE,
        message: cooldownCheck.message,
        cooldownInfo: cooldownCheck
      };
    }
  }

  // Check materials
  if (options.checkMaterials !== false) {
    const materialValidation = await materialConsumptionService.validateMaterials(
      characterId,
      recipeId,
      qty
    );

    if (!materialValidation.valid) {
      return {
        valid: false,
        error: BATCH_ERROR.INSUFFICIENT_MATERIALS,
        message: materialValidation.message,
        missingMaterials: materialValidation.missingMaterials
      };
    }
  }

  // Check active batch limit
  const charBatches = activeBatches.get(String(characterId)) || [];
  const activeBatchCount = charBatches.filter(
    b => b.status === BATCH_STATUS.PENDING || b.status === BATCH_STATUS.IN_PROGRESS
  ).length;

  if (activeBatchCount >= BATCH_CONFIG.maxQueuedBatches) {
    return {
      valid: false,
      error: BATCH_ERROR.BATCH_LIMIT_EXCEEDED,
      message: `You can only have ${BATCH_CONFIG.maxQueuedBatches} active batch(es) at a time.`
    };
  }

  return {
    valid: true,
    characterId,
    recipeId,
    recipeName: recipe.name,
    quantity: qty,
    recipe
  };
}

// ============================================
// Batch Crafting Execution
// ============================================

/**
 * Execute batch crafting - craft multiple items
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} quantity - Number of items to craft
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} Batch crafting result
 */
async function executeBatchCraft(characterId, recipeId, quantity, options = {}) {
  // Validate quantity - explicit check for null/undefined
  const qty = quantity !== null && quantity !== undefined ? quantity : BATCH_CONFIG.defaultQuantity;

  // Validate request first (includes characterId check)
  const validation = await validateBatchRequest(characterId, recipeId, qty, options);
  if (!validation.valid) {
    return {
      success: false,
      ...validation
    };
  }

  const charId = String(characterId);
  const recipe = validation.recipe;

  // Get skill info
  const skillName = recipe.skillRequired || 'crafting';
  const requiredLevel = recipe.skillLevelRequired || 1;
  const skillLevel = await craftingSuccessService.getCharacterSkillLevel(charId, skillName);

  // Calculate total delay for batch
  const delayInfo = craftingTimeDelayService.calculateBatchDelay(recipeId, qty, {
    skillLevel,
    bonuses: options.bonuses || {}
  });

  // Consume materials first
  const consumeResult = await materialConsumptionService.consumeMaterials(
    charId,
    recipeId,
    qty,
    { validateFirst: true }
  );

  if (!consumeResult.success) {
    return {
      success: false,
      error: consumeResult.error,
      message: consumeResult.message
    };
  }

  // Create batch state
  const batchId = generateBatchId();
  const batchState = {
    id: batchId,
    characterId: charId,
    recipeId,
    recipeName: recipe.name,
    totalQuantity: qty,
    completedCount: 0,
    successCount: 0,
    failureCount: 0,
    status: BATCH_STATUS.IN_PROGRESS,
    startedAt: Date.now(),
    completedAt: null,
    results: [],
    outcomes: [],
    totalExp: 0,
    itemsProduced: [],
    materialRefunds: [],
    consumedMaterials: consumeResult.consumed
  };

  // Track batch
  if (!activeBatches.has(charId)) {
    activeBatches.set(charId, []);
  }
  activeBatches.get(charId).push(batchState);

  // Check if this is first time crafting this recipe
  const craftCountResult = await recipeDiscoveryService.getCraftCount(charId, recipeId);
  const isFirstTime = craftCountResult.success && craftCountResult.count === 0;

  // Perform individual craft rolls
  for (let i = 0; i < qty; i++) {
    // Perform crafting roll
    const craftResult = await craftingSuccessService.performCraftingRoll(
      charId,
      recipeId,
      { bonuses: options.bonuses, luck: options.luck }
    );

    if (!craftResult.success) {
      batchState.results.push({
        index: i,
        success: false,
        error: craftResult.error
      });
      batchState.failureCount++;
      continue;
    }

    batchState.outcomes.push(craftResult.outcome);

    // Handle material refunds on failure
    if (craftResult.materialRefund > 0 && consumeResult.consumed.length > 0) {
      const refundMaterials = consumeResult.consumed.map(mat => ({
        itemId: mat.itemId,
        quantity: Math.floor((mat.quantity / qty) * craftResult.materialRefund)
      })).filter(m => m.quantity > 0);

      if (refundMaterials.length > 0) {
        batchState.materialRefunds.push(...refundMaterials);
      }
    }

    // Determine quality if output is produced
    let qualityResult = null;
    if (craftResult.producesOutput) {
      qualityResult = craftedItemQualityService.determineCraftingQuality(craftResult, {
        skillLevel,
        requiredLevel,
        luck: options.luck || 0,
        toolBonus: options.toolBonus || 0,
        buffBonus: options.buffBonus || 0
      });
    }

    // Calculate output quantity
    const baseOutput = recipe.outputQuantity || 1;
    const outputQty = craftingSuccessService.calculateOutputQuantity(baseOutput, craftResult.outcome);

    // Record result
    const result = {
      index: i,
      success: true,
      craftSuccess: craftResult.isSuccess,
      outcome: craftResult.outcome,
      outcomeName: craftResult.outcomeData?.name,
      isCritical: craftResult.isCritical,
      producesOutput: craftResult.producesOutput,
      outputQuantity: outputQty,
      quality: qualityResult ? {
        tier: qualityResult.qualityTier,
        tierName: qualityResult.qualityTierName,
        score: qualityResult.qualityScore
      } : null
    };

    batchState.results.push(result);
    batchState.completedCount++;

    if (craftResult.isSuccess) {
      batchState.successCount++;

      if (craftResult.producesOutput && outputQty > 0) {
        batchState.itemsProduced.push({
          itemId: recipe.outputItemId,
          quantity: outputQty,
          quality: qualityResult?.qualityTier || 'normal',
          qualityScore: qualityResult?.qualityScore || 50
        });
      }
    } else {
      batchState.failureCount++;
    }
  }

  // Record cooldown for batch
  for (let i = 0; i < qty; i++) {
    craftingTimeDelayService.recordCraftingAction(charId, recipeId);
  }

  // Calculate batch experience
  const expResult = craftingExperienceService.calculateBatchCraftingExperience({
    recipe,
    quantity: qty,
    outcomes: batchState.outcomes,
    difficulty: batchState.results[0]?.difficulty || 'normal',
    firstTime: isFirstTime,
    bonusMultiplier: options.expBonusMultiplier || 1.0
  });

  if (expResult.success) {
    batchState.totalExp = expResult.totalExp;
  }

  // Award experience
  const awardResult = await craftingExperienceService.awardBatchCraftingExperience(charId, {
    recipeId,
    quantity: qty,
    outcomes: batchState.outcomes,
    firstTime: isFirstTime,
    bonusMultiplier: options.expBonusMultiplier || 1.0
  });

  // Process material refunds
  if (batchState.materialRefunds.length > 0) {
    // Aggregate refunds
    const aggregatedRefunds = aggregateMaterials(batchState.materialRefunds);
    await materialConsumptionService.restoreMaterials(charId, aggregatedRefunds);
    batchState.materialRefunds = aggregatedRefunds;
  }

  // Add produced items to inventory
  const addedItems = [];
  if (batchState.itemsProduced.length > 0) {
    // Aggregate items by quality
    const aggregatedItems = aggregateProducedItems(batchState.itemsProduced);

    for (const item of aggregatedItems) {
      const addResult = await inventoryService.addItemToInventory(
        charId,
        item.itemId,
        item.quantity,
        { quality: item.quality, qualityScore: item.qualityScore }
      );

      if (addResult.success) {
        addedItems.push({
          itemId: item.itemId,
          quantity: item.quantity,
          quality: item.quality
        });
      }
    }
  }

  // Increment craft count
  await recipeDiscoveryService.incrementCraftCount(charId, recipeId, qty);

  // Finalize batch
  batchState.status = batchState.successCount === qty
    ? BATCH_STATUS.COMPLETED
    : batchState.successCount === 0
      ? BATCH_STATUS.FAILED
      : BATCH_STATUS.PARTIAL;
  batchState.completedAt = Date.now();

  // Build summary
  const summary = buildBatchSummary(batchState, {
    recipe,
    skillLevel,
    awardResult,
    addedItems,
    delayInfo
  });

  return {
    success: true,
    batchId,
    status: batchState.status,
    ...summary
  };
}

/**
 * Aggregate materials by item ID
 * @param {Array<{itemId, quantity}>} materials - Materials to aggregate
 * @returns {Array<{itemId, quantity}>} Aggregated materials
 */
function aggregateMaterials(materials) {
  const aggregated = new Map();

  for (const mat of materials) {
    const key = String(mat.itemId);
    if (aggregated.has(key)) {
      aggregated.get(key).quantity += mat.quantity;
    } else {
      aggregated.set(key, { itemId: mat.itemId, quantity: mat.quantity });
    }
  }

  return Array.from(aggregated.values());
}

/**
 * Aggregate produced items by quality
 * @param {Array<{itemId, quantity, quality, qualityScore}>} items - Items to aggregate
 * @returns {Array<{itemId, quantity, quality, qualityScore}>} Aggregated items
 */
function aggregateProducedItems(items) {
  const aggregated = new Map();

  for (const item of items) {
    const key = `${item.itemId}_${item.quality}`;
    if (aggregated.has(key)) {
      const existing = aggregated.get(key);
      existing.quantity += item.quantity;
      // Average quality score
      existing.qualityScore = Math.round((existing.qualityScore + item.qualityScore) / 2);
    } else {
      aggregated.set(key, { ...item });
    }
  }

  return Array.from(aggregated.values());
}

/**
 * Build batch crafting summary
 * @param {Object} batchState - Batch state
 * @param {Object} context - Additional context
 * @returns {Object} Batch summary
 */
function buildBatchSummary(batchState, context) {
  const { recipe, skillLevel, awardResult, addedItems, delayInfo } = context;

  // Count outcomes
  const outcomeCounts = {};
  for (const outcome of batchState.outcomes) {
    outcomeCounts[outcome] = (outcomeCounts[outcome] || 0) + 1;
  }

  // Count quality tiers
  const qualityCounts = {};
  for (const item of batchState.itemsProduced) {
    qualityCounts[item.quality] = (qualityCounts[item.quality] || 0) + item.quantity;
  }

  // Total items produced
  const totalProduced = batchState.itemsProduced.reduce((sum, item) => sum + item.quantity, 0);

  return {
    recipe: {
      id: recipe.id,
      name: recipe.name,
      skill: recipe.skillRequired,
      requiredLevel: recipe.skillLevelRequired || 1
    },
    crafting: {
      totalQuantity: batchState.totalQuantity,
      completedCount: batchState.completedCount,
      successCount: batchState.successCount,
      failureCount: batchState.failureCount,
      successRate: Math.round((batchState.successCount / batchState.totalQuantity) * 100)
    },
    outcomes: {
      counts: outcomeCounts,
      details: batchState.results
    },
    output: {
      totalProduced,
      itemsAdded: addedItems,
      qualityBreakdown: qualityCounts
    },
    experience: {
      totalExp: batchState.totalExp,
      skill: recipe.skillRequired || 'crafting',
      skillLevel,
      leveledUp: awardResult?.leveledUp || false,
      levelsGained: awardResult?.levelsGained || 0,
      newLevel: awardResult?.newLevel
    },
    materials: {
      consumed: batchState.consumedMaterials,
      refunded: batchState.materialRefunds
    },
    timing: {
      startedAt: batchState.startedAt,
      completedAt: batchState.completedAt,
      durationMs: batchState.completedAt - batchState.startedAt,
      estimatedDelayMs: delayInfo?.totalDelayMs
    }
  };
}

// ============================================
// Batch Preview
// ============================================

/**
 * Preview batch crafting without executing
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} quantity - Number to craft
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} Preview information
 */
async function previewBatchCraft(characterId, recipeId, quantity, options = {}) {
  const charId = String(characterId);
  const qty = quantity || BATCH_CONFIG.defaultQuantity;

  // Check recipe exists
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: BATCH_ERROR.RECIPE_NOT_FOUND,
      message: `Recipe '${recipeId}' not found.`
    };
  }

  // Get skill info
  const skillName = recipe.skillRequired || 'crafting';
  const requiredLevel = recipe.skillLevelRequired || 1;
  const skillLevel = await craftingSuccessService.getCharacterSkillLevel(charId, skillName);

  // Check materials
  const materialValidation = await materialConsumptionService.validateMaterials(charId, recipeId, qty);

  // Check max craftable
  const maxCraftable = await materialConsumptionService.getMaxCraftableQuantity(charId, recipeId);

  // Calculate success probability
  const probabilities = await craftingSuccessService.calculateCraftingProbabilities(charId, recipeId, {
    bonuses: options.bonuses,
    luck: options.luck
  });

  // Calculate expected experience
  const expPreview = craftingExperienceService.calculateBatchCraftingExperience({
    recipe,
    quantity: qty,
    outcomes: Array(qty).fill('success'), // Assume all success for estimate
    difficulty: probabilities.difficulty?.name || 'normal',
    firstTime: false
  });

  // Calculate delay
  const delayInfo = craftingTimeDelayService.calculateBatchDelay(recipeId, qty, {
    skillLevel,
    bonuses: options.bonuses || {}
  });

  // Quality preview
  const qualityPreview = craftedItemQualityService.previewCraftingQuality({
    skillLevel,
    requiredLevel,
    luck: options.luck || 0,
    toolBonus: options.toolBonus || 0,
    buffBonus: options.buffBonus || 0
  });

  // Check cooldowns
  const cooldownCheck = craftingTimeDelayService.checkCraftingCooldowns(charId, recipeId, {
    quantity: qty,
    skillLevel
  });

  return {
    success: true,
    recipe: {
      id: recipe.id,
      name: recipe.name,
      skill: skillName,
      requiredLevel,
      outputItemId: recipe.outputItemId,
      outputQuantity: recipe.outputQuantity || 1
    },
    quantity: qty,
    character: {
      skillLevel,
      meetsRequirement: skillLevel >= requiredLevel
    },
    materials: {
      hasAll: materialValidation.valid,
      missing: materialValidation.missingMaterials || [],
      maxCraftable: maxCraftable.maxQuantity,
      required: materialValidation.materials || []
    },
    probabilities: {
      success: probabilities.probabilitiesPercent?.success || 70,
      criticalSuccess: probabilities.probabilitiesPercent?.criticalSuccess || 5,
      criticalFailure: probabilities.probabilitiesPercent?.criticalFailure || 5,
      difficulty: probabilities.difficulty?.name || 'normal'
    },
    expectedOutput: {
      minItems: Math.floor(qty * 0.5 * (recipe.outputQuantity || 1)), // Assume 50% success
      maxItems: Math.ceil(qty * 1.5 * (recipe.outputQuantity || 1)), // With crits
      expectedItems: Math.round(qty * (probabilities.probabilitiesPercent?.success || 70) / 100 * (recipe.outputQuantity || 1))
    },
    experience: {
      estimatedTotal: expPreview.totalExp,
      perItem: expPreview.itemExp?.[0]?.baseExp || 0
    },
    timing: {
      estimatedDelayMs: delayInfo.totalDelayMs,
      estimatedDelaySeconds: delayInfo.totalDelaySeconds,
      perItemDelayMs: delayInfo.perItemDelayMs
    },
    cooldown: {
      canCraft: cooldownCheck.canCraft,
      message: cooldownCheck.message,
      craftsRemaining: cooldownCheck.cooldownInfo?.craftsRemaining
    },
    quality: qualityPreview
  };
}

// ============================================
// Batch Management
// ============================================

/**
 * Get active batches for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Active batches info
 */
function getActiveBatches(characterId) {
  const charId = String(characterId);
  const batches = activeBatches.get(charId) || [];

  return {
    success: true,
    characterId: charId,
    batches: batches.map(b => ({
      id: b.id,
      recipeId: b.recipeId,
      recipeName: b.recipeName,
      totalQuantity: b.totalQuantity,
      completedCount: b.completedCount,
      status: b.status,
      startedAt: b.startedAt,
      completedAt: b.completedAt
    })),
    activeBatchCount: batches.filter(b =>
      b.status === BATCH_STATUS.PENDING || b.status === BATCH_STATUS.IN_PROGRESS
    ).length,
    totalBatchCount: batches.length
  };
}

/**
 * Get a specific batch by ID
 * @param {number|string} characterId - Character ID
 * @param {string} batchId - Batch ID
 * @returns {Object|null} Batch info or null
 */
function getBatch(characterId, batchId) {
  const charId = String(characterId);
  const batches = activeBatches.get(charId) || [];
  const batch = batches.find(b => b.id === batchId);

  if (!batch) {
    return {
      success: false,
      error: 'BATCH_NOT_FOUND',
      message: `Batch '${batchId}' not found.`
    };
  }

  return {
    success: true,
    batch: { ...batch }
  };
}

/**
 * Clear completed batches for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Cleanup result
 */
function clearCompletedBatches(characterId) {
  const charId = String(characterId);
  const batches = activeBatches.get(charId) || [];

  const activeBatchesList = batches.filter(b =>
    b.status === BATCH_STATUS.PENDING || b.status === BATCH_STATUS.IN_PROGRESS
  );

  const clearedCount = batches.length - activeBatchesList.length;
  activeBatches.set(charId, activeBatchesList);

  return {
    success: true,
    characterId: charId,
    cleared: clearedCount,
    remaining: activeBatchesList.length
  };
}

/**
 * Cancel a pending batch (only if not started)
 * @param {number|string} characterId - Character ID
 * @param {string} batchId - Batch ID
 * @returns {Object} Cancel result
 */
function cancelBatch(characterId, batchId) {
  const charId = String(characterId);
  const batches = activeBatches.get(charId) || [];
  const batchIndex = batches.findIndex(b => b.id === batchId);

  if (batchIndex === -1) {
    return {
      success: false,
      error: 'BATCH_NOT_FOUND',
      message: `Batch '${batchId}' not found.`
    };
  }

  const batch = batches[batchIndex];

  if (batch.status !== BATCH_STATUS.PENDING) {
    return {
      success: false,
      error: 'CANNOT_CANCEL',
      message: `Cannot cancel batch in '${batch.status}' status.`
    };
  }

  batch.status = BATCH_STATUS.CANCELLED;
  batch.completedAt = Date.now();

  return {
    success: true,
    batchId,
    status: BATCH_STATUS.CANCELLED,
    message: 'Batch cancelled successfully.'
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format batch result for display
 * @param {Object} batchResult - Result from executeBatchCraft
 * @returns {string} Formatted string
 */
function formatBatchResult(batchResult) {
  if (!batchResult.success) {
    return `Batch crafting failed: ${batchResult.message}`;
  }

  const lines = [];
  const { recipe, crafting, output, experience, timing } = batchResult;

  // Header
  lines.push(`=== Batch Crafting Complete: ${recipe.name} ===`);
  lines.push('');

  // Crafting summary
  lines.push(`Crafted: ${crafting.successCount}/${crafting.totalQuantity} successful (${crafting.successRate}%)`);

  // Output
  if (output.totalProduced > 0) {
    lines.push(`Items produced: ${output.totalProduced}`);

    if (Object.keys(output.qualityBreakdown).length > 1) {
      lines.push('Quality breakdown:');
      for (const [quality, count] of Object.entries(output.qualityBreakdown)) {
        const qualityName = quality.charAt(0).toUpperCase() + quality.slice(1);
        lines.push(`  ${qualityName}: ${count}`);
      }
    }
  }

  // Experience
  lines.push('');
  lines.push(`Experience gained: +${experience.totalExp} ${experience.skill}`);

  if (experience.leveledUp) {
    if (experience.levelsGained === 1) {
      lines.push(`Level up! ${experience.skill} is now level ${experience.newLevel}!`);
    } else {
      lines.push(`Gained ${experience.levelsGained} levels! ${experience.skill} is now level ${experience.newLevel}!`);
    }
  }

  // Timing
  if (timing.durationMs > 1000) {
    const seconds = Math.round(timing.durationMs / 1000);
    lines.push(`Time taken: ${seconds}s`);
  }

  return lines.join('\n');
}

/**
 * Format batch preview for display
 * @param {Object} preview - Result from previewBatchCraft
 * @returns {string} Formatted string
 */
function formatBatchPreview(preview) {
  if (!preview.success) {
    return `Preview failed: ${preview.message}`;
  }

  const lines = [];

  // Header
  lines.push(`=== Batch Craft Preview: ${preview.recipe.name} ===`);
  lines.push('');

  // Quantity
  lines.push(`Quantity: ${preview.quantity}`);
  lines.push(`Skill: ${preview.recipe.skill} (Level ${preview.character.skillLevel}/${preview.recipe.requiredLevel})`);
  lines.push('');

  // Materials
  if (preview.materials.hasAll) {
    lines.push('Materials: All available');
    lines.push(`Max craftable: ${preview.materials.maxCraftable}`);
  } else {
    lines.push('Materials: MISSING');
    for (const mat of preview.materials.missing) {
      lines.push(`  - Need ${mat.shortage} more ${mat.itemName}`);
    }
  }
  lines.push('');

  // Probabilities
  lines.push(`Success rate: ${preview.probabilities.success}%`);
  lines.push(`Difficulty: ${preview.probabilities.difficulty}`);
  lines.push('');

  // Expected output
  lines.push('Expected output:');
  lines.push(`  Min: ~${preview.expectedOutput.minItems} items`);
  lines.push(`  Expected: ~${preview.expectedOutput.expectedItems} items`);
  lines.push(`  Max: ~${preview.expectedOutput.maxItems} items`);
  lines.push('');

  // Experience
  lines.push(`Estimated experience: ~${preview.experience.estimatedTotal}`);
  lines.push('');

  // Timing
  lines.push(`Estimated time: ${preview.timing.estimatedDelaySeconds}s`);

  // Cooldown status
  if (!preview.cooldown.canCraft) {
    lines.push('');
    lines.push(`BLOCKED: ${preview.cooldown.message}`);
  }

  return lines.join('\n');
}

/**
 * Format active batches for display
 * @param {Object} batchesResult - Result from getActiveBatches
 * @returns {string} Formatted string
 */
function formatActiveBatches(batchesResult) {
  if (!batchesResult.success) {
    return 'Error getting batches';
  }

  if (batchesResult.batches.length === 0) {
    return 'No active or recent batches.';
  }

  const lines = [];
  lines.push(`=== Crafting Batches (${batchesResult.activeBatchCount} active) ===`);
  lines.push('');

  for (const batch of batchesResult.batches) {
    const statusIcon = {
      [BATCH_STATUS.PENDING]: '○',
      [BATCH_STATUS.IN_PROGRESS]: '◐',
      [BATCH_STATUS.COMPLETED]: '●',
      [BATCH_STATUS.FAILED]: '✗',
      [BATCH_STATUS.PARTIAL]: '◑',
      [BATCH_STATUS.CANCELLED]: '○'
    }[batch.status] || '?';

    const progress = `${batch.completedCount}/${batch.totalQuantity}`;
    lines.push(`${statusIcon} ${batch.recipeName} (${progress}) - ${batch.status}`);
  }

  return lines.join('\n');
}

// ============================================
// Configuration Functions
// ============================================

/**
 * Get batch configuration
 * @returns {Object} Configuration copy
 */
function getBatchConfig() {
  return { ...BATCH_CONFIG };
}

/**
 * Update batch configuration (admin only)
 * @param {Object} updates - Configuration updates
 * @returns {Object} Updated configuration
 */
function updateBatchConfig(updates) {
  const allowedKeys = ['minQuantity', 'maxQuantity', 'defaultQuantity', 'maxQueuedBatches'];

  const applied = {};
  for (const key of allowedKeys) {
    if (key in updates && typeof updates[key] === 'number' && updates[key] > 0) {
      BATCH_CONFIG[key] = updates[key];
      applied[key] = updates[key];
    }
  }

  return {
    success: true,
    applied,
    config: getBatchConfig()
  };
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  BATCH_CONFIG,
  BATCH_STATUS,
  BATCH_ERROR,

  // Validation
  validateBatchRequest,

  // Execution
  executeBatchCraft,
  previewBatchCraft,

  // Batch management
  getActiveBatches,
  getBatch,
  clearCompletedBatches,
  cancelBatch,

  // Utilities
  aggregateMaterials,
  aggregateProducedItems,

  // Formatting
  formatBatchResult,
  formatBatchPreview,
  formatActiveBatches,

  // Configuration
  getBatchConfig,
  updateBatchConfig
};
