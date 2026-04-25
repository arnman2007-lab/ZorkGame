/**
 * Admin Item Service
 * Create, edit, and delete item templates — persisted to the items DB table.
 */

const db = require('../database');
const EventEmitter = require('events');

const ITEM_TYPES = ['weapon', 'armor', 'consumable', 'material', 'quest', 'tool', 'accessory', 'misc'];
const RARITY_VALUES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact'];

const ITEM_ERRORS = {
  NOT_FOUND: 'item_not_found',
  INVALID_TYPE: 'invalid_item_type',
  MISSING_NAME: 'name_required',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name',
  INVALID_RARITY: 'invalid_rarity'
};

const EVENTS = {
  ITEM_CREATED: 'ITEM_CREATED',
  ITEM_UPDATED: 'ITEM_UPDATED',
  ITEM_DELETED: 'ITEM_DELETED'
};

const emitter = new EventEmitter();

function validateItem(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return ITEM_ERRORS.MISSING_NAME;
  }
  if (data.type && !ITEM_TYPES.includes(data.type)) {
    return ITEM_ERRORS.INVALID_TYPE;
  }
  if (data.rarity && !RARITY_VALUES.includes(data.rarity)) {
    return ITEM_ERRORS.INVALID_RARITY;
  }
  if (data.weight !== undefined && (typeof data.weight !== 'number' || data.weight < 0)) {
    return ITEM_ERRORS.INVALID_VALUE;
  }
  if (data.value_copper !== undefined && (typeof data.value_copper !== 'number' || data.value_copper < 0)) {
    return ITEM_ERRORS.INVALID_VALUE;
  }
  if (data.max_stack_size !== undefined && (typeof data.max_stack_size !== 'number' || data.max_stack_size < 1)) {
    return ITEM_ERRORS.INVALID_VALUE;
  }
  if (data.max_durability !== undefined && data.max_durability !== null &&
      (typeof data.max_durability !== 'number' || data.max_durability < 1)) {
    return ITEM_ERRORS.INVALID_VALUE;
  }
  if (data.max_instances !== undefined && data.max_instances !== null &&
      (typeof data.max_instances !== 'number' || data.max_instances < 1)) {
    return ITEM_ERRORS.INVALID_VALUE;
  }
  return null;
}

function safeJson(val) {
  if (!val || (typeof val === 'object' && Object.keys(val).length === 0)) return null;
  if (typeof val === 'string') {
    try { JSON.parse(val); return val; } catch (e) { return null; }
  }
  return JSON.stringify(val);
}

async function createItem(actorAdminId, data) {
  const err = validateItem(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM items WHERE name = ?', [name]);
  if (existing) return { success: false, error: ITEM_ERRORS.DUPLICATE_NAME };

  const result = await db.query(
    `INSERT INTO items
       (name, rarity, icon, description, type, weight, value_copper,
        stats_json, max_durability, durability_loss_rate,
        effects_json, requirements_json, max_instances)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.rarity || 'common',
      data.icon || null,
      data.description || '',
      data.type || 'misc',
      data.weight !== undefined ? data.weight : 1,
      data.value_copper !== undefined ? data.value_copper : 0,
      safeJson(data.stats_json),
      data.max_durability !== undefined ? data.max_durability : null,
      data.durability_loss_rate !== undefined ? data.durability_loss_rate : 1.0,
      safeJson(data.effects_json),
      safeJson(data.requirements_json),
      data.max_instances !== undefined ? data.max_instances : null
    ]
  );

  const item = await db.queryOne('SELECT * FROM items WHERE id = ?', [result.insertId]);
  emitter.emit(EVENTS.ITEM_CREATED, { id: item.id, name: item.name, actorAdminId: String(actorAdminId) });
  return { success: true, item };
}

async function updateItem(actorAdminId, itemId, changes) {
  const item = await db.queryOne('SELECT * FROM items WHERE id = ?', [itemId]);
  if (!item) return { success: false, error: ITEM_ERRORS.NOT_FOUND };

  // MySQL returns DECIMAL/FLOAT columns as strings — coerce before validation
  const normalized = {
    ...item,
    weight:               item.weight               != null ? parseFloat(item.weight)               : item.weight,
    value_copper:         item.value_copper          != null ? parseInt(item.value_copper, 10)        : item.value_copper,
    max_stack_size:       item.max_stack_size        != null ? parseInt(item.max_stack_size, 10)      : item.max_stack_size,
    max_durability:       item.max_durability        != null ? parseInt(item.max_durability, 10)      : item.max_durability,
    max_instances:        item.max_instances         != null ? parseInt(item.max_instances, 10)       : item.max_instances,
    durability_loss_rate: item.durability_loss_rate  != null ? parseFloat(item.durability_loss_rate)  : item.durability_loss_rate,
  };
  const merged = { ...normalized, ...changes };
  const err = validateItem(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== item.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM items WHERE name = ? AND id != ?', [changes.name.trim(), itemId]);
    if (dup) return { success: false, error: ITEM_ERRORS.DUPLICATE_NAME };
  }

  const ALLOWED = [
    'name', 'description', 'type', 'rarity', 'icon', 'image_filename',
    'weight', 'value_copper', 'stats_json', 'max_stack_size',
    'max_durability', 'durability_loss_rate',
    'effects_json', 'requirements_json', 'max_instances'
  ];

  const setClauses = [];
  const values = [];
  for (const key of ALLOWED) {
    if (!(key in changes)) continue;
    if (key === 'name') {
      setClauses.push('name = ?');
      values.push(changes.name.trim());
    } else if (key === 'stats_json' || key === 'effects_json' || key === 'requirements_json') {
      setClauses.push(`${key} = ?`);
      values.push(safeJson(changes[key]));
    } else {
      setClauses.push(`${key} = ?`);
      values.push(changes[key]);
    }
  }

  if (setClauses.length === 0) return { success: true, item };

  values.push(itemId);
  await db.query(`UPDATE items SET ${setClauses.join(', ')} WHERE id = ?`, values);

  const updated = await db.queryOne('SELECT * FROM items WHERE id = ?', [itemId]);
  emitter.emit(EVENTS.ITEM_UPDATED, { id: itemId, actorAdminId: String(actorAdminId) });
  return { success: true, item: updated };
}

async function deleteItem(actorAdminId, itemId) {
  const item = await db.queryOne('SELECT id FROM items WHERE id = ?', [itemId]);
  if (!item) return { success: false, error: ITEM_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM items WHERE id = ?', [itemId]);
  emitter.emit(EVENTS.ITEM_DELETED, { id: itemId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

async function getItem(itemId) {
  return await db.queryOne('SELECT * FROM items WHERE id = ?', [itemId]) || null;
}

async function listItems({ search = '', type = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, parseInt(limit) || 50);
  const off = Math.max(0, parseInt(offset) || 0);
  let sql = 'SELECT * FROM items WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (type)   { sql += ' AND type = ?'; params.push(type); }
  sql += ` ORDER BY name ASC LIMIT ${lim} OFFSET ${off}`;
  return await db.query(sql, params);
}

async function countItems(search = '', type = '') {
  let sql = 'SELECT COUNT(*) AS cnt FROM items WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (type)   { sql += ' AND type = ?'; params.push(type); }
  const row = await db.queryOne(sql, params);
  return row ? row.cnt : 0;
}

function reset() { /* no-op for DB-backed service */ }
function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  ITEM_TYPES,
  RARITY_VALUES,
  ITEM_ERRORS,
  EVENTS,
  createItem,
  updateItem,
  deleteItem,
  getItem,
  listItems,
  countItems,
  reset,
  on,
  off
};
