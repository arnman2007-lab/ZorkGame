/**
 * Admin Alert Service
 * Creates and manages alerts for the admin dashboard.
 * Types: 'missing_quest_item', 'player_report', 'system'
 */
const db = require('../database');

async function createAlert(type, characterId, characterName, message, data) {
  try {
    await db.query(
      `INSERT INTO admin_alerts (type, character_id, character_name, message, data_json)
       VALUES (?, ?, ?, ?, ?)`,
      [type, characterId || null, characterName || null, message, data ? JSON.stringify(data) : null]
    );
  } catch (e) {
    console.error('[adminAlertService] Failed to create alert:', e.message);
  }
}

async function getAlerts({ unreadOnly = false, limit = 50 } = {}) {
  const where = unreadOnly ? 'WHERE is_read = 0' : '';
  const safeLimit = parseInt(limit) || 50;
  return db.query(
    `SELECT id, type, character_id, character_name, message, data_json, is_read, created_at
     FROM admin_alerts ${where}
     ORDER BY created_at DESC LIMIT ${safeLimit}`
  );
}

async function getUnreadCount() {
  const row = await db.queryOne('SELECT COUNT(*) AS cnt FROM admin_alerts WHERE is_read = 0');
  return row ? Number(row.cnt || 0) : 0;
}

async function markRead(id) {
  await db.query('UPDATE admin_alerts SET is_read = 1 WHERE id = ?', [id]);
}

async function markAllRead() {
  await db.query('UPDATE admin_alerts SET is_read = 1 WHERE is_read = 0');
}

async function deleteAlert(id) {
  await db.query('DELETE FROM admin_alerts WHERE id = ?', [id]);
}

module.exports = { createAlert, getAlerts, getUnreadCount, markRead, markAllRead, deleteAlert };
