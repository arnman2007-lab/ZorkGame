/**
 * State Sync Service
 * Synchronizes in-memory game state to the database
 * Provides scheduled and on-demand sync operations
 */

const db = require('../database');
const playerPositionTracker = require('./playerPositionTracker');
const playerSessionManager = require('./playerSessionManager');
const autoSaveService = require('./autoSaveService');

/**
 * Sync events for logging/callbacks
 */
const SYNC_EVENTS = {
  SYNC_STARTED: 'sync_started',
  SYNC_COMPLETED: 'sync_completed',
  SYNC_FAILED: 'sync_failed',
  CHARACTER_SYNCED: 'character_synced',
  BATCH_SYNCED: 'batch_synced',
  SCHEDULED_SYNC: 'scheduled_sync'
};

/**
 * Sync types
 */
const SYNC_TYPES = {
  POSITION: 'position',
  FULL: 'full',
  CRITICAL: 'critical',
  PERIODIC: 'periodic',
  SHUTDOWN: 'shutdown'
};

/**
 * Configuration
 */
let config = {
  enabled: true,                    // Whether sync is enabled
  syncInterval: 60 * 1000,          // Default sync interval (1 minute)
  batchSize: 100,                   // Max characters per batch
  retryAttempts: 3,                 // Retry attempts on failure
  retryDelay: 1000,                 // Delay between retries (ms)
  logSyncs: false,                  // Log sync operations
  criticalSyncOnError: true         // Force critical sync on errors
};

/**
 * Sync state tracking
 */
