/**
 * Skill Combat Service
 * Handles weapon skill effects on combat damage
 * Weapon skills affect accuracy, damage, and critical hit chance
 */

const db = require('../database');
const equipmentService = require('./equipmentService');

// ============================================
// Constants
// ============================================

// Weapon skill names mapped to weapon types
const WEAPON_SKILL_MAP = {
  // Melee weapons
  sword: 'swords',
  dagger: 'daggers',
  axe: 'axes',
  mace: 'maces',
  two_handed_sword: 'two_handed_swords',
  two_handed_axe: 'two_handed_axes',

  // Ranged weapons
  bow: 'bows',
  crossbow: 'crossbows',
  thrown: 'thrown_weapons',

  // Magic weapons
  staff: 'staves',
  wand: 'wands',

  // Generic/fallback
  weapon: 'melee_combat',

  // Unarmed
  unarmed: 'unarmed_combat'
};

// Skill level thresholds and bonuses
const SKILL_THRESHOLDS = {
  NOVICE: 1,      // 0-9
  APPRENTICE: 10, // 10-24
  JOURNEYMAN: 25, // 25-49
  EXPERT: 50,     // 50-74
  MASTER: 75,     // 75-99
  GRANDMASTER: 100 // 100+
};

// Display names for skill ranks
const SKILL_RANK_NAMES = {
  NOVICE: 'Novice',
  APPRENTICE: 'Apprentice',
  JOURNEYMAN: 'Journeyman',
  EXPERT: 'Expert',
  MASTER: 'Master',
  GRANDMASTER: 'Grandmaster'
};

// Combat bonuses per skill rank
const SKILL_RANK_BONUSES = {
  NOVICE: {
    damageMultiplier: 1.0,
    hitChanceBonus: 0,
    critChanceBonus: 0,
    critDamageBonus: 0
  },
  APPRENTICE: {
    damageMultiplier: 1.05,  // +5% damage
    hitChanceBonus: 2,       // +2% hit
    critChanceBonus: 1,      // +1% crit
    critDamageBonus: 0
  },
  JOURNEYMAN: {
    damageMultiplier: 1.10,  // +10% damage
    hitChanceBonus: 5,       // +5% hit
    critChanceBonus: 2,      // +2% crit
    critDamageBonus: 0.1     // +10% crit damage
  },
  EXPERT: {
    damageMultiplier: 1.20,  // +20% damage
    hitChanceBonus: 8,       // +8% hit
    critChanceBonus: 4,      // +4% crit
    critDamageBonus: 0.2     // +20% crit damage
  },
  MASTER: {
    damageMultiplier: 1.35,  // +35% damage
    hitChanceBonus: 12,      // +12% hit
    critChanceBonus: 7,      // +7% crit
    critDamageBonus: 0.35    // +35% crit damage
  },
  GRANDMASTER: {
    damageMultiplier: 1.50,  // +50% damage
    hitChanceBonus: 15,      // +15% hit
    critChanceBonus: 10,     // +10% crit
    critDamageBonus: 0.5     // +50% crit damage
  }
};

// Per-level bonuses (fine-grained bonuses within ranks)
const PER_LEVEL_BONUSES = {
  damagePerLevel: 0.005,    // +0.5% damage per level
  hitChancePerLevel: 0.15,  // +0.15% hit per level
  critChancePerLevel: 0.1   // +0.1% crit per level
};

// Skill experience gain config
const SKILL_EXP_CONFIG = {
  expPerHit: 10,              // Base exp for hitting
  expPerCrit: 20,             // Bonus exp for critical hit
  expPerKill: 50,             // Bonus exp for killing blow
  levelDiffMultiplier: 0.1,   // Bonus per enemy level above player
  minExpGain: 1,              // Minimum exp gain
  maxExpGain: 500             // Maximum exp gain per action
};

// Experience required per level (using exponential curve)
const LEVEL_EXP_CURVE = {
  base: 100,       // Base exp for level 2
  multiplier: 1.15 // Each level requires 15% more than previous
};

