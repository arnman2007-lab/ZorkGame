/**
 * Tutorial Completion Reward Service
 *
 * Grants a bonus reward to players who complete the entire tutorial chain.
 * Tracks claims to prevent duplicate grants.
 *
 * Reward (on top of per-step quest rewards):
 *   - 500 bonus experience
 *   - 50 silver currency
 *   - 1 Adventurer's Starter Kit (item)
 *   - Title: "Tutorial Graduate"
 */

const EventEmitter = require('events');
const tutorialQuestService = require('./tutorialQuestService');

// ==========================================
// Constants
// ==========================================

const REWARD_EVENTS = {
  REWARD_GRANTED: 'reward_granted',
  REWARD_RESET: 'reward_reset'
};

const REWARD_RESULTS = {
  SUCCESS: 'success',
  ALREADY_CLAIMED: 'already_claimed',
  TUTORIAL_NOT_COMPLETE: 'tutorial_not_complete',
  INVALID_CHARACTER: 'invalid_character'
};

/**
 * Default tutorial completion reward configuration.
 */
const DEFAULT_REWARD_CONFIG = {
  experience: 500,
  currency: { silver: 50, copper: 0 },
  items: [
    { itemId: 'adventurers_starter_kit', name: "Adventurer's Starter Kit", quantity: 1 }
  ],
  title: 'Tutorial Graduate'
};

// ==========================================
// State
// ==========================================

const emitter = new EventEmitter();

/**
 * Set of characterIds that have already claimed the completion reward.
 * @type {Set<number>}
 */
let claimedRewards = new Set();

/**
 * Current reward configuration (can be overridden via configure()).
 * @type {Object}
 */
let rewardConfig = JSON.parse(JSON.stringify(DEFAULT_REWARD_CONFIG));

// ==========================================
// Core functions
// ==========================================

/**
 * Check if a character has already claimed the tutorial completion reward.
 * @param {number} characterId
 * @returns {boolean}
 */
function hasClaimedReward(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return false;
  }
  return claimedRewards.has(characterId);
}

/**
 * Grant the tutorial completion reward to a character.
 *
 * Validates:
 *   - characterId must be a positive integer
 *   - character must not have already claimed the reward
 *   - character must have completed all tutorial steps (if completedQuestIds provided)
 *
 * @param {number} characterId
 * @param {Object} [options]
 * @param {string[]} [options.completedQuestIds] - optional: list of completed quest IDs for tutorial completion check
 * @param {boolean} [options.skipCompletionCheck] - skip tutorial completion validation (for admin grants)
 * @returns {{ success: boolean, result: string, reward?: Object, characterId?: number }}
 */
function grantCompletionReward(characterId, options = {}) {
  // Validate characterId
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, result: REWARD_RESULTS.INVALID_CHARACTER };
  }

  // Check if already claimed
  if (claimedRewards.has(characterId)) {
    return { success: false, result: REWARD_RESULTS.ALREADY_CLAIMED, characterId };
  }

  // Check tutorial completion if completedQuestIds provided and not skipping
  if (!options.skipCompletionCheck && options.completedQuestIds !== undefined) {
    const isComplete = tutorialQuestService.isTutorialComplete(options.completedQuestIds);
    if (!isComplete) {
      return { success: false, result: REWARD_RESULTS.TUTORIAL_NOT_COMPLETE, characterId };
    }
  }

  // Mark as claimed
  claimedRewards.add(characterId);

  // Build reward snapshot (copy of current config)
  const reward = JSON.parse(JSON.stringify(rewardConfig));

  // Emit event
  emitter.emit(REWARD_EVENTS.REWARD_GRANTED, { characterId, reward });

  return { success: true, result: REWARD_RESULTS.SUCCESS, characterId, reward };
}

/**
 * Get the current reward configuration.
 * Returns a copy to prevent external mutation.
 * @returns {Object}
 */
