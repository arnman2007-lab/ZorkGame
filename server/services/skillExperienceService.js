/**
 * Skill Experience Service
 * Handles experience gain calculation for all skill types
 * Provides centralized experience curve, level calculations, and gain multipliers
 */

const db = require('../database');

// ============================================
// Skill Categories and Types
// ============================================

const SKILL_CATEGORIES = {
  COMBAT: 'combat',
  CRAFTING: 'crafting',
  GATHERING: 'gathering',
  MAGIC: 'magic',
  UTILITY: 'utility'
};

// All skill types organized by category
const SKILL_TYPES = {
  // Combat skills (weapon-based)
  swords: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Swords' },
  daggers: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Daggers' },
  axes: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Axes' },
  maces: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Maces' },
  two_handed_swords: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Two-Handed Swords' },
  two_handed_axes: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Two-Handed Axes' },
  bows: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Bows' },
  crossbows: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Crossbows' },
  thrown_weapons: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Thrown Weapons' },
  staves: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Staves' },
  wands: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Wands' },
  unarmed_combat: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Unarmed Combat' },
  melee_combat: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Melee Combat' },
  defense: { category: SKILL_CATEGORIES.COMBAT, displayName: 'Defense' },

  // Crafting skills
  blacksmithing: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Blacksmithing' },
  leatherworking: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Leatherworking' },
  tailoring: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Tailoring' },
  alchemy: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Alchemy' },
  cooking: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Cooking' },
  jewelcrafting: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Jewelcrafting' },
  enchanting: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Enchanting' },
  woodworking: { category: SKILL_CATEGORIES.CRAFTING, displayName: 'Woodworking' },

  // Gathering skills
  mining: { category: SKILL_CATEGORIES.GATHERING, displayName: 'Mining' },
  herbalism: { category: SKILL_CATEGORIES.GATHERING, displayName: 'Herbalism' },
  skinning: { category: SKILL_CATEGORIES.GATHERING, displayName: 'Skinning' },
  fishing: { category: SKILL_CATEGORIES.GATHERING, displayName: 'Fishing' },
  logging: { category: SKILL_CATEGORIES.GATHERING, displayName: 'Logging' },

  // Magic skills
  fire_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Fire Magic' },
  ice_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Ice Magic' },
  lightning_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Lightning Magic' },
  healing_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Healing Magic' },
  arcane_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Arcane Magic' },
  dark_magic: { category: SKILL_CATEGORIES.MAGIC, displayName: 'Dark Magic' },

  // Utility skills
  lockpicking: { category: SKILL_CATEGORIES.UTILITY, displayName: 'Lockpicking' },
  stealth: { category: SKILL_CATEGORIES.UTILITY, displayName: 'Stealth' },
  perception: { category: SKILL_CATEGORIES.UTILITY, displayName: 'Perception' },
  first_aid: { category: SKILL_CATEGORIES.UTILITY, displayName: 'First Aid' },
  survival: { category: SKILL_CATEGORIES.UTILITY, displayName: 'Survival' }
};

// ============================================
// Experience Configuration
// ============================================

// Base experience curve (exponential)
const EXP_CURVE = {
  baseExp: 150,        // Base exp for level 2
  multiplier: 1.13,    // Each level requires 13% more exp than previous
  maxLevel: 100        // Maximum skill level
};

// Category-specific exp multipliers - adjusts how fast each skill type levels
// Combat/magic: 1.0 (frequent use keeps exp per action lower)
// Crafting/gathering: 1.1 (moderate frequency bonus)
// Utility: 1.25 (rare use, so each successful use grants more exp)
const CATEGORY_EXP_MULTIPLIERS = {
  [SKILL_CATEGORIES.COMBAT]: 1.0,
  [SKILL_CATEGORIES.CRAFTING]: 1.1,
  [SKILL_CATEGORIES.GATHERING]: 1.1,
  [SKILL_CATEGORIES.MAGIC]: 1.0,
  [SKILL_CATEGORIES.UTILITY]: 1.25
};

