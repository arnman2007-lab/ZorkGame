/**
 * Admin Class Service
 * Create, edit, and delete class templates for admin use.
 *
 * Classes follow the classes table schema:
 *   id, name, description, starting_stats_json, starting_skills_json
 */

const EventEmitter = require('events');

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

const VALID_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma', 'health', 'mana', 'stamina'];

// Map: classId → class object
const classCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate class fields.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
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
    if (!Array.isArray(data.starting_skills)) {
      return CLASS_ERRORS.INVALID_STARTING_SKILLS;
    }
    for (const skill of data.starting_skills) {
      if (typeof skill !== 'string' || !skill.trim()) {
        return CLASS_ERRORS.INVALID_STARTING_SKILLS;
      }
    }
  }
  return null;
}

/**
 * Create a new class template.
 * @param {string|number} actorAdminId
 * @param {Object} data - Class fields
 * @returns {{success: boolean, class?: Object, error?: string}}
 */
function createClass(actorAdminId, data) {
  const err = validateClass(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name (case-insensitive)
  for (const cls of classCatalog.values()) {
    if (cls.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: CLASS_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const cls = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    starting_stats: data.starting_stats || {},
    starting_skills: data.starting_skills || [],
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  classCatalog.set(id, cls);
  emitter.emit(EVENTS.CLASS_CREATED, { id, name: cls.name, actorAdminId: String(actorAdminId) });
  return { success: true, class: cls };
}

/**
 * Update a class template.
 * @param {string|number} actorAdminId
 * @param {number} classId
 * @param {Object} changes
 * @returns {{success: boolean, class?: Object, error?: string}}
 */
function updateClass(actorAdminId, classId, changes) {
  const cls = classCatalog.get(classId);
  if (!cls) return { success: false, error: CLASS_ERRORS.NOT_FOUND };

  const merged = { ...cls, ...changes };
  const err = validateClass(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== cls.name.toLowerCase()) {
    for (const [id, existing] of classCatalog) {
      if (id !== classId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: CLASS_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'starting_stats', 'starting_skills'];
  for (const key of ALLOWED) {
    if (key in changes) {
      cls[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  cls.updatedAt = new Date().toISOString();
  cls.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.CLASS_UPDATED, { id: classId, actorAdminId: String(actorAdminId) });
  return { success: true, class: cls };
}

/**
 * Delete a class template.
 * @param {string|number} actorAdminId
 * @param {number} classId
 * @returns {{success: boolean, error?: string}}
 */
function deleteClass(actorAdminId, classId) {
  if (!classCatalog.has(classId)) return { success: false, error: CLASS_ERRORS.NOT_FOUND };
  classCatalog.delete(classId);
  emitter.emit(EVENTS.CLASS_DELETED, { id: classId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a class by ID.
 * @param {number} classId
 * @returns {Object|null}
 */
function getClass(classId) {
  return classCatalog.get(classId) || null;
}

/**
 * List classes with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listClasses({ search = '', limit = 50, offset = 0 } = {}) {
  let classes = Array.from(classCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    classes = classes.filter(c => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
  }
  return classes.slice(offset, offset + limit);
}

/**
 * Count classes matching filter.
 * @param {string} [search]
 * @returns {number}
 */
function countClasses(search = '') {
  return listClasses({ search, limit: Infinity }).length;
}

function reset() {
  classCatalog.clear();
  nextId = 1;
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
  reset,
  on,
  off
};
