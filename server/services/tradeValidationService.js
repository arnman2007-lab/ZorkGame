/**
 * Trade Validation Service
 * Validates that both parties in a trade have the items and inventory space
 * required to complete the trade before it is finalized.
 */

const tradeInitiationService = require('./tradeInitiationService');
const tradeOfferService = require('./tradeOfferService');

const { TRADE_STATES } = tradeInitiationService;

/**
 * Validation result codes
 */
const VALIDATION_RESULTS = {
  SUCCESS: 'success',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state',
  INITIATOR_MISSING_ITEMS: 'initiator_missing_items',
  TARGET_MISSING_ITEMS: 'target_missing_items',
  INITIATOR_INSUFFICIENT_CURRENCY: 'initiator_insufficient_currency',
  TARGET_INSUFFICIENT_CURRENCY: 'target_insufficient_currency',
  INITIATOR_INVENTORY_FULL: 'initiator_inventory_full',
  TARGET_INVENTORY_FULL: 'target_inventory_full',
  INITIATOR_OVERWEIGHT: 'initiator_overweight',
  TARGET_OVERWEIGHT: 'target_overweight',
  EMPTY_TRADE: 'empty_trade'
};

/**
 * Validation events
 */
const VALIDATION_EVENTS = {
  VALIDATION_PASSED: 'validation_passed',
  VALIDATION_FAILED: 'validation_failed'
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
  requireNonEmptyTrade: true,  // At least one side must offer something
  checkWeight: true,           // Validate weight capacity
  checkSlots: true,            // Validate inventory slot availability
  checkCurrency: true,         // Validate currency balances
  checkItems: true             // Validate item ownership
};

/**
 * Pluggable dependency providers (for testing)
 */
let providers = {
  /**
   * Check if a character has a specific item
   * @param {number} characterId
   * @param {number} itemId
   * @param {number} quantity
   * @returns {Object} { hasItem: boolean, quantity: number }
   */
  hasItem: null,

  /**
   * Get character's currency balance in copper
   * @param {number} characterId
   * @returns {number} Balance in copper
   */
  getCurrencyBalance: null,

  /**
   * Get available inventory slot count for a character
   * @param {number} characterId
   * @returns {number} Number of available slots
   */
  getAvailableSlotCount: null,

  /**
   * Get inventory weight info for a character
   * @param {number} characterId
   * @returns {Object} { totalWeight, maxWeight, remainingCapacity }
   */
  getInventoryWeight: null,

  /**
   * Get the weight of an item
   * @param {number} itemId
   * @returns {number} Item weight
   */
  getItemWeight: null
};

/**
 * Configure the trade validation service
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
 * Set dependency providers (for testing or custom integrations)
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
 * Emit a validation event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeValidation] Event listener error:`, error);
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
 * Validate that a player has all the items they've offered in the trade
 * @param {number} characterId - Character ID
 * @param {Array} offeredItems - Items the player offered
 * @returns {Object} { valid, missingItems }
 */
function validateItemOwnership(characterId, offeredItems) {
  if (!config.checkItems || !providers.hasItem) {
    return { valid: true, missingItems: [] };
  }

  if (offeredItems.length === 0) {
    return { valid: true, missingItems: [] };
  }

  const missingItems = [];

  for (const item of offeredItems) {
    const result = providers.hasItem(characterId, item.itemId, item.quantity || 1);
    if (!result || !result.hasItem) {
      missingItems.push({
        itemId: item.itemId,
        name: item.name || `Item #${item.itemId}`,
        requiredQuantity: item.quantity || 1,
        availableQuantity: (result && result.quantity) || 0
      });
    } else if (result.quantity < (item.quantity || 1)) {
      missingItems.push({
        itemId: item.itemId,
        name: item.name || `Item #${item.itemId}`,
        requiredQuantity: item.quantity || 1,
        availableQuantity: result.quantity
      });
    }
  }

  return {
    valid: missingItems.length === 0,
    missingItems
  };
}

/**
 * Validate that a player has enough currency for what they've offered
 * @param {number} characterId - Character ID
 * @param {number} offeredCurrency - Currency amount offered (in copper)
 * @returns {Object} { valid, balance, shortfall }
 */
function validateCurrencyBalance(characterId, offeredCurrency) {
  if (!config.checkCurrency || !providers.getCurrencyBalance) {
    return { valid: true, balance: 0, shortfall: 0 };
  }

  if (offeredCurrency <= 0) {
    return { valid: true, balance: 0, shortfall: 0 };
  }

  const balance = providers.getCurrencyBalance(characterId);

  if (balance < offeredCurrency) {
    return {
      valid: false,
      balance,
      shortfall: offeredCurrency - balance
    };
  }

  return {
    valid: true,
    balance,
    shortfall: 0
  };
}

/**
 * Validate that a player has enough inventory slots to receive items
 * @param {number} characterId - Character ID
 * @param {Array} incomingItems - Items the player will receive
 * @returns {Object} { valid, availableSlots, requiredSlots }
 */
