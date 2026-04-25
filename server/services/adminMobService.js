/**
 * Admin Mob Service
 * Create, edit, and delete mobs (hostile creatures) — persisted to the mobs DB table.
 */

const db = require('../database');
const EventEmitter = require('events');

const MOB_TYPES = ['animal', 'monster', 'undead', 'elemental', 'humanoid', 'demon', 'construct', 'boss'];
const MOB_BEHAVIORS = ['passive', 'aggressive', 'defensive'];

const RESISTANCE_KEYS = ['blunt', 'slash', 'pierce', 'fire', 'cold', 'lightning', 'poison', 'magic', 'holy', 'shadow'];

const MOB_ERRORS = {
  NOT_FOUND:       'mob_not_found',
  MISSING_NAME:    'name_required',
  INVALID_TYPE:    'invalid_mob_type',
  INVALID_VALUE:   'invalid_value',
  DUPLICATE_NAME:  'duplicate_name',
  INVALID_LOCATION: 'invalid_location'
};

const EVENTS = {
  MOB_CREATED: 'MOB_CREATED',
  MOB_UPDATED: 'MOB_UPDATED',
  MOB_DELETED: 'MOB_DELETED'
};

const emitter = new EventEmitter();

function safeJson(val) {
  if (val == null || (typeof val === 'object' && Object.keys(val).length === 0)) return null;
  if (typeof val === 'string') {
    try { JSON.parse(val); return val; } catch (e) { return null; }
  }
  return JSON.stringify(val);
}

function validateResistances(stats) {
  if (!stats || typeof stats !== 'object') return true;
  for (const key of RESISTANCE_KEYS) {
    if (key in stats) {
      const v = parseInt(stats[key]);
      if (isNaN(v) || v < 0 || v > 100) return false;
    }
  }
  return true;
}

function validateMob(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return MOB_ERRORS.MISSING_NAME;
  }
  if (data.mob_type && !MOB_TYPES.includes(data.mob_type)) {
    return MOB_ERRORS.INVALID_TYPE;
  }
  if (data.behavior && !MOB_BEHAVIORS.includes(data.behavior)) {
    return MOB_ERRORS.INVALID_VALUE;
  }
  if (data.level !== undefined && (isNaN(parseInt(data.level)) || parseInt(data.level) < 1)) {
    return MOB_ERRORS.INVALID_VALUE;
  }
  if (data.max_health !== undefined && (isNaN(parseInt(data.max_health)) || parseInt(data.max_health) < 1)) {
    return MOB_ERRORS.INVALID_VALUE;
  }
  if (data.stats_json) {
    const stats = typeof data.stats_json === 'string' ? JSON.parse(data.stats_json) : data.stats_json;
    if (!validateResistances(stats)) return MOB_ERRORS.INVALID_VALUE;
  }
  return null;
}

