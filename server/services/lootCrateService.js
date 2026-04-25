'use strict';

/**
 * Loot Crate Service
 *
 * Manages loot crates dropped by defeated mobs. Crates hold a snapshot of
 * rolled items and currency and expire after a server-configured time.
 *
 * DB note: db.query() returns rows directly (not [rows, fields]).
 *          db.queryOne() returns a single row or null.
 */

const db = require('../database');
const bankService = require('./bankService');

// Conversion constants
const SILVER_TO_COPPER = 100;
const GOLD_TO_COPPER   = 10000;

/**
 * Roll loot from a mob's loot_json blob.
 *
 * Expected loot_json shape (all fields optional):
 * {
 *   currency: { copper:{min,max}, silver:{min,max}, gold:{min,max} },
 *   items: [ { item_id, chance, min_qty, max_qty }, ... ]
 * }
 *
 * Returns { items: [{item_id, quantity},...], currencyCopper: number }
 */
function generateLoot(lootJson) {
  const result = { items: [], currencyCopper: 0 };
  if (!lootJson) return result;

  let loot = lootJson;
  if (typeof loot === 'string') {
    try { loot = JSON.parse(loot); } catch (e) { return result; }
  }

  // ── Currency ────────────────────────────────────────────────────────────────
  const currency = loot.currency || {};
  let totalCopper = 0;

  if (currency.copper) {
    const min = Number(currency.copper.min) || 0;
    const max = Number(currency.copper.max) || 0;
    if (max >= min) totalCopper += Math.floor(Math.random() * (max - min + 1)) + min;
  }
  if (currency.silver) {
    const min = Number(currency.silver.min) || 0;
    const max = Number(currency.silver.max) || 0;
    if (max >= min) totalCopper += (Math.floor(Math.random() * (max - min + 1)) + min) * SILVER_TO_COPPER;
  }
  if (currency.gold) {
    const min = Number(currency.gold.min) || 0;
    const max = Number(currency.gold.max) || 0;
    if (max >= min) totalCopper += (Math.floor(Math.random() * (max - min + 1)) + min) * GOLD_TO_COPPER;
  }
  result.currencyCopper = totalCopper;

  // ── Items ───────────────────────────────────────────────────────────────────
  const itemDefs = Array.isArray(loot.items) ? loot.items : [];
  for (const def of itemDefs) {
    if (!def) continue;
    // Support both snake_case (item_id, min_qty, max_qty) and camelCase (itemId, quantityMin, quantityMax)
    const itemId = def.item_id || def.itemId;
    if (!itemId) continue;
    const minQty = Number(def.min_qty ?? def.quantityMin) || 1;
    const maxQty = Number(def.max_qty ?? def.quantityMax) || 1;
    // chance stored as 0–100 percentage OR 0.0–1.0 fraction — normalise to fraction
    let chance = typeof def.chance === 'number' ? def.chance : 100;
    if (chance > 1) chance = chance / 100;

    if (Math.random() < chance) {
      const qty = Math.floor(Math.random() * (maxQty - minQty + 1)) + minQty;
      result.items.push({ item_id: itemId, quantity: qty });
    }
  }

  return result;
}

/**
 * Insert a new loot crate into the DB.
 * Returns the created crate row (with id).
 */
