/**
 * Escort Quest Service
 * Handles the escort quest type - quests requiring protecting an NPC to a destination
 * Provides escort quest creation helpers and escort event processing
 */

const questService = require('./questService');
const questProgressService = require('./questProgressService');
const questObjectiveValidator = require('./questObjectiveValidator');

/**
 * Escort quest result codes
 */
const ESCORT_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  NO_MATCHING_QUESTS: 'no_matching_quests'
};

/**
 * Escort quest events
 */
const ESCORT_QUEST_EVENTS = {
  NPC_ESCORTED: 'npc_escorted',
  ESCORT_OBJECTIVE_COMPLETED: 'escort_objective_completed',
  ESCORT_QUEST_COMPLETED: 'escort_quest_completed'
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
 * Create an escort quest (protect an NPC and guide them to a destination)
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {string} data.npcTarget - the NPC to escort (identifier)
 * @param {string} data.objectiveDescription
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.cooldownHours]
 * @param {boolean} [data.isActive]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createEscortQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Escort quest must have a title', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { success: false, reason: 'Escort quest must have a description', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.npcTarget || typeof data.npcTarget !== 'string' || !data.npcTarget.trim()) {
    return { success: false, reason: 'Escort quest must have an npcTarget', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.objectiveDescription || typeof data.objectiveDescription !== 'string' || !data.objectiveDescription.trim()) {
    return { success: false, reason: 'Escort quest must have an objectiveDescription', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'escort',
    objectives: [{
      type: 'escort',
      target: data.npcTarget.trim(),
      required: 1,
      description: data.objectiveDescription
    }],
    rewards: data.rewards || { experience: 0, currency: {}, items: [] },
    requirements: data.requirements || { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: data.giverNpcId || null,
    completionNpcId: data.completionNpcId || null,
    repeatable: data.repeatable === true,
    cooldownHours: data.cooldownHours || 0,
    isActive: data.isActive !== false,
    sortOrder: Number.isInteger(data.sortOrder) ? data.sortOrder : 0
  };

  return questService.addQuest(questData);
}

/**
 * Create an escort quest with multiple escort objectives (escort multiple NPCs)
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {Array} data.escorts - array of { npcTarget, description }
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createMultiEscortQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.escorts) || data.escorts.length === 0) {
    return { success: false, reason: 'escorts must be a non-empty array', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.escorts.length; i++) {
    const e = data.escorts[i];
    if (!e.npcTarget || typeof e.npcTarget !== 'string' || !e.npcTarget.trim()) {
      return { success: false, reason: `escorts[${i}].npcTarget is required`, errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
    }
    if (!e.description || typeof e.description !== 'string' || !e.description.trim()) {
      return { success: false, reason: `escorts[${i}].description is required`, errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
    }
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'escort',
    objectives: data.escorts.map(e => ({
      type: 'escort',
      target: e.npcTarget.trim(),
      required: 1,
      description: e.description
    })),
    rewards: data.rewards || { experience: 0, currency: {}, items: [] },
    requirements: data.requirements || { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: data.giverNpcId || null,
    completionNpcId: data.completionNpcId || null,
    repeatable: data.repeatable === true,
    cooldownHours: data.cooldownHours || 0,
    isActive: data.isActive !== false,
    sortOrder: Number.isInteger(data.sortOrder) ? data.sortOrder : 0
  };

  return questService.addQuest(questData);
}

/**
 * Process an escort event for a character - updates all matching escort quest objectives
 * @param {number} characterId
 * @param {string} npcTarget - the NPC that was escorted
 * @returns {{ success: boolean, updates[], errorCode?, reason? }}
 */
function processEscortEvent(characterId, npcTarget) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: ESCORT_QUEST_RESULTS.INVALID_CHARACTER };
  }

  if (!npcTarget || typeof npcTarget !== 'string' || !npcTarget.trim()) {
    return { success: false, reason: 'npcTarget must be a non-empty string', errorCode: ESCORT_QUEST_RESULTS.INVALID_DATA };
  }

  const result = questProgressService.processGameEvent(characterId, 'escort', npcTarget, 1);

  if (!result.success) {
    return result;
  }

  for (const update of result.updates) {
    emitEvent(ESCORT_QUEST_EVENTS.NPC_ESCORTED, {
      characterId, npcTarget,
      questId: update.questId, questTitle: update.questTitle,
      objectiveId: update.objectiveId, message: update.message
    });

    if (update.objectiveCompleted) {
      emitEvent(ESCORT_QUEST_EVENTS.ESCORT_OBJECTIVE_COMPLETED, {
        characterId, npcTarget, questId: update.questId, questTitle: update.questTitle
      });
    }

    if (update.questCompleted) {
      emitEvent(ESCORT_QUEST_EVENTS.ESCORT_QUEST_COMPLETED, {
        characterId, questId: update.questId, questTitle: update.questTitle
      });
    }
  }

  return { success: true, updates: result.updates };
}

/**
 * Get progress of all active escort quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, quests[], errorCode?, reason? }}
 */
function getEscortQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: ESCORT_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const progressResult = questProgressService.getQuestProgress(characterId);
  if (!progressResult.success) {
    return progressResult;
  }

  const escortQuests = progressResult.quests.filter(q => q.questType === 'escort');
  return { success: true, quests: escortQuests };
}

/**
 * Validate whether an escort event matches a specific escort objective
 * @param {Object} objective
 * @param {string} npcTarget
 * @returns {{ valid: boolean, effectiveAmount?, reason?, errorCode? }}
 */
function validateEscortEvent(objective, npcTarget) {
  return questObjectiveValidator.validateObjective(objective, { type: 'escort', target: npcTarget, amount: 1 });
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  ESCORT_QUEST_RESULTS,
  ESCORT_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createEscortQuest,
  createMultiEscortQuest,

  // Event processing
  processEscortEvent,

  // Progress
  getEscortQuestProgress,
  validateEscortEvent,

  // Testing
  reset
};
