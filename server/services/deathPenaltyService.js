/**
 * Death Penalty Service
 * Handles penalties applied on character death including:
 * - Experience loss
 * - Currency loss
 * - Item loss (toggleable)
 * All penalties are configurable and can be enabled/disabled individually
 */

const db = require('../database');

/**
 * Penalty result codes
 */
const PENALTY_RESULT_CODES = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  CHARACTER_NOT_DEAD: 'character_not_dead',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  NO_PENALTY_APPLIED: 'no_penalty_applied',
  DATABASE_ERROR: 'database_error',
  PENALTIES_DISABLED: 'penalties_disabled'
};

/**
 * Penalty types
 */
const PENALTY_TYPES = {
  EXPERIENCE_LOSS: 'experience_loss',
  CURRENCY_LOSS: 'currency_loss',
  ITEM_LOSS: 'item_loss'
};

/**
 * Default penalty configuration
 * All values can be overridden at runtime
 */
const DEFAULT_PENALTY_CONFIG = {
  // Master toggle for all death penalties
  enabled: true,

  // Experience loss settings
  experienceLoss: {
    enabled: true,
    percentLoss: 5,        // Lose 5% of current experience
    minLevel: 2,           // No XP loss at level 1
    maxLoss: 1000,         // Maximum XP that can be lost
    canLoseLevel: false    // Cannot lose a level from XP loss
  },

  // Currency loss settings
  currencyLoss: {
    enabled: true,
    percentLoss: 10,       // Lose 10% of carried copper
    minLevel: 1,           // Currency loss at any level
    maxLoss: 10000         // Maximum copper that can be lost
  },

  // Item loss settings (future feature - disabled by default)
  itemLoss: {
    enabled: false,        // DISABLED by default (future feature)
    maxItems: 1,           // Maximum items that can be lost
    dropEquipped: false,   // Equipped items are safe
    dropRareItems: false,  // Rare+ items are safe
    excludeQuestItems: true // Quest items cannot be dropped
  },

  // Safe zone protection
  safeZoneProtection: {
    enabled: true,         // No penalties if death occurs in safe zone
    reducedPenalties: true // 50% reduced penalties in protected areas
  },

  // Level scaling
  levelScaling: {
    enabled: true,
    // Penalty multiplier per level bracket
    brackets: [
      { minLevel: 1, maxLevel: 10, multiplier: 0.5 },   // 50% penalty at low levels
      { minLevel: 11, maxLevel: 25, multiplier: 1.0 },  // Full penalty mid levels
      { minLevel: 26, maxLevel: 50, multiplier: 1.25 }, // 125% penalty high levels
      { minLevel: 51, maxLevel: 999, multiplier: 1.5 }  // 150% penalty end game
    ]
  }
};

/**
 * Current active penalty configuration
 * Starts with defaults, can be modified at runtime
 */
let currentConfig = JSON.parse(JSON.stringify(DEFAULT_PENALTY_CONFIG));

/**
 * Get the current penalty configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return JSON.parse(JSON.stringify(currentConfig));
}

/**
 * Update penalty configuration
 * @param {Object} newConfig - Partial or full configuration to merge
 * @returns {Object} Updated configuration
 */
function updateConfig(newConfig) {
  currentConfig = deepMerge(currentConfig, newConfig);
  return getConfig();
}

/**
 * Reset configuration to defaults
 * @returns {Object} Default configuration
 */
function resetConfig() {
  currentConfig = JSON.parse(JSON.stringify(DEFAULT_PENALTY_CONFIG));
  return getConfig();
}

/**
 * Deep merge utility for configuration objects
 * @param {Object} target - Target object
 * @param {Object} source - Source object to merge
 * @returns {Object} Merged object
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (source[key] !== null && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Get level-based penalty multiplier
 * @param {number} level - Character level
 * @returns {number} Penalty multiplier
 */
function getLevelMultiplier(level) {
  if (!currentConfig.levelScaling.enabled) {
    return 1.0;
  }

  for (const bracket of currentConfig.levelScaling.brackets) {
    if (level >= bracket.minLevel && level <= bracket.maxLevel) {
      return bracket.multiplier;
    }
  }
  return 1.0;
}

/**
 * Check if penalties should be reduced (e.g., in protected areas)
 * @param {Object} options - Options including location data
 * @returns {number} Reduction multiplier (0.5 = 50% reduction)
 */