function getRewardConfig() {
  return JSON.parse(JSON.stringify(rewardConfig));
}

/**
 * Override the reward configuration.
 * Useful for admins or content editors to adjust the reward.
 * @param {Object} config - partial or full config override
 * @returns {{ success: boolean, config: Object }}
 */
function configure(config) {
  if (!config || typeof config !== 'object') {
    return { success: false, error: 'Invalid config' };
  }
  if (config.experience !== undefined) {
    if (typeof config.experience !== 'number' || config.experience < 0 || !Number.isFinite(config.experience)) {
      return { success: false, error: 'experience must be a non-negative finite number' };
    }
    rewardConfig.experience = config.experience;
  }
  if (config.currency !== undefined) {
    if (typeof config.currency !== 'object') {
      return { success: false, error: 'currency must be an object' };
    }
    rewardConfig.currency = Object.assign({}, rewardConfig.currency, config.currency);
  }
  if (config.items !== undefined) {
    if (!Array.isArray(config.items)) {
      return { success: false, error: 'items must be an array' };
    }
    rewardConfig.items = config.items.slice();
  }
  if (config.title !== undefined) {
    if (typeof config.title !== 'string') {
      return { success: false, error: 'title must be a string' };
    }
    rewardConfig.title = config.title;
  }
  return { success: true, config: getRewardConfig() };
}

/**
 * Reset a specific character's claim (admin use).
 * Allows re-granting the reward for testing or error recovery.
 * @param {number} characterId
 * @returns {{ success: boolean }}
 */
function resetClaim(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, error: 'Invalid characterId' };
  }
  claimedRewards.delete(characterId);
  emitter.emit(REWARD_EVENTS.REWARD_RESET, { characterId });
  return { success: true };
}

/**
 * Get the count of characters that have claimed the reward.
 * @returns {number}
 */
function getClaimedCount() {
  return claimedRewards.size;
}

/**
 * Get all characterIds that have claimed the reward.
 * @returns {number[]}
 */
function getClaimedCharacterIds() {
  return Array.from(claimedRewards);
}

/**
 * Format the completion reward for display to the player.
 * @param {Object} reward
 * @returns {string}
 */
function formatCompletionReward(reward) {
  if (!reward) return '';
  const lines = ['Tutorial Complete! You have earned:'];

  if (reward.title) {
    lines.push(`  Title: "${reward.title}"`);
  }
  if (reward.experience > 0) {
    lines.push(`  Experience: ${reward.experience} XP`);
  }
  if (reward.currency) {
    const parts = [];
    if (reward.currency.gold) parts.push(`${reward.currency.gold} gold`);
    if (reward.currency.silver) parts.push(`${reward.currency.silver} silver`);
    if (reward.currency.copper) parts.push(`${reward.currency.copper} copper`);
    if (parts.length) lines.push(`  Currency: ${parts.join(', ')}`);
  }
  if (reward.items && reward.items.length > 0) {
    const itemLines = reward.items.map(i => `    - ${i.name || i.itemId} x${i.quantity}`).join('\n');
    lines.push(`  Items:\n${itemLines}`);
  }
  return lines.join('\n');
}

/**
 * Reset all state (for testing).
 */
function reset() {
  claimedRewards = new Set();
  rewardConfig = JSON.parse(JSON.stringify(DEFAULT_REWARD_CONFIG));
  emitter.removeAllListeners();
}

// ==========================================
// EventEmitter passthrough
// ==========================================

function on(event, listener) {
  emitter.on(event, listener);
}

function off(event, listener) {
  emitter.off(event, listener);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  REWARD_EVENTS,
  REWARD_RESULTS,
  DEFAULT_REWARD_CONFIG,
  hasClaimedReward,
  grantCompletionReward,
  getRewardConfig,
  configure,
  resetClaim,
  getClaimedCount,
  getClaimedCharacterIds,
  formatCompletionReward,
  reset,
  on,
  off
};
