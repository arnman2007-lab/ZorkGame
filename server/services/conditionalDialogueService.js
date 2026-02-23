/**
 * Conditional Dialogue Service
 * Evaluates conditions on dialogue nodes and choices based on player progress
 * Conditions can check: quest completion, active quests, character level, flags
 */

/**
 * Condition result codes
 */
const CONDITION_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_CONDITION: 'invalid_condition',
  INVALID_DATA: 'invalid_data'
};

/**
 * Condition types
 */
const CONDITION_TYPES = {
  QUEST_COMPLETED: 'quest_completed',
  QUEST_ACTIVE: 'quest_active',
  QUEST_NOT_ACTIVE: 'quest_not_active',
  QUEST_NOT_COMPLETED: 'quest_not_completed',
  CHARACTER_LEVEL_MIN: 'character_level_min',
  CHARACTER_LEVEL_MAX: 'character_level_max',
  FLAG_SET: 'flag_set',
  FLAG_NOT_SET: 'flag_not_set'
};

const VALID_CONDITION_TYPES = Object.values(CONDITION_TYPES);

/**
 * Character flags storage: characterId -> Map<flagName, value>
 * @type {Map<number, Map<string, any>>}
 */
let characterFlags = new Map();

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
 * Evaluate a single condition for a character
 * @param {number} characterId
 * @param {Object} condition - { type, value } or { type, questId } etc.
 * @param {Object} context - { completedQuests: Set<string>, activeQuests: Set<string>, characterLevel: number }
 * @returns {{ success: boolean, met: boolean, errorCode?, reason? }}
 */
