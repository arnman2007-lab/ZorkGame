/**
 * Skill Mastery Service
 * Handles skill mastery bonuses at milestone levels
 * Provides bonus calculations, milestone tracking, and reward distribution
 */

const skillExperienceService = require('./skillExperienceService');

// ============================================
// Mastery Milestone Definitions
// ============================================

// Milestone levels that grant mastery bonuses
const MASTERY_MILESTONES = [10, 25, 50, 75, 100];

// Mastery tier names for each milestone
const MASTERY_TIERS = {
  10: 'Apprentice',
  25: 'Journeyman',
  50: 'Expert',
  75: 'Master',
  100: 'Grandmaster'
};

// Base mastery bonus types
const BONUS_TYPES = {
  DAMAGE: 'damage',               // Increased damage for combat skills
  CRIT_CHANCE: 'crit_chance',     // Critical hit/success chance
  EFFICIENCY: 'efficiency',       // Reduced resource consumption
  SPEED: 'speed',                 // Faster action execution
  QUALITY: 'quality',             // Better quality results (crafting)
  YIELD: 'yield',                 // More resources (gathering)
  POTENCY: 'potency',             // Stronger effects (magic)
  SUCCESS_RATE: 'success_rate',   // Higher success chance
  COOLDOWN: 'cooldown',           // Reduced cooldowns
  EXPERIENCE: 'experience'        // Bonus experience gain
};

// ============================================
// Skill Category Bonus Definitions
// ============================================

