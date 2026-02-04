/**
 * Trade Initiation Service
 * Handles initiating trades between two players
 * Validates trade eligibility and creates trade sessions
 */

const playerSessionManager = require('./playerSessionManager');
const playerPositionTracker = require('./playerPositionTracker');

/**
 * Trade states
 */
const TRADE_STATES = {
  PENDING: 'pending',       // Trade request sent, waiting for response
  ACTIVE: 'active',         // Both parties accepted, trade in progress
  COMPLETED: 'completed',   // Trade finished successfully
  CANCELLED: 'cancelled',   // Trade was cancelled
  REJECTED: 'rejected',     // Trade request was rejected
  EXPIRED: 'expired'        // Trade request timed out
};

/**
 * Trade initiation result codes
 */
const TRADE_RESULTS = {
  SUCCESS: 'success',
  INVALID_INITIATOR: 'invalid_initiator',
  INVALID_TARGET: 'invalid_target',
  SELF_TRADE: 'self_trade',
  TARGET_NOT_ONLINE: 'target_not_online',
  TARGET_NOT_FOUND: 'target_not_found',
  INITIATOR_NOT_ONLINE: 'initiator_not_online',
  NOT_SAME_LOCATION: 'not_same_location',
  ALREADY_IN_TRADE: 'already_in_trade',
  TARGET_IN_TRADE: 'target_in_trade',
  INITIATOR_IN_COMBAT: 'initiator_in_combat',
  TARGET_IN_COMBAT: 'target_in_combat',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state'
};

/**
 * Trade events
 */
const TRADE_EVENTS = {
  TRADE_REQUESTED: 'trade_requested',
  TRADE_ACCEPTED: 'trade_accepted',
  TRADE_REJECTED: 'trade_rejected',
  TRADE_CANCELLED: 'trade_cancelled',
  TRADE_COMPLETED: 'trade_completed',
  TRADE_EXPIRED: 'trade_expired'
};

/**
 * Default trade request timeout (30 seconds)
 */
const DEFAULT_TRADE_TIMEOUT = 30 * 1000;

/**
 * In-memory storage for active trades
 * Map of tradeId -> trade data
 * @type {Map<string, Object>}
 */
const activeTrades = new Map();

/**
 * Map of characterId -> tradeId for quick lookup
 * @type {Map<number, string>}
 */
const characterTradeMap = new Map();

/**
 * Trade ID counter
 * @type {number}
 */
let tradeIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Expiration timers
 * @type {Map<string, NodeJS.Timeout>}
 */
const expirationTimers = new Map();

/**
 * Configuration
 */
let config = {
  tradeTimeout: DEFAULT_TRADE_TIMEOUT,
  requireSameLocation: true,
  allowInCombat: false
};

/**
 * Configure the trade service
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
 * Generate a unique trade ID
 * @returns {string} Trade ID
 */
function generateTradeId() {
  tradeIdCounter++;
  return `trade_${Date.now()}_${tradeIdCounter}`;
}

/**
 * Emit a trade event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeInitiation] Event listener error:`, error);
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
 * Check if a character is already in a trade
 * @param {number} characterId - Character ID
 * @returns {boolean} True if in trade
 */
function isCharacterInTrade(characterId) {
  return characterTradeMap.has(characterId);
}

/**
 * Get trade instance for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Trade instance or null
 */
function getCharacterTrade(characterId) {
  const tradeId = characterTradeMap.get(characterId);
  return tradeId ? activeTrades.get(tradeId) : null;
}

/**
 * Get trade instance by ID
 * @param {string} tradeId - Trade ID
 * @returns {Object|null} Trade instance or null
 */
function getTradeById(tradeId) {
  return activeTrades.get(tradeId) || null;
}

/**
 * Get all active trades
 * @returns {Array<Object>} List of active trade summaries
 */
function getActiveTrades() {
  const trades = [];
  for (const [tradeId, trade] of activeTrades) {
    trades.push({
      id: tradeId,
      state: trade.state,
      locationId: trade.locationId,
      initiator: {
        characterId: trade.initiator.characterId,
        characterName: trade.initiator.characterName
      },
      target: {
        characterId: trade.target.characterId,
        characterName: trade.target.characterName
      },
      startedAt: trade.startedAt
    });
  }
  return trades;
}

