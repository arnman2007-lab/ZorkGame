/**
 * Exploration Quest Service
 * Handles the explore quest type - quests that require visiting specific locations
 * Provides exploration quest creation helpers and explore event processing
 */

const questService = require('./questService');
const questProgressService = require('./questProgressService');
const questObjectiveValidator = require('./questObjectiveValidator');

/**
 * Exploration quest result codes
 */
const EXPLORATION_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  NO_MATCHING_QUESTS: 'no_matching_quests'
};

/**
 * Exploration quest events
 */
const EXPLORATION_QUEST_EVENTS = {
  LOCATION_VISITED: 'location_visited',
  EXPLORATION_OBJECTIVE_COMPLETED: 'exploration_objective_completed',
  EXPLORATION_QUEST_COMPLETED: 'exploration_quest_completed'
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
 * Create an exploration quest (quest requiring visiting a location)
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {string} data.location - location to explore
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
function createExplorationQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Exploration quest must have a title', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { success: false, reason: 'Exploration quest must have a description', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.location || typeof data.location !== 'string' || !data.location.trim()) {
    return { success: false, reason: 'Exploration quest must have a location', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.objectiveDescription || typeof data.objectiveDescription !== 'string' || !data.objectiveDescription.trim()) {
    return { success: false, reason: 'Exploration quest must have an objectiveDescription', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'explore',
    objectives: [{
      type: 'explore',
      target: data.location.trim(),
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
 * Create an exploration quest requiring visiting multiple locations
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {Array} data.locations - array of { location, description }
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createMultiLocationQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.locations) || data.locations.length === 0) {
    return { success: false, reason: 'locations must be a non-empty array', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.locations.length; i++) {
    const loc = data.locations[i];
    if (!loc.location || typeof loc.location !== 'string' || !loc.location.trim()) {
      return { success: false, reason: `locations[${i}].location is required`, errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
    }
    if (!loc.description || typeof loc.description !== 'string' || !loc.description.trim()) {
      return { success: false, reason: `locations[${i}].description is required`, errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
    }
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'explore',
    objectives: data.locations.map(loc => ({
      type: 'explore',
      target: loc.location.trim(),
      required: 1,
      description: loc.description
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
 * Process an explore event for a character - updates all matching exploration quest objectives
 * @param {number} characterId
 * @param {string} location - the location visited
 * @returns {{ success: boolean, updates[], errorCode?, reason? }}
 */
function processExploreEvent(characterId, location) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_CHARACTER };
  }

  if (!location || typeof location !== 'string' || !location.trim()) {
    return { success: false, reason: 'location must be a non-empty string', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_DATA };
  }

  const result = questProgressService.processGameEvent(characterId, 'explore', location, 1);

  if (!result.success) {
    return result;
  }

  for (const update of result.updates) {
    emitEvent(EXPLORATION_QUEST_EVENTS.LOCATION_VISITED, {
      characterId, location,
      questId: update.questId, questTitle: update.questTitle,
      objectiveId: update.objectiveId, message: update.message
    });

    if (update.objectiveCompleted) {
      emitEvent(EXPLORATION_QUEST_EVENTS.EXPLORATION_OBJECTIVE_COMPLETED, {
        characterId, location, questId: update.questId, questTitle: update.questTitle
      });
    }

    if (update.questCompleted) {
      emitEvent(EXPLORATION_QUEST_EVENTS.EXPLORATION_QUEST_COMPLETED, {
        characterId, questId: update.questId, questTitle: update.questTitle
      });
    }
  }

  return { success: true, updates: result.updates };
}

/**
 * Get progress of all active exploration quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, quests[], errorCode?, reason? }}
 */
function getExplorationQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: EXPLORATION_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const progressResult = questProgressService.getQuestProgress(characterId);
  if (!progressResult.success) {
    return progressResult;
  }

  const exploreQuests = progressResult.quests.filter(q => q.questType === 'explore');
  return { success: true, quests: exploreQuests };
}

/**
 * Validate whether an explore event matches a specific explore objective
 * @param {Object} objective
 * @param {string} location
 * @returns {{ valid: boolean, effectiveAmount?, reason?, errorCode? }}
 */
function validateExploreEvent(objective, location) {
  return questObjectiveValidator.validateExploreEvent(objective, location);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  EXPLORATION_QUEST_RESULTS,
  EXPLORATION_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createExplorationQuest,
  createMultiLocationQuest,

  // Event processing
  processExploreEvent,

  // Progress
  getExplorationQuestProgress,
  validateExploreEvent,

  // Testing
  reset
};
