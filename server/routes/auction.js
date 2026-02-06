/**
 * Auction Routes
 * Handles auction house endpoints for authenticated users
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const auctionService = require('../services/auctionService');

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
