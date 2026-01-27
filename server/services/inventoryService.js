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

module.exports = {
  getInventory,
  getInventoryItem,
  getEquippedItems,
  getInventoryByType,
  parseInventoryItem,
  calculateInventoryStats,
  hasItem,
  getInventoryCount
};
