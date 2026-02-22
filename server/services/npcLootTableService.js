/**
 * NPC Loot Table Service
 * Defines loot tables per NPC type/id and generates random drops on kill
 */

/**
 * Loot result codes
 */
const LOOT_RESULTS = {
  SUCCESS: 'success',
  TABLE_NOT_FOUND: 'table_not_found',
  INVALID_DATA: 'invalid_data',
  INVALID_NPC: 'invalid_npc'
};

/**
 * Loot table events
 */
const LOOT_EVENTS = {
  TABLE_REGISTERED: 'table_registered',
  LOOT_GENERATED: 'loot_generated'
};

/**
 * Loot tables registry: tableId -> lootTable
 * lootTable = { id, npcId, entries: [{itemType, minQty, maxQty, chance, currency?}], currencyMin, currencyMax, guaranteedItems }
 * @type {Map<string, Object>}
 */
let lootTables = new Map();

/**
 * NPC loot table index: npcId -> tableId
 * @type {Map<number, string>}
 */
let npcLootIndex = new Map();

/**
 * Table ID counter
 */
let tableIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function generateTableId() {
  tableIdCounter++;
  return `loot_table_${tableIdCounter}`;
}

/**
 * Roll an integer in [min, max] inclusive using provided rng
 */
function rollRange(min, max, rng) {
  if (min === max) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Register a loot table for an NPC
 * @param {Object} data
 * @param {number} data.npcId - NPC definition ID this table applies to
 * @param {Object[]} [data.entries=[]] - chance-based loot entries
 * @param {string} data.entries[].itemType - item type string
 * @param {number} [data.entries[].minQty=1] - minimum drop quantity
 * @param {number} [data.entries[].maxQty=1] - maximum drop quantity
 * @param {number} data.entries[].chance - drop chance 0.0-1.0
 * @param {Object[]} [data.guaranteedItems=[]] - always dropped items {itemType, qty}
 * @param {number} [data.currencyMin=0] - minimum currency drop (0 = no currency)
 * @param {number} [data.currencyMax=0] - maximum currency drop
 * @returns {{ success: boolean, table?, errorCode?, reason? }}
 */
function registerLootTable(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Data is required', errorCode: LOOT_RESULTS.INVALID_DATA };
  }
  if (!Number.isInteger(data.npcId) || data.npcId <= 0) {
    return { success: false, reason: 'npcId must be a positive integer', errorCode: LOOT_RESULTS.INVALID_NPC };
  }

  const entries = Array.isArray(data.entries) ? data.entries : [];
  for (const entry of entries) {
    if (!entry.itemType || typeof entry.itemType !== 'string') {
      return { success: false, reason: 'Each entry must have an itemType string', errorCode: LOOT_RESULTS.INVALID_DATA };
    }
    if (typeof entry.chance !== 'number' || entry.chance < 0 || entry.chance > 1) {
      return { success: false, reason: `Entry "${entry.itemType}" chance must be 0.0-1.0`, errorCode: LOOT_RESULTS.INVALID_DATA };
    }
    const minQty = entry.minQty !== undefined ? entry.minQty : 1;
    const maxQty = entry.maxQty !== undefined ? entry.maxQty : 1;
    if (!Number.isInteger(minQty) || minQty < 1) {
      return { success: false, reason: `Entry "${entry.itemType}" minQty must be >= 1`, errorCode: LOOT_RESULTS.INVALID_DATA };
    }
    if (!Number.isInteger(maxQty) || maxQty < minQty) {
      return { success: false, reason: `Entry "${entry.itemType}" maxQty must be >= minQty`, errorCode: LOOT_RESULTS.INVALID_DATA };
    }
  }

  const guaranteedItems = Array.isArray(data.guaranteedItems) ? data.guaranteedItems : [];
  for (const gi of guaranteedItems) {
    if (!gi.itemType || typeof gi.itemType !== 'string') {
      return { success: false, reason: 'Guaranteed item must have itemType', errorCode: LOOT_RESULTS.INVALID_DATA };
    }
    if (!Number.isInteger(gi.qty) || gi.qty < 1) {
      return { success: false, reason: `Guaranteed item "${gi.itemType}" qty must be >= 1`, errorCode: LOOT_RESULTS.INVALID_DATA };
    }
  }

  const currencyMin = Number.isInteger(data.currencyMin) ? data.currencyMin : 0;
  const currencyMax = Number.isInteger(data.currencyMax) ? data.currencyMax : 0;
  if (currencyMin < 0 || currencyMax < currencyMin) {
    return { success: false, reason: 'currencyMax must be >= currencyMin >= 0', errorCode: LOOT_RESULTS.INVALID_DATA };
  }

  const id = generateTableId();
  const table = {
    id,
    npcId: data.npcId,
    entries: entries.map(e => ({
      itemType: e.itemType,
      minQty: e.minQty !== undefined ? e.minQty : 1,
      maxQty: e.maxQty !== undefined ? e.maxQty : 1,
      chance: e.chance
    })),
    guaranteedItems: guaranteedItems.map(gi => ({ itemType: gi.itemType, qty: gi.qty })),
    currencyMin,
    currencyMax
  };

  lootTables.set(id, table);
  npcLootIndex.set(data.npcId, id);

  emitEvent(LOOT_EVENTS.TABLE_REGISTERED, { tableId: id, npcId: data.npcId });
  return { success: true, table: { ...table, entries: [...table.entries], guaranteedItems: [...table.guaranteedItems] } };
}

