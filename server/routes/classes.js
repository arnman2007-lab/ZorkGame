/**
 * Class Routes
 * Handles class selection and information retrieval
 */

const express = require('express');
const classService = require('../services/classService');
const { ErrorCodes } = require('../utils/responseFormatter');

const router = express.Router();

/**
 * GET /api/classes
 * Get all available classes with their starting stats and skills
 *
 * Response:
 * - 200: Classes retrieved successfully
 * - 500: Server error
 */
router.get('/', async (req, res, next) => {
  try {
    const classes = await classService.getAllClasses();

    return res.success({
      classes,
      count: classes.length
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/classes/:name
 * Get a specific class by name with starting stats preview
 *
 * Response:
 * - 200: Class found
 * - 404: Class not found
 * - 500: Server error
 */
router.get('/:name', async (req, res, next) => {
  try {
    const { name } = req.params;

    const preview = await classService.getClassStartingStatsPreview(name);

    if (!preview) {
      return res.notFound('Class not found');
    }

    return res.success(preview);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/classes/:name/preview
 * Get character creation preview for a class (with optional race parameter)
 *
 * Query parameters:
 * - race: (optional) Race name to include race bonuses in preview
 *
 * Response:
 * - 200: Preview generated successfully
 * - 404: Class not found
 * - 500: Server error
 */
router.get('/:name/preview', async (req, res, next) => {
  try {
    const { name } = req.params;
    const { race } = req.query;

    const preview = await classService.getCharacterCreationPreview(name, race || null);

    if (!preview) {
      return res.notFound('Class not found');
    }

    return res.success(preview);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/classes/for-race/:raceName
 * Get all classes available for a specific race
 *
 * Response:
 * - 200: Classes retrieved successfully
 * - 404: Race not found
 * - 500: Server error
 */
router.get('/for-race/:raceName', async (req, res, next) => {
  try {
    const { raceName } = req.params;

    const result = await classService.getClassesForRace(raceName);

    if (result.error) {
      return res.notFound(result.error);
    }

    return res.success({
      race: raceName,
      classes: result.classes,
      count: result.classes.length,
      noRestrictions: result.noRestrictions || false
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/classes/:name/validate
 * Check if a class exists
 *
 * Response:
 * - 200: Validation result
 * - 500: Server error
 */
router.get('/:name/validate', async (req, res, next) => {
  try {
    const { name } = req.params;

    const exists = await classService.classExists(name);

    return res.success({
      class: name,
      exists: exists
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
