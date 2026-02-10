/**
 * Experience Gain Service
 * Unified experience gain calculator for character level experience
 * Handles experience from combat, quests, and crafting sources
 */

const db = require('../database');

// ============================================
// Experience Source Types
// ============================================

const EXP_SOURCES = {
  COMBAT: 'combat',
  QUEST: 'quest',
  CRAFTING: 'crafting'
};

// ============================================
// Experience Configuration
// ============================================

const EXP_CONFIG = {
  // Combat experience base values
  combat: {
    baseExpPerLevel: 25,           // Base exp per NPC level
    levelBonusFactor: 0.1,         // +10% per level if NPC is higher
    levelPenaltyFactor: 0.05,      // -5% per level if NPC is lower
    maxLevelBonus: 2.0,            // Maximum 200% bonus
    minLevelPenalty: 0.1,          // Minimum 10% exp (90% max penalty)
    criticalHitBonus: 0.05,        // +5% per critical hit
    noHitsTakenBonus: 0.1,         // +10% if took no damage
    lowHealthBonus: 0.15,          // +15% if finished with < 25% health
    healthBonusThreshold: 25,      // Health % threshold for low health bonus
    minExp: 1,
    maxExp: 10000
  },

  // Quest experience base values
  quest: {
    // Base exp by quest difficulty tier
    tierMultipliers: {
      trivial: 25,
      easy: 50,
      normal: 100,
      hard: 200,
      epic: 500,
      legendary: 1000
    },
    // Level scaling for quests
    levelScaling: 10,              // Base exp * (playerLevel * levelScaling / 10)
    minLevelScale: 0.5,            // Minimum 50% of base
    maxLevelScale: 3.0,            // Maximum 300% of base
    // Completion bonuses
    firstTimeBonus: 0.5,           // +50% for first completion
    speedBonus: 0.25,              // +25% for fast completion (optional)
    optionalObjectivesBonus: 0.1,  // +10% per optional objective
    maxOptionalBonus: 0.5,         // Maximum 50% from optionals
    minExp: 5,
    maxExp: 50000
  },

  // Crafting experience base values
  crafting: {
    // Base exp by recipe difficulty
    difficultyMultipliers: {
      trivial: 5,
      easy: 15,
      normal: 30,
      hard: 60,
      expert: 100,
      master: 200
    },
    // Quality bonuses
    qualityBonuses: {
      failure: 0.1,               // 10% exp on failure
      normal: 1.0,                // 100% on normal quality
      exceptional: 1.5,           // 150% on exceptional
      masterwork: 2.0             // 200% on masterwork
    },
    // Skill level vs recipe level scaling
    skillPenaltyFactor: 0.05,     // -5% per skill level above recipe
    maxSkillPenalty: 0.9,         // Maximum 90% penalty (10% minimum)
    firstCraftBonus: 0.5,         // +50% for first time crafting recipe
    minExp: 1,
    maxExp: 5000
  },

  // Global modifiers
  global: {
    restBonus: 0.5,               // +50% with rest bonus active
    eventBonus: 0.0,              // Event bonus (adjustable)
    partyBonus: 0.1,              // +10% per party member (up to 50%)
    maxPartyBonus: 0.5,
    guildBonus: 0.05              // +5% guild experience bonus
  }
};

// ============================================
// Combat Experience Calculator
// ============================================

/**
 * Calculate experience gained from combat victory
 * @param {Object} params - Combat parameters
 * @param {number} params.playerLevel - Player's current level
 * @param {number} params.npcLevel - NPC's level
 * @param {number} [params.npcMaxHealth=50] - NPC's max health
 * @param {number} [params.npcAttack=5] - NPC's attack stat
 * @param {Object} [params.combatStats={}] - Combat performance stats
 * @param {number} [params.combatStats.criticalHits=0] - Number of critical hits
 * @param {number} [params.combatStats.damageTaken] - Damage taken during combat
 * @param {number} [params.combatStats.healthPercent] - Health % at end of combat
 * @param {Object} [params.bonuses={}] - Additional bonuses
 * @returns {Object} Experience calculation result
 */
