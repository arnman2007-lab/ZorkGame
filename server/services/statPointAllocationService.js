/**
 * Stat Point Allocation Service
 * Comprehensive system for managing stat point allocation, including:
 * - Allocating stat points to individual stats
 * - Batch allocations and build templates
 * - Stat respec/reset functionality
 * - Preview allocations before committing
 * - Stat caps and validation
 * - Allocation history tracking
 */

const db = require('../database');
const levelUpHandler = require('./levelUpHandler');

// ============================================
// Configuration
// ============================================

const STAT_CONFIG = {
  // Maximum points that can be allocated to a single stat
  maxPointsPerStat: 200,

  // Minimum value for any stat (can't go below this even after reset)
  minStatValue: 0,

  // Available stats for allocation
  allocatableStats: [
    'strength',
    'agility',
    'intelligence',
    'wisdom',
    'constitution',
    'charisma'
  ],

  // Stat descriptions for UI
  statDescriptions: {
    strength: 'Increases physical damage and carrying capacity',
    agility: 'Increases attack speed, dodge chance, and critical hit chance',
    intelligence: 'Increases magical damage and max mana',
    wisdom: 'Increases mana regeneration and max mana',
    constitution: 'Increases max health and health regeneration',
    charisma: 'Increases prices and social interactions'
  },

  // Stat abbreviations
  statAbbreviations: {
    strength: 'STR',
    agility: 'AGI',
    intelligence: 'INT',
    wisdom: 'WIS',
    constitution: 'CON',
    charisma: 'CHA'
  },

  // Derived stat bonuses per primary stat point
  derivedStatBonuses: {
    constitution: { maxHealth: 5 },
    wisdom: { maxMana: 3 },
    intelligence: { maxMana: 2 }
  },

  // Respec cost configuration
  respec: {
    // Base cost in gold (copper * 10000 = 1 gold)
    baseCostCopper: 10000, // 1 gold
    // Cost multiplier per level
    costPerLevel: 500, // +5 silver per level
    // Free respec threshold (first N respecs are free)
    freeRespecCount: 1,
    // Cooldown between respecs in hours (0 = no cooldown)
    cooldownHours: 24
  },

  // Predefined build templates
  buildTemplates: {
    warrior: {
      name: 'Warrior',
      description: 'Balanced melee fighter with high health and strength',
      distribution: { strength: 3, constitution: 2, agility: 1 }
    },
    tank: {
      name: 'Tank',
      description: 'Maximum survivability with high constitution',
      distribution: { constitution: 4, strength: 1, wisdom: 1 }
    },
    mage: {
      name: 'Mage',
      description: 'High magical damage with large mana pool',
      distribution: { intelligence: 3, wisdom: 2, constitution: 1 }
    },
    healer: {
      name: 'Healer',
      description: 'Support build with high mana and regeneration',
      distribution: { wisdom: 3, intelligence: 2, constitution: 1 }
    },
    rogue: {
      name: 'Rogue',
      description: 'Fast and deadly with high critical chance',
      distribution: { agility: 3, strength: 2, intelligence: 1 }
    },
    balanced: {
      name: 'Balanced',
      description: 'Even distribution across all stats',
      distribution: { strength: 1, agility: 1, intelligence: 1, wisdom: 1, constitution: 1, charisma: 1 }
    }
  }
};

// ============================================
// Validation Functions
// ============================================

/**
 * Check if a stat name is valid
 * @param {string} statName - Name of the stat
 * @returns {boolean} True if valid
 */
function isValidStat(statName) {
  if (!statName || typeof statName !== 'string') {
    return false;
  }
  return STAT_CONFIG.allocatableStats.includes(statName.toLowerCase());
}

/**
 * Normalize stat name to lowercase
 * @param {string} statName - Stat name (may include abbreviation)
 * @returns {string|null} Normalized stat name or null if invalid
 */
function normalizeStat(statName) {
  if (!statName || typeof statName !== 'string') {
    return null;
  }

  const lower = statName.toLowerCase().trim();

  // Check direct match
  if (STAT_CONFIG.allocatableStats.includes(lower)) {
    return lower;
  }

  // Check abbreviations
  for (const [stat, abbr] of Object.entries(STAT_CONFIG.statAbbreviations)) {
    if (abbr.toLowerCase() === lower) {
      return stat;
    }
  }

  // Check partial match (first 3+ characters)
  if (lower.length >= 3) {
    for (const stat of STAT_CONFIG.allocatableStats) {
      if (stat.startsWith(lower)) {
        return stat;
      }
    }
  }

  return null;
}

