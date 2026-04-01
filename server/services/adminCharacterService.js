/**
 * Admin Character Management Service
 * Operations: list, view, whisper, give item/currency, remove item, teleport, lock/unlock.
 */

const db = require('../database');
const wsAdmin = require('../wsAdmin');

// ─── List / View ─────────────────────────────────────────────────────────────

async function listCharacters({ search = '', mapId = null, limit = 50, offset = 0 } = {}) {
  const params = [];
  let where = '1=1';

  if (search) {
    const q = `%${search}%`;
    where += ' AND (c.name LIKE ? OR u.username LIKE ?)';
    params.push(q, q);
  }
  if (mapId) {
    where += ' AND c.current_map = ?';
    params.push(Number(mapId));
  }

  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);
  const rows = await db.query(
    `SELECT c.id, c.name, c.race, c.class, c.level, c.current_map, c.x_coord, c.y_coord,
            c.is_locked, c.lock_expires_at, c.lock_reason,
            u.id AS user_id, u.username,
            m.name AS map_name
     FROM characters c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN maps m ON m.id = c.current_map
     WHERE ${where}
     ORDER BY c.name ASC
     LIMIT ${lim} OFFSET ${off}`,
    params
  );

  const countRows = await db.query(
    `SELECT COUNT(*) AS total FROM characters c JOIN users u ON u.id=c.user_id WHERE ${where}`,
    params
  );
  const total = countRows[0] ? countRows[0].total : 0;

  return { characters: rows.map(r => ({ ...r, online: wsAdmin.isOnline(r.id) })), total };
}

async function getCharacter(charId) {
  const char = await db.queryOne(
    `SELECT c.id, c.name, c.race, c.class, c.level, c.exp,
            c.max_health, c.health, c.max_mana, c.mana,
            c.strength, c.agility, c.intelligence, c.wisdom, c.constitution, c.charisma,
            c.stat_points, c.currency_copper,
            c.current_map, c.x_coord, c.y_coord,
            c.is_locked, c.lock_reason, c.lock_expires_at, c.locked_at, c.locked_by,
            c.created_at,
            u.id AS user_id, u.username, u.email,
            m.name AS map_name
     FROM characters c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN maps m ON m.id = c.current_map
     WHERE c.id = ?`,
    [charId]
  );
  if (!char) return null;

  const inventory = await db.query(
    `SELECT inv.id, inv.item_id, inv.quantity, inv.equipped, inv.equipment_slot,
            inv.current_durability, inv.slot_position,
            i.name, i.type, i.rarity, i.icon, i.max_durability, i.equip_slot,
            i.value_copper
     FROM inventory inv JOIN items i ON i.id = inv.item_id
     WHERE inv.character_id = ?
     ORDER BY inv.slot_position ASC, inv.id ASC`,
    [charId]
  );

  return {
    ...char,
    online: wsAdmin.isOnline(charId),
    inventory
  };
}

// ─── Whisper ─────────────────────────────────────────────────────────────────

async function sendWhisper(charId, message, adminUsername) {
  const sent = wsAdmin.sendToCharacter(charId, {
    type: 'output',
    data: {
      text: `[Admin ${adminUsername}]: ${message}`,
      style: 'admin-whisper'
    }
  });
  return { sent, online: wsAdmin.isOnline(charId) };
}

// ─── Push live inventory update to online character ───────────────────────────

