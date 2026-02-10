/**
 * Level-Up Handler Service
 * Handles character level-up mechanics and stat point distribution
 */

const db = require('../database');

// ============================================
// Level-Up Configuration
// ============================================

const LEVEL_CONFIG = {
  // Maximum character level
  maxLevel: 100,

  // Stat points awarded per level
  statPointsPerLevel: 5,

  // Bonus stat points at milestone levels (on top of regular points)
  milestoneBonus: {
    10: 2,   // Level 10: +2 bonus points
    25: 3,   // Level 25: +3 bonus points
    50: 5,   // Level 50: +5 bonus points
    75: 5,   // Level 75: +5 bonus points
    100: 10  // Level 100: +10 bonus points
  },

  // Base experience required for level 2
  baseExpRequired: 100,

  // Experience growth factor per level (exponential)
  expGrowthFactor: 1.15,

  // Valid stats that can be increased
  allocatableStats: [
    'strength',
    'agility',
    'intelligence',
    'wisdom',
    'constitution',
    'charisma'
  ],

  // Derived stat bonuses per primary stat point
  derivedStatBonuses: {
    constitution: { maxHealth: 5 },  // +5 max health per constitution
    wisdom: { maxMana: 3 },          // +3 max mana per wisdom
    intelligence: { maxMana: 2 }     // +2 max mana per intelligence
  }
};

// ============================================
// Experience Curve Functions
// ============================================

/**
 * Calculate experience required to reach a specific level
 * Uses exponential growth formula
 * @param {number} level - Target level
 * @returns {number} Total experience required to reach that level
 */
function getExpRequiredForLevel(level) {
  if (level <= 1) {
    return 0;
  }

  if (level > LEVEL_CONFIG.maxLevel) {
    level = LEVEL_CONFIG.maxLevel;
  }

  // Exponential formula: base * (factor ^ (level - 2))
  // Level 2 requires baseExpRequired, each level after grows exponentially
  let totalExp = 0;
  for (let i = 2; i <= level; i++) {
    const expForLevel = Math.floor(
      LEVEL_CONFIG.baseExpRequired * Math.pow(LEVEL_CONFIG.expGrowthFactor, i - 2)
    );
    totalExp += expForLevel;
  }

  return totalExp;
}

/**
 * Get experience required to level up from current level
 * @param {number} currentLevel - Current level
 * @returns {number} Experience needed for next level
 */
function getExpForNextLevel(currentLevel) {
  if (currentLevel >= LEVEL_CONFIG.maxLevel) {
    return Infinity;
  }

  return Math.floor(
    LEVEL_CONFIG.baseExpRequired * Math.pow(LEVEL_CONFIG.expGrowthFactor, currentLevel - 1)
  );
}

/**
 * Calculate what level a character should be at given their experience
 * @param {number} totalExp - Total experience
 * @returns {number} Level the character should be
 */
function getLevelForExp(totalExp) {
  if (totalExp < LEVEL_CONFIG.baseExpRequired) {
    return 1;
  }

  let level = 1;
  let expAccumulated = 0;

  while (level < LEVEL_CONFIG.maxLevel) {
    const expForNext = getExpForNextLevel(level);
    if (expAccumulated + expForNext > totalExp) {
      break;
    }
    expAccumulated += expForNext;
    level++;
  }

  return level;
}

/**
 * Get experience progress towards next level
 * @param {number} level - Current level
 * @param {number} totalExp - Total experience
 * @returns {Object} Progress information
 */
function getExpProgress(level, totalExp) {
  const expForCurrentLevel = getExpRequiredForLevel(level);
  const expForNextLevel = getExpRequiredForLevel(level + 1);
  const expNeeded = expForNextLevel - expForCurrentLevel;
  const expProgress = totalExp - expForCurrentLevel;
  const percentage = Math.min(100, Math.floor((expProgress / expNeeded) * 100));

  return {
    currentLevel: level,
    currentExp: totalExp,
    expIntoLevel: expProgress,
    expNeededForNext: expNeeded,
    expRemainingForNext: expNeeded - expProgress,
    percentage,
    isMaxLevel: level >= LEVEL_CONFIG.maxLevel
  };
}

