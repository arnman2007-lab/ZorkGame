/**
 * Crafting Experience Service
 * Handles experience gain from crafting activities
 * Integrates with craftingSuccessService outcomes and skillExperienceService
 */

const skillExperienceService = require('./skillExperienceService');
const craftingSuccessService = require('./craftingSuccessService');
const recipeDiscoveryService = require('./recipeDiscoveryService');
const recipeRarityService = require('./recipeRarityService');

// ============================================
// Constants
// ============================================

// Base experience values for crafting
const CRAFTING_EXP_CONFIG = {
  baseExp: 25,                    // Base XP for successful craft
  minExp: 1,                      // Minimum XP for any crafting attempt
  maxExpPerCraft: 500,            // Maximum XP cap per crafting action
  levelBonusPerLevel: 2,          // Extra XP per recipe level
  firstCraftBonus: 2.0,           // 2x XP for first time crafting a recipe
  batchDiminishingFactor: 0.9     // Each batch item gives 90% of previous
};

// Experience multipliers by crafting outcome
const OUTCOME_EXP_MULTIPLIERS = {
  critical_success: 2.0,   // Double XP for critical success
  success: 1.0,            // Normal XP
  partial_success: 0.5,    // Half XP for partial
  failure: 0.25,           // Quarter XP for failure (still learning)
  critical_failure: 0.1    // Minimal XP for critical failure
};

// Experience multipliers by recipe rarity
const RARITY_EXP_MULTIPLIERS = {
  common: 1.0,
  uncommon: 1.25,
  rare: 1.5,
  epic: 2.0,
  legendary: 3.0
};

// Difficulty experience modifiers
const DIFFICULTY_EXP_MODIFIERS = {
  trivial: 0.1,         // Very little XP for trivial crafts
  easy: 0.5,            // Half XP for easy crafts
  normal: 1.0,          // Full XP
  challenging: 1.25,    // Bonus for challenging
  hard: 1.5,            // Bonus for hard
  very_hard: 1.75,      // Higher bonus
  extreme: 2.0          // Double XP for extreme difficulty
};

// ============================================
// Experience Calculation
// ============================================

/**
 * Calculate base crafting experience for a recipe
 * @param {Object} recipe - Recipe object
 * @returns {number} Base experience amount
 */
function calculateBaseRecipeExp(recipe) {
  if (!recipe) return CRAFTING_EXP_CONFIG.baseExp;

  let baseExp = CRAFTING_EXP_CONFIG.baseExp;

  // Add level-based bonus
  const recipeLevel = recipe.skillLevelRequired || 1;
  baseExp += recipeLevel * CRAFTING_EXP_CONFIG.levelBonusPerLevel;

  return baseExp;
}

/**
 * Get rarity experience multiplier
 * @param {string} rarity - Recipe rarity
 * @returns {number} Multiplier
 */
function getRarityExpMultiplier(rarity) {
  if (!rarity) return 1.0;
  const normalized = rarity.toLowerCase();
  return RARITY_EXP_MULTIPLIERS[normalized] || 1.0;
}

/**
 * Get outcome experience multiplier
 * @param {string} outcome - Crafting outcome type
 * @returns {number} Multiplier
 */
function getOutcomeExpMultiplier(outcome) {
  if (!outcome) return 1.0;
  const normalized = outcome.toLowerCase();
  return OUTCOME_EXP_MULTIPLIERS[normalized] || 1.0;
}

/**
 * Get difficulty experience modifier
 * @param {string} difficulty - Difficulty tier name
 * @returns {number} Modifier
 */
function getDifficultyExpModifier(difficulty) {
  if (!difficulty) return 1.0;
  const normalized = difficulty.toLowerCase().replace(/[\s-]/g, '_');
  return DIFFICULTY_EXP_MODIFIERS[normalized] || 1.0;
}

/**
 * Calculate crafting experience for a single craft attempt
 * @param {Object} options - Calculation options
 * @param {Object} options.recipe - Recipe being crafted
 * @param {string} options.outcome - Crafting outcome (from craftingSuccessService)
 * @param {string} [options.difficulty='normal'] - Difficulty tier
 * @param {boolean} [options.firstTime=false] - First time crafting this recipe
 * @param {number} [options.bonusMultiplier=1.0] - Additional bonus multiplier
 * @returns {Object} Experience calculation result
 */
