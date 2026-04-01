/**
 * Admin Skill Service
 * Create, edit, and delete skill catalog entries — persisted to the skill_catalog DB table.
 * Follows the same pattern as adminRaceService.js.
 *
 * skill_catalog columns:
 *   id, name, description, class_name, branch, tier, prerequisite_skill_id,
 *   max_rank, sp_cost, required_level, mastery_sp_milestone, effects_json, created_at
 */

const db = require('../database');
const EventEmitter = require('events');

const SKILL_ERRORS = {
  NOT_FOUND: 'skill_not_found',
  MISSING_NAME: 'name_required',
  INVALID_TIER: 'invalid_tier',
  INVALID_MAX_RANK: 'invalid_max_rank',
  INVALID_SP_COST: 'invalid_sp_cost',
  INVALID_REQUIRED_LEVEL: 'invalid_required_level',
  DUPLICATE_NAME: 'duplicate_name'
};

const EVENTS = {
  SKILL_CREATED: 'SKILL_CREATED',
  SKILL_UPDATED: 'SKILL_UPDATED',
  SKILL_DELETED: 'SKILL_DELETED'
};

const CLASS_NAMES = ['Warrior', 'Mage', 'Ranger', 'Rogue', 'Cleric', 'Paladin', 'Bard', 'Berserker', 'Shaman'];

const emitter = new EventEmitter();

/**
 * Parse a raw DB row into a clean skill object.
 */
function parseSkill(row) {
  if (!row) return null;
  let effects = null;
  try {
    effects = typeof row.effects_json === 'string'
      ? JSON.parse(row.effects_json)
      : (row.effects_json || null);
  } catch (_) {}
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    class_name: row.class_name || null,
    branch: row.branch || null,
    tier: row.tier,
    prerequisite_skill_id: row.prerequisite_skill_id || null,
    max_rank: row.max_rank,
    sp_cost: row.sp_cost,
    required_level: row.required_level,
    mastery_sp_milestone: row.mastery_sp_milestone || null,
    effects: effects,
    created_at: row.created_at
  };
}

/**
 * Validate skill fields.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
function validateSkill(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return SKILL_ERRORS.MISSING_NAME;
  }
  if (data.tier !== undefined) {
    const tier = Number(data.tier);
    if (!Number.isInteger(tier) || tier < 1 || tier > 5) {
      return SKILL_ERRORS.INVALID_TIER;
    }
  }
  if (data.max_rank !== undefined) {
    const mr = Number(data.max_rank);
    if (!Number.isInteger(mr) || mr < 1) {
      return SKILL_ERRORS.INVALID_MAX_RANK;
    }
  }
  if (data.sp_cost !== undefined) {
    const sp = Number(data.sp_cost);
    if (!Number.isInteger(sp) || sp < 1) {
      return SKILL_ERRORS.INVALID_SP_COST;
    }
  }
  if (data.required_level !== undefined) {
    const lvl = Number(data.required_level);
    if (!Number.isInteger(lvl) || lvl < 1) {
      return SKILL_ERRORS.INVALID_REQUIRED_LEVEL;
    }
  }
  return null;
}

/**
 * Create a new skill in the skill_catalog table.
 * @param {string|number} actorAdminId
 * @param {Object} data
 * @returns {Promise<{success: boolean, skill?: Object, error?: string}>}
 */