function calculateCombatExperience(params = {}) {
  const {
    playerLevel = 1,
    npcLevel = 1,
    npcMaxHealth = 50,
    npcAttack = 5,
    combatStats = {},
    bonuses = {}
  } = params;

  const config = EXP_CONFIG.combat;

  // Calculate base experience from NPC stats
  let baseExp = npcLevel * config.baseExpPerLevel;
  baseExp += Math.floor(npcMaxHealth / 10);
  baseExp += Math.floor(npcAttack / 2);

  // Calculate level difference modifier
  const levelDiff = npcLevel - playerLevel;
  let levelModifier = 1.0;

  if (levelDiff > 0) {
    // NPC is higher level - bonus exp
    const bonus = levelDiff * config.levelBonusFactor;
    levelModifier = Math.min(1.0 + bonus, config.maxLevelBonus);
  } else if (levelDiff < 0) {
    // NPC is lower level - penalty
    const penalty = Math.abs(levelDiff) * config.levelPenaltyFactor;
    levelModifier = Math.max(1.0 - penalty, config.minLevelPenalty);
  }

  // Calculate performance modifier
  let performanceModifier = 1.0;

  if (combatStats.criticalHits) {
    performanceModifier += combatStats.criticalHits * config.criticalHitBonus;
  }

  if (combatStats.damageTaken !== undefined && combatStats.damageTaken === 0) {
    performanceModifier += config.noHitsTakenBonus;
  }

  if (combatStats.healthPercent !== undefined &&
      combatStats.healthPercent < config.healthBonusThreshold) {
    performanceModifier += config.lowHealthBonus;
  }

  // Calculate global bonuses
  const globalBonus = calculateGlobalBonus(bonuses);

  // Calculate final experience
  let totalExp = baseExp * levelModifier * performanceModifier * globalBonus;
  totalExp = Math.floor(totalExp);
  totalExp = Math.max(config.minExp, Math.min(config.maxExp, totalExp));

  return {
    source: EXP_SOURCES.COMBAT,
    baseExp,
    levelModifier: parseFloat(levelModifier.toFixed(2)),
    performanceModifier: parseFloat(performanceModifier.toFixed(2)),
    globalBonus: parseFloat(globalBonus.toFixed(2)),
    totalExp,
    breakdown: {
      base: baseExp,
      afterLevel: Math.floor(baseExp * levelModifier),
      afterPerformance: Math.floor(baseExp * levelModifier * performanceModifier),
      final: totalExp
    },
    metadata: {
      playerLevel,
      npcLevel,
      levelDiff
    }
  };
}

// ============================================
// Quest Experience Calculator
// ============================================

/**
 * Calculate experience gained from quest completion
 * @param {Object} params - Quest parameters
 * @param {number} params.playerLevel - Player's current level
 * @param {string} [params.difficulty='normal'] - Quest difficulty tier
 * @param {number} [params.questLevel] - Quest's target level (optional, defaults to player level)
 * @param {boolean} [params.firstCompletion=false] - Is this first time completing quest
 * @param {boolean} [params.speedBonus=false] - Was quest completed quickly
 * @param {number} [params.optionalObjectives=0] - Number of optional objectives completed
 * @param {number} [params.totalOptionals=0] - Total optional objectives
 * @param {number} [params.baseReward] - Override base exp reward from quest data
 * @param {Object} [params.bonuses={}] - Additional bonuses
 * @returns {Object} Experience calculation result
 */
