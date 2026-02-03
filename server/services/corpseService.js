/**
 * Corpse Service
 * Handles corpse creation, looting, decay, and cleanup
 * When a player dies, a corpse is created at the death location
 * Future: other players can loot corpses for items
 */

const db = require('../database');

/**
 * Corpse result codes
 */
const CORPSE_RESULT_CODES = {
  SUCCESS: 'success',
  CORPSE_NOT_FOUND: 'corpse_not_found',
  CORPSE_ALREADY_LOOTED: 'corpse_already_looted',
  CORPSE_EXPIRED: 'corpse_expired',
  CHARACTER_NOT_FOUND: 'character_not_found',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  INVALID_CORPSE_ID: 'invalid_corpse_id',
  INVALID_LOCATION: 'invalid_location',
  DATABASE_ERROR: 'database_error',
  NO_ITEMS: 'no_items'
};

/**
 * Corpse states
 */
const CORPSE_STATES = {
  FRESH: 'fresh',
  LOOTED: 'looted',
  EXPIRED: 'expired'
};

/**
 * Corpse event types
 */
const CORPSE_EVENTS = {
  CORPSE_CREATED: 'corpse_created',
  CORPSE_LOOTED: 'corpse_looted',
  CORPSE_EXPIRED: 'corpse_expired',
  CORPSE_CLEANED_UP: 'corpse_cleaned_up'
};

/**
 * Default configuration
 */
const DEFAULT_CORPSE_CONFIG = {
  decayTimeMinutes: 30,
  maxCorpsesPerLocation: 20,
  maxCorpsesPerCharacter: 5,
  lootingEnabled: false,
  corpseCreationEnabled: true
};

/**
 * Current configuration (mutable for runtime changes)
 */
let corpseConfig = { ...DEFAULT_CORPSE_CONFIG };

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const corpseEventListeners = new Map();

/**
 * In-memory corpse cache for quick lookups
 * @type {Map<number, Object>}
 */
const corpseCache = new Map();

/**
 * Emit a corpse event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitCorpseEvent(event, data) {
  const listeners = corpseEventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[CorpseService] Event listener error:`, error);
    }
  }
}

/**
 * Register a corpse event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function onCorpseEvent(event, callback) {
  if (!corpseEventListeners.has(event)) {
    corpseEventListeners.set(event, []);
  }
  corpseEventListeners.get(event).push(callback);
}

/**
 * Unregister a corpse event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback to remove
 */
function offCorpseEvent(event, callback) {
  const listeners = corpseEventListeners.get(event) || [];
  const index = listeners.indexOf(callback);
  if (index !== -1) {
    listeners.splice(index, 1);
  }
}

/**
 * Create a corpse at the death location
 * @param {number} characterId - Character ID of the dead player
 * @param {Object} options - Corpse creation options
 * @param {Object} options.deathLocation - Location data { locationId, mapId, x, y, title }
 * @param {string} options.cause - Cause of death
 * @param {string} options.killerName - Name of killer (if any)
 * @param {number} options.killerId - ID of killer (if any)
 * @param {Array} options.items - Items snapshot to store in corpse
 * @param {string} options.characterName - Name of the dead character
 * @param {number} options.decayTimeMinutes - Override decay time
 * @returns {Promise<Object>} Corpse creation result
 */