let syncState = {
  lastSync: null,
  lastSyncDuration: 0,
  syncCount: 0,
  failedSyncs: 0,
  charactersSynced: 0,
  isSyncing: false,
  scheduledSyncTimer: null
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the sync service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and state
 */
function reset() {
  stopScheduledSync();

  config = {
    enabled: true,
    syncInterval: 60 * 1000,
    batchSize: 100,
    retryAttempts: 3,
    retryDelay: 1000,
    logSyncs: false,
    criticalSyncOnError: true
  };

  syncState = {
    lastSync: null,
    lastSyncDuration: 0,
    syncCount: 0,
    failedSyncs: 0,
    charactersSynced: 0,
    isSyncing: false,
    scheduledSyncTimer: null
  };

  eventListeners.clear();
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a sync event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logSyncs) {
    console.log(`[StateSync] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[StateSync] Event listener error:`, error);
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
 * Get characters to sync from in-memory state
 * @returns {Array<Object>} Array of character data to sync
 */
function getCharactersToSync() {
  const charactersToSync = [];

  // Get all tracked positions
  const positions = playerPositionTracker.getAllPositions();

  for (const position of positions) {
    const characterId = position.characterId;

    // Get session data for additional info
    const session = playerSessionManager.getSessionByCharacter(characterId);

    charactersToSync.push({
      characterId,
      position: {
        mapId: position.mapId,
        x: position.x,
        y: position.y,
        locationId: position.locationId
      },
      session: session ? {
        userId: session.userId,
        state: session.state,
        lastActivity: session.lastActivity
      } : null,
      updatedAt: position.updatedAt
    });
  }

  return charactersToSync;
}

/**
 * Sync a single character's position to the database
 * @param {number} characterId - Character ID
 * @param {Object} positionData - Position data to sync
 * @returns {Promise<Object>} Sync result
 */
async function syncCharacterPosition(characterId, positionData) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      characterId,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!positionData) {
    return {
      success: false,
      characterId,
      error: 'No position data provided',
      errorCode: 'NO_POSITION_DATA'
    };
  }

  try {
    const updateFields = [];
    const updateValues = [];

    if (positionData.mapId !== undefined) {
      updateFields.push('current_map = ?');
      updateValues.push(positionData.mapId);
    }

    if (positionData.x !== undefined) {
      updateFields.push('x_coord = ?');
      updateValues.push(positionData.x);
    }

    if (positionData.y !== undefined) {
      updateFields.push('y_coord = ?');
      updateValues.push(positionData.y);
    }

    if (updateFields.length === 0) {
      return {
        success: true,
        characterId,
        synced: false,
        reason: 'No fields to update'
      };
    }

    // Add last_saved_at
    updateFields.push('last_saved_at = NOW()');
    updateValues.push(characterId);

    await db.query(
      `UPDATE characters SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    emitEvent(SYNC_EVENTS.CHARACTER_SYNCED, {
      characterId,
      position: positionData,
      timestamp: Date.now()
    });

    return {
      success: true,
      characterId,
      synced: true,
      fieldsUpdated: updateFields.length - 1 // Exclude last_saved_at from count
    };
  } catch (error) {
    return {
      success: false,
      characterId,
      error: error.message,
      errorCode: 'SYNC_ERROR'
    };
  }
}

/**
 * Sync a character's full state to the database
 * @param {number} characterId - Character ID
 * @param {Object} characterData - Character data to sync
 * @returns {Promise<Object>} Sync result
 */
async function syncCharacterFull(characterId, characterData) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      characterId,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Use auto-save service for full character sync
  return autoSaveService.forceSave(characterId, characterData);
}

/**
 * Batch sync multiple characters' positions
 * @param {Array<Object>} characters - Array of {characterId, position} objects
 * @returns {Promise<Object>} Batch sync result
 */
async function batchSyncPositions(characters) {
  if (!Array.isArray(characters) || characters.length === 0) {
    return {
      success: true,
      synced: 0,
      failed: 0,
      results: []
    };
  }

  const results = [];
  let synced = 0;
  let failed = 0;

  // Process in batches to avoid overwhelming the database
  const batches = [];
  for (let i = 0; i < characters.length; i += config.batchSize) {
    batches.push(characters.slice(i, i + config.batchSize));
  }

  for (const batch of batches) {
    const batchResults = await Promise.all(
      batch.map(async ({ characterId, position }) => {
        const result = await syncCharacterPosition(characterId, position);
        if (result.success && result.synced) {
          synced++;
        } else if (!result.success) {
          failed++;
        }
        return result;
      })
    );
    results.push(...batchResults);
  }

  emitEvent(SYNC_EVENTS.BATCH_SYNCED, {
    total: characters.length,
    synced,
    failed,
    timestamp: Date.now()
  });

  return {
    success: failed === 0,
    synced,
    failed,
    total: characters.length,
    results
  };
}

/**
 * Perform a full sync of all in-memory state to database
 * @param {Object} options - Sync options
 * @param {string} [options.type] - Sync type (position, full, critical, periodic, shutdown)
 * @param {boolean} [options.force] - Force sync even if already syncing
 * @returns {Promise<Object>} Sync result
 */
async function syncAll(options = {}) {
  const syncType = options.type || SYNC_TYPES.FULL;
  const force = options.force || false;

  // Check if sync is enabled
  if (!config.enabled && syncType !== SYNC_TYPES.CRITICAL && syncType !== SYNC_TYPES.SHUTDOWN) {
    return {
      success: false,
      synced: false,
      reason: 'Sync is disabled',
      syncType
    };
  }

  // Check if already syncing (unless forced)
  if (syncState.isSyncing && !force) {
    return {
      success: false,
      synced: false,
      reason: 'Sync already in progress',
      syncType
    };
  }

  const startTime = Date.now();
  syncState.isSyncing = true;

  emitEvent(SYNC_EVENTS.SYNC_STARTED, {
    syncType,
    timestamp: startTime
  });

  try {
    // Get all characters to sync
    const characters = getCharactersToSync();

    if (characters.length === 0) {
      syncState.isSyncing = false;
      return {
        success: true,
        synced: true,
        charactersCount: 0,
        duration: Date.now() - startTime,
        syncType
      };
    }

    // Prepare sync data
    const syncData = characters.map(char => ({
      characterId: char.characterId,
      position: char.position
    }));

    // Perform batch sync with retry logic
    let result;
    let attempts = 0;

    while (attempts < config.retryAttempts) {
      attempts++;
      result = await batchSyncPositions(syncData);

      if (result.success || result.failed === 0) {
        break;
      }

      if (attempts < config.retryAttempts) {
        await new Promise(resolve => setTimeout(resolve, config.retryDelay));
      }
    }

    const endTime = Date.now();
    const duration = endTime - startTime;

    // Update sync state
    syncState.lastSync = endTime;
    syncState.lastSyncDuration = duration;
    syncState.syncCount++;
    syncState.charactersSynced += result.synced;

    if (result.failed > 0) {
      syncState.failedSyncs++;
    }

    syncState.isSyncing = false;

    emitEvent(SYNC_EVENTS.SYNC_COMPLETED, {
      syncType,
      charactersCount: characters.length,
      synced: result.synced,
      failed: result.failed,
      duration,
      attempts,
      timestamp: endTime
    });

    return {
      success: result.failed === 0,
      synced: true,
      charactersCount: characters.length,
      syncedCount: result.synced,
      failedCount: result.failed,
      duration,
      attempts,
      syncType
    };
  } catch (error) {
    const endTime = Date.now();
    syncState.failedSyncs++;
    syncState.isSyncing = false;

    emitEvent(SYNC_EVENTS.SYNC_FAILED, {
      syncType,
      error: error.message,
      timestamp: endTime
    });

    return {
      success: false,
      synced: false,
      error: error.message,
      errorCode: 'SYNC_FAILED',
      duration: endTime - startTime,
      syncType
    };
  }
}

/**
 * Perform a periodic sync (used by scheduled sync)
 * @returns {Promise<Object>} Sync result
 */
async function periodicSync() {
  return syncAll({ type: SYNC_TYPES.PERIODIC });
}

/**
 * Perform a critical sync (used before shutdown or on errors)
 * @returns {Promise<Object>} Sync result
 */
async function criticalSync() {
  return syncAll({ type: SYNC_TYPES.CRITICAL, force: true });
}

/**
 * Perform a shutdown sync (final sync before server stops)
 * @returns {Promise<Object>} Sync result
 */
async function shutdownSync() {
  stopScheduledSync();
  return syncAll({ type: SYNC_TYPES.SHUTDOWN, force: true });
}

/**
 * Start scheduled periodic sync
 * @param {number} [interval] - Sync interval in milliseconds (uses config.syncInterval if not provided)
 * @returns {Object} Result with timer info
 */
function startScheduledSync(interval) {
  const syncInterval = interval || config.syncInterval;

  // Stop existing timer if any
  stopScheduledSync();

  syncState.scheduledSyncTimer = setInterval(async () => {
    emitEvent(SYNC_EVENTS.SCHEDULED_SYNC, {
      timestamp: Date.now()
    });

    await periodicSync();
  }, syncInterval);

  return {
    started: true,
    interval: syncInterval
  };
}

/**
 * Stop scheduled periodic sync
 * @returns {Object} Result
 */
function stopScheduledSync() {
  if (syncState.scheduledSyncTimer) {
    clearInterval(syncState.scheduledSyncTimer);
    syncState.scheduledSyncTimer = null;
    return { stopped: true };
  }
  return { stopped: false, reason: 'No scheduled sync running' };
}

/**
 * Check if scheduled sync is running
 * @returns {boolean} True if scheduled sync is active
 */
function isScheduledSyncRunning() {
  return syncState.scheduledSyncTimer !== null;
}

/**
 * Sync a specific character immediately
 * @param {number} characterId - Character ID
 * @param {Object} [options] - Sync options
 * @param {boolean} [options.full] - Perform full sync (not just position)
 * @returns {Promise<Object>} Sync result
 */
async function syncCharacter(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      characterId,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get position from tracker
  const position = playerPositionTracker.getPosition(characterId);

  if (!position) {
    return {
      success: false,
      characterId,
      error: 'Character not being tracked',
      errorCode: 'NOT_TRACKED'
    };
  }

  if (options.full) {
    // Get full character data and sync
    try {
      const characterData = await autoSaveService.getCharacterData(characterId);
      if (!characterData) {
        return {
          success: false,
          characterId,
          error: 'Character not found in database',
          errorCode: 'NOT_FOUND'
        };
      }

      // Merge position data
      characterData.currentMap = position.mapId;
      characterData.x = position.x;
      characterData.y = position.y;

      return syncCharacterFull(characterId, characterData);
    } catch (error) {
      return {
        success: false,
        characterId,
        error: error.message,
        errorCode: 'SYNC_ERROR'
      };
    }
  }

  // Position-only sync
  return syncCharacterPosition(characterId, {
    mapId: position.mapId,
    x: position.x,
    y: position.y
  });
}

/**
 * Get time since last sync
 * @returns {number|null} Milliseconds since last sync, or null if never synced
 */
function getTimeSinceLastSync() {
  if (!syncState.lastSync) {
    return null;
  }
  return Date.now() - syncState.lastSync;
}

/**
 * Check if a sync is needed based on interval
 * @returns {boolean} True if sync is needed
 */
function needsSync() {
  const timeSince = getTimeSinceLastSync();

  if (timeSince === null) {
    return true;
  }

  return timeSince >= config.syncInterval;
}

/**
 * Get sync service statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    enabled: config.enabled,
    isSyncing: syncState.isSyncing,
    scheduledSyncRunning: isScheduledSyncRunning(),
    lastSync: syncState.lastSync,
    lastSyncDuration: syncState.lastSyncDuration,
    timeSinceLastSync: getTimeSinceLastSync(),
    totalSyncs: syncState.syncCount,
    failedSyncs: syncState.failedSyncs,
    totalCharactersSynced: syncState.charactersSynced,
    config: {
      syncInterval: config.syncInterval,
      batchSize: config.batchSize,
      retryAttempts: config.retryAttempts
    }
  };
}

/**
 * Get current sync state
 * @returns {Object} Sync state
 */
function getSyncState() {
  return { ...syncState, scheduledSyncTimer: syncState.scheduledSyncTimer !== null };
}

module.exports = {
  // Constants
  SYNC_EVENTS,
  SYNC_TYPES,

  // Configuration
  configure,
  reset,
  getConfig,

  // Core sync functions
  syncAll,
  syncCharacter,
  syncCharacterPosition,
  syncCharacterFull,
  batchSyncPositions,

  // Specialized syncs
  periodicSync,
  criticalSync,
  shutdownSync,

  // Scheduled sync
  startScheduledSync,
  stopScheduledSync,
  isScheduledSyncRunning,

  // Query functions
  getCharactersToSync,
  getTimeSinceLastSync,
  needsSync,

  // Events
  on,
  off,

  // Statistics
  getStats,
  getSyncState
};