// Activity type base experience values
const ACTIVITY_EXP = {
  // Combat activities
  combat_hit: 10,           // Landing a hit
  combat_critical: 20,      // Critical hit bonus
  combat_kill: 50,          // Defeating an enemy
  combat_defend: 5,         // Successfully blocking/defending

  // Crafting activities
  craft_success: 25,        // Successfully crafting an item
  craft_exceptional: 50,    // Crafting exceptional quality
  craft_masterwork: 100,    // Crafting masterwork quality
  craft_failure: 5,         // Failed craft attempt (small exp)

  // Gathering activities
  gather_basic: 15,         // Gathering common resource
  gather_uncommon: 30,      // Gathering uncommon resource
  gather_rare: 60,          // Gathering rare resource
  gather_epic: 120,         // Gathering epic resource

  // Magic activities
  spell_cast: 15,           // Casting a spell
  spell_powerful: 30,       // Casting a powerful spell
  spell_critical: 20,       // Spell critical effect bonus

  // Utility activities
  utility_success: 20,      // Successfully using utility skill
  utility_critical: 40,     // Critical success on utility skill
  utility_failure: 3        // Failed utility attempt
};

// Difficulty modifiers (multiplied with base exp)
const DIFFICULTY_MODIFIERS = {
  trivial: 0.1,      // Much lower level target/recipe
  easy: 0.5,         // Lower level
  normal: 1.0,       // Appropriate level
  challenging: 1.5,  // Higher level
  hard: 2.0,         // Much higher level
  extreme: 3.0       // Far above level
};

// Skill level thresholds for ranks
const SKILL_RANKS = {
  NOVICE: { min: 1, max: 9 },
  APPRENTICE: { min: 10, max: 24 },
  JOURNEYMAN: { min: 25, max: 49 },
  EXPERT: { min: 50, max: 74 },
  MASTER: { min: 75, max: 99 },
  GRANDMASTER: { min: 100, max: Infinity }
};

// ============================================
// Experience Calculation Functions
// ============================================

/**
 * Calculate experience required for a specific level
 * @param {number} level - Target level
 * @returns {number} Experience required for that level
 */
function getExpForLevel(level) {
  if (level <= 1) return 0;
  if (level > EXP_CURVE.maxLevel) return Infinity;
  return Math.floor(EXP_CURVE.baseExp * Math.pow(EXP_CURVE.multiplier, level - 2));
}

/**
 * Calculate total cumulative experience required to reach a level
 * @param {number} level - Target level
 * @returns {number} Total experience required
 */
function getTotalExpForLevel(level) {
  let total = 0;
  for (let i = 2; i <= level; i++) {
    total += getExpForLevel(i);
  }
  return total;
}

/**
 * Calculate current level from total experience
 * @param {number} totalExp - Total accumulated experience
 * @returns {number} Current level
 */
function getLevelFromExp(totalExp) {
  if (totalExp < 0) return 1;

  let level = 1;
  let expRequired = 0;

  while (level < EXP_CURVE.maxLevel) {
    const nextLevelExp = getExpForLevel(level + 1);
    if (expRequired + nextLevelExp > totalExp) {
      break;
    }
    expRequired += nextLevelExp;
    level++;
  }

  return level;
}

/**
 * Get experience progress within current level
 * @param {number} totalExp - Total accumulated experience
 * @returns {Object} Progress info with current level, exp in level, exp needed
 */
function getExpProgress(totalExp) {
  const currentLevel = getLevelFromExp(totalExp);
  const expForCurrentLevel = getTotalExpForLevel(currentLevel);
  const expForNextLevel = getTotalExpForLevel(currentLevel + 1);
  const expInLevel = totalExp - expForCurrentLevel;
  const expNeeded = expForNextLevel - expForCurrentLevel;
  const progressPercent = expNeeded > 0 ? Math.floor((expInLevel / expNeeded) * 100) : 100;

  return {
    currentLevel,
    expInLevel,
    expNeeded,
    expToNextLevel: expNeeded - expInLevel,
    progressPercent,
    totalExp,
    isMaxLevel: currentLevel >= EXP_CURVE.maxLevel
  };
}

