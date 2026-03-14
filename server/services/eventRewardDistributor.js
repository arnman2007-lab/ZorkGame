/**
 * Event Reward Distributor
 * Calculates and distributes rewards to participants at the end of a world event.
 * Works with eventParticipationTracker participation records.
 *
 * Three distribution strategies:
 *   equal     - every participant receives the same reward
 *   ranked    - participants ranked by actionCount receive tiered rewards
 *   threshold - participants who meet a minimum actionCount receive a fixed reward
 */

// ==========================================
// Constants
// ==========================================

const REWARD_TYPES = {
  CURRENCY:   'currency',    // amount in copper
  EXPERIENCE: 'experience',  // amount in XP
  ITEM:       'item',        // itemId + quantity
  CUSTOM:     'custom'       // arbitrary metadata
};

const DISTRIBUTION_STRATEGY = {
  EQUAL:     'equal',
  RANKED:    'ranked',
  THRESHOLD: 'threshold'
};

// ==========================================
// Internal helpers
// ==========================================

/**
 * Sort participants by actionCount descending.
 * @param {Object[]} participants
 * @returns {Object[]}
 */
function _rankParticipants(participants) {
  return [...participants].sort((a, b) => b.actionCount - a.actionCount);
}

/**
 * Validate a single reward object.
 * @param {Object} reward
 * @returns {{ valid: boolean, error?: string }}
 */
function validateReward(reward) {
  if (!reward || typeof reward !== 'object') {
    return { valid: false, error: 'reward must be an object' };
  }
  if (!Object.values(REWARD_TYPES).includes(reward.type)) {
    return { valid: false, error: `reward.type must be one of: ${Object.values(REWARD_TYPES).join(', ')}` };
  }
  if ((reward.type === REWARD_TYPES.CURRENCY || reward.type === REWARD_TYPES.EXPERIENCE)) {
    if (typeof reward.amount !== 'number' || reward.amount <= 0) {
      return { valid: false, error: 'reward.amount must be a positive number for currency/experience rewards' };
    }
  }
  if (reward.type === REWARD_TYPES.ITEM) {
    if (!reward.itemId) {
      return { valid: false, error: 'reward.itemId is required for item rewards' };
    }
    if (reward.quantity !== undefined && (typeof reward.quantity !== 'number' || reward.quantity <= 0)) {
      return { valid: false, error: 'reward.quantity must be a positive number' };
    }
  }
  return { valid: true };
}

/**
 * Validate a rewardConfig object.
 * @param {Object} config
 * @returns {{ valid: boolean, error?: string }}
 */
function validateConfig(config) {
  if (!config || typeof config !== 'object') {
    return { valid: false, error: 'rewardConfig must be an object' };
  }
  if (!Object.values(DISTRIBUTION_STRATEGY).includes(config.strategy)) {
    return { valid: false, error: `strategy must be one of: ${Object.values(DISTRIBUTION_STRATEGY).join(', ')}` };
  }

  if (config.strategy === DISTRIBUTION_STRATEGY.EQUAL) {
    const rv = validateReward(config.reward);
    if (!rv.valid) return { valid: false, error: `equal strategy: ${rv.error}` };
  }

  if (config.strategy === DISTRIBUTION_STRATEGY.THRESHOLD) {
    if (typeof config.minimumActions !== 'number' || config.minimumActions < 1) {
      return { valid: false, error: 'threshold strategy: minimumActions must be a positive number' };
    }
    const rv = validateReward(config.reward);
    if (!rv.valid) return { valid: false, error: `threshold strategy: ${rv.error}` };
  }

  if (config.strategy === DISTRIBUTION_STRATEGY.RANKED) {
    if (!Array.isArray(config.tiers) || config.tiers.length === 0) {
      return { valid: false, error: 'ranked strategy: tiers must be a non-empty array' };
    }
    for (let i = 0; i < config.tiers.length; i++) {
      const tier = config.tiers[i];
      if (!tier || typeof tier !== 'object') {
        return { valid: false, error: `ranked strategy: tier[${i}] must be an object` };
      }
      // A tier must specify exactly one rank (rank) OR a range (minRank + maxRank)
      const hasSingle = typeof tier.rank === 'number';
      const hasRange  = typeof tier.minRank === 'number' && typeof tier.maxRank === 'number';
      if (!hasSingle && !hasRange) {
        return { valid: false, error: `ranked strategy: tier[${i}] must have rank or minRank+maxRank` };
      }
      if (hasRange && tier.minRank > tier.maxRank) {
        return { valid: false, error: `ranked strategy: tier[${i}] minRank must be <= maxRank` };
      }
      const rv = validateReward(tier.reward);
      if (!rv.valid) return { valid: false, error: `ranked strategy: tier[${i}]: ${rv.error}` };
    }
  }

  return { valid: true };
}

