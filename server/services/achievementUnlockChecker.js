/**
 * Achievement Unlock Checker
 * Checks if a character has met the requirements to unlock an achievement,
 * tracks progress, and records unlocks in memory (with DB integration hooks).
 */

// ============================================
// Constants
// ============================================

const UNLOCK_RESULT = {
  UNLOCKED: 'unlocked',
  ALREADY_UNLOCKED: 'already_unlocked',
  NOT_MET: 'not_met',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_ACHIEVEMENT: 'invalid_achievement',
  PROGRESS_UPDATED: 'progress_updated'
};

const REQUIREMENT_TYPES = {
  LEVEL: 'level',
  KILLS: 'kills',
  ITEMS_CRAFTED: 'items_crafted',
  QUESTS_COMPLETED: 'quests_completed',
  LOCATIONS_VISITED: 'locations_visited',
  GOLD_EARNED: 'gold_earned',
  DEATHS: 'deaths',
  ITEMS_COLLECTED: 'items_collected'
};

const UNLOCK_EVENTS = {
  ACHIEVEMENT_UNLOCKED: 'achievement_unlocked',
  PROGRESS_UPDATED: 'progress_updated'
};

// ============================================
// In-Memory State
// ============================================

/**
 * Map of characterId -> Map of achievementId -> { progress, unlockedAt }
 * @type {Map<number, Map<string|number, { progress: Object, unlockedAt: Date|null }>>}
 */
const characterAchievements = new Map();

/**
 * Achievement definitions cache: achievementId -> achievement object
 * @type {Map<string|number, Object>}
 */
const achievementRegistry = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
const eventListeners = new Map();

// ============================================
// Internal Helpers
// ============================================

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

function validateAchievementId(id) {
  return id !== null && id !== undefined && (typeof id === 'string' || Number.isInteger(id));
}

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function getCharacterAchievementMap(characterId) {
  if (!characterAchievements.has(characterId)) {
    characterAchievements.set(characterId, new Map());
  }
  return characterAchievements.get(characterId);
}

function getAchievementRecord(characterId, achievementId) {
  return getCharacterAchievementMap(characterId).get(achievementId) || null;
}

// ============================================
// Requirement Checking
// ============================================

/**
 * Evaluate a single requirement against character stats
 * @param {Object} requirement - { type, value }
 * @param {Object} stats - Character's current stats/progress data
 * @returns {{ met: boolean, current: number, required: number }}
 */
function evaluateRequirement(requirement, stats) {
  const required = requirement.value || 0;
  let current = 0;

  switch (requirement.type) {
    case REQUIREMENT_TYPES.LEVEL:
      current = stats.level || 0;
      break;
    case REQUIREMENT_TYPES.KILLS:
      current = stats.kills || 0;
      break;
    case REQUIREMENT_TYPES.ITEMS_CRAFTED:
      current = stats.itemsCrafted || 0;
      break;
    case REQUIREMENT_TYPES.QUESTS_COMPLETED:
      current = stats.questsCompleted || 0;
      break;
    case REQUIREMENT_TYPES.LOCATIONS_VISITED:
      current = stats.locationsVisited || 0;
      break;
    case REQUIREMENT_TYPES.GOLD_EARNED:
      current = stats.goldEarned || 0;
      break;
    case REQUIREMENT_TYPES.DEATHS:
      current = stats.deaths || 0;
      break;
    case REQUIREMENT_TYPES.ITEMS_COLLECTED:
      current = stats.itemsCollected || 0;
      break;
    default:
      current = 0;
  }

  return { met: current >= required, current, required };
}

/**
 * Check if all requirements in a requirements_json are met
 * @param {Object[]|null} requirements - Array of requirement objects
 * @param {Object} stats - Character stats
 * @returns {{ allMet: boolean, results: Array }}
 */
