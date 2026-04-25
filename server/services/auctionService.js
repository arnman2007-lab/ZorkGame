/**
 * Auction Service
 * Handles auction house listing creation, bidding, and management
 * All currency amounts are stored and processed in copper (base unit)
 */

const db = require('../database');
const inventoryService = require('./inventoryService');
const currencyService = require('./currencyService');
const currencyTransactionService = require('./currencyTransactionService');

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
  AUCTION_NOT_FOUND: 'auction_not_found',
  // Bidding-specific result codes
  BID_TOO_LOW: 'bid_too_low',
  ALREADY_HIGHEST_BIDDER: 'already_highest_bidder',
  OWN_AUCTION: 'own_auction',
  AUCTION_EXPIRED: 'auction_expired',
  AUCTION_NOT_ACTIVE: 'auction_not_active',
  INSUFFICIENT_FUNDS: 'insufficient_funds',
  NO_BUYOUT: 'no_buyout'
};

// Auction statuses
const AUCTION_STATUS = {
  ACTIVE: 'active',
  SOLD: 'sold',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled'
};

// ── Denomination helpers (hardcoded to default 100/100 rates) ─────────────────
const _CPG = 10000, _CPS = 100;

function _totalWalletCopper(row) {
  return ((row.currency_gold||0)*_CPG) + ((row.currency_silver||0)*_CPS) + (row.currency_copper||0);
}

function _denomBreakdown(totalCopper) {
  return {
    gold:   Math.floor(totalCopper / _CPG),
    silver: Math.floor((totalCopper % _CPG) / _CPS),
    copper: totalCopper % _CPS,
  };
}

async function _addCopperToWallet(charId, amount, dbConn) {
  if (!amount || amount <= 0) return;
  const b = _denomBreakdown(Math.floor(amount));
  const updates = [], vals = [];
  if (b.gold)   { updates.push('currency_gold   = currency_gold   + ?'); vals.push(b.gold);   }
  if (b.silver) { updates.push('currency_silver = currency_silver + ?'); vals.push(b.silver); }
  if (b.copper) { updates.push('currency_copper = currency_copper + ?'); vals.push(b.copper); }
  if (!updates.length) return;
  vals.push(charId);
  await dbConn.query(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, vals);
}

async function _deductCopperFromWallet(charId, amount, dbConn) {
  if (!amount || amount <= 0) return;
  const row = await dbConn.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?', [charId]);
  if (!row) return;
  const newTotal = Math.max(0, _totalWalletCopper(row) - Math.floor(amount));
  const b = _denomBreakdown(newTotal);
  await dbConn.query(
    'UPDATE characters SET currency_gold = ?, currency_silver = ?, currency_copper = ? WHERE id = ?',
    [b.gold, b.silver, b.copper, charId]
  );
}

// ─────────────────────────────────────────────────────────────────────────────

