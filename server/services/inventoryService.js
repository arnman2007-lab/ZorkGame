/**
 * Inventory Service
 * Handles inventory retrieval and management operations
 */

const db = require('../database');

/**
 * Get inventory for a specific character
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user (for ownership validation)
 * @returns {Promise<Object>} Inventory data with items or error object
 */
async function getInventory(characterId, userId) {
  if (!characterId || typeof characterId !== 'number' || isNaN(characterId)) {
    return { error: 'Invalid character ID', code: 'VALIDATION_ERROR' };
  }

  // Verify character exists and belongs to the user
  const character = await db.queryOne(
    'SELECT id, user_id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Fetch inventory items with full item details
  const items = await db.query(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      inv.slot_position,
      inv.created_at AS added_at,
      inv.updated_at,
      i.name,
      i.description,
      i.type,
      i.weight,
      i.value_copper,
      i.stats_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.character_id = ?
    ORDER BY inv.slot_position ASC, inv.created_at DESC`,
    [characterId]
  );

  // Parse stats_json for each item and calculate totals
  const parsedItems = items.map(item => parseInventoryItem(item));

  // Calculate inventory statistics
  const stats = calculateInventoryStats(parsedItems);

  return {
    characterId,
    characterName: character.name,
    items: parsedItems,
    count: parsedItems.length,
    stats
  };
}

/**
 * Get inventory item by inventory ID
 * @param {number} inventoryId - ID of the inventory entry
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user (for ownership validation)
 * @returns {Promise<Object>} Inventory item or error object
 */
async function getInventoryItem(inventoryId, characterId, userId) {
  if (!inventoryId || typeof inventoryId !== 'number' || isNaN(inventoryId)) {
    return { error: 'Invalid inventory ID', code: 'VALIDATION_ERROR' };
  }

  // Verify character exists and belongs to the user
  const character = await db.queryOne(
    'SELECT id, user_id FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Fetch the specific inventory item
  const item = await db.queryOne(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      inv.slot_position,
      inv.created_at AS added_at,
      inv.updated_at,
      i.name,
      i.description,
      i.type,
      i.weight,
      i.value_copper,
      i.stats_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return { error: 'Inventory item not found', code: 'NOT_FOUND' };
  }

  return parseInventoryItem(item);
}

/**
 * Get equipped items for a character
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user (for ownership validation)
 * @returns {Promise<Object>} Equipped items or error object
 */
async function getEquippedItems(characterId, userId) {
  if (!characterId || typeof characterId !== 'number' || isNaN(characterId)) {
    return { error: 'Invalid character ID', code: 'VALIDATION_ERROR' };
  }

  // Verify character exists and belongs to the user
  const character = await db.queryOne(
    'SELECT id, user_id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Fetch equipped items
  const items = await db.query(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      inv.slot_position,
      inv.created_at AS added_at,
      inv.updated_at,
      i.name,
      i.description,
      i.type,
      i.weight,
      i.value_copper,
      i.stats_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.character_id = ? AND inv.equipped = TRUE
    ORDER BY i.type ASC`,
    [characterId]
  );

  const parsedItems = items.map(item => parseInventoryItem(item));

  return {
    characterId,
    characterName: character.name,
    equippedItems: parsedItems,
    count: parsedItems.length
  };
}

/**
 * Get inventory items by type
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user
 * @param {string} itemType - Type of items to filter
 * @returns {Promise<Object>} Filtered items or error object
 */
async function getInventoryByType(characterId, userId, itemType) {
  if (!characterId || typeof characterId !== 'number' || isNaN(characterId)) {
    return { error: 'Invalid character ID', code: 'VALIDATION_ERROR' };
  }

  if (!itemType || typeof itemType !== 'string') {
    return { error: 'Item type is required', code: 'VALIDATION_ERROR' };
  }

  // Verify character exists and belongs to the user
  const character = await db.queryOne(
    'SELECT id, user_id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Fetch items filtered by type
  const items = await db.query(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      inv.slot_position,
      inv.created_at AS added_at,
      inv.updated_at,
      i.name,
      i.description,
      i.type,
      i.weight,
      i.value_copper,
      i.stats_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.character_id = ? AND i.type = ?
    ORDER BY inv.slot_position ASC, inv.created_at DESC`,
    [characterId, itemType.trim()]
  );

  const parsedItems = items.map(item => parseInventoryItem(item));

  return {
    characterId,
    characterName: character.name,
    itemType: itemType.trim(),
    items: parsedItems,
    count: parsedItems.length
  };
}

/**
 * Parse inventory item data from database format
 * @param {Object} item - Raw item data from database
 * @returns {Object} Parsed item object
 */
function parseInventoryItem(item) {
  let stats;
  try {
    stats = typeof item.stats_json === 'string'
      ? JSON.parse(item.stats_json)
      : item.stats_json || null;
  } catch (e) {
    stats = null;
  }

  // Calculate total weight for stacked items
  const totalWeight = parseFloat(item.weight) * item.quantity;

  // Calculate total value for stacked items
  const totalValue = item.value_copper * item.quantity;

  return {
    inventoryId: item.inventory_id,
    itemId: item.item_id,
    name: item.name,
    description: item.description,
    type: item.type,
    quantity: item.quantity,
    equipped: Boolean(item.equipped),
    slotPosition: item.slot_position,
    weight: parseFloat(item.weight),
    totalWeight,
    valueCopperEach: item.value_copper,
    totalValueCopper: totalValue,
    stats,
    addedAt: item.added_at,
    updatedAt: item.updated_at
  };
}

/**
 * Calculate inventory statistics
 * @param {Array} items - Array of parsed inventory items
 * @returns {Object} Inventory statistics
 */
function calculateInventoryStats(items) {
  let totalWeight = 0;
  let totalValue = 0;
  let equippedCount = 0;
  const typeBreakdown = {};

  for (const item of items) {
    totalWeight += item.totalWeight;
    totalValue += item.totalValueCopper;

    if (item.equipped) {
      equippedCount++;
    }

    // Count by type
    if (!typeBreakdown[item.type]) {
      typeBreakdown[item.type] = 0;
    }
    typeBreakdown[item.type] += item.quantity;
  }

  return {
    totalWeight: Math.round(totalWeight * 100) / 100, // Round to 2 decimal places
    totalValueCopper: totalValue,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    uniqueItems: items.length,
    equippedCount,
    typeBreakdown
  };
}

/**
 * Check if a character has a specific item in their inventory
 * @param {number} characterId - ID of the character
 * @param {number} itemId - ID of the item to check
 * @returns {Promise<Object>} { hasItem: boolean, quantity: number, inventoryId: number|null }
 */
async function hasItem(characterId, itemId) {
  const inventoryItem = await db.queryOne(
    `SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ?`,
    [characterId, itemId]
  );

  if (!inventoryItem) {
    return { hasItem: false, quantity: 0, inventoryId: null };
  }

  return {
    hasItem: true,
    quantity: inventoryItem.quantity,
    inventoryId: inventoryItem.id
  };
}

/**
 * Count total items in a character's inventory
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} { totalItems: number, uniqueItems: number }
 */
async function getInventoryCount(characterId) {
  const result = await db.queryOne(
    `SELECT
      COUNT(*) AS unique_items,
      COALESCE(SUM(quantity), 0) AS total_items
    FROM inventory
    WHERE character_id = ?`,
    [characterId]
  );

  return {
    totalItems: parseInt(result.total_items, 10) || 0,
    uniqueItems: parseInt(result.unique_items, 10) || 0
  };
}

// Default inventory size (50 slots as per MVP spec)
const DEFAULT_INVENTORY_SIZE = 50;

// Default max carry weight (in arbitrary weight units)
const DEFAULT_MAX_CARRY_WEIGHT = 100.0;

/**
 * Get the first available slot position in a character's inventory
 * @param {number} characterId - ID of the character
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<number|null>} First available slot position or null if full
 */
async function findFirstAvailableSlot(characterId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Get all occupied slot positions
  const occupiedSlots = await db.query(
    `SELECT slot_position FROM inventory
     WHERE character_id = ? AND slot_position IS NOT NULL
     ORDER BY slot_position ASC`,
    [characterId]
  );

  const occupiedSet = new Set(occupiedSlots.map(row => row.slot_position));

  // Find first available slot (0-indexed)
  for (let i = 0; i < maxSlots; i++) {
    if (!occupiedSet.has(i)) {
      return i;
    }
  }

  return null; // Inventory is full
}

/**
 * Get all available slot positions in a character's inventory
 * @param {number} characterId - ID of the character
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Array<number>>} Array of available slot positions
 */
async function getAvailableSlots(characterId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Get all occupied slot positions
  const occupiedSlots = await db.query(
    `SELECT slot_position FROM inventory
     WHERE character_id = ? AND slot_position IS NOT NULL`,
    [characterId]
  );

  const occupiedSet = new Set(occupiedSlots.map(row => row.slot_position));
  const available = [];

  for (let i = 0; i < maxSlots; i++) {
    if (!occupiedSet.has(i)) {
      available.push(i);
    }
  }

  return available;
}

/**
 * Check if a slot position is valid
 * @param {number} slotPosition - The slot position to validate
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {boolean} True if valid, false otherwise
 */
function isValidSlotPosition(slotPosition, maxSlots = DEFAULT_INVENTORY_SIZE) {
  return Number.isInteger(slotPosition) && slotPosition >= 0 && slotPosition < maxSlots;
}

/**
 * Check if a slot position is occupied
 * @param {number} characterId - ID of the character
 * @param {number} slotPosition - The slot position to check
 * @returns {Promise<Object|null>} Inventory item at slot or null if empty
 */
async function getItemAtSlot(characterId, slotPosition) {
  const item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped, inv.slot_position,
            inv.created_at AS added_at, inv.updated_at,
            i.name, i.description, i.type, i.weight, i.value_copper, i.stats_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.slot_position = ?`,
    [characterId, slotPosition]
  );

  return item ? parseInventoryItem(item) : null;
}

/**
 * Assign an item to a specific slot position
 * @param {number} inventoryId - ID of the inventory entry
 * @param {number} characterId - ID of the character
 * @param {number} slotPosition - Target slot position
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Object>} Result object with success or error
 */
async function assignSlot(inventoryId, characterId, slotPosition, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Validate slot position
  if (!isValidSlotPosition(slotPosition, maxSlots)) {
    return { error: `Invalid slot position. Must be between 0 and ${maxSlots - 1}`, code: 'VALIDATION_ERROR' };
  }

  // Verify the inventory item exists and belongs to the character
  const inventoryItem = await db.queryOne(
    'SELECT id, character_id, slot_position FROM inventory WHERE id = ?',
    [inventoryId]
  );

  if (!inventoryItem) {
    return { error: 'Inventory item not found', code: 'NOT_FOUND' };
  }

  if (inventoryItem.character_id !== characterId) {
    return { error: 'Item does not belong to this character', code: 'FORBIDDEN' };
  }

  // Check if the target slot is already occupied by a different item
  const existingItem = await db.queryOne(
    'SELECT id FROM inventory WHERE character_id = ? AND slot_position = ? AND id != ?',
    [characterId, slotPosition, inventoryId]
  );

  if (existingItem) {
    return { error: 'Slot is already occupied', code: 'SLOT_OCCUPIED' };
  }

  // Update the slot position
  await db.query(
    'UPDATE inventory SET slot_position = ? WHERE id = ?',
    [slotPosition, inventoryId]
  );

  return {
    success: true,
    inventoryId,
    slotPosition,
    previousSlot: inventoryItem.slot_position
  };
}

/**
 * Move an item to a new slot, optionally swapping with an existing item
 * @param {number} characterId - ID of the character
 * @param {number} fromSlot - Source slot position
 * @param {number} toSlot - Destination slot position
 * @param {number} userId - ID of the user (for ownership validation)
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Object>} Result object with success or error
 */
async function moveItem(characterId, fromSlot, toSlot, userId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Validate character ownership
  const character = await db.queryOne(
    'SELECT id, user_id FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Validate slot positions
  if (!isValidSlotPosition(fromSlot, maxSlots)) {
    return { error: `Invalid source slot. Must be between 0 and ${maxSlots - 1}`, code: 'VALIDATION_ERROR' };
  }

  if (!isValidSlotPosition(toSlot, maxSlots)) {
    return { error: `Invalid destination slot. Must be between 0 and ${maxSlots - 1}`, code: 'VALIDATION_ERROR' };
  }

  if (fromSlot === toSlot) {
    return { error: 'Source and destination slots are the same', code: 'VALIDATION_ERROR' };
  }

  // Get item in source slot
  const sourceItem = await db.queryOne(
    'SELECT id, item_id FROM inventory WHERE character_id = ? AND slot_position = ?',
    [characterId, fromSlot]
  );

  if (!sourceItem) {
    return { error: 'No item in source slot', code: 'NOT_FOUND' };
  }

  // Check if destination slot has an item (for swap)
  const destItem = await db.queryOne(
    'SELECT id, item_id FROM inventory WHERE character_id = ? AND slot_position = ?',
    [characterId, toSlot]
  );

  if (destItem) {
    // Swap items using temporary slot (null)
    // Step 1: Move source item to null temporarily
    await db.query('UPDATE inventory SET slot_position = NULL WHERE id = ?', [sourceItem.id]);
    // Step 2: Move dest item to source slot
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [fromSlot, destItem.id]);
    // Step 3: Move source item to dest slot
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, sourceItem.id]);

    return {
      success: true,
      action: 'swap',
      moved: { inventoryId: sourceItem.id, fromSlot, toSlot },
      swapped: { inventoryId: destItem.id, fromSlot: toSlot, toSlot: fromSlot }
    };
  } else {
    // Simple move to empty slot
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, sourceItem.id]);

    return {
      success: true,
      action: 'move',
      moved: { inventoryId: sourceItem.id, fromSlot, toSlot }
    };
  }
}