function getPenaltyReduction(options = {}) {
  if (!currentConfig.safeZoneProtection.enabled) {
    return 1.0;
  }

  // Full protection in safe zones
  if (options.isSafeZone) {
    return 0.0;
  }

  // Reduced penalties in protected areas
  if (options.isProtectedArea && currentConfig.safeZoneProtection.reducedPenalties) {
    return 0.5;
  }

  return 1.0;
}

/**
 * Calculate experience loss penalty
 * @param {Object} character - Character data (level, exp)
 * @param {Object} options - Options for calculation
 * @returns {Object} Experience penalty result
 */
function calculateExperienceLoss(character, options = {}) {
  const config = currentConfig.experienceLoss;

  if (!config.enabled) {
    return {
      applied: false,
      reason: 'Experience loss is disabled',
      experienceLost: 0
    };
  }

  if (character.level < config.minLevel) {
    return {
      applied: false,
      reason: `Character level (${character.level}) is below minimum level (${config.minLevel})`,
      experienceLost: 0
    };
  }

  const penaltyReduction = getPenaltyReduction(options);
  if (penaltyReduction === 0) {
    return {
      applied: false,
      reason: 'Character died in safe zone',
      experienceLost: 0
    };
  }

  const levelMultiplier = getLevelMultiplier(character.level);
  const baseExp = character.exp || 0;

  // Calculate experience loss
  let experienceLost = Math.floor(baseExp * (config.percentLoss / 100));

  // Apply multipliers
  experienceLost = Math.floor(experienceLost * levelMultiplier * penaltyReduction);

  // Apply maximum cap
  experienceLost = Math.min(experienceLost, config.maxLoss);

  // Prevent losing a level if configured
  if (!config.canLoseLevel && experienceLost > baseExp) {
    experienceLost = baseExp;
  }

  return {
    applied: experienceLost > 0,
    experienceLost,
    percentLoss: config.percentLoss,
    levelMultiplier,
    penaltyReduction,
    experienceBefore: baseExp,
    experienceAfter: baseExp - experienceLost,
    reason: experienceLost > 0 ? 'Experience loss applied' : 'No experience to lose'
  };
}

/**
 * Calculate currency loss penalty
 * @param {number} currentCopper - Current copper amount
 * @param {number} level - Character level
 * @param {Object} options - Options for calculation
 * @returns {Object} Currency penalty result
 */
function calculateCurrencyLoss(currentCopper, level, options = {}) {
  const config = currentConfig.currencyLoss;

  if (!config.enabled) {
    return {
      applied: false,
      reason: 'Currency loss is disabled',
      copperLost: 0
    };
  }

  if (level < config.minLevel) {
    return {
      applied: false,
      reason: `Character level (${level}) is below minimum level (${config.minLevel})`,
      copperLost: 0
    };
  }

  const penaltyReduction = getPenaltyReduction(options);
  if (penaltyReduction === 0) {
    return {
      applied: false,
      reason: 'Character died in safe zone',
      copperLost: 0
    };
  }

  const levelMultiplier = getLevelMultiplier(level);

  // Calculate copper loss
  let copperLost = Math.floor(currentCopper * (config.percentLoss / 100));

  // Apply multipliers
  copperLost = Math.floor(copperLost * levelMultiplier * penaltyReduction);

  // Apply maximum cap
  copperLost = Math.min(copperLost, config.maxLoss);

  // Can't lose more than you have
  copperLost = Math.min(copperLost, currentCopper);

  return {
    applied: copperLost > 0,
    copperLost,
    percentLoss: config.percentLoss,
    levelMultiplier,
    penaltyReduction,
    copperBefore: currentCopper,
    copperAfter: currentCopper - copperLost,
    reason: copperLost > 0 ? 'Currency loss applied' : 'No currency to lose'
  };
}

/**
 * Calculate item loss penalty (for future use)
 * @param {Array} inventory - Character inventory items
 * @param {Object} options - Options for calculation
 * @returns {Object} Item loss penalty result
 */