// Default configuration
const DEFAULT_CONFIG = {
  minStartingBid: 1, // 1 copper minimum
  maxDurationHours: 168, // 1 week max
  minDurationHours: 1, // 1 hour min
  defaultDurationHours: 24, // 24 hours default
  maxActiveListingsPerCharacter: 25,
  listingFeePercent: 5, // 5% listing fee based on starting bid (paid upfront)
  minListingFee: 1, // 1 copper minimum fee
  salesFeePercent: 10, // 10% sales fee/commission on final sale price
  minSalesFee: 1, // 1 copper minimum sales fee
  // Bidding configuration
  minBidIncrement: 1, // Minimum bid increment in copper (flat amount)
  minBidIncrementPercent: 5, // Minimum bid increment as percentage of current bid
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
 * Calculate sales fee (commission) based on final sale price
 * @param {number} salePriceCopper - Final sale price in copper
 * @returns {number} Sales fee in copper
 */
function calculateSalesFee(salePriceCopper) {
  const fee = Math.floor(salePriceCopper * (config.salesFeePercent / 100));
  return Math.max(fee, config.minSalesFee);
}

/**
 * Calculate the seller's proceeds after sales fee deduction
 * @param {number} salePriceCopper - Final sale price in copper
 * @returns {{ grossAmount: number, salesFee: number, netAmount: number }}
 */
function calculateSellerProceeds(salePriceCopper) {
  const salesFee = calculateSalesFee(salePriceCopper);
  const netAmount = salePriceCopper - salesFee;
  return {
    grossAmount: salePriceCopper,
    salesFee,
    netAmount: Math.max(0, netAmount)
  };
}

/**
 * Get fee summary for a potential auction
 * @param {number} startingBidCopper - Starting bid in copper
 * @param {number} [expectedSalePriceCopper] - Optional expected sale price for fee estimation
 * @returns {{ listingFee: number, salesFeePercent: number, estimatedSalesFee: number|null, listingFeeFormatted: string, estimatedSalesFeeFormatted: string|null }}
 */
function getFeeSummary(startingBidCopper, expectedSalePriceCopper = null) {
  const listingFee = calculateListingFee(startingBidCopper);
  const estimatedSalesFee = expectedSalePriceCopper ? calculateSalesFee(expectedSalePriceCopper) : null;

  return {
    listingFee,
    listingFeeFormatted: currencyService.formatCurrency(listingFee).formatted,
    listingFeePercent: config.listingFeePercent,
    salesFeePercent: config.salesFeePercent,
    minSalesFee: config.minSalesFee,
    estimatedSalesFee,
    estimatedSalesFeeFormatted: estimatedSalesFee
      ? currencyService.formatCurrency(estimatedSalesFee).formatted
      : null
  };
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

    // Check if seller can afford listing fee
    const sellerCurrency = await dbConn.queryOne(
      'SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?',
      [sellerId]
    );
    const sellerBalance = sellerCurrency ? _totalWalletCopper(sellerCurrency) : 0;

    if (sellerBalance < listingFee) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INSUFFICIENT_FUNDS,
        error: `Insufficient funds for listing fee. Need ${currencyService.formatCurrency(listingFee).formatted}, have ${currencyService.formatCurrency(sellerBalance).formatted}`,
        listingFee,
        listingFeeFormatted: currencyService.formatCurrency(listingFee).formatted,
        currentBalance: sellerBalance,
        currentBalanceFormatted: currencyService.formatCurrency(sellerBalance).formatted
      };
    }

    // Calculate expiration
    const expiresAt = calculateExpiration(durationHours);

    // Start transaction
    await dbConn.query('START TRANSACTION');

    try {
      // Deduct listing fee from seller (across denomination columns)
      await _deductCopperFromWallet(sellerId, listingFee, dbConn);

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

      // Create auction listing (now includes listing_fee_copper)
      const insertResult = await dbConn.query(
        `INSERT INTO auction_listings
         (seller_id, item_id, quantity, starting_bid_copper, buyout_price_copper, listing_fee_copper, status, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sellerId,
          inventoryItem.item_id,
          quantity,
          startingBidCopper,
          buyoutPriceCopper,
          listingFee,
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

// Sort options for auction search
const SORT_OPTIONS = {
  ENDING_SOON: 'ending_soon',
  NEWLY_LISTED: 'newly_listed',
  PRICE_LOW: 'price_low',
  PRICE_HIGH: 'price_high',
  BUYOUT_LOW: 'buyout_low',
  BUYOUT_HIGH: 'buyout_high',
  NAME_ASC: 'name_asc',
  NAME_DESC: 'name_desc'
};

// Default search configuration
const DEFAULT_SEARCH_CONFIG = {
  defaultLimit: 25,
  maxLimit: 100,
  defaultSort: SORT_OPTIONS.ENDING_SOON
};

/**
 * Search and browse auction listings
 * @param {Object} [params] - Search parameters
 * @param {string} [params.query] - Search query for item name (partial match)
 * @param {string} [params.itemType] - Filter by item type
 * @param {number} [params.itemId] - Filter by specific item ID
 * @param {number} [params.sellerId] - Filter by seller character ID
 * @param {number} [params.minPrice] - Minimum current bid or starting bid (copper)
 * @param {number} [params.maxPrice] - Maximum current bid or starting bid (copper)
 * @param {number} [params.minBuyout] - Minimum buyout price (copper)
 * @param {number} [params.maxBuyout] - Maximum buyout price (copper)
 * @param {boolean} [params.hasBuyout] - Filter to only listings with buyout option
 * @param {boolean} [params.hasBids] - Filter to listings with/without bids
 * @param {string} [params.sort] - Sort option (ending_soon, newly_listed, price_low, price_high, etc.)
 * @param {number} [params.limit] - Maximum number of results (default 25, max 100)
 * @param {number} [params.offset] - Offset for pagination (default 0)
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @returns {Promise<Object>} Search results with listings and pagination info
 */
async function searchListings(params = {}, options = {}) {
  const dbConn = options.dbConnection || db;

  const {
    query,
    itemType,
    itemId,
    sellerId,
    minPrice,
    maxPrice,
    minBuyout,
    maxBuyout,
    hasBuyout,
    hasBids,
    sort = DEFAULT_SEARCH_CONFIG.defaultSort,
    limit = DEFAULT_SEARCH_CONFIG.defaultLimit,
    offset = 0
  } = params;

  // Validate limit
  const effectiveLimit = Math.min(
    Math.max(1, parseInt(limit, 10) || DEFAULT_SEARCH_CONFIG.defaultLimit),
    DEFAULT_SEARCH_CONFIG.maxLimit
  );

  // Validate offset
  const effectiveOffset = Math.max(0, parseInt(offset, 10) || 0);

  // Validate price parameters
  if (minPrice !== undefined) {
    const minPriceValidation = validateAmount(minPrice, 'Minimum price');
    if (!minPriceValidation.valid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: minPriceValidation.error
      };
    }
  }

  if (maxPrice !== undefined) {
    const maxPriceValidation = validateAmount(maxPrice, 'Maximum price');
    if (!maxPriceValidation.valid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: maxPriceValidation.error
      };
    }
  }

  if (minBuyout !== undefined) {
    const minBuyoutValidation = validateAmount(minBuyout, 'Minimum buyout');
    if (!minBuyoutValidation.valid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: minBuyoutValidation.error
      };
    }
  }

  if (maxBuyout !== undefined) {
    const maxBuyoutValidation = validateAmount(maxBuyout, 'Maximum buyout');
    if (!maxBuyoutValidation.valid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: maxBuyoutValidation.error
      };
    }
  }

  try {
    // Build the query dynamically
    let queryStr = `
      SELECT al.*, i.name AS item_name, i.type AS item_type, i.description AS item_description,
             c.name AS seller_name,
             cb.name AS bidder_name
      FROM auction_listings al
      JOIN items i ON al.item_id = i.id
      JOIN characters c ON al.seller_id = c.id
      LEFT JOIN characters cb ON al.current_bidder_id = cb.id
      WHERE al.status = ?`;

    const queryParams = [AUCTION_STATUS.ACTIVE];

    // Item name search (partial match, case-insensitive)
    if (query && typeof query === 'string' && query.trim()) {
      queryStr += ' AND i.name LIKE ?';
      queryParams.push(`%${query.trim()}%`);
    }

    // Item type filter
    if (itemType && typeof itemType === 'string' && itemType.trim()) {
      queryStr += ' AND i.type = ?';
      queryParams.push(itemType.trim());
    }

    // Item ID filter
    if (itemId !== undefined && itemId !== null) {
      const parsedItemId = parseInt(itemId, 10);
      if (!isNaN(parsedItemId) && parsedItemId > 0) {
        queryStr += ' AND al.item_id = ?';
        queryParams.push(parsedItemId);
      }
    }

    // Seller filter
    if (sellerId !== undefined && sellerId !== null) {
      const parsedSellerId = parseInt(sellerId, 10);
      if (!isNaN(parsedSellerId) && parsedSellerId > 0) {
        queryStr += ' AND al.seller_id = ?';
        queryParams.push(parsedSellerId);
      }
    }

    // Price filters (uses current_bid_copper if available, else starting_bid_copper)
    if (minPrice !== undefined) {
      queryStr += ' AND COALESCE(al.current_bid_copper, al.starting_bid_copper) >= ?';
      queryParams.push(minPrice);
    }

    if (maxPrice !== undefined) {
      queryStr += ' AND COALESCE(al.current_bid_copper, al.starting_bid_copper) <= ?';
      queryParams.push(maxPrice);
    }

    // Buyout filters
    if (minBuyout !== undefined) {
      queryStr += ' AND al.buyout_price_copper >= ?';
      queryParams.push(minBuyout);
    }

    if (maxBuyout !== undefined) {
      queryStr += ' AND al.buyout_price_copper <= ?';
      queryParams.push(maxBuyout);
    }

    // Has buyout filter
    if (hasBuyout === true) {
      queryStr += ' AND al.buyout_price_copper IS NOT NULL';
    } else if (hasBuyout === false) {
      queryStr += ' AND al.buyout_price_copper IS NULL';
    }

    // Has bids filter
    if (hasBids === true) {
      queryStr += ' AND al.current_bid_copper IS NOT NULL';
    } else if (hasBids === false) {
      queryStr += ' AND al.current_bid_copper IS NULL';
    }

    // Count total results (for pagination)
    const countQuery = queryStr.replace(
      /SELECT al\.\*, i\.name AS item_name[\s\S]*?FROM/,
      'SELECT COUNT(*) AS total FROM'
    );
    const countResult = await dbConn.queryOne(countQuery, queryParams);
    const totalCount = countResult ? parseInt(countResult.total, 10) : 0;

    // Add sorting
    switch (sort) {
      case SORT_OPTIONS.ENDING_SOON:
        queryStr += ' ORDER BY al.expires_at ASC';
        break;
      case SORT_OPTIONS.NEWLY_LISTED:
        queryStr += ' ORDER BY al.created_at DESC';
        break;
      case SORT_OPTIONS.PRICE_LOW:
        queryStr += ' ORDER BY COALESCE(al.current_bid_copper, al.starting_bid_copper) ASC';
        break;
      case SORT_OPTIONS.PRICE_HIGH:
        queryStr += ' ORDER BY COALESCE(al.current_bid_copper, al.starting_bid_copper) DESC';
        break;
      case SORT_OPTIONS.BUYOUT_LOW:
        queryStr += ' ORDER BY al.buyout_price_copper ASC';
        break;
      case SORT_OPTIONS.BUYOUT_HIGH:
        queryStr += ' ORDER BY al.buyout_price_copper DESC';
        break;
      case SORT_OPTIONS.NAME_ASC:
        queryStr += ' ORDER BY i.name ASC';
        break;
      case SORT_OPTIONS.NAME_DESC:
        queryStr += ' ORDER BY i.name DESC';
        break;
      default:
        queryStr += ' ORDER BY al.expires_at ASC';
    }

    // Add pagination
    queryStr += ' LIMIT ? OFFSET ?';
    queryParams.push(effectiveLimit, effectiveOffset);

    const listings = await dbConn.query(queryStr, queryParams);

    // Format results
    const formattedListings = listings.map(listing => ({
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
      createdAt: listing.created_at
    }));

    return {
      success: true,
      listings: formattedListings,
      pagination: {
        total: totalCount,
        limit: effectiveLimit,
        offset: effectiveOffset,
        hasMore: effectiveOffset + formattedListings.length < totalCount
      },
      filters: {
        query: query || null,
        itemType: itemType || null,
        itemId: itemId || null,
        sellerId: sellerId || null,
        minPrice: minPrice !== undefined ? minPrice : null,
        maxPrice: maxPrice !== undefined ? maxPrice : null,
        minBuyout: minBuyout !== undefined ? minBuyout : null,
        maxBuyout: maxBuyout !== undefined ? maxBuyout : null,
        hasBuyout: hasBuyout !== undefined ? hasBuyout : null,
        hasBids: hasBids !== undefined ? hasBids : null
      },
      sort
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while searching listings'
    };
  }
}

/**
 * Get all unique item types currently listed in active auctions
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @returns {Promise<Object>} List of item types with counts
 */
async function getActiveItemTypes(options = {}) {
  const dbConn = options.dbConnection || db;

  try {
    const results = await dbConn.query(
      `SELECT i.type AS item_type, COUNT(*) AS count
       FROM auction_listings al
       JOIN items i ON al.item_id = i.id
       WHERE al.status = ?
       GROUP BY i.type
       ORDER BY count DESC`,
      [AUCTION_STATUS.ACTIVE]
    );

    return {
      success: true,
      itemTypes: results.map(r => ({
        type: r.item_type,
        count: parseInt(r.count, 10)
      }))
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while fetching item types'
    };
  }
}

/**
 * Calculate the minimum required bid for an auction
 * @param {Object} listing - The auction listing
 * @returns {number} Minimum required bid in copper
 */
function calculateMinimumBid(listing) {
  // If no bids yet, minimum bid is the starting bid
  if (listing.current_bid_copper === null || listing.current_bid_copper === undefined) {
    return listing.starting_bid_copper;
  }

  // Calculate minimum increment based on percentage
  const percentIncrement = Math.floor(listing.current_bid_copper * (config.minBidIncrementPercent / 100));

  // Use the higher of flat minimum or percentage-based minimum
  const minIncrement = Math.max(config.minBidIncrement, percentIncrement);

  return listing.current_bid_copper + minIncrement;
}

/**
 * Place a bid on an auction listing
 * @param {Object} params - Bid parameters
 * @param {number} params.listingId - ID of the auction listing
 * @param {number} params.bidderId - Character ID of the bidder
 * @param {number} params.bidAmountCopper - Bid amount in copper
 * @param {Object} [options] - Additional options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @param {number} [options.userId] - User ID for authorization check
 * @returns {Promise<Object>} Result with bid details or error
 */
async function placeBid(params, options = {}) {
  const { listingId, bidderId, bidAmountCopper } = params;
  const dbConn = options.dbConnection || db;

  // Validate bidder ID
  const bidderValidation = validateCharacterId(bidderId);
  if (!bidderValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
      error: bidderValidation.error
    };
  }

  // Validate bid amount
  const bidValidation = validateAmount(bidAmountCopper, 'Bid amount');
  if (!bidValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
      error: bidValidation.error
    };
  }

  if (bidAmountCopper < 1) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
      error: 'Bid amount must be at least 1 copper'
    };
  }

  try {
    // Get the listing with full details
    const listing = await dbConn.queryOne(
      `SELECT al.*, i.name AS item_name, i.type AS item_type,
              c.name AS seller_name, c.user_id AS seller_user_id,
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

    // Check if auction is active
    if (listing.status !== AUCTION_STATUS.ACTIVE) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_NOT_ACTIVE,
        error: `Cannot bid on auction with status: ${listing.status}`
      };
    }

    // Check if auction has expired
    const now = new Date();
    const expiresAt = new Date(listing.expires_at);
    if (now >= expiresAt) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_EXPIRED,
        error: 'This auction has expired'
      };
    }

    // Check if bidder is the seller
    if (listing.seller_id === bidderId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.OWN_AUCTION,
        error: 'You cannot bid on your own auction'
      };
    }

    // Verify bidder exists and check authorization if userId provided
    const bidder = await dbConn.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [bidderId]
    );

    if (!bidder) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
        error: 'Bidder character not found'
      };
    }

    if (options.userId !== undefined && bidder.user_id !== options.userId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.NOT_AUTHORIZED,
        error: 'Not authorized to bid with this character'
      };
    }

    // Check if already the highest bidder
    if (listing.current_bidder_id === bidderId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.ALREADY_HIGHEST_BIDDER,
        error: 'You are already the highest bidder'
      };
    }

    // Calculate minimum required bid
    const minimumBid = calculateMinimumBid(listing);

    if (bidAmountCopper < minimumBid) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.BID_TOO_LOW,
        error: `Bid must be at least ${minimumBid} copper`,
        minimumBid,
        minimumBidFormatted: currencyService.formatCurrency(minimumBid).formatted
      };
    }

    // Store the previous bidder info for notifications
    const previousBidderId = listing.current_bidder_id;
    const previousBidAmount = listing.current_bid_copper;

    // Update the listing with the new bid
    await dbConn.query(
      `UPDATE auction_listings
       SET current_bid_copper = ?, current_bidder_id = ?, updated_at = NOW()
       WHERE id = ?`,
      [bidAmountCopper, bidderId, listingId]
    );

    return {
      success: true,
      listingId,
      bidderId,
      bidderName: bidder.name,
      bidAmountCopper,
      bidAmountFormatted: currencyService.formatCurrency(bidAmountCopper).formatted,
      itemId: listing.item_id,
      itemName: listing.item_name,
      quantity: listing.quantity,
      sellerId: listing.seller_id,
      sellerName: listing.seller_name,
      previousBidderId,
      previousBidAmount,
      previousBidAmountFormatted: previousBidAmount
        ? currencyService.formatCurrency(previousBidAmount).formatted
        : null,
      buyoutPriceCopper: listing.buyout_price_copper,
      expiresAt: listing.expires_at,
      message: `Bid of ${currencyService.formatCurrency(bidAmountCopper).formatted} placed on ${listing.item_name}`
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during bid placement'
    };
  }
}

