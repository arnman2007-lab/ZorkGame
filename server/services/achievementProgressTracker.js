/**
 * Achievement Progress Tracker
 * Tracks multi-step progress toward achievements, computes completion percentages,
 * and provides summaries across all achievements for a character.
 */

// ============================================
// Constants
// ============================================

const TRACKER_ERRORS = {
  INVALID_CHARACTER: 'invalid_character',
  INVALID_ACHIEVEMENT: 'invalid_achievement',
  INVALID_STAT: 'invalid_stat',
  NOT_FOUND: 'not_found'
};

const EVENTS = {
  PROGRESS_UPDATED: 'progress_updated',
  PROGRESS_COMPLETE: 'progress_complete'
};

// ============================================
// In-Memory State
// ============================================

/**
 * characterId -> Map of achievementId -> { stats: Object, completed: boolean, completedAt: Date|null }
 * @type {Map<number, Map<string|number, { stats: Object, completed: boolean, completedAt: Date|null }>>}
 */
const progressStore = new Map();

/**
 * Achievement definitions: achievementId -> { id, name, requirements: Array<{ stat, target }> }
 * @type {Map<string|number, Object>}
 */
const achievementDefinitions = new Map();

/** Event listeners */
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

function getCharacterMap(characterId) {
  if (!progressStore.has(characterId)) {
    progressStore.set(characterId, new Map());
  }
  return progressStore.get(characterId);
}

function getRecord(characterId, achievementId) {
  return getCharacterMap(characterId).get(achievementId) || null;
}

function ensureRecord(characterId, achievementId) {
  const charMap = getCharacterMap(characterId);
  if (!charMap.has(achievementId)) {
    charMap.set(achievementId, { stats: {}, completed: false, completedAt: null });
  }
  return charMap.get(achievementId);
}

/**
 * Compute progress percentage for a single requirement
 * @param {number} current
 * @param {number} target
 * @returns {number} 0-100
 */
function computePercent(current, target) {
  if (target <= 0) return 100;
  return Math.min(100, Math.floor((current / target) * 100));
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
 * Register an achievement definition for progress tracking
 * @param {{ id: string|number, name: string, requirements: Array<{ stat: string, target: number }> }} achievement
 */
function registerAchievement(achievement) {
  if (!achievement || !validateAchievementId(achievement.id)) return;
  achievementDefinitions.set(achievement.id, achievement);
}

/**
 * Get a registered achievement definition
 * @param {string|number} achievementId
 * @returns {Object|null}
 */
function getAchievement(achievementId) {
  return achievementDefinitions.get(achievementId) || null;
}

/**
 * Update progress for one or more stats toward an achievement
 * @param {number} characterId
 * @param {string|number} achievementId
 * @param {Object} statUpdates - { statName: newValue, ... }
 * @returns {{ success: boolean, progress?: Object, percentComplete?: number, completed?: boolean, error?: string }}
 */
function updateProgress(characterId, achievementId, statUpdates) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_CHARACTER };
  }
  if (!validateAchievementId(achievementId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_ACHIEVEMENT };
  }
  if (!statUpdates || typeof statUpdates !== 'object' || Array.isArray(statUpdates)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_STAT };
  }

  const record = ensureRecord(characterId, achievementId);

  // Merge stat updates (take max to prevent rollback of counters)
  for (const [stat, value] of Object.entries(statUpdates)) {
    if (typeof value === 'number') {
      const current = record.stats[stat] || 0;
      record.stats[stat] = Math.max(current, value);
    }
  }

  // Compute overall completion
  const def = getAchievement(achievementId);
  const requirements = (def && Array.isArray(def.requirements)) ? def.requirements : [];

  let percentComplete = 100;
  if (requirements.length > 0) {
    const sum = requirements.reduce((acc, req) => {
      const current = record.stats[req.stat] || 0;
      return acc + computePercent(current, req.target);
    }, 0);
    percentComplete = Math.floor(sum / requirements.length);
  }

  const wasCompleted = record.completed;
  const nowComplete = percentComplete >= 100;

  if (nowComplete && !wasCompleted) {
    record.completed = true;
    record.completedAt = new Date();
    emitEvent(EVENTS.PROGRESS_COMPLETE, {
      characterId,
      achievementId,
      achievementName: def ? def.name : String(achievementId),
      completedAt: record.completedAt
    });
  }

  emitEvent(EVENTS.PROGRESS_UPDATED, {
    characterId,
    achievementId,
    stats: { ...record.stats },
    percentComplete
  });

  return {
    success: true,
    progress: { ...record.stats },
    percentComplete,
    completed: record.completed
  };
}

