/**
 * Currency Loot Service
 * Handles awarding currency drops to players when they defeat NPCs in combat
 * Integrates loot drop generation with currency transaction processing
 */

const lootDropService = require('./lootDropService');
const currencyTransactionService = require('./currencyTransactionService');
const currencyService = require('./currencyService');
const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');

// ============================================
// Constants
// ============================================

const CURRENCY_LOOT_RESULT_CODES = {
  SUCCESS: 'success',
  NO_DROP: 'no_drop',
  NPC_NOT_FOUND: 'npc_not_found',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_NPC: 'invalid_npc',
  TRANSACTION_FAILED: 'transaction_failed',
  ALREADY_AWARDED: 'already_awarded',
  NOT_VICTORY: 'not_victory'
};

/**
 * Track which combats have already awarded currency loot
 * Prevents double-awarding on rapid calls
 * @type {Set<string>}
 */
const awardedCombats = new Set();

// Default currency loot config for NPCs without explicit config
const DEFAULT_CURRENCY_CONFIG = {
  minCopper: 1,
  maxCopper: 5,
  dropChance: 60
};

// NPC level scaling factor for currency drops
const LEVEL_SCALING = {
  copperPerLevel: 3,        // min copper = level * copperPerLevel * typeMult
  maxCopperPerLevel: 10,    // max copper = level * maxCopperPerLevel * typeMult
  dropChanceBase: 60,       // base drop chance (not all enemies guaranteed to drop)
  dropChancePerLevel: 0.5,  // +0.5% per level, slower ramp than before
  maxDropChance: 90         // always some uncertainty; never guaranteed
};

// Multipliers by NPC type — beasts rarely carry coin, bosses always do
const NPC_TYPE_MODIFIERS = {
  beast:    { copperMultiplier: 0.5,  dropChanceBonus: -15 },
  humanoid: { copperMultiplier: 1.0,  dropChanceBonus: 0   },
  undead:   { copperMultiplier: 0.75, dropChanceBonus: -5  },
  boss:     { copperMultiplier: 5.0,  dropChanceBonus: 20  }
};

// ============================================
// Currency Loot Generation
// ============================================

/**
 * Generate a level-scaled currency config for an NPC
 * Used when NPC has no explicit currency loot config
 * @param {number} npcLevel - NPC level
 * @param {string} [npcType] - NPC type: 'beast', 'humanoid', 'undead', 'boss' (defaults to 'humanoid')
 * @returns {Object} Currency config { minCopper, maxCopper, dropChance }
 */
function generateLevelScaledConfig(npcLevel, npcType) {
  const level = Math.max(1, npcLevel || 1);
  const typeModifier = NPC_TYPE_MODIFIERS[npcType] || NPC_TYPE_MODIFIERS.humanoid;

  const minCopper = Math.max(1, Math.round(level * LEVEL_SCALING.copperPerLevel * typeModifier.copperMultiplier));
  const maxCopper = Math.max(minCopper, Math.round(level * LEVEL_SCALING.maxCopperPerLevel * typeModifier.copperMultiplier));
  const dropChance = Math.min(
    LEVEL_SCALING.maxDropChance,
    Math.max(0, LEVEL_SCALING.dropChanceBase + typeModifier.dropChanceBonus + (level * LEVEL_SCALING.dropChancePerLevel))
  );

  return { minCopper, maxCopper, dropChance };
}

/**
 * Generate currency loot for a defeated NPC
 * @param {number} npcId - Defeated NPC ID
 * @param {Object} options - Generation options
 * @param {Object} [options.modifiers] - Drop rate modifiers (luck, bonus)
 * @param {Object} [options.npcData] - Pre-loaded NPC data (for testing/performance)
 * @param {number} [options.npcLevel] - NPC level for scaling (if no config found)
 * @returns {Promise<Object>} Currency loot result
 */
