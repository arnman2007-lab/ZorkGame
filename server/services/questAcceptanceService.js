/**
 * Quest Acceptance Service
 * Tracks which quests characters have accepted (active quests)
 * Handles accepting quests, checking eligibility, and listing active quests
 */

const questService = require('./questService');

/**
 * Quest acceptance result codes
 */
const ACCEPTANCE_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  QUEST_NOT_FOUND: 'quest_not_found',
  ALREADY_ACCEPTED: 'already_accepted',
  LEVEL_REQUIREMENT_NOT_MET: 'level_requirement_not_met',
  PREREQUISITE_NOT_MET: 'prerequisite_not_met',
  QUEST_INACTIVE: 'quest_inactive',
  MAX_ACTIVE_QUESTS: 'max_active_quests',
  ALREADY_COMPLETED: 'already_completed'
};

/**
 * Quest acceptance events
 */
const ACCEPTANCE_EVENTS = {
  QUEST_ACCEPTED: 'quest_accepted'
};

/**
 * Default configuration
 */
const DEFAULT_MAX_ACTIVE_QUESTS = 20;

/**
 * Active quests storage
 * characterId -> Map<questId, activeQuestRecord>
 * @type {Map<number, Map<string, Object>>}
 */
let activeQuestsByCharacter = new Map();

/**
 * Completed quests storage (for prerequisite checking)
 * characterId -> Set<questId>
 * @type {Map<number, Set<string>>}
 */
let completedQuestsByCharacter = new Map();

/**
 * Configuration
 */
let config = {
  maxActiveQuests: DEFAULT_MAX_ACTIVE_QUESTS
};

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

function getCharacterActiveQuests(characterId) {
  if (!activeQuestsByCharacter.has(characterId)) {
    activeQuestsByCharacter.set(characterId, new Map());
  }
  return activeQuestsByCharacter.get(characterId);
}

function getCharacterCompletedQuests(characterId) {
  if (!completedQuestsByCharacter.has(characterId)) {
    completedQuestsByCharacter.set(characterId, new Set());
  }
  return completedQuestsByCharacter.get(characterId);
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
 * Configure the service
 * @param {Object} options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object}
 */
function getConfig() {
  return { ...config };
}

/**
 * Accept a quest for a character
 * @param {number} characterId
 * @param {string} questId
 * @param {Object} [options]
 * @param {number} [options.characterLevel=1] - character's current level
 * @returns {Object} { success, activeQuest, message }
 */
function acceptQuest(characterId, questId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: ACCEPTANCE_RESULTS.INVALID_CHARACTER };
  }

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { success: false, error: questResult.error, errorCode: ACCEPTANCE_RESULTS.QUEST_NOT_FOUND };
  }

  const quest = questResult.quest;

  // Quest must be active
  if (!quest.isActive) {
    return { success: false, error: 'This quest is not currently available', errorCode: ACCEPTANCE_RESULTS.QUEST_INACTIVE };
  }

  const activeQuests = getCharacterActiveQuests(characterId);
  const completedQuests = getCharacterCompletedQuests(characterId);

  // Already completed (non-repeatable)
  if (!quest.repeatable && completedQuests.has(questId)) {
    return { success: false, error: 'You have already completed this quest', errorCode: ACCEPTANCE_RESULTS.ALREADY_COMPLETED };
  }

  // Already active
  if (activeQuests.has(questId)) {
    return { success: false, error: 'You have already accepted this quest', errorCode: ACCEPTANCE_RESULTS.ALREADY_ACCEPTED };
  }

  // Max active quests limit
  if (activeQuests.size >= config.maxActiveQuests) {
    return {
      success: false,
      error: `You cannot have more than ${config.maxActiveQuests} active quests`,
      errorCode: ACCEPTANCE_RESULTS.MAX_ACTIVE_QUESTS
    };
  }

  const characterLevel = (Number.isInteger(options.characterLevel) && options.characterLevel > 0)
    ? options.characterLevel
    : 1;

  // Level requirements
  if (quest.requirements.minLevel && characterLevel < quest.requirements.minLevel) {
    return {
      success: false,
      error: `You must be at least level ${quest.requirements.minLevel} to accept this quest`,
      errorCode: ACCEPTANCE_RESULTS.LEVEL_REQUIREMENT_NOT_MET
    };
  }
  if (quest.requirements.maxLevel && characterLevel > quest.requirements.maxLevel) {
    return {
      success: false,
      error: `You must be level ${quest.requirements.maxLevel} or lower to accept this quest`,
      errorCode: ACCEPTANCE_RESULTS.LEVEL_REQUIREMENT_NOT_MET
    };
  }

  // Prerequisite quests
  if (quest.requirements.prerequisiteQuests.length > 0) {
    const unmet = quest.requirements.prerequisiteQuests.filter(id => !completedQuests.has(id));
    if (unmet.length > 0) {
      return {
        success: false,
        error: 'You have not completed the prerequisite quests',
        errorCode: ACCEPTANCE_RESULTS.PREREQUISITE_NOT_MET,
        missingPrerequisites: unmet
      };
    }
  }

  // Create active quest record with objective progress
  const now = Date.now();
  const activeQuest = {
    questId,
    characterId,
    questTitle: quest.title,
    questType: quest.type,
    acceptedAt: now,
    objectives: quest.objectives.map(obj => ({
      id: obj.id,
      type: obj.type,
      target: obj.target,
      required: obj.required,
      current: 0,
      description: obj.description,
      completed: false
    }))
  };

  activeQuests.set(questId, activeQuest);

  emitEvent(ACCEPTANCE_EVENTS.QUEST_ACCEPTED, { characterId, questId, quest: { ...quest } });

  return {
    success: true,
    activeQuest: { ...activeQuest },
    message: `Quest accepted: ${quest.title}`
  };
}

