/**
 * NPC Difficulty Scaling Service
 * Scales NPC stats based on difficulty tier or player level
 * Provides stat multipliers and difficulty tier definitions
 */

/**
 * Difficulty tiers
 */
const DIFFICULTY_TIERS = {
  TRIVIAL: 'trivial',
  EASY: 'easy',
  NORMAL: 'normal',
  HARD: 'hard',
  ELITE: 'elite',
  BOSS: 'boss'
};

const VALID_DIFFICULTY_TIERS = Object.values(DIFFICULTY_TIERS);

/**
 * Base stat multipliers per difficulty tier
 * Applied to the NPC's base stats
 */
const TIER_MULTIPLIERS = {
  [DIFFICULTY_TIERS.TRIVIAL]: { health: 0.5, attack: 0.5, defense: 0.5, experience: 0.25, loot: 0.5 },
  [DIFFICULTY_TIERS.EASY]:    { health: 0.75, attack: 0.75, defense: 0.75, experience: 0.5, loot: 0.75 },
  [DIFFICULTY_TIERS.NORMAL]:  { health: 1.0, attack: 1.0, defense: 1.0, experience: 1.0, loot: 1.0 },
  [DIFFICULTY_TIERS.HARD]:    { health: 1.5, attack: 1.4, defense: 1.3, experience: 1.5, loot: 1.25 },
  [DIFFICULTY_TIERS.ELITE]:   { health: 2.5, attack: 2.0, defense: 1.8, experience: 3.0, loot: 2.0 },
  [DIFFICULTY_TIERS.BOSS]:    { health: 5.0, attack: 3.0, defense: 2.5, experience: 10.0, loot: 5.0 }
};

/**
 * Difficulty result codes
 */
