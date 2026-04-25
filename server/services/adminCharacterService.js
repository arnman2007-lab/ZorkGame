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

  const spRow = await db.queryOne(
    'SELECT sp_total_earned, sp_spent FROM character_skill_points WHERE character_id = ?',
    [charId]
  );
  const skillPoints = spRow ? Math.max(0, (spRow.sp_total_earned || 0) - (spRow.sp_spent || 0)) : 0;

  return {
    ...char,
    skillPoints,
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
            i.value_copper, i.stats_json, i.rarity, i.icon, i.image_filename, i.max_stack_size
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
      inventoryId:     row.inventory_id,
      itemId:          row.item_id,
      name:            row.name,
      description:     row.description,
      type:            row.type,
      equipSlot:       row.equip_slot,
      equipmentSlot:   row.equipment_slot,
      slot:            row.slot_position,
      quantity:        row.quantity,
      equipped:        !!row.equipped,
      weight:          row.weight,
      valueCopperEach: row.value_copper,
      stats,
      rarity:          row.rarity,
      icon:            row.icon,
      imageFilename:   row.image_filename || null,
      maxStackSize:    row.max_stack_size,
    };
  });
  wsAdmin.sendToCharacter(charId, { type: 'inventory_update', items });
}

// ─── Give Item ────────────────────────────────────────────────────────────────

async function giveItem(charId, itemId, quantity) {
  quantity = Math.max(1, parseInt(quantity) || 1);
  const item = await db.queryOne('SELECT id, name, max_stack_size FROM items WHERE id=?', [itemId]);
  if (!item) return { success: false, error: 'Item not found' };

  const maxStack = item.max_stack_size || 1;

  // Insert in stacks of maxStack, each into its own slot
  let remaining = quantity;
  while (remaining > 0) {
    const slotRows = await db.query(
      'SELECT slot_position FROM inventory WHERE character_id=? AND slot_position IS NOT NULL ORDER BY slot_position ASC',
      [charId]
    );
    const usedSlots = new Set(slotRows.map(r => r.slot_position));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;

    const placeQty = Math.min(remaining, maxStack);
    await db.query(
      'INSERT INTO inventory (character_id, item_id, quantity, equipped, slot_position) VALUES (?,?,?,0,?)',
      [charId, itemId, placeQty, slot]
    );
    remaining -= placeQty;
  }

  wsAdmin.sendToCharacter(charId, { type: 'system', data: { text: `An admin has given you: ${item.name} x${quantity}` } });
  await pushInventoryToChar(charId);

  return { success: true, item: item.name, quantity };
}

// ─── Give Currency ────────────────────────────────────────────────────────────

