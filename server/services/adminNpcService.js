/**
 * Admin NPC Service
 * Create, edit, and delete NPCs — persisted to the npcs DB table.
 */

const db = require('../database');
const EventEmitter = require('events');

const NPC_TYPES = ['merchant', 'guard', 'quest_giver', 'trainer', 'innkeeper', 'enemy', 'neutral', 'boss', 'banker'];

const NPC_ERRORS = {
  NOT_FOUND: 'npc_not_found',
  MISSING_NAME: 'name_required',
  INVALID_TYPE: 'invalid_npc_type',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name',
  INVALID_LOCATION: 'invalid_location'
};

const EVENTS = {
  NPC_CREATED: 'NPC_CREATED',
  NPC_UPDATED: 'NPC_UPDATED',
  NPC_DELETED: 'NPC_DELETED'
};

const emitter = new EventEmitter();

function safeJson(val) {
  if (val == null || (typeof val === 'object' && Object.keys(val).length === 0)) return null;
  if (typeof val === 'string') {
    try { JSON.parse(val); return val; } catch (e) { return null; }
  }
  return JSON.stringify(val);
}

function validateNpc(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return NPC_ERRORS.MISSING_NAME;
  }
  if (data.npc_type && !NPC_TYPES.includes(data.npc_type)) {
    return NPC_ERRORS.INVALID_TYPE;
  }
  if (data.level !== undefined && (isNaN(parseInt(data.level)) || parseInt(data.level) < 1)) {
    return NPC_ERRORS.INVALID_VALUE;
  }
  return null;
}

async function createNpc(actorAdminId, data) {
  const err = validateNpc(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM npcs WHERE name = ?', [name]);
  if (existing) return { success: false, error: NPC_ERRORS.DUPLICATE_NAME };

  if (data.location_id) {
    const loc = await db.queryOne('SELECT id FROM locations WHERE id = ?', [data.location_id]);
    if (!loc) return { success: false, error: NPC_ERRORS.INVALID_LOCATION };
  }

  const result = await db.query(
    `INSERT INTO npcs (name, description, npc_type, level, location_id, is_hostile, dialogue_json, shop_inventory_json, wander_w, wander_h, move_delay_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.description || '',
      data.npc_type || 'neutral',
      parseInt(data.level) || 1,
      data.location_id || null,
      data.is_hostile ? 1 : 0,
      safeJson(data.dialogue_json),
      safeJson(data.shop_inventory_json),
      parseInt(data.wander_w) || 0,
      parseInt(data.wander_h) || 0,
      parseInt(data.move_delay_ms) || 5000
    ]
  );

  const npc = await db.queryOne('SELECT * FROM npcs WHERE id = ?', [result.insertId]);
  emitter.emit(EVENTS.NPC_CREATED, { id: npc.id, name: npc.name, actorAdminId: String(actorAdminId) });
  return { success: true, npc };
}

async function updateNpc(actorAdminId, npcId, changes) {
  const npc = await db.queryOne('SELECT * FROM npcs WHERE id = ?', [npcId]);
  if (!npc) return { success: false, error: NPC_ERRORS.NOT_FOUND };

  const merged = { ...npc, ...changes };
  const err = validateNpc(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== npc.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM npcs WHERE name = ? AND id != ?', [changes.name.trim(), npcId]);
    if (dup) return { success: false, error: NPC_ERRORS.DUPLICATE_NAME };
  }

  if ('location_id' in changes && changes.location_id) {
    const loc = await db.queryOne('SELECT id FROM locations WHERE id = ?', [changes.location_id]);
    if (!loc) return { success: false, error: NPC_ERRORS.INVALID_LOCATION };
  }

  const ALLOWED = ['name', 'description', 'npc_type', 'level', 'location_id', 'is_hostile', 'dialogue_json', 'shop_inventory_json', 'loot_json', 'wander_w', 'wander_h', 'move_delay_ms'];
  const setClauses = [];
  const values = [];

  for (const key of ALLOWED) {
    if (!(key in changes)) continue;
    if (key === 'name') {
      setClauses.push('name = ?'); values.push(changes.name.trim());
    } else if (key === 'dialogue_json' || key === 'shop_inventory_json' || key === 'loot_json') {
      setClauses.push(`${key} = ?`); values.push(safeJson(changes[key]));
    } else if (key === 'is_hostile') {
      setClauses.push('is_hostile = ?'); values.push(changes.is_hostile ? 1 : 0);
    } else {
      setClauses.push(`${key} = ?`); values.push(changes[key] === '' ? null : changes[key]);
    }
  }

  if (setClauses.length === 0) return { success: true, npc };

  values.push(npcId);
  await db.query(`UPDATE npcs SET ${setClauses.join(', ')} WHERE id = ?`, values);

  const updated = await db.queryOne('SELECT * FROM npcs WHERE id = ?', [npcId]);
  emitter.emit(EVENTS.NPC_UPDATED, { id: npcId, actorAdminId: String(actorAdminId) });
  return { success: true, npc: updated };
}

async function deleteNpc(actorAdminId, npcId) {
  const npc = await db.queryOne('SELECT id FROM npcs WHERE id = ?', [npcId]);
  if (!npc) return { success: false, error: NPC_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM npcs WHERE id = ?', [npcId]);
  emitter.emit(EVENTS.NPC_DELETED, { id: npcId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getNpc(npcId) {
  const npc = await db.queryOne(
    `SELECT n.*, l.title AS location_name, l.x_coord, l.y_coord, m.name AS map_name
     FROM npcs n
     LEFT JOIN locations l ON l.id = n.location_id
     LEFT JOIN maps m ON m.id = l.map_id
     WHERE n.id = ?`,
    [npcId]
  );
  return npc || null;
}

async function listNpcs({ search = '', npc_type = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);
  let sql = `SELECT n.id, n.name, n.npc_type, n.level, n.is_hostile, n.location_id,
                    l.title AS location_name, l.x_coord, l.y_coord, m.name AS map_name
             FROM npcs n
             LEFT JOIN locations l ON l.id = n.location_id
             LEFT JOIN maps m ON m.id = l.map_id
             WHERE 1=1`;
  const params = [];
  if (search) { sql += ' AND (n.name LIKE ? OR n.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (npc_type) { sql += ' AND n.npc_type = ?'; params.push(npc_type); }
  sql += ` ORDER BY n.name ASC LIMIT ${lim} OFFSET ${off}`;
  return await db.query(sql, params);
}

async function countNpcs(search = '', npc_type = '') {
  let sql = 'SELECT COUNT(*) AS cnt FROM npcs WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (npc_type) { sql += ' AND npc_type = ?'; params.push(npc_type); }
  const row = await db.queryOne(sql, params);
  return row ? row.cnt : 0;
}

function reset() { /* no-op for DB-backed service */ }
function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  NPC_TYPES, NPC_ERRORS, EVENTS,
  createNpc, updateNpc, deleteNpc, getNpc, listNpcs, countNpcs,
  reset, on, off
};
