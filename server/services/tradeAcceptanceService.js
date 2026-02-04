/**
 * Trade Acceptance/Rejection Service
 * Handles accepting and rejecting trade offers during active trades
 * When both players accept, the trade is ready for completion
 */

const tradeInitiationService = require('./tradeInitiationService');

const { TRADE_STATES, TRADE_EVENTS } = tradeInitiationService;

/**
 * Acceptance result codes
 */
const ACCEPTANCE_RESULTS = {
  SUCCESS: 'success',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state',
  ALREADY_ACCEPTED: 'already_accepted',
  NOT_ACCEPTED: 'not_accepted',
  EMPTY_OFFER: 'empty_offer'
};

/**
 * Acceptance events
 */
const ACCEPTANCE_EVENTS = {
  OFFER_ACCEPTED: 'offer_accepted',
  OFFER_UNACCEPTED: 'offer_unaccepted',
  BOTH_ACCEPTED: 'both_accepted',
  OFFER_REJECTED: 'offer_rejected'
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
  requireNonEmptyOffer: false // If true, at least one side must offer something
};

/**
 * Configure the acceptance service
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
 * Emit an event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeAcceptance] Event listener error:`, error);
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
 * Get the participant side (initiator or target) for a character in a trade
 * @param {Object} trade - Trade object
 * @param {number} characterId - Character ID
 * @returns {Object|null} The participant side or null if not found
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
 * Get the other participant side
 * @param {Object} trade - Trade object
 * @param {number} characterId - Character ID
 * @returns {Object|null} The other participant side or null
 */
function getOtherSide(trade, characterId) {
  if (trade.initiator.characterId === characterId) {
    return trade.target;
  }
  if (trade.target.characterId === characterId) {
    return trade.initiator;
  }
  return null;
}

/**
 * Validate trade access for acceptance operations
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID
 * @returns {Object} Validation result
 */
function validateTradeAccess(tradeId, characterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      valid: false,
      result: ACCEPTANCE_RESULTS.TRADE_NOT_FOUND,
      message: 'Trade not found'
    };
  }

  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      valid: false,
      result: ACCEPTANCE_RESULTS.NOT_PARTICIPANT,
      message: 'You are not part of this trade'
    };
  }

  if (trade.state !== TRADE_STATES.ACTIVE) {
    return {
      valid: false,
      result: ACCEPTANCE_RESULTS.INVALID_STATE,
      message: 'Trade is not in an active state'
    };
  }

  return {
    valid: true,
    trade,
    participant,
    otherSide: getOtherSide(trade, characterId)
  };
}

/**
 * Check if a trade has any offers (at least one side offering something)
 * @param {Object} trade - Trade object
 * @returns {boolean} True if trade has offers
 */
function tradeHasOffers(trade) {
  const initiatorHasOffer = trade.initiator.offer.items.length > 0 || trade.initiator.offer.currency > 0;
  const targetHasOffer = trade.target.offer.items.length > 0 || trade.target.offer.currency > 0;
  return initiatorHasOffer || targetHasOffer;
}

/**
 * Accept the current trade offers (mark yourself as accepting)
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID accepting the trade offers
 * @returns {Object} Result of the operation
 */
function acceptOffer(tradeId, characterId) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  const { trade, participant, otherSide } = access;

  // Check if already accepted
  if (participant.accepted) {
    return {
      success: false,
      error: 'You have already accepted the trade offers',
      errorCode: ACCEPTANCE_RESULTS.ALREADY_ACCEPTED
    };
  }

  // Check if trade has offers (if required)
  if (config.requireNonEmptyOffer && !tradeHasOffers(trade)) {
    return {
      success: false,
      error: 'Cannot accept a trade with no offers from either side',
      errorCode: ACCEPTANCE_RESULTS.EMPTY_OFFER
    };
  }

  // Mark as accepted
  participant.accepted = true;

  // Log the action
  trade.log.push({
    action: 'offer_accepted',
    characterId,
    message: `${participant.characterName} accepted the trade offers.`,
    timestamp: Date.now()
  });

  // Check if both have accepted
  const bothAccepted = participant.accepted && otherSide.accepted;

  // Emit offer accepted event
  emitEvent(ACCEPTANCE_EVENTS.OFFER_ACCEPTED, {
    tradeId,
    characterId,
    characterName: participant.characterName,
    bothAccepted,
    trade
  });

  // If both accepted, emit the both_accepted event
  if (bothAccepted) {
    trade.log.push({
      action: 'both_accepted',
      message: `Both ${trade.initiator.characterName} and ${trade.target.characterName} have accepted. Trade is ready for completion.`,
      timestamp: Date.now()
    });

    emitEvent(ACCEPTANCE_EVENTS.BOTH_ACCEPTED, {
      tradeId,
      initiatorId: trade.initiator.characterId,
      targetId: trade.target.characterId,
      initiatorOffer: {
        items: [...trade.initiator.offer.items],
        currency: trade.initiator.offer.currency
      },
      targetOffer: {
        items: [...trade.target.offer.items],
        currency: trade.target.offer.currency
      },
      trade
    });
  }

  return {
    success: true,
    tradeId,
    characterId,
    characterName: participant.characterName,
    bothAccepted,
    message: bothAccepted
      ? `Both players have accepted! Trade is ready for completion.`
      : `You accepted the trade offers. Waiting for ${otherSide.characterName} to accept.`
  };
}

