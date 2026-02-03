/**
 * Respawn Service
 * Handles player respawn after death
 * Includes position restoration, health reset, and notifications
 */

const db = require('../database');
const deathHandlerService = require('./deathHandlerService');
const respawnLocationService = require('./respawnLocationService');
const playerPositionService = require('./playerPositionService');
const movementBroadcastService = require('./movementBroadcastService');

/**
 * Respawn result codes
 */
const RESPAWN_RESULT_CODES = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  CHARACTER_NOT_DEAD: 'character_not_dead',
  NO_RESPAWN_LOCATION: 'no_respawn_location',
  POSITION_UPDATE_FAILED: 'position_update_failed',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  NOT_AUTHORIZED: 'not_authorized',
  DATABASE_ERROR: 'database_error'
};

/**
 * Respawn event types for notifications
 */
const RESPAWN_EVENTS = {
  PLAYER_RESPAWNED: 'player_respawned',
  PLAYER_APPEARED: 'player_appeared'
};

/**
 * Respawn notification types for WebSocket
 */
const RESPAWN_MESSAGE_TYPES = {
  RESPAWN_COMPLETE: 'respawn_complete',
  PLAYER_RESPAWNED_NEARBY: 'player_respawned_nearby'
};

/**
 * Default health percentage to restore on respawn (50%)
 */
const DEFAULT_RESPAWN_HEALTH_PERCENT = 50;

/**
 * Default mana percentage to restore on respawn (25%)
 */
const DEFAULT_RESPAWN_MANA_PERCENT = 25;

/**
 * Get character data including max stats for restoration
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacterWithStats(characterId) {
  const character = await db.queryOne(
    `SELECT c.id, c.user_id, c.name, c.race, c.class, c.level, c.exp,
            c.health, c.mana, c.current_map, c.x_coord, c.y_coord,
            cl.starting_stats_json, r.stat_bonuses_json
     FROM characters c
     LEFT JOIN classes cl ON c.class = cl.name
     LEFT JOIN races r ON c.race = r.name
     WHERE c.id = ?`,
    [characterId]
  );

  if (!character) {
    return null;
  }

  // Parse starting stats from class
  let startingStats = {};
  try {
    startingStats = typeof character.starting_stats_json === 'string'
      ? JSON.parse(character.starting_stats_json)
      : character.starting_stats_json || {};
  } catch (e) {
    startingStats = {};
  }

  // Parse race bonuses
  let raceBonuses = {};
  try {
    raceBonuses = typeof character.stat_bonuses_json === 'string'
      ? JSON.parse(character.stat_bonuses_json)
      : character.stat_bonuses_json || {};
  } catch (e) {
    raceBonuses = {};
  }

  // Calculate max health and mana
  const maxHealth = (startingStats.health || 100) + (raceBonuses.health || 0);
  const maxMana = (startingStats.mana || 50) + (raceBonuses.mana || 0);

  return {
    id: character.id,
    userId: character.user_id,
    name: character.name,
    race: character.race,
    class: character.class,
    level: character.level,
    exp: character.exp,
    health: character.health,
    mana: character.mana,
    maxHealth,
    maxMana,
    currentMap: character.current_map,
    x: character.x_coord,
    y: character.y_coord
  };
}

/**
 * Calculate respawn health and mana values
 * @param {Object} character - Character with max stats
 * @param {Object} options - Respawn options
 * @param {number} options.healthPercent - Percentage of max health to restore
 * @param {number} options.manaPercent - Percentage of max mana to restore
 * @returns {Object} Health and mana values
 */
function calculateRespawnStats(character, options = {}) {
  const healthPercent = options.healthPercent ?? DEFAULT_RESPAWN_HEALTH_PERCENT;
  const manaPercent = options.manaPercent ?? DEFAULT_RESPAWN_MANA_PERCENT;

  const health = Math.max(1, Math.floor(character.maxHealth * (healthPercent / 100)));
  const mana = Math.floor(character.maxMana * (manaPercent / 100));

  return {
    health,
    mana,
    maxHealth: character.maxHealth,
    maxMana: character.maxMana,
    healthPercent,
    manaPercent
  };
}

/**
 * Update character health and mana in database
 * @param {number} characterId - Character ID
 * @param {number} health - New health value
 * @param {number} mana - New mana value
 * @returns {Promise<Object>} Update result
 */