/**
 * Get all active quests for a character
 * @param {number} characterId
 * @returns {Object} { success, activeQuests, total }
 */
function getCharacterActiveQuests_public(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: ACCEPTANCE_RESULTS.INVALID_CHARACTER };
  }
  const activeQuests = getCharacterActiveQuests(characterId);
  const result = [];
  for (const aq of activeQuests.values()) {
    result.push({ ...aq });
  }
  return { success: true, activeQuests: result, total: result.length };
}

/**
 * Get a specific active quest for a character
 * @param {number} characterId
 * @param {string} questId
 * @returns {Object} { success, activeQuest }
 */
function getActiveQuest(characterId, questId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: ACCEPTANCE_RESULTS.INVALID_CHARACTER };
  }
  const activeQuests = getCharacterActiveQuests(characterId);
  const aq = activeQuests.get(questId);
  if (!aq) {
    return { success: false, error: 'This quest is not active for this character', errorCode: ACCEPTANCE_RESULTS.QUEST_NOT_FOUND };
  }
  return { success: true, activeQuest: { ...aq } };
}

/**
 * Check if a character has an active quest
 * @param {number} characterId
 * @param {string} questId
 * @returns {boolean}
 */
function hasActiveQuest(characterId, questId) {
  if (!validateCharacterId(characterId)) return false;
  const activeQuests = activeQuestsByCharacter.get(characterId);
  return activeQuests ? activeQuests.has(questId) : false;
}

/**
 * Check if a character has completed a quest
 * @param {number} characterId
 * @param {string} questId
 * @returns {boolean}
 */
function hasCompletedQuest(characterId, questId) {
  const completed = completedQuestsByCharacter.get(characterId);
  return completed ? completed.has(questId) : false;
}

/**
 * Get completed quest IDs for a character
 * @param {number} characterId
 * @returns {string[]}
 */
function getCompletedQuestIds(characterId) {
  const completed = completedQuestsByCharacter.get(characterId);
  return completed ? [...completed] : [];
}

/**
 * Mark a quest as completed (called by quest completion service)
 * @param {number} characterId
 * @param {string} questId
 */
function markQuestCompleted(characterId, questId) {
  const activeQuests = getCharacterActiveQuests(characterId);
  activeQuests.delete(questId);
  const completed = getCharacterCompletedQuests(characterId);
  completed.add(questId);
}

/**
 * Remove an active quest (for abandonment)
 * @param {number} characterId
 * @param {string} questId
 */
function removeActiveQuest(characterId, questId) {
  const activeQuests = activeQuestsByCharacter.get(characterId);
  if (activeQuests) activeQuests.delete(questId);
}

/**
 * Get count of active quests for a character
 * @param {number} characterId
 * @returns {number}
 */
function getActiveQuestCount(characterId) {
  if (!validateCharacterId(characterId)) return 0;
  const activeQuests = activeQuestsByCharacter.get(characterId);
  return activeQuests ? activeQuests.size : 0;
}

/**
 * Get the mutable active quest record (for progress tracking)
 * @param {number} characterId
 * @param {string} questId
 * @returns {Object|null}
 */
function _getMutableActiveQuest(characterId, questId) {
  const charQuests = activeQuestsByCharacter.get(characterId);
  if (!charQuests) return null;
  return charQuests.get(questId) || null;
}

/**
 * Get the mutable active quests map for a character (for progress tracking)
 * @param {number} characterId
 * @returns {Map|null}
 */
function _getMutableActiveQuestsMap(characterId) {
  return activeQuestsByCharacter.get(characterId) || null;
}

/**
 * Reset all state (for testing)
 */
function reset() {
  activeQuestsByCharacter.clear();
  completedQuestsByCharacter.clear();
  eventListeners.clear();
  config = { maxActiveQuests: DEFAULT_MAX_ACTIVE_QUESTS };
}

module.exports = {
  // Constants
  ACCEPTANCE_RESULTS,
  ACCEPTANCE_EVENTS,
  DEFAULT_MAX_ACTIVE_QUESTS,

  // Events
  on,
  off,

  // Configuration
  configure,
  getConfig,

  // Core
  acceptQuest,
  getCharacterActiveQuests: getCharacterActiveQuests_public,
  getActiveQuest,
  hasActiveQuest,
  hasCompletedQuest,
  getCompletedQuestIds,
  getActiveQuestCount,

  // Internal (for other services)
  markQuestCompleted,
  removeActiveQuest,
  _getMutableActiveQuest,
  _getMutableActiveQuestsMap,

  // Testing
  reset
};