function validateInventorySpace(characterId, incomingItems) {
  if (!config.checkSlots || !providers.getAvailableSlotCount) {
    return { valid: true, availableSlots: 0, requiredSlots: 0 };
  }

  if (incomingItems.length === 0) {
    return { valid: true, availableSlots: 0, requiredSlots: 0 };
  }

  const availableSlots = providers.getAvailableSlotCount(characterId);
  // Each offered item entry takes one slot (simplification - stacking handled later)
  const requiredSlots = incomingItems.length;

  return {
    valid: availableSlots >= requiredSlots,
    availableSlots,
    requiredSlots
  };
}

/**
 * Validate that a player can carry the weight of incoming items
 * @param {number} characterId - Character ID
 * @param {Array} incomingItems - Items the player will receive
 * @returns {Object} { valid, remainingCapacity, requiredCapacity }
 */
function validateCarryWeight(characterId, incomingItems) {
  if (!config.checkWeight || !providers.getInventoryWeight || !providers.getItemWeight) {
    return { valid: true, remainingCapacity: 0, requiredCapacity: 0 };
  }

  if (incomingItems.length === 0) {
    return { valid: true, remainingCapacity: 0, requiredCapacity: 0 };
  }

  const weightInfo = providers.getInventoryWeight(characterId);
  const remainingCapacity = weightInfo.remainingCapacity;

  let totalIncomingWeight = 0;
  for (const item of incomingItems) {
    const itemWeight = providers.getItemWeight(item.itemId);
    totalIncomingWeight += (itemWeight || 0) * (item.quantity || 1);
  }

  return {
    valid: remainingCapacity >= totalIncomingWeight,
    remainingCapacity,
    requiredCapacity: totalIncomingWeight
  };
}

/**
 * Validate one side of a trade (a single participant)
 * @param {number} characterId - Character ID
 * @param {string} characterName - Character name
 * @param {Object} ownOffer - What this player is giving { items, currency }
 * @param {Object} otherOffer - What this player is receiving { items, currency }
 * @param {string} side - 'initiator' or 'target'
 * @returns {Object} Validation result for this side
 */
function validateOneSide(characterId, characterName, ownOffer, otherOffer, side) {
  const errors = [];

  // 1. Validate item ownership (do they have what they're offering?)
  const itemOwnership = validateItemOwnership(characterId, ownOffer.items);
  if (!itemOwnership.valid) {
    errors.push({
      type: side === 'initiator' ? VALIDATION_RESULTS.INITIATOR_MISSING_ITEMS : VALIDATION_RESULTS.TARGET_MISSING_ITEMS,
      message: `${characterName} does not have all offered items`,
      details: { missingItems: itemOwnership.missingItems }
    });
  }

  // 2. Validate currency balance (do they have the currency they're offering?)
  const currencyCheck = validateCurrencyBalance(characterId, ownOffer.currency);
  if (!currencyCheck.valid) {
    errors.push({
      type: side === 'initiator' ? VALIDATION_RESULTS.INITIATOR_INSUFFICIENT_CURRENCY : VALIDATION_RESULTS.TARGET_INSUFFICIENT_CURRENCY,
      message: `${characterName} does not have enough currency (needs ${ownOffer.currency} copper, has ${currencyCheck.balance})`,
      details: { balance: currencyCheck.balance, required: ownOffer.currency, shortfall: currencyCheck.shortfall }
    });
  }

  // 3. Validate inventory space (can they receive the other side's items?)
  const spaceCheck = validateInventorySpace(characterId, otherOffer.items);
  if (!spaceCheck.valid) {
    errors.push({
      type: side === 'initiator' ? VALIDATION_RESULTS.INITIATOR_INVENTORY_FULL : VALIDATION_RESULTS.TARGET_INVENTORY_FULL,
      message: `${characterName} does not have enough inventory space (needs ${spaceCheck.requiredSlots} slots, has ${spaceCheck.availableSlots})`,
      details: { availableSlots: spaceCheck.availableSlots, requiredSlots: spaceCheck.requiredSlots }
    });
  }

  // 4. Validate carry weight (can they carry the other side's items?)
  const weightCheck = validateCarryWeight(characterId, otherOffer.items);
  if (!weightCheck.valid) {
    errors.push({
      type: side === 'initiator' ? VALIDATION_RESULTS.INITIATOR_OVERWEIGHT : VALIDATION_RESULTS.TARGET_OVERWEIGHT,
      message: `${characterName} cannot carry the incoming items (needs ${weightCheck.requiredCapacity} capacity, has ${weightCheck.remainingCapacity})`,
      details: { remainingCapacity: weightCheck.remainingCapacity, requiredCapacity: weightCheck.requiredCapacity }
    });
  }

  return {
    valid: errors.length === 0,
    characterId,
    characterName,
    side,
    errors
  };
}

/**
 * Validate a complete trade (both sides)
 * @param {string} tradeId - Trade ID
 * @param {number} [requestingCharacterId] - Optional character ID to verify participation
 * @returns {Object} Full validation result
 */
