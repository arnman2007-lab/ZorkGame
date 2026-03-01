/**
 * Global Broadcast Service Tests
 */

const globalBroadcastService = require('../server/services/globalBroadcastService');
const movementBroadcastService = require('../server/services/movementBroadcastService');

// Simple test framework
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, message = '') {
  if (!actual) {
    throw new Error(`${message} Expected truthy value, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy value, got ${actual}`);
  }
}

function assertContains(str, substr, message = '') {
  if (!str || !str.includes(substr)) {
    throw new Error(`${message} Expected "${str}" to contain "${substr}"`);
  }
}

// Mock WebSocket server
function createMockWSS() {
  const sentMessages = [];
  return {
    sendToClient: (clientId, message) => {
      sentMessages.push({ clientId, message });
      return true;
    },
    getSentMessages: () => sentMessages,
    clearMessages: () => { sentMessages.length = 0; }
  };
}

// Setup: register mock WSS and characters
function setupWithCharacters() {
  movementBroadcastService.reset();
  globalBroadcastService.reset();

  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);
  movementBroadcastService.registerCharacter(1, 'client-1');
  movementBroadcastService.registerCharacter(2, 'client-2');
  movementBroadcastService.registerCharacter(3, 'client-3');

  return mockWSS;
}

// Tests
console.log('\nGlobal Broadcast Service Tests\n');

console.log('Module Structure:');

test('exports MESSAGE_TYPES constant', () => {
  assertTrue(globalBroadcastService.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof globalBroadcastService.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES contains expected types', () => {
  const types = globalBroadcastService.MESSAGE_TYPES;
  assertEqual(types.GLOBAL_ANNOUNCEMENT, 'global_announcement');
  assertEqual(types.SERVER_SHUTDOWN, 'server_shutdown');
  assertEqual(types.GLOBAL_EVENT, 'global_event');
  assertEqual(types.MAINTENANCE_NOTICE, 'maintenance_notice');
});

test('exports all required functions', () => {
  const fns = [
    'configure', 'getConfig', 'reset', 'getStats',
    'broadcastToAll',
    'broadcastAnnouncement', 'broadcastShutdown', 'broadcastMaintenance', 'broadcastEvent',
    'getConnectedPlayerCount'
  ];
  for (const fn of fns) {
    assertEqual(typeof globalBroadcastService[fn], 'function', `${fn} should be a function`);
  }
});

console.log('\nConfiguration:');

test('getConfig returns default config', () => {
  globalBroadcastService.reset();
  const cfg = globalBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

test('configure updates config', () => {
  globalBroadcastService.reset();
  globalBroadcastService.configure({ logBroadcasts: true });
  const cfg = globalBroadcastService.getConfig();
  assertEqual(cfg.logBroadcasts, true);
  assertEqual(cfg.enabled, true);
});

test('configure does not clobber unspecified keys', () => {
  globalBroadcastService.reset();
  globalBroadcastService.configure({ logBroadcasts: true });
  globalBroadcastService.configure({ enabled: false });
  const cfg = globalBroadcastService.getConfig();
  assertEqual(cfg.logBroadcasts, true);
  assertEqual(cfg.enabled, false);
});

test('reset restores default config', () => {
  globalBroadcastService.configure({ enabled: false, logBroadcasts: true });
  globalBroadcastService.reset();
  const cfg = globalBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

test('getStats returns initial statistics', () => {
  globalBroadcastService.reset();
  const s = globalBroadcastService.getStats();
  assertEqual(s.totalBroadcasts, 0);
  assertEqual(s.totalDelivered, 0);
  assertTrue(s.broadcastsByType !== undefined);
  assertEqual(s.lastBroadcastTime, null);
});

console.log('\nCore: broadcastToAll:');

test('delivers to all connected clients', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'Hello world' });
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 3);
  assertEqual(result.total, 3);
  assertEqual(mockWSS.getSentMessages().length, 3);
});

test('returns broadcasted=false when disabled', () => {
  setupWithCharacters();
  globalBroadcastService.configure({ enabled: false });
  const result = globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'test' });
  assertFalse(result.broadcasted);
  assertContains(result.reason, 'disabled');
  globalBroadcastService.configure({ enabled: true });
});

test('returns broadcasted=false for invalid message (null)', () => {
  setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll(null);
  assertFalse(result.broadcasted);
  assertContains(result.reason, 'Invalid message');
});

test('returns broadcasted=false for invalid message (string)', () => {
  setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll('hello');
  assertFalse(result.broadcasted);
});

test('returns broadcasted=false when WebSocket server not set', () => {
  movementBroadcastService.reset();
  globalBroadcastService.reset();
  movementBroadcastService.registerCharacter(1, 'client-1');
  // No WSS set
  const result = globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'test' });
  assertFalse(result.broadcasted);
  assertContains(result.reason, 'WebSocket server');
});

