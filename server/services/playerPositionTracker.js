/**
 * Player Position Tracker
 * Tracks online player positions in memory for fast lookups
 * Works with playerSessionManager to track active character positions
 */

const playerSessionManager = require('./playerSessionManager');

/**
 * Position events for logging/callbacks
 */
const POSITION_EVENTS = {
  POSITION_UPDATED: 'position_updated',
  POSITION_CLEARED: 'position_cleared',
  CHARACTER_ENTERED_ROOM: 'character_entered_room',
  CHARACTER_LEFT_ROOM: 'character_left_room'
};

/**
 * In-memory position storage
 * Maps characterId to position data
 * @type {Map<number, Object>}
 */
const positions = new Map();

/**
 * Room occupancy tracking
 * Maps locationId to Set of characterIds
 * @type {Map<number, Set<number>>}
 */
const roomOccupancy = new Map();

/**
 * Configuration
 */
let config = {
  trackRoomOccupancy: true,
  logEvents: false
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the position tracker
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and clear all positions
 */
function reset() {
  positions.clear();
  roomOccupancy.clear();
  eventListeners.clear();
  config = {
    trackRoomOccupancy: true,
    logEvents: false
  };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a position event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logEvents) {
    console.log(`[PositionTracker] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[PositionTracker] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Set a character's position in memory
 * @param {number} characterId - Character ID
 * @param {Object} positionData - Position data
 * @param {number} positionData.mapId - Map ID
 * @param {number} positionData.x - X coordinate
 * @param {number} positionData.y - Y coordinate
 * @param {number} [positionData.locationId] - Location ID (optional, for faster room lookups)
 * @param {string} [positionData.locationTitle] - Location title (optional, for display)
 * @returns {Object} Result with success status
 */
function setPosition(characterId, positionData) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!positionData || typeof positionData !== 'object') {
    return {
      success: false,
      error: 'Invalid position data',
      errorCode: 'INVALID_POSITION'
    };
  }

  if (typeof positionData.mapId !== 'number' ||
      typeof positionData.x !== 'number' ||
      typeof positionData.y !== 'number') {
    return {
      success: false,
      error: 'Position must include mapId, x, and y as numbers',
      errorCode: 'INVALID_COORDINATES'
    };
  }

  const now = Date.now();
  const previousPosition = positions.get(characterId);
  const previousLocationId = previousPosition?.locationId;
  const newLocationId = positionData.locationId;

  // Store the new position
  const position = {
    characterId,
    mapId: positionData.mapId,
    x: positionData.x,
    y: positionData.y,
    locationId: newLocationId || null,
    locationTitle: positionData.locationTitle || null,
    updatedAt: now
  };

  positions.set(characterId, position);

  // Update room occupancy if tracking enabled
  if (config.trackRoomOccupancy && newLocationId) {
    // Remove from old room if different
    if (previousLocationId && previousLocationId !== newLocationId) {
      removeFromRoom(characterId, previousLocationId);
      emitEvent(POSITION_EVENTS.CHARACTER_LEFT_ROOM, {
        characterId,
        locationId: previousLocationId,
        timestamp: now
      });
    }

    // Add to new room
    addToRoom(characterId, newLocationId);

    // Emit entered event if this is a new room
    if (previousLocationId !== newLocationId) {
      emitEvent(POSITION_EVENTS.CHARACTER_ENTERED_ROOM, {
        characterId,
        locationId: newLocationId,
        locationTitle: positionData.locationTitle,
        timestamp: now
      });
    }
  }

  emitEvent(POSITION_EVENTS.POSITION_UPDATED, {
    characterId,
    previousPosition: previousPosition ? {
      mapId: previousPosition.mapId,
      x: previousPosition.x,
      y: previousPosition.y,
      locationId: previousPosition.locationId
    } : null,
    newPosition: {
      mapId: position.mapId,
      x: position.x,
      y: position.y,
      locationId: position.locationId
    },
    timestamp: now
  });

  return {
    success: true,
    characterId,
    position: { ...position }
  };
}

/**
 * Update position from a move result (convenience method)
 * @param {Object} moveResult - Result from playerPositionService.moveCharacter
 * @returns {Object} Result with success status
 */
function updateFromMoveResult(moveResult) {
  if (!moveResult || !moveResult.success) {
    return {
      success: false,
      error: 'Invalid move result',
      errorCode: 'INVALID_MOVE_RESULT'
    };
  }

  const { characterId, newPosition } = moveResult;
  if (!characterId || !newPosition) {
    return {
      success: false,
      error: 'Move result missing required fields',
      errorCode: 'MISSING_FIELDS'
    };
  }

  return setPosition(characterId, {
    mapId: newPosition.mapId,
    x: newPosition.x,
    y: newPosition.y,
    locationId: newPosition.locationId,
    locationTitle: newPosition.locationTitle
  });
}

/**
 * Get a character's position from memory
 * @param {number} characterId - Character ID
 * @returns {Object|null} Position data or null if not tracked
 */
function getPosition(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return null;
  }

  const position = positions.get(characterId);
  if (!position) {
    return null;
  }

  return { ...position };
}

/**
 * Check if a character's position is being tracked
 * @param {number} characterId - Character ID
 * @returns {boolean} True if position is tracked
 */
function hasPosition(characterId) {
  return positions.has(characterId);
}

/**
 * Clear a character's position from memory
 * @param {number} characterId - Character ID
 * @returns {boolean} True if position was cleared
 */
function clearPosition(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return false;
  }

  const position = positions.get(characterId);
  if (!position) {
    return false;
  }

  const now = Date.now();

  // Remove from room occupancy
  if (config.trackRoomOccupancy && position.locationId) {
    removeFromRoom(characterId, position.locationId);
    emitEvent(POSITION_EVENTS.CHARACTER_LEFT_ROOM, {
      characterId,
      locationId: position.locationId,
      timestamp: now
    });
  }

  positions.delete(characterId);

  emitEvent(POSITION_EVENTS.POSITION_CLEARED, {
    characterId,
    lastPosition: {
      mapId: position.mapId,
      x: position.x,
      y: position.y,
      locationId: position.locationId
    },
    timestamp: now
  });

  return true;
}

/**
 * Add a character to a room's occupancy set
 * @param {number} characterId - Character ID
 * @param {number} locationId - Location ID
 */
function addToRoom(characterId, locationId) {
  if (!roomOccupancy.has(locationId)) {
    roomOccupancy.set(locationId, new Set());
  }
  roomOccupancy.get(locationId).add(characterId);
}

/**
 * Remove a character from a room's occupancy set
 * @param {number} characterId - Character ID
 * @param {number} locationId - Location ID
 */
function removeFromRoom(characterId, locationId) {
  const room = roomOccupancy.get(locationId);
  if (room) {
    room.delete(characterId);
    if (room.size === 0) {
      roomOccupancy.delete(locationId);
    }
  }
}

/**
 * Get all characters at a specific location (from memory)
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude
 * @returns {Array<number>} Array of character IDs at the location
 */
function getCharactersAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const room = roomOccupancy.get(locationId);
  if (!room) {
    return [];
  }

  const characterIds = Array.from(room);

  if (options.excludeCharacterId) {
    return characterIds.filter(id => id !== options.excludeCharacterId);
  }

  return characterIds;
}

/**
 * Get positions for all characters at a location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude
 * @returns {Array<Object>} Array of position data for characters at the location
 */
function getPositionsAtLocation(locationId, options = {}) {
  const characterIds = getCharactersAtLocation(locationId, options);
  return characterIds
    .map(id => getPosition(id))
    .filter(pos => pos !== null);
}

/**
 * Get count of characters at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude
 * @returns {number} Number of characters at the location
 */
function getCharacterCountAtLocation(locationId, options = {}) {
  return getCharactersAtLocation(locationId, options).length;
}

/**
 * Check if a character is at a specific location
 * @param {number} characterId - Character ID
 * @param {number} locationId - Location ID
 * @returns {boolean} True if character is at the location
 */
function isCharacterAtLocation(characterId, locationId) {
  const position = positions.get(characterId);
  return position?.locationId === locationId;
}

/**
 * Get all tracked positions
 * @returns {Array<Object>} Array of all position data
 */
function getAllPositions() {
  return Array.from(positions.values()).map(pos => ({ ...pos }));
}

/**
 * Get count of tracked positions
 * @returns {number} Number of tracked positions
 */
function getTrackedCount() {
  return positions.size;
}

/**
 * Get all occupied room IDs
 * @returns {Array<number>} Array of location IDs with at least one character
 */
function getOccupiedRooms() {
  return Array.from(roomOccupancy.keys());
}

/**
 * Get room occupancy statistics
 * @returns {Object} Occupancy stats by location
 */
function getRoomOccupancyStats() {
  const stats = {};
  for (const [locationId, characters] of roomOccupancy) {
    stats[locationId] = characters.size;
  }
  return stats;
}

/**
 * Sync position from database (load initial position when character comes online)
 * @param {number} characterId - Character ID
 * @param {Object} dbPosition - Position data from database
 * @param {number} dbPosition.mapId - Map ID from DB (current_map)
 * @param {number} dbPosition.x - X coordinate from DB (x_coord)
 * @param {number} dbPosition.y - Y coordinate from DB (y_coord)
 * @param {number} [dbPosition.locationId] - Location ID if known
 * @param {string} [dbPosition.locationTitle] - Location title if known
 * @returns {Object} Result with success status
 */
function syncFromDatabase(characterId, dbPosition) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!dbPosition || typeof dbPosition !== 'object') {
    return {
      success: false,
      error: 'Invalid database position',
      errorCode: 'INVALID_DB_POSITION'
    };
  }

  return setPosition(characterId, {
    mapId: dbPosition.mapId,
    x: dbPosition.x,
    y: dbPosition.y,
    locationId: dbPosition.locationId || null,
    locationTitle: dbPosition.locationTitle || null
  });
}

/**
 * Get position tracker statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    trackedPositions: positions.size,
    occupiedRooms: roomOccupancy.size,
    roomOccupancy: getRoomOccupancyStats(),
    config: { ...config }
  };
}

/**
 * Initialize session manager integration
 * Sets up listeners to clear positions when sessions end
 */
function initSessionIntegration() {
  // Clear position when character is deselected
  playerSessionManager.on(playerSessionManager.SESSION_EVENTS.CHARACTER_DESELECTED, (data) => {
    if (data.characterId) {
      clearPosition(data.characterId);
    }
  });

  // Clear position when session ends
  playerSessionManager.on(playerSessionManager.SESSION_EVENTS.SESSION_ENDED, (data) => {
    if (data.characterId) {
      clearPosition(data.characterId);
    }
  });
}

module.exports = {
  // Constants
  POSITION_EVENTS,

  // Configuration
  configure,
  reset,
  getConfig,

  // Position management
  setPosition,
  updateFromMoveResult,
  getPosition,
  hasPosition,
  clearPosition,
  syncFromDatabase,

  // Room occupancy queries
  getCharactersAtLocation,
  getPositionsAtLocation,
  getCharacterCountAtLocation,
  isCharacterAtLocation,
  getOccupiedRooms,
  getRoomOccupancyStats,

  // Bulk queries
  getAllPositions,
  getTrackedCount,

  // Events
  on,
  off,

  // Statistics
  getStats,

  // Integration
  initSessionIntegration
};
