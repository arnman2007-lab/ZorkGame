/**
 * Admin Achievement Service — DB-backed
 * Create, edit, and delete achievement definitions.
 *
 * requirements_json shape:
 *   { type: 'kill'|'gather'|'travel'|'death'|'craft', target_name: string|null, count: number }
 *
 * rewards_json shape:
 *   { xp: number, copper: number, sp: number }
 */

const db = require('../database');

const ACHIEVEMENT_TYPES = ['kill', 'gather', 'travel', 'death', 'craft'];

const ERRORS = {
  NOT_FOUND:      'achievement_not_found',
  MISSING_NAME:   'name_required',
  INVALID_TYPE:   'invalid_achievement_type',
  INVALID_COUNT:  'count_must_be_positive',
  DUPLICATE_NAME: 'duplicate_name'
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function safeJson(val) {
  if (val == null) return null;
  if (typeof val === 'string') {
    try { JSON.parse(val); return val; } catch (e) { return null; }
  }
  return JSON.stringify(val);
}

function validate(data) {
  if (!data.name || !data.name.trim()) return ERRORS.MISSING_NAME;
  const req = data.requirements_json;
  if (req) {
    const r = typeof req === 'string' ? JSON.parse(req) : req;
    if (r.type && !ACHIEVEMENT_TYPES.includes(r.type)) return ERRORS.INVALID_TYPE;
    if (r.count !== undefined && (isNaN(parseInt(r.count)) || parseInt(r.count) < 1)) return ERRORS.INVALID_COUNT;
  }
  return null;
}

async function _getRow(id) {
  return db.queryOne('SELECT * FROM achievements WHERE id = ?', [id]);
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

async function listAchievements({ search = '', type = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);

  let sql = 'SELECT id, name, description, category, points, is_hidden, requirements_json, rewards_json FROM achievements WHERE 1=1';
  const params = [];

  if (search) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (type) {
    sql += ' AND category = ?';
    params.push(type);
  }

  sql += ` ORDER BY name ASC LIMIT ${lim} OFFSET ${off}`;
  return db.query(sql, params);
}

async function countAchievements(search = '', type = '') {
  let sql = 'SELECT COUNT(*) AS total FROM achievements WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (type)   { sql += ' AND category = ?'; params.push(type); }
  const row = await db.queryOne(sql, params);
  return row ? row.total : 0;
}

async function getAchievement(id) {
  return _getRow(id);
}

async function createAchievement(actorAdminId, data) {
  const err = validate(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const dup = await db.queryOne('SELECT id FROM achievements WHERE name = ?', [name]);
  if (dup) return { success: false, error: ERRORS.DUPLICATE_NAME };

  const req  = typeof data.requirements_json === 'string' ? JSON.parse(data.requirements_json) : (data.requirements_json || {});
  const type = req.type || 'kill';
  const rewardsJson = safeJson(data.rewards_json || {});

  const result = await db.query(
    `INSERT INTO achievements (name, description, category, points, is_hidden, min_level, requirements_json, rewards_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.description || '',
      type,
      parseInt(data.points) || 10,
      data.is_hidden ? 1 : 0,
      parseInt(data.min_level) || 1,
      safeJson(req),
      rewardsJson
    ]
  );

  const achievement = await _getRow(result.insertId);
  return { success: true, achievement };
}

async function updateAchievement(actorAdminId, id, changes) {
  const existing = await _getRow(id);
  if (!existing) return { success: false, error: ERRORS.NOT_FOUND };

  const merged = { ...existing, ...changes };
  const err = validate(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM achievements WHERE name = ? AND id != ?', [changes.name.trim(), id]);
    if (dup) return { success: false, error: ERRORS.DUPLICATE_NAME };
  }

  const setClauses = [];
  const values = [];

  if ('name' in changes)              { setClauses.push('name = ?');              values.push(changes.name.trim()); }
  if ('description' in changes)       { setClauses.push('description = ?');       values.push(changes.description || ''); }
  if ('is_hidden' in changes)         { setClauses.push('is_hidden = ?');          values.push(changes.is_hidden ? 1 : 0); }
  if ('points' in changes)            { setClauses.push('points = ?');             values.push(parseInt(changes.points) || 10); }
  if ('min_level' in changes)         { setClauses.push('min_level = ?');          values.push(parseInt(changes.min_level) || 1); }

  if ('requirements_json' in changes) {
    const req = typeof changes.requirements_json === 'string' ? JSON.parse(changes.requirements_json) : changes.requirements_json;
    setClauses.push('requirements_json = ?'); values.push(safeJson(req));
    // Keep category column in sync with type
    if (req && req.type) { setClauses.push('category = ?'); values.push(req.type); }
  }

  if ('rewards_json' in changes) {
    setClauses.push('rewards_json = ?'); values.push(safeJson(changes.rewards_json));
  }

  if (setClauses.length === 0) return { success: true, achievement: existing };

  values.push(id);
  await db.query(`UPDATE achievements SET ${setClauses.join(', ')} WHERE id = ?`, values);

  const updated = await _getRow(id);
  return { success: true, achievement: updated };
}

async function deleteAchievement(actorAdminId, id) {
  const row = await db.queryOne('SELECT id FROM achievements WHERE id = ?', [id]);
  if (!row) return { success: false, error: ERRORS.NOT_FOUND };
  await db.query('DELETE FROM achievements WHERE id = ?', [id]);
  return { success: true };
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  ACHIEVEMENT_TYPES,
  ERRORS,
  listAchievements,
  countAchievements,
  getAchievement,
  createAchievement,
  updateAchievement,
  deleteAchievement
};
