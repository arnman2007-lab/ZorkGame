/**
 * Achievement Point Service
 * Tracks total achievement points per character, awards points on unlock,
 * and provides tier rankings based on point totals.
 */

// ============================================
// Constants
// ============================================

const POINT_TIERS = [
  { name: 'Diamond',  minPoints: 1000 },
  { name: 'Platinum', minPoints: 500  },
  { name: 'Gold',     minPoints: 250  },
  { name: 'Silver',   minPoints: 100  },
  { name: 'Bronze',   minPoints: 25   },
  { name: 'Unranked', minPoints: 0    }
];

const EVENTS = {
  POINTS_AWARDED:  'points_awarded',
  POINTS_DEDUCTED: 'points_deducted'
};

// ============================================
// In-Memory State
// ============================================

/** characterId -> total points (number) */
const pointTotals = new Map();

/** Event listeners */
const eventListeners = new Map();

// ============================================
// Internal Helpers
// ============================================

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

function validatePoints(pts) {
  return Number.isInteger(pts) && pts > 0;
}

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function ensureCharacter(characterId) {
  if (!pointTotals.has(characterId)) {
    pointTotals.set(characterId, 0);
  }
}

// ============================================
// Public API
// ============================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Award achievement points to a character
 * @param {number} characterId
 * @param {number} points - Positive integer
 * @returns {{ success: boolean, totalPoints?: number, error?: string }}
 */
function awardPoints(characterId, points) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'invalid_character' };
  }
  if (!validatePoints(points)) {
    return { success: false, error: 'invalid_points' };
  }

  ensureCharacter(characterId);
  const newTotal = pointTotals.get(characterId) + points;
  pointTotals.set(characterId, newTotal);

  emitEvent(EVENTS.POINTS_AWARDED, { characterId, points, totalPoints: newTotal });

  return { success: true, totalPoints: newTotal };
}

/**
 * Deduct achievement points from a character (floor at 0)
 * @param {number} characterId
 * @param {number} points - Positive integer
 * @returns {{ success: boolean, totalPoints?: number, error?: string }}
 */
function deductPoints(characterId, points) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'invalid_character' };
  }
  if (!validatePoints(points)) {
    return { success: false, error: 'invalid_points' };
  }

  ensureCharacter(characterId);
  const current = pointTotals.get(characterId);
  const newTotal = Math.max(0, current - points);
  pointTotals.set(characterId, newTotal);

  emitEvent(EVENTS.POINTS_DEDUCTED, { characterId, points, totalPoints: newTotal });

  return { success: true, totalPoints: newTotal };
}

/**
 * Get total achievement points for a character
 * @param {number} characterId
 * @returns {{ success: boolean, totalPoints?: number, error?: string }}
 */
function getTotalPoints(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'invalid_character' };
  }

  const total = pointTotals.get(characterId) || 0;
  return { success: true, totalPoints: total };
}

/**
 * Get the point tier for a character based on their total points
 * @param {number} characterId
 * @returns {{ success: boolean, tier?: string, totalPoints?: number, error?: string }}
 */
function getPointTier(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'invalid_character' };
  }

  const total = pointTotals.get(characterId) || 0;
  const tier = POINT_TIERS.find(t => total >= t.minPoints);

  return { success: true, tier: tier ? tier.name : 'Unranked', totalPoints: total };
}

/**
 * Compute rank of a character among a set of character IDs (1 = highest points)
 * @param {number} characterId
 * @param {number[]} allCharacterIds
 * @returns {{ success: boolean, rank?: number, totalCharacters?: number, error?: string }}
 */
function getRankAmong(characterId, allCharacterIds) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'invalid_character' };
  }
  if (!Array.isArray(allCharacterIds)) {
    return { success: false, error: 'invalid_input' };
  }

  const myPoints = pointTotals.get(characterId) || 0;
  let rank = 1;
  for (const id of allCharacterIds) {
    if (id === characterId) continue;
    const theirPoints = pointTotals.get(id) || 0;
    if (theirPoints > myPoints) rank++;
  }

  return { success: true, rank, totalCharacters: allCharacterIds.length };
}

/**
 * Handle an achievement_unlocked event from achievementUnlockChecker.
 * Looks up the achievement's point value from a provided getter and awards them.
 * @param {{ characterId: number, achievementId: string|number }} event
 * @param {Function} getAchievementFn - getAchievement(id) from achievementUnlockChecker
 * @returns {{ success: boolean, pointsAwarded?: number, totalPoints?: number }}
 */
function handleAchievementUnlock(event, getAchievementFn) {
  if (!event || !validateCharacterId(event.characterId)) {
    return { success: false, error: 'invalid_event' };
  }

  const achievement = typeof getAchievementFn === 'function'
    ? getAchievementFn(event.achievementId)
    : null;

  const points = (achievement && Number.isInteger(achievement.points) && achievement.points > 0)
    ? achievement.points
    : 0;

  if (points === 0) {
    return { success: true, pointsAwarded: 0, totalPoints: pointTotals.get(event.characterId) || 0 };
  }

  const result = awardPoints(event.characterId, points);
  return { success: result.success, pointsAwarded: points, totalPoints: result.totalPoints };
}

/**
 * Get a sorted leaderboard snapshot from the current in-memory state
 * @param {number} [limit=10]
 * @returns {{ success: boolean, leaderboard: Array<{ characterId, totalPoints, tier }> }}
 */
function getLeaderboard(limit = 10) {
  const entries = [];
  for (const [characterId, totalPoints] of pointTotals) {
    const tier = POINT_TIERS.find(t => totalPoints >= t.minPoints);
    entries.push({ characterId, totalPoints, tier: tier ? tier.name : 'Unranked' });
  }
  entries.sort((a, b) => b.totalPoints - a.totalPoints);
  return { success: true, leaderboard: entries.slice(0, limit) };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  pointTotals.clear();
  eventListeners.clear();
}

// ============================================
// Exports
// ============================================

module.exports = {
  POINT_TIERS,
  EVENTS,
  on,
  off,
  awardPoints,
  deductPoints,
  getTotalPoints,
  getPointTier,
  getRankAmong,
  handleAchievementUnlock,
  getLeaderboard,
  reset
};
