/**
 * NPC Interaction Service
 * Handles talk, trade, and attack interactions between characters and NPCs
 * Orchestrates npcSpawningService, npcDialogueService, and npcBehaviorService
 */

const npcSpawningService = require('./npcSpawningService');
const npcDialogueService = require('./npcDialogueService');
const npcBehaviorService = require('./npcBehaviorService');

/**
 * Interaction result codes
 */
const INTERACTION_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  NPC_NOT_FOUND: 'npc_not_found',
  NPC_NOT_IN_LOCATION: 'npc_not_in_location',
  NPC_DEAD: 'npc_dead',
  NPC_HOSTILE: 'npc_hostile',
  NPC_NOT_HOSTILE: 'npc_not_hostile',
  NO_DIALOGUE: 'no_dialogue',
  ALREADY_IN_COMBAT: 'already_in_combat',
  INVALID_DATA: 'invalid_data'
};

/**
 * Interaction events
 */
const INTERACTION_EVENTS = {
  TALK_STARTED: 'talk_started',
  TRADE_INITIATED: 'trade_initiated',
  ATTACK_INITIATED: 'attack_initiated',
  NPC_ATTACKED: 'npc_attacked'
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

function validateLocation(locationId) {
  return typeof locationId === 'string' && locationId.trim().length > 0;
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
 * Talk to an NPC — starts dialogue if available
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} characterLocationId - where the character currently is
 * @returns {{ success: boolean, node?, dialogueId?, errorCode?, reason? }}
 */
function talkToNpc(characterId, npcInstanceId, characterLocationId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: INTERACTION_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }
  if (!validateLocation(characterLocationId)) {
    return { success: false, reason: 'characterLocationId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  // Verify NPC instance exists
  const instResult = npcSpawningService.getNpcInstance(npcInstanceId);
  if (!instResult.success) {
    return { success: false, reason: 'NPC not found', errorCode: INTERACTION_RESULTS.NPC_NOT_FOUND };
  }

  const instance = instResult.instance;

  // Check NPC is alive
  if (!instance.isAlive) {
    return { success: false, reason: 'NPC is dead', errorCode: INTERACTION_RESULTS.NPC_DEAD };
  }

  // Check NPC is in same location
  if (instance.locationId !== characterLocationId.trim()) {
    return { success: false, reason: 'NPC is not in your location', errorCode: INTERACTION_RESULTS.NPC_NOT_IN_LOCATION };
  }

  // Check NPC is not hostile — hostile NPCs attack, not talk
  if (instance.isHostile) {
    return { success: false, reason: 'This NPC is hostile and will not speak to you', errorCode: INTERACTION_RESULTS.NPC_HOSTILE };
  }

  // Find a dialogue for this NPC definition
  const dialoguesResult = npcDialogueService.getDialoguesForNpc(instance.npcId);
  if (!dialoguesResult.success || dialoguesResult.dialogues.length === 0) {
    return { success: false, reason: 'This NPC has nothing to say', errorCode: INTERACTION_RESULTS.NO_DIALOGUE };
  }

  // Use the first registered dialogue
  const dialogue = dialoguesResult.dialogues[0];
  const convoResult = npcDialogueService.startConversation(characterId, npcInstanceId, dialogue.id);
  if (!convoResult.success) {
    return { success: false, reason: convoResult.reason, errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  emitEvent(INTERACTION_EVENTS.TALK_STARTED, { characterId, npcInstanceId, npcId: instance.npcId, dialogueId: dialogue.id });

  return {
    success: true,
    dialogueId: dialogue.id,
    npcName: instance.name,
    node: convoResult.node
  };
}

/**
 * Initiate trading with an NPC merchant
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} characterLocationId
 * @returns {{ success: boolean, npcId?, npcName?, errorCode?, reason? }}
 */
function tradeWithNpc(characterId, npcInstanceId, characterLocationId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: INTERACTION_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }
  if (!validateLocation(characterLocationId)) {
    return { success: false, reason: 'characterLocationId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  const instResult = npcSpawningService.getNpcInstance(npcInstanceId);
  if (!instResult.success) {
    return { success: false, reason: 'NPC not found', errorCode: INTERACTION_RESULTS.NPC_NOT_FOUND };
  }

  const instance = instResult.instance;

  if (!instance.isAlive) {
    return { success: false, reason: 'NPC is dead', errorCode: INTERACTION_RESULTS.NPC_DEAD };
  }

  if (instance.locationId !== characterLocationId.trim()) {
    return { success: false, reason: 'NPC is not in your location', errorCode: INTERACTION_RESULTS.NPC_NOT_IN_LOCATION };
  }

  if (instance.isHostile) {
    return { success: false, reason: 'Cannot trade with a hostile NPC', errorCode: INTERACTION_RESULTS.NPC_HOSTILE };
  }

  if (instance.type !== npcSpawningService.NPC_TYPES.MERCHANT) {
    return { success: false, reason: 'This NPC does not trade', errorCode: INTERACTION_RESULTS.NPC_NOT_HOSTILE };
  }

  emitEvent(INTERACTION_EVENTS.TRADE_INITIATED, { characterId, npcInstanceId, npcId: instance.npcId });

  return {
    success: true,
    npcId: instance.npcId,
    npcName: instance.name,
    npcInstanceId
  };
}

/**
 * Attack an NPC
 * @param {number} characterId
 * @param {string} npcInstanceId
 * @param {string} characterLocationId
 * @returns {{ success: boolean, npcInstanceId?, npcName?, errorCode?, reason? }}
 */
function attackNpc(characterId, npcInstanceId, characterLocationId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: INTERACTION_RESULTS.INVALID_CHARACTER };
  }
  if (!npcInstanceId || typeof npcInstanceId !== 'string') {
    return { success: false, reason: 'npcInstanceId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }
  if (!validateLocation(characterLocationId)) {
    return { success: false, reason: 'characterLocationId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  const instResult = npcSpawningService.getNpcInstance(npcInstanceId);
  if (!instResult.success) {
    return { success: false, reason: 'NPC not found', errorCode: INTERACTION_RESULTS.NPC_NOT_FOUND };
  }

  const instance = instResult.instance;

  if (!instance.isAlive) {
    return { success: false, reason: 'NPC is already dead', errorCode: INTERACTION_RESULTS.NPC_DEAD };
  }

  if (instance.locationId !== characterLocationId.trim()) {
    return { success: false, reason: 'NPC is not in your location', errorCode: INTERACTION_RESULTS.NPC_NOT_IN_LOCATION };
  }

  // Transition NPC to combat state targeting the character
  const behaviorResult = npcBehaviorService.enterCombat(npcInstanceId, characterId);
  // If NPC is already in combat that's fine — it might already be fighting

  emitEvent(INTERACTION_EVENTS.ATTACK_INITIATED, {
    characterId,
    npcInstanceId,
    npcId: instance.npcId,
    npcName: instance.name
  });

  emitEvent(INTERACTION_EVENTS.NPC_ATTACKED, {
    characterId,
    npcInstanceId,
    npcId: instance.npcId
  });

  return {
    success: true,
    npcInstanceId,
    npcName: instance.name,
    npcId: instance.npcId,
    npcLevel: instance.level,
    npcHealth: instance.health,
    npcMaxHealth: instance.maxHealth,
    enteredCombat: behaviorResult.success
  };
}

/**
 * Get all NPCs the character can interact with at their current location
 * @param {number} characterId
 * @param {string} locationId
 * @returns {{ success: boolean, npcs?, errorCode?, reason? }}
 */
function getNpcsAvailableForInteraction(characterId, locationId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: INTERACTION_RESULTS.INVALID_CHARACTER };
  }
  if (!validateLocation(locationId)) {
    return { success: false, reason: 'locationId is required', errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  const atLocResult = npcSpawningService.getNpcsAtLocation(locationId);
  if (!atLocResult.success) {
    return { success: false, reason: atLocResult.reason, errorCode: INTERACTION_RESULTS.INVALID_DATA };
  }

  const npcs = atLocResult.instances
    .filter(inst => inst.isAlive)
    .map(inst => ({
      instanceId: inst.instanceId,
      npcId: inst.npcId,
      name: inst.name,
      type: inst.type,
      isHostile: inst.isHostile,
      level: inst.level,
      canTalk: !inst.isHostile,
      canTrade: !inst.isHostile && inst.type === npcSpawningService.NPC_TYPES.MERCHANT,
      canAttack: true
    }));

  return { success: true, npcs };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  eventListeners.clear();
  // Note: spawning/dialogue/behavior services are reset separately in tests
}

module.exports = {
  // Constants
  INTERACTION_RESULTS,
  INTERACTION_EVENTS,

  // Events
  on,
  off,

  // Interactions
  talkToNpc,
  tradeWithNpc,
  attackNpc,
  getNpcsAvailableForInteraction,

  // Testing
  reset
};