async function createSkill(actorAdminId, data) {
  const err = validateSkill(data);
  if (err) return { success: false, error: err };

  const name = data.name.trim();
  const existing = await db.queryOne('SELECT id FROM skill_catalog WHERE name = ?', [name]);
  if (existing) return { success: false, error: SKILL_ERRORS.DUPLICATE_NAME };

  let effectsJson = null;
  if (data.effects_json !== undefined && data.effects_json !== null) {
    effectsJson = typeof data.effects_json === 'string'
      ? data.effects_json
      : JSON.stringify(data.effects_json);
  }

  const result = await db.query(
    `INSERT INTO skill_catalog
      (name, description, class_name, branch, tier, prerequisite_skill_id,
       max_rank, sp_cost, required_level, mastery_sp_milestone, effects_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      data.description || '',
      data.class_name || null,
      data.branch || null,
      data.tier !== undefined ? Number(data.tier) : 1,
      data.prerequisite_skill_id ? Number(data.prerequisite_skill_id) : null,
      data.max_rank !== undefined ? Number(data.max_rank) : 1,
      data.sp_cost !== undefined ? Number(data.sp_cost) : 1,
      data.required_level !== undefined ? Number(data.required_level) : 10,
      data.mastery_sp_milestone ? Number(data.mastery_sp_milestone) : null,
      effectsJson
    ]
  );

  const skill = parseSkill(await db.queryOne('SELECT * FROM skill_catalog WHERE id = ?', [result.insertId]));
  emitter.emit(EVENTS.SKILL_CREATED, { id: skill.id, name: skill.name, actorAdminId: String(actorAdminId) });
  return { success: true, skill };
}

/**
 * Update an existing skill.
 * @param {string|number} actorAdminId
 * @param {number} skillId
 * @param {Object} changes
 * @returns {Promise<{success: boolean, skill?: Object, error?: string}>}
 */
async function updateSkill(actorAdminId, skillId, changes) {
  const row = await db.queryOne('SELECT * FROM skill_catalog WHERE id = ?', [skillId]);
  if (!row) return { success: false, error: SKILL_ERRORS.NOT_FOUND };

  const current = parseSkill(row);
  const merged = { ...current, ...changes };
  const err = validateSkill(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== current.name.toLowerCase()) {
    const dup = await db.queryOne('SELECT id FROM skill_catalog WHERE name = ? AND id != ?', [changes.name.trim(), skillId]);
    if (dup) return { success: false, error: SKILL_ERRORS.DUPLICATE_NAME };
  }

  const ALLOWED = ['name', 'description', 'class_name', 'branch', 'tier', 'prerequisite_skill_id',
    'max_rank', 'sp_cost', 'required_level', 'mastery_sp_milestone', 'effects_json'];

  const fields = [];
  const values = [];

  for (const key of ALLOWED) {
    if (!(key in changes)) continue;
    let val = changes[key];
    if (key === 'name') val = val.trim();
    if (key === 'effects_json' && val !== null && typeof val !== 'string') val = JSON.stringify(val);
    if (['tier', 'max_rank', 'sp_cost', 'required_level'].includes(key) && val !== null) val = Number(val);
    if (['prerequisite_skill_id', 'mastery_sp_milestone'].includes(key)) val = val ? Number(val) : null;
    if (['class_name', 'branch'].includes(key)) val = val || null;
    fields.push(`${key} = ?`);
    values.push(val);
  }

  if (fields.length > 0) {
    values.push(skillId);
    await db.query(`UPDATE skill_catalog SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  const skill = parseSkill(await db.queryOne('SELECT * FROM skill_catalog WHERE id = ?', [skillId]));
  emitter.emit(EVENTS.SKILL_UPDATED, { id: skillId, actorAdminId: String(actorAdminId) });
  return { success: true, skill };
}

/**
 * Delete a skill from the catalog.
 * @param {string|number} actorAdminId
 * @param {number} skillId
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function deleteSkill(actorAdminId, skillId) {
  const row = await db.queryOne('SELECT id FROM skill_catalog WHERE id = ?', [skillId]);
  if (!row) return { success: false, error: SKILL_ERRORS.NOT_FOUND };
  await db.query('DELETE FROM skill_catalog WHERE id = ?', [skillId]);
  emitter.emit(EVENTS.SKILL_DELETED, { id: skillId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a single skill by ID.
 * @param {number} skillId
 * @returns {Promise<Object|null>}
 */
async function getSkill(skillId) {
  return parseSkill(await db.queryOne('SELECT * FROM skill_catalog WHERE id = ?', [skillId]));
}

/**
 * List skills with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {string} [opts.class_name]
 * @param {string} [opts.branch]
 * @param {number} [opts.tier]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Promise<Object[]>}
 */
async function listSkills({ search = '', class_name = '', branch = '', tier = 0, limit = 50, offset = 0 } = {}) {
  const lim = Math.max(1, Math.floor(Number(limit)));
  const off = Math.max(0, Math.floor(Number(offset)));

  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (class_name) {
    if (class_name === 'Universal') {
      conditions.push('class_name IS NULL');
    } else {
      conditions.push('class_name = ?');
      params.push(class_name);
    }
  }
  if (branch) {
    conditions.push('branch = ?');
    params.push(branch);
  }
  if (tier && Number(tier) > 0) {
    conditions.push('tier = ?');
    params.push(Number(tier));
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT * FROM skill_catalog ${where} ORDER BY class_name ASC, branch ASC, tier ASC LIMIT ${lim} OFFSET ${off}`,
    params
  );
  return rows.map(parseSkill);
}

/**
 * Count skills matching filter.
 * @param {string} [search]
 * @param {string} [class_name]
 * @returns {Promise<number>}
 */
async function countSkills(search = '', class_name = '') {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (class_name) {
    if (class_name === 'Universal') {
      conditions.push('class_name IS NULL');
    } else {
      conditions.push('class_name = ?');
      params.push(class_name);
    }
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [{ total }] = await db.query(
    `SELECT COUNT(*) AS total FROM skill_catalog ${where}`,
    params
  );
  return total;
}

/**
 * List all skills for a class grouped by branch.
 * @param {string} className - class name, or 'Universal' for universal skills
 * @returns {Promise<Object>} { branchName: [skills...], ... }
 */
async function listByClass(className) {
  let rows;
  if (className === 'Universal') {
    rows = await db.query(
      'SELECT * FROM skill_catalog WHERE class_name IS NULL ORDER BY tier ASC, name ASC',
      []
    );
  } else {
    rows = await db.query(
      'SELECT * FROM skill_catalog WHERE class_name = ? ORDER BY branch ASC, tier ASC',
      [className]
    );
  }

  const grouped = {};
  for (const row of rows) {
    const branchKey = row.branch || 'Universal';
    if (!grouped[branchKey]) grouped[branchKey] = [];
    grouped[branchKey].push(parseSkill(row));
  }
  return grouped;
}

// ── Skill Branches ────────────────────────────────────────────────────────────

/**
 * List all branches for a given category, ordered by sort_order then name.
 * @param {string} categoryName
 * @returns {Promise<Array<{id, category_name, name, sort_order}>>}
 */
async function listBranches(categoryName) {
  return db.query(
    'SELECT id, category_name, name, sort_order FROM skill_branches WHERE category_name = ? ORDER BY sort_order ASC, name ASC',
    [categoryName]
  );
}

/**
 * Create a new branch under a category.
 * @param {string} categoryName
 * @param {string} name
 * @returns {Promise<{success: boolean, branch?: Object, error?: string}>}
 */
async function createBranch(categoryName, name) {
  if (!categoryName || !name || !name.trim()) return { success: false, error: 'name_required' };
  const trimmed = name.trim();
  const existing = await db.queryOne(
    'SELECT id FROM skill_branches WHERE category_name = ? AND name = ?',
    [categoryName, trimmed]
  );
  if (existing) return { success: false, error: 'duplicate_name' };

  const result = await db.query(
    'INSERT INTO skill_branches (category_name, name, sort_order) VALUES (?, ?, 100)',
    [categoryName, trimmed]
  );
  const branch = await db.queryOne(
    'SELECT id, category_name, name, sort_order FROM skill_branches WHERE id = ?',
    [result.insertId]
  );
  return { success: true, branch };
}

/**
 * Delete a branch. Skills assigned to this branch have their branch set to NULL.
 * @param {number} branchId
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function deleteBranch(branchId) {
  const row = await db.queryOne(
    'SELECT id, category_name, name FROM skill_branches WHERE id = ?',
    [branchId]
  );
  if (!row) return { success: false, error: 'not_found' };
  await db.query(
    'UPDATE skill_catalog SET branch = NULL WHERE class_name = ? AND branch = ?',
    [row.category_name, row.name]
  );
  await db.query('DELETE FROM skill_branches WHERE id = ?', [branchId]);
  return { success: true };
}

// ── Skill Categories ──────────────────────────────────────────────────────────

/**
 * List all skill categories ordered by sort_order then name.
 * @returns {Promise<Array<{id, name, is_system, sort_order}>>}
 */
async function listCategories() {
  return db.query('SELECT id, name, is_system, sort_order FROM skill_categories ORDER BY sort_order ASC, name ASC');
}

/**
 * Create a custom skill category.
 * @param {string} name
 * @returns {Promise<{success: boolean, category?: Object, error?: string}>}
 */
async function createCategory(name) {
  if (!name || typeof name !== 'string' || !name.trim()) {
    return { success: false, error: 'name_required' };
  }
  const trimmed = name.trim();
  const existing = await db.queryOne('SELECT id FROM skill_categories WHERE name = ?', [trimmed]);
  if (existing) return { success: false, error: 'duplicate_name' };

  const result = await db.query(
    'INSERT INTO skill_categories (name, is_system, sort_order) VALUES (?, 0, 100)',
    [trimmed]
  );
  const category = await db.queryOne('SELECT id, name, is_system, sort_order FROM skill_categories WHERE id = ?', [result.insertId]);
  return { success: true, category };
}

/**
 * Delete a custom (non-system) skill category.
 * Skills assigned to this category will have their class_name set to NULL (Universal).
 * @param {number} categoryId
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function deleteCategory(categoryId) {
  const row = await db.queryOne('SELECT id, name, is_system FROM skill_categories WHERE id = ?', [categoryId]);
  if (!row) return { success: false, error: 'not_found' };
  if (row.is_system) return { success: false, error: 'cannot_delete_system_category' };

  // Move skills that belong to this category to Universal
  await db.query('UPDATE skill_catalog SET class_name = NULL WHERE class_name = ?', [row.name]);
  await db.query('DELETE FROM skill_categories WHERE id = ?', [categoryId]);
  return { success: true };
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  SKILL_ERRORS,
  EVENTS,
  CLASS_NAMES,
  createSkill,
  updateSkill,
  deleteSkill,
  getSkill,
  listSkills,
  countSkills,
  listByClass,
  listCategories,
  createCategory,
  deleteCategory,
  listBranches,
  createBranch,
  deleteBranch,
  on,
  off
};