const DIFFICULTY_RESULTS = {
  SUCCESS: 'success',
  INVALID_TIER: 'invalid_tier',
  INVALID_DATA: 'invalid_data'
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

/**
 * Apply a multiplier to a base value, rounding to integer
 */
function applyMultiplier(base, multiplier) {
  return Math.max(1, Math.round(base * multiplier));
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
 * Get the multipliers for a given difficulty tier
 * @param {string} tier
 * @returns {{ success: boolean, multipliers?, errorCode?, reason? }}
 */
function getTierMultipliers(tier) {
  if (!VALID_DIFFICULTY_TIERS.includes(tier)) {
    return { success: false, reason: `Invalid tier: ${tier}`, errorCode: DIFFICULTY_RESULTS.INVALID_TIER };
  }
  return { success: true, multipliers: { ...TIER_MULTIPLIERS[tier] } };
}

/**
 * Scale NPC base stats by difficulty tier
 * @param {Object} baseStats - { health, attack, defense, experience }
 * @param {string} tier - difficulty tier
 * @returns {{ success: boolean, scaledStats?, errorCode?, reason? }}
 */
function scaleByTier(baseStats, tier) {
  if (!baseStats || typeof baseStats !== 'object') {
    return { success: false, reason: 'baseStats must be an object', errorCode: DIFFICULTY_RESULTS.INVALID_DATA };
  }
  if (!VALID_DIFFICULTY_TIERS.includes(tier)) {
    return { success: false, reason: `Invalid tier: ${tier}`, errorCode: DIFFICULTY_RESULTS.INVALID_TIER };
  }

  const mults = TIER_MULTIPLIERS[tier];
  const scaledStats = {};

  if (Number.isInteger(baseStats.health) && baseStats.health > 0) {
    scaledStats.health = applyMultiplier(baseStats.health, mults.health);
  }
  if (Number.isInteger(baseStats.attack) && baseStats.attack > 0) {
    scaledStats.attack = applyMultiplier(baseStats.attack, mults.attack);
  }
  if (Number.isInteger(baseStats.defense) && baseStats.defense > 0) {
    scaledStats.defense = applyMultiplier(baseStats.defense, mults.defense);
  }
  if (Number.isInteger(baseStats.experience) && baseStats.experience > 0) {
    scaledStats.experience = applyMultiplier(baseStats.experience, mults.experience);
  }
  if (Number.isInteger(baseStats.loot) && baseStats.loot > 0) {
    scaledStats.loot = applyMultiplier(baseStats.loot, mults.loot);
  }

  return { success: true, scaledStats, tier };
}

/**
 * Determine the appropriate difficulty tier for an NPC based on level delta
 * (NPC level relative to player level)
 * @param {number} npcLevel
 * @param {number} playerLevel
 * @returns {{ success: boolean, tier?, levelDelta?, errorCode?, reason? }}
 */
function getTierForLevelDelta(npcLevel, playerLevel) {
  if (!Number.isInteger(npcLevel) || npcLevel < 1) {
    return { success: false, reason: 'npcLevel must be a positive integer', errorCode: DIFFICULTY_RESULTS.INVALID_DATA };
  }
  if (!Number.isInteger(playerLevel) || playerLevel < 1) {
    return { success: false, reason: 'playerLevel must be a positive integer', errorCode: DIFFICULTY_RESULTS.INVALID_DATA };
  }

  const delta = npcLevel - playerLevel;
  let tier;

  if (delta <= -10) {
    tier = DIFFICULTY_TIERS.TRIVIAL;
  } else if (delta <= -4) {
    tier = DIFFICULTY_TIERS.EASY;
  } else if (delta <= 3) {
    tier = DIFFICULTY_TIERS.NORMAL;
  } else if (delta <= 7) {
    tier = DIFFICULTY_TIERS.HARD;
  } else if (delta <= 14) {
    tier = DIFFICULTY_TIERS.ELITE;
  } else {
    tier = DIFFICULTY_TIERS.BOSS;
  }

  return { success: true, tier, levelDelta: delta };
}

/**
 * Scale NPC stats based on player level (combines delta detection + scaling)
 * @param {Object} baseStats
 * @param {number} npcLevel
 * @param {number} playerLevel
 * @returns {{ success: boolean, scaledStats?, tier?, levelDelta?, errorCode?, reason? }}
 */
function scaleByPlayerLevel(baseStats, npcLevel, playerLevel) {
  const tierResult = getTierForLevelDelta(npcLevel, playerLevel);
  if (!tierResult.success) return tierResult;

  const scaleResult = scaleByTier(baseStats, tierResult.tier);
  if (!scaleResult.success) return scaleResult;

  return {
    success: true,
    scaledStats: scaleResult.scaledStats,
    tier: tierResult.tier,
    levelDelta: tierResult.levelDelta
  };
}

/**
 * Calculate experience reward based on difficulty tier and base XP
 * @param {number} baseExperience
 * @param {string} tier
 * @returns {{ success: boolean, experience?, errorCode?, reason? }}
 */
function calculateExperienceReward(baseExperience, tier) {
  if (!Number.isInteger(baseExperience) || baseExperience < 0) {
    return { success: false, reason: 'baseExperience must be a non-negative integer', errorCode: DIFFICULTY_RESULTS.INVALID_DATA };
  }
  if (!VALID_DIFFICULTY_TIERS.includes(tier)) {
    return { success: false, reason: `Invalid tier: ${tier}`, errorCode: DIFFICULTY_RESULTS.INVALID_TIER };
  }

  const multiplier = TIER_MULTIPLIERS[tier].experience;
  const experience = Math.round(baseExperience * multiplier);
  return { success: true, experience, tier, multiplier };
}

/**
 * Calculate loot quality multiplier for a tier
 * @param {string} tier
 * @returns {{ success: boolean, lootMultiplier?, errorCode?, reason? }}
 */
function getLootMultiplier(tier) {
  if (!VALID_DIFFICULTY_TIERS.includes(tier)) {
    return { success: false, reason: `Invalid tier: ${tier}`, errorCode: DIFFICULTY_RESULTS.INVALID_TIER };
  }
  return { success: true, lootMultiplier: TIER_MULTIPLIERS[tier].loot, tier };
}

/**
 * Get all tiers with their multipliers
 * @returns {{ tiers: Object[] }}
 */
function getAllTiers() {
  const tiers = VALID_DIFFICULTY_TIERS.map(t => ({
    tier: t,
    multipliers: { ...TIER_MULTIPLIERS[t] }
  }));
  return { tiers };
}

/**
 * Reset state (for testing — stateless service but clears listeners)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  DIFFICULTY_TIERS,
  TIER_MULTIPLIERS,
  DIFFICULTY_RESULTS,

  // Events
  on,
  off,

  // Tier info
  getTierMultipliers,
  getAllTiers,

  // Scaling
  scaleByTier,
  scaleByPlayerLevel,
  getTierForLevelDelta,

  // Rewards
  calculateExperienceReward,
  getLootMultiplier,

  // Testing
  reset
};