/**
 * Get count of active trades
 * @returns {number} Active trade count
 */
function getActiveTradeCount() {
  return activeTrades.size;
}

/**
 * Validate a character ID
 * @param {number} characterId - Character ID
 * @returns {boolean} True if valid
 */
function validateCharacterId(characterId) {
  return characterId && typeof characterId === 'number' && characterId > 0 && Number.isInteger(characterId);
}

/**
 * Validate trade initiation
 * @param {number} initiatorId - Character ID of the initiator
 * @param {number} targetId - Character ID of the target
 * @param {Object} options - Validation options
 * @param {Object} [options.initiatorData] - Pre-loaded initiator data (for testing)
 * @param {Object} [options.targetData] - Pre-loaded target data (for testing)
 * @param {Function} [options.isOnline] - Override for online check (for testing)
 * @param {Function} [options.getPosition] - Override for position lookup (for testing)
 * @param {Function} [options.isInCombat] - Override for combat check (for testing)
 * @returns {Object} Validation result
 */
function validateTradeInitiation(initiatorId, targetId, options = {}) {
  // Validate initiator ID
  if (!validateCharacterId(initiatorId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.INVALID_INITIATOR,
      message: 'Invalid character ID'
    };
  }

  // Validate target ID
  if (!validateCharacterId(targetId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.INVALID_TARGET,
      message: 'Invalid target character ID'
    };
  }

  // Self trade check
  if (initiatorId === targetId) {
    return {
      valid: false,
      result: TRADE_RESULTS.SELF_TRADE,
      message: 'You cannot trade with yourself'
    };
  }

  // Check if initiator is already in a trade
  if (isCharacterInTrade(initiatorId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.ALREADY_IN_TRADE,
      message: 'You are already in a trade'
    };
  }

  // Check if target is already in a trade
  if (isCharacterInTrade(targetId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.TARGET_IN_TRADE,
      message: 'That player is already in a trade'
    };
  }

  // Check initiator online status
  const isOnline = options.isOnline || ((id) => playerSessionManager.isCharacterOnline(id));

  if (!isOnline(initiatorId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.INITIATOR_NOT_ONLINE,
      message: 'You must be online to trade'
    };
  }

  // Check target online status
  if (!isOnline(targetId)) {
    return {
      valid: false,
      result: TRADE_RESULTS.TARGET_NOT_ONLINE,
      message: 'That player is not online'
    };
  }

  // Check combat status (if disallowed)
  if (!config.allowInCombat) {
    const isInCombat = options.isInCombat || (() => false);

    if (isInCombat(initiatorId)) {
      return {
        valid: false,
        result: TRADE_RESULTS.INITIATOR_IN_COMBAT,
        message: 'You cannot trade while in combat'
      };
    }

    if (isInCombat(targetId)) {
      return {
        valid: false,
        result: TRADE_RESULTS.TARGET_IN_COMBAT,
        message: 'That player is currently in combat'
      };
    }
  }

  // Check same location requirement
  if (config.requireSameLocation) {
    const getPosition = options.getPosition || ((id) => playerPositionTracker.getPosition(id));

    const initiatorPos = getPosition(initiatorId);
    const targetPos = getPosition(targetId);

    if (!initiatorPos || !targetPos) {
      return {
        valid: false,
        result: TRADE_RESULTS.NOT_SAME_LOCATION,
        message: 'Could not determine player locations'
      };
    }

    if (initiatorPos.locationId !== targetPos.locationId) {
      return {
        valid: false,
        result: TRADE_RESULTS.NOT_SAME_LOCATION,
        message: 'You must be in the same location to trade'
      };
    }
  }

  return {
    valid: true,
    result: TRADE_RESULTS.SUCCESS,
    initiatorId,
    targetId
  };
}

/**
 * Initiate a trade between two players
 * @param {number} initiatorId - Character ID of the player initiating the trade
 * @param {number} targetId - Character ID of the target player
 * @param {Object} options - Trade options
 * @param {Object} [options.initiatorData] - Pre-loaded initiator character data (for testing)
 * @param {Object} [options.targetData] - Pre-loaded target character data (for testing)
 * @param {Function} [options.isOnline] - Override for online check (for testing)
 * @param {Function} [options.getPosition] - Override for position lookup (for testing)
 * @param {Function} [options.isInCombat] - Override for combat check (for testing)
 * @param {number} [options.timeout] - Trade request timeout in ms
 * @returns {Object} Trade initiation result
 */
