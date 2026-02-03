/**
 * Death Handler Service
 * Handles player death, inventory preservation, and combat cleanup
 * Prepares player for respawn at designated locations
 */

const db = require('../database');
const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');
const playerSessionManager = require('./playerSessionManager');
const playerPositionTracker = require('./playerPositionTracker');
const roomOccupancyTracker = require('./roomOccupancyTracker');

/**
 * Death result codes
 */
const DEATH_RESULT_CODES = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  CHARACTER_NOT_DEAD: 'character_not_dead',
  ALREADY_DEAD: 'already_dead',
  COMBAT_CLEANUP_FAILED: 'combat_cleanup_failed',
  DATABASE_ERROR: 'database_error',
  INVALID_CHARACTER_ID: 'invalid_character_id'
};

/**
 * Death causes
 */
const DEATH_CAUSES = {
  COMBAT: 'combat',
  FALL: 'fall',
  ENVIRONMENTAL: 'environmental',
  POISON: 'poison',
  ADMIN: 'admin',
  UNKNOWN: 'unknown'
};

/**
 * Death event types for listeners
 */
const DEATH_EVENTS = {
  PLAYER_DIED: 'player_died',
  DEATH_PROCESSED: 'death_processed',
  INVENTORY_SAVED: 'inventory_saved',
  COMBAT_CLEANED: 'combat_cleaned'
};

/**
 * In-memory storage for dead characters awaiting respawn
 * Map of characterId -> death data
 * @type {Map<number, Object>}
 */
const deadCharacters = new Map();

/**
 * Death event listeners
 * @type {Map<string, Array<Function>>}
 */
const deathEventListeners = new Map();

/**
 * Emit a death event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitDeathEvent(event, data) {
  const listeners = deathEventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[DeathHandler] Event listener error:`, error);
    }
  }
}

/**
 * Register a death event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function onDeathEvent(event, callback) {
  if (!deathEventListeners.has(event)) {
    deathEventListeners.set(event, []);
  }
  deathEventListeners.get(event).push(callback);
}

/**
 * Remove a death event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function offDeathEvent(event, callback) {
  const listeners = deathEventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Check if a character is dead (awaiting respawn)
 * @param {number} characterId - Character ID
 * @returns {boolean} True if character is dead
 */
function isCharacterDead(characterId) {
  return deadCharacters.has(characterId);
}

/**
 * Get death data for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Death data or null
 */
function getDeathData(characterId) {
  return deadCharacters.get(characterId) || null;
}

/**
 * Remove character from combat if in combat
 * @param {number} characterId - Character ID
 * @returns {Object} Result of combat cleanup
 */
function removeFromCombat(characterId) {
  const combat = combatInitiationService.getCharacterCombat(characterId);

  if (!combat) {
    return {
      wasInCombat: false,
      message: 'Character was not in combat'
    };
  }

  // End the combat with player defeated reason
  const endResult = combatStateManager.endCombatWithReason(
    combat.id,
    combatStateManager.END_REASONS.PLAYER_DEFEATED,
    {
      message: `${combat.player.characterName} has been defeated`,
      victor: 'npc',
      victorName: combat.npc.npcName
    }
  );

  return {
    wasInCombat: true,
    combatId: combat.id,
    npcId: combat.npc.npcId,
    npcName: combat.npc.npcName,
    endResult
  };
}

/**
 * Save inventory state for the dead character
 * Creates a snapshot of current inventory for potential item recovery
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result with inventory snapshot
 */
