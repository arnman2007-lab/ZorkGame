/**
 * Crafted Item Quality Service
 * Handles quality tiers for crafted items (normal, exceptional, masterwork)
 * Quality affects item stats, value, and display
 */

const itemPropertiesParser = require('./itemPropertiesParser');

// ============================================
// Constants
// ============================================

// Quality tier constants
const QUALITY_TIER = {
  NORMAL: 'normal',
  EXCEPTIONAL: 'exceptional',
  MASTERWORK: 'masterwork'
};

// Quality tier thresholds (based on quality score)
// Quality score = base quality (50) + crafting outcome bonus + skill bonus + other modifiers
const QUALITY_THRESHOLDS = {
  MASTERWORK: 85,   // 85+ = masterwork
  EXCEPTIONAL: 65,  // 65-84 = exceptional
  NORMAL: 0         // 0-64 = normal
};

// Quality tier display data
const QUALITY_DATA = {
  [QUALITY_TIER.NORMAL]: {
    name: 'Normal',
    prefix: '',
    suffix: '',
    color: '#ffffff',
    icon: '',
    description: 'A standard crafted item.',
    statMultiplier: 1.0,
    valueMultiplier: 1.0,
    durabilityMultiplier: 1.0
  },
  [QUALITY_TIER.EXCEPTIONAL]: {
    name: 'Exceptional',
    prefix: 'Fine',
    suffix: '',
    color: '#1eff00',
    icon: '◆',
    description: 'A well-crafted item of superior quality.',
    statMultiplier: 1.15,    // +15% stats
    valueMultiplier: 1.5,    // +50% value
    durabilityMultiplier: 1.25  // +25% durability
  },
  [QUALITY_TIER.MASTERWORK]: {
    name: 'Masterwork',
    prefix: 'Masterwork',
    suffix: '',
    color: '#a335ee',
    icon: '★',
    description: 'A masterfully crafted item of exceptional quality.',
    statMultiplier: 1.30,    // +30% stats
    valueMultiplier: 2.5,    // +150% value
    durabilityMultiplier: 1.5   // +50% durability
  }
};

// Quality score modifiers
const QUALITY_MODIFIERS = {
  BASE_QUALITY: 50,              // Starting quality score
  MAX_QUALITY: 100,              // Maximum quality score
  MIN_QUALITY: 0,                // Minimum quality score
  SKILL_BONUS_PER_LEVEL: 0.5,    // +0.5 quality per skill level above requirement
  LUCK_BONUS: 0.2,               // +0.2 quality per luck point
  TOOL_BONUS_MAX: 15,            // Maximum bonus from tools
  BUFF_BONUS_MAX: 10             // Maximum bonus from buffs
};

// ============================================
// Quality Score Calculation
// ============================================

/**
 * Calculate quality score for a crafting attempt
 * @param {Object} options - Calculation options
 * @param {number} options.qualityBonus - Bonus from crafting outcome (from craftingSuccessService)
 * @param {number} [options.skillLevel=1] - Crafter's skill level
 * @param {number} [options.requiredLevel=1] - Recipe's required skill level
 * @param {number} [options.luck=0] - Crafter's luck stat
 * @param {number} [options.toolBonus=0] - Bonus from crafting tools
 * @param {number} [options.buffBonus=0] - Bonus from active buffs
 * @param {number} [options.randomVariance=true] - Whether to apply random variance
 * @param {number} [options.forcedRoll=null] - Force a specific roll (0-1) for testing
 * @returns {Object} Quality score breakdown
 */
