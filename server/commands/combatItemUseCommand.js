/**
 * Combat Item Use Command
 * Parses and executes item use commands during combat
 * Supports potions, scrolls, and other consumable items
 */

const combatItemUseService = require('../services/combatItemUseService');
const combatInitiationService = require('../services/combatInitiationService');

// ============================================
// Command Aliases
// ============================================

/**
 * Combat use command aliases (when in combat)
 */
const COMBAT_USE_ALIASES = [
  'use',
  'consume',
  'drink',
  'quaff',
  'apply',
  'take'  // "take potion" during combat means use
];

/**
 * Combat use prefixes (require item name after)
 */
const COMBAT_USE_PREFIXES = [
  'use ',
  'consume ',
  'drink ',
  'quaff ',
  'apply ',
  'take '
];

/**
 * Item list commands (show usable items)
 */
const ITEM_LIST_ALIASES = [
  'items',
  'potions',
  'consumables',
  'usables'
];

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is a combat use command
 * @param {string} input - Player input
 * @returns {boolean} True if combat use command
 */
function isCombatUseCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of COMBAT_USE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  // Check for bare alias (will need target)
  for (const alias of COMBAT_USE_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Check if input is an item list command
 * @param {string} input - Player input
 * @returns {boolean} True if item list command
 */
function isItemListCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  return ITEM_LIST_ALIASES.includes(normalized);
}

/**
 * Parse a combat use command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseCombatUseCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isUse: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isUse: false,
      error: 'Empty input'
    };
  }

  // Check for item list command
  if (isItemListCommand(normalized)) {
    return {
      isUse: false,
      isList: true,
      originalInput: input
    };
  }

  // Check for prefixed commands
  for (const prefix of COMBAT_USE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isUse: true,
          hasTarget: false,
          verb: prefix.trim(),
          error: 'What do you want to use? (e.g., "use health potion")',
          originalInput: input
        };
      }

      return {
        isUse: true,
        hasTarget: true,
        verb: prefix.trim(),
        target: target,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of COMBAT_USE_ALIASES) {
    if (normalized === alias) {
      return {
        isUse: true,
        hasTarget: false,
        verb: alias,
        error: 'What do you want to use? (e.g., "use health potion")',
        originalInput: input
      };
    }
  }

  return {
    isUse: false,
    error: 'Not a use command'
  };
}

// ============================================
// Execution Functions
// ============================================

/**
 * Execute a combat item use command
 * @param {number} characterId - Character ID
 * @param {string} itemName - Item name to use
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Use result
 */
async function executeCombatItemUse(characterId, itemName, options = {}) {
  return combatItemUseService.useItemInCombat(characterId, itemName, options);
}

/**
 * Execute item list command during combat
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} List result
 */
async function executeCombatItemList(characterId) {
  return combatItemUseService.getCombatUsableItems(characterId);
}

/**
 * Execute a combat use command with input parsing
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Use result
 */
async function executeCombatUseCommand(characterId, input, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Parse the command
  const parsed = parseCombatUseCommand(input);

  // Check for list command
  if (parsed.isList) {
    return executeCombatItemList(characterId);
  }

  // Check if valid use command
  if (!parsed.isUse) {
    return {
      success: false,
      error: parsed.error || 'Not a use command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Check for missing target
  if (!parsed.hasTarget) {
    return {
      success: false,
      error: parsed.error || 'What do you want to use?',
      errorCode: 'NO_TARGET'
    };
  }

  // Execute the item use
  return executeCombatItemUse(characterId, parsed.target, options);
}

/**
 * Handle use command contextually (combat vs non-combat)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Use result
 */
async function handleUseCommand(characterId, input, options = {}) {
  // Check if character is in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);

  if (combat) {
    // In combat - use combat item use
    return executeCombatUseCommand(characterId, input, options);
  }

  // Not in combat - defer to regular use command
  // (The caller should handle this, but we return a helpful message)
  return {
    success: false,
    error: 'You are not in combat. Use the regular "use" command outside of combat.',
    errorCode: 'NOT_IN_COMBAT',
    inCombat: false
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format combat use result for display
 * @param {Object} result - Use result
 * @returns {string} Formatted message
 */
function formatCombatUseResult(result) {
  // For list results
  if (result.items !== undefined) {
    return combatItemUseService.formatCombatUsableItemsList(result);
  }

  // For use results
  return combatItemUseService.formatCombatItemUseResult(result);
}

/**
 * Get full output including combat status
 * @param {Object} result - Use result
 * @returns {string} Full formatted output
 */
function getFullCombatUseOutput(result) {
  // For list results
  if (result.items !== undefined) {
    return combatItemUseService.formatCombatUsableItemsList(result);
  }

  // For use results
  return combatItemUseService.getFullCombatItemUseOutput(result);
}

// ============================================
// Help Text Functions
// ============================================

/**
 * Get help text for combat item use
 * @returns {string} Help text
 */
function getCombatUseHelp() {
  return `
Combat Item Usage:
  use <item name>  - Use an item during combat (e.g., "use health potion")
  drink <item>     - Same as use (e.g., "drink mana potion")
  quaff <item>     - Same as use
  items            - List usable items
  potions          - List usable items

Examples:
  use health potion
  drink mana elixir
  quaff antidote
  use scroll of fireball
`.trim();
}

/**
 * Get quick reference for combat item use
 * @returns {string} Quick reference
 */
function getCombatUseQuickRef() {
  return 'use <item> - Use potion/scroll during combat';
}

// ============================================
// Alias Management
// ============================================

/**
 * Add a combat use alias
 * @param {string} alias - Alias to add
 */
function addCombatUseAlias(alias) {
  if (alias && typeof alias === 'string' && !COMBAT_USE_ALIASES.includes(alias.toLowerCase())) {
    COMBAT_USE_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add a combat use prefix
 * @param {string} prefix - Prefix to add (without trailing space)
 */
function addCombatUsePrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const withSpace = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!COMBAT_USE_PREFIXES.includes(withSpace)) {
      COMBAT_USE_PREFIXES.push(withSpace);
    }
  }
}

/**
 * Get all combat use aliases
 * @returns {string[]} Combat use aliases
 */
function getCombatUseAliases() {
  return [...COMBAT_USE_ALIASES];
}

/**
 * Get all combat use prefixes
 * @returns {string[]} Combat use prefixes
 */
function getCombatUsePrefixes() {
  return [...COMBAT_USE_PREFIXES];
}

/**
 * Get all item list aliases
 * @returns {string[]} Item list aliases
 */
function getItemListAliases() {
  return [...ITEM_LIST_ALIASES];
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  COMBAT_USE_ALIASES,
  COMBAT_USE_PREFIXES,
  ITEM_LIST_ALIASES,

  // Parse functions
  isCombatUseCommand,
  isItemListCommand,
  parseCombatUseCommand,

  // Execution functions
  executeCombatItemUse,
  executeCombatItemList,
  executeCombatUseCommand,
  handleUseCommand,

  // Formatting functions
  formatCombatUseResult,
  getFullCombatUseOutput,

  // Help functions
  getCombatUseHelp,
  getCombatUseQuickRef,

  // Alias management
  addCombatUseAlias,
  addCombatUsePrefix,
  getCombatUseAliases,
  getCombatUsePrefixes,
  getItemListAliases
};