// Define what bonuses each skill category gets at each milestone
const CATEGORY_BONUSES = {
  combat: {
    10: [
      { type: BONUS_TYPES.DAMAGE, value: 5, description: '+5% damage' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 2, description: '+2% critical chance' }
    ],
    25: [
      { type: BONUS_TYPES.DAMAGE, value: 10, description: '+10% damage' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 5, description: '+5% critical chance' },
      { type: BONUS_TYPES.SPEED, value: 5, description: '+5% attack speed' }
    ],
    50: [
      { type: BONUS_TYPES.DAMAGE, value: 15, description: '+15% damage' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 8, description: '+8% critical chance' },
      { type: BONUS_TYPES.SPEED, value: 10, description: '+10% attack speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 10, description: '-10% stamina cost' }
    ],
    75: [
      { type: BONUS_TYPES.DAMAGE, value: 20, description: '+20% damage' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 12, description: '+12% critical chance' },
      { type: BONUS_TYPES.SPEED, value: 15, description: '+15% attack speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 15, description: '-15% stamina cost' },
      { type: BONUS_TYPES.COOLDOWN, value: 10, description: '-10% ability cooldowns' }
    ],
    100: [
      { type: BONUS_TYPES.DAMAGE, value: 25, description: '+25% damage' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 15, description: '+15% critical chance' },
      { type: BONUS_TYPES.SPEED, value: 20, description: '+20% attack speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 20, description: '-20% stamina cost' },
      { type: BONUS_TYPES.COOLDOWN, value: 15, description: '-15% ability cooldowns' },
      { type: BONUS_TYPES.EXPERIENCE, value: 10, description: '+10% experience gain' }
    ]
  },

  crafting: {
    10: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 5, description: '+5% crafting success' },
      { type: BONUS_TYPES.QUALITY, value: 5, description: '+5% quality chance' }
    ],
    25: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 10, description: '+10% crafting success' },
      { type: BONUS_TYPES.QUALITY, value: 10, description: '+10% quality chance' },
      { type: BONUS_TYPES.EFFICIENCY, value: 5, description: '-5% material cost' }
    ],
    50: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 15, description: '+15% crafting success' },
      { type: BONUS_TYPES.QUALITY, value: 15, description: '+15% quality chance' },
      { type: BONUS_TYPES.EFFICIENCY, value: 10, description: '-10% material cost' },
      { type: BONUS_TYPES.SPEED, value: 10, description: '-10% crafting time' }
    ],
    75: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 20, description: '+20% crafting success' },
      { type: BONUS_TYPES.QUALITY, value: 20, description: '+20% quality chance' },
      { type: BONUS_TYPES.EFFICIENCY, value: 15, description: '-15% material cost' },
      { type: BONUS_TYPES.SPEED, value: 15, description: '-15% crafting time' },
      { type: BONUS_TYPES.YIELD, value: 10, description: '+10% bonus crafts' }
    ],
    100: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 25, description: '+25% crafting success' },
      { type: BONUS_TYPES.QUALITY, value: 25, description: '+25% quality chance' },
      { type: BONUS_TYPES.EFFICIENCY, value: 20, description: '-20% material cost' },
      { type: BONUS_TYPES.SPEED, value: 20, description: '-20% crafting time' },
      { type: BONUS_TYPES.YIELD, value: 15, description: '+15% bonus crafts' },
      { type: BONUS_TYPES.EXPERIENCE, value: 10, description: '+10% experience gain' }
    ]
  },

  gathering: {
    10: [
      { type: BONUS_TYPES.YIELD, value: 5, description: '+5% resource yield' },
      { type: BONUS_TYPES.SUCCESS_RATE, value: 5, description: '+5% rare find chance' }
    ],
    25: [
      { type: BONUS_TYPES.YIELD, value: 10, description: '+10% resource yield' },
      { type: BONUS_TYPES.SUCCESS_RATE, value: 10, description: '+10% rare find chance' },
      { type: BONUS_TYPES.SPEED, value: 10, description: '+10% gathering speed' }
    ],
    50: [
      { type: BONUS_TYPES.YIELD, value: 15, description: '+15% resource yield' },
      { type: BONUS_TYPES.SUCCESS_RATE, value: 15, description: '+15% rare find chance' },
      { type: BONUS_TYPES.SPEED, value: 15, description: '+15% gathering speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 10, description: '-10% tool durability loss' }
    ],
    75: [
      { type: BONUS_TYPES.YIELD, value: 20, description: '+20% resource yield' },
      { type: BONUS_TYPES.SUCCESS_RATE, value: 20, description: '+20% rare find chance' },
      { type: BONUS_TYPES.SPEED, value: 20, description: '+20% gathering speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 15, description: '-15% tool durability loss' },
      { type: BONUS_TYPES.QUALITY, value: 10, description: '+10% higher tier chance' }
    ],
    100: [
      { type: BONUS_TYPES.YIELD, value: 25, description: '+25% resource yield' },
      { type: BONUS_TYPES.SUCCESS_RATE, value: 25, description: '+25% rare find chance' },
      { type: BONUS_TYPES.SPEED, value: 25, description: '+25% gathering speed' },
      { type: BONUS_TYPES.EFFICIENCY, value: 20, description: '-20% tool durability loss' },
      { type: BONUS_TYPES.QUALITY, value: 15, description: '+15% higher tier chance' },
      { type: BONUS_TYPES.EXPERIENCE, value: 10, description: '+10% experience gain' }
    ]
  },

  magic: {
    10: [
      { type: BONUS_TYPES.POTENCY, value: 5, description: '+5% spell power' },
      { type: BONUS_TYPES.EFFICIENCY, value: 5, description: '-5% mana cost' }
    ],
    25: [
      { type: BONUS_TYPES.POTENCY, value: 10, description: '+10% spell power' },
      { type: BONUS_TYPES.EFFICIENCY, value: 10, description: '-10% mana cost' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 5, description: '+5% spell critical' }
    ],
    50: [
      { type: BONUS_TYPES.POTENCY, value: 15, description: '+15% spell power' },
      { type: BONUS_TYPES.EFFICIENCY, value: 15, description: '-15% mana cost' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 8, description: '+8% spell critical' },
      { type: BONUS_TYPES.COOLDOWN, value: 10, description: '-10% spell cooldowns' }
    ],
    75: [
      { type: BONUS_TYPES.POTENCY, value: 20, description: '+20% spell power' },
      { type: BONUS_TYPES.EFFICIENCY, value: 20, description: '-20% mana cost' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 12, description: '+12% spell critical' },
      { type: BONUS_TYPES.COOLDOWN, value: 15, description: '-15% spell cooldowns' },
      { type: BONUS_TYPES.SPEED, value: 10, description: '-10% cast time' }
    ],
    100: [
      { type: BONUS_TYPES.POTENCY, value: 25, description: '+25% spell power' },
      { type: BONUS_TYPES.EFFICIENCY, value: 25, description: '-25% mana cost' },
      { type: BONUS_TYPES.CRIT_CHANCE, value: 15, description: '+15% spell critical' },
      { type: BONUS_TYPES.COOLDOWN, value: 20, description: '-20% spell cooldowns' },
      { type: BONUS_TYPES.SPEED, value: 15, description: '-15% cast time' },
      { type: BONUS_TYPES.EXPERIENCE, value: 10, description: '+10% experience gain' }
    ]
  },

  utility: {
    10: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 5, description: '+5% success rate' },
      { type: BONUS_TYPES.EFFICIENCY, value: 5, description: '+5% effectiveness' }
    ],
    25: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 10, description: '+10% success rate' },
      { type: BONUS_TYPES.EFFICIENCY, value: 10, description: '+10% effectiveness' },
      { type: BONUS_TYPES.SPEED, value: 10, description: '+10% action speed' }
    ],
    50: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 15, description: '+15% success rate' },
      { type: BONUS_TYPES.EFFICIENCY, value: 15, description: '+15% effectiveness' },
      { type: BONUS_TYPES.SPEED, value: 15, description: '+15% action speed' },
      { type: BONUS_TYPES.COOLDOWN, value: 10, description: '-10% cooldowns' }
    ],
    75: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 20, description: '+20% success rate' },
      { type: BONUS_TYPES.EFFICIENCY, value: 20, description: '+20% effectiveness' },
      { type: BONUS_TYPES.SPEED, value: 20, description: '+20% action speed' },
      { type: BONUS_TYPES.COOLDOWN, value: 15, description: '-15% cooldowns' },
      { type: BONUS_TYPES.QUALITY, value: 10, description: '+10% quality results' }
    ],
    100: [
      { type: BONUS_TYPES.SUCCESS_RATE, value: 25, description: '+25% success rate' },
      { type: BONUS_TYPES.EFFICIENCY, value: 25, description: '+25% effectiveness' },
      { type: BONUS_TYPES.SPEED, value: 25, description: '+25% action speed' },
      { type: BONUS_TYPES.COOLDOWN, value: 20, description: '-20% cooldowns' },
      { type: BONUS_TYPES.QUALITY, value: 15, description: '+15% quality results' },
      { type: BONUS_TYPES.EXPERIENCE, value: 10, description: '+10% experience gain' }
    ]
  }
};

