/**
 * Auction Notification Service
 * Handles sending notifications to players about auction events:
 * - Winner notification when auction is won
 * - Seller notification when auction sells
 * - Outbid notification when a player is outbid
 * - Expiration notification when auction expires with no bids
 */

const currencyService = require('./currencyService');

/**
 * Notification types for auction events
 */
const NOTIFICATION_TYPES = {
  AUCTION_WON: 'auction_won',
  AUCTION_SOLD: 'auction_sold',
  AUCTION_OUTBID: 'auction_outbid',
  AUCTION_EXPIRED: 'auction_expired',
  AUCTION_CANCELLED: 'auction_cancelled',
  BID_PLACED: 'bid_placed',
  BUYOUT_COMPLETED: 'buyout_completed'
};

/**
 * Character-to-client mapping
 * Maps character IDs to WebSocket client IDs
 */
const characterToClient = new Map();

/**
 * Pending notifications for offline players
 * Maps character ID to array of notifications
 */
const pendingNotifications = new Map();

/**
 * WebSocket server reference
 */
let wss = null;

/**
 * Configuration
 */
const DEFAULT_CONFIG = {
  maxPendingNotifications: 100, // Max notifications stored per player
  enabled: true
};

let config = { ...DEFAULT_CONFIG };

/**
 * Configure notification service settings
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Copy of current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  config = { ...DEFAULT_CONFIG };
}

/**
 * Set the WebSocket server instance
 * @param {WebSocket.Server} webSocketServer - WebSocket server instance
 */
function setWebSocketServer(webSocketServer) {
  wss = webSocketServer;
}

/**
 * Get the WebSocket server instance
 * @returns {WebSocket.Server|null} WebSocket server or null if not set
 */
function getWebSocketServer() {
  return wss;
}

/**
 * Register a character's WebSocket connection
 * @param {number} characterId - Character ID
 * @param {string} clientId - WebSocket client ID
 */
function registerCharacter(characterId, clientId) {
  if (!characterId || !clientId) {
    return;
  }

  // Remove any existing mapping for this character
  unregisterCharacter(characterId);

  // Create new mapping
  characterToClient.set(characterId, clientId);

  // Send any pending notifications
  deliverPendingNotifications(characterId);
}

/**
 * Unregister a character's WebSocket connection
 * @param {number} characterId - Character ID
 */
function unregisterCharacter(characterId) {
  if (!characterId) {
    return;
  }
  characterToClient.delete(characterId);
}

/**
 * Get the client ID for a character
 * @param {number} characterId - Character ID
 * @returns {string|null} Client ID or null
 */
function getClientIdForCharacter(characterId) {
  return characterToClient.get(characterId) || null;
}

/**
 * Check if a character is online
 * @param {number} characterId - Character ID
 * @returns {boolean} True if character has an active connection
 */
function isCharacterOnline(characterId) {
  return characterToClient.has(characterId);
}

/**
 * Send a notification to a character
 * If character is offline, stores the notification for later delivery
 * @param {number} characterId - Character ID to notify
 * @param {Object} notification - Notification message
 * @returns {Object} Result with delivery status
 */
function sendNotification(characterId, notification) {
  if (!characterId || !notification) {
    return { success: false, error: 'Invalid character ID or notification' };
  }

  if (!config.enabled) {
    return { success: false, error: 'Notifications are disabled' };
  }

  const clientId = characterToClient.get(characterId);

  if (clientId && wss) {
    // Character is online, send immediately
    try {
      wss.sendToClient(clientId, notification);
      return {
        success: true,
        delivered: true,
        characterId,
        notificationType: notification.type
      };
    } catch (error) {
      // Failed to send, queue it
      queueNotification(characterId, notification);
      return {
        success: true,
        delivered: false,
        queued: true,
        characterId,
        notificationType: notification.type,
        error: error.message
      };
    }
  } else {
    // Character is offline, queue notification
    queueNotification(characterId, notification);
    return {
      success: true,
      delivered: false,
      queued: true,
      characterId,
      notificationType: notification.type
    };
  }
}

/**
 * Queue a notification for later delivery
 * @param {number} characterId - Character ID
 * @param {Object} notification - Notification to queue
 */
function queueNotification(characterId, notification) {
  if (!pendingNotifications.has(characterId)) {
    pendingNotifications.set(characterId, []);
  }

  const queue = pendingNotifications.get(characterId);

  // Add timestamp if not present
  if (!notification.timestamp) {
    notification.timestamp = Date.now();
  }

  queue.push(notification);

  // Trim to max size (remove oldest)
  while (queue.length > config.maxPendingNotifications) {
    queue.shift();
  }
}