/**
 * Execute a buyout on an auction listing
 * @param {Object} params - Buyout parameters
 * @param {number} params.listingId - ID of the auction listing
 * @param {number} params.buyerId - Character ID of the buyer
 * @param {Object} [options] - Additional options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @param {number} [options.userId] - User ID for authorization check
 * @returns {Promise<Object>} Result with buyout details or error
 */
async function buyout(params, options = {}) {
  const { listingId, buyerId } = params;
  const dbConn = options.dbConnection || db;

  // Validate buyer ID
  const buyerValidation = validateCharacterId(buyerId);
  if (!buyerValidation.valid) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
      error: buyerValidation.error
    };
  }

  try {
    // Get the listing with full details
    const listing = await dbConn.queryOne(
      `SELECT al.*, i.name AS item_name, i.type AS item_type,
              c.name AS seller_name, c.user_id AS seller_user_id,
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

    // Check if auction is active
    if (listing.status !== AUCTION_STATUS.ACTIVE) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_NOT_ACTIVE,
        error: `Cannot buyout auction with status: ${listing.status}`
      };
    }

    // Check if auction has expired
    const now = new Date();
    const expiresAt = new Date(listing.expires_at);
    if (now >= expiresAt) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_EXPIRED,
        error: 'This auction has expired'
      };
    }

    // Check if buyout is available
    if (listing.buyout_price_copper === null || listing.buyout_price_copper === undefined) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.NO_BUYOUT,
        error: 'This auction does not have a buyout option'
      };
    }

    // Check if buyer is the seller
    if (listing.seller_id === buyerId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.OWN_AUCTION,
        error: 'You cannot buyout your own auction'
      };
    }

    // Verify buyer exists and check authorization if userId provided
    const buyer = await dbConn.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [buyerId]
    );

    if (!buyer) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_CHARACTER,
        error: 'Buyer character not found'
      };
    }

    if (options.userId !== undefined && buyer.user_id !== options.userId) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.NOT_AUTHORIZED,
        error: 'Not authorized to buyout with this character'
      };
    }

    // Store the previous bidder info for notifications (they get outbid)
    const previousBidderId = listing.current_bidder_id;
    const previousBidAmount = listing.current_bid_copper;

    // Calculate sales fee and seller proceeds
    const proceeds = calculateSellerProceeds(listing.buyout_price_copper);

    // Start transaction for buyout
    await dbConn.query('START TRANSACTION');

    try {
      // Transfer item to buyer
      const addResult = await inventoryService.addItemToInventory(
        buyerId,
        listing.item_id,
        listing.quantity
      );

      if (!addResult.success) {
        await dbConn.query('ROLLBACK');
        return {
          success: false,
          errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
          error: addResult.error || 'Failed to transfer item to buyer'
        };
      }

      // Transfer net proceeds to seller (after sales fee deduction)
      if (proceeds.netAmount > 0) {
        await _addCopperToWallet(listing.seller_id, proceeds.netAmount, dbConn);
      }

      // Update the listing - set as sold with buyout and record sales fee
      await dbConn.query(
        `UPDATE auction_listings
         SET current_bid_copper = ?, current_bidder_id = ?, status = ?, sales_fee_copper = ?, updated_at = NOW()
         WHERE id = ?`,
        [listing.buyout_price_copper, buyerId, AUCTION_STATUS.SOLD, proceeds.salesFee, listingId]
      );

      await dbConn.query('COMMIT');

      return {
        success: true,
        listingId,
        buyerId,
        buyerName: buyer.name,
        buyoutPriceCopper: listing.buyout_price_copper,
        buyoutPriceFormatted: currencyService.formatCurrency(listing.buyout_price_copper).formatted,
        itemId: listing.item_id,
        itemName: listing.item_name,
        itemType: listing.item_type,
        quantity: listing.quantity,
        sellerId: listing.seller_id,
        sellerName: listing.seller_name,
        previousBidderId,
        previousBidAmount,
        previousBidAmountFormatted: previousBidAmount
          ? currencyService.formatCurrency(previousBidAmount).formatted
          : null,
        salesFeeCopper: proceeds.salesFee,
        salesFeeFormatted: currencyService.formatCurrency(proceeds.salesFee).formatted,
        sellerProceedsCopper: proceeds.netAmount,
        sellerProceedsFormatted: currencyService.formatCurrency(proceeds.netAmount).formatted,
        status: AUCTION_STATUS.SOLD,
        message: `Buyout successful! Purchased ${listing.quantity}x ${listing.item_name} for ${currencyService.formatCurrency(listing.buyout_price_copper).formatted}`
      };
    } catch (err) {
      await dbConn.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during buyout'
    };
  }
}

/**
 * Get all auction listings where the character is the current highest bidder
 * @param {number} characterId - Character ID
 * @param {Object} [options] - Options
 * @param {string} [options.status] - Filter by status
 * @param {Object} [options.dbConnection] - Database connection
 * @returns {Promise<Object>} Listings or error
 */
async function getListingsByBidder(characterId, options = {}) {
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
             c.name AS seller_name
      FROM auction_listings al
      JOIN items i ON al.item_id = i.id
      JOIN characters c ON al.seller_id = c.id
      WHERE al.current_bidder_id = ?`;

    const params = [characterId];

    if (options.status) {
      query += ' AND al.status = ?';
      params.push(options.status);
    }

    query += ' ORDER BY al.expires_at ASC';

    const listings = await dbConn.query(query, params);

    return {
      success: true,
      characterId,
      count: listings.length,
      listings: listings.map(listing => ({
        id: listing.id,
        sellerId: listing.seller_id,
        sellerName: listing.seller_name,
        itemId: listing.item_id,
        itemName: listing.item_name,
        itemType: listing.item_type,
        quantity: listing.quantity,
        startingBidCopper: listing.starting_bid_copper,
        currentBidCopper: listing.current_bid_copper,
        currentBidFormatted: listing.current_bid_copper
          ? currencyService.formatCurrency(listing.current_bid_copper).formatted
          : null,
        buyoutPriceCopper: listing.buyout_price_copper,
        buyoutPriceFormatted: listing.buyout_price_copper
          ? currencyService.formatCurrency(listing.buyout_price_copper).formatted
          : null,
        status: listing.status,
        expiresAt: listing.expires_at,
        createdAt: listing.created_at
      }))
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while fetching bids'
    };
  }
}

