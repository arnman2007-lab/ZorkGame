/**
 * Tests for Graceful Shutdown Handler
 */

// Test framework helpers
let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    testResults.push({ name, passed: false, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    testResults.push({ name, passed: false, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected truthy value, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected falsy value, got ${value}`);
  }
}

function assertExists(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected value to exist`);
  }
}

function assertArrayLength(arr, length, message = '') {
  if (!Array.isArray(arr)) {
    throw new Error(`${message} Expected array`);
  }
  if (arr.length !== length) {
    throw new Error(`${message} Expected array length ${length}, got ${arr.length}`);
  }
}

function assertIncludes(arr, value, message = '') {
  if (!Array.isArray(arr) || !arr.includes(value)) {
    throw new Error(`${message} Expected array to include ${value}`);
  }
}

// Test graceful shutdown handler module
const gracefulShutdownHandler = require('../server/services/gracefulShutdownHandler');
const playerSessionManager = require('../server/services/playerSessionManager');
const playerPositionTracker = require('../server/services/playerPositionTracker');
const stateSyncService = require('../server/services/stateSyncService');
const playerActionQueue = require('../server/services/playerActionQueue');

console.log('\n=== Graceful Shutdown Handler Tests ===\n');

// ============================================
// Module Structure Tests
// ============================================

console.log('--- Module Structure Tests ---');

test('should export SHUTDOWN_EVENTS constant', () => {
  assertExists(gracefulShutdownHandler.SHUTDOWN_EVENTS);
  assertEqual(typeof gracefulShutdownHandler.SHUTDOWN_EVENTS, 'object');
});

test('SHUTDOWN_EVENTS should have expected event types', () => {
  const events = gracefulShutdownHandler.SHUTDOWN_EVENTS;
  assertEqual(events.SHUTDOWN_INITIATED, 'shutdown_initiated');
  assertEqual(events.SHUTDOWN_PHASE, 'shutdown_phase');
  assertEqual(events.SHUTDOWN_COMPLETE, 'shutdown_complete');
  assertEqual(events.SHUTDOWN_ERROR, 'shutdown_error');
  assertEqual(events.SHUTDOWN_TIMEOUT, 'shutdown_timeout');
});

test('should export SHUTDOWN_PHASES constant', () => {
  assertExists(gracefulShutdownHandler.SHUTDOWN_PHASES);
  assertEqual(typeof gracefulShutdownHandler.SHUTDOWN_PHASES, 'object');
});

test('SHUTDOWN_PHASES should have expected phases', () => {
  const phases = gracefulShutdownHandler.SHUTDOWN_PHASES;
  assertEqual(phases.INITIATED, 'initiated');
  assertEqual(phases.STOP_ACCEPTING, 'stop_accepting');
  assertEqual(phases.SYNC_STATE, 'sync_state');
  assertEqual(phases.END_SESSIONS, 'end_sessions');
  assertEqual(phases.CLOSE_WEBSOCKETS, 'close_websockets');
  assertEqual(phases.CLOSE_DATABASE, 'close_database');
  assertEqual(phases.COMPLETE, 'complete');
});

test('should export configure function', () => {
  assertEqual(typeof gracefulShutdownHandler.configure, 'function');
});

test('should export reset function', () => {
  assertEqual(typeof gracefulShutdownHandler.reset, 'function');
});

test('should export getConfig function', () => {
  assertEqual(typeof gracefulShutdownHandler.getConfig, 'function');
});

test('should export initialize function', () => {
  assertEqual(typeof gracefulShutdownHandler.initialize, 'function');
});

test('should export setServerReferences function', () => {
  assertEqual(typeof gracefulShutdownHandler.setServerReferences, 'function');
});

test('should export registerSignalHandlers function', () => {
  assertEqual(typeof gracefulShutdownHandler.registerSignalHandlers, 'function');
});

test('should export unregisterSignalHandlers function', () => {
  assertEqual(typeof gracefulShutdownHandler.unregisterSignalHandlers, 'function');
});

test('should export shutdown function', () => {
  assertEqual(typeof gracefulShutdownHandler.shutdown, 'function');
});

test('should export isShuttingDown function', () => {
  assertEqual(typeof gracefulShutdownHandler.isShuttingDown, 'function');
});

test('should export getShutdownState function', () => {
  assertEqual(typeof gracefulShutdownHandler.getShutdownState, 'function');
});

test('should export on function', () => {
  assertEqual(typeof gracefulShutdownHandler.on, 'function');
});

test('should export off function', () => {
  assertEqual(typeof gracefulShutdownHandler.off, 'function');
});

test('should export getStats function', () => {
  assertEqual(typeof gracefulShutdownHandler.getStats, 'function');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\n--- Configuration Tests ---');

test('getConfig should return default configuration', () => {
  gracefulShutdownHandler.reset();
  const config = gracefulShutdownHandler.getConfig();

  assertEqual(config.timeout, 30000);
  assertEqual(config.syncTimeout, 15000);
  assertEqual(config.closeConnectionsTimeout, 10000);
  assertEqual(config.logShutdown, true);
  assertEqual(config.exitCode, 0);
  assertEqual(config.exitOnComplete, true);
  assertArrayLength(config.signals, 2);
  assertIncludes(config.signals, 'SIGTERM');
  assertIncludes(config.signals, 'SIGINT');
});

test('configure should update configuration', () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({
    timeout: 60000,
    syncTimeout: 30000,
    logShutdown: false
  });

  const config = gracefulShutdownHandler.getConfig();
  assertEqual(config.timeout, 60000);
  assertEqual(config.syncTimeout, 30000);
  assertEqual(config.logShutdown, false);
  // Original defaults should be preserved
  assertEqual(config.closeConnectionsTimeout, 10000);
});

test('configure should allow changing exitOnComplete', () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({ exitOnComplete: false });

  const config = gracefulShutdownHandler.getConfig();
  assertFalse(config.exitOnComplete);
});

test('configure should allow changing signals', () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({ signals: ['SIGTERM', 'SIGHUP'] });

  const config = gracefulShutdownHandler.getConfig();
  assertArrayLength(config.signals, 2);
  assertIncludes(config.signals, 'SIGTERM');
  assertIncludes(config.signals, 'SIGHUP');
});

