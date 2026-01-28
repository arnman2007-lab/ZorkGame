/**
 * Item Spawning Service
 * Handles item creation and distribution for admin tools and quest rewards
 */

const db = require('../database');
const inventoryService = require('./inventoryService');

// Spawn sources for tracking/auditing
const SPAWN_SOURCES = {
  ADMIN: 'admin',
  QUEST_REWARD: 'quest_reward',
  NPC_LOOT: 'npc_loot',
  SYSTEM: 'system',
  SHOP: 'shop',
  CRAFT: 'craft',
  TRADE: 'trade'
};

// Spawn target types
const SPAWN_TARGETS = {
  INVENTORY: 'inventory',
  GROUND: 'ground'
};

/**
 * Get item by ID with full details
 * @param {number} itemId - The item ID
 * @returns {Promise<Object|null>} Item data or null if not found
 */
async function getItemById(itemId) {
  if (!itemId || typeof itemId !== 'number' || isNaN(itemId) || itemId <= 0) {
    return null;
  }

  const item = await db.queryOne(
    `SELECT id, name, description, type, weight, value_copper, stats_json, max_stack_size
     FROM items WHERE id = ?`,
    [itemId]
  );

  if (!item) {
    return null;
  }

  // Parse stats_json if it's a string
  if (typeof item.stats_json === 'string') {
    try {
      item.stats_json = JSON.parse(item.stats_json);
    } catch (e) {
      item.stats_json = null;
    }
  }

  return item;
}

/**
 * Get item by name (case-insensitive)
 * @param {string} itemName - The item name
 * @returns {Promise<Object|null>} Item data or null if not found
 */
async function getItemByName(itemName) {
  if (!itemName || typeof itemName !== 'string') {
    return null;
  }

  const item = await db.queryOne(
    `SELECT id, name, description, type, weight, value_copper, stats_json, max_stack_size
     FROM items WHERE LOWER(name) = LOWER(?)`,
    [itemName.trim()]
  );

  if (!item) {
    return null;
  }

  // Parse stats_json if it's a string
  if (typeof item.stats_json === 'string') {
    try {
      item.stats_json = JSON.parse(item.stats_json);
    } catch (e) {
      item.stats_json = null;
    }
  }

  return item;
}

/**
 * Search for items by partial name match
 * @param {string} searchTerm - Partial name to search for
 * @param {number} limit - Maximum results to return (default 10)
 * @returns {Promise<Array>} Array of matching items
 */
async function searchItems(searchTerm, limit = 10) {
  if (!searchTerm || typeof searchTerm !== 'string') {
    return [];
  }

  const items = await db.query(
    `SELECT id, name, description, type, weight, value_copper, stats_json, max_stack_size
     FROM items WHERE LOWER(name) LIKE LOWER(?) LIMIT ?`,
    [`%${searchTerm.trim()}%`, limit]
  );

  return items.map(item => {
    if (typeof item.stats_json === 'string') {
      try {
        item.stats_json = JSON.parse(item.stats_json);
      } catch (e) {
        item.stats_json = null;
      }
    }
    return item;
  });
}

/**
 * Spawn item(s) into a character's inventory
 * @param {number} characterId - Target character ID
 * @param {number} itemId - Item to spawn
 * @param {number} quantity - Number of items to spawn (default 1)
 * @param {Object} options - Spawn options
 * @param {string} options.source - Source of the spawn (admin, quest_reward, etc.)
 * @param {number} options.sourceId - ID related to the source (quest ID, admin user ID, etc.)
 * @param {boolean} options.checkWeight - Whether to check weight limits (default true)
 * @param {boolean} options.checkSlots - Whether to check slot availability (default true)
 * @returns {Promise<Object>} Result object with success status
 */
