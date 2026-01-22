/**
 * Race Service
 * Handles race selection logic with stat bonuses
 */

const db = require('../database');

/**
 * Get all available races with their details
 * @returns {Promise<Array>} Array of race objects with parsed stat bonuses
 */
async function getAllRaces() {
  const races = await db.query(
    `SELECT id, name, description, stat_bonuses_json, available_classes_json
     FROM races
     ORDER BY name ASC`
  );

  return races.map(race => parseRaceData(race));
}

/**
 * Get a single race by name
 * @param {string} raceName - Name of the race
 * @returns {Promise<Object|null>} Race object with parsed data or null if not found
 */
async function getRaceByName(raceName) {
  if (!raceName || typeof raceName !== 'string') {
    return null;
  }

  const race = await db.queryOne(
    `SELECT id, name, description, stat_bonuses_json, available_classes_json
     FROM races
     WHERE name = ?`,
    [raceName.trim()]
  );

  if (!race) {
    return null;
  }

  return parseRaceData(race);
}

/**
 * Get a single race by ID
 * @param {number} raceId - ID of the race
 * @returns {Promise<Object|null>} Race object with parsed data or null if not found
 */
async function getRaceById(raceId) {
  if (!raceId || typeof raceId !== 'number') {
    return null;
  }

  const race = await db.queryOne(
    `SELECT id, name, description, stat_bonuses_json, available_classes_json
     FROM races
     WHERE id = ?`,
    [raceId]
  );

  if (!race) {
    return null;
  }

  return parseRaceData(race);
}

/**
 * Parse race data from database format to application format
 * @param {Object} race - Raw race data from database
 * @returns {Object} Parsed race object
 */
function parseRaceData(race) {
  // Parse stat bonuses JSON
  let statBonuses;
  try {
    statBonuses = typeof race.stat_bonuses_json === 'string'
      ? JSON.parse(race.stat_bonuses_json)
      : race.stat_bonuses_json || {};
  } catch (e) {
    statBonuses = {};
  }

  // Parse available classes JSON
  let availableClasses;
  try {
    availableClasses = typeof race.available_classes_json === 'string'
      ? JSON.parse(race.available_classes_json)
      : race.available_classes_json || [];
  } catch (e) {
    availableClasses = [];
  }

  return {
    id: race.id,
    name: race.name,
    description: race.description,
    statBonuses: statBonuses,
    availableClasses: Array.isArray(availableClasses) ? availableClasses : []
  };
}

/**
 * Apply race stat bonuses to base stats
 * @param {Object} baseStats - Base stats object (e.g., from class)
 * @param {Object} raceBonuses - Race stat bonuses object
 * @returns {Object} Final stats with bonuses applied
 */
function applyRaceStatBonuses(baseStats, raceBonuses) {
  if (!baseStats || typeof baseStats !== 'object') {
    baseStats = {};
  }
  if (!raceBonuses || typeof raceBonuses !== 'object') {
    raceBonuses = {};
  }

  // Define all possible stat keys with defaults
  const statKeys = [
    'strength',
    'agility',
    'intelligence',
    'wisdom',
    'constitution',
    'charisma',
    'health',
    'mana',
    'stamina'
  ];

  const result = {};

  // Apply bonuses to each stat
  for (const key of statKeys) {
    const baseValue = baseStats[key] || 0;
    const bonus = raceBonuses[key] || 0;
    const finalValue = baseValue + bonus;

    // Only include stats that have a non-zero value
    if (finalValue !== 0 || baseValue !== 0 || bonus !== 0) {
      result[key] = finalValue;
    }
  }

  // Handle any additional custom stats not in our standard list
  const allKeys = new Set([...Object.keys(baseStats), ...Object.keys(raceBonuses)]);
  for (const key of allKeys) {
    if (!statKeys.includes(key) && !result.hasOwnProperty(key)) {
      const baseValue = baseStats[key] || 0;
      const bonus = raceBonuses[key] || 0;
      result[key] = baseValue + bonus;
    }
  }

  return result;
}

/**
 * Check if a class is available for a given race
 * @param {string} raceName - Name of the race
 * @param {string} className - Name of the class to check
 * @returns {Promise<Object>} { allowed: boolean, availableClasses: string[] }
 */
async function isClassAvailableForRace(raceName, className) {
  const race = await getRaceByName(raceName);

  if (!race) {
    return { allowed: false, availableClasses: [], error: 'Race not found' };
  }

  const availableClasses = race.availableClasses;

  // If no class restrictions, all classes are available
  if (!Array.isArray(availableClasses) || availableClasses.length === 0) {
    return { allowed: true, availableClasses: [], noRestrictions: true };
  }

  const allowed = availableClasses.some(
    c => c.toLowerCase() === className.toLowerCase()
  );

  return { allowed, availableClasses };
}

/**
 * Get race stat bonus preview - shows what bonuses a race provides
 * @param {string} raceName - Name of the race
 * @returns {Promise<Object|null>} Object with bonus breakdown or null if race not found
 */
async function getRaceStatBonusPreview(raceName) {
  const race = await getRaceByName(raceName);

  if (!race) {
    return null;
  }

  const bonuses = race.statBonuses;
  const positiveBonuses = {};
  const negativeBonuses = {};

  for (const [stat, value] of Object.entries(bonuses)) {
    if (value > 0) {
      positiveBonuses[stat] = `+${value}`;
    } else if (value < 0) {
      negativeBonuses[stat] = `${value}`;
    }
  }

  return {
    race: race.name,
    description: race.description,
    bonuses: bonuses,
    summary: {
      positive: positiveBonuses,
      negative: negativeBonuses
    },
    availableClasses: race.availableClasses
  };
}

/**
 * Calculate final character stats by combining class base stats with race bonuses
 * @param {Object} classStats - Starting stats from the character's class
 * @param {Object} raceBonuses - Stat bonuses from the character's race
 * @returns {Object} Final calculated stats
 */
function calculateCharacterStats(classStats, raceBonuses) {
  const finalStats = applyRaceStatBonuses(classStats, raceBonuses);

  // Ensure minimum values for health and mana
  if (finalStats.health !== undefined && finalStats.health < 1) {
    finalStats.health = 1;
  }
  if (finalStats.mana !== undefined && finalStats.mana < 0) {
    finalStats.mana = 0;
  }

  return finalStats;
}

module.exports = {
  getAllRaces,
  getRaceByName,
  getRaceById,
  parseRaceData,
  applyRaceStatBonuses,
  isClassAvailableForRace,
  getRaceStatBonusPreview,
  calculateCharacterStats
};
