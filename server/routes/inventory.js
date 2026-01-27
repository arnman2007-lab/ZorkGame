/**
 * Inventory Routes
 * Handles inventory retrieval endpoints for authenticated users
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const inventoryService = require('../services/inventoryService');

const router = express.Router();

/**
 * GET /api/inventory/:characterId
 * Get full inventory for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - type: (optional) Filter by item type
 *
 * Response:
 * - 200: Inventory retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { type } = req.query;

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // If type filter is provided, use filtered retrieval
    let result;
    if (type && typeof type === 'string' && type.trim().length > 0) {
      result = await inventoryService.getInventoryByType(characterId, userId, type);
    } else {
      result = await inventoryService.getInventory(characterId, userId);
    }

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound(result.error);
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/inventory/:characterId/equipped
 * Get equipped items for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Equipped items retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/equipped', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await inventoryService.getEquippedItems(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound(result.error);
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/inventory/:characterId/item/:inventoryId
 * Get a specific inventory item
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Item retrieved successfully
 * - 400: Invalid character ID or inventory ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character or item not found
 * - 500: Server error
 */
router.get('/:characterId/item/:inventoryId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const inventoryId = parseInt(req.params.inventoryId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (isNaN(inventoryId)) {
      return res.error('Invalid inventory ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await inventoryService.getInventoryItem(inventoryId, characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound(result.error);
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/inventory/:characterId/count
 * Get inventory item counts
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Count retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/count', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Verify ownership first
    const db = require('../database');
    const character = await db.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return res.notFound('Character not found');
    }

    if (character.user_id !== userId) {
      return res.forbidden('Not authorized to access this character');
    }

    const result = await inventoryService.getInventoryCount(characterId);

    return res.success({
      characterId,
      characterName: character.name,
      ...result
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