function checkRequirements(requirements, stats) {
  if (!requirements || requirements.length === 0) {
    return { allMet: true, results: [] };
  }

  const results = requirements.map(req => ({
    type: req.type,
    ...evaluateRequirement(req, stats)
  }));

  return {
    allMet: results.every(r => r.met),
    results
  };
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
 * Register an achievement definition for lookup
 * @param {Object} achievement - Achievement object with id, name, requirements_json
 */
function registerAchievement(achievement) {
  if (!achievement || !validateAchievementId(achievement.id)) return;
  achievementRegistry.set(achievement.id, achievement);
}

/**
 * Get a registered achievement by id
 * @param {string|number} achievementId
 * @returns {Object|null}
 */
function getAchievement(achievementId) {
  return achievementRegistry.get(achievementId) || null;
}

/**
 * Check if a specific achievement is already unlocked for a character
 * @param {number} characterId
 * @param {string|number} achievementId
 * @returns {boolean}
 */
function isAchievementUnlocked(characterId, achievementId) {
  if (!validateCharacterId(characterId)) return false;
  const record = getAchievementRecord(characterId, achievementId);
  return !!(record && record.unlockedAt);
}

/**
 * Check if a character meets the requirements for an achievement
 * @param {number} characterId
 * @param {string|number} achievementId
 * @param {Object} characterStats - Current stats { level, kills, questsCompleted, ... }
 * @returns {{ canUnlock: boolean, alreadyUnlocked: boolean, requirements?: Array, errorCode?: string }}
 */
function checkAchievementRequirements(characterId, achievementId, characterStats = {}) {
  if (!validateCharacterId(characterId)) {
    return { canUnlock: false, alreadyUnlocked: false, errorCode: UNLOCK_RESULT.INVALID_CHARACTER };
  }

  if (!validateAchievementId(achievementId)) {
    return { canUnlock: false, alreadyUnlocked: false, errorCode: UNLOCK_RESULT.INVALID_ACHIEVEMENT };
  }

  // Check if already unlocked
  if (isAchievementUnlocked(characterId, achievementId)) {
    return { canUnlock: false, alreadyUnlocked: true, errorCode: UNLOCK_RESULT.ALREADY_UNLOCKED };
  }

  // Look up achievement definition
  const achievement = getAchievement(achievementId);
  const requirements = achievement ? achievement.requirements_json : null;

  const { allMet, results } = checkRequirements(requirements, characterStats);

  return {
    canUnlock: allMet,
    alreadyUnlocked: false,
    requirements: results
  };
}

/**
 * Attempt to unlock an achievement for a character
 * @param {number} characterId
 * @param {string|number} achievementId
 * @param {Object} characterStats - Current stats used to verify requirements
 * @returns {{ success: boolean, result: string, achievementId?, achievementName? }}
 */
function unlockAchievement(characterId, achievementId, characterStats = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, result: UNLOCK_RESULT.INVALID_CHARACTER };
  }

  if (!validateAchievementId(achievementId)) {
    return { success: false, result: UNLOCK_RESULT.INVALID_ACHIEVEMENT };
  }

  if (isAchievementUnlocked(characterId, achievementId)) {
    return { success: false, result: UNLOCK_RESULT.ALREADY_UNLOCKED };
  }

  // Check requirements
  const check = checkAchievementRequirements(characterId, achievementId, characterStats);
  if (!check.canUnlock) {
    return { success: false, result: UNLOCK_RESULT.NOT_MET, requirements: check.requirements };
  }

  // Record the unlock
  const charMap = getCharacterAchievementMap(characterId);
  const existing = charMap.get(achievementId) || { progress: {} };
  charMap.set(achievementId, { ...existing, unlockedAt: new Date() });

  const achievement = getAchievement(achievementId);
  const achievementName = achievement ? achievement.name : String(achievementId);

  emitEvent(UNLOCK_EVENTS.ACHIEVEMENT_UNLOCKED, {
    characterId,
    achievementId,
    achievementName,
    unlockedAt: charMap.get(achievementId).unlockedAt
  });

  return {
    success: true,
    result: UNLOCK_RESULT.UNLOCKED,
    achievementId,
    achievementName,
    message: `Achievement unlocked: ${achievementName}`
  };
}

