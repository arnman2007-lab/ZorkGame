/**
 * Level Requirement Curve Service
 * Handles exponential experience curve calculations for character leveling
 *
 * This service provides the mathematical foundation for the leveling system,
 * calculating experience requirements with an exponential growth curve.
 */

// ============================================
// Curve Configuration
// ============================================

const CURVE_PRESETS = {
  // Standard balanced progression
  standard: {
    name: 'Standard',
    baseExp: 100,
    growthFactor: 1.15,
    maxLevel: 100,
    description: 'Balanced progression suitable for most players'
  },

  // Faster leveling for casual play
  casual: {
    name: 'Casual',
    baseExp: 75,
    growthFactor: 1.10,
    maxLevel: 100,
    description: 'Faster progression for casual players'
  },

  // Slower, more challenging progression
  hardcore: {
    name: 'Hardcore',
    baseExp: 150,
    growthFactor: 1.20,
    maxLevel: 100,
    description: 'Slower progression for dedicated players'
  },

  // Very fast leveling (for testing or events)
  accelerated: {
    name: 'Accelerated',
    baseExp: 50,
    growthFactor: 1.08,
    maxLevel: 100,
    description: 'Very fast progression for events or testing'
  }
};

// Active curve configuration
let activeCurve = { ...CURVE_PRESETS.standard };

// Cached lookup table for experience requirements
let expLookupTable = null;

// ============================================
// Core Curve Functions
// ============================================

/**
 * Calculate experience required for a single level transition
 * @param {number} fromLevel - Starting level
 * @param {Object} [curve] - Optional curve config (uses active curve if not provided)
 * @returns {number} Experience required to go from fromLevel to fromLevel + 1
 */
function getExpForLevelTransition(fromLevel, curve = activeCurve) {
  if (fromLevel < 1) {
    return curve.baseExp;
  }

  if (fromLevel >= curve.maxLevel) {
    return Infinity;
  }

  // Exponential formula: base * (factor ^ (level - 1))
  // Level 1→2 requires baseExp
  // Level 2→3 requires baseExp * factor
  // Level 3→4 requires baseExp * factor^2
  // etc.
  return Math.floor(curve.baseExp * Math.pow(curve.growthFactor, fromLevel - 1));
}

/**
 * Calculate total experience required to reach a specific level
 * @param {number} targetLevel - The level to reach
 * @param {Object} [curve] - Optional curve config
 * @returns {number} Total cumulative experience required
 */
function getTotalExpForLevel(targetLevel, curve = activeCurve) {
  if (targetLevel <= 1) {
    return 0;
  }

  if (targetLevel > curve.maxLevel) {
    targetLevel = curve.maxLevel;
  }

  // Sum of geometric series: base * (1 + factor + factor^2 + ... + factor^(n-2))
  // Using the formula: base * (factor^(n-1) - 1) / (factor - 1)
  const n = targetLevel - 1; // Number of level transitions
  const factor = curve.growthFactor;
  const base = curve.baseExp;

  if (factor === 1) {
    // Linear case (shouldn't happen with normal config)
    return base * n;
  }

  // Geometric series sum
  const sum = base * (Math.pow(factor, n) - 1) / (factor - 1);
  return Math.floor(sum);
}

/**
 * Determine what level corresponds to a given experience amount
 * @param {number} totalExp - Total experience points
 * @param {Object} [curve] - Optional curve config
 * @returns {number} The level achieved with this experience
 */
function getLevelFromExp(totalExp, curve = activeCurve) {
  if (totalExp < curve.baseExp) {
    return 1;
  }

  // Binary search for efficiency on high levels
  let low = 1;
  let high = curve.maxLevel;

  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    const expRequired = getTotalExpForLevel(mid, curve);

    if (expRequired <= totalExp) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  return low;
}

/**
 * Get detailed progress information for experience display
 * @param {number} level - Current level
 * @param {number} totalExp - Total experience
 * @param {Object} [curve] - Optional curve config
 * @returns {Object} Progress details
 */