function calculateQualityScore(options) {
  const {
    qualityBonus = 0,
    skillLevel = 1,
    requiredLevel = 1,
    luck = 0,
    toolBonus = 0,
    buffBonus = 0,
    randomVariance = true,
    forcedRoll = null
  } = options;

  let score = QUALITY_MODIFIERS.BASE_QUALITY;
  const breakdown = {
    base: QUALITY_MODIFIERS.BASE_QUALITY
  };

  // Add crafting outcome bonus (critical success = +25, partial = -10, etc.)
  score += qualityBonus;
  breakdown.outcomeBonus = qualityBonus;

  // Add skill level bonus (if above required level)
  const levelDiff = skillLevel - requiredLevel;
  const skillBonus = Math.max(0, levelDiff * QUALITY_MODIFIERS.SKILL_BONUS_PER_LEVEL);
  score += skillBonus;
  breakdown.skillBonus = skillBonus;

  // Add luck bonus
  const luckBonus = luck * QUALITY_MODIFIERS.LUCK_BONUS;
  score += luckBonus;
  breakdown.luckBonus = luckBonus;

  // Add tool bonus (capped)
  const effectiveToolBonus = Math.min(toolBonus, QUALITY_MODIFIERS.TOOL_BONUS_MAX);
  score += effectiveToolBonus;
  breakdown.toolBonus = effectiveToolBonus;

  // Add buff bonus (capped)
  const effectiveBuffBonus = Math.min(buffBonus, QUALITY_MODIFIERS.BUFF_BONUS_MAX);
  score += effectiveBuffBonus;
  breakdown.buffBonus = effectiveBuffBonus;

  // Apply random variance (+/- 5 points)
  let variance = 0;
  if (randomVariance) {
    const roll = forcedRoll !== null ? forcedRoll : Math.random();
    variance = (roll - 0.5) * 10; // -5 to +5
    score += variance;
  }
  breakdown.variance = variance;

  // Clamp to min/max
  const finalScore = Math.max(
    QUALITY_MODIFIERS.MIN_QUALITY,
    Math.min(QUALITY_MODIFIERS.MAX_QUALITY, score)
  );
  breakdown.rawScore = score;
  breakdown.finalScore = finalScore;

  return {
    score: finalScore,
    scoreRounded: Math.round(finalScore),
    breakdown,
    skillLevel,
    requiredLevel,
    levelDifference: levelDiff
  };
}

// ============================================
// Quality Tier Determination
// ============================================

/**
 * Get quality tier from quality score
 * @param {number} qualityScore - Quality score (0-100)
 * @returns {string} Quality tier constant
 */
function getQualityTier(qualityScore) {
  if (qualityScore >= QUALITY_THRESHOLDS.MASTERWORK) {
    return QUALITY_TIER.MASTERWORK;
  } else if (qualityScore >= QUALITY_THRESHOLDS.EXCEPTIONAL) {
    return QUALITY_TIER.EXCEPTIONAL;
  }
  return QUALITY_TIER.NORMAL;
}

/**
 * Get quality tier data
 * @param {string} qualityTier - Quality tier constant
 * @returns {Object|null} Quality tier data or null if not found
 */
function getQualityData(qualityTier) {
  return QUALITY_DATA[qualityTier] || null;
}

/**
 * Get all quality tiers
 * @returns {Object} Quality tier constants
 */
function getQualityTiers() {
  return { ...QUALITY_TIER };
}

/**
 * Get all quality thresholds
 * @returns {Object} Quality thresholds
 */
function getQualityThresholds() {
  return { ...QUALITY_THRESHOLDS };
}

/**
 * Calculate distance to next quality tier
 * @param {number} qualityScore - Current quality score
 * @returns {Object} Distance info
 */
function getDistanceToNextTier(qualityScore) {
  const currentTier = getQualityTier(qualityScore);

  if (currentTier === QUALITY_TIER.MASTERWORK) {
    return {
      currentTier,
      nextTier: null,
      distance: 0,
      canImprove: false
    };
  }

  if (currentTier === QUALITY_TIER.EXCEPTIONAL) {
    return {
      currentTier,
      nextTier: QUALITY_TIER.MASTERWORK,
      distance: QUALITY_THRESHOLDS.MASTERWORK - qualityScore,
      canImprove: true
    };
  }

  return {
    currentTier,
    nextTier: QUALITY_TIER.EXCEPTIONAL,
    distance: QUALITY_THRESHOLDS.EXCEPTIONAL - qualityScore,
    canImprove: true
  };
}

