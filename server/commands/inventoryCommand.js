/**
 * Inventory Command
 * Parses and executes the "inventory" command to display player items
 */

const inventoryService = require('../services/inventoryService');
const playerPositionService = require('../services/playerPositionService');

// Inventory command aliases
const INVENTORY_ALIASES = [
  'inventory',
  'inv',
  'i',
  'items',
  'bag',
  'backpack',
  'carrying',
  'possessions'
];

// Inventory subcommand prefixes
const INVENTORY_PREFIXES = [
  'inventory ',
  'inv ',
  'i '
];

// Subcommand types
const SUBCOMMAND_TYPES = {
  ALL: 'all',           // Show all items (default)
  EQUIPPED: 'equipped', // Show only equipped items
  WEIGHT: 'weight',     // Show weight breakdown
  TYPE: 'type'          // Filter by item type
};

// Subcommand aliases
const SUBCOMMAND_ALIASES = {
  // equipped subcommand
  equipped: SUBCOMMAND_TYPES.EQUIPPED,
  worn: SUBCOMMAND_TYPES.EQUIPPED,
  wearing: SUBCOMMAND_TYPES.EQUIPPED,
  gear: SUBCOMMAND_TYPES.EQUIPPED,
  equipment: SUBCOMMAND_TYPES.EQUIPPED,

  // weight subcommand
  weight: SUBCOMMAND_TYPES.WEIGHT,
  encumbrance: SUBCOMMAND_TYPES.WEIGHT,
  capacity: SUBCOMMAND_TYPES.WEIGHT,

  // all subcommand (explicit)
  all: SUBCOMMAND_TYPES.ALL,
  everything: SUBCOMMAND_TYPES.ALL
};

// Known item types for filtering
const KNOWN_ITEM_TYPES = [
  'weapon',
  'armor',
  'consumable',
  'material',
  'key',
  'quest',
  'misc',
  'tool',
  'scroll',
  'potion'
];

/**
 * Check if input is an inventory command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is an inventory command
 */
function isInventoryCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact inventory aliases
  if (INVENTORY_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with an inventory prefix (for subcommands)
  for (const prefix of INVENTORY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse an inventory command to determine the subcommand and options
 * @param {string} input - Player input string
 * @returns {Object} Parse result with command type and options
 */
function parseInventoryCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isInventory: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isInventory: false,
      error: 'Empty input'
    };
  }

  // Check for exact inventory commands (show all items)
  if (INVENTORY_ALIASES.includes(normalized)) {
    return {
      isInventory: true,
      subcommand: SUBCOMMAND_TYPES.ALL,
      originalInput: input
    };
  }

  // Check for prefixed inventory commands (with subcommand)
  for (const prefix of INVENTORY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();

      if (args.length === 0) {
        return {
          isInventory: true,
          subcommand: SUBCOMMAND_TYPES.ALL,
          originalInput: input
        };
      }

      // Check for known subcommand aliases
      if (SUBCOMMAND_ALIASES[args]) {
        return {
          isInventory: true,
          subcommand: SUBCOMMAND_ALIASES[args],
          originalInput: input
        };
      }

      // Check if it's a type filter
      if (KNOWN_ITEM_TYPES.includes(args) || args.endsWith('s') && KNOWN_ITEM_TYPES.includes(args.slice(0, -1))) {
        const itemType = KNOWN_ITEM_TYPES.includes(args) ? args : args.slice(0, -1);
        return {
          isInventory: true,
          subcommand: SUBCOMMAND_TYPES.TYPE,
          itemType: itemType,
          originalInput: input
        };
      }

      // Unknown subcommand - treat as type filter anyway
      return {
        isInventory: true,
        subcommand: SUBCOMMAND_TYPES.TYPE,
        itemType: args,
        originalInput: input
      };
    }
  }

  // Not an inventory command
  return {
    isInventory: false,
    originalInput: input
  };
}

/**
 * Execute an inventory command for a character
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user (for ownership validation)
 * @param {Object} [options] - Options for the inventory command
 * @param {string} [options.subcommand='all'] - Subcommand type
 * @param {string} [options.itemType] - Item type filter
 * @returns {Promise<Object>} Result containing the inventory data
 */