async function spawnToInventory(characterId, itemId, quantity = 1, options = {}) {
  const {
    source = SPAWN_SOURCES.SYSTEM,
    sourceId = null,
    checkWeight = true,
    checkSlots = true
  } = options;

  // Validate inputs
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER_ID'
    };
  }

  if (!itemId || typeof itemId !== 'number' || itemId <= 0) {
    return {
      success: false,
      error: 'Invalid item ID',
      errorCode: 'INVALID_ITEM_ID'
    };
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: 'INVALID_QUANTITY'
    };
  }

  // Verify item exists
  const item = await getItemById(itemId);
  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  // Verify character exists
  const character = await db.queryOne(
    'SELECT id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  // Check weight limits if required
  if (checkWeight) {
    const weightResult = await inventoryService.canCarryItemById(characterId, itemId, quantity);
    if (weightResult && !weightResult.canCarry) {
      return {
        success: false,
        error: 'Character cannot carry this much weight',
        errorCode: 'TOO_HEAVY',
        details: {
          itemWeight: item.weight,
          quantity,
          totalWeight: parseFloat((item.weight * quantity).toFixed(2)),
          currentWeight: weightResult.currentWeight,
          maxWeight: weightResult.maxWeight
        }
      };
    }
  }

  // Use existing addItemToInventory which handles stacking
  const addResult = await inventoryService.addItemToInventory(characterId, itemId, quantity);

  if (!addResult.success) {
    return {
      success: false,
      error: addResult.error || 'Failed to add item to inventory',
      errorCode: addResult.errorCode || 'SPAWN_FAILED'
    };
  }

  return {
    success: true,
    characterId,
    characterName: character.name,
    itemId,
    itemName: item.name,
    quantity,
    added: addResult.added,
    totalAdded: addResult.totalAdded,
    slotsUsed: addResult.slotsUsed,
    source,
    sourceId,
    target: SPAWN_TARGETS.INVENTORY
  };
}

/**
 * Spawn item(s) at a location (on the ground)
 * @param {number} locationId - Target location ID
 * @param {number} itemId - Item to spawn
 * @param {number} quantity - Number of items to spawn (default 1)
 * @param {Object} options - Spawn options
 * @param {string} options.source - Source of the spawn (admin, npc_loot, etc.)
 * @param {number} options.sourceId - ID related to the source
 * @param {Date} options.expiresAt - When the item should expire/despawn (null for never)
 * @returns {Promise<Object>} Result object with success status
 */
async function spawnToLocation(locationId, itemId, quantity = 1, options = {}) {
  const {
    source = SPAWN_SOURCES.SYSTEM,
    sourceId = null,
    expiresAt = null
  } = options;

  // Validate inputs
  if (!locationId || typeof locationId !== 'number' || locationId <= 0) {
    return {
      success: false,
      error: 'Invalid location ID',
      errorCode: 'INVALID_LOCATION_ID'
    };
  }

  if (!itemId || typeof itemId !== 'number' || itemId <= 0) {
    return {
      success: false,
      error: 'Invalid item ID',
      errorCode: 'INVALID_ITEM_ID'
    };
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: 'INVALID_QUANTITY'
    };
  }

  // Verify item exists
  const item = await getItemById(itemId);
  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  // Verify location exists
  const location = await db.queryOne(
    'SELECT id, title FROM locations WHERE id = ?',
    [locationId]
  );

  if (!location) {
    return {
      success: false,
      error: 'Location not found',
      errorCode: 'LOCATION_NOT_FOUND'
    };
  }

  // Check if stackable items can be added to existing stack
  const maxStackSize = item.max_stack_size || 1;
  let locationItemId;

  if (maxStackSize > 1) {
    // Check for existing stack at location with room
    const existingStack = await db.queryOne(
      `SELECT id, quantity FROM location_items
       WHERE location_id = ? AND item_id = ? AND quantity < ?
       ORDER BY dropped_at ASC LIMIT 1`,
      [locationId, itemId, maxStackSize]
    );

    if (existingStack) {
      const canAdd = Math.min(quantity, maxStackSize - existingStack.quantity);
      await db.query(
        'UPDATE location_items SET quantity = quantity + ? WHERE id = ?',
        [canAdd, existingStack.id]
      );

      if (canAdd < quantity) {
        // Need to create additional stack(s) for remaining
        const remaining = quantity - canAdd;
        const result = await db.query(
          `INSERT INTO location_items (location_id, item_id, quantity, dropped_at, expires_at)
           VALUES (?, ?, ?, NOW(), ?)`,
          [locationId, itemId, remaining, expiresAt]
        );
        locationItemId = result.insertId;
      } else {
        locationItemId = existingStack.id;
      }
    } else {
      // No existing stack, create new
      const result = await db.query(
        `INSERT INTO location_items (location_id, item_id, quantity, dropped_at, expires_at)
         VALUES (?, ?, ?, NOW(), ?)`,
        [locationId, itemId, quantity, expiresAt]
      );
      locationItemId = result.insertId;
    }
  } else {
    // Non-stackable items - create individual entries
    const result = await db.query(
      `INSERT INTO location_items (location_id, item_id, quantity, dropped_at, expires_at)
       VALUES (?, ?, ?, NOW(), ?)`,
      [locationId, itemId, quantity, expiresAt]
    );
    locationItemId = result.insertId;
  }

  return {
    success: true,
    locationId,
    locationTitle: location.title,
    locationItemId,
    itemId,
    itemName: item.name,
    quantity,
    expiresAt,
    source,
    sourceId,
    target: SPAWN_TARGETS.GROUND
  };
}

