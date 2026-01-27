/**
 * Graceful Shutdown Handler
 * Ensures all game state is saved before the server stops
 */

const stateSyncService = require('./stateSyncService');
const playerSessionManager = require('./playerSessionManager');
const playerPositionTracker = require('./playerPositionTracker');
const playerActionQueue = require('./playerActionQueue');
const db = require('../database');

/**
 * Shutdown events for logging/callbacks
 */
const SHUTDOWN_EVENTS = {
  SHUTDOWN_INITIATED: 'shutdown_initiated',
  SHUTDOWN_PHASE: 'shutdown_phase',
  SHUTDOWN_COMPLETE: 'shutdown_complete',
  SHUTDOWN_ERROR: 'shutdown_error',
  SHUTDOWN_TIMEOUT: 'shutdown_timeout'
};

/**
 * Shutdown phases
 */
const SHUTDOWN_PHASES = {
  INITIATED: 'initiated',
  STOP_ACCEPTING: 'stop_accepting',
  SYNC_STATE: 'sync_state',
  END_SESSIONS: 'end_sessions',
  CLOSE_WEBSOCKETS: 'close_websockets',
  CLOSE_DATABASE: 'close_database',
  COMPLETE: 'complete'
};

/**
 * Configuration
 */
let config = {
  timeout: 30000,                  // Maximum time for shutdown (30 seconds)
  syncTimeout: 15000,              // Maximum time for state sync
  closeConnectionsTimeout: 10000,  // Maximum time to close connections
  logShutdown: true,               // Log shutdown events
  exitCode: 0,                     // Default exit code
  exitOnComplete: true,            // Exit process when complete
  signals: ['SIGTERM', 'SIGINT']   // Signals to listen for
};

/**
 * Shutdown state tracking
 */
let shutdownState = {
  isShuttingDown: false,
  initiatedAt: null,
  currentPhase: null,
  completedPhases: [],
  errors: [],
  results: {}
};

/**
 * Server references
 */
let serverRef = null;
let wssRef = null;

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the shutdown handler
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and state
 */
function reset() {
  config = {
    timeout: 30000,
    syncTimeout: 15000,
    closeConnectionsTimeout: 10000,
    logShutdown: true,
    exitCode: 0,
    exitOnComplete: true,
    signals: ['SIGTERM', 'SIGINT']
  };

  shutdownState = {
    isShuttingDown: false,
    initiatedAt: null,
    currentPhase: null,
    completedPhases: [],
    errors: [],
    results: {}
  };

  serverRef = null;
  wssRef = null;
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
 * Emit a shutdown event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logShutdown) {
    console.log(`[GracefulShutdown] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[GracefulShutdown] Event listener error:`, error);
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
 * Set server references for shutdown
 * @param {Object} server - HTTP server instance
 * @param {Object} wss - WebSocket server instance
 */
function setServerReferences(server, wss) {
  serverRef = server;
  wssRef = wss;
}

/**
 * Check if shutdown is in progress
 * @returns {boolean} True if shutdown is in progress
 */
function isShuttingDown() {
  return shutdownState.isShuttingDown;
}

/**
 * Get current shutdown state
 * @returns {Object} Shutdown state
 */
function getShutdownState() {
  return { ...shutdownState };
}

/**
 * Execute a shutdown phase with timeout
 * @param {string} phaseName - Phase name
 * @param {Function} phaseFunction - Phase function to execute
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<Object>} Phase result
 */
async function executePhase(phaseName, phaseFunction, timeout) {
  shutdownState.currentPhase = phaseName;

  emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_PHASE, {
    phase: phaseName,
    status: 'starting',
    timestamp: Date.now()
  });

  const startTime = Date.now();

  try {
    const result = await Promise.race([
      phaseFunction(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`Phase ${phaseName} timed out after ${timeout}ms`)), timeout)
      )
    ]);

    const duration = Date.now() - startTime;
    shutdownState.completedPhases.push(phaseName);
    shutdownState.results[phaseName] = { success: true, duration, result };

    emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_PHASE, {
      phase: phaseName,
      status: 'completed',
      duration,
      timestamp: Date.now()
    });

    return { success: true, duration, result };
  } catch (error) {
    const duration = Date.now() - startTime;
    shutdownState.errors.push({ phase: phaseName, error: error.message });
    shutdownState.results[phaseName] = { success: false, duration, error: error.message };

    emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_ERROR, {
      phase: phaseName,
      error: error.message,
      duration,
      timestamp: Date.now()
    });

    return { success: false, duration, error: error.message };
  }
}

