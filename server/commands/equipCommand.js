/**
 * Equip/Unequip Command
 * Parses and executes equipment commands
 */

const equipmentService = require('../services/equipmentService');

// ============================================
// Command Aliases
// ============================================

// Equip command aliases
const EQUIP_ALIASES = [
  'equip',
  'wear',
  'wield',
  'don',
  'put on'
];

// Equip prefixes (with trailing space to require a target)
const EQUIP_PREFIXES = [
  'equip ',
  'wear ',
  'wield ',
  'don ',
  'put on '
];

// Unequip command aliases
const UNEQUIP_ALIASES = [
  'unequip',
  'remove',
  'doff',
  'take off',
  'unwield'
];

// Unequip prefixes
const UNEQUIP_PREFIXES = [
  'unequip ',
  'remove ',
  'doff ',
  'take off ',
  'unwield '
];

// Slot aliases for targeting specific slots
const SLOT_ALIASES = {
  'main hand': 'main_hand',
  'mainhand': 'main_hand',
  'weapon': 'main_hand',
  'primary': 'main_hand',
  'right hand': 'main_hand',
  'off hand': 'off_hand',
  'offhand': 'off_hand',
  'shield': 'off_hand',
  'secondary': 'off_hand',
  'left hand': 'off_hand',
  'head': 'head',
  'helmet': 'head',
  'helm': 'head',
  'hat': 'head',
  'chest': 'chest',
  'torso': 'chest',
  'body': 'chest',
  'armor': 'chest',
  'hands': 'hands',
  'gloves': 'hands',
  'gauntlets': 'hands',
  'legs': 'legs',
  'pants': 'legs',
  'leggings': 'legs',
  'feet': 'feet',
  'boots': 'feet',
  'shoes': 'feet',
  'neck': 'neck',
  'necklace': 'neck',
  'amulet': 'neck',
  'ring 1': 'ring_1',
  'ring1': 'ring_1',
  'left ring': 'ring_1',
  'ring 2': 'ring_2',
  'ring2': 'ring_2',
  'right ring': 'ring_2',
  'back': 'back',
  'cloak': 'back',
  'cape': 'back',
  'waist': 'waist',
  'belt': 'waist'
};

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is an equip command
 * @param {string} input - Player input
 * @returns {boolean} True if equip command
 */
function isEquipCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of EQUIP_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for bare alias (will need target)
  for (const alias of EQUIP_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Check if input is an unequip command
 * @param {string} input - Player input
 * @returns {boolean} True if unequip command
 */
function isUnequipCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for prefixed commands
  for (const prefix of UNEQUIP_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for bare alias
  for (const alias of UNEQUIP_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Check if input is any equipment command
 * @param {string} input - Player input
 * @returns {boolean} True if any equipment command
 */
function isEquipmentCommand(input) {
  return isEquipCommand(input) || isUnequipCommand(input);
}

/**
 * Parse an equip command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseEquipCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isEquip: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isEquip: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands
  for (const prefix of EQUIP_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isEquip: true,
          hasTarget: false,
          error: 'What do you want to equip?',
          originalInput: input
        };
      }

      // Check if target includes a slot specification
      const slotMatch = parseSlotFromTarget(target);

      return {
        isEquip: true,
        hasTarget: true,
        target: slotMatch.itemName || target,
        targetSlot: slotMatch.slot,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of EQUIP_ALIASES) {
    if (normalized === alias) {
      return {
        isEquip: true,
        hasTarget: false,
        error: 'What do you want to equip?',
        originalInput: input
      };
    }
  }

  return {
    isEquip: false,
    error: 'Not an equip command'
  };
}

/**
 * Parse an unequip command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseUnequipCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isUnequip: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isUnequip: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands
  for (const prefix of UNEQUIP_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isUnequip: true,
          hasTarget: false,
          error: 'What do you want to unequip?',
          originalInput: input
        };
      }

      // Check if target is a slot name
      const slot = SLOT_ALIASES[target] || (equipmentService.isValidSlot(target) ? target : null);

      return {
        isUnequip: true,
        hasTarget: true,
        target: target,
        targetSlot: slot,
        isSlotTarget: slot !== null,
        originalInput: input
      };
    }
  }

  // Check for bare alias
  for (const alias of UNEQUIP_ALIASES) {
    if (normalized === alias) {
      return {
        isUnequip: true,
        hasTarget: false,
        error: 'What do you want to unequip?',
        originalInput: input
      };
    }
  }

  return {
    isUnequip: false,
    error: 'Not an unequip command'
  };
}

/**
 * Parse slot specification from target string
 * Handles formats like "sword in main hand" or "ring on ring 1"
 * @param {string} target - Target string
 * @returns {Object} { itemName, slot }
 */
function parseSlotFromTarget(target) {
  const slotIndicators = [' in ', ' on ', ' to ', ' at '];

  for (const indicator of slotIndicators) {
    const idx = target.indexOf(indicator);
    if (idx !== -1) {
      const itemPart = target.slice(0, idx).trim();
      const slotPart = target.slice(idx + indicator.length).trim();

      // Check if slot part matches a known slot
      const slot = SLOT_ALIASES[slotPart] || (equipmentService.isValidSlot(slotPart) ? slotPart : null);

      if (slot) {
        return {
          itemName: itemPart,
          slot: slot
        };
      }
    }
  }

  return {
    itemName: target,
    slot: null
  };
}

// ============================================
// Execution Functions
// ============================================

/**
 * Execute an equip command
 * @param {number} characterId - Character ID
 * @param {string} targetName - Item name to equip
 * @param {Object} options - Options
 * @param {string} options.targetSlot - Specific slot to equip to
 * @param {number} options.userId - User ID for validation
 * @returns {Promise<Object>} Result
 */
async function executeEquip(characterId, targetName, options = {}) {
  const { targetSlot = null, userId = null } = options;

  // Find the item in inventory
  const item = await equipmentService.findEquippableItem(characterId, targetName);

  if (!item) {
    return {
      success: false,
      error: `You don't have "${targetName}" in your inventory, or it's already equipped.`,
      errorCode: 'NOT_FOUND'
    };
  }

  // Equip the item
  const result = await equipmentService.equipItem(characterId, item.inventoryId, targetSlot, userId);

  return result;
}

/**
 * Execute an unequip command
 * @param {number} characterId - Character ID
 * @param {string} target - Item name or slot to unequip
 * @param {Object} options - Options
 * @param {boolean} options.isSlotTarget - True if target is a slot name
 * @param {string} options.targetSlot - Parsed slot name
 * @param {number} options.userId - User ID for validation
 * @returns {Promise<Object>} Result
 */
async function executeUnequip(characterId, target, options = {}) {
  const { isSlotTarget = false, targetSlot = null, userId = null } = options;

  let slotOrId;

  if (isSlotTarget && targetSlot) {
    // Unequip by slot
    slotOrId = targetSlot;
  } else {
    // Find the equipped item by name
    const item = await equipmentService.findEquippedItem(characterId, target);

    if (!item) {
      return {
        success: false,
        error: `You don't have "${target}" equipped.`,
        errorCode: 'NOT_FOUND'
      };
    }

    slotOrId = item.inventoryId;
  }

  const result = await equipmentService.unequipItem(characterId, slotOrId, userId);

  return result;
}

/**
 * Execute an equipment command (auto-detect equip vs unequip)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Options
 * @returns {Promise<Object>} Result
 */
async function executeEquipmentCommand(characterId, input, options = {}) {
  // Try equip first
  const equipParsed = parseEquipCommand(input);
  if (equipParsed.isEquip) {
    if (!equipParsed.hasTarget) {
      return {
        success: false,
        error: equipParsed.error,
        errorCode: 'NO_TARGET'
      };
    }

    return executeEquip(characterId, equipParsed.target, {
      ...options,
      targetSlot: equipParsed.targetSlot
    });
  }

  // Try unequip
  const unequipParsed = parseUnequipCommand(input);
  if (unequipParsed.isUnequip) {
    if (!unequipParsed.hasTarget) {
      return {
        success: false,
        error: unequipParsed.error,
        errorCode: 'NO_TARGET'
      };
    }

    return executeUnequip(characterId, unequipParsed.target, {
      ...options,
      isSlotTarget: unequipParsed.isSlotTarget,
      targetSlot: unequipParsed.targetSlot
    });
  }

  return {
    success: false,
    error: 'Unknown equipment command',
    errorCode: 'UNKNOWN_COMMAND'
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format equip result for display
 * @param {Object} result - Equip result object
 * @returns {string} Formatted message
 */
function formatEquipResult(result) {
  if (!result.success) {
    return result.error || 'Failed to equip item.';
  }

  return result.message || `You equip ${result.equipped.itemName}.`;
}

/**
 * Format unequip result for display
 * @param {Object} result - Unequip result object
 * @returns {string} Formatted message
 */
function formatUnequipResult(result) {
  if (!result.success) {
    return result.error || 'Failed to unequip item.';
  }

  return result.message || `You unequip ${result.unequipped.itemName}.`;
}

/**
 * Format equipment summary for display
 * @param {Object} summary - Equipment summary from getEquipmentSummary
 * @returns {string} Formatted equipment list
 */
function formatEquipmentSummary(summary) {
  const lines = ['=== Equipment ==='];

  // List all slots with their status
  for (const [slot, status] of Object.entries(summary.slotStatus)) {
    const itemName = status.equipped || '(empty)';
    lines.push(`${status.displayName}: ${itemName}`);
  }

  // Add stat bonuses if any
  if (summary.formattedStats && summary.formattedStats.length > 0) {
    lines.push('');
    lines.push('--- Stat Bonuses ---');
    for (const stat of summary.formattedStats) {
      lines.push(stat);
    }
  }

  return lines.join('\n');
}

// ============================================
// Alias Management
// ============================================

/**
 * Add a custom equip alias
 * @param {string} alias - New alias
 */
function addEquipAlias(alias) {
  if (alias && typeof alias === 'string' && !EQUIP_ALIASES.includes(alias.toLowerCase())) {
    EQUIP_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add a custom unequip alias
 * @param {string} alias - New alias
 */
function addUnequipAlias(alias) {
  if (alias && typeof alias === 'string' && !UNEQUIP_ALIASES.includes(alias.toLowerCase())) {
    UNEQUIP_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Add a custom equip prefix
 * @param {string} prefix - New prefix (without trailing space)
 */
function addEquipPrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const withSpace = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!EQUIP_PREFIXES.includes(withSpace)) {
      EQUIP_PREFIXES.push(withSpace);
    }
  }
}

/**
 * Add a custom unequip prefix
 * @param {string} prefix - New prefix (without trailing space)
 */
function addUnequipPrefix(prefix) {
  if (prefix && typeof prefix === 'string') {
    const withSpace = prefix.toLowerCase().endsWith(' ') ? prefix.toLowerCase() : prefix.toLowerCase() + ' ';
    if (!UNEQUIP_PREFIXES.includes(withSpace)) {
      UNEQUIP_PREFIXES.push(withSpace);
    }
  }
}

/**
 * Get all equip aliases
 * @returns {Array<string>} Equip aliases
 */
function getEquipAliases() {
  return [...EQUIP_ALIASES];
}

/**
 * Get all unequip aliases
 * @returns {Array<string>} Unequip aliases
 */
function getUnequipAliases() {
  return [...UNEQUIP_ALIASES];
}

/**
 * Get all equip prefixes
 * @returns {Array<string>} Equip prefixes
 */
function getEquipPrefixes() {
  return [...EQUIP_PREFIXES];
}

/**
 * Get all unequip prefixes
 * @returns {Array<string>} Unequip prefixes
 */
function getUnequipPrefixes() {
  return [...UNEQUIP_PREFIXES];
}

module.exports = {
  // Constants
  EQUIP_ALIASES,
  EQUIP_PREFIXES,
  UNEQUIP_ALIASES,
  UNEQUIP_PREFIXES,
  SLOT_ALIASES,

  // Parse functions
  isEquipCommand,
  isUnequipCommand,
  isEquipmentCommand,
  parseEquipCommand,
  parseUnequipCommand,
  parseSlotFromTarget,

  // Execution functions
  executeEquip,
  executeUnequip,
  executeEquipmentCommand,

  // Formatting functions
  formatEquipResult,
  formatUnequipResult,
  formatEquipmentSummary,

  // Alias management
  addEquipAlias,
  addUnequipAlias,
  addEquipPrefix,
  addUnequipPrefix,
  getEquipAliases,
  getUnequipAliases,
  getEquipPrefixes,
  getUnequipPrefixes
};
