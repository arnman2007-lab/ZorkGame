/**
 * Drop Command
 * Parses and executes the "drop" command to place items from inventory onto the ground
 */

const db = require('../database');
const inventoryService = require('../services/inventoryService');
const playerPositionService = require('../services/playerPositionService');

// Drop command aliases (single words that trigger without target)
const DROP_ALIASES = [
  'drop',
  'discard',
  'toss',
  'throw',
  'leave',
  'put'
];

// Drop prefixes (with trailing space to require a target)
const DROP_PREFIXES = [
  'drop ',
  'discard ',
  'toss ',
  'throw ',
  'leave ',
  'put down ',
  'put '
];

// Special targets
const DROP_ALL_TARGETS = ['all', 'everything', '*'];

/**
 * Check if input is a drop command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a drop command
 */
function isDropCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for drop prefixes with target
  for (const prefix of DROP_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for just the alias (will need a target, but is a drop attempt)
  for (const alias of DROP_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a drop command to determine what to drop
 * @param {string} input - Player input string
 * @returns {Object} Parse result with target information
 */
function parseDropCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isDrop: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isDrop: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands (drop [target])
  for (const prefix of DROP_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isDrop: true,
          hasTarget: false,
          error: 'What do you want to drop?',
          originalInput: input
        };
      }

      // Check for "drop all" command
      const isAll = DROP_ALL_TARGETS.includes(target);

      return {
        isDrop: true,
        hasTarget: true,
        target: target,
        isAll: isAll,
        originalInput: input
      };
    }
  }

  // Check for just the alias (no target)
  for (const alias of DROP_ALIASES) {
    if (normalized === alias) {
      return {
        isDrop: true,
        hasTarget: false,
        error: 'What do you want to drop?',
        originalInput: input
      };
    }
  }

  // Not a drop command
  return {
    isDrop: false,
    originalInput: input
  };
}

/**
 * Find an item in inventory by name
 * @param {number} characterId - ID of the character
 * @param {string} targetName - Name of the item to find
 * @returns {Promise<Object|null>} Inventory item data or null
 */
