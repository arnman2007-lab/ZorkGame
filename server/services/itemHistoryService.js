/**
 * Item History Service
 * Audit log of item movements per character.
 * Used for support investigations and gold-farming detection.
 */
const db = require('../database');

/**
 * Log an item action.
 * @param {object} opts
 * @param {number} opts.characterId
 * @param {number} opts.itemId
 * @param {string} opts.itemName
 * @param {string} opts.action     — one of the ENUM values in item_history.action
 * @param {number} [opts.quantity]
 * @param {string} [opts.sourceType]
 * @param {number} [opts.sourceId]
 * @param {string} [opts.sourceName]
 * @param {number} [opts.goldValue]  copper equivalent
 * @param {string} [opts.notes]
 */
async function logAction({ characterId, itemId, itemName, action, quantity = 1,
                            sourceType = null, sourceId = null, sourceName = null,
                            goldValue = null, notes = null }) {
  try {
    await db.query(
      `INSERT INTO item_history
         (character_id, item_id, item_name, action, quantity, source_type, source_id, source_name, gold_value, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [characterId, itemId, String(itemName).slice(0, 200), action,
       parseInt(quantity) || 1, sourceType || null, sourceId || null,
       sourceName ? String(sourceName).slice(0, 200) : null,
       goldValue != null ? parseInt(goldValue) : null,
       notes ? String(notes).slice(0, 500) : null]
    );
  } catch (e) {
    console.error('[itemHistoryService] log failed:', e.message);
  }
}

/**
 * Get item history for a character, newest first.
 */
async function getHistory(characterId, { limit = 100, offset = 0 } = {}) {
  const safeLimit  = Math.min(parseInt(limit)  || 100, 500);
  const safeOffset = parseInt(offset) || 0;
  return db.query(
    `SELECT id, item_id, item_name, action, quantity, source_type, source_name,
            gold_value, notes, created_at
     FROM item_history
     WHERE character_id = ?
     ORDER BY created_at DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    [characterId]
  );
}

/**
 * Delete records older than retentionDays.
 * Called on server startup and periodically.
 */
async function cleanup(retentionDays = 30) {
  try {
    const result = await db.query(
      'DELETE FROM item_history WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)',
      [parseInt(retentionDays) || 30]
    );
    return result.affectedRows || 0;
  } catch (e) {
    console.error('[itemHistoryService] cleanup failed:', e.message);
    return 0;
  }
}

module.exports = { logAction, getHistory, cleanup };
