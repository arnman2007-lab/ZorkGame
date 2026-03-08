/**
 * Quest Reward Balancing Service
 * Validates that quest rewards (XP, currency, items) are balanced
 * relative to quest type, difficulty, and objective count.
 */

// ==========================================
// Balance Thresholds
// ==========================================

const BALANCE_THRESHOLDS = {
  // Experience per objective unit, by quest type
  xpPerKill: { min: 15, max: 45 },               // per enemy defeated
  xpPerCollect: { min: 5, max: 20 },              // per item collected
  xpForDeliver: { min: 25, max: 75 },             // flat reward for delivery quests
  xpPerExploreLocation: { min: 10, max: 25 },     // per location explored

  // Currency / XP ratio (copper / experience)
  currencyToXpRatio: { min: 0.30, max: 1.20 },

  // Item value limits (total copper value of item rewards)
  maxItemValueCopperLevel1: 150,    // minLevel 1 quests
  maxItemValueCopperLevel2: 250,    // minLevel 2 quests

  // Absolute XP bounds for beginner quests (level 1-2)
  xpAbsolute: { min: 25, max: 200 }
};

// ==========================================
// Public API
// ==========================================

/**
 * Calculate total copper value of item rewards.
 * @param {Array<{name: string, quantity: number}>} items - Reward item list
 * @param {Object} itemValues - Map of item name -> copper value
 * @returns {number} Total copper value
 */
function calculateItemRewardValue(items, itemValues) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  return items.reduce((total, item) => {
    const value = itemValues[item.name] || 0;
    const quantity = item.quantity || 1;
    return total + value * quantity;
  }, 0);
}

/**
 * Get total copper value of currency reward.
 * @param {Object} currency - { copper, silver, gold }
 * @returns {number} Total in copper
 */
function getTotalCurrency(currency) {
  if (!currency || typeof currency !== 'object') return 0;
  const copper = currency.copper || 0;
  const silver = (currency.silver || 0) * 100;
  const gold = (currency.gold || 0) * 10000;
  return copper + silver + gold;
}

/**
 * Validate a single quest's rewards against balance thresholds.
 * @param {Object} quest - Quest definition from beginnerQuests.js
 * @param {Object} itemValues - Map of item name -> copper value
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
function validateQuestRewards(quest, itemValues = {}) {
  const errors = [];
  const warnings = [];

  const rewards = quest.rewards || {};
  const xp = rewards.experience || 0;
  const totalCurrency = getTotalCurrency(rewards.currency);
  const itemValue = calculateItemRewardValue(rewards.items || [], itemValues);
  const minLevel = (quest.requirements && quest.requirements.minLevel) || 1;
  const objectives = quest.objectives || [];

  // 1. Absolute XP bounds
  if (xp < BALANCE_THRESHOLDS.xpAbsolute.min) {
    errors.push(`XP too low: ${xp} < min ${BALANCE_THRESHOLDS.xpAbsolute.min}`);
  }
  if (xp > BALANCE_THRESHOLDS.xpAbsolute.max) {
    errors.push(`XP too high: ${xp} > max ${BALANCE_THRESHOLDS.xpAbsolute.max}`);
  }

  // 2. XP per-objective check based on quest type
  const type = quest.type;
  if (type === 'kill') {
    const killCount = _getObjectiveCount(objectives, 'kill');
    if (killCount > 0) {
      const xpPerKill = xp / killCount;
      if (xpPerKill < BALANCE_THRESHOLDS.xpPerKill.min) {
        errors.push(`XP per kill too low: ${xpPerKill.toFixed(1)} < min ${BALANCE_THRESHOLDS.xpPerKill.min}`);
      }
      if (xpPerKill > BALANCE_THRESHOLDS.xpPerKill.max) {
        errors.push(`XP per kill too high: ${xpPerKill.toFixed(1)} > max ${BALANCE_THRESHOLDS.xpPerKill.max}`);
      }
    }
  } else if (type === 'collect') {
    const collectCount = _getObjectiveCount(objectives, 'collect');
    if (collectCount > 0) {
      const xpPerItem = xp / collectCount;
      if (xpPerItem < BALANCE_THRESHOLDS.xpPerCollect.min) {
        errors.push(`XP per collected item too low: ${xpPerItem.toFixed(1)} < min ${BALANCE_THRESHOLDS.xpPerCollect.min}`);
      }
      if (xpPerItem > BALANCE_THRESHOLDS.xpPerCollect.max) {
        errors.push(`XP per collected item too high: ${xpPerItem.toFixed(1)} > max ${BALANCE_THRESHOLDS.xpPerCollect.max}`);
      }
    }
  } else if (type === 'deliver') {
    if (xp < BALANCE_THRESHOLDS.xpForDeliver.min) {
      errors.push(`Delivery XP too low: ${xp} < min ${BALANCE_THRESHOLDS.xpForDeliver.min}`);
    }
    if (xp > BALANCE_THRESHOLDS.xpForDeliver.max) {
      errors.push(`Delivery XP too high: ${xp} > max ${BALANCE_THRESHOLDS.xpForDeliver.max}`);
    }
  } else if (type === 'explore') {
    const exploreCount = _getObjectiveCount(objectives, 'explore');
    if (exploreCount > 0) {
      const xpPerLocation = xp / exploreCount;
      if (xpPerLocation < BALANCE_THRESHOLDS.xpPerExploreLocation.min) {
        errors.push(`XP per location too low: ${xpPerLocation.toFixed(1)} < min ${BALANCE_THRESHOLDS.xpPerExploreLocation.min}`);
      }
      if (xpPerLocation > BALANCE_THRESHOLDS.xpPerExploreLocation.max) {
        errors.push(`XP per location too high: ${xpPerLocation.toFixed(1)} > max ${BALANCE_THRESHOLDS.xpPerExploreLocation.max}`);
      }
    }
  }

  // 3. Currency / XP ratio (only if XP > 0)
  if (xp > 0 && totalCurrency > 0) {
    const ratio = totalCurrency / xp;
    if (ratio < BALANCE_THRESHOLDS.currencyToXpRatio.min) {
      errors.push(`Currency/XP ratio too low: ${ratio.toFixed(2)} < min ${BALANCE_THRESHOLDS.currencyToXpRatio.min}`);
    }
    if (ratio > BALANCE_THRESHOLDS.currencyToXpRatio.max) {
      errors.push(`Currency/XP ratio too high: ${ratio.toFixed(2)} > max ${BALANCE_THRESHOLDS.currencyToXpRatio.max}`);
    }
  } else if (xp > 0 && totalCurrency === 0) {
    warnings.push('Quest provides no currency reward');
  }

  // 4. Item reward value cap
  const maxItemValue = minLevel >= 2
    ? BALANCE_THRESHOLDS.maxItemValueCopperLevel2
    : BALANCE_THRESHOLDS.maxItemValueCopperLevel1;

  if (itemValue > maxItemValue) {
    errors.push(`Item reward value too high: ${itemValue} copper > max ${maxItemValue} copper for level ${minLevel} quest`);
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validate all quests in a list.
 * @param {Array} quests - Array of quest definitions
 * @param {Object} itemValues - Map of item name -> copper value
 * @returns {{ allValid: boolean, results: Array<{title, valid, errors, warnings}> }}
 */
