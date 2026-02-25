/**
 * Admin Quest Service
 * Create, edit, and delete quest templates for admin use.
 *
 * Quests follow the quests table schema:
 *   id, name, description, requirements_json, rewards_json, repeatable
 *
 * Also supports: quest_type, chain_quest_ids
 */

const EventEmitter = require('events');

const QUEST_TYPES = ['kill', 'collection', 'delivery', 'exploration', 'escort', 'chain', 'daily', 'weekly', 'generic'];

const QUEST_ERRORS = {
  NOT_FOUND: 'quest_not_found',
  MISSING_NAME: 'name_required',
  INVALID_TYPE: 'invalid_quest_type',
  INVALID_VALUE: 'invalid_value',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  QUEST_CREATED: 'QUEST_CREATED',
  QUEST_UPDATED: 'QUEST_UPDATED',
  QUEST_DELETED: 'QUEST_DELETED'
};

const questCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate quest fields.
 * @param {Object} data
 * @returns {string|null} Error code or null
 */
function validateQuest(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return QUEST_ERRORS.MISSING_NAME;
  }
  if (data.quest_type && !QUEST_TYPES.includes(data.quest_type)) {
    return QUEST_ERRORS.INVALID_TYPE;
  }
  if (data.min_level !== undefined && (typeof data.min_level !== 'number' || data.min_level < 1)) {
    return QUEST_ERRORS.INVALID_VALUE;
  }
  return null;
}

/**
 * Create a new quest template.
 * @param {string|number} actorAdminId
 * @param {Object} data
 * @returns {{success: boolean, quest?: Object, error?: string}}
 */
function createQuest(actorAdminId, data) {
  const err = validateQuest(data);
  if (err) return { success: false, error: err };

  // Check for duplicate name
  for (const quest of questCatalog.values()) {
    if (quest.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: QUEST_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextId++;
  const quest = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    quest_type: data.quest_type || 'generic',
    repeatable: data.repeatable === true,
    min_level: data.min_level !== undefined ? data.min_level : 1,
    requirements_json: data.requirements_json || {},
    rewards_json: data.rewards_json || {},
    chain_quest_ids: Array.isArray(data.chain_quest_ids) ? data.chain_quest_ids : [],
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  questCatalog.set(id, quest);
  emitter.emit(EVENTS.QUEST_CREATED, { id, name: quest.name, actorAdminId: String(actorAdminId) });
  return { success: true, quest };
}

/**
 * Update a quest template.
 * @param {string|number} actorAdminId
 * @param {number} questId
 * @param {Object} changes
 * @returns {{success: boolean, quest?: Object, error?: string}}
 */
function updateQuest(actorAdminId, questId, changes) {
  const quest = questCatalog.get(questId);
  if (!quest) return { success: false, error: QUEST_ERRORS.NOT_FOUND };

  const merged = { ...quest, ...changes };
  const err = validateQuest(merged);
  if (err) return { success: false, error: err };

  // Check name uniqueness if name changed
  if (changes.name && changes.name.trim().toLowerCase() !== quest.name.toLowerCase()) {
    for (const [id, existing] of questCatalog) {
      if (id !== questId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: QUEST_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'quest_type', 'repeatable', 'min_level',
    'requirements_json', 'rewards_json', 'chain_quest_ids'];

  for (const key of ALLOWED) {
    if (key in changes) {
      quest[key] = key === 'name' ? changes[key].trim() : changes[key];
    }
  }
  quest.updatedAt = new Date().toISOString();
  quest.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.QUEST_UPDATED, { id: questId, actorAdminId: String(actorAdminId) });
  return { success: true, quest };
}

/**
 * Delete a quest template.
 * @param {string|number} actorAdminId
 * @param {number} questId
 * @returns {{success: boolean, error?: string}}
 */
function deleteQuest(actorAdminId, questId) {
  if (!questCatalog.has(questId)) return { success: false, error: QUEST_ERRORS.NOT_FOUND };
  questCatalog.delete(questId);
  emitter.emit(EVENTS.QUEST_DELETED, { id: questId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a quest by ID.
 * @param {number} questId
 * @returns {Object|null}
 */
function getQuest(questId) {
  return questCatalog.get(questId) || null;
}

/**
 * List quests with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.quest_type]
 * @param {boolean|null} [opts.repeatable]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listQuests({ search = '', quest_type = '', repeatable = null, limit = 50, offset = 0 } = {}) {
  let quests = Array.from(questCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    quests = quests.filter(q2 => q2.name.toLowerCase().includes(q) || q2.description.toLowerCase().includes(q));
  }
  if (quest_type) quests = quests.filter(q2 => q2.quest_type === quest_type);
  if (repeatable !== null) quests = quests.filter(q2 => q2.repeatable === repeatable);
  return quests.slice(offset, offset + limit);
}

/**
 * Count quests matching filters.
 * @param {string} [search]
 * @param {string} [quest_type]
 * @returns {number}
 */
function countQuests(search = '', quest_type = '') {
  return listQuests({ search, quest_type, limit: Infinity }).length;
}

function reset() {
  questCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  QUEST_TYPES,
  QUEST_ERRORS,
  EVENTS,
  createQuest,
  updateQuest,
  deleteQuest,
  getQuest,
  listQuests,
  countQuests,
  reset,
  on,
  off
};
