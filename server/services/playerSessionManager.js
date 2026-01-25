/**
 * Player Session Manager
 * Tracks online players and their session state
 */

/**
 * Session states
 */
const SESSION_STATES = {
  CONNECTING: 'connecting',
  ONLINE: 'online',
  IDLE: 'idle',
  AFK: 'afk',
  DISCONNECTING: 'disconnecting',
  OFFLINE: 'offline'
};

/**
 * Session events for logging/callbacks
 */
const SESSION_EVENTS = {
  SESSION_STARTED: 'session_started',
  SESSION_ENDED: 'session_ended',
  STATE_CHANGED: 'state_changed',
  CHARACTER_SELECTED: 'character_selected',
  CHARACTER_DESELECTED: 'character_deselected',
  ACTIVITY_UPDATED: 'activity_updated'
};

/**
 * Active sessions storage
 * Maps userId to session data
 * @type {Map<number, Object>}
 */
const sessions = new Map();

/**
 * Character to session mapping
 * Maps characterId to userId (for quick lookups)
 * @type {Map<number, number>}
 */
const characterToUser = new Map();

/**
 * Client ID to session mapping
 * Maps WebSocket clientId to userId
 * @type {Map<string, number>}
 */
const clientToUser = new Map();

/**
 * Configuration
 */
