/**
 * Dialogue Choice Service
 * Manages multiple response options in dialogues
 * Handles choice filtering, selection tracking, and choice history
 */

/**
 * Choice result codes
 */
const CHOICE_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  NO_ACTIVE_CONVERSATION: 'no_active_conversation',
  INVALID_CHOICE: 'invalid_choice',
  CHOICE_ALREADY_MADE: 'choice_already_made',
  INVALID_DATA: 'invalid_data'
};

/**
 * Choice events
 */
const CHOICE_EVENTS = {
  CHOICE_PRESENTED: 'choice_presented',
  CHOICE_SELECTED: 'choice_selected',
  CHOICE_HISTORY_CLEARED: 'choice_history_cleared'
};

/**
 * Character choice history: `charId:npcInstanceId:nodeId` -> Set of choiceIds
 * @type {Map<string, Set<string>>}
 */
let choiceHistory = new Map();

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

function historyKey(characterId, npcInstanceId, nodeId) {
  return `${characterId}:${npcInstanceId}:${nodeId}`;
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
 * Present choices to a character for a dialogue node
 * Marks the node as "presented" and optionally filters choices
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} nodeId
 * @param {Object[]} choices - choice objects from dialogue tree
 * @param {Object} [options={}]
 * @param {boolean} [options.hideAlreadyChosen=false] - filter out choices already made at this node
 * @param {number} [options.maxChoices] - limit number of presented choices
 * @returns {{ success: boolean, choices?, total?, errorCode?, reason? }}
 */
function presentChoices(characterId, npcInstanceId, nodeId, choices, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHOICE_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }
  if (!nodeId || typeof nodeId !== 'string') {
    return { success: false, reason: 'nodeId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }
  if (!Array.isArray(choices)) {
    return { success: false, reason: 'choices must be an array', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }

  const key = historyKey(characterId, npcInstanceId, nodeId);
  const alreadyChosen = choiceHistory.get(key) || new Set();

  let filtered = choices.map((c, i) => ({
    ...c,
    index: i,
    alreadyChosen: alreadyChosen.has(c.id)
  }));

  if (options.hideAlreadyChosen) {
    filtered = filtered.filter(c => !c.alreadyChosen);
  }

  if (Number.isInteger(options.maxChoices) && options.maxChoices > 0) {
    filtered = filtered.slice(0, options.maxChoices);
  }

  emitEvent(CHOICE_EVENTS.CHOICE_PRESENTED, {
    characterId, npcInstanceId, nodeId,
    choiceCount: filtered.length
  });

  return { success: true, choices: filtered, total: filtered.length };
}

/**
 * Record that a character made a specific choice at a node
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} nodeId
 * @param {string} choiceId
 * @returns {{ success: boolean, isFirstTime?, errorCode?, reason? }}
 */
function recordChoice(characterId, npcInstanceId, nodeId, choiceId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHOICE_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }
  if (!nodeId || typeof nodeId !== 'string') {
    return { success: false, reason: 'nodeId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }
  if (!choiceId || typeof choiceId !== 'string') {
    return { success: false, reason: 'choiceId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }

  const key = historyKey(characterId, npcInstanceId, nodeId);
  if (!choiceHistory.has(key)) choiceHistory.set(key, new Set());

  const set = choiceHistory.get(key);
  const isFirstTime = !set.has(choiceId);
  set.add(choiceId);

  emitEvent(CHOICE_EVENTS.CHOICE_SELECTED, {
    characterId, npcInstanceId, nodeId, choiceId, isFirstTime
  });

  return { success: true, isFirstTime };
}

/**
 * Check if a character has already made a specific choice at a node
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} nodeId
 * @param {string} choiceId
 * @returns {boolean}
 */
function hasChosenBefore(characterId, npcInstanceId, nodeId, choiceId) {
  const key = historyKey(characterId, npcInstanceId, nodeId);
  const set = choiceHistory.get(key);
  return set ? set.has(choiceId) : false;
}

/**
 * Get all choices a character has made at a specific node
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} nodeId
 * @returns {{ success: boolean, choiceIds?, errorCode?, reason? }}
 */
function getChoicesAtNode(characterId, npcInstanceId, nodeId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHOICE_RESULTS.INVALID_CHARACTER };
  }
  const key = historyKey(characterId, npcInstanceId, nodeId);
  const set = choiceHistory.get(key);
  return { success: true, choiceIds: set ? [...set] : [] };
}

/**
 * Get the full choice history for a character with an NPC instance
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @returns {{ success: boolean, history?, errorCode?, reason? }}
 */
function getChoiceHistory(characterId, npcInstanceId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHOICE_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }

  const prefix = `${characterId}:${npcInstanceId}:`;
  const history = [];

  for (const [key, choiceSet] of choiceHistory.entries()) {
    if (!key.startsWith(prefix)) continue;
    const nodeId = key.slice(prefix.length);
    history.push({ nodeId, choiceIds: [...choiceSet] });
  }

  return { success: true, history };
}

/**
 * Clear choice history for a character with an NPC
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @returns {{ success: boolean, clearedCount?, errorCode?, reason? }}
 */
function clearChoiceHistory(characterId, npcInstanceId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHOICE_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }

  const prefix = `${characterId}:${npcInstanceId}:`;
  let clearedCount = 0;

  for (const key of [...choiceHistory.keys()]) {
    if (key.startsWith(prefix)) {
      choiceHistory.delete(key);
      clearedCount++;
    }
  }

  emitEvent(CHOICE_EVENTS.CHOICE_HISTORY_CLEARED, { characterId, npcInstanceId, clearedCount });
  return { success: true, clearedCount };
}

/**
 * Build a numbered choice menu for display
 * @param {Object[]} choices - from presentChoices result
 * @returns {string[]} - formatted strings like "1. Choice text"
 */
function formatChoiceMenu(choices) {
  if (!Array.isArray(choices)) return [];
  return choices.map((c, i) => `${i + 1}. ${c.text}${c.alreadyChosen ? ' *' : ''}`);
}

/**
 * Select a choice by 1-based number from a presented list
 * @param {Object[]} choices - from presentChoices result
 * @param {number} number - 1-based selection
 * @returns {{ success: boolean, choice?, errorCode?, reason? }}
 */
function selectChoiceByNumber(choices, number) {
  if (!Array.isArray(choices) || choices.length === 0) {
    return { success: false, reason: 'No choices available', errorCode: CHOICE_RESULTS.INVALID_DATA };
  }
  if (!Number.isInteger(number) || number < 1 || number > choices.length) {
    return { success: false, reason: `Invalid choice number: ${number} (1-${choices.length})`, errorCode: CHOICE_RESULTS.INVALID_CHOICE };
  }
  return { success: true, choice: choices[number - 1] };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  choiceHistory.clear();
  eventListeners.clear();
}

module.exports = {
  // Constants
  CHOICE_RESULTS,
  CHOICE_EVENTS,

  // Events
  on,
  off,

  // Choice presentation
  presentChoices,
  formatChoiceMenu,
  selectChoiceByNumber,

  // Choice tracking
  recordChoice,
  hasChosenBefore,
  getChoicesAtNode,
  getChoiceHistory,
  clearChoiceHistory,

  // Testing
  reset
};