async function createCrate(locationId, items, currencyCopper, mobName, despawnMinutes) {
  const itemsJson = JSON.stringify(Array.isArray(items) ? items : []);
  const result = await db.query(
    `INSERT INTO loot_crates (location_id, items_json, currency_copper, mob_name, expires_at)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [locationId, itemsJson, currencyCopper || 0, mobName || null, despawnMinutes || 5]
  );
  const crateId = result.insertId;
  return getCrate(crateId);
}

/**
 * Fetch a crate by id; returns null if not found.
 * Parses items_json into a JS array automatically.
 */
async function getCrate(crateId) {
  const row = await db.queryOne('SELECT * FROM loot_crates WHERE id = ?', [crateId]);
  if (!row) return null;
  return _parseCrate(row);
}

/**
 * Remove a single item from a crate by item_id.
 * If the crate becomes empty (no items AND no currency), deletes it and returns null.
 * Otherwise returns the updated crate.
 */
async function takeItem(crateId, itemId) {
  const crate = await getCrate(crateId);
  if (!crate) return null;

  const idx = crate.items.findIndex(i => i.item_id === itemId);
  if (idx === -1) return crate; // item not found, no change

  crate.items.splice(idx, 1);

  if (crate.items.length === 0 && crate.currency_copper === 0) {
    await db.query('DELETE FROM loot_crates WHERE id = ?', [crateId]);
    return null;
  }

  await db.query(
    'UPDATE loot_crates SET items_json = ? WHERE id = ?',
    [JSON.stringify(crate.items), crateId]
  );
  return crate;
}

/**
 * Give all items + currency to a character, then delete the crate.
 * Returns { items, currencyCopper }
 */
async function lootAll(crateId, characterId, dbConn) {
  const conn = dbConn || db;
  const crate = await getCrate(crateId);
  if (!crate) return { items: [], currencyCopper: 0 };

  // Add each item to the character's inventory
  for (const item of crate.items) {
    await _addItemToInventory(characterId, item.item_id, item.quantity, conn);
  }

  // Add currency — break into denominations via bankService
  if (crate.currency_copper > 0) {
    await bankService.addCopperToWallet(characterId, crate.currency_copper);
  }

  // Remove the crate
  await conn.query('DELETE FROM loot_crates WHERE id = ?', [crateId]);

  return { items: crate.items, currencyCopper: crate.currency_copper };
}

/**
 * Take only the currency from a crate; leave items behind.
 * If no items remain after taking currency, delete the crate.
 * Returns { deleted: true } or { deleted: false, crate }
 */
async function closeCrate(crateId, characterId, dbConn) {
  const conn = dbConn || db;
  const crate = await getCrate(crateId);
  if (!crate) return { deleted: true };

  // Take currency — break into denominations via bankService
  if (crate.currency_copper > 0) {
    await bankService.addCopperToWallet(characterId, crate.currency_copper);
    // Zero out currency in crate
    await conn.query('UPDATE loot_crates SET currency_copper = 0 WHERE id = ?', [crateId]);
    crate.currency_copper = 0;
  }

  if (crate.items.length === 0) {
    await conn.query('DELETE FROM loot_crates WHERE id = ?', [crateId]);
    return { deleted: true };
  }

  // Refresh crate data to return
  const updated = await getCrate(crateId);
  return { deleted: false, crate: updated };
}

/**
 * Take a single item from a crate and add it to the character's inventory.
 * If the crate becomes empty (no items and no currency), deletes it.
 * Returns { item, crateEmpty }
 */
async function takeOneItem(crateId, itemId, characterId, dbConn) {
  const conn = dbConn || db;
  const crate = await getCrate(crateId);
  if (!crate) return { item: null, crateEmpty: true };

  const itemIdNum = Number(itemId);
  const itemEntry = crate.items.find(i => i.item_id === itemIdNum);
  if (!itemEntry) return { item: null, crateEmpty: crate.items.length === 0 && crate.currency_copper === 0 };

  // Remove from crate items
  crate.items = crate.items.filter(i => i.item_id !== itemIdNum);
  await conn.query(
    'UPDATE loot_crates SET items_json = ? WHERE id = ?',
    [JSON.stringify(crate.items), crateId]
  );

  // Add to player inventory
  await _addItemToInventory(characterId, itemIdNum, itemEntry.quantity, conn);

  // Check if crate is now empty
  const empty = crate.items.length === 0 && crate.currency_copper === 0;
  if (empty) {
    await conn.query('DELETE FROM loot_crates WHERE id = ?', [crateId]);
  }

  return { item: itemEntry, crateEmpty: empty };
}

/**
 * Delete all crates past their expiry time.
 * Returns array of { id, location_id } for expired crates so callers can
 * broadcast removal events.
 */
async function deleteExpiredCrates() {
  const expired = await db.query(
    'SELECT id, location_id FROM loot_crates WHERE expires_at < NOW()'
  );
  if (!expired || expired.length === 0) return [];

  const ids = expired.map(r => r.id);
  await db.query('DELETE FROM loot_crates WHERE id IN (?)', [ids]);
  return expired.map(r => ({ id: r.id, location_id: r.location_id }));
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function _parseCrate(row) {
  let items = [];
  try {
    const raw = row.items_json;
    items = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : [];
    if (!Array.isArray(items)) items = [];
  } catch (e) { items = []; }
  return { ...row, items };
}

async function _addItemToInventory(characterId, itemId, quantity, conn) {
  const dbConn = conn || db;
  // Get the next available slot_position
  const slotRow = await dbConn.queryOne(
    'SELECT COALESCE(MAX(slot_position), -1) + 1 AS next_slot FROM inventory WHERE character_id = ? AND equipped = FALSE',
    [characterId]
  );
  const nextSlot = slotRow ? (slotRow.next_slot || 0) : 0;

  await dbConn.query(
    'INSERT INTO inventory (character_id, item_id, quantity, slot_position) VALUES (?, ?, ?, ?)',
    [characterId, itemId, quantity || 1, nextSlot]
  );
}

module.exports = {
  generateLoot,
  createCrate,
  getCrate,
  takeItem,
  lootAll,
  closeCrate,
  takeOneItem,
  deleteExpiredCrates
};
