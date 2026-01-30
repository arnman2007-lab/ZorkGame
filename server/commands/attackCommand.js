/**
 * Attack Command
 * Parses and executes attack commands during and outside of combat
 * Supports initiating combat via "attack <target>" and attacking during combat
 */

const combatInitiationService = require('../services/combatInitiationService');
const combatStateManager = require('../services/combatStateManager');
const damageCalculationService = require('../services/damageCalculationService');
const visibilityService = require('../services/visibilityService');
const playerPositionTracker = require('../services/playerPositionTracker');
const db = require('../database');

// ============================================
// Command Aliases
// ============================================

// Attack command aliases
const ATTACK_ALIASES = [
  'attack',
  'atk',
  'a',
  'hit',
  'strike',
  'fight',
  'kill',
  'slay'
];

// Attack prefixes (with trailing space to target specific enemy)
const ATTACK_PREFIXES = [
  'attack ',
  'atk ',
  'hit ',
  'strike ',
  'fight ',
  'kill ',
  'slay '
];

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is an attack command
 * @param {string} input - Player input
 * @returns {boolean} True if attack command
 */
function isAttackCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of ATTACK_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  // Check for bare alias
  for (const alias of ATTACK_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse an attack command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseAttackCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isAttack: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isAttack: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands
  for (const prefix of ATTACK_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      return {
        isAttack: true,
        hasTarget: target.length > 0,
        verb: prefix.trim(),
        target: target.length > 0 ? target : null,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of ATTACK_ALIASES) {
    if (normalized === alias) {
      return {
        isAttack: true,
        hasTarget: false,
        verb: alias,
        target: null,
        originalInput: input
      };
    }
  }

  return {
    isAttack: false,
    error: 'Not an attack command'
  };
}

// ============================================
// Target Finding Functions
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
 * Find a hostile NPC at the player's location by name
 * @param {number} locationId - Location ID
 * @param {string} targetName - Name to search for
 * @returns {Promise<Object|null>} NPC data or null
 */
async function findHostileNpcAtLocation(locationId, targetName) {
  const npcs = await visibilityService.getVisibleNpcs(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Filter to only hostile NPCs
  const hostileNpcs = npcs.filter(n => n.is_hostile);

  // Try exact match first
  let npc = hostileNpcs.find(n => n.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!npc) {
    npc = hostileNpcs.find(n => n.name.toLowerCase().includes(normalizedTarget));
  }

  // If no match among hostile, check if there's a matching friendly NPC (for error message)
  if (!npc) {
    const friendlyNpc = npcs.find(n =>
      !n.is_hostile &&
      (n.name.toLowerCase() === normalizedTarget || n.name.toLowerCase().includes(normalizedTarget))
    );
    if (friendlyNpc) {
      return { ...friendlyNpc, isFriendlyMatch: true };
    }
  }

  return npc || null;
}

/**
 * Initiate combat with a target NPC
 * @param {number} characterId - Character ID
 * @param {string} targetName - Name of target to attack
 * @returns {Promise<Object>} Combat initiation result
 */
async function initiateCombatWithTarget(characterId, targetName) {
  // Get player's location
  const locationId = await getPlayerLocationId(characterId);
  if (!locationId) {
    return {
      success: false,
      error: 'Unable to determine your location.',
      errorCode: 'LOCATION_NOT_FOUND'
    };
  }

  // Find the target NPC
  const npc = await findHostileNpcAtLocation(locationId, targetName);

  if (!npc) {
    // Check for any NPC that matches (for better error message)
    const npcs = await visibilityService.getVisibleNpcs(locationId);
    if (npcs.length === 0) {
      return {
        success: false,
        error: 'There is no one here to attack.',
        errorCode: 'NO_TARGETS'
      };
    }
    return {
      success: false,
      error: `You don't see "${targetName}" here.`,
      errorCode: 'TARGET_NOT_FOUND'
    };
  }

  // Check if this was a friendly NPC match
  if (npc.isFriendlyMatch) {
    return {
      success: false,
      error: `You cannot attack ${npc.name}. They are not hostile.`,
      errorCode: 'NPC_NOT_HOSTILE'
    };
  }

  // Check if NPC is already in combat
  if (combatInitiationService.isNpcInCombat(npc.id)) {
    return {
      success: false,
      error: `${npc.name} is already engaged in combat with someone else.`,
      errorCode: 'NPC_IN_COMBAT'
    };
  }

  // Initiate combat via the combat initiation service
  const result = await combatInitiationService.initiateCombat(characterId, npc.id);

  if (result.success) {
    // Format the initiation message
    return {
      success: true,
      combatInitiated: true,
      combatId: result.combatId,
      combat: result.combat,
      targetName: npc.name,
      message: result.message,
      displayText: formatCombatInitiationResult(result, npc.name)
    };
  }

  return result;
}

/**
 * Format combat initiation result for display
 * @param {Object} result - Combat initiation result
 * @param {string} targetName - Target NPC name
 * @returns {string} Formatted message
 */
function formatCombatInitiationResult(result, targetName) {
  if (!result.success) {
    return result.error || 'Failed to initiate combat.';
  }

  const combat = result.combat;
  const lines = [
    ``,
    `*** COMBAT INITIATED ***`,
    `You engage ${targetName} in combat!`,
    ``,
    `${combat.player.characterName}: ${combat.player.currentHealth}/${combat.player.maxHealth} HP`,
    `${combat.npc.npcName}: ${combat.npc.currentHealth}/${combat.npc.maxHealth} HP`,
    ``,
    `It's your turn! Actions: attack, defend, flee, use <item>`
  ];

  return lines.join('\n');
}

// ============================================
// Execute Functions
// ============================================

/**
 * Execute an attack during combat
 * @param {number} characterId - Character ID
 * @param {Object} options - Attack options
 * @returns {Object|Promise<Object>} Attack result
 */
function executeAttack(characterId, options = {}) {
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
      error: 'You are not in combat. Use "attack <target>" to start combat.',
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

  // Execute the attack via damage calculation service
  const attackResult = damageCalculationService.executePlayerAttack(characterId, options);

  return attackResult;
}

/**
 * Execute attack command (parses input and executes)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Attack result
 */
async function executeAttackCommand(characterId, input, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Parse the command
  const parsed = parseAttackCommand(input);

  if (!parsed.isAttack) {
    return {
      success: false,
      error: parsed.error || 'Not an attack command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Check if character is in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);

  if (!combat) {
    // Not in combat - if target specified, try to initiate combat
    if (parsed.hasTarget && parsed.target) {
      return await initiateCombatWithTarget(characterId, parsed.target);
    }

    return {
      success: false,
      error: 'You are not in combat. Use "attack <target>" to start combat.',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // In combat - execute the attack
  const attackOptions = {
    ...options
  };

  // If a specific target was mentioned, validate it matches current opponent
  if (parsed.hasTarget && parsed.target) {
    const targetName = parsed.target.toLowerCase();
    const npcName = combat.npc.npcName.toLowerCase();

    // Check if target matches (exact or partial)
    if (!npcName.includes(targetName) && !targetName.includes(npcName)) {
      return {
        success: false,
        error: `You can only attack ${combat.npc.npcName} - you are already in combat with them.`,
        errorCode: 'WRONG_TARGET'
      };
    }
  }

  return executeAttack(characterId, attackOptions);
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format attack result for display
 * @param {Object} result - Attack result
 * @returns {string} Formatted message
 */
function formatAttackResult(result) {
  return damageCalculationService.formatAttackResult(result);
}

/**
 * Format combat status after attack
 * @param {Object} result - Attack result
 * @returns {string} Formatted combat status
 */
function formatCombatStatusAfterAttack(result) {
  if (!result || !result.success) {
    return '';
  }

  if (result.combatEnded) {
    if (result.endReason === combatStateManager.END_REASONS.PLAYER_VICTORY) {
      return '\n*** VICTORY! ***\nYou have defeated your enemy!';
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

  const lines = [];

  // Add turn indicator
  if (combat.currentTurn === 'npc') {
    lines.push(`\n${combat.npc.npcName} prepares to attack...`);
  } else {
    lines.push(`\nYour turn. Commands: attack, defend, flee, use <item>`);
  }

  return lines.join('\n');
}

/**
 * Get detailed attack result with combat status
 * @param {Object} result - Attack result
 * @returns {string} Full formatted output
 */
function getFullAttackOutput(result) {
  const attackOutput = formatAttackResult(result);
  const statusOutput = formatCombatStatusAfterAttack(result);

  return attackOutput + statusOutput;
}

// ============================================
// Alias Management
// ============================================

/**
 * Add attack alias
 * @param {string} alias - Alias to add
 */
function addAttackAlias(alias) {
  if (alias && typeof alias === 'string' && !ATTACK_ALIASES.includes(alias.toLowerCase())) {
    ATTACK_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add attack prefix
 * @param {string} prefix - Prefix to add
 */
function addAttackPrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const normalizedPrefix = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!ATTACK_PREFIXES.includes(normalizedPrefix)) {
      ATTACK_PREFIXES.push(normalizedPrefix);
    }
  }
}

/**
 * Get attack aliases
 * @returns {string[]} Attack aliases
 */
function getAttackAliases() {
  return [...ATTACK_ALIASES];
}

/**
 * Get attack prefixes
 * @returns {string[]} Attack prefixes
 */
function getAttackPrefixes() {
  return [...ATTACK_PREFIXES];
}

module.exports = {
  // Constants
  ATTACK_ALIASES,
  ATTACK_PREFIXES,

  // Parse functions
  isAttackCommand,
  parseAttackCommand,

  // Execute functions
  executeAttack,
  executeAttackCommand,

  // Combat initiation functions
  initiateCombatWithTarget,
  findHostileNpcAtLocation,
  getPlayerLocationId,

  // Formatting functions
  formatAttackResult,
  formatCombatStatusAfterAttack,
  formatCombatInitiationResult,
  getFullAttackOutput,

  // Alias management
  addAttackAlias,
  addAttackPrefix,
  getAttackAliases,
  getAttackPrefixes
};
