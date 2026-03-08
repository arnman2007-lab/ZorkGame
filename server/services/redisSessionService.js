/**
 * Redis Session Service
 * Provides Redis-backed session storage with the same interface as playerSessionManager.
 * Falls back gracefully when Redis is unavailable.
 */

const Redis = require('ioredis');

// Session key prefixes
const KEY_PREFIX = 'session:';
const CHAR_INDEX_PREFIX = 'char_session:';
const CLIENT_INDEX_PREFIX = 'client_session:';
const SESSIONS_SET = 'active_sessions';

// Default Redis configuration
const DEFAULT_REDIS_CONFIG = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0', 10),
  lazyConnect: true,
  enableOfflineQueue: false,
  retryStrategy: () => null // Do not retry - fail fast
};

// Default session TTL (1 hour)
const DEFAULT_SESSION_TTL = 3600;

// Session states
const SESSION_STATES = {
  CONNECTING: 'connecting',
  ONLINE: 'online',
  IDLE: 'idle',
  AFK: 'afk',
  DISCONNECTING: 'disconnecting',
  OFFLINE: 'offline'
};

// Internal state
let redisClient = null;
let connected = false;
let config = {
  sessionTTL: DEFAULT_SESSION_TTL,
  keyPrefix: KEY_PREFIX
};

/**
 * Create and connect a Redis client
 * @param {Object|import('ioredis').Redis} options - Redis config options or a pre-built client (for testing)
 * @returns {Promise<boolean>} True if connected
 */
async function connect(options = {}) {
  // Allow injecting a pre-built client (e.g., a mock in tests)
  if (options && typeof options.get === 'function' && typeof options.set === 'function') {
    redisClient = options;
    connected = true;
    return true;
  }

  const redisConfig = { ...DEFAULT_REDIS_CONFIG, ...options };

  try {
    redisClient = new Redis(redisConfig);
    await redisClient.connect();
    connected = true;
    return true;
  } catch (err) {
    connected = false;
    redisClient = null;
    return false;
  }
}

/**
 * Disconnect from Redis
 * @returns {Promise<void>}
 */
async function disconnect() {
  if (redisClient && typeof redisClient.quit === 'function') {
    try {
      await redisClient.quit();
    } catch (_) {
      // ignore
    }
  }
  redisClient = null;
  connected = false;
}

/**
 * Check if Redis is available
 * @returns {boolean}
 */
function isConnected() {
  return connected && redisClient !== null;
}

/**
 * Configure the service
 * @param {Object} options
 * @param {number} [options.sessionTTL] - Session TTL in seconds
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset internal state (for testing)
 */
async function reset() {
  if (isConnected()) {
    try {
      // Get all session keys and delete them
      const userIds = await redisClient.smembers(SESSIONS_SET);
      if (userIds.length > 0) {
        const pipeline = redisClient.pipeline();
        for (const userId of userIds) {
          pipeline.del(`${KEY_PREFIX}${userId}`);
          pipeline.srem(SESSIONS_SET, userId);
        }
        await pipeline.exec();
      }
    } catch (_) {
      // ignore
    }
  }
  config = { sessionTTL: DEFAULT_SESSION_TTL, keyPrefix: KEY_PREFIX };
}

// ============================================================
// Session Lifecycle
// ============================================================

/**
 * Create a new session for a user
 * @param {number} userId
 * @param {Object} options
 * @param {string} [options.clientId]
 * @param {string} [options.username]
 * @param {string} [options.ipAddress]
 * @returns {Promise<Object|null>} Session data or null if Redis unavailable
 */
async function createSession(userId, options = {}) {
  if (!userId || typeof userId !== 'number') return null;
  if (!isConnected()) return null;

  // End any existing session
  await endSession(userId, { reason: 'new_session' });

  const now = Date.now();
  const session = {
    userId,
    username: options.username || null,
    clientId: options.clientId || null,
    characterId: null,
    characterName: null,
    state: SESSION_STATES.CONNECTING,
    loginTime: now,
    lastActivity: now,
    lastStateChange: now,
    ipAddress: options.ipAddress || null,
    metadata: options.metadata || {}
  };

  try {
    const pipeline = redisClient.pipeline();
    pipeline.set(`${KEY_PREFIX}${userId}`, JSON.stringify(session), 'EX', config.sessionTTL);
    pipeline.sadd(SESSIONS_SET, String(userId));
    if (options.clientId) {
      pipeline.set(`${CLIENT_INDEX_PREFIX}${options.clientId}`, String(userId), 'EX', config.sessionTTL);
    }
    await pipeline.exec();
    return _buildSessionData(session);
  } catch (err) {
    return null;
  }
}