async function createMob(actorAdminId, data) {
  const err = validateMob(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM mobs WHERE name = ?', [name]);
  if (existing) return { success: false, error: MOB_ERRORS.DUPLICATE_NAME };

  if (data.location_id) {
    const loc = await db.queryOne('SELECT id FROM locations WHERE id = ?', [data.location_id]);
    if (!loc) return { success: false, error: MOB_ERRORS.INVALID_LOCATION };
  }

  const locId = data.location_id || null;
  const result = await db.query(
    `INSERT INTO mobs (name, description, mob_type, level, max_health, behavior, stats_json, loot_json,
                       location_id, home_location_id, current_location_id,
                       wander_w, wander_h, move_delay_ms, respawn_delay_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.description || '',
      data.mob_type || 'monster',
      parseInt(data.level) || 1,
      parseInt(data.max_health) || 100,
      data.behavior || 'aggressive',
      safeJson(data.stats_json),
      safeJson(data.loot_json),
      locId, locId, locId,
      parseInt(data.wander_w) || 0,
      parseInt(data.wander_h) || 0,
      parseInt(data.move_delay_ms) || 2500,
      parseInt(data.respawn_delay_ms) || 0
    ]
  );

  const mob = await db.queryOne('SELECT * FROM mobs WHERE id = ?', [result.insertId]);
  emitter.emit(EVENTS.MOB_CREATED, { id: mob.id, name: mob.name, actorAdminId: String(actorAdminId) });
  return { success: true, mob };
}

async function updateMob(actorAdminId, mobId, changes) {
  const mob = await db.queryOne('SELECT * FROM mobs WHERE id = ?', [mobId]);
  if (!mob) return { success: false, error: MOB_ERRORS.NOT_FOUND };

  const merged = { ...mob, ...changes };
  const err = validateMob(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== mob.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM mobs WHERE name = ? AND id != ?', [changes.name.trim(), mobId]);
    if (dup) return { success: false, error: MOB_ERRORS.DUPLICATE_NAME };
  }

  if ('location_id' in changes && changes.location_id) {
    const loc = await db.queryOne('SELECT id FROM locations WHERE id = ?', [changes.location_id]);
    if (!loc) return { success: false, error: MOB_ERRORS.INVALID_LOCATION };
    // Moving a mob resets home and current to the new location
    changes.home_location_id    = changes.location_id;
    changes.current_location_id = changes.location_id;
  }

  const ALLOWED = ['name', 'description', 'mob_type', 'level', 'max_health', 'behavior', 'stats_json', 'loot_json',
                   'location_id', 'home_location_id', 'current_location_id', 'wander_w', 'wander_h', 'move_delay_ms',
                   'respawn_delay_ms', 'image_filename'];
  const setClauses = [];
  const values = [];

  for (const key of ALLOWED) {
    if (!(key in changes)) continue;
    if (key === 'name') {
      setClauses.push('name = ?'); values.push(changes.name.trim());
    } else if (key === 'stats_json' || key === 'loot_json') {
      setClauses.push(`${key} = ?`); values.push(safeJson(changes[key]));
    } else {
      setClauses.push(`${key} = ?`); values.push(changes[key] === '' ? null : changes[key]);
    }
  }

  if (setClauses.length === 0) return { success: true, mob };

  values.push(mobId);
  await db.query(`UPDATE mobs SET ${setClauses.join(', ')} WHERE id = ?`, values);

  // Propagate loot/stats changes to any spawner instances cloned from this template
  const instanceFields = [];
  const instanceValues = [];
  if ('loot_json' in changes) { instanceFields.push('loot_json = ?'); instanceValues.push(safeJson(changes.loot_json)); }
  if ('stats_json' in changes) { instanceFields.push('stats_json = ?'); instanceValues.push(safeJson(changes.stats_json)); }
  if ('max_health' in changes) { instanceFields.push('max_health = ?'); instanceValues.push(changes.max_health); }
  if ('level' in changes) { instanceFields.push('level = ?'); instanceValues.push(changes.level); }
  if ('behavior' in changes) { instanceFields.push('behavior = ?'); instanceValues.push(changes.behavior); }
  if (instanceFields.length > 0) {
    // Find all instance mobs spawned from this template
    const spawners = await db.query(
      'SELECT instance_mob_id FROM mob_spawners WHERE mob_id = ? AND instance_mob_id IS NOT NULL',
      [mobId]
    );
    for (const s of spawners) {
      await db.query(
        `UPDATE mobs SET ${instanceFields.join(', ')} WHERE id = ?`,
        [...instanceValues, s.instance_mob_id]
      );
    }
  }

  const updated = await db.queryOne('SELECT * FROM mobs WHERE id = ?', [mobId]);
  emitter.emit(EVENTS.MOB_UPDATED, { id: mobId, actorAdminId: String(actorAdminId) });
  return { success: true, mob: updated };
}

async function deleteMob(actorAdminId, mobId) {
  const mob = await db.queryOne('SELECT id FROM mobs WHERE id = ?', [mobId]);
  if (!mob) return { success: false, error: MOB_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM mobs WHERE id = ?', [mobId]);
  emitter.emit(EVENTS.MOB_DELETED, { id: mobId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getMob(mobId) {
  const mob = await db.queryOne(
    `SELECT m.*, l.title AS location_name, l.x_coord, l.y_coord, mp.name AS map_name
     FROM mobs m
     LEFT JOIN locations l ON l.id = m.location_id
     LEFT JOIN maps mp ON mp.id = l.map_id
     WHERE m.id = ?`,
    [mobId]
  );
  return mob || null;
}

async function listMobs({ search = '', mob_type = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);
  let sql = `SELECT m.id, m.name, m.mob_type, m.level, m.max_health, m.behavior, m.location_id,
                    l.title AS location_name, l.x_coord, l.y_coord, mp.name AS map_name
             FROM mobs m
             LEFT JOIN locations l ON l.id = m.location_id
             LEFT JOIN maps mp ON mp.id = l.map_id
             WHERE m.spawner_id IS NULL`;
  const params = [];
  if (search)   { sql += ' AND (m.name LIKE ? OR m.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (mob_type) { sql += ' AND m.mob_type = ?'; params.push(mob_type); }
  sql += ` ORDER BY m.name ASC LIMIT ${lim} OFFSET ${off}`;
  return await db.query(sql, params);
}

async function countMobs(search = '', mob_type = '') {
  let sql = 'SELECT COUNT(*) AS cnt FROM mobs WHERE spawner_id IS NULL';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (mob_type) { sql += ' AND mob_type = ?'; params.push(mob_type); }
  const row = await db.queryOne(sql, params);
  return row ? row.cnt : 0;
}

function reset() { /* no-op for DB-backed service */ }
function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  MOB_TYPES, MOB_BEHAVIORS, RESISTANCE_KEYS, MOB_ERRORS, EVENTS,
  createMob, updateMob, deleteMob, getMob, listMobs, countMobs,
  reset, on, off
};
