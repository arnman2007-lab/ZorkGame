/**
 * Auto-Save Service
 * Handles automatic saving of character state on room entry and other events
 */

const db = require('../database');

/**
 * Default save options
 */
const DEFAULT_SAVE_OPTIONS = {
  savePosition: true,       // Save current_map, x_coord, y_coord
  saveHealth: true,         // Save health
  saveMana: true,           // Save mana
  saveExp: true,            // Save exp
  saveLevel: true,          // Save level
  saveStats: true,          // Save strength, agility, intelligence, wisdom, constitution, charisma
  updateTimestamp: true     // Update last_saved_at
};

/**
 * Configuration for auto-save behavior
 */
let config = {
  enabled: true,            // Whether auto-save is enabled
  minSaveInterval: 0,       // Minimum milliseconds between saves (0 = no limit)
  logSaves: false           // Whether to log save operations
};

/**
 * In-memory cache of last save times for rate limiting
 * @type {Map<number, number>}
 */
const lastSaveTimes = new Map();

/**
 * Configure the auto-save service
 * @param {Object} options - Configuration options
 * @param {boolean} [options.enabled] - Enable/disable auto-save
 * @param {number} [options.minSaveInterval] - Minimum milliseconds between saves
 * @param {boolean} [options.logSaves] - Enable save logging
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration to defaults
 */
function reset() {
  config = {
    enabled: true,
    minSaveInterval: 0,
    logSaves: false
  };
  lastSaveTimes.clear();
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Check if enough time has passed since last save for rate limiting
 * @param {number} characterId - Character ID
 * @returns {boolean} True if save is allowed
 */
function canSave(characterId) {
  if (!config.enabled) {
    return false;
  }

  if (config.minSaveInterval <= 0) {
    return true;
  }

  const lastSave = lastSaveTimes.get(characterId);
  if (!lastSave) {
    return true;
  }

  return (Date.now() - lastSave) >= config.minSaveInterval;
}

/**
 * Record that a save occurred for rate limiting
 * @param {number} characterId - Character ID
 */
function recordSave(characterId) {
  lastSaveTimes.set(characterId, Date.now());
}

/**
 * Get character data for saving
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null if not found
 */
async function getCharacterData(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return null;
  }

  const character = await db.queryOne(
    `SELECT id, user_id, name, level, exp, health, mana,
            strength, agility, intelligence, wisdom, constitution, charisma,
            current_map, x_coord, y_coord, last_saved_at
     FROM characters WHERE id = ?`,
    [characterId]
  );

  if (!character) {
    return null;
  }

  return {
    id: character.id,
    userId: character.user_id,
    name: character.name,
    level: character.level,
    exp: character.exp,
    health: character.health,
    mana: character.mana,
    strength: character.strength,
    agility: character.agility,
    intelligence: character.intelligence,
    wisdom: character.wisdom,
    constitution: character.constitution,
    charisma: character.charisma,
    currentMap: character.current_map,
    x: character.x_coord,
    y: character.y_coord,
    lastSavedAt: character.last_saved_at
  };
}

/**
 * Save character state to the database
 * @param {number} characterId - Character ID
 * @param {Object} [characterData] - Optional character data to save (if not provided, saves current DB state timestamp)
 * @param {Object} [options] - Save options (uses DEFAULT_SAVE_OPTIONS if not provided)
 * @returns {Promise<Object>} Save result
 */
async function saveCharacter(characterId, characterData = null, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      saved: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Check if auto-save is enabled
  if (!config.enabled) {
    return {
      success: true,
      saved: false,
      reason: 'Auto-save is disabled',
      characterId
    };
  }

  // Check rate limiting
  if (!canSave(characterId)) {
    return {
      success: true,
      saved: false,
      reason: 'Rate limited - save skipped',
      characterId,
      nextSaveAllowedIn: config.minSaveInterval - (Date.now() - (lastSaveTimes.get(characterId) || 0))
    };
  }

  // Merge save options with defaults
  const saveOptions = { ...DEFAULT_SAVE_OPTIONS, ...options };

  // If no character data provided, just update the timestamp
  if (!characterData) {
    if (saveOptions.updateTimestamp) {
      await db.query(
        'UPDATE characters SET last_saved_at = NOW() WHERE id = ?',
        [characterId]
      );
      recordSave(characterId);

      if (config.logSaves) {
        console.log(`[AutoSave] Character ${characterId} - timestamp updated`);
      }

      return {
        success: true,
        saved: true,
        characterId,
        fieldsUpdated: ['last_saved_at'],
        savedAt: new Date()
      };
    }

    return {
      success: true,
      saved: false,
      reason: 'No data to save',
      characterId
    };
  }

  // Build the UPDATE query based on save options
  const updates = [];
  const values = [];

  if (saveOptions.savePosition) {
    if (characterData.currentMap !== undefined) {
      updates.push('current_map = ?');
      values.push(characterData.currentMap);
    }
    if (characterData.x !== undefined) {
      updates.push('x_coord = ?');
      values.push(characterData.x);
    }
    if (characterData.y !== undefined) {
      updates.push('y_coord = ?');
      values.push(characterData.y);
    }
  }

  if (saveOptions.saveHealth && characterData.health !== undefined) {
    updates.push('health = ?');
    values.push(characterData.health);
  }

  if (saveOptions.saveMana && characterData.mana !== undefined) {
    updates.push('mana = ?');
    values.push(characterData.mana);
  }

  if (saveOptions.saveExp && characterData.exp !== undefined) {
    updates.push('exp = ?');
    values.push(characterData.exp);
  }

  if (saveOptions.saveLevel && characterData.level !== undefined) {
    updates.push('level = ?');
    values.push(characterData.level);
  }

  if (saveOptions.saveStats) {
    if (characterData.strength !== undefined) {
      updates.push('strength = ?');
      values.push(characterData.strength);
    }
    if (characterData.agility !== undefined) {
      updates.push('agility = ?');
      values.push(characterData.agility);
    }
    if (characterData.intelligence !== undefined) {
      updates.push('intelligence = ?');
      values.push(characterData.intelligence);
    }
    if (characterData.wisdom !== undefined) {
      updates.push('wisdom = ?');
      values.push(characterData.wisdom);
    }
    if (characterData.constitution !== undefined) {
      updates.push('constitution = ?');
      values.push(characterData.constitution);
    }
    if (characterData.charisma !== undefined) {
      updates.push('charisma = ?');
      values.push(characterData.charisma);
    }
  }

  if (saveOptions.updateTimestamp) {
    updates.push('last_saved_at = NOW()');
  }

  // If nothing to update, return early
  if (updates.length === 0) {
    return {
      success: true,
      saved: false,
      reason: 'No fields to update',
      characterId
    };
  }

  // Execute the update
  values.push(characterId);
  await db.query(
    `UPDATE characters SET ${updates.join(', ')} WHERE id = ?`,
    values
  );

  recordSave(characterId);

  const fieldsUpdated = updates.map(u => u.split(' = ')[0].replace('?', '').trim());

  if (config.logSaves) {
    console.log(`[AutoSave] Character ${characterId} - fields updated: ${fieldsUpdated.join(', ')}`);
  }

  return {
    success: true,
    saved: true,
    characterId,
    fieldsUpdated,
    savedAt: new Date()
  };
}