/**
 * End a user's session
 * @param {number} userId
 * @param {Object} options
 * @returns {Promise<boolean>}
 */
async function endSession(userId, options = {}) {
  if (!userId || !isConnected()) return false;

  try {
    const raw = await redisClient.get(`${KEY_PREFIX}${userId}`);
    if (!raw) return false;

    const session = JSON.parse(raw);
    const pipeline = redisClient.pipeline();
    pipeline.del(`${KEY_PREFIX}${userId}`);
    pipeline.srem(SESSIONS_SET, String(userId));
    if (session.characterId) {
      pipeline.del(`${CHAR_INDEX_PREFIX}${session.characterId}`);
    }
    if (session.clientId) {
      pipeline.del(`${CLIENT_INDEX_PREFIX}${session.clientId}`);
    }
    await pipeline.exec();
    return true;
  } catch (err) {
    return false;
  }
}

// ============================================================
// Session State
// ============================================================

/**
 * Update a session's state
 * @param {number} userId
 * @param {string} newState
 * @returns {Promise<boolean>}
 */
async function setSessionState(userId, newState) {
  if (!isConnected()) return false;
  if (!Object.values(SESSION_STATES).includes(newState)) return false;

  const session = await _loadSession(userId);
  if (!session) return false;

  session.state = newState;
  session.lastStateChange = Date.now();
  return _saveSession(userId, session);
}

async function setOnline(userId) { return setSessionState(userId, SESSION_STATES.ONLINE); }
async function setIdle(userId)   { return setSessionState(userId, SESSION_STATES.IDLE); }
async function setAFK(userId)    { return setSessionState(userId, SESSION_STATES.AFK); }

// ============================================================
// Character Management
// ============================================================

/**
 * Associate a character with the session
 * @param {number} userId
 * @param {number} characterId
 * @param {string} [characterName]
 * @returns {Promise<boolean>}
 */
