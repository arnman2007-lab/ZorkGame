/**
 * Dialogue Quest Trigger Service
 * Integrates quest acceptance/completion triggers into NPC dialogue nodes and choices
 * When a player reaches a trigger node or makes a trigger choice, quests are auto-accepted/completed
 */

const questAcceptanceService = require('./questAcceptanceService');

/**
 * Trigger result codes
 */
const TRIGGER_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  TRIGGER_NOT_FOUND: 'trigger_not_found',
  INVALID_DATA: 'invalid_data',
  QUEST_ERROR: 'quest_error'
};

/**
 * Trigger types
 */
const TRIGGER_TYPES = {
  ACCEPT_QUEST: 'accept_quest',
  COMPLETE_QUEST: 'complete_quest',
  ABANDON_QUEST: 'abandon_quest'
};

const VALID_TRIGGER_TYPES = Object.values(TRIGGER_TYPES);

/**
 * Trigger events
 */
const TRIGGER_EVENTS = {
  TRIGGER_REGISTERED: 'trigger_registered',
  TRIGGER_FIRED: 'trigger_fired',
  QUEST_ACCEPTED_VIA_DIALOGUE: 'quest_accepted_via_dialogue',
  QUEST_COMPLETED_VIA_DIALOGUE: 'quest_completed_via_dialogue'
};

/**
 * Trigger registry: triggerId -> trigger definition
 * @type {Map<string, Object>}
 */
let triggers = new Map();

/**
 * Node trigger index: dialogueId:nodeId -> triggerId[]
 * @type {Map<string, string[]>}
 */
let nodeTriggerIndex = new Map();

/**
 * Choice trigger index: dialogueId:nodeId:choiceId -> triggerId[]
 * @type {Map<string, string[]>}
 */
let choiceTriggerIndex = new Map();

/**
 * Trigger ID counter
 */
let triggerIdCounter = 0;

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

function generateTriggerId() {
  triggerIdCounter++;
  return `trigger_${triggerIdCounter}`;
}

function nodeKey(dialogueId, nodeId) {
  return `${dialogueId}:${nodeId}`;
}