// ============================================
// Skill Lookup Functions
// ============================================

/**
 * Get the skill name for a weapon type
 * @param {string} weaponType - The weapon type (sword, dagger, etc.)
 * @returns {string} The corresponding skill name
 */
function getSkillForWeaponType(weaponType) {
  if (!weaponType || typeof weaponType !== 'string') {
    return WEAPON_SKILL_MAP.unarmed;
  }

  const normalizedType = weaponType.toLowerCase().trim();
  return WEAPON_SKILL_MAP[normalizedType] || WEAPON_SKILL_MAP.weapon;
}

/**
 * Get all weapon skill names
 * @returns {string[]} Array of all weapon skill names
 */
function getAllWeaponSkills() {
  return [...new Set(Object.values(WEAPON_SKILL_MAP))];
}

/**
 * Check if a skill name is a weapon skill
 * @param {string} skillName - The skill name to check
 * @returns {boolean} True if it's a weapon skill
 */
function isWeaponSkill(skillName) {
  if (!skillName || typeof skillName !== 'string') {
    return false;
  }
  return getAllWeaponSkills().includes(skillName.toLowerCase().trim());
}

/**
 * Get character's skill level for a specific skill
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Skill data with level and experience
 */
async function getCharacterSkill(characterId, skillName) {
  if (!characterId || !skillName) {
    return { skillName, skillLevel: 1, experience: 0 };
  }

  try {
    const result = await db.queryOne(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, skillName]
    );

    if (!result) {
      return { skillName, skillLevel: 1, experience: 0 };
    }

    return {
      skillName,
      skillLevel: result.skill_level,
      experience: result.experience
    };
  } catch (error) {
    // Return default on DB error
    return { skillName, skillLevel: 1, experience: 0 };
  }
}

/**
 * Get character's weapon skill for their currently equipped weapon
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Weapon skill data
 */
async function getEquippedWeaponSkill(characterId) {
  if (!characterId) {
    return {
      skillName: WEAPON_SKILL_MAP.unarmed,
      skillLevel: 1,
      experience: 0,
      weaponType: null,
      weaponName: null
    };
  }

  try {
    // Get equipped weapon
    const equipment = await equipmentService.getAllEquippedItems(characterId);
    const mainHandItem = equipment?.find(item => item.equipmentSlot === 'main_hand');

    if (!mainHandItem) {
      // No weapon equipped - use unarmed
      const unarmedSkill = await getCharacterSkill(characterId, WEAPON_SKILL_MAP.unarmed);
      return {
        ...unarmedSkill,
        weaponType: null,
        weaponName: null
      };
    }

    // Get skill for this weapon type
    const weaponType = mainHandItem.type || mainHandItem.itemType || 'weapon';
    const skillName = getSkillForWeaponType(weaponType);
    const skill = await getCharacterSkill(characterId, skillName);

    return {
      ...skill,
      weaponType,
      weaponName: mainHandItem.name || mainHandItem.itemName
    };
  } catch (error) {
    // Return default on error
    return {
      skillName: WEAPON_SKILL_MAP.unarmed,
      skillLevel: 1,
      experience: 0,
      weaponType: null,
      weaponName: null
    };
  }
}

// ============================================
// Skill Rank Functions
// ============================================

/**
 * Get skill rank from level
 * @param {number} skillLevel - Skill level
 * @returns {string} Rank name (NOVICE, APPRENTICE, etc.)
 */
function getSkillRank(skillLevel) {
  const level = skillLevel || 1;

  if (level >= SKILL_THRESHOLDS.GRANDMASTER) return 'GRANDMASTER';
  if (level >= SKILL_THRESHOLDS.MASTER) return 'MASTER';
  if (level >= SKILL_THRESHOLDS.EXPERT) return 'EXPERT';
  if (level >= SKILL_THRESHOLDS.JOURNEYMAN) return 'JOURNEYMAN';
  if (level >= SKILL_THRESHOLDS.APPRENTICE) return 'APPRENTICE';
  return 'NOVICE';
}

