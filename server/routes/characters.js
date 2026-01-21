/**
 * Character Routes
 * Handles character management for authenticated users
 */

const express = require('express');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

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

module.exports = router;
