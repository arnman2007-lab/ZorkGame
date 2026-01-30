/**
 * Attack Command
 * Parses and executes attack commands during combat
 */

const combatInitiationService = require('../services/combatInitiationService');
const combatStateManager = require('../services/combatStateManager');
const damageCalculationService = require('../services/damageCalculationService');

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
// Execute Functions
// ============================================

/**
 * Execute an attack during combat
 * @param {number} characterId - Character ID
 * @param {Object} options - Attack options
 * @returns {Object} Attack result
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
 * @returns {Object} Attack result
 */
function executeAttackCommand(characterId, input, options = {}) {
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
      return {
        success: false,
        error: 'You are not in combat. Combat initiation via attack command is not yet implemented.',
        errorCode: 'NOT_IN_COMBAT',
        suggestion: `Use the "attack" command while in combat, or initiate combat first.`
      };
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

  // Formatting functions
  formatAttackResult,
  formatCombatStatusAfterAttack,
  getFullAttackOutput,

  // Alias management
  addAttackAlias,
  addAttackPrefix,
  getAttackAliases,
  getAttackPrefixes
};
