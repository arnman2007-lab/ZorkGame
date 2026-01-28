/**
 * Take Command
 * Parses and executes the "take" command to pick up items from the current location
 */

const db = require('../database');
const visibilityService = require('../services/visibilityService');
const inventoryService = require('../services/inventoryService');
const playerPositionService = require('../services/playerPositionService');

// Take command aliases (single words that trigger without target)
const TAKE_ALIASES = [
  'take',
  'get',
  'grab',
  'pickup',
  'pick',
  'collect',
  'loot'
];

// Take prefixes (with trailing space to require a target)
const TAKE_PREFIXES = [
  'take ',
  'get ',
  'grab ',
  'pickup ',
  'pick up ',
  'collect ',
  'loot '
];

// Special targets
const TAKE_ALL_TARGETS = ['all', 'everything', '*'];

/**
 * Check if input is a take command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a take command
 */
function isTakeCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for take prefixes with target
  for (const prefix of TAKE_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for just the alias (will need a target, but is a take attempt)
  for (const alias of TAKE_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a take command to determine what to take
 * @param {string} input - Player input string
 * @returns {Object} Parse result with target information
 */
function parseTakeCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isTake: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isTake: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands (take [target])
  for (const prefix of TAKE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isTake: true,
          hasTarget: false,
          error: 'What do you want to take?',
          originalInput: input
        };
      }

      // Check for "take all" command
      const isAll = TAKE_ALL_TARGETS.includes(target);

      return {
        isTake: true,
        hasTarget: true,
        target: target,
        isAll: isAll,
        originalInput: input
      };
    }
  }

  // Check for just the alias (no target)
  for (const alias of TAKE_ALIASES) {
    if (normalized === alias) {
      return {
        isTake: true,
        hasTarget: false,
        error: 'What do you want to take?',
        originalInput: input
      };
    }
  }

  // Not a take command
  return {
    isTake: false,
    originalInput: input
  };
}

/**
 * Find an item at the location by name
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Name of the item to find
 * @returns {Promise<Object|null>} Location item data or null
 */
