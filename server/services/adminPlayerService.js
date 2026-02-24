/**
 * Admin Player Management Service
 * Provides admin operations: view players, edit player data, ban/unban.
 *
 * In this implementation player records are managed in-memory (keyed by userId).
 * In production these would read/write to the database users/characters tables.
 */

const EventEmitter = require('events');

const EVENTS = {
  PLAYER_BANNED: 'PLAYER_BANNED',
  PLAYER_UNBANNED: 'PLAYER_UNBANNED',
  PLAYER_EDITED: 'PLAYER_EDITED',
  NOTE_ADDED: 'NOTE_ADDED'
};

const BAN_ERRORS = {
  NOT_FOUND: 'player_not_found',
  ALREADY_BANNED: 'already_banned',
  NOT_BANNED: 'not_banned',
  INVALID_DURATION: 'invalid_duration'
};

// In-memory player registry (userId → record)
// In production this wraps DB queries
const playerRegistry = new Map();

// Ban records: userId → ban info
const banRegistry = new Map();

// Admin notes: userId → string[]
const noteRegistry = new Map();

const emitter = new EventEmitter();

// ─── Player registry helpers ──────────────────────────────────────────────────

/**
 * Register or update a player record (called when player data is known).
 * @param {string|number} userId
 * @param {Object} data - { username, email, createdAt, characterCount, ... }
 */
function upsertPlayer(userId, data) {
  const uid = String(userId);
  const existing = playerRegistry.get(uid) || {};
  playerRegistry.set(uid, { ...existing, userId: uid, ...data, updatedAt: new Date().toISOString() });
}

/**
 * Get a player record.
 * @param {string|number} userId
 * @returns {Object|null}
 */
function getPlayer(userId) {
  return playerRegistry.get(String(userId)) || null;
}

/**
 * List all player records with optional text search on username.
 * @param {Object} [opts]
 * @param {string} [opts.search]  - Filter by username substring
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listPlayers({ search = '', limit = 50, offset = 0 } = {}) {
  let players = Array.from(playerRegistry.values());
  if (search) {
    const q = search.toLowerCase();
    players = players.filter(p => p.username && p.username.toLowerCase().includes(q));
  }
  return players.slice(offset, offset + limit);
}

/**
 * Count player records.
 * @param {string} [search]
 * @returns {number}
 */
function countPlayers(search = '') {
  if (!search) return playerRegistry.size;
  return listPlayers({ search, limit: Infinity }).length;
}

/**
 * Edit player fields (username, email, etc.).
 * @param {string|number} actorAdminId
 * @param {string|number} targetUserId
 * @param {Object} changes - Fields to update
 * @returns {{success: boolean, player?: Object, error?: string}}
 */
function editPlayer(actorAdminId, targetUserId, changes) {
  const uid = String(targetUserId);
  const player = playerRegistry.get(uid);
  if (!player) return { success: false, error: BAN_ERRORS.NOT_FOUND };

  // Apply changes (whitelist safe fields)
  const ALLOWED = ['username', 'email', 'notes'];
  for (const key of ALLOWED) {
    if (key in changes) player[key] = changes[key];
  }
  player.updatedAt = new Date().toISOString();
  player.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.PLAYER_EDITED, { targetUserId: uid, actorAdminId: String(actorAdminId), changes });
  return { success: true, player };
}

// ─── Ban system ───────────────────────────────────────────────────────────────

/**
 * Ban a player.
 * @param {Object} params
 * @param {string|number} params.actorAdminId
 * @param {string|number} params.targetUserId
 * @param {string} params.reason
 * @param {number|null} [params.durationHours] - null = permanent
 * @returns {{success: boolean, ban?: Object, error?: string}}
 */
function banPlayer({ actorAdminId, targetUserId, reason, durationHours = null }) {
  const uid = String(targetUserId);

  if (banRegistry.has(uid)) {
    return { success: false, error: BAN_ERRORS.ALREADY_BANNED };
  }

  if (durationHours !== null && (typeof durationHours !== 'number' || durationHours <= 0)) {
    return { success: false, error: BAN_ERRORS.INVALID_DURATION };
  }

  const now = Date.now();
  const ban = {
    userId: uid,
    reason: reason || 'No reason provided',
    bannedBy: String(actorAdminId),
    bannedAt: new Date(now).toISOString(),
    permanent: durationHours === null,
    durationHours,
    expiresAt: durationHours !== null ? new Date(now + durationHours * 3600000).toISOString() : null,
    expiresAtMs: durationHours !== null ? now + durationHours * 3600000 : null
  };

  banRegistry.set(uid, ban);
  emitter.emit(EVENTS.PLAYER_BANNED, { userId: uid, ban });
  return { success: true, ban };
}

/**
 * Unban a player.
 * @param {string|number} actorAdminId
 * @param {string|number} targetUserId
 * @returns {{success: boolean, error?: string}}
 */
function unbanPlayer(actorAdminId, targetUserId) {
  const uid = String(targetUserId);
  if (!banRegistry.has(uid)) {
    return { success: false, error: BAN_ERRORS.NOT_BANNED };
  }
  banRegistry.delete(uid);
  emitter.emit(EVENTS.PLAYER_UNBANNED, { userId: uid, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Check if a player is currently banned (and ban hasn't expired).
 * @param {string|number} userId
 * @returns {boolean}
 */
function isBanned(userId) {
  const uid = String(userId);
  const ban = banRegistry.get(uid);
  if (!ban) return false;
  if (!ban.permanent && ban.expiresAtMs && Date.now() > ban.expiresAtMs) {
    banRegistry.delete(uid);
    return false;
  }
  return true;
}

/**
 * Get ban info for a player (null if not banned / expired).
 * @param {string|number} userId
 * @returns {Object|null}
 */
function getBan(userId) {
  if (!isBanned(userId)) return null;
  return banRegistry.get(String(userId)) || null;
}

/**
 * List all current bans.
 * @returns {Object[]}
 */
function listBans() {
  const now = Date.now();
  const result = [];
  for (const [uid, ban] of banRegistry) {
    if (ban.permanent || !ban.expiresAtMs || now <= ban.expiresAtMs) {
      result.push(ban);
    } else {
      banRegistry.delete(uid);
    }
  }
  return result;
}

// ─── Admin notes on players ───────────────────────────────────────────────────

/**
 * Add an admin note to a player's record.
 * @param {string|number} actorAdminId
 * @param {string|number} targetUserId
 * @param {string} note
 * @returns {{success: boolean, notes?: string[]}}
 */
function addNote(actorAdminId, targetUserId, note) {
  const uid = String(targetUserId);
  if (!note || typeof note !== 'string') return { success: false, error: 'note is required' };
  const entry = `[${new Date().toISOString()}] (admin:${actorAdminId}) ${note}`;
  const notes = noteRegistry.get(uid) || [];
  notes.push(entry);
  noteRegistry.set(uid, notes);
  emitter.emit(EVENTS.NOTE_ADDED, { userId: uid, note: entry });
  return { success: true, notes };
}

/**
 * Get admin notes for a player.
 * @param {string|number} userId
 * @returns {string[]}
 */
function getNotes(userId) {
  return noteRegistry.get(String(userId)) || [];
}

function reset() {
  playerRegistry.clear();
  banRegistry.clear();
  noteRegistry.clear();
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  EVENTS,
  BAN_ERRORS,
  upsertPlayer,
  getPlayer,
  listPlayers,
  countPlayers,
  editPlayer,
  banPlayer,
  unbanPlayer,
  isBanned,
  getBan,
  listBans,
  addNote,
  getNotes,
  reset,
  on,
  off
};