/**
 * Deliver pending notifications to a character
 * @param {number} characterId - Character ID
 * @returns {number} Number of notifications delivered
 */
function deliverPendingNotifications(characterId) {
  if (!pendingNotifications.has(characterId)) {
    return 0;
  }

  const queue = pendingNotifications.get(characterId);
  if (queue.length === 0) {
    return 0;
  }

  const clientId = characterToClient.get(characterId);
  if (!clientId || !wss) {
    return 0;
  }

  let delivered = 0;

  for (const notification of queue) {
    try {
      wss.sendToClient(clientId, notification);
      delivered++;
    } catch {
      // Stop on first failure
      break;
    }
  }

  // Remove delivered notifications
  if (delivered === queue.length) {
    pendingNotifications.delete(characterId);
  } else if (delivered > 0) {
    pendingNotifications.set(characterId, queue.slice(delivered));
  }

  return delivered;
}

/**
 * Get pending notifications for a character
 * @param {number} characterId - Character ID
 * @returns {Array} Array of pending notifications
 */
function getPendingNotifications(characterId) {
  return pendingNotifications.get(characterId) || [];
}

/**
 * Clear pending notifications for a character
 * @param {number} characterId - Character ID
 */
function clearPendingNotifications(characterId) {
  pendingNotifications.delete(characterId);
}

/**
 * Create an auction won notification
 * @param {Object} params - Notification parameters
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Name of the item won
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity of items
 * @param {number} params.winningBidCopper - Final bid amount in copper
 * @param {string} params.sellerName - Name of the seller
 * @param {number} params.sellerId - Seller character ID
 * @param {boolean} [params.wasBuyout] - True if this was a buyout
 * @returns {Object} Formatted notification
 */
function createAuctionWonNotification({
  listingId,
  itemName,
  itemId,
  quantity,
  winningBidCopper,
  sellerName,
  sellerId,
  wasBuyout = false
}) {
  const priceFormatted = currencyService.formatCurrency(winningBidCopper).formatted;
  const quantityText = quantity > 1 ? `${quantity}x ` : '';
  const actionText = wasBuyout ? 'bought out' : 'won';

  return {
    type: NOTIFICATION_TYPES.AUCTION_WON,
    listingId,
    itemId,
    itemName,
    quantity,
    winningBidCopper,
    winningBidFormatted: priceFormatted,
    sellerId,
    sellerName,
    wasBuyout,
    displayText: `You ${actionText} ${quantityText}${itemName} for ${priceFormatted}!`,
    timestamp: Date.now()
  };
}

/**
 * Create an auction sold notification
 * @param {Object} params - Notification parameters
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Name of the item sold
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity of items
 * @param {number} params.soldPriceCopper - Sale price in copper
 * @param {string} params.buyerName - Name of the buyer
 * @param {number} params.buyerId - Buyer character ID
 * @param {boolean} [params.wasBuyout] - True if this was a buyout
 * @returns {Object} Formatted notification
 */
function createAuctionSoldNotification({
  listingId,
  itemName,
  itemId,
  quantity,
  soldPriceCopper,
  buyerName,
  buyerId,
  wasBuyout = false
}) {
  const priceFormatted = currencyService.formatCurrency(soldPriceCopper).formatted;
  const quantityText = quantity > 1 ? `${quantity}x ` : '';
  const actionText = wasBuyout ? 'bought out' : 'won the bid on';

  return {
    type: NOTIFICATION_TYPES.AUCTION_SOLD,
    listingId,
    itemId,
    itemName,
    quantity,
    soldPriceCopper,
    soldPriceFormatted: priceFormatted,
    buyerId,
    buyerName,
    wasBuyout,
    displayText: `Your ${quantityText}${itemName} was sold to ${buyerName} for ${priceFormatted}!`,
    timestamp: Date.now()
  };
}

/**
 * Create an outbid notification
 * @param {Object} params - Notification parameters
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Name of the item
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity of items
 * @param {number} params.previousBidCopper - Your previous bid in copper
 * @param {number} params.newBidCopper - New highest bid in copper
 * @param {string} [params.newBidderName] - Name of the new highest bidder (optional for privacy)
 * @param {boolean} [params.wasBuyout] - True if you were outbid by a buyout
 * @returns {Object} Formatted notification
 */