async function findItemInInventory(characterId, targetName) {
  const normalizedTarget = targetName.toLowerCase();

  // Get all inventory items for the character
  const items = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.slot_position, inv.equipped,
            i.name, i.description, i.type, i.weight, i.value_copper
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
     ORDER BY inv.slot_position ASC`,
    [characterId]
  );

  // Try exact match first
  let item = items.find(i => i.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!item) {
    item = items.find(i => i.name.toLowerCase().includes(normalizedTarget));
  }

  return item || null;
}

/**
 * Drop an item from inventory to the ground
 * @param {number} characterId - ID of the character dropping the item
 * @param {number} inventoryId - ID of the inventory entry
 * @param {number} locationId - ID of the current location
 * @param {number} quantity - Quantity to drop (defaults to all)
 * @returns {Promise<Object>} Result with success status and item details
 */
async function dropItemToGround(characterId, inventoryId, locationId, quantity = null) {
  // Get the inventory item details
  const inventoryItem = await db.queryOne(
    `SELECT inv.id, inv.item_id, inv.quantity, inv.equipped, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!inventoryItem) {
    return {
      success: false,
      error: 'Item not found in your inventory',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  // Cannot drop equipped items
  if (inventoryItem.equipped) {
    return {
      success: false,
      error: 'You must unequip the item before dropping it',
      errorCode: 'ITEM_EQUIPPED'
    };
  }

  // Determine how much to drop
  const quantityToDrop = quantity === null ? inventoryItem.quantity : Math.min(quantity, inventoryItem.quantity);

  if (quantityToDrop <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: 'INVALID_QUANTITY'
    };
  }

  // Check if item already exists on the ground at this location (for stacking)
  const existingGroundItem = await db.queryOne(
    `SELECT id, quantity FROM location_items
     WHERE location_id = ? AND item_id = ? AND (expires_at IS NULL OR expires_at > NOW())`,
    [locationId, inventoryItem.item_id]
  );

  // Use a transaction for the transfer
  await db.query('START TRANSACTION');

  try {
    if (existingGroundItem) {
      // Update existing ground item (add to stack)
      await db.query(
        'UPDATE location_items SET quantity = quantity + ? WHERE id = ?',
        [quantityToDrop, existingGroundItem.id]
      );
    } else {
      // Create new ground item
      await db.query(
        `INSERT INTO location_items (location_id, item_id, quantity, dropped_by_character_id, dropped_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [locationId, inventoryItem.item_id, quantityToDrop, characterId]
      );
    }

    // Update or remove the inventory item
    if (quantityToDrop >= inventoryItem.quantity) {
      // Remove completely from inventory
      await db.query('DELETE FROM inventory WHERE id = ?', [inventoryId]);
    } else {
      // Reduce quantity in inventory
      await db.query(
        'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
        [quantityToDrop, inventoryId]
      );
    }

    await db.query('COMMIT');

    return {
      success: true,
      itemId: inventoryItem.item_id,
      itemName: inventoryItem.name,
      itemType: inventoryItem.type,
      quantityDropped: quantityToDrop,
      remainingInInventory: inventoryItem.quantity - quantityToDrop,
      stacked: !!existingGroundItem
    };
  } catch (error) {
    await db.query('ROLLBACK');
    return {
      success: false,
      error: 'Failed to drop item',
      errorCode: 'DROP_FAILED',
      details: error.message
    };
  }
}

/**
 * Execute drop command for a single item
 * @param {number} characterId - ID of the character dropping
 * @param {string} targetName - Name of the item to drop
 * @param {Object} [options] - Options for the drop command
 * @param {number} [options.userId] - User ID for ownership validation
 * @returns {Promise<Object>} Result containing the drop result
 */
async function executeDrop(characterId, targetName, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!targetName || typeof targetName !== 'string' || targetName.trim().length === 0) {
    return {
      success: false,
      error: 'What do you want to drop?',
      errorCode: 'NO_TARGET'
    };
  }

  const target = targetName.trim();

  try {
    // Get character's current location
    const locationId = await playerPositionService.getCharacterLocationId(characterId);

    if (!locationId) {
      return {
        success: false,
        error: 'Character is not at a valid location',
        errorCode: 'INVALID_LOCATION'
      };
    }

    // Find the item in inventory
    const inventoryItem = await findItemInInventory(characterId, target);

    if (!inventoryItem) {
      return {
        success: false,
        error: `You don't have "${target}" in your inventory.`,
        errorCode: 'ITEM_NOT_FOUND',
        targetName: target
      };
    }

    // Drop the item
    const dropResult = await dropItemToGround(characterId, inventoryItem.inventory_id, locationId);

    if (!dropResult.success) {
      return dropResult;
    }

    return {
      success: true,
      characterId,
      locationId,
      item: {
        id: dropResult.itemId,
        name: dropResult.itemName,
        type: dropResult.itemType
      },
      quantityDropped: dropResult.quantityDropped,
      remainingInInventory: dropResult.remainingInInventory,
      stacked: dropResult.stacked,
      message: formatDropMessage(dropResult)
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while dropping the item',
      errorCode: 'DROP_ERROR'
    };
  }
}

/**
 * Execute drop all command (drop all unequipped items)
 * @param {number} characterId - ID of the character dropping
 * @param {Object} [options] - Options for the drop command
 * @returns {Promise<Object>} Result containing the drop all result
 */
async function executeDropAll(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    // Get character's current location
    const locationId = await playerPositionService.getCharacterLocationId(characterId);

    if (!locationId) {
      return {
        success: false,
        error: 'Character is not at a valid location',
        errorCode: 'INVALID_LOCATION'
      };
    }

    // Get all unequipped items in inventory
    const items = await db.query(
      `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.slot_position,
              i.name, i.type
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.character_id = ? AND inv.equipped = FALSE
       ORDER BY inv.slot_position ASC`,
      [characterId]
    );

    if (items.length === 0) {
      return {
        success: false,
        error: 'You have nothing to drop.',
        errorCode: 'NO_ITEMS'
      };
    }

    const results = {
      dropped: [],
      failed: [],
      totalDropped: 0,
      totalFailed: 0
    };

    // Try to drop each item
    for (const item of items) {
      const dropResult = await dropItemToGround(characterId, item.inventory_id, locationId);

      if (dropResult.success) {
        results.dropped.push({
          name: dropResult.itemName,
          quantity: dropResult.quantityDropped,
          stacked: dropResult.stacked
        });
        results.totalDropped++;
      } else {
        results.failed.push({
          name: item.name,
          reason: dropResult.error
        });
        results.totalFailed++;
      }
    }

    if (results.totalDropped === 0) {
      return {
        success: false,
        error: results.failed[0]?.reason || 'Could not drop any items',
        errorCode: 'DROP_ALL_FAILED',
        results
      };
    }

    return {
      success: true,
      characterId,
      locationId,
      results,
      message: formatDropAllMessage(results)
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while dropping items',
      errorCode: 'DROP_ERROR'
    };
  }
}

