/**
 * Quest Service
 * Manages quest definitions and retrieval
 * Provides a registry of available quests with filtering and lookup capabilities
 */

/**
 * Quest types
 */
const QUEST_TYPES = {
  KILL: 'kill',
  COLLECT: 'collect',
  DELIVER: 'deliver',
  EXPLORE: 'explore',
  ESCORT: 'escort',
  CHAIN: 'chain'
};

const VALID_QUEST_TYPES = Object.values(QUEST_TYPES);

/**
 * Quest result codes
 */
const QUEST_RESULTS = {
  SUCCESS: 'success',
  QUEST_NOT_FOUND: 'quest_not_found',
  INVALID_QUEST: 'invalid_quest',
  INVALID_TYPE: 'invalid_type',
  QUEST_ALREADY_EXISTS: 'quest_already_exists',
  INVALID_CHARACTER: 'invalid_character',
  LEVEL_REQUIREMENT_NOT_MET: 'level_requirement_not_met',
  PREREQUISITE_NOT_MET: 'prerequisite_not_met'
};

/**
 * Quest events
 */
const QUEST_EVENTS = {
  QUEST_ADDED: 'quest_added',
  QUEST_REMOVED: 'quest_removed',
  QUEST_UPDATED: 'quest_updated'
};

/**
 * Storage: quest registry
 * @type {Map<string, Object>} questId -> quest
 */
let quests = new Map();

/**
 * Indexes for fast lookup
 * @type {Map<string, Set<string>>} type -> Set of questIds
 */
let questsByType = new Map();

/**
 * NPC quest index: npcId -> Set of questIds
 * @type {Map<number, Set<string>>}
 */
let questsByNpc = new Map();

/**
 * Quest ID counter
 */
let questIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function generateQuestId() {
  questIdCounter++;
  return `quest_${questIdCounter}`;
}

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow listener errors */ }
    }
  }
}

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

/**
 * Validate an objective object
 * @param {Object} obj
 * @returns {{ valid: boolean, error?: string }}
 */
function validateObjective(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, error: 'Objective must be an object' };
  }
  if (typeof obj.description !== 'string' || !obj.description.trim()) {
    return { valid: false, error: 'Objective must have a description' };
  }
  if (!VALID_QUEST_TYPES.includes(obj.type)) {
    return { valid: false, error: `Invalid objective type: ${obj.type}. Must be one of: ${VALID_QUEST_TYPES.join(', ')}` };
  }
  if (!Number.isInteger(obj.required) || obj.required <= 0) {
    return { valid: false, error: 'Objective required count must be a positive integer' };
  }
  return { valid: true };
}

/**
 * Validate a quest data object
 * @param {Object} data
 * @returns {{ valid: boolean, error?: string, quest?: Object }}
 */
