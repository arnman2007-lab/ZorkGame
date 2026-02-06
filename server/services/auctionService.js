/**
 * Auction Service
 * Handles auction house listing creation, bidding, and management
 * All currency amounts are stored and processed in copper (base unit)
 */

const db = require('../database');
const inventoryService = require('./inventoryService');
const currencyService = require('./currencyService');

// Auction result codes
const AUCTION_RESULT_CODES = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_ITEM: 'invalid_item',
  INVALID_AMOUNT: 'invalid_amount',
  INVALID_DURATION: 'invalid_duration',
  INSUFFICIENT_QUANTITY: 'insufficient_quantity',
  ITEM_NOT_FOUND: 'item_not_found',
  ITEM_EQUIPPED: 'item_equipped',
  DATABASE_ERROR: 'database_error',
  NOT_AUTHORIZED: 'not_authorized',
  AUCTION_NOT_FOUND: 'auction_not_found'
};

// Auction statuses
const AUCTION_STATUS = {
  ACTIVE: 'active',
  SOLD: 'sold',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled'
};

// Default configuration
const DEFAULT_CONFIG = {
  minStartingBid: 1, // 1 copper minimum
  maxDurationHours: 168, // 1 week max
  minDurationHours: 1, // 1 hour min
  defaultDurationHours: 24, // 24 hours default
  maxActiveListingsPerCharacter: 25,
  listingFeePercent: 5, // 5% listing fee based on starting bid
  minListingFee: 1, // 1 copper minimum fee
  enabled: true
};

let config = { ...DEFAULT_CONFIG };

/**
 * Configure auction service settings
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
 * Validate a copper amount
 * @param {number} amount - Amount in copper
 * @param {string} fieldName - Name of the field for error messages
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateAmount(amount, fieldName = 'Amount') {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { valid: false, error: `${fieldName} must be a number` };
  }
  if (!Number.isFinite(amount)) {
    return { valid: false, error: `${fieldName} must be finite` };
  }
  if (amount < 0) {
    return { valid: false, error: `${fieldName} cannot be negative` };
  }
  if (!Number.isInteger(amount)) {
    return { valid: false, error: `${fieldName} must be a whole number (copper)` };
  }
  return { valid: true, error: null };
}

/**
 * Validate a character ID
 * @param {number} characterId - Character ID
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateCharacterId(characterId) {
  if (typeof characterId !== 'number' || isNaN(characterId)) {
    return { valid: false, error: 'Character ID must be a number' };
  }
  if (!Number.isInteger(characterId) || characterId <= 0) {
    return { valid: false, error: 'Character ID must be a positive integer' };
  }
  return { valid: true, error: null };
}

/**
 * Calculate listing fee based on starting bid
 * @param {number} startingBidCopper - Starting bid in copper
 * @returns {number} Listing fee in copper
 */
function calculateListingFee(startingBidCopper) {
  const fee = Math.floor(startingBidCopper * (config.listingFeePercent / 100));
  return Math.max(fee, config.minListingFee);
}

/**
 * Calculate expiration timestamp
 * @param {number} durationHours - Duration in hours
 * @returns {Date} Expiration date
 */
function calculateExpiration(durationHours) {
  const now = new Date();
  return new Date(now.getTime() + durationHours * 60 * 60 * 1000);
}

/**
 * Get the count of active listings for a character
 * @param {number} characterId - Character ID
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @returns {Promise<number>} Count of active listings
 */
async function getActiveListingCount(characterId, options = {}) {
  const dbConn = options.dbConnection || db;

  const result = await dbConn.queryOne(
    `SELECT COUNT(*) AS count FROM auction_listings
     WHERE seller_id = ? AND status = ?`,
    [characterId, AUCTION_STATUS.ACTIVE]
  );

  return result ? parseInt(result.count, 10) : 0;
}

/**
 * Create a new auction listing
 * @param {Object} params - Listing parameters
 * @param {number} params.sellerId - Character ID of the seller
 * @param {number} params.inventoryId - Inventory ID of the item to list
 * @param {number} params.quantity - Quantity to list
 * @param {number} params.startingBidCopper - Starting bid in copper
 * @param {number} [params.buyoutPriceCopper] - Optional buyout price in copper
 * @param {number} [params.durationHours] - Duration in hours (default: 24)
 * @param {Object} [options] - Additional options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @param {number} [options.userId] - User ID for authorization check
 * @returns {Promise<Object>} Result with listing details or error
 */