/**
 * Get progress for a specific achievement
 * @param {number} characterId
 * @param {string|number} achievementId
 * @returns {{ success: boolean, progress?: Object, percentComplete?: number, completed?: boolean, completedAt?: Date|null, error?: string }}
 */
function getProgress(characterId, achievementId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_CHARACTER };
  }
  if (!validateAchievementId(achievementId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_ACHIEVEMENT };
  }

  const record = getRecord(characterId, achievementId);
  const def = getAchievement(achievementId);
  const requirements = (def && Array.isArray(def.requirements)) ? def.requirements : [];

  const stats = record ? { ...record.stats } : {};

  let percentComplete = 100;
  if (requirements.length > 0) {
    const sum = requirements.reduce((acc, req) => {
      const current = stats[req.stat] || 0;
      return acc + computePercent(current, req.target);
    }, 0);
    percentComplete = Math.floor(sum / requirements.length);
  }

  return {
    success: true,
    progress: stats,
    percentComplete,
    completed: record ? record.completed : false,
    completedAt: record ? record.completedAt : null
  };
}

/**
 * Get progress summary across all registered achievements for a character
 * @param {number} characterId
 * @returns {{ success: boolean, summary?: Array, totalCompleted?: number, overallPercent?: number, error?: string }}
 */
function getAllProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_CHARACTER };
  }

  const summary = [];
  let totalPercent = 0;

  for (const [achievementId, def] of achievementDefinitions) {
    const result = getProgress(characterId, achievementId);
    summary.push({
      achievementId,
      achievementName: def.name,
      percentComplete: result.percentComplete,
      completed: result.completed,
      completedAt: result.completedAt,
      progress: result.progress
    });
    totalPercent += result.percentComplete;
  }

  const totalCompleted = summary.filter(s => s.completed).length;
  const overallPercent = summary.length > 0
    ? Math.floor(totalPercent / summary.length)
    : 0;

  return { success: true, summary, totalCompleted, overallPercent };
}

/**
 * Get per-requirement breakdown for a specific achievement
 * @param {number} characterId
 * @param {string|number} achievementId
 * @returns {{ success: boolean, breakdown?: Array<{ stat, current, target, percent }>, error?: string }}
 */
function getRequirementBreakdown(characterId, achievementId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_CHARACTER };
  }
  if (!validateAchievementId(achievementId)) {
    return { success: false, error: TRACKER_ERRORS.INVALID_ACHIEVEMENT };
  }

  const def = getAchievement(achievementId);
  if (!def || !Array.isArray(def.requirements)) {
    return { success: false, error: TRACKER_ERRORS.NOT_FOUND };
  }

  const record = getRecord(characterId, achievementId);
  const stats = record ? record.stats : {};

  const breakdown = def.requirements.map(req => {
    const current = stats[req.stat] || 0;
    return {
      stat: req.stat,
      current,
      target: req.target,
      percent: computePercent(current, req.target)
    };
  });

  return { success: true, breakdown };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  progressStore.clear();
  achievementDefinitions.clear();
  eventListeners.clear();
}

// ============================================
// Exports
// ============================================

module.exports = {
  TRACKER_ERRORS,
  EVENTS,
  on,
  off,
  registerAchievement,
  getAchievement,
  updateProgress,
  getProgress,
  getAllProgress,
  getRequirementBreakdown,
  reset
};