/**
 * Get display name for skill rank
 * @param {number} skillLevel - Skill level
 * @returns {string} Human-readable rank name
 */
function getSkillRankDisplayName(skillLevel) {
  const rank = getSkillRank(skillLevel);
  return SKILL_RANK_NAMES[rank] || 'Novice';
}

/**
 * Get progress to next rank
 * @param {number} skillLevel - Current skill level
 * @returns {Object} Progress info
 */
function getProgressToNextRank(skillLevel) {
  const level = skillLevel || 1;
  const currentRank = getSkillRank(level);

  // Find next threshold
  const thresholds = Object.entries(SKILL_THRESHOLDS)
    .sort((a, b) => a[1] - b[1]);

  const currentIndex = thresholds.findIndex(([rank]) => rank === currentRank);
  const nextThreshold = thresholds[currentIndex + 1];

  if (!nextThreshold) {
    // Already at max rank
    return {
      currentRank,
      currentRankName: SKILL_RANK_NAMES[currentRank],
      nextRank: null,
      nextRankName: null,
      currentLevel: level,
      levelsToNextRank: 0,
      progress: 100
    };
  }

  const [nextRank, nextLevel] = nextThreshold;
  const currentThresholdLevel = SKILL_THRESHOLDS[currentRank];
  const levelsInRank = nextLevel - currentThresholdLevel;
  const levelsCompleted = level - currentThresholdLevel;
  const progress = Math.floor((levelsCompleted / levelsInRank) * 100);

  return {
    currentRank,
    currentRankName: SKILL_RANK_NAMES[currentRank],
    nextRank,
    nextRankName: SKILL_RANK_NAMES[nextRank],
    currentLevel: level,
    levelsToNextRank: nextLevel - level,
    progress
  };
}

// ============================================
// Combat Bonus Calculation
// ============================================

/**
 * Calculate combat bonuses from skill level
 * @param {number} skillLevel - Skill level
 * @returns {Object} Combat bonuses
 */
function calculateSkillBonuses(skillLevel) {
  const level = skillLevel || 1;
  const rank = getSkillRank(level);
  const rankBonuses = SKILL_RANK_BONUSES[rank];

  // Calculate per-level bonuses
  const levelBonuses = {
    damageMultiplier: 1 + (level - 1) * PER_LEVEL_BONUSES.damagePerLevel,
    hitChanceBonus: (level - 1) * PER_LEVEL_BONUSES.hitChancePerLevel,
    critChanceBonus: (level - 1) * PER_LEVEL_BONUSES.critChancePerLevel
  };

  // Combine rank bonuses with level bonuses
  return {
    // Damage: multiply rank bonus by level bonus
    damageMultiplier: rankBonuses.damageMultiplier * levelBonuses.damageMultiplier,
    // Hit/crit: add rank bonus to level bonus
    hitChanceBonus: rankBonuses.hitChanceBonus + levelBonuses.hitChanceBonus,
    critChanceBonus: rankBonuses.critChanceBonus + levelBonuses.critChanceBonus,
    critDamageBonus: rankBonuses.critDamageBonus,
    rank,
    rankName: SKILL_RANK_NAMES[rank],
    skillLevel: level
  };
}

/**
 * Get combat bonuses for a character based on their equipped weapon skill
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Combat bonuses with skill info
 */
async function getCharacterWeaponBonuses(characterId) {
  const weaponSkill = await getEquippedWeaponSkill(characterId);
  const bonuses = calculateSkillBonuses(weaponSkill.skillLevel);

  return {
    ...bonuses,
    skillName: weaponSkill.skillName,
    weaponType: weaponSkill.weaponType,
    weaponName: weaponSkill.weaponName,
    experience: weaponSkill.experience
  };
}

