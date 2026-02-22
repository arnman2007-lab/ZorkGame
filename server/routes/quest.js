/**
 * Quest Routes
 * Handles quest retrieval and acceptance for authenticated users
 *
 * GET    /api/quest            - List available quests for a character
 * GET    /api/quest/:questId   - Get specific quest details
 * GET    /api/quest/active     - Get active quests for a character
 * POST   /api/quest/:questId/accept - Accept a quest
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const questService = require('../services/questService');
const questAcceptanceService = require('../services/questAcceptanceService');
const db = require('../database');

const router = express.Router();

/**
 * GET /api/quest
 * List available quests for a character
 * Query: characterId, type? (filter by quest type)
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.query.characterId, 10);
    const { type } = req.query;

    if (isNaN(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR, details: { field: 'characterId' } }, 400);
    }

    const character = await db.queryOne('SELECT id, user_id, level FROM characters WHERE id = ?', [characterId]);
    if (!character) return res.notFound('Character not found');
    if (character.user_id !== userId) return res.forbidden('Character does not belong to you');

    if (type && !questService.VALID_QUEST_TYPES.includes(type)) {
      return res.error(`Invalid quest type: ${type}`, { code: ErrorCodes.VALIDATION_ERROR, details: { field: 'type' } }, 400);
    }

    const completedIds = questAcceptanceService.getCompletedQuestIds(characterId);
    const result = questService.getAvailableQuests(
      character.level || 1,
      completedIds,
      { type: type || undefined }
    );

    return res.success({ quests: result.quests, total: result.total });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quest/active
 * Get active quests for a character
 * Query: characterId
 */
router.get('/active', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.query.characterId, 10);

    if (isNaN(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR, details: { field: 'characterId' } }, 400);
    }

    const character = await db.queryOne('SELECT id, user_id FROM characters WHERE id = ?', [characterId]);
    if (!character) return res.notFound('Character not found');
    if (character.user_id !== userId) return res.forbidden('Character does not belong to you');

    const result = questAcceptanceService.getCharacterActiveQuests(characterId);
    return res.success({ activeQuests: result.activeQuests, total: result.total });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quest/:questId
 * Get specific quest details
 */
router.get('/:questId', authenticate, async (req, res, next) => {
  try {
    const result = questService.getQuestById(req.params.questId);
    if (!result.success) return res.notFound(result.error);
    return res.success(result.quest);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quest/:questId/accept
 * Accept a quest for a character
 * Body: { characterId }
 */
router.post('/:questId/accept', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { questId } = req.params;
    const { characterId } = req.body;

    if (!characterId || typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR, details: { field: 'characterId' } }, 400);
    }

    const character = await db.queryOne('SELECT id, user_id, level FROM characters WHERE id = ?', [characterId]);
    if (!character) return res.notFound('Character not found');
    if (character.user_id !== userId) return res.forbidden('Character does not belong to you');

    const result = questAcceptanceService.acceptQuest(characterId, questId, {
      characterLevel: character.level || 1
    });

    if (!result.success) {
      if (result.errorCode === questAcceptanceService.ACCEPTANCE_RESULTS.QUEST_NOT_FOUND) {
        return res.notFound(result.error);
      }
      if (result.errorCode === questAcceptanceService.ACCEPTANCE_RESULTS.ALREADY_ACCEPTED ||
          result.errorCode === questAcceptanceService.ACCEPTANCE_RESULTS.ALREADY_COMPLETED) {
        return res.error(result.error, { code: ErrorCodes.ALREADY_EXISTS, details: { reason: result.errorCode } }, 409);
      }
      if (result.errorCode === questAcceptanceService.ACCEPTANCE_RESULTS.LEVEL_REQUIREMENT_NOT_MET ||
          result.errorCode === questAcceptanceService.ACCEPTANCE_RESULTS.PREREQUISITE_NOT_MET) {
        return res.error(result.error, { code: result.errorCode }, 403);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.created(result.activeQuest, { message: result.message });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