/**
 * Get loot table by ID
 * @param {string} tableId
 * @returns {{ success: boolean, table?, errorCode?, reason? }}
 */
function getLootTable(tableId) {
  const table = lootTables.get(tableId);
  if (!table) {
    return { success: false, reason: `Loot table "${tableId}" not found`, errorCode: LOOT_RESULTS.TABLE_NOT_FOUND };
  }
  return { success: true, table: { ...table, entries: [...table.entries], guaranteedItems: [...table.guaranteedItems] } };
}

/**
 * Get loot table for an NPC by definition ID
 * @param {number} npcId
 * @returns {{ success: boolean, table?, errorCode?, reason? }}
 */
function getLootTableForNpc(npcId) {
  const tableId = npcLootIndex.get(npcId);
  if (!tableId) {
    return { success: false, reason: `No loot table for NPC ${npcId}`, errorCode: LOOT_RESULTS.TABLE_NOT_FOUND };
  }
  return getLootTable(tableId);
}

/**
 * Generate loot drops for an NPC kill
 * @param {number} npcId - NPC definition ID
 * @param {Object} [options={}]
 * @param {Function} [options.rng=Math.random] - injectable RNG (returns 0-1)
 * @param {number} [options.luckMultiplier=1.0] - multiplies all chances
 * @returns {{ success: boolean, drops?, currency?, errorCode?, reason? }}
 */
function generateLoot(npcId, options = {}) {
  if (!Number.isInteger(npcId) || npcId <= 0) {
    return { success: false, reason: 'npcId must be a positive integer', errorCode: LOOT_RESULTS.INVALID_NPC };
  }

  const tableResult = getLootTableForNpc(npcId);
  if (!tableResult.success) {
    return { success: true, drops: [], currency: 0 }; // No table = no loot, not an error
  }

  const table = tableResult.table;
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const luckMultiplier = typeof options.luckMultiplier === 'number' ? Math.max(0, options.luckMultiplier) : 1.0;

  const drops = [];

  // Guaranteed items
  for (const gi of table.guaranteedItems) {
    drops.push({ itemType: gi.itemType, qty: gi.qty, guaranteed: true });
  }

  // Chance-based entries
  for (const entry of table.entries) {
    const adjustedChance = Math.min(1, entry.chance * luckMultiplier);
    if (rng() <= adjustedChance) {
      const qty = rollRange(entry.minQty, entry.maxQty, rng);
      drops.push({ itemType: entry.itemType, qty, guaranteed: false });
    }
  }

  // Currency
  const currency = (table.currencyMin === 0 && table.currencyMax === 0)
    ? 0
    : rollRange(table.currencyMin, table.currencyMax, rng);

  emitEvent(LOOT_EVENTS.LOOT_GENERATED, { npcId, drops, currency });
  return { success: true, drops, currency };
}

/**
 * Get all registered loot tables
 * @returns {{ tables: Object[], total: number }}
 */
function getAllLootTables() {
  const tables = [...lootTables.values()].map(t => ({
    ...t,
    entries: [...t.entries],
    guaranteedItems: [...t.guaranteedItems]
  }));
  return { tables, total: tables.length };
}

/**
 * Check if an NPC has a loot table
 * @param {number} npcId
 * @returns {boolean}
 */
function hasLootTable(npcId) {
  return npcLootIndex.has(npcId);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  lootTables.clear();
  npcLootIndex.clear();
  eventListeners.clear();
  tableIdCounter = 0;
}

module.exports = {
  // Constants
  LOOT_RESULTS,
  LOOT_EVENTS,

  // Events
  on,
  off,

  // Table management
  registerLootTable,
  getLootTable,
  getLootTableForNpc,
  getAllLootTables,
  hasLootTable,

  // Loot generation
  generateLoot,

  // Testing
  reset
};