/**
 * Get skill rank from level
 * @param {number} level - Skill level
 * @returns {string} Rank name
 */
function getRankFromLevel(level) {
  if (level >= SKILL_RANKS.GRANDMASTER.min) return 'GRANDMASTER';
  if (level >= SKILL_RANKS.MASTER.min) return 'MASTER';
  if (level >= SKILL_RANKS.EXPERT.min) return 'EXPERT';
  if (level >= SKILL_RANKS.JOURNEYMAN.min) return 'JOURNEYMAN';
  if (level >= SKILL_RANKS.APPRENTICE.min) return 'APPRENTICE';
  return 'NOVICE';
}

/**
 * Get display name for rank
 * @param {string} rank - Rank key
 * @returns {string} Display name
 */
function getRankDisplayName(rank) {
  const displayNames = {
    NOVICE: 'Novice',
    APPRENTICE: 'Apprentice',
    JOURNEYMAN: 'Journeyman',
    EXPERT: 'Expert',
    MASTER: 'Master',
    GRANDMASTER: 'Grandmaster'
  };
  return displayNames[rank] || 'Novice';
}

// ============================================
// Experience Gain Calculator
// ============================================

/**
 * Calculate experience gain for an activity
 * @param {Object} options - Calculation options
 * @param {string} options.activityType - Type of activity (combat_hit, craft_success, etc.)
 * @param {number} [options.skillLevel=1] - Current skill level
 * @param {number} [options.targetLevel=1] - Level of target/recipe/resource
 * @param {number} [options.bonusMultiplier=1] - Additional multiplier (equipment, buffs, etc.)
 * @param {boolean} [options.firstTime=false] - First time completing this activity
 * @param {string} [options.skillCategory] - Skill category for category-specific multiplier
 * @returns {Object} Experience gain result
 */
function calculateExpGain(options = {}) {
  const {
    activityType,
    skillLevel = 1,
    targetLevel = 1,
    bonusMultiplier = 1,
    firstTime = false,
    skillCategory = null
  } = options;

  // Get base exp for activity
  const baseExp = ACTIVITY_EXP[activityType];
  if (baseExp === undefined) {
    return {
      success: false,
      error: `Unknown activity type: ${activityType}`,
      expGained: 0
    };
  }

  // Calculate difficulty modifier based on level difference
  const levelDiff = targetLevel - skillLevel;
  let difficultyMod;
  if (levelDiff <= -20) {
    difficultyMod = DIFFICULTY_MODIFIERS.trivial;
  } else if (levelDiff <= -10) {
    difficultyMod = DIFFICULTY_MODIFIERS.easy;
  } else if (levelDiff <= 5) {
    difficultyMod = DIFFICULTY_MODIFIERS.normal;
  } else if (levelDiff <= 15) {
    difficultyMod = DIFFICULTY_MODIFIERS.challenging;
  } else if (levelDiff <= 25) {
    difficultyMod = DIFFICULTY_MODIFIERS.hard;
  } else {
    difficultyMod = DIFFICULTY_MODIFIERS.extreme;
  }

  // Apply first time bonus
  const firstTimeMultiplier = firstTime ? 2.0 : 1.0;

  // Apply category-specific multiplier
  const categoryMultiplier = skillCategory
    ? (CATEGORY_EXP_MULTIPLIERS[skillCategory] || 1.0)
    : 1.0;

  // Calculate final experience
  let expGained = Math.floor(
    baseExp * difficultyMod * bonusMultiplier * firstTimeMultiplier * categoryMultiplier
  );

  // Minimum experience gain is 1 (unless trivial gives 0)
  if (difficultyMod !== DIFFICULTY_MODIFIERS.trivial) {
    expGained = Math.max(1, expGained);
  }

  // Cap maximum gain per action
  const maxExpPerAction = 500;
  expGained = Math.min(expGained, maxExpPerAction);

  return {
    success: true,
    activityType,
    baseExp,
    difficultyMod,
    bonusMultiplier,
    firstTimeMultiplier,
    categoryMultiplier,
    expGained,
    skillLevel,
    targetLevel
  };
}