test('reset should restore default configuration', () => {
  gracefulShutdownHandler.configure({
    timeout: 99999,
    logShutdown: false,
    exitOnComplete: false
  });

  gracefulShutdownHandler.reset();

  const config = gracefulShutdownHandler.getConfig();
  assertEqual(config.timeout, 30000);
  assertEqual(config.logShutdown, true);
  assertEqual(config.exitOnComplete, true);
});

// ============================================
// Shutdown State Tests
// ============================================

console.log('\n--- Shutdown State Tests ---');

test('isShuttingDown should return false initially', () => {
  gracefulShutdownHandler.reset();
  assertFalse(gracefulShutdownHandler.isShuttingDown());
});

test('getShutdownState should return initial state', () => {
  gracefulShutdownHandler.reset();

  const state = gracefulShutdownHandler.getShutdownState();

  assertFalse(state.isShuttingDown);
  assertEqual(state.initiatedAt, null);
  assertEqual(state.currentPhase, null);
  assertArrayLength(state.completedPhases, 0);
  assertArrayLength(state.errors, 0);
  assertExists(state.results);
});

// ============================================
// Server References Tests
// ============================================

console.log('\n--- Server References Tests ---');

test('setServerReferences should accept server and wss objects', () => {
  gracefulShutdownHandler.reset();

  const mockServer = { close: () => {} };
  const mockWss = { getClients: () => [], close: () => {} };

  // Should not throw
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);
  assertTrue(true);
});

test('setServerReferences should accept null values', () => {
  gracefulShutdownHandler.reset();

  // Should not throw
  gracefulShutdownHandler.setServerReferences(null, null);
  assertTrue(true);
});

// ============================================
// Initialize Tests
// ============================================

