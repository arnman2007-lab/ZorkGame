/**
 * Combat Experience Service
 * Handles experience gain calculations and awarding on combat victory
 */

const db = require('../database');
const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');

// ============================================
// Constants
// ============================================

/**
 * Experience calculation constants
 */
const EXP_CONFIG = {
  // Base experience per NPC level
  baseExpPerLevel: 25,

  // Level difference modifiers
  levelDifferenceBonusFactor: 0.1, // +10% per level if NPC is higher
  levelDifferencePenaltyFactor: 0.05, // -5% per level if NPC is lower
  maxLevelBonus: 2.0, // Maximum 200% bonus for higher level NPCs
  maxLevelPenalty: 0.9, // Maximum 90% penalty (10% minimum exp)

  // Combat performance modifiers
  criticalHitBonus: 0.05, // +5% per critical hit landed
  noHitsTakenBonus: 0.1, // +10% if took no damage
  lowHealthBonus: 0.15, // +15% if finished with < 25% health

  // Minimum and maximum experience
  minExperience: 1,
  maxExperience: 10000
};

/**
 * Experience result codes
 */
const EXP_RESULT_CODES = {
  SUCCESS: 'success',
  NOT_IN_COMBAT: 'not_in_combat',
  COMBAT_NOT_ENDED: 'combat_not_ended',
  NOT_VICTORY: 'not_victory',
  CHARACTER_NOT_FOUND: 'character_not_found',
  DATABASE_ERROR: 'database_error',
  ALREADY_AWARDED: 'already_awarded',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_NPC_DATA: 'invalid_npc_data'
};

/**
 * Track which combats have already awarded experience
 * Prevents double-awarding on rapid calls
 * @type {Set<string>}
 */
const awardedCombats = new Set();

// ============================================
// Experience Calculation Functions
// ============================================

/**
 * Calculate base experience from NPC data
 * @param {Object} npcData - NPC combat data
 * @returns {number} Base experience value
 */
function calculateBaseExperience(npcData) {
  if (!npcData) {
    return EXP_CONFIG.baseExpPerLevel;
  }

  // Get NPC level from various possible sources
  const npcLevel = npcData.level || npcData.npcLevel || 1;

  // Base exp = level * baseExpPerLevel
  let baseExp = npcLevel * EXP_CONFIG.baseExpPerLevel;

  // Add bonus based on NPC max health
  const maxHealth = npcData.maxHealth || 50;
  baseExp += Math.floor(maxHealth / 10);

  // Add bonus based on NPC attack stat
  const attack = npcData.stats?.attack || 5;
  baseExp += Math.floor(attack / 2);

  return baseExp;
}

/**
 * Calculate level difference modifier
 * @param {number} playerLevel - Player's level
 * @param {number} npcLevel - NPC's level
 * @returns {number} Modifier multiplier (0.1 to 2.0)
 */
function calculateLevelModifier(playerLevel, npcLevel) {
  const pLevel = playerLevel || 1;
  const nLevel = npcLevel || 1;
  const levelDiff = nLevel - pLevel;

  if (levelDiff === 0) {
    return 1.0;
  }

  if (levelDiff > 0) {
    // NPC is higher level - bonus exp
    const bonus = levelDiff * EXP_CONFIG.levelDifferenceBonusFactor;
    return Math.min(1.0 + bonus, EXP_CONFIG.maxLevelBonus);
  } else {
    // NPC is lower level - penalty
    const penalty = Math.abs(levelDiff) * EXP_CONFIG.levelDifferencePenaltyFactor;
    return Math.max(1.0 - penalty, 1.0 - EXP_CONFIG.maxLevelPenalty);
  }
}

/**
 * Calculate combat performance modifier
 * @param {Object} combatStats - Combat performance statistics
 * @returns {number} Modifier multiplier
 */
function calculatePerformanceModifier(combatStats) {
  let modifier = 1.0;

  if (!combatStats) {
    return modifier;
  }

  // Bonus for critical hits
  const criticalHits = combatStats.criticalHits || 0;
  modifier += criticalHits * EXP_CONFIG.criticalHitBonus;

  // Bonus for taking no damage (must be explicitly set to 0)
  if (combatStats.damageTaken !== undefined && combatStats.damageTaken === 0) {
    modifier += EXP_CONFIG.noHitsTakenBonus;
  }

  // Bonus for finishing with low health (risky combat)
  if (combatStats.healthPercent !== undefined && combatStats.healthPercent < 25) {
    modifier += EXP_CONFIG.lowHealthBonus;
  }

  return modifier;
}

