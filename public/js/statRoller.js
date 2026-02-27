/**
 * Client-side stat roller for character creation.
 * Mirrors server-side generateRandomStats from statRerollService.js.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const StatRoller = (() => {
  const MAX_REROLLS = 5;
  const STAT_VARIANCE = 4;
  const PRIMARY_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];
  const DEFAULTS = {
    strength: 10,
    agility: 10,
    intelligence: 10,
    wisdom: 10,
    constitution: 10,
    charisma: 10
  };

  /**
   * Generate random stat variation.
   * @param {number} baseValue - The base stat value
   * @param {function} [randomFn] - Optional random function for testing (defaults to Math.random)
   * @returns {number} Randomized stat value (minimum 1)
   */
  function randomizeStat(baseValue, randomFn) {
    const rand = randomFn || Math.random;
    const min = Math.max(1, baseValue - STAT_VARIANCE);
    const max = baseValue + STAT_VARIANCE;
    return Math.floor(rand() * (max - min + 1)) + min;
  }

  /**
   * Generate a new set of random stats based on class and race.
   * @param {Object} classStartingStats - Starting stats from the class (e.g. { strength: 12, agility: 8 })
   * @param {Object} raceBonuses - Stat bonuses from the race (e.g. { agility: 2 })
   * @param {{ randomFn?: function }} [options] - Dependency injection for testing
   * @returns {Object} Randomized stats object with all PRIMARY_STATS keys
   */
  function generateStats(classStartingStats, raceBonuses, options) {
    const randomFn = (options && options.randomFn) || Math.random;
    const stats = {};

    for (let i = 0; i < PRIMARY_STATS.length; i++) {
      const stat = PRIMARY_STATS[i];
      const baseValue = (classStartingStats && typeof classStartingStats[stat] === 'number')
        ? classStartingStats[stat]
        : DEFAULTS[stat];
      const raceBonus = (raceBonuses && typeof raceBonuses[stat] === 'number')
        ? raceBonuses[stat]
        : 0;
      const randomizedBase = randomizeStat(baseValue, randomFn);
      stats[stat] = Math.max(1, randomizedBase + raceBonus);
    }

    return stats;
  }

  return { MAX_REROLLS, STAT_VARIANCE, PRIMARY_STATS, generateStats };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = StatRoller;
}