/**
 * Update progress toward an achievement (does not unlock)
 * @param {number} characterId
 * @param {string|number} achievementId
 * @param {Object} progressData - Progress fields to merge in
 * @returns {{ success: boolean, result: string, progress?: Object }}
 */
function updateAchievementProgress(characterId, achievementId, progressData = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, result: UNLOCK_RESULT.INVALID_CHARACTER };
  }

  if (!validateAchievementId(achievementId)) {
    return { success: false, result: UNLOCK_RESULT.INVALID_ACHIEVEMENT };
  }

  const charMap = getCharacterAchievementMap(characterId);
  const existing = charMap.get(achievementId) || { progress: {}, unlockedAt: null };
  const updatedProgress = { ...existing.progress, ...progressData };
  charMap.set(achievementId, { ...existing, progress: updatedProgress });

  emitEvent(UNLOCK_EVENTS.PROGRESS_UPDATED, { characterId, achievementId, progress: updatedProgress });

  return {
    success: true,
    result: UNLOCK_RESULT.PROGRESS_UPDATED,
    progress: { ...updatedProgress }
  };
}

/**
 * Get achievement progress for a character
 * @param {number} characterId
 * @param {string|number} achievementId
 * @returns {{ found: boolean, progress?: Object, unlockedAt?: Date|null }}
 */
function getAchievementProgress(characterId, achievementId) {
  if (!validateCharacterId(characterId)) return { found: false };

  const record = getAchievementRecord(characterId, achievementId);
  if (!record) return { found: false, progress: {}, unlockedAt: null };

  return {
    found: true,
    progress: { ...record.progress },
    unlockedAt: record.unlockedAt
  };
}

/**
 * Check all registered achievements for a character and unlock any that qualify
 * @param {number} characterId
 * @param {Object} characterStats - Character's current stats
 * @returns {{ success: boolean, newlyUnlocked: Array, errorCode?: string }}
 */
function checkAndUnlockAll(characterId, characterStats = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, newlyUnlocked: [], errorCode: UNLOCK_RESULT.INVALID_CHARACTER };
  }

  const newlyUnlocked = [];

  for (const [achievementId] of achievementRegistry) {
    if (isAchievementUnlocked(characterId, achievementId)) continue;

    const result = unlockAchievement(characterId, achievementId, characterStats);
    if (result.success) {
      newlyUnlocked.push({ achievementId, achievementName: result.achievementName });
    }
  }

  return { success: true, newlyUnlocked };
}

/**
 * Get all unlocked achievements for a character
 * @param {number} characterId
 * @returns {{ success: boolean, achievements?: Array, errorCode?: string }}
 */
function getUnlockedAchievements(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, achievements: [], errorCode: UNLOCK_RESULT.INVALID_CHARACTER };
  }

  const charMap = characterAchievements.get(characterId);
  if (!charMap) return { success: true, achievements: [] };

  const achievements = [];
  for (const [achievementId, record] of charMap) {
    if (record.unlockedAt) {
      const def = getAchievement(achievementId);
      achievements.push({
        achievementId,
        achievementName: def ? def.name : String(achievementId),
        unlockedAt: record.unlockedAt,
        progress: { ...record.progress }
      });
    }
  }

  return { success: true, achievements };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  characterAchievements.clear();
  achievementRegistry.clear();
  eventListeners.clear();
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  UNLOCK_RESULT,
  REQUIREMENT_TYPES,
  UNLOCK_EVENTS,

  // Events
  on,
  off,

  // Achievement registry
  registerAchievement,
  getAchievement,

  // Core checking
  checkAchievementRequirements,
  checkRequirements,
  evaluateRequirement,
  isAchievementUnlocked,

  // Unlocking
  unlockAchievement,
  checkAndUnlockAll,

  // Progress
  updateAchievementProgress,
  getAchievementProgress,

  // Retrieval
  getUnlockedAchievements,

  // Testing
  reset
};
