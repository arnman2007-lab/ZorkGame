/**
 * Trade Cancellation Service
 * Handles comprehensive trade cancellation logic including:
 * - Explicit player cancellations
 * - Auto-cancellation on disconnect
 * - Auto-cancellation on player movement
 * - Timeout-based cancellation
 * - Cancellation reasons and logging
 */

const tradeInitiationService = require('./tradeInitiationService');

const { TRADE_STATES, TRADE_EVENTS } = tradeInitiationService;

/**
 * Cancellation reasons
 */
const CANCELLATION_REASONS = {
  EXPLICIT: 'explicit',               // Player explicitly cancelled
  DISCONNECT: 'disconnect',           // Player disconnected
  MOVEMENT: 'movement',               // Player moved to different location
  TIMEOUT: 'timeout',                 // Trade timed out (different from pending timeout)
  SYSTEM: 'system',                   // System-initiated cancellation
  COMBAT: 'combat',                   // Player entered combat
  LOGOUT: 'logout',                   // Player logged out
  OTHER_PARTY_DISCONNECT: 'other_party_disconnect'  // Other party disconnected
};

/**
 * Cancellation result codes
 */
const CANCELLATION_RESULTS = {
  SUCCESS: 'success',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state',
  ALREADY_ENDED: 'already_ended'
};

/**
 * Cancellation events
 */
const CANCELLATION_EVENTS = {
  TRADE_CANCELLING: 'trade_cancelling',
  TRADE_CANCELLED: 'trade_cancelled',
  AUTO_CANCELLED: 'auto_cancelled'
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  cancelOnDisconnect: true,          // Auto-cancel when player disconnects
  cancelOnMovement: true,            // Auto-cancel when player moves
  cancelOnCombat: true,              // Auto-cancel when player enters combat
  activeTradeTimeout: 5 * 60 * 1000, // 5 minute timeout for active trades (0 = disabled)
  notifyBothParties: true            // Notify both parties on cancellation
};

/**
 * Active trade timers for timeout-based cancellation
 * @type {Map<string, NodeJS.Timeout>}
 */
const activeTradeTimers = new Map();

/**
 * Configure the cancellation service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a cancellation event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeCancellation] Event listener error:`, error);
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
 * Get the participant side for a character in a trade
 * @param {Object} trade - Trade object
 * @param {number} characterId - Character ID
 * @returns {Object|null} The participant side or null
 */
function getParticipantSide(trade, characterId) {
  if (trade.initiator.characterId === characterId) {
    return trade.initiator;
  }
  if (trade.target.characterId === characterId) {
    return trade.target;
  }
  return null;
}

/**
 * Get the other participant's character ID
 * @param {Object} trade - Trade object
 * @param {number} characterId - Character ID
 * @returns {number|null} Other participant's character ID
 */
function getOtherParticipantId(trade, characterId) {
  if (trade.initiator.characterId === characterId) {
    return trade.target.characterId;
  }
  if (trade.target.characterId === characterId) {
    return trade.initiator.characterId;
  }
  return null;
}

/**
 * Get human-readable reason message
 * @param {string} reason - Cancellation reason code
 * @param {string} cancellerName - Name of the player who cancelled
 * @returns {string} Human-readable message
 */
function getReasonMessage(reason, cancellerName) {
  switch (reason) {
    case CANCELLATION_REASONS.EXPLICIT:
      return `${cancellerName} cancelled the trade.`;
    case CANCELLATION_REASONS.DISCONNECT:
      return `${cancellerName} disconnected. Trade cancelled.`;
    case CANCELLATION_REASONS.MOVEMENT:
      return `${cancellerName} moved away. Trade cancelled.`;
    case CANCELLATION_REASONS.TIMEOUT:
      return 'Trade timed out due to inactivity.';
    case CANCELLATION_REASONS.SYSTEM:
      return 'Trade cancelled by the system.';
    case CANCELLATION_REASONS.COMBAT:
      return `${cancellerName} entered combat. Trade cancelled.`;
    case CANCELLATION_REASONS.LOGOUT:
      return `${cancellerName} logged out. Trade cancelled.`;
    case CANCELLATION_REASONS.OTHER_PARTY_DISCONNECT:
      return 'The other player disconnected. Trade cancelled.';
    default:
      return 'Trade cancelled.';
  }
}

