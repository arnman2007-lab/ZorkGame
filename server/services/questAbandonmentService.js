/**
 * Quest Abandonment Service
 * Allows characters to abandon active quests, resetting progress
 * and enforcing abandonment cooldowns for repeatable quests
 */

const questAcceptanceService = require('./questAcceptanceService');
const questService = require('./questService');

/**
 * Abandonment result codes
 */
const ABANDONMENT_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  QUEST_NOT_FOUND: 'quest_not_found',
  QUEST_NOT_ACTIVE: 'quest_not_active',
  CANNOT_ABANDON: 'cannot_abandon'
};

/**
 * Abandonment events
 */
const ABANDONMENT_EVENTS = {
  QUEST_ABANDONED: 'quest_abandoned'
};

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

/**
 * Abandonment cooldown tracker: Map<characterId_questId, timestamp>
 * Tracks when a quest was last abandoned by a character
 * @type {Map<string, number>}
 */
let abandonmentLog = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

function abandonmentKey(characterId, questId) {
  return `${characterId}:${questId}`;
}

// ==========================================
// Public API
// ==========================================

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
 * Check if a character can abandon a quest
 * @param {number} characterId
 * @param {string} questId
 * @returns {{ canAbandon: boolean, reason?: string, errorCode?: string }}
 */
function canAbandonQuest(characterId, questId) {
  if (!validateCharacterId(characterId)) {
    return { canAbandon: false, reason: 'Invalid character ID', errorCode: ABANDONMENT_RESULTS.INVALID_CHARACTER };
  }

  if (!questAcceptanceService.hasActiveQuest(characterId, questId)) {
    return { canAbandon: false, reason: 'Quest is not active', errorCode: ABANDONMENT_RESULTS.QUEST_NOT_ACTIVE };
  }

  return { canAbandon: true };
}

/**
 * Abandon an active quest for a character
 * Removes it from active quests (does NOT add to completed quests)
 * @param {number} characterId
 * @param {string} questId
 * @param {Object} [options={}]
 * @param {string} [options.reason] - reason for abandonment (optional, for logging)
 * @returns {{ success: boolean, questTitle?, reason?, errorCode? }}
 */
function abandonQuest(characterId, questId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: ABANDONMENT_RESULTS.INVALID_CHARACTER };
  }

  if (!questAcceptanceService.hasActiveQuest(characterId, questId)) {
    return { success: false, reason: 'Quest is not active', errorCode: ABANDONMENT_RESULTS.QUEST_NOT_ACTIVE };
  }

  // Get quest title before removing
  const activeQuestRecord = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  const questTitle = activeQuestRecord ? activeQuestRecord.questTitle : questId;
  const questType = activeQuestRecord ? activeQuestRecord.questType : null;

  // Remove from active quests (not added to completed)
  questAcceptanceService.removeActiveQuest(characterId, questId);

  // Log abandonment time for cooldown tracking
  abandonmentLog.set(abandonmentKey(characterId, questId), Date.now());

  emitEvent(ABANDONMENT_EVENTS.QUEST_ABANDONED, {
    characterId,
    questId,
    questTitle,
    questType,
    reason: options.reason || null,
    abandonedAt: Date.now()
  });

  return {
    success: true,
    questId,
    questTitle,
    message: `Quest abandoned: ${questTitle}`
  };
}

/**
 * Abandon all active quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, abandoned: string[], count: number }}
 */
function abandonAllQuests(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: ABANDONMENT_RESULTS.INVALID_CHARACTER };
  }

  const activeQuestsMap = questAcceptanceService._getMutableActiveQuestsMap(characterId);
  const questIds = activeQuestsMap ? [...activeQuestsMap.keys()] : [];

  const abandoned = [];
  for (const questId of questIds) {
    const result = abandonQuest(characterId, questId);
    if (result.success) abandoned.push(questId);
  }

  return { success: true, abandoned, count: abandoned.length };
}

/**
 * Get abandonment history for a character (quests they abandoned and when)
 * @param {number} characterId
 * @returns {{ success: boolean, history: Array }}
 */
function getAbandonmentHistory(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: ABANDONMENT_RESULTS.INVALID_CHARACTER };
  }

  const prefix = `${characterId}:`;
  const history = [];

  for (const [key, timestamp] of abandonmentLog.entries()) {
    if (key.startsWith(prefix)) {
      const questId = key.slice(prefix.length);
      history.push({ questId, abandonedAt: timestamp });
    }
  }

  history.sort((a, b) => b.abandonedAt - a.abandonedAt);
  return { success: true, history };
}

/**
 * Check if a character has previously abandoned a quest
 * @param {number} characterId
 * @param {string} questId
 * @returns {boolean}
 */
function hasAbandoned(characterId, questId) {
  if (!validateCharacterId(characterId)) return false;
  return abandonmentLog.has(abandonmentKey(characterId, questId));
}

/**
 * Get when a quest was last abandoned by a character (ms timestamp)
 * @param {number} characterId
 * @param {string} questId
 * @returns {number|null}
 */
function getAbandonedAt(characterId, questId) {
  if (!validateCharacterId(characterId)) return null;
  return abandonmentLog.get(abandonmentKey(characterId, questId)) || null;
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
  abandonmentLog.clear();
}

module.exports = {
  // Constants
  ABANDONMENT_RESULTS,
  ABANDONMENT_EVENTS,

  // Events
  on,
  off,

  // Core
  abandonQuest,
  abandonAllQuests,
  canAbandonQuest,

  // Queries
  getAbandonmentHistory,
  hasAbandoned,
  getAbandonedAt,

  // Testing
  reset
};