function calculateQuestExperience(params = {}) {
  const {
    playerLevel = 1,
    difficulty = 'normal',
    questLevel,
    firstCompletion = false,
    speedBonus = false,
    optionalObjectives = 0,
    totalOptionals = 0,
    baseReward,
    bonuses = {}
  } = params;

  const config = EXP_CONFIG.quest;

  // Calculate base experience from difficulty tier or use provided base
  let baseExp;
  if (baseReward !== undefined && baseReward > 0) {
    baseExp = baseReward;
  } else {
    const diffLower = difficulty.toLowerCase();
    baseExp = config.tierMultipliers[diffLower] || config.tierMultipliers.normal;
  }

  // Apply level scaling
  const effectiveQuestLevel = questLevel || playerLevel;
  let levelScale = (playerLevel * config.levelScaling) / 10;
  levelScale = Math.max(config.minLevelScale, Math.min(config.maxLevelScale, levelScale));

  // Calculate completion bonuses
  let completionBonus = 1.0;

  if (firstCompletion) {
    completionBonus += config.firstTimeBonus;
  }

  if (speedBonus) {
    completionBonus += config.speedBonus;
  }

  // Calculate optional objectives bonus
  if (optionalObjectives > 0 && totalOptionals > 0) {
    const optionalPercent = optionalObjectives / totalOptionals;
    const optionalBonus = optionalPercent * config.maxOptionalBonus;
    completionBonus += Math.min(optionalBonus, config.maxOptionalBonus);
  }

  // Calculate global bonuses
  const globalBonus = calculateGlobalBonus(bonuses);

  // Calculate final experience
  let totalExp = baseExp * levelScale * completionBonus * globalBonus;
  totalExp = Math.floor(totalExp);
  totalExp = Math.max(config.minExp, Math.min(config.maxExp, totalExp));

  return {
    source: EXP_SOURCES.QUEST,
    baseExp,
    levelScale: parseFloat(levelScale.toFixed(2)),
    completionBonus: parseFloat(completionBonus.toFixed(2)),
    globalBonus: parseFloat(globalBonus.toFixed(2)),
    totalExp,
    breakdown: {
      base: baseExp,
      afterLevelScale: Math.floor(baseExp * levelScale),
      afterCompletion: Math.floor(baseExp * levelScale * completionBonus),
      final: totalExp
    },
    metadata: {
      playerLevel,
      difficulty,
      questLevel: effectiveQuestLevel,
      firstCompletion,
      optionalObjectives,
      totalOptionals
    }
  };
}

// ============================================
// Crafting Experience Calculator
// ============================================

/**
 * Calculate experience gained from crafting
 * @param {Object} params - Crafting parameters
 * @param {number} params.playerLevel - Player's current level
 * @param {number} [params.skillLevel=1] - Player's crafting skill level
 * @param {number} [params.recipeLevel=1] - Recipe difficulty level
 * @param {string} [params.difficulty='normal'] - Recipe difficulty tier
 * @param {string} [params.quality='normal'] - Result quality
 * @param {boolean} [params.firstCraft=false] - First time crafting this recipe
 * @param {number} [params.baseReward] - Override base exp reward from recipe data
 * @param {Object} [params.bonuses={}] - Additional bonuses
 * @returns {Object} Experience calculation result
 */
function calculateCraftingExperience(params = {}) {
  const {
    playerLevel = 1,
    skillLevel = 1,
    recipeLevel = 1,
    difficulty = 'normal',
    quality = 'normal',
    firstCraft = false,
    baseReward,
    bonuses = {}
  } = params;

  const config = EXP_CONFIG.crafting;

  // Calculate base experience from difficulty tier or use provided base
  let baseExp;
  if (baseReward !== undefined && baseReward > 0) {
    baseExp = baseReward;
  } else {
    const diffLower = difficulty.toLowerCase();
    baseExp = config.difficultyMultipliers[diffLower] || config.difficultyMultipliers.normal;
  }

  // Calculate skill level modifier (penalty if over-leveled for recipe)
  let skillModifier = 1.0;
  const skillDiff = skillLevel - recipeLevel;

  if (skillDiff > 0) {
    // Skill higher than recipe - apply penalty
    const penalty = skillDiff * config.skillPenaltyFactor;
    skillModifier = Math.max(1.0 - penalty, 1.0 - config.maxSkillPenalty);
  }

  // Calculate quality modifier
  const qualityLower = quality.toLowerCase();
  const qualityModifier = config.qualityBonuses[qualityLower] || config.qualityBonuses.normal;

  // Calculate first craft bonus
  let firstCraftMod = 1.0;
  if (firstCraft) {
    firstCraftMod += config.firstCraftBonus;
  }

  // Calculate global bonuses
  const globalBonus = calculateGlobalBonus(bonuses);

  // Calculate final experience
  let totalExp = baseExp * skillModifier * qualityModifier * firstCraftMod * globalBonus;
  totalExp = Math.floor(totalExp);
  totalExp = Math.max(config.minExp, Math.min(config.maxExp, totalExp));

  return {
    source: EXP_SOURCES.CRAFTING,
    baseExp,
    skillModifier: parseFloat(skillModifier.toFixed(2)),
    qualityModifier: parseFloat(qualityModifier.toFixed(2)),
    firstCraftBonus: parseFloat(firstCraftMod.toFixed(2)),
    globalBonus: parseFloat(globalBonus.toFixed(2)),
    totalExp,
    breakdown: {
      base: baseExp,
      afterSkill: Math.floor(baseExp * skillModifier),
      afterQuality: Math.floor(baseExp * skillModifier * qualityModifier),
      afterFirstCraft: Math.floor(baseExp * skillModifier * qualityModifier * firstCraftMod),
      final: totalExp
    },
    metadata: {
      playerLevel,
      skillLevel,
      recipeLevel,
      difficulty,
      quality,
      firstCraft
    }
  };
}