function initiateTrade(initiatorId, targetId, options = {}) {
  // Validate trade initiation
  const validation = validateTradeInitiation(initiatorId, targetId, options);

  if (!validation.valid) {
    return {
      success: false,
      error: validation.message,
      errorCode: validation.result
    };
  }

  // Get character names from options or use defaults
  const initiatorName = (options.initiatorData && options.initiatorData.name) || `Character #${initiatorId}`;
  const targetName = (options.targetData && options.targetData.name) || `Character #${targetId}`;

  // Determine location
  let locationId = null;
  const getPosition = options.getPosition || ((id) => playerPositionTracker.getPosition(id));
  const initiatorPos = getPosition(initiatorId);
  if (initiatorPos) {
    locationId = initiatorPos.locationId;
  }

  // Generate trade ID
  const tradeId = generateTradeId();

  // Create trade instance
  const trade = {
    id: tradeId,
    state: TRADE_STATES.PENDING,
    locationId,
    startedAt: Date.now(),

    // Initiator
    initiator: {
      characterId: initiatorId,
      characterName: initiatorName,
      accepted: false,
      offer: {
        items: [],
        currency: 0
      }
    },

    // Target
    target: {
      characterId: targetId,
      characterName: targetName,
      accepted: false,
      offer: {
        items: [],
        currency: 0
      }
    },

    // Trade log
    log: [{
      action: 'trade_requested',
      message: `${initiatorName} has requested to trade with ${targetName}.`,
      timestamp: Date.now()
    }]
  };

  // Store trade in maps
  activeTrades.set(tradeId, trade);
  characterTradeMap.set(initiatorId, tradeId);
  characterTradeMap.set(targetId, tradeId);

  // Set expiration timer for pending trade
  const timeout = options.timeout || config.tradeTimeout;
  const timer = setTimeout(() => {
    expireTrade(tradeId);
  }, timeout);
  expirationTimers.set(tradeId, timer);

  // Emit trade requested event
  emitEvent(TRADE_EVENTS.TRADE_REQUESTED, {
    tradeId,
    initiatorId,
    targetId,
    initiatorName,
    targetName,
    locationId,
    trade
  });

  return {
    success: true,
    tradeId,
    trade: {
      id: tradeId,
      state: trade.state,
      initiator: {
        characterId: trade.initiator.characterId,
        characterName: trade.initiator.characterName
      },
      target: {
        characterId: trade.target.characterId,
        characterName: trade.target.characterName
      },
      locationId
    },
    message: `Trade request sent to ${targetName}. Waiting for response...`
  };
}

/**
 * Accept a pending trade request
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID accepting the trade
 * @returns {Object} Acceptance result
 */
function acceptTrade(tradeId, characterId) {
  const trade = activeTrades.get(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: TRADE_RESULTS.TRADE_NOT_FOUND
    };
  }

  // Only the target can accept
  if (trade.target.characterId !== characterId) {
    return {
      success: false,
      error: 'Only the trade target can accept the request',
      errorCode: TRADE_RESULTS.NOT_PARTICIPANT
    };
  }

  if (trade.state !== TRADE_STATES.PENDING) {
    return {
      success: false,
      error: 'Trade is not in a pending state',
      errorCode: TRADE_RESULTS.INVALID_STATE
    };
  }

  // Clear expiration timer
  const timer = expirationTimers.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    expirationTimers.delete(tradeId);
  }

  // Update trade state
  trade.state = TRADE_STATES.ACTIVE;
  trade.acceptedAt = Date.now();

  trade.log.push({
    action: 'trade_accepted',
    message: `${trade.target.characterName} accepted the trade request.`,
    timestamp: Date.now()
  });

  // Emit accepted event
  emitEvent(TRADE_EVENTS.TRADE_ACCEPTED, {
    tradeId,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    trade
  });

  return {
    success: true,
    tradeId,
    trade: {
      id: tradeId,
      state: trade.state,
      initiator: {
        characterId: trade.initiator.characterId,
        characterName: trade.initiator.characterName
      },
      target: {
        characterId: trade.target.characterId,
        characterName: trade.target.characterName
      }
    },
    message: `Trade accepted! You are now trading with ${trade.initiator.characterName}.`
  };
}

