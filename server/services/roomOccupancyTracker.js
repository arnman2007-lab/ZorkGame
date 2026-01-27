/**
 * Room Occupancy Tracker
 * Tracks who's in each location (players, NPCs) for real-time game state
 * Provides a focused interface for room occupancy queries
 */

const playerPositionTracker = require('./playerPositionTracker');
const playerSessionManager = require('./playerSessionManager');

/**
 * Room occupancy events
 */
const OCCUPANCY_EVENTS = {
  PLAYER_ENTERED: 'player_entered',
  PLAYER_LEFT: 'player_left',
  ROOM_BECAME_OCCUPIED: 'room_became_occupied',
  ROOM_BECAME_EMPTY: 'room_became_empty',
  OCCUPANCY_CHANGED: 'occupancy_changed'
};

/**
 * Entity types in rooms
 */
const ENTITY_TYPES = {
  PLAYER: 'player',
  NPC: 'npc'
};

/**
 * In-memory NPC tracking per location
 * Maps locationId to array of NPC info objects
 * @type {Map<number, Array<Object>>}
 */
const npcOccupancy = new Map();

/**
 * Configuration
 */
let config = {
  trackPlayers: true,
  trackNpcs: true,
  logEvents: false,
  includeOfflinePlayers: false
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the room occupancy tracker
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and clear all NPC data
 */
function reset() {
  npcOccupancy.clear();
  eventListeners.clear();
  config = {
    trackPlayers: true,
    trackNpcs: true,
    logEvents: false,
    includeOfflinePlayers: false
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
 * Emit an occupancy event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logEvents) {
    console.log(`[RoomOccupancy] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[RoomOccupancy] Event listener error:`, error);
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
 * Get all players at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude from results
 * @param {boolean} [options.includeDetails] - Include detailed player info (name, level, etc.)
 * @returns {Array<Object>} Array of player info objects
 */
function getPlayersAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  if (!config.trackPlayers) {
    return [];
  }

  const characterIds = playerPositionTracker.getCharactersAtLocation(locationId, {
    excludeCharacterId: options.excludeCharacterId
  });

  if (!options.includeDetails) {
    return characterIds.map(id => ({ characterId: id, type: ENTITY_TYPES.PLAYER }));
  }

  // Include detailed player info from session manager
  const players = [];
  for (const characterId of characterIds) {
    const session = playerSessionManager.getSessionByCharacter(characterId);
    const position = playerPositionTracker.getPosition(characterId);

    players.push({
      characterId,
      characterName: session?.characterName || null,
      userId: session?.userId || null,
      username: session?.username || null,
      state: session?.state || null,
      position: position ? {
        mapId: position.mapId,
        x: position.x,
        y: position.y,
        locationId: position.locationId
      } : null,
      type: ENTITY_TYPES.PLAYER
    });
  }

  return players;
}

/**
 * Get player count at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude from count
 * @returns {number} Number of players at the location
 */
function getPlayerCountAtLocation(locationId, options = {}) {
  return getPlayersAtLocation(locationId, options).length;
}

/**
 * Check if a specific player is at a location
 * @param {number} characterId - Character ID
 * @param {number} locationId - Location ID
 * @returns {boolean} True if player is at the location
 */
function isPlayerAtLocation(characterId, locationId) {
  if (!characterId || !locationId) {
    return false;
  }
  return playerPositionTracker.isCharacterAtLocation(characterId, locationId);
}

/**
 * Register an NPC at a location
 * @param {number} locationId - Location ID
 * @param {Object} npcData - NPC data
 * @param {number} npcData.npcId - NPC ID
 * @param {string} [npcData.name] - NPC name
 * @param {boolean} [npcData.isHostile] - Whether NPC is hostile
 * @param {boolean} [npcData.isShopkeeper] - Whether NPC is a shopkeeper
 * @returns {boolean} True if NPC was registered
 */
function registerNpc(locationId, npcData) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!npcData || !npcData.npcId) {
    return false;
  }

  if (!config.trackNpcs) {
    return false;
  }

  if (!npcOccupancy.has(locationId)) {
    npcOccupancy.set(locationId, []);
  }

  const npcs = npcOccupancy.get(locationId);

  // Check if NPC already registered
  const existingIndex = npcs.findIndex(npc => npc.npcId === npcData.npcId);
  if (existingIndex !== -1) {
    // Update existing NPC
    npcs[existingIndex] = {
      npcId: npcData.npcId,
      name: npcData.name || null,
      isHostile: npcData.isHostile || false,
      isShopkeeper: npcData.isShopkeeper || false,
      type: ENTITY_TYPES.NPC
    };
  } else {
    // Add new NPC
    npcs.push({
      npcId: npcData.npcId,
      name: npcData.name || null,
      isHostile: npcData.isHostile || false,
      isShopkeeper: npcData.isShopkeeper || false,
      type: ENTITY_TYPES.NPC
    });
  }

  return true;
}

