/**
 * Trade Completion Service
 * Handles the final step of a trade: swapping items and currency between players
 * after both have accepted and validation passes.
 */

const tradeInitiationService = require('./tradeInitiationService');
const tradeValidationService = require('./tradeValidationService');

const { TRADE_STATES, TRADE_EVENTS } = tradeInitiationService;

/**
 * Completion result codes
 */
const COMPLETION_RESULTS = {
  SUCCESS: 'success',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state',
  NOT_BOTH_ACCEPTED: 'not_both_accepted',
  VALIDATION_FAILED: 'validation_failed',
  TRANSFER_FAILED: 'transfer_failed',
  ALREADY_COMPLETING: 'already_completing'
};

/**
 * Completion events
 */
const COMPLETION_EVENTS = {
  TRADE_COMPLETING: 'trade_completing',
  TRADE_COMPLETED: 'trade_completed',
  TRADE_COMPLETION_FAILED: 'trade_completion_failed'
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Track trades currently being completed to prevent double-completion
 * @type {Set<string>}
 */
const completingTrades = new Set();

/**
 * Configuration
 */
let config = {
  requireValidation: true,     // Run validation before completing
  requireBothAccepted: true    // Both parties must have accepted
};

/**
 * Pluggable dependency providers for executing the actual transfers
 */
let providers = {
  /**
   * Transfer an item from one character to another
   * @param {number} fromCharacterId
   * @param {number} toCharacterId
   * @param {number} itemId
   * @param {number} quantity
   * @returns {Object} { success: boolean, error?: string }
   */
  transferItem: null,

  /**
   * Transfer currency from one character to another
   * @param {number} fromCharacterId
   * @param {number} toCharacterId
   * @param {number} amount - Amount in copper
   * @returns {Object} { success: boolean, error?: string }
   */
  transferCurrency: null
};

/**
 * Configure the trade completion service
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
 * Set dependency providers
 * @param {Object} newProviders - Provider functions
 */
function setProviders(newProviders = {}) {
  providers = { ...providers, ...newProviders };
}

/**
 * Get current providers
 * @returns {Object} Current providers
 */
function getProviders() {
  return { ...providers };
}

/**
 * Emit a completion event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeCompletion] Event listener error:`, error);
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
 * Transfer items from one participant's offer to the other participant
 * @param {number} fromId - Character giving the items
 * @param {number} toId - Character receiving the items
 * @param {Array} items - Items to transfer
 * @returns {Object} { success, transferred, errors }
 */
function transferItems(fromId, toId, items) {
  if (!providers.transferItem) {
    // No provider = skip item transfer (items remain with original owners)
    return { success: true, transferred: [], errors: [], skipped: true };
  }

  if (items.length === 0) {
    return { success: true, transferred: [], errors: [] };
  }

  const transferred = [];
  const errors = [];

  for (const item of items) {
    const result = providers.transferItem(fromId, toId, item.itemId, item.quantity || 1);
    if (result && result.success) {
      transferred.push({
        itemId: item.itemId,
        name: item.name || `Item #${item.itemId}`,
        quantity: item.quantity || 1
      });
    } else {
      errors.push({
        itemId: item.itemId,
        name: item.name || `Item #${item.itemId}`,
        quantity: item.quantity || 1,
        error: (result && result.error) || 'Transfer failed'
      });
    }
  }

  return {
    success: errors.length === 0,
    transferred,
    errors
  };
}

/**
 * Transfer currency between two characters
 * @param {number} fromId - Character giving currency
 * @param {number} toId - Character receiving currency
 * @param {number} amount - Amount in copper
 * @returns {Object} { success, amount, error? }
 */
function transferCurrency(fromId, toId, amount) {
  if (!providers.transferCurrency) {
    return { success: true, amount, skipped: true };
  }

  if (amount <= 0) {
    return { success: true, amount: 0 };
  }

  const result = providers.transferCurrency(fromId, toId, amount);
  if (result && result.success) {
    return { success: true, amount };
  }

  return {
    success: false,
    amount,
    error: (result && result.error) || 'Currency transfer failed'
  };
}

/**
 * Complete a trade - swap items and currency between both parties
 * @param {string} tradeId - Trade ID
 * @param {number} [requestingCharacterId] - Optional character ID triggering completion
 * @returns {Object} Completion result
 */
function completeTrade(tradeId, requestingCharacterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: COMPLETION_RESULTS.TRADE_NOT_FOUND
    };
  }

  // Verify participant if specified
  if (requestingCharacterId !== undefined) {
    const participant = getParticipantSide(trade, requestingCharacterId);
    if (!participant) {
      return {
        success: false,
        error: 'You are not part of this trade',
        errorCode: COMPLETION_RESULTS.NOT_PARTICIPANT
      };
    }
  }

  // Must be in ACTIVE state
  if (trade.state !== TRADE_STATES.ACTIVE) {
    return {
      success: false,
      error: 'Trade is not in an active state',
      errorCode: COMPLETION_RESULTS.INVALID_STATE
    };
  }

  // Check both accepted
  if (config.requireBothAccepted) {
    if (!trade.initiator.accepted || !trade.target.accepted) {
      return {
        success: false,
        error: 'Both parties must accept before the trade can be completed',
        errorCode: COMPLETION_RESULTS.NOT_BOTH_ACCEPTED
      };
    }
  }

  // Prevent double-completion
  if (completingTrades.has(tradeId)) {
    return {
      success: false,
      error: 'Trade is already being completed',
      errorCode: COMPLETION_RESULTS.ALREADY_COMPLETING
    };
  }

  // Run validation if configured
  if (config.requireValidation) {
    const validationResult = tradeValidationService.validateTrade(tradeId);
    if (!validationResult.success || !validationResult.valid) {
      trade.log.push({
        action: 'completion_failed',
        message: `Trade completion failed: validation did not pass. ${validationResult.error || validationResult.errors?.map(e => e.message).join('; ') || ''}`,
        timestamp: Date.now()
      });

      emitEvent(COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, {
        tradeId,
        reason: 'validation_failed',
        validationResult,
        trade
      });

      return {
        success: false,
        error: 'Trade validation failed. Items or currency may have changed.',
        errorCode: COMPLETION_RESULTS.VALIDATION_FAILED,
        validationResult
      };
    }
  }

  // Mark as completing
  completingTrades.add(tradeId);

  // Emit completing event
  emitEvent(COMPLETION_EVENTS.TRADE_COMPLETING, {
    tradeId,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    trade
  });

  trade.log.push({
    action: 'trade_completing',
    message: 'Trade completion in progress. Transferring items and currency...',
    timestamp: Date.now()
  });

  const transferResults = {
    initiatorToTarget: { items: null, currency: null },
    targetToInitiator: { items: null, currency: null }
  };

  const allErrors = [];

  // Transfer initiator's offered items to target
  const initItemResult = transferItems(
    trade.initiator.characterId,
    trade.target.characterId,
    trade.initiator.offer.items
  );
  transferResults.initiatorToTarget.items = initItemResult;
  if (!initItemResult.success) {
    allErrors.push(...initItemResult.errors.map(e => `${e.name}: ${e.error}`));
  }

  // Transfer target's offered items to initiator
  const targetItemResult = transferItems(
    trade.target.characterId,
    trade.initiator.characterId,
    trade.target.offer.items
  );
  transferResults.targetToInitiator.items = targetItemResult;
  if (!targetItemResult.success) {
    allErrors.push(...targetItemResult.errors.map(e => `${e.name}: ${e.error}`));
  }

  // Transfer initiator's offered currency to target
  const initCurrencyResult = transferCurrency(
    trade.initiator.characterId,
    trade.target.characterId,
    trade.initiator.offer.currency
  );
  transferResults.initiatorToTarget.currency = initCurrencyResult;
  if (!initCurrencyResult.success) {
    allErrors.push(`Currency transfer (${trade.initiator.characterName} -> ${trade.target.characterName}): ${initCurrencyResult.error}`);
  }

  // Transfer target's offered currency to initiator
  const targetCurrencyResult = transferCurrency(
    trade.target.characterId,
    trade.initiator.characterId,
    trade.target.offer.currency
  );
  transferResults.targetToInitiator.currency = targetCurrencyResult;
  if (!targetCurrencyResult.success) {
    allErrors.push(`Currency transfer (${trade.target.characterName} -> ${trade.initiator.characterName}): ${targetCurrencyResult.error}`);
  }

  // Remove from completing set
  completingTrades.delete(tradeId);

  // Check for transfer failures
  if (allErrors.length > 0) {
    trade.log.push({
      action: 'completion_failed',
      message: `Trade completion failed during transfers: ${allErrors.join('; ')}`,
      timestamp: Date.now()
    });

    emitEvent(COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, {
      tradeId,
      reason: 'transfer_failed',
      errors: allErrors,
      transferResults,
      trade
    });

    return {
      success: false,
      error: 'One or more transfers failed during trade completion',
      errorCode: COMPLETION_RESULTS.TRANSFER_FAILED,
      errors: allErrors,
      transferResults
    };
  }

  // Build summary of what was exchanged (before cleanup modifies state)
  const summary = buildTradeSummary(trade, transferResults);

  // Snapshot trade data before cleanup
  const initiatorData = {
    characterId: trade.initiator.characterId,
    characterName: trade.initiator.characterName,
    gave: {
      items: [...trade.initiator.offer.items],
      currency: trade.initiator.offer.currency
    },
    received: {
      items: [...trade.target.offer.items],
      currency: trade.target.offer.currency
    }
  };
  const targetData = {
    characterId: trade.target.characterId,
    characterName: trade.target.characterName,
    gave: {
      items: [...trade.target.offer.items],
      currency: trade.target.offer.currency
    },
    received: {
      items: [...trade.initiator.offer.items],
      currency: trade.initiator.offer.currency
    }
  };

  // Log completion before cleanup removes trade from maps
  trade.log.push({
    action: 'trade_completed',
    message: `Trade completed successfully between ${trade.initiator.characterName} and ${trade.target.characterName}.`,
    timestamp: Date.now()
  });

  // Clean up from initiation service maps (removes from activeTrades and characterTradeMap)
  // cancelTrade sets state to CANCELLED, but we override it after since the trade
  // is already removed from the maps and no longer accessible via getTradeById
  tradeInitiationService.cancelTrade(tradeId, trade.initiator.characterId);

  // Override the state to COMPLETED (cancelTrade set it to CANCELLED)
  trade.state = TRADE_STATES.COMPLETED;
  trade.completedAt = Date.now();
  trade.endedAt = Date.now();
  trade.endReason = 'completed';

  // Emit completion events
  emitEvent(COMPLETION_EVENTS.TRADE_COMPLETED, {
    tradeId,
    initiatorId: initiatorData.characterId,
    targetId: targetData.characterId,
    initiatorName: initiatorData.characterName,
    targetName: targetData.characterName,
    initiatorOffer: initiatorData.gave,
    targetOffer: targetData.gave,
    summary,
    transferResults,
    trade
  });

  return {
    success: true,
    tradeId,
    initiator: initiatorData,
    target: targetData,
    summary,
    transferResults,
    message: `Trade completed successfully! ${initiatorData.characterName} and ${targetData.characterName} have exchanged items and currency.`
  };
}