/**
 * Cancel a trade with detailed reason tracking
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID initiating cancellation
 * @param {string} [reason=CANCELLATION_REASONS.EXPLICIT] - Reason for cancellation
 * @returns {Object} Cancellation result
 */
function cancelTrade(tradeId, characterId, reason = CANCELLATION_REASONS.EXPLICIT) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: CANCELLATION_RESULTS.TRADE_NOT_FOUND
    };
  }

  // Must be a participant
  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      success: false,
      error: 'You are not part of this trade',
      errorCode: CANCELLATION_RESULTS.NOT_PARTICIPANT
    };
  }

  // Check if trade is in a cancellable state
  if (trade.state !== TRADE_STATES.PENDING && trade.state !== TRADE_STATES.ACTIVE) {
    return {
      success: false,
      error: 'Trade cannot be cancelled in its current state',
      errorCode: CANCELLATION_RESULTS.INVALID_STATE
    };
  }

  // Emit cancelling event
  emitEvent(CANCELLATION_EVENTS.TRADE_CANCELLING, {
    tradeId,
    characterId,
    characterName: participant.characterName,
    reason,
    trade
  });

  // Clear any active trade timer
  clearActiveTradeTimer(tradeId);

  // Get canceller name for message
  const cancellerName = participant.characterName;
  const reasonMessage = getReasonMessage(reason, cancellerName);

  // Log the cancellation reason before delegating to initiation service
  trade.log.push({
    action: 'trade_cancellation_reason',
    reason,
    message: reasonMessage,
    cancelledBy: characterId,
    timestamp: Date.now()
  });

  // Delegate to initiation service for actual cancellation
  const result = tradeInitiationService.cancelTrade(tradeId, characterId);

  if (result.success) {
    // Emit our cancellation event with more details
    emitEvent(CANCELLATION_EVENTS.TRADE_CANCELLED, {
      tradeId,
      characterId,
      characterName: cancellerName,
      otherPartyId: getOtherParticipantId(trade, characterId),
      reason,
      reasonMessage,
      wasAuto: reason !== CANCELLATION_REASONS.EXPLICIT,
      trade
    });

    return {
      success: true,
      tradeId,
      cancelledBy: characterId,
      cancellerName,
      reason,
      reasonMessage,
      message: reasonMessage
    };
  }

  return result;
}

/**
 * Cancel a trade by character ID (lookup trade first)
 * @param {number} characterId - Character ID
 * @param {string} [reason=CANCELLATION_REASONS.EXPLICIT] - Reason for cancellation
 * @returns {Object} Cancellation result
 */
function cancelTradeByCharacter(characterId, reason = CANCELLATION_REASONS.EXPLICIT) {
  const trade = tradeInitiationService.getCharacterTrade(characterId);
  if (!trade) {
    return {
      success: false,
      error: 'You are not in a trade',
      errorCode: CANCELLATION_RESULTS.TRADE_NOT_FOUND
    };
  }

  return cancelTrade(trade.id, characterId, reason);
}

/**
 * Auto-cancel trade when a player disconnects
 * @param {number} characterId - Character ID that disconnected
 * @returns {Object|null} Cancellation result or null if no trade
 */
function handleDisconnect(characterId) {
  if (!config.cancelOnDisconnect) {
    return null;
  }

  const trade = tradeInitiationService.getCharacterTrade(characterId);
  if (!trade) {
    return null;
  }

  const result = cancelTrade(trade.id, characterId, CANCELLATION_REASONS.DISCONNECT);

  if (result.success) {
    emitEvent(CANCELLATION_EVENTS.AUTO_CANCELLED, {
      tradeId: trade.id,
      characterId,
      reason: CANCELLATION_REASONS.DISCONNECT,
      ...result
    });
  }

  return result;
}