/**
 * Unaccept (withdraw acceptance of) trade offers
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID withdrawing acceptance
 * @returns {Object} Result of the operation
 */
function unacceptOffer(tradeId, characterId) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  const { trade, participant } = access;

  // Check if already not accepted
  if (!participant.accepted) {
    return {
      success: false,
      error: 'You have not accepted the trade offers',
      errorCode: ACCEPTANCE_RESULTS.NOT_ACCEPTED
    };
  }

  // Remove acceptance
  participant.accepted = false;

  // Log the action
  trade.log.push({
    action: 'offer_unaccepted',
    characterId,
    message: `${participant.characterName} withdrew their acceptance of the trade offers.`,
    timestamp: Date.now()
  });

  // Emit event
  emitEvent(ACCEPTANCE_EVENTS.OFFER_UNACCEPTED, {
    tradeId,
    characterId,
    characterName: participant.characterName,
    trade
  });

  return {
    success: true,
    tradeId,
    characterId,
    characterName: participant.characterName,
    message: `You withdrew your acceptance of the trade offers.`
  };
}

/**
 * Reject trade offers and cancel the trade entirely
 * This is different from unaccepting - it ends the trade
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID rejecting the trade
 * @returns {Object} Result of the operation
 */
function rejectOffer(tradeId, characterId) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  const { trade, participant } = access;

  // Log the rejection before cancelling
  trade.log.push({
    action: 'offer_rejected',
    characterId,
    message: `${participant.characterName} rejected the trade offers.`,
    timestamp: Date.now()
  });

  // Emit rejection event
  emitEvent(ACCEPTANCE_EVENTS.OFFER_REJECTED, {
    tradeId,
    characterId,
    characterName: participant.characterName,
    trade
  });

  // Cancel the trade using the initiation service
  const cancelResult = tradeInitiationService.cancelTrade(tradeId, characterId);

  return {
    success: true,
    tradeId,
    characterId,
    characterName: participant.characterName,
    cancelled: cancelResult.success,
    message: `${participant.characterName} rejected the trade offers. Trade cancelled.`
  };
}

/**
 * Get acceptance status of a trade
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID (must be a participant)
 * @returns {Object} Acceptance status
 */
function getAcceptanceStatus(tradeId, characterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: ACCEPTANCE_RESULTS.TRADE_NOT_FOUND
    };
  }

  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      success: false,
      error: 'You are not part of this trade',
      errorCode: ACCEPTANCE_RESULTS.NOT_PARTICIPANT
    };
  }

  const otherSide = getOtherSide(trade, characterId);

  return {
    success: true,
    tradeId,
    state: trade.state,
    yourAccepted: participant.accepted,
    otherAccepted: otherSide.accepted,
    bothAccepted: participant.accepted && otherSide.accepted,
    yourName: participant.characterName,
    otherName: otherSide.characterName
  };
}

/**
 * Check if both participants have accepted
 * @param {string} tradeId - Trade ID
 * @returns {boolean} True if both accepted
 */
function areBothAccepted(tradeId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) return false;
  return trade.initiator.accepted && trade.target.accepted;
}

/**
 * Format acceptance status for display
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID viewing the status
 * @returns {string} Formatted status
 */
function formatAcceptanceStatus(tradeId, characterId) {
  const status = getAcceptanceStatus(tradeId, characterId);
  if (!status.success) {
    return status.error;
  }

  const lines = [
    `=== TRADE ACCEPTANCE STATUS ===`,
    `Trade: ${status.state}`,
    `${status.yourName}: ${status.yourAccepted ? 'ACCEPTED' : 'Not accepted'}`,
    `${status.otherName}: ${status.otherAccepted ? 'ACCEPTED' : 'Not accepted'}`,
    ``
  ];

  if (status.bothAccepted) {
    lines.push(`Both players have accepted! Trade is ready for completion.`);
  } else if (status.yourAccepted) {
    lines.push(`Waiting for ${status.otherName} to accept.`);
  } else if (status.otherAccepted) {
    lines.push(`${status.otherName} has accepted. Use 'accept' to confirm the trade.`);
  } else {
    lines.push(`Neither player has accepted yet. Review offers and use 'accept' to confirm.`);
  }

  lines.push(`===============================`);

  return lines.join('\n');
}

/**
 * Reset the acceptance service (for testing)
 */
function reset() {
  eventListeners.clear();
  config = {
    requireNonEmptyOffer: false
  };
}

module.exports = {
  // Constants
  ACCEPTANCE_RESULTS,
  ACCEPTANCE_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Core functions
  acceptOffer,
  unacceptOffer,
  rejectOffer,

  // Query functions
  getAcceptanceStatus,
  areBothAccepted,

  // Events
  on,
  off,

  // Utilities
  formatAcceptanceStatus,
  reset
};