/**
 * Calculate total experience for a combat victory
 * @param {Object} params - Calculation parameters
 * @param {number} params.playerLevel - Player's level
 * @param {Object} params.npcData - NPC combat data
 * @param {Object} params.combatStats - Combat performance statistics
 * @returns {Object} Experience calculation result
 */
function calculateCombatExperience(params) {
  const { playerLevel = 1, npcData = {}, combatStats = {} } = params;

  // Calculate base experience from NPC
  const baseExp = calculateBaseExperience(npcData);

  // Get NPC level
  const npcLevel = npcData.level || npcData.npcLevel || 1;

  // Calculate modifiers
  const levelModifier = calculateLevelModifier(playerLevel, npcLevel);
  const performanceModifier = calculatePerformanceModifier(combatStats);

  // Calculate final experience
  let finalExp = baseExp * levelModifier * performanceModifier;

  // Clamp to min/max
  finalExp = Math.max(EXP_CONFIG.minExperience, Math.min(EXP_CONFIG.maxExperience, Math.floor(finalExp)));

  return {
    baseExperience: baseExp,
    levelModifier,
    performanceModifier,
    totalExperience: finalExp,
    playerLevel,
    npcLevel,
    breakdown: {
      base: baseExp,
      afterLevel: Math.floor(baseExp * levelModifier),
      afterPerformance: finalExp
    }
  };
}

// ============================================
// Experience Award Functions
// ============================================

/**
 * Get character's current exp and level
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character exp data or null
 */
async function getCharacterExpData(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return null;
  }

  try {
    const character = await db.queryOne(
      'SELECT id, name, level, exp, health FROM characters WHERE id = ?',
      [characterId]
    );
    return character || null;
  } catch (error) {
    console.error('[CombatExperience] Error getting character:', error);
    return null;
  }
}

/**
 * Update character's experience in database
 * @param {number} characterId - Character ID
 * @param {number} newExp - New total experience
 * @returns {Promise<boolean>} True if update succeeded
 */
async function updateCharacterExp(characterId, newExp) {
  try {
    await db.query(
      'UPDATE characters SET exp = ? WHERE id = ?',
      [newExp, characterId]
    );
    return true;
  } catch (error) {
    console.error('[CombatExperience] Error updating exp:', error);
    return false;
  }
}

/**
 * Award experience to a character for combat victory
 * @param {number} characterId - Character ID
 * @param {Object} combatData - Combat data including NPC info
 * @param {Object} combatStats - Optional combat statistics
 * @returns {Promise<Object>} Award result
 */
async function awardCombatExperience(characterId, combatData, combatStats = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: EXP_RESULT_CODES.INVALID_CHARACTER
    };
  }

  // Validate combat data
  if (!combatData || !combatData.npc) {
    return {
      success: false,
      error: 'Invalid NPC data',
      errorCode: EXP_RESULT_CODES.INVALID_NPC_DATA
    };
  }

  // Check if this combat already awarded exp
  const combatKey = combatData.combatId || `${characterId}_${Date.now()}`;
  if (awardedCombats.has(combatKey)) {
    return {
      success: false,
      error: 'Experience already awarded for this combat',
      errorCode: EXP_RESULT_CODES.ALREADY_AWARDED
    };
  }

  // Get character's current data
  const character = await getCharacterExpData(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: EXP_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Build NPC data for calculation
  const npcData = {
    level: combatData.npc.level || combatData.npc.npcLevel || 1,
    maxHealth: combatData.npc.maxHealth || 50,
    stats: combatData.npc.stats || { attack: 5, defense: 2 }
  };

  // Calculate experience
  const expCalculation = calculateCombatExperience({
    playerLevel: character.level,
    npcData,
    combatStats
  });

  // Calculate new total exp
  const previousExp = character.exp || 0;
  const newExp = previousExp + expCalculation.totalExperience;

  // Update database
  const updateSuccess = await updateCharacterExp(characterId, newExp);
  if (!updateSuccess) {
    return {
      success: false,
      error: 'Failed to update experience',
      errorCode: EXP_RESULT_CODES.DATABASE_ERROR
    };
  }

  // Mark combat as awarded
  awardedCombats.add(combatKey);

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
    characterName: character.name,
    previousExp,
    experienceGained: expCalculation.totalExperience,
    newExp,
    calculation: expCalculation,
    npcName: combatData.npc.npcName || combatData.npc.name || 'Unknown',
    message: `You gained ${expCalculation.totalExperience} experience!`
  };
}

/**
 * Award experience from a combat that just ended
 * Integrates with combat end events
 * @param {string} combatId - Combat ID
 * @param {string} endReason - Reason combat ended
 * @returns {Promise<Object>} Award result
 */