async function giveCurrency(charId, copperAmount) {
  copperAmount = parseInt(copperAmount) || 0;
  if (copperAmount === 0) return { success: false, error: 'Amount must be non-zero' };

  const bankService = require('./bankService');
  if (copperAmount > 0) {
    await bankService.addCopperToWallet(charId, copperAmount);
  } else {
    // Negative = remove currency
    await bankService.deductCopperFromWallet(charId, Math.abs(copperAmount));
  }
  const char = await db.queryOne('SELECT currency_gold, currency_silver, currency_copper FROM characters WHERE id=?', [charId]);
  const total = ((char.currency_gold||0)*10000) + ((char.currency_silver||0)*100) + (char.currency_copper||0);
  const gold   = Math.floor(total / 10000);
  const silver = Math.floor((total % 10000) / 100);
  const copper = total % 100;
  wsAdmin.sendToCharacter(charId, { type: 'system', data: { text: `An admin has adjusted your currency.` } });
  return { success: true, newBalance: total, display: `${gold}g ${silver}s ${copper}c` };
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

// ─── Give Stat Points ─────────────────────────────────────────────────────────

async function giveStatPoints(charId, amount) {
  amount = parseInt(amount) || 0;
  if (amount === 0) return { success: false, error: 'Amount must be non-zero' };

  await db.query(
    'UPDATE characters SET stat_points = GREATEST(0, stat_points + ?) WHERE id = ?',
    [amount, charId]
  );
  const char = await db.queryOne('SELECT stat_points FROM characters WHERE id = ?', [charId]);
  wsAdmin.sendToCharacter(charId, {
    type: 'stat_update',
    data: { statPoints: char.stat_points || 0 }
  });
  return { success: true, statPoints: char.stat_points };
}

// ─── Give Skill Points ────────────────────────────────────────────────────────

async function giveSkillPoints(charId, amount) {
  amount = parseInt(amount) || 0;
  if (amount === 0) return { success: false, error: 'Amount must be non-zero' };

  await db.query(
    `INSERT INTO character_skill_points (character_id, sp_total_earned, sp_spent)
     VALUES (?, GREATEST(0, ?), 0)
     ON DUPLICATE KEY UPDATE sp_total_earned = GREATEST(0, sp_total_earned + ?)`,
    [charId, amount, amount]
  );
  const row = await db.queryOne(
    'SELECT sp_total_earned, sp_spent FROM character_skill_points WHERE character_id = ?',
    [charId]
  );
  const available = row ? Math.max(0, (row.sp_total_earned || 0) - (row.sp_spent || 0)) : 0;
  wsAdmin.sendToCharacter(charId, {
    type: 'stat_update',
    data: { skillPoints: available }
  });
  return { success: true, skillPoints: available };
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

// ── Character Changelog ────────────────────────────────────────────────────────

async function logChange(charId, adminId, adminUsername, action, details, reason) {
  try {
    await db.query(
      `INSERT INTO character_changelog (character_id, admin_id, admin_username, action, details_json, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [charId, adminId || 0, adminUsername || '', action, JSON.stringify(details || {}), reason || '']
    );
  } catch (e) {
    console.error('[changelog] Failed to log:', e.message);
  }
}

async function getChangelog(charId, { limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);
  return db.query(
    `SELECT id, admin_username, action, details_json, reason, created_at
     FROM character_changelog WHERE character_id = ?
     ORDER BY created_at DESC LIMIT ${lim} OFFSET ${off}`,
    [parseInt(charId)]
  );
}

// ── Completed Quests & Achievements ───────────────────────────────────────────

async function getCompletedQuests(charId) {
  return db.query(
    `SELECT q.id, q.name, q.description, q.quest_type, cq.completed_at, cq.status, cq.id AS cq_id
     FROM quests q
     JOIN character_quests cq ON cq.quest_id = q.id AND cq.character_id = ?
     WHERE cq.status IN ('completed', 'in_progress')
     ORDER BY cq.status ASC, cq.completed_at DESC`,
    [parseInt(charId)]
  );
}

async function getCompletedAchievements(charId) {
  return db.query(
    `SELECT a.id, a.name, a.description, a.category, ca.unlocked_at
     FROM achievements a
     JOIN character_achievements ca ON ca.achievement_id = a.id AND ca.character_id = ?
     WHERE ca.unlocked_at IS NOT NULL
     ORDER BY ca.unlocked_at DESC`,
    [parseInt(charId)]
  );
}

async function reopenQuest(charId, questId) {
  const cq = await db.queryOne(
    'SELECT id FROM character_quests WHERE character_id = ? AND quest_id = ?',
    [parseInt(charId), parseInt(questId)]
  );
  if (!cq) return { success: false, error: 'Quest record not found for this character' };
  // Delete the record so the character must re-accept from the quest giver NPC,
  // which triggers the correct flow (start items, dialogue, etc.)
  await db.query('DELETE FROM character_quests WHERE id = ?', [cq.id]);
  return { success: true };
}

async function abandonQuest(charId, questId) {
  const cq = await db.queryOne(
    'SELECT id FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = ?',
    [parseInt(charId), parseInt(questId), 'in_progress']
  );
  if (!cq) return { success: false, error: 'No active quest record found for this character' };
  await db.query('DELETE FROM character_quests WHERE id = ?', [cq.id]);
  return { success: true };
}

async function reopenAchievement(charId, achievementId) {
  const ca = await db.queryOne(
    'SELECT id FROM character_achievements WHERE character_id = ? AND achievement_id = ?',
    [parseInt(charId), parseInt(achievementId)]
  );
  if (!ca) return { success: false, error: 'Achievement record not found for this character' };
  await db.query(
    `UPDATE character_achievements SET unlocked_at=NULL, progress_json='{"count":0}', tracked=0 WHERE id=?`,
    [ca.id]
  );
  return { success: true };
}

module.exports = {
  listCharacters, getCharacter, sendWhisper,
  giveItem, giveCurrency, giveStatPoints, giveSkillPoints,
  removeInventoryItem, teleportCharacter,
  lockCharacter, unlockCharacter, isLocked,
  logChange, getChangelog,
  getCompletedQuests, getCompletedAchievements,
  reopenQuest, reopenAchievement, abandonQuest
};
