/**
 * Leaderboard Routes
 * GET /api/leaderboard/:type        - Get top 100 entries for a leaderboard type
 * GET /api/leaderboard/:type/me     - Get a specific character's rank (requires auth)
 *
 * Supported types: level, wealth, crafting, quests, pvp
 */

const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const levelLB = require('../services/levelLeaderboardService');
const wealthLB = require('../services/wealthLeaderboardService');
const craftingLB = require('../services/craftingLeaderboardService');
const questLB = require('../services/questLeaderboardService');
const pvpLB = require('../services/pvpLeaderboardService');
const { success, error } = require('../utils/responseFormatter');

const router = express.Router();

const SERVICES = {
  level: levelLB,
  wealth: wealthLB,
  crafting: craftingLB,
  quests: questLB,
  pvp: pvpLB
};

const VALID_TYPES = Object.keys(SERVICES);

/**
 * GET /api/leaderboard/:type
 * Returns the top 100 entries for the given leaderboard type.
 * Optional query param: season (default: 'all-time')
 */
router.get('/:type', (req, res) => {
  const { type } = req.params;
  const season = req.query.season || 'all-time';

  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json(error(`Invalid leaderboard type. Valid types: ${VALID_TYPES.join(', ')}`, 'INVALID_TYPE'));
  }

  const service = SERVICES[type];
  const entries = service.getTopPlayers(season);

  return res.json(success({ type, season, entries }));
});

/**
 * GET /api/leaderboard/:type/me
 * Returns the authenticated character's rank for the given leaderboard type.
 * Requires JWT auth. Optional query param: season (default: 'all-time')
 * Note: character_id is taken from the JWT user id for simplicity.
 */
router.get('/:type/me', authenticate, (req, res) => {
  const { type } = req.params;
  const season = req.query.season || 'all-time';
  const characterId = req.query.character_id || (req.user && req.user.id);

  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json(error(`Invalid leaderboard type. Valid types: ${VALID_TYPES.join(', ')}`, 'INVALID_TYPE'));
  }

  if (!characterId) {
    return res.status(400).json(error('character_id is required', 'MISSING_CHARACTER_ID'));
  }

  const service = SERVICES[type];
  const entry = service.getPlayerRank(characterId, season);

  return res.json(success({ type, season, entry }));
});

module.exports = router;