async function awardExperienceForCombatEnd(combatId, endReason) {
  // Only award exp for player victory
  if (endReason !== combatStateManager.END_REASONS.PLAYER_VICTORY) {
    return {
      success: false,
      error: 'Experience only awarded on victory',
      errorCode: EXP_RESULT_CODES.NOT_VICTORY
    };
  }

  // Check if already awarded
  if (awardedCombats.has(combatId)) {
    return {
      success: false,
      error: 'Experience already awarded for this combat',
      errorCode: EXP_RESULT_CODES.ALREADY_AWARDED
    };
  }

  // Get combat data from initiation service
  // Note: Combat may already be removed from active list, so we need data passed in
  // This function is meant to be called WITH combat data before cleanup

  return {
    success: false,
    error: 'Combat not found - use awardCombatExperience with combat data',
    errorCode: EXP_RESULT_CODES.COMBAT_NOT_ENDED
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format experience gain for display
 * @param {Object} result - Experience award result
 * @returns {string} Formatted message
 */
function formatExperienceGain(result) {
  if (!result || !result.success) {
    return '';
  }

  const lines = [
    `*** VICTORY! ***`,
    `You defeated ${result.npcName}!`,
    `Experience gained: +${result.experienceGained} XP`,
    `Total experience: ${result.newExp} XP`
  ];

  // Add breakdown if significant modifiers
  if (result.calculation) {
    const calc = result.calculation;
    if (calc.levelModifier > 1.0) {
      lines.push(`(+${Math.round((calc.levelModifier - 1) * 100)}% level bonus)`);
    } else if (calc.levelModifier < 1.0) {
      lines.push(`(-${Math.round((1 - calc.levelModifier) * 100)}% level penalty)`);
    }

    if (calc.performanceModifier > 1.0) {
      lines.push(`(+${Math.round((calc.performanceModifier - 1) * 100)}% performance bonus)`);
    }
  }

  return lines.join('\n');
}

/**
 * Format experience gain for compact display
 * @param {Object} result - Experience award result
 * @returns {string} Compact message
 */
function formatExperienceGainCompact(result) {
  if (!result || !result.success) {
    return '';
  }

  return `+${result.experienceGained} XP (Total: ${result.newExp})`;
}

// ============================================
// Combat Event Integration
// ============================================

/**
 * Register event listeners for automatic experience awarding
 * Call this during server initialization
 */
function registerCombatEventListeners() {
  // Listen for combat ended events
  combatInitiationService.on(combatInitiationService.COMBAT_EVENTS.COMBAT_ENDED, async (data) => {
    const { combatId, characterId, npcId, reason, result } = data;

    // Only process player victories
    if (reason !== combatStateManager.END_REASONS.PLAYER_VICTORY) {
      return;
    }

    // The combat data should be passed in the result
    if (result && result.combat) {
      try {
        await awardCombatExperience(characterId, {
          combatId,
          npc: result.combat.npc
        });
      } catch (error) {
        console.error('[CombatExperience] Error awarding exp on combat end:', error);
      }
    }
  });
}

// ============================================
// Configuration
// ============================================

/**
 * Get current experience configuration
 * @returns {Object} Configuration copy
 */
function getConfig() {
  return { ...EXP_CONFIG };
}

/**
 * Update experience configuration
 * @param {Object} newConfig - New configuration values
 */
function setConfig(newConfig) {
  Object.assign(EXP_CONFIG, newConfig);
}

/**
 * Reset to default configuration
 */
function resetConfig() {
  Object.assign(EXP_CONFIG, {
    baseExpPerLevel: 25,
    levelDifferenceBonusFactor: 0.1,
    levelDifferencePenaltyFactor: 0.05,
    maxLevelBonus: 2.0,
    maxLevelPenalty: 0.9,
    criticalHitBonus: 0.05,
    noHitsTakenBonus: 0.1,
    lowHealthBonus: 0.15,
    minExperience: 1,
    maxExperience: 10000
  });
}

/**
 * Reset all state (for testing)
 */
function reset() {
  awardedCombats.clear();
  resetConfig();
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  EXP_CONFIG,
  EXP_RESULT_CODES,

  // Calculation functions
  calculateBaseExperience,
  calculateLevelModifier,
  calculatePerformanceModifier,
  calculateCombatExperience,

  // Award functions
  getCharacterExpData,
  updateCharacterExp,
  awardCombatExperience,
  awardExperienceForCombatEnd,

  // Formatting
  formatExperienceGain,
  formatExperienceGainCompact,

  // Event integration
  registerCombatEventListeners,

  // Configuration
  getConfig,
  setConfig,
  resetConfig,
  reset
};