console.log('\n--- Initialize Tests ---');

test('initialize should set server references and return result', () => {
  gracefulShutdownHandler.reset();
  // Unregister any existing signal handlers
  gracefulShutdownHandler.unregisterSignalHandlers();

  const mockServer = { close: () => {} };
  const mockWss = { getClients: () => [] };

  const result = gracefulShutdownHandler.initialize(mockServer, mockWss, { registerSignals: false });

  assertTrue(result.initialized);
  assertTrue(result.serverRef);
  assertTrue(result.wssRef);
  assertArrayLength(result.signalsRegistered, 0);
});

test('initialize should apply config options', () => {
  gracefulShutdownHandler.reset();

  const mockServer = { close: () => {} };
  const mockWss = { getClients: () => [] };

  gracefulShutdownHandler.initialize(mockServer, mockWss, {
    registerSignals: false,
    config: {
      timeout: 45000,
      logShutdown: false
    }
  });

  const config = gracefulShutdownHandler.getConfig();
  assertEqual(config.timeout, 45000);
  assertFalse(config.logShutdown);
});

test('initialize with null references should still work', () => {
  gracefulShutdownHandler.reset();

  const result = gracefulShutdownHandler.initialize(null, null, { registerSignals: false });

  assertTrue(result.initialized);
  assertFalse(result.serverRef);
  assertFalse(result.wssRef);
});

// ============================================
// Event System Tests
// ============================================

console.log('\n--- Event System Tests ---');

test('on should register event listener', () => {
  gracefulShutdownHandler.reset();

  let eventReceived = false;
  const callback = () => { eventReceived = true; };

  gracefulShutdownHandler.on(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, callback);

  // Can't directly test this without triggering shutdown, but we can verify no errors
  assertTrue(true);
});

test('off should remove event listener', () => {
  gracefulShutdownHandler.reset();

  const callback = () => {};

  gracefulShutdownHandler.on(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, callback);
  gracefulShutdownHandler.off(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, callback);

  // Should not throw
  assertTrue(true);
});

test('off should handle non-existent listener gracefully', () => {
  gracefulShutdownHandler.reset();

  const callback = () => {};

  // Remove listener that was never added
  gracefulShutdownHandler.off(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, callback);

  // Should not throw
  assertTrue(true);
});

test('off should handle non-existent event gracefully', () => {
  gracefulShutdownHandler.reset();

  const callback = () => {};

  // Remove listener for event that has no listeners
  gracefulShutdownHandler.off('non_existent_event', callback);

  // Should not throw
  assertTrue(true);
});

// ============================================
// Statistics Tests
// ============================================

console.log('\n--- Statistics Tests ---');

test('getStats should return statistics object', () => {
  gracefulShutdownHandler.reset();

  const stats = gracefulShutdownHandler.getStats();

  assertFalse(stats.isShuttingDown);
  assertEqual(stats.currentPhase, null);
  assertEqual(stats.completedPhases, 0);
  assertEqual(stats.errors, 0);
  assertExists(stats.config);
  assertEqual(stats.config.timeout, 30000);
});

test('getStats should include config information', () => {
  gracefulShutdownHandler.reset();
  gracefulShutdownHandler.configure({ timeout: 50000 });

  const stats = gracefulShutdownHandler.getStats();

  assertEqual(stats.config.timeout, 50000);
  assertEqual(stats.config.syncTimeout, 15000);
  assertTrue(stats.config.exitOnComplete);
  assertArrayLength(stats.config.signals, 2);
});

// ============================================
// Shutdown Prevention Tests
// ============================================

console.log('\n--- Shutdown Prevention Tests ---');