async function pushInventoryToChar(charId) {
  if (!wsAdmin.isOnline(charId)) return;
  const rows = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.slot_position, inv.equipment_slot,
            i.name, i.description, i.type, i.equip_slot, i.weight,
            i.value_copper, i.stats_json, i.rarity, i.icon, i.max_stack_size
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
     ORDER BY inv.slot_position ASC`,
    [charId]
  );
  const items = rows.map(row => {
    let stats = null;
    try { stats = typeof row.stats_json === 'string' ? JSON.parse(row.stats_json) : row.stats_json || null; } catch(e) {}
    return {
      id: row.inventory_id,
      itemId: row.item_id,
      name: row.name,
      description: row.description,
      type: row.type,
      equipSlot: row.equip_slot,
      equipmentSlot: row.equipment_slot,
      slot: row.slot_position,
      quantity: row.quantity,
      equipped: !!row.equipped,
      weight: row.weight,
      valuCopper: row.value_copper,
      stats,
      rarity: row.rarity,
      icon: row.icon,
      maxStackSize: row.max_stack_size,
    };
  });
  wsAdmin.sendToCharacter(charId, { type: 'inventory_update', items });
}

// ─── Give Item ────────────────────────────────────────────────────────────────

async function giveItem(charId, itemId, quantity) {
  quantity = Math.max(1, parseInt(quantity) || 1);
  const item = await db.queryOne('SELECT id, name, max_stack_size FROM items WHERE id=?', [itemId]);
  if (!item) return { success: false, error: 'Item not found' };

  // Find next free slot
  const slotRows = await db.query(
    'SELECT slot_position FROM inventory WHERE character_id=? AND slot_position IS NOT NULL ORDER BY slot_position ASC',
    [charId]
  );
  const usedSlots = new Set(slotRows.map(r => r.slot_position));
  let slot = 0;
  while (usedSlots.has(slot)) slot++;

  await db.query(
    'INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position) VALUES (?,?,?,0,?)',
    [charId, itemId, quantity, slot]
  );

  wsAdmin.sendToCharacter(charId, { type: 'system', data: { text: `An admin has given you: ${item.name} x${quantity}` } });
  await pushInventoryToChar(charId);

  return { success: true, item: item.name, quantity };
}

// ─── Give Currency ────────────────────────────────────────────────────────────

async function giveCurrency(charId, copperAmount) {
  copperAmount = parseInt(copperAmount) || 0;
  if (copperAmount === 0) return { success: false, error: 'Amount must be non-zero' };

  await db.query(
    'UPDATE characters SET currency_copper = GREATEST(0, currency_copper + ?) WHERE id=?',
    [copperAmount, charId]
  );
  const char = await db.queryOne('SELECT currency_copper FROM characters WHERE id=?', [charId]);
  const gold = Math.floor((char.currency_copper || 0) / 100);
  const copper = (char.currency_copper || 0) % 100;
  wsAdmin.sendToCharacter(charId, { type: 'system', data: { text: `An admin has adjusted your currency.` } });
  return { success: true, newBalance: char.currency_copper, display: `${gold}g ${copper}c` };
}

// ─── Remove Inventory Item ────────────────────────────────────────────────────

async function removeInventoryItem(charId, inventoryId) {
  const inv = await db.queryOne(
    'SELECT inv.id, i.name FROM inventory inv JOIN items i ON i.id=inv.item_id WHERE inv.id=? AND inv.character_id=?',
    [inventoryId, charId]
  );
  if (!inv) return { success: false, error: 'Inventory entry not found' };

  await db.query('DELETE FROM inventory WHERE id=?', [inventoryId]);
  wsAdmin.sendToCharacter(charId, { type: 'system', data: { text: `An admin has removed an item from your inventory.` } });
  await pushInventoryToChar(charId);
  return { success: true, removedItem: inv.name };
}

// ─── Teleport ─────────────────────────────────────────────────────────────────

async function teleportCharacter(charId, mapId, x, y) {
  const map = await db.queryOne('SELECT id, name FROM maps WHERE id=?', [mapId]);
  if (!map) return { success: false, error: 'Map not found' };

  const loc = await db.queryOne(
    'SELECT id FROM locations WHERE map_id=? AND x_coord=? AND y_coord=?',
    [mapId, x, y]
  );
  if (!loc) return { success: false, error: `No location at (${x},${y}) on map ${map.name}` };

  await db.query(
    'UPDATE characters SET current_map=?, x_coord=?, y_coord=? WHERE id=?',
    [mapId, x, y, charId]
  );

  wsAdmin.sendToCharacter(charId, {
    type: 'output',
    data: { text: `[System]: You have been teleported by an admin.`, style: 'system' }
  });
  // Force a location refresh for the client
  wsAdmin.sendToCharacter(charId, { type: 'force_location_refresh' });

  return { success: true, map: map.name, x, y };
}

// ─── Lock / Unlock ────────────────────────────────────────────────────────────

async function lockCharacter(charId, reason, durationHours, adminUsername) {
  durationHours = parseFloat(durationHours);
  const expiresAt = isFinite(durationHours) && durationHours > 0
    ? new Date(Date.now() + durationHours * 3600000)
    : null;

  await db.query(
    `UPDATE characters SET is_locked=1, lock_reason=?, lock_expires_at=?, locked_at=NOW(), locked_by=? WHERE id=?`,
    [reason || 'Locked by admin', expiresAt, adminUsername, charId]
  );

  // Disconnect them from the game
  // Notify then forcibly close the connection from the server side
  wsAdmin.sendToCharacter(charId, {
    type: 'output',
    data: { text: `[System]: Your character has been locked by an admin. Reason: ${reason || 'No reason given'}`, style: 'error' }
  });
  setTimeout(() => {
    wsAdmin.sendToCharacter(charId, { type: 'force_disconnect' });
    // Close the WS server-side so the client is disconnected even if it ignores the message
    setTimeout(() => wsAdmin.closeCharacter(charId), 500);
  }, 2000);

  return { success: true, expiresAt };
}

async function unlockCharacter(charId) {
  await db.query(
    'UPDATE characters SET is_locked=0, lock_reason=NULL, lock_expires_at=NULL, locked_at=NULL, locked_by=NULL WHERE id=?',
    [charId]
  );
  return { success: true };
}

// Auto-expire locks: returns true if character is currently locked
async function isLocked(charId) {
  const char = await db.queryOne(
    'SELECT is_locked, lock_expires_at FROM characters WHERE id=?', [charId]
  );
  if (!char || !char.is_locked) return false;
  if (char.lock_expires_at && new Date(char.lock_expires_at) < new Date()) {
    await unlockCharacter(charId);
    return false;
  }
  return true;
}

module.exports = {
  listCharacters,
  getCharacter,
  sendWhisper,
  giveItem,
  giveCurrency,
  removeInventoryItem,
  teleportCharacter,
  lockCharacter,
  unlockCharacter,
  isLocked
};
