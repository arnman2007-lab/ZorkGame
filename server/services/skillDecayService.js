/**
 * Skill Decay Service
 * Handles skill decay for unused skills
 * Skills that haven't been used for a configurable period will slowly lose experience
 */

const db = require('../database');
const skillExperienceService = require('./skillExperienceService');

// ============================================
// Configuration
// ============================================

// Decay configuration
const DECAY_CONFIG = {
  // Minimum days of inactivity before decay starts
  inactivityThresholdDays: 30,

  // How often decay is applied (in days)
  decayIntervalDays: 7,

  // Base decay percentage per interval (of current exp)
  baseDecayPercent: 2,

  // Maximum decay percentage per interval
  maxDecayPercent: 5,

  // Minimum skill level after decay (skills won't go below this)
  minimumSkillLevel: 1,

  // Categories immune to decay
  immuneCategories: [],

  // Specific skills immune to decay
  immuneSkills: [],

  // Whether decay is enabled globally
  enabled: true
};

// Decay result types
const DECAY_RESULT = {
  SUCCESS: 'success',
  NO_DECAY_NEEDED: 'no_decay_needed',
  SKILL_IMMUNE: 'skill_immune',
  DECAY_DISABLED: 'decay_disabled',
  MINIMUM_LEVEL: 'minimum_level',
  ERROR: 'error'
};

// Event types for notifications
const DECAY_EVENTS = {
  SKILL_DECAYED: 'skill_decayed',
  LEVEL_LOST: 'level_lost',
  DECAY_WARNING: 'decay_warning',
  DECAY_PREVENTED: 'decay_prevented'
};

// In-memory configuration overrides
let configOverrides = {};

// ============================================
// Configuration Functions
// ============================================

/**
 * Get current decay configuration
 * @returns {Object} Current decay configuration
 */
function getConfig() {
  return { ...DECAY_CONFIG, ...configOverrides };
}

/**
 * Update decay configuration
 * @param {Object} updates - Configuration updates
 * @returns {Object} Updated configuration
 */
function setConfig(updates) {
  if (updates && typeof updates === 'object') {
    configOverrides = { ...configOverrides, ...updates };
  }
  return getConfig();
}

/**
 * Reset configuration to defaults
 * @returns {Object} Default configuration
 */
function resetConfig() {
  configOverrides = {};
  return getConfig();
}

/**
 * Enable or disable decay globally
 * @param {boolean} enabled - Whether decay is enabled
 * @returns {Object} Updated configuration
 */
function setDecayEnabled(enabled) {
  return setConfig({ enabled: !!enabled });
}

/**
 * Check if decay is enabled
 * @returns {boolean} Whether decay is enabled
 */
function isDecayEnabled() {
  return getConfig().enabled;
}

/**
 * Add a skill to immune list
 * @param {string} skillName - Skill name to make immune
 */
function addImmuneSkill(skillName) {
  if (!skillName) return;
  const config = getConfig();
  const immuneSkills = [...config.immuneSkills];
  const normalized = skillName.toLowerCase().trim();
  if (!immuneSkills.includes(normalized)) {
    immuneSkills.push(normalized);
    setConfig({ immuneSkills });
  }
}

/**
 * Remove a skill from immune list
 * @param {string} skillName - Skill name to remove from immune list
 */
function removeImmuneSkill(skillName) {
  if (!skillName) return;
  const config = getConfig();
  const normalized = skillName.toLowerCase().trim();
  const immuneSkills = config.immuneSkills.filter(s => s !== normalized);
  setConfig({ immuneSkills });
}

/**
 * Add a category to immune list
 * @param {string} category - Category to make immune
 */
function addImmuneCategory(category) {
  if (!category) return;
  const config = getConfig();
  const immuneCategories = [...config.immuneCategories];
  if (!immuneCategories.includes(category)) {
    immuneCategories.push(category);
    setConfig({ immuneCategories });
  }
}