/**
 * Find the reward for a given 1-based rank in a tiers array.
 * Returns null if no tier covers that rank.
 * @param {Object[]} tiers
 * @param {number} rank - 1-based
 * @returns {Object|null}
 */
function _findTierReward(tiers, rank) {
  for (const tier of tiers) {
    if (typeof tier.rank === 'number' && tier.rank === rank) {
      return tier.reward;
    }
    if (typeof tier.minRank === 'number' && typeof tier.maxRank === 'number') {
      if (rank >= tier.minRank && rank <= tier.maxRank) {
        return tier.reward;
      }
    }
  }
  return null;
}

// ==========================================
// Core distribution logic
// ==========================================

/**
 * Build a results array: { characterId, reward } for each qualifying participant.
 * Does NOT call any apply function — pure calculation.
 *
 * @param {Object[]} participants - From eventParticipationTracker.getParticipants()
 * @param {Object}   rewardConfig
 * @returns {{ characterId: string, reward: Object }[]}
 */
function calculateRewards(participants, rewardConfig) {
  if (!Array.isArray(participants) || participants.length === 0) return [];

  const { strategy } = rewardConfig;

  if (strategy === DISTRIBUTION_STRATEGY.EQUAL) {
    return participants.map(p => ({
      characterId: String(p.characterId),
      reward: rewardConfig.reward
    }));
  }

  if (strategy === DISTRIBUTION_STRATEGY.THRESHOLD) {
    return participants
      .filter(p => p.actionCount >= rewardConfig.minimumActions)
      .map(p => ({
        characterId: String(p.characterId),
        reward: rewardConfig.reward
      }));
  }

  if (strategy === DISTRIBUTION_STRATEGY.RANKED) {
    const ranked = _rankParticipants(participants);
    const results = [];
    ranked.forEach((p, index) => {
      const rank = index + 1;
      const reward = _findTierReward(rewardConfig.tiers, rank);
      if (reward) {
        results.push({ characterId: String(p.characterId), reward });
      }
    });
    return results;
  }

  return [];
}

/**
 * Distribute rewards to event participants.
 *
 * @param {string}   eventId
 * @param {Object[]} participants - Participation records from eventParticipationTracker
 * @param {Object}   rewardConfig - Distribution configuration (see module constants)
 * @param {Function} [applyFn]   - Optional function(characterId, reward) called for each recipient.
 *                                 May return a value; errors are caught and recorded.
 * @returns {{
 *   success: boolean,
 *   error?: string,
 *   eventId: string,
 *   strategy: string,
 *   totalParticipants: number,
 *   rewardedCount: number,
 *   results: Array<{ characterId: string, reward: Object, applied: boolean, applyError?: string }>
 * }}
 */
function distributeRewards(eventId, participants, rewardConfig, applyFn) {
  if (!eventId) {
    return { success: false, error: 'eventId is required' };
  }

  const cv = validateConfig(rewardConfig);
  if (!cv.valid) {
    return { success: false, error: cv.error };
  }

  if (!Array.isArray(participants)) {
    return { success: false, error: 'participants must be an array' };
  }

  const calculated = calculateRewards(participants, rewardConfig);
  const results = [];

  for (const { characterId, reward } of calculated) {
    const entry = { characterId, reward, applied: false };

    if (typeof applyFn === 'function') {
      try {
        applyFn(characterId, reward);
        entry.applied = true;
      } catch (err) {
        entry.applied = false;
        entry.applyError = err.message || String(err);
      }
    } else {
      // No apply function provided — mark as applied (caller will handle)
      entry.applied = true;
    }

    results.push(entry);
  }

  return {
    success: true,
    eventId: String(eventId),
    strategy: rewardConfig.strategy,
    totalParticipants: participants.length,
    rewardedCount: results.filter(r => r.applied).length,
    results
  };
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  REWARD_TYPES,
  DISTRIBUTION_STRATEGY,
  validateReward,
  validateConfig,
  calculateRewards,
  distributeRewards
};