function getProgressDetails(level, totalExp, curve = activeCurve) {
  const isMaxLevel = level >= curve.maxLevel;

  if (isMaxLevel) {
    return {
      level,
      totalExp,
      expInCurrentLevel: 0,
      expForNextLevel: Infinity,
      expRemaining: 0,
      percentage: 100,
      isMaxLevel: true,
      nextLevel: null
    };
  }

  const expAtCurrentLevel = getTotalExpForLevel(level, curve);
  const expAtNextLevel = getTotalExpForLevel(level + 1, curve);
  const expNeeded = expAtNextLevel - expAtCurrentLevel;
  const expProgress = totalExp - expAtCurrentLevel;
  const percentage = Math.min(100, Math.max(0, Math.floor((expProgress / expNeeded) * 100)));

  return {
    level,
    totalExp,
    expInCurrentLevel: Math.max(0, expProgress),
    expForNextLevel: expNeeded,
    expRemaining: Math.max(0, expNeeded - expProgress),
    percentage,
    isMaxLevel: false,
    nextLevel: level + 1
  };
}

// ============================================
// Lookup Table Functions
// ============================================

/**
 * Generate the experience lookup table for all levels
 * @param {Object} [curve] - Optional curve config
 * @returns {Array} Array of experience requirements by level
 */
function generateLookupTable(curve = activeCurve) {
  const table = [];

  for (let level = 0; level <= curve.maxLevel; level++) {
    const totalExp = getTotalExpForLevel(level, curve);
    const expToNext = level < curve.maxLevel ? getExpForLevelTransition(level, curve) : Infinity;

    table.push({
      level,
      totalExpRequired: totalExp,
      expToNextLevel: expToNext
    });
  }

  return table;
}

/**
 * Get or regenerate the cached lookup table
 * @param {boolean} [forceRegenerate] - Force regeneration of table
 * @returns {Array} The lookup table
 */
function getLookupTable(forceRegenerate = false) {
  if (!expLookupTable || forceRegenerate) {
    expLookupTable = generateLookupTable(activeCurve);
  }
  return expLookupTable;
}

/**
 * Get experience info from lookup table (fast access)
 * @param {number} level - Target level
 * @returns {Object|null} Experience info or null if invalid level
 */
function getFromLookupTable(level) {
  const table = getLookupTable();
  if (level < 0 || level > activeCurve.maxLevel) {
    return null;
  }
  return table[level];
}

// ============================================
// Curve Analysis Functions
// ============================================

/**
 * Get experience requirements for a range of levels
 * @param {number} startLevel - Starting level
 * @param {number} endLevel - Ending level
 * @param {Object} [curve] - Optional curve config
 * @returns {Array} Array of level requirement objects
 */
function getExpRange(startLevel, endLevel, curve = activeCurve) {
  const range = [];
  const start = Math.max(1, startLevel);
  const end = Math.min(curve.maxLevel, endLevel);

  for (let level = start; level <= end; level++) {
    range.push({
      level,
      totalExpRequired: getTotalExpForLevel(level, curve),
      expToNextLevel: level < curve.maxLevel ? getExpForLevelTransition(level, curve) : Infinity,
      cumulativeFromStart: getTotalExpForLevel(level, curve) - getTotalExpForLevel(start, curve)
    });
  }

  return range;
}

/**
 * Calculate how much experience is needed to go from one level to another
 * @param {number} fromLevel - Starting level
 * @param {number} toLevel - Target level
 * @param {Object} [curve] - Optional curve config
 * @returns {number} Total experience needed
 */
function getExpBetweenLevels(fromLevel, toLevel, curve = activeCurve) {
  if (fromLevel >= toLevel) {
    return 0;
  }

  const fromExp = getTotalExpForLevel(fromLevel, curve);
  const toExp = getTotalExpForLevel(toLevel, curve);

  return toExp - fromExp;
}

/**
 * Estimate levels gained from a given amount of experience at a starting level
 * @param {number} currentLevel - Current level
 * @param {number} currentExp - Current total exp
 * @param {number} expGained - Experience to be gained
 * @param {Object} [curve] - Optional curve config
 * @returns {Object} Level gain estimation
 */
function estimateLevelGain(currentLevel, currentExp, expGained, curve = activeCurve) {
  const newTotalExp = currentExp + expGained;
  const newLevel = getLevelFromExp(newTotalExp, curve);
  const levelsGained = newLevel - currentLevel;

  return {
    currentLevel,
    currentExp,
    expGained,
    newTotalExp,
    newLevel,
    levelsGained,
    willLevelUp: levelsGained > 0,
    progressAfter: getProgressDetails(newLevel, newTotalExp, curve)
  };
}

/**
 * Get curve statistics and key milestones
 * @param {Object} [curve] - Optional curve config
 * @returns {Object} Curve statistics
 */