/**
 * Execute a drop command for a character using parsed command
 * @param {number} characterId - ID of the character dropping
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options for the drop command
 * @returns {Promise<Object>} Result containing the drop result or error
 */
async function executeDropCommand(characterId, input, options = {}) {
  const parsed = parseDropCommand(input);

  if (!parsed.isDrop) {
    return {
      success: false,
      isDropCommand: false,
      error: 'Not a drop command',
      errorCode: 'NOT_DROP_COMMAND'
    };
  }

  if (!parsed.hasTarget) {
    return {
      success: false,
      isDropCommand: true,
      error: parsed.error || 'What do you want to drop?',
      errorCode: 'NO_TARGET'
    };
  }

  let result;
  if (parsed.isAll) {
    result = await executeDropAll(characterId, options);
  } else {
    result = await executeDrop(characterId, parsed.target, options);
  }

  return {
    ...result,
    isDropCommand: true,
    originalInput: input,
    parsedTarget: parsed.target,
    wasAll: parsed.isAll
  };
}

// ==========================================
// Formatting Functions
// ==========================================

/**
 * Format a single drop result message
 * @param {Object} dropResult - Result from dropItemToGround
 * @returns {string} Formatted message
 */
function formatDropMessage(dropResult) {
  if (dropResult.quantityDropped === 1) {
    return `You drop ${dropResult.itemName}.`;
  }
  return `You drop ${dropResult.quantityDropped} ${dropResult.itemName}.`;
}

/**
 * Format drop all result message
 * @param {Object} results - Results from executeDropAll
 * @returns {string} Formatted message
 */
function formatDropAllMessage(results) {
  const lines = [];

  if (results.dropped.length === 1) {
    const item = results.dropped[0];
    if (item.quantity === 1) {
      lines.push(`You drop ${item.name}.`);
    } else {
      lines.push(`You drop ${item.quantity} ${item.name}.`);
    }
  } else if (results.dropped.length > 0) {
    lines.push('You drop:');
    for (const item of results.dropped) {
      if (item.quantity === 1) {
        lines.push(`  - ${item.name}`);
      } else {
        lines.push(`  - ${item.quantity} ${item.name}`);
      }
    }
  }

  if (results.failed.length > 0 && results.dropped.length > 0) {
    if (results.failed[0].reason.includes('equipped')) {
      lines.push('Some items are equipped and cannot be dropped.');
    }
  }

  return lines.join('\n');
}

/**
 * Format drop result for text output
 * @param {Object} dropResult - Result from executeDrop or executeDropAll
 * @returns {string} Formatted text
 */
function formatDropResult(dropResult) {
  if (!dropResult || !dropResult.success) {
    return dropResult?.error || 'You cannot drop that.';
  }

  return dropResult.message;
}

/**
 * Get all drop command aliases
 * @returns {Array<string>} Array of drop command aliases
 */
function getDropAliases() {
  return [...DROP_ALIASES];
}

/**
 * Get all drop prefixes
 * @returns {Array<string>} Array of drop prefixes
 */
function getDropPrefixes() {
  return [...DROP_PREFIXES];
}

/**
 * Add a custom drop alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addDropAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (normalized.length === 0) {
    return false;
  }

  if (!DROP_ALIASES.includes(normalized)) {
    DROP_ALIASES.push(normalized);
    // Also add prefix version
    const prefixVersion = normalized + ' ';
    if (!DROP_PREFIXES.includes(prefixVersion)) {
      DROP_PREFIXES.push(prefixVersion);
    }
    return true;
  }
  return false;
}

/**
 * Add a custom drop prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addDropPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  let normalized = prefix.toLowerCase().trim();
  if (normalized.length === 0) {
    return false;
  }

  // Ensure prefix ends with space
  if (!normalized.endsWith(' ')) {
    normalized += ' ';
  }

  if (!DROP_PREFIXES.includes(normalized)) {
    DROP_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isDropCommand,
  parseDropCommand,

  // Execution functions
  executeDrop,
  executeDropAll,
  executeDropCommand,

  // Low-level functions (exported for testing)
  findItemInInventory,
  dropItemToGround,

  // Formatting
  formatDropMessage,
  formatDropAllMessage,
  formatDropResult,

  // Alias management
  getDropAliases,
  getDropPrefixes,
  addDropAlias,
  addDropPrefix,

  // Constants
  DROP_ALIASES,
  DROP_PREFIXES,
  DROP_ALL_TARGETS
};