async function executeInventory(characterId, userId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!userId || typeof userId !== 'number' || userId <= 0) {
    return {
      success: false,
      error: 'Invalid user ID',
      errorCode: 'INVALID_USER'
    };
  }

  const subcommand = options.subcommand || SUBCOMMAND_TYPES.ALL;

  try {
    switch (subcommand) {
      case SUBCOMMAND_TYPES.EQUIPPED:
        return await executeEquippedInventory(characterId, userId);

      case SUBCOMMAND_TYPES.WEIGHT:
        return await executeWeightInventory(characterId, userId);

      case SUBCOMMAND_TYPES.TYPE:
        return await executeTypeFilteredInventory(characterId, userId, options.itemType);

      case SUBCOMMAND_TYPES.ALL:
      default:
        return await executeFullInventory(characterId, userId);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while retrieving inventory',
      errorCode: 'INVENTORY_ERROR'
    };
  }
}

/**
 * Execute full inventory display
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @returns {Promise<Object>} Full inventory data
 */
async function executeFullInventory(characterId, userId) {
  const inventory = await inventoryService.getInventory(characterId, userId);

  if (inventory.error) {
    return {
      success: false,
      error: inventory.error,
      errorCode: inventory.code || 'INVENTORY_ERROR'
    };
  }

  const weightInfo = await inventoryService.getInventoryWeight(characterId);
  const slotMap = await inventoryService.getSlotMap(characterId);

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.ALL,
    characterId,
    characterName: inventory.characterName,
    items: inventory.items,
    count: inventory.count,
    stats: inventory.stats,
    weight: weightInfo,
    slots: {
      used: slotMap.occupiedCount,
      total: slotMap.maxSlots,
      available: slotMap.availableCount,
      isFull: slotMap.isFull
    }
  };
}

/**
 * Execute equipped items display
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @returns {Promise<Object>} Equipped items data
 */
async function executeEquippedInventory(characterId, userId) {
  const equipped = await inventoryService.getEquippedItems(characterId, userId);

  if (equipped.error) {
    return {
      success: false,
      error: equipped.error,
      errorCode: equipped.code || 'INVENTORY_ERROR'
    };
  }

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.EQUIPPED,
    characterId,
    characterName: equipped.characterName,
    items: equipped.equippedItems,
    count: equipped.count
  };
}

/**
 * Execute weight breakdown display
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @returns {Promise<Object>} Weight breakdown data
 */
async function executeWeightInventory(characterId, userId) {
  // First verify character ownership
  const inventory = await inventoryService.getInventory(characterId, userId);

  if (inventory.error) {
    return {
      success: false,
      error: inventory.error,
      errorCode: inventory.code || 'INVENTORY_ERROR'
    };
  }

  const weightBreakdown = await inventoryService.getWeightBreakdown(characterId);

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.WEIGHT,
    characterId,
    characterName: inventory.characterName,
    weight: {
      totalWeight: weightBreakdown.totalWeight,
      maxWeight: weightBreakdown.maxWeight,
      remainingCapacity: weightBreakdown.remainingCapacity,
      percentUsed: Math.round((weightBreakdown.totalWeight / weightBreakdown.maxWeight) * 10000) / 100
    },
    breakdown: weightBreakdown.breakdown
  };
}

/**
 * Execute type-filtered inventory display
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @param {string} itemType - Type of items to filter
 * @returns {Promise<Object>} Filtered inventory data
 */
