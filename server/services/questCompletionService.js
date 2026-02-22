/**
 * Quest Completion Service
 * Checks objective completion, validates turn-in requirements,
 * and finalizes quest completion for characters
 */

const questAcceptanceService = require('./questAcceptanceService');
const questService = require('./questService');

/**
 * Completion result codes
 */
const COMPLETION_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  QUEST_NOT_FOUND: 'quest_not_found',
  QUEST_NOT_COMPLETE: 'quest_not_complete',
  WRONG_NPC: 'wrong_npc',
  QUEST_DEFINITION_NOT_FOUND: 'quest_definition_not_found'
};

/**
 * Completion events
 */
const COMPLETION_EVENTS = {
  QUEST_COMPLETED: 'quest_completed',
  QUEST_TURNED_IN: 'quest_turned_in'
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

function areAllObjectivesComplete(objectives) {
  return objectives.length > 0 && objectives.every(obj => obj.completed);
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
 * Check if a quest is ready to be completed (all objectives done)
 * @param {number} characterId
 * @param {string} questId
 * @returns {{ ready: boolean, reason?: string, errorCode?: string, objectives?: Object[] }}
 */
function checkQuestCompletion(characterId, questId) {
  if (!validateCharacterId(characterId)) {
    return { ready: false, reason: 'Invalid character ID', errorCode: COMPLETION_RESULTS.INVALID_CHARACTER };
  }

  const record = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  if (!record) {
    return { ready: false, reason: 'Quest not found in active quests', errorCode: COMPLETION_RESULTS.QUEST_NOT_FOUND };
  }

  const allDone = areAllObjectivesComplete(record.objectives);
  if (!allDone) {
    const incomplete = record.objectives.filter(obj => !obj.completed);
    return {
      ready: false,
      reason: `${incomplete.length} objective(s) still incomplete`,
      errorCode: COMPLETION_RESULTS.QUEST_NOT_COMPLETE,
      objectives: record.objectives.map(obj => ({ ...obj }))
    };
  }

  return {
    ready: true,
    objectives: record.objectives.map(obj => ({ ...obj }))
  };
}

/**
 * Check if a quest is ready and validate NPC turn-in if required
 * @param {number} characterId
 * @param {string} questId
 * @param {string|null} [currentNpcId=null] - NPC the character is currently talking to
 * @returns {{ ready: boolean, reason?: string, errorCode?: string, requiresNpc?: boolean, completionNpcId?: string }}
 */
function checkQuestReadyForTurnIn(characterId, questId, currentNpcId = null) {
  if (!validateCharacterId(characterId)) {
    return { ready: false, reason: 'Invalid character ID', errorCode: COMPLETION_RESULTS.INVALID_CHARACTER };
  }

  const check = checkQuestCompletion(characterId, questId);
  if (!check.ready) {
    return check;
  }

  const questResult = questService.getQuestById(questId);
  if (!questResult.success) {
    return { ready: true, requiresNpc: false }; // No quest definition = no NPC requirement
  }

  const questDef = questResult.quest;

  if (questDef.completionNpcId) {
    if (!currentNpcId || currentNpcId !== questDef.completionNpcId) {
      return {
        ready: false,
        reason: `Must return to the quest giver to complete this quest`,
        errorCode: COMPLETION_RESULTS.WRONG_NPC,
        requiresNpc: true,
        completionNpcId: questDef.completionNpcId
      };
    }
  }

  return {
    ready: true,
    requiresNpc: !!questDef.completionNpcId,
    completionNpcId: questDef.completionNpcId || null
  };
}

/**
 * Complete a quest for a character
 * Validates all objectives, checks NPC turn-in if required, and marks quest completed
 * @param {number} characterId
 * @param {string} questId
 * @param {Object} [options={}]
 * @param {string|null} [options.currentNpcId=null] - NPC the character is talking to
 * @param {boolean} [options.skipNpcCheck=false] - skip NPC validation (for internal use)
 * @returns {{ success: boolean, questTitle?, questType?, errorCode?, reason? }}
 */
function completeQuest(characterId, questId, options = {}) {
  const { currentNpcId = null, skipNpcCheck = false } = options;

  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: COMPLETION_RESULTS.INVALID_CHARACTER };
  }

  const record = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  if (!record) {
    return { success: false, reason: 'Quest not found in active quests', errorCode: COMPLETION_RESULTS.QUEST_NOT_FOUND };
  }

  if (!areAllObjectivesComplete(record.objectives)) {
    const incomplete = record.objectives.filter(obj => !obj.completed).length;
    return {
      success: false,
      reason: `${incomplete} objective(s) still incomplete`,
      errorCode: COMPLETION_RESULTS.QUEST_NOT_COMPLETE
    };
  }

  if (!skipNpcCheck) {
    const questResult = questService.getQuestById(questId);
    if (questResult.success && questResult.quest.completionNpcId) {
      if (!currentNpcId || currentNpcId !== questResult.quest.completionNpcId) {
        return {
          success: false,
          reason: 'Must return to the quest giver to complete this quest',
          errorCode: COMPLETION_RESULTS.WRONG_NPC,
          completionNpcId: questResult.quest.completionNpcId
        };
      }
    }
  }

  const questTitle = record.questTitle;
  const questType = record.questType;

  // Mark quest as completed in acceptance service
  questAcceptanceService.markQuestCompleted(characterId, questId);

  emitEvent(COMPLETION_EVENTS.QUEST_COMPLETED, { characterId, questId, questTitle, questType });
  emitEvent(COMPLETION_EVENTS.QUEST_TURNED_IN, { characterId, questId, questTitle, questType });

  return {
    success: true,
    questId,
    questTitle,
    questType,
    message: `Quest complete: ${questTitle}`
  };
}

/**
 * Simple check if all objectives in an active quest are done
 * @param {number} characterId
 * @param {string} questId
 * @returns {boolean}
 */
function isQuestComplete(characterId, questId) {
  if (!validateCharacterId(characterId)) return false;
  const record = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  if (!record) return false;
  return areAllObjectivesComplete(record.objectives);
}

/**
 * Get all quests that are ready to complete (all objectives done)
 * @param {number} characterId
 * @returns {{ success: boolean, quests?: Array }}
 */
function getCompletableQuests(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: COMPLETION_RESULTS.INVALID_CHARACTER };
  }

  const activeQuestsMap = questAcceptanceService._getMutableActiveQuestsMap(characterId);
  const quests = [];

  if (activeQuestsMap) {
    for (const record of activeQuestsMap.values()) {
      if (areAllObjectivesComplete(record.objectives)) {
        const questResult = questService.getQuestById(record.questId);
        const questDef = questResult.success ? questResult.quest : null;
        quests.push({
          questId: record.questId,
          questTitle: record.questTitle,
          questType: record.questType,
          requiresNpc: !!(questDef && questDef.completionNpcId),
          completionNpcId: questDef ? (questDef.completionNpcId || null) : null
        });
      }
    }
  }

  return { success: true, quests };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  COMPLETION_RESULTS,
  COMPLETION_EVENTS,

  // Events
  on,
  off,

  // Core
  checkQuestCompletion,
  checkQuestReadyForTurnIn,
  completeQuest,

  // Utilities
  isQuestComplete,
  getCompletableQuests,

  // Testing
  reset
};