/**
 * Calculate experience gain for combat action
 * @param {Object} options - Combat options
 * @param {boolean} [options.hit=false] - Did the attack hit
 * @param {boolean} [options.critical=false] - Was it a critical hit
 * @param {boolean} [options.kill=false] - Was it a killing blow
 * @param {number} [options.skillLevel=1] - Attacker skill level
 * @param {number} [options.targetLevel=1] - Target level
 * @param {number} [options.bonusMultiplier=1] - Bonus multiplier
 * @returns {Object} Experience gain result
 */
function calculateCombatExp(options = {}) {
  const {
    hit = false,
    critical = false,
    kill = false,
    skillLevel = 1,
    targetLevel = 1,
    bonusMultiplier = 1
  } = options;

  if (!hit && !kill) {
    return {
      success: true,
      expGained: 0,
      breakdown: { hit: 0, critical: 0, kill: 0 }
    };
  }

  let totalExp = 0;
  const breakdown = { hit: 0, critical: 0, kill: 0 };

  // Hit experience
  if (hit) {
    const hitResult = calculateExpGain({
      activityType: 'combat_hit',
      skillLevel,
      targetLevel,
      bonusMultiplier
    });
    breakdown.hit = hitResult.expGained;
    totalExp += hitResult.expGained;
  }

  // Critical bonus
  if (critical) {
    const critResult = calculateExpGain({
      activityType: 'combat_critical',
      skillLevel,
      targetLevel,
      bonusMultiplier
    });
    breakdown.critical = critResult.expGained;
    totalExp += critResult.expGained;
  }

  // Kill bonus
  if (kill) {
    const killResult = calculateExpGain({
      activityType: 'combat_kill',
      skillLevel,
      targetLevel,
      bonusMultiplier
    });
    breakdown.kill = killResult.expGained;
    totalExp += killResult.expGained;
  }

  return {
    success: true,
    expGained: totalExp,
    breakdown,
    skillLevel,
    targetLevel
  };
}

/**
 * Calculate experience gain for crafting
 * @param {Object} options - Crafting options
 * @param {string} [options.quality='normal'] - Result quality (failure, normal, exceptional, masterwork)
 * @param {number} [options.skillLevel=1] - Current crafting skill level
 * @param {number} [options.recipeLevel=1] - Recipe difficulty level
 * @param {number} [options.bonusMultiplier=1] - Bonus multiplier
 * @param {boolean} [options.firstTime=false] - First time crafting this recipe
 * @returns {Object} Experience gain result
 */
function calculateCraftingExp(options = {}) {
  const {
    quality = 'normal',
    skillLevel = 1,
    recipeLevel = 1,
    bonusMultiplier = 1,
    firstTime = false
  } = options;

  // Map quality to activity type
  const qualityToActivity = {
    failure: 'craft_failure',
    normal: 'craft_success',
    exceptional: 'craft_exceptional',
    masterwork: 'craft_masterwork'
  };

  const activityType = qualityToActivity[quality] || 'craft_success';

  return calculateExpGain({
    activityType,
    skillLevel,
    targetLevel: recipeLevel,
    bonusMultiplier,
    firstTime
  });
}

/**
 * Calculate experience gain for gathering
 * @param {Object} options - Gathering options
 * @param {string} [options.rarity='basic'] - Resource rarity (basic, uncommon, rare, epic)
 * @param {number} [options.skillLevel=1] - Current gathering skill level
 * @param {number} [options.nodeLevel=1] - Gathering node level
 * @param {number} [options.bonusMultiplier=1] - Bonus multiplier
 * @returns {Object} Experience gain result
 */
function calculateGatheringExp(options = {}) {
  const {
    rarity = 'basic',
    skillLevel = 1,
    nodeLevel = 1,
    bonusMultiplier = 1
  } = options;

  // Map rarity to activity type
  const rarityToActivity = {
    basic: 'gather_basic',
    common: 'gather_basic',
    uncommon: 'gather_uncommon',
    rare: 'gather_rare',
    epic: 'gather_epic'
  };

  const activityType = rarityToActivity[rarity] || 'gather_basic';

  return calculateExpGain({
    activityType,
    skillLevel,
    targetLevel: nodeLevel,
    bonusMultiplier
  });
}

