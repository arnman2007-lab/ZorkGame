/**
 * Crafting Time Delay Service
 * Manages crafting cooldowns and time delays to prevent spam
 * Implements per-character, per-recipe, and global crafting cooldowns
 */

const recipeDiscoveryService = require('./recipeDiscoveryService');
const recipeRarityService = require('./recipeRarityService');

// ============================================
// Constants
// ============================================

// Time constants (in milliseconds)
const TIME = {
  SECOND: 1000,
  MINUTE: 60 * 1000,
  HOUR: 60 * 60 * 1000
};

// Default delay configuration
const DELAY_CONFIG = {
  // Base delay between any crafting attempts (global cooldown)
  globalCooldown: 2 * TIME.SECOND,         // 2 seconds between any craft

  // Per-recipe cooldown (same recipe)
  sameRecipeCooldown: 5 * TIME.SECOND,     // 5 seconds for same recipe

  // Maximum crafts per minute (rate limiting)
  maxCraftsPerMinute: 20,

  // Rarity-based delay multipliers
  rarityMultipliers: {
    common: 1.0,
    uncommon: 1.25,
    rare: 1.5,
    epic: 2.0,
    legendary: 3.0
  },

  // Skill-based delay reduction (per skill level above requirement)
  skillDelayReduction: 0.02,     // 2% reduction per level above requirement
  maxSkillReduction: 0.50,       // Max 50% reduction from skill

  // Batch crafting delay scaling
  batchDelayMultiplier: 0.5,     // Each additional item adds 50% of base delay

  // Minimum delay (never go below this)
  minDelay: 1 * TIME.SECOND,

  // Maximum delay (cap for extremely rare items)
  maxDelay: 30 * TIME.SECOND
};

// Cooldown types
const COOLDOWN_TYPE = {
  GLOBAL: 'global',           // Any crafting action
  RECIPE: 'recipe',           // Specific recipe
  SKILL: 'skill'              // Specific crafting skill (e.g., blacksmithing)
};

// ============================================
// State Management
// ============================================

// Active cooldowns: Map<characterId, CooldownState>
// CooldownState: {
//   lastCraftTime: timestamp,
//   recipeCooldowns: Map<recipeId, timestamp>,
//   skillCooldowns: Map<skillName, timestamp>,
//   craftsThisMinute: Array<timestamp>,
//   rateLimitStart: timestamp
// }
const craftingCooldowns = new Map();

/**
 * Get or create cooldown state for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Cooldown state
 */
function getCooldownState(characterId) {
  const charId = String(characterId);

  if (!craftingCooldowns.has(charId)) {
    craftingCooldowns.set(charId, {
      lastCraftTime: 0,
      recipeCooldowns: new Map(),
      skillCooldowns: new Map(),
      craftsThisMinute: [],
      rateLimitStart: 0
    });
  }

  return craftingCooldowns.get(charId);
}

/**
 * Clean up expired timestamps from rate limiting array
 * @param {Array<number>} timestamps - Array of craft timestamps
 * @returns {Array<number>} Cleaned array with only recent timestamps
 */
function cleanRateLimitArray(timestamps) {
  const oneMinuteAgo = Date.now() - TIME.MINUTE;
  return timestamps.filter(ts => ts > oneMinuteAgo);
}

// ============================================
// Delay Calculation
// ============================================

/**
 * Calculate base crafting delay for a recipe
 * @param {Object} recipe - Recipe data
 * @returns {number} Base delay in milliseconds
 */
function calculateBaseDelay(recipe) {
  if (!recipe) {
    return DELAY_CONFIG.globalCooldown;
  }

  const rarity = recipe.rarity || 'common';
  const multiplier = DELAY_CONFIG.rarityMultipliers[rarity] || 1.0;

  return Math.round(DELAY_CONFIG.sameRecipeCooldown * multiplier);
}