/**
 * Auto-cancel trade when a player moves to a different location
 * @param {number} characterId - Character ID that moved
 * @param {number} oldLocationId - Previous location ID
 * @param {number} newLocationId - New location ID
 * @returns {Object|null} Cancellation result or null if no trade
 */
function handleMovement(characterId, oldLocationId, newLocationId) {
  if (!config.cancelOnMovement) {
    return null;
  }

  // Only cancel if actually changed locations
  if (oldLocationId === newLocationId) {
    return null;
  }

  const trade = tradeInitiationService.getCharacterTrade(characterId);
  if (!trade) {
    return null;
  }

  const result = cancelTrade(trade.id, characterId, CANCELLATION_REASONS.MOVEMENT);

  if (result.success) {
    emitEvent(CANCELLATION_EVENTS.AUTO_CANCELLED, {
      tradeId: trade.id,
      characterId,
      reason: CANCELLATION_REASONS.MOVEMENT,
      oldLocationId,
      newLocationId,
      ...result
    });
  }

  return result;
}

/**
 * Auto-cancel trade when a player enters combat
 * @param {number} characterId - Character ID that entered combat
 * @returns {Object|null} Cancellation result or null if no trade
 */
function handleCombatStart(characterId) {
  if (!config.cancelOnCombat) {
    return null;
  }

  const trade = tradeInitiationService.getCharacterTrade(characterId);
  if (!trade) {
    return null;
  }

  const result = cancelTrade(trade.id, characterId, CANCELLATION_REASONS.COMBAT);

  if (result.success) {
    emitEvent(CANCELLATION_EVENTS.AUTO_CANCELLED, {
      tradeId: trade.id,
      characterId,
      reason: CANCELLATION_REASONS.COMBAT,
      ...result
    });
  }

  return result;
}

/**
 * Auto-cancel trade when a player logs out
 * @param {number} characterId - Character ID that logged out
 * @returns {Object|null} Cancellation result or null if no trade
 */
function handleLogout(characterId) {
  const trade = tradeInitiationService.getCharacterTrade(characterId);
  if (!trade) {
    return null;
  }

  const result = cancelTrade(trade.id, characterId, CANCELLATION_REASONS.LOGOUT);

  if (result.success) {
    emitEvent(CANCELLATION_EVENTS.AUTO_CANCELLED, {
      tradeId: trade.id,
      characterId,
      reason: CANCELLATION_REASONS.LOGOUT,
      ...result
    });
  }

  return result;
}

/**
 * System-initiated cancellation (admin, server shutdown, etc.)
 * @param {string} tradeId - Trade ID
 * @param {string} [systemReason] - Optional detailed reason
 * @returns {Object} Cancellation result
 */
function systemCancel(tradeId, systemReason) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: CANCELLATION_RESULTS.TRADE_NOT_FOUND
    };
  }

  // For system cancel, use the initiator as the "canceller" for cleanup purposes
  const characterId = trade.initiator.characterId;

  // Log system reason if provided
  if (systemReason) {
    trade.log.push({
      action: 'system_cancel_reason',
      message: `System cancellation: ${systemReason}`,
      timestamp: Date.now()
    });
  }

  return cancelTrade(tradeId, characterId, CANCELLATION_REASONS.SYSTEM);
}

/**
 * Cancel all active trades (for server shutdown)
 * @param {string} [reason] - Optional reason for cancellation
 * @returns {Object} Results of cancellation
 */
function cancelAllTrades(reason = 'Server shutdown') {
  const activeTrades = tradeInitiationService.getActiveTrades();
  const results = {
    total: activeTrades.length,
    cancelled: 0,
    failed: 0,
    errors: []
  };

  for (const trade of activeTrades) {
    const result = systemCancel(trade.id, reason);
    if (result.success) {
      results.cancelled++;
    } else {
      results.failed++;
      results.errors.push({
        tradeId: trade.id,
        error: result.error
      });
    }
  }

  return results;
}