/**
 * Reject a pending trade request
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID rejecting the trade
 * @returns {Object} Rejection result
 */
function rejectTrade(tradeId, characterId) {
  const trade = activeTrades.get(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: TRADE_RESULTS.TRADE_NOT_FOUND
    };
  }

  // Only the target can reject
  if (trade.target.characterId !== characterId) {
    return {
      success: false,
      error: 'Only the trade target can reject the request',
      errorCode: TRADE_RESULTS.NOT_PARTICIPANT
    };
  }

  if (trade.state !== TRADE_STATES.PENDING) {
    return {
      success: false,
      error: 'Trade is not in a pending state',
      errorCode: TRADE_RESULTS.INVALID_STATE
    };
  }

  // Clear expiration timer
  const timer = expirationTimers.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    expirationTimers.delete(tradeId);
  }

  // Update state
  trade.state = TRADE_STATES.REJECTED;
  trade.endedAt = Date.now();
  trade.endReason = 'rejected';

  trade.log.push({
    action: 'trade_rejected',
    message: `${trade.target.characterName} rejected the trade request.`,
    timestamp: Date.now()
  });

  // Remove from maps
  characterTradeMap.delete(trade.initiator.characterId);
  characterTradeMap.delete(trade.target.characterId);
  activeTrades.delete(tradeId);

  // Emit rejected event
  emitEvent(TRADE_EVENTS.TRADE_REJECTED, {
    tradeId,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    rejectedBy: characterId,
    trade
  });

  return {
    success: true,
    tradeId,
    message: `Trade request rejected.`
  };
}

/**
 * Cancel an active or pending trade
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID cancelling the trade
 * @returns {Object} Cancellation result
 */
function cancelTrade(tradeId, characterId) {
  const trade = activeTrades.get(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: TRADE_RESULTS.TRADE_NOT_FOUND
    };
  }

  // Must be a participant
  if (trade.initiator.characterId !== characterId && trade.target.characterId !== characterId) {
    return {
      success: false,
      error: 'You are not part of this trade',
      errorCode: TRADE_RESULTS.NOT_PARTICIPANT
    };
  }

  if (trade.state !== TRADE_STATES.PENDING && trade.state !== TRADE_STATES.ACTIVE) {
    return {
      success: false,
      error: 'Trade cannot be cancelled in its current state',
      errorCode: TRADE_RESULTS.INVALID_STATE
    };
  }

  // Clear expiration timer
  const timer = expirationTimers.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    expirationTimers.delete(tradeId);
  }

  // Determine who cancelled
  const cancellerName = trade.initiator.characterId === characterId
    ? trade.initiator.characterName
    : trade.target.characterName;

  // Update state
  trade.state = TRADE_STATES.CANCELLED;
  trade.endedAt = Date.now();
  trade.endReason = 'cancelled';
  trade.cancelledBy = characterId;

  trade.log.push({
    action: 'trade_cancelled',
    message: `${cancellerName} cancelled the trade.`,
    timestamp: Date.now()
  });

  // Remove from maps
  characterTradeMap.delete(trade.initiator.characterId);
  characterTradeMap.delete(trade.target.characterId);
  activeTrades.delete(tradeId);

  // Emit cancelled event
  emitEvent(TRADE_EVENTS.TRADE_CANCELLED, {
    tradeId,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    cancelledBy: characterId,
    cancellerName,
    trade
  });

  return {
    success: true,
    tradeId,
    cancelledBy: characterId,
    cancellerName,
    message: `Trade cancelled by ${cancellerName}.`
  };
}

/**
 * Expire a pending trade (called by timeout)
 * @param {string} tradeId - Trade ID
 */