/**
 * Calculate skill-based delay reduction
 * @param {number} skillLevel - Character's skill level
 * @param {number} requiredLevel - Recipe's required level
 * @returns {number} Reduction multiplier (0.5-1.0)
 */
function calculateSkillReduction(skillLevel, requiredLevel) {
  const levelDiff = skillLevel - requiredLevel;

  if (levelDiff <= 0) {
    return 1.0; // No reduction if at or below required level
  }

  const reduction = levelDiff * DELAY_CONFIG.skillDelayReduction;
  const clampedReduction = Math.min(reduction, DELAY_CONFIG.skillDelayReduction);

  return 1.0 - Math.min(reduction, DELAY_CONFIG.maxSkillReduction);
}

/**
 * Calculate total crafting delay for a recipe
 * @param {Object} options - Calculation options
 * @param {Object} options.recipe - Recipe data
 * @param {number} [options.skillLevel=1] - Character's skill level
 * @param {number} [options.quantity=1] - Number of items to craft
 * @param {Object} [options.bonuses={}] - Speed bonuses (equipment, buffs, etc.)
 * @returns {Object} Delay information
 */
function calculateCraftingDelay(options) {
  const {
    recipe = null,
    skillLevel = 1,
    quantity = 1,
    bonuses = {}
  } = options;

  // Start with base delay
  let delay = calculateBaseDelay(recipe);
  const breakdown = {
    baseDelay: delay
  };

  // Apply skill reduction
  const requiredLevel = recipe?.skillLevelRequired || 1;
  const skillReduction = calculateSkillReduction(skillLevel, requiredLevel);
  delay = Math.round(delay * skillReduction);
  breakdown.skillReduction = skillReduction;
  breakdown.afterSkill = delay;

  // Apply batch crafting multiplier
  if (quantity > 1) {
    const batchDelay = Math.round(delay * DELAY_CONFIG.batchDelayMultiplier * (quantity - 1));
    delay += batchDelay;
    breakdown.batchDelay = batchDelay;
    breakdown.afterBatch = delay;
  }

  // Apply equipment/buff bonuses
  const speedBonus = bonuses.speed || 0;
  if (speedBonus > 0) {
    const bonusReduction = 1.0 - Math.min(speedBonus, 0.5); // Cap at 50% reduction
    delay = Math.round(delay * bonusReduction);
    breakdown.speedBonus = speedBonus;
    breakdown.afterBonus = delay;
  }

  // Clamp to min/max
  delay = Math.max(DELAY_CONFIG.minDelay, Math.min(DELAY_CONFIG.maxDelay, delay));
  breakdown.finalDelay = delay;

  return {
    delayMs: delay,
    delaySeconds: Math.round(delay / TIME.SECOND * 10) / 10,
    breakdown,
    recipe: recipe ? {
      id: recipe.id,
      name: recipe.name,
      rarity: recipe.rarity
    } : null,
    quantity
  };
}

// ============================================
// Cooldown Checking
// ============================================

/**
 * Check if a character can craft (global cooldown)
 * @param {number|string} characterId - Character ID
 * @returns {Object} Check result
 */
