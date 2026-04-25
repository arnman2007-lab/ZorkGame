/**
 * Admin Quest Service — DB-backed
 * Create, edit, and delete quest templates.
 *
 * rewards_json shape:  { xp, gold, sp, items: [{name, quantity}] }
 * requirements_json:   { objectives: [{type, target, count, description}] }
 *
 * sp is also mirrored to the sp_reward column for the game engine.
 */

const db = require('../database');
const EventEmitter = require('events');

const QUEST_TYPES = ['kill', 'collection', 'delivery', 'exploration', 'escort', 'chain', 'daily', 'weekly', 'generic'];

const QUEST_ERRORS = {
  NOT_FOUND: 'quest_not_found',
  MISSING_NAME: 'name_required',
  INVALID_TYPE: 'invalid_quest_type',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  QUEST_CREATED: 'QUEST_CREATED',
  QUEST_UPDATED: 'QUEST_UPDATED',
  QUEST_DELETED: 'QUEST_DELETED',
  QUEST_CLAIMED: 'QUEST_CLAIMED'
};

const emitter = new EventEmitter();

// ── Helpers ───────────────────────────────────────────────────────────────────

function safeJson(val) {
  if (val == null) return null;
  if (typeof val === 'string') {
    try { JSON.parse(val); return val; } catch (e) { return null; }
  }
  return JSON.stringify(val);
}

function validateQuest(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return QUEST_ERRORS.MISSING_NAME;
  }
  if (data.quest_type && !QUEST_TYPES.includes(data.quest_type)) {
    return QUEST_ERRORS.INVALID_TYPE;
  }
  if (data.min_level !== undefined && (isNaN(parseInt(data.min_level)) || parseInt(data.min_level) < 1)) {
    return QUEST_ERRORS.INVALID_VALUE;
  }
  return null;
}

