/**
 * Combat Initiation Service
 * Handles starting combat between players and NPCs
 * Validates combat eligibility and creates combat instances
 */

const db = require('../database');
const roomOccupancyTracker = require('./roomOccupancyTracker');
const playerPositionTracker = require('./playerPositionTracker');

/**
 * Combat states
 */
const COMBAT_STATES = {
  INITIATING: 'initiating',
  ACTIVE: 'active',
  PLAYER_TURN: 'player_turn',
  NPC_TURN: 'npc_turn',
  ENDING: 'ending',
  COMPLETED: 'completed'
};

/**
 * Combat initiation result codes
 */
const INITIATION_RESULTS = {
  SUCCESS: 'success',
  PLAYER_NOT_FOUND: 'player_not_found',
  NPC_NOT_FOUND: 'npc_not_found',
  NPC_NOT_HOSTILE: 'npc_not_hostile',
  NOT_SAME_LOCATION: 'not_same_location',
  ALREADY_IN_COMBAT: 'already_in_combat',
  PLAYER_DEAD: 'player_dead',
  NPC_DEAD: 'npc_dead',
  IN_SAFE_ZONE: 'in_safe_zone',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_NPC: 'invalid_npc'
};

/**
 * Combat participant types
 */
const PARTICIPANT_TYPES = {
  PLAYER: 'player',
  NPC: 'npc'
};

/**
 * In-memory storage for active combats
 * Map of combatId -> combat data
 * @type {Map<string, Object>}
 */
const activeCombats = new Map();

/**
 * Map of characterId -> combatId for quick lookup
 * @type {Map<number, string>}
 */
const characterCombatMap = new Map();

/**
 * Map of npcId -> combatId for quick lookup
 * @type {Map<number, string>}
 */
const npcCombatMap = new Map();

/**
 * Combat ID counter
 * @type {number}
 */
let combatIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Combat events
 */
const COMBAT_EVENTS = {
  COMBAT_INITIATED: 'combat_initiated',
  COMBAT_ENDED: 'combat_ended',
  COMBAT_STATE_CHANGED: 'combat_state_changed'
};

/**
 * Generate a unique combat ID
 * @returns {string} Combat ID
 */
function generateCombatId() {
  combatIdCounter++;
  return `combat_${Date.now()}_${combatIdCounter}`;
}

/**
 * Emit a combat event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[CombatInitiation] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Get character data by ID
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacterById(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return null;
  }

  const character = await db.queryOne(
    `SELECT id, user_id, name, race, class, level, exp, health, mana,
            current_map, x_coord, y_coord
     FROM characters WHERE id = ?`,
    [characterId]
  );

  return character || null;
}

/**
 * Get NPC data by ID
 * @param {number} npcId - NPC ID
 * @returns {Promise<Object|null>} NPC data or null
 */
async function getNpcById(npcId) {
  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return null;
  }

  const npc = await db.queryOne(
    `SELECT n.id, n.location_id, n.name, n.description, n.dialogue_json,
            n.shop_inventory_json, n.is_hostile,
            l.is_safe_zone
     FROM npcs n
     JOIN locations l ON n.location_id = l.id
     WHERE n.id = ?`,
    [npcId]
  );

  if (!npc) {
    return null;
  }

  // Parse JSON fields
  if (typeof npc.dialogue_json === 'string') {
    try {
      npc.dialogue_json = JSON.parse(npc.dialogue_json);
    } catch (e) {
      npc.dialogue_json = null;
    }
  }

  // Extract combat stats from dialogue_json if present
  const dialogueData = npc.dialogue_json || {};
  npc.combatStats = dialogueData.combatStats || dialogueData.stats || {
    health: 50,
    maxHealth: 50,
    attack: 5,
    defense: 2,
    speed: 5
  };

  return npc;
}

/**
 * Get location data by ID
 * @param {number} locationId - Location ID
 * @returns {Promise<Object|null>} Location data or null
 */