// ============================================
// Milestone Tracking
// ============================================

// In-memory cache of earned milestones (character_id -> { skillName -> [milestones] })
const earnedMilestones = new Map();

/**
 * Get milestone tier name
 * @param {number} milestone - Milestone level
 * @returns {string} Tier name
 */
function getMilestoneTierName(milestone) {
  return MASTERY_TIERS[milestone] || 'Unknown';
}

/**
 * Get the highest milestone reached for a skill level
 * @param {number} skillLevel - Current skill level
 * @returns {number|null} Highest milestone reached or null if none
 */
function getHighestMilestoneReached(skillLevel) {
  if (!skillLevel || skillLevel < 1) return null;

  let highest = null;
  for (const milestone of MASTERY_MILESTONES) {
    if (skillLevel >= milestone) {
      highest = milestone;
    }
  }
  return highest;
}

/**
 * Get all milestones reached for a skill level
 * @param {number} skillLevel - Current skill level
 * @returns {number[]} Array of reached milestones
 */
function getMilestonesReached(skillLevel) {
  if (!skillLevel || skillLevel < 1) return [];
  return MASTERY_MILESTONES.filter(m => skillLevel >= m);
}

/**
 * Get next milestone for a skill level
 * @param {number} skillLevel - Current skill level
 * @returns {number|null} Next milestone or null if at max
 */
function getNextMilestone(skillLevel) {
  if (!skillLevel || skillLevel < 1) skillLevel = 1;

  for (const milestone of MASTERY_MILESTONES) {
    if (skillLevel < milestone) {
      return milestone;
    }
  }
  return null;
}

/**
 * Get levels until next milestone
 * @param {number} skillLevel - Current skill level
 * @returns {number|null} Levels remaining or null if at max
 */
function getLevelsUntilNextMilestone(skillLevel) {
  const next = getNextMilestone(skillLevel);
  if (next === null) return null;
  return next - skillLevel;
}

/**
 * Check if a level is a milestone level
 * @param {number} level - Level to check
 * @returns {boolean} True if milestone level
 */
function isMilestoneLevel(level) {
  return MASTERY_MILESTONES.includes(level);
}

// ============================================
// Bonus Calculation Functions
// ============================================