async function createListing(params, options = {}) {
  const {
    sellerId,
    inventoryId,
    quantity = 1,
    startingBidCopper,
    buyoutPriceCopper = null,
    durationHours = config.defaultDurationHours
  } = params;

  // Validate seller ID
  const sellerValidation = validateCharacterId(sellerId);
  if (!sellerValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
      error: sellerValidation.error
    };
  }

  // Validate starting bid
  if (startingBidCopper < config.minStartingBid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
      error: `Starting bid must be at least ${config.minStartingBid} copper`
    };
  }

  const startingBidValidation = validateAmount(startingBidCopper, 'Starting bid');
  if (!startingBidValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
      error: startingBidValidation.error
    };
  }

  // Validate buyout price if provided
  if (buyoutPriceCopper !== null) {
    const buyoutValidation = validateAmount(buyoutPriceCopper, 'Buyout price');
    if (!buyoutValidation.valid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: buyoutValidation.error
      };
    }
    if (buyoutPriceCopper <= startingBidCopper) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: 'Buyout price must be greater than starting bid'
      };
    }
  }

  // Validate quantity
  if (!Number.isInteger(quantity) || quantity < 1) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
      error: 'Quantity must be a positive integer'
    };
  }

  // Validate duration
  if (durationHours < config.minDurationHours || durationHours > config.maxDurationHours) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_DURATION,
      error: `Duration must be between ${config.minDurationHours} and ${config.maxDurationHours} hours`
    };
  }

  const dbConn = options.dbConnection || db;

  try {
    // Verify character exists and check authorization if userId provided
    const character = await dbConn.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [sellerId]
    );

    if (!character) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
        error: 'Character not found'
      };
    }

    if (options.userId !== undefined && character.user_id !== options.userId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.NOT_AUTHORIZED,
        error: 'Not authorized to create listings for this character'
      };
    }

    // Check active listing limit
    const activeCount = await getActiveListingCount(sellerId, { dbConnection: dbConn });
    if (activeCount >= config.maxActiveListingsPerCharacter) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: `Maximum of ${config.maxActiveListingsPerCharacter} active listings allowed`
      };
    }

    // Verify inventory item exists and belongs to character
    const inventoryItem = await dbConn.queryOne(
      `SELECT inv.id, inv.item_id, inv.quantity, inv.equipped, inv.slot_position,
              i.name AS item_name, i.type AS item_type
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.id = ? AND inv.character_id = ?`,
      [inventoryId, sellerId]
    );

    if (!inventoryItem) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.ITEM_NOT_FOUND,
        error: 'Item not found in inventory'
      };
    }

    // Check if item is equipped
    if (inventoryItem.equipped) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.ITEM_EQUIPPED,
        error: 'Cannot auction equipped items - unequip first'
      };
    }

    // Check quantity
    if (quantity > inventoryItem.quantity) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INSUFFICIENT_QUANTITY,
        error: `Insufficient quantity. You have ${inventoryItem.quantity}, tried to list ${quantity}`
      };
    }

    // Calculate listing fee
    const listingFee = calculateListingFee(startingBidCopper);

    // Calculate expiration
    const expiresAt = calculateExpiration(durationHours);

    // Start transaction
    await dbConn.query('START TRANSACTION');

    try {
      // Remove items from inventory
      if (quantity === inventoryItem.quantity) {
        // Remove entire stack
        await dbConn.query('DELETE FROM inventory WHERE id = ?', [inventoryId]);
      } else {
        // Reduce stack quantity
        await dbConn.query(
          'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
          [quantity, inventoryId]
        );
      }

      // Create auction listing
      const insertResult = await dbConn.query(
        `INSERT INTO auction_listings
         (seller_id, item_id, quantity, starting_bid_copper, buyout_price_copper, status, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          sellerId,
          inventoryItem.item_id,
          quantity,
          startingBidCopper,
          buyoutPriceCopper,
          AUCTION_STATUS.ACTIVE,
          expiresAt
        ]
      );

      await dbConn.query('COMMIT');

      return {
        success: true,
        listingId: insertResult.insertId,
        sellerId,
        sellerName: character.name,
        itemId: inventoryItem.item_id,
        itemName: inventoryItem.item_name,
        itemType: inventoryItem.item_type,
        quantity,
        startingBidCopper,
        startingBidFormatted: currencyService.formatCurrency(startingBidCopper).formatted,
        buyoutPriceCopper,
        buyoutPriceFormatted: buyoutPriceCopper
          ? currencyService.formatCurrency(buyoutPriceCopper).formatted
          : null,
        listingFee,
        listingFeeFormatted: currencyService.formatCurrency(listingFee).formatted,
        durationHours,
        expiresAt: expiresAt.toISOString(),
        status: AUCTION_STATUS.ACTIVE
      };
    } catch (err) {
      await dbConn.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during listing creation'
    };
  }
}

/**
 * Get a listing by ID
 * @param {number} listingId - Auction listing ID
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @returns {Promise<Object>} Listing data or error
 */
async function getListing(listingId, options = {}) {
  const dbConn = options.dbConnection || db;

  try {
    const listing = await dbConn.queryOne(
      `SELECT al.*, i.name AS item_name, i.type AS item_type, i.description AS item_description,
              c.name AS seller_name,
              cb.name AS bidder_name
       FROM auction_listings al
       JOIN items i ON al.item_id = i.id
       JOIN characters c ON al.seller_id = c.id
       LEFT JOIN characters cb ON al.current_bidder_id = cb.id
       WHERE al.id = ?`,
      [listingId]
    );

    if (!listing) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_NOT_FOUND,
        error: 'Auction listing not found'
      };
    }

    return {
      success: true,
      listing: {
        id: listing.id,
        sellerId: listing.seller_id,
        sellerName: listing.seller_name,
        itemId: listing.item_id,
        itemName: listing.item_name,
        itemType: listing.item_type,
        itemDescription: listing.item_description,
        quantity: listing.quantity,
        startingBidCopper: listing.starting_bid_copper,
        startingBidFormatted: currencyService.formatCurrency(listing.starting_bid_copper).formatted,
        currentBidCopper: listing.current_bid_copper,
        currentBidFormatted: listing.current_bid_copper
          ? currencyService.formatCurrency(listing.current_bid_copper).formatted
          : null,
        buyoutPriceCopper: listing.buyout_price_copper,
        buyoutPriceFormatted: listing.buyout_price_copper
          ? currencyService.formatCurrency(listing.buyout_price_copper).formatted
          : null,
        currentBidderId: listing.current_bidder_id,
        currentBidderName: listing.bidder_name,
        status: listing.status,
        expiresAt: listing.expires_at,
        createdAt: listing.created_at,
        updatedAt: listing.updated_at
      }
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while fetching listing'
    };
  }
}

/**
 * Get all listings for a character (as seller)
 * @param {number} characterId - Character ID
 * @param {Object} [options] - Options
 * @param {string} [options.status] - Filter by status
 * @param {Object} [options.dbConnection] - Database connection
 * @returns {Promise<Object>} Listings or error
 */
async function getListingsBySeller(characterId, options = {}) {
  const dbConn = options.dbConnection || db;

  const charValidation = validateCharacterId(characterId);
  if (!charValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
      error: charValidation.error
    };
  }

  try {
    let query = `
      SELECT al.*, i.name AS item_name, i.type AS item_type,
             cb.name AS bidder_name
      FROM auction_listings al
      JOIN items i ON al.item_id = i.id
      LEFT JOIN characters cb ON al.current_bidder_id = cb.id
      WHERE al.seller_id = ?`;

    const params = [characterId];

    if (options.status) {
      query += ' AND al.status = ?';
      params.push(options.status);
    }

    query += ' ORDER BY al.created_at DESC';

    const listings = await dbConn.query(query, params);

    return {
      success: true,
      characterId,
      count: listings.length,
      listings: listings.map(listing => ({
        id: listing.id,
        itemId: listing.item_id,
        itemName: listing.item_name,
        itemType: listing.item_type,
        quantity: listing.quantity,
        startingBidCopper: listing.starting_bid_copper,
        currentBidCopper: listing.current_bid_copper,
        buyoutPriceCopper: listing.buyout_price_copper,
        currentBidderId: listing.current_bidder_id,
        currentBidderName: listing.bidder_name,
        status: listing.status,
        expiresAt: listing.expires_at,
        createdAt: listing.created_at
      }))
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while fetching listings'
    };
  }
}

/**
 * Cancel an auction listing (seller only, only if no bids)
 * @param {number} listingId - Auction listing ID
 * @param {number} characterId - Character ID (must be seller)
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection
 * @returns {Promise<Object>} Result or error
 */
async function cancelListing(listingId, characterId, options = {}) {
  const dbConn = options.dbConnection || db;

  try {
    // Get the listing
    const listing = await dbConn.queryOne(
      `SELECT al.*, i.name AS item_name
       FROM auction_listings al
       JOIN items i ON al.item_id = i.id
       WHERE al.id = ?`,
      [listingId]
    );

    if (!listing) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_NOT_FOUND,
        error: 'Auction listing not found'
      };
    }

    if (listing.seller_id !== characterId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.NOT_AUTHORIZED,
        error: 'Only the seller can cancel this listing'
      };
    }

    if (listing.status !== AUCTION_STATUS.ACTIVE) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: `Cannot cancel listing with status: ${listing.status}`
      };
    }

    if (listing.current_bid_copper !== null) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: 'Cannot cancel listing that has bids'
      };
    }

    // Start transaction
    await dbConn.query('START TRANSACTION');

    try {
      // Return item to seller's inventory
      const addResult = await inventoryService.addItemToInventory(
        characterId,
        listing.item_id,
        listing.quantity
      );

      if (!addResult.success) {
        await dbConn.query('ROLLBACK');
        return {
          success: false,
          errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
          error: addResult.error || 'Failed to return item to inventory'
        };
      }

      // Update listing status
      await dbConn.query(
        'UPDATE auction_listings SET status = ? WHERE id = ?',
        [AUCTION_STATUS.CANCELLED, listingId]
      );

      await dbConn.query('COMMIT');

      return {
        success: true,
        listingId,
        itemId: listing.item_id,
        itemName: listing.item_name,
        quantity: listing.quantity,
        message: `Listing cancelled. ${listing.quantity}x ${listing.item_name} returned to inventory.`
      };
    } catch (err) {
      await dbConn.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during cancellation'
    };
  }
}

module.exports = {
  // Constants
  AUCTION_RESULT_CODES,
  AUCTION_STATUS,
  DEFAULT_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // Validation helpers
  validateAmount,
  validateCharacterId,

  // Fee/expiration calculation
  calculateListingFee,
  calculateExpiration,

  // Listing management
  createListing,
  getListing,
  getListingsBySeller,
  getActiveListingCount,
  cancelListing
};
