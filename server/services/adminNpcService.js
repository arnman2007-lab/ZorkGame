/**
 * Admin NPC Service
 * Create, edit, and delete NPC templates for admin use.
 *
 * NPCs follow the npcs table schema:
 *   id, location_id, name, description, dialogue_json, shop_inventory_json, is_hostile
 *
 * Also supports admin-specific fields: level, race, stats_json, loot_table_json
 */

const EventEmitter = require('events');

const NPC_TYPES = ['merchant', 'guard', 'quest_giver', 'trainer', 'innkeeper', 'enemy', 'neutral', 'boss'];

const NPC_ERRORS = {
  NOT_FOUND: 'npc_not_found',
  MISSING_NAME: 'name_required',
  INVALID_TYPE: 'invalid_npc_type',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  NPC_CREATED: 'NPC_CREATED',
  NPC_UPDATED: 'NPC_UPDATED',
  NPC_DELETED: 'NPC_DELETED'
};

const npcCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate NPC fields.
 * @param {Object} data
 * @returns {string|null} Error or null
 */
function validateNpc(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return NPC_ERRORS.MISSING_NAME;
  }
  if (data.npc_type && !NPC_TYPES.includes(data.npc_type)) {
    return NPC_ERRORS.INVALID_TYPE;
  }
  if (data.level !== undefined && (typeof data.level !== 'number' || data.level < 1)) {
    return NPC_ERRORS.INVALID_VALUE;
  }
  return null;
}

/**
 * Create a new NPC template.
 * @param {string|number} actorAdminId
 * @param {Object} data
 * @returns {{success: boolean, npc?: Object, error?: string}}
 */
function createNpc(actorAdminId, data) {
  const err = validateNpc(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name
  for (const npc of npcCatalog.values()) {
    if (npc.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: NPC_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const npc = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    npc_type: data.npc_type || 'neutral',
    location_id: data.location_id || null,
    is_hostile: data.is_hostile === true,
    level: data.level !== undefined ? data.level : 1,
    dialogue_json: data.dialogue_json || {},
    shop_inventory_json: data.shop_inventory_json || {},
    loot_table_json: data.loot_table_json || {},
    stats_json: data.stats_json || {},
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  npcCatalog.set(id, npc);
  emitter.emit(EVENTS.NPC_CREATED, { id, name: npc.name, actorAdminId: String(actorAdminId) });
  return { success: true, npc };
}

/**
 * Update an NPC template.
 * @param {string|number} actorAdminId
 * @param {number} npcId
 * @param {Object} changes
 * @returns {{success: boolean, npc?: Object, error?: string}}
 */
function updateNpc(actorAdminId, npcId, changes) {
  const npc = npcCatalog.get(npcId);
  if (!npc) return { success: false, error: NPC_ERRORS.NOT_FOUND };

  const merged = { ...npc, ...changes };
  const err = validateNpc(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== npc.name.toLowerCase()) {
    for (const [id, existing] of npcCatalog) {
      if (id !== npcId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: NPC_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'npc_type', 'location_id', 'is_hostile', 'level',
    'dialogue_json', 'shop_inventory_json', 'loot_table_json', 'stats_json'];

  for (const key of ALLOWED) {
    if (key in changes) {
      npc[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  npc.updatedAt = new Date().toISOString();
  npc.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.NPC_UPDATED, { id: npcId, actorAdminId: String(actorAdminId) });
  return { success: true, npc };
}

/**
 * Delete an NPC template.
 * @param {string|number} actorAdminId
 * @param {number} npcId
 * @returns {{success: boolean, error?: string}}
 */
function deleteNpc(actorAdminId, npcId) {
  if (!npcCatalog.has(npcId)) return { success: false, error: NPC_ERRORS.NOT_FOUND };
  npcCatalog.delete(npcId);
  emitter.emit(EVENTS.NPC_DELETED, { id: npcId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get an NPC by ID.
 * @param {number} npcId
 * @returns {Object|null}
 */
function getNpc(npcId) {
  return npcCatalog.get(npcId) || null;
}

/**
 * List NPCs with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.npc_type]
 * @param {boolean} [opts.is_hostile]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listNpcs({ search = '', npc_type = '', is_hostile = null, limit = 50, offset = 0 } = {}) {
  let npcs = Array.from(npcCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    npcs = npcs.filter(n => n.name.toLowerCase().includes(q) || n.description.toLowerCase().includes(q));
  }
  if (npc_type) npcs = npcs.filter(n => n.npc_type === npc_type);
  if (is_hostile !== null) npcs = npcs.filter(n => n.is_hostile === is_hostile);
  return npcs.slice(offset, offset + limit);
}

/**
 * Count NPCs.
 */
function countNpcs(search = '', npc_type = '') {
  return listNpcs({ search, npc_type, limit: Infinity }).length;
}

function reset() {
  npcCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  NPC_TYPES,
  NPC_ERRORS,
  EVENTS,
  createNpc,
  updateNpc,
  deleteNpc,
  getNpc,
  listNpcs,
  countNpcs,
  reset,
  on,
  off
};