/**
 * Remove a category from immune list
 * @param {string} category - Category to remove from immune list
 */
function removeImmuneCategory(category) {
  if (!category) return;
  const config = getConfig();
  const immuneCategories = config.immuneCategories.filter(c => c !== category);
  setConfig({ immuneCategories });
}

// ============================================
// Decay Calculation Functions
// ============================================

/**
 * Check if a skill is immune to decay
 * @param {string} skillName - Skill name
 * @returns {boolean} Whether skill is immune
 */
function isSkillImmune(skillName) {
  if (!skillName) return false;

  const config = getConfig();
  const normalized = skillName.toLowerCase().trim();

  // Check if specific skill is immune
  if (config.immuneSkills.includes(normalized)) {
    return true;
  }

  // Check if skill's category is immune
  const skillInfo = skillExperienceService.getSkillInfo(normalized);
  if (skillInfo && config.immuneCategories.includes(skillInfo.category)) {
    return true;
  }

  return false;
}

/**
 * Calculate days since skill was last used
 * @param {Date|string|null} lastUsed - Last used timestamp
 * @returns {number} Days since last use (or Infinity if never used)
 */
function getDaysSinceLastUse(lastUsed) {
  if (!lastUsed) {
    // If never used, return a large number to trigger decay
    return Infinity;
  }

  const lastUsedDate = new Date(lastUsed);
  const now = new Date();
  const diffMs = now - lastUsedDate;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return Math.max(0, diffDays);
}

/**
 * Calculate decay amount for a skill
 * @param {Object} skill - Skill data with experience and last_used
 * @returns {Object} Decay calculation result
 */
function calculateDecay(skill) {
  if (!skill) {
    return {
      shouldDecay: false,
      reason: 'invalid_skill',
      decayAmount: 0
    };
  }

  const config = getConfig();

  // Check if decay is enabled
  if (!config.enabled) {
    return {
      shouldDecay: false,
      reason: DECAY_RESULT.DECAY_DISABLED,
      decayAmount: 0
    };
  }

  // Check if skill is immune
  if (isSkillImmune(skill.skill_name || skill.skillName)) {
    return {
      shouldDecay: false,
      reason: DECAY_RESULT.SKILL_IMMUNE,
      decayAmount: 0
    };
  }

  // Check if skill is already at minimum level
  const currentLevel = skill.skill_level || skill.skillLevel || 1;
  const currentExp = skill.experience || 0;
  if (currentLevel <= config.minimumSkillLevel && currentExp === 0) {
    return {
      shouldDecay: false,
      reason: DECAY_RESULT.MINIMUM_LEVEL,
      decayAmount: 0
    };
  }

  // Calculate days since last use
  const lastUsed = skill.last_used || skill.lastUsed || null;
  const daysSinceUse = getDaysSinceLastUse(lastUsed);

  // Check if past inactivity threshold
  if (daysSinceUse < config.inactivityThresholdDays) {
    return {
      shouldDecay: false,
      reason: DECAY_RESULT.NO_DECAY_NEEDED,
      daysUntilDecay: config.inactivityThresholdDays - daysSinceUse,
      daysSinceUse,
      decayAmount: 0
    };
  }

  // Calculate how many decay intervals have passed
  const daysOverThreshold = daysSinceUse - config.inactivityThresholdDays;
  const decayIntervals = Math.floor(daysOverThreshold / config.decayIntervalDays) + 1;

  // Calculate decay percentage (increases slightly with more intervals, capped at max)
  const decayPercent = Math.min(
    config.baseDecayPercent * Math.sqrt(decayIntervals),
    config.maxDecayPercent
  );

  // Calculate experience to decay
  const decayAmount = Math.floor(currentExp * (decayPercent / 100));

  // Calculate potential new experience (but don't go below minimum for level)
  const minExpForLevel = skillExperienceService.getTotalExpForLevel(config.minimumSkillLevel);
  const potentialNewExp = Math.max(minExpForLevel, currentExp - decayAmount);
  const actualDecayAmount = currentExp - potentialNewExp;

  if (actualDecayAmount <= 0) {
    return {
      shouldDecay: false,
      reason: DECAY_RESULT.MINIMUM_LEVEL,
      decayAmount: 0
    };
  }

  // Calculate if this would cause a level loss
  const newLevel = skillExperienceService.getLevelFromExp(potentialNewExp);
  const wouldLoseLevel = newLevel < currentLevel;

  return {
    shouldDecay: true,
    reason: DECAY_RESULT.SUCCESS,
    decayAmount: actualDecayAmount,
    decayPercent,
    daysSinceUse,
    decayIntervals,
    currentExp,
    newExp: potentialNewExp,
    currentLevel,
    newLevel,
    wouldLoseLevel,
    levelsLost: currentLevel - newLevel
  };
}

