/**
 * Admin Tutorial Service
 * Create, edit, and delete tutorial definitions for admin use.
 *
 * Tutorial fields:
 *   id, title, description, category, steps_json, is_active, order_index
 */

const EventEmitter = require('events');

const TUTORIAL_CATEGORIES = ['general', 'combat', 'movement', 'crafting', 'economy', 'social'];

const TUTORIAL_ERRORS = {
  NOT_FOUND: 'tutorial_not_found',
  MISSING_TITLE: 'title_required',
  INVALID_CATEGORY: 'invalid_category',
  INVALID_STEPS: 'invalid_steps',
  INVALID_ORDER: 'invalid_order_index',
  DUPLICATE_TITLE: 'duplicate_title'
};

const EVENTS = {
  TUTORIAL_CREATED: 'TUTORIAL_CREATED',
  TUTORIAL_UPDATED: 'TUTORIAL_UPDATED',
  TUTORIAL_DELETED: 'TUTORIAL_DELETED'
};

// Map: tutorialId → tutorial object
const tutorialCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate tutorial fields.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
function validateTutorial(data) {
  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return TUTORIAL_ERRORS.MISSING_TITLE;
  }
  if (data.category !== undefined && !TUTORIAL_CATEGORIES.includes(data.category)) {
    return TUTORIAL_ERRORS.INVALID_CATEGORY;
  }
  if (data.steps_json !== undefined) {
    if (!Array.isArray(data.steps_json)) {
      return TUTORIAL_ERRORS.INVALID_STEPS;
    }
    for (const step of data.steps_json) {
      if (typeof step !== 'object' || step === null || typeof step.text !== 'string') {
        return TUTORIAL_ERRORS.INVALID_STEPS;
      }
    }
  }
  if (data.order_index !== undefined && (typeof data.order_index !== 'number' || data.order_index < 0)) {
    return TUTORIAL_ERRORS.INVALID_ORDER;
  }
  return null;
}

/**
 * Create a new tutorial.
 * @param {string|number} actorAdminId
 * @param {Object} data - Tutorial fields
 * @returns {{success: boolean, tutorial?: Object, error?: string}}
 */
function createTutorial(actorAdminId, data) {
  const err = validateTutorial(data);
  if (err) return { success: false, error: err };

  // Check for duplicate title (case-insensitive)
  for (const tut of tutorialCatalog.values()) {
    if (tut.title.toLowerCase() === data.title.trim().toLowerCase()) {
      return { success: false, error: TUTORIAL_ERRORS.DUPLICATE_TITLE };
    }
  }

  const id = nextId++;
  const tutorial = {
    id,
    title: data.title.trim(),
    description: data.description || '',
    category: data.category || 'general',
    steps_json: data.steps_json || [],
    is_active: data.is_active === true,
    order_index: data.order_index !== undefined ? data.order_index : id,
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  tutorialCatalog.set(id, tutorial);
  emitter.emit(EVENTS.TUTORIAL_CREATED, { id, title: tutorial.title, actorAdminId: String(actorAdminId) });
  return { success: true, tutorial };
}

/**
 * Update an existing tutorial.
 * @param {string|number} actorAdminId
 * @param {number} tutorialId
 * @param {Object} changes
 * @returns {{success: boolean, tutorial?: Object, error?: string}}
 */
function updateTutorial(actorAdminId, tutorialId, changes) {
  const tutorial = tutorialCatalog.get(tutorialId);
  if (!tutorial) return { success: false, error: TUTORIAL_ERRORS.NOT_FOUND };

  const merged = { ...tutorial, ...changes };
  const err = validateTutorial(merged);
  if (err) return { success: false, error: err };

  // Check title uniqueness if title changed
  if (changes.title && changes.title.trim().toLowerCase() !== tutorial.title.toLowerCase()) {
    for (const [id, existing] of tutorialCatalog) {
      if (id !== tutorialId && existing.title.toLowerCase() === changes.title.trim().toLowerCase()) {
        return { success: false, error: TUTORIAL_ERRORS.DUPLICATE_TITLE };
      }
    }
  }

  const ALLOWED = ['title', 'description', 'category', 'steps_json', 'is_active', 'order_index'];
  for (const key of ALLOWED) {
    if (key in changes) {
      tutorial[key] = key === 'title' ? changes[key].trim() : changes[key];
    }
  }
  tutorial.updatedAt = new Date().toISOString();
  tutorial.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.TUTORIAL_UPDATED, { id: tutorialId, actorAdminId: String(actorAdminId) });
  return { success: true, tutorial };
}

/**
 * Delete a tutorial.
 * @param {string|number} actorAdminId
 * @param {number} tutorialId
 * @returns {{success: boolean, error?: string}}
 */
function deleteTutorial(actorAdminId, tutorialId) {
  if (!tutorialCatalog.has(tutorialId)) return { success: false, error: TUTORIAL_ERRORS.NOT_FOUND };
  tutorialCatalog.delete(tutorialId);
  emitter.emit(EVENTS.TUTORIAL_DELETED, { id: tutorialId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a tutorial by ID.
 * @param {number} tutorialId
 * @returns {Object|null}
 */
function getTutorial(tutorialId) {
  return tutorialCatalog.get(tutorialId) || null;
}

/**
 * List tutorials with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.category]
 * @param {boolean|null} [opts.is_active]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listTutorials({ search = '', category = '', is_active = null, limit = 50, offset = 0 } = {}) {
  let tutorials = Array.from(tutorialCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    tutorials = tutorials.filter(t => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  }
  if (category) tutorials = tutorials.filter(t => t.category === category);
  if (is_active !== null) tutorials = tutorials.filter(t => t.is_active === is_active);
  tutorials.sort((a, b) => a.order_index - b.order_index);
  return tutorials.slice(offset, offset + limit);
}

/**
 * Count tutorials matching filter.
 * @param {string} [search]
 * @param {string} [category]
 * @returns {number}
 */
function countTutorials(search = '', category = '') {
  return listTutorials({ search, category, limit: Infinity }).length;
}

function reset() {
  tutorialCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  TUTORIAL_CATEGORIES,
  TUTORIAL_ERRORS,
  EVENTS,
  createTutorial,
  updateTutorial,
  deleteTutorial,
  getTutorial,
  listTutorials,
  countTutorials,
  reset,
  on,
  off
};
