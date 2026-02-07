/**
 * Auction Routes
 * Handles auction house endpoints for authenticated users
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const auctionService = require('../services/auctionService');
const auctionNotificationService = require('../services/auctionNotificationService');

const router = express.Router();

/**
 * POST /api/auction
 * Create a new auction listing
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: ID of the character creating the listing
 * - inventoryId: ID of the inventory entry to list
 * - quantity: Number of items to list (default: 1)
 * - startingBidCopper: Starting bid in copper
 * - buyoutPriceCopper: (optional) Buyout price in copper
 * - durationHours: (optional) Duration in hours (default: 24)
 *
 * Response:
 * - 201: Listing created successfully
 * - 400: Invalid input or validation error
 * - 401: Not authenticated
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character or item not found
 * - 500: Server error
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      characterId,
      inventoryId,
      quantity,
      startingBidCopper,
      buyoutPriceCopper,
      durationHours
    } = req.body;

    // Validate required fields
    if (characterId === undefined || characterId === null) {
      return res.error('characterId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedCharacterId = parseInt(characterId, 10);
    if (isNaN(parsedCharacterId)) {
      return res.error('Invalid characterId', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (inventoryId === undefined || inventoryId === null) {
      return res.error('inventoryId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedInventoryId = parseInt(inventoryId, 10);
    if (isNaN(parsedInventoryId)) {
      return res.error('Invalid inventoryId', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (startingBidCopper === undefined || startingBidCopper === null) {
      return res.error('startingBidCopper is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedStartingBid = parseInt(startingBidCopper, 10);
    if (isNaN(parsedStartingBid)) {
      return res.error('Invalid startingBidCopper', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Parse optional fields
    const parsedQuantity = quantity !== undefined ? parseInt(quantity, 10) : 1;
    if (isNaN(parsedQuantity)) {
      return res.error('Invalid quantity', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedBuyout = buyoutPriceCopper !== undefined && buyoutPriceCopper !== null
      ? parseInt(buyoutPriceCopper, 10)
      : null;
    if (buyoutPriceCopper !== undefined && buyoutPriceCopper !== null && isNaN(parsedBuyout)) {
      return res.error('Invalid buyoutPriceCopper', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedDuration = durationHours !== undefined
      ? parseInt(durationHours, 10)
      : undefined;
    if (durationHours !== undefined && isNaN(parsedDuration)) {
      return res.error('Invalid durationHours', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await auctionService.createListing(
      {
        sellerId: parsedCharacterId,
        inventoryId: parsedInventoryId,
        quantity: parsedQuantity,
        startingBidCopper: parsedStartingBid,
        buyoutPriceCopper: parsedBuyout,
        durationHours: parsedDuration
      },
      { userId }
    );

    if (!result.success) {
      const { AUCTION_RESULT_CODES } = auctionService;

      if (result.errorCode === AUCTION_RESULT_CODES.NOT_AUTHORIZED) {
        return res.forbidden(result.error);
      }
      if (result.errorCode === AUCTION_RESULT_CODES.INVALID_CHARACTER ||
          result.errorCode === AUCTION_RESULT_CODES.ITEM_NOT_FOUND) {
        return res.notFound(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/search
 * Search and browse active auction listings
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - query: (optional) Search query for item name (partial match)
 * - itemType: (optional) Filter by item type
 * - itemId: (optional) Filter by specific item ID
 * - sellerId: (optional) Filter by seller character ID
 * - minPrice: (optional) Minimum current bid or starting bid in copper
 * - maxPrice: (optional) Maximum current bid or starting bid in copper
 * - minBuyout: (optional) Minimum buyout price in copper
 * - maxBuyout: (optional) Maximum buyout price in copper
 * - hasBuyout: (optional) Filter to only listings with buyout (true/false)
 * - hasBids: (optional) Filter to listings with/without bids (true/false)
 * - sort: (optional) Sort option: ending_soon, newly_listed, price_low, price_high, buyout_low, buyout_high, name_asc, name_desc
 * - limit: (optional) Maximum results (default 25, max 100)
 * - offset: (optional) Pagination offset (default 0)
 *
 * Response:
 * - 200: Search results retrieved successfully
 * - 400: Invalid parameters
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/search', authenticate, async (req, res, next) => {
  try {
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
      sort,
      limit,
      offset
    } = req.query;

    // Parse boolean parameters
    const parseBool = (val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      return undefined;
    };

    // Parse integer parameters
    const parseIntOrUndefined = (val) => {
      if (val === undefined || val === null || val === '') return undefined;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? undefined : parsed;
    };

    const result = await auctionService.searchListings({
      query,
      itemType,
      itemId: parseIntOrUndefined(itemId),
      sellerId: parseIntOrUndefined(sellerId),
      minPrice: parseIntOrUndefined(minPrice),
      maxPrice: parseIntOrUndefined(maxPrice),
      minBuyout: parseIntOrUndefined(minBuyout),
      maxBuyout: parseIntOrUndefined(maxBuyout),
      hasBuyout: parseBool(hasBuyout),
      hasBids: parseBool(hasBids),
      sort,
      limit: parseIntOrUndefined(limit),
      offset: parseIntOrUndefined(offset)
    });

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/types
 * Get all unique item types currently listed in active auctions
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Item types retrieved successfully
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/types', authenticate, async (req, res, next) => {
  try {
    const result = await auctionService.getActiveItemTypes();

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/expired
 * Get all expired auctions that are still marked as active (pending processing)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - limit: (optional) Maximum number of results (default: 100)
 *
 * Response:
 * - 200: Expired listings retrieved successfully
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/expired', authenticate, async (req, res, next) => {
  try {
    const limit = req.query.limit
      ? parseInt(req.query.limit, 10)
      : undefined;

    const result = await auctionService.getExpiredAuctions({
      limit: isNaN(limit) ? undefined : limit
    });

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 500);
    }

    return res.success({
      count: result.count,
      listings: result.listings
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auction/process-expired
 * Process all expired auctions (for cron jobs or admin use)
 *
 * This endpoint handles expired auctions:
 * - Auctions with bids: item transferred to winner, marked as 'sold'
 * - Auctions without bids: item returned to seller, marked as 'expired'
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - batchSize: (optional) Maximum number of auctions to process (default: 100)
 *
 * Response:
 * - 200: Processing complete with summary
 * - 401: Not authenticated
 * - 500: Server error
 */
