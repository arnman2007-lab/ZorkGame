/**
 * Delivery Quest Service
 * Handles the deliver quest type - quests that require delivering an item to an NPC
 * Provides delivery quest creation helpers and deliver event processing
 */

const questService = require('./questService');
const questProgressService = require('./questProgressService');
const questObjectiveValidator = require('./questObjectiveValidator');

/**
 * Delivery quest result codes
 */
const DELIVERY_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  NO_MATCHING_QUESTS: 'no_matching_quests'
};

/**
 * Delivery quest events
 */
const DELIVERY_QUEST_EVENTS = {
  ITEM_DELIVERED: 'item_delivered',
  DELIVERY_OBJECTIVE_COMPLETED: 'delivery_objective_completed',
  DELIVERY_QUEST_COMPLETED: 'delivery_quest_completed'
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
 * Create a delivery quest (quest requiring bringing an item to an NPC)
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {string} data.deliveryTarget - NPC or location to deliver to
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
function createDeliveryQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Delivery quest must have a title', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { success: false, reason: 'Delivery quest must have a description', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.deliveryTarget || typeof data.deliveryTarget !== 'string' || !data.deliveryTarget.trim()) {
    return { success: false, reason: 'Delivery quest must have a deliveryTarget', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.objectiveDescription || typeof data.objectiveDescription !== 'string' || !data.objectiveDescription.trim()) {
    return { success: false, reason: 'Delivery quest must have an objectiveDescription', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'deliver',
    objectives: [{
      type: 'deliver',
      target: data.deliveryTarget.trim(),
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
 * Create a delivery quest with multiple delivery objectives
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {Array} data.deliveries - array of { deliveryTarget, description }
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createMultiDeliveryQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.deliveries) || data.deliveries.length === 0) {
    return { success: false, reason: 'deliveries must be a non-empty array', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.deliveries.length; i++) {
    const d = data.deliveries[i];
    if (!d.deliveryTarget || typeof d.deliveryTarget !== 'string' || !d.deliveryTarget.trim()) {
      return { success: false, reason: `deliveries[${i}].deliveryTarget is required`, errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
    }
    if (!d.description || typeof d.description !== 'string' || !d.description.trim()) {
      return { success: false, reason: `deliveries[${i}].description is required`, errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
    }
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'deliver',
    objectives: data.deliveries.map(d => ({
      type: 'deliver',
      target: d.deliveryTarget.trim(),
      required: 1,
      description: d.description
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
 * Process a deliver event for a character - updates all matching delivery quest objectives
 * @param {number} characterId
 * @param {string} deliveryTarget - the NPC/location being delivered to
 * @returns {{ success: boolean, updates[], errorCode?, reason? }}
 */
function processDeliverEvent(characterId, deliveryTarget) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: DELIVERY_QUEST_RESULTS.INVALID_CHARACTER };
  }

  if (!deliveryTarget || typeof deliveryTarget !== 'string' || !deliveryTarget.trim()) {
    return { success: false, reason: 'deliveryTarget must be a non-empty string', errorCode: DELIVERY_QUEST_RESULTS.INVALID_DATA };
  }

  const result = questProgressService.processGameEvent(characterId, 'deliver', deliveryTarget, 1);

  if (!result.success) {
    return result;
  }

  for (const update of result.updates) {
    emitEvent(DELIVERY_QUEST_EVENTS.ITEM_DELIVERED, {
      characterId, deliveryTarget,
      questId: update.questId, questTitle: update.questTitle,
      objectiveId: update.objectiveId, message: update.message
    });

    if (update.objectiveCompleted) {
      emitEvent(DELIVERY_QUEST_EVENTS.DELIVERY_OBJECTIVE_COMPLETED, {
        characterId, deliveryTarget, questId: update.questId, questTitle: update.questTitle
      });
    }

    if (update.questCompleted) {
      emitEvent(DELIVERY_QUEST_EVENTS.DELIVERY_QUEST_COMPLETED, {
        characterId, questId: update.questId, questTitle: update.questTitle
      });
    }
  }

  return { success: true, updates: result.updates };
}

/**
 * Get progress of all active delivery quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, quests[], errorCode?, reason? }}
 */
function getDeliveryQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: DELIVERY_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const progressResult = questProgressService.getQuestProgress(characterId);
  if (!progressResult.success) {
    return progressResult;
  }

  const deliverQuests = progressResult.quests.filter(q => q.questType === 'deliver');
  return { success: true, quests: deliverQuests };
}

/**
 * Validate whether a deliver event matches a specific deliver objective
 * @param {Object} objective
 * @param {string} deliveryTarget
 * @returns {{ valid: boolean, effectiveAmount?, reason?, errorCode? }}
 */
function validateDeliverEvent(objective, deliveryTarget) {
  return questObjectiveValidator.validateDeliverEvent(objective, deliveryTarget);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  DELIVERY_QUEST_RESULTS,
  DELIVERY_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createDeliveryQuest,
  createMultiDeliveryQuest,

  // Event processing
  processDeliverEvent,

  // Progress
  getDeliveryQuestProgress,
  validateDeliverEvent,

  // Testing
  reset
};