/**
 * Get skill category from skill name
 * @param {string} skillName - Skill name
 * @returns {string|null} Category or null if not found
 */
function getSkillCategory(skillName) {
  const skillInfo = skillExperienceService.getSkillInfo(skillName);
  return skillInfo?.category || null;
}

/**
 * Get bonuses for a specific milestone and category
 * @param {string} category - Skill category
 * @param {number} milestone - Milestone level
 * @returns {Object[]} Array of bonus objects
 */
function getMilestoneBonuses(category, milestone) {
  const categoryBonuses = CATEGORY_BONUSES[category];
  if (!categoryBonuses) return [];

  const bonuses = categoryBonuses[milestone];
  if (!bonuses) return [];

  return bonuses.map(b => ({
    ...b,
    milestone,
    tier: getMilestoneTierName(milestone)
  }));
}

/**
 * Get all bonuses for a skill at a given level
 * @param {string} skillName - Skill name
 * @param {number} skillLevel - Current skill level
 * @returns {Object} Bonus info with all applicable bonuses
 */
function getSkillBonuses(skillName, skillLevel) {
  if (!skillName || !skillLevel || skillLevel < 1) {
    return {
      skillName,
      skillLevel: skillLevel || 1,
      category: null,
      milestones: [],
      bonuses: [],
      totalBonuses: {}
    };
  }

  const category = getSkillCategory(skillName);
  if (!category) {
    return {
      skillName,
      skillLevel,
      category: null,
      milestones: [],
      bonuses: [],
      totalBonuses: {}
    };
  }

  const milestones = getMilestonesReached(skillLevel);
  const allBonuses = [];
  const totalBonuses = {};

  // Collect all bonuses from reached milestones
  for (const milestone of milestones) {
    const milestoneBonuses = getMilestoneBonuses(category, milestone);
    allBonuses.push(...milestoneBonuses);
  }

  // Calculate total bonuses by type (take highest value for each type)
  for (const bonus of allBonuses) {
    if (!totalBonuses[bonus.type] || bonus.value > totalBonuses[bonus.type].value) {
      totalBonuses[bonus.type] = {
        value: bonus.value,
        description: bonus.description,
        fromMilestone: bonus.milestone,
        fromTier: bonus.tier
      };
    }
  }

  return {
    skillName,
    skillLevel,
    category,
    milestones,
    highestMilestone: milestones.length > 0 ? milestones[milestones.length - 1] : null,
    highestTier: milestones.length > 0 ? getMilestoneTierName(milestones[milestones.length - 1]) : null,
    nextMilestone: getNextMilestone(skillLevel),
    levelsToNext: getLevelsUntilNextMilestone(skillLevel),
    bonuses: allBonuses,
    totalBonuses
  };
}

/**
 * Get a specific bonus value for a skill
 * @param {string} skillName - Skill name
 * @param {number} skillLevel - Current skill level
 * @param {string} bonusType - Bonus type to retrieve
 * @returns {number} Bonus value or 0 if not found
 */
function getBonusValue(skillName, skillLevel, bonusType) {
  const skillBonuses = getSkillBonuses(skillName, skillLevel);
  const bonus = skillBonuses.totalBonuses[bonusType];
  return bonus ? bonus.value : 0;
}

/**
 * Apply a bonus multiplier to a base value
 * @param {number} baseValue - Base value to modify
 * @param {number} bonusPercent - Bonus percentage
 * @param {boolean} isReduction - If true, treat as reduction (e.g., -10% cost)
 * @returns {number} Modified value
 */
function applyBonus(baseValue, bonusPercent, isReduction = false) {
  if (!baseValue || !bonusPercent) return baseValue;

  const multiplier = bonusPercent / 100;
  if (isReduction) {
    return Math.max(0, baseValue * (1 - multiplier));
  }
  return baseValue * (1 + multiplier);
}

// ============================================
// Character Mastery Functions
// ============================================

/**
 * Get all mastery bonuses for a character's skills
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} All mastery info for character
 */