/**
 * Phase: Stop accepting new connections
 * @returns {Promise<Object>} Phase result
 */
async function phaseStopAccepting() {
  const results = {
    httpServerClosed: false,
    message: ''
  };

  // Stop HTTP server from accepting new connections
  if (serverRef) {
    return new Promise((resolve) => {
      serverRef.close((err) => {
        if (err) {
          results.message = `HTTP server close warning: ${err.message}`;
        } else {
          results.httpServerClosed = true;
          results.message = 'HTTP server stopped accepting new connections';
        }
        resolve(results);
      });
    });
  }

  results.message = 'No HTTP server reference provided';
  return results;
}

/**
 * Phase: Sync all state to database
 * @returns {Promise<Object>} Phase result
 */
async function phaseSyncState() {
  // Perform shutdown sync
  const syncResult = await stateSyncService.shutdownSync();

  return {
    synced: syncResult.synced,
    charactersCount: syncResult.charactersCount || 0,
    syncedCount: syncResult.syncedCount || 0,
    failedCount: syncResult.failedCount || 0,
    duration: syncResult.duration || 0,
    success: syncResult.success
  };
}

/**
 * Phase: End all player sessions
 * @returns {Promise<Object>} Phase result
 */
async function phaseEndSessions() {
  const results = {
    sessionsEnded: 0,
    characterCleared: 0,
    errors: []
  };

  // Get all active sessions
  const sessions = playerSessionManager.getAllSessions();

  for (const session of sessions) {
    try {
      // Clear character from position tracker
      if (session.characterId) {
        playerPositionTracker.clearPosition(session.characterId);
        results.characterCleared++;

        // Clear any queued actions
        try {
          playerActionQueue.clearQueue(session.characterId, { cancelProcessing: true });
        } catch (queueError) {
          // Ignore queue errors during shutdown
        }
      }

      // End the session
      playerSessionManager.endSession(session.userId, { reason: 'server_shutdown' });
      results.sessionsEnded++;
    } catch (error) {
      results.errors.push({ userId: session.userId, error: error.message });
    }
  }

  return results;
}

/**
 * Phase: Close all WebSocket connections
 * @returns {Promise<Object>} Phase result
 */
async function phaseCloseWebSockets() {
  const results = {
    connectionsClosed: 0,
    errors: []
  };

  if (!wssRef) {
    results.message = 'No WebSocket server reference provided';
    return results;
  }

  // Get all clients
  const clients = wssRef.getClients ? wssRef.getClients() : (wssRef.clients || []);

  for (const client of clients) {
    try {
      // Send shutdown message to client
      if (client.readyState === 1) { // WebSocket.OPEN
        client.send(JSON.stringify({
          type: 'server_shutdown',
          message: 'Server is shutting down for maintenance',
          timestamp: Date.now()
        }));

        // Close the connection gracefully
        client.close(1001, 'Server shutting down');
        results.connectionsClosed++;
      }
    } catch (error) {
      results.errors.push({ error: error.message });
    }
  }

  // Close the WebSocket server
  return new Promise((resolve) => {
    if (wssRef.close) {
      wssRef.close(() => {
        results.serverClosed = true;
        resolve(results);
      });
    } else {
      results.serverClosed = false;
      results.message = 'WebSocket server does not have close method';
      resolve(results);
    }
  });
}

/**
 * Phase: Close database connections
 * @returns {Promise<Object>} Phase result
 */
async function phaseCloseDatabase() {
  const results = {
    poolClosed: false,
    error: null
  };

  try {
    await db.closePool();
    results.poolClosed = true;
  } catch (error) {
    results.error = error.message;
  }

  return results;
}

/**
 * Perform graceful shutdown
 * @param {Object} options - Shutdown options
 * @param {string} [options.reason] - Reason for shutdown
 * @param {number} [options.exitCode] - Exit code to use
 * @returns {Promise<Object>} Shutdown result
 */