/**
 * Build a summary of what was exchanged in the trade
 * @param {Object} trade - Trade object
 * @param {Object} transferResults - Transfer results
 * @returns {Object} Trade summary
 */
function buildTradeSummary(trade, transferResults) {
  const initiatorGaveItems = trade.initiator.offer.items.map(i => ({
    itemId: i.itemId,
    name: i.name || `Item #${i.itemId}`,
    quantity: i.quantity || 1
  }));

  const targetGaveItems = trade.target.offer.items.map(i => ({
    itemId: i.itemId,
    name: i.name || `Item #${i.itemId}`,
    quantity: i.quantity || 1
  }));

  return {
    initiator: {
      characterId: trade.initiator.characterId,
      characterName: trade.initiator.characterName,
      gave: {
        items: initiatorGaveItems,
        currency: trade.initiator.offer.currency
      },
      received: {
        items: targetGaveItems,
        currency: trade.target.offer.currency
      }
    },
    target: {
      characterId: trade.target.characterId,
      characterName: trade.target.characterName,
      gave: {
        items: targetGaveItems,
        currency: trade.target.offer.currency
      },
      received: {
        items: initiatorGaveItems,
        currency: trade.initiator.offer.currency
      }
    },
    totalItemsExchanged: initiatorGaveItems.length + targetGaveItems.length,
    totalCurrencyExchanged: trade.initiator.offer.currency + trade.target.offer.currency
  };
}