// ============================================
// Item Stat Modification
// ============================================

/**
 * Apply quality modifiers to item stats
 * @param {Object} baseStats - Original item stats
 * @param {string} qualityTier - Quality tier
 * @returns {Object} Modified stats
 */
function applyQualityToStats(baseStats, qualityTier) {
  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData || !baseStats || typeof baseStats !== 'object') {
    return {};
  }

  const multiplier = qualityData.statMultiplier;
  if (multiplier === 1.0) {
    return { ...baseStats };
  }

  const modifiedStats = {};
  for (const [stat, value] of Object.entries(baseStats)) {
    if (typeof value === 'number') {
      // Round to avoid floating point issues
      modifiedStats[stat] = Math.round(value * multiplier * 100) / 100;
    } else {
      modifiedStats[stat] = value;
    }
  }

  return modifiedStats;
}

/**
 * Apply quality modifiers to item value
 * @param {number} baseValue - Original item value in copper
 * @param {string} qualityTier - Quality tier
 * @returns {number} Modified value
 */
function applyQualityToValue(baseValue, qualityTier) {
  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData || typeof baseValue !== 'number') {
    return baseValue || 0;
  }

  return Math.floor(baseValue * qualityData.valueMultiplier);
}

/**
 * Apply quality modifiers to item durability
 * @param {number} baseDurability - Original max durability
 * @param {string} qualityTier - Quality tier
 * @returns {number} Modified durability
 */
function applyQualityToDurability(baseDurability, qualityTier) {
  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData || typeof baseDurability !== 'number') {
    return baseDurability || 100;
  }

  return Math.floor(baseDurability * qualityData.durabilityMultiplier);
}

/**
 * Generate quality-modified item name
 * @param {string} baseName - Original item name
 * @param {string} qualityTier - Quality tier
 * @returns {string} Modified name
 */
function applyQualityToName(baseName, qualityTier) {
  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData || !baseName) {
    return baseName || '';
  }

  let name = baseName;

  if (qualityData.prefix) {
    name = `${qualityData.prefix} ${name}`;
  }

  if (qualityData.suffix) {
    name = `${name} ${qualityData.suffix}`;
  }

  return name;
}

// ============================================
// Full Item Quality Application
// ============================================

/**
 * Apply quality to a complete item
 * @param {Object} item - Item object
 * @param {string} qualityTier - Quality tier to apply
 * @param {number} qualityScore - Quality score for metadata
 * @returns {Object} Quality-modified item
 */
function applyQualityToItem(item, qualityTier, qualityScore = 50) {
  if (!item || typeof item !== 'object') {
    return {
      success: false,
      error: 'INVALID_ITEM',
      message: 'Item must be an object.'
    };
  }

  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData) {
    return {
      success: false,
      error: 'INVALID_QUALITY_TIER',
      message: `Unknown quality tier: ${qualityTier}`
    };
  }

  // Parse existing stats
  let stats = {};
  if (item.stats_json) {
    const parsed = itemPropertiesParser.parseStats(item.stats_json);
    if (parsed.success) {
      stats = parsed.stats;
    }
  } else if (item.stats && typeof item.stats === 'object') {
    stats = item.stats;
  }

  // Apply quality modifications
  const modifiedStats = applyQualityToStats(stats, qualityTier);
  const modifiedValue = applyQualityToValue(item.value_copper || item.value || 0, qualityTier);
  const modifiedDurability = applyQualityToDurability(item.max_durability || 100, qualityTier);
  const modifiedName = applyQualityToName(item.name, qualityTier);

  return {
    success: true,
    item: {
      ...item,
      name: modifiedName,
      baseName: item.name,
      stats: modifiedStats,
      stats_json: JSON.stringify(modifiedStats),
      value_copper: modifiedValue,
      max_durability: modifiedDurability,
      current_durability: modifiedDurability
    },
    quality: {
      tier: qualityTier,
      tierName: qualityData.name,
      score: qualityScore,
      color: qualityData.color,
      icon: qualityData.icon,
      description: qualityData.description,
      statMultiplier: qualityData.statMultiplier,
      valueMultiplier: qualityData.valueMultiplier,
      durabilityMultiplier: qualityData.durabilityMultiplier
    },
    modifications: {
      stats: {
        original: stats,
        modified: modifiedStats
      },
      value: {
        original: item.value_copper || item.value || 0,
        modified: modifiedValue
      },
      durability: {
        original: item.max_durability || 100,
        modified: modifiedDurability
      },
      name: {
        original: item.name,
        modified: modifiedName
      }
    }
  };
}