function canCraft(characterId) {
  const state = getCooldownState(characterId);
  const now = Date.now();

  // Check global cooldown
  const globalRemaining = state.lastCraftTime + DELAY_CONFIG.globalCooldown - now;

  if (globalRemaining > 0) {
    return {
      canCraft: false,
      reason: 'global_cooldown',
      remainingMs: globalRemaining,
      remainingSeconds: Math.ceil(globalRemaining / TIME.SECOND),
      message: `You must wait ${Math.ceil(globalRemaining / TIME.SECOND)} second(s) before crafting again.`
    };
  }

  // Check rate limit
  state.craftsThisMinute = cleanRateLimitArray(state.craftsThisMinute);

  if (state.craftsThisMinute.length >= DELAY_CONFIG.maxCraftsPerMinute) {
    const oldestCraft = Math.min(...state.craftsThisMinute);
    const waitTime = oldestCraft + TIME.MINUTE - now;

    return {
      canCraft: false,
      reason: 'rate_limited',
      remainingMs: waitTime,
      remainingSeconds: Math.ceil(waitTime / TIME.SECOND),
      craftsThisMinute: state.craftsThisMinute.length,
      maxPerMinute: DELAY_CONFIG.maxCraftsPerMinute,
      message: `You've crafted too many items recently. Wait ${Math.ceil(waitTime / TIME.SECOND)} second(s).`
    };
  }

  return {
    canCraft: true,
    craftsThisMinute: state.craftsThisMinute.length,
    maxPerMinute: DELAY_CONFIG.maxCraftsPerMinute,
    craftsRemaining: DELAY_CONFIG.maxCraftsPerMinute - state.craftsThisMinute.length
  };
}

/**
 * Check if a specific recipe can be crafted
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Object} Check result
 */
function canCraftRecipe(characterId, recipeId) {
  // First check global cooldown
  const globalCheck = canCraft(characterId);
  if (!globalCheck.canCraft) {
    return globalCheck;
  }

  const state = getCooldownState(characterId);
  const now = Date.now();
  const recipeKey = String(recipeId);

  // Check recipe-specific cooldown
  const lastRecipeCraft = state.recipeCooldowns.get(recipeKey) || 0;

  // Get recipe for rarity-based cooldown
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  const cooldown = calculateBaseDelay(recipe);

  const recipeRemaining = lastRecipeCraft + cooldown - now;

  if (recipeRemaining > 0) {
    return {
      canCraft: false,
      reason: 'recipe_cooldown',
      recipeId: recipeKey,
      recipeName: recipe?.name || recipeKey,
      remainingMs: recipeRemaining,
      remainingSeconds: Math.ceil(recipeRemaining / TIME.SECOND),
      message: `You must wait ${Math.ceil(recipeRemaining / TIME.SECOND)} second(s) before crafting ${recipe?.name || 'this recipe'} again.`
    };
  }

  return {
    canCraft: true,
    recipeId: recipeKey,
    recipeName: recipe?.name || recipeKey,
    ...globalCheck
  };
}

/**
 * Check all cooldowns before crafting
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Additional options
 * @returns {Object} Comprehensive check result
 */
function checkCraftingCooldowns(characterId, recipeId, options = {}) {
  const charId = String(characterId);
  const now = Date.now();

  // Get recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      canCraft: false,
      error: 'Recipe not found',
      errorCode: 'RECIPE_NOT_FOUND'
    };
  }

  // Check global cooldown
  const globalCheck = canCraft(charId);
  if (!globalCheck.canCraft) {
    return {
      success: true,
      canCraft: false,
      cooldownType: COOLDOWN_TYPE.GLOBAL,
      ...globalCheck
    };
  }

  // Check recipe cooldown
  const recipeCheck = canCraftRecipe(charId, recipeId);
  if (!recipeCheck.canCraft) {
    return {
      success: true,
      canCraft: false,
      cooldownType: COOLDOWN_TYPE.RECIPE,
      ...recipeCheck
    };
  }

  // Calculate how long this craft will take
  const delayInfo = calculateCraftingDelay({
    recipe,
    skillLevel: options.skillLevel || 1,
    quantity: options.quantity || 1,
    bonuses: options.bonuses || {}
  });

  return {
    success: true,
    canCraft: true,
    recipe: {
      id: recipe.id,
      name: recipe.name,
      rarity: recipe.rarity
    },
    cooldownInfo: {
      craftsRemaining: globalCheck.craftsRemaining,
      maxPerMinute: globalCheck.maxPerMinute
    },
    craftingDelay: delayInfo
  };
}

// ============================================
// Cooldown Management
// ============================================

/**
 * Record a crafting action (set cooldowns)
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Additional options
 * @returns {Object} Updated cooldown state
 */