/**
 * Unregister an NPC from a location
 * @param {number} locationId - Location ID
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if NPC was unregistered
 */
function unregisterNpc(locationId, npcId) {
  if (!locationId || !npcId) {
    return false;
  }

  const npcs = npcOccupancy.get(locationId);
  if (!npcs) {
    return false;
  }

  const index = npcs.findIndex(npc => npc.npcId === npcId);
  if (index === -1) {
    return false;
  }

  npcs.splice(index, 1);

  // Clean up empty arrays
  if (npcs.length === 0) {
    npcOccupancy.delete(locationId);
  }

  return true;
}

/**
 * Get all NPCs at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.hostileOnly] - Only return hostile NPCs
 * @param {boolean} [options.friendlyOnly] - Only return non-hostile NPCs
 * @param {boolean} [options.shopkeepersOnly] - Only return shopkeeper NPCs
 * @returns {Array<Object>} Array of NPC info objects
 */
function getNpcsAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  if (!config.trackNpcs) {
    return [];
  }

  const npcs = npcOccupancy.get(locationId) || [];

  // Apply filters
  let filtered = [...npcs];

  if (options.hostileOnly) {
    filtered = filtered.filter(npc => npc.isHostile);
  }

  if (options.friendlyOnly) {
    filtered = filtered.filter(npc => !npc.isHostile);
  }

  if (options.shopkeepersOnly) {
    filtered = filtered.filter(npc => npc.isShopkeeper);
  }

  return filtered;
}

/**
 * Get NPC count at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options (same as getNpcsAtLocation)
 * @returns {number} Number of NPCs at the location
 */
function getNpcCountAtLocation(locationId, options = {}) {
  return getNpcsAtLocation(locationId, options).length;
}

/**
 * Check if a specific NPC is at a location
 * @param {number} npcId - NPC ID
 * @param {number} locationId - Location ID
 * @returns {boolean} True if NPC is at the location
 */
function isNpcAtLocation(npcId, locationId) {
  if (!npcId || !locationId) {
    return false;
  }

  const npcs = npcOccupancy.get(locationId);
  if (!npcs) {
    return false;
  }

  return npcs.some(npc => npc.npcId === npcId);
}

/**
 * Get all entities (players and NPCs) at a location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude
 * @param {boolean} [options.includeDetails] - Include detailed info
 * @returns {Object} Object with players and npcs arrays
 */
function getAllAtLocation(locationId, options = {}) {
  return {
    players: getPlayersAtLocation(locationId, options),
    npcs: getNpcsAtLocation(locationId),
    totalCount: getPlayerCountAtLocation(locationId, options) + getNpcCountAtLocation(locationId)
  };
}

/**
 * Get total entity count at a location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Character ID to exclude
 * @returns {number} Total count of players and NPCs
 */
function getTotalCountAtLocation(locationId, options = {}) {
  return getPlayerCountAtLocation(locationId, options) + getNpcCountAtLocation(locationId);
}

/**
 * Check if a location is occupied (has any players)
 * @param {number} locationId - Location ID
 * @returns {boolean} True if location has at least one player
 */
function isLocationOccupied(locationId) {
  return getPlayerCountAtLocation(locationId) > 0;
}

/**
 * Check if a location is empty (no players)
 * @param {number} locationId - Location ID
 * @returns {boolean} True if location has no players
 */
function isLocationEmpty(locationId) {
  return getPlayerCountAtLocation(locationId) === 0;
}

/**
 * Get all occupied locations (rooms with at least one player)
 * @returns {Array<number>} Array of location IDs
 */
function getOccupiedLocations() {
  return playerPositionTracker.getOccupiedRooms();
}

/**
 * Get detailed occupancy stats for all locations
 * @returns {Object} Map of locationId to occupancy info
 */
