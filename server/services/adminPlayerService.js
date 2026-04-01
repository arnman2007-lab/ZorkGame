/**
 * Admin Player Management Service
 * Provides admin operations: view players, edit player data, ban/unban.
 * Ban state is persisted in the users table (is_banned, ban_reason, ban_expires_at).
 */

const db = require('../database');
const wsAdmin = require('../wsAdmin');
const EventEmitter = require('events');

const EVENTS = {
  PLAYER_BANNED: 'PLAYER_BANNED',
  PLAYER_UNBANNED: 'PLAYER_UNBANNED',
  PLAYER_EDITED: 'PLAYER_EDITED',
  NOTE_ADDED: 'NOTE_ADDED',
  PLAYER_KICKED: 'PLAYER_KICKED'
};

const BAN_ERRORS = {
  NOT_FOUND: 'player_not_found',
  ALREADY_BANNED: 'already_banned',
  NOT_BANNED: 'not_banned',
  INVALID_DURATION: 'invalid_duration'
};

// Kick log: in-memory (kick = ephemeral disconnect event)
const kickLog = [];
let nextKickId = 1;

const emitter = new EventEmitter();

// ─── Player list / view ───────────────────────────────────────────────────────

async function listPlayers({ search = '', limit = 50, offset = 0 } = {}) {
  const q = search ? `%${search}%` : '%';
  const rows = await db.query(
    `SELECT u.id, u.username, u.email, u.created_at, u.is_banned, u.ban_reason, u.ban_expires_at,
            COUNT(c.id) AS character_count
     FROM users u LEFT JOIN characters c ON c.user_id = u.id
     WHERE u.username LIKE ? OR u.email LIKE ?
     GROUP BY u.id ORDER BY u.username ASC LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    [q, q]
  );
  return rows;
}

async function countPlayers(search = '') {
  const q = search ? `%${search}%` : '%';
  const [{total}] = await db.query(
    'SELECT COUNT(*) AS total FROM users WHERE username LIKE ? OR email LIKE ?', [q, q]
  );
  return total;
}

async function getPlayer(userId) {
  const user = await db.queryOne(
    `SELECT u.id, u.username, u.email, u.created_at, u.is_banned, u.ban_reason, u.ban_expires_at, u.banned_at, u.banned_by
     FROM users u WHERE u.id=?`, [userId]
  );
  if (!user) return null;
  // Check expired ban
  if (user.is_banned && user.ban_expires_at && new Date(user.ban_expires_at) < new Date()) {
    await db.query('UPDATE users SET is_banned=0, ban_reason=NULL, ban_expires_at=NULL WHERE id=?', [userId]);
    user.is_banned = 0;
  }
  return user;
}

async function editPlayer(actorAdminId, targetUserId, changes) {
  const user = await db.queryOne('SELECT id FROM users WHERE id=?', [targetUserId]);
  if (!user) return { success: false, error: BAN_ERRORS.NOT_FOUND };
  const allowed = {};
  if (changes.email) allowed.email = changes.email;
  if (Object.keys(allowed).length === 0) return { success: false, error: 'No valid fields to update' };
  const sets = Object.keys(allowed).map(k => `${k}=?`).join(',');
  await db.query(`UPDATE users SET ${sets} WHERE id=?`, [...Object.values(allowed), targetUserId]);
  emitter.emit(EVENTS.PLAYER_EDITED, { targetUserId, actorAdminId, changes });
  return { success: true };
}

// ─── Ban system (DB-backed) ───────────────────────────────────────────────────

async function banPlayer({ actorAdminId, targetUserId, reason, durationHours = null }) {
  const user = await db.queryOne('SELECT id, username, is_banned FROM users WHERE id=?', [targetUserId]);
  if (!user) return { success: false, error: BAN_ERRORS.NOT_FOUND };
  if (user.is_banned) return { success: false, error: BAN_ERRORS.ALREADY_BANNED };

  if (durationHours !== null && (typeof durationHours !== 'number' || durationHours <= 0)) {
    return { success: false, error: BAN_ERRORS.INVALID_DURATION };
  }

  const expiresAt = durationHours ? new Date(Date.now() + durationHours * 3600000) : null;

  await db.query(
    'UPDATE users SET is_banned=1, ban_reason=?, ban_expires_at=?, banned_at=NOW(), banned_by=? WHERE id=?',
    [reason || 'No reason provided', expiresAt, String(actorAdminId), targetUserId]
  );

  // Disconnect their active WebSocket sessions
  wsAdmin.disconnectUser(targetUserId);

  const ban = { userId: targetUserId, reason, bannedBy: actorAdminId, expiresAt };
  emitter.emit(EVENTS.PLAYER_BANNED, { userId: targetUserId, ban });
  return { success: true, ban };
}

async function unbanPlayer(actorAdminId, targetUserId) {
  const user = await db.queryOne('SELECT id, is_banned FROM users WHERE id=?', [targetUserId]);
  if (!user) return { success: false, error: BAN_ERRORS.NOT_FOUND };
  if (!user.is_banned) return { success: false, error: BAN_ERRORS.NOT_BANNED };

  await db.query(
    'UPDATE users SET is_banned=0, ban_reason=NULL, ban_expires_at=NULL WHERE id=?',
    [targetUserId]
  );
  emitter.emit(EVENTS.PLAYER_UNBANNED, { userId: targetUserId, actorAdminId });
  return { success: true };
}

async function isBanned(userId) {
  const user = await db.queryOne('SELECT is_banned, ban_expires_at FROM users WHERE id=?', [userId]);
  if (!user || !user.is_banned) return false;
  if (user.ban_expires_at && new Date(user.ban_expires_at) < new Date()) {
    await db.query('UPDATE users SET is_banned=0, ban_reason=NULL, ban_expires_at=NULL WHERE id=?', [userId]);
    return false;
  }
  return true;
}

async function getBan(userId) {
  const user = await db.queryOne(
    'SELECT is_banned, ban_reason, ban_expires_at, banned_at, banned_by FROM users WHERE id=?', [userId]
  );
  if (!user || !user.is_banned) return null;
  if (user.ban_expires_at && new Date(user.ban_expires_at) < new Date()) return null;
  return user;
}

async function listBans() {
  const rows = await db.query(
    `SELECT id AS userId, username, ban_reason, ban_expires_at, banned_at, banned_by
     FROM users WHERE is_banned=1`
  );
  // Auto-clear expired
  const now = new Date();
  const expired = rows.filter(r => r.ban_expires_at && new Date(r.ban_expires_at) < now);
  for (const r of expired) {
    await db.query('UPDATE users SET is_banned=0, ban_reason=NULL, ban_expires_at=NULL WHERE id=?', [r.userId]);
  }
  return rows.filter(r => !r.ban_expires_at || new Date(r.ban_expires_at) >= now);
}

// ─── Admin notes (in-memory for now) ─────────────────────────────────────────

const noteRegistry = new Map();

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

function getNotes(userId) {
  return noteRegistry.get(String(userId)) || [];
}

// ─── Kick system ──────────────────────────────────────────────────────────────

function kickPlayer({ actorAdminId, targetUserId, reason, username }) {
  if (!actorAdminId && actorAdminId !== 0) return { success: false, error: 'actor_required' };
  if (!targetUserId && targetUserId !== 0) return { success: false, error: 'target_required' };

  const kick = {
    id: nextKickId++,
    targetUserId: String(targetUserId),
    actorAdminId: String(actorAdminId),
    username: username || null,
    reason: reason || 'No reason provided',
    kickedAt: new Date().toISOString()
  };
  kickLog.push(kick);
  wsAdmin.disconnectUser(targetUserId);
  emitter.emit(EVENTS.PLAYER_KICKED, { targetUserId: String(targetUserId), kick });
  return { success: true, kick };
}

function getKickLog({ targetUserId, adminId, limit = 50, offset = 0 } = {}) {
  let entries = [...kickLog].reverse();
  if (targetUserId !== undefined) entries = entries.filter(e => e.targetUserId === String(targetUserId));
  if (adminId !== undefined) entries = entries.filter(e => e.actorAdminId === String(adminId));
  return entries.slice(offset, offset + limit);
}

function countKicks({ targetUserId, adminId } = {}) {
  return getKickLog({ targetUserId, adminId, limit: Infinity }).length;
}

function getLastKick(targetUserId) {
  const uid = String(targetUserId);
  for (let i = kickLog.length - 1; i >= 0; i--) {
    if (kickLog[i].targetUserId === uid) return kickLog[i];
  }
  return null;
}

function reset() {
  noteRegistry.clear();
  kickLog.length = 0;
  nextKickId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

// Legacy sync stubs retained for any callers that haven't been updated
function upsertPlayer() {}

module.exports = {
  EVENTS, BAN_ERRORS,
  upsertPlayer,
  getPlayer, listPlayers, countPlayers, editPlayer,
  banPlayer, unbanPlayer, isBanned, getBan, listBans,
  addNote, getNotes,
  kickPlayer, getKickLog, countKicks, getLastKick,
  reset, on, off
};