router.post('/process-expired', authenticate, async (req, res, next) => {
  try {
    const batchSize = req.query.batchSize
      ? parseInt(req.query.batchSize, 10)
      : undefined;

    const result = await auctionService.processExpiredAuctions({
      batchSize: isNaN(batchSize) ? undefined : batchSize
    });

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 500);
    }

    // Send notifications for each processed auction
    for (const detail of result.details) {
      if (!detail.success) continue;

      if (detail.outcome === 'sold') {
        // Notify winner and seller for sold auctions
        auctionNotificationService.notifyAuctionComplete({
          winnerId: detail.winnerId,
          winnerName: detail.winnerName,
          sellerId: detail.sellerId,
          sellerName: detail.sellerName,
          listingId: detail.listingId,
          itemName: detail.itemName,
          itemId: detail.itemId,
          quantity: detail.quantity,
          winningBidCopper: detail.winningBidCopper,
          soldPriceCopper: detail.winningBidCopper,
          wasBuyout: false
        });
      } else if (detail.outcome === 'expired') {
        // Notify seller for expired auctions (no bids)
        auctionNotificationService.notifyAuctionExpired({
          sellerId: detail.sellerId,
          listingId: detail.listingId,
          itemName: detail.itemName,
          itemId: detail.itemId,
          quantity: detail.quantity
        });
      }
    }

    return res.success({
      processed: result.processed,
      sold: result.sold,
      expired: result.expired,
      failed: result.failed,
      details: result.details
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/:listingId
 * Get details of a specific auction listing
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Listing retrieved successfully
 * - 400: Invalid listing ID
 * - 401: Not authenticated
 * - 404: Listing not found
 * - 500: Server error
 */
router.get('/:listingId', authenticate, async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);

    if (isNaN(listingId)) {
      return res.error('Invalid listing ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await auctionService.getListing(listingId);

    if (!result.success) {
      if (result.errorCode === auctionService.AUCTION_RESULT_CODES.AUCTION_NOT_FOUND) {
        return res.notFound(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result.listing);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/character/:characterId
 * Get all auction listings for a specific character (as seller)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - status: (optional) Filter by status (active, sold, expired, cancelled)
 *
 * Response:
 * - 200: Listings retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/character/:characterId', authenticate, async (req, res, next) => {
  try {
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const { status } = req.query;

    const result = await auctionService.getListingsBySeller(characterId, {
      status: status || undefined
    });

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auction/:listingId/bid
 * Place a bid on an auction listing
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: ID of the character placing the bid
 * - bidAmountCopper: Bid amount in copper
 *
 * Response:
 * - 200: Bid placed successfully
 * - 400: Invalid input or bid too low
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Listing not found
 * - 500: Server error
 */
router.post('/:listingId/bid', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const listingId = parseInt(req.params.listingId, 10);
    const { characterId, bidAmountCopper } = req.body;

    if (isNaN(listingId)) {
      return res.error('Invalid listing ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (characterId === undefined || characterId === null) {
      return res.error('characterId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedCharacterId = parseInt(characterId, 10);
    if (isNaN(parsedCharacterId)) {
      return res.error('Invalid characterId', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (bidAmountCopper === undefined || bidAmountCopper === null) {
      return res.error('bidAmountCopper is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedBidAmount = parseInt(bidAmountCopper, 10);
    if (isNaN(parsedBidAmount)) {
      return res.error('Invalid bidAmountCopper', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await auctionService.placeBid(
      {
        listingId,
        bidderId: parsedCharacterId,
        bidAmountCopper: parsedBidAmount
      },
      { userId }
    );

    if (!result.success) {
      const { AUCTION_RESULT_CODES } = auctionService;

      if (result.errorCode === AUCTION_RESULT_CODES.NOT_AUTHORIZED) {
        return res.forbidden(result.error);
      }
      if (result.errorCode === AUCTION_RESULT_CODES.AUCTION_NOT_FOUND) {
        return res.notFound(result.error);
      }
      // Include minimum bid info for BID_TOO_LOW errors
      if (result.errorCode === AUCTION_RESULT_CODES.BID_TOO_LOW) {
        return res.error(result.error, {
          code: result.errorCode,
          minimumBid: result.minimumBid,
          minimumBidFormatted: result.minimumBidFormatted
        }, 400);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    // Send notification to previous bidder if they were outbid
    if (result.previousBidderId) {
      auctionNotificationService.notifyBidPlaced(result);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auction/:listingId/buyout
 * Execute a buyout on an auction listing
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: ID of the character performing the buyout
 *
 * Response:
 * - 200: Buyout successful
 * - 400: Invalid input or no buyout available
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Listing not found
 * - 500: Server error
 */
router.post('/:listingId/buyout', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const listingId = parseInt(req.params.listingId, 10);
    const { characterId } = req.body;

    if (isNaN(listingId)) {
      return res.error('Invalid listing ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (characterId === undefined || characterId === null) {
      return res.error('characterId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedCharacterId = parseInt(characterId, 10);
    if (isNaN(parsedCharacterId)) {
      return res.error('Invalid characterId', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await auctionService.buyout(
      {
        listingId,
        buyerId: parsedCharacterId
      },
      { userId }
    );

    if (!result.success) {
      const { AUCTION_RESULT_CODES } = auctionService;

      if (result.errorCode === AUCTION_RESULT_CODES.NOT_AUTHORIZED) {
        return res.forbidden(result.error);
      }
      if (result.errorCode === AUCTION_RESULT_CODES.AUCTION_NOT_FOUND) {
        return res.notFound(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    // Send notifications for buyout: winner, seller, and previous bidder if any
    auctionNotificationService.notifyAuctionComplete({
      winnerId: result.buyerId,
      winnerName: result.buyerName,
      sellerId: result.sellerId,
      sellerName: result.sellerName,
      listingId: result.listingId,
      itemName: result.itemName,
      itemId: result.itemId,
      quantity: result.quantity,
      winningBidCopper: result.buyoutPriceCopper,
      soldPriceCopper: result.buyoutPriceCopper,
      wasBuyout: true,
      previousBidderId: result.previousBidderId,
      previousBidAmount: result.previousBidAmount
    });

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/bids/:characterId
 * Get all auction listings where the character is the current highest bidder
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - status: (optional) Filter by status (active, sold, expired, cancelled)
 *
 * Response:
 * - 200: Listings retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/bids/:characterId', authenticate, async (req, res, next) => {
  try {
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const { status } = req.query;

    const result = await auctionService.getListingsByBidder(characterId, {
      status: status || undefined
    });

    if (!result.success) {
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auction/notifications/:characterId
 * Get pending auction notifications for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Notifications retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 500: Server error
 */
router.get('/notifications/:characterId', authenticate, async (req, res, next) => {
  try {
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const notifications = auctionNotificationService.getPendingNotifications(characterId);
    const isOnline = auctionNotificationService.isCharacterOnline(characterId);

    return res.success({
      characterId,
      isOnline,
      count: notifications.length,
      notifications
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/auction/notifications/:characterId
 * Clear pending auction notifications for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Notifications cleared successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 500: Server error
 */
router.delete('/notifications/:characterId', authenticate, async (req, res, next) => {
  try {
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    auctionNotificationService.clearPendingNotifications(characterId);

    return res.success({
      characterId,
      message: 'Notifications cleared'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/auction/:listingId
 * Cancel an auction listing (seller only, only if no bids)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: ID of the character cancelling the listing
 *
 * Response:
 * - 200: Listing cancelled successfully
 * - 400: Invalid input or cannot cancel
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Listing not found
 * - 500: Server error
 */
router.delete('/:listingId', authenticate, async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const { characterId } = req.body;

    if (isNaN(listingId)) {
      return res.error('Invalid listing ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (characterId === undefined || characterId === null) {
      return res.error('characterId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const parsedCharacterId = parseInt(characterId, 10);
    if (isNaN(parsedCharacterId)) {
      return res.error('Invalid characterId', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await auctionService.cancelListing(listingId, parsedCharacterId);

    if (!result.success) {
      const { AUCTION_RESULT_CODES } = auctionService;

      if (result.errorCode === AUCTION_RESULT_CODES.NOT_AUTHORIZED) {
        return res.forbidden(result.error);
      }
      if (result.errorCode === AUCTION_RESULT_CODES.AUCTION_NOT_FOUND) {
        return res.notFound(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
