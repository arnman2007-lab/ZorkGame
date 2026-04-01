/**
 * Admin Race Service
 * Create, edit, and delete races — persisted to the races DB table.
 * The races table is also read by raceService.js (game-facing), so changes
 * here are immediately visible to character creation.
 */

const db = require('../database');
const EventEmitter = require('events');

const VALID_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma', 'health', 'mana', 'stamina'];

const RACE_ERRORS = {
  NOT_FOUND: 'race_not_found',
  MISSING_NAME: 'name_required',
  INVALID_STAT_BONUSES: 'invalid_stat_bonuses',
  INVALID_AVAILABLE_CLASSES: 'invalid_available_classes',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  RACE_CREATED: 'RACE_CREATED',
  RACE_UPDATED: 'RACE_UPDATED',
  RACE_DELETED: 'RACE_DELETED'
};

const emitter = new EventEmitter();

function parseRace(row) {
  if (!row) return null;
  let stat_bonuses = {};
  let available_classes = [];
  try { stat_bonuses = typeof row.stat_bonuses_json === 'string' ? JSON.parse(row.stat_bonuses_json) : (row.stat_bonuses_json || {}); } catch (_) {}
  try { available_classes = typeof row.available_classes_json === 'string' ? JSON.parse(row.available_classes_json) : (row.available_classes_json || []); } catch (_) {}
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    stat_bonuses,
    available_classes: Array.isArray(available_classes) ? available_classes : []
  };
}

function validateRace(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return RACE_ERRORS.MISSING_NAME;
  }
  if (data.stat_bonuses !== undefined) {
    if (typeof data.stat_bonuses !== 'object' || Array.isArray(data.stat_bonuses) || data.stat_bonuses === null) {
      return RACE_ERRORS.INVALID_STAT_BONUSES;
    }
    for (const [key, val] of Object.entries(data.stat_bonuses)) {
      if (!VALID_STATS.includes(key) || typeof val !== 'number') {
        return RACE_ERRORS.INVALID_STAT_BONUSES;
      }
    }
  }
  if (data.available_classes !== undefined) {
    if (!Array.isArray(data.available_classes)) return RACE_ERRORS.INVALID_AVAILABLE_CLASSES;
    for (const cls of data.available_classes) {
      if (typeof cls !== 'string' || !cls.trim()) return RACE_ERRORS.INVALID_AVAILABLE_CLASSES;
    }
  }
  return null;
}

async function createRace(actorAdminId, data) {
  const err = validateRace(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM races WHERE name = ?', [name]);
  if (existing) return { success: false, error: RACE_ERRORS.DUPLICATE_NAME };

  const stat_bonuses = data.stat_bonuses || {};
  const available_classes = data.available_classes || [];

  const result = await db.query(
    `INSERT INTO races (name, description, stat_bonuses_json, available_classes_json) VALUES (?, ?, ?, ?)`,
    [name, data.description || '', JSON.stringify(stat_bonuses), JSON.stringify(available_classes)]
  );

  const race = parseRace(await db.queryOne('SELECT * FROM races WHERE id = ?', [result.insertId]));
  emitter.emit(EVENTS.RACE_CREATED, { id: race.id, name: race.name, actorAdminId: String(actorAdminId) });
  return { success: true, race };
}

async function updateRace(actorAdminId, raceId, changes) {
  const row = await db.queryOne('SELECT * FROM races WHERE id = ?', [raceId]);
  if (!row) return { success: false, error: RACE_ERRORS.NOT_FOUND };

  const current = parseRace(row);
  const merged = { ...current, ...changes };
  const err = validateRace(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== current.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM races WHERE name = ? AND id != ?', [changes.name.trim(), raceId]);
    if (dup) return { success: false, error: RACE_ERRORS.DUPLICATE_NAME };
  }

  const name = (changes.name || current.name).trim();
  const description = changes.description !== undefined ? changes.description : current.description;
  const stat_bonuses = changes.stat_bonuses !== undefined ? changes.stat_bonuses : current.stat_bonuses;
  const available_classes = changes.available_classes !== undefined ? changes.available_classes : current.available_classes;

  await db.query(
    `UPDATE races SET name = ?, description = ?, stat_bonuses_json = ?, available_classes_json = ? WHERE id = ?`,
    [name, description, JSON.stringify(stat_bonuses), JSON.stringify(available_classes), raceId]
  );

  const race = parseRace(await db.queryOne('SELECT * FROM races WHERE id = ?', [raceId]));
  emitter.emit(EVENTS.RACE_UPDATED, { id: raceId, actorAdminId: String(actorAdminId) });
  return { success: true, race };
}

async function deleteRace(actorAdminId, raceId) {
  const row = await db.queryOne('SELECT id FROM races WHERE id = ?', [raceId]);
  if (!row) return { success: false, error: RACE_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM races WHERE id = ?', [raceId]);
  emitter.emit(EVENTS.RACE_DELETED, { id: raceId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getRace(raceId) {
  return parseRace(await db.queryOne('SELECT * FROM races WHERE id = ?', [raceId]));
}

async function listRaces({ search = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, Math.floor(Number(limit)));
  const off = Math.max(0, Math.floor(Number(offset)));
  const q = search ? `%${search}%` : '%';
  const rows = await db.query(
    `SELECT * FROM races WHERE name LIKE ? OR description LIKE ? ORDER BY name ASC LIMIT ${lim} OFFSET ${off}`,
    [q, q]
  );
  return rows.map(parseRace);
}

async function countRaces(search = '') {
  const q = search ? `%${search}%` : '%';
  const [{ total }] = await db.query(
    'SELECT COUNT(*) AS total FROM races WHERE name LIKE ? OR description LIKE ?', [q, q]
  );
  return total;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  RACE_ERRORS,
  EVENTS,
  VALID_STATS,
  createRace,
  updateRace,
  deleteRace,
  getRace,
  listRaces,
  countRaces,
  on,
  off
};