async function generateCurrencyLoot(npcId, options = {}) {
  if (!npcId || (typeof npcId !== 'number' && typeof npcId !== 'string') || npcId <= 0) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: CURRENCY_LOOT_RESULT_CODES.INVALID_NPC,
      amount: 0
    };
  }

  const npcIdNum = typeof npcId === 'string' ? parseInt(npcId, 10) : npcId;
  const modifiers = options.modifiers || {};

  // Try to get NPC loot config
  let currencyConfig = null;
  let npcName = options.npcData?.name || 'Unknown';

  if (options.npcData && options.npcData.currencyConfig) {
    // Use pre-loaded config
    currencyConfig = options.npcData.currencyConfig;
    npcName = options.npcData.name || npcName;
  } else {
    // Try to load from loot drop service
    try {
      const lootConfig = await lootDropService.getNpcLootConfig(npcIdNum);
      if (lootConfig && lootConfig.npcName) {
        npcName = lootConfig.npcName;
      }
      if (lootConfig && lootConfig.currency) {
        currencyConfig = lootConfig.currency;
      }
    } catch (e) {
      // If DB lookup fails, fall through to level-based scaling
    }
  }

  // Fall back to level-scaled config if no explicit config
  if (!currencyConfig) {
    const npcLevel = options.npcLevel || options.npcData?.level || 1;
    const npcType = options.npcType || options.npcData?.enemy_type;
    currencyConfig = generateLevelScaledConfig(npcLevel, npcType);
  }

  // Generate the currency drop
  const copperAmount = lootDropService.generateCurrencyDrop(currencyConfig, modifiers);

  if (copperAmount <= 0) {
    return {
      success: true,
      npcId: npcIdNum,
      npcName,
      amount: 0,
      resultCode: CURRENCY_LOOT_RESULT_CODES.NO_DROP,
      message: 'No currency dropped.'
    };
  }

  return {
    success: true,
    npcId: npcIdNum,
    npcName,
    amount: copperAmount,
    resultCode: CURRENCY_LOOT_RESULT_CODES.SUCCESS,
    formatted: currencyService.formatCurrency(copperAmount).formatted,
    message: `${npcName} dropped ${currencyService.formatCurrency(copperAmount).formatted}.`
  };
}

/**
 * Award currency loot to a character from a defeated NPC
 * @param {number} characterId - Character to receive currency
 * @param {number} npcId - Defeated NPC ID
 * @param {Object} options - Award options
 * @param {string} [options.combatId] - Combat ID (for dedup tracking)
 * @param {Object} [options.modifiers] - Drop rate modifiers
 * @param {Object} [options.npcData] - Pre-loaded NPC data
 * @param {number} [options.npcLevel] - NPC level for scaling
 * @param {Object} [options.db] - Database connection (dependency injection)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Promise<Object>} Award result
 */
async function awardCurrencyLoot(characterId, npcId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: CURRENCY_LOOT_RESULT_CODES.INVALID_CHARACTER,
      amount: 0
    };
  }

  // Check for duplicate award
  const combatKey = options.combatId || `currency_${characterId}_${npcId}_${Date.now()}`;
  if (options.combatId && awardedCombats.has(combatKey)) {
    return {
      success: false,
      error: 'Currency loot already awarded for this combat',
      errorCode: CURRENCY_LOOT_RESULT_CODES.ALREADY_AWARDED,
      amount: 0
    };
  }

  // Generate currency loot
  const lootResult = await generateCurrencyLoot(npcId, {
    modifiers: options.modifiers,
    npcData: options.npcData,
    npcLevel: options.npcLevel
  });

  if (!lootResult.success) {
    return lootResult;
  }

  // If no currency dropped, return success with 0
  if (lootResult.amount === 0) {
    // Still mark as awarded to prevent re-rolling
    if (options.combatId) {
      awardedCombats.add(combatKey);
    }
    return {
      success: true,
      characterId,
      npcId: lootResult.npcId,
      npcName: lootResult.npcName,
      amount: 0,
      resultCode: CURRENCY_LOOT_RESULT_CODES.NO_DROP,
      message: 'No currency dropped.'
    };
  }

  // Add currency to character
  const transactionOptions = {
    reason: `npc_loot:${lootResult.npcName}`
  };
  if (options.db) {
    transactionOptions.db = options.db;
  }
  if ('characterData' in options) {
    transactionOptions.characterData = options.characterData;
  }

  const transactionResult = await currencyTransactionService.addCurrency(
    characterId,
    lootResult.amount,
    transactionOptions
  );

  if (!transactionResult.success) {
    return {
      success: false,
      error: transactionResult.error || 'Failed to award currency',
      errorCode: CURRENCY_LOOT_RESULT_CODES.TRANSACTION_FAILED,
      amount: lootResult.amount,
      npcName: lootResult.npcName
    };
  }

  // Mark as awarded
  if (options.combatId) {
    awardedCombats.add(combatKey);
  }

  // Clean up old entries (keep last 1000)
  if (awardedCombats.size > 1000) {
    const entries = Array.from(awardedCombats);
    for (let i = 0; i < 500; i++) {
      awardedCombats.delete(entries[i]);
    }
  }

  return {
    success: true,
    characterId,
    npcId: lootResult.npcId,
    npcName: lootResult.npcName,
    amount: lootResult.amount,
    resultCode: CURRENCY_LOOT_RESULT_CODES.SUCCESS,
    formatted: lootResult.formatted,
    previousBalance: transactionResult.previousBalance,
    newBalance: transactionResult.newBalance,
    formattedNewBalance: transactionResult.formattedNewBalance,
    message: `You looted ${lootResult.formatted} from ${lootResult.npcName}. Balance: ${transactionResult.formattedNewBalance}`
  };
}