async function findItemAtLocation(locationId, targetName) {
  const items = await visibilityService.getVisibleItems(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Try exact match first
  let item = items.find(i => i.itemName.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!item) {
    item = items.find(i => i.itemName.toLowerCase().includes(normalizedTarget));
  }

  return item || null;
}

/**
 * Take a single item from the ground and add to inventory
 * @param {number} characterId - ID of the character taking the item
 * @param {number} locationItemId - ID of the location_items entry
 * @param {number} quantity - Quantity to take (defaults to all)
 * @returns {Promise<Object>} Result with success status and item details
 */
async function takeItemFromGround(characterId, locationItemId, quantity = null) {
  // Get the location item details
  const locationItem = await db.queryOne(
    `SELECT li.id, li.location_id, li.item_id, li.quantity, li.dropped_by_character_id,
            i.name, i.description, i.type, i.weight, i.value_copper, i.stats_json
     FROM location_items li
     JOIN items i ON li.item_id = i.id
     WHERE li.id = ? AND (li.expires_at IS NULL OR li.expires_at > NOW())`,
    [locationItemId]
  );

  if (!locationItem) {
    return {
      success: false,
      error: 'Item not found or has expired',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  // Determine how much to take
  const quantityToTake = quantity === null ? locationItem.quantity : Math.min(quantity, locationItem.quantity);

  if (quantityToTake <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: 'INVALID_QUANTITY'
    };
  }

  // Find an available inventory slot
  const availableSlot = await inventoryService.findFirstAvailableSlot(characterId);

  if (availableSlot === null) {
    return {
      success: false,
      error: 'Your inventory is full',
      errorCode: 'INVENTORY_FULL'
    };
  }

  // Check if the item would exceed weight limit
  const weightCheck = await inventoryService.canCarryItem(
    characterId,
    locationItem.weight,
    quantityToTake
  );

  if (!weightCheck.canCarry) {
    return {
      success: false,
      error: `That would be too heavy to carry. You need ${weightCheck.addedWeight} capacity but only have ${Math.round((weightCheck.maxWeight - weightCheck.currentWeight) * 100) / 100} remaining.`,
      errorCode: 'TOO_HEAVY',
      weightDetails: weightCheck
    };
  }

  // Check if character already has this item in inventory (for potential stacking)
  const existingInventoryItem = await db.queryOne(
    'SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ?',
    [characterId, locationItem.item_id]
  );

  // Use a transaction for the transfer
  await db.query('START TRANSACTION');

  try {
    if (existingInventoryItem) {
      // Update existing inventory entry (add to stack)
      await db.query(
        'UPDATE inventory SET quantity = quantity + ? WHERE id = ?',
        [quantityToTake, existingInventoryItem.id]
      );
    } else {
      // Create new inventory entry
      await db.query(
        `INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position)
         VALUES (?, ?, ?, FALSE, ?)`,
        [characterId, locationItem.item_id, quantityToTake, availableSlot]
      );
    }

    // Update or remove the location item
    if (quantityToTake >= locationItem.quantity) {
      // Remove completely
      await db.query('DELETE FROM location_items WHERE id = ?', [locationItemId]);
    } else {
      // Reduce quantity
      await db.query(
        'UPDATE location_items SET quantity = quantity - ? WHERE id = ?',
        [quantityToTake, locationItemId]
      );
    }

    await db.query('COMMIT');

    return {
      success: true,
      itemId: locationItem.item_id,
      itemName: locationItem.name,
      itemType: locationItem.type,
      quantityTaken: quantityToTake,
      remainingOnGround: locationItem.quantity - quantityToTake,
      slotPosition: existingInventoryItem ? null : availableSlot,
      stacked: !!existingInventoryItem
    };
  } catch (error) {
    await db.query('ROLLBACK');
    return {
      success: false,
      error: 'Failed to pick up item',
      errorCode: 'TAKE_FAILED',
      details: error.message
    };
  }
}

/**
 * Execute take command for a single item
 * @param {number} characterId - ID of the character taking
 * @param {string} targetName - Name of the item to take
 * @param {Object} [options] - Options for the take command
 * @param {number} [options.userId] - User ID for ownership validation
 * @returns {Promise<Object>} Result containing the take result
 */
async function executeTake(characterId, targetName, options = {}) {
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
      error: 'What do you want to take?',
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

    // Find the item at the location
    const locationItem = await findItemAtLocation(locationId, target);

    if (!locationItem) {
      return {
        success: false,
        error: `You don't see "${target}" here.`,
        errorCode: 'ITEM_NOT_FOUND',
        targetName: target
      };
    }

    // Take the item
    const takeResult = await takeItemFromGround(characterId, locationItem.id);

    if (!takeResult.success) {
      return takeResult;
    }

    return {
      success: true,
      characterId,
      locationId,
      item: {
        id: takeResult.itemId,
        name: takeResult.itemName,
        type: takeResult.itemType
      },
      quantityTaken: takeResult.quantityTaken,
      remainingOnGround: takeResult.remainingOnGround,
      stacked: takeResult.stacked,
      message: formatTakeMessage(takeResult)
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while taking the item',
      errorCode: 'TAKE_ERROR'
    };
  }
}

/**
 * Execute take all command
 * @param {number} characterId - ID of the character taking
 * @param {Object} [options] - Options for the take command
 * @returns {Promise<Object>} Result containing the take all result
 */
async function executeTakeAll(characterId, options = {}) {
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

    // Get all items at the location
    const items = await visibilityService.getVisibleItems(locationId);

    if (items.length === 0) {
      return {
        success: false,
        error: 'There is nothing here to take.',
        errorCode: 'NO_ITEMS'
      };
    }

    const results = {
      taken: [],
      failed: [],
      totalTaken: 0,
      totalFailed: 0
    };

    // Try to take each item
    for (const item of items) {
      const takeResult = await takeItemFromGround(characterId, item.id);

      if (takeResult.success) {
        results.taken.push({
          name: takeResult.itemName,
          quantity: takeResult.quantityTaken,
          stacked: takeResult.stacked
        });
        results.totalTaken++;
      } else {
        results.failed.push({
          name: item.itemName,
          reason: takeResult.error
        });
        results.totalFailed++;

        // If inventory is full, stop trying
        if (takeResult.errorCode === 'INVENTORY_FULL') {
          break;
        }
      }
    }

    if (results.totalTaken === 0) {
      return {
        success: false,
        error: results.failed[0]?.reason || 'Could not pick up any items',
        errorCode: 'TAKE_ALL_FAILED',
        results
      };
    }

    return {
      success: true,
      characterId,
      locationId,
      results,
      message: formatTakeAllMessage(results)
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while taking items',
      errorCode: 'TAKE_ERROR'
    };
  }
}