// ============================================
// Skill Information Functions
// ============================================

/**
 * Get skill type info
 * @param {string} skillName - Skill name
 * @returns {Object|null} Skill type info or null if not found
 */
function getSkillInfo(skillName) {
  if (!skillName || typeof skillName !== 'string') {
    return null;
  }

  const normalized = skillName.toLowerCase().trim();
  const info = SKILL_TYPES[normalized];

  if (!info) {
    return null;
  }

  return {
    skillName: normalized,
    ...info
  };
}

/**
 * Get all skills in a category
 * @param {string} category - Category name
 * @returns {string[]} Array of skill names
 */
function getSkillsByCategory(category) {
  if (!category) return [];

  return Object.entries(SKILL_TYPES)
    .filter(([, info]) => info.category === category)
    .map(([name]) => name);
}

/**
 * Get all skill categories
 * @returns {string[]} Array of category names
 */
function getAllCategories() {
  return Object.values(SKILL_CATEGORIES);
}

/**
 * Check if a skill name is valid
 * @param {string} skillName - Skill name to check
 * @returns {boolean} True if valid skill
 */
function isValidSkill(skillName) {
  return getSkillInfo(skillName) !== null;
}

// ============================================
// Database Functions
// ============================================

/**
 * Get character's skill data
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Skill data
 */
async function getCharacterSkill(characterId, skillName) {
  if (!characterId || !skillName) {
    return {
      skillName: skillName || 'unknown',
      skillLevel: 1,
      experience: 0,
      rank: 'NOVICE',
      rankName: 'Novice'
    };
  }

  try {
    const result = await db.queryOne(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, skillName.toLowerCase()]
    );

    if (!result) {
      return {
        skillName,
        skillLevel: 1,
        experience: 0,
        rank: 'NOVICE',
        rankName: 'Novice'
      };
    }

    const level = result.skill_level;
    const rank = getRankFromLevel(level);

    return {
      skillName,
      skillLevel: level,
      experience: result.experience,
      rank,
      rankName: getRankDisplayName(rank)
    };
  } catch {
    return {
      skillName,
      skillLevel: 1,
      experience: 0,
      rank: 'NOVICE',
      rankName: 'Novice'
    };
  }
}

/**
 * Get all skills for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object[]>} Array of skill data
 */
async function getAllCharacterSkills(characterId) {
  if (!characterId) {
    return [];
  }

  try {
    const results = await db.query(
      'SELECT skill_name, skill_level, experience FROM skills WHERE character_id = ? ORDER BY skill_level DESC, skill_name',
      [characterId]
    );

    return results.map(row => {
      const level = row.skill_level;
      const rank = getRankFromLevel(level);
      const info = getSkillInfo(row.skill_name);

      return {
        skillName: row.skill_name,
        skillLevel: level,
        experience: row.experience,
        rank,
        rankName: getRankDisplayName(rank),
        category: info?.category || SKILL_CATEGORIES.UTILITY,
        displayName: info?.displayName || row.skill_name
      };
    });
  } catch {
    return [];
  }
}

/**
 * Get character skills by category
 * @param {number} characterId - Character ID
 * @param {string} category - Skill category
 * @returns {Promise<Object[]>} Array of skill data in that category
 */
async function getCharacterSkillsByCategory(characterId, category) {
  const allSkills = await getAllCharacterSkills(characterId);
  return allSkills.filter(skill => skill.category === category);
}

// ============================================
// Skill Level-Up Handler
// ============================================

/**
 * Add experience to a character's skill and handle level-ups
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @param {number} expAmount - Amount of experience to add
 * @returns {Promise<Object>} Result with experience added, level changes, and notifications
 */
