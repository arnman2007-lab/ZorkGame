/**
 * Trade Offer Service
 * Handles proposing and modifying trade offers (items and currency)
 * Works with active trades from the trade initiation service
 */

const tradeInitiationService = require('./tradeInitiationService');

const { TRADE_STATES } = tradeInitiationService;

/**
 * Trade offer result codes
 */
const OFFER_RESULTS = {
  SUCCESS: 'success',
  TRADE_NOT_FOUND: 'trade_not_found',
  NOT_PARTICIPANT: 'not_participant',
  INVALID_STATE: 'invalid_state',
  INVALID_ITEM: 'invalid_item',
  INVALID_CURRENCY: 'invalid_currency',
  ITEM_NOT_IN_OFFER: 'item_not_in_offer',
  ITEM_ALREADY_IN_OFFER: 'item_already_in_offer',
  DUPLICATE_ITEM: 'duplicate_item',
  MAX_ITEMS_EXCEEDED: 'max_items_exceeded'
};

/**
 * Trade offer events
 */
const OFFER_EVENTS = {
  ITEM_ADDED: 'offer_item_added',
  ITEM_REMOVED: 'offer_item_removed',
  CURRENCY_SET: 'offer_currency_set',
  OFFER_UPDATED: 'offer_updated',
  OFFER_CLEARED: 'offer_cleared'
};

/**
 * Default max items per offer
 */
const DEFAULT_MAX_ITEMS = 20;

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  maxItemsPerOffer: DEFAULT_MAX_ITEMS
};

/**
 * Configure the trade offer service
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
 * Emit a trade offer event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeOffer] Event listener error:`, error);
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
 * Validate that a trade is active and character is participant
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID
 * @returns {Object} Validation result with trade and participant
 */
function validateTradeAccess(tradeId, characterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      valid: false,
      result: OFFER_RESULTS.TRADE_NOT_FOUND,
      message: 'Trade not found'
    };
  }

  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      valid: false,
      result: OFFER_RESULTS.NOT_PARTICIPANT,
      message: 'You are not part of this trade'
    };
  }

  if (trade.state !== TRADE_STATES.ACTIVE) {
    return {
      valid: false,
      result: OFFER_RESULTS.INVALID_STATE,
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
 * Validate an item object
 * @param {Object} item - Item to validate
 * @returns {boolean} True if valid
 */
function validateItem(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.itemId || typeof item.itemId !== 'number' || item.itemId <= 0 || !Number.isInteger(item.itemId)) return false;
  if (item.quantity !== undefined && (typeof item.quantity !== 'number' || item.quantity <= 0 || !Number.isInteger(item.quantity))) return false;
  return true;
}

/**
 * Reset both participants' accepted status when an offer changes
 * @param {Object} trade - Trade object
 */
function resetAcceptedStatus(trade) {
  trade.initiator.accepted = false;
  trade.target.accepted = false;
}

/**
 * Add an item to a player's trade offer
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID of the player adding the item
 * @param {Object} item - Item to add { itemId, quantity?, name?, inventorySlot? }
 * @returns {Object} Result of the operation
 */
function addItem(tradeId, characterId, item) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  if (!validateItem(item)) {
    return {
      success: false,
      error: 'Invalid item data',
      errorCode: OFFER_RESULTS.INVALID_ITEM
    };
  }

  const { trade, participant } = access;

  // Check max items limit
  if (participant.offer.items.length >= config.maxItemsPerOffer) {
    return {
      success: false,
      error: `Cannot add more than ${config.maxItemsPerOffer} items to a trade offer`,
      errorCode: OFFER_RESULTS.MAX_ITEMS_EXCEEDED
    };
  }

  // Check if this specific item (by itemId + inventorySlot) is already in the offer
  const existingIndex = participant.offer.items.findIndex(i => {
    if (item.inventorySlot !== undefined && i.inventorySlot !== undefined) {
      return i.itemId === item.itemId && i.inventorySlot === item.inventorySlot;
    }
    return i.itemId === item.itemId;
  });

  if (existingIndex !== -1) {
    return {
      success: false,
      error: 'This item is already in your trade offer',
      errorCode: OFFER_RESULTS.ITEM_ALREADY_IN_OFFER
    };
  }

  // Build the offer item entry
  const offerItem = {
    itemId: item.itemId,
    quantity: item.quantity || 1
  };
  if (item.name) offerItem.name = item.name;
  if (item.inventorySlot !== undefined) offerItem.inventorySlot = item.inventorySlot;

  // Add item to offer
  participant.offer.items.push(offerItem);

  // Reset accepted status for both sides
  resetAcceptedStatus(trade);

  // Log the action
  trade.log.push({
    action: 'item_added',
    characterId,
    message: `${participant.characterName} added ${offerItem.name || `Item #${offerItem.itemId}`} (x${offerItem.quantity}) to their offer.`,
    timestamp: Date.now()
  });

  // Emit events
  const eventData = {
    tradeId,
    characterId,
    characterName: participant.characterName,
    item: offerItem,
    offer: { ...participant.offer, items: [...participant.offer.items] },
    trade
  };
  emitEvent(OFFER_EVENTS.ITEM_ADDED, eventData);
  emitEvent(OFFER_EVENTS.OFFER_UPDATED, eventData);

  return {
    success: true,
    tradeId,
    item: offerItem,
    offerItemCount: participant.offer.items.length,
    message: `Added ${offerItem.name || `Item #${offerItem.itemId}`} (x${offerItem.quantity}) to your trade offer.`
  };
}