// ============================================
// Stat Point Functions
// ============================================

/**
 * Get stat points awarded for reaching a specific level
 * @param {number} level - The level reached
 * @returns {number} Stat points for that level
 */
function getStatPointsForLevel(level) {
  if (level <= 1) {
    return 0;
  }

  let points = LEVEL_CONFIG.statPointsPerLevel;

  // Add milestone bonus if applicable
  if (LEVEL_CONFIG.milestoneBonus[level]) {
    points += LEVEL_CONFIG.milestoneBonus[level];
  }

  return points;
}

/**
 * Get total stat points earned from level 1 to a target level
 * @param {number} level - Target level
 * @returns {number} Total stat points
 */
function getTotalStatPointsForLevel(level) {
  let totalPoints = 0;

  for (let i = 2; i <= level; i++) {
    totalPoints += getStatPointsForLevel(i);
  }

  return totalPoints;
}

/**
 * Validate if a stat can be allocated
 * @param {string} statName - Name of the stat
 * @returns {boolean} True if valid stat
 */
function isValidStat(statName) {
  return LEVEL_CONFIG.allocatableStats.includes(statName.toLowerCase());
}

/**
 * Get allocated stats from JSON or return empty object
 * @param {string|Object} allocatedStatsJson - JSON string or object
 * @returns {Object} Parsed allocated stats
 */
function parseAllocatedStats(allocatedStatsJson) {
  if (!allocatedStatsJson) {
    return {};
  }

  if (typeof allocatedStatsJson === 'string') {
    try {
      return JSON.parse(allocatedStatsJson);
    } catch (e) {
      return {};
    }
  }

  return allocatedStatsJson || {};
}

// ============================================
// Level-Up Check Functions
// ============================================

/**
 * Check if a character can level up
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Level-up check result
 */
