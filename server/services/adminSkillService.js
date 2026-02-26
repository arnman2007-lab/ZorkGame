/**
 * Admin Skill Service
 * Create, edit, and delete skill templates for admin use.
 *
 * Skills follow the skills table schema (template form):
 *   id, name, description, category, max_level, base_experience
 */

const EventEmitter = require('events');

const SKILL_ERRORS = {
  NOT_FOUND: 'skill_not_found',
  MISSING_NAME: 'name_required',
  INVALID_MAX_LEVEL: 'invalid_max_level',
  INVALID_BASE_EXPERIENCE: 'invalid_base_experience',
  INVALID_CATEGORY: 'invalid_category',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  SKILL_CREATED: 'SKILL_CREATED',
  SKILL_UPDATED: 'SKILL_UPDATED',
  SKILL_DELETED: 'SKILL_DELETED'
};

const VALID_CATEGORIES = ['combat', 'crafting', 'social', 'exploration', 'magic', 'trade', 'other'];

// Map: skillId → skill object
const skillCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate skill fields.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
function validateSkill(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return SKILL_ERRORS.MISSING_NAME;
  }
  if (data.category !== undefined) {
    if (typeof data.category !== 'string' || !VALID_CATEGORIES.includes(data.category)) {
      return SKILL_ERRORS.INVALID_CATEGORY;
    }
  }
  if (data.max_level !== undefined) {
    if (typeof data.max_level !== 'number' || !Number.isInteger(data.max_level) || data.max_level < 1) {
      return SKILL_ERRORS.INVALID_MAX_LEVEL;
    }
  }
  if (data.base_experience !== undefined) {
    if (typeof data.base_experience !== 'number' || data.base_experience < 0) {
      return SKILL_ERRORS.INVALID_BASE_EXPERIENCE;
    }
  }
  return null;
}

/**
 * Create a new skill template.
 * @param {string|number} actorAdminId
 * @param {Object} data - Skill fields
 * @returns {{success: boolean, skill?: Object, error?: string}}
 */
function createSkill(actorAdminId, data) {
  const err = validateSkill(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name (case-insensitive)
  for (const skill of skillCatalog.values()) {
    if (skill.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: SKILL_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const skill = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    category: data.category || 'other',
    max_level: data.max_level !== undefined ? data.max_level : 100,
    base_experience: data.base_experience !== undefined ? data.base_experience : 100,
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  skillCatalog.set(id, skill);
  emitter.emit(EVENTS.SKILL_CREATED, { id, name: skill.name, actorAdminId: String(actorAdminId) });
  return { success: true, skill };
}

/**
 * Update a skill template.
 * @param {string|number} actorAdminId
 * @param {number} skillId
 * @param {Object} changes
 * @returns {{success: boolean, skill?: Object, error?: string}}
 */
function updateSkill(actorAdminId, skillId, changes) {
  const skill = skillCatalog.get(skillId);
  if (!skill) return { success: false, error: SKILL_ERRORS.NOT_FOUND };

  const merged = { ...skill, ...changes };
  const err = validateSkill(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== skill.name.toLowerCase()) {
    for (const [id, existing] of skillCatalog) {
      if (id !== skillId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: SKILL_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'category', 'max_level', 'base_experience'];
  for (const key of ALLOWED) {
    if (key in changes) {
      skill[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  skill.updatedAt = new Date().toISOString();
  skill.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.SKILL_UPDATED, { id: skillId, actorAdminId: String(actorAdminId) });
  return { success: true, skill };
}

/**
 * Delete a skill template.
 * @param {string|number} actorAdminId
 * @param {number} skillId
 * @returns {{success: boolean, error?: string}}
 */
function deleteSkill(actorAdminId, skillId) {
  if (!skillCatalog.has(skillId)) return { success: false, error: SKILL_ERRORS.NOT_FOUND };
  skillCatalog.delete(skillId);
  emitter.emit(EVENTS.SKILL_DELETED, { id: skillId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a skill by ID.
 * @param {number} skillId
 * @returns {Object|null}
 */
function getSkill(skillId) {
  return skillCatalog.get(skillId) || null;
}

/**
 * List skills with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.category]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listSkills({ search = '', category = '', limit = 50, offset = 0 } = {}) {
  let skills = Array.from(skillCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    skills = skills.filter(s => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }
  if (category) {
    skills = skills.filter(s => s.category === category);
  }
  return skills.slice(offset, offset + limit);
}

/**
 * Count skills matching filter.
 * @param {string} [search]
 * @param {string} [category]
 * @returns {number}
 */
function countSkills(search = '', category = '') {
  return listSkills({ search, category, limit: Infinity }).length;
}

function reset() {
  skillCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  SKILL_ERRORS,
  EVENTS,
  VALID_CATEGORIES,
  createSkill,
  updateSkill,
  deleteSkill,
  getSkill,
  listSkills,
  countSkills,
  reset,
  on,
  off
};
