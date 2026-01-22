/**
 * Stat Reroll Service
 * Handles character stat rerolling with max 5 rerolls
 */

const db = require('../database');

// Configuration constants
const MAX_REROLLS = 5;
const STAT_VARIANCE = 4; // Stats can vary +/- this amount from base

/**
 * Primary stats that can be rerolled
 */
const PRIMARY_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];

/**
 * Generate random stat variation
 * @param {number} baseValue - The base stat value
 * @param {number} variance - How much the stat can vary (+/-)
 * @returns {number} The randomized stat value (minimum 1)
 */
function randomizeStat(baseValue, variance = STAT_VARIANCE) {
  const min = Math.max(1, baseValue - variance);
  const max = baseValue + variance;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generate a new set of random stats based on class and race
 * @param {Object} classStartingStats - Starting stats from the class
 * @param {Object} raceBonuses - Stat bonuses from the race
 * @returns {Object} Randomized stats object
 */
function generateRandomStats(classStartingStats, raceBonuses) {
  const stats = {};

  // Apply defaults for missing stats
  const defaults = {
    strength: 10,
    agility: 10,
    intelligence: 10,
    wisdom: 10,
    constitution: 10,
    charisma: 10
  };

  for (const stat of PRIMARY_STATS) {
    // Get base value from class stats or use default
    const baseValue = (classStartingStats && classStartingStats[stat]) || defaults[stat];

    // Get race bonus for this stat
    const raceBonus = (raceBonuses && raceBonuses[stat]) || 0;

    // Randomize the base stat (before applying race bonus)
    const randomizedBase = randomizeStat(baseValue);

    // Final value = randomized base + race bonus (minimum 1)
    stats[stat] = Math.max(1, randomizedBase + raceBonus);
  }

  return stats;
}

/**
 * Get reroll status for a character
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID (for ownership validation)
 * @returns {Promise<Object>} Reroll status { rerollsUsed, rerollsRemaining, maxRerolls, canReroll }
 */
async function getRerollStatus(characterId, userId) {
  const character = await db.queryOne(
    `SELECT id, user_id, rerolls_used FROM characters WHERE id = ?`,
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  const rerollsUsed = character.rerolls_used || 0;
  const rerollsRemaining = MAX_REROLLS - rerollsUsed;

  return {
    characterId: character.id,
    rerollsUsed,
    rerollsRemaining,
    maxRerolls: MAX_REROLLS,
    canReroll: rerollsRemaining > 0
  };
}

/**
 * Generate a stat preview (does not consume a reroll)
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID (for ownership validation)
 * @returns {Promise<Object>} Preview of new stats
 */
async function generateStatPreview(characterId, userId) {
  // Get character with race and class info
  const character = await db.queryOne(
    `SELECT c.id, c.user_id, c.race, c.class, c.rerolls_used,
            c.strength, c.agility, c.intelligence, c.wisdom, c.constitution, c.charisma,
            r.stat_bonuses_json as race_bonuses,
            cl.starting_stats_json as class_stats
     FROM characters c
     LEFT JOIN races r ON c.race = r.name
     LEFT JOIN classes cl ON c.class = cl.name
     WHERE c.id = ?`,
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  const rerollsUsed = character.rerolls_used || 0;
  if (rerollsUsed >= MAX_REROLLS) {
    return { error: 'No rerolls remaining', code: 'NO_REROLLS' };
  }

  // Parse JSON fields
  let raceBonuses = {};
  let classStats = {};

  try {
    raceBonuses = typeof character.race_bonuses === 'string'
      ? JSON.parse(character.race_bonuses)
      : character.race_bonuses || {};
  } catch (e) {
    raceBonuses = {};
  }

  try {
    classStats = typeof character.class_stats === 'string'
      ? JSON.parse(character.class_stats)
      : character.class_stats || {};
  } catch (e) {
    classStats = {};
  }

  // Generate new random stats
  const newStats = generateRandomStats(classStats, raceBonuses);

  // Get current stats for comparison
  const currentStats = {
    strength: character.strength,
    agility: character.agility,
    intelligence: character.intelligence,
    wisdom: character.wisdom,
    constitution: character.constitution,
    charisma: character.charisma
  };

  // Calculate differences
  const differences = {};
  for (const stat of PRIMARY_STATS) {
    differences[stat] = newStats[stat] - currentStats[stat];
  }

  return {
    characterId: character.id,
    currentStats,
    newStats,
    differences,
    rerollsUsed,
    rerollsRemaining: MAX_REROLLS - rerollsUsed,
    maxRerolls: MAX_REROLLS
  };
}

/**
 * Apply a stat reroll to a character (consumes a reroll)
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID (for ownership validation)
 * @returns {Promise<Object>} Result with new stats
 */
async function applyStatReroll(characterId, userId) {
  // Get character with race and class info
  const character = await db.queryOne(
    `SELECT c.id, c.user_id, c.race, c.class, c.rerolls_used,
            c.strength, c.agility, c.intelligence, c.wisdom, c.constitution, c.charisma,
            r.stat_bonuses_json as race_bonuses,
            cl.starting_stats_json as class_stats
     FROM characters c
     LEFT JOIN races r ON c.race = r.name
     LEFT JOIN classes cl ON c.class = cl.name
     WHERE c.id = ?`,
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  const rerollsUsed = character.rerolls_used || 0;
  if (rerollsUsed >= MAX_REROLLS) {
    return { error: 'No rerolls remaining', code: 'NO_REROLLS' };
  }

  // Parse JSON fields
  let raceBonuses = {};
  let classStats = {};

  try {
    raceBonuses = typeof character.race_bonuses === 'string'
      ? JSON.parse(character.race_bonuses)
      : character.race_bonuses || {};
  } catch (e) {
    raceBonuses = {};
  }

  try {
    classStats = typeof character.class_stats === 'string'
      ? JSON.parse(character.class_stats)
      : character.class_stats || {};
  } catch (e) {
    classStats = {};
  }

  // Get current stats before update
  const previousStats = {
    strength: character.strength,
    agility: character.agility,
    intelligence: character.intelligence,
    wisdom: character.wisdom,
    constitution: character.constitution,
    charisma: character.charisma
  };

  // Generate new random stats
  const newStats = generateRandomStats(classStats, raceBonuses);

  // Update character in database
  await db.query(
    `UPDATE characters
     SET strength = ?, agility = ?, intelligence = ?, wisdom = ?, constitution = ?, charisma = ?,
         rerolls_used = rerolls_used + 1
     WHERE id = ?`,
    [newStats.strength, newStats.agility, newStats.intelligence,
     newStats.wisdom, newStats.constitution, newStats.charisma, characterId]
  );

  // Calculate differences
  const differences = {};
  for (const stat of PRIMARY_STATS) {
    differences[stat] = newStats[stat] - previousStats[stat];
  }

  return {
    characterId: character.id,
    previousStats,
    newStats,
    differences,
    rerollsUsed: rerollsUsed + 1,
    rerollsRemaining: MAX_REROLLS - rerollsUsed - 1,
    maxRerolls: MAX_REROLLS
  };
}

/**
 * Get current stats for a character
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID (for ownership validation)
 * @returns {Promise<Object>} Current stats
 */
async function getCurrentStats(characterId, userId) {
  const character = await db.queryOne(
    `SELECT id, user_id, name, race, class, rerolls_used,
            strength, agility, intelligence, wisdom, constitution, charisma,
            health, mana
     FROM characters WHERE id = ?`,
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  return {
    characterId: character.id,
    name: character.name,
    race: character.race,
    class: character.class,
    stats: {
      strength: character.strength,
      agility: character.agility,
      intelligence: character.intelligence,
      wisdom: character.wisdom,
      constitution: character.constitution,
      charisma: character.charisma
    },
    derived: {
      health: character.health,
      mana: character.mana
    },
    rerollsUsed: character.rerolls_used || 0,
    rerollsRemaining: MAX_REROLLS - (character.rerolls_used || 0),
    maxRerolls: MAX_REROLLS,
    canReroll: (character.rerolls_used || 0) < MAX_REROLLS
  };
}

module.exports = {
  MAX_REROLLS,
  STAT_VARIANCE,
  PRIMARY_STATS,
  randomizeStat,
  generateRandomStats,
  getRerollStatus,
  generateStatPreview,
  applyStatReroll,
  getCurrentStats
};