function createOutbidNotification({
  listingId,
  itemName,
  itemId,
  quantity,
  previousBidCopper,
  newBidCopper,
  newBidderName = null,
  wasBuyout = false
}) {
  const previousBidFormatted = currencyService.formatCurrency(previousBidCopper).formatted;
  const newBidFormatted = currencyService.formatCurrency(newBidCopper).formatted;
  const quantityText = quantity > 1 ? `${quantity}x ` : '';

  let displayText;
  if (wasBuyout) {
    displayText = `You were outbid on ${quantityText}${itemName}. The auction was bought out for ${newBidFormatted}.`;
  } else {
    displayText = `You were outbid on ${quantityText}${itemName}. New bid: ${newBidFormatted} (your bid: ${previousBidFormatted}).`;
  }

  return {
    type: NOTIFICATION_TYPES.AUCTION_OUTBID,
    listingId,
    itemId,
    itemName,
    quantity,
    previousBidCopper,
    previousBidFormatted,
    newBidCopper,
    newBidFormatted,
    newBidderName,
    wasBuyout,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create an auction expired notification (no bids)
 * @param {Object} params - Notification parameters
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Name of the item
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity of items
 * @returns {Object} Formatted notification
 */
function createAuctionExpiredNotification({
  listingId,
  itemName,
  itemId,
  quantity
}) {
  const quantityText = quantity > 1 ? `${quantity}x ` : '';

  return {
    type: NOTIFICATION_TYPES.AUCTION_EXPIRED,
    listingId,
    itemId,
    itemName,
    quantity,
    displayText: `Your auction for ${quantityText}${itemName} has expired with no bids. The item has been returned to your inventory.`,
    timestamp: Date.now()
  };
}

/**
 * Create an auction cancelled notification
 * @param {Object} params - Notification parameters
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Name of the item
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity of items
 * @returns {Object} Formatted notification
 */
function createAuctionCancelledNotification({
  listingId,
  itemName,
  itemId,
  quantity
}) {
  const quantityText = quantity > 1 ? `${quantity}x ` : '';

  return {
    type: NOTIFICATION_TYPES.AUCTION_CANCELLED,
    listingId,
    itemId,
    itemName,
    quantity,
    displayText: `Your auction for ${quantityText}${itemName} has been cancelled. The item has been returned to your inventory.`,
    timestamp: Date.now()
  };
}

/**
 * Notify the winner of an auction
 * @param {Object} params - Auction details
 * @param {number} params.winnerId - Winner's character ID
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Item name
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity
 * @param {number} params.winningBidCopper - Final price
 * @param {string} params.sellerName - Seller's name
 * @param {number} params.sellerId - Seller's character ID
 * @param {boolean} [params.wasBuyout] - Was this a buyout
 * @returns {Object} Notification result
 */
function notifyAuctionWinner(params) {
  const notification = createAuctionWonNotification(params);
  return sendNotification(params.winnerId, notification);
}

/**
 * Notify the seller that their auction sold
 * @param {Object} params - Auction details
 * @param {number} params.sellerId - Seller's character ID
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Item name
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity
 * @param {number} params.soldPriceCopper - Sale price
 * @param {string} params.buyerName - Buyer's name
 * @param {number} params.buyerId - Buyer's character ID
 * @param {boolean} [params.wasBuyout] - Was this a buyout
 * @returns {Object} Notification result
 */
function notifyAuctionSeller(params) {
  const notification = createAuctionSoldNotification(params);
  return sendNotification(params.sellerId, notification);
}

/**
 * Notify a player that they were outbid
 * @param {Object} params - Outbid details
 * @param {number} params.outbidPlayerId - Outbid player's character ID
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Item name
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity
 * @param {number} params.previousBidCopper - Their previous bid
 * @param {number} params.newBidCopper - New highest bid
 * @param {string} [params.newBidderName] - New highest bidder name
 * @param {boolean} [params.wasBuyout] - Was this a buyout
 * @returns {Object} Notification result
 */
function notifyOutbidPlayer(params) {
  const notification = createOutbidNotification(params);
  return sendNotification(params.outbidPlayerId, notification);
}

/**
 * Notify seller that their auction expired with no bids
 * @param {Object} params - Expiration details
 * @param {number} params.sellerId - Seller's character ID
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Item name
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity
 * @returns {Object} Notification result
 */
function notifyAuctionExpired(params) {
  const notification = createAuctionExpiredNotification(params);
  return sendNotification(params.sellerId, notification);
}

/**
 * Notify seller that their auction was cancelled
 * @param {Object} params - Cancellation details
 * @param {number} params.sellerId - Seller's character ID
 * @param {number} params.listingId - Auction listing ID
 * @param {string} params.itemName - Item name
 * @param {number} params.itemId - Item ID
 * @param {number} params.quantity - Quantity
 * @returns {Object} Notification result
 */
function notifyAuctionCancelled(params) {
  const notification = createAuctionCancelledNotification(params);
  return sendNotification(params.sellerId, notification);
}

/**
 * Send all notifications for a completed auction (sold)
 * Notifies both winner and seller
 * @param {Object} auctionResult - Result from auction completion
 * @returns {Object} Results of all notifications sent
 */
function notifyAuctionComplete(auctionResult) {
  const results = {
    winner: null,
    seller: null,
    outbid: null
  };

  // Notify winner
  if (auctionResult.winnerId) {
    results.winner = notifyAuctionWinner({
      winnerId: auctionResult.winnerId,
      listingId: auctionResult.listingId,
      itemName: auctionResult.itemName,
      itemId: auctionResult.itemId,
      quantity: auctionResult.quantity,
      winningBidCopper: auctionResult.winningBidCopper || auctionResult.soldPriceCopper,
      sellerName: auctionResult.sellerName,
      sellerId: auctionResult.sellerId,
      wasBuyout: auctionResult.wasBuyout || false
    });
  }

  // Notify seller
  if (auctionResult.sellerId) {
    results.seller = notifyAuctionSeller({
      sellerId: auctionResult.sellerId,
      listingId: auctionResult.listingId,
      itemName: auctionResult.itemName,
      itemId: auctionResult.itemId,
      quantity: auctionResult.quantity,
      soldPriceCopper: auctionResult.winningBidCopper || auctionResult.soldPriceCopper,
      buyerName: auctionResult.winnerName,
      buyerId: auctionResult.winnerId,
      wasBuyout: auctionResult.wasBuyout || false
    });
  }

  // Notify previous bidder if they were outbid (only for buyouts)
  if (auctionResult.previousBidderId && auctionResult.wasBuyout) {
    results.outbid = notifyOutbidPlayer({
      outbidPlayerId: auctionResult.previousBidderId,
      listingId: auctionResult.listingId,
      itemName: auctionResult.itemName,
      itemId: auctionResult.itemId,
      quantity: auctionResult.quantity,
      previousBidCopper: auctionResult.previousBidAmount,
      newBidCopper: auctionResult.soldPriceCopper || auctionResult.winningBidCopper,
      wasBuyout: true
    });
  }

  return results;
}

/**
 * Send notifications after a bid is placed
 * Notifies the previous bidder that they were outbid
 * @param {Object} bidResult - Result from placeBid
 * @returns {Object} Results of notifications sent
 */
function notifyBidPlaced(bidResult) {
  const results = {
    outbid: null
  };

  // Notify previous bidder if there was one
  if (bidResult.previousBidderId) {
    results.outbid = notifyOutbidPlayer({
      outbidPlayerId: bidResult.previousBidderId,
      listingId: bidResult.listingId,
      itemName: bidResult.itemName,
      itemId: bidResult.itemId,
      quantity: bidResult.quantity,
      previousBidCopper: bidResult.previousBidAmount,
      newBidCopper: bidResult.bidAmountCopper,
      wasBuyout: false
    });
  }

  return results;
}

/**
 * Get statistics about notification state
 * @returns {Object} Statistics
 */
function getStats() {
  let totalPending = 0;
  for (const [, notifications] of pendingNotifications) {
    totalPending += notifications.length;
  }

  return {
    registeredCharacters: characterToClient.size,
    playersWithPendingNotifications: pendingNotifications.size,
    totalPendingNotifications: totalPending,
    enabled: config.enabled
  };
}

/**
 * Clear all state (useful for testing)
 */
function reset() {
  characterToClient.clear();
  pendingNotifications.clear();
  wss = null;
  config = { ...DEFAULT_CONFIG };
}

module.exports = {
  // Constants
  NOTIFICATION_TYPES,
  DEFAULT_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // WebSocket configuration
  setWebSocketServer,
  getWebSocketServer,

  // Character registration
  registerCharacter,
  unregisterCharacter,
  getClientIdForCharacter,
  isCharacterOnline,

  // Core notification sending
  sendNotification,
  queueNotification,
  deliverPendingNotifications,
  getPendingNotifications,
  clearPendingNotifications,

  // Notification creators
  createAuctionWonNotification,
  createAuctionSoldNotification,
  createOutbidNotification,
  createAuctionExpiredNotification,
  createAuctionCancelledNotification,

  // High-level notification functions
  notifyAuctionWinner,
  notifyAuctionSeller,
  notifyOutbidPlayer,
  notifyAuctionExpired,
  notifyAuctionCancelled,
  notifyAuctionComplete,
  notifyBidPlaced,

  // Utilities
  getStats,
  reset
};