function calculateCraftingExperience(options) {
  const {
    recipe,
    outcome,
    difficulty = 'normal',
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_REQUIRED',
      message: 'Recipe is required to calculate experience.',
      expGained: 0
    };
  }

  if (!outcome) {
    return {
      success: false,
      error: 'OUTCOME_REQUIRED',
      message: 'Crafting outcome is required to calculate experience.',
      expGained: 0
    };
  }

  // Calculate base experience
  const baseExp = calculateBaseRecipeExp(recipe);

  // Get multipliers
  const rarity = recipe.rarity || 'common';
  const rarityMult = getRarityExpMultiplier(rarity);
  const outcomeMult = getOutcomeExpMultiplier(outcome);
  const difficultyMod = getDifficultyExpModifier(difficulty);
  const firstTimeMult = firstTime ? CRAFTING_EXP_CONFIG.firstCraftBonus : 1.0;

  // Calculate final experience
  let finalExp = baseExp * rarityMult * outcomeMult * difficultyMod * firstTimeMult * bonusMultiplier;

  // Apply min/max caps
  finalExp = Math.max(CRAFTING_EXP_CONFIG.minExp, finalExp);
  finalExp = Math.min(CRAFTING_EXP_CONFIG.maxExpPerCraft, finalExp);
  finalExp = Math.floor(finalExp);

  return {
    success: true,
    expGained: finalExp,
    breakdown: {
      base: baseExp,
      rarityMultiplier: rarityMult,
      outcomeMultiplier: outcomeMult,
      difficultyModifier: difficultyMod,
      firstTimeMultiplier: firstTimeMult,
      bonusMultiplier: bonusMultiplier
    },
    recipe: {
      id: recipe.id,
      name: recipe.name,
      skill: recipe.skillRequired,
      level: recipe.skillLevelRequired || 1,
      rarity
    },
    outcome,
    difficulty,
    firstTime
  };
}

/**
 * Calculate experience for batch crafting
 * @param {Object} options - Calculation options
 * @param {Object} options.recipe - Recipe being crafted
 * @param {number} options.quantity - Number of items to craft
 * @param {Array<string>} [options.outcomes] - Array of outcomes for each item
 * @param {string} [options.difficulty='normal'] - Difficulty tier
 * @param {boolean} [options.firstTime=false] - First time crafting this recipe
 * @param {number} [options.bonusMultiplier=1.0] - Additional bonus multiplier
 * @returns {Object} Batch experience calculation result
 */
function calculateBatchCraftingExperience(options) {
  const {
    recipe,
    quantity = 1,
    outcomes = [],
    difficulty = 'normal',
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_REQUIRED',
      message: 'Recipe is required to calculate experience.',
      totalExp: 0
    };
  }

  if (quantity < 1) {
    return {
      success: false,
      error: 'INVALID_QUANTITY',
      message: 'Quantity must be at least 1.',
      totalExp: 0
    };
  }

  let totalExp = 0;
  const itemExp = [];
  const diminishingFactor = CRAFTING_EXP_CONFIG.batchDiminishingFactor;

  for (let i = 0; i < quantity; i++) {
    // Get outcome for this item (default to success if not specified)
    const itemOutcome = outcomes[i] || 'success';

    // Only first item gets first-time bonus
    const isFirstTime = i === 0 && firstTime;

    // Calculate base exp for this item
    const result = calculateCraftingExperience({
      recipe,
      outcome: itemOutcome,
      difficulty,
      firstTime: isFirstTime,
      bonusMultiplier
    });

    if (!result.success) {
      continue;
    }

    // Apply diminishing returns for batch crafting
    const diminishedExp = Math.floor(result.expGained * Math.pow(diminishingFactor, i));
    totalExp += diminishedExp;

    itemExp.push({
      index: i + 1,
      outcome: itemOutcome,
      baseExp: result.expGained,
      diminishedExp,
      diminishingFactor: Math.pow(diminishingFactor, i)
    });
  }

  return {
    success: true,
    totalExp,
    quantity,
    itemExp,
    recipe: {
      id: recipe.id,
      name: recipe.name,
      skill: recipe.skillRequired,
      level: recipe.skillLevelRequired || 1,
      rarity: recipe.rarity || 'common'
    },
    difficulty,
    firstTime
  };
}

// ============================================
// Experience Award Functions
// ============================================