async function createCorpse(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Check if corpse creation is enabled
  if (!corpseConfig.corpseCreationEnabled) {
    return {
      success: false,
      error: 'Corpse creation is disabled',
      errorCode: CORPSE_RESULT_CODES.SUCCESS,
      message: 'Corpse creation is currently disabled'
    };
  }

  // Validate location
  const deathLocation = options.deathLocation;
  if (!deathLocation || !deathLocation.locationId) {
    return {
      success: false,
      error: 'Invalid death location',
      errorCode: CORPSE_RESULT_CODES.INVALID_LOCATION
    };
  }

  // Get character name if not provided
  let characterName = options.characterName;
  if (!characterName) {
    try {
      const character = await db.queryOne(
        'SELECT name FROM characters WHERE id = ?',
        [characterId]
      );
      if (!character) {
        return {
          success: false,
          error: 'Character not found',
          errorCode: CORPSE_RESULT_CODES.CHARACTER_NOT_FOUND
        };
      }
      characterName = character.name;
    } catch (error) {
      return {
        success: false,
        error: 'Failed to retrieve character',
        errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
        details: error.message
      };
    }
  }

  // Calculate expiration time
  const decayMinutes = options.decayTimeMinutes || corpseConfig.decayTimeMinutes;
  const expiresAt = new Date(Date.now() + decayMinutes * 60 * 1000);

  // Prepare items JSON
  const items = options.items || [];
  const itemsJson = JSON.stringify(items);

  // Create corpse record
  const corpseData = {
    characterId,
    characterName,
    locationId: deathLocation.locationId,
    mapId: deathLocation.mapId || 1,
    x: deathLocation.x || 0,
    y: deathLocation.y || 0,
    cause: options.cause || 'unknown',
    killerName: options.killerName || null,
    killerId: options.killerId || null,
    items,
    itemsJson,
    expiresAt,
    createdAt: new Date()
  };

  try {
    const result = await db.query(
      `INSERT INTO corpses (character_id, character_name, location_id, map_id, x_coord, y_coord,
        death_cause, killer_name, killer_id, items_json, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        corpseData.characterId,
        corpseData.characterName,
        corpseData.locationId,
        corpseData.mapId,
        corpseData.x,
        corpseData.y,
        corpseData.cause,
        corpseData.killerName,
        corpseData.killerId,
        corpseData.itemsJson,
        corpseData.expiresAt
      ]
    );

    const corpseId = result.insertId;
    const corpse = {
      id: corpseId,
      ...corpseData,
      isLooted: false,
      lootedByCharacterId: null,
      lootedAt: null,
      state: CORPSE_STATES.FRESH
    };

    // Cache the corpse
    corpseCache.set(corpseId, corpse);

    // Emit event
    emitCorpseEvent(CORPSE_EVENTS.CORPSE_CREATED, {
      corpseId,
      characterId,
      characterName,
      locationId: deathLocation.locationId,
      itemCount: items.length
    });

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpseId,
      corpse: {
        id: corpseId,
        characterId,
        characterName,
        locationId: deathLocation.locationId,
        mapId: corpseData.mapId,
        x: corpseData.x,
        y: corpseData.y,
        cause: corpseData.cause,
        killerName: corpseData.killerName,
        itemCount: items.length,
        expiresAt,
        state: CORPSE_STATES.FRESH
      },
      message: `The corpse of ${characterName} lies here.`
    };
  } catch (error) {
    console.error('[CorpseService] Failed to create corpse:', error);
    return {
      success: false,
      error: 'Failed to create corpse',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get a corpse by ID
 * @param {number} corpseId - Corpse ID
 * @returns {Promise<Object>} Corpse data or error
 */
async function getCorpse(corpseId) {
  if (!corpseId || typeof corpseId !== 'number' || corpseId <= 0) {
    return {
      success: false,
      error: 'Invalid corpse ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_CORPSE_ID
    };
  }

  // Check cache first
  if (corpseCache.has(corpseId)) {
    const cached = corpseCache.get(corpseId);
    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpse: cached
    };
  }

  try {
    const corpse = await db.queryOne(
      `SELECT id, character_id, character_name, location_id, map_id, x_coord, y_coord,
              death_cause, killer_name, killer_id, items_json, is_looted,
              looted_by_character_id, looted_at, expires_at, created_at
       FROM corpses WHERE id = ?`,
      [corpseId]
    );

    if (!corpse) {
      return {
        success: false,
        error: 'Corpse not found',
        errorCode: CORPSE_RESULT_CODES.CORPSE_NOT_FOUND
      };
    }

    const parsed = parseCorpseRow(corpse);
    corpseCache.set(corpseId, parsed);

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpse: parsed
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to retrieve corpse',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get corpses at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} options - Query options
 * @param {boolean} options.includeLooted - Include looted corpses (default: false)
 * @param {boolean} options.includeExpired - Include expired corpses (default: false)
 * @returns {Promise<Object>} List of corpses at location
 */
async function getCorpsesAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number' || locationId <= 0) {
    return {
      success: false,
      error: 'Invalid location ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_LOCATION
    };
  }

  try {
    let query = `SELECT id, character_id, character_name, location_id, map_id, x_coord, y_coord,
                        death_cause, killer_name, killer_id, items_json, is_looted,
                        looted_by_character_id, looted_at, expires_at, created_at
                 FROM corpses WHERE location_id = ?`;
    const params = [locationId];

    if (!options.includeLooted) {
      query += ' AND is_looted = FALSE';
    }

    if (!options.includeExpired) {
      query += ' AND expires_at > NOW()';
    }

    query += ' ORDER BY created_at DESC';

    const rows = await db.query(query, params);
    const corpses = (rows || []).map(parseCorpseRow);

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpses,
      count: corpses.length,
      locationId
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to retrieve corpses',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get corpses for a specific character (their own corpses)
 * @param {number} characterId - Character ID
 * @param {Object} options - Query options
 * @param {number} options.limit - Max number of corpses to return
 * @returns {Promise<Object>} List of character's corpses
 */
async function getCharacterCorpses(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  try {
    const limit = options.limit || corpseConfig.maxCorpsesPerCharacter;
    const rows = await db.query(
      `SELECT id, character_id, character_name, location_id, map_id, x_coord, y_coord,
              death_cause, killer_name, killer_id, items_json, is_looted,
              looted_by_character_id, looted_at, expires_at, created_at
       FROM corpses WHERE character_id = ?
       ORDER BY created_at DESC LIMIT ?`,
      [characterId, limit]
    );

    const corpses = (rows || []).map(parseCorpseRow);

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpses,
      count: corpses.length,
      characterId
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to retrieve character corpses',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Loot a corpse (future feature - currently disabled by default)
 * @param {number} corpseId - Corpse ID to loot
 * @param {number} looterId - Character ID of the looter
 * @returns {Promise<Object>} Loot result
 */
async function lootCorpse(corpseId, looterId) {
  if (!corpseId || typeof corpseId !== 'number' || corpseId <= 0) {
    return {
      success: false,
      error: 'Invalid corpse ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_CORPSE_ID
    };
  }

  if (!looterId || typeof looterId !== 'number' || looterId <= 0) {
    return {
      success: false,
      error: 'Invalid looter character ID',
      errorCode: CORPSE_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Check if looting is enabled
  if (!corpseConfig.lootingEnabled) {
    return {
      success: false,
      error: 'Corpse looting is not yet available',
      errorCode: CORPSE_RESULT_CODES.NO_ITEMS,
      message: 'Corpse looting is a future feature and is currently disabled.'
    };
  }

  // Get the corpse
  const corpseResult = await getCorpse(corpseId);
  if (!corpseResult.success) {
    return corpseResult;
  }

  const corpse = corpseResult.corpse;

  // Check if already looted
  if (corpse.isLooted) {
    return {
      success: false,
      error: 'This corpse has already been looted',
      errorCode: CORPSE_RESULT_CODES.CORPSE_ALREADY_LOOTED
    };
  }

  // Check if expired
  if (new Date(corpse.expiresAt) < new Date()) {
    return {
      success: false,
      error: 'This corpse has decayed',
      errorCode: CORPSE_RESULT_CODES.CORPSE_EXPIRED
    };
  }

  try {
    await db.query(
      `UPDATE corpses SET is_looted = TRUE, looted_by_character_id = ?, looted_at = NOW()
       WHERE id = ? AND is_looted = FALSE`,
      [looterId, corpseId]
    );

    // Update cache
    if (corpseCache.has(corpseId)) {
      const cached = corpseCache.get(corpseId);
      cached.isLooted = true;
      cached.lootedByCharacterId = looterId;
      cached.lootedAt = new Date();
      cached.state = CORPSE_STATES.LOOTED;
    }

    // Emit event
    emitCorpseEvent(CORPSE_EVENTS.CORPSE_LOOTED, {
      corpseId,
      looterId,
      characterId: corpse.characterId,
      characterName: corpse.characterName,
      items: corpse.items
    });

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      corpseId,
      looterId,
      items: corpse.items,
      itemCount: corpse.items.length,
      message: `You loot the corpse of ${corpse.characterName}.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to loot corpse',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Clean up expired corpses from the database
 * @returns {Promise<Object>} Cleanup result
 */
async function cleanupExpiredCorpses() {
  try {
    const result = await db.query(
      `DELETE FROM corpses WHERE expires_at < NOW()`
    );

    const deletedCount = result.affectedRows || 0;

    // Clear expired entries from cache
    for (const [id, corpse] of corpseCache.entries()) {
      if (new Date(corpse.expiresAt) < new Date()) {
        corpseCache.delete(id);
      }
    }

    if (deletedCount > 0) {
      emitCorpseEvent(CORPSE_EVENTS.CORPSE_CLEANED_UP, {
        deletedCount
      });
    }

    return {
      success: true,
      resultCode: CORPSE_RESULT_CODES.SUCCESS,
      deletedCount,
      message: `Cleaned up ${deletedCount} expired corpse${deletedCount !== 1 ? 's' : ''}.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to cleanup corpses',
      errorCode: CORPSE_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get the state of a corpse
 * @param {Object} corpse - Corpse data
 * @returns {string} Corpse state
 */
function getCorpseState(corpse) {
  if (corpse.isLooted) {
    return CORPSE_STATES.LOOTED;
  }
  if (new Date(corpse.expiresAt) < new Date()) {
    return CORPSE_STATES.EXPIRED;
  }
  return CORPSE_STATES.FRESH;
}

/**
 * Parse a database row into a corpse object
 * @param {Object} row - Database row
 * @returns {Object} Parsed corpse
 */
function parseCorpseRow(row) {
  let items = [];
  if (row.items_json) {
    try {
      items = typeof row.items_json === 'string'
        ? JSON.parse(row.items_json)
        : row.items_json;
    } catch (e) {
      items = [];
    }
  }

  const corpse = {
    id: row.id,
    characterId: row.character_id,
    characterName: row.character_name,
    locationId: row.location_id,
    mapId: row.map_id,
    x: row.x_coord,
    y: row.y_coord,
    cause: row.death_cause,
    killerName: row.killer_name,
    killerId: row.killer_id,
    items,
    isLooted: !!row.is_looted,
    lootedByCharacterId: row.looted_by_character_id,
    lootedAt: row.looted_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at
  };

  corpse.state = getCorpseState(corpse);
  return corpse;
}

/**
 * Format a corpse for display in a location
 * @param {Object} corpse - Corpse data
 * @returns {string} Formatted corpse description
 */
function formatCorpse(corpse) {
  if (corpse.isLooted) {
    return `The looted remains of ${corpse.characterName} lie here.`;
  }

  const lines = [];
  lines.push(`The corpse of ${corpse.characterName} lies here.`);

  if (corpse.items && corpse.items.length > 0) {
    lines.push(`  It appears to contain ${corpse.items.length} item${corpse.items.length !== 1 ? 's' : ''}.`);
  }

  if (corpse.cause === 'combat' && corpse.killerName) {
    lines.push(`  Slain by ${corpse.killerName}.`);
  }

  return lines.join('\n');
}

/**
 * Format a compact corpse display (for room listings)
 * @param {Object} corpse - Corpse data
 * @returns {string} Compact display string
 */
function formatCorpseCompact(corpse) {
  const state = corpse.isLooted ? '(looted)' : '';
  return `Corpse of ${corpse.characterName} ${state}`.trim();
}

/**
 * Get corpse statistics
 * @returns {Object} Service statistics
 */
function getCorpseStats() {
  return {
    cachedCorpses: corpseCache.size,
    eventListeners: Array.from(corpseEventListeners.values())
      .reduce((sum, listeners) => sum + listeners.length, 0),
    config: { ...corpseConfig }
  };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...corpseConfig };
}

/**
 * Update configuration
 * @param {Object} newConfig - New config values to merge
 * @returns {Object} Updated config
 */
function updateConfig(newConfig) {
  corpseConfig = { ...corpseConfig, ...newConfig };
  return { ...corpseConfig };
}

/**
 * Reset configuration to defaults
 * @returns {Object} Default config
 */
function resetConfig() {
  corpseConfig = { ...DEFAULT_CORPSE_CONFIG };
  return { ...corpseConfig };
}

/**
 * Toggle looting feature
 * @param {boolean} enabled - Whether looting is enabled
 * @returns {boolean} New looting state
 */
function toggleLooting(enabled) {
  corpseConfig.lootingEnabled = !!enabled;
  return corpseConfig.lootingEnabled;
}

/**
 * Toggle corpse creation
 * @param {boolean} enabled - Whether corpse creation is enabled
 * @returns {boolean} New corpse creation state
 */
function toggleCorpseCreation(enabled) {
  corpseConfig.corpseCreationEnabled = !!enabled;
  return corpseConfig.corpseCreationEnabled;
}

/**
 * Check if looting is enabled
 * @returns {boolean} Whether looting is enabled
 */
function isLootingEnabled() {
  return corpseConfig.lootingEnabled;
}

/**
 * Check if corpse creation is enabled
 * @returns {boolean} Whether corpse creation is enabled
 */
function isCorpseCreationEnabled() {
  return corpseConfig.corpseCreationEnabled;
}

/**
 * Reset all state (for testing)
 */
function reset() {
  corpseCache.clear();
  corpseEventListeners.clear();
  corpseConfig = { ...DEFAULT_CORPSE_CONFIG };
}

module.exports = {
  // Constants
  CORPSE_RESULT_CODES,
  CORPSE_STATES,
  CORPSE_EVENTS,
  DEFAULT_CORPSE_CONFIG,

  // Core functions
  createCorpse,
  getCorpse,
  getCorpsesAtLocation,
  getCharacterCorpses,
  lootCorpse,
  cleanupExpiredCorpses,

  // State helpers
  getCorpseState,

  // Event handling
  onCorpseEvent,
  offCorpseEvent,

  // Formatting
  formatCorpse,
  formatCorpseCompact,

  // Configuration
  getConfig,
  updateConfig,
  resetConfig,
  toggleLooting,
  toggleCorpseCreation,
  isLootingEnabled,
  isCorpseCreationEnabled,

  // Utilities
  getCorpseStats,
  reset
};