/**
 * Move an item by inventory ID to a specific slot
 * @param {number} inventoryId - ID of the inventory entry to move
 * @param {number} characterId - ID of the character
 * @param {number} toSlot - Destination slot position
 * @param {number} userId - ID of the user (for ownership validation)
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Object>} Result object with success or error
 */
async function moveItemById(inventoryId, characterId, toSlot, userId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Validate character ownership
  const character = await db.queryOne(
    'SELECT id, user_id FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Validate destination slot
  if (!isValidSlotPosition(toSlot, maxSlots)) {
    return { error: `Invalid destination slot. Must be between 0 and ${maxSlots - 1}`, code: 'VALIDATION_ERROR' };
  }

  // Get the source item
  const sourceItem = await db.queryOne(
    'SELECT id, item_id, slot_position FROM inventory WHERE id = ? AND character_id = ?',
    [inventoryId, characterId]
  );

  if (!sourceItem) {
    return { error: 'Inventory item not found', code: 'NOT_FOUND' };
  }

  const fromSlot = sourceItem.slot_position;

  if (fromSlot === toSlot) {
    return { error: 'Item is already in the destination slot', code: 'VALIDATION_ERROR' };
  }

  // Check if destination slot has an item (for swap)
  const destItem = await db.queryOne(
    'SELECT id, item_id FROM inventory WHERE character_id = ? AND slot_position = ?',
    [characterId, toSlot]
  );

  if (destItem) {
    // Swap items
    await db.query('UPDATE inventory SET slot_position = NULL WHERE id = ?', [sourceItem.id]);
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [fromSlot, destItem.id]);
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, sourceItem.id]);

    return {
      success: true,
      action: 'swap',
      moved: { inventoryId: sourceItem.id, fromSlot, toSlot },
      swapped: { inventoryId: destItem.id, fromSlot: toSlot, toSlot: fromSlot }
    };
  } else {
    // Simple move
    await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [toSlot, sourceItem.id]);

    return {
      success: true,
      action: 'move',
      moved: { inventoryId: sourceItem.id, fromSlot, toSlot }
    };
  }
}