function getOccupancyStats() {
  const playerStats = playerPositionTracker.getRoomOccupancyStats();
  const stats = {};

  // Add player counts
  for (const [locationId, count] of Object.entries(playerStats)) {
    stats[locationId] = {
      playerCount: count,
      npcCount: getNpcCountAtLocation(parseInt(locationId, 10)),
      totalCount: count + getNpcCountAtLocation(parseInt(locationId, 10))
    };
  }

  // Add NPC-only locations
  for (const [locationId] of npcOccupancy) {
    if (!stats[locationId]) {
      stats[locationId] = {
        playerCount: 0,
        npcCount: getNpcCountAtLocation(locationId),
        totalCount: getNpcCountAtLocation(locationId)
      };
    }
  }

  return stats;
}

/**
 * Get summary statistics
 * @returns {Object} Summary stats
 */
function getStats() {
  const occupiedRooms = getOccupiedLocations();
  const npcLocations = Array.from(npcOccupancy.keys());
  const totalNpcs = Array.from(npcOccupancy.values()).reduce((sum, npcs) => sum + npcs.length, 0);

  return {
    occupiedRoomsCount: occupiedRooms.length,
    totalPlayersOnline: playerPositionTracker.getTrackedCount(),
    npcLocationsCount: npcLocations.length,
    totalNpcs,
    config: { ...config }
  };
}

/**
 * Find locations with players matching criteria
 * @param {Object} criteria - Search criteria
 * @param {number} [criteria.minPlayers] - Minimum number of players
 * @param {number} [criteria.maxPlayers] - Maximum number of players
 * @param {boolean} [criteria.hasNpcs] - Location must have NPCs
 * @param {boolean} [criteria.hasHostileNpcs] - Location must have hostile NPCs
 * @returns {Array<number>} Array of matching location IDs
 */
function findLocations(criteria = {}) {
  const occupiedLocations = getOccupiedLocations();
  const results = [];

  for (const locationId of occupiedLocations) {
    const playerCount = getPlayerCountAtLocation(locationId);

    // Check min players
    if (criteria.minPlayers !== undefined && playerCount < criteria.minPlayers) {
      continue;
    }

    // Check max players
    if (criteria.maxPlayers !== undefined && playerCount > criteria.maxPlayers) {
      continue;
    }

    // Check NPCs
    if (criteria.hasNpcs && getNpcCountAtLocation(locationId) === 0) {
      continue;
    }

    // Check hostile NPCs
    if (criteria.hasHostileNpcs && getNpcCountAtLocation(locationId, { hostileOnly: true }) === 0) {
      continue;
    }

    results.push(locationId);
  }

  return results;
}

/**
 * Get players visible to a specific character at a location
 * Filters out the viewing character
 * @param {number} locationId - Location ID
 * @param {number} viewingCharacterId - Character ID doing the viewing
 * @param {Object} [options] - Options
 * @param {boolean} [options.includeDetails] - Include detailed player info
 * @returns {Array<Object>} Array of visible player info
 */
function getVisiblePlayersForCharacter(locationId, viewingCharacterId, options = {}) {
  return getPlayersAtLocation(locationId, {
    excludeCharacterId: viewingCharacterId,
    includeDetails: options.includeDetails
  });
}

/**
 * Get formatted list of who's here for display
 * @param {number} locationId - Location ID
 * @param {number} [viewingCharacterId] - Character ID doing the viewing (excluded from list)
 * @returns {Object} Formatted occupancy info
 */
function getFormattedOccupancy(locationId, viewingCharacterId = null) {
  const players = getPlayersAtLocation(locationId, {
    excludeCharacterId: viewingCharacterId,
    includeDetails: true
  });
  const npcs = getNpcsAtLocation(locationId);

  const playerNames = players
    .filter(p => p.characterName)
    .map(p => p.characterName);

  const npcNames = npcs
    .filter(n => n.name)
    .map(n => n.name);

  const hostileNpcNames = npcs
    .filter(n => n.name && n.isHostile)
    .map(n => n.name);

  const friendlyNpcNames = npcs
    .filter(n => n.name && !n.isHostile)
    .map(n => n.name);

  return {
    playerCount: players.length,
    npcCount: npcs.length,
    playerNames,
    npcNames,
    hostileNpcNames,
    friendlyNpcNames,
    isEmpty: players.length === 0,
    description: formatOccupancyDescription(playerNames, npcNames)
  };
}

/**
 * Format occupancy description for display
 * @param {Array<string>} playerNames - Player names
 * @param {Array<string>} npcNames - NPC names
 * @returns {string} Formatted description
 */
