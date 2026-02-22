/**
 * NPC Dialogue Service
 * Manages NPC dialogue trees: nodes with text, choices, and conditions
 * Provides tree traversal and active conversation tracking
 */

/**
 * Dialogue result codes
 */
const DIALOGUE_RESULTS = {
  SUCCESS: 'success',
  DIALOGUE_NOT_FOUND: 'dialogue_not_found',
  NODE_NOT_FOUND: 'node_not_found',
  INVALID_DATA: 'invalid_data',
  INVALID_CHOICE: 'invalid_choice',
  NO_ACTIVE_CONVERSATION: 'no_active_conversation'
};

/**
 * Dialogue events
 */
const DIALOGUE_EVENTS = {
  DIALOGUE_STARTED: 'dialogue_started',
  DIALOGUE_ADVANCED: 'dialogue_advanced',
  DIALOGUE_ENDED: 'dialogue_ended',
  CHOICE_MADE: 'choice_made'
};

/**
 * Dialogue registry: dialogueId -> dialogueTree
 * A dialogue tree = { id, npcId, nodes: Map<nodeId, node>, rootNodeId }
 * A node = { id, text, choices: [{id, text, nextNodeId}], isEnd }
 * @type {Map<string, Object>}
 */
let dialogues = new Map();

/**
 * Active conversations: conversationKey (characterId:npcInstanceId) -> { dialogueId, currentNodeId }
 * @type {Map<string, Object>}
 */
let activeConversations = new Map();

/**
 * Dialogue ID counter
 */
let dialogueIdCounter = 0;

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

function generateDialogueId() {
  dialogueIdCounter++;
  return `dialogue_${dialogueIdCounter}`;
}

function conversationKey(characterId, npcInstanceId) {
  return `${characterId}:${npcInstanceId}`;
}