async function addSkillExperience(characterId, skillName, expAmount) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  if (!isValidSkill(skillName)) {
    return {
      success: false,
      error: `Invalid skill name: ${skillName}`
    };
  }

  if (!expAmount || expAmount <= 0) {
    return {
      success: true,
      expAdded: 0,
      leveledUp: false,
      skillName,
      message: 'No experience to add'
    };
  }

  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    // Get current skill data or create new skill entry
    const currentSkill = await db.queryOne(
      'SELECT id, skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    let oldLevel, oldExp, oldRank;
    let skillId;

    if (currentSkill) {
      oldLevel = currentSkill.skill_level;
      oldExp = currentSkill.experience;
      oldRank = getRankFromLevel(oldLevel);
      skillId = currentSkill.id;
    } else {
      // Skill doesn't exist yet, create it
      oldLevel = 1;
      oldExp = 0;
      oldRank = 'NOVICE';
      skillId = null;
    }

    // Calculate new experience and level
    const newExp = oldExp + expAmount;
    const newLevel = Math.min(getLevelFromExp(newExp), EXP_CURVE.maxLevel);
    const newRank = getRankFromLevel(newLevel);

    // Determine if level or rank changed
    const leveledUp = newLevel > oldLevel;
    const rankChanged = newRank !== oldRank;
    const levelsGained = newLevel - oldLevel;

    // Update or insert skill record
    if (skillId) {
      await db.query(
        'UPDATE skills SET skill_level = ?, experience = ? WHERE id = ?',
        [newLevel, newExp, skillId]
      );
    } else {
      await db.query(
        'INSERT INTO skills (character_id, skill_name, skill_level, experience) VALUES (?, ?, ?, ?)',
        [characterId, normalizedSkillName, newLevel, newExp]
      );
    }

    // Get skill display info
    const skillInfo = getSkillInfo(normalizedSkillName);
    const displayName = skillInfo?.displayName || normalizedSkillName;

    // Build result
    const result = {
      success: true,
      skillName: normalizedSkillName,
      displayName,
      expAdded: expAmount,
      oldExp,
      newExp,
      oldLevel,
      newLevel,
      leveledUp,
      levelsGained,
      oldRank,
      newRank,
      rankChanged,
      newRankName: getRankDisplayName(newRank),
      isMaxLevel: newLevel >= EXP_CURVE.maxLevel
    };

    // Add progress info
    const progress = getExpProgress(newExp);
    result.progress = progress;

    // Generate notification message
    result.notification = generateLevelUpNotification(result);

    return result;
  } catch (err) {
    return {
      success: false,
      error: `Failed to add skill experience: ${err.message}`
    };
  }
}

/**
 * Generate notification message for skill experience gain
 * @param {Object} result - Result from addSkillExperience
 * @returns {string} Notification message
 */
function generateLevelUpNotification(result) {
  const lines = [];

  // Experience gain line
  lines.push(`+${result.expAdded} ${result.displayName} experience`);

  // Level up notification
  if (result.leveledUp) {
    if (result.levelsGained === 1) {
      lines.push(`Your ${result.displayName} skill has increased to level ${result.newLevel}!`);
    } else {
      lines.push(`Your ${result.displayName} skill has increased by ${result.levelsGained} levels to level ${result.newLevel}!`);
    }

    // Rank change notification
    if (result.rankChanged) {
      lines.push(`You have achieved ${result.newRankName} rank in ${result.displayName}!`);
    }

    // Max level notification
    if (result.isMaxLevel) {
      lines.push(`Congratulations! You have mastered ${result.displayName}!`);
    }
  }

  return lines.join('\n');
}

/**
 * Process experience gain from an activity and update skill
 * Combines calculateExpGain with addSkillExperience
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @param {Object} options - Options for experience calculation
 * @returns {Promise<Object>} Combined result
 */
