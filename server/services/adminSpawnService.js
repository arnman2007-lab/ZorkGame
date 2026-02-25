/**
 * Admin Spawn Service
 * Records and manages admin-initiated spawn operations for items and NPCs.
 *
 * Spawn types:
 *   - 'item': Spawn an item at a location or give directly to a character
 *   - 'npc':  Spawn an NPC instance at a location
 *
 * This service maintains an in-memory spawn log for auditing.
 * Actual world-state changes (DB inserts) are handled by the route handler.
 */

const EventEmitter = require('events');

const SPAWN_TYPES = {
  ITEM: 'item',
  NPC: 'npc'
};

const SPAWN_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  MISSING_TYPE: 'spawn_type_required',
  INVALID_TYPE: 'invalid_spawn_type',
  MISSING_SUBJECT_ID: 'subject_id_required',
  INVALID_SUBJECT_ID: 'invalid_subject_id',
  MISSING_LOCATION: 'location_id_required',
  INVALID_LOCATION: 'invalid_location_id',
  INVALID_QUANTITY: 'invalid_quantity',
  INVALID_CHARACTER: 'invalid_character_id'
};

const EVENTS = {
  SPAWN_RECORDED: 'SPAWN_RECORDED'
};

/** @type {Array<Object>} Spawn log entries, oldest-first */
const spawnLog = [];
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  spawnLog.length = 0;
  nextId = 1;
}

/**
 * Record an admin-initiated spawn in the log.
 *
 * For items:
 *   - data.spawnType = 'item'
 *   - data.subjectId = item template ID
 *   - data.locationId OR data.characterId required (location to place, or character to give to)
 *   - data.quantity (optional, defaults to 1)
 *
 * For NPCs:
 *   - data.spawnType = 'npc'
 *   - data.subjectId = NPC template ID
 *   - data.locationId required
 *
 * @param {string|number} actorAdminId
 * @param {Object} data
 * @param {string}  data.spawnType     - 'item' or 'npc'
 * @param {number}  data.subjectId     - Item or NPC template ID
 * @param {number}  [data.locationId]  - Location to spawn at
 * @param {number}  [data.characterId] - Character to give item to (items only)
 * @param {number}  [data.quantity]    - Quantity (items only, defaults to 1)
 * @param {string}  [data.subjectName] - Human-readable name (for display)
 * @param {string}  [data.locationTitle] - Location title (for display)
 * @param {string}  [data.reason]      - Optional reason for spawn
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function recordSpawn(actorAdminId, data) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: SPAWN_ERRORS.MISSING_ACTOR };
  }

  if (!data || !data.spawnType) {
    return { success: false, error: SPAWN_ERRORS.MISSING_TYPE };
  }

  const validTypes = Object.values(SPAWN_TYPES);
  if (!validTypes.includes(data.spawnType)) {
    return { success: false, error: SPAWN_ERRORS.INVALID_TYPE };
  }

  if (data.subjectId === undefined || data.subjectId === null) {
    return { success: false, error: SPAWN_ERRORS.MISSING_SUBJECT_ID };
  }

  if (typeof data.subjectId !== 'number' || !Number.isInteger(data.subjectId) || data.subjectId < 1) {
    return { success: false, error: SPAWN_ERRORS.INVALID_SUBJECT_ID };
  }

  // NPCs must have a locationId; items need either locationId or characterId
  const hasLocation = data.locationId !== undefined && data.locationId !== null;
  const hasCharacter = data.characterId !== undefined && data.characterId !== null;

  if (data.spawnType === SPAWN_TYPES.NPC) {
    if (!hasLocation) {
      return { success: false, error: SPAWN_ERRORS.MISSING_LOCATION };
    }
  } else {
    // item
    if (!hasLocation && !hasCharacter) {
      return { success: false, error: SPAWN_ERRORS.MISSING_LOCATION };
    }
  }

  if (hasLocation) {
    if (typeof data.locationId !== 'number' || !Number.isInteger(data.locationId) || data.locationId < 1) {
      return { success: false, error: SPAWN_ERRORS.INVALID_LOCATION };
    }
  }

  if (hasCharacter) {
    if (typeof data.characterId !== 'number' || !Number.isInteger(data.characterId) || data.characterId < 1) {
      return { success: false, error: SPAWN_ERRORS.INVALID_CHARACTER };
    }
  }

  const quantity = data.quantity !== undefined ? data.quantity : 1;
  if (data.spawnType === SPAWN_TYPES.ITEM) {
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
      return { success: false, error: SPAWN_ERRORS.INVALID_QUANTITY };
    }
  }

  const record = {
    id: nextId++,
    actorAdminId,
    spawnType: data.spawnType,
    subjectId: data.subjectId,
    subjectName: data.subjectName || null,
    locationId: hasLocation ? data.locationId : null,
    locationTitle: data.locationTitle || null,
    characterId: hasCharacter ? data.characterId : null,
    quantity: data.spawnType === SPAWN_TYPES.ITEM ? quantity : null,
    reason: data.reason || null,
    spawnedAt: new Date().toISOString()
  };

  spawnLog.push(record);
  emitter.emit(EVENTS.SPAWN_RECORDED, { record });

  return { success: true, record };
}

/**
 * Get spawn log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string}        [options.spawnType]  - Filter by 'item' or 'npc'
 * @param {number}        [options.subjectId]  - Filter by item/NPC template ID
 * @param {string|number} [options.adminId]    - Filter by admin
 * @param {number}        [options.locationId] - Filter by location
 * @param {number}        [options.limit=50]   - Max entries to return
 * @param {number}        [options.offset=0]   - Entries to skip
 * @returns {Array<Object>} Filtered entries (newest first)
 */
function getSpawnLog({ spawnType, subjectId, adminId, locationId, limit = 50, offset = 0 } = {}) {
  let entries = [...spawnLog].reverse();

  if (spawnType !== undefined) {
    entries = entries.filter(e => e.spawnType === spawnType);
  }
  if (subjectId !== undefined) {
    entries = entries.filter(e => e.subjectId === subjectId);
  }
  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (locationId !== undefined) {
    entries = entries.filter(e => e.locationId === locationId);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count spawn log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string}        [options.spawnType]
 * @param {number}        [options.subjectId]
 * @param {string|number} [options.adminId]
 * @param {number}        [options.locationId]
 * @returns {number}
 */
function countSpawns({ spawnType, subjectId, adminId, locationId } = {}) {
  return getSpawnLog({ spawnType, subjectId, adminId, locationId, limit: Infinity }).length;
}

/**
 * Get a single spawn record by ID.
 *
 * @param {number} id
 * @returns {Object|null}
 */
function getSpawnById(id) {
  return spawnLog.find(e => e.id === id) || null;
}

/**
 * Get the most recent spawn record for a given subject (item/NPC template).
 *
 * @param {number} subjectId
 * @param {string} [spawnType]
 * @returns {Object|null}
 */
function getLastSpawn(subjectId, spawnType) {
  if (typeof subjectId !== 'number') return null;

  for (let i = spawnLog.length - 1; i >= 0; i--) {
    const e = spawnLog[i];
    if (e.subjectId === subjectId) {
      if (spawnType === undefined || e.spawnType === spawnType) {
        return e;
      }
    }
  }
  return null;
}

module.exports = {
  SPAWN_TYPES,
  SPAWN_ERRORS,
  EVENTS,

  reset,
  recordSpawn,
  getSpawnLog,
  countSpawns,
  getSpawnById,
  getLastSpawn,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
