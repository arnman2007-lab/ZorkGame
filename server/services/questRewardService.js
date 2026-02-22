/**
 * Quest Reward Service
 * Distributes experience, currency, and item rewards when a quest is completed
 * Integrates with questService for reward definitions and emits reward events
 */

const questService = require('./questService');
const questAcceptanceService = require('./questAcceptanceService');

/**
 * Reward result codes
 */
const REWARD_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  QUEST_NOT_FOUND: 'quest_definition_not_found',
  QUEST_NOT_COMPLETED: 'quest_not_completed',
  NO_REWARDS: 'no_rewards'
};

/**
 * Reward events
 */
const REWARD_EVENTS = {
  REWARDS_DISTRIBUTED: 'rewards_distributed',
  EXPERIENCE_GRANTED: 'experience_granted',
  CURRENCY_GRANTED: 'currency_granted',
  ITEMS_GRANTED: 'items_granted'
};

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Preview rewards for a quest without distributing them
 * @param {string} questId
 * @param {Object} [options={}]
 * @param {number} [options.bonusMultiplier=1] - multiplier applied to experience
 * @returns {{ success: boolean, rewards?, reason?, errorCode? }}
 */
function previewQuestRewards(questId, options = {}) {
  const { bonusMultiplier = 1 } = options;

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { success: false, reason: `Quest "${questId}" not found`, errorCode: REWARD_RESULTS.QUEST_NOT_FOUND };
  }

  const quest = questResult.quest;
  const rewards = quest.rewards || {};

  const baseExperience = (Number.isInteger(rewards.experience) && rewards.experience > 0)
    ? rewards.experience : 0;
  const multiplier = (typeof bonusMultiplier === 'number' && bonusMultiplier > 0) ? bonusMultiplier : 1;
  const effectiveExperience = Math.floor(baseExperience * multiplier);

  return {
    success: true,
    rewards: {
      experience: effectiveExperience,
      currency: rewards.currency && typeof rewards.currency === 'object' ? { ...rewards.currency } : {},
      items: Array.isArray(rewards.items) ? [...rewards.items] : []
    }
  };
};

/**
 * Distribute rewards to a character upon quest completion
 * @param {number} characterId
 * @param {string} questId
 * @param {Object} [options={}]
 * @param {number} [options.bonusMultiplier=1] - multiplier applied to experience reward
 * @param {boolean} [options.requireCompleted=true] - if true, validates quest is in completed set
 * @returns {{ success: boolean, rewards?, reason?, errorCode? }}
 */
function distributeQuestRewards(characterId, questId, options = {}) {
  const { bonusMultiplier = 1, requireCompleted = true } = options;

  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: REWARD_RESULTS.INVALID_CHARACTER };
  }

  if (requireCompleted && !questAcceptanceService.hasCompletedQuest(characterId, questId)) {
    return {
      success: false,
      reason: 'Quest has not been completed by this character',
      errorCode: REWARD_RESULTS.QUEST_NOT_COMPLETED
    };
  }

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { success: false, reason: `Quest "${questId}" not found`, errorCode: REWARD_RESULTS.QUEST_NOT_FOUND };
  }

  const quest = questResult.quest;
  const rewards = quest.rewards || {};

  const baseExperience = (Number.isInteger(rewards.experience) && rewards.experience > 0)
    ? rewards.experience : 0;
  const multiplier = (typeof bonusMultiplier === 'number' && bonusMultiplier > 0) ? bonusMultiplier : 1;
  const effectiveExperience = Math.floor(baseExperience * multiplier);

  const currency = rewards.currency && typeof rewards.currency === 'object'
    ? { ...rewards.currency } : {};
  const items = Array.isArray(rewards.items) ? [...rewards.items] : [];

  const distributedRewards = {
    experience: effectiveExperience,
    currency,
    items
  };

  // Emit specific events for each reward type
  if (effectiveExperience > 0) {
    emitEvent(REWARD_EVENTS.EXPERIENCE_GRANTED, {
      characterId, questId, questTitle: quest.title,
      experience: effectiveExperience, baseExperience, bonusMultiplier: multiplier
    });
  }

  if (Object.keys(currency).length > 0) {
    emitEvent(REWARD_EVENTS.CURRENCY_GRANTED, {
      characterId, questId, questTitle: quest.title, currency
    });
  }

  if (items.length > 0) {
    emitEvent(REWARD_EVENTS.ITEMS_GRANTED, {
      characterId, questId, questTitle: quest.title, items
    });
  }

  emitEvent(REWARD_EVENTS.REWARDS_DISTRIBUTED, {
    characterId, questId, questTitle: quest.title, rewards: distributedRewards
  });

  return {
    success: true,
    questId,
    questTitle: quest.title,
    rewards: distributedRewards,
    message: buildRewardMessage(quest.title, distributedRewards)
  };
}

/**
 * Distribute rewards for multiple quests at once
 * @param {number} characterId
 * @param {string[]} questIds
 * @param {Object} [options={}]
 * @returns {{ success: boolean, results[] }}
 */
function distributeMultipleQuestRewards(characterId, questIds, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: REWARD_RESULTS.INVALID_CHARACTER };
  }

  if (!Array.isArray(questIds) || questIds.length === 0) {
    return { success: true, results: [] };
  }

  const results = questIds.map(questId => ({
    questId,
    ...distributeQuestRewards(characterId, questId, options)
  }));

  return { success: true, results };
}

/**
 * Get total accumulated rewards across multiple quests (for preview)
 * @param {string[]} questIds
 * @param {Object} [options={}]
 * @returns {{ success: boolean, totals? }}
 */
function calculateTotalRewards(questIds, options = {}) {
  if (!Array.isArray(questIds) || questIds.length === 0) {
    return { success: true, totals: { experience: 0, currency: {}, items: [] } };
  }

  let totalExperience = 0;
  const totalCurrency = {};
  const allItems = [];

  for (const questId of questIds) {
    const preview = previewQuestRewards(questId, options);
    if (!preview.success) continue;

    totalExperience += preview.rewards.experience;

    for (const [currency, amount] of Object.entries(preview.rewards.currency)) {
      totalCurrency[currency] = (totalCurrency[currency] || 0) + amount;
    }

    allItems.push(...preview.rewards.items);
  }

  return {
    success: true,
    totals: {
      experience: totalExperience,
      currency: totalCurrency,
      items: allItems
    }
  };
}

// ==========================================
// Internal formatting
// ==========================================

function buildRewardMessage(questTitle, rewards) {
  const parts = [];

  if (rewards.experience > 0) {
    parts.push(`${rewards.experience} experience`);
  }

  const currencyParts = Object.entries(rewards.currency)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${k}`);
  if (currencyParts.length > 0) {
    parts.push(currencyParts.join(', '));
  }

  if (rewards.items.length > 0) {
    parts.push(`${rewards.items.length} item(s)`);
  }

  if (parts.length === 0) return `Quest complete: ${questTitle}`;
  return `Quest complete: ${questTitle}. Rewards: ${parts.join('; ')}.`;
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  REWARD_RESULTS,
  REWARD_EVENTS,

  // Events
  on,
  off,

  // Core
  distributeQuestRewards,
  distributeMultipleQuestRewards,
  previewQuestRewards,
  calculateTotalRewards,

  // Testing
  reset
};