/**
 * Award crafting experience to a character
 * @param {number|string} characterId - Character ID
 * @param {Object} options - Award options
 * @param {string|number} options.recipeId - Recipe ID
 * @param {string} options.outcome - Crafting outcome
 * @param {string} [options.difficulty='normal'] - Difficulty tier
 * @param {boolean} [options.firstTime=false] - First time crafting
 * @param {number} [options.bonusMultiplier=1.0] - Bonus multiplier
 * @returns {Promise<Object>} Award result with level-up info
 */
async function awardCraftingExperience(characterId, options) {
  const {
    recipeId,
    outcome,
    difficulty = 'normal',
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  if (!characterId) {
    return {
      success: false,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  if (!recipeId) {
    return {
      success: false,
      error: 'RECIPE_ID_REQUIRED',
      message: 'Recipe ID is required.'
    };
  }

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_NOT_FOUND',
      message: `Recipe ${recipeId} not found.`
    };
  }

  // Calculate experience
  const expCalc = calculateCraftingExperience({
    recipe,
    outcome,
    difficulty,
    firstTime,
    bonusMultiplier
  });

  if (!expCalc.success) {
    return expCalc;
  }

  // Get skill name from recipe
  const skillName = recipe.skillRequired || 'crafting';

  // Award experience using skillExperienceService
  const result = await skillExperienceService.addSkillExperience(
    characterId,
    skillName,
    expCalc.expGained
  );

  if (!result.success) {
    return {
      success: false,
      error: 'EXP_AWARD_FAILED',
      message: result.error || 'Failed to award experience.'
    };
  }

  return {
    success: true,
    characterId,
    skill: skillName,
    expGained: expCalc.expGained,
    breakdown: expCalc.breakdown,
    recipe: expCalc.recipe,
    outcome,
    difficulty,
    firstTime,
    leveledUp: result.leveledUp,
    levelsGained: result.levelsGained || 0,
    oldLevel: result.oldLevel,
    newLevel: result.newLevel,
    rankChanged: result.rankChanged,
    newRankName: result.newRankName,
    progress: result.progress,
    notification: result.notification
  };
}

/**
 * Award batch crafting experience to a character
 * @param {number|string} characterId - Character ID
 * @param {Object} options - Award options
 * @param {string|number} options.recipeId - Recipe ID
 * @param {number} options.quantity - Number of items crafted
 * @param {Array<string>} [options.outcomes] - Outcomes for each item
 * @param {string} [options.difficulty='normal'] - Difficulty tier
 * @param {boolean} [options.firstTime=false] - First time crafting
 * @param {number} [options.bonusMultiplier=1.0] - Bonus multiplier
 * @returns {Promise<Object>} Award result with level-up info
 */
async function awardBatchCraftingExperience(characterId, options) {
  const {
    recipeId,
    quantity = 1,
    outcomes = [],
    difficulty = 'normal',
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  if (!characterId) {
    return {
      success: false,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  if (!recipeId) {
    return {
      success: false,
      error: 'RECIPE_ID_REQUIRED',
      message: 'Recipe ID is required.'
    };
  }

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_NOT_FOUND',
      message: `Recipe ${recipeId} not found.`
    };
  }

  // Calculate batch experience
  const batchCalc = calculateBatchCraftingExperience({
    recipe,
    quantity,
    outcomes,
    difficulty,
    firstTime,
    bonusMultiplier
  });

  if (!batchCalc.success) {
    return batchCalc;
  }

  // Get skill name from recipe
  const skillName = recipe.skillRequired || 'crafting';

  // Award experience using skillExperienceService
  const result = await skillExperienceService.addSkillExperience(
    characterId,
    skillName,
    batchCalc.totalExp
  );

  if (!result.success) {
    return {
      success: false,
      error: 'EXP_AWARD_FAILED',
      message: result.error || 'Failed to award experience.'
    };
  }

  return {
    success: true,
    characterId,
    skill: skillName,
    totalExpGained: batchCalc.totalExp,
    quantity,
    itemExp: batchCalc.itemExp,
    recipe: batchCalc.recipe,
    difficulty,
    firstTime,
    leveledUp: result.leveledUp,
    levelsGained: result.levelsGained || 0,
    oldLevel: result.oldLevel,
    newLevel: result.newLevel,
    rankChanged: result.rankChanged,
    newRankName: result.newRankName,
    progress: result.progress,
    notification: result.notification
  };
}

/**
 * Preview experience gain without awarding (for UI display)
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Preview options
 * @returns {Promise<Object>} Preview result
 */
async function previewCraftingExperience(characterId, recipeId, options = {}) {
  const {
    outcome = 'success',
    difficulty = 'normal',
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_NOT_FOUND',
      message: `Recipe ${recipeId} not found.`
    };
  }

  const skillName = recipe.skillRequired || 'crafting';

  // Get all outcomes to show
  const outcomes = Object.keys(OUTCOME_EXP_MULTIPLIERS);
  const expByOutcome = {};

  for (const oc of outcomes) {
    const calc = calculateCraftingExperience({
      recipe,
      outcome: oc,
      difficulty,
      firstTime,
      bonusMultiplier
    });
    expByOutcome[oc] = calc.expGained;
  }

  // Get current skill info
  const skillData = await skillExperienceService.getCharacterSkill(characterId, skillName);

  // Calculate expected exp for specified outcome
  const expCalc = calculateCraftingExperience({
    recipe,
    outcome,
    difficulty,
    firstTime,
    bonusMultiplier
  });

  // Preview level-up
  const preview = await skillExperienceService.previewSkillExperience(
    characterId,
    skillName,
    expCalc.expGained
  );

  return {
    success: true,
    recipe: {
      id: recipe.id,
      name: recipe.name,
      skill: skillName,
      level: recipe.skillLevelRequired || 1,
      rarity: recipe.rarity || 'common'
    },
    currentSkill: {
      level: skillData.skillLevel,
      experience: skillData.experience,
      rank: skillData.rankName
    },
    expectedExp: expCalc.expGained,
    expByOutcome,
    wouldLevelUp: preview.wouldLevelUp,
    potentialNewLevel: preview.newLevel,
    breakdown: expCalc.breakdown
  };
}

// ============================================
// Integration Functions
// ============================================

/**
 * Process crafting result and award appropriate experience
 * Integrates with performCraftingRoll result
 * @param {number|string} characterId - Character ID
 * @param {Object} craftingResult - Result from craftingSuccessService.performCraftingRoll
 * @param {Object} [options={}] - Additional options
 * @returns {Promise<Object>} Combined crafting and experience result
 */
async function processCraftingExperience(characterId, craftingResult, options = {}) {
  if (!craftingResult || !craftingResult.success) {
    return {
      success: false,
      error: 'INVALID_CRAFTING_RESULT',
      message: 'Valid crafting result is required.'
    };
  }

  const {
    firstTime = false,
    bonusMultiplier = 1.0
  } = options;

  // Extract data from crafting result
  const recipeId = craftingResult.recipeId;
  const outcome = craftingResult.outcome;
  const difficulty = craftingResult.difficulty?.name || 'normal';

  // Award experience
  const expResult = await awardCraftingExperience(characterId, {
    recipeId,
    outcome,
    difficulty,
    firstTime,
    bonusMultiplier
  });

  return {
    ...expResult,
    craftingOutcome: {
      outcome: craftingResult.outcome,
      name: craftingResult.outcomeData?.name,
      description: craftingResult.outcomeData?.description,
      icon: craftingResult.outcomeData?.icon,
      isSuccess: craftingResult.isSuccess,
      isCritical: craftingResult.isCritical,
      producesOutput: craftingResult.producesOutput,
      outputMultiplier: craftingResult.outputMultiplier,
      qualityBonus: craftingResult.qualityBonus,
      materialRefund: craftingResult.materialRefund
    }
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format experience gain for display
 * @param {Object} result - Result from awardCraftingExperience
 * @returns {string} Formatted string
 */
function formatCraftingExpGain(result) {
  if (!result.success) {
    return `Error: ${result.message}`;
  }

  const lines = [];

  // Experience gained
  lines.push(`+${result.expGained} ${result.skill} experience`);

  // First time bonus
  if (result.firstTime) {
    lines.push('  (First-time crafting bonus!)');
  }

  // Level up notification
  if (result.leveledUp) {
    if (result.levelsGained === 1) {
      lines.push(`Your ${result.skill} skill has increased to level ${result.newLevel}!`);
    } else {
      lines.push(`Your ${result.skill} skill has increased by ${result.levelsGained} levels to ${result.newLevel}!`);
    }

    if (result.rankChanged) {
      lines.push(`You have achieved ${result.newRankName} rank in ${result.skill}!`);
    }
  }

  return lines.join('\n');
}

/**
 * Format batch experience gain for display
 * @param {Object} result - Result from awardBatchCraftingExperience
 * @returns {string} Formatted string
 */
function formatBatchCraftingExpGain(result) {
  if (!result.success) {
    return `Error: ${result.message}`;
  }

  const lines = [];

  // Total experience gained
  lines.push(`+${result.totalExpGained} ${result.skill} experience (${result.quantity} crafted)`);

  // First time bonus
  if (result.firstTime) {
    lines.push('  (First-time crafting bonus!)');
  }

  // Level up notification
  if (result.leveledUp) {
    if (result.levelsGained === 1) {
      lines.push(`Your ${result.skill} skill has increased to level ${result.newLevel}!`);
    } else {
      lines.push(`Your ${result.skill} skill has increased by ${result.levelsGained} levels to ${result.newLevel}!`);
    }

    if (result.rankChanged) {
      lines.push(`You have achieved ${result.newRankName} rank in ${result.skill}!`);
    }
  }

  return lines.join('\n');
}

/**
 * Format experience preview for display
 * @param {Object} preview - Result from previewCraftingExperience
 * @returns {string} Formatted string
 */
function formatCraftingExpPreview(preview) {
  if (!preview.success) {
    return `Error: ${preview.message}`;
  }

  const lines = [];
  lines.push(`=== Experience Preview: ${preview.recipe.name} ===`);
  lines.push('');
  lines.push(`Skill: ${preview.recipe.skill} (Level ${preview.currentSkill.level} - ${preview.currentSkill.rank})`);
  lines.push(`Recipe Level: ${preview.recipe.level}`);
  lines.push(`Rarity: ${preview.recipe.rarity}`);
  lines.push('');
  lines.push('Experience by Outcome:');

  const outcomeNames = {
    critical_success: 'Critical Success',
    success: 'Success',
    partial_success: 'Partial Success',
    failure: 'Failure',
    critical_failure: 'Critical Failure'
  };

  for (const [outcome, exp] of Object.entries(preview.expByOutcome)) {
    const name = outcomeNames[outcome] || outcome;
    lines.push(`  ${name}: +${exp} exp`);
  }

  if (preview.wouldLevelUp) {
    lines.push('');
    lines.push(`* Would level up to ${preview.potentialNewLevel}!`);
  }

  return lines.join('\n');
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get all configuration constants
 * @returns {Object} Configuration object
 */
function getConfig() {
  return {
    ...CRAFTING_EXP_CONFIG,
    outcomeMultipliers: { ...OUTCOME_EXP_MULTIPLIERS },
    rarityMultipliers: { ...RARITY_EXP_MULTIPLIERS },
    difficultyModifiers: { ...DIFFICULTY_EXP_MODIFIERS }
  };
}

/**
 * Get experience multiplier for a specific outcome
 * @param {string} outcome - Outcome type
 * @returns {number} Multiplier value
 */
function getOutcomeMultiplier(outcome) {
  return getOutcomeExpMultiplier(outcome);
}

/**
 * Get experience multiplier for a specific rarity
 * @param {string} rarity - Rarity type
 * @returns {number} Multiplier value
 */
function getRarityMultiplier(rarity) {
  return getRarityExpMultiplier(rarity);
}

/**
 * Get experience modifier for a specific difficulty
 * @param {string} difficulty - Difficulty tier
 * @returns {number} Modifier value
 */
function getDifficultyModifier(difficulty) {
  return getDifficultyExpModifier(difficulty);
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  CRAFTING_EXP_CONFIG,
  OUTCOME_EXP_MULTIPLIERS,
  RARITY_EXP_MULTIPLIERS,
  DIFFICULTY_EXP_MODIFIERS,

  // Experience calculation
  calculateBaseRecipeExp,
  calculateCraftingExperience,
  calculateBatchCraftingExperience,

  // Multiplier getters
  getRarityExpMultiplier,
  getOutcomeExpMultiplier,
  getDifficultyExpModifier,

  // Award functions
  awardCraftingExperience,
  awardBatchCraftingExperience,
  previewCraftingExperience,

  // Integration
  processCraftingExperience,

  // Formatting
  formatCraftingExpGain,
  formatBatchCraftingExpGain,
  formatCraftingExpPreview,

  // Utility
  getConfig,
  getOutcomeMultiplier,
  getRarityMultiplier,
  getDifficultyModifier
};