async function selectCharacter(userId, characterId, characterName = null) {
  if (!isConnected() || !characterId || typeof characterId !== 'number') return false;

  const session = await _loadSession(userId);
  if (!session) return false;

  // Remove old character index
  if (session.characterId && session.characterId !== characterId) {
    await redisClient.del(`${CHAR_INDEX_PREFIX}${session.characterId}`);
  }

  session.characterId = characterId;
  session.characterName = characterName;
  session.lastActivity = Date.now();

  try {
    const pipeline = redisClient.pipeline();
    pipeline.set(`${KEY_PREFIX}${userId}`, JSON.stringify(session), 'EX', config.sessionTTL);
    pipeline.set(`${CHAR_INDEX_PREFIX}${characterId}`, String(userId), 'EX', config.sessionTTL);
    await pipeline.exec();
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Deselect the current character from the session
 * @param {number} userId
 * @returns {Promise<boolean>}
 */
async function deselectCharacter(userId) {
  if (!isConnected()) return false;

  const session = await _loadSession(userId);
  if (!session || !session.characterId) return false;

  const characterId = session.characterId;
  session.characterId = null;
  session.characterName = null;
  session.lastActivity = Date.now();

  try {
    const pipeline = redisClient.pipeline();
    pipeline.set(`${KEY_PREFIX}${userId}`, JSON.stringify(session), 'EX', config.sessionTTL);
    pipeline.del(`${CHAR_INDEX_PREFIX}${characterId}`);
    await pipeline.exec();
    return true;
  } catch (err) {
    return false;
  }
}

// ============================================================
// Activity Tracking
// ============================================================

/**
 * Update last activity time
 * @param {number} userId
 * @returns {Promise<boolean>}
 */
async function updateActivity(userId) {
  if (!isConnected()) return false;

  const session = await _loadSession(userId);
  if (!session) return false;

  session.lastActivity = Date.now();

  // Auto-transition from idle/afk to online
  if (session.state === SESSION_STATES.IDLE || session.state === SESSION_STATES.AFK) {
    session.state = SESSION_STATES.ONLINE;
    session.lastStateChange = session.lastActivity;
  }

  return _saveSession(userId, session);
}

/**
 * Update client ID for a session
 * @param {number} userId
 * @param {string} clientId
 * @returns {Promise<boolean>}
 */
async function updateClientId(userId, clientId) {
  if (!isConnected()) return false;

  const session = await _loadSession(userId);
  if (!session) return false;

  try {
    const pipeline = redisClient.pipeline();

    // Remove old client index
    if (session.clientId) {
      pipeline.del(`${CLIENT_INDEX_PREFIX}${session.clientId}`);
    }

    session.clientId = clientId;
    pipeline.set(`${KEY_PREFIX}${userId}`, JSON.stringify(session), 'EX', config.sessionTTL);
    if (clientId) {
      pipeline.set(`${CLIENT_INDEX_PREFIX}${clientId}`, String(userId), 'EX', config.sessionTTL);
    }
    await pipeline.exec();
    return true;
  } catch (err) {
    return false;
  }
}

// ============================================================
// Session Queries
// ============================================================

/**
 * Get session data for a user
 * @param {number} userId
 * @returns {Promise<Object|null>}
 */
async function getSession(userId) {
  if (!isConnected()) return null;
  const session = await _loadSession(userId);
  return session ? _buildSessionData(session) : null;
}

/**
 * Alias for getSession
 */
async function getSessionData(userId) {
  return getSession(userId);
}

/**
 * Get session by character ID
 * @param {number} characterId
 * @returns {Promise<Object|null>}
 */
async function getSessionByCharacter(characterId) {
  if (!isConnected()) return null;
  try {
    const userId = await redisClient.get(`${CHAR_INDEX_PREFIX}${characterId}`);
    if (!userId) return null;
    return getSession(parseInt(userId, 10));
  } catch (err) {
    return null;
  }
}

/**
 * Get session by WebSocket client ID
 * @param {string} clientId
 * @returns {Promise<Object|null>}
 */
async function getSessionByClient(clientId) {
  if (!isConnected()) return null;
  try {
    const userId = await redisClient.get(`${CLIENT_INDEX_PREFIX}${clientId}`);
    if (!userId) return null;
    return getSession(parseInt(userId, 10));
  } catch (err) {
    return null;
  }
}

/**
 * Get all active sessions
 * @param {Object} options
 * @param {boolean} [options.withCharacter]
 * @param {string} [options.state]
 * @returns {Promise<Array<Object>>}
 */
async function getAllSessions(options = {}) {
  if (!isConnected()) return [];

  try {
    const userIds = await redisClient.smembers(SESSIONS_SET);
    const results = [];

    for (const userId of userIds) {
      const session = await _loadSession(parseInt(userId, 10));
      if (!session) continue;

      if (options.withCharacter && !session.characterId) continue;
      if (options.state && session.state !== options.state) continue;

      results.push(_buildSessionData(session));
    }

    return results;
  } catch (err) {
    return [];
  }
}

// ============================================================
// Online Status Checks
// ============================================================

/**
 * Check if a user is online
 * @param {number} userId
 * @returns {Promise<boolean>}
 */
async function isOnline(userId) {
  if (!isConnected()) return false;
  const session = await _loadSession(userId);
  if (!session) return false;
  return session.state !== SESSION_STATES.OFFLINE && session.state !== SESSION_STATES.DISCONNECTING;
}

/**
 * Check if a character is online
 * @param {number} characterId
 * @returns {Promise<boolean>}
 */
async function isCharacterOnline(characterId) {
  const session = await getSessionByCharacter(characterId);
  return session !== null && session.state !== SESSION_STATES.OFFLINE;
}

/**
 * Get all online user IDs
 * @returns {Promise<Array<number>>}
 */
async function getOnlineUserIds() {
  if (!isConnected()) return [];
  try {
    const userIds = await redisClient.smembers(SESSIONS_SET);
    const online = [];
    for (const userId of userIds) {
      const session = await _loadSession(parseInt(userId, 10));
      if (session && session.state !== SESSION_STATES.OFFLINE && session.state !== SESSION_STATES.DISCONNECTING) {
        online.push(parseInt(userId, 10));
      }
    }
    return online;
  } catch (err) {
    return [];
  }
}

/**
 * Get online player count
 * @param {Object} options
 * @param {boolean} [options.withCharacter]
 * @returns {Promise<number>}
 */
async function getOnlineCount(options = {}) {
  const sessions = await getAllSessions(options);
  if (options.withCharacter) {
    return sessions.filter(s => s.characterId !== null).length;
  }
  return sessions.filter(s => s.state !== SESSION_STATES.OFFLINE && s.state !== SESSION_STATES.DISCONNECTING).length;
}

// ============================================================
// Metadata
// ============================================================

/**
 * Set metadata on a session
 * @param {number} userId
 * @param {string} key
 * @param {*} value
 * @returns {Promise<boolean>}
 */
async function setMetadata(userId, key, value) {
  if (!isConnected()) return false;

  const session = await _loadSession(userId);
  if (!session) return false;

  session.metadata[key] = value;
  return _saveSession(userId, session);
}

/**
 * Get metadata from a session
 * @param {number} userId
 * @param {string} key
 * @returns {Promise<*>}
 */
async function getMetadata(userId, key) {
  if (!isConnected()) return undefined;

  const session = await _loadSession(userId);
  if (!session) return undefined;

  return session.metadata[key];
}

// ============================================================
// Statistics
// ============================================================

/**
 * Get session service statistics
 * @returns {Promise<Object>}
 */
async function getStats() {
  if (!isConnected()) {
    return { connected: false, totalSessions: 0, activeCharacters: 0 };
  }

  try {
    const userIds = await redisClient.smembers(SESSIONS_SET);
    const stateCounts = {};
    for (const state of Object.values(SESSION_STATES)) {
      stateCounts[state] = 0;
    }
    let activeCharacters = 0;

    for (const userId of userIds) {
      const session = await _loadSession(parseInt(userId, 10));
      if (session) {
        stateCounts[session.state] = (stateCounts[session.state] || 0) + 1;
        if (session.characterId) activeCharacters++;
      }
    }

    return {
      connected: true,
      totalSessions: userIds.length,
      activeCharacters,
      byState: stateCounts
    };
  } catch (err) {
    return { connected: false, totalSessions: 0, activeCharacters: 0 };
  }
}

// ============================================================
// Internal helpers
// ============================================================

async function _loadSession(userId) {
  try {
    const raw = await redisClient.get(`${KEY_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

async function _saveSession(userId, session) {
  try {
    await redisClient.set(`${KEY_PREFIX}${userId}`, JSON.stringify(session), 'EX', config.sessionTTL);
    return true;
  } catch (err) {
    return false;
  }
}

function _buildSessionData(session) {
  const now = Date.now();
  return {
    userId: session.userId,
    username: session.username,
    clientId: session.clientId,
    characterId: session.characterId,
    characterName: session.characterName,
    state: session.state,
    loginTime: session.loginTime,
    lastActivity: session.lastActivity,
    lastStateChange: session.lastStateChange,
    sessionDuration: now - session.loginTime,
    timeSinceActivity: now - session.lastActivity,
    ipAddress: session.ipAddress,
    metadata: { ...session.metadata }
  };
}

module.exports = {
  SESSION_STATES,

  // Connection
  connect,
  disconnect,
  isConnected,
  configure,
  reset,

  // Session lifecycle
  createSession,
  endSession,

  // Session state
  setSessionState,
  setOnline,
  setIdle,
  setAFK,

  // Character management
  selectCharacter,
  deselectCharacter,

  // Activity tracking
  updateActivity,
  updateClientId,

  // Session queries
  getSession,
  getSessionData,
  getSessionByCharacter,
  getSessionByClient,
  getAllSessions,

  // Online status
  isOnline,
  isCharacterOnline,
  getOnlineUserIds,
  getOnlineCount,

  // Metadata
  setMetadata,
  getMetadata,

  // Statistics
  getStats
};
