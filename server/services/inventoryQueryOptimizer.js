/**
 * Inventory Query Optimizer
 *
 * Provides optimized versions of key inventory reads by collapsing the
 * two-query pattern (character ownership check + inventory fetch) into a
 * single LEFT JOIN query, halving the number of database round-trips for
 * the most frequently called inventory operations.
 *
 * Pattern replaced:
 *   1. SELECT … FROM characters WHERE id = ?          (ownership check)
 *   2. SELECT … FROM inventory JOIN items WHERE …     (data fetch)
 *
 * Optimized to:
 *   1. SELECT c.*, inv.*, i.* FROM characters c
 *      LEFT JOIN inventory inv ON …
 *      LEFT JOIN items i ON …
 *      WHERE c.id = ?
 */

const db = require('../database');
const {
  parseInventoryItem,
  calculateInventoryStats
} = require('./inventoryService');

// ── Common column list shared across optimized queries ────────────────────────

const INVENTORY_ITEM_COLUMNS = `
  inv.id        AS inventory_id,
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
  i.stats_json`;

// ── Helpers ───────────────────────────────────────────────────────────────────

function validateCharacterId(characterId) {
  if (!characterId || typeof characterId !== 'number' || isNaN(characterId)) {
    return { error: 'Invalid character ID', code: 'VALIDATION_ERROR' };
  }
  return null;
}

/**
 * Extract character info and inventory rows from a combined JOIN result.
 * Returns { character, items } or an error object.
 *
 * @param {Array}  rows   - raw rows from the optimized JOIN query
 * @param {number} userId - ID of the requesting user
 */
function extractFromRows(rows, userId) {
  if (!rows || rows.length === 0) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  const firstRow = rows[0];

  if (firstRow.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  // Filter out NULL inventory rows (character exists but has no items)
  const itemRows = rows.filter(row => row.inventory_id !== null);
  const items = itemRows.map(row => parseInventoryItem(row));

  return {
    character: {
      id: firstRow.char_id,
      name: firstRow.char_name
    },
    items
  };
}

// ── Optimized read functions ──────────────────────────────────────────────────

/**
 * Get full inventory for a character — single-query version.
 * Replaces two sequential DB calls in inventoryService.getInventory().
 *
 * @param {number} characterId
 * @param {number} userId
 * @returns {Promise<Object>} Inventory data or error object
 */
async function getInventoryOptimized(characterId, userId) {
  const validationError = validateCharacterId(characterId);
  if (validationError) return validationError;

  const rows = await db.query(
    `SELECT
      c.id AS char_id, c.name AS char_name, c.user_id,
      ${INVENTORY_ITEM_COLUMNS}
    FROM characters c
    LEFT JOIN inventory inv ON inv.character_id = c.id
    LEFT JOIN items i ON i.id = inv.item_id
    WHERE c.id = ?
    ORDER BY inv.slot_position ASC, inv.created_at DESC`,
    [characterId]
  );

  const result = extractFromRows(rows, userId);
  if (result.error) return result;

  const stats = calculateInventoryStats(result.items);

  return {
    characterId,
    characterName: result.character.name,
    items: result.items,
    count: result.items.length,
    stats
  };
}

/**
 * Get equipped items for a character — single-query version.
 * Replaces two sequential DB calls in inventoryService.getEquippedItems().
 *
 * @param {number} characterId
 * @param {number} userId
 * @returns {Promise<Object>} Equipped items or error object
 */
async function getEquippedItemsOptimized(characterId, userId) {
  const validationError = validateCharacterId(characterId);
  if (validationError) return validationError;

  const rows = await db.query(
    `SELECT
      c.id AS char_id, c.name AS char_name, c.user_id,
      ${INVENTORY_ITEM_COLUMNS}
    FROM characters c
    LEFT JOIN inventory inv ON inv.character_id = c.id AND inv.equipped = TRUE
    LEFT JOIN items i ON i.id = inv.item_id
    WHERE c.id = ?
    ORDER BY i.type ASC`,
    [characterId]
  );

  const result = extractFromRows(rows, userId);
  if (result.error) return result;

  return {
    characterId,
    characterName: result.character.name,
    equippedItems: result.items,
    count: result.items.length
  };
}

/**
 * Get inventory items filtered by type — single-query version.
 * Replaces two sequential DB calls in inventoryService.getInventoryByType().
 *
 * @param {number} characterId
 * @param {number} userId
 * @param {string} itemType
 * @returns {Promise<Object>} Filtered items or error object
 */
async function getInventoryByTypeOptimized(characterId, userId, itemType) {
  const validationError = validateCharacterId(characterId);
  if (validationError) return validationError;

  if (!itemType || typeof itemType !== 'string') {
    return { error: 'Item type is required', code: 'VALIDATION_ERROR' };
  }

  const rows = await db.query(
    `SELECT
      c.id AS char_id, c.name AS char_name, c.user_id,
      ${INVENTORY_ITEM_COLUMNS}
    FROM characters c
    LEFT JOIN inventory inv ON inv.character_id = c.id
    LEFT JOIN items i ON i.id = inv.item_id AND i.type = ?
    WHERE c.id = ?
    ORDER BY inv.slot_position ASC, inv.created_at DESC`,
    [itemType, characterId]
  );

  const result = extractFromRows(rows, userId);
  if (result.error) return result;

  return {
    characterId,
    characterName: result.character.name,
    itemType,
    items: result.items,
    count: result.items.length
  };
}

/**
 * Get a lightweight character + inventory summary in one aggregate query.
 * Useful for HUD/status bars that only need counts and weight, not full item data.
 *
 * @param {number} characterId
 * @param {number} userId
 * @returns {Promise<Object>} Summary or error object
 */
async function getCharacterInventorySummary(characterId, userId) {
  const validationError = validateCharacterId(characterId);
  if (validationError) return validationError;

  const row = await db.queryOne(
    `SELECT
      c.id   AS char_id,
      c.name AS char_name,
      c.user_id,
      c.level,
      c.health,
      c.mana,
      COUNT(inv.id)                              AS item_count,
      COALESCE(SUM(i.weight * inv.quantity), 0)  AS total_weight,
      COALESCE(SUM(i.value_copper * inv.quantity), 0) AS total_value_copper,
      SUM(CASE WHEN inv.equipped = TRUE THEN 1 ELSE 0 END) AS equipped_count
    FROM characters c
    LEFT JOIN inventory inv ON inv.character_id = c.id
    LEFT JOIN items i ON i.id = inv.item_id
    WHERE c.id = ?
    GROUP BY c.id`,
    [characterId]
  );

  if (!row) {
    return { error: 'Character not found', code: 'NOT_FOUND' };
  }

  if (row.user_id !== userId) {
    return { error: 'Not authorized to access this character', code: 'FORBIDDEN' };
  }

  return {
    characterId: row.char_id,
    characterName: row.char_name,
    level: row.level,
    health: row.health,
    mana: row.mana,
    inventory: {
      itemCount: row.item_count,
      equippedCount: row.equipped_count,
      totalWeight: parseFloat(row.total_weight),
      totalValueCopper: row.total_value_copper
    }
  };
}

module.exports = {
  getInventoryOptimized,
  getEquippedItemsOptimized,
  getInventoryByTypeOptimized,
  getCharacterInventorySummary
};
