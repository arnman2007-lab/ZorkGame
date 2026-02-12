/**
 * Crafting Success Service
 * Calculates success/failure for crafting attempts based on skill level, recipe difficulty, and bonuses
 * Provides probability calculations and outcome determination
 */

const recipeDiscoveryService = require('./recipeDiscoveryService');
const recipeRarityService = require('./recipeRarityService');
const skillExperienceService = require('./skillExperienceService');

// ============================================
// Constants
// ============================================

// Crafting outcome types
const CRAFTING_OUTCOME = {
  CRITICAL_SUCCESS: 'critical_success',  // Exceptional result
  SUCCESS: 'success',                      // Normal success
  PARTIAL_SUCCESS: 'partial_success',      // Some output, reduced quality/quantity
  FAILURE: 'failure',                      // No output, some materials may be lost
  CRITICAL_FAILURE: 'critical_failure'     // All materials lost, possible side effects
};

// Outcome result data
const OUTCOME_DATA = {
  [CRAFTING_OUTCOME.CRITICAL_SUCCESS]: {
    name: 'Critical Success',
    description: 'Exceptional craftsmanship! You created something extraordinary.',
    icon: '★★',
    color: '#ff8000',
    outputMultiplier: 1.5,       // 50% bonus output
    qualityBonus: 25,            // +25 quality points
    materialRefund: 0.25,        // 25% materials refunded
    experienceMultiplier: 2.0    // Double XP
  },
  [CRAFTING_OUTCOME.SUCCESS]: {
    name: 'Success',
    description: 'You successfully crafted the item.',
    icon: '✓',
    color: '#1eff00',
    outputMultiplier: 1.0,
    qualityBonus: 0,
    materialRefund: 0,
    experienceMultiplier: 1.0
  },
  [CRAFTING_OUTCOME.PARTIAL_SUCCESS]: {
    name: 'Partial Success',
    description: 'The crafting was not perfect. Some output was salvaged.',
    icon: '~',
    color: '#ffff00',
    outputMultiplier: 0.5,       // 50% output
    qualityBonus: -10,           // Lower quality
    materialRefund: 0,
    experienceMultiplier: 0.5    // Half XP
  },
  [CRAFTING_OUTCOME.FAILURE]: {
    name: 'Failure',
    description: 'The crafting attempt failed. Some materials were salvaged.',
    icon: '✗',
    color: '#ff4444',
    outputMultiplier: 0,
    qualityBonus: 0,
    materialRefund: 0.5,         // 50% materials refunded
    experienceMultiplier: 0.25   // Quarter XP for trying
  },
  [CRAFTING_OUTCOME.CRITICAL_FAILURE]: {
    name: 'Critical Failure',
    description: 'A catastrophic failure! All materials were destroyed.',
    icon: '✗✗',
    color: '#aa0000',
    outputMultiplier: 0,
    qualityBonus: 0,
    materialRefund: 0,           // No refund
    experienceMultiplier: 0.1    // Minimal XP
  }
};

// Base success configuration
const SUCCESS_CONFIG = {
  baseSuccessRate: 0.70,         // 70% base success rate
  minSuccessRate: 0.05,          // Minimum 5% chance (never impossible)
  maxSuccessRate: 0.98,          // Maximum 98% (always some risk)
  criticalSuccessBase: 0.05,     // 5% base critical success
  criticalFailureBase: 0.05,     // 5% base critical failure
  skillBonusPerLevel: 0.01,      // +1% per skill level above requirement
  skillPenaltyPerLevel: 0.03,    // -3% per level below requirement
  difficultyPenaltyPerLevel: 0.02  // -2% per recipe level above skill
};

// Difficulty tiers based on skill vs recipe level difference
const DIFFICULTY_TIERS = {
  TRIVIAL: { minDiff: 20, name: 'Trivial', modifier: 0.25, color: '#888888' },
  EASY: { minDiff: 10, name: 'Easy', modifier: 0.15, color: '#1eff00' },
  NORMAL: { minDiff: 0, name: 'Normal', modifier: 0, color: '#ffffff' },
  CHALLENGING: { minDiff: -5, name: 'Challenging', modifier: -0.10, color: '#ffff00' },
  HARD: { minDiff: -10, name: 'Hard', modifier: -0.20, color: '#ff8800' },
  VERY_HARD: { minDiff: -20, name: 'Very Hard', modifier: -0.35, color: '#ff4444' },
  EXTREME: { minDiff: -Infinity, name: 'Extreme', modifier: -0.50, color: '#aa0000' }
};