async function shutdown(options = {}) {
  // Prevent multiple shutdowns
  if (shutdownState.isShuttingDown) {
    return {
      success: false,
      reason: 'Shutdown already in progress',
      state: getShutdownState()
    };
  }

  const startTime = Date.now();
  shutdownState.isShuttingDown = true;
  shutdownState.initiatedAt = startTime;

  emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, {
    reason: options.reason || 'manual',
    timestamp: startTime
  });

  // Execute shutdown phases
  const phases = [
    { name: SHUTDOWN_PHASES.STOP_ACCEPTING, fn: phaseStopAccepting, timeout: config.closeConnectionsTimeout },
    { name: SHUTDOWN_PHASES.SYNC_STATE, fn: phaseSyncState, timeout: config.syncTimeout },
    { name: SHUTDOWN_PHASES.END_SESSIONS, fn: phaseEndSessions, timeout: 5000 },
    { name: SHUTDOWN_PHASES.CLOSE_WEBSOCKETS, fn: phaseCloseWebSockets, timeout: config.closeConnectionsTimeout },
    { name: SHUTDOWN_PHASES.CLOSE_DATABASE, fn: phaseCloseDatabase, timeout: 5000 }
  ];

  for (const phase of phases) {
    // Check overall timeout
    if (Date.now() - startTime > config.timeout) {
      emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_TIMEOUT, {
        phase: phase.name,
        elapsedTime: Date.now() - startTime,
        timeout: config.timeout
      });
      break;
    }

    await executePhase(phase.name, phase.fn, phase.timeout);
  }

  const totalDuration = Date.now() - startTime;
  shutdownState.currentPhase = SHUTDOWN_PHASES.COMPLETE;

  const result = {
    success: shutdownState.errors.length === 0,
    duration: totalDuration,
    completedPhases: shutdownState.completedPhases,
    errors: shutdownState.errors,
    results: shutdownState.results
  };

  emitEvent(SHUTDOWN_EVENTS.SHUTDOWN_COMPLETE, {
    ...result,
    timestamp: Date.now()
  });

  // Exit process if configured
  if (config.exitOnComplete) {
    const exitCode = options.exitCode !== undefined ? options.exitCode : config.exitCode;
    process.exit(exitCode);
  }

  return result;
}

/**
 * Signal handler for SIGTERM/SIGINT
 * @param {string} signal - Signal received
 */
function signalHandler(signal) {
  console.log(`\n[GracefulShutdown] Received ${signal}, initiating graceful shutdown...`);
  shutdown({ reason: signal });
}

/**
 * Register signal handlers for graceful shutdown
 * @returns {Object} Registration result
 */
function registerSignalHandlers() {
  const registered = [];

  for (const signal of config.signals) {
    process.on(signal, () => signalHandler(signal));
    registered.push(signal);
  }

  return {
    registered,
    signals: config.signals
  };
}

/**
 * Unregister signal handlers (useful for testing)
 */
function unregisterSignalHandlers() {
  for (const signal of config.signals) {
    process.removeAllListeners(signal);
  }
}

/**
 * Initialize the shutdown handler with server references and register signal handlers
 * @param {Object} server - HTTP server instance
 * @param {Object} wss - WebSocket server instance
 * @param {Object} options - Configuration options
 * @returns {Object} Initialization result
 */
function initialize(server, wss, options = {}) {
  setServerReferences(server, wss);

  if (options.config) {
    configure(options.config);
  }

  const signalResult = options.registerSignals !== false ? registerSignalHandlers() : { registered: [], signals: [] };

  return {
    initialized: true,
    serverRef: !!server,
    wssRef: !!wss,
    signalsRegistered: signalResult.registered
  };
}

/**
 * Get shutdown handler statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    isShuttingDown: shutdownState.isShuttingDown,
    currentPhase: shutdownState.currentPhase,
    completedPhases: shutdownState.completedPhases.length,
    errors: shutdownState.errors.length,
    config: {
      timeout: config.timeout,
      syncTimeout: config.syncTimeout,
      exitOnComplete: config.exitOnComplete,
      signals: config.signals
    }
  };
}

module.exports = {
  // Constants
  SHUTDOWN_EVENTS,
  SHUTDOWN_PHASES,

  // Configuration
  configure,
  reset,
  getConfig,

  // Initialization
  initialize,
  setServerReferences,
  registerSignalHandlers,
  unregisterSignalHandlers,

  // Shutdown
  shutdown,
  isShuttingDown,
  getShutdownState,

  // Events
  on,
  off,

  // Statistics
  getStats
};