/**
 * Execute a take command for a character using parsed command
 * @param {number} characterId - ID of the character taking
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options for the take command
 * @returns {Promise<Object>} Result containing the take result or error
 */
async function executeTakeCommand(characterId, input, options = {}) {
  const parsed = parseTakeCommand(input);

  if (!parsed.isTake) {
    return {
      success: false,
      isTakeCommand: false,
      error: 'Not a take command',
      errorCode: 'NOT_TAKE_COMMAND'
    };
  }

  if (!parsed.hasTarget) {
    return {
      success: false,
      isTakeCommand: true,
      error: parsed.error || 'What do you want to take?',
      errorCode: 'NO_TARGET'
    };
  }

  let result;
  if (parsed.isAll) {
    result = await executeTakeAll(characterId, options);
  } else {
    result = await executeTake(characterId, parsed.target, options);
  }

  return {
    ...result,
    isTakeCommand: true,
    originalInput: input,
    parsedTarget: parsed.target,
    wasAll: parsed.isAll
  };
}

// ==========================================
// Formatting Functions
// ==========================================

/**
 * Format a single take result message
 * @param {Object} takeResult - Result from takeItemFromGround
 * @returns {string} Formatted message
 */
function formatTakeMessage(takeResult) {
  if (takeResult.quantityTaken === 1) {
    return `You pick up ${takeResult.itemName}.`;
  }
  return `You pick up ${takeResult.quantityTaken} ${takeResult.itemName}.`;
}

/**
 * Format take all result message
 * @param {Object} results - Results from executeTakeAll
 * @returns {string} Formatted message
 */
function formatTakeAllMessage(results) {
  const lines = [];

  if (results.taken.length === 1) {
    const item = results.taken[0];
    if (item.quantity === 1) {
      lines.push(`You pick up ${item.name}.`);
    } else {
      lines.push(`You pick up ${item.quantity} ${item.name}.`);
    }
  } else if (results.taken.length > 0) {
    lines.push('You pick up:');
    for (const item of results.taken) {
      if (item.quantity === 1) {
        lines.push(`  - ${item.name}`);
      } else {
        lines.push(`  - ${item.quantity} ${item.name}`);
      }
    }
  }

  if (results.failed.length > 0 && results.taken.length > 0) {
    if (results.failed[0].reason.includes('full')) {
      lines.push('Your inventory is full. Some items remain on the ground.');
    }
  }

  return lines.join('\n');
}

/**
 * Format take result for text output
 * @param {Object} takeResult - Result from executeTake or executeTakeAll
 * @returns {string} Formatted text
 */
function formatTakeResult(takeResult) {
  if (!takeResult || !takeResult.success) {
    return takeResult?.error || 'You cannot take that.';
  }

  return takeResult.message;
}

/**
 * Get all take command aliases
 * @returns {Array<string>} Array of take command aliases
 */
function getTakeAliases() {
  return [...TAKE_ALIASES];
}

/**
 * Get all take prefixes
 * @returns {Array<string>} Array of take prefixes
 */
function getTakePrefixes() {
  return [...TAKE_PREFIXES];
}

/**
 * Add a custom take alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addTakeAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (normalized.length === 0) {
    return false;
  }

  if (!TAKE_ALIASES.includes(normalized)) {
    TAKE_ALIASES.push(normalized);
    // Also add prefix version
    const prefixVersion = normalized + ' ';
    if (!TAKE_PREFIXES.includes(prefixVersion)) {
      TAKE_PREFIXES.push(prefixVersion);
    }
    return true;
  }
  return false;
}

/**
 * Add a custom take prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addTakePrefix(prefix) {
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

  if (!TAKE_PREFIXES.includes(normalized)) {
    TAKE_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isTakeCommand,
  parseTakeCommand,

  // Execution functions
  executeTake,
  executeTakeAll,
  executeTakeCommand,

  // Low-level functions (exported for testing)
  findItemAtLocation,
  takeItemFromGround,

  // Formatting
  formatTakeMessage,
  formatTakeAllMessage,
  formatTakeResult,

  // Alias management
  getTakeAliases,
  getTakePrefixes,
  addTakeAlias,
  addTakePrefix,

  // Constants
  TAKE_ALIASES,
  TAKE_PREFIXES,
  TAKE_ALL_TARGETS
};