// ============================================
// Global Bonus Calculator
// ============================================

/**
 * Calculate combined global bonuses
 * @param {Object} bonuses - Active bonuses
 * @param {boolean} [bonuses.restBonus=false] - Rest bonus active
 * @param {number} [bonuses.eventBonus=0] - Current event bonus multiplier
 * @param {number} [bonuses.partyMembers=0] - Number of party members
 * @param {boolean} [bonuses.guildBonus=false] - Guild experience bonus active
 * @param {number} [bonuses.customBonus=0] - Any additional custom bonus
 * @returns {number} Combined bonus multiplier
 */
function calculateGlobalBonus(bonuses = {}) {
  const config = EXP_CONFIG.global;
  let totalBonus = 1.0;

  if (bonuses.restBonus) {
    totalBonus += config.restBonus;
  }

  if (bonuses.eventBonus) {
    totalBonus += bonuses.eventBonus;
  }

  if (bonuses.partyMembers && bonuses.partyMembers > 0) {
    const partyBonus = Math.min(
      bonuses.partyMembers * config.partyBonus,
      config.maxPartyBonus
    );
    totalBonus += partyBonus;
  }

  if (bonuses.guildBonus) {
    totalBonus += config.guildBonus;
  }

  if (bonuses.customBonus) {
    totalBonus += bonuses.customBonus;
  }

  return totalBonus;
}

// ============================================
// Experience Award Functions
// ============================================

/**
 * Award experience to a character
 * @param {number} characterId - Character ID
 * @param {number} expAmount - Amount of experience to award
 * @param {string} source - Experience source (combat, quest, crafting)
 * @param {Object} [metadata={}] - Additional metadata for logging
 * @returns {Promise<Object>} Award result
 */
async function awardExperience(characterId, expAmount, source, metadata = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!expAmount || expAmount <= 0) {
    return {
      success: false,
      error: 'Invalid experience amount',
      errorCode: 'INVALID_EXP'
    };
  }

  try {
    // Get character's current data
    const character = await db.queryOne(
      'SELECT id, name, level, exp FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const previousExp = character.exp || 0;
    const newExp = previousExp + expAmount;

    // Update experience in database
    await db.query(
      'UPDATE characters SET exp = ? WHERE id = ?',
      [newExp, characterId]
    );

    return {
      success: true,
      characterId,
      characterName: character.name,
      characterLevel: character.level,
      source,
      previousExp,
      expGained: expAmount,
      newExp,
      metadata,
      message: `You gained ${expAmount} experience!`
    };
  } catch (error) {
    console.error('[ExperienceGain] Error awarding experience:', error);
    return {
      success: false,
      error: 'Failed to award experience',
      errorCode: 'DATABASE_ERROR'
    };
  }
}

/**
 * Calculate and award combat experience
 * @param {number} characterId - Character ID
 * @param {Object} params - Combat parameters (see calculateCombatExperience)
 * @returns {Promise<Object>} Award result with calculation details
 */
async function awardCombatExperience(characterId, params) {
  const calculation = calculateCombatExperience(params);
  const result = await awardExperience(
    characterId,
    calculation.totalExp,
    EXP_SOURCES.COMBAT,
    calculation.metadata
  );

  return {
    ...result,
    calculation
  };
}

