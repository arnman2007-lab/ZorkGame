/**
 * Party Routes
 * Handles party creation and management for authenticated users
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const partyService = require('../services/partyService');
const db = require('../database');

const router = express.Router();

/**
 * POST /api/party
 * Create a new party
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: number (the character creating the party)
 * - name: string (optional party name)
 *
 * Response:
 * - 201: Party created successfully
 * - 400: Validation error or already in party
 * - 401: Not authenticated
 * - 403: Character does not belong to user
 * - 500: Server error
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { characterId, name } = req.body;

    // Validate characterId
    if (!characterId || typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'characterId' }
      }, 400);
    }

    // Verify character belongs to user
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

    // Create party with character data
    const result = partyService.createParty(characterId, {
      name,
      leaderData: { name: character.name },
      isOnline: () => true  // Since they're making an API call, consider them online
    });

    if (!result.success) {
      // Map error codes to appropriate HTTP responses
      if (result.errorCode === partyService.PARTY_RESULTS.ALREADY_IN_PARTY) {
        return res.error(result.error, {
          code: ErrorCodes.ALREADY_EXISTS,
          details: { reason: result.errorCode }
        }, 400);
      }
      if (result.errorCode === partyService.PARTY_RESULTS.INVALID_PARTY_NAME) {
        return res.validationError({ name: result.error });
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.created(result.party, { message: result.message });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/party
 * Get current party for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Query params:
 * - characterId: number (the character to check)
 *
 * Response:
 * - 200: Party information or null if not in party
 * - 400: Invalid character ID
 * - 401: Not authenticated
 * - 403: Character does not belong to user
 * - 500: Server error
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

    // Verify character belongs to user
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

    // Get party for character
    const party = partyService.getCharacterParty(characterId);

    if (!party) {
      return res.success({
        inParty: false,
        party: null
      });
    }

    return res.success({
      inParty: true,
      party: {
        id: party.id,
        name: party.name,
        state: party.state,
        leader: {
          characterId: party.leader.characterId,
          characterName: party.leader.characterName
        },
        members: party.members.map(m => ({
          characterId: m.characterId,
          characterName: m.characterName,
          isLeader: m.isLeader
        })),
        memberCount: party.members.length,
        maxSize: party.maxSize
      }
    });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/party/:partyId
 * Get party details by ID
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Party information
 * - 401: Not authenticated
 * - 404: Party not found
 * - 500: Server error
 */
router.get('/:partyId', authenticate, async (req, res, next) => {
  try {
    const partyId = req.params.partyId;

    const party = partyService.getPartyById(partyId);

    if (!party) {
      return res.notFound('Party not found');
    }

    return res.success({
      id: party.id,
      name: party.name,
      state: party.state,
      leader: {
        characterId: party.leader.characterId,
        characterName: party.leader.characterName
      },
      members: party.members.map(m => ({
        characterId: m.characterId,
        characterName: m.characterName,
        isLeader: m.isLeader
      })),
      memberCount: party.members.length,
      maxSize: party.maxSize,
      createdAt: party.createdAt
    });

  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/party/:partyId
 * Disband a party (leader only)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: number (the character disbanding the party, must be leader)
 *
 * Response:
 * - 200: Party disbanded successfully
 * - 400: Invalid request
 * - 401: Not authenticated
 * - 403: Not party leader or character doesn't belong to user
 * - 404: Party not found
 * - 500: Server error
 */
router.delete('/:partyId', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const partyId = req.params.partyId;
    const { characterId } = req.body;

    // Validate characterId
    if (!characterId || typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId <= 0) {
      return res.error('Invalid character ID', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'characterId' }
      }, 400);
    }

    // Verify character belongs to user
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

    // Disband party
    const result = partyService.disbandParty(partyId, characterId);

    if (!result.success) {
      if (result.errorCode === partyService.PARTY_RESULTS.PARTY_NOT_FOUND) {
        return res.notFound(result.error);
      }
      if (result.errorCode === partyService.PARTY_RESULTS.NOT_PARTY_LEADER) {
        return res.forbidden(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success({
      disbanded: true,
      partyId: result.partyId,
      partyName: result.partyName
    }, { message: result.message });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/party/:partyId/members
 * Get party members
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Party members list
 * - 401: Not authenticated
 * - 404: Party not found
 * - 500: Server error
 */
router.get('/:partyId/members', authenticate, async (req, res, next) => {
  try {
    const partyId = req.params.partyId;

    const result = partyService.getPartyMembers(partyId);

    if (!result.success) {
      if (result.errorCode === partyService.PARTY_RESULTS.PARTY_NOT_FOUND) {
        return res.notFound(result.error);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success({
      partyId: result.partyId,
      partyName: result.partyName,
      members: result.members,
      memberCount: result.memberCount,
      maxSize: result.maxSize
    });

  } catch (err) {
    next(err);
  }
});

module.exports = router;
