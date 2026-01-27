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

/**
 * GET /api/inventory/:characterId/slots
 * Get slot map showing occupied and available slots
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Slot map retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/slots', authenticate, async (req, res, next) => {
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

    const slotMap = await inventoryService.getSlotMap(characterId);

    return res.success({
      characterId,
      characterName: character.name,
      ...slotMap
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/inventory/:characterId/slot/:slotPosition
 * Get item at a specific slot position
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Item retrieved (or empty slot)
 * - 400: Invalid character ID or slot position
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/slot/:slotPosition', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const slotPosition = parseInt(req.params.slotPosition, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (isNaN(slotPosition) || !inventoryService.isValidSlotPosition(slotPosition)) {
      return res.error(`Invalid slot position. Must be between 0 and ${inventoryService.DEFAULT_INVENTORY_SIZE - 1}`, { code: ErrorCodes.VALIDATION_ERROR }, 400);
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

    const item = await inventoryService.getItemAtSlot(characterId, slotPosition);

    return res.success({
      characterId,
      slotPosition,
      occupied: item !== null,
      item: item
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/inventory/:characterId/move
 * Move item from one slot to another (swap if destination is occupied)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - fromSlot: Source slot position
 * - toSlot: Destination slot position
 *
 * Response:
 * - 200: Item moved/swapped successfully
 * - 400: Invalid parameters
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character or item not found
 * - 500: Server error
 */
router.put('/:characterId/move', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { fromSlot, toSlot } = req.body;

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (typeof fromSlot !== 'number' || typeof toSlot !== 'number') {
      return res.error('fromSlot and toSlot must be numbers', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await inventoryService.moveItem(characterId, fromSlot, toSlot, userId);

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
 * PUT /api/inventory/:characterId/item/:inventoryId/slot
 * Move a specific item to a slot position
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - slotPosition: Target slot position
 *
 * Response:
 * - 200: Item moved successfully
 * - 400: Invalid parameters
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character or item not found
 * - 500: Server error
 */
router.put('/:characterId/item/:inventoryId/slot', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const inventoryId = parseInt(req.params.inventoryId, 10);
    const { slotPosition } = req.body;

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (isNaN(inventoryId)) {
      return res.error('Invalid inventory ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (typeof slotPosition !== 'number') {
      return res.error('slotPosition must be a number', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await inventoryService.moveItemById(inventoryId, characterId, slotPosition, userId);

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
 * POST /api/inventory/:characterId/compact
 * Auto-arrange inventory to fill empty slots
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Inventory compacted successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.post('/:characterId/compact', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await inventoryService.compactInventory(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound(result.error);
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success({
      characterId,
      ...result
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