// ============================================
// Skill Level Retrieval
// ============================================

/**
 * Get a character's skill level for a specific skill
 * @param {number|string} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<number>} Skill level (defaults to 1)
 */
async function getCharacterSkillLevel(characterId, skillName) {
  if (!characterId || !skillName) return 1;

  try {
    const skillData = await skillExperienceService.getCharacterSkill(characterId, skillName);
    return skillData.skillLevel || 1;
  } catch {
    return 1;
  }
}

// ============================================
// Difficulty Calculation
// ============================================

/**
 * Get difficulty tier based on skill level vs recipe requirement
 * @param {number} skillLevel - Character's skill level
 * @param {number} requiredLevel - Recipe's required level
 * @returns {Object} Difficulty tier information
 */
function getDifficultyTier(skillLevel, requiredLevel) {
  const difference = skillLevel - requiredLevel;

  for (const [, tier] of Object.entries(DIFFICULTY_TIERS)) {
    if (difference >= tier.minDiff) {
      return {
        ...tier,
        skillLevel,
        requiredLevel,
        difference
      };
    }
  }

  return {
    ...DIFFICULTY_TIERS.EXTREME,
    skillLevel,
    requiredLevel,
    difference
  };
}

/**
 * Calculate difficulty modifier for success rate
 * @param {number} skillLevel - Character's skill level
 * @param {number} requiredLevel - Recipe's required level
 * @returns {number} Difficulty modifier (positive = easier, negative = harder)
 */
function calculateDifficultyModifier(skillLevel, requiredLevel) {
  const difference = skillLevel - requiredLevel;

  if (difference >= 0) {
    // Skill exceeds requirement - bonus
    return Math.min(difference * SUCCESS_CONFIG.skillBonusPerLevel, 0.25); // Cap at 25% bonus
  } else {
    // Below requirement - penalty
    return Math.max(difference * SUCCESS_CONFIG.skillPenaltyPerLevel, -0.60); // Cap at 60% penalty
  }
}

// ============================================
// Success Rate Calculation
// ============================================

/**
 * Calculate base success rate for a crafting attempt
 * @param {Object} options - Calculation options
 * @param {number} options.skillLevel - Character's skill level
 * @param {number} options.requiredLevel - Recipe's required skill level
 * @param {string} [options.rarity='common'] - Recipe rarity
 * @param {Object} [options.bonuses={}] - Additional bonuses
 * @returns {Object} Success rate breakdown
 */
function calculateSuccessRate(options) {
  const {
    skillLevel = 1,
    requiredLevel = 1,
    rarity = 'common',
    bonuses = {}
  } = options;

  // Start with base rate
  let rate = SUCCESS_CONFIG.baseSuccessRate;
  const breakdown = {
    base: SUCCESS_CONFIG.baseSuccessRate
  };

  // Apply difficulty modifier
  const difficultyMod = calculateDifficultyModifier(skillLevel, requiredLevel);
  rate += difficultyMod;
  breakdown.difficulty = difficultyMod;

  // Apply rarity bonus (higher rarity recipes give bonus for knowing them)
  const rarityBonus = recipeRarityService.getCraftingBonusChance(rarity) || 0;
  rate += rarityBonus;
  breakdown.rarity = rarityBonus;

  // Apply any equipment/buff bonuses
  const equipmentBonus = bonuses.equipment || 0;
  const buffBonus = bonuses.buff || 0;
  const toolBonus = bonuses.tool || 0;

  rate += equipmentBonus + buffBonus + toolBonus;
  breakdown.equipment = equipmentBonus;
  breakdown.buff = buffBonus;
  breakdown.tool = toolBonus;

  // Clamp to min/max
  const finalRate = Math.max(
    SUCCESS_CONFIG.minSuccessRate,
    Math.min(SUCCESS_CONFIG.maxSuccessRate, rate)
  );

  return {
    rate: finalRate,
    ratePercent: Math.round(finalRate * 100),
    breakdown,
    skillLevel,
    requiredLevel,
    rarity,
    difficulty: getDifficultyTier(skillLevel, requiredLevel)
  };
}