/**
 * Apply skill bonuses to attack options
 * @param {Object} attackOptions - Current attack options
 * @param {Object} skillBonuses - Bonuses from calculateSkillBonuses
 * @returns {Object} Modified attack options
 */
function applySkillBonusesToAttack(attackOptions, skillBonuses) {
  if (!skillBonuses || skillBonuses.damageMultiplier === 1) {
    return attackOptions;
  }

  return {
    ...attackOptions,
    skillDamageMultiplier: skillBonuses.damageMultiplier,
    hitChanceBonus: (attackOptions.hitChanceBonus || 0) + skillBonuses.hitChanceBonus,
    critBonus: (attackOptions.critBonus || 0) + skillBonuses.critChanceBonus,
    critMultiplier: (attackOptions.critMultiplier || 1.5) + skillBonuses.critDamageBonus,
    skillInfo: {
      skillName: skillBonuses.skillName,
      skillLevel: skillBonuses.skillLevel,
      rank: skillBonuses.rank,
      rankName: skillBonuses.rankName
    }
  };
}

// ============================================
// Skill Experience Functions
// ============================================

/**
 * Calculate experience required for a level
 * @param {number} level - Target level
 * @returns {number} Experience required
 */
function getExpForLevel(level) {
  if (level <= 1) return 0;
  return Math.floor(
    LEVEL_EXP_CURVE.base * Math.pow(LEVEL_EXP_CURVE.multiplier, level - 2)
  );
}

/**
 * Calculate total experience required to reach a level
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
 * Calculate level from total experience
 * @param {number} totalExp - Total experience
 * @returns {number} Current level
 */
function getLevelFromExp(totalExp) {
  let level = 1;
  let expRequired = 0;

  while (true) {
    const nextLevelExp = getExpForLevel(level + 1);
    if (expRequired + nextLevelExp > totalExp) {
      break;
    }
    expRequired += nextLevelExp;
    level++;

    // Safety cap
    if (level >= 200) break;
  }

  return level;
}

/**
 * Calculate experience gain from combat action
 * @param {Object} actionResult - Combat action result
 * @param {number} attackerLevel - Attacker's character level
 * @param {number} defenderLevel - Defender's level
 * @returns {number} Experience to award
 */
function calculateCombatExpGain(actionResult, attackerLevel, defenderLevel) {
  if (!actionResult) return 0;

  let expGain = 0;

  // Base exp for hitting
  if (actionResult.damage > 0 || actionResult.hitResult?.result === 'hit') {
    expGain += SKILL_EXP_CONFIG.expPerHit;
  }

  // Bonus for critical hits
  if (actionResult.hitResult?.isCritical) {
    expGain += SKILL_EXP_CONFIG.expPerCrit;
  }

  // Bonus for killing blow
  if (actionResult.combatEnded && actionResult.endReason === 'player_victory') {
    expGain += SKILL_EXP_CONFIG.expPerKill;
  }

  // Level difference multiplier (bonus for fighting higher level enemies)
  const levelDiff = Math.max(0, (defenderLevel || 1) - (attackerLevel || 1));
  if (levelDiff > 0) {
    expGain = Math.floor(expGain * (1 + levelDiff * SKILL_EXP_CONFIG.levelDiffMultiplier));
  }

  // Clamp to min/max
  return Math.max(
    SKILL_EXP_CONFIG.minExpGain,
    Math.min(SKILL_EXP_CONFIG.maxExpGain, expGain)
  );
}

/**
 * Award skill experience to a character
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @param {number} expAmount - Experience to award
 * @returns {Promise<Object>} Updated skill info with any level ups
 */
