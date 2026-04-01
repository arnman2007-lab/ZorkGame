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
  QUEST_DELETED: 'QUEST_DELETED',
  QUEST_CLAIMED: 'QUEST_CLAIMED'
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
    is_hidden: data.is_hidden === true,
    is_unique: data.is_unique === true,
    min_level: data.min_level !== undefined ? data.min_level : 1,
    requirements_json: data.requirements_json || {},
    rewards_json: data.rewards_json || {},
    chain_quest_ids: Array.isArray(data.chain_quest_ids) ? data.chain_quest_ids : [],
    // Unique quest completion tracking
    completed_by_user_id: null,
    completed_by_username: null,
    completed_at: null,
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
    'requirements_json', 'rewards_json', 'chain_quest_ids', 'is_hidden', 'is_unique'];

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
function listQuests({ search = '', quest_type = '', repeatable = null, is_hidden = null, is_unique = null, limit = 50, offset = 0 } = {}) {
  let quests = Array.from(questCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    quests = quests.filter(q2 => q2.name.toLowerCase().includes(q) || q2.description.toLowerCase().includes(q));
  }
  if (quest_type) quests = quests.filter(q2 => q2.quest_type === quest_type);
  if (repeatable !== null) quests = quests.filter(q2 => q2.repeatable === repeatable);
  if (is_hidden !== null) quests = quests.filter(q2 => q2.is_hidden === is_hidden);
  if (is_unique !== null) quests = quests.filter(q2 => q2.is_unique === is_unique);
  return quests.slice(offset, offset + limit);
}

/**
 * Mark a unique quest as claimed by a player. Called by the game engine when a player
 * completes a quest with is_unique=true. Once claimed, no other player can complete it.
 * @param {number} questId
 * @param {number} userId
 * @param {string} username
 * @returns {{success: boolean, error?: string}}
 */
function claimUniqueQuest(questId, userId, username) {
  const quest = questCatalog.get(questId);
  if (!quest) return { success: false, error: QUEST_ERRORS.NOT_FOUND };
  if (!quest.is_unique) return { success: false, error: 'not_unique_quest' };
  if (quest.completed_by_user_id !== null) return { success: false, error: 'already_claimed' };
  quest.completed_by_user_id = userId;
  quest.completed_by_username = username || String(userId);
  quest.completed_at = new Date().toISOString();
  quest.updatedAt = quest.completed_at;
  emitter.emit(EVENTS.QUEST_CLAIMED, { questId, userId, username });
  return { success: true };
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

/**
 * Check whether a unique quest has already been claimed.
 * Used by the game engine before awarding a unique quest completion.
 */
function isUniqueClaimed(questId) {
  const quest = questCatalog.get(questId);
  return quest ? quest.completed_by_user_id !== null : false;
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
  claimUniqueQuest,
  isUniqueClaimed,
  reset,
  on,
  off
};