async function saveInventoryState(characterId) {
  try {
    // Get current inventory
    const inventoryItems = await db.query(
      `SELECT inv.id, inv.item_id, inv.quantity, inv.equipped, inv.slot_position,
              i.name, i.type, i.value_copper
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.character_id = ?`,
      [characterId]
    );

    // Create inventory snapshot
    const snapshot = {
      characterId,
      snapshotTime: Date.now(),
      itemCount: inventoryItems.length,
      totalQuantity: inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
      items: inventoryItems.map(item => ({
        inventoryId: item.id,
        itemId: item.item_id,
        name: item.name,
        type: item.type,
        quantity: item.quantity,
        equipped: Boolean(item.equipped),
        slotPosition: item.slot_position,
        valueCopperEach: item.value_copper
      })),
      equippedItems: inventoryItems.filter(item => item.equipped).map(item => ({
        inventoryId: item.id,
        itemId: item.item_id,
        name: item.name,
        type: item.type
      }))
    };

    return {
      success: true,
      snapshot
    };
  } catch (error) {
    console.error('[DeathHandler] Failed to save inventory state:', error);
    return {
      success: false,
      error: 'Failed to save inventory state',
      errorCode: DEATH_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get character data from database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacter(characterId) {
  return await db.queryOne(
    `SELECT id, user_id, name, race, class, level, exp, health, mana,
            current_map, x_coord, y_coord
     FROM characters WHERE id = ?`,
    [characterId]
  );
}

/**
 * Update character health to 0 in database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Update result
 */
async function setCharacterDead(characterId) {
  try {
    await db.query(
      `UPDATE characters SET health = 0 WHERE id = ?`,
      [characterId]
    );
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Handle player death
 * Main entry point for processing player death
 * @param {number} characterId - Character ID of the dead player
 * @param {Object} options - Death options
 * @param {string} options.cause - Cause of death (combat, fall, etc.)
 * @param {string} options.killerName - Name of the killer (if applicable)
 * @param {number} options.killerId - ID of the killer NPC/player (if applicable)
 * @param {number} options.locationId - Location where death occurred
 * @returns {Promise<Object>} Death handling result
 */
async function handleDeath(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: DEATH_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Check if already dead (awaiting respawn)
  if (isCharacterDead(characterId)) {
    return {
      success: false,
      error: 'Character is already dead and awaiting respawn',
      errorCode: DEATH_RESULT_CODES.ALREADY_DEAD
    };
  }

  // Get character data
  const character = await getCharacter(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: DEATH_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  const cause = options.cause || DEATH_CAUSES.UNKNOWN;
  const deathTime = Date.now();

  // Step 1: Remove from combat if in combat
  const combatCleanup = removeFromCombat(characterId);

  emitDeathEvent(DEATH_EVENTS.COMBAT_CLEANED, {
    characterId,
    combatCleanup
  });

  // Step 2: Save inventory state (snapshot for potential recovery)
  const inventoryResult = await saveInventoryState(characterId);

  if (inventoryResult.success) {
    emitDeathEvent(DEATH_EVENTS.INVENTORY_SAVED, {
      characterId,
      snapshot: inventoryResult.snapshot
    });
  }

  // Step 3: Update character health to 0 in database
  const updateResult = await setCharacterDead(characterId);
  if (!updateResult.success) {
    return {
      success: false,
      error: 'Failed to update character state',
      errorCode: DEATH_RESULT_CODES.DATABASE_ERROR,
      details: updateResult.error
    };
  }

  // Step 4: Get location information
  let deathLocation = null;
  const locationId = options.locationId ||
    playerPositionTracker.getPosition(characterId)?.locationId;

  if (locationId) {
    const location = await db.queryOne(
      `SELECT id, title, map_id, x_coord, y_coord
       FROM locations WHERE id = ?`,
      [locationId]
    );
    if (location) {
      deathLocation = {
        locationId: location.id,
        title: location.title,
        mapId: location.map_id,
        x: location.x_coord,
        y: location.y_coord
      };
    }
  }

  // Step 5: Create death record
  const deathData = {
    characterId,
    characterName: character.name,
    level: character.level,
    cause,
    killerName: options.killerName || null,
    killerId: options.killerId || null,
    deathTime,
    deathLocation,
    inventorySnapshot: inventoryResult.success ? inventoryResult.snapshot : null,
    combatCleanup,
    awaitingRespawn: true
  };

  // Store in dead characters map
  deadCharacters.set(characterId, deathData);

  // Emit death events
  emitDeathEvent(DEATH_EVENTS.PLAYER_DIED, {
    characterId,
    characterName: character.name,
    cause,
    killerName: options.killerName,
    deathLocation
  });

  emitDeathEvent(DEATH_EVENTS.DEATH_PROCESSED, {
    characterId,
    deathData
  });

  return {
    success: true,
    resultCode: DEATH_RESULT_CODES.SUCCESS,
    characterId,
    characterName: character.name,
    cause,
    deathTime,
    deathLocation,
    wasInCombat: combatCleanup.wasInCombat,
    combatInfo: combatCleanup.wasInCombat ? {
      combatId: combatCleanup.combatId,
      killedBy: combatCleanup.npcName
    } : null,
    inventorySaved: inventoryResult.success,
    inventoryItemCount: inventoryResult.success ? inventoryResult.snapshot.itemCount : 0,
    awaitingRespawn: true,
    message: formatDeathMessage(character.name, cause, options.killerName)
  };
}

/**
 * Handle death triggered by combat defeat
 * Convenience method for combat system integration
 * @param {number} characterId - Character ID
 * @param {Object} combatData - Combat data from combat system
 * @returns {Promise<Object>} Death handling result
 */
async function handleCombatDeath(characterId, combatData) {
  return handleDeath(characterId, {
    cause: DEATH_CAUSES.COMBAT,
    killerName: combatData?.npcName || combatData?.npc?.npcName,
    killerId: combatData?.npcId || combatData?.npc?.npcId,
    locationId: combatData?.locationId
  });
}

/**
 * Clear death state for a character (called after respawn)
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function clearDeathState(characterId) {
  if (!deadCharacters.has(characterId)) {
    return {
      success: false,
      error: 'Character is not in dead state',
      wasInDeadState: false
    };
  }

  const deathData = deadCharacters.get(characterId);
  deadCharacters.delete(characterId);

  return {
    success: true,
    wasInDeadState: true,
    deathData
  };
}

/**
 * Get all dead characters
 * @returns {Array<Object>} Array of death data
 */
function getAllDeadCharacters() {
  return Array.from(deadCharacters.values());
}

/**
 * Get dead character count
 * @returns {number} Number of dead characters
 */
function getDeadCharacterCount() {
  return deadCharacters.size;
}

/**
 * Format death message for display
 * @param {string} characterName - Name of the dead character
 * @param {string} cause - Cause of death
 * @param {string} killerName - Name of killer (optional)
 * @returns {string} Formatted death message
 */
function formatDeathMessage(characterName, cause, killerName = null) {
  switch (cause) {
    case DEATH_CAUSES.COMBAT:
      return killerName
        ? `${characterName} has been slain by ${killerName}!`
        : `${characterName} has fallen in battle!`;
    case DEATH_CAUSES.FALL:
      return `${characterName} fell to their death!`;
    case DEATH_CAUSES.ENVIRONMENTAL:
      return `${characterName} has succumbed to the environment!`;
    case DEATH_CAUSES.POISON:
      return `${characterName} has died from poison!`;
    case DEATH_CAUSES.ADMIN:
      return `${characterName} has been struck down by the gods!`;
    default:
      return `${characterName} has died!`;
  }
}

/**
 * Format death status for display
 * @param {number} characterId - Character ID
 * @returns {string} Formatted death status
 */
function formatDeathStatus(characterId) {
  const deathData = getDeathData(characterId);
  if (!deathData) {
    return 'You are alive.';
  }

  const timeDead = Math.floor((Date.now() - deathData.deathTime) / 1000);
  const minutes = Math.floor(timeDead / 60);
  const seconds = timeDead % 60;

  const lines = [
    `╔════════════════════════════════════════╗`,
    `║             YOU HAVE DIED              ║`,
    `╠════════════════════════════════════════╣`,
    `║  Cause: ${deathData.cause.padEnd(29)} ║`,
  ];

  if (deathData.killerName) {
    lines.push(`║  Killed by: ${deathData.killerName.substring(0, 25).padEnd(25)} ║`);
  }

  if (deathData.deathLocation) {
    lines.push(`║  Location: ${deathData.deathLocation.title.substring(0, 26).padEnd(26)} ║`);
  }

  lines.push(`║  Time dead: ${minutes}m ${seconds}s${''.padEnd(22 - String(minutes).length - String(seconds).length)} ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Use "respawn" command to return       ║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Get service statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    deadCharacters: deadCharacters.size,
    eventListeners: Array.from(deathEventListeners.values())
      .reduce((sum, listeners) => sum + listeners.length, 0)
  };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  deadCharacters.clear();
  deathEventListeners.clear();
}

/**
 * Register combat event listeners
 * Automatically handle deaths when combat ends with player defeat
 */
function registerCombatEventListeners() {
  // Listen for combat ended events
  combatInitiationService.on(
    combatInitiationService.COMBAT_EVENTS.COMBAT_ENDED,
    async (data) => {
      // Check if player was defeated
      if (data.reason === combatStateManager.END_REASONS.PLAYER_DEFEATED) {
        // The combat system already marks player as defeated
        // We handle the death processing here if not already handled
        const characterId = data.characterId;

        if (!isCharacterDead(characterId)) {
          await handleCombatDeath(characterId, {
            npcId: data.npcId,
            npcName: data.result?.victorName,
            locationId: data.locationId
          });
        }
      }
    }
  );
}

module.exports = {
  // Constants
  DEATH_RESULT_CODES,
  DEATH_CAUSES,
  DEATH_EVENTS,

  // Core functions
  handleDeath,
  handleCombatDeath,
  removeFromCombat,
  saveInventoryState,
  clearDeathState,

  // Query functions
  isCharacterDead,
  getDeathData,
  getAllDeadCharacters,
  getDeadCharacterCount,

  // Event handling
  onDeathEvent,
  offDeathEvent,

  // Formatting
  formatDeathMessage,
  formatDeathStatus,

  // Utilities
  getStats,
  reset,
  registerCombatEventListeners
};