// ============================================
// Crafting Integration
// ============================================

/**
 * Determine quality for a crafting result
 * Integrates with craftingSuccessService output
 * @param {Object} craftingResult - Result from craftingSuccessService.performCraftingRoll
 * @param {Object} [options={}] - Additional options
 * @returns {Object} Quality determination result
 */
function determineCraftingQuality(craftingResult, options = {}) {
  if (!craftingResult) {
    return {
      success: false,
      error: 'INVALID_CRAFTING_RESULT',
      message: 'Crafting result is required.'
    };
  }

  // If crafting didn't produce output, no quality determination needed
  if (!craftingResult.producesOutput) {
    return {
      success: true,
      producesOutput: false,
      qualityTier: null,
      qualityScore: 0,
      message: 'Crafting did not produce output.'
    };
  }

  const {
    skillLevel = craftingResult.skillLevel || 1,
    requiredLevel = craftingResult.requiredLevel || 1,
    luck = 0,
    toolBonus = 0,
    buffBonus = 0,
    forcedRoll = null
  } = options;

  // Get quality bonus from crafting outcome
  const qualityBonus = craftingResult.qualityBonus || 0;

  // Calculate quality score
  const qualityCalc = calculateQualityScore({
    qualityBonus,
    skillLevel,
    requiredLevel,
    luck,
    toolBonus,
    buffBonus,
    randomVariance: forcedRoll === null,
    forcedRoll
  });

  // Determine tier
  const qualityTier = getQualityTier(qualityCalc.score);
  const qualityData = QUALITY_DATA[qualityTier];

  return {
    success: true,
    producesOutput: true,
    qualityTier,
    qualityTierName: qualityData.name,
    qualityScore: qualityCalc.scoreRounded,
    qualityColor: qualityData.color,
    qualityIcon: qualityData.icon,
    qualityDescription: qualityData.description,
    statMultiplier: qualityData.statMultiplier,
    valueMultiplier: qualityData.valueMultiplier,
    durabilityMultiplier: qualityData.durabilityMultiplier,
    breakdown: qualityCalc.breakdown,
    craftingOutcome: craftingResult.outcome,
    distanceToNext: getDistanceToNextTier(qualityCalc.score)
  };
}

/**
 * Preview potential quality tiers before crafting
 * @param {Object} options - Preview options
 * @param {number} options.skillLevel - Crafter's skill level
 * @param {number} options.requiredLevel - Recipe's required skill level
 * @param {number} [options.luck=0] - Luck stat
 * @param {number} [options.toolBonus=0] - Tool bonus
 * @param {number} [options.buffBonus=0] - Buff bonus
 * @returns {Object} Quality preview with probabilities
 */