async function awardSkillExp(characterId, skillName, expAmount) {
  if (!characterId || !skillName || !expAmount || expAmount <= 0) {
    return { success: false, error: 'Invalid parameters' };
  }

  try {
    // Get current skill
    const currentSkill = await getCharacterSkill(characterId, skillName);
    const oldLevel = currentSkill.skillLevel;
    const oldExp = currentSkill.experience;
    const newExp = oldExp + expAmount;

    // Calculate new level from total exp
    const newLevel = getLevelFromExp(newExp);
    const leveledUp = newLevel > oldLevel;

    // Update or insert skill
    if (oldLevel > 1 || oldExp > 0) {
      // Skill exists, update it
      await db.query(
        'UPDATE skills SET skill_level = ?, experience = ? WHERE character_id = ? AND skill_name = ?',
        [newLevel, newExp, characterId, skillName]
      );
    } else {
      // Create new skill entry
      await db.query(
        'INSERT INTO skills (character_id, skill_name, skill_level, experience) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE skill_level = ?, experience = ?',
        [characterId, skillName, newLevel, newExp, newLevel, newExp]
      );
    }

    const result = {
      success: true,
      skillName,
      oldLevel,
      newLevel,
      oldExp,
      newExp,
      expGained: expAmount,
      leveledUp
    };

    if (leveledUp) {
      result.levelsGained = newLevel - oldLevel;
      result.oldRank = getSkillRank(oldLevel);
      result.newRank = getSkillRank(newLevel);
      result.rankUp = result.oldRank !== result.newRank;

      if (result.rankUp) {
        result.oldRankName = SKILL_RANK_NAMES[result.oldRank];
        result.newRankName = SKILL_RANK_NAMES[result.newRank];
      }
    }

    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Award weapon skill experience based on combat result
 * @param {number} characterId - Character ID
 * @param {Object} attackResult - Attack result from damage calculation
 * @param {number} attackerLevel - Attacker level
 * @param {number} defenderLevel - Defender level
 * @returns {Promise<Object>} Experience award result
 */
async function awardCombatSkillExp(characterId, attackResult, attackerLevel, defenderLevel) {
  // Get the equipped weapon skill
  const weaponSkill = await getEquippedWeaponSkill(characterId);

  // Calculate exp gain
  const expGain = calculateCombatExpGain(attackResult, attackerLevel, defenderLevel);

  if (expGain <= 0) {
    return { success: true, expGained: 0, skillName: weaponSkill.skillName };
  }

  // Award the exp
  return awardSkillExp(characterId, weaponSkill.skillName, expGain);
}

// ============================================
// Display Formatting
// ============================================

/**
 * Format skill bonuses for display
 * @param {Object} bonuses - Skill bonuses
 * @returns {string} Formatted string
 */
function formatSkillBonuses(bonuses) {
  if (!bonuses) return 'No skill bonuses';

  const lines = [];

  // Rank and level
  lines.push(`${bonuses.rankName} (Level ${bonuses.skillLevel})`);

  // Bonuses
  const dmgBonus = Math.round((bonuses.damageMultiplier - 1) * 100);
  if (dmgBonus > 0) {
    lines.push(`  +${dmgBonus}% damage`);
  }

  if (bonuses.hitChanceBonus > 0) {
    lines.push(`  +${bonuses.hitChanceBonus.toFixed(1)}% hit chance`);
  }

  if (bonuses.critChanceBonus > 0) {
    lines.push(`  +${bonuses.critChanceBonus.toFixed(1)}% critical chance`);
  }

  if (bonuses.critDamageBonus > 0) {
    lines.push(`  +${Math.round(bonuses.critDamageBonus * 100)}% critical damage`);
  }

  return lines.join('\n');
}

/**
 * Format skill experience award for display
 * @param {Object} awardResult - Result from awardSkillExp
 * @returns {string} Formatted string
 */
function formatSkillExpAward(awardResult) {
  if (!awardResult || !awardResult.success) {
    return '';
  }

  const lines = [];

  // Basic exp gain
  lines.push(`+${awardResult.expGained} ${awardResult.skillName} exp`);

  // Level up notification
  if (awardResult.leveledUp) {
    lines.push(`Your ${awardResult.skillName} skill increased to level ${awardResult.newLevel}!`);

    if (awardResult.rankUp) {
      lines.push(`You have reached ${awardResult.newRankName} rank!`);
    }
  }

  return lines.join('\n');
}

/**
 * Format weapon skill summary
 * @param {Object} weaponSkill - Weapon skill data
 * @returns {string} Formatted summary
 */
function formatWeaponSkillSummary(weaponSkill) {
  if (!weaponSkill) return 'No weapon skill data';

  const bonuses = calculateSkillBonuses(weaponSkill.skillLevel);
  const progress = getProgressToNextRank(weaponSkill.skillLevel);

  const lines = [
    `=== ${weaponSkill.skillName.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} ===`,
    `Level: ${weaponSkill.skillLevel} (${bonuses.rankName})`
  ];

  if (weaponSkill.weaponName) {
    lines.push(`Weapon: ${weaponSkill.weaponName}`);
  }

  lines.push('');
  lines.push('Combat Bonuses:');

  const dmgBonus = Math.round((bonuses.damageMultiplier - 1) * 100);
  lines.push(`  Damage: +${dmgBonus}%`);
  lines.push(`  Hit Chance: +${bonuses.hitChanceBonus.toFixed(1)}%`);
  lines.push(`  Crit Chance: +${bonuses.critChanceBonus.toFixed(1)}%`);
  if (bonuses.critDamageBonus > 0) {
    lines.push(`  Crit Damage: +${Math.round(bonuses.critDamageBonus * 100)}%`);
  }

  if (progress.nextRank) {
    lines.push('');
    lines.push(`Progress to ${progress.nextRankName}: ${progress.progress}% (${progress.levelsToNextRank} levels)`);
  }

  return lines.join('\n');
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get all weapon skills for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object[]>} Array of weapon skills with levels
 */
async function getAllCharacterWeaponSkills(characterId) {
  if (!characterId) {
    return [];
  }

  try {
    const weaponSkillNames = getAllWeaponSkills();
    const placeholders = weaponSkillNames.map(() => '?').join(',');

    const results = await db.query(
      `SELECT skill_name, skill_level, experience FROM skills
       WHERE character_id = ? AND skill_name IN (${placeholders})
       ORDER BY skill_level DESC`,
      [characterId, ...weaponSkillNames]
    );

    // Create a map of existing skills
    const skillMap = new Map(results.map(r => [r.skill_name, r]));

    // Return all weapon skills with their levels (default to 1)
    return weaponSkillNames.map(skillName => {
      const existing = skillMap.get(skillName);
      const level = existing ? existing.skill_level : 1;
      return {
        skillName,
        skillLevel: level,
        experience: existing ? existing.experience : 0,
        rank: getSkillRank(level),
        rankName: getSkillRankDisplayName(level)
      };
    });
  } catch (error) {
    return [];
  }
}

/**
 * Reset all skill data (for testing)
 */
function reset() {
  // Nothing to reset - this service is stateless
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  WEAPON_SKILL_MAP,
  SKILL_THRESHOLDS,
  SKILL_RANK_NAMES,
  SKILL_RANK_BONUSES,
  PER_LEVEL_BONUSES,
  SKILL_EXP_CONFIG,
  LEVEL_EXP_CURVE,

  // Skill lookup
  getSkillForWeaponType,
  getAllWeaponSkills,
  isWeaponSkill,
  getCharacterSkill,
  getEquippedWeaponSkill,
  getAllCharacterWeaponSkills,

  // Rank functions
  getSkillRank,
  getSkillRankDisplayName,
  getProgressToNextRank,

  // Combat bonuses
  calculateSkillBonuses,
  getCharacterWeaponBonuses,
  applySkillBonusesToAttack,

  // Experience functions
  getExpForLevel,
  getTotalExpForLevel,
  getLevelFromExp,
  calculateCombatExpGain,
  awardSkillExp,
  awardCombatSkillExp,

  // Formatting
  formatSkillBonuses,
  formatSkillExpAward,
  formatWeaponSkillSummary,

  // Utility
  reset
};