// ============================================
// Skill Usage Tracking
// ============================================

/**
 * Mark a skill as used (updates last_used timestamp)
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Result
 */
async function markSkillUsed(characterId, skillName) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    // Check if skill exists for character
    const skill = await db.queryOne(
      'SELECT id FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    if (skill) {
      // Update existing skill's last_used
      await db.query(
        'UPDATE skills SET last_used = NOW() WHERE id = ?',
        [skill.id]
      );
    } else {
      // Skill doesn't exist yet - create it with last_used set
      await db.query(
        'INSERT INTO skills (character_id, skill_name, skill_level, experience, last_used) VALUES (?, ?, 1, 0, NOW())',
        [characterId, normalizedSkillName]
      );
    }

    return {
      success: true,
      skillName: normalizedSkillName,
      characterId,
      lastUsed: new Date()
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to mark skill as used: ${err.message}`
    };
  }
}

/**
 * Get skill's last used timestamp
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Result with last_used info
 */
async function getSkillLastUsed(characterId, skillName) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required'
    };
  }

  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    const skill = await db.queryOne(
      'SELECT last_used FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    if (!skill) {
      return {
        success: true,
        skillName: normalizedSkillName,
        lastUsed: null,
        daysSinceUse: Infinity,
        neverUsed: true
      };
    }

    const daysSinceUse = getDaysSinceLastUse(skill.last_used);

    return {
      success: true,
      skillName: normalizedSkillName,
      lastUsed: skill.last_used,
      daysSinceUse,
      neverUsed: skill.last_used === null
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to get skill last used: ${err.message}`
    };
  }
}

// ============================================
// Decay Application Functions
// ============================================

/**
 * Apply decay to a single skill
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Promise<Object>} Decay result
 */
