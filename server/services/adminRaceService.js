/**
 * Admin Race Service
 * Create, edit, and delete race templates for admin use.
 *
 * Races follow the races table schema:
 *   id, name, description, stat_bonuses_json, available_classes_json
 */

const EventEmitter = require('events');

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

const VALID_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma', 'health', 'mana', 'stamina'];

// Map: raceId → race object
const raceCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate race fields.
 * @param {Object} data
 * @returns {string|null} Error message or null if valid
 */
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
    if (!Array.isArray(data.available_classes)) {
      return RACE_ERRORS.INVALID_AVAILABLE_CLASSES;
    }
    for (const cls of data.available_classes) {
      if (typeof cls !== 'string' || !cls.trim()) {
        return RACE_ERRORS.INVALID_AVAILABLE_CLASSES;
      }
    }
  }
  return null;
}

/**
 * Create a new race template.
 * @param {string|number} actorAdminId
 * @param {Object} data - Race fields
 * @returns {{success: boolean, race?: Object, error?: string}}
 */
function createRace(actorAdminId, data) {
  const err = validateRace(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name (case-insensitive)
  for (const race of raceCatalog.values()) {
    if (race.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: RACE_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const race = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    stat_bonuses: data.stat_bonuses || {},
    available_classes: data.available_classes || [],
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  raceCatalog.set(id, race);
  emitter.emit(EVENTS.RACE_CREATED, { id, name: race.name, actorAdminId: String(actorAdminId) });
  return { success: true, race };
}

/**
 * Update a race template.
 * @param {string|number} actorAdminId
 * @param {number} raceId
 * @param {Object} changes
 * @returns {{success: boolean, race?: Object, error?: string}}
 */
function updateRace(actorAdminId, raceId, changes) {
  const race = raceCatalog.get(raceId);
  if (!race) return { success: false, error: RACE_ERRORS.NOT_FOUND };

  const merged = { ...race, ...changes };
  const err = validateRace(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== race.name.toLowerCase()) {
    for (const [id, existing] of raceCatalog) {
      if (id !== raceId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: RACE_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'stat_bonuses', 'available_classes'];
  for (const key of ALLOWED) {
    if (key in changes) {
      race[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  race.updatedAt = new Date().toISOString();
  race.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.RACE_UPDATED, { id: raceId, actorAdminId: String(actorAdminId) });
  return { success: true, race };
}

/**
 * Delete a race template.
 * @param {string|number} actorAdminId
 * @param {number} raceId
 * @returns {{success: boolean, error?: string}}
 */
function deleteRace(actorAdminId, raceId) {
  if (!raceCatalog.has(raceId)) return { success: false, error: RACE_ERRORS.NOT_FOUND };
  raceCatalog.delete(raceId);
  emitter.emit(EVENTS.RACE_DELETED, { id: raceId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a race by ID.
 * @param {number} raceId
 * @returns {Object|null}
 */
function getRace(raceId) {
  return raceCatalog.get(raceId) || null;
}

/**
 * List races with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listRaces({ search = '', limit = 50, offset = 0 } = {}) {
  let races = Array.from(raceCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    races = races.filter(r => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));
  }
  return races.slice(offset, offset + limit);
}

/**
 * Count races matching filter.
 * @param {string} [search]
 * @returns {number}
 */
function countRaces(search = '') {
  return listRaces({ search, limit: Infinity }).length;
}

function reset() {
  raceCatalog.clear();
  nextId = 1;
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
  reset,
  on,
  off
};