async function checkLevelUp(characterId) {
  if (!characterId || characterId <= 0) {
    return {
      canLevelUp: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      'SELECT id, name, level, exp FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return {
        canLevelUp: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const expectedLevel = getLevelForExp(character.exp);
    const levelsToGain = expectedLevel - character.level;

    return {
      canLevelUp: levelsToGain > 0,
      characterId,
      characterName: character.name,
      currentLevel: character.level,
      currentExp: character.exp,
      expectedLevel,
      levelsToGain,
      isMaxLevel: character.level >= LEVEL_CONFIG.maxLevel
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error checking level up:', error);
    return {
      canLevelUp: false,
      error: 'Database error',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Level-Up Execution Functions
// ============================================

/**
 * Process level up for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Level-up result
 */
async function processLevelUp(characterId) {
  const check = await checkLevelUp(characterId);

  if (!check.canLevelUp) {
    return {
      success: false,
      leveledUp: false,
      ...check
    };
  }

  try {
    // Get full character data
    const character = await db.queryOne(
      `SELECT id, name, level, exp, stat_points, allocated_stats_json,
              max_health, max_mana, health, mana
       FROM characters WHERE id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        leveledUp: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const oldLevel = character.level;
    const newLevel = check.expectedLevel;
    const levelsGained = newLevel - oldLevel;

    // Calculate stat points earned
    let statPointsEarned = 0;
    const milestonesReached = [];

    for (let level = oldLevel + 1; level <= newLevel; level++) {
      statPointsEarned += getStatPointsForLevel(level);
      if (LEVEL_CONFIG.milestoneBonus[level]) {
        milestonesReached.push({
          level,
          bonusPoints: LEVEL_CONFIG.milestoneBonus[level]
        });
      }
    }

    const newStatPoints = (character.stat_points || 0) + statPointsEarned;

    // Update character level and stat points
    await db.query(
      `UPDATE characters
       SET level = ?, stat_points = ?
       WHERE id = ?`,
      [newLevel, newStatPoints, characterId]
    );

    return {
      success: true,
      leveledUp: true,
      characterId,
      characterName: character.name,
      oldLevel,
      newLevel,
      levelsGained,
      statPointsEarned,
      totalStatPoints: newStatPoints,
      milestonesReached,
      currentExp: character.exp,
      expProgress: getExpProgress(newLevel, character.exp)
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error processing level up:', error);
    return {
      success: false,
      leveledUp: false,
      error: 'Failed to process level up',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Process level up and return notifications
 * Used when experience is awarded and we need to check for level ups
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Level-up result with formatted notifications
 */
async function processLevelUpWithNotifications(characterId) {
  const result = await processLevelUp(characterId);

  if (!result.success || !result.leveledUp) {
    return result;
  }

  // Generate notifications
  const notifications = [];

  // Main level-up notification
  notifications.push({
    type: 'level_up',
    message: `LEVEL UP! You are now level ${result.newLevel}!`,
    data: {
      oldLevel: result.oldLevel,
      newLevel: result.newLevel
    }
  });

  // Stat points notification
  notifications.push({
    type: 'stat_points',
    message: `You gained ${result.statPointsEarned} stat points! (${result.totalStatPoints} unallocated)`,
    data: {
      earned: result.statPointsEarned,
      total: result.totalStatPoints
    }
  });

  // Milestone notifications
  for (const milestone of result.milestonesReached) {
    notifications.push({
      type: 'milestone',
      message: `MILESTONE! Level ${milestone.level} reached! +${milestone.bonusPoints} bonus stat points!`,
      data: milestone
    });
  }

  return {
    ...result,
    notifications
  };
}

// ============================================
// Stat Allocation Functions
// ============================================

/**
 * Allocate stat points to a specific stat
 * @param {number} characterId - Character ID
 * @param {string} statName - Name of the stat to increase
 * @param {number} points - Number of points to allocate
 * @returns {Promise<Object>} Allocation result
 */
async function allocateStatPoints(characterId, statName, points = 1) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const normalizedStat = statName?.toLowerCase();

  if (!isValidStat(normalizedStat)) {
    return {
      success: false,
      error: `Invalid stat: ${statName}. Valid stats are: ${LEVEL_CONFIG.allocatableStats.join(', ')}`,
      errorCode: 'INVALID_STAT'
    };
  }

  if (!points || points < 1 || !Number.isInteger(points)) {
    return {
      success: false,
      error: 'Points must be a positive integer',
      errorCode: 'INVALID_POINTS'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, stat_points, allocated_stats_json, max_health, max_mana
       FROM characters WHERE id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    if (character.stat_points < points) {
      return {
        success: false,
        error: `Not enough stat points. Available: ${character.stat_points}, Requested: ${points}`,
        errorCode: 'INSUFFICIENT_POINTS',
        availablePoints: character.stat_points,
        requestedPoints: points
      };
    }

    // Parse current allocated stats
    const allocatedStats = parseAllocatedStats(character.allocated_stats_json);
    const previousValue = allocatedStats[normalizedStat] || 0;
    const newValue = previousValue + points;
    allocatedStats[normalizedStat] = newValue;

    // Calculate derived stat changes
    let maxHealthChange = 0;
    let maxManaChange = 0;

    if (LEVEL_CONFIG.derivedStatBonuses[normalizedStat]) {
      const bonuses = LEVEL_CONFIG.derivedStatBonuses[normalizedStat];
      if (bonuses.maxHealth) {
        maxHealthChange = bonuses.maxHealth * points;
      }
      if (bonuses.maxMana) {
        maxManaChange = bonuses.maxMana * points;
      }
    }

    const newMaxHealth = (character.max_health || 100) + maxHealthChange;
    const newMaxMana = (character.max_mana || 50) + maxManaChange;
    const newStatPoints = character.stat_points - points;

    // Update character
    await db.query(
      `UPDATE characters
       SET stat_points = ?,
           allocated_stats_json = ?,
           max_health = ?,
           max_mana = ?
       WHERE id = ?`,
      [newStatPoints, JSON.stringify(allocatedStats), newMaxHealth, newMaxMana, characterId]
    );

    return {
      success: true,
      characterId,
      characterName: character.name,
      stat: normalizedStat,
      pointsAllocated: points,
      previousValue,
      newValue,
      remainingPoints: newStatPoints,
      derivedStatChanges: {
        maxHealth: maxHealthChange > 0 ? { change: maxHealthChange, newValue: newMaxHealth } : null,
        maxMana: maxManaChange > 0 ? { change: maxManaChange, newValue: newMaxMana } : null
      },
      allocatedStats
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error allocating stat points:', error);
    return {
      success: false,
      error: 'Failed to allocate stat points',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Allocate multiple stats at once
 * @param {number} characterId - Character ID
 * @param {Object} allocations - Object mapping stat names to point amounts
 * @returns {Promise<Object>} Allocation result
 */
async function allocateMultipleStats(characterId, allocations) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!allocations || typeof allocations !== 'object') {
    return {
      success: false,
      error: 'Allocations must be an object',
      errorCode: 'INVALID_ALLOCATIONS'
    };
  }

  // Validate all stats and calculate total points
  let totalPointsNeeded = 0;
  const validatedAllocations = {};

  for (const [stat, points] of Object.entries(allocations)) {
    const normalizedStat = stat.toLowerCase();

    if (!isValidStat(normalizedStat)) {
      return {
        success: false,
        error: `Invalid stat: ${stat}`,
        errorCode: 'INVALID_STAT'
      };
    }

    if (!points || points < 1 || !Number.isInteger(points)) {
      return {
        success: false,
        error: `Invalid points for ${stat}: must be a positive integer`,
        errorCode: 'INVALID_POINTS'
      };
    }

    validatedAllocations[normalizedStat] = points;
    totalPointsNeeded += points;
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, stat_points, allocated_stats_json, max_health, max_mana
       FROM characters WHERE id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    if (character.stat_points < totalPointsNeeded) {
      return {
        success: false,
        error: `Not enough stat points. Available: ${character.stat_points}, Requested: ${totalPointsNeeded}`,
        errorCode: 'INSUFFICIENT_POINTS',
        availablePoints: character.stat_points,
        requestedPoints: totalPointsNeeded
      };
    }

    // Parse and update allocated stats
    const allocatedStats = parseAllocatedStats(character.allocated_stats_json);
    const changes = {};
    let maxHealthChange = 0;
    let maxManaChange = 0;

    for (const [stat, points] of Object.entries(validatedAllocations)) {
      const previousValue = allocatedStats[stat] || 0;
      const newValue = previousValue + points;
      allocatedStats[stat] = newValue;

      changes[stat] = {
        previousValue,
        newValue,
        pointsAdded: points
      };

      // Calculate derived stat bonuses
      if (LEVEL_CONFIG.derivedStatBonuses[stat]) {
        const bonuses = LEVEL_CONFIG.derivedStatBonuses[stat];
        if (bonuses.maxHealth) {
          maxHealthChange += bonuses.maxHealth * points;
        }
        if (bonuses.maxMana) {
          maxManaChange += bonuses.maxMana * points;
        }
      }
    }

    const newMaxHealth = (character.max_health || 100) + maxHealthChange;
    const newMaxMana = (character.max_mana || 50) + maxManaChange;
    const newStatPoints = character.stat_points - totalPointsNeeded;

    // Update character
    await db.query(
      `UPDATE characters
       SET stat_points = ?,
           allocated_stats_json = ?,
           max_health = ?,
           max_mana = ?
       WHERE id = ?`,
      [newStatPoints, JSON.stringify(allocatedStats), newMaxHealth, newMaxMana, characterId]
    );

    return {
      success: true,
      characterId,
      characterName: character.name,
      totalPointsAllocated: totalPointsNeeded,
      remainingPoints: newStatPoints,
      changes,
      derivedStatChanges: {
        maxHealth: maxHealthChange > 0 ? { change: maxHealthChange, newValue: newMaxHealth } : null,
        maxMana: maxManaChange > 0 ? { change: maxManaChange, newValue: newMaxMana } : null
      },
      allocatedStats
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error allocating multiple stats:', error);
    return {
      success: false,
      error: 'Failed to allocate stat points',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Character Stats Query Functions
// ============================================

/**
 * Get character's current stat allocation status
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Stat allocation status
 */
async function getStatAllocationStatus(characterId) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, level, exp, stat_points, allocated_stats_json,
              max_health, max_mana
       FROM characters WHERE id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const allocatedStats = parseAllocatedStats(character.allocated_stats_json);
    const totalAllocated = Object.values(allocatedStats).reduce((sum, val) => sum + val, 0);
    const expectedTotal = getTotalStatPointsForLevel(character.level);

    return {
      success: true,
      characterId,
      characterName: character.name,
      level: character.level,
      unallocatedPoints: character.stat_points || 0,
      allocatedStats,
      totalAllocated,
      expectedTotal,
      maxHealth: character.max_health || 100,
      maxMana: character.max_mana || 50,
      allocatableStats: LEVEL_CONFIG.allocatableStats,
      expProgress: getExpProgress(character.level, character.exp)
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error getting stat allocation status:', error);
    return {
      success: false,
      error: 'Failed to get stat allocation status',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Get character's effective stats (base + race + class + allocated)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Effective stats
 */
async function getEffectiveStats(characterId) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, race, class, level, allocated_stats_json, max_health, max_mana
       FROM characters WHERE id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    // Get class starting stats
    const classService = require('./classService');
    const classData = await classService.getClassByName(character.class);
    const classStats = classData?.startingStats || {};

    // Get race bonuses
    const raceService = require('./raceService');
    const raceData = await raceService.getRaceByName(character.race);
    const raceBonuses = raceData?.statBonuses || {};

    // Calculate base stats from class
    const baseStats = classService.calculateStartingStats(classStats);

    // Apply race bonuses
    const afterRace = raceService.calculateCharacterStats(baseStats, raceBonuses);

    // Get allocated stats
    const allocatedStats = parseAllocatedStats(character.allocated_stats_json);

    // Calculate final stats
    const effectiveStats = {};
    for (const stat of LEVEL_CONFIG.allocatableStats) {
      effectiveStats[stat] = (afterRace[stat] || 10) + (allocatedStats[stat] || 0);
    }

    // Add health and mana
    effectiveStats.maxHealth = character.max_health || 100;
    effectiveStats.maxMana = character.max_mana || 50;

    return {
      success: true,
      characterId,
      characterName: character.name,
      level: character.level,
      race: character.race,
      class: character.class,
      baseStats,
      raceBonuses,
      allocatedStats,
      effectiveStats
    };
  } catch (error) {
    console.error('[LevelUpHandler] Error getting effective stats:', error);
    return {
      success: false,
      error: 'Failed to get effective stats',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format level-up result for display
 * @param {Object} result - Level-up result
 * @returns {string} Formatted message
 */
function formatLevelUp(result) {
  if (!result || !result.success || !result.leveledUp) {
    return '';
  }

  const lines = [];

  lines.push('╔══════════════════════════════════════╗');
  lines.push('║           LEVEL UP!                  ║');
  lines.push('╚══════════════════════════════════════╝');
  lines.push('');

  if (result.levelsGained > 1) {
    lines.push(`You gained ${result.levelsGained} levels!`);
    lines.push(`Level ${result.oldLevel} → ${result.newLevel}`);
  } else {
    lines.push(`You are now level ${result.newLevel}!`);
  }

  lines.push('');
  lines.push(`+${result.statPointsEarned} stat points earned!`);
  lines.push(`Total unallocated: ${result.totalStatPoints}`);

  if (result.milestonesReached.length > 0) {
    lines.push('');
    lines.push('--- MILESTONES ---');
    for (const milestone of result.milestonesReached) {
      lines.push(`★ Level ${milestone.level} milestone! +${milestone.bonusPoints} bonus points!`);
    }
  }

  return lines.join('\n');
}

/**
 * Format stat allocation result for display
 * @param {Object} result - Allocation result
 * @returns {string} Formatted message
 */
function formatStatAllocation(result) {
  if (!result || !result.success) {
    return result?.error || 'Allocation failed';
  }

  const lines = [];

  lines.push(`--- Stat Points Allocated ---`);

  if (result.stat) {
    // Single allocation
    lines.push(`${capitalize(result.stat)}: ${result.previousValue} → ${result.newValue} (+${result.pointsAllocated})`);
  } else if (result.changes) {
    // Multiple allocations
    for (const [stat, change] of Object.entries(result.changes)) {
      lines.push(`${capitalize(stat)}: ${change.previousValue} → ${change.newValue} (+${change.pointsAdded})`);
    }
  }

  // Show derived stat changes
  if (result.derivedStatChanges) {
    if (result.derivedStatChanges.maxHealth) {
      lines.push(`Max Health +${result.derivedStatChanges.maxHealth.change} (now ${result.derivedStatChanges.maxHealth.newValue})`);
    }
    if (result.derivedStatChanges.maxMana) {
      lines.push(`Max Mana +${result.derivedStatChanges.maxMana.change} (now ${result.derivedStatChanges.maxMana.newValue})`);
    }
  }

  lines.push(`Remaining points: ${result.remainingPoints}`);

  return lines.join('\n');
}

/**
 * Format experience progress for display
 * @param {Object} progress - Experience progress object
 * @returns {string} Formatted progress bar and text
 */
function formatExpProgress(progress) {
  if (!progress) {
    return '';
  }

  if (progress.isMaxLevel) {
    return `Level ${progress.currentLevel} (MAX) - ${progress.currentExp} XP`;
  }

  const barLength = 20;
  const filledLength = Math.floor((progress.percentage / 100) * barLength);
  const emptyLength = barLength - filledLength;
  const bar = '█'.repeat(filledLength) + '░'.repeat(emptyLength);

  return `Level ${progress.currentLevel} [${bar}] ${progress.percentage}% (${progress.expRemainingForNext} XP to next)`;
}

/**
 * Capitalize first letter of a string
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ============================================
// Configuration Management
// ============================================

/**
 * Get current level-up configuration
 * @returns {Object} Configuration copy
 */
function getConfig() {
  return JSON.parse(JSON.stringify(LEVEL_CONFIG));
}

/**
 * Update level-up configuration
 * @param {Object} newValues - New configuration values
 */
function setConfig(newValues) {
  Object.assign(LEVEL_CONFIG, newValues);
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  Object.assign(LEVEL_CONFIG, {
    maxLevel: 100,
    statPointsPerLevel: 5,
    milestoneBonus: {
      10: 2,
      25: 3,
      50: 5,
      75: 5,
      100: 10
    },
    baseExpRequired: 100,
    expGrowthFactor: 1.15,
    allocatableStats: [
      'strength',
      'agility',
      'intelligence',
      'wisdom',
      'constitution',
      'charisma'
    ],
    derivedStatBonuses: {
      constitution: { maxHealth: 5 },
      wisdom: { maxMana: 3 },
      intelligence: { maxMana: 2 }
    }
  });
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Configuration
  LEVEL_CONFIG,
  getConfig,
  setConfig,
  resetConfig,

  // Experience curve functions
  getExpRequiredForLevel,
  getExpForNextLevel,
  getLevelForExp,
  getExpProgress,

  // Stat point functions
  getStatPointsForLevel,
  getTotalStatPointsForLevel,
  isValidStat,
  parseAllocatedStats,

  // Level-up functions
  checkLevelUp,
  processLevelUp,
  processLevelUpWithNotifications,

  // Stat allocation functions
  allocateStatPoints,
  allocateMultipleStats,

  // Query functions
  getStatAllocationStatus,
  getEffectiveStats,

  // Formatting functions
  formatLevelUp,
  formatStatAllocation,
  formatExpProgress
};
