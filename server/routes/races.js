/**
 * Race Routes
 * Handles race selection and information retrieval
 */

const express = require('express');
const raceService = require('../services/raceService');
const { ErrorCodes } = require('../utils/responseFormatter');

const router = express.Router();

/**
 * GET /api/races
 * Get all available races with their stat bonuses and available classes
 *
 * Response:
 * - 200: Races retrieved successfully
 * - 500: Server error
 */
router.get('/', async (req, res, next) => {
  try {
    const races = await raceService.getAllRaces();

    return res.success({
      races,
      count: races.length
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/races/:name
 * Get a specific race by name with stat bonus preview
 *
 * Response:
 * - 200: Race found
 * - 404: Race not found
 * - 500: Server error
 */
router.get('/:name', async (req, res, next) => {
  try {
    const { name } = req.params;

    const preview = await raceService.getRaceStatBonusPreview(name);

    if (!preview) {
      return res.notFound('Race not found');
    }

    return res.success(preview);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/races/:name/classes
 * Get available classes for a specific race
 *
 * Response:
 * - 200: Classes retrieved successfully
 * - 404: Race not found
 * - 500: Server error
 */
router.get('/:name/classes', async (req, res, next) => {
  try {
    const { name } = req.params;

    const race = await raceService.getRaceByName(name);

    if (!race) {
      return res.notFound('Race not found');
    }

    return res.success({
      race: race.name,
      availableClasses: race.availableClasses,
      count: race.availableClasses.length
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/races/:raceName/classes/:className/validate
 * Check if a class is available for a specific race
 *
 * Response:
 * - 200: Validation result
 * - 404: Race not found
 * - 500: Server error
 */
router.get('/:raceName/classes/:className/validate', async (req, res, next) => {
  try {
    const { raceName, className } = req.params;

    const result = await raceService.isClassAvailableForRace(raceName, className);

    if (result.error) {
      return res.notFound(result.error);
    }

    return res.success({
      race: raceName,
      class: className,
      allowed: result.allowed,
      availableClasses: result.availableClasses,
      noRestrictions: result.noRestrictions || false
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
