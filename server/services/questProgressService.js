/**
 * Quest Progress Service
 * Tracks and updates objective progress for active quests
 * Called when game events occur (enemy killed, item collected, location visited)
 */

const questAcceptanceService = require('./questAcceptanceService');

/**
 * Progress result codes
 */
const PROGRESS_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  QUEST_NOT_FOUND: 'quest_not_found',
  OBJECTIVE_NOT_FOUND: 'objective_not_found',
  INVALID_PROGRESS: 'invalid_progress',
  QUEST_ALREADY_COMPLETE: 'quest_already_complete'
};

/**
 * Progress events
 */
const PROGRESS_EVENTS = {
  OBJECTIVE_PROGRESS: 'objective_progress',
  OBJECTIVE_COMPLETED: 'objective_completed',
  QUEST_COMPLETED: 'quest_completed'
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
  return objectives.every(obj => obj.completed);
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
 * Update objective progress for a specific quest
 * @param {number} characterId
 * @param {string} questId
 * @param {number} objectiveId - the objective's id (1-based)
 * @param {number} [amount=1] - progress amount to add
 * @returns {Object} { success, objectiveCompleted, questCompleted, objective, message }
 */
function updateObjectiveProgress(characterId, questId, objectiveId, amount = 1) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: PROGRESS_RESULTS.INVALID_CHARACTER };
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    return { success: false, error: 'Progress amount must be a positive integer', errorCode: PROGRESS_RESULTS.INVALID_PROGRESS };
  }

  // Get mutable reference to the active quest record
  const record = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  if (!record) {
    return { success: false, error: 'Quest not found in active quests', errorCode: PROGRESS_RESULTS.QUEST_NOT_FOUND };
  }

  const objective = record.objectives.find(obj => obj.id === objectiveId);
  if (!objective) {
    return { success: false, error: `Objective ${objectiveId} not found`, errorCode: PROGRESS_RESULTS.OBJECTIVE_NOT_FOUND };
  }

  // If this specific objective is already complete, return no-op success
  if (objective.completed) {
    return {
      success: true,
      objectiveCompleted: false,
      questCompleted: false,
      objective: { ...objective },
      message: 'Objective already completed'
    };
  }

  // If all other objectives are complete (quest should be done), block further updates
  if (areAllObjectivesComplete(record.objectives)) {
    return { success: false, error: 'Quest is already complete', errorCode: PROGRESS_RESULTS.QUEST_ALREADY_COMPLETE };
  }

  const previousProgress = objective.current;
  objective.current = Math.min(objective.current + amount, objective.required);

  const objectiveJustCompleted = objective.current >= objective.required;
  if (objectiveJustCompleted) {
    objective.completed = true;
  }

  emitEvent(PROGRESS_EVENTS.OBJECTIVE_PROGRESS, {
    characterId, questId, objectiveId,
    previous: previousProgress,
    current: objective.current,
    required: objective.required
  });

  if (objectiveJustCompleted) {
    emitEvent(PROGRESS_EVENTS.OBJECTIVE_COMPLETED, { characterId, questId, objectiveId });
  }

  const questJustCompleted = objectiveJustCompleted && areAllObjectivesComplete(record.objectives);
  if (questJustCompleted) {
    emitEvent(PROGRESS_EVENTS.QUEST_COMPLETED, { characterId, questId });
  }

  return {
    success: true,
    objectiveCompleted: objectiveJustCompleted,
    questCompleted: questJustCompleted,
    objective: { ...objective },
    message: objectiveJustCompleted
      ? `Objective complete! ${objective.description}`
      : `Progress: ${objective.current}/${objective.required} — ${objective.description}`
  };
}

/**
 * Process a game event and auto-progress matching quest objectives
 * @param {number} characterId
 * @param {string} eventType - 'kill', 'collect', 'deliver', 'explore', 'escort'
 * @param {string|null} target - target name (e.g. 'goblin') or null for any
 * @param {number} [amount=1]
 * @returns {Object} { success, updates[] }
 */
function processGameEvent(characterId, eventType, target, amount = 1) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: PROGRESS_RESULTS.INVALID_CHARACTER };
  }

  const activeQuestsMap = questAcceptanceService._getMutableActiveQuestsMap(characterId);
  if (!activeQuestsMap) {
    return { success: true, updates: [] };
  }

  const updates = [];

  for (const record of activeQuestsMap.values()) {
    if (areAllObjectivesComplete(record.objectives)) continue;

    for (const obj of record.objectives) {
      if (obj.completed) continue;
      if (obj.type !== eventType) continue;
      // If objective has a target, it must match; if no target (null), matches everything
      if (obj.target !== null && obj.target !== target) continue;

      const result = updateObjectiveProgress(characterId, record.questId, obj.id, amount);
      if (result.success) {
        updates.push({
          questId: record.questId,
          questTitle: record.questTitle,
          objectiveId: obj.id,
          objectiveCompleted: result.objectiveCompleted,
          questCompleted: result.questCompleted,
          message: result.message
        });
      }
    }
  }

  return { success: true, updates };
}

/**
 * Get progress summary for all active quests
 * @param {number} characterId
 * @returns {Object} { success, quests[] }
 */
function getQuestProgress(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: PROGRESS_RESULTS.INVALID_CHARACTER };
  }

  const activeQuestsMap = questAcceptanceService._getMutableActiveQuestsMap(characterId);
  const quests = [];

  if (activeQuestsMap) {
    for (const record of activeQuestsMap.values()) {
      const completedObjectives = record.objectives.filter(obj => obj.completed).length;
      quests.push({
        questId: record.questId,
        questTitle: record.questTitle,
        questType: record.questType,
        acceptedAt: record.acceptedAt,
        objectives: record.objectives.map(obj => ({ ...obj })),
        completedObjectives,
        totalObjectives: record.objectives.length,
        isComplete: areAllObjectivesComplete(record.objectives)
      });
    }
  }

  return { success: true, quests };
}

/**
 * Get progress for a specific quest
 * @param {number} characterId
 * @param {string} questId
 * @returns {Object} { success, quest }
 */
function getQuestProgressById(characterId, questId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: PROGRESS_RESULTS.INVALID_CHARACTER };
  }

  const record = questAcceptanceService._getMutableActiveQuest(characterId, questId);
  if (!record) {
    return { success: false, error: 'Quest not found in active quests', errorCode: PROGRESS_RESULTS.QUEST_NOT_FOUND };
  }

  const completedObjectives = record.objectives.filter(obj => obj.completed).length;
  return {
    success: true,
    quest: {
      questId: record.questId,
      questTitle: record.questTitle,
      questType: record.questType,
      acceptedAt: record.acceptedAt,
      objectives: record.objectives.map(obj => ({ ...obj })),
      completedObjectives,
      totalObjectives: record.objectives.length,
      isComplete: areAllObjectivesComplete(record.objectives)
    }
  };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
}

module.exports = {
  // Constants
  PROGRESS_RESULTS,
  PROGRESS_EVENTS,

  // Events
  on,
  off,

  // Core
  updateObjectiveProgress,
  processGameEvent,
  getQuestProgress,
  getQuestProgressById,

  // Testing
  reset
};