function recordCraftingAction(characterId, recipeId, options = {}) {
  const state = getCooldownState(characterId);
  const now = Date.now();
  const recipeKey = String(recipeId);

  // Get recipe for delay calculation
  const recipe = recipeDiscoveryService.getRecipe(recipeId);

  // Update last craft time (global cooldown)
  state.lastCraftTime = now;

  // Update recipe cooldown
  state.recipeCooldowns.set(recipeKey, now);

  // Update skill cooldown if applicable
  if (recipe?.skillRequired) {
    state.skillCooldowns.set(recipe.skillRequired, now);
  }

  // Add to rate limit tracking
  state.craftsThisMinute = cleanRateLimitArray(state.craftsThisMinute);
  state.craftsThisMinute.push(now);

  // Clean up old recipe cooldowns (older than max delay)
  const maxAge = DELAY_CONFIG.maxDelay * 2;
  for (const [key, timestamp] of state.recipeCooldowns.entries()) {
    if (now - timestamp > maxAge) {
      state.recipeCooldowns.delete(key);
    }
  }

  return {
    success: true,
    characterId: String(characterId),
    recipeId: recipeKey,
    craftedAt: now,
    globalCooldownEnds: now + DELAY_CONFIG.globalCooldown,
    recipeCooldownEnds: now + calculateBaseDelay(recipe),
    craftsThisMinute: state.craftsThisMinute.length,
    craftsRemaining: DELAY_CONFIG.maxCraftsPerMinute - state.craftsThisMinute.length
  };
}

/**
 * Clear cooldowns for a character
 * @param {number|string} characterId - Character ID
 * @param {Object} [options={}] - Clear options
 * @param {boolean} [options.clearGlobal=true] - Clear global cooldown
 * @param {boolean} [options.clearRecipes=true] - Clear recipe cooldowns
 * @param {boolean} [options.clearRateLimit=true] - Clear rate limit
 * @param {string} [options.recipeId] - Clear specific recipe only
 */
function clearCooldowns(characterId, options = {}) {
  const {
    clearGlobal = true,
    clearRecipes = true,
    clearRateLimit = true,
    recipeId = null
  } = options;

  const charId = String(characterId);

  if (!craftingCooldowns.has(charId)) {
    return { success: true, message: 'No cooldowns to clear' };
  }

  const state = craftingCooldowns.get(charId);

  if (clearGlobal) {
    state.lastCraftTime = 0;
  }

  if (clearRecipes) {
    if (recipeId) {
      state.recipeCooldowns.delete(String(recipeId));
    } else {
      state.recipeCooldowns.clear();
    }
  }

  if (clearRateLimit) {
    state.craftsThisMinute = [];
  }

  return {
    success: true,
    characterId: charId,
    cleared: {
      global: clearGlobal,
      recipes: clearRecipes ? (recipeId ? 'specific' : 'all') : 'none',
      rateLimit: clearRateLimit
    }
  };
}

/**
 * Get all active cooldowns for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} All cooldown information
 */
function getCooldowns(characterId) {
  const state = getCooldownState(characterId);
  const now = Date.now();

  // Global cooldown
  const globalRemaining = Math.max(0, state.lastCraftTime + DELAY_CONFIG.globalCooldown - now);

  // Recipe cooldowns
  const recipeCooldowns = {};
  for (const [recipeId, timestamp] of state.recipeCooldowns.entries()) {
    const recipe = recipeDiscoveryService.getRecipe(recipeId);
    const cooldown = calculateBaseDelay(recipe);
    const remaining = Math.max(0, timestamp + cooldown - now);

    if (remaining > 0) {
      recipeCooldowns[recipeId] = {
        recipeName: recipe?.name || recipeId,
        remainingMs: remaining,
        remainingSeconds: Math.ceil(remaining / TIME.SECOND)
      };
    }
  }

  // Rate limit info
  const cleanedCrafts = cleanRateLimitArray(state.craftsThisMinute);

  return {
    characterId: String(characterId),
    timestamp: now,
    global: {
      onCooldown: globalRemaining > 0,
      remainingMs: globalRemaining,
      remainingSeconds: Math.ceil(globalRemaining / TIME.SECOND)
    },
    recipes: recipeCooldowns,
    recipeCount: Object.keys(recipeCooldowns).length,
    rateLimit: {
      craftsThisMinute: cleanedCrafts.length,
      maxPerMinute: DELAY_CONFIG.maxCraftsPerMinute,
      remaining: DELAY_CONFIG.maxCraftsPerMinute - cleanedCrafts.length,
      isLimited: cleanedCrafts.length >= DELAY_CONFIG.maxCraftsPerMinute
    }
  };
}