function getCurveStatistics(curve = activeCurve) {
  const milestones = [10, 25, 50, 75, 100].filter(l => l <= curve.maxLevel);
  const milestoneData = milestones.map(level => ({
    level,
    totalExp: getTotalExpForLevel(level, curve),
    expForThisLevel: getExpForLevelTransition(level - 1, curve)
  }));

  const totalExpToMax = getTotalExpForLevel(curve.maxLevel, curve);
  const halfwayExp = Math.floor(totalExpToMax / 2);
  const halfwayLevel = getLevelFromExp(halfwayExp, curve);

  return {
    curveName: curve.name,
    baseExp: curve.baseExp,
    growthFactor: curve.growthFactor,
    maxLevel: curve.maxLevel,
    totalExpToMax,
    halfwayLevel,
    halfwayExp: getTotalExpForLevel(halfwayLevel, curve),
    milestones: milestoneData,
    expAtLevel10: getTotalExpForLevel(10, curve),
    expAtLevel50: curve.maxLevel >= 50 ? getTotalExpForLevel(50, curve) : null,
    expAtMaxLevel: totalExpToMax
  };
}

// ============================================
// Curve Preset Functions
// ============================================

/**
 * Get all available curve presets
 * @returns {Object} Map of preset names to configurations
 */
function getPresets() {
  return JSON.parse(JSON.stringify(CURVE_PRESETS));
}

/**
 * Get a specific curve preset
 * @param {string} presetName - Name of the preset
 * @returns {Object|null} Preset configuration or null
 */
function getPreset(presetName) {
  const preset = CURVE_PRESETS[presetName?.toLowerCase()];
  return preset ? { ...preset } : null;
}

/**
 * Get the active curve configuration
 * @returns {Object} Active curve config
 */
function getActiveCurve() {
  return { ...activeCurve };
}

/**
 * Set the active curve configuration
 * @param {Object|string} curveOrPreset - Curve config object or preset name
 */
function setActiveCurve(curveOrPreset) {
  if (typeof curveOrPreset === 'string') {
    const preset = getPreset(curveOrPreset);
    if (!preset) {
      throw new Error(`Unknown curve preset: ${curveOrPreset}`);
    }
    activeCurve = preset;
  } else {
    // Validate custom curve
    if (!curveOrPreset.baseExp || curveOrPreset.baseExp <= 0) {
      throw new Error('baseExp must be a positive number');
    }
    if (!curveOrPreset.growthFactor || curveOrPreset.growthFactor < 1) {
      throw new Error('growthFactor must be >= 1');
    }
    if (!curveOrPreset.maxLevel || curveOrPreset.maxLevel < 1) {
      throw new Error('maxLevel must be a positive integer');
    }

    activeCurve = {
      name: curveOrPreset.name || 'Custom',
      baseExp: curveOrPreset.baseExp,
      growthFactor: curveOrPreset.growthFactor,
      maxLevel: curveOrPreset.maxLevel,
      description: curveOrPreset.description || 'Custom experience curve'
    };
  }

  // Invalidate cache
  expLookupTable = null;
}

/**
 * Reset to the standard curve preset
 */
function resetToStandard() {
  activeCurve = { ...CURVE_PRESETS.standard };
  expLookupTable = null;
}

// ============================================
// Comparison Functions
// ============================================

/**
 * Compare experience requirements between two curves
 * @param {string|Object} curve1 - First curve (name or config)
 * @param {string|Object} curve2 - Second curve (name or config)
 * @param {number} [maxLevel] - Maximum level to compare (default: 50)
 * @returns {Array} Comparison data for each level
 */