function validateAllQuests(quests, itemValues = {}) {
  const results = quests.map(quest => {
    const result = validateQuestRewards(quest, itemValues);
    return { title: quest.title, ...result };
  });

  const allValid = results.every(r => r.valid);
  return { allValid, results };
}

/**
 * Get a summary of balance metrics for a quest (for reporting/debugging).
 * @param {Object} quest
 * @param {Object} itemValues
 * @returns {Object}
 */
function getQuestBalanceMetrics(quest, itemValues = {}) {
  const rewards = quest.rewards || {};
  const xp = rewards.experience || 0;
  const totalCurrency = getTotalCurrency(rewards.currency);
  const itemValue = calculateItemRewardValue(rewards.items || [], itemValues);
  const objectives = quest.objectives || [];

  const metrics = {
    title: quest.title,
    type: quest.type,
    xp,
    totalCurrencyCopper: totalCurrency,
    itemRewardValueCopper: itemValue,
    currencyToXpRatio: xp > 0 ? +(totalCurrency / xp).toFixed(2) : 0,
    totalValueCopper: totalCurrency + itemValue
  };

  if (quest.type === 'kill') {
    const count = _getObjectiveCount(objectives, 'kill');
    metrics.objectiveCount = count;
    metrics.xpPerObjective = count > 0 ? +(xp / count).toFixed(1) : 0;
  } else if (quest.type === 'collect') {
    const count = _getObjectiveCount(objectives, 'collect');
    metrics.objectiveCount = count;
    metrics.xpPerObjective = count > 0 ? +(xp / count).toFixed(1) : 0;
  } else if (quest.type === 'explore') {
    const count = _getObjectiveCount(objectives, 'explore');
    metrics.objectiveCount = count;
    metrics.xpPerObjective = count > 0 ? +(xp / count).toFixed(1) : 0;
  }

  return metrics;
}

// ==========================================
// Internal helpers
// ==========================================

function _getObjectiveCount(objectives, type) {
  return objectives
    .filter(o => o.type === type)
    .reduce((sum, o) => sum + (o.required || 0), 0);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  BALANCE_THRESHOLDS,
  calculateItemRewardValue,
  getTotalCurrency,
  validateQuestRewards,
  validateAllQuests,
  getQuestBalanceMetrics
};