function previewCraftingQuality(options) {
  const {
    skillLevel = 1,
    requiredLevel = 1,
    luck = 0,
    toolBonus = 0,
    buffBonus = 0
  } = options;

  // Calculate base score (without outcome bonus or variance)
  const baseScore = QUALITY_MODIFIERS.BASE_QUALITY +
    Math.max(0, (skillLevel - requiredLevel) * QUALITY_MODIFIERS.SKILL_BONUS_PER_LEVEL) +
    luck * QUALITY_MODIFIERS.LUCK_BONUS +
    Math.min(toolBonus, QUALITY_MODIFIERS.TOOL_BONUS_MAX) +
    Math.min(buffBonus, QUALITY_MODIFIERS.BUFF_BONUS_MAX);

  // Calculate scores for each outcome type
  const outcomeScores = {
    critical_success: { qualityBonus: 25 },
    success: { qualityBonus: 0 },
    partial_success: { qualityBonus: -10 }
  };

  const preview = {};
  for (const [outcome, data] of Object.entries(outcomeScores)) {
    const minScore = baseScore + data.qualityBonus - 5; // -5 variance
    const maxScore = baseScore + data.qualityBonus + 5; // +5 variance
    const avgScore = baseScore + data.qualityBonus;

    preview[outcome] = {
      minScore: Math.max(0, Math.min(100, minScore)),
      maxScore: Math.max(0, Math.min(100, maxScore)),
      avgScore: Math.max(0, Math.min(100, avgScore)),
      minTier: getQualityTier(Math.max(0, Math.min(100, minScore))),
      maxTier: getQualityTier(Math.max(0, Math.min(100, maxScore))),
      likelyTier: getQualityTier(Math.max(0, Math.min(100, avgScore)))
    };
  }

  return {
    baseScore,
    skillLevel,
    requiredLevel,
    levelDifference: skillLevel - requiredLevel,
    outcomes: preview,
    thresholds: QUALITY_THRESHOLDS
  };
}

// ============================================
// Quality Comparison
// ============================================

/**
 * Compare quality between two tiers
 * @param {string} tier1 - First quality tier
 * @param {string} tier2 - Second quality tier
 * @returns {number} -1 if tier1 < tier2, 0 if equal, 1 if tier1 > tier2
 */
function compareQualityTiers(tier1, tier2) {
  const tierOrder = {
    [QUALITY_TIER.NORMAL]: 0,
    [QUALITY_TIER.EXCEPTIONAL]: 1,
    [QUALITY_TIER.MASTERWORK]: 2
  };

  const val1 = tierOrder[tier1] ?? -1;
  const val2 = tierOrder[tier2] ?? -1;

  if (val1 < val2) return -1;
  if (val1 > val2) return 1;
  return 0;
}

/**
 * Check if one tier is better than another
 * @param {string} tier1 - First quality tier
 * @param {string} tier2 - Second quality tier
 * @returns {boolean} True if tier1 is better than tier2
 */
function isQualityBetter(tier1, tier2) {
  return compareQualityTiers(tier1, tier2) > 0;
}

/**
 * Get improvement percentage between tiers
 * @param {string} fromTier - Original quality tier
 * @param {string} toTier - New quality tier
 * @returns {Object} Improvement percentages
 */