/**
 * Calculate critical success chance
 * @param {Object} options - Calculation options
 * @param {number} options.skillLevel - Character's skill level
 * @param {number} options.requiredLevel - Recipe's required skill level
 * @param {string} [options.rarity='common'] - Recipe rarity
 * @param {number} [options.luck=0] - Luck stat
 * @returns {number} Critical success chance (0-1)
 */
function calculateCriticalSuccessChance(options) {
  const {
    skillLevel = 1,
    requiredLevel = 1,
    rarity = 'common',
    luck = 0
  } = options;

  let chance = SUCCESS_CONFIG.criticalSuccessBase;

  // Bonus for being above required level
  const levelDiff = skillLevel - requiredLevel;
  if (levelDiff > 0) {
    chance += levelDiff * 0.005; // +0.5% per level above
  }

  // Rarity bonus (higher rarity = higher crit chance)
  const rarityBonus = recipeRarityService.getCraftingBonusChance(rarity) * 0.5;
  chance += rarityBonus;

  // Luck bonus
  chance += luck * 0.002; // +0.2% per luck point

  return Math.min(chance, 0.25); // Cap at 25%
}

/**
 * Calculate critical failure chance
 * @param {Object} options - Calculation options
 * @param {number} options.skillLevel - Character's skill level
 * @param {number} options.requiredLevel - Recipe's required skill level
 * @returns {number} Critical failure chance (0-1)
 */
function calculateCriticalFailureChance(options) {
  const {
    skillLevel = 1,
    requiredLevel = 1
  } = options;

  let chance = SUCCESS_CONFIG.criticalFailureBase;

  // Increase if below required level
  const levelDiff = requiredLevel - skillLevel;
  if (levelDiff > 0) {
    chance += levelDiff * 0.02; // +2% per level below
  } else {
    // Decrease if above level
    chance += levelDiff * 0.005; // -0.5% per level above (levels below 0)
  }

  return Math.max(0.01, Math.min(chance, 0.30)); // Min 1%, Max 30%
}

/**
 * Calculate partial success chance
 * Used when main crafting fails - chance to salvage partial output
 * @param {Object} options - Calculation options
 * @param {number} options.skillLevel - Character's skill level
 * @param {number} options.requiredLevel - Recipe's required skill level
 * @returns {number} Partial success chance (0-1)
 */
function calculatePartialSuccessChance(options) {
  const {
    skillLevel = 1,
    requiredLevel = 1
  } = options;

  // Higher skill = better chance to salvage
  const baseChance = 0.30;
  const levelDiff = skillLevel - requiredLevel;

  let chance = baseChance;
  if (levelDiff > 0) {
    chance += levelDiff * 0.02; // +2% per level above
  }

  return Math.min(chance, 0.60); // Cap at 60%
}

// ============================================
// Outcome Determination
// ============================================

/**
 * Roll for crafting outcome using calculated probabilities
 * @param {Object} probabilities - Pre-calculated probabilities
 * @param {number} probabilities.success - Success chance
 * @param {number} probabilities.criticalSuccess - Critical success chance
 * @param {number} probabilities.criticalFailure - Critical failure chance
 * @param {number} probabilities.partialSuccess - Partial success chance
 * @param {number} [roll=null] - Optional fixed roll for testing (0-1)
 * @returns {Object} Outcome result
 */
function rollCraftingOutcome(probabilities, roll = null) {
  const {
    success,
    criticalSuccess,
    criticalFailure,
    partialSuccess
  } = probabilities;

  // Use provided roll or generate random
  const mainRoll = roll !== null ? roll : Math.random();
  const critRoll = roll !== null ? roll : Math.random();

  let outcome;
  let outcomeReason;

  // First determine if the craft succeeds or fails
  if (mainRoll <= success) {
    // Success - check for critical
    if (critRoll <= criticalSuccess) {
      outcome = CRAFTING_OUTCOME.CRITICAL_SUCCESS;
      outcomeReason = 'Exceptional skill produced an outstanding result!';
    } else {
      outcome = CRAFTING_OUTCOME.SUCCESS;
      outcomeReason = 'Careful crafting produced the desired result.';
    }
  } else {
    // Failed - check for critical failure or partial success
    if (critRoll <= criticalFailure) {
      outcome = CRAFTING_OUTCOME.CRITICAL_FAILURE;
      outcomeReason = 'A catastrophic mistake ruined everything!';
    } else if (critRoll <= criticalFailure + partialSuccess) {
      outcome = CRAFTING_OUTCOME.PARTIAL_SUCCESS;
      outcomeReason = 'Not quite right, but something was salvaged.';
    } else {
      outcome = CRAFTING_OUTCOME.FAILURE;
      outcomeReason = 'The crafting attempt was unsuccessful.';
    }
  }

  const outcomeData = OUTCOME_DATA[outcome];

  return {
    outcome,
    isSuccess: outcome === CRAFTING_OUTCOME.SUCCESS ||
               outcome === CRAFTING_OUTCOME.CRITICAL_SUCCESS ||
               outcome === CRAFTING_OUTCOME.PARTIAL_SUCCESS,
    isCritical: outcome === CRAFTING_OUTCOME.CRITICAL_SUCCESS ||
                outcome === CRAFTING_OUTCOME.CRITICAL_FAILURE,
    producesOutput: outcomeData.outputMultiplier > 0,
    ...outcomeData,
    reason: outcomeReason,
    rolls: {
      main: mainRoll,
      critical: critRoll
    }
  };
}