async function updateCharacterVitals(characterId, health, mana) {
  try {
    await db.query(
      `UPDATE characters SET health = ?, mana = ? WHERE id = ?`,
      [health, mana, characterId]
    );
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Update character position in database
 * @param {number} characterId - Character ID
 * @param {Object} location - Respawn location
 * @returns {Promise<Object>} Update result
 */
async function updateCharacterPosition(characterId, location) {
  try {
    await db.query(
      `UPDATE characters SET current_map = ?, x_coord = ?, y_coord = ? WHERE id = ?`,
      [location.mapId, location.x, location.y, characterId]
    );
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Create a respawn notification message for the player
 * @param {Object} respawnResult - Respawn result data
 * @returns {Object} Formatted notification message
 */
function createRespawnNotification(respawnResult) {
  const lines = [];
  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║            YOU HAVE RESPAWNED          ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Location: ${respawnResult.location.title.substring(0, 26).padEnd(26)} ║`);
  lines.push(`║  Health: ${String(respawnResult.health).padEnd(6)} / ${String(respawnResult.maxHealth).padEnd(17)} ║`);
  lines.push(`║  Mana: ${String(respawnResult.mana).padEnd(8)} / ${String(respawnResult.maxMana).padEnd(17)} ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  You feel weakened but alive.          ║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return {
    type: RESPAWN_MESSAGE_TYPES.RESPAWN_COMPLETE,
    characterId: respawnResult.characterId,
    characterName: respawnResult.characterName,
    location: respawnResult.location,
    health: respawnResult.health,
    maxHealth: respawnResult.maxHealth,
    mana: respawnResult.mana,
    maxMana: respawnResult.maxMana,
    displayText: lines.join('\n'),
    timestamp: Date.now()
  };
}

/**
 * Create a notification for nearby players when someone respawns
 * @param {Object} respawnResult - Respawn result data
 * @returns {Object} Formatted notification message
 */
function createNearbyRespawnNotification(respawnResult) {
  return {
    type: RESPAWN_MESSAGE_TYPES.PLAYER_RESPAWNED_NEARBY,
    characterId: respawnResult.characterId,
    characterName: respawnResult.characterName,
    displayText: `${respawnResult.characterName} has returned from the dead.`,
    timestamp: Date.now()
  };
}

/**
 * Broadcast respawn to nearby players
 * @param {Object} respawnResult - Respawn result
 * @param {number} locationId - Respawn location ID
 */
function broadcastRespawnToNearby(respawnResult, locationId) {
  if (!locationId) {
    return;
  }

  const notification = createNearbyRespawnNotification(respawnResult);
  const playerClientId = movementBroadcastService.getClientIdForCharacter(respawnResult.characterId);

  // Broadcast to all players at the respawn location except the respawning player
  movementBroadcastService.broadcastToLocation(locationId, notification, playerClientId);

  // Update the respawning character's tracked location
  if (playerClientId) {
    movementBroadcastService.updateCharacterLocation(respawnResult.characterId, locationId);
  }
}

/**
 * Send respawn notification to the respawned player
 * @param {Object} respawnResult - Respawn result
 */
function sendRespawnNotificationToPlayer(respawnResult) {
  const clientId = movementBroadcastService.getClientIdForCharacter(respawnResult.characterId);
  if (!clientId) {
    return { sent: false, reason: 'Player not connected' };
  }

  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    return { sent: false, reason: 'WebSocket server not available' };
  }

  const notification = createRespawnNotification(respawnResult);
  wss.sendToClient(clientId, notification);

  return { sent: true };
}

/**
 * Respawn a dead character
 * Main entry point for the respawn process
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID (for authorization check)
 * @param {Object} options - Respawn options
 * @param {number} options.healthPercent - Percentage of max health to restore (default: 50)
 * @param {number} options.manaPercent - Percentage of max mana to restore (default: 25)
 * @param {boolean} options.skipNotification - Skip sending notifications (default: false)
 * @returns {Promise<Object>} Respawn result
 */
async function respawnCharacter(characterId, userId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Get character data
  const character = await getCharacterWithStats(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Check authorization
  if (userId && character.userId !== userId) {
    return {
      success: false,
      error: 'Not authorized to respawn this character',
      errorCode: RESPAWN_RESULT_CODES.NOT_AUTHORIZED
    };
  }

  // Check if character is dead
  const isDead = deathHandlerService.isCharacterDead(characterId);
  if (!isDead) {
    return {
      success: false,
      error: 'Character is not dead',
      errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD
    };
  }

  // Get death data for context
  const deathData = deathHandlerService.getDeathData(characterId);

  // Find respawn location
  const locationResult = await respawnLocationService.findRespawnLocation(characterId);
  if (!locationResult.success) {
    return {
      success: false,
      error: locationResult.error || 'Could not find a respawn location',
      errorCode: RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION
    };
  }

  // Calculate respawn stats
  const respawnStats = calculateRespawnStats(character, options);

  // Update character vitals
  const vitalsResult = await updateCharacterVitals(
    characterId,
    respawnStats.health,
    respawnStats.mana
  );

  if (!vitalsResult.success) {
    return {
      success: false,
      error: 'Failed to restore character vitals',
      errorCode: RESPAWN_RESULT_CODES.DATABASE_ERROR,
      details: vitalsResult.error
    };
  }

  // Update character position
  const positionResult = await updateCharacterPosition(characterId, locationResult.location);
  if (!positionResult.success) {
    return {
      success: false,
      error: 'Failed to update character position',
      errorCode: RESPAWN_RESULT_CODES.POSITION_UPDATE_FAILED,
      details: positionResult.error
    };
  }

  // Clear death state
  const clearResult = deathHandlerService.clearDeathState(characterId);

  // Build respawn result
  const respawnResult = {
    success: true,
    resultCode: RESPAWN_RESULT_CODES.SUCCESS,
    characterId,
    characterName: character.name,
    level: character.level,
    location: {
      id: locationResult.location.id,
      mapId: locationResult.location.mapId,
      x: locationResult.location.x,
      y: locationResult.location.y,
      title: locationResult.location.title,
      isSafeZone: locationResult.location.isSafeZone
    },
    respawnType: locationResult.respawnType,
    health: respawnStats.health,
    maxHealth: respawnStats.maxHealth,
    mana: respawnStats.mana,
    maxMana: respawnStats.maxMana,
    healthPercent: respawnStats.healthPercent,
    manaPercent: respawnStats.manaPercent,
    deathData: deathData ? {
      cause: deathData.cause,
      killerName: deathData.killerName,
      deathTime: deathData.deathTime,
      timeDeadMs: Date.now() - deathData.deathTime
    } : null,
    wasInDeadState: clearResult.wasInDeadState,
    message: `${character.name} has respawned at ${locationResult.location.title}.`
  };

  // Send notifications unless skipped
  if (!options.skipNotification) {
    // Send notification to the respawned player
    const playerNotification = sendRespawnNotificationToPlayer(respawnResult);
    respawnResult.playerNotificationSent = playerNotification.sent;

    // Broadcast to nearby players
    broadcastRespawnToNearby(respawnResult, locationResult.location.id);
    respawnResult.nearbyNotificationBroadcasted = true;
  }

  return respawnResult;
}

/**
 * Get respawn preview for a dead character (without actually respawning)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Preview of respawn result
 */
async function getRespawnPreview(characterId) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Get character data
  const character = await getCharacterWithStats(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Check if character is dead
  const isDead = deathHandlerService.isCharacterDead(characterId);
  if (!isDead) {
    return {
      success: false,
      error: 'Character is not dead',
      errorCode: RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD
    };
  }

  // Find respawn location
  const locationResult = await respawnLocationService.findRespawnLocation(characterId);
  if (!locationResult.success) {
    return {
      success: false,
      error: locationResult.error || 'Could not find a respawn location',
      errorCode: RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION
    };
  }

  // Calculate respawn stats
  const respawnStats = calculateRespawnStats(character);

  // Get death data
  const deathData = deathHandlerService.getDeathData(characterId);

  return {
    success: true,
    preview: true,
    characterId,
    characterName: character.name,
    location: locationResult.location,
    respawnType: locationResult.respawnType,
    health: respawnStats.health,
    maxHealth: respawnStats.maxHealth,
    mana: respawnStats.mana,
    maxMana: respawnStats.maxMana,
    deathData: deathData ? {
      cause: deathData.cause,
      killerName: deathData.killerName,
      deathTime: deathData.deathTime,
      timeDeadMs: Date.now() - deathData.deathTime
    } : null,
    message: respawnLocationService.formatRespawnLocationCompact(locationResult)
  };
}

/**
 * Format respawn result for display
 * @param {Object} result - Respawn result
 * @returns {string} Formatted respawn message
 */
function formatRespawnResult(result) {
  if (!result || !result.success) {
    return `Respawn failed: ${result?.error || 'Unknown error'}`;
  }

  const lines = [];
  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║            RESPAWN COMPLETE            ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  ${result.characterName.substring(0, 36).padEnd(36)} ║`);
  lines.push(`║  Level ${result.level}`.padEnd(41) + `║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Location: ${result.location.title.substring(0, 26).padEnd(26)} ║`);
  lines.push(`║  Type: ${result.respawnType.substring(0, 30).padEnd(30)} ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Health: ${result.health} / ${result.maxHealth}`.padEnd(41) + `║`);
  lines.push(`║  Mana: ${result.mana} / ${result.maxMana}`.padEnd(41) + `║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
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
  RESPAWN_EVENTS,
  RESPAWN_MESSAGE_TYPES,
  DEFAULT_RESPAWN_HEALTH_PERCENT,
  DEFAULT_RESPAWN_MANA_PERCENT,

  // Core functions
  respawnCharacter,
  getRespawnPreview,

  // Helpers
  calculateRespawnStats,
  getCharacterWithStats,

  // Notifications
  createRespawnNotification,
  createNearbyRespawnNotification,
  sendRespawnNotificationToPlayer,
  broadcastRespawnToNearby,

  // Formatting
  formatRespawnResult,

  // Utilities
  reset
};