function expireTrade(tradeId) {
  const trade = activeTrades.get(tradeId);
  if (!trade || trade.state !== TRADE_STATES.PENDING) {
    return;
  }

  // Update state
  trade.state = TRADE_STATES.EXPIRED;
  trade.endedAt = Date.now();
  trade.endReason = 'expired';

  trade.log.push({
    action: 'trade_expired',
    message: `Trade request expired.`,
    timestamp: Date.now()
  });

  // Remove from maps
  characterTradeMap.delete(trade.initiator.characterId);
  characterTradeMap.delete(trade.target.characterId);
  activeTrades.delete(tradeId);

  // Clear timer reference
  expirationTimers.delete(tradeId);

  // Emit expired event
  emitEvent(TRADE_EVENTS.TRADE_EXPIRED, {
    tradeId,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    trade
  });
}

/**
 * Format trade status for display
 * @param {string} tradeId - Trade ID
 * @returns {string} Formatted status
 */
function formatTradeStatus(tradeId) {
  const trade = activeTrades.get(tradeId);
  if (!trade) {
    return 'No active trade.';
  }

  const lines = [
    `=== TRADE ===`,
    `Status: ${trade.state}`,
    ``,
    `${trade.initiator.characterName}'s offer:`,
    `  Items: ${trade.initiator.offer.items.length > 0 ? trade.initiator.offer.items.map(i => i.name || `Item #${i.itemId}`).join(', ') : '(none)'}`,
    `  Currency: ${trade.initiator.offer.currency} copper`,
    ``,
    `${trade.target.characterName}'s offer:`,
    `  Items: ${trade.target.offer.items.length > 0 ? trade.target.offer.items.map(i => i.name || `Item #${i.itemId}`).join(', ') : '(none)'}`,
    `  Currency: ${trade.target.offer.currency} copper`,
    ``,
    `Initiator accepted: ${trade.initiator.accepted ? 'Yes' : 'No'}`,
    `Target accepted: ${trade.target.accepted ? 'Yes' : 'No'}`
  ];

  return lines.join('\n');
}

/**
 * Format trade initiation message
 * @param {Object} tradeResult - Result from initiateTrade
 * @returns {string} Formatted message
 */
function formatTradeInitiationMessage(tradeResult) {
  if (!tradeResult) {
    return 'Invalid trade result.';
  }

  if (!tradeResult.success) {
    return tradeResult.error || 'Trade initiation failed.';
  }

  return tradeResult.message;
}

/**
 * Get operational stats
 * @returns {Object} Stats
 */
function getStats() {
  return {
    activeTrades: activeTrades.size,
    playersInTrade: characterTradeMap.size,
    pendingTimers: expirationTimers.size
  };
}

/**
 * Reset all trade state (for testing)
 */
function reset() {
  // Clear all timers
  for (const timer of expirationTimers.values()) {
    clearTimeout(timer);
  }

  activeTrades.clear();
  characterTradeMap.clear();
  expirationTimers.clear();
  eventListeners.clear();
  tradeIdCounter = 0;

  config = {
    tradeTimeout: DEFAULT_TRADE_TIMEOUT,
    requireSameLocation: true,
    allowInCombat: false
  };
}

/**
 * Register a mock trade for testing
 * @param {Object} trade - Trade object to register
 */
function _registerTestTrade(trade) {
  if (!trade || !trade.id) {
    throw new Error('Trade must have an id');
  }
  activeTrades.set(trade.id, trade);
  if (trade.initiator && trade.initiator.characterId) {
    characterTradeMap.set(trade.initiator.characterId, trade.id);
  }
  if (trade.target && trade.target.characterId) {
    characterTradeMap.set(trade.target.characterId, trade.id);
  }
}

module.exports = {
  // Constants
  TRADE_STATES,
  TRADE_RESULTS,
  TRADE_EVENTS,
  DEFAULT_TRADE_TIMEOUT,

  // Configuration
  configure,
  getConfig,

  // Core functions
  initiateTrade,
  acceptTrade,
  rejectTrade,
  cancelTrade,
  expireTrade,
  validateTradeInitiation,

  // Trade lookup
  isCharacterInTrade,
  getCharacterTrade,
  getTradeById,
  getActiveTrades,
  getActiveTradeCount,

  // Events
  on,
  off,

  // Utilities
  getStats,
  reset,
  formatTradeStatus,
  formatTradeInitiationMessage,
  generateTradeId,

  // Testing utilities
  _registerTestTrade
};