/**
 * Spawn multiple different items to a character's inventory (for quest rewards, loot tables)
 * @param {number} characterId - Target character ID
 * @param {Array} items - Array of { itemId, quantity } objects
 * @param {Object} options - Spawn options
 * @returns {Promise<Object>} Result object with success status
 */
async function spawnMultipleToInventory(characterId, items, options = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      success: false,
      error: 'Items array is required',
      errorCode: 'INVALID_ITEMS'
    };
  }

  const results = {
    success: true,
    spawned: [],
    failed: [],
    totalItemsRequested: items.length,
    totalItemsSpawned: 0
  };

  for (const item of items) {
    const { itemId, quantity = 1 } = item;
    const result = await spawnToInventory(characterId, itemId, quantity, options);

    if (result.success) {
      results.spawned.push({
        itemId,
        itemName: result.itemName,
        quantity: result.totalAdded
      });
      results.totalItemsSpawned += result.totalAdded;
    } else {
      results.failed.push({
        itemId,
        quantity,
        error: result.error,
        errorCode: result.errorCode
      });
      results.success = false;
    }
  }

  return results;
}

/**
 * Spawn multiple different items at a location
 * @param {number} locationId - Target location ID
 * @param {Array} items - Array of { itemId, quantity } objects
 * @param {Object} options - Spawn options
 * @returns {Promise<Object>} Result object with success status
 */
async function spawnMultipleToLocation(locationId, items, options = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      success: false,
      error: 'Items array is required',
      errorCode: 'INVALID_ITEMS'
    };
  }

  const results = {
    success: true,
    spawned: [],
    failed: [],
    totalItemsRequested: items.length,
    totalItemsSpawned: 0
  };

  for (const item of items) {
    const { itemId, quantity = 1 } = item;
    const result = await spawnToLocation(locationId, itemId, quantity, options);

    if (result.success) {
      results.spawned.push({
        itemId,
        itemName: result.itemName,
        quantity
      });
      results.totalItemsSpawned += quantity;
    } else {
      results.failed.push({
        itemId,
        quantity,
        error: result.error,
        errorCode: result.errorCode
      });
      results.success = false;
    }
  }

  return results;
}

/**
 * Grant quest reward to a character
 * @param {number} characterId - Target character ID
 * @param {number} questId - Source quest ID
 * @param {Object} rewards - Rewards object { items: [{itemId, quantity}], currency: number }
 * @returns {Promise<Object>} Result object with success status
 */
async function grantQuestReward(characterId, questId, rewards) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER_ID'
    };
  }

  if (!questId || typeof questId !== 'number' || questId <= 0) {
    return {
      success: false,
      error: 'Invalid quest ID',
      errorCode: 'INVALID_QUEST_ID'
    };
  }

  if (!rewards || typeof rewards !== 'object') {
    return {
      success: false,
      error: 'Invalid rewards object',
      errorCode: 'INVALID_REWARDS'
    };
  }

  const result = {
    success: true,
    characterId,
    questId,
    itemsGranted: [],
    itemsFailed: [],
    currencyGranted: 0
  };

  // Grant items if specified
  if (rewards.items && Array.isArray(rewards.items) && rewards.items.length > 0) {
    const itemsResult = await spawnMultipleToInventory(characterId, rewards.items, {
      source: SPAWN_SOURCES.QUEST_REWARD,
      sourceId: questId,
      checkWeight: false // Quest rewards bypass weight limits
    });

    result.itemsGranted = itemsResult.spawned;
    result.itemsFailed = itemsResult.failed;

    if (itemsResult.failed.length > 0) {
      result.success = false;
    }
  }

  // Grant currency if specified (placeholder - currency system not yet implemented)
  if (rewards.currency && typeof rewards.currency === 'number' && rewards.currency > 0) {
    // TODO: Implement currency granting when currency system is ready
    result.currencyGranted = rewards.currency;
    // For now, just track the amount - actual granting will happen when currency is implemented
  }

  return result;
}