async function applySkillDecay(characterId, skillName) {
  if (!characterId || !skillName) {
    return {
      success: false,
      error: 'Character ID and skill name are required',
      result: DECAY_RESULT.ERROR
    };
  }

  const normalizedSkillName = skillName.toLowerCase().trim();

  try {
    // Get current skill data
    const skill = await db.queryOne(
      'SELECT id, skill_name, skill_level, experience, last_used FROM skills WHERE character_id = ? AND skill_name = ?',
      [characterId, normalizedSkillName]
    );

    if (!skill) {
      return {
        success: false,
        error: 'Skill not found',
        result: DECAY_RESULT.ERROR
      };
    }

    // Calculate decay
    const decayCalc = calculateDecay(skill);

    if (!decayCalc.shouldDecay) {
      return {
        success: true,
        decayed: false,
        result: decayCalc.reason,
        skillName: normalizedSkillName,
        ...decayCalc
      };
    }

    // Apply decay
    const newExp = decayCalc.newExp;
    const newLevel = decayCalc.newLevel;

    await db.query(
      'UPDATE skills SET experience = ?, skill_level = ? WHERE id = ?',
      [newExp, newLevel, skill.id]
    );

    const skillInfo = skillExperienceService.getSkillInfo(normalizedSkillName);

    return {
      success: true,
      decayed: true,
      result: DECAY_RESULT.SUCCESS,
      skillName: normalizedSkillName,
      displayName: skillInfo?.displayName || normalizedSkillName,
      oldExp: decayCalc.currentExp,
      newExp,
      expLost: decayCalc.decayAmount,
      oldLevel: decayCalc.currentLevel,
      newLevel,
      levelLost: decayCalc.wouldLoseLevel,
      levelsLost: decayCalc.levelsLost,
      daysSinceUse: decayCalc.daysSinceUse,
      decayPercent: decayCalc.decayPercent
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to apply skill decay: ${err.message}`,
      result: DECAY_RESULT.ERROR
    };
  }
}

/**
 * Apply decay to all skills for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Decay results for all skills
 */
async function applyAllSkillDecay(characterId) {
  if (!characterId) {
    return {
      success: false,
      error: 'Character ID is required',
      results: []
    };
  }

  const config = getConfig();

  if (!config.enabled) {
    return {
      success: true,
      decayEnabled: false,
      results: [],
      message: 'Skill decay is disabled'
    };
  }

  try {
    // Get all skills for character
    const skills = await db.query(
      'SELECT skill_name, skill_level, experience, last_used FROM skills WHERE character_id = ?',
      [characterId]
    );

    if (skills.length === 0) {
      return {
        success: true,
        results: [],
        totalDecayed: 0,
        message: 'No skills to process'
      };
    }

    const results = [];
    let totalDecayed = 0;
    let totalExpLost = 0;
    let totalLevelsLost = 0;

    for (const skill of skills) {
      const result = await applySkillDecay(characterId, skill.skill_name);
      results.push(result);

      if (result.decayed) {
        totalDecayed++;
        totalExpLost += result.expLost || 0;
        totalLevelsLost += result.levelsLost || 0;
      }
    }

    return {
      success: true,
      results,
      totalSkills: skills.length,
      totalDecayed,
      totalExpLost,
      totalLevelsLost
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to apply all skill decay: ${err.message}`,
      results: []
    };
  }
}

/**
 * Get decay preview for a character's skills (without applying)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Preview of decay for all skills
 */
