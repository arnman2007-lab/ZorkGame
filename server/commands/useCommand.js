/**
 * Use Command
 * Parses and executes use commands for consumable items
 */

const itemUseService = require('../services/itemUseService');

// ============================================
// Command Aliases
// ============================================

// Use command aliases
const USE_ALIASES = [
  'use',
  'consume',
  'drink',
  'eat',
  'read',
  'apply',
  'quaff'
];

// Use prefixes (with trailing space to require a target)
const USE_PREFIXES = [
  'use ',
  'consume ',
  'drink ',
  'eat ',
  'read ',
  'apply ',
  'quaff '
];

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is a use command
 * @param {string} input - Player input
 * @returns {boolean} True if use command
 */
function isUseCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of USE_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for bare alias (will need target)
  for (const alias of USE_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a use command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseUseCommand(input) {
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

  // Check for prefixed commands
  for (const prefix of USE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isUse: true,
          hasTarget: false,
          verb: prefix.trim(),
          error: 'What do you want to use?',
          originalInput: input
        };
      }

      // Check for quantity specification (e.g., "use 3 potions")
      const quantityMatch = parseQuantityFromTarget(target);

      return {
        isUse: true,
        hasTarget: true,
        verb: prefix.trim(),
        target: quantityMatch.itemName,
        quantity: quantityMatch.quantity,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of USE_ALIASES) {
    if (normalized === alias) {
      return {
        isUse: true,
        hasTarget: false,
        verb: alias,
        error: 'What do you want to use?',
        originalInput: input
      };
    }
  }

  return {
    isUse: false,
    error: 'Not a use command'
  };
}

/**
 * Parse quantity from target string
 * Handles formats like "3 potions" or "use potion"
 * @param {string} target - Target string
 * @returns {Object} { itemName, quantity }
 */
function parseQuantityFromTarget(target) {
  // Check for leading number
  const match = target.match(/^(\d+)\s+(.+)$/);

  if (match) {
    return {
      quantity: parseInt(match[1], 10),
      itemName: match[2].trim()
    };
  }

  return {
    quantity: 1,
    itemName: target
  };
}

// ============================================
// Execution Functions
// ============================================

/**
 * Execute a use command
 * @param {number} characterId - Character ID
 * @param {string} targetName - Item name to use
 * @param {Object} options - Options
 * @param {number} options.quantity - Number of items to use
 * @param {number} options.userId - User ID for validation
 * @returns {Promise<Object>} Result
 */
async function executeUse(characterId, targetName, options = {}) {
  const { quantity = 1, userId = null } = options;

  // For now, just use one item at a time
  // Multiple uses would loop through useItemByName
  const result = await itemUseService.useItemByName(characterId, targetName, userId);

  return result;
}

/**
 * Execute a use command with parsed input
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Options
 * @returns {Promise<Object>} Result
 */
async function executeUseCommand(characterId, input, options = {}) {
  const parsed = parseUseCommand(input);

  if (!parsed.isUse) {
    return {
      success: false,
      error: 'Not a use command',
      errorCode: 'UNKNOWN_COMMAND'
    };
  }

  if (!parsed.hasTarget) {
    return {
      success: false,
      error: parsed.error || 'What do you want to use?',
      errorCode: 'NO_TARGET'
    };
  }

  return executeUse(characterId, parsed.target, {
    ...options,
    quantity: parsed.quantity
  });
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format use result for display
 * @param {Object} result - Use result object
 * @returns {string} Formatted message
 */
function formatUseResult(result) {
  if (!result.success) {
    return result.error || 'Failed to use item.';
  }

  return result.message || `You used ${result.itemName}.`;
}

/**
 * Format usable items list for display
 * @param {Array} items - Array of usable items from getUsableItems
 * @returns {string} Formatted list
 */
function formatUsableItemsList(items) {
  if (!items || items.length === 0) {
    return 'You have no usable items.';
  }

  const lines = ['=== Usable Items ==='];

  for (const item of items) {
    let line = `${item.name}`;

    if (item.quantity > 1) {
      line += ` (x${item.quantity})`;
    }

    if (item.onCooldown) {
      line += ` [Cooldown: ${item.cooldownRemaining}s]`;
    }

    lines.push(line);
  }

  return lines.join('\n');
}

/**
 * Format effect descriptions for display
 * @param {Array} effects - Array of effect descriptions
 * @returns {string} Formatted effects
 */
function formatEffectDescriptions(effects) {
  if (!effects || effects.length === 0) {
    return '';
  }

  return effects.join('\n');
}

// ============================================
// Alias Management
// ============================================

/**
 * Add a custom use alias
 * @param {string} alias - New alias
 */
function addUseAlias(alias) {
  if (alias && typeof alias === 'string' && !USE_ALIASES.includes(alias.toLowerCase())) {
    USE_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add a custom use prefix
 * @param {string} prefix - New prefix (without trailing space)
 */
function addUsePrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const withSpace = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!USE_PREFIXES.includes(withSpace)) {
      USE_PREFIXES.push(withSpace);
    }
  }
}

/**
 * Get all use aliases
 * @returns {Array<string>} Use aliases
 */
function getUseAliases() {
  return [...USE_ALIASES];
}

/**
 * Get all use prefixes
 * @returns {Array<string>} Use prefixes
 */
function getUsePrefixes() {
  return [...USE_PREFIXES];
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  USE_ALIASES,
  USE_PREFIXES,

  // Parse functions
  isUseCommand,
  parseUseCommand,
  parseQuantityFromTarget,

  // Execution functions
  executeUse,
  executeUseCommand,

  // Formatting functions
  formatUseResult,
  formatUsableItemsList,
  formatEffectDescriptions,

  // Alias management
  addUseAlias,
  addUsePrefix,
  getUseAliases,
  getUsePrefixes
};