/**
 * Calculate all crafting probabilities for a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} All calculated probabilities
 */
async function calculateCraftingProbabilities(characterId, recipeId, options = {}) {
  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_NOT_FOUND',
      message: 'Recipe does not exist.'
    };
  }

  // Get skill level
  const skillName = recipe.skillRequired || 'crafting';
  const skillLevel = await getCharacterSkillLevel(characterId, skillName);
  const requiredLevel = recipe.skillLevelRequired || 1;
  const rarity = recipe.rarity || 'common';

  // Calculate all probabilities
  const successCalc = calculateSuccessRate({
    skillLevel,
    requiredLevel,
    rarity,
    bonuses: options.bonuses || {}
  });

  const critSuccess = calculateCriticalSuccessChance({
    skillLevel,
    requiredLevel,
    rarity,
    luck: options.luck || 0
  });

  const critFailure = calculateCriticalFailureChance({
    skillLevel,
    requiredLevel
  });

  const partialSuccess = calculatePartialSuccessChance({
    skillLevel,
    requiredLevel
  });

  return {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    skill: skillName,
    skillLevel,
    requiredLevel,
    rarity,
    difficulty: successCalc.difficulty,
    probabilities: {
      success: successCalc.rate,
      criticalSuccess: critSuccess,
      criticalFailure: critFailure,
      partialSuccess: partialSuccess
    },
    probabilitiesPercent: {
      success: successCalc.ratePercent,
      criticalSuccess: Math.round(critSuccess * 100),
      criticalFailure: Math.round(critFailure * 100),
      partialSuccess: Math.round(partialSuccess * 100)
    },
    breakdown: successCalc.breakdown
  };
}

/**
 * Perform a crafting roll for a specific recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Additional options
 * @param {number} [options.forcedRoll] - Force a specific roll for testing
 * @returns {Promise<Object>} Crafting outcome
 */
async function performCraftingRoll(characterId, recipeId, options = {}) {
  // Calculate probabilities
  const probResult = await calculateCraftingProbabilities(characterId, recipeId, options);

  if (!probResult.success) {
    return probResult;
  }

  // Roll for outcome
  const outcome = rollCraftingOutcome(
    probResult.probabilities,
    options.forcedRoll
  );

  return {
    success: true,
    recipeId: probResult.recipeId,
    recipeName: probResult.recipeName,
    skill: probResult.skill,
    skillLevel: probResult.skillLevel,
    requiredLevel: probResult.requiredLevel,
    difficulty: probResult.difficulty,
    probabilities: probResult.probabilitiesPercent,
    outcome: outcome.outcome,
    outcomeData: {
      name: outcome.name,
      description: outcome.description,
      icon: outcome.icon,
      color: outcome.color,
      reason: outcome.reason
    },
    isSuccess: outcome.isSuccess,
    isCritical: outcome.isCritical,
    producesOutput: outcome.producesOutput,
    outputMultiplier: outcome.outputMultiplier,
    qualityBonus: outcome.qualityBonus,
    materialRefund: outcome.materialRefund,
    experienceMultiplier: outcome.experienceMultiplier,
    rolls: outcome.rolls
  };
}

// ============================================
// Batch Operations
// ============================================

/**
 * Calculate success rates for multiple recipes
 * @param {number|string} characterId - Character ID
 * @param {Array<string|number>} recipeIds - Recipe IDs
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} Batch calculation results
 */