test('excludes specified clientId from broadcast', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll(
    { type: 'global_announcement', text: 'Hi' },
    { excludeClientId: 'client-2' }
  );
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 2);
  assertEqual(result.total, 3);
  const clientIds = mockWSS.getSentMessages().map(m => m.clientId);
  assertFalse(clientIds.includes('client-2'), 'excluded client should not receive message');
  assertTrue(clientIds.includes('client-1'));
  assertTrue(clientIds.includes('client-3'));
});

test('returns delivered=0 when no clients are connected', () => {
  movementBroadcastService.reset();
  globalBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);
  // No registered characters
  const result = globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'test' });
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 0);
  assertEqual(result.total, 0);
});

test('includes messageType in result', () => {
  setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll({ type: 'global_event', event: 'dragon' });
  assertEqual(result.messageType, 'global_event');
});

test('includes timestamp in result', () => {
  setupWithCharacters();
  const result = globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'test' });
  assertTrue(result.timestamp > 0);
});

test('tracks stats on successful broadcast', () => {
  setupWithCharacters();
  globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'test' });
  const s = globalBroadcastService.getStats();
  assertEqual(s.totalBroadcasts, 1);
  assertEqual(s.broadcastsByType['global_announcement'], 1);
  assertEqual(s.totalDelivered, 3);
  assertTrue(s.lastBroadcastTime !== null);
});

test('accumulates delivery stats across multiple broadcasts', () => {
  setupWithCharacters();
  globalBroadcastService.broadcastToAll({ type: 'global_announcement', text: 'msg1' });
  globalBroadcastService.broadcastToAll({ type: 'server_shutdown', text: 'msg2' });
  const s = globalBroadcastService.getStats();
  assertEqual(s.totalBroadcasts, 2);
  assertEqual(s.totalDelivered, 6);
  assertEqual(s.broadcastsByType['global_announcement'], 1);
  assertEqual(s.broadcastsByType['server_shutdown'], 1);
});

console.log('\nConvenience: broadcastAnnouncement:');

test('sends global_announcement type to all clients', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastAnnouncement('Server event starting!');
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 3);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'global_announcement');
  assertEqual(msg.text, 'Server event starting!');
});

test('broadcastAnnouncement includes source when provided', () => {
  const mockWSS = setupWithCharacters();
  globalBroadcastService.broadcastAnnouncement('Test', { source: 'admin' });
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.source, 'admin');
});

test('broadcastAnnouncement sets source null by default', () => {
  const mockWSS = setupWithCharacters();
  globalBroadcastService.broadcastAnnouncement('Test');
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.source, null);
});

test('broadcastAnnouncement respects excludeClientId option', () => {
  const mockWSS = setupWithCharacters();
  globalBroadcastService.broadcastAnnouncement('Test', { excludeClientId: 'client-1' });
  assertEqual(mockWSS.getSentMessages().length, 2);
  const clientIds = mockWSS.getSentMessages().map(m => m.clientId);
  assertFalse(clientIds.includes('client-1'));
});

console.log('\nConvenience: broadcastShutdown:');

test('sends server_shutdown type to all clients', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastShutdown('Server restarting in 5 minutes', 300);
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 3);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'server_shutdown');
  assertEqual(msg.text, 'Server restarting in 5 minutes');
  assertEqual(msg.secondsRemaining, 300);
});

test('broadcastShutdown defaults secondsRemaining to null', () => {
  const mockWSS = setupWithCharacters();
  globalBroadcastService.broadcastShutdown('Server going down');
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.secondsRemaining, null);
});

console.log('\nConvenience: broadcastMaintenance:');

test('sends maintenance_notice type to all clients', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastMaintenance('Maintenance in 10 minutes');
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 3);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'maintenance_notice');
  assertEqual(msg.text, 'Maintenance in 10 minutes');
});

console.log('\nConvenience: broadcastEvent:');

test('sends global_event type with event name and data', () => {
  const mockWSS = setupWithCharacters();
  const result = globalBroadcastService.broadcastEvent('dragon_attack', { location: 'Town Square', level: 50 });
  assertTrue(result.broadcasted);
  assertEqual(result.delivered, 3);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'global_event');
  assertEqual(msg.event, 'dragon_attack');
  assertEqual(msg.data.location, 'Town Square');
  assertEqual(msg.data.level, 50);
});

test('broadcastEvent uses empty object for data by default', () => {
  const mockWSS = setupWithCharacters();
  globalBroadcastService.broadcastEvent('test_event');
  const msg = mockWSS.getSentMessages()[0].message;
  assertTrue(typeof msg.data === 'object');
});

console.log('\nUtility: getConnectedPlayerCount:');

test('returns count of connected clients', () => {
  setupWithCharacters();
  assertEqual(globalBroadcastService.getConnectedPlayerCount(), 3);
});

test('returns 0 when no clients connected', () => {
  movementBroadcastService.reset();
  globalBroadcastService.reset();
  assertEqual(globalBroadcastService.getConnectedPlayerCount(), 0);
});

test('updates after character unregisters', () => {
  setupWithCharacters();
  movementBroadcastService.unregisterCharacter(1);
  assertEqual(globalBroadcastService.getConnectedPlayerCount(), 2);
});

// Summary
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