async function previewAllSkillDecay(characterId) {
  if (!characterId) {
    return {
      success: false,
      error: 'Character ID is required',
      results: []
    };
  }

  const config = getConfig();

  if (!config.enabled) {
    return {
      success: true,
      decayEnabled: false,
      results: [],
      message: 'Skill decay is disabled'
    };
  }

  try {
    // Get all skills for character
    const skills = await db.query(
      'SELECT skill_name, skill_level, experience, last_used FROM skills WHERE character_id = ?',
      [characterId]
    );

    if (skills.length === 0) {
      return {
        success: true,
        results: [],
        totalWillDecay: 0,
        message: 'No skills to process'
      };
    }

    const results = [];
    let totalWillDecay = 0;
    let totalExpAtRisk = 0;

    for (const skill of skills) {
      const decayCalc = calculateDecay(skill);
      const skillInfo = skillExperienceService.getSkillInfo(skill.skill_name);

      const preview = {
        skillName: skill.skill_name,
        displayName: skillInfo?.displayName || skill.skill_name,
        currentLevel: skill.skill_level,
        currentExp: skill.experience,
        lastUsed: skill.last_used,
        daysSinceUse: getDaysSinceLastUse(skill.last_used),
        willDecay: decayCalc.shouldDecay,
        decayReason: decayCalc.reason
      };

      if (decayCalc.shouldDecay) {
        preview.expToLose = decayCalc.decayAmount;
        preview.levelAfterDecay = decayCalc.newLevel;
        preview.expAfterDecay = decayCalc.newExp;
        preview.wouldLoseLevel = decayCalc.wouldLoseLevel;
        preview.levelsToLose = decayCalc.levelsLost;
        preview.decayPercent = decayCalc.decayPercent;

        totalWillDecay++;
        totalExpAtRisk += decayCalc.decayAmount;
      } else if (decayCalc.daysUntilDecay !== undefined) {
        preview.daysUntilDecay = decayCalc.daysUntilDecay;
      }

      results.push(preview);
    }

    return {
      success: true,
      results,
      totalSkills: skills.length,
      totalWillDecay,
      totalExpAtRisk
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to preview skill decay: ${err.message}`,
      results: []
    };
  }
}

/**
 * Get skills that are at risk of decay (approaching threshold)
 * @param {number} characterId - Character ID
 * @param {number} [warningDays=7] - Days before threshold to warn
 * @returns {Promise<Object>} Skills at risk
 */
async function getSkillsAtRiskOfDecay(characterId, warningDays = 7) {
  if (!characterId) {
    return {
      success: false,
      error: 'Character ID is required',
      atRisk: []
    };
  }

  const config = getConfig();

  if (!config.enabled) {
    return {
      success: true,
      decayEnabled: false,
      atRisk: [],
      message: 'Skill decay is disabled'
    };
  }

  try {
    const skills = await db.query(
      'SELECT skill_name, skill_level, experience, last_used FROM skills WHERE character_id = ?',
      [characterId]
    );

    const atRisk = [];
    const decaying = [];

    for (const skill of skills) {
      // Skip immune skills
      if (isSkillImmune(skill.skill_name)) {
        continue;
      }

      // Skip minimum level skills with no experience
      if (skill.skill_level <= config.minimumSkillLevel && skill.experience === 0) {
        continue;
      }

      const daysSinceUse = getDaysSinceLastUse(skill.last_used);
      const daysUntilDecay = config.inactivityThresholdDays - daysSinceUse;
      const skillInfo = skillExperienceService.getSkillInfo(skill.skill_name);

      if (daysUntilDecay <= 0) {
        // Already decaying
        const decayCalc = calculateDecay(skill);
        decaying.push({
          skillName: skill.skill_name,
          displayName: skillInfo?.displayName || skill.skill_name,
          level: skill.skill_level,
          daysSinceUse,
          daysOverdue: Math.abs(daysUntilDecay),
          expAtRisk: decayCalc.decayAmount,
          wouldLoseLevel: decayCalc.wouldLoseLevel
        });
      } else if (daysUntilDecay <= warningDays) {
        // At risk
        atRisk.push({
          skillName: skill.skill_name,
          displayName: skillInfo?.displayName || skill.skill_name,
          level: skill.skill_level,
          daysSinceUse,
          daysUntilDecay
        });
      }
    }

    // Sort by urgency
    atRisk.sort((a, b) => a.daysUntilDecay - b.daysUntilDecay);
    decaying.sort((a, b) => b.daysOverdue - a.daysOverdue);

    return {
      success: true,
      atRisk,
      decaying,
      totalAtRisk: atRisk.length,
      totalDecaying: decaying.length
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to get skills at risk: ${err.message}`,
      atRisk: [],
      decaying: []
    };
  }
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format decay notification for display
 * @param {Object} decayResult - Result from applySkillDecay
 * @returns {string} Formatted notification
 */
function formatDecayNotification(decayResult) {
  if (!decayResult || !decayResult.decayed) {
    return '';
  }

  const lines = [];
  const displayName = decayResult.displayName || decayResult.skillName;

  lines.push(`Your ${displayName} skill has decayed due to inactivity.`);
  lines.push(`-${decayResult.expLost} experience (${decayResult.daysSinceUse} days unused)`);

  if (decayResult.levelLost) {
    if (decayResult.levelsLost === 1) {
      lines.push(`You lost a level in ${displayName}! Now level ${decayResult.newLevel}.`);
    } else {
      lines.push(`You lost ${decayResult.levelsLost} levels in ${displayName}! Now level ${decayResult.newLevel}.`);
    }
  }

  lines.push('Use this skill to prevent further decay.');

  return lines.join('\n');
}

/**
 * Format decay warning for display
 * @param {Object} atRiskSkill - Skill at risk of decay
 * @returns {string} Formatted warning
 */
function formatDecayWarning(atRiskSkill) {
  if (!atRiskSkill) {
    return '';
  }

  const displayName = atRiskSkill.displayName || atRiskSkill.skillName;

  if (atRiskSkill.daysUntilDecay === 1) {
    return `Warning: Your ${displayName} skill will begin to decay tomorrow! Use it to prevent decay.`;
  } else {
    return `Warning: Your ${displayName} skill will begin to decay in ${atRiskSkill.daysUntilDecay} days. Use it to prevent decay.`;
  }
}

/**
 * Format decay status for a skill
 * @param {Object} skill - Skill with decay info
 * @returns {string} Formatted status
 */
function formatSkillDecayStatus(skill) {
  if (!skill) {
    return 'Unknown skill';
  }

  const displayName = skill.displayName || skill.skillName || skill.skill_name;
  const config = getConfig();

  if (isSkillImmune(skill.skillName || skill.skill_name)) {
    return `${displayName}: Immune to decay`;
  }

  const daysSinceUse = getDaysSinceLastUse(skill.lastUsed || skill.last_used);

  if (daysSinceUse === Infinity) {
    return `${displayName}: Never used - will decay after ${config.inactivityThresholdDays} days`;
  }

  const daysUntilDecay = config.inactivityThresholdDays - daysSinceUse;

  if (daysUntilDecay > 0) {
    return `${displayName}: Last used ${daysSinceUse} days ago (${daysUntilDecay} days until decay)`;
  } else {
    return `${displayName}: Last used ${daysSinceUse} days ago (DECAYING)`;
  }
}

/**
 * Format summary of all decay for character
 * @param {Object} decayResults - Results from applyAllSkillDecay
 * @returns {string} Formatted summary
 */
function formatDecaySummary(decayResults) {
  if (!decayResults || !decayResults.success) {
    return 'Could not process skill decay.';
  }

  if (!decayResults.results || decayResults.results.length === 0) {
    return 'No skills to process for decay.';
  }

  if (decayResults.totalDecayed === 0) {
    return 'No skills have decayed.';
  }

  const lines = [];
  lines.push(`${decayResults.totalDecayed} skill(s) have decayed:`);

  for (const result of decayResults.results) {
    if (result.decayed) {
      const levelInfo = result.levelLost
        ? ` (lost ${result.levelsLost} level${result.levelsLost > 1 ? 's' : ''})`
        : '';
      lines.push(`  - ${result.displayName}: -${result.expLost} exp${levelInfo}`);
    }
  }

  lines.push(`Total experience lost: ${decayResults.totalExpLost}`);
  if (decayResults.totalLevelsLost > 0) {
    lines.push(`Total levels lost: ${decayResults.totalLevelsLost}`);
  }

  return lines.join('\n');
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  DECAY_CONFIG,
  DECAY_RESULT,
  DECAY_EVENTS,

  // Configuration
  getConfig,
  setConfig,
  resetConfig,
  setDecayEnabled,
  isDecayEnabled,
  addImmuneSkill,
  removeImmuneSkill,
  addImmuneCategory,
  removeImmuneCategory,

  // Decay calculations
  isSkillImmune,
  getDaysSinceLastUse,
  calculateDecay,

  // Skill usage tracking
  markSkillUsed,
  getSkillLastUsed,

  // Decay application
  applySkillDecay,
  applyAllSkillDecay,
  previewAllSkillDecay,
  getSkillsAtRiskOfDecay,

  // Formatting
  formatDecayNotification,
  formatDecayWarning,
  formatSkillDecayStatus,
  formatDecaySummary
};
