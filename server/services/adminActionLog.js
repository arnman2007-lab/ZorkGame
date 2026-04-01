/**
 * Admin Action Log Service
 * Records admin actions for audit purposes.
 * In-memory log with configurable max size; designed to be persisted to DB.
 *
 * Action categories mirror admin permissions:
 *   auth, role, player, item, npc, announce, teleport, spawn,
 *   ban, kick, server, content, godmode
 */

const EventEmitter = require('events');

const ACTION_CATEGORIES = {
  AUTH:      'auth',
  ROLE:      'role',
  PLAYER:    'player',
  ITEM:      'item',
  NPC:       'npc',
  ANNOUNCE:  'announce',
  TELEPORT:  'teleport',
  SPAWN:     'spawn',
  BAN:       'ban',
  KICK:      'kick',
  SERVER:    'server',
  CONTENT:   'content',
  GODMODE:   'godmode',
  MOB:       'mob',
  OTHER:     'other'
};

const EVENTS = {
  ACTION_LOGGED: 'ACTION_LOGGED'
};

const DEFAULT_CONFIG = {
  maxEntries: 10000,   // Rolling cap; oldest entries purged when exceeded
  enabled: true
};

let config = Object.assign({}, DEFAULT_CONFIG);
let log = [];          // Array of action entries (newest last)
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Log an admin action.
 * @param {Object} params
 * @param {string|number} params.adminUserId  - Who performed the action
 * @param {string}        params.category     - ACTION_CATEGORIES value
 * @param {string}        params.action       - Short action name (e.g. 'ban_player')
 * @param {Object}        [params.details]    - Arbitrary details (target, reason, etc.)
 * @param {string}        [params.ip]         - Requester IP address
 * @returns {{success: boolean, entry?: Object}}
 */
function logAction({ adminUserId, category, action, details = {}, ip = null }) {
  if (!config.enabled) return { success: false };

  if (!adminUserId || !category || !action) {
    return { success: false, error: 'adminUserId, category, and action are required' };
  }

  const entry = {
    id: nextId++,
    adminUserId: String(adminUserId),
    category,
    action,
    details,
    ip,
    timestamp: new Date().toISOString()
  };

  log.push(entry);

  // Trim oldest entries if over cap
  if (log.length > config.maxEntries) {
    log.splice(0, log.length - config.maxEntries);
  }

  emitter.emit(EVENTS.ACTION_LOGGED, entry);
  return { success: true, entry };
}

/**
 * Get log entries with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.adminUserId]  - Filter by admin
 * @param {string} [opts.category]     - Filter by category
 * @param {string} [opts.action]       - Filter by action name
 * @param {number} [opts.limit]        - Max entries to return (default 50)
 * @param {number} [opts.offset]       - Skip first N matching entries
 * @returns {Object[]} Entries, newest first
 */
function getLog({ adminUserId, category, action, limit = 50, offset = 0 } = {}) {
  let entries = log.slice().reverse(); // newest first

  if (adminUserId) entries = entries.filter(e => e.adminUserId === String(adminUserId));
  if (category)    entries = entries.filter(e => e.category === category);
  if (action)      entries = entries.filter(e => e.action === action);

  return entries.slice(offset, offset + limit);
}

/**
 * Get total count of log entries (optionally filtered).
 * @param {Object} [filter] - Same filter params as getLog
 * @returns {number}
 */
function countLog(filter = {}) {
  return getLog({ ...filter, limit: Infinity, offset: 0 }).length;
}

/**
 * Get all actions performed by a specific admin.
 * @param {string|number} adminUserId
 * @param {number} [limit]
 * @returns {Object[]}
 */
function getAdminHistory(adminUserId, limit = 50) {
  return getLog({ adminUserId: String(adminUserId), limit });
}

/**
 * Clear all log entries (for testing / maintenance).
 */
function clearLog() {
  log = [];
  nextId = 1;
}

/**
 * Configure the log service.
 * @param {Object} opts
 * @param {number} [opts.maxEntries]
 * @param {boolean} [opts.enabled]
 */
function configure(opts = {}) {
  config = Object.assign({}, config, opts);
}

function getConfig() {
  return Object.assign({}, config);
}

function reset() {
  clearLog();
  config = Object.assign({}, DEFAULT_CONFIG);
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  ACTION_CATEGORIES,
  EVENTS,
  DEFAULT_CONFIG,
  logAction,
  getLog,
  countLog,
  getAdminHistory,
  clearLog,
  configure,
  getConfig,
  reset,
  on,
  off
};
