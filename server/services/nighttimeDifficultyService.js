/**
 * Nighttime Difficulty Service
 * Increases enemy (NPC) combat difficulty during dark/nighttime periods.
 * Attack power and defense of hostile NPCs scale up at night.
 */

const timeSvc = require('./timeOfDayService');

// ============================================
// Difficulty multipliers per time period
// ============================================

/**
 * NPC combat stat multipliers by time period.
 * attackMultiplier: multiplies NPC base attack damage
 * defenseMultiplier: multiplies NPC base defense
 */
const NIGHT_DIFFICULTY = {
  midnight:  { attackMultiplier: 1.5,  defenseMultiplier: 1.25, label: 'Midnight' },
  night:     { attackMultiplier: 1.3,  defenseMultiplier: 1.15, label: 'Night' },
  evening:   { attackMultiplier: 1.1,  defenseMultiplier: 1.05, label: 'Evening' },
  dawn:      { attackMultiplier: 1.1,  defenseMultiplier: 1.0,  label: 'Dawn' },
  morning:   { attackMultiplier: 1.0,  defenseMultiplier: 1.0,  label: 'Morning' },
  afternoon: { attackMultiplier: 1.0,  defenseMultiplier: 1.0,  label: 'Afternoon' },
};

// ============================================
// Core API
// ============================================

/**
 * Get the nighttime difficulty modifiers for the current time period.
 * @returns {{ attackMultiplier: number, defenseMultiplier: number, period: string, label: string }}
 */
function getCurrentDifficulty() {
  const period = timeSvc.getCurrentPeriod();
  const diff = NIGHT_DIFFICULTY[period] || NIGHT_DIFFICULTY.morning;
  return { ...diff, period };
}

/**
 * Check whether any nighttime difficulty bonus is currently active
 * (i.e., at least one multiplier is above 1.0).
 * @returns {boolean}
 */
function isNightDifficultyActive() {
  const { attackMultiplier, defenseMultiplier } = getCurrentDifficulty();
  return attackMultiplier > 1.0 || defenseMultiplier > 1.0;
}

/**
 * Return the NPC attack modifier to pass into damage calculation options.
 * This maps to `options.attackModifier` (additive fraction, e.g. 0.3 = +30%).
 * @returns {number}
 */
function getNpcAttackModifier() {
  return getCurrentDifficulty().attackMultiplier - 1;
}

/**
 * Return the NPC defense modifier to pass into damage calculation options.
 * This maps to `options.defenseModifier` (additive fraction, e.g. 0.15 = +15%).
 * @returns {number}
 */
function getNpcDefenseModifier() {
  return getCurrentDifficulty().defenseMultiplier - 1;
}

/**
 * Apply nighttime difficulty modifiers to NPC attack options.
 * Merges into an existing options object, summing with any pre-existing modifiers.
 * @param {Object} [options={}]
 * @returns {Object} Modified options
 */
function applyNightDifficultyToNpcAttack(options = {}) {
  const attackMod = getNpcAttackModifier();
  if (attackMod === 0) return options;

  return {
    ...options,
    attackModifier: (options.attackModifier || 0) + attackMod,
  };
}

/**
 * Apply nighttime difficulty modifiers to NPC defense options.
 * Merges into an existing options object, summing with any pre-existing modifiers.
 * @param {Object} [options={}]
 * @returns {Object} Modified options
 */
function applyNightDifficultyToNpcDefense(options = {}) {
  const defenseMod = getNpcDefenseModifier();
  if (defenseMod === 0) return options;

  return {
    ...options,
    defenseModifier: (options.defenseModifier || 0) + defenseMod,
  };
}

/**
 * Get a human-readable description of the current nighttime difficulty.
 * Returns null when no bonus is active.
 * @returns {string|null}
 */
function getNightDifficultyDescription() {
  const diff = getCurrentDifficulty();
  if (diff.attackMultiplier === 1.0 && diff.defenseMultiplier === 1.0) {
    return null;
  }

  const parts = [];
  if (diff.attackMultiplier > 1.0) {
    parts.push(`+${Math.round((diff.attackMultiplier - 1) * 100)}% attack`);
  }
  if (diff.defenseMultiplier > 1.0) {
    parts.push(`+${Math.round((diff.defenseMultiplier - 1) * 100)}% defense`);
  }

  return `Enemies are empowered by the ${diff.label.toLowerCase()} (${parts.join(', ')}).`;
}

module.exports = {
  NIGHT_DIFFICULTY,
  getCurrentDifficulty,
  isNightDifficultyActive,
  getNpcAttackModifier,
  getNpcDefenseModifier,
  applyNightDifficultyToNpcAttack,
  applyNightDifficultyToNpcDefense,
  getNightDifficultyDescription,
};
