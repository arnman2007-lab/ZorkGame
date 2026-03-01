/**
 * Targeted Broadcast Service
 * Sends messages to specific players (by character ID), rather than to
 * an entire room. Delegates WebSocket delivery to movementBroadcastService,
 * which owns the character-to-client mapping.
 */

const movementBroadcastService = require('./movementBroadcastService');

/**
 * Message types for targeted broadcasts
 */
const MESSAGE_TYPES = {
  DIRECT_MESSAGE: 'direct_message',
  PERSONAL_NOTICE: 'personal_notice',
  SYSTEM_ALERT: 'system_alert',
  TRADE_NOTIFICATION: 'trade_notification',
  PARTY_INVITE: 'party_invite',
  GUILD_INVITE: 'guild_invite',
  WHISPER: 'whisper'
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
  totalSent: 0,
  sentByType: {},
  failedDeliveries: 0,
  lastSentTime: null
};

/**
 * Configure the targeted broadcast service
 * @param {Object} options - Configuration options
 * @param {boolean} [options.enabled] - Enable or disable sending
 * @param {boolean} [options.logBroadcasts] - Log sends for debugging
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
    totalSent: 0,
    sentByType: {},
    failedDeliveries: 0,
    lastSentTime: null
  };
}

/**
 * Get send statistics
 * @returns {Object} Current statistics
 */
function getStats() {
  return { ...stats };
}

/**
 * Track a successful send
 * @param {string} type - Message type
 */
function trackSend(type) {
  stats.totalSent++;
  stats.sentByType[type] = (stats.sentByType[type] || 0) + 1;
  stats.lastSentTime = Date.now();
}

/**
 * Log a send when logging is enabled
 * @param {number} characterId - Target character ID
 * @param {Object} message - Message being sent
 */
function logSend(characterId, message) {
  if (config.logBroadcasts) {
    console.log(`[TargetedBroadcast] characterId=${characterId} type=${message.type}`);
  }
}

/**
 * Send a message to a single player by character ID.
 * @param {number} characterId - Target character ID
 * @param {Object} message - Message object to send
 * @returns {Object} Result with sent flag and details
 */
function sendToCharacter(characterId, message) {
  if (!config.enabled) {
    return { sent: false, reason: 'Broadcasting disabled' };
  }

  if (!characterId || typeof characterId !== 'number') {
    return { sent: false, reason: 'Invalid characterId' };
  }

  if (!message || typeof message !== 'object') {
    return { sent: false, reason: 'Invalid message' };
  }

  const clientId = movementBroadcastService.getClientIdForCharacter(characterId);
  if (!clientId) {
    stats.failedDeliveries++;
    return { sent: false, reason: 'Character not connected', characterId };
  }

  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    stats.failedDeliveries++;
    return { sent: false, reason: 'WebSocket server not available' };
  }

  logSend(characterId, message);
  trackSend(message.type || 'unknown');

  wss.sendToClient(clientId, message);

  return {
    sent: true,
    characterId,
    clientId,
    messageType: message.type || 'unknown',
    timestamp: Date.now()
  };
}

/**
 * Send a message to multiple players by character IDs.
 * @param {number[]} characterIds - Array of target character IDs
 * @param {Object} message - Message object to send
 * @returns {Object} Result with counts of delivered and failed
 */
function sendToCharacters(characterIds, message) {
  if (!config.enabled) {
    return { sent: false, reason: 'Broadcasting disabled', delivered: 0, failed: 0 };
  }

  if (!Array.isArray(characterIds) || characterIds.length === 0) {
    return { sent: false, reason: 'No target characters provided', delivered: 0, failed: 0 };
  }

  if (!message || typeof message !== 'object') {
    return { sent: false, reason: 'Invalid message', delivered: 0, failed: 0 };
  }

  let delivered = 0;
  let failed = 0;
  const results = [];

  for (const characterId of characterIds) {
    const result = sendToCharacter(characterId, message);
    results.push({ characterId, ...result });
    if (result.sent) {
      delivered++;
    } else {
      failed++;
    }
  }

  return {
    sent: delivered > 0,
    delivered,
    failed,
    total: characterIds.length,
    results,
    timestamp: Date.now()
  };
}

/**
 * Check whether a specific player is reachable (connected).
 * @param {number} characterId - Character ID to check
 * @returns {boolean} True if the character is connected
 */
function isCharacterReachable(characterId) {
  if (!characterId) {
    return false;
  }
  return movementBroadcastService.getClientIdForCharacter(characterId) !== null;
}

// ============================================
// Convenience Send Functions
// ============================================