/**
 * Auto-arrange inventory items to fill empty slots
 * @param {number} characterId - ID of the character
 * @param {number} userId - ID of the user (for ownership validation)
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Object>} Result object with success or error
 */
async function compactInventory(characterId, userId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  // Validate character ownership
  const character = await db.queryOne(
    'SELECT id, user_id FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (character.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Get all inventory items ordered by current slot position
  const items = await db.query(
    `SELECT id, slot_position FROM inventory
     WHERE character_id = ?
     ORDER BY slot_position ASC`,
    [characterId]
  );

  if (items.length === 0) {
    return { success: true, itemsMoved: 0 };
  }

  // Assign sequential slots starting from 0
  let itemsMoved = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i].slot_position !== i) {
      await db.query('UPDATE inventory SET slot_position = ? WHERE id = ?', [i, items[i].id]);
      itemsMoved++;
    }
  }

  return {
    success: true,
    itemsMoved,
    totalItems: items.length
  };
}

/**
 * Get slot occupancy map for a character's inventory
 * @param {number} characterId - ID of the character
 * @param {number} maxSlots - Maximum number of slots (default 50)
 * @returns {Promise<Object>} Object with slot information
 */
async function getSlotMap(characterId, maxSlots = DEFAULT_INVENTORY_SIZE) {
  const items = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.slot_position, i.name, i.type
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?`,
    [characterId]
  );

  const slotMap = {};
  let occupiedCount = 0;

  for (const item of items) {
    if (item.slot_position !== null) {
      slotMap[item.slot_position] = {
        inventoryId: item.inventory_id,
        itemId: item.item_id,
        name: item.name,
        type: item.type
      };
      occupiedCount++;
    }
  }

  return {
    slots: slotMap,
    maxSlots,
    occupiedCount,
    availableCount: maxSlots - occupiedCount,
    isFull: occupiedCount >= maxSlots
  };
}

/**
 * Calculate the total weight of a character's inventory
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} Object with totalWeight and maxWeight
 */
async function getInventoryWeight(characterId) {
  const result = await db.queryOne(
    `SELECT COALESCE(SUM(i.weight * inv.quantity), 0) AS total_weight
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?`,
    [characterId]
  );

  const totalWeight = parseFloat(result.total_weight) || 0;

  return {
    totalWeight: Math.round(totalWeight * 100) / 100, // Round to 2 decimal places
    maxWeight: DEFAULT_MAX_CARRY_WEIGHT,
    remainingCapacity: Math.round((DEFAULT_MAX_CARRY_WEIGHT - totalWeight) * 100) / 100,
    percentUsed: Math.round((totalWeight / DEFAULT_MAX_CARRY_WEIGHT) * 10000) / 100,
    isOverweight: totalWeight > DEFAULT_MAX_CARRY_WEIGHT
  };
}

/**
 * Check if adding an item would exceed weight limit
 * @param {number} characterId - ID of the character
 * @param {number} itemWeight - Weight of the item to add (single unit)
 * @param {number} quantity - Number of items to add (default 1)
 * @param {number} maxWeight - Optional custom max weight limit
 * @returns {Promise<Object>} Object with canCarry and weight details
 */
async function canCarryItem(characterId, itemWeight, quantity = 1, maxWeight = DEFAULT_MAX_CARRY_WEIGHT) {
  const weightInfo = await getInventoryWeight(characterId);
  const addedWeight = parseFloat(itemWeight) * quantity;
  const newTotalWeight = weightInfo.totalWeight + addedWeight;

  return {
    canCarry: newTotalWeight <= maxWeight,
    currentWeight: weightInfo.totalWeight,
    addedWeight: Math.round(addedWeight * 100) / 100,
    newTotalWeight: Math.round(newTotalWeight * 100) / 100,
    maxWeight,
    excessWeight: newTotalWeight > maxWeight
      ? Math.round((newTotalWeight - maxWeight) * 100) / 100
      : 0
  };
}

/**
 * Check if adding an item by ID would exceed weight limit
 * @param {number} characterId - ID of the character
 * @param {number} itemId - ID of the item in the items table
 * @param {number} quantity - Number of items to add (default 1)
 * @param {number} maxWeight - Optional custom max weight limit
 * @returns {Promise<Object>} Object with canCarry and weight details
 */
async function canCarryItemById(characterId, itemId, quantity = 1, maxWeight = DEFAULT_MAX_CARRY_WEIGHT) {
  // Get the item's weight
  const item = await db.queryOne(
    'SELECT weight, name FROM items WHERE id = ?',
    [itemId]
  );

  if (!item) {
    return {
      canCarry: false,
      error: 'Item not found',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  const result = await canCarryItem(characterId, item.weight, quantity, maxWeight);
  return {
    ...result,
    itemName: item.name,
    itemWeight: parseFloat(item.weight)
  };
}

/**
 * Get detailed weight breakdown by item type
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} Weight breakdown by type
 */
async function getWeightBreakdown(characterId) {
  const items = await db.query(
    `SELECT i.type, COALESCE(SUM(i.weight * inv.quantity), 0) AS type_weight, SUM(inv.quantity) AS item_count
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
     GROUP BY i.type`,
    [characterId]
  );

  const breakdown = {};
  let totalWeight = 0;

  for (const row of items) {
    const typeWeight = parseFloat(row.type_weight) || 0;
    breakdown[row.type] = {
      weight: Math.round(typeWeight * 100) / 100,
      count: parseInt(row.item_count, 10)
    };
    totalWeight += typeWeight;
  }

  return {
    breakdown,
    totalWeight: Math.round(totalWeight * 100) / 100,
    maxWeight: DEFAULT_MAX_CARRY_WEIGHT,
    remainingCapacity: Math.round((DEFAULT_MAX_CARRY_WEIGHT - totalWeight) * 100) / 100
  };
}

module.exports = {
  getInventory,
  getInventoryItem,
  getEquippedItems,
  getInventoryByType,
  parseInventoryItem,
  calculateInventoryStats,
  hasItem,
  getInventoryCount,
  // Slot management functions
  DEFAULT_INVENTORY_SIZE,
  findFirstAvailableSlot,
  getAvailableSlots,
  isValidSlotPosition,
  getItemAtSlot,
  assignSlot,
  moveItem,
  moveItemById,
  compactInventory,
  getSlotMap,
  // Weight management functions
  DEFAULT_MAX_CARRY_WEIGHT,
  getInventoryWeight,
  canCarryItem,
  canCarryItemById,
  getWeightBreakdown
};