let config = {
  idleTimeout: 5 * 60 * 1000,      // 5 minutes to become idle
  afkTimeout: 15 * 60 * 1000,      // 15 minutes to become AFK
  sessionTimeout: 60 * 60 * 1000,  // 1 hour session timeout
  trackActivity: true,              // Track last activity time
  logEvents: false                  // Log session events
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the session manager
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and clear all sessions
 */
function reset() {
  sessions.clear();
  characterToUser.clear();
  clientToUser.clear();
  eventListeners.clear();
  config = {
    idleTimeout: 5 * 60 * 1000,
    afkTimeout: 15 * 60 * 1000,
    sessionTimeout: 60 * 60 * 1000,
    trackActivity: true,
    logEvents: false
  };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a session event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logEvents) {
    console.log(`[SessionManager] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[SessionManager] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Create a new session for a user
 * @param {number} userId - User ID
 * @param {Object} options - Session options
 * @param {string} [options.clientId] - WebSocket client ID
 * @param {string} [options.username] - Username
 * @param {string} [options.ipAddress] - Client IP address
 * @returns {Object} Session data
 */
function createSession(userId, options = {}) {
  if (!userId || typeof userId !== 'number') {
    return null;
  }

  // End existing session if any
  if (sessions.has(userId)) {
    endSession(userId, { reason: 'new_session' });
  }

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

  sessions.set(userId, session);

  if (options.clientId) {
    clientToUser.set(options.clientId, userId);
  }

  emitEvent(SESSION_EVENTS.SESSION_STARTED, {
    userId,
    username: session.username,
    timestamp: now
  });

  return getSessionData(userId);
}

/**
 * End a user's session
 * @param {number} userId - User ID
 * @param {Object} options - End options
 * @param {string} [options.reason] - Reason for ending session
 * @returns {boolean} True if session was ended
 */
function endSession(userId, options = {}) {
  if (!userId || !sessions.has(userId)) {
    return false;
  }

  const session = sessions.get(userId);
  const now = Date.now();

  // Calculate session duration
  const duration = now - session.loginTime;

  // Clean up character mapping
  if (session.characterId) {
    characterToUser.delete(session.characterId);
  }

  // Clean up client mapping
  if (session.clientId) {
    clientToUser.delete(session.clientId);
  }

  // Remove session
  sessions.delete(userId);

  emitEvent(SESSION_EVENTS.SESSION_ENDED, {
    userId,
    username: session.username,
    characterId: session.characterId,
    characterName: session.characterName,
    duration,
    reason: options.reason || 'normal',
    timestamp: now
  });

  return true;
}

/**
 * Update session state
 * @param {number} userId - User ID
 * @param {string} newState - New session state
 * @returns {boolean} True if state was updated
 */
function setSessionState(userId, newState) {
  const session = sessions.get(userId);
  if (!session) {
    return false;
  }

  if (!Object.values(SESSION_STATES).includes(newState)) {
    return false;
  }

  const previousState = session.state;
  if (previousState === newState) {
    return true;
  }

  const now = Date.now();
  session.state = newState;
  session.lastStateChange = now;

  emitEvent(SESSION_EVENTS.STATE_CHANGED, {
    userId,
    username: session.username,
    previousState,
    newState,
    timestamp: now
  });

  return true;
}

/**
 * Set session to online state
 * @param {number} userId - User ID
 * @returns {boolean} Success
 */
function setOnline(userId) {
  return setSessionState(userId, SESSION_STATES.ONLINE);
}

/**
 * Set session to idle state
 * @param {number} userId - User ID
 * @returns {boolean} Success
 */
function setIdle(userId) {
  return setSessionState(userId, SESSION_STATES.IDLE);
}

/**
 * Set session to AFK state
 * @param {number} userId - User ID
 * @returns {boolean} Success
 */
function setAFK(userId) {
  return setSessionState(userId, SESSION_STATES.AFK);
}

/**
 * Select a character for the session
 * @param {number} userId - User ID
 * @param {number} characterId - Character ID
 * @param {string} [characterName] - Character name
 * @returns {boolean} True if character was selected
 */
function selectCharacter(userId, characterId, characterName = null) {
  const session = sessions.get(userId);
  if (!session) {
    return false;
  }

  if (!characterId || typeof characterId !== 'number') {
    return false;
  }

  // Deselect previous character if any
  if (session.characterId && session.characterId !== characterId) {
    characterToUser.delete(session.characterId);
  }

  const now = Date.now();
  session.characterId = characterId;
  session.characterName = characterName;
  session.lastActivity = now;

  // Map character to user
  characterToUser.set(characterId, userId);

  emitEvent(SESSION_EVENTS.CHARACTER_SELECTED, {
    userId,
    username: session.username,
    characterId,
    characterName,
    timestamp: now
  });

  return true;
}

/**
 * Deselect the current character from the session
 * @param {number} userId - User ID
 * @returns {boolean} True if character was deselected
 */
function deselectCharacter(userId) {
  const session = sessions.get(userId);
  if (!session || !session.characterId) {
    return false;
  }

  const characterId = session.characterId;
  const characterName = session.characterName;
  const now = Date.now();

  characterToUser.delete(characterId);
  session.characterId = null;
  session.characterName = null;
  session.lastActivity = now;

  emitEvent(SESSION_EVENTS.CHARACTER_DESELECTED, {
    userId,
    username: session.username,
    characterId,
    characterName,
    timestamp: now
  });

  return true;
}

/**
 * Update last activity time
 * @param {number} userId - User ID
 * @returns {boolean} True if activity was updated
 */
function updateActivity(userId) {
  if (!config.trackActivity) {
    return false;
  }

  const session = sessions.get(userId);
  if (!session) {
    return false;
  }

  const now = Date.now();
  const previousActivity = session.lastActivity;
  session.lastActivity = now;

  // Auto-transition from idle/afk to online on activity
  if (session.state === SESSION_STATES.IDLE || session.state === SESSION_STATES.AFK) {
    setSessionState(userId, SESSION_STATES.ONLINE);
  }

  emitEvent(SESSION_EVENTS.ACTIVITY_UPDATED, {
    userId,
    characterId: session.characterId,
    previousActivity,
    newActivity: now,
    timestamp: now
  });

  return true;
}

/**
 * Update client ID for a session
 * @param {number} userId - User ID
 * @param {string} clientId - New client ID
 * @returns {boolean} Success
 */
function updateClientId(userId, clientId) {
  const session = sessions.get(userId);
  if (!session) {
    return false;
  }

  // Remove old client mapping
  if (session.clientId) {
    clientToUser.delete(session.clientId);
  }

  // Set new client mapping
  session.clientId = clientId;
  if (clientId) {
    clientToUser.set(clientId, userId);
  }

  return true;
}

/**
 * Get session data for a user
 * @param {number} userId - User ID
 * @returns {Object|null} Session data or null
 */
function getSession(userId) {
  return getSessionData(userId);
}

/**
 * Get session data formatted for external use
 * @param {number} userId - User ID
 * @returns {Object|null} Session data or null
 */
function getSessionData(userId) {
  const session = sessions.get(userId);
  if (!session) {
    return null;
  }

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

/**
 * Check if a user is online
 * @param {number} userId - User ID
 * @returns {boolean} True if user has an active session
 */
function isOnline(userId) {
  const session = sessions.get(userId);
  if (!session) {
    return false;
  }
  return session.state !== SESSION_STATES.OFFLINE && session.state !== SESSION_STATES.DISCONNECTING;
}

/**
 * Check if a character is online
 * @param {number} characterId - Character ID
 * @returns {boolean} True if character is in an active session
 */
function isCharacterOnline(characterId) {
  const userId = characterToUser.get(characterId);
  return userId ? isOnline(userId) : false;
}

/**
 * Get session by character ID
 * @param {number} characterId - Character ID
 * @returns {Object|null} Session data or null
 */
function getSessionByCharacter(characterId) {
  const userId = characterToUser.get(characterId);
  return userId ? getSessionData(userId) : null;
}

/**
 * Get session by client ID
 * @param {string} clientId - WebSocket client ID
 * @returns {Object|null} Session data or null
 */
function getSessionByClient(clientId) {
  const userId = clientToUser.get(clientId);
  return userId ? getSessionData(userId) : null;
}

/**
 * Get all online sessions
 * @param {Object} options - Filter options
 * @param {boolean} [options.withCharacter] - Only sessions with a selected character
 * @param {string} [options.state] - Filter by session state
 * @returns {Array<Object>} Array of session data
 */
function getAllSessions(options = {}) {
  const result = [];

  for (const [userId] of sessions) {
    const sessionData = getSessionData(userId);
    if (!sessionData) continue;

    // Filter by character
    if (options.withCharacter && !sessionData.characterId) {
      continue;
    }

    // Filter by state
    if (options.state && sessionData.state !== options.state) {
      continue;
    }

    result.push(sessionData);
  }

  return result;
}

/**
 * Get all online users
 * @returns {Array<number>} Array of user IDs
 */
function getOnlineUserIds() {
  const result = [];
  for (const [userId, session] of sessions) {
    if (session.state !== SESSION_STATES.OFFLINE && session.state !== SESSION_STATES.DISCONNECTING) {
      result.push(userId);
    }
  }
  return result;
}

/**
 * Get all online characters
 * @returns {Array<number>} Array of character IDs
 */
function getOnlineCharacterIds() {
  return Array.from(characterToUser.keys());
}

/**
 * Get online player count
 * @param {Object} options - Filter options
 * @param {boolean} [options.withCharacter] - Only count sessions with a character
 * @returns {number} Number of online players
 */
function getOnlineCount(options = {}) {
  if (options.withCharacter) {
    return characterToUser.size;
  }

  let count = 0;
  for (const [, session] of sessions) {
    if (session.state !== SESSION_STATES.OFFLINE && session.state !== SESSION_STATES.DISCONNECTING) {
      count++;
    }
  }
  return count;
}

/**
 * Check for idle/AFK sessions and update their state
 * @returns {Object} Update results
 */
function checkIdleSessions() {
  const now = Date.now();
  const results = {
    checked: 0,
    becameIdle: 0,
    becameAFK: 0,
    timedOut: 0
  };

  for (const [userId, session] of sessions) {
    results.checked++;
    const timeSinceActivity = now - session.lastActivity;

    // Check session timeout
    if (config.sessionTimeout > 0 && (now - session.loginTime) >= config.sessionTimeout) {
      endSession(userId, { reason: 'session_timeout' });
      results.timedOut++;
      continue;
    }

    // Check AFK timeout
    if (config.afkTimeout > 0 && timeSinceActivity >= config.afkTimeout) {
      if (session.state !== SESSION_STATES.AFK) {
        setSessionState(userId, SESSION_STATES.AFK);
        results.becameAFK++;
      }
      continue;
    }

    // Check idle timeout
    if (config.idleTimeout > 0 && timeSinceActivity >= config.idleTimeout) {
      if (session.state === SESSION_STATES.ONLINE) {
        setSessionState(userId, SESSION_STATES.IDLE);
        results.becameIdle++;
      }
    }
  }

  return results;
}

/**
 * Set metadata for a session
 * @param {number} userId - User ID
 * @param {string} key - Metadata key
 * @param {*} value - Metadata value
 * @returns {boolean} Success
 */
function setMetadata(userId, key, value) {
  const session = sessions.get(userId);
  if (!session) {
    return false;
  }
  session.metadata[key] = value;
  return true;
}

/**
 * Get metadata from a session
 * @param {number} userId - User ID
 * @param {string} key - Metadata key
 * @returns {*} Metadata value or undefined
 */
function getMetadata(userId, key) {
  const session = sessions.get(userId);
  if (!session) {
    return undefined;
  }
  return session.metadata[key];
}

/**
 * Get session manager statistics
 * @returns {Object} Statistics
 */
function getStats() {
  const stateCounts = {};
  for (const state of Object.values(SESSION_STATES)) {
    stateCounts[state] = 0;
  }

  for (const [, session] of sessions) {
    stateCounts[session.state]++;
  }

  return {
    totalSessions: sessions.size,
    activeCharacters: characterToUser.size,
    connectedClients: clientToUser.size,
    byState: stateCounts,
    config: { ...config }
  };
}

module.exports = {
  // Constants
  SESSION_STATES,
  SESSION_EVENTS,

  // Configuration
  configure,
  reset,
  getConfig,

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

  // Online status checks
  isOnline,
  isCharacterOnline,
  getOnlineUserIds,
  getOnlineCharacterIds,
  getOnlineCount,

  // Session maintenance
  checkIdleSessions,

  // Metadata
  setMetadata,
  getMetadata,

  // Events
  on,
  off,

  // Statistics
  getStats
};