function validateQuestData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Quest data must be an object' };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { valid: false, error: 'Quest must have a title' };
  }

  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return { valid: false, error: 'Quest must have a description' };
  }

  if (!VALID_QUEST_TYPES.includes(data.type)) {
    return { valid: false, error: `Invalid quest type: ${data.type}. Must be one of: ${VALID_QUEST_TYPES.join(', ')}` };
  }

  // Objectives
  if (!Array.isArray(data.objectives) || data.objectives.length === 0) {
    return { valid: false, error: 'Quest must have at least one objective' };
  }
  for (let i = 0; i < data.objectives.length; i++) {
    const objResult = validateObjective(data.objectives[i]);
    if (!objResult.valid) {
      return { valid: false, error: `Objective ${i + 1}: ${objResult.error}` };
    }
  }

  // Rewards (optional but must be valid if provided)
  if (data.rewards !== undefined) {
    if (typeof data.rewards !== 'object' || Array.isArray(data.rewards)) {
      return { valid: false, error: 'Rewards must be an object' };
    }
    if (data.rewards.experience !== undefined &&
        (!Number.isInteger(data.rewards.experience) || data.rewards.experience < 0)) {
      return { valid: false, error: 'Reward experience must be a non-negative integer' };
    }
  }

  // Requirements (optional)
  if (data.requirements !== undefined) {
    const req = data.requirements;
    if (typeof req !== 'object' || Array.isArray(req)) {
      return { valid: false, error: 'Requirements must be an object' };
    }
    if (req.minLevel !== undefined && req.minLevel !== null &&
        (!Number.isInteger(req.minLevel) || req.minLevel < 1)) {
      return { valid: false, error: 'minLevel must be a positive integer' };
    }
    if (req.maxLevel !== undefined && req.maxLevel !== null &&
        (!Number.isInteger(req.maxLevel) || req.maxLevel < 1)) {
      return { valid: false, error: 'maxLevel must be a positive integer' };
    }
    if (req.minLevel && req.maxLevel && req.minLevel > req.maxLevel) {
      return { valid: false, error: 'minLevel cannot be greater than maxLevel' };
    }
    if (req.prerequisiteQuests !== undefined && !Array.isArray(req.prerequisiteQuests)) {
      return { valid: false, error: 'prerequisiteQuests must be an array' };
    }
  }

  // Validate repeatable
  if (data.repeatable !== undefined && typeof data.repeatable !== 'boolean') {
    return { valid: false, error: 'repeatable must be a boolean' };
  }

  // Validate giverNpcId
  if (data.giverNpcId !== undefined && data.giverNpcId !== null &&
      (!Number.isInteger(data.giverNpcId) || data.giverNpcId <= 0)) {
    return { valid: false, error: 'giverNpcId must be a positive integer' };
  }

  // Build normalized quest
  const quest = {
    title: data.title.trim(),
    description: data.description.trim(),
    type: data.type,
    objectives: data.objectives.map((obj, i) => ({
      id: i + 1,
      type: obj.type,
      target: obj.target || null,
      required: obj.required,
      description: obj.description.trim()
    })),
    rewards: {
      experience: (data.rewards && Number.isInteger(data.rewards.experience)) ? data.rewards.experience : 0,
      currency: (data.rewards && data.rewards.currency && typeof data.rewards.currency === 'object') ? { ...data.rewards.currency } : {},
      items: (data.rewards && Array.isArray(data.rewards.items)) ? [...data.rewards.items] : []
    },
    requirements: {
      minLevel: (data.requirements && data.requirements.minLevel) ? data.requirements.minLevel : 1,
      maxLevel: (data.requirements && data.requirements.maxLevel) ? data.requirements.maxLevel : null,
      prerequisiteQuests: (data.requirements && Array.isArray(data.requirements.prerequisiteQuests)) ? [...data.requirements.prerequisiteQuests] : []
    },
    giverNpcId: (data.giverNpcId !== undefined && data.giverNpcId !== null) ? data.giverNpcId : null,
    completionNpcId: (data.completionNpcId !== undefined && data.completionNpcId !== null) ? data.completionNpcId : null,
    repeatable: data.repeatable === true,
    cooldownHours: (data.repeatable && Number.isInteger(data.cooldownHours) && data.cooldownHours > 0) ? data.cooldownHours : null,
    isActive: data.isActive !== false,
    sortOrder: Number.isInteger(data.sortOrder) ? data.sortOrder : 0
  };

  return { valid: true, quest };
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Add a quest to the registry
 * @param {Object} questData
 * @returns {Object} { success, questId, quest }
 */
function addQuest(questData) {
  const validation = validateQuestData(questData);
  if (!validation.valid) {
    return { success: false, error: validation.error, errorCode: QUEST_RESULTS.INVALID_QUEST };
  }

  const questId = generateQuestId();
  const quest = {
    id: questId,
    ...validation.quest,
    createdAt: Date.now()
  };

  quests.set(questId, quest);

  // Update type index
  if (!questsByType.has(quest.type)) questsByType.set(quest.type, new Set());
  questsByType.get(quest.type).add(questId);

  // Update NPC index
  if (quest.giverNpcId !== null) {
    if (!questsByNpc.has(quest.giverNpcId)) questsByNpc.set(quest.giverNpcId, new Set());
    questsByNpc.get(quest.giverNpcId).add(questId);
  }

  emitEvent(QUEST_EVENTS.QUEST_ADDED, { questId, quest: { ...quest } });

  return { success: true, questId, quest: { ...quest } };
}

/**
 * Get a quest by ID
 * @param {string} questId
 * @returns {Object} { success, quest }
 */
function getQuestById(questId) {
  const quest = quests.get(questId);
  if (!quest) {
    return { success: false, error: `Quest "${questId}" not found`, errorCode: QUEST_RESULTS.QUEST_NOT_FOUND };
  }
  return { success: true, quest: { ...quest } };
}

/**
 * Get all quests of a specific type
 * @param {string} type
 * @returns {Object} { success, quests, total }
 */
function getQuestsByType(type) {
  if (!VALID_QUEST_TYPES.includes(type)) {
    return { success: false, error: `Invalid quest type: ${type}`, errorCode: QUEST_RESULTS.INVALID_TYPE };
  }
  const ids = questsByType.get(type) || new Set();
  const result = [];
  for (const id of ids) {
    const q = quests.get(id);
    if (q && q.isActive) result.push({ ...q });
  }
  result.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
  return { success: true, quests: result, total: result.length };
}