function getQualityImprovement(fromTier, toTier) {
  const fromData = QUALITY_DATA[fromTier];
  const toData = QUALITY_DATA[toTier];

  if (!fromData || !toData) {
    return {
      success: false,
      error: 'INVALID_TIER'
    };
  }

  return {
    success: true,
    fromTier,
    toTier,
    statImprovement: Math.round((toData.statMultiplier / fromData.statMultiplier - 1) * 100),
    valueImprovement: Math.round((toData.valueMultiplier / fromData.valueMultiplier - 1) * 100),
    durabilityImprovement: Math.round((toData.durabilityMultiplier / fromData.durabilityMultiplier - 1) * 100)
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format quality tier for display
 * @param {string} qualityTier - Quality tier
 * @param {Object} [options={}] - Formatting options
 * @returns {string} Formatted quality string
 */
function formatQualityTier(qualityTier, options = {}) {
  const qualityData = QUALITY_DATA[qualityTier];
  if (!qualityData) {
    return qualityTier || 'Unknown';
  }

  const { showIcon = true, showColor = false } = options;

  let result = qualityData.name;

  if (showIcon && qualityData.icon) {
    result = `${qualityData.icon} ${result}`;
  }

  if (showColor) {
    result = `[${qualityData.color}]${result}`;
  }

  return result;
}

/**
 * Format quality score for display
 * @param {number} qualityScore - Quality score (0-100)
 * @returns {string} Formatted score
 */
function formatQualityScore(qualityScore) {
  return `${Math.round(qualityScore)}/100`;
}

/**
 * Format quality breakdown for display
 * @param {Object} breakdown - Quality score breakdown
 * @returns {string} Formatted breakdown
 */
function formatQualityBreakdown(breakdown) {
  if (!breakdown) return '';

  const lines = [];
  lines.push('Quality Breakdown:');
  lines.push(`  Base: ${breakdown.base}`);

  if (breakdown.outcomeBonus !== 0) {
    const sign = breakdown.outcomeBonus >= 0 ? '+' : '';
    lines.push(`  Outcome: ${sign}${breakdown.outcomeBonus}`);
  }

  if (breakdown.skillBonus > 0) {
    lines.push(`  Skill: +${breakdown.skillBonus}`);
  }

  if (breakdown.luckBonus > 0) {
    lines.push(`  Luck: +${breakdown.luckBonus.toFixed(1)}`);
  }

  if (breakdown.toolBonus > 0) {
    lines.push(`  Tools: +${breakdown.toolBonus}`);
  }

  if (breakdown.buffBonus > 0) {
    lines.push(`  Buffs: +${breakdown.buffBonus}`);
  }

  if (breakdown.variance !== 0) {
    const sign = breakdown.variance >= 0 ? '+' : '';
    lines.push(`  Variance: ${sign}${breakdown.variance.toFixed(1)}`);
  }

  lines.push(`  Final: ${breakdown.finalScore.toFixed(1)}`);

  return lines.join('\n');
}

/**
 * Format crafted item with quality for display
 * @param {Object} itemWithQuality - Result from applyQualityToItem
 * @returns {string} Formatted item description
 */
function formatCraftedItemQuality(itemWithQuality) {
  if (!itemWithQuality.success) {
    return `Error: ${itemWithQuality.message}`;
  }

  const { item, quality, modifications } = itemWithQuality;
  const lines = [];

  // Item name with quality icon
  lines.push(`${quality.icon} ${item.name}`.trim());
  lines.push(`Quality: ${quality.tierName} (${quality.score}/100)`);
  lines.push('');

  // Stat changes
  if (Object.keys(modifications.stats.modified).length > 0) {
    lines.push('Stats:');
    for (const [stat, value] of Object.entries(modifications.stats.modified)) {
      const original = modifications.stats.original[stat] || 0;
      const displayName = stat.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      if (value !== original) {
        lines.push(`  ${displayName}: ${original} → ${value}`);
      } else {
        lines.push(`  ${displayName}: ${value}`);
      }
    }
    lines.push('');
  }

  // Value change
  if (modifications.value.original !== modifications.value.modified) {
    lines.push(`Value: ${modifications.value.original} → ${modifications.value.modified} copper`);
  }

  // Durability change
  if (modifications.durability.original !== modifications.durability.modified) {
    lines.push(`Durability: ${modifications.durability.original} → ${modifications.durability.modified}`);
  }

  return lines.join('\n');
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  QUALITY_TIER,
  QUALITY_THRESHOLDS,
  QUALITY_DATA,
  QUALITY_MODIFIERS,

  // Quality score calculation
  calculateQualityScore,

  // Quality tier determination
  getQualityTier,
  getQualityData,
  getQualityTiers,
  getQualityThresholds,
  getDistanceToNextTier,

  // Stat modification
  applyQualityToStats,
  applyQualityToValue,
  applyQualityToDurability,
  applyQualityToName,
  applyQualityToItem,

  // Crafting integration
  determineCraftingQuality,
  previewCraftingQuality,

  // Quality comparison
  compareQualityTiers,
  isQualityBetter,
  getQualityImprovement,

  // Formatting
  formatQualityTier,
  formatQualityScore,
  formatQualityBreakdown,
  formatCraftedItemQuality
};