async function processSkillExperience(characterId, skillName, options = {}) {
  // Calculate experience from activity
  const expResult = calculateExpGain(options);

  if (!expResult.success) {
    return {
      success: false,
      error: expResult.error
    };
  }

  if (expResult.expGained === 0) {
    return {
      success: true,
      expGained: 0,
      leveledUp: false,
      skillName,
      message: 'No experience gained (activity too trivial)'
    };
  }

  // Add experience to skill
  const addResult = await addSkillExperience(characterId, skillName, expResult.expGained);

  if (!addResult.success) {
    return addResult;
  }

  // Combine results
  return {
    ...addResult,
    activityType: options.activityType,
    baseExp: expResult.baseExp,
    difficultyMod: expResult.difficultyMod,
    bonusMultiplier: expResult.bonusMultiplier,
    firstTimeMultiplier: expResult.firstTimeMultiplier
  };
}

/**
 * Batch add experience to multiple skills
 * @param {number} characterId - Character ID
 * @param {Array<{skillName: string, expAmount: number}>} skillExps - Array of skill/exp pairs
 * @returns {Promise<Object>} Combined results
 */
async function addMultipleSkillExperience(characterId, skillExps) {
  if (!characterId || !Array.isArray(skillExps)) {
    return {
      success: false,
      error: 'Character ID and skill experience array are required'
    };
  }

  const results = [];
  const levelUps = [];
  const errors = [];

  for (const { skillName, expAmount } of skillExps) {
    const result = await addSkillExperience(characterId, skillName, expAmount);
    results.push(result);

    if (!result.success) {
      errors.push({ skillName, error: result.error });
    } else if (result.leveledUp) {
      levelUps.push({
        skillName: result.displayName,
        oldLevel: result.oldLevel,
        newLevel: result.newLevel,
        rankChanged: result.rankChanged,
        newRankName: result.newRankName
      });
    }
  }

  return {
    success: errors.length === 0,
    results,
    levelUps,
    errors,
    totalLevelUps: levelUps.length
  };
}

/**
 * Check if a skill would level up with given experience
 * Does not modify database - for preview purposes
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @param {number} expAmount - Experience to add
 * @returns {Promise<Object>} Preview of what would happen
 */
async function previewSkillExperience(characterId, skillName, expAmount) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  const currentSkill = await getCharacterSkill(characterId, skillName);
  const oldLevel = currentSkill.skillLevel;
  const oldExp = currentSkill.experience;
  const oldRank = getRankFromLevel(oldLevel);

  const newExp = oldExp + expAmount;
  const newLevel = Math.min(getLevelFromExp(newExp), EXP_CURVE.maxLevel);
  const newRank = getRankFromLevel(newLevel);

  const progress = getExpProgress(newExp);

  return {
    success: true,
    skillName,
    currentLevel: oldLevel,
    currentExp: oldExp,
    currentRank: oldRank,
    currentRankName: getRankDisplayName(oldRank),
    expToAdd: expAmount,
    newLevel,
    newExp,
    newRank,
    newRankName: getRankDisplayName(newRank),
    wouldLevelUp: newLevel > oldLevel,
    levelsGained: newLevel - oldLevel,
    wouldRankUp: newRank !== oldRank,
    progress,
    isMaxLevel: newLevel >= EXP_CURVE.maxLevel
  };
}

/**
 * Set skill to a specific level (admin function)
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @param {number} level - Target level
 * @returns {Promise<Object>} Result
 */
async function setSkillLevel(characterId, skillName, level) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  if (!isValidSkill(skillName)) {
    return {
      success: false,
      error: `Invalid skill name: ${skillName}`
    };
  }

  const targetLevel = Math.min(Math.max(1, level), EXP_CURVE.maxLevel);
  const targetExp = getTotalExpForLevel(targetLevel);
  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    const existing = await db.queryOne(
      'SELECT id FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    if (existing) {
      await db.query(
        'UPDATE skills SET skill_level = ?, experience = ? WHERE id = ?',
        [targetLevel, targetExp, existing.id]
      );
    } else {
      await db.query(
        'INSERT INTO skills (character_id, skill_name, skill_level, experience) VALUES (?, ?, ?, ?)',
        [characterId, normalizedSkillName, targetLevel, targetExp]
      );
    }

    const rank = getRankFromLevel(targetLevel);
    const skillInfo = getSkillInfo(normalizedSkillName);

    return {
      success: true,
      skillName: normalizedSkillName,
      displayName: skillInfo?.displayName || normalizedSkillName,
      level: targetLevel,
      experience: targetExp,
      rank,
      rankName: getRankDisplayName(rank)
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to set skill level: ${err.message}`
    };
  }
}

/**
 * Reset a skill to level 1 (admin function)
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Result
 */
async function resetSkill(characterId, skillName) {
  return setSkillLevel(characterId, skillName, 1);
}

/**
 * Delete a skill from a character (admin function)
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Result
 */
async function deleteSkill(characterId, skillName) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    const result = await db.query(
      'DELETE FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    return {
      success: true,
      deleted: result.affectedRows > 0,
      skillName: normalizedSkillName
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to delete skill: ${err.message}`
    };
  }
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format experience amount for display
 * @param {number} exp - Experience amount
 * @returns {string} Formatted string
 */
