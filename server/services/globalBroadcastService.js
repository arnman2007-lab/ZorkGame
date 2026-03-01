/**
 * Global Broadcast Service
 * Sends messages to all connected players (server-wide messages).
 * Delegates WebSocket delivery to movementBroadcastService which owns
 * the client registry.
 */

const movementBroadcastService = require('./movementBroadcastService');

/**
 * Message types for global broadcasts
 */
const MESSAGE_TYPES = {
  GLOBAL_ANNOUNCEMENT: 'global_announcement',
  SERVER_SHUTDOWN: 'server_shutdown',
  GLOBAL_EVENT: 'global_event',
  MAINTENANCE_NOTICE: 'maintenance_notice'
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
  totalDelivered: 0,
  lastBroadcastTime: null
};

/**
 * Configure the global broadcast service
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
    totalDelivered: 0,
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
 * @param {number} count - Number of clients delivered to
 */
function trackBroadcast(type, count) {
  stats.totalBroadcasts++;
  stats.broadcastsByType[type] = (stats.broadcastsByType[type] || 0) + 1;
  stats.totalDelivered += count;
  stats.lastBroadcastTime = Date.now();
}

/**
 * Broadcast a message to all connected clients.
 * @param {Object} message - Message object to broadcast
 * @param {Object} [options] - Optional settings
 * @param {string} [options.excludeClientId] - WebSocket client ID to exclude
 * @returns {Object} Result with broadcasted flag, delivered count, and details
 */
function broadcastToAll(message, options = {}) {
  if (!config.enabled) {
    return { broadcasted: false, reason: 'Broadcasting disabled', delivered: 0 };
  }

  if (!message || typeof message !== 'object') {
    return { broadcasted: false, reason: 'Invalid message', delivered: 0 };
  }

  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    return { broadcasted: false, reason: 'WebSocket server not available', delivered: 0 };
  }

  const clientIds = movementBroadcastService.getAllConnectedClientIds();
  const excludeClientId = options.excludeClientId || null;

  let delivered = 0;
  for (const clientId of clientIds) {
    if (clientId !== excludeClientId) {
      wss.sendToClient(clientId, message);
      delivered++;
    }
  }

  if (config.logBroadcasts) {
    console.log(`[GlobalBroadcast] type=${message.type} delivered=${delivered}/${clientIds.length}`);
  }

  trackBroadcast(message.type || 'unknown', delivered);

  return {
    broadcasted: true,
    delivered,
    total: clientIds.length,
    messageType: message.type || 'unknown',
    timestamp: Date.now()
  };
}

/**
 * Broadcast a server-wide announcement to all players.
 * @param {string} text - Announcement text
 * @param {Object} [options] - Optional settings
 * @param {string} [options.source] - Source of the announcement (e.g. 'admin')
 * @param {string} [options.excludeClientId] - Client ID to exclude
 * @returns {Object} Broadcast result
 */
function broadcastAnnouncement(text, options = {}) {
  const message = {
    type: MESSAGE_TYPES.GLOBAL_ANNOUNCEMENT,
    text,
    source: options.source || null,
    timestamp: Date.now()
  };

  return broadcastToAll(message, { excludeClientId: options.excludeClientId });
}

/**
 * Broadcast a server shutdown warning to all players.
 * @param {string} text - Shutdown message text
 * @param {number|null} [secondsRemaining] - Seconds until shutdown (null if unspecified)
 * @param {Object} [options] - Optional settings
 * @returns {Object} Broadcast result
 */
function broadcastShutdown(text, secondsRemaining = null, options = {}) {
  const message = {
    type: MESSAGE_TYPES.SERVER_SHUTDOWN,
    text,
    secondsRemaining,
    timestamp: Date.now()
  };

  return broadcastToAll(message, options);
}

/**
 * Broadcast a maintenance notice to all players.
 * @param {string} text - Maintenance notice text
 * @param {Object} [options] - Optional settings
 * @returns {Object} Broadcast result
 */
function broadcastMaintenance(text, options = {}) {
  const message = {
    type: MESSAGE_TYPES.MAINTENANCE_NOTICE,
    text,
    timestamp: Date.now()
  };

  return broadcastToAll(message, options);
}

/**
 * Broadcast a global game event to all players.
 * @param {string} eventName - Name/type of the event
 * @param {Object} [data] - Event data
 * @param {Object} [options] - Optional settings
 * @returns {Object} Broadcast result
 */
function broadcastEvent(eventName, data = {}, options = {}) {
  const message = {
    type: MESSAGE_TYPES.GLOBAL_EVENT,
    event: eventName,
    data,
    timestamp: Date.now()
  };

  return broadcastToAll(message, options);
}

/**
 * Get the number of currently connected players.
 * @returns {number} Connected player count
 */
function getConnectedPlayerCount() {
  return movementBroadcastService.getAllConnectedClientIds().length;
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
  broadcastToAll,

  // Convenience broadcasts
  broadcastAnnouncement,
  broadcastShutdown,
  broadcastMaintenance,
  broadcastEvent,

  // Utility
  getConnectedPlayerCount
};
