/**
 * Class Service
 * Handles class selection logic with starting stats
 */

const db = require('../database');

/**
 * Get all available classes with their details
 * @returns {Promise<Array>} Array of class objects with parsed starting stats
 */
async function getAllClasses() {
  const classes = await db.query(
    `SELECT id, name, description, starting_stats_json, starting_skills_json
     FROM classes
     ORDER BY name ASC`
  );

  return classes.map(cls => parseClassData(cls));
}

/**
 * Get a single class by name
 * @param {string} className - Name of the class
 * @returns {Promise<Object|null>} Class object with parsed data or null if not found
 */
async function getClassByName(className) {
  if (!className || typeof className !== 'string') {
    return null;
  }

  const cls = await db.queryOne(
    `SELECT id, name, description, starting_stats_json, starting_skills_json
     FROM classes
     WHERE name = ?`,
    [className.trim()]
  );

  if (!cls) {
    return null;
  }

  return parseClassData(cls);
}

/**
 * Get a single class by ID
 * @param {number} classId - ID of the class
 * @returns {Promise<Object|null>} Class object with parsed data or null if not found
 */
async function getClassById(classId) {
  if (!classId || typeof classId !== 'number') {
    return null;
  }

  const cls = await db.queryOne(
    `SELECT id, name, description, starting_stats_json, starting_skills_json
     FROM classes
     WHERE id = ?`,
    [classId]
  );

  if (!cls) {
    return null;
  }

  return parseClassData(cls);
}

/**
 * Parse class data from database format to application format
 * @param {Object} cls - Raw class data from database
 * @returns {Object} Parsed class object
 */
function parseClassData(cls) {
  // Parse starting stats JSON
  let startingStats;
  try {
    startingStats = typeof cls.starting_stats_json === 'string'
      ? JSON.parse(cls.starting_stats_json)
      : cls.starting_stats_json || {};
  } catch (e) {
    startingStats = {};
  }

  // Parse starting skills JSON
  let startingSkills;
  try {
    startingSkills = typeof cls.starting_skills_json === 'string'
      ? JSON.parse(cls.starting_skills_json)
      : cls.starting_skills_json || [];
  } catch (e) {
    startingSkills = [];
  }

  return {
    id: cls.id,
    name: cls.name,
    description: cls.description,
    startingStats: startingStats,
    startingSkills: Array.isArray(startingSkills) ? startingSkills : []
  };
}

/**
 * Get class starting stats preview - shows what stats a class provides
 * @param {string} className - Name of the class
 * @returns {Promise<Object|null>} Object with stats breakdown or null if class not found
 */
async function getClassStartingStatsPreview(className) {
  const cls = await getClassByName(className);

  if (!cls) {
    return null;
  }

  const stats = cls.startingStats;

  // Categorize stats
  const primaryStats = {};
  const derivedStats = {};

  const primaryStatKeys = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];
  const derivedStatKeys = ['health', 'mana', 'stamina'];

  for (const [stat, value] of Object.entries(stats)) {
    if (primaryStatKeys.includes(stat)) {
      primaryStats[stat] = value;
    } else if (derivedStatKeys.includes(stat)) {
      derivedStats[stat] = value;
    }
  }

  return {
    class: cls.name,
    description: cls.description,
    startingStats: stats,
    summary: {
      primary: primaryStats,
      derived: derivedStats
    },
    startingSkills: cls.startingSkills
  };
}

/**
 * Calculate character starting stats from class
 * @param {Object} classStats - Starting stats from the class
 * @returns {Object} Calculated starting stats with defaults applied
 */
function calculateStartingStats(classStats) {
  if (!classStats || typeof classStats !== 'object') {
    classStats = {};
  }

  // Define default stats if not provided by class
  const defaults = {
    strength: 10,
    agility: 10,
    intelligence: 10,
    wisdom: 10,
    constitution: 10,
    charisma: 10,
    health: 100,
    mana: 50,
    stamina: 100
  };

  const result = { ...defaults };

  // Override with class stats
  for (const [stat, value] of Object.entries(classStats)) {
    if (typeof value === 'number') {
      result[stat] = value;
    }
  }

  // Ensure minimum values for health and mana
  if (result.health < 1) {
    result.health = 1;
  }
  if (result.mana < 0) {
    result.mana = 0;
  }
  if (result.stamina < 0) {
    result.stamina = 0;
  }

  return result;
}

/**
 * Get classes available for a specific race
 * @param {string} raceName - Name of the race
 * @returns {Promise<Array>} Array of class objects available for the race
 */
async function getClassesForRace(raceName) {
  // Import race service to get race data
  const raceService = require('./raceService');

  const race = await raceService.getRaceByName(raceName);

  if (!race) {
    return { classes: [], error: 'Race not found' };
  }

  const allClasses = await getAllClasses();

  // If race has no class restrictions, return all classes
  if (!race.availableClasses || race.availableClasses.length === 0) {
    return { classes: allClasses, noRestrictions: true };
  }

  // Filter classes to only those available for the race
  const availableClasses = allClasses.filter(cls =>
    race.availableClasses.some(
      availableName => availableName.toLowerCase() === cls.name.toLowerCase()
    )
  );

  return { classes: availableClasses };
}

/**
 * Validate if a class exists
 * @param {string} className - Name of the class to validate
 * @returns {Promise<boolean>} True if class exists, false otherwise
 */
async function classExists(className) {
  const cls = await getClassByName(className);
  return cls !== null;
}

/**
 * Get class with full stat calculation for character creation preview
 * @param {string} className - Name of the class
 * @param {string} raceName - Name of the race (optional, for combined preview)
 * @returns {Promise<Object|null>} Full preview object or null if class not found
 */
async function getCharacterCreationPreview(className, raceName = null) {
  const cls = await getClassByName(className);

  if (!cls) {
    return null;
  }

  const baseStats = calculateStartingStats(cls.startingStats);

  let finalStats = baseStats;
  let raceBonuses = null;

  // If race is provided, apply race bonuses
  if (raceName) {
    const raceService = require('./raceService');
    const race = await raceService.getRaceByName(raceName);

    if (race) {
      raceBonuses = race.statBonuses;
      finalStats = raceService.calculateCharacterStats(baseStats, raceBonuses);
    }
  }

  return {
    class: cls.name,
    classDescription: cls.description,
    race: raceName,
    baseStats: baseStats,
    raceBonuses: raceBonuses,
    finalStats: finalStats,
    startingSkills: cls.startingSkills
  };
}

module.exports = {
  getAllClasses,
  getClassByName,
  getClassById,
  parseClassData,
  getClassStartingStatsPreview,
  calculateStartingStats,
  getClassesForRace,
  classExists,
  getCharacterCreationPreview
};
