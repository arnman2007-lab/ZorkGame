/**
 * Special Ability Command
 * Parses and executes special ability commands during combat
 * Supports using class-based abilities via "ability <name>" or "use ability <name>"
 */

const specialAbilityService = require('../services/specialAbilityService');
const combatInitiationService = require('../services/combatInitiationService');
const combatStateManager = require('../services/combatStateManager');
const db = require('../database');

// ============================================
// Command Aliases
// ============================================

// Ability command aliases (bare command to list abilities)
const ABILITY_LIST_ALIASES = [
  'abilities',
  'skills',
  'spells',
  'specials',
  'special'
];

// Ability use prefixes (with trailing space for ability name)
const ABILITY_USE_PREFIXES = [
  'ability ',
  'use ability ',
  'cast ',
  'use skill ',
  'skill ',
  'spell ',
  'use spell ',
  'special ',
  'use special ',
  'ab '
];

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is an ability list command
 * @param {string} input - Player input
 * @returns {boolean} True if ability list command
 */
function isAbilityListCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  return ABILITY_LIST_ALIASES.includes(normalized);
}

/**
 * Check if input is an ability use command
 * @param {string} input - Player input
 * @returns {boolean} True if ability use command
 */
function isAbilityUseCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  for (const prefix of ABILITY_USE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Check if input is any ability command
 * @param {string} input - Player input
 * @returns {boolean} True if any ability command
 */
function isAbilityCommand(input) {
  return isAbilityListCommand(input) || isAbilityUseCommand(input);
}

/**
 * Parse an ability command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseAbilityCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isAbilityCommand: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isAbilityCommand: false,
      error: 'Empty input'
    };
  }

  // Check for list command
  if (ABILITY_LIST_ALIASES.includes(normalized)) {
    return {
      isAbilityCommand: true,
      isListCommand: true,
      isUseCommand: false,
      originalInput: input
    };
  }

  // Check for use command - need to check the original input (lowercased but not trimmed)
  // to properly detect "ability " with trailing space
  const lowercased = input.toLowerCase();
  for (const prefix of ABILITY_USE_PREFIXES) {
    if (lowercased.startsWith(prefix) || normalized + ' ' === prefix) {
      const abilityName = lowercased.startsWith(prefix)
        ? lowercased.slice(prefix.length).trim()
        : '';

      return {
        isAbilityCommand: true,
        isListCommand: false,
        isUseCommand: true,
        hasAbilityName: abilityName.length > 0,
        abilityName: abilityName.length > 0 ? abilityName : null,
        verb: prefix.trim(),
        originalInput: input
      };
    }
  }

  return {
    isAbilityCommand: false,
    error: 'Not an ability command'
  };
}

// ============================================
// Execute Functions
// ============================================

/**
 * Get character class from combat or database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Character class info
 */
async function getCharacterClassInfo(characterId) {
  // Try to get from active combat first
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (combat && combat.player.class) {
    return {
      class: combat.player.class,
      level: combat.player.level || 1,
      inCombat: true
    };
  }

  // Fall back to database
  try {
    const charData = await db.queryOne(
      'SELECT class, level FROM characters WHERE id = ?',
      [characterId]
    );
    if (charData) {
      return {
        class: charData.class,
        level: charData.level || 1,
        inCombat: !!combat
      };
    }
  } catch (error) {
    // Continue with null
  }

  return { class: null, level: 1, inCombat: !!combat };
}

/**
 * Execute ability list command (show available abilities)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} List result
 */
async function executeAbilityList(characterId) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get character class
  const classInfo = await getCharacterClassInfo(characterId);

  if (!classInfo.class) {
    return {
      success: false,
      error: 'Unable to determine your class.',
      errorCode: 'CLASS_NOT_FOUND'
    };
  }

  // Get abilities for this class
  const abilities = specialAbilityService.getClassAbilities(classInfo.class);

  if (abilities.length === 0) {
    return {
      success: true,
      message: `${classInfo.class} has no special abilities defined yet.`,
      abilities: [],
      class: classInfo.class,
      level: classInfo.level
    };
  }

  // Format the list
  const displayText = specialAbilityService.formatClassAbilities(
    classInfo.class,
    classInfo.level,
    characterId
  );

  return {
    success: true,
    message: displayText,
    abilities: abilities.map(a => ({
      id: a.id,
      name: a.name,
      description: a.description,
      manaCost: a.manaCost,
      cooldown: a.cooldown,
      levelRequired: a.levelRequired,
      available: a.levelRequired <= classInfo.level,
      cooldownRemaining: specialAbilityService.getCooldown(characterId, a.id)
    })),
    class: classInfo.class,
    level: classInfo.level,
    displayText
  };
}

