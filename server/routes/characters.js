/**
 * Character Routes
 * Handles character management for authenticated users
 */

const express = require('express');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const { checkProfanity } = require('../utils/profanityFilter');
const statRerollService = require('../services/statRerollService');
const respawnService = require('../services/respawnService');
const { getConfig } = require('../config');

const router = express.Router();

/**
 * Validate character name format and content
 * @param {string} name - Character name to validate
 * @returns {Object} - { valid: boolean, error: string|null }
 */
function validateCharacterName(name) {
  if (!name || typeof name !== 'string') {
    return { valid: false, error: 'Character name is required' };
  }

  const trimmed = name.trim();

  if (trimmed.length < 2) {
    return { valid: false, error: 'Character name must be at least 2 characters' };
  }

  if (trimmed.length > 50) {
    return { valid: false, error: 'Character name must be at most 50 characters' };
  }

  // Allow letters, numbers, spaces, apostrophes, and hyphens (fantasy names)
  const nameRegex = /^[a-zA-Z][a-zA-Z0-9 '\-]*$/;
  if (!nameRegex.test(trimmed)) {
    return { valid: false, error: 'Character name must start with a letter and can only contain letters, numbers, spaces, apostrophes, and hyphens' };
  }

  // Check for profanity
  const profanityCheck = checkProfanity(trimmed);
  if (!profanityCheck.clean) {
    return { valid: false, error: 'Character name contains inappropriate content' };
  }

  return { valid: true, error: null };
}

/**
 * GET /api/characters
 * Get all characters for the authenticated user
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Characters retrieved successfully
 * - 401: Not authenticated or invalid token
 * - 500: Server error
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Fetch all characters for this user
    const characters = await db.query(
      `SELECT
        id,
        name,
        race,
        class,
        level,
        exp,
        health,
        mana,
        current_map,
        x_coord,
        y_coord,
        admin_level,
        is_locked,
        lock_reason,
        lock_expires_at,
        created_at
      FROM characters
      WHERE user_id = ?
      ORDER BY created_at DESC`,
      [userId]
    );

    // Auto-expire locks
    for (const c of characters) {
      if (c.is_locked && c.lock_expires_at && new Date(c.lock_expires_at) < new Date()) {
        await db.query('UPDATE characters SET is_locked=0, lock_reason=NULL, lock_expires_at=NULL WHERE id=?', [c.id]);
        c.is_locked = 0;
        c.lock_reason = null;
        c.lock_expires_at = null;
      }
    }

    return res.success({
      characters,
      count: characters.length
    });

  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/characters
 * Create a new character for the authenticated user
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - name: string (2-50 chars, starts with letter)
 * - race: string (must exist in races table)
 * - class: string (must exist in classes table and be available for the race)
 *
 * Response:
 * - 201: Character created successfully
 * - 400: Validation error
 * - 401: Not authenticated or invalid token
 * - 409: Character name already exists
 * - 500: Server error
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, race, class: characterClass } = req.body;

    // Collect validation errors
    const errors = {};

    // Validate name
    const nameValidation = validateCharacterName(name);
    if (!nameValidation.valid) {
      errors.name = nameValidation.error;
    }

    // Validate race is provided
    if (!race || typeof race !== 'string' || race.trim().length === 0) {
      errors.race = 'Race is required';
    }

    // Validate class is provided
    if (!characterClass || typeof characterClass !== 'string' || characterClass.trim().length === 0) {
      errors.class = 'Class is required';
    }

    // Return validation errors if any
    if (Object.keys(errors).length > 0) {
      return res.validationError(errors);
    }

    const trimmedName = name.trim();
    const trimmedRace = race.trim();
    const trimmedClass = characterClass.trim();

    // Check character limit for this account
    const config = getConfig();
    const maxCharacters = config.game.maxCharactersPerAccount;

    const characterCountResult = await db.queryOne(
      'SELECT COUNT(*) as count FROM characters WHERE user_id = ?',
      [userId]
    );

    const currentCharacterCount = characterCountResult ? characterCountResult.count : 0;

    if (currentCharacterCount >= maxCharacters) {
      return res.error(`Character limit reached. Maximum ${maxCharacters} characters per account.`, {
        code: ErrorCodes.LIMIT_REACHED,
        details: {
          currentCount: currentCharacterCount,
          maxAllowed: maxCharacters
        }
      }, 400);
    }

    // Check if character name already exists (globally unique)
    const existingCharacter = await db.queryOne(
      'SELECT id FROM characters WHERE name = ?',
      [trimmedName]
    );

    if (existingCharacter) {
      return res.error('Character name already exists', {
        code: ErrorCodes.ALREADY_EXISTS,
        details: { field: 'name' }
      }, 409);
    }

    // Validate race exists
    const raceData = await db.queryOne(
      'SELECT id, name, stat_bonuses_json, available_classes_json FROM races WHERE name = ?',
      [trimmedRace]
    );

    if (!raceData) {
      return res.error('Invalid race', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'race' }
      }, 400);
    }

    // Validate class exists
    const classData = await db.queryOne(
      'SELECT id, name, starting_stats_json FROM classes WHERE name = ?',
      [trimmedClass]
    );

    if (!classData) {
      return res.error('Invalid class', {
        code: ErrorCodes.VALIDATION_ERROR,
        details: { field: 'class' }
      }, 400);
    }

    // Parse available classes for this race
    let availableClasses;
    try {
      availableClasses = typeof raceData.available_classes_json === 'string'
        ? JSON.parse(raceData.available_classes_json)
        : raceData.available_classes_json;
    } catch (e) {
      availableClasses = [];
    }

    // Check if class is available for this race
    if (Array.isArray(availableClasses) && availableClasses.length > 0) {
      const classAllowed = availableClasses.some(
        c => c.toLowerCase() === trimmedClass.toLowerCase()
      );
      if (!classAllowed) {
        return res.error(`Class "${trimmedClass}" is not available for race "${trimmedRace}"`, {
          code: ErrorCodes.VALIDATION_ERROR,
          details: { field: 'class', availableClasses }
        }, 400);
      }
    }

    // Parse starting stats from class
    let startingStats;
    try {
      startingStats = typeof classData.starting_stats_json === 'string'
        ? JSON.parse(classData.starting_stats_json)
        : classData.starting_stats_json;
    } catch (e) {
      startingStats = {};
    }

    // Parse race stat bonuses
    let raceBonuses;
    try {
      raceBonuses = typeof raceData.stat_bonuses_json === 'string'
        ? JSON.parse(raceData.stat_bonuses_json)
        : raceData.stat_bonuses_json;
    } catch (e) {
      raceBonuses = {};
    }

    // Calculate final starting stats (class base + race bonuses)
    const baseHealth = (startingStats.health || 100) + (raceBonuses.health || 0);
    const baseMana = (startingStats.mana || 50) + (raceBonuses.mana || 0);

    // Insert new character
    const result = await db.query(
      `INSERT INTO characters (user_id, name, race, class, level, exp, health, mana, current_map, x_coord, y_coord)
       VALUES (?, ?, ?, ?, 1, 0, ?, ?, 1, 500, 470)`,
      [userId, trimmedName, trimmedRace, trimmedClass, baseHealth, baseMana]
    );

    // Fetch the created character
    const newCharacter = await db.queryOne(
      `SELECT id, name, race, class, level, exp, health, mana, current_map, x_coord, y_coord, created_at
       FROM characters WHERE id = ?`,
      [result.insertId]
    );

    return res.created(newCharacter, { message: 'Character created successfully' });

  } catch (err) {
    // Handle database errors
    if (err.code === 'ER_DUP_ENTRY') {
      return res.error('Character name already exists', {
        code: ErrorCodes.ALREADY_EXISTS,
        details: { field: 'name' }
      }, 409);
    }

    next(err);
  }
});

/**
 * GET /api/characters/:id/stats
 * Get current stats and reroll status for a character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Stats retrieved successfully
 * - 401: Not authenticated
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:id/stats', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await statRerollService.getCurrentStats(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound('Character not found');
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden('Not authorized to access this character');
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/characters/:id/reroll/status
 * Get reroll status for a character (rerolls used, remaining)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Reroll status retrieved successfully
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:id/reroll/status', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await statRerollService.getRerollStatus(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound('Character not found');
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden('Not authorized to access this character');
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/characters/:id/reroll/preview
 * Generate a preview of new stats (does not consume a reroll)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Preview generated successfully
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 400: No rerolls remaining
 * - 500: Server error
 */
router.post('/:id/reroll/preview', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await statRerollService.generateStatPreview(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound('Character not found');
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden('Not authorized to access this character');
      }
      if (result.code === 'NO_REROLLS') {
        return res.error('No rerolls remaining', { code: ErrorCodes.LIMIT_REACHED }, 400);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/characters/:id/reroll/apply
 * Apply a stat reroll (consumes one reroll)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Stats rerolled successfully
 * - 401: Not authenticated
 * - 403: Not authorized
 * - 404: Character not found
 * - 400: No rerolls remaining
 * - 500: Server error
 */
router.post('/:id/reroll/apply', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await statRerollService.applyStatReroll(characterId, userId);

    if (result.error) {
      if (result.code === 'NOT_FOUND') {
        return res.notFound('Character not found');
      }
      if (result.code === 'FORBIDDEN') {
        return res.forbidden('Not authorized to access this character');
      }
      if (result.code === 'NO_REROLLS') {
        return res.error('No rerolls remaining', { code: ErrorCodes.LIMIT_REACHED }, 400);
      }
      return res.error(result.error, { code: result.code }, 400);
    }

    return res.success(result, { message: 'Stats rerolled successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/characters/:id
 * Delete a character belonging to the authenticated user
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Character deleted successfully
 * - 400: Invalid character ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 500: Server error
 */
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    // Validate character ID format
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Check if character exists
    const character = await db.queryOne(
      'SELECT id, user_id, name FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return res.notFound('Character not found');
    }

    // Check ownership - only the owner can delete their character
    if (character.user_id !== userId) {
      return res.forbidden('Not authorized to delete this character');
    }

    // Delete the character
    await db.query('DELETE FROM characters WHERE id = ?', [characterId]);

    return res.success({
      deleted: true,
      characterId: characterId,
      characterName: character.name
    }, { message: 'Character deleted successfully' });

  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/characters/:id/respawn
 * Respawn a dead character at their respawn location
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Character respawned successfully
 * - 400: Character is not dead or invalid ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 500: Server error
 */
router.post('/:id/respawn', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    // Validate character ID format
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    const result = await respawnService.respawnCharacter(characterId, userId);

    if (!result.success) {
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND) {
        return res.notFound('Character not found');
      }
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.NOT_AUTHORIZED) {
        return res.forbidden('Not authorized to respawn this character');
      }
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD) {
        return res.error('Character is not dead', { code: ErrorCodes.INVALID_STATE }, 400);
      }
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION) {
        return res.error('No respawn location available', { code: ErrorCodes.NOT_FOUND }, 400);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success({
      characterId: result.characterId,
      characterName: result.characterName,
      level: result.level,
      location: result.location,
      respawnType: result.respawnType,
      health: result.health,
      maxHealth: result.maxHealth,
      mana: result.mana,
      maxMana: result.maxMana,
      deathData: result.deathData
    }, { message: result.message });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/characters/:id/respawn/preview
 * Get a preview of respawn information for a dead character
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Respawn preview retrieved successfully
 * - 400: Character is not dead or invalid ID
 * - 401: Not authenticated or invalid token
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 500: Server error
 */
router.get('/:id/respawn/preview', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const characterId = parseInt(req.params.id, 10);

    // Validate character ID format
    if (isNaN(characterId)) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // First check if user owns this character
    const character = await db.queryOne(
      'SELECT id, user_id FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return res.notFound('Character not found');
    }

    if (character.user_id !== userId) {
      return res.forbidden('Not authorized to view this character');
    }

    const result = await respawnService.getRespawnPreview(characterId);

    if (!result.success) {
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD) {
        return res.error('Character is not dead', { code: ErrorCodes.INVALID_STATE }, 400);
      }
      if (result.errorCode === respawnService.RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION) {
        return res.error('No respawn location available', { code: ErrorCodes.NOT_FOUND }, 400);
      }
      return res.error(result.error, { code: result.errorCode }, 400);
    }

    return res.success(result);

  } catch (err) {
    next(err);
  }
});

module.exports = router;