function compareCurves(curve1, curve2, maxLevel = 50) {
  const c1 = typeof curve1 === 'string' ? getPreset(curve1) : curve1;
  const c2 = typeof curve2 === 'string' ? getPreset(curve2) : curve2;

  if (!c1 || !c2) {
    throw new Error('Invalid curve configuration');
  }

  const comparison = [];
  const limit = Math.min(maxLevel, c1.maxLevel, c2.maxLevel);

  for (let level = 1; level <= limit; level++) {
    const exp1 = getTotalExpForLevel(level, c1);
    const exp2 = getTotalExpForLevel(level, c2);
    const diff = exp2 - exp1;
    const ratio = exp1 > 0 ? (exp2 / exp1).toFixed(2) : 'N/A';

    comparison.push({
      level,
      [c1.name || 'Curve1']: exp1,
      [c2.name || 'Curve2']: exp2,
      difference: diff,
      ratio
    });
  }

  return comparison;
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format experience number with thousands separators
 * @param {number} exp - Experience value
 * @returns {string} Formatted string
 */
function formatExp(exp) {
  if (exp === Infinity) {
    return '∞';
  }
  return exp.toLocaleString();
}

/**
 * Format a progress bar for display
 * @param {Object} progress - Progress details from getProgressDetails
 * @param {number} [width] - Bar width in characters (default: 20)
 * @returns {string} ASCII progress bar
 */
function formatProgressBar(progress, width = 20) {
  if (progress.isMaxLevel) {
    return `[Lv.${progress.level} MAX] ${'█'.repeat(width)}`;
  }

  const filled = Math.floor((progress.percentage / 100) * width);
  const empty = width - filled;

  return `[Lv.${progress.level}] ${'█'.repeat(filled)}${'░'.repeat(empty)} ${progress.percentage}%`;
}

/**
 * Format experience requirement for a level
 * @param {number} level - Target level
 * @param {Object} [curve] - Optional curve config
 * @returns {string} Formatted level requirement string
 */
function formatLevelRequirement(level, curve = activeCurve) {
  const total = getTotalExpForLevel(level, curve);
  const toNext = level < curve.maxLevel ? getExpForLevelTransition(level, curve) : 'MAX';

  return `Level ${level}: ${formatExp(total)} total XP (${typeof toNext === 'number' ? formatExp(toNext) : toNext} to next)`;
}

/**
 * Format the complete curve as a readable table
 * @param {number} [startLevel] - Starting level (default: 1)
 * @param {number} [endLevel] - Ending level (default: 20)
 * @param {Object} [curve] - Optional curve config
 * @returns {string} Formatted table string
 */
function formatCurveTable(startLevel = 1, endLevel = 20, curve = activeCurve) {
  const lines = [];
  lines.push(`Experience Curve: ${curve.name}`);
  lines.push(`Base: ${curve.baseExp} | Growth: ${curve.growthFactor}x | Max Level: ${curve.maxLevel}`);
  lines.push('─'.repeat(50));
  lines.push('Level │    Total XP    │  To Next Level');
  lines.push('──────┼────────────────┼────────────────');

  const range = getExpRange(startLevel, endLevel, curve);
  for (const entry of range) {
    const levelStr = String(entry.level).padStart(5);
    const totalStr = formatExp(entry.totalExpRequired).padStart(14);
    const nextStr = entry.expToNextLevel === Infinity
      ? '        MAX'.padStart(14)
      : formatExp(entry.expToNextLevel).padStart(14);

    lines.push(`${levelStr} │${totalStr} │${nextStr}`);
  }

  return lines.join('\n');
}

// ============================================
// Validation Functions
// ============================================

/**
 * Validate if a level is within valid range
 * @param {number} level - Level to validate
 * @param {Object} [curve] - Optional curve config
 * @returns {Object} Validation result
 */
function validateLevel(level, curve = activeCurve) {
  const isValid = Number.isInteger(level) && level >= 1 && level <= curve.maxLevel;

  return {
    valid: isValid,
    level,
    minLevel: 1,
    maxLevel: curve.maxLevel,
    error: isValid ? null : `Level must be between 1 and ${curve.maxLevel}`
  };
}

/**
 * Validate an experience amount
 * @param {number} exp - Experience to validate
 * @returns {Object} Validation result
 */
function validateExp(exp) {
  const isValid = Number.isFinite(exp) && exp >= 0;

  return {
    valid: isValid,
    exp,
    error: isValid ? null : 'Experience must be a non-negative number'
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Core curve functions
  getExpForLevelTransition,
  getTotalExpForLevel,
  getLevelFromExp,
  getProgressDetails,

  // Lookup table functions
  generateLookupTable,
  getLookupTable,
  getFromLookupTable,

  // Curve analysis functions
  getExpRange,
  getExpBetweenLevels,
  estimateLevelGain,
  getCurveStatistics,

  // Preset management
  getPresets,
  getPreset,
  getActiveCurve,
  setActiveCurve,
  resetToStandard,

  // Comparison functions
  compareCurves,

  // Formatting functions
  formatExp,
  formatProgressBar,
  formatLevelRequirement,
  formatCurveTable,

  // Validation functions
  validateLevel,
  validateExp,

  // Constants
  CURVE_PRESETS
};
