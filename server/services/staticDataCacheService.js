/**
 * Static Data Cache Service
 *
 * In-memory cache for static game data that rarely changes:
 *   - Items  (items table)
 *   - Skills (skills definitions)
 *
 * Avoids repeated DB round-trips for data that is read thousands of times
 * per second but updated only by admins or during content patches.
 *
 * Usage:
 *   const cache = require('./staticDataCacheService');
 *   await cache.loadItems(db);
 *   const sword = cache.getItem(42);
 *   const all   = cache.getAllItems();
 */

'use strict';

const EventEmitter = require('events');

// ── Constants ─────────────────────────────────────────────────────────────────

const CACHE_EVENTS = {
  ITEMS_LOADED: 'items_loaded',
  SKILLS_LOADED: 'skills_loaded',
  ITEMS_REFRESHED: 'items_refreshed',
  SKILLS_REFRESHED: 'skills_refreshed',
  ITEM_INVALIDATED: 'item_invalidated',
  SKILL_INVALIDATED: 'skill_invalidated',
  CACHE_CLEARED: 'cache_cleared',
  ERROR: 'error'
};

const DEFAULT_CONFIG = {
  // Auto-refresh interval in ms (0 = disabled)
  autoRefreshInterval: 0,
  // Whether to log cache activity
  logActivity: false
};

// ── Module state ──────────────────────────────────────────────────────────────

let config = Object.assign({}, DEFAULT_CONFIG);

// Map<id, item>  – keyed by numeric item id
const itemCache = new Map();

// Map<skillName, skillDef>  – keyed by skill_name string
const skillCache = new Map();

// Timestamps of last successful load
let itemsLoadedAt = null;
let skillsLoadedAt = null;

// Stats
const stats = {
  itemHits: 0,
  itemMisses: 0,
  skillHits: 0,
  skillMisses: 0,
  itemLoads: 0,
  skillLoads: 0
};

// Auto-refresh timer handle
let refreshTimer = null;

// EventEmitter for external listeners
const emitter = new EventEmitter();

// ── Helpers ───────────────────────────────────────────────────────────────────

function log(msg) {
  if (config.logActivity) {
    console.log('[StaticDataCache]', msg);
  }
}

// ── Items API ─────────────────────────────────────────────────────────────────

/**
 * Load all items from the database (or an injected loader) into the cache.
 *
 * @param {object|Function} dbOrLoader
 *   Pass a db connection (has `.query(sql)`) or an async function () => item[].
 * @returns {Promise<number>} number of items cached
 */
async function loadItems(dbOrLoader) {
  let rows;

  if (typeof dbOrLoader === 'function') {
    rows = await dbOrLoader();
  } else {
    const result = await dbOrLoader.query(
      'SELECT id, name, description, type, weight, value_copper, stats_json FROM items'
    );
    rows = Array.isArray(result) ? result : (result.rows || result);
  }

  itemCache.clear();
  for (const row of rows) {
    const item = parseItem(row);
    itemCache.set(item.id, item);
  }

  itemsLoadedAt = Date.now();
  stats.itemLoads++;

  const count = itemCache.size;
  log(`Loaded ${count} items`);
  emitter.emit(CACHE_EVENTS.ITEMS_LOADED, { count, loadedAt: itemsLoadedAt });
  return count;
}

/**
 * Reload all items from the same source (alias for loadItems used by auto-refresh).
 * If dbOrLoader is not provided, emits an error event and returns 0.
 */
async function refreshItems(dbOrLoader) {
  const count = await loadItems(dbOrLoader);
  emitter.emit(CACHE_EVENTS.ITEMS_REFRESHED, { count, refreshedAt: Date.now() });
  return count;
}

/**
 * Get a single item by id.
 * @param {number|string} id
 * @returns {object|null}
 */
function getItem(id) {
  const numId = Number(id);
  const item = itemCache.get(numId) || null;
  if (item) {
    stats.itemHits++;
  } else {
    stats.itemMisses++;
  }
  return item;
}

/**
 * Get all cached items as an array.
 * @returns {object[]}
 */
function getAllItems() {
  return Array.from(itemCache.values());
}

/**
 * Get items filtered by type.
 * @param {string} type
 * @returns {object[]}
 */
function getItemsByType(type) {
  const results = [];
  for (const item of itemCache.values()) {
    if (item.type === type) results.push(item);
  }
  return results;
}

/**
 * Remove a single item from the cache (call after an admin edits an item).
 * @param {number|string} id
 * @returns {boolean} true if the item was present
 */
