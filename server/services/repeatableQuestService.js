/**
 * Repeatable Quest Service
 * Manages daily/weekly/cooldown-based repeatable quests
 * Tracks last completion time and determines when quests can be repeated
 */

const questService = require('./questService');
const questAcceptanceService = require('./questAcceptanceService');

/**
 * Cooldown periods in hours
 */
const COOLDOWN_PERIODS = {
  DAILY: 24,
  WEEKLY: 168, // 24 * 7
  CUSTOM: null // set per-quest
};

/**
 * Repeatable quest result codes
 */
const REPEATABLE_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  QUEST_NOT_FOUND: 'quest_not_found',
  NOT_REPEATABLE: 'not_repeatable',
  ON_COOLDOWN: 'on_cooldown'
};

/**
 * Repeatable quest events
 */
const REPEATABLE_QUEST_EVENTS = {
  QUEST_RESET: 'quest_reset',
  QUEST_AVAILABLE: 'quest_available'
};

/**
 * Last completion tracker: Map<characterId_questId, timestamp>
 * @type {Map<string, number>}
 */
let completionTimestamps = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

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

function completionKey(characterId, questId) {
  return `${characterId}:${questId}`;
}

function hoursToMs(hours) {
  return hours * 60 * 60 * 1000;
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
 * Create a daily repeatable quest (resets every 24 hours)
 * @param {Object} questData - same as questService.addQuest but forces repeatable=true, cooldownHours=24
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createDailyQuest(questData) {
  return questService.addQuest({ ...questData, repeatable: true, cooldownHours: COOLDOWN_PERIODS.DAILY });
}

/**
 * Create a weekly repeatable quest (resets every 7 days)
 * @param {Object} questData
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createWeeklyQuest(questData) {
  return questService.addQuest({ ...questData, repeatable: true, cooldownHours: COOLDOWN_PERIODS.WEEKLY });
}

/**
 * Create a custom cooldown repeatable quest
 * @param {Object} questData
 * @param {number} cooldownHours - hours before quest can be repeated
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createRepeatableQuest(questData, cooldownHours) {
  if (!Number.isInteger(cooldownHours) || cooldownHours <= 0) {
    return { success: false, reason: 'cooldownHours must be a positive integer', errorCode: REPEATABLE_QUEST_RESULTS.INVALID_DATA };
  }
  return questService.addQuest({ ...questData, repeatable: true, cooldownHours });
}

/**
 * Record quest completion time (called when repeatable quest is completed)
 * @param {number} characterId
 * @param {string} questId
 * @param {number} [timestamp=Date.now()] - completion time
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function recordCompletion(characterId, questId, timestamp = Date.now()) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { success: false, reason: `Quest "${questId}" not found`, errorCode: REPEATABLE_QUEST_RESULTS.QUEST_NOT_FOUND };
  }

  if (!questResult.quest.repeatable) {
    return { success: false, reason: 'Quest is not repeatable', errorCode: REPEATABLE_QUEST_RESULTS.NOT_REPEATABLE };
  }

  completionTimestamps.set(completionKey(characterId, questId), timestamp);
  return { success: true };
}

/**
 * Check if a character can retry a repeatable quest
 * @param {number} characterId
 * @param {string} questId
 * @param {number} [now=Date.now()] - current time (injectable for testing)
 * @returns {{ available: boolean, cooldownRemainingMs?, cooldownRemainingHours?, lastCompletedAt?, reason?, errorCode? }}
 */
function checkCooldown(characterId, questId, now = Date.now()) {
  if (!validateCharacterId(characterId)) {
    return { available: false, reason: 'Invalid character ID', errorCode: REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { available: false, reason: `Quest "${questId}" not found`, errorCode: REPEATABLE_QUEST_RESULTS.QUEST_NOT_FOUND };
  }

  const quest = questResult.quest;
  if (!quest.repeatable) {
    return { available: false, reason: 'Quest is not repeatable', errorCode: REPEATABLE_QUEST_RESULTS.NOT_REPEATABLE };
  }

  const key = completionKey(characterId, questId);
  const lastCompleted = completionTimestamps.get(key);

  if (!lastCompleted) {
    return { available: true, lastCompletedAt: null };
  }

  const cooldownMs = hoursToMs(quest.cooldownHours || COOLDOWN_PERIODS.DAILY);
  const elapsed = now - lastCompleted;

  if (elapsed >= cooldownMs) {
    return { available: true, lastCompletedAt: lastCompleted };
  }

  const remainingMs = cooldownMs - elapsed;
  return {
    available: false,
    reason: 'Quest is on cooldown',
    errorCode: REPEATABLE_QUEST_RESULTS.ON_COOLDOWN,
    cooldownRemainingMs: remainingMs,
    cooldownRemainingHours: Math.ceil(remainingMs / (1000 * 60 * 60)),
    lastCompletedAt: lastCompleted
  };
}

/**
 * Attempt to accept a repeatable quest (checks cooldown first)
 * @param {number} characterId
 * @param {string} questId
 * @param {Object} [options={}]
 * @param {number} [options.now=Date.now()] - injectable time for testing
 * @returns {{ success: boolean, quest?, cooldownRemainingMs?, reason?, errorCode? }}
 */
function acceptRepeatableQuest(characterId, questId, options = {}) {
  const now = Number.isInteger(options.now) ? options.now : Date.now();

  const cooldownCheck = checkCooldown(characterId, questId, now);
  if (!cooldownCheck.available) {
    return {
      success: false,
      reason: cooldownCheck.reason,
      errorCode: cooldownCheck.errorCode,
      cooldownRemainingMs: cooldownCheck.cooldownRemainingMs || null,
      cooldownRemainingHours: cooldownCheck.cooldownRemainingHours || null
    };
  }

  const acceptResult = questAcceptanceService.acceptQuest(characterId, questId, options);
  return acceptResult;
}

/**
 * Get all repeatable quests a character can currently accept
 * @param {number} characterId
 * @param {Object} [options={}]
 * @param {number} [options.characterLevel=1]
 * @param {number} [options.now=Date.now()]
 * @returns {{ success: boolean, quests[], errorCode? }}
 */
function getAvailableRepeatableQuests(characterId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const now = Number.isInteger(options.now) ? options.now : Date.now();
  const characterLevel = Number.isInteger(options.characterLevel) ? options.characterLevel : 1;

  // Get all repeatable quests
  const allQuests = questService.getAllQuests().quests.filter(q => q.repeatable);

  const available = [];
  for (const quest of allQuests) {
    // Check level requirement
    if (quest.requirements && quest.requirements.minLevel && characterLevel < quest.requirements.minLevel) continue;
    if (quest.requirements && quest.requirements.maxLevel && characterLevel > quest.requirements.maxLevel) continue;

    // Check not already active
    if (questAcceptanceService.hasActiveQuest(characterId, quest.id)) continue;

    // Check cooldown
    const cooldown = checkCooldown(characterId, quest.id, now);
    if (!cooldown.available) continue;

    available.push({ ...quest });
  }

  return { success: true, quests: available };
}

/**
 * Get cooldown status for all repeatable quests a character has done
 * @param {number} characterId
 * @param {number} [now=Date.now()]
 * @returns {{ success: boolean, cooldowns[] }}
 */
function getCharacterCooldowns(characterId, now = Date.now()) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const prefix = `${characterId}:`;
  const cooldowns = [];

  for (const [key, lastCompleted] of completionTimestamps.entries()) {
    if (!key.startsWith(prefix)) continue;
    const questId = key.slice(prefix.length);
    const check = checkCooldown(characterId, questId, now);
    cooldowns.push({
      questId,
      lastCompletedAt: lastCompleted,
      available: check.available,
      cooldownRemainingMs: check.cooldownRemainingMs || 0,
      cooldownRemainingHours: check.cooldownRemainingHours || 0
    });
  }

  return { success: true, cooldowns };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  completionTimestamps.clear();
  eventListeners.clear();
}

module.exports = {
  // Constants
  COOLDOWN_PERIODS,
  REPEATABLE_QUEST_RESULTS,
  REPEATABLE_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createDailyQuest,
  createWeeklyQuest,
  createRepeatableQuest,

  // Cooldown management
  recordCompletion,
  checkCooldown,
  acceptRepeatableQuest,

  // Queries
  getAvailableRepeatableQuests,
  getCharacterCooldowns,

  // Testing
  reset
};