async function getLocationById(locationId) {
  if (!locationId || typeof locationId !== 'number' || locationId <= 0) {
    return null;
  }

  const location = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations WHERE id = ?`,
    [locationId]
  );

  return location || null;
}

/**
 * Check if a character is already in combat
 * @param {number} characterId - Character ID
 * @returns {boolean} True if in combat
 */
function isCharacterInCombat(characterId) {
  return characterCombatMap.has(characterId);
}

/**
 * Check if an NPC is already in combat
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if in combat
 */
function isNpcInCombat(npcId) {
  return npcCombatMap.has(npcId);
}

/**
 * Get combat instance for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Combat instance or null
 */
function getCharacterCombat(characterId) {
  const combatId = characterCombatMap.get(characterId);
  return combatId ? activeCombats.get(combatId) : null;
}

/**
 * Get combat instance for an NPC
 * @param {number} npcId - NPC ID
 * @returns {Object|null} Combat instance or null
 */
function getNpcCombat(npcId) {
  const combatId = npcCombatMap.get(npcId);
  return combatId ? activeCombats.get(combatId) : null;
}

/**
 * Get combat instance by ID
 * @param {string} combatId - Combat ID
 * @returns {Object|null} Combat instance or null
 */
function getCombatById(combatId) {
  return activeCombats.get(combatId) || null;
}

/**
 * Validate combat initiation
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Promise<Object>} Validation result
 */
async function validateCombatInitiation(characterId, npcId) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      valid: false,
      result: INITIATION_RESULTS.INVALID_CHARACTER,
      message: 'Invalid character ID'
    };
  }

  // Validate NPC ID
  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return {
      valid: false,
      result: INITIATION_RESULTS.INVALID_NPC,
      message: 'Invalid NPC ID'
    };
  }

  // Check if character is already in combat
  if (isCharacterInCombat(characterId)) {
    return {
      valid: false,
      result: INITIATION_RESULTS.ALREADY_IN_COMBAT,
      message: 'You are already in combat'
    };
  }

  // Check if NPC is already in combat
  if (isNpcInCombat(npcId)) {
    return {
      valid: false,
      result: INITIATION_RESULTS.ALREADY_IN_COMBAT,
      message: 'This enemy is already in combat'
    };
  }

  // Get character data
  const character = await getCharacterById(characterId);
  if (!character) {
    return {
      valid: false,
      result: INITIATION_RESULTS.PLAYER_NOT_FOUND,
      message: 'Character not found'
    };
  }

  // Check if character is dead
  if (character.health <= 0) {
    return {
      valid: false,
      result: INITIATION_RESULTS.PLAYER_DEAD,
      message: 'You cannot fight while dead'
    };
  }

  // Get NPC data
  const npc = await getNpcById(npcId);
  if (!npc) {
    return {
      valid: false,
      result: INITIATION_RESULTS.NPC_NOT_FOUND,
      message: 'Target not found'
    };
  }

  // Check if NPC is hostile (can be attacked)
  if (!npc.is_hostile) {
    return {
      valid: false,
      result: INITIATION_RESULTS.NPC_NOT_HOSTILE,
      message: 'You cannot attack a friendly NPC'
    };
  }

  // Check if NPC is dead (health <= 0 in combat stats)
  if (npc.combatStats && npc.combatStats.health <= 0) {
    return {
      valid: false,
      result: INITIATION_RESULTS.NPC_DEAD,
      message: 'This enemy is already defeated'
    };
  }

  // Check if player and NPC are in the same location
  const playerPosition = playerPositionTracker.getPosition(characterId);
  const playerLocationId = playerPosition?.locationId;

  // If no position tracked, try to get from character's current map/coords
  let actualLocationId = playerLocationId;
  if (!actualLocationId && character.current_map) {
    const location = await db.queryOne(
      `SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?`,
      [character.current_map, character.x_coord, character.y_coord]
    );
    actualLocationId = location?.id;
  }

  if (actualLocationId !== npc.location_id) {
    return {
      valid: false,
      result: INITIATION_RESULTS.NOT_SAME_LOCATION,
      message: 'Target is not in your location'
    };
  }

  // Check if location is a safe zone
  if (npc.is_safe_zone) {
    return {
      valid: false,
      result: INITIATION_RESULTS.IN_SAFE_ZONE,
      message: 'Combat is not allowed in safe zones'
    };
  }

  return {
    valid: true,
    result: INITIATION_RESULTS.SUCCESS,
    character,
    npc,
    locationId: actualLocationId
  };
}

/**
 * Initiate combat between a player and an NPC
 * @param {number} characterId - Character ID initiating combat
 * @param {number} npcId - Target NPC ID
 * @param {Object} options - Combat options
 * @returns {Promise<Object>} Combat initiation result
 */
async function initiateCombat(characterId, npcId, options = {}) {
  // Validate combat initiation
  const validation = await validateCombatInitiation(characterId, npcId);

  if (!validation.valid) {
    return {
      success: false,
      error: validation.message,
      errorCode: validation.result
    };
  }

  const { character, npc, locationId } = validation;

  // Generate combat ID
  const combatId = generateCombatId();

  // Create combat instance
  const combat = {
    id: combatId,
    state: COMBAT_STATES.ACTIVE,
    locationId,
    startedAt: Date.now(),
    turn: 1,
    currentTurn: PARTICIPANT_TYPES.PLAYER, // Player always goes first when initiating

    // Player participant
    player: {
      characterId: character.id,
      characterName: character.name,
      type: PARTICIPANT_TYPES.PLAYER,
      level: character.level,
      currentHealth: character.health,
      maxHealth: character.health, // Will be updated from stats
      currentMana: character.mana,
      maxMana: character.mana,
      stats: {
        attack: 10, // Base attack, will be modified by equipment/class
        defense: 5, // Base defense
        speed: 5 // Base speed
      }
    },

    // NPC participant
    npc: {
      npcId: npc.id,
      npcName: npc.name,
      type: PARTICIPANT_TYPES.NPC,
      currentHealth: npc.combatStats.health,
      maxHealth: npc.combatStats.maxHealth || npc.combatStats.health,
      stats: {
        attack: npc.combatStats.attack || 5,
        defense: npc.combatStats.defense || 2,
        speed: npc.combatStats.speed || 5
      }
    },

    // Combat log
    log: [{
      turn: 0,
      action: 'combat_start',
      message: `Combat begins between ${character.name} and ${npc.name}!`,
      timestamp: Date.now()
    }],

    // Options
    options: {
      allowFlee: options.allowFlee !== false,
      ...options
    }
  };

  // Store combat in maps
  activeCombats.set(combatId, combat);
  characterCombatMap.set(characterId, combatId);
  npcCombatMap.set(npcId, combatId);

  // Emit combat initiated event
  emitEvent(COMBAT_EVENTS.COMBAT_INITIATED, {
    combatId,
    characterId,
    npcId,
    locationId,
    combat
  });

  return {
    success: true,
    combatId,
    combat: {
      id: combatId,
      state: combat.state,
      turn: combat.turn,
      currentTurn: combat.currentTurn,
      player: {
        characterId: combat.player.characterId,
        characterName: combat.player.characterName,
        currentHealth: combat.player.currentHealth,
        maxHealth: combat.player.maxHealth
      },
      npc: {
        npcId: combat.npc.npcId,
        npcName: combat.npc.npcName,
        currentHealth: combat.npc.currentHealth,
        maxHealth: combat.npc.maxHealth
      }
    },
    message: `Combat initiated! You attack ${npc.name}!`
  };
}

/**
 * End a combat instance
 * @param {string} combatId - Combat ID
 * @param {string} reason - Reason for ending combat
 * @param {Object} result - Combat result data
 * @returns {Object} End result
 */
function endCombat(combatId, reason = 'completed', result = {}) {
  const combat = activeCombats.get(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: 'COMBAT_NOT_FOUND'
    };
  }

  // Update combat state
  combat.state = COMBAT_STATES.COMPLETED;
  combat.endedAt = Date.now();
  combat.endReason = reason;
  combat.result = result;

  // Add to log
  combat.log.push({
    turn: combat.turn,
    action: 'combat_end',
    reason,
    message: result.message || `Combat ended: ${reason}`,
    timestamp: Date.now()
  });

  // Remove from tracking maps
  characterCombatMap.delete(combat.player.characterId);
  npcCombatMap.delete(combat.npc.npcId);
  activeCombats.delete(combatId);

  // Emit combat ended event
  emitEvent(COMBAT_EVENTS.COMBAT_ENDED, {
    combatId,
    characterId: combat.player.characterId,
    npcId: combat.npc.npcId,
    reason,
    result,
    duration: combat.endedAt - combat.startedAt
  });

  return {
    success: true,
    combatId,
    reason,
    result,
    duration: combat.endedAt - combat.startedAt
  };
}

/**
 * Get all active combats
 * @returns {Array<Object>} Array of active combat summaries
 */
function getActiveCombats() {
  const combats = [];
  for (const [combatId, combat] of activeCombats) {
    combats.push({
      id: combatId,
      state: combat.state,
      locationId: combat.locationId,
      player: {
        characterId: combat.player.characterId,
        characterName: combat.player.characterName
      },
      npc: {
        npcId: combat.npc.npcId,
        npcName: combat.npc.npcName
      },
      startedAt: combat.startedAt,
      turn: combat.turn
    });
  }
  return combats;
}

/**
 * Get combat count
 * @returns {number} Number of active combats
 */
function getActiveCombatCount() {
  return activeCombats.size;
}

/**
 * Get combats at a specific location
 * @param {number} locationId - Location ID
 * @returns {Array<Object>} Combats at location
 */
function getCombatsAtLocation(locationId) {
  const combats = [];
  for (const [combatId, combat] of activeCombats) {
    if (combat.locationId === locationId) {
      combats.push({
        id: combatId,
        state: combat.state,
        player: {
          characterId: combat.player.characterId,
          characterName: combat.player.characterName
        },
        npc: {
          npcId: combat.npc.npcId,
          npcName: combat.npc.npcName
        },
        turn: combat.turn
      });
    }
  }
  return combats;
}

/**
 * Get stats summary
 * @returns {Object} Stats summary
 */
function getStats() {
  return {
    activeCombats: activeCombats.size,
    playersInCombat: characterCombatMap.size,
    npcsInCombat: npcCombatMap.size
  };
}

/**
 * Reset all combat state (for testing)
 */
function reset() {
  activeCombats.clear();
  characterCombatMap.clear();
  npcCombatMap.clear();
  eventListeners.clear();
  combatIdCounter = 0;
}

/**
 * Register a mock combat for testing
 * @param {Object} combat - Combat object to register
 */
function _registerTestCombat(combat) {
  if (!combat || !combat.id) {
    throw new Error('Combat must have an id');
  }
  activeCombats.set(combat.id, combat);
  if (combat.player && combat.player.characterId) {
    characterCombatMap.set(combat.player.characterId, combat.id);
  }
  if (combat.npc && combat.npc.npcId) {
    npcCombatMap.set(combat.npc.npcId, combat.id);
  }
}

/**
 * Format combat status for display
 * @param {string} combatId - Combat ID
 * @returns {string} Formatted status
 */
function formatCombatStatus(combatId) {
  const combat = activeCombats.get(combatId);
  if (!combat) {
    return 'No active combat.';
  }

  const player = combat.player;
  const npc = combat.npc;
  const lines = [
    `=== COMBAT ===`,
    `Turn ${combat.turn} - ${combat.currentTurn === PARTICIPANT_TYPES.PLAYER ? 'Your turn' : `${npc.npcName}'s turn`}`,
    ``,
    `${player.characterName}: ${player.currentHealth}/${player.maxHealth} HP`,
    `${npc.npcName}: ${npc.currentHealth}/${npc.maxHealth} HP`,
    ``,
    `Actions: attack, defend, flee, use <item>`
  ];

  return lines.join('\n');
}

/**
 * Format combat initiation message for broadcast
 * @param {Object} combat - Combat instance
 * @returns {string} Formatted message
 */
function formatCombatInitiationMessage(combat) {
  return `${combat.player.characterName} engages ${combat.npc.npcName} in combat!`;
}

module.exports = {
  // Constants
  COMBAT_STATES,
  INITIATION_RESULTS,
  PARTICIPANT_TYPES,
  COMBAT_EVENTS,

  // Core functions
  initiateCombat,
  endCombat,
  validateCombatInitiation,

  // Query functions
  getCharacterById,
  getNpcById,
  getLocationById,

  // Combat lookup
  isCharacterInCombat,
  isNpcInCombat,
  getCharacterCombat,
  getNpcCombat,
  getCombatById,
  getActiveCombats,
  getActiveCombatCount,
  getCombatsAtLocation,

  // Events
  on,
  off,

  // Utilities
  getStats,
  reset,
  formatCombatStatus,
  formatCombatInitiationMessage,
  generateCombatId,

  // Testing utilities
  _registerTestCombat
};