// ============================================
// Combat Event Integration
// ============================================

/**
 * Handle combat ended event - award currency loot on victory
 * @param {Object} data - Combat ended event data
 * @returns {Promise<Object|null>} Award result or null
 */
async function handleCombatEnded(data) {
  const { combatId, characterId, npcId, reason, result } = data;

  // Only process player victories
  if (reason !== combatStateManager.END_REASONS.PLAYER_VICTORY) {
    return null;
  }

  // Extract NPC data from combat result
  const npcData = result?.combat?.npc || {};
  const npcLevel = npcData.level || npcData.npcLevel || 1;

  try {
    return await awardCurrencyLoot(characterId, npcId, {
      combatId,
      npcData: {
        name: npcData.npcName || npcData.name || 'Unknown',
        level: npcLevel,
        currencyConfig: null // Let it look up or fall back to level-scaling
      },
      npcLevel
    });
  } catch (error) {
    console.error('[CurrencyLoot] Error awarding currency on combat end:', error);
    return {
      success: false,
      error: error.message || 'Error awarding currency loot',
      errorCode: CURRENCY_LOOT_RESULT_CODES.TRANSACTION_FAILED,
      amount: 0
    };
  }
}

/**
 * Register event listeners for automatic currency loot on combat victory
 * Call this during server initialization
 */
function registerCombatEventListeners() {
  combatInitiationService.on(combatInitiationService.COMBAT_EVENTS.COMBAT_ENDED, handleCombatEnded);
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format currency loot result for display
 * @param {Object} result - Award result from awardCurrencyLoot
 * @returns {string} Formatted display string
 */
function formatCurrencyLoot(result) {
  if (!result) {
    return '';
  }

  if (!result.success && result.errorCode !== CURRENCY_LOOT_RESULT_CODES.NO_DROP) {
    return '';
  }

  if (result.amount === 0) {
    return '';
  }

  return `You looted ${result.formatted} from ${result.npcName}.`;
}

/**
 * Format currency loot for combat summary
 * @param {Object} result - Award result
 * @returns {string} Compact formatted string
 */
function formatCurrencyLootCompact(result) {
  if (!result || result.amount === 0) {
    return '';
  }

  return `Loot: ${result.formatted}`;
}

// ============================================
// Configuration & State Management
// ============================================

/**
 * Get current level scaling configuration
 * @returns {Object} Configuration copy
 */
function getLevelScaling() {
  return { ...LEVEL_SCALING };
}

/**
 * Update level scaling configuration
 * @param {Object} newConfig - New configuration values
 */
function setLevelScaling(newConfig) {
  Object.assign(LEVEL_SCALING, newConfig);
}

/**
 * Get default currency config
 * @returns {Object} Default config copy
 */
function getDefaultConfig() {
  return { ...DEFAULT_CURRENCY_CONFIG };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  awardedCombats.clear();
  Object.assign(LEVEL_SCALING, {
    copperPerLevel: 3,
    maxCopperPerLevel: 10,
    dropChanceBase: 60,
    dropChancePerLevel: 0.5,
    maxDropChance: 90
  });
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  CURRENCY_LOOT_RESULT_CODES,
  DEFAULT_CURRENCY_CONFIG,
  LEVEL_SCALING,
  NPC_TYPE_MODIFIERS,

  // Core functions
  generateLevelScaledConfig,
  generateCurrencyLoot,
  awardCurrencyLoot,

  // Combat integration
  handleCombatEnded,
  registerCombatEventListeners,

  // Formatting
  formatCurrencyLoot,
  formatCurrencyLootCompact,

  // Configuration
  getLevelScaling,
  setLevelScaling,
  getDefaultConfig,
  reset
};