function formatOccupancyDescription(playerNames, npcNames) {
  const parts = [];

  if (playerNames.length > 0) {
    if (playerNames.length === 1) {
      parts.push(`${playerNames[0]} is here.`);
    } else if (playerNames.length === 2) {
      parts.push(`${playerNames[0]} and ${playerNames[1]} are here.`);
    } else {
      const lastPlayer = playerNames[playerNames.length - 1];
      const otherPlayers = playerNames.slice(0, -1).join(', ');
      parts.push(`${otherPlayers}, and ${lastPlayer} are here.`);
    }
  }

  if (npcNames.length > 0) {
    if (npcNames.length === 1) {
      parts.push(`You see ${npcNames[0]}.`);
    } else if (npcNames.length === 2) {
      parts.push(`You see ${npcNames[0]} and ${npcNames[1]}.`);
    } else {
      const lastNpc = npcNames[npcNames.length - 1];
      const otherNpcs = npcNames.slice(0, -1).join(', ');
      parts.push(`You see ${otherNpcs}, and ${lastNpc}.`);
    }
  }

  return parts.join(' ');
}

/**
 * Initialize integration with player position tracker
 * Sets up event listeners for position changes
 */
function initIntegration() {
  // Listen for room entry/exit events
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_ENTERED_ROOM, (data) => {
    const { characterId, locationId, locationTitle } = data;

    // Check if room was empty before
    const wasEmpty = getPlayerCountAtLocation(locationId, { excludeCharacterId: characterId }) === 0;

    emitEvent(OCCUPANCY_EVENTS.PLAYER_ENTERED, {
      characterId,
      locationId,
      locationTitle,
      timestamp: Date.now()
    });

    if (wasEmpty) {
      emitEvent(OCCUPANCY_EVENTS.ROOM_BECAME_OCCUPIED, {
        locationId,
        locationTitle,
        firstPlayer: characterId,
        timestamp: Date.now()
      });
    }

    emitEvent(OCCUPANCY_EVENTS.OCCUPANCY_CHANGED, {
      locationId,
      playerCount: getPlayerCountAtLocation(locationId),
      timestamp: Date.now()
    });
  });

  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_LEFT_ROOM, (data) => {
    const { characterId, locationId } = data;

    emitEvent(OCCUPANCY_EVENTS.PLAYER_LEFT, {
      characterId,
      locationId,
      timestamp: Date.now()
    });

    // Check if room is now empty
    const playerCount = getPlayerCountAtLocation(locationId);
    if (playerCount === 0) {
      emitEvent(OCCUPANCY_EVENTS.ROOM_BECAME_EMPTY, {
        locationId,
        lastPlayer: characterId,
        timestamp: Date.now()
      });
    }

    emitEvent(OCCUPANCY_EVENTS.OCCUPANCY_CHANGED, {
      locationId,
      playerCount,
      timestamp: Date.now()
    });
  });
}

/**
 * Clear all NPC data for a location
 * @param {number} locationId - Location ID
 * @returns {boolean} True if data was cleared
 */
function clearNpcsAtLocation(locationId) {
  if (!locationId) {
    return false;
  }
  return npcOccupancy.delete(locationId);
}

/**
 * Get NPC by ID at a location
 * @param {number} locationId - Location ID
 * @param {number} npcId - NPC ID
 * @returns {Object|null} NPC data or null
 */
function getNpcAtLocation(locationId, npcId) {
  if (!locationId || !npcId) {
    return null;
  }

  const npcs = npcOccupancy.get(locationId);
  if (!npcs) {
    return null;
  }

  return npcs.find(npc => npc.npcId === npcId) || null;
}

module.exports = {
  // Constants
  OCCUPANCY_EVENTS,
  ENTITY_TYPES,

  // Configuration
  configure,
  reset,
  getConfig,

  // Player queries
  getPlayersAtLocation,
  getPlayerCountAtLocation,
  isPlayerAtLocation,
  getVisiblePlayersForCharacter,

  // NPC management
  registerNpc,
  unregisterNpc,
  getNpcsAtLocation,
  getNpcCountAtLocation,
  isNpcAtLocation,
  getNpcAtLocation,
  clearNpcsAtLocation,

  // Combined queries
  getAllAtLocation,
  getTotalCountAtLocation,

  // Location status
  isLocationOccupied,
  isLocationEmpty,
  getOccupiedLocations,

  // Search and stats
  findLocations,
  getOccupancyStats,
  getStats,

  // Formatting
  getFormattedOccupancy,
  formatOccupancyDescription,

  // Events
  on,
  off,

  // Integration
  initIntegration
};