/**
 * Validate allocation request
 * @param {Object} character - Character data
 * @param {string} statName - Stat to allocate
 * @param {number} points - Points to allocate
 * @returns {Object} Validation result
 */
function validateAllocation(character, statName, points) {
  const errors = [];

  // Validate stat name
  const normalizedStat = normalizeStat(statName);
  if (!normalizedStat) {
    errors.push(`Invalid stat: ${statName}. Valid stats: ${STAT_CONFIG.allocatableStats.join(', ')}`);
  }

  // Validate points
  if (!points || points < 1 || !Number.isInteger(points)) {
    errors.push('Points must be a positive integer');
  }

  // Check available points
  if (character && points > (character.stat_points || 0)) {
    errors.push(`Not enough stat points. Available: ${character.stat_points || 0}`);
  }

  // Check stat cap
  if (normalizedStat && character) {
    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const currentValue = allocatedStats[normalizedStat] || 0;
    const newValue = currentValue + points;

    if (newValue > STAT_CONFIG.maxPointsPerStat) {
      errors.push(`Cannot exceed ${STAT_CONFIG.maxPointsPerStat} points in ${normalizedStat}. Current: ${currentValue}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedStat
  };
}

// ============================================
// Core Allocation Functions
// ============================================

/**
 * Get character's current stat allocation status
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Stat allocation status
 */
async function getStatStatus(characterId) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT c.id, c.name, c.level, c.exp, c.race, c.class,
              c.stat_points, c.allocated_stats_json,
              c.max_health, c.max_mana, c.health, c.mana
       FROM characters c
       WHERE c.id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const totalAllocated = Object.values(allocatedStats).reduce((sum, val) => sum + val, 0);
    const expectedTotal = levelUpHandler.getTotalStatPointsForLevel(character.level);

    // Build detailed stat info
    const statDetails = {};
    for (const stat of STAT_CONFIG.allocatableStats) {
      const allocated = allocatedStats[stat] || 0;
      statDetails[stat] = {
        allocated,
        maxAllowable: STAT_CONFIG.maxPointsPerStat,
        canAllocateMore: allocated < STAT_CONFIG.maxPointsPerStat,
        pointsUntilCap: STAT_CONFIG.maxPointsPerStat - allocated,
        description: STAT_CONFIG.statDescriptions[stat],
        abbreviation: STAT_CONFIG.statAbbreviations[stat]
      };
    }

    return {
      success: true,
      characterId,
      characterName: character.name,
      level: character.level,
      race: character.race,
      class: character.class,
      unallocatedPoints: character.stat_points || 0,
      allocatedStats,
      totalAllocated,
      expectedTotal,
      statDetails,
      maxHealth: character.max_health || 100,
      maxMana: character.max_mana || 50,
      currentHealth: character.health,
      currentMana: character.mana,
      expProgress: levelUpHandler.getExpProgress(character.level, character.exp)
    };
  } catch (error) {
    console.error('[StatPointAllocationService] Error getting stat status:', error);
    return {
      success: false,
      error: 'Failed to get stat status',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Allocate points to a single stat
 * @param {number} characterId - Character ID
 * @param {string} statName - Stat to allocate to
 * @param {number} points - Number of points to allocate (default: 1)
 * @returns {Promise<Object>} Allocation result
 */
async function allocateStat(characterId, statName, points = 1) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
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

    // Validate allocation
    const validation = validateAllocation(character, statName, points);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.errors.join('; '),
        errorCode: 'VALIDATION_ERROR',
        errors: validation.errors
      };
    }

    const normalizedStat = validation.normalizedStat;

    // Snapshot base stats before any allocation has ever happened (INSERT IGNORE = only first time)
    await db.query(
      `INSERT IGNORE INTO character_base_stats
         (character_id, strength, agility, intelligence, wisdom, constitution, charisma)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [characterId,
       character.strength     || 10,
       character.agility      || 10,
       character.intelligence || 10,
       character.wisdom       || 10,
       character.constitution || 10,
       character.charisma     || 10]
    );

    // Parse current allocated stats (used for respec tracking)
    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const previousValue = allocatedStats[normalizedStat] || 0;
    const newValue = previousValue + points;
    allocatedStats[normalizedStat] = newValue;

    // Calculate derived stat changes
    let maxHealthChange = 0;
    let maxManaChange = 0;

    if (STAT_CONFIG.derivedStatBonuses[normalizedStat]) {
      const bonuses = STAT_CONFIG.derivedStatBonuses[normalizedStat];
      if (bonuses.maxHealth) maxHealthChange = bonuses.maxHealth * points;
      if (bonuses.maxMana)   maxManaChange   = bonuses.maxMana   * points;
    }

    const newMaxHealth = (character.max_health || 100) + maxHealthChange;
    const newMaxMana   = (character.max_mana   ||  50) + maxManaChange;
    const newStatPoints = character.stat_points - points;

    // Update character — increment the actual stat column AND track in allocated_stats_json
    await db.query(
      `UPDATE characters
       SET stat_points = ?,
           allocated_stats_json = ?,
           max_health = ?,
           max_mana = ?,
           ${normalizedStat} = ${normalizedStat} + ?
       WHERE id = ?`,
      [newStatPoints, JSON.stringify(allocatedStats), newMaxHealth, newMaxMana, points, characterId]
    );

    return {
      success: true,
      characterId,
      characterName: character.name,
      stat: normalizedStat,
      statDisplayName: capitalize(normalizedStat),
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
    console.error('[StatPointAllocationService] Error allocating stat:', error);
    return {
      success: false,
      error: 'Failed to allocate stat points',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Allocate points to multiple stats at once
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

  if (!allocations || typeof allocations !== 'object' || Object.keys(allocations).length === 0) {
    return {
      success: false,
      error: 'Allocations must be a non-empty object',
      errorCode: 'INVALID_ALLOCATIONS'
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

    // Validate all allocations
    const validatedAllocations = {};
    let totalPointsNeeded = 0;
    const errors = [];

    const currentAllocated = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);

    for (const [stat, points] of Object.entries(allocations)) {
      const normalizedStat = normalizeStat(stat);

      if (!normalizedStat) {
        errors.push(`Invalid stat: ${stat}`);
        continue;
      }

      if (!points || points < 1 || !Number.isInteger(points)) {
        errors.push(`Invalid points for ${stat}: must be a positive integer`);
        continue;
      }

      // Check stat cap
      const currentValue = currentAllocated[normalizedStat] || 0;
      const existingAllocation = validatedAllocations[normalizedStat] || 0;
      const newValue = currentValue + existingAllocation + points;

      if (newValue > STAT_CONFIG.maxPointsPerStat) {
        errors.push(`Cannot exceed ${STAT_CONFIG.maxPointsPerStat} in ${normalizedStat}`);
        continue;
      }

      validatedAllocations[normalizedStat] = (validatedAllocations[normalizedStat] || 0) + points;
      totalPointsNeeded += points;
    }

    if (errors.length > 0) {
      return {
        success: false,
        error: errors.join('; '),
        errorCode: 'VALIDATION_ERROR',
        errors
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

    // Apply allocations
    const allocatedStats = { ...currentAllocated };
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
        pointsAdded: points,
        displayName: capitalize(stat)
      };

      // Calculate derived stat bonuses
      if (STAT_CONFIG.derivedStatBonuses[stat]) {
        const bonuses = STAT_CONFIG.derivedStatBonuses[stat];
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
    console.error('[StatPointAllocationService] Error allocating multiple stats:', error);
    return {
      success: false,
      error: 'Failed to allocate stat points',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Preview Functions
// ============================================

/**
 * Preview what would happen if stats were allocated (without committing)
 * @param {number} characterId - Character ID
 * @param {Object} allocations - Proposed allocations
 * @returns {Promise<Object>} Preview result
 */
async function previewAllocation(characterId, allocations) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, level, stat_points, allocated_stats_json, max_health, max_mana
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

    const currentAllocated = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const previewAllocated = { ...currentAllocated };
    const changes = {};
    const errors = [];

    let totalPointsNeeded = 0;
    let maxHealthChange = 0;
    let maxManaChange = 0;

    for (const [stat, points] of Object.entries(allocations || {})) {
      const normalizedStat = normalizeStat(stat);

      if (!normalizedStat) {
        errors.push(`Invalid stat: ${stat}`);
        continue;
      }

      if (!points || points < 1 || !Number.isInteger(points)) {
        errors.push(`Invalid points for ${stat}`);
        continue;
      }

      const currentValue = previewAllocated[normalizedStat] || 0;
      const newValue = currentValue + points;

      if (newValue > STAT_CONFIG.maxPointsPerStat) {
        errors.push(`Would exceed cap for ${normalizedStat}`);
        continue;
      }

      previewAllocated[normalizedStat] = newValue;
      totalPointsNeeded += points;

      changes[normalizedStat] = {
        current: currentValue,
        afterAllocation: newValue,
        pointsToAdd: points,
        displayName: capitalize(normalizedStat)
      };

      if (STAT_CONFIG.derivedStatBonuses[normalizedStat]) {
        const bonuses = STAT_CONFIG.derivedStatBonuses[normalizedStat];
        if (bonuses.maxHealth) maxHealthChange += bonuses.maxHealth * points;
        if (bonuses.maxMana) maxManaChange += bonuses.maxMana * points;
      }
    }

    const canAllocate = errors.length === 0 && totalPointsNeeded <= character.stat_points;

    return {
      success: true,
      isPreview: true,
      canAllocate,
      characterId,
      characterName: character.name,
      currentPoints: character.stat_points,
      pointsNeeded: totalPointsNeeded,
      pointsAfter: character.stat_points - totalPointsNeeded,
      currentAllocated,
      previewAllocated,
      changes,
      derivedStatChanges: {
        maxHealth: maxHealthChange > 0 ? {
          current: character.max_health || 100,
          after: (character.max_health || 100) + maxHealthChange,
          change: maxHealthChange
        } : null,
        maxMana: maxManaChange > 0 ? {
          current: character.max_mana || 50,
          after: (character.max_mana || 50) + maxManaChange,
          change: maxManaChange
        } : null
      },
      errors: errors.length > 0 ? errors : null,
      insufficientPoints: totalPointsNeeded > character.stat_points
    };
  } catch (error) {
    console.error('[StatPointAllocationService] Error previewing allocation:', error);
    return {
      success: false,
      error: 'Failed to preview allocation',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Build Template Functions
// ============================================

/**
 * Get all available build templates
 * @returns {Object} Build templates
 */
function getBuildTemplates() {
  return JSON.parse(JSON.stringify(STAT_CONFIG.buildTemplates));
}

/**
 * Get a specific build template
 * @param {string} templateName - Name of the template
 * @returns {Object|null} Template or null if not found
 */
function getBuildTemplate(templateName) {
  const normalized = templateName?.toLowerCase();
  if (!normalized || !STAT_CONFIG.buildTemplates[normalized]) {
    return null;
  }
  return JSON.parse(JSON.stringify(STAT_CONFIG.buildTemplates[normalized]));
}

/**
 * Allocate points according to a build template
 * @param {number} characterId - Character ID
 * @param {string} templateName - Name of the template
 * @param {number} [pointsToSpend] - Points to spend (default: all available)
 * @returns {Promise<Object>} Allocation result
 */
async function allocateByTemplate(characterId, templateName, pointsToSpend = null) {
  const template = getBuildTemplate(templateName);

  if (!template) {
    return {
      success: false,
      error: `Unknown template: ${templateName}. Available: ${Object.keys(STAT_CONFIG.buildTemplates).join(', ')}`,
      errorCode: 'UNKNOWN_TEMPLATE'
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

    const availablePoints = character.stat_points || 0;
    const toSpend = pointsToSpend !== null ? Math.min(pointsToSpend, availablePoints) : availablePoints;

    if (toSpend <= 0) {
      return {
        success: false,
        error: 'No stat points available',
        errorCode: 'NO_POINTS'
      };
    }

    // Calculate distribution based on template ratios
    const distribution = template.distribution;
    const totalRatio = Object.values(distribution).reduce((sum, v) => sum + v, 0);

    const allocations = {};
    let allocated = 0;

    // First pass: proportional distribution
    for (const [stat, ratio] of Object.entries(distribution)) {
      const points = Math.floor((ratio / totalRatio) * toSpend);
      if (points > 0) {
        allocations[stat] = points;
        allocated += points;
      }
    }

    // Second pass: distribute remaining points by priority
    let remaining = toSpend - allocated;
    const statsByRatio = Object.entries(distribution)
      .sort((a, b) => b[1] - a[1])
      .map(([stat]) => stat);

    let index = 0;
    while (remaining > 0) {
      const stat = statsByRatio[index % statsByRatio.length];
      allocations[stat] = (allocations[stat] || 0) + 1;
      remaining--;
      index++;
    }

    // Execute the allocation
    const result = await allocateMultipleStats(characterId, allocations);

    if (result.success) {
      result.templateUsed = template.name;
      result.templateDescription = template.description;
    }

    return result;
  } catch (error) {
    console.error('[StatPointAllocationService] Error allocating by template:', error);
    return {
      success: false,
      error: 'Failed to allocate by template',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Respec Functions
// ============================================

/**
 * Calculate respec cost for a character
 * @param {number} level - Character level
 * @param {number} respecCount - Number of times character has respec'd
 * @returns {Object} Respec cost info
 */
function calculateRespecCost(level, respecCount = 0) {
  if (respecCount < STAT_CONFIG.respec.freeRespecCount) {
    return {
      cost: 0,
      isFree: true,
      freeRespecsRemaining: STAT_CONFIG.respec.freeRespecCount - respecCount
    };
  }

  const baseCost = STAT_CONFIG.respec.baseCostCopper;
  const levelCost = level * STAT_CONFIG.respec.costPerLevel;
  const totalCost = baseCost + levelCost;

  return {
    cost: totalCost,
    isFree: false,
    freeRespecsRemaining: 0,
    formatted: formatCurrency(totalCost)
  };
}

/**
 * Reset all allocated stat points
 * @param {number} characterId - Character ID
 * @param {boolean} [force=false] - Skip cost check (admin use)
 * @returns {Promise<Object>} Respec result
 */
async function respecStats(characterId, force = false) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT c.id, c.name, c.level, c.stat_points, c.allocated_stats_json,
              c.max_health, c.max_mana, c.copper, c.respec_count, c.last_respec_at
       FROM characters c
       WHERE c.id = ?`,
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const totalAllocated = Object.values(allocatedStats).reduce((sum, val) => sum + val, 0);

    if (totalAllocated === 0) {
      return {
        success: false,
        error: 'No stat points to reset',
        errorCode: 'NOTHING_TO_RESET'
      };
    }

    // Check cooldown
    if (!force && STAT_CONFIG.respec.cooldownHours > 0 && character.last_respec_at) {
      const lastRespec = new Date(character.last_respec_at);
      const cooldownEnd = new Date(lastRespec.getTime() + STAT_CONFIG.respec.cooldownHours * 60 * 60 * 1000);
      const now = new Date();

      if (now < cooldownEnd) {
        const hoursRemaining = Math.ceil((cooldownEnd - now) / (60 * 60 * 1000));
        return {
          success: false,
          error: `Respec on cooldown. ${hoursRemaining} hours remaining.`,
          errorCode: 'RESPEC_COOLDOWN',
          cooldownEndsAt: cooldownEnd.toISOString(),
          hoursRemaining
        };
      }
    }

    // Calculate cost
    const respecCount = character.respec_count || 0;
    const costInfo = calculateRespecCost(character.level, respecCount);

    if (!force && !costInfo.isFree) {
      const characterCopper = character.copper || 0;
      if (characterCopper < costInfo.cost) {
        return {
          success: false,
          error: `Not enough gold. Required: ${costInfo.formatted}, Have: ${formatCurrency(characterCopper)}`,
          errorCode: 'INSUFFICIENT_FUNDS',
          requiredCopper: costInfo.cost,
          availableCopper: characterCopper
        };
      }
    }

    // Calculate health/mana reduction from losing allocated constitution/wisdom/intelligence
    let healthReduction = 0;
    let manaReduction = 0;

    for (const [stat, points] of Object.entries(allocatedStats)) {
      if (STAT_CONFIG.derivedStatBonuses[stat]) {
        const bonuses = STAT_CONFIG.derivedStatBonuses[stat];
        if (bonuses.maxHealth) healthReduction += bonuses.maxHealth * points;
        if (bonuses.maxMana) manaReduction += bonuses.maxMana * points;
      }
    }

    const newMaxHealth = Math.max(1, (character.max_health || 100) - healthReduction);
    const newMaxMana = Math.max(0, (character.max_mana || 50) - manaReduction);
    const newStatPoints = (character.stat_points || 0) + totalAllocated;
    const newCopper = force || costInfo.isFree ? (character.copper || 0) : (character.copper || 0) - costInfo.cost;

    // Update character
    await db.query(
      `UPDATE characters
       SET stat_points = ?,
           allocated_stats_json = NULL,
           max_health = ?,
           max_mana = ?,
           copper = ?,
           respec_count = ?,
           last_respec_at = NOW()
       WHERE id = ?`,
      [newStatPoints, newMaxHealth, newMaxMana, newCopper, respecCount + 1, characterId]
    );

    return {
      success: true,
      characterId,
      characterName: character.name,
      pointsRefunded: totalAllocated,
      newStatPoints,
      previousAllocated: allocatedStats,
      costPaid: costInfo.isFree ? 0 : costInfo.cost,
      wasFree: costInfo.isFree,
      respecCount: respecCount + 1,
      derivedStatChanges: {
        maxHealth: { previous: character.max_health, new: newMaxHealth, change: -healthReduction },
        maxMana: { previous: character.max_mana, new: newMaxMana, change: -manaReduction }
      }
    };
  } catch (error) {
    console.error('[StatPointAllocationService] Error respeccing stats:', error);
    return {
      success: false,
      error: 'Failed to respec stats',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Get respec info for a character (cost, cooldown, etc.)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Respec info
 */
async function getRespecInfo(characterId) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    const character = await db.queryOne(
      `SELECT id, name, level, stat_points, allocated_stats_json, copper,
              respec_count, last_respec_at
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

    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);
    const totalAllocated = Object.values(allocatedStats).reduce((sum, val) => sum + val, 0);
    const respecCount = character.respec_count || 0;
    const costInfo = calculateRespecCost(character.level, respecCount);

    // Check cooldown
    let onCooldown = false;
    let cooldownEndsAt = null;
    let hoursRemaining = 0;

    if (STAT_CONFIG.respec.cooldownHours > 0 && character.last_respec_at) {
      const lastRespec = new Date(character.last_respec_at);
      cooldownEndsAt = new Date(lastRespec.getTime() + STAT_CONFIG.respec.cooldownHours * 60 * 60 * 1000);
      const now = new Date();

      if (now < cooldownEndsAt) {
        onCooldown = true;
        hoursRemaining = Math.ceil((cooldownEndsAt - now) / (60 * 60 * 1000));
      }
    }

    return {
      success: true,
      characterId,
      characterName: character.name,
      level: character.level,
      totalAllocated,
      allocatedStats,
      canRespec: totalAllocated > 0 && !onCooldown && (costInfo.isFree || (character.copper || 0) >= costInfo.cost),
      respecCount,
      cost: costInfo,
      currentCopper: character.copper || 0,
      currentCopperFormatted: formatCurrency(character.copper || 0),
      onCooldown,
      cooldownEndsAt: cooldownEndsAt?.toISOString() || null,
      hoursRemaining,
      cooldownHours: STAT_CONFIG.respec.cooldownHours
    };
  } catch (error) {
    console.error('[StatPointAllocationService] Error getting respec info:', error);
    return {
      success: false,
      error: 'Failed to get respec info',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

// ============================================
// Effective Stats Calculation
// ============================================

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
    let classStats = {};
    try {
      const classService = require('./classService');
      const classData = await classService.getClassByName(character.class);
      classStats = classService.calculateStartingStats(classData?.startingStats || {});
    } catch (e) {
      // Class service may not be available
      classStats = { strength: 10, agility: 10, intelligence: 10, wisdom: 10, constitution: 10, charisma: 10 };
    }

    // Get race bonuses
    let raceBonuses = {};
    try {
      const raceService = require('./raceService');
      const raceData = await raceService.getRaceByName(character.race);
      raceBonuses = raceData?.statBonuses || {};
    } catch (e) {
      // Race service may not be available
    }

    // Get allocated stats
    const allocatedStats = levelUpHandler.parseAllocatedStats(character.allocated_stats_json);

    // Calculate effective stats
    const effectiveStats = {};
    const breakdown = {};

    for (const stat of STAT_CONFIG.allocatableStats) {
      const base = classStats[stat] || 10;
      const raceBonus = raceBonuses[stat] || 0;
      const allocated = allocatedStats[stat] || 0;
      const total = base + raceBonus + allocated;

      effectiveStats[stat] = total;
      breakdown[stat] = {
        base,
        raceBonus,
        allocated,
        total,
        displayName: capitalize(stat),
        abbreviation: STAT_CONFIG.statAbbreviations[stat]
      };
    }

    // Add derived stats
    effectiveStats.maxHealth = character.max_health || 100;
    effectiveStats.maxMana = character.max_mana || 50;

    return {
      success: true,
      characterId,
      characterName: character.name,
      level: character.level,
      race: character.race,
      class: character.class,
      effectiveStats,
      breakdown,
      maxHealth: character.max_health || 100,
      maxMana: character.max_mana || 50
    };
  } catch (error) {
    console.error('[StatPointAllocationService] Error getting effective stats:', error);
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
 * Capitalize first letter
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Format currency (copper to gold/silver/copper)
 * @param {number} copper - Amount in copper
 * @returns {string} Formatted currency string
 */
function formatCurrency(copper) {
  if (!copper || copper <= 0) return '0 copper';

  const gold = Math.floor(copper / 10000);
  const silver = Math.floor((copper % 10000) / 100);
  const remainingCopper = copper % 100;

  const parts = [];
  if (gold > 0) parts.push(`${gold} gold`);
  if (silver > 0) parts.push(`${silver} silver`);
  if (remainingCopper > 0 || parts.length === 0) parts.push(`${remainingCopper} copper`);

  return parts.join(', ');
}

/**
 * Format stat allocation result for display
 * @param {Object} result - Allocation result
 * @returns {string} Formatted message
 */
function formatAllocationResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Allocation failed';
  }

  const lines = [];

  lines.push('=== Stat Points Allocated ===');
  lines.push('');

  if (result.stat) {
    // Single allocation
    lines.push(`${result.statDisplayName}: ${result.previousValue} → ${result.newValue} (+${result.pointsAllocated})`);
  } else if (result.changes) {
    // Multiple allocations
    for (const [stat, change] of Object.entries(result.changes)) {
      lines.push(`${change.displayName}: ${change.previousValue} → ${change.newValue} (+${change.pointsAdded})`);
    }
  }

  // Show derived stat changes
  if (result.derivedStatChanges) {
    if (result.derivedStatChanges.maxHealth) {
      lines.push(`Max Health: +${result.derivedStatChanges.maxHealth.change} (now ${result.derivedStatChanges.maxHealth.newValue})`);
    }
    if (result.derivedStatChanges.maxMana) {
      lines.push(`Max Mana: +${result.derivedStatChanges.maxMana.change} (now ${result.derivedStatChanges.maxMana.newValue})`);
    }
  }

  lines.push('');
  lines.push(`Remaining points: ${result.remainingPoints}`);

  if (result.templateUsed) {
    lines.push(`Template: ${result.templateUsed}`);
  }

  return lines.join('\n');
}

/**
 * Format stat status for display
 * @param {Object} status - Stat status result
 * @returns {string} Formatted status
 */
function formatStatStatus(status) {
  if (!status || !status.success) {
    return status?.error || 'Could not retrieve stats.';
  }

  const lines = [];

  lines.push(`=== ${status.characterName}'s Stats ===`);
  lines.push(`Level ${status.level} ${capitalize(status.race)} ${capitalize(status.class)}`);
  lines.push('');

  // Show unallocated points prominently if any
  if (status.unallocatedPoints > 0) {
    lines.push(`*** ${status.unallocatedPoints} UNALLOCATED STAT POINTS ***`);
    lines.push('');
  }

  // Show allocated stats
  lines.push('-- Allocated Stats --');
  for (const stat of STAT_CONFIG.allocatableStats) {
    const info = status.statDetails[stat];
    const allocated = status.allocatedStats[stat] || 0;
    const bar = generateStatBar(allocated, STAT_CONFIG.maxPointsPerStat);
    lines.push(`  ${info.abbreviation}: ${allocated.toString().padStart(3)} ${bar}`);
  }

  lines.push('');
  lines.push(`Total Allocated: ${status.totalAllocated}`);
  lines.push(`Max Health: ${status.maxHealth} | Max Mana: ${status.maxMana}`);

  return lines.join('\n');
}

/**
 * Generate a visual bar for stat display
 * @param {number} value - Current value
 * @param {number} max - Maximum value
 * @param {number} width - Bar width in characters
 * @returns {string} Visual bar
 */
function generateStatBar(value, max, width = 20) {
  const percentage = Math.min(1, value / max);
  const filled = Math.floor(percentage * width);
  const empty = width - filled;
  return '[' + '█'.repeat(filled) + '░'.repeat(empty) + ']';
}

/**
 * Format respec result for display
 * @param {Object} result - Respec result
 * @returns {string} Formatted message
 */
function formatRespecResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Respec failed';
  }

  const lines = [];

  lines.push('=== Stats Reset ===');
  lines.push('');
  lines.push(`${result.pointsRefunded} stat points have been refunded!`);
  lines.push(`You now have ${result.newStatPoints} unallocated points.`);

  if (!result.wasFree) {
    lines.push(`Cost: ${formatCurrency(result.costPaid)}`);
  } else {
    lines.push('(Free respec used)');
  }

  if (result.derivedStatChanges.maxHealth.change !== 0) {
    lines.push(`Max Health: ${result.derivedStatChanges.maxHealth.previous} → ${result.derivedStatChanges.maxHealth.new}`);
  }
  if (result.derivedStatChanges.maxMana.change !== 0) {
    lines.push(`Max Mana: ${result.derivedStatChanges.maxMana.previous} → ${result.derivedStatChanges.maxMana.new}`);
  }

  lines.push('');
  lines.push(`Total respecs used: ${result.respecCount}`);

  return lines.join('\n');
}

// ============================================
// Configuration Management
// ============================================

/**
 * Get current configuration
 * @returns {Object} Configuration copy
 */
function getConfig() {
  return JSON.parse(JSON.stringify(STAT_CONFIG));
}

/**
 * Update configuration
 * @param {Object} newValues - New configuration values
 */
function setConfig(newValues) {
  Object.assign(STAT_CONFIG, newValues);
}

/**
 * Get stat info (description, abbreviation)
 * @param {string} statName - Stat name
 * @returns {Object|null} Stat info or null
 */
function getStatInfo(statName) {
  const normalized = normalizeStat(statName);
  if (!normalized) return null;

  return {
    name: normalized,
    displayName: capitalize(normalized),
    abbreviation: STAT_CONFIG.statAbbreviations[normalized],
    description: STAT_CONFIG.statDescriptions[normalized],
    maxPoints: STAT_CONFIG.maxPointsPerStat,
    derivedBonuses: STAT_CONFIG.derivedStatBonuses[normalized] || null
  };
}

/**
 * Get all allocatable stats with their info
 * @returns {Array} Array of stat info objects
 */
function getAllStats() {
  return STAT_CONFIG.allocatableStats.map(stat => getStatInfo(stat));
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Configuration
  STAT_CONFIG,
  getConfig,
  setConfig,

  // Validation
  isValidStat,
  normalizeStat,
  validateAllocation,

  // Core allocation
  getStatStatus,
  allocateStat,
  allocateMultipleStats,

  // Preview
  previewAllocation,

  // Templates
  getBuildTemplates,
  getBuildTemplate,
  allocateByTemplate,

  // Respec
  calculateRespecCost,
  respecStats,
  getRespecInfo,

  // Effective stats
  getEffectiveStats,

  // Stat info
  getStatInfo,
  getAllStats,

  // Formatting
  formatAllocationResult,
  formatStatStatus,
  formatRespecResult,
  formatCurrency,
  generateStatBar,
  capitalize
};
