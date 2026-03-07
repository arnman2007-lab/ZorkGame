/**
 * Flee Command
 * Parses and executes flee commands during combat
 * Allows players to attempt escaping from combat with a chance of failure
 */

const combatInitiationService = require('../services/combatInitiationService');
const combatStateManager = require('../services/combatStateManager');
const locationService = require('../services/locationService');
const playerPositionTracker = require('../services/playerPositionTracker');
const db = require('../database');

// ============================================
// Constants
// ============================================

// Flee command aliases
const FLEE_ALIASES = [
  'flee',
  'run',
  'escape',
  'retreat',
  'bail',
  'runaway'
];

// Flee prefixes (with trailing space to specify direction)
const FLEE_PREFIXES = [
  'flee ',
  'run ',
  'escape ',
  'retreat '
];

// Flee configuration
const FLEE_CONFIG = {
  baseSuccessChance: 55,    // 55% base chance to flee
  agilityBonus: 2,          // +2% per agility point above enemy
  levelPenalty: 3,          // -3% per level below enemy
  healthBonus: 10,          // +10% if health > 50%
  healthPenalty: 10,        // -10% if health < 25%
  minSuccessChance: 10,     // Minimum 10% chance to flee
  maxSuccessChance: 90,     // Maximum 90% chance to flee
  failureDamagePercent: 10  // Take 10% of max health as damage on failed flee
};

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is a flee command
 * @param {string} input - Player input
 * @returns {boolean} True if flee command
 */
function isFleeCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of FLEE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  // Check for bare alias
  for (const alias of FLEE_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a flee command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseFleeCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isFlee: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isFlee: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands
  for (const prefix of FLEE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const direction = normalized.slice(prefix.length).trim();

      return {
        isFlee: true,
        hasDirection: direction.length > 0,
        verb: prefix.trim(),
        direction: direction.length > 0 ? direction : null,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of FLEE_ALIASES) {
    if (normalized === alias) {
      return {
        isFlee: true,
        hasDirection: false,
        verb: alias,
        direction: null,
        originalInput: input
      };
    }
  }

  return {
    isFlee: false,
    error: 'Not a flee command'
  };
}

// ============================================
// Helper Functions
// ============================================

/**
 * Get the player's current location ID
 * @param {number} characterId - Character ID
 * @returns {Promise<number|null>} Location ID or null
 */
async function getPlayerLocationId(characterId) {
  // First try position tracker
  const position = playerPositionTracker.getPosition(characterId);
  if (position && position.locationId) {
    return position.locationId;
  }

  // Fall back to database
  const character = await db.queryOne(
    `SELECT c.current_map, c.x_coord, c.y_coord
     FROM characters c WHERE c.id = ?`,
    [characterId]
  );

  if (!character || !character.current_map) {
    return null;
  }

  const location = await db.queryOne(
    `SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?`,
    [character.current_map, character.x_coord, character.y_coord]
  );

  return location?.id || null;
}

/**
 * Get available exits from a location
 * @param {number} locationId - Location ID
 * @returns {Promise<Array>} Available exits
 */
async function getAvailableExits(locationId) {
  return await locationService.getAvailableDirections(locationId);
}

/**
 * Calculate flee success chance
 * @param {Object} combat - Combat object
 * @param {Object} options - Additional options
 * @returns {Object} Flee chance calculation result
 */
function calculateFleeChance(combat, options = {}) {
  let chance = FLEE_CONFIG.baseSuccessChance;
  const modifiers = [];

  const playerStats = combat.player.stats || {};
  const npcStats = combat.npc.stats || {};

  // Agility comparison
  const playerAgility = playerStats.agility || 10;
  const npcAgility = npcStats.agility || 10;
  const agilityDiff = playerAgility - npcAgility;

  if (agilityDiff > 0) {
    const bonus = agilityDiff * FLEE_CONFIG.agilityBonus;
    chance += bonus;
    modifiers.push({ type: 'agility_advantage', value: bonus });
  } else if (agilityDiff < 0) {
    const penalty = Math.abs(agilityDiff) * FLEE_CONFIG.agilityBonus;
    chance -= penalty;
    modifiers.push({ type: 'agility_disadvantage', value: -penalty });
  }

  // Level comparison
  const playerLevel = combat.player.level || 1;
  const npcLevel = combat.npc.level || 1;
  const levelDiff = playerLevel - npcLevel;

  if (levelDiff < 0) {
    const penalty = Math.abs(levelDiff) * FLEE_CONFIG.levelPenalty;
    chance -= penalty;
    modifiers.push({ type: 'level_disadvantage', value: -penalty });
  }

  // Health check
  const healthPercent = (combat.player.currentHealth / combat.player.maxHealth) * 100;

  if (healthPercent > 50) {
    chance += FLEE_CONFIG.healthBonus;
    modifiers.push({ type: 'healthy', value: FLEE_CONFIG.healthBonus });
  } else if (healthPercent < 25) {
    chance -= FLEE_CONFIG.healthPenalty;
    modifiers.push({ type: 'low_health', value: -FLEE_CONFIG.healthPenalty });
  }

  // Clamp to min/max
  const finalChance = Math.max(
    FLEE_CONFIG.minSuccessChance,
    Math.min(FLEE_CONFIG.maxSuccessChance, chance)
  );

  return {
    baseChance: FLEE_CONFIG.baseSuccessChance,
    modifiers,
    rawChance: chance,
    finalChance,
    wasClampedMin: chance < FLEE_CONFIG.minSuccessChance,
    wasClampedMax: chance > FLEE_CONFIG.maxSuccessChance
  };
}

/**
 * Roll for flee success
 * @param {number} successChance - Percentage chance to succeed (0-100)
 * @returns {boolean} True if flee succeeded
 */
function rollFleeSuccess(successChance) {
  const roll = Math.random() * 100;
  return roll < successChance;
}

/**
 * Select a random exit direction
 * @param {Array} exits - Available exits
 * @param {string} preferredDirection - Optional preferred direction
 * @returns {string|null} Selected direction or null if no exits
 */
function selectFleeDirection(exits, preferredDirection = null) {
  if (!exits || exits.length === 0) {
    return null;
  }

  // If preferred direction is valid, use it
  if (preferredDirection) {
    const normalizedPref = preferredDirection.toLowerCase();
    if (exits.includes(normalizedPref)) {
      return normalizedPref;
    }
  }

  // Select random exit
  const randomIndex = Math.floor(Math.random() * exits.length);
  return exits[randomIndex];
}

// ============================================
// Execute Functions
// ============================================

/**
 * Execute a flee action during combat
 * @param {number} characterId - Character ID
 * @param {Object} options - Flee options
 * @returns {Promise<Object>} Flee result
 */
async function executeFlee(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Check if character is in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      success: false,
      error: 'You are not in combat.',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // Check combat state
  if (combat.state === combatStateManager.COMBAT_STATES.COMPLETED) {
    return {
      success: false,
      error: 'Combat has ended.',
      errorCode: 'COMBAT_ENDED'
    };
  }

  // Check if it's player's turn
  if (!combatStateManager.isPlayerTurn(combat.id, characterId)) {
    return {
      success: false,
      error: `It is not your turn. Waiting for ${combat.npc.npcName} to act.`,
      errorCode: 'NOT_YOUR_TURN'
    };
  }

  // Get player's location to find available exits
  const locationId = await getPlayerLocationId(characterId);
  const exits = locationId ? await getAvailableExits(locationId) : [];

  if (exits.length === 0) {
    return {
      success: false,
      error: 'There is nowhere to flee to!',
      errorCode: 'NO_EXITS'
    };
  }

  // Calculate flee chance
  const fleeChance = calculateFleeChance(combat, options);

  // Roll for success
  const fleeSucceeded = rollFleeSuccess(fleeChance.finalChance);

  if (fleeSucceeded) {
    // Select flee direction
    const fleeDirection = selectFleeDirection(exits, options.direction);
    const directionName = locationService.getDirectionName(fleeDirection) || fleeDirection;

    // Add to combat log
    combatStateManager.addLogEntry(combat.id, {
      action: 'flee',
      success: true,
      characterId,
      characterName: combat.player.characterName,
      direction: fleeDirection,
      fleeChance: fleeChance.finalChance,
      message: `${combat.player.characterName} successfully flees ${directionName}!`
    });

    // End combat with player fled reason
    combatStateManager.endCombatWithReason(combat.id, combatStateManager.END_REASONS.PLAYER_FLED, {
      fleeDirection,
      message: `${combat.player.characterName} fled from combat`
    });

    return {
      success: true,
      fleeSucceeded: true,
      combatId: combat.id,
      characterName: combat.player.characterName,
      direction: fleeDirection,
      directionName,
      fleeChance,
      combatEnded: true,
      endReason: combatStateManager.END_REASONS.PLAYER_FLED,
      message: `You flee ${directionName} from combat!`
    };
  } else {
    // Flee failed
    // Calculate damage from failed flee attempt
    const failureDamage = Math.floor(combat.player.maxHealth * (FLEE_CONFIG.failureDamagePercent / 100));

    // Apply damage
    const newHealth = Math.max(0, combat.player.currentHealth - failureDamage);
    const healthResult = combatStateManager.updateHealth(combat.id, 'player', newHealth);

    // Add to combat log
    combatStateManager.addLogEntry(combat.id, {
      action: 'flee',
      success: false,
      characterId,
      characterName: combat.player.characterName,
      damage: failureDamage,
      fleeChance: fleeChance.finalChance,
      message: `${combat.player.characterName} fails to flee and takes ${failureDamage} damage!`
    });

    // Check if player died from flee damage
    if (healthResult.combatEnded) {
      return {
        success: true,
        fleeSucceeded: false,
        combatId: combat.id,
        characterName: combat.player.characterName,
        fleeChance,
        damage: failureDamage,
        newHealth: 0,
        combatEnded: true,
        endReason: combatStateManager.END_REASONS.PLAYER_DEFEATED,
        message: `You fail to flee and are struck down!`
      };
    }

    // Advance turn after failed flee
    combatStateManager.advanceTurn(combat.id);

    return {
      success: true,
      fleeSucceeded: false,
      combatId: combat.id,
      characterName: combat.player.characterName,
      fleeChance,
      damage: failureDamage,
      newHealth,
      combatEnded: false,
      message: `You fail to flee! ${combat.npc.npcName} strikes you for ${failureDamage} damage as you turn to run!`
    };
  }
}

/**
 * Execute flee command (parses input and executes)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Flee result
 */
async function executeFleeCommand(characterId, input, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Parse the command
  const parsed = parseFleeCommand(input);

  if (!parsed.isFlee) {
    return {
      success: false,
      error: parsed.error || 'Not a flee command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Execute flee with parsed direction
  return await executeFlee(characterId, {
    ...options,
    direction: parsed.direction
  });
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format flee result for display
 * @param {Object} result - Flee result
 * @returns {string} Formatted message
 */
function formatFleeResult(result) {
  if (!result) {
    return 'Flee failed.';
  }

  if (!result.success) {
    return result.error || 'Flee failed.';
  }

  const lines = [result.message];

  // Add flee chance info if debug/verbose mode
  if (result.fleeChance && result.showChance) {
    lines.push(`(Flee chance was ${result.fleeChance.finalChance}%)`);
  }

  // Add health status if flee failed
  if (!result.fleeSucceeded && result.newHealth !== undefined) {
    const healthPercent = Math.round((result.newHealth / result.maxHealth) * 100) || 0;
    if (healthPercent <= 25) {
      lines.push('You are critically wounded!');
    } else if (healthPercent <= 50) {
      lines.push('You are badly hurt!');
    }
  }

  return lines.join('\n');
}

/**
 * Format combat status after flee attempt
 * @param {Object} result - Flee result
 * @returns {string} Formatted combat status
 */
function formatCombatStatusAfterFlee(result) {
  if (!result || !result.success) {
    return '';
  }

  if (result.combatEnded) {
    if (result.endReason === combatStateManager.END_REASONS.PLAYER_FLED) {
      return '\n*** ESCAPED! ***\nYou have fled from combat!';
    } else if (result.endReason === combatStateManager.END_REASONS.PLAYER_DEFEATED) {
      return '\n*** DEFEAT! ***\nYou have been defeated...';
    }
    return '\nCombat has ended.';
  }

  // Get combat for full status
  const combat = combatInitiationService.getCombatById(result.combatId);
  if (!combat) {
    return '';
  }

  return `\n${combat.npc.npcName} prepares to attack...`;
}

/**
 * Get detailed flee result with combat status
 * @param {Object} result - Flee result
 * @returns {string} Full formatted output
 */
function getFullFleeOutput(result) {
  const fleeOutput = formatFleeResult(result);
  const statusOutput = formatCombatStatusAfterFlee(result);

  return fleeOutput + statusOutput;
}

// ============================================
// Alias Management
// ============================================

/**
 * Add flee alias
 * @param {string} alias - Alias to add
 */
function addFleeAlias(alias) {
  if (alias && typeof alias === 'string' && !FLEE_ALIASES.includes(alias.toLowerCase())) {
    FLEE_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add flee prefix
 * @param {string} prefix - Prefix to add
 */
function addFleePrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const normalizedPrefix = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!FLEE_PREFIXES.includes(normalizedPrefix)) {
      FLEE_PREFIXES.push(normalizedPrefix);
    }
  }
}

/**
 * Get flee aliases
 * @returns {string[]} Flee aliases
 */
function getFleeAliases() {
  return [...FLEE_ALIASES];
}

/**
 * Get flee prefixes
 * @returns {string[]} Flee prefixes
 */
function getFleePrefixes() {
  return [...FLEE_PREFIXES];
}

/**
 * Get flee configuration
 * @returns {Object} Flee configuration
 */
function getFleeConfig() {
  return { ...FLEE_CONFIG };
}

module.exports = {
  // Constants
  FLEE_ALIASES,
  FLEE_PREFIXES,
  FLEE_CONFIG,

  // Parse functions
  isFleeCommand,
  parseFleeCommand,

  // Execute functions
  executeFlee,
  executeFleeCommand,

  // Helper functions
  getPlayerLocationId,
  getAvailableExits,
  calculateFleeChance,
  rollFleeSuccess,
  selectFleeDirection,

  // Formatting functions
  formatFleeResult,
  formatCombatStatusAfterFlee,
  getFullFleeOutput,

  // Alias management
  addFleeAlias,
  addFleePrefix,
  getFleeAliases,
  getFleePrefixes,
  getFleeConfig
};