/**
 * Start an active trade timeout timer
 * @param {string} tradeId - Trade ID
 */
function startActiveTradeTimer(tradeId) {
  if (config.activeTradeTimeout <= 0) {
    return;
  }

  // Clear existing timer if any
  clearActiveTradeTimer(tradeId);

  const timer = setTimeout(() => {
    const trade = tradeInitiationService.getTradeById(tradeId);
    if (trade && trade.state === TRADE_STATES.ACTIVE) {
      // Use initiator as the character for timeout cancel
      cancelTrade(tradeId, trade.initiator.characterId, CANCELLATION_REASONS.TIMEOUT);
    }
    activeTradeTimers.delete(tradeId);
  }, config.activeTradeTimeout);

  activeTradeTimers.set(tradeId, timer);
}

/**
 * Clear an active trade timeout timer
 * @param {string} tradeId - Trade ID
 */
function clearActiveTradeTimer(tradeId) {
  const timer = activeTradeTimers.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    activeTradeTimers.delete(tradeId);
  }
}

/**
 * Reset/extend the active trade timer (on activity)
 * @param {string} tradeId - Trade ID
 */
function resetActiveTradeTimer(tradeId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (trade && trade.state === TRADE_STATES.ACTIVE) {
    startActiveTradeTimer(tradeId);
  }
}

/**
 * Format cancellation result for display
 * @param {Object} result - Cancellation result
 * @returns {string} Formatted message
 */
function formatCancellationResult(result) {
  if (!result) {
    return 'No cancellation result.';
  }

  if (!result.success) {
    return result.error || 'Trade cancellation failed.';
  }

  return result.reasonMessage || result.message || 'Trade cancelled.';
}

/**
 * Check if a character can cancel their current trade
 * @param {number} characterId - Character ID
 * @returns {Object} { canCancel, reason, trade }
 */
function canCancelTrade(characterId) {
  const trade = tradeInitiationService.getCharacterTrade(characterId);

  if (!trade) {
    return {
      canCancel: false,
      reason: 'You are not in a trade',
      trade: null
    };
  }

  if (trade.state !== TRADE_STATES.PENDING && trade.state !== TRADE_STATES.ACTIVE) {
    return {
      canCancel: false,
      reason: 'Trade cannot be cancelled in its current state',
      trade
    };
  }

  return {
    canCancel: true,
    reason: null,
    trade
  };
}

/**
 * Get stats about cancellation service
 * @returns {Object} Stats
 */
function getStats() {
  return {
    activeTimers: activeTradeTimers.size,
    config: { ...config }
  };
}

/**
 * Reset the cancellation service (for testing)
 */
function reset() {
  // Clear all timers
  for (const timer of activeTradeTimers.values()) {
    clearTimeout(timer);
  }
  activeTradeTimers.clear();
  eventListeners.clear();

  config = {
    cancelOnDisconnect: true,
    cancelOnMovement: true,
    cancelOnCombat: true,
    activeTradeTimeout: 5 * 60 * 1000,
    notifyBothParties: true
  };
}

module.exports = {
  // Constants
  CANCELLATION_REASONS,
  CANCELLATION_RESULTS,
  CANCELLATION_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Core cancellation functions
  cancelTrade,
  cancelTradeByCharacter,
  systemCancel,
  cancelAllTrades,

  // Auto-cancellation handlers
  handleDisconnect,
  handleMovement,
  handleCombatStart,
  handleLogout,

  // Timer management
  startActiveTradeTimer,
  clearActiveTradeTimer,
  resetActiveTradeTimer,

  // Query functions
  canCancelTrade,

  // Events
  on,
  off,

  // Utilities
  formatCancellationResult,
  getReasonMessage,
  getStats,
  reset
};