/**
 * Admin spawn command handler
 * @param {number} adminUserId - Admin user performing the action
 * @param {Object} spawnRequest - Spawn request details
 * @param {string} spawnRequest.target - 'inventory' or 'ground'
 * @param {number} spawnRequest.targetId - characterId or locationId
 * @param {number|string} spawnRequest.item - itemId or itemName
 * @param {number} spawnRequest.quantity - Number to spawn
 * @returns {Promise<Object>} Result object with success status
 */
async function adminSpawn(adminUserId, spawnRequest) {
  const { target, targetId, item, quantity = 1 } = spawnRequest;

  if (!adminUserId) {
    return {
      success: false,
      error: 'Admin user ID required',
      errorCode: 'UNAUTHORIZED'
    };
  }

  // Resolve item ID from name if necessary
  let itemId = item;
  let itemData = null;

  if (typeof item === 'string') {
    itemData = await getItemByName(item);
    if (!itemData) {
      return {
        success: false,
        error: `Item not found: ${item}`,
        errorCode: 'ITEM_NOT_FOUND'
      };
    }
    itemId = itemData.id;
  } else if (typeof item === 'number') {
    itemData = await getItemById(item);
    if (!itemData) {
      return {
        success: false,
        error: `Item not found with ID: ${item}`,
        errorCode: 'ITEM_NOT_FOUND'
      };
    }
  } else {
    return {
      success: false,
      error: 'Item must be an ID or name',
      errorCode: 'INVALID_ITEM'
    };
  }

  const options = {
    source: SPAWN_SOURCES.ADMIN,
    sourceId: adminUserId,
    checkWeight: false, // Admin spawns bypass weight limits
    checkSlots: true
  };

  if (target === SPAWN_TARGETS.INVENTORY || target === 'inventory') {
    return await spawnToInventory(targetId, itemId, quantity, options);
  } else if (target === SPAWN_TARGETS.GROUND || target === 'ground') {
    return await spawnToLocation(targetId, itemId, quantity, options);
  } else {
    return {
      success: false,
      error: 'Invalid spawn target. Use "inventory" or "ground"',
      errorCode: 'INVALID_TARGET'
    };
  }
}

/**
 * Check if an item exists in the database
 * @param {number} itemId - Item ID to check
 * @returns {Promise<boolean>} True if item exists
 */
async function itemExists(itemId) {
  if (!itemId || typeof itemId !== 'number' || itemId <= 0) {
    return false;
  }

  const result = await db.queryOne('SELECT id FROM items WHERE id = ?', [itemId]);
  return !!result;
}

/**
 * Get all items in the database (for admin item browser)
 * @param {Object} options - Query options
 * @param {string} options.type - Filter by item type
 * @param {number} options.limit - Max results (default 100)
 * @param {number} options.offset - Pagination offset (default 0)
 * @returns {Promise<Object>} Items and total count
 */
async function getAllItems(options = {}) {
  const { type = null, limit = 100, offset = 0 } = options;

  let query = 'SELECT id, name, description, type, weight, value_copper, stats_json, max_stack_size FROM items';
  let countQuery = 'SELECT COUNT(*) as total FROM items';
  const params = [];
  const countParams = [];

  if (type) {
    query += ' WHERE type = ?';
    countQuery += ' WHERE type = ?';
    params.push(type);
    countParams.push(type);
  }

  query += ' ORDER BY name ASC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const [items, countResult] = await Promise.all([
    db.query(query, params),
    db.queryOne(countQuery, countParams)
  ]);

  return {
    items: items.map(item => {
      if (typeof item.stats_json === 'string') {
        try {
          item.stats_json = JSON.parse(item.stats_json);
        } catch (e) {
          item.stats_json = null;
        }
      }
      return item;
    }),
    total: countResult ? countResult.total : 0,
    limit,
    offset
  };
}

/**
 * Get unique item types from the database
 * @returns {Promise<Array<string>>} Array of item type names
 */
async function getItemTypes() {
  const results = await db.query('SELECT DISTINCT type FROM items ORDER BY type ASC');
  return results.map(r => r.type);
}

module.exports = {
  // Constants
  SPAWN_SOURCES,
  SPAWN_TARGETS,

  // Item lookup functions
  getItemById,
  getItemByName,
  searchItems,
  itemExists,
  getAllItems,
  getItemTypes,

  // Single item spawn functions
  spawnToInventory,
  spawnToLocation,

  // Multiple item spawn functions
  spawnMultipleToInventory,
  spawnMultipleToLocation,

  // High-level spawn functions
  grantQuestReward,
  adminSpawn
};