async function calculateBatchSuccessRates(characterId, recipeIds, options = {}) {
  if (!Array.isArray(recipeIds)) {
    return {
      success: false,
      error: 'INVALID_INPUT',
      message: 'Recipe IDs must be an array.'
    };
  }

  const results = [];
  const skillCache = new Map();

  for (const recipeId of recipeIds) {
    const recipe = recipeDiscoveryService.getRecipe(recipeId);
    if (!recipe) {
      results.push({
        recipeId,
        success: false,
        error: 'RECIPE_NOT_FOUND'
      });
      continue;
    }

    // Cache skill lookups
    const skillName = recipe.skillRequired || 'crafting';
    let skillLevel;
    if (skillCache.has(skillName)) {
      skillLevel = skillCache.get(skillName);
    } else {
      skillLevel = await getCharacterSkillLevel(characterId, skillName);
      skillCache.set(skillName, skillLevel);
    }

    const successCalc = calculateSuccessRate({
      skillLevel,
      requiredLevel: recipe.skillLevelRequired || 1,
      rarity: recipe.rarity || 'common',
      bonuses: options.bonuses || {}
    });

    results.push({
      recipeId: recipe.id,
      recipeName: recipe.name,
      skill: skillName,
      skillLevel,
      requiredLevel: recipe.skillLevelRequired || 1,
      successRate: successCalc.ratePercent,
      difficulty: successCalc.difficulty.name
    });
  }

  return {
    success: true,
    characterId,
    results,
    count: results.length
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get outcome data by outcome type
 * @param {string} outcomeType - Outcome type constant
 * @returns {Object|null} Outcome data or null if not found
 */
function getOutcomeData(outcomeType) {
  return OUTCOME_DATA[outcomeType] || null;
}

/**
 * Get all outcome types
 * @returns {Object} All outcome type constants
 */
function getOutcomeTypes() {
  return { ...CRAFTING_OUTCOME };
}

/**
 * Get all difficulty tiers
 * @returns {Object} All difficulty tier data
 */
function getDifficultyTiers() {
  return { ...DIFFICULTY_TIERS };
}

/**
 * Get success configuration
 * @returns {Object} Success configuration constants
 */
function getSuccessConfig() {
  return { ...SUCCESS_CONFIG };
}

/**
 * Check if an outcome type is a success
 * @param {string} outcomeType - Outcome type
 * @returns {boolean} True if outcome is a success
 */
function isSuccessOutcome(outcomeType) {
  return outcomeType === CRAFTING_OUTCOME.CRITICAL_SUCCESS ||
         outcomeType === CRAFTING_OUTCOME.SUCCESS ||
         outcomeType === CRAFTING_OUTCOME.PARTIAL_SUCCESS;
}

/**
 * Check if an outcome produces output
 * @param {string} outcomeType - Outcome type
 * @returns {boolean} True if outcome produces output
 */
function producesOutput(outcomeType) {
  const data = OUTCOME_DATA[outcomeType];
  return data ? data.outputMultiplier > 0 : false;
}

/**
 * Calculate output quantity based on outcome
 * @param {number} baseQuantity - Base output quantity
 * @param {string} outcomeType - Outcome type
 * @returns {number} Final output quantity (rounded down)
 */
function calculateOutputQuantity(baseQuantity, outcomeType) {
  const data = OUTCOME_DATA[outcomeType];
  if (!data) return 0;
  return Math.floor(baseQuantity * data.outputMultiplier);
}

/**
 * Calculate material refund based on outcome
 * @param {Array<{itemId, quantity}>} materials - Materials consumed
 * @param {string} outcomeType - Outcome type
 * @returns {Array<{itemId, quantity}>} Materials to refund
 */
function calculateMaterialRefund(materials, outcomeType) {
  const data = OUTCOME_DATA[outcomeType];
  if (!data || data.materialRefund <= 0) return [];

  return materials.map(mat => ({
    itemId: mat.itemId,
    quantity: Math.floor(mat.quantity * data.materialRefund)
  })).filter(mat => mat.quantity > 0);
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format success probability for display
 * @param {Object} probResult - Result from calculateCraftingProbabilities
 * @returns {string} Formatted string
 */
function formatSuccessProbability(probResult) {
  if (!probResult.success) {
    return `Error: ${probResult.message}`;
  }

  const lines = [];
  lines.push(`=== ${probResult.recipeName} ===`);
  lines.push('');
  lines.push(`Skill: ${probResult.skill} (Level ${probResult.skillLevel}/${probResult.requiredLevel})`);
  lines.push(`Difficulty: ${probResult.difficulty.name}`);
  lines.push(`Rarity: ${probResult.rarity}`);
  lines.push('');
  lines.push('Probabilities:');
  lines.push(`  Success: ${probResult.probabilitiesPercent.success}%`);
  lines.push(`  Critical Success: ${probResult.probabilitiesPercent.criticalSuccess}%`);
  lines.push(`  Critical Failure: ${probResult.probabilitiesPercent.criticalFailure}%`);
  lines.push(`  Partial Success: ${probResult.probabilitiesPercent.partialSuccess}%`);

  return lines.join('\n');
}

/**
 * Format crafting outcome for display
 * @param {Object} outcomeResult - Result from performCraftingRoll
 * @returns {string} Formatted string
 */
function formatCraftingOutcome(outcomeResult) {
  if (!outcomeResult.success) {
    return `Error: ${outcomeResult.message}`;
  }

  const lines = [];
  lines.push(`${outcomeResult.outcomeData.icon} ${outcomeResult.outcomeData.name}`);
  lines.push(outcomeResult.outcomeData.description);
  lines.push('');
  lines.push(`Recipe: ${outcomeResult.recipeName}`);
  lines.push(`Skill: ${outcomeResult.skill} (Level ${outcomeResult.skillLevel})`);

  if (outcomeResult.producesOutput) {
    if (outcomeResult.outputMultiplier !== 1) {
      lines.push(`Output: ${Math.round(outcomeResult.outputMultiplier * 100)}%`);
    }
    if (outcomeResult.qualityBonus !== 0) {
      const sign = outcomeResult.qualityBonus > 0 ? '+' : '';
      lines.push(`Quality: ${sign}${outcomeResult.qualityBonus}`);
    }
  }

  if (outcomeResult.materialRefund > 0) {
    lines.push(`Materials Refunded: ${Math.round(outcomeResult.materialRefund * 100)}%`);
  }

  return lines.join('\n');
}

/**
 * Format difficulty tier for display
 * @param {Object} difficultyTier - Difficulty tier data
 * @returns {string} Formatted string
 */
function formatDifficultyTier(difficultyTier) {
  const modSign = difficultyTier.modifier >= 0 ? '+' : '';
  return `${difficultyTier.name} (${modSign}${Math.round(difficultyTier.modifier * 100)}%)`;
}

/**
 * Format batch success rates for display
 * @param {Object} batchResult - Result from calculateBatchSuccessRates
 * @returns {string} Formatted string
 */
function formatBatchSuccessRates(batchResult) {
  if (!batchResult.success) {
    return `Error: ${batchResult.message}`;
  }

  const lines = [];
  lines.push('=== Crafting Success Rates ===');
  lines.push('');

  // Group by difficulty
  const byDifficulty = {};
  for (const result of batchResult.results) {
    const diff = result.difficulty || 'Unknown';
    if (!byDifficulty[diff]) {
      byDifficulty[diff] = [];
    }
    byDifficulty[diff].push(result);
  }

  for (const [difficulty, recipes] of Object.entries(byDifficulty)) {
    lines.push(`[${difficulty}]`);
    for (const recipe of recipes) {
      lines.push(`  ${recipe.recipeName}: ${recipe.successRate}%`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  CRAFTING_OUTCOME,
  OUTCOME_DATA,
  SUCCESS_CONFIG,
  DIFFICULTY_TIERS,

  // Skill level
  getCharacterSkillLevel,

  // Difficulty calculation
  getDifficultyTier,
  calculateDifficultyModifier,

  // Success rate calculation
  calculateSuccessRate,
  calculateCriticalSuccessChance,
  calculateCriticalFailureChance,
  calculatePartialSuccessChance,

  // Outcome determination
  rollCraftingOutcome,
  calculateCraftingProbabilities,
  performCraftingRoll,

  // Batch operations
  calculateBatchSuccessRates,

  // Utility functions
  getOutcomeData,
  getOutcomeTypes,
  getDifficultyTiers,
  getSuccessConfig,
  isSuccessOutcome,
  producesOutput,
  calculateOutputQuantity,
  calculateMaterialRefund,

  // Formatting
  formatSuccessProbability,
  formatCraftingOutcome,
  formatDifficultyTier,
  formatBatchSuccessRates
};