function validateTrade(tradeId, requestingCharacterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      valid: false,
      error: 'Trade not found',
      errorCode: VALIDATION_RESULTS.TRADE_NOT_FOUND
    };
  }

  // If a requesting character ID was provided, verify they are a participant
  if (requestingCharacterId !== undefined) {
    const participant = getParticipantSide(trade, requestingCharacterId);
    if (!participant) {
      return {
        success: false,
        valid: false,
        error: 'You are not part of this trade',
        errorCode: VALIDATION_RESULTS.NOT_PARTICIPANT
      };
    }
  }

  // Must be in ACTIVE state
  if (trade.state !== TRADE_STATES.ACTIVE) {
    return {
      success: false,
      valid: false,
      error: 'Trade is not in an active state',
      errorCode: VALIDATION_RESULTS.INVALID_STATE
    };
  }

  // Check if trade has any offers
  if (config.requireNonEmptyTrade && !tradeHasOffers(trade)) {
    const result = {
      success: true,
      valid: false,
      tradeId,
      errorCode: VALIDATION_RESULTS.EMPTY_TRADE,
      error: 'Trade has no offers from either side',
      initiator: { valid: true, errors: [] },
      target: { valid: true, errors: [] },
      errors: [{
        type: VALIDATION_RESULTS.EMPTY_TRADE,
        message: 'Trade has no offers from either side',
        details: {}
      }]
    };

    emitEvent(VALIDATION_EVENTS.VALIDATION_FAILED, { tradeId, result, trade });

    return result;
  }

  // Validate initiator
  const initiatorResult = validateOneSide(
    trade.initiator.characterId,
    trade.initiator.characterName,
    trade.initiator.offer,
    trade.target.offer,
    'initiator'
  );

  // Validate target
  const targetResult = validateOneSide(
    trade.target.characterId,
    trade.target.characterName,
    trade.target.offer,
    trade.initiator.offer,
    'target'
  );

  // Combine all errors
  const allErrors = [...initiatorResult.errors, ...targetResult.errors];
  const isValid = allErrors.length === 0;

  const result = {
    success: true,
    valid: isValid,
    tradeId,
    initiator: {
      characterId: trade.initiator.characterId,
      characterName: trade.initiator.characterName,
      valid: initiatorResult.valid,
      errors: initiatorResult.errors
    },
    target: {
      characterId: trade.target.characterId,
      characterName: trade.target.characterName,
      valid: targetResult.valid,
      errors: targetResult.errors
    },
    errors: allErrors
  };

  // Log validation result
  trade.log.push({
    action: isValid ? 'validation_passed' : 'validation_failed',
    message: isValid
      ? 'Trade validation passed. Both parties have required items and space.'
      : `Trade validation failed: ${allErrors.map(e => e.message).join('; ')}`,
    timestamp: Date.now()
  });

  // Emit events
  if (isValid) {
    emitEvent(VALIDATION_EVENTS.VALIDATION_PASSED, { tradeId, result, trade });
  } else {
    emitEvent(VALIDATION_EVENTS.VALIDATION_FAILED, { tradeId, result, trade });
  }

  return result;
}

/**
 * Format validation result for display
 * @param {Object} result - Validation result from validateTrade
 * @returns {string} Formatted validation display
 */
function formatValidationResult(result) {
  if (!result) {
    return 'No validation result.';
  }

  if (!result.success) {
    return result.error || 'Validation failed.';
  }

  if (result.valid) {
    return [
      '=== TRADE VALIDATION ===',
      'Status: PASSED',
      `${result.initiator.characterName}: OK`,
      `${result.target.characterName}: OK`,
      'Trade is ready to complete.',
      '========================'
    ].join('\n');
  }

  const lines = [
    '=== TRADE VALIDATION ===',
    'Status: FAILED',
    ''
  ];

  if (!result.initiator.valid) {
    lines.push(`${result.initiator.characterName}:`);
    for (const error of result.initiator.errors) {
      lines.push(`  - ${error.message}`);
    }
    lines.push('');
  }

  if (!result.target.valid) {
    lines.push(`${result.target.characterName}:`);
    for (const error of result.target.errors) {
      lines.push(`  - ${error.message}`);
    }
    lines.push('');
  }

  lines.push('Please resolve these issues before completing the trade.');
  lines.push('========================');

  return lines.join('\n');
}

/**
 * Reset the trade validation service (for testing)
 */
function reset() {
  eventListeners.clear();
  config = {
    requireNonEmptyTrade: true,
    checkWeight: true,
    checkSlots: true,
    checkCurrency: true,
    checkItems: true
  };
  providers = {
    hasItem: null,
    getCurrencyBalance: null,
    getAvailableSlotCount: null,
    getInventoryWeight: null,
    getItemWeight: null
  };
}

module.exports = {
  // Constants
  VALIDATION_RESULTS,
  VALIDATION_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Provider management
  setProviders,
  getProviders,

  // Core validation
  validateTrade,
  validateItemOwnership,
  validateCurrencyBalance,
  validateInventorySpace,
  validateCarryWeight,

  // Events
  on,
  off,

  // Utilities
  formatValidationResult,
  reset
};