/**
 * Get all expired auctions that are still marked as active
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @param {number} [options.limit] - Maximum number of expired auctions to return (default: 100)
 * @returns {Promise<Object>} List of expired auctions
 */
async function getExpiredAuctions(options = {}) {
  const dbConn = options.dbConnection || db;
  const limit = options.limit || 100;

  try {
    const listings = await dbConn.query(
      `SELECT al.*, i.name AS item_name, i.type AS item_type,
              c.name AS seller_name,
              cb.name AS bidder_name
       FROM auction_listings al
       JOIN items i ON al.item_id = i.id
       JOIN characters c ON al.seller_id = c.id
       LEFT JOIN characters cb ON al.current_bidder_id = cb.id
       WHERE al.status = ? AND al.expires_at <= NOW()
       ORDER BY al.expires_at ASC
       LIMIT ?`,
      [AUCTION_STATUS.ACTIVE, limit]
    );

    return {
      success: true,
      count: listings.length,
      listings: listings.map(listing => ({
        id: listing.id,
        sellerId: listing.seller_id,
        sellerName: listing.seller_name,
        itemId: listing.item_id,
        itemName: listing.item_name,
        itemType: listing.item_type,
        quantity: listing.quantity,
        startingBidCopper: listing.starting_bid_copper,
        currentBidCopper: listing.current_bid_copper,
        currentBidderId: listing.current_bidder_id,
        currentBidderName: listing.bidder_name,
        buyoutPriceCopper: listing.buyout_price_copper,
        status: listing.status,
        expiresAt: listing.expires_at,
        createdAt: listing.created_at
      }))
    };
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error while fetching expired auctions'
    };
  }
}