/**
 * Send a direct message to a specific player.
 * @param {number} targetCharacterId - Recipient character ID
 * @param {string} text - Message text
 * @param {Object} [options] - Optional metadata
 * @param {number} [options.senderCharacterId] - Sender character ID
 * @param {string} [options.senderName] - Sender display name
 * @returns {Object} Send result
 */
function sendDirectMessage(targetCharacterId, text, options = {}) {
  const message = {
    type: MESSAGE_TYPES.DIRECT_MESSAGE,
    text,
    senderCharacterId: options.senderCharacterId || null,
    senderName: options.senderName || null,
    timestamp: Date.now()
  };

  return sendToCharacter(targetCharacterId, message);
}

/**
 * Send a personal system notice to a specific player.
 * Useful for confirmations, alerts, or private feedback.
 * @param {number} characterId - Target character ID
 * @param {string} text - Notice text
 * @returns {Object} Send result
 */
function sendPersonalNotice(characterId, text) {
  const message = {
    type: MESSAGE_TYPES.PERSONAL_NOTICE,
    text,
    timestamp: Date.now()
  };

  return sendToCharacter(characterId, message);
}

/**
 * Send a system alert to a specific player.
 * Higher priority than a personal notice — used for important game events.
 * @param {number} characterId - Target character ID
 * @param {string} text - Alert text
 * @param {string} [severity] - Alert severity: 'info', 'warning', 'error'
 * @returns {Object} Send result
 */
function sendSystemAlert(characterId, text, severity = 'info') {
  const message = {
    type: MESSAGE_TYPES.SYSTEM_ALERT,
    text,
    severity,
    timestamp: Date.now()
  };

  return sendToCharacter(characterId, message);
}

/**
 * Send a whisper (private in-game chat) to a specific player.
 * @param {number} targetCharacterId - Recipient character ID
 * @param {number} senderCharacterId - Sender character ID
 * @param {string} senderName - Sender display name
 * @param {string} text - Whisper text
 * @returns {Object} Send result
 */
function sendWhisper(targetCharacterId, senderCharacterId, senderName, text) {
  const message = {
    type: MESSAGE_TYPES.WHISPER,
    text,
    senderCharacterId,
    senderName,
    displayText: `${senderName} whispers to you: "${text}"`,
    timestamp: Date.now()
  };

  return sendToCharacter(targetCharacterId, message);
}

/**
 * Send a trade notification to a specific player.
 * @param {number} characterId - Target character ID
 * @param {string} event - Trade event name (e.g. 'offer', 'accepted', 'cancelled')
 * @param {Object} data - Trade event data
 * @returns {Object} Send result
 */
function sendTradeNotification(characterId, event, data = {}) {
  const message = {
    type: MESSAGE_TYPES.TRADE_NOTIFICATION,
    event,
    data,
    timestamp: Date.now()
  };

  return sendToCharacter(characterId, message);
}

/**
 * Send a party invitation notification to a specific player.
 * @param {number} characterId - Target character ID
 * @param {number} inviterCharacterId - Inviter character ID
 * @param {string} inviterName - Inviter display name
 * @param {string} partyId - Party ID
 * @returns {Object} Send result
 */
function sendPartyInvite(characterId, inviterCharacterId, inviterName, partyId) {
  const message = {
    type: MESSAGE_TYPES.PARTY_INVITE,
    inviterCharacterId,
    inviterName,
    partyId,
    displayText: `${inviterName} has invited you to join their party.`,
    timestamp: Date.now()
  };

  return sendToCharacter(characterId, message);
}

/**
 * Send a guild invitation notification to a specific player.
 * @param {number} characterId - Target character ID
 * @param {number} inviterCharacterId - Inviter character ID
 * @param {string} inviterName - Inviter display name
 * @param {string} guildName - Guild name
 * @param {string} guildId - Guild ID
 * @returns {Object} Send result
 */
function sendGuildInvite(characterId, inviterCharacterId, inviterName, guildName, guildId) {
  const message = {
    type: MESSAGE_TYPES.GUILD_INVITE,
    inviterCharacterId,
    inviterName,
    guildName,
    guildId,
    displayText: `${inviterName} has invited you to join the guild "${guildName}".`,
    timestamp: Date.now()
  };

  return sendToCharacter(characterId, message);
}

module.exports = {
  // Constants
  MESSAGE_TYPES,

  // Configuration
  configure,
  getConfig,
  reset,
  getStats,

  // Core send
  sendToCharacter,
  sendToCharacters,

  // Utility
  isCharacterReachable,

  // Convenience sends
  sendDirectMessage,
  sendPersonalNotice,
  sendSystemAlert,
  sendWhisper,
  sendTradeNotification,
  sendPartyInvite,
  sendGuildInvite
};
