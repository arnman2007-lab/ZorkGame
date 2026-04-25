/**
 * Support Ticket Service
 * Full ticket lifecycle for player support requests.
 */
const db = require('../database');

const STATUS_LABELS   = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed' };
const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };

async function createTicket({ characterId, characterName, category, categoryName, followUpType,
                               questId, questName, playerName, message }) {
  const result = await db.query(
    `INSERT INTO support_tickets
       (character_id, character_name, category, category_name, follow_up_type,
        quest_id, quest_name, player_name, message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [characterId, characterName, category, categoryName, followUpType || null,
     questId || null, questName || null, playerName || null, message]
  );
  return result.insertId;
}

async function getTicketsForCharacter(characterId, { resolved = false } = {}) {
  const statusFilter = resolved
    ? `status IN ('resolved', 'closed')`
    : `status IN ('open', 'in_progress')`;
  return db.query(
    `SELECT id, category_name, quest_name, player_name, message, status, priority,
            admin_name, admin_comment, thread_json, char_notified, created_at, updated_at
     FROM support_tickets
     WHERE character_id = ? AND ${statusFilter}
     ORDER BY created_at DESC`,
    [characterId]
  );
}

async function getUnreadCountForCharacter(characterId) {
  const row = await db.queryOne(
    'SELECT COUNT(*) AS cnt FROM support_tickets WHERE character_id = ? AND char_notified = 0',
    [characterId]
  );
  return row ? Number(row.cnt || 0) : 0;
}

async function markReadByCharacter(characterId) {
  await db.query(
    'UPDATE support_tickets SET char_notified = 1 WHERE character_id = ? AND char_notified = 0',
    [characterId]
  );
}

async function getAllTickets({ status = null, priority = null, limit = 50, offset = 0 } = {}) {
  const wheres = [];
  const vals   = [];
  if (status)   { wheres.push('status = ?');   vals.push(status); }
  if (priority) { wheres.push('priority = ?'); vals.push(priority); }
  const where = wheres.length ? 'WHERE ' + wheres.join(' AND ') : '';
  const safeLimit  = Math.min(parseInt(limit)  || 50, 200);
  const safeOffset = parseInt(offset) || 0;
  return db.query(
    `SELECT id, character_id, character_name, category_name, quest_name, player_name,
            message, status, priority, admin_name, admin_comment, thread_json,
            char_notified, admin_notified, created_at, updated_at
     FROM support_tickets ${where}
     ORDER BY
       FIELD(priority,'urgent','high','medium','low'),
       FIELD(status,'open','in_progress','resolved','closed'),
       updated_at DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    vals
  );
}

async function getOpenCount() {
  const row = await db.queryOne(
    "SELECT COUNT(*) AS cnt FROM support_tickets WHERE status IN ('open','in_progress')"
  );
  return row ? Number(row.cnt || 0) : 0;
}

async function getNewPlayerReplyCount() {
  const row = await db.queryOne(
    'SELECT COUNT(*) AS cnt FROM support_tickets WHERE admin_notified = 0'
  );
  return row ? Number(row.cnt || 0) : 0;
}

async function getTicketById(id) {
  return db.queryOne('SELECT * FROM support_tickets WHERE id = ?', [parseInt(id)]);
}

/**
 * Append a message to the ticket's thread_json.
 * from: 'player' | 'admin'
 */
async function addThreadMessage(id, { from, name, message }) {
  const ticket = await getTicketById(id);
  if (!ticket) throw new Error('Ticket not found');
  let thread = [];
  try { thread = ticket.thread_json ? (typeof ticket.thread_json === 'string' ? JSON.parse(ticket.thread_json) : ticket.thread_json) : []; } catch(e) {}
  thread.push({ from, name: String(name).slice(0, 100), message: String(message).slice(0, 2000), created_at: new Date().toISOString() });
  // If player replied, mark admin_notified=0; if admin replied, mark char_notified=0
  const notifyField = from === 'player' ? 'admin_notified = 0' : 'char_notified = 0';
  await db.query(
    `UPDATE support_tickets SET thread_json = ?, ${notifyField} WHERE id = ?`,
    [JSON.stringify(thread), parseInt(id)]
  );
  return thread;
}

async function markAdminRead(id) {
  await db.query('UPDATE support_tickets SET admin_notified = 1 WHERE id = ?', [parseInt(id)]);
}

async function updateTicket(id, { status, priority, adminComment, adminId, adminName }) {
  const sets = [];
  const vals = [];
  if (status !== undefined)       { sets.push('status = ?');        vals.push(status); }
  if (priority !== undefined)     { sets.push('priority = ?');      vals.push(priority); }
  if (adminComment !== undefined) { sets.push('admin_comment = ?'); vals.push(adminComment); }
  if (adminId !== undefined)      { sets.push('admin_id = ?');      vals.push(adminId); }
  if (adminName !== undefined)    { sets.push('admin_name = ?');    vals.push(adminName); }
  sets.push('char_notified = 0'); // player hasn't seen admin's update yet
  if (!sets.length) return;
  vals.push(parseInt(id));
  await db.query(`UPDATE support_tickets SET ${sets.join(', ')} WHERE id = ?`, vals);
}

module.exports = {
  createTicket, getTicketsForCharacter, getUnreadCountForCharacter,
  markReadByCharacter, getAllTickets, getOpenCount, getNewPlayerReplyCount,
  getTicketById, addThreadMessage, markAdminRead, updateTicket,
  STATUS_LABELS, PRIORITY_LABELS
};
