/**
 * Admin Class Service
 * Create, edit, and delete classes — persisted to the classes DB table.
 * The classes table is also read by classService.js (game-facing), so changes
 * here are immediately visible to character creation.
 */

const db = require('../database');
const EventEmitter = require('events');

const VALID_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma', 'health', 'mana', 'stamina'];

const CLASS_ERRORS = {
  NOT_FOUND: 'class_not_found',
  MISSING_NAME: 'name_required',
  INVALID_STARTING_STATS: 'invalid_starting_stats',
  INVALID_STARTING_SKILLS: 'invalid_starting_skills',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  CLASS_CREATED: 'CLASS_CREATED',
  CLASS_UPDATED: 'CLASS_UPDATED',
  CLASS_DELETED: 'CLASS_DELETED'
};

const emitter = new EventEmitter();

function parseClass(row) {
  if (!row) return null;
  let starting_stats = {};
  let starting_skills = [];
  try { starting_stats = typeof row.starting_stats_json === 'string' ? JSON.parse(row.starting_stats_json) : (row.starting_stats_json || {}); } catch (_) {}
  try { starting_skills = typeof row.starting_skills_json === 'string' ? JSON.parse(row.starting_skills_json) : (row.starting_skills_json || []); } catch (_) {}
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    starting_stats,
    starting_skills: Array.isArray(starting_skills) ? starting_skills : []
  };
}

function validateClass(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return CLASS_ERRORS.MISSING_NAME;
  }
  if (data.starting_stats !== undefined) {
    if (typeof data.starting_stats !== 'object' || Array.isArray(data.starting_stats) || data.starting_stats === null) {
      return CLASS_ERRORS.INVALID_STARTING_STATS;
    }
    for (const [key, val] of Object.entries(data.starting_stats)) {
      if (!VALID_STATS.includes(key) || typeof val !== 'number') {
        return CLASS_ERRORS.INVALID_STARTING_STATS;
      }
    }
  }
  if (data.starting_skills !== undefined) {
    if (!Array.isArray(data.starting_skills)) return CLASS_ERRORS.INVALID_STARTING_SKILLS;
    for (const skill of data.starting_skills) {
      if (typeof skill !== 'string' || !skill.trim()) return CLASS_ERRORS.INVALID_STARTING_SKILLS;
    }
  }
  return null;
}

async function createClass(actorAdminId, data) {
  const err = validateClass(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM classes WHERE name = ?', [name]);
  if (existing) return { success: false, error: CLASS_ERRORS.DUPLICATE_NAME };

  const starting_stats = data.starting_stats || {};
  const starting_skills = data.starting_skills || [];

  const result = await db.query(
    `INSERT INTO classes (name, description, starting_stats_json, starting_skills_json) VALUES (?, ?, ?, ?)`,
    [name, data.description || '', JSON.stringify(starting_stats), JSON.stringify(starting_skills)]
  );

  const cls = parseClass(await db.queryOne('SELECT * FROM classes WHERE id = ?', [result.insertId]));
  emitter.emit(EVENTS.CLASS_CREATED, { id: cls.id, name: cls.name, actorAdminId: String(actorAdminId) });
  return { success: true, class: cls };
}

async function updateClass(actorAdminId, classId, changes) {
  const row = await db.queryOne('SELECT * FROM classes WHERE id = ?', [classId]);
  if (!row) return { success: false, error: CLASS_ERRORS.NOT_FOUND };

  const current = parseClass(row);
  const merged = { ...current, ...changes };
  const err = validateClass(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== current.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM classes WHERE name = ? AND id != ?', [changes.name.trim(), classId]);
    if (dup) return { success: false, error: CLASS_ERRORS.DUPLICATE_NAME };
  }

  const name = (changes.name || current.name).trim();
  const description = changes.description !== undefined ? changes.description : current.description;
  const starting_stats = changes.starting_stats !== undefined ? changes.starting_stats : current.starting_stats;
  const starting_skills = changes.starting_skills !== undefined ? changes.starting_skills : current.starting_skills;

  await db.query(
    `UPDATE classes SET name = ?, description = ?, starting_stats_json = ?, starting_skills_json = ? WHERE id = ?`,
    [name, description, JSON.stringify(starting_stats), JSON.stringify(starting_skills), classId]
  );

  const cls = parseClass(await db.queryOne('SELECT * FROM classes WHERE id = ?', [classId]));
  emitter.emit(EVENTS.CLASS_UPDATED, { id: classId, actorAdminId: String(actorAdminId) });
  return { success: true, class: cls };
}

async function deleteClass(actorAdminId, classId) {
  const row = await db.queryOne('SELECT id FROM classes WHERE id = ?', [classId]);
  if (!row) return { success: false, error: CLASS_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM classes WHERE id = ?', [classId]);
  emitter.emit(EVENTS.CLASS_DELETED, { id: classId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getClass(classId) {
  return parseClass(await db.queryOne('SELECT * FROM classes WHERE id = ?', [classId]));
}

async function listClasses({ search = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, Math.floor(Number(limit)));
  const off = Math.max(0, Math.floor(Number(offset)));
  const q = search ? `%${search}%` : '%';
  const rows = await db.query(
    `SELECT * FROM classes WHERE name LIKE ? OR description LIKE ? ORDER BY name ASC LIMIT ${lim} OFFSET ${off}`,
    [q, q]
  );
  return rows.map(parseClass);
}

async function countClasses(search = '') {
  const q = search ? `%${search}%` : '%';
  const [{ total }] = await db.query(
    'SELECT COUNT(*) AS total FROM classes WHERE name LIKE ? OR description LIKE ?', [q, q]
  );
  return total;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  CLASS_ERRORS,
  EVENTS,
  VALID_STATS,
  createClass,
  updateClass,
  deleteClass,
  getClass,
  listClasses,
  countClasses,
  on,
  off
};