/**
 * Execute ability use command
 * @param {number} characterId - Character ID
 * @param {string} abilityName - Name of ability to use
 * @returns {Promise<Object>} Use result
 */
async function executeAbilityUse(characterId, abilityName) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate ability name
  if (!abilityName || typeof abilityName !== 'string' || abilityName.trim().length === 0) {
    return {
      success: false,
      error: 'Please specify an ability to use. Example: "ability fireball" or "cast heal"',
      errorCode: 'NO_ABILITY_SPECIFIED'
    };
  }

  // Use the special ability service to execute
  const result = await specialAbilityService.useAbility(characterId, abilityName.trim());

  // Format the result
  if (result.success) {
    result.displayText = specialAbilityService.formatAbilityResult(result);
  }

  return result;
}

/**
 * Execute ability command (parses input and executes appropriate action)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @returns {Promise<Object>} Command result
 */
async function executeAbilityCommand(characterId, input) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Parse the command
  const parsed = parseAbilityCommand(input);

  if (!parsed.isAbilityCommand) {
    return {
      success: false,
      error: parsed.error || 'Not an ability command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Handle list command
  if (parsed.isListCommand) {
    return executeAbilityList(characterId);
  }

  // Handle use command
  if (parsed.isUseCommand) {
    if (!parsed.hasAbilityName) {
      return {
        success: false,
        error: 'Please specify an ability to use. Example: "ability fireball" or "cast heal"',
        errorCode: 'NO_ABILITY_SPECIFIED'
      };
    }

    return executeAbilityUse(characterId, parsed.abilityName);
  }

  return {
    success: false,
    error: 'Invalid ability command',
    errorCode: 'INVALID_COMMAND'
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format ability list result for display
 * @param {Object} result - List result
 * @returns {string} Formatted message
 */
function formatAbilityListResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Failed to get abilities.';
  }

  return result.displayText || result.message || 'No abilities to display.';
}

/**
 * Format ability use result for display
 * @param {Object} result - Use result
 * @returns {string} Formatted message
 */
function formatAbilityUseResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Failed to use ability.';
  }

  return result.displayText || specialAbilityService.formatAbilityResult(result);
}

/**
 * Get full output for ability command result
 * @param {Object} result - Command result
 * @returns {string} Full formatted output
 */
function getFullAbilityOutput(result) {
  if (!result) return 'No result.';

  if (result.displayText) {
    return result.displayText;
  }

  if (result.abilities) {
    return formatAbilityListResult(result);
  }

  return formatAbilityUseResult(result);
}

/**
 * Format combat status after ability use
 * @param {Object} result - Ability use result
 * @returns {string} Formatted combat status
 */
function formatCombatStatusAfterAbility(result) {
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
    lines.push(`\nYour turn. Commands: attack, defend, flee, ability <name>`);
  }

  return lines.join('\n');
}

// ============================================
// Alias Management
// ============================================

/**
 * Add ability list alias
 * @param {string} alias - Alias to add
 */
function addListAlias(alias) {
  if (alias && typeof alias === 'string' && !ABILITY_LIST_ALIASES.includes(alias.toLowerCase())) {
    ABILITY_LIST_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add ability use prefix
 * @param {string} prefix - Prefix to add
 */
function addUsePrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const normalizedPrefix = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!ABILITY_USE_PREFIXES.includes(normalizedPrefix)) {
      ABILITY_USE_PREFIXES.push(normalizedPrefix);
    }
  }
}

/**
 * Get ability list aliases
 * @returns {string[]} List aliases
 */
function getListAliases() {
  return [...ABILITY_LIST_ALIASES];
}

/**
 * Get ability use prefixes
 * @returns {string[]} Use prefixes
 */
function getUsePrefixes() {
  return [...ABILITY_USE_PREFIXES];
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  ABILITY_LIST_ALIASES,
  ABILITY_USE_PREFIXES,

  // Parse functions
  isAbilityListCommand,
  isAbilityUseCommand,
  isAbilityCommand,
  parseAbilityCommand,

  // Execute functions
  executeAbilityList,
  executeAbilityUse,
  executeAbilityCommand,

  // Helper functions
  getCharacterClassInfo,

  // Formatting functions
  formatAbilityListResult,
  formatAbilityUseResult,
  getFullAbilityOutput,
  formatCombatStatusAfterAbility,

  // Alias management
  addListAlias,
  addUsePrefix,
  getListAliases,
  getUsePrefixes
};
