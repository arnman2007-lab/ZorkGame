/**
 * Room Broadcast Service
 * General-purpose utility for broadcasting messages to all players in a location.
 * Delegates WebSocket delivery to movementBroadcastService which owns the
 * location-to-client mapping.
 */

const movementBroadcastService = require('./movementBroadcastService');

/**
 * Generic message types for room-level broadcasts
 */
const MESSAGE_TYPES = {
  ROOM_MESSAGE: 'room_message',
  ROOM_EVENT: 'room_event',
  SYSTEM_NOTICE: 'system_notice',
  EMOTE: 'emote'
};

/**
 * Configuration
 */
let config = {
  enabled: true,
  logBroadcasts: false
};

/**
 * Statistics
 */
let stats = {
  totalBroadcasts: 0,
  broadcastsByType: {},
  lastBroadcastTime: null
};

/**
 * Configure the room broadcast service
 * @param {Object} options - Configuration options
 * @param {boolean} [options.enabled] - Enable or disable broadcasting
 * @param {boolean} [options.logBroadcasts] - Log broadcasts for debugging
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration and statistics
 */
function reset() {
  config = {
    enabled: true,
    logBroadcasts: false
  };
  stats = {
    totalBroadcasts: 0,
    broadcastsByType: {},
    lastBroadcastTime: null
  };
}

/**
 * Get broadcast statistics
 * @returns {Object} Current statistics
 */
function getStats() {
  return { ...stats };
}

/**
 * Track a broadcast for statistics
 * @param {string} type - Message type
 */
function trackBroadcast(type) {
  stats.totalBroadcasts++;
  stats.broadcastsByType[type] = (stats.broadcastsByType[type] || 0) + 1;
  stats.lastBroadcastTime = Date.now();
}

/**
 * Log a broadcast when logging is enabled
 * @param {number} locationId - Location ID
 * @param {Object} message - Message being sent
 */
function logBroadcast(locationId, message) {
  if (config.logBroadcasts) {
    console.log(`[RoomBroadcast] locationId=${locationId} type=${message.type}`);
  }
}

/**
 * Broadcast a message to all clients in a room (location).
 * @param {number} locationId - Location ID to broadcast to
 * @param {Object} message - Message object to broadcast
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - WebSocket client ID to exclude from the broadcast
 * @returns {Object} Result with broadcasted flag and details
 */
function broadcastToRoom(locationId, message, options = {}) {
  if (!config.enabled) {
    return { broadcasted: false, reason: 'Broadcasting disabled' };
  }

  if (!locationId || typeof locationId !== 'number') {
    return { broadcasted: false, reason: 'Invalid locationId' };
  }

  if (!message || typeof message !== 'object') {
    return { broadcasted: false, reason: 'Invalid message' };
  }

  const excludeClientId = options.excludeClientId || null;

  logBroadcast(locationId, message);
  trackBroadcast(message.type || 'unknown');

  movementBroadcastService.broadcastToLocation(locationId, message, excludeClientId);

  return {
    broadcasted: true,
    locationId,
    messageType: message.type || 'unknown',
    excluded: excludeClientId,
    timestamp: Date.now()
  };
}

/**
 * Broadcast a plain-text room message to all clients in a location.
 * @param {number} locationId - Location ID
 * @param {string} text - Text to broadcast
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - Client ID to exclude
 * @param {string} [options.source] - Optional source identifier (e.g. character name)
 * @returns {Object} Broadcast result
 */
function broadcastMessage(locationId, text, options = {}) {
  const message = {
    type: MESSAGE_TYPES.ROOM_MESSAGE,
    text,
    source: options.source || null,
    timestamp: Date.now()
  };

  return broadcastToRoom(locationId, message, { excludeClientId: options.excludeClientId });
}

/**
 * Broadcast a system notice to all clients in a location.
 * System notices are important events that all players in the room should see.
 * @param {number} locationId - Location ID
 * @param {string} text - Notice text
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - Client ID to exclude
 * @returns {Object} Broadcast result
 */
function broadcastSystemNotice(locationId, text, options = {}) {
  const message = {
    type: MESSAGE_TYPES.SYSTEM_NOTICE,
    text,
    timestamp: Date.now()
  };

  return broadcastToRoom(locationId, message, { excludeClientId: options.excludeClientId });
}

/**
 * Broadcast an emote to all clients in a location.
 * @param {number} locationId - Location ID
 * @param {Object} params - Emote parameters
 * @param {string} params.characterName - Name of the character emoting
 * @param {number} params.characterId - Character ID
 * @param {string} params.text - Emote text (e.g. "waves hello")
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - Client ID to exclude
 * @returns {Object} Broadcast result
 */
function broadcastEmote(locationId, { characterName, characterId, text }, options = {}) {
  const displayText = `${characterName} ${text}`;

  const message = {
    type: MESSAGE_TYPES.EMOTE,
    characterId,
    characterName,
    text,
    displayText,
    timestamp: Date.now()
  };

  return broadcastToRoom(locationId, message, { excludeClientId: options.excludeClientId });
}

/**
 * Broadcast a generic room event to all clients in a location.
 * Use this when no other specific broadcast type fits.
 * @param {number} locationId - Location ID
 * @param {string} eventName - Name/type of the event
 * @param {Object} data - Event data
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - Client ID to exclude
 * @returns {Object} Broadcast result
 */
function broadcastEvent(locationId, eventName, data = {}, options = {}) {
  const message = {
    type: MESSAGE_TYPES.ROOM_EVENT,
    event: eventName,
    data,
    timestamp: Date.now()
  };

  return broadcastToRoom(locationId, message, { excludeClientId: options.excludeClientId });
}

/**
 * Get the number of clients currently in a location (from movement service tracking).
 * @param {number} locationId - Location ID
 * @returns {number} Client count
 */
function getClientCountInRoom(locationId) {
  if (!locationId) {
    return 0;
  }
  return movementBroadcastService.getClientsAtLocation(locationId).length;
}

/**
 * Check whether a location has any connected clients.
 * @param {number} locationId - Location ID
 * @returns {boolean} True if at least one client is in the room
 */
function isRoomOccupied(locationId) {
  return getClientCountInRoom(locationId) > 0;
}

module.exports = {
  // Constants
  MESSAGE_TYPES,

  // Configuration
  configure,
  getConfig,
  reset,
  getStats,

  // Core broadcast
  broadcastToRoom,

  // Convenience broadcasts
  broadcastMessage,
  broadcastSystemNotice,
  broadcastEmote,
  broadcastEvent,

  // Room info
  getClientCountInRoom,
  isRoomOccupied
};