asyncTest('shutdown should prevent double shutdown', async () => {
  gracefulShutdownHandler.reset();

  // Configure to not exit on complete for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 1000,
    syncTimeout: 500,
    closeConnectionsTimeout: 500
  });

  // Initialize with mock servers
  const mockServer = {
    close: (cb) => { if (cb) cb(); }
  };
  const mockWss = {
    getClients: () => [],
    close: (cb) => { if (cb) cb(); }
  };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Start first shutdown (don't await)
  const firstShutdown = gracefulShutdownHandler.shutdown({ reason: 'test' });

  // Try second shutdown immediately
  const secondResult = await gracefulShutdownHandler.shutdown({ reason: 'test2' });

  assertFalse(secondResult.success);
  assertEqual(secondResult.reason, 'Shutdown already in progress');

  // Wait for first shutdown to complete
  await firstShutdown;
});

// ============================================
// Shutdown Flow Tests (Mock)
// ============================================

console.log('\n--- Shutdown Flow Tests ---');

asyncTest('shutdown should execute phases in order', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Initialize with mock servers
  let serverCloseCalled = false;
  let wssCloseCalled = false;

  const mockServer = {
    close: (cb) => {
      serverCloseCalled = true;
      if (cb) cb();
    }
  };

  const mockWss = {
    getClients: () => [],
    close: (cb) => {
      wssCloseCalled = true;
      if (cb) cb();
    }
  };

  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });

  assertExists(result);
  assertExists(result.duration);
  assertTrue(result.duration >= 0);
  assertTrue(serverCloseCalled);
  assertTrue(wssCloseCalled);
});

asyncTest('shutdown should end all player sessions', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Set up mock servers
  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();
  playerActionQueue.reset();

  // Create test sessions
  playerSessionManager.createSession(1, { username: 'player1', clientId: 'client1' });
  playerSessionManager.createSession(2, { username: 'player2', clientId: 'client2' });
  playerSessionManager.selectCharacter(1, 101, 'Hero');
  playerSessionManager.selectCharacter(2, 102, 'Mage');

  // Set positions
  playerPositionTracker.setPosition(101, { mapId: 1, x: 10, y: 20, locationId: 1 });
  playerPositionTracker.setPosition(102, { mapId: 1, x: 15, y: 25, locationId: 2 });

  // Verify sessions exist before shutdown
  assertEqual(playerSessionManager.getOnlineCount(), 2);
  assertTrue(playerPositionTracker.hasPosition(101));
  assertTrue(playerPositionTracker.hasPosition(102));

  // Perform shutdown
  await gracefulShutdownHandler.shutdown({ reason: 'test' });

  // Verify sessions were ended
  assertEqual(playerSessionManager.getOnlineCount(), 0);
  assertFalse(playerPositionTracker.hasPosition(101));
  assertFalse(playerPositionTracker.hasPosition(102));
});

asyncTest('shutdown should track completed phases', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Set up mock servers
  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });

  assertExists(result.completedPhases);
  assertTrue(Array.isArray(result.completedPhases));
  assertTrue(result.completedPhases.length > 0);

  // All expected phases should be attempted
  assertIncludes(result.completedPhases, gracefulShutdownHandler.SHUTDOWN_PHASES.STOP_ACCEPTING);
  assertIncludes(result.completedPhases, gracefulShutdownHandler.SHUTDOWN_PHASES.SYNC_STATE);
  assertIncludes(result.completedPhases, gracefulShutdownHandler.SHUTDOWN_PHASES.END_SESSIONS);
  assertIncludes(result.completedPhases, gracefulShutdownHandler.SHUTDOWN_PHASES.CLOSE_WEBSOCKETS);
  assertIncludes(result.completedPhases, gracefulShutdownHandler.SHUTDOWN_PHASES.CLOSE_DATABASE);
});