async function getCharacterMasteries(characterId) {
  if (!characterId) {
    return {
      success: false,
      error: 'Character ID is required',
      masteries: []
    };
  }

  try {
    const skills = await skillExperienceService.getAllCharacterSkills(characterId);
    const masteries = [];

    for (const skill of skills) {
      const bonusInfo = getSkillBonuses(skill.skillName, skill.skillLevel);
      if (bonusInfo.milestones.length > 0) {
        masteries.push({
          skillName: skill.skillName,
          displayName: skill.displayName,
          skillLevel: skill.skillLevel,
          category: bonusInfo.category,
          highestTier: bonusInfo.highestTier,
          highestMilestone: bonusInfo.highestMilestone,
          nextMilestone: bonusInfo.nextMilestone,
          levelsToNext: bonusInfo.levelsToNext,
          totalBonuses: bonusInfo.totalBonuses
        });
      }
    }

    return {
      success: true,
      characterId,
      masteries,
      totalMasteredSkills: masteries.length
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to get character masteries: ${err.message}`,
      masteries: []
    };
  }
}

/**
 * Get combined bonuses for a character in a specific category
 * @param {number} characterId - Character ID
 * @param {string} category - Skill category
 * @returns {Promise<Object>} Combined bonuses for category
 */
async function getCharacterCategoryBonuses(characterId, category) {
  if (!characterId || !category) {
    return {
      success: false,
      error: 'Character ID and category are required',
      bonuses: {}
    };
  }

  try {
    const skills = await skillExperienceService.getCharacterSkillsByCategory(characterId, category);
    const combinedBonuses = {};

    for (const skill of skills) {
      const bonusInfo = getSkillBonuses(skill.skillName, skill.skillLevel);

      // Combine bonuses - take highest value for each type
      for (const [type, bonus] of Object.entries(bonusInfo.totalBonuses)) {
        if (!combinedBonuses[type] || bonus.value > combinedBonuses[type].value) {
          combinedBonuses[type] = {
            value: bonus.value,
            fromSkill: skill.skillName,
            fromMilestone: bonus.fromMilestone
          };
        }
      }
    }

    return {
      success: true,
      characterId,
      category,
      bonuses: combinedBonuses
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to get category bonuses: ${err.message}`,
      bonuses: {}
    };
  }
}

// ============================================
// Milestone Achievement Detection
// ============================================

/**
 * Check if a level change crosses any milestones
 * @param {number} oldLevel - Previous level
 * @param {number} newLevel - New level
 * @returns {number[]} Array of newly achieved milestones
 */
function getNewlyAchievedMilestones(oldLevel, newLevel) {
  if (newLevel <= oldLevel) return [];

  return MASTERY_MILESTONES.filter(m => m > oldLevel && m <= newLevel);
}

/**
 * Generate milestone achievement notification
 * @param {string} skillName - Skill name
 * @param {number} milestone - Achieved milestone
 * @param {string} category - Skill category
 * @returns {Object} Achievement notification data
 */
function generateMilestoneNotification(skillName, milestone, category) {
  const tier = getMilestoneTierName(milestone);
  const bonuses = getMilestoneBonuses(category, milestone);

  const skillInfo = skillExperienceService.getSkillInfo(skillName);
  const displayName = skillInfo?.displayName || skillName;

  return {
    type: 'mastery_milestone',
    skillName,
    displayName,
    milestone,
    tier,
    category,
    bonuses,
    message: `Mastery Achieved! You have reached ${tier} mastery (Level ${milestone}) in ${displayName}!`,
    bonusMessage: bonuses.map(b => `  • ${b.description}`).join('\n')
  };
}

/**
 * Process skill level-up and check for mastery achievements
 * @param {string} skillName - Skill name
 * @param {number} oldLevel - Previous level
 * @param {number} newLevel - New level
 * @returns {Object} Mastery achievement result
 */
