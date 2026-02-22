/**
 * Collection Quest Service
 * Handles the collect quest type - quests that require gathering a number of items
 * Provides collection quest creation helpers and collect event processing
 */

const questService = require('./questService');
const questProgressService = require('./questProgressService');
const questObjectiveValidator = require('./questObjectiveValidator');

/**
 * Collection quest result codes
 */
const COLLECTION_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  NO_MATCHING_QUESTS: 'no_matching_quests'
};

/**
 * Collection quest events
 */
const COLLECTION_QUEST_EVENTS = {
  ITEM_COLLECTED: 'item_collected',
  COLLECTION_OBJECTIVE_COMPLETED: 'collection_objective_completed',
  COLLECTION_QUEST_COMPLETED: 'collection_quest_completed'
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
 * Create a collection quest (quest requiring gathering items)
 * @param {Object} data
 * @param {string} data.title - quest title
 * @param {string} data.description - quest description
 * @param {string|null} data.itemType - item to collect (null = any item)
 * @param {number} data.collectCount - number of items required
 * @param {string} data.objectiveDescription - objective description text
 * @param {Object} [data.rewards] - quest rewards
 * @param {Object} [data.requirements] - level requirements
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.cooldownHours]
 * @param {boolean} [data.isActive]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createCollectionQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Collection quest must have a title', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { success: false, reason: 'Collection quest must have a description', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Number.isInteger(data.collectCount) || data.collectCount <= 0) {
    return { success: false, reason: 'collectCount must be a positive integer', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.objectiveDescription || typeof data.objectiveDescription !== 'string' || !data.objectiveDescription.trim()) {
    return { success: false, reason: 'Collection quest must have an objectiveDescription', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  const itemType = (data.itemType && typeof data.itemType === 'string' && data.itemType.trim())
    ? data.itemType.trim()
    : null;

  const questData = {
    title: data.title,
    description: data.description,
    type: 'collect',
    objectives: [{
      type: 'collect',
      target: itemType,
      required: data.collectCount,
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
 * Create a collection quest with multiple item objectives
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {Array} data.collectTargets - array of { itemType, collectCount, description }
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createMultiCollectionQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.collectTargets) || data.collectTargets.length === 0) {
    return { success: false, reason: 'collectTargets must be a non-empty array', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.collectTargets.length; i++) {
    const t = data.collectTargets[i];
    if (!Number.isInteger(t.collectCount) || t.collectCount <= 0) {
      return { success: false, reason: `collectTargets[${i}].collectCount must be a positive integer`, errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
    }
    if (!t.description || typeof t.description !== 'string' || !t.description.trim()) {
      return { success: false, reason: `collectTargets[${i}].description is required`, errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
    }
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'collect',
    objectives: data.collectTargets.map(t => ({
      type: 'collect',
      target: (t.itemType && typeof t.itemType === 'string' && t.itemType.trim()) ? t.itemType.trim() : null,
      required: t.collectCount,
      description: t.description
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
 * Process a collect event for a character - updates all matching collection quest objectives
 * @param {number} characterId
 * @param {string} itemType - the type of item collected
 * @param {number} [amount=1] - number of items collected
 * @returns {{ success: boolean, updates[], errorCode?, reason? }}
 */
function processCollectEvent(characterId, itemType, amount = 1) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: COLLECTION_QUEST_RESULTS.INVALID_CHARACTER };
  }

  if (!itemType || typeof itemType !== 'string' || !itemType.trim()) {
    return { success: false, reason: 'itemType must be a non-empty string', errorCode: COLLECTION_QUEST_RESULTS.INVALID_DATA };
  }

  const collectAmount = (Number.isInteger(amount) && amount > 0) ? amount : 1;

  const result = questProgressService.processGameEvent(characterId, 'collect', itemType, collectAmount);

  if (!result.success) {
    return result;
  }

  for (const update of result.updates) {
    emitEvent(COLLECTION_QUEST_EVENTS.ITEM_COLLECTED, {
      characterId, itemType, amount: collectAmount,
      questId: update.questId, questTitle: update.questTitle,
      objectiveId: update.objectiveId, message: update.message
    });

    if (update.objectiveCompleted) {
      emitEvent(COLLECTION_QUEST_EVENTS.COLLECTION_OBJECTIVE_COMPLETED, {
        characterId, itemType, questId: update.questId, questTitle: update.questTitle
      });
    }

    if (update.questCompleted) {
      emitEvent(COLLECTION_QUEST_EVENTS.COLLECTION_QUEST_COMPLETED, {
        characterId, questId: update.questId, questTitle: update.questTitle
      });
    }
  }

  return { success: true, updates: result.updates };
}

/**
 * Get progress of all active collection quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, quests[], errorCode?, reason? }}
 */
function getCollectionQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: COLLECTION_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const progressResult = questProgressService.getQuestProgress(characterId);
  if (!progressResult.success) {
    return progressResult;
  }

  const collectQuests = progressResult.quests.filter(q => q.questType === 'collect');
  return { success: true, quests: collectQuests };
}

/**
 * Validate whether a collect event matches a specific collect objective
 * @param {Object} objective
 * @param {string} itemType
 * @param {number} [amount=1]
 * @returns {{ valid: boolean, effectiveAmount?, reason?, errorCode? }}
 */
function validateCollectEvent(objective, itemType, amount = 1) {
  return questObjectiveValidator.validateCollectEvent(objective, itemType, amount);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  COLLECTION_QUEST_RESULTS,
  COLLECTION_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createCollectionQuest,
  createMultiCollectionQuest,

  // Event processing
  processCollectEvent,

  // Progress
  getCollectionQuestProgress,
  validateCollectEvent,

  // Testing
  reset
};
