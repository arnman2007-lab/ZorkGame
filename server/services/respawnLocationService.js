/**
 * Respawn Location Service
 * Finds appropriate respawn locations for dead characters
 * Supports assigned inns and nearest town/safe zone fallback
 */

const db = require('../database');
const locationService = require('./locationService');
const deathHandlerService = require('./deathHandlerService');

/**
 * Respawn location result codes
 */
const RESPAWN_RESULT_CODES = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  CHARACTER_NOT_DEAD: 'character_not_dead',
  NO_SAFE_ZONE_FOUND: 'no_safe_zone_found',
  NO_LOCATION_FOUND: 'no_location_found',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  DATABASE_ERROR: 'database_error'
};

/**
 * Respawn location types
 */
const RESPAWN_TYPES = {
  ASSIGNED_INN: 'assigned_inn',
  NEAREST_SAFE_ZONE: 'nearest_safe_zone',
  DEFAULT_SPAWN: 'default_spawn',
  FALLBACK: 'fallback'
};

/**
 * Default spawn configuration
 * Used when no other respawn location can be found
 */
const DEFAULT_SPAWN_CONFIG = {
  mapId: 1,       // Main island map
  x: 0,           // Starting coordinates
  y: 0,
  title: 'Starting Area'
};

/**
 * Get character data from database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacter(characterId) {
  return await db.queryOne(
    `SELECT id, user_id, name, race, class, level, exp, health, mana,
            current_map, x_coord, y_coord
     FROM characters WHERE id = ?`,
    [characterId]
  );
}

/**
 * Get character's assigned inn location (if any)
 * Currently returns null as the inn assignment system is not yet implemented
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Assigned inn location or null
 */
async function getAssignedInn(characterId) {
  // Check if character_inns table exists (future feature)
  // For now, return null as inn assignment system is not implemented
  try {
    const assignment = await db.queryOne(
      `SELECT ci.location_id, l.title, l.map_id, l.x_coord, l.y_coord, l.is_safe_zone
       FROM character_inns ci
       JOIN locations l ON ci.location_id = l.id
       WHERE ci.character_id = ? AND ci.is_active = TRUE
       ORDER BY ci.assigned_at DESC
       LIMIT 1`,
      [characterId]
    );

    if (!assignment) {
      return null;
    }

    return {
      locationId: assignment.location_id,
      title: assignment.title,
      mapId: assignment.map_id,
      x: assignment.x_coord,
      y: assignment.y_coord,
      isSafeZone: Boolean(assignment.is_safe_zone)
    };
  } catch (error) {
    // Table doesn't exist yet - this is expected until inn system is implemented
    return null;
  }
}

/**
 * Find the nearest safe zone to a character's death location
 * @param {number} characterId - Character ID
 * @param {Object} deathData - Death data from death handler (optional)
 * @returns {Promise<Object|null>} Nearest safe zone location or null
 */
async function findNearestSafeZone(characterId, deathData = null) {
  // Get death location from death data or character's last known position
  let mapId, x, y;

  if (deathData && deathData.deathLocation) {
    mapId = deathData.deathLocation.mapId;
    x = deathData.deathLocation.x;
    y = deathData.deathLocation.y;
  } else {
    // Fall back to character's current position
    const character = await getCharacter(characterId);
    if (!character) {
      return null;
    }
    mapId = character.current_map;
    x = character.x_coord;
    y = character.y_coord;
  }

  if (!mapId) {
    return null;
  }

  // Use location service to find nearest safe zone
  const safeZone = await locationService.findNearestSafeZone(mapId, x, y);

  if (!safeZone) {
    // Try to find any safe zone on any map
    const anySafeZone = await findAnySafeZone();
    return anySafeZone;
  }

  return safeZone;
}

/**
 * Find any safe zone when none exists on the current map
 * @returns {Promise<Object|null>} A safe zone location or null
 */