function choiceKey(dialogueId, nodeId, choiceId) {
  return `${dialogueId}:${nodeId}:${choiceId}`;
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
 * Register a trigger that fires when a character reaches a dialogue node
 * @param {string} dialogueId
 * @param {string} nodeId
 * @param {string} triggerType - TRIGGER_TYPES value
 * @param {string} questId
 * @returns {{ success: boolean, triggerId?, errorCode?, reason? }}
 */
function registerNodeTrigger(dialogueId, nodeId, triggerType, questId) {
  if (!dialogueId || typeof dialogueId !== 'string') {
    return { success: false, reason: 'dialogueId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!nodeId || typeof nodeId !== 'string') {
    return { success: false, reason: 'nodeId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!VALID_TRIGGER_TYPES.includes(triggerType)) {
    return { success: false, reason: `Invalid triggerType: ${triggerType}`, errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!questId || typeof questId !== 'string') {
    return { success: false, reason: 'questId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }

  const triggerId = generateTriggerId();
  const trigger = { id: triggerId, dialogueId, nodeId, triggerType, questId, attachedTo: 'node' };
  triggers.set(triggerId, trigger);

  const key = nodeKey(dialogueId, nodeId);
  if (!nodeTriggerIndex.has(key)) nodeTriggerIndex.set(key, []);
  nodeTriggerIndex.get(key).push(triggerId);

  emitEvent(TRIGGER_EVENTS.TRIGGER_REGISTERED, { triggerId, triggerType, questId, attachedTo: 'node' });
  return { success: true, triggerId };
}

/**
 * Register a trigger that fires when a character makes a specific dialogue choice
 * @param {string} dialogueId
 * @param {string} nodeId
 * @param {string} choiceId
 * @param {string} triggerType
 * @param {string} questId
 * @returns {{ success: boolean, triggerId?, errorCode?, reason? }}
 */
function registerChoiceTrigger(dialogueId, nodeId, choiceId, triggerType, questId) {
  if (!dialogueId || typeof dialogueId !== 'string') {
    return { success: false, reason: 'dialogueId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!nodeId || typeof nodeId !== 'string') {
    return { success: false, reason: 'nodeId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!choiceId || typeof choiceId !== 'string') {
    return { success: false, reason: 'choiceId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!VALID_TRIGGER_TYPES.includes(triggerType)) {
    return { success: false, reason: `Invalid triggerType: ${triggerType}`, errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }
  if (!questId || typeof questId !== 'string') {
    return { success: false, reason: 'questId is required', errorCode: TRIGGER_RESULTS.INVALID_DATA };
  }

  const triggerId = generateTriggerId();
  const trigger = { id: triggerId, dialogueId, nodeId, choiceId, triggerType, questId, attachedTo: 'choice' };
  triggers.set(triggerId, trigger);

  const key = choiceKey(dialogueId, nodeId, choiceId);
  if (!choiceTriggerIndex.has(key)) choiceTriggerIndex.set(key, []);
  choiceTriggerIndex.get(key).push(triggerId);

  emitEvent(TRIGGER_EVENTS.TRIGGER_REGISTERED, { triggerId, triggerType, questId, attachedTo: 'choice' });
  return { success: true, triggerId };
}

/**
 * Fire all triggers for a character reaching a dialogue node
 * @param {number} characterId
 * @param {string} dialogueId
 * @param {string} nodeId
 * @param {Object} [options={}]
 * @returns {{ success: boolean, results?, errorCode?, reason? }}
 */
function fireNodeTriggers(characterId, dialogueId, nodeId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: TRIGGER_RESULTS.INVALID_CHARACTER };
  }

  const key = nodeKey(dialogueId, nodeId);
  const triggerIds = nodeTriggerIndex.get(key) || [];
  const results = [];

  for (const triggerId of triggerIds) {
    const trigger = triggers.get(triggerId);
    if (!trigger) continue;
    const result = executeTrigger(characterId, trigger, options);
    results.push({ triggerId, questId: trigger.questId, triggerType: trigger.triggerType, ...result });
  }

  if (results.length > 0) {
    emitEvent(TRIGGER_EVENTS.TRIGGER_FIRED, { characterId, dialogueId, nodeId, results });
  }

  return { success: true, results };
}

/**
 * Fire all triggers for a character making a dialogue choice
 * @param {number} characterId
 * @param {string} dialogueId
 * @param {string} nodeId
 * @param {string} choiceId
 * @param {Object} [options={}]
 * @returns {{ success: boolean, results?, errorCode?, reason? }}
 */
function fireChoiceTriggers(characterId, dialogueId, nodeId, choiceId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: TRIGGER_RESULTS.INVALID_CHARACTER };
  }

  const key = choiceKey(dialogueId, nodeId, choiceId);
  const triggerIds = choiceTriggerIndex.get(key) || [];
  const results = [];

  for (const triggerId of triggerIds) {
    const trigger = triggers.get(triggerId);
    if (!trigger) continue;
    const result = executeTrigger(characterId, trigger, options);
    results.push({ triggerId, questId: trigger.questId, triggerType: trigger.triggerType, ...result });
  }

  if (results.length > 0) {
    emitEvent(TRIGGER_EVENTS.TRIGGER_FIRED, { characterId, dialogueId, nodeId, choiceId, results });
  }

  return { success: true, results };
}

/**
 * Execute a single trigger for a character
 */
function executeTrigger(characterId, trigger, options) {
  switch (trigger.triggerType) {
    case TRIGGER_TYPES.ACCEPT_QUEST: {
      const r = questAcceptanceService.acceptQuest(characterId, trigger.questId, options);
      if (r.success) {
        emitEvent(TRIGGER_EVENTS.QUEST_ACCEPTED_VIA_DIALOGUE, { characterId, questId: trigger.questId });
      }
      return { executed: true, questResult: r };
    }
    case TRIGGER_TYPES.COMPLETE_QUEST:
    case TRIGGER_TYPES.ABANDON_QUEST: {
      // These require additional game logic beyond acceptance — return a pending marker
      // The consuming layer handles actual completion/abandonment
      emitEvent(TRIGGER_EVENTS.TRIGGER_FIRED, { characterId, questId: trigger.questId, triggerType: trigger.triggerType });
      return { executed: true, questResult: { success: true, pending: true } };
    }
    default:
      return { executed: false, questResult: { success: false, reason: 'Unknown trigger type' } };
  }
}

/**
 * Get all triggers for a dialogue node
 * @param {string} dialogueId
 * @param {string} nodeId
 * @returns {{ success: boolean, triggers?, errorCode?, reason? }}
 */
function getNodeTriggers(dialogueId, nodeId) {
  const key = nodeKey(dialogueId, nodeId);
  const ids = nodeTriggerIndex.get(key) || [];
  const result = ids.map(id => ({ ...triggers.get(id) })).filter(Boolean);
  return { success: true, triggers: result };
}

/**
 * Get all triggers for a dialogue choice
 * @param {string} dialogueId
 * @param {string} nodeId
 * @param {string} choiceId
 * @returns {{ success: boolean, triggers?, errorCode?, reason? }}
 */
function getChoiceTriggers(dialogueId, nodeId, choiceId) {
  const key = choiceKey(dialogueId, nodeId, choiceId);
  const ids = choiceTriggerIndex.get(key) || [];
  const result = ids.map(id => ({ ...triggers.get(id) })).filter(Boolean);
  return { success: true, triggers: result };
}

/**
 * Remove a trigger by ID
 * @param {string} triggerId
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function removeTrigger(triggerId) {
  const trigger = triggers.get(triggerId);
  if (!trigger) {
    return { success: false, reason: `Trigger "${triggerId}" not found`, errorCode: TRIGGER_RESULTS.TRIGGER_NOT_FOUND };
  }

  // Remove from index
  if (trigger.attachedTo === 'node') {
    const key = nodeKey(trigger.dialogueId, trigger.nodeId);
    const arr = nodeTriggerIndex.get(key);
    if (arr) {
      const idx = arr.indexOf(triggerId);
      if (idx >= 0) arr.splice(idx, 1);
    }
  } else {
    const key = choiceKey(trigger.dialogueId, trigger.nodeId, trigger.choiceId);
    const arr = choiceTriggerIndex.get(key);
    if (arr) {
      const idx = arr.indexOf(triggerId);
      if (idx >= 0) arr.splice(idx, 1);
    }
  }

  triggers.delete(triggerId);
  return { success: true };
}

/**
 * Get all registered triggers
 * @returns {{ triggers: Object[], total: number }}
 */
function getAllTriggers() {
  const result = [...triggers.values()].map(t => ({ ...t }));
  return { triggers: result, total: result.length };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  triggers.clear();
  nodeTriggerIndex.clear();
  choiceTriggerIndex.clear();
  eventListeners.clear();
  triggerIdCounter = 0;
}

module.exports = {
  // Constants
  TRIGGER_RESULTS,
  TRIGGER_TYPES,
  TRIGGER_EVENTS,

  // Events
  on,
  off,

  // Trigger registration
  registerNodeTrigger,
  registerChoiceTrigger,
  removeTrigger,

  // Trigger execution
  fireNodeTriggers,
  fireChoiceTriggers,

  // Queries
  getNodeTriggers,
  getChoiceTriggers,
  getAllTriggers,

  // Testing
  reset
};