/**
 * Remove an item from a player's trade offer
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID of the player removing the item
 * @param {number} itemId - Item ID to remove
 * @param {Object} [options] - Options
 * @param {number} [options.inventorySlot] - Specific inventory slot to identify the item
 * @returns {Object} Result of the operation
 */
function removeItem(tradeId, characterId, itemId, options = {}) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  if (!itemId || typeof itemId !== 'number' || itemId <= 0) {
    return {
      success: false,
      error: 'Invalid item ID',
      errorCode: OFFER_RESULTS.INVALID_ITEM
    };
  }

  const { trade, participant } = access;

  // Find the item in the offer
  const itemIndex = participant.offer.items.findIndex(i => {
    if (options.inventorySlot !== undefined && i.inventorySlot !== undefined) {
      return i.itemId === itemId && i.inventorySlot === options.inventorySlot;
    }
    return i.itemId === itemId;
  });

  if (itemIndex === -1) {
    return {
      success: false,
      error: 'That item is not in your trade offer',
      errorCode: OFFER_RESULTS.ITEM_NOT_IN_OFFER
    };
  }

  // Remove the item
  const removedItem = participant.offer.items.splice(itemIndex, 1)[0];

  // Reset accepted status for both sides
  resetAcceptedStatus(trade);

  // Log the action
  trade.log.push({
    action: 'item_removed',
    characterId,
    message: `${participant.characterName} removed ${removedItem.name || `Item #${removedItem.itemId}`} from their offer.`,
    timestamp: Date.now()
  });

  // Emit events
  const eventData = {
    tradeId,
    characterId,
    characterName: participant.characterName,
    item: removedItem,
    offer: { ...participant.offer, items: [...participant.offer.items] },
    trade
  };
  emitEvent(OFFER_EVENTS.ITEM_REMOVED, eventData);
  emitEvent(OFFER_EVENTS.OFFER_UPDATED, eventData);

  return {
    success: true,
    tradeId,
    item: removedItem,
    offerItemCount: participant.offer.items.length,
    message: `Removed ${removedItem.name || `Item #${removedItem.itemId}`} from your trade offer.`
  };
}

/**
 * Set the currency amount in a player's trade offer
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID of the player setting currency
 * @param {number} amount - Currency amount in copper (must be >= 0)
 * @returns {Object} Result of the operation
 */
function setCurrency(tradeId, characterId, amount) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  if (typeof amount !== 'number' || amount < 0 || !Number.isInteger(amount)) {
    return {
      success: false,
      error: 'Invalid currency amount. Must be a non-negative integer.',
      errorCode: OFFER_RESULTS.INVALID_CURRENCY
    };
  }

  const { trade, participant } = access;

  const previousAmount = participant.offer.currency;
  participant.offer.currency = amount;

  // Reset accepted status if amount actually changed
  if (previousAmount !== amount) {
    resetAcceptedStatus(trade);
  }

  // Log the action
  trade.log.push({
    action: 'currency_set',
    characterId,
    message: `${participant.characterName} set their currency offer to ${amount} copper.`,
    timestamp: Date.now()
  });

  // Emit events
  const eventData = {
    tradeId,
    characterId,
    characterName: participant.characterName,
    previousAmount,
    newAmount: amount,
    offer: { ...participant.offer, items: [...participant.offer.items] },
    trade
  };
  emitEvent(OFFER_EVENTS.CURRENCY_SET, eventData);
  emitEvent(OFFER_EVENTS.OFFER_UPDATED, eventData);

  return {
    success: true,
    tradeId,
    previousAmount,
    newAmount: amount,
    message: `Set currency offer to ${amount} copper.`
  };
}

/**
 * Clear all items and currency from a player's trade offer
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID of the player clearing their offer
 * @returns {Object} Result of the operation
 */