function calculateItemLoss(inventory, options = {}) {
  const config = currentConfig.itemLoss;

  if (!config.enabled) {
    return {
      applied: false,
      reason: 'Item loss is disabled (future feature)',
      itemsLost: [],
      itemCount: 0
    };
  }

  const penaltyReduction = getPenaltyReduction(options);
  if (penaltyReduction === 0) {
    return {
      applied: false,
      reason: 'Character died in safe zone',
      itemsLost: [],
      itemCount: 0
    };
  }

  // Filter eligible items for dropping
  const eligibleItems = (inventory || []).filter(item => {
    // Skip equipped items if configured
    if (!config.dropEquipped && item.equipped) {
      return false;
    }

    // Skip rare+ items if configured
    if (!config.dropRareItems && item.rarity && item.rarity !== 'common') {
      return false;
    }

    // Skip quest items if configured
    if (config.excludeQuestItems && item.isQuestItem) {
      return false;
    }

    return true;
  });

  if (eligibleItems.length === 0) {
    return {
      applied: false,
      reason: 'No eligible items to drop',
      itemsLost: [],
      itemCount: 0
    };
  }

  // Randomly select items to drop (up to maxItems)
  const shuffled = [...eligibleItems].sort(() => Math.random() - 0.5);
  const itemsToLose = shuffled.slice(0, config.maxItems);

  return {
    applied: itemsToLose.length > 0,
    itemsLost: itemsToLose.map(item => ({
      inventoryId: item.inventoryId || item.id,
      itemId: item.itemId || item.item_id,
      name: item.name,
      quantity: 1  // Drop 1 of each item type
    })),
    itemCount: itemsToLose.length,
    reason: `${itemsToLose.length} item(s) selected for loss`
  };
}

/**
 * Get character data for penalty calculation
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacterForPenalty(characterId) {
  try {
    const character = await db.queryOne(
      `SELECT id, user_id, name, level, exp, copper
       FROM characters WHERE id = ?`,
      [characterId]
    );
    return character;
  } catch (error) {
    console.error('[DeathPenalty] Failed to get character:', error);
    return null;
  }
}

/**
 * Get character inventory for item loss calculation
 * @param {number} characterId - Character ID
 * @returns {Promise<Array>} Inventory items
 */
async function getCharacterInventory(characterId) {
  try {
    const items = await db.query(
      `SELECT inv.id as inventoryId, inv.item_id as itemId, inv.quantity,
              inv.equipped, i.name, i.type, i.rarity
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.character_id = ?`,
      [characterId]
    );
    return items || [];
  } catch (error) {
    console.error('[DeathPenalty] Failed to get inventory:', error);
    return [];
  }
}

/**
 * Apply experience loss to character in database
 * @param {number} characterId - Character ID
 * @param {number} experienceLost - Amount of experience to remove
 * @returns {Promise<Object>} Update result
 */