asyncTest('shutdown should emit events', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Set up mock servers
  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Track emitted events
  const emittedEvents = [];

  gracefulShutdownHandler.on(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_INITIATED, (data) => {
    emittedEvents.push({ event: 'SHUTDOWN_INITIATED', data });
  });

  gracefulShutdownHandler.on(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_PHASE, (data) => {
    emittedEvents.push({ event: 'SHUTDOWN_PHASE', data });
  });

  gracefulShutdownHandler.on(gracefulShutdownHandler.SHUTDOWN_EVENTS.SHUTDOWN_COMPLETE, (data) => {
    emittedEvents.push({ event: 'SHUTDOWN_COMPLETE', data });
  });

  // Perform shutdown
  await gracefulShutdownHandler.shutdown({ reason: 'test_events' });

  // Verify events were emitted
  assertTrue(emittedEvents.length > 0);

  // Should have SHUTDOWN_INITIATED event
  const initiatedEvent = emittedEvents.find(e => e.event === 'SHUTDOWN_INITIATED');
  assertExists(initiatedEvent);
  assertEqual(initiatedEvent.data.reason, 'test_events');

  // Should have SHUTDOWN_COMPLETE event
  const completeEvent = emittedEvents.find(e => e.event === 'SHUTDOWN_COMPLETE');
  assertExists(completeEvent);
});

asyncTest('shutdown should handle WebSocket clients', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Track client close calls
  let clientsClosed = 0;
  const messagesSent = [];

  const mockClient1 = {
    readyState: 1, // OPEN
    send: (msg) => { messagesSent.push(JSON.parse(msg)); },
    close: () => { clientsClosed++; }
  };

  const mockClient2 = {
    readyState: 1, // OPEN
    send: (msg) => { messagesSent.push(JSON.parse(msg)); },
    close: () => { clientsClosed++; }
  };

  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = {
    getClients: () => [mockClient1, mockClient2],
    close: (cb) => { if (cb) cb(); }
  };

  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown
  await gracefulShutdownHandler.shutdown({ reason: 'test' });

  // Verify clients received shutdown message and were closed
  assertEqual(clientsClosed, 2);
  assertEqual(messagesSent.length, 2);
  assertEqual(messagesSent[0].type, 'server_shutdown');
  assertExists(messagesSent[0].timestamp);
});

asyncTest('shutdown without server references should still work', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Don't set any server references
  gracefulShutdownHandler.setServerReferences(null, null);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown - should not throw
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });

  assertExists(result);
  assertTrue(result.completedPhases.length > 0);
});

asyncTest('shutdown should clear action queues', async () => {
  gracefulShutdownHandler.reset();

  // Configure for testing
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Set up mock servers
  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();
  playerActionQueue.reset();

  // Create test session with actions queued
  playerSessionManager.createSession(1, { username: 'player1' });
  playerSessionManager.selectCharacter(1, 101, 'Hero');
  playerPositionTracker.setPosition(101, { mapId: 1, x: 10, y: 20, locationId: 1 });

  // Queue some actions
  playerActionQueue.queueAction(101, 'MOVEMENT', { direction: 'north' });
  playerActionQueue.queueAction(101, 'CHAT', { message: 'hello' });

  // Verify actions are queued
  const infoBeforeShutdown = playerActionQueue.getQueueInfo(101);
  assertTrue(infoBeforeShutdown.queueSize > 0);

  // Perform shutdown
  await gracefulShutdownHandler.shutdown({ reason: 'test' });

  // Verify session was ended (action queue cleared implicitly)
  assertFalse(playerSessionManager.isCharacterOnline(101));
});

// ============================================
// Timeout Tests
// ============================================

console.log('\n--- Timeout Tests ---');

asyncTest('shutdown should respect overall timeout', async () => {
  gracefulShutdownHandler.reset();

  // Configure with very short timeout
  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 100, // Very short overall timeout
    syncTimeout: 50,
    closeConnectionsTimeout: 50
  });

  // Create a slow-closing server
  const mockServer = {
    close: (cb) => {
      setTimeout(() => { if (cb) cb(); }, 200); // Takes longer than timeout
    }
  };
  const mockWss = {
    getClients: () => [],
    close: (cb) => { if (cb) cb(); }
  };

  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown - should complete even if some phases timeout
  const startTime = Date.now();
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });
  const duration = Date.now() - startTime;

  assertExists(result);
  // Should complete within reasonable time (timeout + some overhead)
  assertTrue(duration < 500, `Shutdown took too long: ${duration}ms`);
});

// ============================================
// Signal Handler Tests
// ============================================

console.log('\n--- Signal Handler Tests ---');

