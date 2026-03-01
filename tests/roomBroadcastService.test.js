/**
 * Room Broadcast Service Tests
 */

const roomBroadcastService = require('../server/services/roomBroadcastService');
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

// ============================================================
// Tests
// ============================================================

console.log('\nRoom Broadcast Service Tests\n');

// ---- Module Structure ----
console.log('Module Structure:');

test('exports MESSAGE_TYPES constant', () => {
  assertTrue(roomBroadcastService.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof roomBroadcastService.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES contains expected types', () => {
  const types = roomBroadcastService.MESSAGE_TYPES;
  assertEqual(types.ROOM_MESSAGE, 'room_message');
  assertEqual(types.ROOM_EVENT, 'room_event');
  assertEqual(types.SYSTEM_NOTICE, 'system_notice');
  assertEqual(types.EMOTE, 'emote');
});

test('exports broadcastToRoom function', () => {
  assertEqual(typeof roomBroadcastService.broadcastToRoom, 'function');
});

test('exports broadcastMessage function', () => {
  assertEqual(typeof roomBroadcastService.broadcastMessage, 'function');
});

test('exports broadcastSystemNotice function', () => {
  assertEqual(typeof roomBroadcastService.broadcastSystemNotice, 'function');
});

test('exports broadcastEmote function', () => {
  assertEqual(typeof roomBroadcastService.broadcastEmote, 'function');
});

test('exports broadcastEvent function', () => {
  assertEqual(typeof roomBroadcastService.broadcastEvent, 'function');
});

test('exports configure, getConfig, reset, getStats functions', () => {
  assertEqual(typeof roomBroadcastService.configure, 'function');
  assertEqual(typeof roomBroadcastService.getConfig, 'function');
  assertEqual(typeof roomBroadcastService.reset, 'function');
  assertEqual(typeof roomBroadcastService.getStats, 'function');
});

test('exports getClientCountInRoom and isRoomOccupied functions', () => {
  assertEqual(typeof roomBroadcastService.getClientCountInRoom, 'function');
  assertEqual(typeof roomBroadcastService.isRoomOccupied, 'function');
});

// ---- Configuration ----
console.log('\nConfiguration:');

test('getConfig returns default config', () => {
  roomBroadcastService.reset();
  const cfg = roomBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

test('configure updates config', () => {
  roomBroadcastService.reset();
  roomBroadcastService.configure({ logBroadcasts: true });
  const cfg = roomBroadcastService.getConfig();
  assertEqual(cfg.logBroadcasts, true);
});

test('configure merges with existing config', () => {
  roomBroadcastService.reset();
  roomBroadcastService.configure({ logBroadcasts: true });
  // enabled should still be the default
  assertEqual(roomBroadcastService.getConfig().enabled, true);
});

test('reset restores default config', () => {
  roomBroadcastService.configure({ enabled: false, logBroadcasts: true });
  roomBroadcastService.reset();
  const cfg = roomBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

// ---- Statistics ----
console.log('\nStatistics:');

test('getStats returns initial stats', () => {
  roomBroadcastService.reset();
  const s = roomBroadcastService.getStats();
  assertEqual(s.totalBroadcasts, 0);
  assertEqual(typeof s.broadcastsByType, 'object');
  assertEqual(s.lastBroadcastTime, null);
});

test('reset clears statistics', () => {
  // After reset stats should be zeroed
  roomBroadcastService.reset();
  assertEqual(roomBroadcastService.getStats().totalBroadcasts, 0);
});

// ---- broadcastToRoom Input Validation ----
console.log('\nbroadcastToRoom - Input Validation:');

test('returns error when broadcasting is disabled', () => {
  roomBroadcastService.reset();
  roomBroadcastService.configure({ enabled: false });
  const result = roomBroadcastService.broadcastToRoom(1, { type: 'test' });
  assertEqual(result.broadcasted, false);
  assertEqual(result.reason, 'Broadcasting disabled');
  roomBroadcastService.reset();
});

test('returns error for invalid locationId (null)', () => {
  roomBroadcastService.reset();
  const result = roomBroadcastService.broadcastToRoom(null, { type: 'test' });
  assertEqual(result.broadcasted, false);
  assertEqual(result.reason, 'Invalid locationId');
});

test('returns error for invalid locationId (string)', () => {
  roomBroadcastService.reset();
  const result = roomBroadcastService.broadcastToRoom('1', { type: 'test' });
  assertEqual(result.broadcasted, false);
  assertEqual(result.reason, 'Invalid locationId');
});

test('returns error for invalid message (null)', () => {
  roomBroadcastService.reset();
  const result = roomBroadcastService.broadcastToRoom(1, null);
  assertEqual(result.broadcasted, false);
  assertEqual(result.reason, 'Invalid message');
});

test('returns error for invalid message (string)', () => {
  roomBroadcastService.reset();
  const result = roomBroadcastService.broadcastToRoom(1, 'hello');
  assertEqual(result.broadcasted, false);
  assertEqual(result.reason, 'Invalid message');
});

// ---- broadcastToRoom with mock WSS ----
console.log('\nbroadcastToRoom - Delivery:');

test('returns success result when broadcast succeeds', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);

  // Register a client at location 10
  movementBroadcastService.registerCharacter(1, 'client_a', 10);

  const result = roomBroadcastService.broadcastToRoom(10, { type: 'room_message', text: 'hello' });

  assertEqual(result.broadcasted, true);
  assertEqual(result.locationId, 10);
  assertEqual(result.messageType, 'room_message');

  movementBroadcastService.reset();
});

test('sends message to all clients in the room', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);

  movementBroadcastService.registerCharacter(1, 'client_a', 10);
  movementBroadcastService.registerCharacter(2, 'client_b', 10);

  roomBroadcastService.broadcastToRoom(10, { type: 'room_message', text: 'hi' });

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 2);

  movementBroadcastService.reset();
});