async function findAnySafeZone() {
  const safeZone = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations
     WHERE is_safe_zone = TRUE
     ORDER BY map_id ASC, id ASC
     LIMIT 1`
  );

  if (!safeZone) {
    return null;
  }

  return locationService.parseLocationData(safeZone);
}

/**
 * Get the default spawn location
 * Used as last resort when no other respawn location is available
 * @returns {Promise<Object|null>} Default spawn location or null
 */
async function getDefaultSpawnLocation() {
  // Try to find a location at default spawn coordinates
  const location = await locationService.getLocationByCoords(
    DEFAULT_SPAWN_CONFIG.mapId,
    DEFAULT_SPAWN_CONFIG.x,
    DEFAULT_SPAWN_CONFIG.y
  );

  if (location) {
    return location;
  }

  // If no location exists at default coordinates, find first location on map 1
  const firstLocation = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations
     WHERE map_id = ?
     ORDER BY id ASC
     LIMIT 1`,
    [DEFAULT_SPAWN_CONFIG.mapId]
  );

  if (firstLocation) {
    return locationService.parseLocationData(firstLocation);
  }

  // Last resort: return any location
  const anyLocation = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations
     ORDER BY id ASC
     LIMIT 1`
  );

  if (anyLocation) {
    return locationService.parseLocationData(anyLocation);
  }

  return null;
}

/**
 * Find respawn location for a character
 * Main entry point - tries assigned inn first, then nearest safe zone, then default spawn
 * @param {number} characterId - Character ID
 * @param {Object} options - Options
 * @param {boolean} options.requireDead - Only find for dead characters (default: true)
 * @returns {Promise<Object>} Result with respawn location info
 */
async function findRespawnLocation(characterId, options = {}) {
  const requireDead = options.requireDead !== false;

  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Get character data
  const character = await getCharacter(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Check if character is dead (if required)
  if (requireDead) {
    const isDead = deathHandlerService.isCharacterDead(characterId);
    if (!isDead) {
      return {
        success: false,
        error: 'Character is not dead',
        errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD
      };
    }
  }

  // Get death data for location context
  const deathData = deathHandlerService.getDeathData(characterId);

  // Priority 1: Check for assigned inn
  const assignedInn = await getAssignedInn(characterId);
  if (assignedInn) {
    return {
      success: true,
      resultCode: RESPAWN_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      respawnType: RESPAWN_TYPES.ASSIGNED_INN,
      location: assignedInn,
      message: `Respawning at your assigned inn: ${assignedInn.title}`
    };
  }

  // Priority 2: Find nearest safe zone to death location
  const nearestSafeZone = await findNearestSafeZone(characterId, deathData);
  if (nearestSafeZone) {
    return {
      success: true,
      resultCode: RESPAWN_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      respawnType: RESPAWN_TYPES.NEAREST_SAFE_ZONE,
      location: nearestSafeZone,
      distance: nearestSafeZone.distance || null,
      message: `Respawning at nearest safe zone: ${nearestSafeZone.title}`
    };
  }

  // Priority 3: Default spawn location
  const defaultSpawn = await getDefaultSpawnLocation();
  if (defaultSpawn) {
    return {
      success: true,
      resultCode: RESPAWN_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      respawnType: RESPAWN_TYPES.DEFAULT_SPAWN,
      location: defaultSpawn,
      message: `Respawning at default location: ${defaultSpawn.title}`
    };
  }

  // No location found
  return {
    success: false,
    error: 'No respawn location could be found',
    errorCode: RESPAWN_RESULT_CODES.NO_LOCATION_FOUND
  };
}

/**
 * Find respawn location for any map (not character-specific)
 * Useful for finding spawn points for new characters or admin teleport
 * @param {number} mapId - Map ID to find respawn on
 * @returns {Promise<Object|null>} Safe zone location or null
 */
async function findRespawnOnMap(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  // First try to find a safe zone on the map
  const safeZone = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations
     WHERE map_id = ? AND is_safe_zone = TRUE
     ORDER BY id ASC
     LIMIT 1`,
    [mapId]
  );

  if (safeZone) {
    return locationService.parseLocationData(safeZone);
  }

  // Fall back to first location on map
  const firstLocation = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations
     WHERE map_id = ?
     ORDER BY id ASC
     LIMIT 1`,
    [mapId]
  );

  if (firstLocation) {
    return locationService.parseLocationData(firstLocation);
  }

  return null;
}

/**
 * Get all safe zones for a specific map
 * @param {number} mapId - Map ID
 * @returns {Promise<Array>} Array of safe zone locations
 */
async function getSafeZonesOnMap(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return [];
  }

  return locationService.getLocationsByMapId(mapId, { safeZonesOnly: true });
}

/**
 * Get statistics about respawn locations
 * @returns {Promise<Object>} Statistics object
 */
async function getRespawnStats() {
  try {
    const totalSafeZones = await db.queryOne(
      `SELECT COUNT(*) as count FROM locations WHERE is_safe_zone = TRUE`
    );

    const safeZonesByMap = await db.query(
      `SELECT map_id, COUNT(*) as count
       FROM locations
       WHERE is_safe_zone = TRUE
       GROUP BY map_id`
    );

    const totalMaps = await db.queryOne(
      `SELECT COUNT(*) as count FROM maps`
    );

    return {
      totalSafeZones: totalSafeZones ? totalSafeZones.count : 0,
      safeZonesByMap: safeZonesByMap.map(row => ({
        mapId: row.map_id,
        count: row.count
      })),
      totalMaps: totalMaps ? totalMaps.count : 0,
      defaultSpawnConfig: DEFAULT_SPAWN_CONFIG
    };
  } catch (error) {
    return {
      totalSafeZones: 0,
      safeZonesByMap: [],
      totalMaps: 0,
      defaultSpawnConfig: DEFAULT_SPAWN_CONFIG,
      error: 'Failed to retrieve statistics'
    };
  }
}

/**
 * Format respawn location for display
 * @param {Object} result - Result from findRespawnLocation
 * @returns {string} Formatted respawn location message
 */
function formatRespawnLocation(result) {
  if (!result || !result.success) {
    return 'No respawn location available.';
  }

  const location = result.location;
  const lines = [];

  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║          RESPAWN LOCATION              ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  ${location.title.substring(0, 36).padEnd(36)} ║`);

  if (result.respawnType === RESPAWN_TYPES.ASSIGNED_INN) {
    lines.push(`║  Type: Assigned Inn                    ║`);
  } else if (result.respawnType === RESPAWN_TYPES.NEAREST_SAFE_ZONE) {
    lines.push(`║  Type: Nearest Safe Zone               ║`);
    if (result.distance !== null && result.distance !== undefined) {
      lines.push(`║  Distance: ${String(result.distance).padEnd(26)} ║`);
    }
  } else if (result.respawnType === RESPAWN_TYPES.DEFAULT_SPAWN) {
    lines.push(`║  Type: Default Spawn                   ║`);
  }

  lines.push(`║  Coordinates: (${location.x}, ${location.y})`.padEnd(41) + `║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Format compact respawn location message
 * @param {Object} result - Result from findRespawnLocation
 * @returns {string} Compact formatted message
 */
function formatRespawnLocationCompact(result) {
  if (!result || !result.success) {
    return 'No respawn location available.';
  }

  const location = result.location;
  let message = `You will respawn at ${location.title}`;

  if (result.respawnType === RESPAWN_TYPES.ASSIGNED_INN) {
    message += ' (your assigned inn)';
  } else if (result.distance !== null && result.distance !== undefined) {
    message += ` (${result.distance} tiles away)`;
  }

  return message + '.';
}

/**
 * Reset service state (for testing)
 */
function reset() {
  // Nothing to reset currently - service is stateless
}

module.exports = {
  // Constants
  RESPAWN_RESULT_CODES,
  RESPAWN_TYPES,
  DEFAULT_SPAWN_CONFIG,

  // Core functions
  findRespawnLocation,
  findNearestSafeZone,
  getAssignedInn,
  getDefaultSpawnLocation,

  // Helper functions
  findRespawnOnMap,
  getSafeZonesOnMap,
  findAnySafeZone,

  // Statistics
  getRespawnStats,

  // Formatting
  formatRespawnLocation,
  formatRespawnLocationCompact,

  // Utilities
  reset
};