/**
 * Get all quests offered by a specific NPC
 * @param {number} npcId
 * @returns {Object} { success, quests, total }
 */
function getQuestsByNpc(npcId) {
  if (!Number.isInteger(npcId) || npcId <= 0) {
    return { success: false, error: 'Invalid NPC ID', errorCode: QUEST_RESULTS.INVALID_QUEST };
  }
  const ids = questsByNpc.get(npcId) || new Set();
  const result = [];
  for (const id of ids) {
    const q = quests.get(id);
    if (q && q.isActive) result.push({ ...q });
  }
  result.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
  return { success: true, quests: result, total: result.length };
}

/**
 * Get all active quests
 * @returns {Object} { quests, total }
 */
function getAllQuests() {
  const result = [];
  for (const q of quests.values()) {
    if (q.isActive) result.push({ ...q });
  }
  result.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
  return { quests: result, total: result.length };
}

/**
 * Get quests available to a character based on level and completed quests
 * @param {number} characterLevel - character's current level
 * @param {string[]} [completedQuestIds=[]] - quest IDs the character has completed
 * @param {Object} [options={}]
 * @param {string} [options.type] - filter by quest type
 * @param {number} [options.npcId] - filter by giver NPC
 * @returns {Object} { quests, total }
 */
function getAvailableQuests(characterLevel, completedQuestIds = [], options = {}) {
  if (!Number.isInteger(characterLevel) || characterLevel < 1) {
    return { success: false, error: 'Invalid character level', errorCode: QUEST_RESULTS.INVALID_CHARACTER };
  }

  const completed = new Set(completedQuestIds);
  const result = [];

  for (const q of quests.values()) {
    if (!q.isActive) continue;

    // Already completed (unless repeatable)
    if (!q.repeatable && completed.has(q.id)) continue;

    // Type filter
    if (options.type && q.type !== options.type) continue;

    // NPC filter
    if (options.npcId && q.giverNpcId !== options.npcId) continue;

    // Level requirement
    if (q.requirements.minLevel && characterLevel < q.requirements.minLevel) continue;
    if (q.requirements.maxLevel && characterLevel > q.requirements.maxLevel) continue;

    // Prerequisite quests
    if (q.requirements.prerequisiteQuests.length > 0) {
      const allMet = q.requirements.prerequisiteQuests.every(id => completed.has(id));
      if (!allMet) continue;
    }

    result.push({ ...q });
  }

  result.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
  return { success: true, quests: result, total: result.length };
}

/**
 * Remove a quest from the registry
 * @param {string} questId
 * @returns {Object} { success }
 */
function removeQuest(questId) {
  const quest = quests.get(questId);
  if (!quest) {
    return { success: false, error: `Quest "${questId}" not found`, errorCode: QUEST_RESULTS.QUEST_NOT_FOUND };
  }

  quests.delete(questId);

  // Remove from type index
  const typeSet = questsByType.get(quest.type);
  if (typeSet) typeSet.delete(questId);

  // Remove from NPC index
  if (quest.giverNpcId !== null) {
    const npcSet = questsByNpc.get(quest.giverNpcId);
    if (npcSet) npcSet.delete(questId);
  }

  emitEvent(QUEST_EVENTS.QUEST_REMOVED, { questId });

  return { success: true, questId };
}

/**
 * Get total number of registered quests (including inactive)
 * @returns {number}
 */
function getQuestCount() {
  return quests.size;
}

/**
 * Get active quest count
 * @returns {number}
 */
function getActiveQuestCount() {
  let count = 0;
  for (const q of quests.values()) {
    if (q.isActive) count++;
  }
  return count;
}

/**
 * Validate quest data without adding (for external validation)
 * @param {Object} questData
 * @returns {{ valid: boolean, error?: string }}
 */
function validateQuest(questData) {
  const result = validateQuestData(questData);
  return { valid: result.valid, error: result.error };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  quests.clear();
  questsByType.clear();
  questsByNpc.clear();
  eventListeners.clear();
  questIdCounter = 0;
}

module.exports = {
  // Constants
  QUEST_TYPES,
  QUEST_RESULTS,
  QUEST_EVENTS,
  VALID_QUEST_TYPES,

  // Events
  on,
  off,

  // Quest management
  addQuest,
  removeQuest,
  validateQuest,

  // Retrieval
  getQuestById,
  getQuestsByType,
  getQuestsByNpc,
  getAllQuests,
  getAvailableQuests,
  getQuestCount,
  getActiveQuestCount,

  // Testing
  reset
};
