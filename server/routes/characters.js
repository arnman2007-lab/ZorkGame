/**
 * Character Routes
 * Handles character management for authenticated users
 */

const express = require('express');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const { checkProfanity } = require('../utils/profanityFilter');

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
        created_at
      FROM characters
      WHERE user_id = ?
      ORDER BY created_at DESC`,
      [userId]
    );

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
       VALUES (?, ?, ?, ?, 1, 0, ?, ?, NULL, 0, 0)`,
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

module.exports = router;