test('excludes specified client from broadcast', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);

  movementBroadcastService.registerCharacter(1, 'client_a', 10);
  movementBroadcastService.registerCharacter(2, 'client_b', 10);

  roomBroadcastService.broadcastToRoom(10, { type: 'room_message', text: 'hi' }, { excludeClientId: 'client_a' });

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  assertEqual(messages[0].clientId, 'client_b');

  movementBroadcastService.reset();
});

test('does not send to clients in other rooms', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);

  movementBroadcastService.registerCharacter(1, 'client_a', 10);
  movementBroadcastService.registerCharacter(2, 'client_b', 20); // different room

  roomBroadcastService.broadcastToRoom(10, { type: 'room_message', text: 'hi' });

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  assertEqual(messages[0].clientId, 'client_a');

  movementBroadcastService.reset();
});

test('tracks stats after a broadcast', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 10);

  roomBroadcastService.broadcastToRoom(10, { type: 'room_message', text: 'hi' });

  const s = roomBroadcastService.getStats();
  assertEqual(s.totalBroadcasts, 1);
  assertEqual(s.broadcastsByType['room_message'], 1);
  assertTrue(s.lastBroadcastTime !== null);

  movementBroadcastService.reset();
});

// ---- broadcastMessage ----
console.log('\nbroadcastMessage:');

test('sends a room_message typed message', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 5);

  roomBroadcastService.broadcastMessage(5, 'Hello room!');

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  assertEqual(messages[0].message.type, 'room_message');
  assertEqual(messages[0].message.text, 'Hello room!');

  movementBroadcastService.reset();
});

test('broadcastMessage includes source when provided', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 5);

  roomBroadcastService.broadcastMessage(5, 'Hello!', { source: 'Arwen' });

  const messages = mockWss.getSentMessages();
  assertEqual(messages[0].message.source, 'Arwen');

  movementBroadcastService.reset();
});

test('broadcastMessage has null source by default', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 5);

  roomBroadcastService.broadcastMessage(5, 'Hello!');

  const messages = mockWss.getSentMessages();
  assertEqual(messages[0].message.source, null);

  movementBroadcastService.reset();
});

// ---- broadcastSystemNotice ----
console.log('\nbroadcastSystemNotice:');

test('sends a system_notice typed message', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 7);

  roomBroadcastService.broadcastSystemNotice(7, 'The inn is closing soon.');

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  assertEqual(messages[0].message.type, 'system_notice');
  assertEqual(messages[0].message.text, 'The inn is closing soon.');

  movementBroadcastService.reset();
});

// ---- broadcastEmote ----
console.log('\nbroadcastEmote:');

test('sends an emote typed message', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(2, 'client_b', 3);

  roomBroadcastService.broadcastEmote(3, {
    characterName: 'Legolas',
    characterId: 42,
    text: 'waves hello'
  });

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  const msg = messages[0].message;
  assertEqual(msg.type, 'emote');
  assertEqual(msg.characterName, 'Legolas');
  assertEqual(msg.characterId, 42);
  assertEqual(msg.text, 'waves hello');
  assertEqual(msg.displayText, 'Legolas waves hello');

  movementBroadcastService.reset();
});

// ---- broadcastEvent ----
console.log('\nbroadcastEvent:');

test('sends a room_event typed message', () => {
  roomBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 8);

  roomBroadcastService.broadcastEvent(8, 'door_opened', { doorId: 5 });

  const messages = mockWss.getSentMessages();
  assertEqual(messages.length, 1);
  const msg = messages[0].message;
  assertEqual(msg.type, 'room_event');
  assertEqual(msg.event, 'door_opened');
  assertEqual(msg.data.doorId, 5);

  movementBroadcastService.reset();
});

// ---- getClientCountInRoom / isRoomOccupied ----
console.log('\nRoom Occupancy Helpers:');

test('getClientCountInRoom returns 0 for empty room', () => {
  movementBroadcastService.reset();
  assertEqual(roomBroadcastService.getClientCountInRoom(99), 0);
  movementBroadcastService.reset();
});

test('getClientCountInRoom returns 0 for invalid locationId', () => {
  movementBroadcastService.reset();
  assertEqual(roomBroadcastService.getClientCountInRoom(null), 0);
  movementBroadcastService.reset();
});

test('getClientCountInRoom returns correct count', () => {
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 15);
  movementBroadcastService.registerCharacter(2, 'client_b', 15);

  assertEqual(roomBroadcastService.getClientCountInRoom(15), 2);

  movementBroadcastService.reset();
});

test('isRoomOccupied returns false for empty room', () => {
  movementBroadcastService.reset();
  assertFalse(roomBroadcastService.isRoomOccupied(99));
  movementBroadcastService.reset();
});

test('isRoomOccupied returns true when clients are present', () => {
  movementBroadcastService.reset();

  const mockWss = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWss);
  movementBroadcastService.registerCharacter(1, 'client_a', 15);

  assertTrue(roomBroadcastService.isRoomOccupied(15));

  movementBroadcastService.reset();
});

// ---- Summary ----
console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
