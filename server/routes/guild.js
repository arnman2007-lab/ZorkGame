/**
 * Guild Routes
 * Handles guild creation and retrieval for authenticated users
 *
 * POST   /api/guild          - Create a new guild
 * GET    /api/guild          - Get current guild for a character
 * GET    /api/guild/list     - List all active guilds
 * GET    /api/guild/:guildId - Get guild by ID
 * DELETE /api/guild/:guildId - Disband guild (leader only)
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const guildService = require('../services/guildService');
const db = require('../database');

const router = express.Router();

/**
 * POST /api/guild
 * Create a new guild
 *
 * Body: { characterId, name, tag, description?, requirements? }
 * Response 201: guild object
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { characterId, name, tag, description, requirements } = req.body;

    if (!characterId || typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'characterId' }
      }, 400);
    }

    const character = await db.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return res.notFound('Character not found');
    }

    if (character.user_id !== userId) {
      return res.forbidden('Character does not belong to you');
    }

    const result = guildService.createGuild(characterId, {
      name,
      tag,
      description,
      requirements,
      leaderData: { name: character.name }
    });

    if (!result.success) {
      if (result.errorCode === guildService.GUILD_RESULTS.ALREADY_IN_GUILD) {
        return res.error(result.error, { code: ErrorCodes.ALREADY_EXISTS, details: { reason: result.errorCode } }, 400);
      }
      if (result.errorCode === guildService.GUILD_RESULTS.INVALID_GUILD_NAME ||
          result.errorCode === guildService.GUILD_RESULTS.INVALID_GUILD_TAG) {
        return res.validationError({ [result.errorCode === guildService.GUILD_RESULTS.INVALID_GUILD_NAME ? 'name' : 'tag']: result.error });
      }
      if (result.errorCode === guildService.GUILD_RESULTS.NAME_TAKEN ||
          result.errorCode === guildService.GUILD_RESULTS.TAG_TAKEN) {
        return res.error(result.error, { code: ErrorCodes.ALREADY_EXISTS, details: { reason: result.errorCode } }, 409);
      }
      if (result.errorCode === guildService.GUILD_RESULTS.INVALID_REQUIREMENTS) {
        return res.validationError({ requirements: result.error });
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.created(result.guild, { message: result.message });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/guild
 * Get current guild for a character (pass ?characterId=N)
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.query.characterId, 10);

    if (isNaN(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'characterId' }
      }, 400);
    }

    const character = await db.queryOne(
      'SELECT id, user_id FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) return res.notFound('Character not found');
    if (character.user_id !== userId) return res.forbidden('Character does not belong to you');

    const guild = guildService.getCharacterGuild(characterId);

    if (!guild) {
      return res.success({ inGuild: false, guild: null });
    }

    return res.success({ inGuild: true, guild: guildService._publicGuild(guild) });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/guild/list
 * List all active guilds (public)
 */
router.get('/list', authenticate, async (req, res, next) => {
  try {
    const guilds = guildService.getActiveGuilds();
    return res.success({ guilds, total: guilds.length });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/guild/:guildId
 * Get guild by ID
 */
router.get('/:guildId', authenticate, async (req, res, next) => {
  try {
    const guild = guildService.getGuildById(req.params.guildId);
    if (!guild) return res.notFound('Guild not found');
    return res.success(guildService._publicGuild(guild));
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/guild/:guildId
 * Disband a guild (Guild Master only)
 *
 * Body: { characterId }
 */
router.delete('/:guildId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { guildId } = req.params;
    const { characterId } = req.body;

    if (!characterId || typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'characterId' }
      }, 400);
    }

    const character = await db.queryOne(
      'SELECT id, user_id FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) return res.notFound('Character not found');
    if (character.user_id !== userId) return res.forbidden('Character does not belong to you');

    const result = guildService.disbandGuild(guildId, characterId);

    if (!result.success) {
      if (result.errorCode === guildService.GUILD_RESULTS.GUILD_NOT_FOUND) {
        return res.notFound(result.error);
      }
      if (result.errorCode === guildService.GUILD_RESULTS.NOT_GUILD_LEADER) {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success({ disbanded: true, guildId: result.guildId, guildName: result.guildName }, { message: result.message });

  } catch (err) {
    next(err);
  }
});

module.exports = router;