function formatExp(exp) {
  if (exp >= 1000000) {
    return `${(exp / 1000000).toFixed(1)}M`;
  }
  if (exp >= 1000) {
    return `${(exp / 1000).toFixed(1)}K`;
  }
  return exp.toString();
}

/**
 * Format skill progress for display
 * @param {Object} skill - Skill data
 * @returns {string} Formatted string
 */
function formatSkillProgress(skill) {
  const progress = getExpProgress(skill.experience);
  const bar = generateProgressBar(progress.progressPercent, 20);

  return [
    `${skill.displayName || skill.skillName} - Level ${skill.skillLevel} (${skill.rankName})`,
    `  ${bar} ${progress.progressPercent}%`,
    `  ${formatExp(progress.expInLevel)} / ${formatExp(progress.expNeeded)} exp`
  ].join('\n');
}

/**
 * Generate a text progress bar
 * @param {number} percent - Percentage complete (0-100)
 * @param {number} width - Bar width in characters
 * @returns {string} Text progress bar
 */
function generateProgressBar(percent, width = 20) {
  const filled = Math.floor((percent / 100) * width);
  const empty = width - filled;
  return '[' + '█'.repeat(filled) + '░'.repeat(empty) + ']';
}

/**
 * Format experience gain notification
 * @param {string} skillName - Name of skill
 * @param {number} expGained - Experience gained
 * @param {Object} [levelUpInfo] - Optional level up info
 * @returns {string} Formatted notification
 */
function formatExpGainNotification(skillName, expGained, levelUpInfo = null) {
  const lines = [`+${expGained} ${skillName} exp`];

  if (levelUpInfo) {
    lines.push(`Your ${skillName} skill increased to level ${levelUpInfo.newLevel}!`);

    if (levelUpInfo.rankUp) {
      lines.push(`You have reached ${levelUpInfo.newRankName} rank!`);
    }
  }

  return lines.join('\n');
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  SKILL_CATEGORIES,
  SKILL_TYPES,
  EXP_CURVE,
  ACTIVITY_EXP,
  DIFFICULTY_MODIFIERS,
  SKILL_RANKS,
  CATEGORY_EXP_MULTIPLIERS,

  // Experience curve functions
  getExpForLevel,
  getTotalExpForLevel,
  getLevelFromExp,
  getExpProgress,

  // Rank functions
  getRankFromLevel,
  getRankDisplayName,

  // Experience gain calculators
  calculateExpGain,
  calculateCombatExp,
  calculateCraftingExp,
  calculateGatheringExp,

  // Skill info functions
  getSkillInfo,
  getSkillsByCategory,
  getAllCategories,
  isValidSkill,

  // Database functions
  getCharacterSkill,
  getAllCharacterSkills,
  getCharacterSkillsByCategory,

  // Skill level-up handler functions
  addSkillExperience,
  generateLevelUpNotification,
  processSkillExperience,
  addMultipleSkillExperience,
  previewSkillExperience,
  setSkillLevel,
  resetSkill,
  deleteSkill,

  // Formatting functions
  formatExp,
  formatSkillProgress,
  generateProgressBar,
  formatExpGainNotification
};