async function executeTypeFilteredInventory(characterId, userId, itemType) {
  if (!itemType) {
    return {
      success: false,
      error: 'Item type is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  const filtered = await inventoryService.getInventoryByType(characterId, userId, itemType);

  if (filtered.error) {
    return {
      success: false,
      error: filtered.error,
      errorCode: filtered.code || 'INVENTORY_ERROR'
    };
  }

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.TYPE,
    characterId,
    characterName: filtered.characterName,
    itemType: filtered.itemType,
    items: filtered.items,
    count: filtered.count
  };
}

/**
 * Execute an inventory command for a character using parsed command
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options
 * @returns {Promise<Object>} Result containing the inventory result or error
 */
async function executeInventoryCommand(characterId, userId, input, options = {}) {
  const parsed = parseInventoryCommand(input);

  if (!parsed.isInventory) {
    return {
      success: false,
      isInventoryCommand: false,
      error: 'Not an inventory command',
      errorCode: 'NOT_INVENTORY_COMMAND'
    };
  }

  const result = await executeInventory(characterId, userId, {
    ...options,
    subcommand: parsed.subcommand,
    itemType: parsed.itemType
  });

  return {
    ...result,
    isInventoryCommand: true
  };
}

/**
 * Format currency value for display
 * @param {number} copper - Value in copper
 * @returns {string} Formatted currency string
 */
function formatCurrency(copper) {
  if (copper === 0) {
    return '0 copper';
  }

  const gold = Math.floor(copper / 10000);
  const silver = Math.floor((copper % 10000) / 100);
  const remainingCopper = copper % 100;

  const parts = [];
  if (gold > 0) parts.push(`${gold} gold`);
  if (silver > 0) parts.push(`${silver} silver`);
  if (remainingCopper > 0) parts.push(`${remainingCopper} copper`);

  return parts.join(', ');
}

/**
 * Format a single inventory item for display
 * @param {Object} item - Inventory item object
 * @param {Object} options - Formatting options
 * @returns {string} Formatted item string
 */
function formatInventoryItem(item, options = {}) {
  const { showSlot = true, showValue = false, showWeight = false } = options;

  let line = '';

  // Slot position
  if (showSlot && item.slotPosition !== null && item.slotPosition !== undefined) {
    line += `[${String(item.slotPosition).padStart(2, '0')}] `;
  }

  // Item name with quantity
  if (item.quantity > 1) {
    line += `${item.name} (x${item.quantity})`;
  } else {
    line += item.name;
  }

  // Equipped indicator
  if (item.equipped) {
    line += ' [EQUIPPED]';
  }

  // Weight info
  if (showWeight) {
    const weightStr = item.quantity > 1
      ? `${item.totalWeight.toFixed(1)} lbs (${item.weight} each)`
      : `${item.weight} lbs`;
    line += ` - ${weightStr}`;
  }

  // Value info
  if (showValue) {
    line += ` - ${formatCurrency(item.totalValueCopper)}`;
  }

  return line;
}

/**
 * Format inventory result for text output
 * @param {Object} inventoryResult - Result from executeInventory
 * @param {Object} options - Formatting options
 * @returns {string} Formatted text description
 */
function formatInventoryResult(inventoryResult, options = {}) {
  if (!inventoryResult || !inventoryResult.success) {
    return inventoryResult?.error || 'Could not retrieve inventory.';
  }

  const { showWeight = true, showValue = false, showSlots = true, compact = false } = options;
  const lines = [];

  switch (inventoryResult.subcommand) {
    case SUBCOMMAND_TYPES.ALL:
      lines.push(`=== ${inventoryResult.characterName}'s Inventory ===`);
      lines.push('');

      if (inventoryResult.count === 0) {
        lines.push('Your inventory is empty.');
      } else {
        // Group items by equipped status
        const equipped = inventoryResult.items.filter(i => i.equipped);
        const unequipped = inventoryResult.items.filter(i => !i.equipped);

        if (equipped.length > 0) {
          lines.push('-- Equipped --');
          for (const item of equipped) {
            lines.push('  ' + formatInventoryItem(item, { showSlot: false, showWeight, showValue }));
          }
          lines.push('');
        }

        if (unequipped.length > 0) {
          if (!compact) {
            lines.push('-- Inventory --');
          }
          for (const item of unequipped) {
            lines.push('  ' + formatInventoryItem(item, { showSlot: showSlots, showWeight, showValue }));
          }
          lines.push('');
        }
      }

      // Summary
      lines.push(`Items: ${inventoryResult.count}/${inventoryResult.slots.total} slots used`);
      lines.push(`Weight: ${inventoryResult.weight.totalWeight}/${inventoryResult.weight.maxWeight} lbs (${inventoryResult.weight.percentUsed}%)`);
      if (inventoryResult.weight.isOverweight) {
        lines.push('** You are overburdened! **');
      }
      break;

    case SUBCOMMAND_TYPES.EQUIPPED:
      lines.push(`=== ${inventoryResult.characterName}'s Equipment ===`);
      lines.push('');

      if (inventoryResult.count === 0) {
        lines.push('You have nothing equipped.');
      } else {
        for (const item of inventoryResult.items) {
          lines.push('  ' + formatInventoryItem(item, { showSlot: false, showWeight, showValue }));
        }
      }
      break;

    case SUBCOMMAND_TYPES.WEIGHT:
      lines.push(`=== ${inventoryResult.characterName}'s Encumbrance ===`);
      lines.push('');
      lines.push(`Total Weight: ${inventoryResult.weight.totalWeight}/${inventoryResult.weight.maxWeight} lbs`);
      lines.push(`Remaining Capacity: ${inventoryResult.weight.remainingCapacity} lbs`);
      lines.push(`Load: ${inventoryResult.weight.percentUsed}%`);
      lines.push('');

      if (Object.keys(inventoryResult.breakdown).length > 0) {
        lines.push('-- Weight by Type --');
        for (const [type, data] of Object.entries(inventoryResult.breakdown)) {
          lines.push(`  ${type}: ${data.weight} lbs (${data.count} items)`);
        }
      } else {
        lines.push('No items in inventory.');
      }
      break;

    case SUBCOMMAND_TYPES.TYPE:
      lines.push(`=== ${inventoryResult.characterName}'s ${inventoryResult.itemType} Items ===`);
      lines.push('');

      if (inventoryResult.count === 0) {
        lines.push(`You have no ${inventoryResult.itemType} items.`);
      } else {
        for (const item of inventoryResult.items) {
          lines.push('  ' + formatInventoryItem(item, { showSlot: showSlots, showWeight, showValue }));
        }
        lines.push('');
        lines.push(`Total: ${inventoryResult.count} ${inventoryResult.itemType} item(s)`);
      }
      break;

    default:
      lines.push('Unknown inventory display type.');
  }

  return lines.join('\n');
}

/**
 * Get all inventory command aliases
 * @returns {Array<string>} Array of inventory command aliases
 */
function getInventoryAliases() {
  return [...INVENTORY_ALIASES];
}

/**
 * Get all inventory prefixes
 * @returns {Array<string>} Array of inventory prefixes
 */
function getInventoryPrefixes() {
  return [...INVENTORY_PREFIXES];
}

/**
 * Get all known item types
 * @returns {Array<string>} Array of known item types
 */
function getKnownItemTypes() {
  return [...KNOWN_ITEM_TYPES];
}

/**
 * Add a custom inventory alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addInventoryAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!INVENTORY_ALIASES.includes(normalized)) {
    INVENTORY_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom inventory prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addInventoryPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!INVENTORY_PREFIXES.includes(normalized)) {
    INVENTORY_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a known item type for filtering
 * @param {string} type - New item type to add
 * @returns {boolean} True if added successfully
 */
function addKnownItemType(type) {
  if (!type || typeof type !== 'string') {
    return false;
  }

  const normalized = type.toLowerCase().trim();
  if (!KNOWN_ITEM_TYPES.includes(normalized)) {
    KNOWN_ITEM_TYPES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isInventoryCommand,
  parseInventoryCommand,

  // Execution functions
  executeInventory,
  executeInventoryCommand,
  executeFullInventory,
  executeEquippedInventory,
  executeWeightInventory,
  executeTypeFilteredInventory,

  // Formatting
  formatInventoryResult,
  formatInventoryItem,
  formatCurrency,

  // Alias management
  getInventoryAliases,
  getInventoryPrefixes,
  getKnownItemTypes,
  addInventoryAlias,
  addInventoryPrefix,
  addKnownItemType,

  // Constants (for reference)
  INVENTORY_ALIASES,
  INVENTORY_PREFIXES,
  SUBCOMMAND_TYPES,
  SUBCOMMAND_ALIASES,
  KNOWN_ITEM_TYPES
};