function clearOffer(tradeId, characterId) {
  const access = validateTradeAccess(tradeId, characterId);
  if (!access.valid) {
    return {
      success: false,
      error: access.message,
      errorCode: access.result
    };
  }

  const { trade, participant } = access;

  const previousItems = [...participant.offer.items];
  const previousCurrency = participant.offer.currency;

  // Clear the offer
  participant.offer.items = [];
  participant.offer.currency = 0;

  // Reset accepted status if anything was cleared
  if (previousItems.length > 0 || previousCurrency > 0) {
    resetAcceptedStatus(trade);
  }

  // Log the action
  trade.log.push({
    action: 'offer_cleared',
    characterId,
    message: `${participant.characterName} cleared their trade offer.`,
    timestamp: Date.now()
  });

  // Emit events
  const eventData = {
    tradeId,
    characterId,
    characterName: participant.characterName,
    previousItems,
    previousCurrency,
    trade
  };
  emitEvent(OFFER_EVENTS.OFFER_CLEARED, eventData);
  emitEvent(OFFER_EVENTS.OFFER_UPDATED, eventData);

  return {
    success: true,
    tradeId,
    clearedItems: previousItems.length,
    clearedCurrency: previousCurrency,
    message: `Cleared your trade offer.`
  };
}

/**
 * Get the current offer for a participant
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID to get the offer for
 * @returns {Object} The offer or error
 */
function getOffer(tradeId, characterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: OFFER_RESULTS.TRADE_NOT_FOUND
    };
  }

  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      success: false,
      error: 'You are not part of this trade',
      errorCode: OFFER_RESULTS.NOT_PARTICIPANT
    };
  }

  return {
    success: true,
    tradeId,
    characterId,
    characterName: participant.characterName,
    offer: {
      items: [...participant.offer.items],
      currency: participant.offer.currency
    },
    accepted: participant.accepted
  };
}

/**
 * Get both offers for a trade (viewable by either participant)
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID requesting the view (must be participant)
 * @returns {Object} Both offers or error
 */
function getTradeOffers(tradeId, characterId) {
  const trade = tradeInitiationService.getTradeById(tradeId);
  if (!trade) {
    return {
      success: false,
      error: 'Trade not found',
      errorCode: OFFER_RESULTS.TRADE_NOT_FOUND
    };
  }

  const participant = getParticipantSide(trade, characterId);
  if (!participant) {
    return {
      success: false,
      error: 'You are not part of this trade',
      errorCode: OFFER_RESULTS.NOT_PARTICIPANT
    };
  }

  return {
    success: true,
    tradeId,
    state: trade.state,
    initiator: {
      characterId: trade.initiator.characterId,
      characterName: trade.initiator.characterName,
      offer: {
        items: [...trade.initiator.offer.items],
        currency: trade.initiator.offer.currency
      },
      accepted: trade.initiator.accepted
    },
    target: {
      characterId: trade.target.characterId,
      characterName: trade.target.characterName,
      offer: {
        items: [...trade.target.offer.items],
        currency: trade.target.offer.currency
      },
      accepted: trade.target.accepted
    }
  };
}

/**
 * Format trade offers for display
 * @param {string} tradeId - Trade ID
 * @param {number} characterId - Character ID viewing the trade
 * @returns {string} Formatted trade display
 */
function formatTradeOffers(tradeId, characterId) {
  const result = getTradeOffers(tradeId, characterId);
  if (!result.success) {
    return result.error;
  }

  const formatSide = (side) => {
    const itemList = side.offer.items.length > 0
      ? side.offer.items.map(i => `  - ${i.name || `Item #${i.itemId}`} x${i.quantity}`).join('\n')
      : '  (none)';
    const currencyStr = side.offer.currency > 0 ? `  Currency: ${side.offer.currency} copper` : '  Currency: 0 copper';
    const acceptedStr = side.accepted ? ' [ACCEPTED]' : '';
    return `${side.characterName}${acceptedStr}:\n  Items:\n${itemList}\n${currencyStr}`;
  };

  const lines = [
    `=== TRADE OFFERS ===`,
    `Status: ${result.state}`,
    ``,
    formatSide(result.initiator),
    ``,
    formatSide(result.target),
    `===================`
  ];

  return lines.join('\n');
}

/**
 * Reset the trade offer service (for testing)
 */
function reset() {
  eventListeners.clear();
  config = {
    maxItemsPerOffer: DEFAULT_MAX_ITEMS
  };
}

module.exports = {
  // Constants
  OFFER_RESULTS,
  OFFER_EVENTS,
  DEFAULT_MAX_ITEMS,

  // Configuration
  configure,
  getConfig,

  // Core offer functions
  addItem,
  removeItem,
  setCurrency,
  clearOffer,

  // Query functions
  getOffer,
  getTradeOffers,

  // Events
  on,
  off,

  // Utilities
  formatTradeOffers,
  reset
};