/**
 * Format trade completion result for display
 * @param {Object} result - Result from completeTrade
 * @returns {string} Formatted display
 */
function formatCompletionResult(result) {
  if (!result) {
    return 'No completion result.';
  }

  if (!result.success) {
    return result.error || 'Trade completion failed.';
  }

  const lines = [
    '=== TRADE COMPLETED ===',
    ''
  ];

  // What initiator gave/received
  lines.push(`${result.initiator.characterName} gave:`);
  if (result.initiator.gave.items.length > 0) {
    for (const item of result.initiator.gave.items) {
      lines.push(`  - ${item.name || `Item #${item.itemId}`} x${item.quantity || 1}`);
    }
  } else {
    lines.push('  (no items)');
  }
  if (result.initiator.gave.currency > 0) {
    lines.push(`  Currency: ${result.initiator.gave.currency} copper`);
  }

  lines.push('');

  lines.push(`${result.target.characterName} gave:`);
  if (result.target.gave.items.length > 0) {
    for (const item of result.target.gave.items) {
      lines.push(`  - ${item.name || `Item #${item.itemId}`} x${item.quantity || 1}`);
    }
  } else {
    lines.push('  (no items)');
  }
  if (result.target.gave.currency > 0) {
    lines.push(`  Currency: ${result.target.gave.currency} copper`);
  }

  lines.push('');
  lines.push('========================');

  return lines.join('\n');
}

/**
 * Check if a trade is currently being completed
 * @param {string} tradeId - Trade ID
 * @returns {boolean}
 */
function isCompleting(tradeId) {
  return completingTrades.has(tradeId);
}

/**
 * Reset the trade completion service (for testing)
 */
function reset() {
  eventListeners.clear();
  completingTrades.clear();
  config = {
    requireValidation: true,
    requireBothAccepted: true
  };
  providers = {
    transferItem: null,
    transferCurrency: null
  };
}

module.exports = {
  // Constants
  COMPLETION_RESULTS,
  COMPLETION_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Provider management
  setProviders,
  getProviders,

  // Core functions
  completeTrade,

  // Query functions
  isCompleting,

  // Events
  on,
  off,

  // Utilities
  formatCompletionResult,
  buildTradeSummary,
  reset
};