/**
 * Calculate and award quest experience
 * @param {number} characterId - Character ID
 * @param {Object} params - Quest parameters (see calculateQuestExperience)
 * @returns {Promise<Object>} Award result with calculation details
 */
async function awardQuestExperience(characterId, params) {
  const calculation = calculateQuestExperience(params);
  const result = await awardExperience(
    characterId,
    calculation.totalExp,
    EXP_SOURCES.QUEST,
    calculation.metadata
  );

  return {
    ...result,
    calculation
  };
}

/**
 * Calculate and award crafting experience
 * @param {number} characterId - Character ID
 * @param {Object} params - Crafting parameters (see calculateCraftingExperience)
 * @returns {Promise<Object>} Award result with calculation details
 */
async function awardCraftingExperience(characterId, params) {
  const calculation = calculateCraftingExperience(params);
  const result = await awardExperience(
    characterId,
    calculation.totalExp,
    EXP_SOURCES.CRAFTING,
    calculation.metadata
  );

  return {
    ...result,
    calculation
  };
}

// ============================================
// Batch Award Functions
// ============================================

/**
 * Award experience from multiple sources at once
 * @param {number} characterId - Character ID
 * @param {Array<{source: string, params: Object}>} awards - Array of experience awards
 * @returns {Promise<Object>} Combined award result
 */
async function awardMultipleExperience(characterId, awards) {
  if (!characterId || !Array.isArray(awards) || awards.length === 0) {
    return {
      success: false,
      error: 'Invalid parameters',
      errorCode: 'INVALID_PARAMS'
    };
  }

  const results = [];
  let totalExpGained = 0;

  for (const award of awards) {
    let result;

    switch (award.source) {
      case EXP_SOURCES.COMBAT:
        result = await awardCombatExperience(characterId, award.params);
        break;
      case EXP_SOURCES.QUEST:
        result = await awardQuestExperience(characterId, award.params);
        break;
      case EXP_SOURCES.CRAFTING:
        result = await awardCraftingExperience(characterId, award.params);
        break;
      default:
        result = {
          success: false,
          error: `Unknown source: ${award.source}`,
          errorCode: 'UNKNOWN_SOURCE'
        };
    }

    results.push(result);
    if (result.success) {
      totalExpGained += result.expGained;
    }
  }

  const successCount = results.filter(r => r.success).length;

  return {
    success: successCount === awards.length,
    partialSuccess: successCount > 0 && successCount < awards.length,
    totalExpGained,
    results,
    successCount,
    failureCount: awards.length - successCount
  };
}

// ============================================
// Preview Functions
// ============================================

/**
 * Preview experience gain without awarding (for UI display)
 * @param {string} source - Experience source
 * @param {Object} params - Parameters for calculation
 * @returns {Object} Calculation preview
 */
