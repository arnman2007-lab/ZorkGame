/**
 * Kill Quest Service
 * Handles the kill quest type - quests that require defeating a number of enemies
 * Provides kill quest creation helpers and kill event processing
 */

const questService = require('./questService');
const questProgressService = require('./questProgressService');
const questObjectiveValidator = require('./questObjectiveValidator');
const questAcceptanceService = require('./questAcceptanceService');

/**
 * Kill quest result codes
 */
const KILL_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  NO_MATCHING_QUESTS: 'no_matching_quests'
};

/**
 * Kill quest events
 */
const KILL_QUEST_EVENTS = {
  KILL_RECORDED: 'kill_recorded',
  KILL_OBJECTIVE_COMPLETED: 'kill_objective_completed',
  KILL_QUEST_COMPLETED: 'kill_quest_completed'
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
 * Create a kill quest (quest requiring defeating enemies)
 * @param {Object} data
 * @param {string} data.title - quest title
 * @param {string} data.description - quest description
 * @param {string|null} data.enemyType - enemy type to kill (null = any enemy)
 * @param {number} data.killCount - number of kills required
 * @param {string} data.objectiveDescription - objective description text
 * @param {Object} [data.rewards] - quest rewards
 * @param {Object} [data.requirements] - level requirements
 * @param {number|null} [data.giverNpcId] - NPC that gives the quest
 * @param {string|null} [data.completionNpcId] - NPC that completes the quest
 * @param {boolean} [data.repeatable] - whether quest can be repeated
 * @param {number} [data.cooldownHours] - cooldown for repeatable quests
 * @param {boolean} [data.isActive] - whether quest is currently available
 * @param {number} [data.sortOrder] - display sort order
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createKillQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Kill quest must have a title', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { success: false, reason: 'Kill quest must have a description', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Number.isInteger(data.killCount) || data.killCount <= 0) {
    return { success: false, reason: 'killCount must be a positive integer', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.objectiveDescription || typeof data.objectiveDescription !== 'string' || !data.objectiveDescription.trim()) {
    return { success: false, reason: 'Kill quest must have an objectiveDescription', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  const enemyType = (data.enemyType && typeof data.enemyType === 'string' && data.enemyType.trim())
    ? data.enemyType.trim()
    : null;

  const questData = {
    title: data.title,
    description: data.description,
    type: 'kill',
    objectives: [{
      type: 'kill',
      target: enemyType,
      required: data.killCount,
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
 * Create a kill quest with multiple kill objectives (e.g., kill 5 goblins AND 3 orcs)
 * @param {Object} data
 * @param {string} data.title
 * @param {string} data.description
 * @param {Array} data.killTargets - array of { enemyType, killCount, description }
 * @param {Object} [data.rewards]
 * @param {Object} [data.requirements]
 * @param {number|null} [data.giverNpcId]
 * @param {string|null} [data.completionNpcId]
 * @param {boolean} [data.repeatable]
 * @param {number} [data.sortOrder]
 * @returns {{ success: boolean, quest?, errorCode?, reason? }}
 */
function createMultiKillQuest(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.killTargets) || data.killTargets.length === 0) {
    return { success: false, reason: 'killTargets must be a non-empty array', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.killTargets.length; i++) {
    const t = data.killTargets[i];
    if (!Number.isInteger(t.killCount) || t.killCount <= 0) {
      return { success: false, reason: `killTargets[${i}].killCount must be a positive integer`, errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
    }
    if (!t.description || typeof t.description !== 'string' || !t.description.trim()) {
      return { success: false, reason: `killTargets[${i}].description is required`, errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
    }
  }

  const questData = {
    title: data.title,
    description: data.description,
    type: 'kill',
    objectives: data.killTargets.map(t => ({
      type: 'kill',
      target: (t.enemyType && typeof t.enemyType === 'string' && t.enemyType.trim()) ? t.enemyType.trim() : null,
      required: t.killCount,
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
 * Process a kill event for a character - updates all matching kill quest objectives
 * @param {number} characterId
 * @param {string} enemyType - the type of enemy killed
 * @param {number} [amount=1] - number of enemies killed
 * @returns {{ success: boolean, updates[], errorCode?, reason? }}
 */
function processKillEvent(characterId, enemyType, amount = 1) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: KILL_QUEST_RESULTS.INVALID_CHARACTER };
  }

  if (!enemyType || typeof enemyType !== 'string' || !enemyType.trim()) {
    return { success: false, reason: 'enemyType must be a non-empty string', errorCode: KILL_QUEST_RESULTS.INVALID_DATA };
  }

  const killAmount = (Number.isInteger(amount) && amount > 0) ? amount : 1;

  // Use questProgressService to process the kill event (handles null-target "any enemy" objectives too)
  const result = questProgressService.processGameEvent(characterId, 'kill', enemyType, killAmount);

  if (!result.success) {
    return result;
  }

  // Emit kill-specific events for updates
  for (const update of result.updates) {
    emitEvent(KILL_QUEST_EVENTS.KILL_RECORDED, {
      characterId, enemyType, amount: killAmount,
      questId: update.questId, questTitle: update.questTitle,
      objectiveId: update.objectiveId, message: update.message
    });

    if (update.objectiveCompleted) {
      emitEvent(KILL_QUEST_EVENTS.KILL_OBJECTIVE_COMPLETED, {
        characterId, enemyType, questId: update.questId, questTitle: update.questTitle
      });
    }

    if (update.questCompleted) {
      emitEvent(KILL_QUEST_EVENTS.KILL_QUEST_COMPLETED, {
        characterId, questId: update.questId, questTitle: update.questTitle
      });
    }
  }

  return { success: true, updates: result.updates };
}

/**
 * Get progress of all active kill quests for a character
 * @param {number} characterId
 * @returns {{ success: boolean, quests[], errorCode?, reason? }}
 */
function getKillQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: KILL_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const progressResult = questProgressService.getQuestProgress(characterId);
  if (!progressResult.success) {
    return progressResult;
  }

  // Filter to kill quests only
  const killQuests = progressResult.quests.filter(q => q.questType === 'kill');
  return { success: true, quests: killQuests };
}

/**
 * Validate whether a kill event matches a specific kill objective
 * (Thin wrapper around questObjectiveValidator for convenience)
 * @param {Object} objective - kill objective
 * @param {string} enemyType - enemy killed
 * @param {number} [amount=1]
 * @returns {{ valid: boolean, effectiveAmount?, reason?, errorCode? }}
 */
function validateKillEvent(objective, enemyType, amount = 1) {
  return questObjectiveValidator.validateKillEvent(objective, enemyType, amount);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  KILL_QUEST_RESULTS,
  KILL_QUEST_EVENTS,

  // Events
  on,
  off,

  // Quest creation
  createKillQuest,
  createMultiKillQuest,

  // Event processing
  processKillEvent,

  // Progress
  getKillQuestProgress,
  validateKillEvent,

  // Testing
  reset
};