/**
 * Auto-save character on room entry
 * This is the main function to call after a successful movement
 * @param {number} characterId - Character ID
 * @param {Object} moveResult - Result from player position service movement
 * @param {Object} [options] - Additional save options
 * @returns {Promise<Object>} Save result
 */
async function saveOnRoomEntry(characterId, moveResult, options = {}) {
  // Validate inputs
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      saved: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!moveResult || !moveResult.success) {
    return {
      success: false,
      saved: false,
      error: 'Invalid move result - movement must be successful',
      errorCode: 'INVALID_MOVE_RESULT'
    };
  }

  if (!moveResult.newPosition) {
    return {
      success: false,
      saved: false,
      error: 'Move result missing new position',
      errorCode: 'MISSING_POSITION'
    };
  }

  // Build character data from move result
  const characterData = {
    currentMap: moveResult.newPosition.mapId,
    x: moveResult.newPosition.x,
    y: moveResult.newPosition.y
  };

  // Merge with any additional data passed in options
  if (options.characterData) {
    Object.assign(characterData, options.characterData);
  }

  // Save the character
  const saveResult = await saveCharacter(characterId, characterData, options);

  // Add room entry specific info to result
  return {
    ...saveResult,
    roomEntry: true,
    enteredRoom: moveResult.newPosition.locationTitle,
    previousRoom: moveResult.previousPosition ? moveResult.previousPosition.locationTitle : null
  };
}

/**
 * Get the last save time for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Date|null>} Last save timestamp or null
 */
async function getLastSaveTime(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return null;
  }

  const result = await db.queryOne(
    'SELECT last_saved_at FROM characters WHERE id = ?',
    [characterId]
  );

  return result ? result.last_saved_at : null;
}

/**
 * Force save a character (bypasses rate limiting)
 * @param {number} characterId - Character ID
 * @param {Object} [characterData] - Optional character data to save
 * @param {Object} [options] - Save options
 * @returns {Promise<Object>} Save result
 */
async function forceSave(characterId, characterData = null, options = {}) {
  // Temporarily disable rate limiting
  const originalMinInterval = config.minSaveInterval;
  config.minSaveInterval = 0;

  try {
    const result = await saveCharacter(characterId, characterData, options);
    result.forced = true;
    return result;
  } finally {
    config.minSaveInterval = originalMinInterval;
  }
}

/**
 * Save multiple characters at once (batch save)
 * @param {Array<{characterId: number, characterData?: Object, options?: Object}>} saveRequests
 * @returns {Promise<Array<Object>>} Array of save results
 */
async function batchSave(saveRequests) {
  if (!Array.isArray(saveRequests) || saveRequests.length === 0) {
    return [];
  }

  const results = await Promise.all(
    saveRequests.map(async (request) => {
      try {
        return await saveCharacter(
          request.characterId,
          request.characterData || null,
          request.options || {}
        );
      } catch (error) {
        return {
          success: false,
          saved: false,
          characterId: request.characterId,
          error: error.message,
          errorCode: 'SAVE_ERROR'
        };
      }
    })
  );

  return results;
}

/**
 * Get statistics about save operations
 * @returns {Object} Save statistics
 */
function getStats() {
  return {
    enabled: config.enabled,
    minSaveInterval: config.minSaveInterval,
    logSaves: config.logSaves,
    trackedCharacters: lastSaveTimes.size,
    characterSaveTimes: Object.fromEntries(lastSaveTimes)
  };
}

/**
 * Clear the save time cache (for testing)
 */
function clearSaveTimeCache() {
  lastSaveTimes.clear();
}

module.exports = {
  // Configuration
  configure,
  reset,
  getConfig,

  // Core save functions
  saveCharacter,
  saveOnRoomEntry,
  forceSave,
  batchSave,

  // Query functions
  getCharacterData,
  getLastSaveTime,
  canSave,

  // Utility
  getStats,
  clearSaveTimeCache,

  // Constants
  DEFAULT_SAVE_OPTIONS
};