function previewExperienceGain(source, params) {
  switch (source) {
    case EXP_SOURCES.COMBAT:
      return calculateCombatExperience(params);
    case EXP_SOURCES.QUEST:
      return calculateQuestExperience(params);
    case EXP_SOURCES.CRAFTING:
      return calculateCraftingExperience(params);
    default:
      return {
        source: 'unknown',
        totalExp: 0,
        error: `Unknown source: ${source}`
      };
  }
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

  const lines = [];

  // Source-specific header
  switch (result.source) {
    case EXP_SOURCES.COMBAT:
      lines.push('*** VICTORY! ***');
      break;
    case EXP_SOURCES.QUEST:
      lines.push('*** QUEST COMPLETE! ***');
      break;
    case EXP_SOURCES.CRAFTING:
      lines.push('*** CRAFTING SUCCESS! ***');
      break;
    default:
      lines.push('*** EXPERIENCE GAINED! ***');
  }

  lines.push(`Experience gained: +${result.expGained} XP`);
  lines.push(`Total experience: ${result.newExp} XP`);

  // Add breakdown if available
  if (result.calculation) {
    const calc = result.calculation;
    const modifiers = [];

    if (calc.levelModifier && calc.levelModifier !== 1.0) {
      const pct = Math.round((calc.levelModifier - 1) * 100);
      modifiers.push(pct >= 0 ? `+${pct}% level` : `${pct}% level`);
    }

    if (calc.performanceModifier && calc.performanceModifier !== 1.0) {
      const pct = Math.round((calc.performanceModifier - 1) * 100);
      modifiers.push(`+${pct}% performance`);
    }

    if (calc.completionBonus && calc.completionBonus !== 1.0) {
      const pct = Math.round((calc.completionBonus - 1) * 100);
      modifiers.push(`+${pct}% completion`);
    }

    if (calc.qualityModifier && calc.qualityModifier !== 1.0) {
      const pct = Math.round((calc.qualityModifier - 1) * 100);
      if (pct !== 0) {
        modifiers.push(pct >= 0 ? `+${pct}% quality` : `${pct}% quality`);
      }
    }

    if (calc.globalBonus && calc.globalBonus !== 1.0) {
      const pct = Math.round((calc.globalBonus - 1) * 100);
      modifiers.push(`+${pct}% bonus`);
    }

    if (modifiers.length > 0) {
      lines.push(`(${modifiers.join(', ')})`);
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

  return `+${result.expGained} XP (Total: ${result.newExp})`;
}

// ============================================
// Configuration Management
// ============================================

/**
 * Get current experience configuration
 * @returns {Object} Configuration copy
 */
function getConfig() {
  return JSON.parse(JSON.stringify(EXP_CONFIG));
}

/**
 * Update experience configuration
 * @param {string} section - Config section (combat, quest, crafting, global)
 * @param {Object} newValues - New configuration values
 */
function setConfig(section, newValues) {
  if (EXP_CONFIG[section]) {
    Object.assign(EXP_CONFIG[section], newValues);
  }
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  Object.assign(EXP_CONFIG.combat, {
    baseExpPerLevel: 25,
    levelBonusFactor: 0.1,
    levelPenaltyFactor: 0.05,
    maxLevelBonus: 2.0,
    minLevelPenalty: 0.1,
    criticalHitBonus: 0.05,
    noHitsTakenBonus: 0.1,
    lowHealthBonus: 0.15,
    healthBonusThreshold: 25,
    minExp: 1,
    maxExp: 10000
  });

  Object.assign(EXP_CONFIG.quest, {
    tierMultipliers: {
      trivial: 25,
      easy: 50,
      normal: 100,
      hard: 200,
      epic: 500,
      legendary: 1000
    },
    levelScaling: 10,
    minLevelScale: 0.5,
    maxLevelScale: 3.0,
    firstTimeBonus: 0.5,
    speedBonus: 0.25,
    optionalObjectivesBonus: 0.1,
    maxOptionalBonus: 0.5,
    minExp: 5,
    maxExp: 50000
  });

  Object.assign(EXP_CONFIG.crafting, {
    difficultyMultipliers: {
      trivial: 5,
      easy: 15,
      normal: 30,
      hard: 60,
      expert: 100,
      master: 200
    },
    qualityBonuses: {
      failure: 0.1,
      normal: 1.0,
      exceptional: 1.5,
      masterwork: 2.0
    },
    skillPenaltyFactor: 0.05,
    maxSkillPenalty: 0.9,
    firstCraftBonus: 0.5,
    minExp: 1,
    maxExp: 5000
  });

  Object.assign(EXP_CONFIG.global, {
    restBonus: 0.5,
    eventBonus: 0.0,
    partyBonus: 0.1,
    maxPartyBonus: 0.5,
    guildBonus: 0.05
  });
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  EXP_SOURCES,
  EXP_CONFIG,

  // Experience calculators
  calculateCombatExperience,
  calculateQuestExperience,
  calculateCraftingExperience,
  calculateGlobalBonus,

  // Award functions
  awardExperience,
  awardCombatExperience,
  awardQuestExperience,
  awardCraftingExperience,
  awardMultipleExperience,

  // Preview function
  previewExperienceGain,

  // Formatting
  formatExperienceGain,
  formatExperienceGainCompact,

  // Configuration
  getConfig,
  setConfig,
  resetConfig
};