function evaluateCondition(characterId, condition, context = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, met: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!condition || typeof condition !== 'object') {
    return { success: false, met: false, reason: 'Condition must be an object', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
  }
  if (!VALID_CONDITION_TYPES.includes(condition.type)) {
    return { success: false, met: false, reason: `Invalid condition type: ${condition.type}`, errorCode: CONDITION_RESULTS.INVALID_CONDITION };
  }

  const completedQuests = context.completedQuests instanceof Set ? context.completedQuests : new Set(Array.isArray(context.completedQuests) ? context.completedQuests : []);
  const activeQuests = context.activeQuests instanceof Set ? context.activeQuests : new Set(Array.isArray(context.activeQuests) ? context.activeQuests : []);
  const characterLevel = Number.isInteger(context.characterLevel) ? context.characterLevel : 1;

  let met = false;

  switch (condition.type) {
    case CONDITION_TYPES.QUEST_COMPLETED:
      if (!condition.questId) return { success: false, met: false, reason: 'questId required for quest_completed', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = completedQuests.has(condition.questId);
      break;

    case CONDITION_TYPES.QUEST_NOT_COMPLETED:
      if (!condition.questId) return { success: false, met: false, reason: 'questId required', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = !completedQuests.has(condition.questId);
      break;

    case CONDITION_TYPES.QUEST_ACTIVE:
      if (!condition.questId) return { success: false, met: false, reason: 'questId required for quest_active', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = activeQuests.has(condition.questId);
      break;

    case CONDITION_TYPES.QUEST_NOT_ACTIVE:
      if (!condition.questId) return { success: false, met: false, reason: 'questId required', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = !activeQuests.has(condition.questId);
      break;

    case CONDITION_TYPES.CHARACTER_LEVEL_MIN:
      if (!Number.isInteger(condition.level) || condition.level < 1) return { success: false, met: false, reason: 'level must be a positive integer', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = characterLevel >= condition.level;
      break;

    case CONDITION_TYPES.CHARACTER_LEVEL_MAX:
      if (!Number.isInteger(condition.level) || condition.level < 1) return { success: false, met: false, reason: 'level must be a positive integer', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      met = characterLevel <= condition.level;
      break;

    case CONDITION_TYPES.FLAG_SET: {
      if (!condition.flag || typeof condition.flag !== 'string') return { success: false, met: false, reason: 'flag name required', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      const flags = characterFlags.get(characterId);
      met = flags ? flags.has(condition.flag) : false;
      break;
    }

    case CONDITION_TYPES.FLAG_NOT_SET: {
      if (!condition.flag || typeof condition.flag !== 'string') return { success: false, met: false, reason: 'flag name required', errorCode: CONDITION_RESULTS.INVALID_CONDITION };
      const flags = characterFlags.get(characterId);
      met = flags ? !flags.has(condition.flag) : true;
      break;
    }

    default:
      return { success: false, met: false, reason: `Unhandled condition type: ${condition.type}`, errorCode: CONDITION_RESULTS.INVALID_CONDITION };
  }

  return { success: true, met };
}

/**
 * Evaluate a list of conditions (all must be met = AND logic)
 * @param {number} characterId
 * @param {Object[]} conditions
 * @param {Object} context
 * @returns {{ success: boolean, met: boolean, failedCondition?, errorCode?, reason? }}
 */
function evaluateAllConditions(characterId, conditions, context = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, met: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!Array.isArray(conditions)) {
    return { success: false, met: false, reason: 'conditions must be an array', errorCode: CONDITION_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < conditions.length; i++) {
    const result = evaluateCondition(characterId, conditions[i], context);
    if (!result.success) return { success: false, met: false, failedCondition: conditions[i], reason: result.reason, errorCode: result.errorCode };
    if (!result.met) return { success: true, met: false, failedCondition: conditions[i] };
  }

  return { success: true, met: true };
}

/**
 * Evaluate a list of conditions (any must be met = OR logic)
 * @param {number} characterId
 * @param {Object[]} conditions
 * @param {Object} context
 * @returns {{ success: boolean, met: boolean, errorCode?, reason? }}
 */
function evaluateAnyCondition(characterId, conditions, context = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, met: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!Array.isArray(conditions)) {
    return { success: false, met: false, reason: 'conditions must be an array', errorCode: CONDITION_RESULTS.INVALID_DATA };
  }

  if (conditions.length === 0) return { success: true, met: true }; // no conditions = always met

  for (const condition of conditions) {
    const result = evaluateCondition(characterId, condition, context);
    if (result.success && result.met) return { success: true, met: true };
  }

  return { success: true, met: false };
}

/**
 * Filter a list of dialogue choices to those whose conditions are met
 * @param {number} characterId
 * @param {Object[]} choices - dialogue choice objects (may have .condition)
 * @param {Object} context
 * @returns {{ success: boolean, choices?, errorCode?, reason? }}
 */
function filterChoicesByConditions(characterId, choices, context = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!Array.isArray(choices)) {
    return { success: false, reason: 'choices must be an array', errorCode: CONDITION_RESULTS.INVALID_DATA };
  }

  const filtered = [];
  for (const choice of choices) {
    // No condition = always visible
    if (!choice.condition) {
      filtered.push(choice);
      continue;
    }

    // Array of conditions (AND)
    const conditions = Array.isArray(choice.condition) ? choice.condition : [choice.condition];
    const result = evaluateAllConditions(characterId, conditions, context);
    if (result.met) filtered.push(choice);
  }

  return { success: true, choices: filtered };
}

/**
 * Set a flag for a character
 * @param {number} characterId
 * @param {string} flagName
 * @param {*} [value=true]
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function setFlag(characterId, flagName, value = true) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!flagName || typeof flagName !== 'string') {
    return { success: false, reason: 'flagName is required', errorCode: CONDITION_RESULTS.INVALID_DATA };
  }

  if (!characterFlags.has(characterId)) characterFlags.set(characterId, new Map());
  characterFlags.get(characterId).set(flagName, value);
  return { success: true };
}

/**
 * Clear a flag for a character
 * @param {number} characterId
 * @param {string} flagName
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function clearFlag(characterId, flagName) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  if (!flagName || typeof flagName !== 'string') {
    return { success: false, reason: 'flagName is required', errorCode: CONDITION_RESULTS.INVALID_DATA };
  }

  const flags = characterFlags.get(characterId);
  if (flags) flags.delete(flagName);
  return { success: true };
}

/**
 * Get all flags for a character
 * @param {number} characterId
 * @returns {{ success: boolean, flags?, errorCode?, reason? }}
 */
function getFlags(characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CONDITION_RESULTS.INVALID_CHARACTER };
  }
  const flags = characterFlags.get(characterId);
  const result = flags ? Object.fromEntries(flags.entries()) : {};
  return { success: true, flags: result };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  characterFlags.clear();
  eventListeners.clear();
}

module.exports = {
  // Constants
  CONDITION_RESULTS,
  CONDITION_TYPES,

  // Events
  on,
  off,

  // Condition evaluation
  evaluateCondition,
  evaluateAllConditions,
  evaluateAnyCondition,
  filterChoicesByConditions,

  // Flag management
  setFlag,
  clearFlag,
  getFlags,

  // Testing
  reset
};