// ============================================
// Batch Crafting Delay
// ============================================

/**
 * Calculate total delay for batch crafting
 * @param {string|number} recipeId - Recipe ID
 * @param {number} quantity - Number to craft
 * @param {Object} [options={}] - Additional options
 * @returns {Object} Batch delay information
 */
function calculateBatchDelay(recipeId, quantity, options = {}) {
  const recipe = recipeDiscoveryService.getRecipe(recipeId);

  if (!recipe) {
    return {
      success: false,
      error: 'Recipe not found',
      errorCode: 'RECIPE_NOT_FOUND'
    };
  }

  if (!quantity || quantity < 1) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: 'INVALID_QUANTITY'
    };
  }

  const delayInfo = calculateCraftingDelay({
    recipe,
    skillLevel: options.skillLevel || 1,
    quantity,
    bonuses: options.bonuses || {}
  });

  // Calculate per-item delay
  const perItemDelay = Math.round(delayInfo.delayMs / quantity);

  return {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    quantity,
    totalDelayMs: delayInfo.delayMs,
    totalDelaySeconds: delayInfo.delaySeconds,
    perItemDelayMs: perItemDelay,
    perItemDelaySeconds: Math.round(perItemDelay / TIME.SECOND * 10) / 10,
    breakdown: delayInfo.breakdown
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Format cooldown time for display
 * @param {number} ms - Milliseconds remaining
 * @returns {string} Formatted time string
 */
function formatCooldownTime(ms) {
  if (ms <= 0) return 'Ready';

  const seconds = Math.ceil(ms / TIME.SECOND);

  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (remainingSeconds === 0) {
    return `${minutes}m`;
  }

  return `${minutes}m ${remainingSeconds}s`;
}

/**
 * Format cooldown status for display
 * @param {Object} cooldowns - Result from getCooldowns
 * @returns {string} Formatted status string
 */
function formatCooldownStatus(cooldowns) {
  const lines = [];

  lines.push('=== Crafting Cooldowns ===');
  lines.push('');

  // Global cooldown
  if (cooldowns.global.onCooldown) {
    lines.push(`Global: ${formatCooldownTime(cooldowns.global.remainingMs)}`);
  } else {
    lines.push('Global: Ready');
  }

  // Recipe cooldowns
  if (cooldowns.recipeCount > 0) {
    lines.push('');
    lines.push('Recipe Cooldowns:');
    for (const [recipeId, data] of Object.entries(cooldowns.recipes)) {
      lines.push(`  ${data.recipeName}: ${formatCooldownTime(data.remainingMs)}`);
    }
  }

  // Rate limit
  lines.push('');
  lines.push(`Crafts: ${cooldowns.rateLimit.craftsThisMinute}/${cooldowns.rateLimit.maxPerMinute} this minute`);

  if (cooldowns.rateLimit.isLimited) {
    lines.push('  (Rate limited - wait for cooldown)');
  }

  return lines.join('\n');
}

/**
 * Format craft check result for display
 * @param {Object} checkResult - Result from checkCraftingCooldowns
 * @returns {string} Formatted message
 */
function formatCraftCheck(checkResult) {
  if (!checkResult.success) {
    return checkResult.error || 'Error checking cooldowns';
  }

  if (!checkResult.canCraft) {
    return checkResult.message || 'Cannot craft at this time';
  }

  const lines = [];
  lines.push(`Ready to craft: ${checkResult.recipe.name}`);

  if (checkResult.craftingDelay) {
    const delay = checkResult.craftingDelay;
    if (delay.delaySeconds > 1) {
      lines.push(`Crafting time: ${delay.delaySeconds}s`);
    }
  }

  lines.push(`Crafts remaining: ${checkResult.cooldownInfo.craftsRemaining}`);

  return lines.join('\n');
}

// ============================================
// Configuration Functions
// ============================================

/**
 * Get current delay configuration
 * @returns {Object} Configuration copy
 */
function getDelayConfig() {
  return { ...DELAY_CONFIG };
}

/**
 * Update delay configuration (for admin/testing)
 * @param {Object} updates - Configuration updates
 * @returns {Object} Updated configuration
 */
function updateDelayConfig(updates) {
  if (!updates || typeof updates !== 'object') {
    return { success: false, error: 'Invalid updates' };
  }

  const allowedKeys = [
    'globalCooldown',
    'sameRecipeCooldown',
    'maxCraftsPerMinute',
    'skillDelayReduction',
    'maxSkillReduction',
    'batchDelayMultiplier',
    'minDelay',
    'maxDelay'
  ];

  const applied = {};

  for (const key of allowedKeys) {
    if (key in updates && typeof updates[key] === 'number') {
      DELAY_CONFIG[key] = updates[key];
      applied[key] = updates[key];
    }
  }

  // Handle rarity multipliers separately
  if (updates.rarityMultipliers && typeof updates.rarityMultipliers === 'object') {
    for (const [rarity, mult] of Object.entries(updates.rarityMultipliers)) {
      if (typeof mult === 'number' && mult > 0) {
        DELAY_CONFIG.rarityMultipliers[rarity] = mult;
        applied[`rarityMultipliers.${rarity}`] = mult;
      }
    }
  }

  return {
    success: true,
    applied,
    config: getDelayConfig()
  };
}

/**
 * Reset delay configuration to defaults
 * @returns {Object} Reset configuration
 */
function resetDelayConfig() {
  DELAY_CONFIG.globalCooldown = 2 * TIME.SECOND;
  DELAY_CONFIG.sameRecipeCooldown = 5 * TIME.SECOND;
  DELAY_CONFIG.maxCraftsPerMinute = 20;
  DELAY_CONFIG.skillDelayReduction = 0.02;
  DELAY_CONFIG.maxSkillReduction = 0.50;
  DELAY_CONFIG.batchDelayMultiplier = 0.5;
  DELAY_CONFIG.minDelay = 1 * TIME.SECOND;
  DELAY_CONFIG.maxDelay = 30 * TIME.SECOND;

  DELAY_CONFIG.rarityMultipliers = {
    common: 1.0,
    uncommon: 1.25,
    rare: 1.5,
    epic: 2.0,
    legendary: 3.0
  };

  return {
    success: true,
    config: getDelayConfig()
  };
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  TIME,
  DELAY_CONFIG,
  COOLDOWN_TYPE,

  // Delay calculation
  calculateBaseDelay,
  calculateSkillReduction,
  calculateCraftingDelay,
  calculateBatchDelay,

  // Cooldown checking
  canCraft,
  canCraftRecipe,
  checkCraftingCooldowns,

  // Cooldown management
  recordCraftingAction,
  clearCooldowns,
  getCooldowns,
  getCooldownState,

  // Formatting
  formatCooldownTime,
  formatCooldownStatus,
  formatCraftCheck,

  // Configuration
  getDelayConfig,
  updateDelayConfig,
  resetDelayConfig
};