function serializeDialogue(d) {
  const nodes = {};
  for (const [nodeId, node] of d.nodes.entries()) {
    nodes[nodeId] = {
      id: node.id,
      text: node.text,
      choices: node.choices.map(c => ({ ...c })),
      isEnd: node.isEnd
    };
  }
  return { id: d.id, npcId: d.npcId, rootNodeId: d.rootNodeId, nodes };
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
 * Register a dialogue tree for an NPC
 * @param {Object} data
 * @param {number} data.npcId - NPC this dialogue belongs to
 * @param {Object[]} data.nodes - array of node definitions
 * @param {string} data.nodes[].id - unique within this dialogue
 * @param {string} data.nodes[].text - what the NPC says
 * @param {Object[]} [data.nodes[].choices] - player choices
 * @param {string} data.nodes[].choices[].id - unique choice id within node
 * @param {string} data.nodes[].choices[].text - choice display text
 * @param {string|null} data.nodes[].choices[].nextNodeId - null = end conversation
 * @param {boolean} [data.nodes[].isEnd=false] - marks end nodes
 * @param {string} data.rootNodeId - starting node id
 * @returns {{ success: boolean, dialogue?, errorCode?, reason? }}
 */
function registerDialogue(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Dialogue data is required', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }
  if (!Number.isInteger(data.npcId) || data.npcId <= 0) {
    return { success: false, reason: 'npcId must be a positive integer', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }
  if (!Array.isArray(data.nodes) || data.nodes.length === 0) {
    return { success: false, reason: 'nodes must be a non-empty array', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }
  if (!data.rootNodeId || typeof data.rootNodeId !== 'string') {
    return { success: false, reason: 'rootNodeId is required', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }

  // Build node map
  const nodeMap = new Map();
  for (const node of data.nodes) {
    if (!node.id || typeof node.id !== 'string') {
      return { success: false, reason: 'Each node must have a string id', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
    }
    if (typeof node.text !== 'string') {
      return { success: false, reason: `Node "${node.id}" must have a text string`, errorCode: DIALOGUE_RESULTS.INVALID_DATA };
    }
    const choices = Array.isArray(node.choices) ? node.choices : [];
    // Validate choices
    for (const choice of choices) {
      if (!choice.id || typeof choice.id !== 'string') {
        return { success: false, reason: `Choice in node "${node.id}" must have a string id`, errorCode: DIALOGUE_RESULTS.INVALID_DATA };
      }
      if (typeof choice.text !== 'string') {
        return { success: false, reason: `Choice "${choice.id}" must have a text string`, errorCode: DIALOGUE_RESULTS.INVALID_DATA };
      }
    }
    nodeMap.set(node.id, {
      id: node.id,
      text: node.text,
      choices,
      isEnd: node.isEnd === true || choices.length === 0
    });
  }

  // Validate root exists
  if (!nodeMap.has(data.rootNodeId)) {
    return { success: false, reason: `rootNodeId "${data.rootNodeId}" not found in nodes`, errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }

  // Validate all nextNodeId references exist
  for (const [, node] of nodeMap.entries()) {
    for (const choice of node.choices) {
      if (choice.nextNodeId !== null && choice.nextNodeId !== undefined && !nodeMap.has(choice.nextNodeId)) {
        return {
          success: false,
          reason: `Choice "${choice.id}" references unknown node "${choice.nextNodeId}"`,
          errorCode: DIALOGUE_RESULTS.INVALID_DATA
        };
      }
    }
  }

  const id = generateDialogueId();
  const dialogue = { id, npcId: data.npcId, rootNodeId: data.rootNodeId, nodes: nodeMap };
  dialogues.set(id, dialogue);

  return { success: true, dialogue: serializeDialogue(dialogue) };
}

/**
 * Get a dialogue by ID
 * @param {string} dialogueId
 * @returns {{ success: boolean, dialogue?, errorCode?, reason? }}
 */
function getDialogue(dialogueId) {
  const d = dialogues.get(dialogueId);
  if (!d) {
    return { success: false, reason: `Dialogue "${dialogueId}" not found`, errorCode: DIALOGUE_RESULTS.DIALOGUE_NOT_FOUND };
  }
  return { success: true, dialogue: serializeDialogue(d) };
}

/**
 * Get all dialogues for an NPC
 * @param {number} npcId
 * @returns {{ success: boolean, dialogues? }}
 */
function getDialoguesForNpc(npcId) {
  if (!Number.isInteger(npcId) || npcId <= 0) {
    return { success: false, reason: 'npcId must be a positive integer', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }
  const result = [...dialogues.values()]
    .filter(d => d.npcId === npcId)
    .map(d => serializeDialogue(d));
  return { success: true, dialogues: result };
}

/**
 * Start a conversation between a character and an NPC
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} dialogueId
 * @returns {{ success: boolean, node?, conversation?, errorCode?, reason? }}
 */
function startConversation(characterId, npcInstanceId, dialogueId) {
  if (!Number.isInteger(characterId) || characterId <= 0) {
    return { success: false, reason: 'Invalid characterId', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }

  const dialogue = dialogues.get(dialogueId);
  if (!dialogue) {
    return { success: false, reason: `Dialogue "${dialogueId}" not found`, errorCode: DIALOGUE_RESULTS.DIALOGUE_NOT_FOUND };
  }

  const key = conversationKey(characterId, npcInstanceId);
  const conversation = { characterId, npcInstanceId, dialogueId, currentNodeId: dialogue.rootNodeId };
  activeConversations.set(key, conversation);

  const node = dialogue.nodes.get(dialogue.rootNodeId);
  emitEvent(DIALOGUE_EVENTS.DIALOGUE_STARTED, { characterId, npcInstanceId, dialogueId, node: { ...node, choices: [...node.choices] } });

  return {
    success: true,
    node: { id: node.id, text: node.text, choices: node.choices.map(c => ({ ...c })), isEnd: node.isEnd },
    conversation: { ...conversation }
  };
}

/**
 * Make a dialogue choice, advancing the conversation
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} choiceId
 * @returns {{ success: boolean, node?, ended?, errorCode?, reason? }}
 */
function makeChoice(characterId, npcInstanceId, choiceId) {
  if (!Number.isInteger(characterId) || characterId <= 0) {
    return { success: false, reason: 'Invalid characterId', errorCode: DIALOGUE_RESULTS.INVALID_DATA };
  }

  const key = conversationKey(characterId, npcInstanceId);
  const conversation = activeConversations.get(key);
  if (!conversation) {
    return { success: false, reason: 'No active conversation', errorCode: DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION };
  }

  const dialogue = dialogues.get(conversation.dialogueId);
  const currentNode = dialogue.nodes.get(conversation.currentNodeId);
  const choice = currentNode.choices.find(c => c.id === choiceId);

  if (!choice) {
    return { success: false, reason: `Invalid choice "${choiceId}"`, errorCode: DIALOGUE_RESULTS.INVALID_CHOICE };
  }

  emitEvent(DIALOGUE_EVENTS.CHOICE_MADE, { characterId, npcInstanceId, choiceId, choice: { ...choice } });

  // null nextNodeId or isEnd = conversation over
  if (choice.nextNodeId === null || choice.nextNodeId === undefined) {
    activeConversations.delete(key);
    emitEvent(DIALOGUE_EVENTS.DIALOGUE_ENDED, { characterId, npcInstanceId, dialogueId: conversation.dialogueId });
    return { success: true, ended: true, node: null };
  }

  const nextNode = dialogue.nodes.get(choice.nextNodeId);
  conversation.currentNodeId = choice.nextNodeId;

  emitEvent(DIALOGUE_EVENTS.DIALOGUE_ADVANCED, {
    characterId, npcInstanceId,
    node: { id: nextNode.id, text: nextNode.text, choices: [...nextNode.choices], isEnd: nextNode.isEnd }
  });

  // Auto-end if the next node is an end node with no choices
  if (nextNode.isEnd) {
    activeConversations.delete(key);
    emitEvent(DIALOGUE_EVENTS.DIALOGUE_ENDED, { characterId, npcInstanceId, dialogueId: conversation.dialogueId });
    return {
      success: true,
      ended: true,
      node: { id: nextNode.id, text: nextNode.text, choices: [], isEnd: true }
    };
  }

  return {
    success: true,
    ended: false,
    node: { id: nextNode.id, text: nextNode.text, choices: nextNode.choices.map(c => ({ ...c })), isEnd: nextNode.isEnd }
  };
}

/**
 * Get current conversation state
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @returns {{ success: boolean, conversation?, node?, errorCode?, reason? }}
 */
function getConversation(characterId, npcInstanceId) {
  const key = conversationKey(characterId, npcInstanceId);
  const conversation = activeConversations.get(key);
  if (!conversation) {
    return { success: false, reason: 'No active conversation', errorCode: DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION };
  }

  const dialogue = dialogues.get(conversation.dialogueId);
  const node = dialogue.nodes.get(conversation.currentNodeId);
  return {
    success: true,
    conversation: { ...conversation },
    node: { id: node.id, text: node.text, choices: node.choices.map(c => ({ ...c })), isEnd: node.isEnd }
  };
}

/**
 * End a conversation (character walks away)
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function endConversation(characterId, npcInstanceId) {
  const key = conversationKey(characterId, npcInstanceId);
  if (!activeConversations.has(key)) {
    return { success: false, reason: 'No active conversation', errorCode: DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION };
  }
  const conversation = activeConversations.get(key);
  activeConversations.delete(key);
  emitEvent(DIALOGUE_EVENTS.DIALOGUE_ENDED, { characterId, npcInstanceId, dialogueId: conversation.dialogueId });
  return { success: true };
}

/**
 * Check if a character has an active conversation
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @returns {boolean}
 */
function hasActiveConversation(characterId, npcInstanceId) {
  return activeConversations.has(conversationKey(characterId, npcInstanceId));
}

/**
 * Get all registered dialogues
 * @returns {{ dialogues: Object[], total: number }}
 */
function getAllDialogues() {
  const result = [...dialogues.values()].map(d => serializeDialogue(d));
  return { dialogues: result, total: result.length };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  dialogues.clear();
  activeConversations.clear();
  eventListeners.clear();
  dialogueIdCounter = 0;
}

module.exports = {
  // Constants
  DIALOGUE_RESULTS,
  DIALOGUE_EVENTS,

  // Events
  on,
  off,

  // Dialogue management
  registerDialogue,
  getDialogue,
  getDialoguesForNpc,
  getAllDialogues,

  // Conversation management
  startConversation,
  makeChoice,
  getConversation,
  endConversation,
  hasActiveConversation,

  // Testing
  reset
};
