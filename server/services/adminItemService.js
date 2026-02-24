/**
 * Admin Item Service
 * Create, edit, and delete item templates for admin use.
 *
 * Items follow the items table schema:
 *   id, name, description, type, weight, value_copper, stats_json,
 *   max_stack_size, effects_json, requirements_json
 *
 * In production these would persist to the items table.
 * This service manages an in-memory item catalog for admin operations.
 */

const EventEmitter = require('events');

const ITEM_TYPES = ['weapon', 'armor', 'consumable', 'material', 'quest', 'tool', 'accessory', 'misc'];

const ITEM_ERRORS = {
  NOT_FOUND: 'item_not_found',
  INVALID_TYPE: 'invalid_item_type',
  MISSING_NAME: 'name_required',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  ITEM_CREATED: 'ITEM_CREATED',
  ITEM_UPDATED: 'ITEM_UPDATED',
  ITEM_DELETED: 'ITEM_DELETED'
};

// Map: itemId → item object
const itemCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate item fields.
 * @param {Object} data
 * @returns {string|null} Error message or null if valid
 */
function validateItem(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return ITEM_ERRORS.MISSING_NAME;
  }
  if (data.type && !ITEM_TYPES.includes(data.type)) {
    return ITEM_ERRORS.INVALID_TYPE;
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
  return null;
}

/**
 * Create a new item template.
 * @param {string|number} actorAdminId
 * @param {Object} data - Item fields
 * @returns {{success: boolean, item?: Object, error?: string}}
 */
function createItem(actorAdminId, data) {
  const err = validateItem(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name
  for (const item of itemCatalog.values()) {
    if (item.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: ITEM_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const item = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    type: data.type || 'misc',
    weight: data.weight !== undefined ? data.weight : 1,
    value_copper: data.value_copper !== undefined ? data.value_copper : 0,
    stats_json: data.stats_json || {},
    max_stack_size: data.max_stack_size !== undefined ? data.max_stack_size : 1,
    effects_json: data.effects_json || {},
    requirements_json: data.requirements_json || {},
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  itemCatalog.set(id, item);
  emitter.emit(EVENTS.ITEM_CREATED, { id, name: item.name, actorAdminId: String(actorAdminId) });
  return { success: true, item };
}

/**
 * Update an item template.
 * @param {string|number} actorAdminId
 * @param {number} itemId
 * @param {Object} changes - Fields to update
 * @returns {{success: boolean, item?: Object, error?: string}}
 */
function updateItem(actorAdminId, itemId, changes) {
  const item = itemCatalog.get(itemId);
  if (!item) return { success: false, error: ITEM_ERRORS.NOT_FOUND };

  // Validate changes
  const merged = { ...item, ...changes };
  const err = validateItem(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== item.name.toLowerCase()) {
    for (const [id, existing] of itemCatalog) {
      if (id !== itemId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: ITEM_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'type', 'weight', 'value_copper',
    'stats_json', 'max_stack_size', 'effects_json', 'requirements_json'];

  for (const key of ALLOWED) {
    if (key in changes) {
      item[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  item.updatedAt = new Date().toISOString();
  item.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.ITEM_UPDATED, { id: itemId, actorAdminId: String(actorAdminId) });
  return { success: true, item };
}

/**
 * Delete an item template.
 * @param {string|number} actorAdminId
 * @param {number} itemId
 * @returns {{success: boolean, error?: string}}
 */
function deleteItem(actorAdminId, itemId) {
  if (!itemCatalog.has(itemId)) return { success: false, error: ITEM_ERRORS.NOT_FOUND };
  itemCatalog.delete(itemId);
  emitter.emit(EVENTS.ITEM_DELETED, { id: itemId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get an item by ID.
 * @param {number} itemId
 * @returns {Object|null}
 */
function getItem(itemId) {
  return itemCatalog.get(itemId) || null;
}

/**
 * List items with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search] - Name substring
 * @param {string} [opts.type]   - Item type filter
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listItems({ search = '', type = '', limit = 50, offset = 0 } = {}) {
  let items = Array.from(itemCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(i => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q));
  }
  if (type) {
    items = items.filter(i => i.type === type);
  }
  return items.slice(offset, offset + limit);
}

/**
 * Count items (with optional filter).
 * @param {string} [search]
 * @param {string} [type]
 * @returns {number}
 */
function countItems(search = '', type = '') {
  return listItems({ search, type, limit: Infinity }).length;
}

function reset() {
  itemCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  ITEM_TYPES,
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