async function applyExperienceLoss(characterId, experienceLost) {
  if (experienceLost <= 0) {
    return { success: true, applied: false };
  }

  try {
    await db.query(
      `UPDATE characters SET exp = GREATEST(0, exp - ?) WHERE id = ?`,
      [experienceLost, characterId]
    );
    return { success: true, applied: true, amount: experienceLost };
  } catch (error) {
    console.error('[DeathPenalty] Failed to apply XP loss:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Apply currency loss to character in database
 * @param {number} characterId - Character ID
 * @param {number} copperLost - Amount of copper to remove
 * @returns {Promise<Object>} Update result
 */
async function applyCurrencyLoss(characterId, copperLost) {
  if (copperLost <= 0) {
    return { success: true, applied: false };
  }

  try {
    await db.query(
      `UPDATE characters SET copper = GREATEST(0, copper - ?) WHERE id = ?`,
      [copperLost, characterId]
    );
    return { success: true, applied: true, amount: copperLost };
  } catch (error) {
    console.error('[DeathPenalty] Failed to apply currency loss:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Apply item loss to character inventory (future feature)
 * @param {number} characterId - Character ID
 * @param {Array} itemsLost - Items to remove
 * @returns {Promise<Object>} Update result
 */
async function applyItemLoss(characterId, itemsLost) {
  if (!itemsLost || itemsLost.length === 0) {
    return { success: true, applied: false };
  }

  try {
    // Remove items from inventory
    for (const item of itemsLost) {
      await db.query(
        `UPDATE inventory
         SET quantity = quantity - ?
         WHERE character_id = ? AND id = ?`,
        [item.quantity, characterId, item.inventoryId]
      );

      // Remove inventory entry if quantity reaches 0
      await db.query(
        `DELETE FROM inventory
         WHERE character_id = ? AND id = ? AND quantity <= 0`,
        [characterId, item.inventoryId]
      );
    }

    return { success: true, applied: true, itemCount: itemsLost.length };
  } catch (error) {
    console.error('[DeathPenalty] Failed to apply item loss:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Apply all death penalties to a character
 * Main entry point for the death penalty system
 * @param {number} characterId - Character ID
 * @param {Object} options - Options for penalty calculation
 * @param {boolean} options.isSafeZone - Death occurred in safe zone
 * @param {boolean} options.isProtectedArea - Death occurred in protected area
 * @param {boolean} options.skipDatabase - Skip database updates (for preview)
 * @returns {Promise<Object>} Penalty application result
 */
async function applyDeathPenalties(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PENALTY_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Check if penalties are globally enabled
  if (!currentConfig.enabled) {
    return {
      success: true,
      resultCode: PENALTY_RESULT_CODES.PENALTIES_DISABLED,
      message: 'Death penalties are globally disabled',
      penalties: {
        experienceLoss: { applied: false, reason: 'Penalties disabled' },
        currencyLoss: { applied: false, reason: 'Penalties disabled' },
        itemLoss: { applied: false, reason: 'Penalties disabled' }
      }
    };
  }

  // Get character data
  const character = await getCharacterForPenalty(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: PENALTY_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Calculate all penalties
  const experiencePenalty = calculateExperienceLoss(character, options);
  const currencyPenalty = calculateCurrencyLoss(character.copper || 0, character.level, options);

  // Get inventory for item loss (only if item loss is enabled)
  let itemPenalty = { applied: false, itemsLost: [], reason: 'Item loss is disabled' };
  if (currentConfig.itemLoss.enabled) {
    const inventory = await getCharacterInventory(characterId);
    itemPenalty = calculateItemLoss(inventory, options);
  }

  // Skip database updates if preview mode
  if (options.skipDatabase) {
    return {
      success: true,
      preview: true,
      resultCode: PENALTY_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      characterLevel: character.level,
      penalties: {
        experienceLoss: experiencePenalty,
        currencyLoss: currencyPenalty,
        itemLoss: itemPenalty
      },
      totalPenalties: {
        experienceLost: experiencePenalty.experienceLost || 0,
        copperLost: currencyPenalty.copperLost || 0,
        itemsLost: itemPenalty.itemCount || 0
      },
      message: formatPenaltySummary(experiencePenalty, currencyPenalty, itemPenalty)
    };
  }

  // Apply penalties to database
  const xpResult = await applyExperienceLoss(characterId, experiencePenalty.experienceLost || 0);
  const currencyResult = await applyCurrencyLoss(characterId, currencyPenalty.copperLost || 0);
  const itemResult = await applyItemLoss(characterId, itemPenalty.itemsLost || []);

  // Check for any database errors
  if (!xpResult.success || !currencyResult.success || !itemResult.success) {
    return {
      success: false,
      error: 'Failed to apply some penalties',
      errorCode: PENALTY_RESULT_CODES.DATABASE_ERROR,
      details: {
        experienceLoss: xpResult,
        currencyLoss: currencyResult,
        itemLoss: itemResult
      }
    };
  }

  // Check if any penalties were actually applied
  const anyPenaltyApplied = xpResult.applied || currencyResult.applied || itemResult.applied;

  return {
    success: true,
    resultCode: anyPenaltyApplied ? PENALTY_RESULT_CODES.SUCCESS : PENALTY_RESULT_CODES.NO_PENALTY_APPLIED,
    characterId,
    characterName: character.name,
    characterLevel: character.level,
    penalties: {
      experienceLoss: experiencePenalty,
      currencyLoss: currencyPenalty,
      itemLoss: itemPenalty
    },
    applied: {
      experienceLoss: xpResult.applied,
      currencyLoss: currencyResult.applied,
      itemLoss: itemResult.applied
    },
    totalPenalties: {
      experienceLost: experiencePenalty.experienceLost || 0,
      copperLost: currencyPenalty.copperLost || 0,
      itemsLost: itemPenalty.itemCount || 0
    },
    message: formatPenaltySummary(experiencePenalty, currencyPenalty, itemPenalty)
  };
}

/**
 * Get a preview of penalties without applying them
 * @param {number} characterId - Character ID
 * @param {Object} options - Options for calculation
 * @returns {Promise<Object>} Preview result
 */
async function previewDeathPenalties(characterId, options = {}) {
  return applyDeathPenalties(characterId, { ...options, skipDatabase: true });
}

/**
 * Format penalty summary for display
 * @param {Object} expPenalty - Experience penalty
 * @param {Object} currencyPenalty - Currency penalty
 * @param {Object} itemPenalty - Item penalty
 * @returns {string} Formatted summary
 */
function formatPenaltySummary(expPenalty, currencyPenalty, itemPenalty) {
  const lines = [];

  if (expPenalty.applied) {
    lines.push(`Experience lost: ${expPenalty.experienceLost} XP`);
  }

  if (currencyPenalty.applied) {
    lines.push(`Currency lost: ${currencyPenalty.copperLost} copper`);
  }

  if (itemPenalty.applied) {
    lines.push(`Items lost: ${itemPenalty.itemCount}`);
    for (const item of itemPenalty.itemsLost) {
      lines.push(`  - ${item.name}`);
    }
  }

  if (lines.length === 0) {
    return 'No death penalties applied.';
  }

  return lines.join('\n');
}

/**
 * Format penalty display for death screen
 * @param {Object} penaltyResult - Result from applyDeathPenalties
 * @returns {string} Formatted display
 */
function formatPenaltyDisplay(penaltyResult) {
  if (!penaltyResult || !penaltyResult.success) {
    return '';
  }

  if (penaltyResult.resultCode === PENALTY_RESULT_CODES.PENALTIES_DISABLED ||
      penaltyResult.resultCode === PENALTY_RESULT_CODES.NO_PENALTY_APPLIED) {
    return '';
  }

  const lines = [];
  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║           DEATH PENALTIES              ║`);
  lines.push(`╠════════════════════════════════════════╣`);

  const penalties = penaltyResult.penalties;

  if (penalties.experienceLoss.applied) {
    const exp = penalties.experienceLoss;
    lines.push(`║  Experience: -${String(exp.experienceLost).padEnd(22)} ║`);
  }

  if (penalties.currencyLoss.applied) {
    const curr = penalties.currencyLoss;
    lines.push(`║  Currency: -${String(curr.copperLost).padEnd(24)} copper ║`.substring(0, 42) + '║');
  }

  if (penalties.itemLoss.applied) {
    lines.push(`║  Items Lost: ${String(penalties.itemLoss.itemCount).padEnd(24)} ║`);
  }

  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Toggle item loss feature on/off
 * @param {boolean} enabled - Enable or disable item loss
 * @returns {Object} Updated item loss configuration
 */
function toggleItemLoss(enabled) {
  currentConfig.itemLoss.enabled = Boolean(enabled);
  return {
    enabled: currentConfig.itemLoss.enabled,
    config: currentConfig.itemLoss
  };
}

/**
 * Check if item loss is enabled
 * @returns {boolean} Item loss enabled status
 */
function isItemLossEnabled() {
  return currentConfig.enabled && currentConfig.itemLoss.enabled;
}

/**
 * Toggle all penalties on/off
 * @param {boolean} enabled - Enable or disable all penalties
 * @returns {Object} Updated configuration
 */
function toggleAllPenalties(enabled) {
  currentConfig.enabled = Boolean(enabled);
  return getConfig();
}

/**
 * Check if penalties are enabled
 * @returns {boolean} Penalties enabled status
 */
function arePenaltiesEnabled() {
  return currentConfig.enabled;
}

/**
 * Get penalty statistics (for admin/debugging)
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    penaltiesEnabled: currentConfig.enabled,
    experienceLossEnabled: currentConfig.experienceLoss.enabled,
    currencyLossEnabled: currentConfig.currencyLoss.enabled,
    itemLossEnabled: currentConfig.itemLoss.enabled,
    config: getConfig()
  };
}

/**
 * Reset service state (for testing)
 */
function reset() {
  resetConfig();
}

module.exports = {
  // Constants
  PENALTY_RESULT_CODES,
  PENALTY_TYPES,
  DEFAULT_PENALTY_CONFIG,

  // Configuration
  getConfig,
  updateConfig,
  resetConfig,

  // Calculation functions
  calculateExperienceLoss,
  calculateCurrencyLoss,
  calculateItemLoss,
  getLevelMultiplier,
  getPenaltyReduction,

  // Core functions
  applyDeathPenalties,
  previewDeathPenalties,

  // Toggle functions
  toggleItemLoss,
  isItemLossEnabled,
  toggleAllPenalties,
  arePenaltiesEnabled,

  // Formatting
  formatPenaltySummary,
  formatPenaltyDisplay,

  // Utilities
  getStats,
  reset
};