/** Pull sp out of rewards_json for the sp_reward column. */
function extractSpReward(rewards) {
  if (!rewards) return 0;
  const r = typeof rewards === 'string' ? JSON.parse(rewards) : rewards;
  return parseInt(r.sp || r.sp_reward || 0) || 0;
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

async function createQuest(actorAdminId, data) {
  const err = validateQuest(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const dup = await db.queryOne('SELECT id FROM quests WHERE name = ?', [name]);
  if (dup) return { success: false, error: QUEST_ERRORS.DUPLICATE_NAME };

  const rewardsJson = safeJson(data.rewards_json || {});
  const spReward = extractSpReward(data.rewards_json);

  const result = await db.query(
    `INSERT INTO quests
       (name, description, quest_type, min_level, repeatable, is_hidden, is_unique,
        requirements_json, rewards_json, sp_reward, npc_id, return_to_npc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.description || '',
      data.quest_type || 'generic',
      parseInt(data.min_level) || 1,
      data.repeatable ? 1 : 0,
      data.is_hidden  ? 1 : 0,
      data.is_unique  ? 1 : 0,
      safeJson(data.requirements_json || {}),
      rewardsJson,
      spReward,
      data.npc_id || null,
      data.return_to_npc ? 1 : 0
    ]
  );

  const quest = await _getRow(result.insertId);
  emitter.emit(EVENTS.QUEST_CREATED, { id: quest.id, name: quest.name, actorAdminId: String(actorAdminId) });
  return { success: true, quest };
}

async function updateQuest(actorAdminId, questId, changes) {
  const quest = await _getRow(questId);
  if (!quest) return { success: false, error: QUEST_ERRORS.NOT_FOUND };

  const merged = { ...quest, ...changes };
  const err = validateQuest(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== quest.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM quests WHERE name = ? AND id != ?', [changes.name.trim(), questId]);
    if (dup) return { success: false, error: QUEST_ERRORS.DUPLICATE_NAME };
  }

  const ALLOWED = ['name', 'description', 'quest_type', 'min_level', 'repeatable',
    'is_hidden', 'is_unique', 'requirements_json', 'rewards_json', 'npc_id', 'return_to_npc'];

  const setClauses = [];
  const values = [];

  for (const key of ALLOWED) {
    if (!(key in changes)) continue;
    if (key === 'name') {
      setClauses.push('name = ?'); values.push(changes.name.trim());
    } else if (key === 'requirements_json' || key === 'rewards_json') {
      setClauses.push(`${key} = ?`); values.push(safeJson(changes[key]));
    } else if (key === 'repeatable' || key === 'is_hidden' || key === 'is_unique' || key === 'return_to_npc') {
      setClauses.push(`${key} = ?`); values.push(changes[key] ? 1 : 0);
    } else {
      setClauses.push(`${key} = ?`); values.push(changes[key] === '' ? null : changes[key]);
    }
  }

  // Keep sp_reward column in sync
  if ('rewards_json' in changes) {
    setClauses.push('sp_reward = ?');
    values.push(extractSpReward(changes.rewards_json));
  }

  if (setClauses.length === 0) return { success: true, quest };

  values.push(questId);
  await db.query(`UPDATE quests SET ${setClauses.join(', ')} WHERE id = ?`, values);

  const updated = await _getRow(questId);
  emitter.emit(EVENTS.QUEST_UPDATED, { id: questId, actorAdminId: String(actorAdminId) });
  return { success: true, quest: updated };
}

async function deleteQuest(actorAdminId, questId) {
  const q = await db.queryOne('SELECT id FROM quests WHERE id = ?', [questId]);
  if (!q) return { success: false, error: QUEST_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM quests WHERE id = ?', [questId]);
  emitter.emit(EVENTS.QUEST_DELETED, { id: questId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getQuest(questId) {
  return await _getRow(questId);
}

async function listQuests({ search = '', quest_type = '', is_hidden = null, is_unique = null, limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);

  let sql = `SELECT id, name, quest_type, min_level, repeatable, is_hidden, is_unique,
                    completed_by_user_id, completed_by_username
             FROM quests WHERE 1=1`;
  const params = [];

  if (search) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (quest_type) { sql += ' AND quest_type = ?'; params.push(quest_type); }
  if (is_hidden !== null) { sql += ' AND is_hidden = ?'; params.push(is_hidden ? 1 : 0); }
  if (is_unique !== null) { sql += ' AND is_unique = ?'; params.push(is_unique ? 1 : 0); }

  sql += ` ORDER BY name ASC LIMIT ${lim} OFFSET ${off}`;
  return await db.query(sql, params);
}

async function countQuests(search = '', quest_type = '') {
  let sql = 'SELECT COUNT(*) AS cnt FROM quests WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (quest_type) { sql += ' AND quest_type = ?'; params.push(quest_type); }
  const row = await db.queryOne(sql, params);
  return row ? row.cnt : 0;
}

async function claimUniqueQuest(questId, userId, username) {
  const q = await db.queryOne('SELECT id, is_unique, completed_by_user_id FROM quests WHERE id = ?', [questId]);
  if (!q) return { success: false, error: QUEST_ERRORS.NOT_FOUND };
  if (!q.is_unique) return { success: false, error: 'not_unique_quest' };
  if (q.completed_by_user_id !== null) return { success: false, error: 'already_claimed' };

  await db.query(
    'UPDATE quests SET completed_by_user_id = ?, completed_by_username = ?, completed_at = NOW() WHERE id = ?',
    [userId, username || String(userId), questId]
  );
  emitter.emit(EVENTS.QUEST_CLAIMED, { questId, userId, username });
  return { success: true };
}

async function isUniqueClaimed(questId) {
  const q = await db.queryOne('SELECT completed_by_user_id FROM quests WHERE id = ?', [questId]);
  return q ? q.completed_by_user_id !== null : false;
}

// ── Internal ──────────────────────────────────────────────────────────────────

async function _getRow(questId) {
  const row = await db.queryOne(
    `SELECT q.*,
            COALESCE(n.name, '') AS npc_name
     FROM quests q
     LEFT JOIN npcs n ON n.id = q.npc_id
     WHERE q.id = ?`,
    [questId]
  );
  if (!row) return null;

  // Parse JSON columns
  if (row.requirements_json && typeof row.requirements_json === 'string') {
    try { row.requirements_json = JSON.parse(row.requirements_json); } catch (e) { row.requirements_json = {}; }
  }
  if (row.rewards_json && typeof row.rewards_json === 'string') {
    try { row.rewards_json = JSON.parse(row.rewards_json); } catch (e) { row.rewards_json = {}; }
  }
  return row;
}

function reset() { /* no-op for DB-backed service */ }
function on(event, listener)  { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  QUEST_TYPES, QUEST_ERRORS, EVENTS,
  createQuest, updateQuest, deleteQuest, getQuest, listQuests, countQuests,
  claimUniqueQuest, isUniqueClaimed,
  reset, on, off
};