function processSkillLevelUp(skillName, oldLevel, newLevel) {
  const newMilestones = getNewlyAchievedMilestones(oldLevel, newLevel);

  if (newMilestones.length === 0) {
    return {
      achievedMilestone: false,
      milestones: [],
      notifications: []
    };
  }

  const category = getSkillCategory(skillName);
  const notifications = newMilestones.map(m =>
    generateMilestoneNotification(skillName, m, category)
  );

  return {
    achievedMilestone: true,
    milestones: newMilestones,
    highestNew: newMilestones[newMilestones.length - 1],
    notifications
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format skill mastery info for display
 * @param {string} skillName - Skill name
 * @param {number} skillLevel - Skill level
 * @returns {string} Formatted mastery info
 */
function formatSkillMastery(skillName, skillLevel) {
  const bonusInfo = getSkillBonuses(skillName, skillLevel);

  if (bonusInfo.milestones.length === 0) {
    const next = getNextMilestone(skillLevel);
    if (next) {
      return `${skillName}: No mastery yet (${next - skillLevel} levels to ${getMilestoneTierName(next)})`;
    }
    return `${skillName}: No mastery yet`;
  }

  const lines = [];
  const skillInfo = skillExperienceService.getSkillInfo(skillName);
  const displayName = skillInfo?.displayName || skillName;

  lines.push(`${displayName} - ${bonusInfo.highestTier} Mastery (Level ${bonusInfo.highestMilestone})`);

  // List active bonuses
  lines.push('Active Bonuses:');
  for (const [, bonus] of Object.entries(bonusInfo.totalBonuses)) {
    lines.push(`  • ${bonus.description}`);
  }

  // Show progress to next
  if (bonusInfo.nextMilestone) {
    lines.push(`Next: ${getMilestoneTierName(bonusInfo.nextMilestone)} at Level ${bonusInfo.nextMilestone} (${bonusInfo.levelsToNext} levels)`);
  } else {
    lines.push('Maximum mastery achieved!');
  }

  return lines.join('\n');
}

/**
 * Format all character masteries for display
 * @param {Object} masteryData - Data from getCharacterMasteries
 * @returns {string} Formatted mastery list
 */
function formatCharacterMasteries(masteryData) {
  if (!masteryData.success || masteryData.masteries.length === 0) {
    return 'No mastery bonuses earned yet. Reach level 10 in a skill to unlock mastery bonuses.';
  }

  const lines = [];
  lines.push(`=== Skill Masteries (${masteryData.totalMasteredSkills} skills) ===`);
  lines.push('');

  // Group by category
  const byCategory = {};
  for (const mastery of masteryData.masteries) {
    const cat = mastery.category || 'other';
    if (!byCategory[cat]) {
      byCategory[cat] = [];
    }
    byCategory[cat].push(mastery);
  }

  for (const [category, masteries] of Object.entries(byCategory)) {
    lines.push(`[${category.toUpperCase()}]`);
    for (const m of masteries) {
      const progressText = m.nextMilestone
        ? `(${m.levelsToNext} to ${getMilestoneTierName(m.nextMilestone)})`
        : '(MAX)';
      lines.push(`  ${m.displayName}: ${m.highestTier} ${progressText}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format milestone achievement for display
 * @param {Object} notification - Notification from generateMilestoneNotification
 * @returns {string} Formatted achievement message
 */
function formatMilestoneAchievement(notification) {
  const lines = [];
  lines.push('═'.repeat(50));
  lines.push(`★ ${notification.message} ★`);
  lines.push('');
  lines.push('New Bonuses Unlocked:');
  lines.push(notification.bonusMessage);
  lines.push('═'.repeat(50));
  return lines.join('\n');
}

/**
 * Format bonus summary for a skill
 * @param {string} skillName - Skill name
 * @param {number} skillLevel - Skill level
 * @returns {string} Short bonus summary
 */
function formatBonusSummary(skillName, skillLevel) {
  const bonusInfo = getSkillBonuses(skillName, skillLevel);

  if (Object.keys(bonusInfo.totalBonuses).length === 0) {
    return 'No mastery bonuses';
  }

  const summaries = Object.entries(bonusInfo.totalBonuses).map(([, b]) => b.description);
  return summaries.join(', ');
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  MASTERY_MILESTONES,
  MASTERY_TIERS,
  BONUS_TYPES,
  CATEGORY_BONUSES,

  // Milestone tracking
  getMilestoneTierName,
  getHighestMilestoneReached,
  getMilestonesReached,
  getNextMilestone,
  getLevelsUntilNextMilestone,
  isMilestoneLevel,

  // Bonus calculations
  getSkillCategory,
  getMilestoneBonuses,
  getSkillBonuses,
  getBonusValue,
  applyBonus,

  // Character functions
  getCharacterMasteries,
  getCharacterCategoryBonuses,

  // Achievement detection
  getNewlyAchievedMilestones,
  generateMilestoneNotification,
  processSkillLevelUp,

  // Formatting
  formatSkillMastery,
  formatCharacterMasteries,
  formatMilestoneAchievement,
  formatBonusSummary
};