/**
 * Process a single expired auction
 * - If there's a winning bid: marks as 'sold', item goes to winner
 * - If no bids: marks as 'expired', item returns to seller
 * @param {number} listingId - Auction listing ID
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @returns {Promise<Object>} Result of processing
 */
async function processExpiredAuction(listingId, options = {}) {
  const dbConn = options.dbConnection || db;

  try {
    // Get the listing with full details
    const listing = await dbConn.queryOne(
      `SELECT al.*, i.name AS item_name, i.type AS item_type,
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

    // Only process active auctions
    if (listing.status !== AUCTION_STATUS.ACTIVE) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.AUCTION_NOT_ACTIVE,
        error: `Cannot process auction with status: ${listing.status}`
      };
    }

    // Check if auction is actually expired
    const now = new Date();
    const expiresAt = new Date(listing.expires_at);
    if (now < expiresAt) {
      return {
        success: false,
        errorCode: AUCTION_RESULT_CODES.INVALID_AMOUNT,
        error: 'Auction has not yet expired'
      };
    }

    // Determine if there's a winning bid
    const hasWinningBid = listing.current_bid_copper !== null && listing.current_bidder_id !== null;

    // Start transaction
    await dbConn.query('START TRANSACTION');

    try {
      if (hasWinningBid) {
        // Calculate sales fee and seller proceeds
        const proceeds = calculateSellerProceeds(listing.current_bid_copper);

        // Winner gets the item
        const addResult = await inventoryService.addItemToInventory(
          listing.current_bidder_id,
          listing.item_id,
          listing.quantity
        );

        if (!addResult.success) {
          await dbConn.query('ROLLBACK');
          return {
            success: false,
            errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
            error: addResult.error || 'Failed to transfer item to winner'
          };
        }

        // Transfer net proceeds to seller (after sales fee deduction)
        if (proceeds.netAmount > 0) {
          await dbConn.query(
            'UPDATE characters SET currency_copper = currency_copper + ? WHERE id = ?',
            [proceeds.netAmount, listing.seller_id]
          );
        }

        // Mark as sold with sales fee recorded
        await dbConn.query(
          'UPDATE auction_listings SET status = ?, sales_fee_copper = ? WHERE id = ?',
          [AUCTION_STATUS.SOLD, proceeds.salesFee, listingId]
        );

        await dbConn.query('COMMIT');

        return {
          success: true,
          listingId,
          outcome: 'sold',
          itemId: listing.item_id,
          itemName: listing.item_name,
          quantity: listing.quantity,
          sellerId: listing.seller_id,
          sellerName: listing.seller_name,
          winnerId: listing.current_bidder_id,
          winnerName: listing.bidder_name,
          winningBidCopper: listing.current_bid_copper,
          winningBidFormatted: currencyService.formatCurrency(listing.current_bid_copper).formatted,
          salesFeeCopper: proceeds.salesFee,
          salesFeeFormatted: currencyService.formatCurrency(proceeds.salesFee).formatted,
          sellerProceedsCopper: proceeds.netAmount,
          sellerProceedsFormatted: currencyService.formatCurrency(proceeds.netAmount).formatted,
          message: `Auction sold! ${listing.quantity}x ${listing.item_name} transferred to ${listing.bidder_name} for ${currencyService.formatCurrency(listing.current_bid_copper).formatted}. Seller received ${currencyService.formatCurrency(proceeds.netAmount).formatted} after ${currencyService.formatCurrency(proceeds.salesFee).formatted} sales fee.`
        };
      } else {
        // No bids - return item to seller
        const addResult = await inventoryService.addItemToInventory(
          listing.seller_id,
          listing.item_id,
          listing.quantity
        );

        if (!addResult.success) {
          await dbConn.query('ROLLBACK');
          return {
            success: false,
            errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
            error: addResult.error || 'Failed to return item to seller'
          };
        }

        // Mark as expired
        await dbConn.query(
          'UPDATE auction_listings SET status = ? WHERE id = ?',
          [AUCTION_STATUS.EXPIRED, listingId]
        );

        await dbConn.query('COMMIT');

        return {
          success: true,
          listingId,
          outcome: 'expired',
          itemId: listing.item_id,
          itemName: listing.item_name,
          quantity: listing.quantity,
          sellerId: listing.seller_id,
          sellerName: listing.seller_name,
          message: `Auction expired with no bids. ${listing.quantity}x ${listing.item_name} returned to ${listing.seller_name}`
        };
      }
    } catch (err) {
      await dbConn.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during auction expiration processing'
    };
  }
}

/**
 * Process all expired auctions in a batch
 * @param {Object} [options] - Options
 * @param {Object} [options.dbConnection] - Database connection for dependency injection
 * @param {number} [options.batchSize] - Maximum number of auctions to process per call (default: 100)
 * @returns {Promise<Object>} Summary of processed auctions
 */
async function processExpiredAuctions(options = {}) {
  const dbConn = options.dbConnection || db;
  const batchSize = options.batchSize || 100;

  const results = {
    success: true,
    processed: 0,
    sold: 0,
    expired: 0,
    failed: 0,
    details: []
  };

  try {
    // Get expired auctions
    const expiredResult = await getExpiredAuctions({
      dbConnection: dbConn,
      limit: batchSize
    });

    if (!expiredResult.success) {
      return {
        success: false,
        errorCode: expiredResult.errorCode,
        error: expiredResult.error
      };
    }

    // Process each expired auction
    for (const listing of expiredResult.listings) {
      const processResult = await processExpiredAuction(listing.id, { dbConnection: dbConn });

      results.processed++;

      if (processResult.success) {
        if (processResult.outcome === 'sold') {
          results.sold++;
        } else if (processResult.outcome === 'expired') {
          results.expired++;
        }
        results.details.push({
          listingId: listing.id,
          success: true,
          outcome: processResult.outcome,
          itemId: processResult.itemId,
          itemName: processResult.itemName,
          quantity: processResult.quantity,
          sellerId: processResult.sellerId,
          sellerName: processResult.sellerName,
          winnerId: processResult.winnerId,
          winnerName: processResult.winnerName,
          winningBidCopper: processResult.winningBidCopper,
          message: processResult.message
        });
      } else {
        results.failed++;
        results.details.push({
          listingId: listing.id,
          success: false,
          error: processResult.error
        });
      }
    }

    return results;
  } catch (error) {
    return {
      success: false,
      errorCode: AUCTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during batch expiration processing',
      ...results
    };
  }
}

module.exports = {
  // Constants
  AUCTION_RESULT_CODES,
  AUCTION_STATUS,
  DEFAULT_CONFIG,
  SORT_OPTIONS,
  DEFAULT_SEARCH_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // Validation helpers
  validateAmount,
  validateCharacterId,

  // Fee/expiration calculation
  calculateListingFee,
  calculateSalesFee,
  calculateSellerProceeds,
  calculateExpiration,
  calculateMinimumBid,
  getFeeSummary,

  // Listing management
  createListing,
  getListing,
  getListingsBySeller,
  getActiveListingCount,
  cancelListing,

  // Bidding
  placeBid,
  buyout,
  getListingsByBidder,

  // Search and browse
  searchListings,
  getActiveItemTypes,

  // Expiration handling
  getExpiredAuctions,
  processExpiredAuction,
  processExpiredAuctions
};