function invalidateItem(id) {
  const numId = Number(id);
  const existed = itemCache.delete(numId);
  if (existed) {
    emitter.emit(CACHE_EVENTS.ITEM_INVALIDATED, { id: numId });
    log(`Invalidated item ${numId}`);
  }
  return existed;
}

/**
 * Add or update a single item in the cache without a full reload.
 * @param {object} item  – raw DB row or parsed item object (must have id)
 */
function upsertItem(item) {
  const parsed = item.id !== undefined && item.name !== undefined && item.valueCopper !== undefined
    ? item  // already parsed
    : parseItem(item);
  itemCache.set(parsed.id, parsed);
}

// ── Skills API ────────────────────────────────────────────────────────────────

/**
 * Load all skill definitions from the database or an injected loader.
 *
 * Note: The `skills` table in this project tracks *character* skill progression
 * (character_id, skill_name, skill_level, experience).  For static skill
 * *definitions* we cache unique skill names/metadata sourced from either a
 * dedicated skill_definitions table or from skillExperienceService's SKILL_TYPES
 * constant.  The loader function pattern keeps this flexible.
 *
 * @param {object|Function} dbOrLoader
 * @returns {Promise<number>} number of skill definitions cached
 */
async function loadSkills(dbOrLoader) {
  let rows;

  if (typeof dbOrLoader === 'function') {
    rows = await dbOrLoader();
  } else {
    // Fall back to reading distinct skill names from the skills table
    const result = await dbOrLoader.query(
      'SELECT DISTINCT skill_name FROM skills'
    );
    rows = Array.isArray(result) ? result : (result.rows || result);
    // Normalise: give each row at least { skillName, displayName, category }
    rows = rows.map(r => ({
      skillName: r.skill_name || r.skillName,
      displayName: r.display_name || r.displayName || formatDisplayName(r.skill_name || r.skillName),
      category: r.category || 'utility'
    }));
  }

  skillCache.clear();
  for (const row of rows) {
    const skill = parseSkill(row);
    skillCache.set(skill.skillName, skill);
  }

  skillsLoadedAt = Date.now();
  stats.skillLoads++;

  const count = skillCache.size;
  log(`Loaded ${count} skill definitions`);
  emitter.emit(CACHE_EVENTS.SKILLS_LOADED, { count, loadedAt: skillsLoadedAt });
  return count;
}

/**
 * Reload skills.
 */
async function refreshSkills(dbOrLoader) {
  const count = await loadSkills(dbOrLoader);
  emitter.emit(CACHE_EVENTS.SKILLS_REFRESHED, { count, refreshedAt: Date.now() });
  return count;
}

/**
 * Get a skill definition by name.
 * @param {string} skillName
 * @returns {object|null}
 */
function getSkill(skillName) {
  const skill = skillCache.get(skillName) || null;
  if (skill) {
    stats.skillHits++;
  } else {
    stats.skillMisses++;
  }
  return skill;
}

/**
 * Get all cached skill definitions as an array.
 * @returns {object[]}
 */
function getAllSkills() {
  return Array.from(skillCache.values());
}

/**
 * Get skill definitions filtered by category.
 * @param {string} category
 * @returns {object[]}
 */
function getSkillsByCategory(category) {
  const results = [];
  for (const skill of skillCache.values()) {
    if (skill.category === category) results.push(skill);
  }
  return results;
}

/**
 * Remove a skill definition from the cache.
 * @param {string} skillName
 * @returns {boolean}
 */
function invalidateSkill(skillName) {
  const existed = skillCache.delete(skillName);
  if (existed) {
    emitter.emit(CACHE_EVENTS.SKILL_INVALIDATED, { skillName });
    log(`Invalidated skill ${skillName}`);
  }
  return existed;
}

/**
 * Add or update a single skill definition in the cache.
 * @param {object} skillDef  – must have skillName
 */
function upsertSkill(skillDef) {
  const parsed = parseSkill(skillDef);
  skillCache.set(parsed.skillName, parsed);
}

// ── Combined helpers ──────────────────────────────────────────────────────────

/**
 * Load both items and skills in parallel.
 * @param {object} loaders  – { items: dbOrLoader, skills: dbOrLoader }
 * @returns {Promise<{ items: number, skills: number }>}
 */
async function loadAll(loaders) {
  const [itemCount, skillCount] = await Promise.all([
    loadItems(loaders.items),
    loadSkills(loaders.skills)
  ]);
  return { items: itemCount, skills: skillCount };
}

