/**
 * Recipe Routes
 * Handles recipe learning and management endpoints
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const recipeDiscoveryService = require('../services/recipeDiscoveryService');
const db = require('../database');

const router = express.Router();

/**
 * Verify character ownership
 * @param {number} characterId - Character ID
 * @param {number} userId - User ID from token
 * @returns {Promise<Object>} Character object or error
 */
async function verifyCharacterOwnership(characterId, userId) {
  const character = await db.queryOne(
    'SELECT id, user_id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  return { character };
}

/**
 * POST /api/recipes/:characterId/learn
 * Learn a recipe for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - recipeId: Recipe ID to learn
 * - source: Discovery source (found, purchased, quest_reward, trainer, gift, event, starting)
 * - metadata: (optional) Additional metadata about the discovery
 *   - location: Where it was found (for 'found' source)
 *   - pricePaid: Price paid (for 'purchased' source)
 *   - npcName: NPC name (for 'purchased' or 'trainer' source)
 *   - questId: Quest ID (for 'quest_reward' source)
 *   - questName: Quest name (for 'quest_reward' source)
 *   - trainerName: Trainer name (for 'trainer' source)
 *   - trainingCost: Training cost (for 'trainer' source)
 *   - giverName: Gift giver name (for 'gift' source)
 *   - eventName: Event name (for 'event' source)
 *   - reason: Reason (for 'starting' source)
 *
 * Response:
 * - 200: Recipe learned successfully
 * - 400: Invalid parameters or already known
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character or recipe not found
 * - 500: Server error
 */
router.post('/:characterId/learn', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { recipeId, source, metadata = {} } = req.body;

    // Validate character ID
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate recipe ID
    if (!recipeId || typeof recipeId !== 'string') {
      return res.error('Recipe ID is required and must be a string', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate source
    if (!source || typeof source !== 'string') {
      return res.error('Source is required and must be a string', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const validSources = Object.values(recipeDiscoveryService.DISCOVERY_SOURCES);
    if (!validSources.includes(source)) {
      return res.error(`Invalid source. Must be one of: ${validSources.join(', ')}`, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Verify character ownership
    const ownershipResult = await verifyCharacterOwnership(characterId, userId);
    if (ownershipResult.error) {
      if (ownershipResult.code === 'NOT_FOUND') {
        return res.notFound(ownershipResult.error);
      }
      return res.forbidden(ownershipResult.error);
    }

    // Check if recipe exists
    const recipe = recipeDiscoveryService.getRecipe(recipeId);
    if (!recipe) {
      return res.notFound('Recipe not found');
    }

    // Use appropriate discovery function based on source
    let result;
    switch (source) {
      case recipeDiscoveryService.DISCOVERY_SOURCES.FOUND:
        result = await recipeDiscoveryService.discoverRecipeFromFind(
          characterId,
          recipeId,
          metadata.location || 'unknown'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.PURCHASED:
        result = await recipeDiscoveryService.discoverRecipeFromPurchase(
          characterId,
          recipeId,
          metadata.pricePaid || 0,
          metadata.npcName || 'merchant'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.QUEST_REWARD:
        result = await recipeDiscoveryService.discoverRecipeFromQuest(
          characterId,
          recipeId,
          metadata.questId || 'unknown',
          metadata.questName || 'unknown'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.TRAINER:
        result = await recipeDiscoveryService.discoverRecipeFromTrainer(
          characterId,
          recipeId,
          metadata.trainerName || 'trainer',
          metadata.trainingCost || 0
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.GIFT:
        result = await recipeDiscoveryService.discoverRecipeFromGift(
          characterId,
          recipeId,
          metadata.giverName || 'unknown'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.EVENT:
        result = await recipeDiscoveryService.discoverRecipeFromEvent(
          characterId,
          recipeId,
          metadata.eventName || 'unknown'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.STARTING:
        result = await recipeDiscoveryService.discoverStartingRecipe(
          characterId,
          recipeId,
          metadata.reason || 'class'
        );
        break;

      case recipeDiscoveryService.DISCOVERY_SOURCES.CRAFTED:
        // Use generic learn for crafted discovery
        result = await recipeDiscoveryService.learnRecipe(
          characterId,
          recipeId,
          source,
          metadata
        );
        break;

      default:
        // Fallback to generic learn
        result = await recipeDiscoveryService.learnRecipe(
          characterId,
          recipeId,
          source,
          metadata
        );
    }

    // Handle result
    if (!result.success) {
      if (result.error === 'RECIPE_NOT_FOUND') {
        return res.notFound(result.message);
      }
      if (result.error === 'ALREADY_KNOWN') {
        return res.error(result.message, { code: 'ALREADY_KNOWN', recipe: result.recipe }, 400);
      }
      if (result.error === 'NOT_DISCOVERABLE' || result.error === 'NOT_PURCHASABLE' ||
          result.error === 'NOT_QUEST_REWARD' || result.error === 'NOT_TRAINABLE') {
        return res.error(result.message, { code: result.error }, 400);
      }
      return res.error(result.message || 'Failed to learn recipe', { code: result.error }, 400);
    }

    return res.success({
      characterId,
      characterName: ownershipResult.character.name,
      recipe: result.recipe,
      source: result.source,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/recipes/:characterId/known
 * Get all known recipes for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query parameters:
 * - skill: (optional) Filter by skill type
 *
 * Response:
 * - 200: Known recipes retrieved successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/known', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { skill } = req.query;

    // Validate character ID
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Verify character ownership
    const ownershipResult = await verifyCharacterOwnership(characterId, userId);
    if (ownershipResult.error) {
      if (ownershipResult.code === 'NOT_FOUND') {
        return res.notFound(ownershipResult.error);
      }
      return res.forbidden(ownershipResult.error);
    }

    // Load character recipes from database
    await recipeDiscoveryService.loadCharacterRecipes(characterId);

    // Get known recipes
    let recipes;
    if (skill && typeof skill === 'string') {
      recipes = recipeDiscoveryService.getKnownRecipesBySkill(characterId, skill);
    } else {
      recipes = recipeDiscoveryService.getKnownRecipes(characterId);
    }

    return res.success({
      characterId,
      characterName: ownershipResult.character.name,
      count: recipes.length,
      recipes,
      filter: skill ? { skill } : null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/recipes/:characterId/check/:recipeId
 * Check if a character knows a specific recipe
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Check result returned
 * - 400: Invalid parameters
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:characterId/check/:recipeId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { recipeId } = req.params;

    // Validate character ID
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate recipe ID
    if (!recipeId || typeof recipeId !== 'string') {
      return res.error('Recipe ID is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Verify character ownership
    const ownershipResult = await verifyCharacterOwnership(characterId, userId);
    if (ownershipResult.error) {
      if (ownershipResult.code === 'NOT_FOUND') {
        return res.notFound(ownershipResult.error);
      }
      return res.forbidden(ownershipResult.error);
    }

    // Get recipe info
    const recipe = recipeDiscoveryService.getRecipe(recipeId);

    // Check if known
    const known = recipeDiscoveryService.knowsRecipe(characterId, recipeId);

    return res.success({
      characterId,
      characterName: ownershipResult.character.name,
      recipeId,
      known,
      recipe: recipe || null,
      recipeExists: !!recipe
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/recipes/:characterId/unlearn/:recipeId
 * Unlearn a recipe (admin/special cases only)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Recipe unlearned successfully
 * - 400: Invalid parameters or not known
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.delete('/:characterId/unlearn/:recipeId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.characterId, 10);
    const { recipeId } = req.params;

    // Validate character ID
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate recipe ID
    if (!recipeId || typeof recipeId !== 'string') {
      return res.error('Recipe ID is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Verify character ownership
    const ownershipResult = await verifyCharacterOwnership(characterId, userId);
    if (ownershipResult.error) {
      if (ownershipResult.code === 'NOT_FOUND') {
        return res.notFound(ownershipResult.error);
      }
      return res.forbidden(ownershipResult.error);
    }

    // Unlearn the recipe
    const result = await recipeDiscoveryService.unlearnRecipe(characterId, recipeId);

    if (!result.success) {
      if (result.error === 'NOT_KNOWN') {
        return res.error(result.message, { code: 'NOT_KNOWN' }, 400);
      }
      return res.error(result.message || 'Failed to unlearn recipe', { code: result.error }, 400);
    }

    return res.success({
      characterId,
      characterName: ownershipResult.character.name,
      recipe: result.recipe,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