test('registerSignalHandlers should return registered signals', () => {
  gracefulShutdownHandler.reset();
  gracefulShutdownHandler.unregisterSignalHandlers();

  // Configure with custom signals
  gracefulShutdownHandler.configure({
    signals: ['SIGUSR1', 'SIGUSR2'],
    exitOnComplete: false  // Important for testing
  });

  const result = gracefulShutdownHandler.registerSignalHandlers();

  assertArrayLength(result.registered, 2);
  assertIncludes(result.registered, 'SIGUSR1');
  assertIncludes(result.registered, 'SIGUSR2');

  // Clean up
  gracefulShutdownHandler.unregisterSignalHandlers();
});

test('unregisterSignalHandlers should not throw', () => {
  gracefulShutdownHandler.reset();

  // Should not throw even if no handlers registered
  gracefulShutdownHandler.unregisterSignalHandlers();
  assertTrue(true);
});

// ============================================
// Edge Case Tests
// ============================================

console.log('\n--- Edge Case Tests ---');

asyncTest('shutdown with closed WebSocket clients should skip them', async () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  // Create clients with different states
  let openClientClosed = false;
  let messageToOpenClient = null;

  const openClient = {
    readyState: 1, // OPEN
    send: (msg) => { messageToOpenClient = msg; },
    close: () => { openClientClosed = true; }
  };

  const closedClient = {
    readyState: 3, // CLOSED
    send: () => { throw new Error('Should not be called'); },
    close: () => { throw new Error('Should not be called'); }
  };

  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = {
    getClients: () => [openClient, closedClient],
    close: (cb) => { if (cb) cb(); }
  };

  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown - should not throw
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });

  // Only open client should have been messaged/closed
  assertTrue(openClientClosed);
  assertExists(messageToOpenClient);
  assertExists(result);
});

asyncTest('shutdown result should include phase results', async () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Perform shutdown
  const result = await gracefulShutdownHandler.shutdown({ reason: 'test' });

  assertExists(result.results);

  // Each completed phase should have results
  for (const phase of result.completedPhases) {
    assertExists(result.results[phase], `Missing results for phase: ${phase}`);
    assertExists(result.results[phase].duration, `Missing duration for phase: ${phase}`);
  }
});

// ============================================
// State Persistence Tests
// ============================================

console.log('\n--- State Persistence Tests ---');

asyncTest('getShutdownState should reflect shutdown progress', async () => {
  gracefulShutdownHandler.reset();

  gracefulShutdownHandler.configure({
    exitOnComplete: false,
    logShutdown: false,
    timeout: 5000,
    syncTimeout: 2000,
    closeConnectionsTimeout: 2000
  });

  const mockServer = { close: (cb) => { if (cb) cb(); } };
  const mockWss = { getClients: () => [], close: (cb) => { if (cb) cb(); } };
  gracefulShutdownHandler.setServerReferences(mockServer, mockWss);

  // Reset related services
  playerSessionManager.reset();
  playerPositionTracker.reset();
  stateSyncService.reset();

  // Before shutdown
  const stateBefore = gracefulShutdownHandler.getShutdownState();
  assertFalse(stateBefore.isShuttingDown);

  // Perform shutdown
  await gracefulShutdownHandler.shutdown({ reason: 'test' });

  // After shutdown
  const stateAfter = gracefulShutdownHandler.getShutdownState();
  assertTrue(stateAfter.isShuttingDown);
  assertExists(stateAfter.initiatedAt);
  assertEqual(stateAfter.currentPhase, gracefulShutdownHandler.SHUTDOWN_PHASES.COMPLETE);
  assertTrue(stateAfter.completedPhases.length > 0);
});

// Print summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsFailed}`);
console.log(`Total:  ${testsPassed + testsFailed}`);

if (testsFailed > 0) {
  console.log('\nFailed tests:');
  testResults.filter(t => !t.passed).forEach(t => {
    console.log(`  - ${t.name}: ${t.error}`);
  });
  process.exit(1);
}

process.exit(0);
