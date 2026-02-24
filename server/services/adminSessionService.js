/**
 * Admin Session Service
 * Tracks active admin sessions and enforces session timeout.
 *
 * Admin sessions are separate from regular user JWT sessions — they represent
 * the elevated admin context after admin login. A session expires after
 * inactivity (default 30 minutes) regardless of JWT validity.
 */

const EventEmitter = require('events');

const EVENTS = {
  SESSION_CREATED: 'SESSION_CREATED',
  SESSION_REFRESHED: 'SESSION_REFRESHED',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  SESSION_TERMINATED: 'SESSION_TERMINATED'
};

const SESSION_ERRORS = {
  NOT_FOUND: 'session_not_found',
  EXPIRED: 'session_expired',
  ALREADY_EXISTS: 'session_already_exists'
};

const DEFAULT_CONFIG = {
  timeoutMs: 30 * 60 * 1000,   // 30 minutes of inactivity
  maxSessions: 1000,             // Max concurrent admin sessions
  cleanupIntervalMs: 60 * 1000  // How often to sweep expired sessions (1 min)
};

let config = Object.assign({}, DEFAULT_CONFIG);

// Map: sessionId → session object
const sessions = new Map();

let cleanupTimer = null;
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Generate a simple session ID
 * @returns {string}
 */
function generateSessionId() {
  return `admsess_${Date.now()}_${(nextId++).toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Create a new admin session for a user.
 * @param {string|number} userId
 * @param {string} level - admin level at time of login
 * @param {Object} [meta] - optional metadata (ip, userAgent, etc.)
 * @returns {{success: boolean, session?: Object, error?: string}}
 */
function createSession(userId, level, meta = {}) {
  const uid = String(userId);
  const now = Date.now();

  const sessionId = generateSessionId();
  const session = {
    sessionId,
    userId: uid,
    level,
    createdAt: new Date(now).toISOString(),
    lastActiveAt: new Date(now).toISOString(),
    lastActiveMs: now,
    expiresAt: new Date(now + config.timeoutMs).toISOString(),
    expiresAtMs: now + config.timeoutMs,
    meta
  };

  sessions.set(sessionId, session);
  emitter.emit(EVENTS.SESSION_CREATED, { sessionId, userId: uid, level });
  return { success: true, session };
}

/**
 * Validate a session (check it exists and hasn't expired).
 * Refreshes the expiry on success.
 * @param {string} sessionId
 * @returns {{success: boolean, session?: Object, error?: string}}
 */
function validateSession(sessionId) {
  const session = sessions.get(sessionId);

  if (!session) {
    return { success: false, error: SESSION_ERRORS.NOT_FOUND };
  }

  const now = Date.now();
  if (now > session.expiresAtMs) {
    sessions.delete(sessionId);
    emitter.emit(EVENTS.SESSION_EXPIRED, { sessionId, userId: session.userId });
    return { success: false, error: SESSION_ERRORS.EXPIRED };
  }

  // Refresh last active time
  session.lastActiveAt = new Date(now).toISOString();
  session.lastActiveMs = now;
  session.expiresAtMs = now + config.timeoutMs;
  session.expiresAt = new Date(session.expiresAtMs).toISOString();

  emitter.emit(EVENTS.SESSION_REFRESHED, { sessionId, userId: session.userId });
  return { success: true, session };
}

/**
 * Terminate (invalidate) an admin session explicitly (logout).
 * @param {string} sessionId
 * @returns {{success: boolean, error?: string}}
 */
function terminateSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) {
    return { success: false, error: SESSION_ERRORS.NOT_FOUND };
  }
  sessions.delete(sessionId);
  emitter.emit(EVENTS.SESSION_TERMINATED, { sessionId, userId: session.userId });
  return { success: true };
}

/**
 * Terminate all sessions for a specific admin user.
 * @param {string|number} userId
 * @returns {number} Number of sessions terminated
 */
function terminateUserSessions(userId) {
  const uid = String(userId);
  let count = 0;
  for (const [id, session] of sessions) {
    if (session.userId === uid) {
      sessions.delete(id);
      emitter.emit(EVENTS.SESSION_TERMINATED, { sessionId: id, userId: uid });
      count++;
    }
  }
  return count;
}

/**
 * Get session info without refreshing.
 * @param {string} sessionId
 * @returns {Object|null}
 */
function getSession(sessionId) {
  return sessions.get(sessionId) || null;
}

/**
 * Get all active (non-expired) sessions for a user.
 * @param {string|number} userId
 * @returns {Object[]}
 */
function getUserSessions(userId) {
  const uid = String(userId);
  const now = Date.now();
  const result = [];
  for (const session of sessions.values()) {
    if (session.userId === uid && now <= session.expiresAtMs) {
      result.push(session);
    }
  }
  return result;
}

/**
 * Get count of currently active sessions.
 * @returns {number}
 */
function getActiveSessionCount() {
  const now = Date.now();
  let count = 0;
  for (const session of sessions.values()) {
    if (now <= session.expiresAtMs) count++;
  }
  return count;
}

/**
 * Sweep and remove all expired sessions.
 * @returns {number} Count of expired sessions removed
 */
function cleanupExpired() {
  const now = Date.now();
  let count = 0;
  for (const [id, session] of sessions) {
    if (now > session.expiresAtMs) {
      sessions.delete(id);
      emitter.emit(EVENTS.SESSION_EXPIRED, { sessionId: id, userId: session.userId });
      count++;
    }
  }
  return count;
}

/**
 * Configure session service.
 * @param {Object} opts
 */
function configure(opts = {}) {
  config = Object.assign({}, config, opts);
}

function getConfig() {
  return Object.assign({}, config);
}

function reset() {
  sessions.clear();
  nextId = 1;
  config = Object.assign({}, DEFAULT_CONFIG);
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  EVENTS,
  SESSION_ERRORS,
  DEFAULT_CONFIG,
  createSession,
  validateSession,
  terminateSession,
  terminateUserSessions,
  getSession,
  getUserSessions,
  getActiveSessionCount,
  cleanupExpired,
  configure,
  getConfig,
  reset,
  on,
  off
};