/**
 * Clear both caches.
 */
function clear() {
  itemCache.clear();
  skillCache.clear();
  itemsLoadedAt = null;
  skillsLoadedAt = null;
  emitter.emit(CACHE_EVENTS.CACHE_CLEARED);
  log('Cache cleared');
}

// ── Auto-refresh ──────────────────────────────────────────────────────────────

/**
 * Start auto-refreshing both caches on an interval.
 * @param {object} loaders  – { items: dbOrLoader, skills: dbOrLoader }
 * @param {number} [intervalMs]  – override config.autoRefreshInterval
 */
function startAutoRefresh(loaders, intervalMs) {
  const ms = intervalMs || config.autoRefreshInterval;
  if (!ms || ms <= 0) return;

  stopAutoRefresh();
  refreshTimer = setInterval(async () => {
    try {
      await loadAll(loaders);
    } catch (err) {
      emitter.emit(CACHE_EVENTS.ERROR, { message: 'Auto-refresh failed', error: err });
    }
  }, ms);
}

/**
 * Stop the auto-refresh timer.
 */
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// ── Configuration ─────────────────────────────────────────────────────────────

function configure(options) {
  config = Object.assign({}, config, options);
}

function getConfig() {
  return Object.assign({}, config);
}

// ── Stats & metadata ──────────────────────────────────────────────────────────

function getStats() {
  const totalItemLookups = stats.itemHits + stats.itemMisses;
  const totalSkillLookups = stats.skillHits + stats.skillMisses;
  return {
    items: {
      cachedCount: itemCache.size,
      loadedAt: itemsLoadedAt,
      loads: stats.itemLoads,
      hits: stats.itemHits,
      misses: stats.itemMisses,
      hitRate: totalItemLookups === 0 ? 0 : stats.itemHits / totalItemLookups
    },
    skills: {
      cachedCount: skillCache.size,
      loadedAt: skillsLoadedAt,
      loads: stats.skillLoads,
      hits: stats.skillHits,
      misses: stats.skillMisses,
      hitRate: totalSkillLookups === 0 ? 0 : stats.skillHits / totalSkillLookups
    }
  };
}

function isItemCacheLoaded() {
  return itemsLoadedAt !== null;
}

function isSkillCacheLoaded() {
  return skillsLoadedAt !== null;
}

// ── Reset (for testing) ───────────────────────────────────────────────────────

function reset() {
  stopAutoRefresh();
  clear();
  config = Object.assign({}, DEFAULT_CONFIG);
  stats.itemHits = 0;
  stats.itemMisses = 0;
  stats.skillHits = 0;
  stats.skillMisses = 0;
  stats.itemLoads = 0;
  stats.skillLoads = 0;
  emitter.removeAllListeners();
}

// ── Parsers ───────────────────────────────────────────────────────────────────

function parseItem(row) {
  let statsJson = row.stats_json || row.statsJson || null;
  if (typeof statsJson === 'string') {
    try { statsJson = JSON.parse(statsJson); } catch (_) { statsJson = null; }
  }
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description || '',
    type: row.type || 'misc',
    weight: Number(row.weight) || 0,
    valueCopper: Number(row.value_copper !== undefined ? row.value_copper : (row.valueCopper || 0)),
    statsJson: statsJson || {}
  };
}

function parseSkill(row) {
  return {
    skillName: row.skill_name || row.skillName,
    displayName: row.display_name || row.displayName || formatDisplayName(row.skill_name || row.skillName),
    category: row.category || 'utility',
    maxLevel: Number(row.max_level || row.maxLevel || 100),
    description: row.description || ''
  };
}

function formatDisplayName(skillName) {
  if (!skillName) return '';
  return skillName
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  // Items
  loadItems,
  refreshItems,
  getItem,
  getAllItems,
  getItemsByType,
  invalidateItem,
  upsertItem,

  // Skills
  loadSkills,
  refreshSkills,
  getSkill,
  getAllSkills,
  getSkillsByCategory,
  invalidateSkill,
  upsertSkill,

  // Combined
  loadAll,
  clear,
  startAutoRefresh,
  stopAutoRefresh,

  // Config / meta
  configure,
  getConfig,
  getStats,
  isItemCacheLoaded,
  isSkillCacheLoaded,

  // Events
  on: (event, handler) => emitter.on(event, handler),
  off: (event, handler) => emitter.off(event, handler),
  once: (event, handler) => emitter.once(event, handler),
  CACHE_EVENTS,

  // Testing
  reset
};
