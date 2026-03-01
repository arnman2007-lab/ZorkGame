/**
 * Player Presence Notifier Tests
 */

const playerPresenceNotifier = require('../server/services/playerPresenceNotifier');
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

console.log('\nPlayer Presence Notifier Tests\n');

// ─── Module Structure ───────────────────────────────────────────────────────

console.log('Module Structure:');

test('exports MESSAGE_TYPES', () => {
  assertTrue(playerPresenceNotifier.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof playerPresenceNotifier.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES has PLAYER_JOINED_ROOM', () => {
  assertEqual(playerPresenceNotifier.MESSAGE_TYPES.PLAYER_JOINED_ROOM, 'player_joined_room');
});

test('MESSAGE_TYPES has PLAYER_LEFT_ROOM', () => {
  assertEqual(playerPresenceNotifier.MESSAGE_TYPES.PLAYER_LEFT_ROOM, 'player_left_room');
});

test('exports createJoinMessage', () => {
  assertEqual(typeof playerPresenceNotifier.createJoinMessage, 'function');
});

test('exports createLeaveMessage', () => {
  assertEqual(typeof playerPresenceNotifier.createLeaveMessage, 'function');
});

test('exports broadcastPlayerJoined', () => {
  assertEqual(typeof playerPresenceNotifier.broadcastPlayerJoined, 'function');
});

test('exports broadcastPlayerLeft', () => {
  assertEqual(typeof playerPresenceNotifier.broadcastPlayerLeft, 'function');
});

// ─── createJoinMessage ──────────────────────────────────────────────────────

console.log('\ncreateJoinMessage:');

test('returns correct type', () => {
  const msg = playerPresenceNotifier.createJoinMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 10
  });
  assertEqual(msg.type, 'player_joined_room');
});

test('includes characterId and characterName', () => {
  const msg = playerPresenceNotifier.createJoinMessage({
    characterId: 42,
    characterName: 'Thorn',
    locationId: 5
  });
  assertEqual(msg.characterId, 42);
  assertEqual(msg.characterName, 'Thorn');
});

test('includes locationId', () => {
  const msg = playerPresenceNotifier.createJoinMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 99
  });
  assertEqual(msg.locationId, 99);
});

test('displayText mentions character name', () => {
  const msg = playerPresenceNotifier.createJoinMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 10
  });
  assertContains(msg.displayText, 'Aria');
});

test('includes timestamp', () => {
  const before = Date.now();
  const msg = playerPresenceNotifier.createJoinMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 10
  });
  assertTrue(msg.timestamp >= before, 'timestamp should be current');
});

// ─── createLeaveMessage ─────────────────────────────────────────────────────

console.log('\ncreateLeaveMessage:');

test('returns correct type', () => {
  const msg = playerPresenceNotifier.createLeaveMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 10
  });
  assertEqual(msg.type, 'player_left_room');
});

test('includes characterId and characterName', () => {
  const msg = playerPresenceNotifier.createLeaveMessage({
    characterId: 7,
    characterName: 'Drax',
    locationId: 3
  });
  assertEqual(msg.characterId, 7);
  assertEqual(msg.characterName, 'Drax');
});

test('includes locationId', () => {
  const msg = playerPresenceNotifier.createLeaveMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 20
  });
  assertEqual(msg.locationId, 20);
});

test('displayText mentions character name', () => {
  const msg = playerPresenceNotifier.createLeaveMessage({
    characterId: 1,
    characterName: 'Drax',
    locationId: 10
  });
  assertContains(msg.displayText, 'Drax');
});

test('includes timestamp', () => {
  const before = Date.now();
  const msg = playerPresenceNotifier.createLeaveMessage({
    characterId: 1,
    characterName: 'Aria',
    locationId: 10
  });
  assertTrue(msg.timestamp >= before, 'timestamp should be current');
});

// ─── broadcastPlayerJoined ──────────────────────────────────────────────────

console.log('\nbroadcastPlayerJoined:');

test('returns not broadcasted when missing characterId', () => {
  const result = playerPresenceNotifier.broadcastPlayerJoined({
    characterName: 'Aria',
    locationId: 10,
    clientId: 'client_1'
  });
  assertFalse(result.broadcasted);
});

test('returns not broadcasted when missing characterName', () => {
  const result = playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 1,
    locationId: 10,
    clientId: 'client_1'
  });
  assertFalse(result.broadcasted);
});

test('returns not broadcasted when missing locationId', () => {
  const result = playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 1,
    characterName: 'Aria',
    clientId: 'client_1'
  });
  assertFalse(result.broadcasted);
});

test('registers character in movementBroadcastService', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 100,
    characterName: 'Aria',
    locationId: 10,
    clientId: 'client_100'
  });

  const clientId = movementBroadcastService.getClientIdForCharacter(100);
  assertEqual(clientId, 'client_100');
  movementBroadcastService.reset();
});

test('returns broadcasted: true on success', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const result = playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 101,
    characterName: 'Aria',
    locationId: 10,
    clientId: 'client_101'
  });

  assertTrue(result.broadcasted);
  movementBroadcastService.reset();
});

test('notifies other players in the room', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  // Set up an existing player in room 10
  movementBroadcastService.registerCharacter(200, 'client_200', 10);

  // Aria joins room 10
  playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 201,
    characterName: 'Aria',
    locationId: 10,
    clientId: 'client_201'
  });

  const sent = mockWSS.getSentMessages();
  // client_200 (existing player) should have received a join notification
  const joinMsg = sent.find(m => m.clientId === 'client_200' && m.message.type === 'player_joined_room');
  assertTrue(joinMsg !== undefined, 'existing player should receive join notification');
  movementBroadcastService.reset();
});

test('does not notify the joining player themselves', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  playerPresenceNotifier.broadcastPlayerJoined({
    characterId: 300,
    characterName: 'Aria',
    locationId: 10,
    clientId: 'client_300'
  });

  const sent = mockWSS.getSentMessages();
  const selfMsg = sent.find(m => m.clientId === 'client_300');
  assertFalse(selfMsg !== undefined, 'joining player should not receive their own join notification');
  movementBroadcastService.reset();
});

// ─── broadcastPlayerLeft ────────────────────────────────────────────────────

console.log('\nbroadcastPlayerLeft:');

test('returns not broadcasted when missing characterId', () => {
  const result = playerPresenceNotifier.broadcastPlayerLeft({
    characterName: 'Aria',
    locationId: 10
  });
  assertFalse(result.broadcasted);
});

test('returns not broadcasted when missing characterName', () => {
  const result = playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 1,
    locationId: 10
  });
  assertFalse(result.broadcasted);
});

test('returns not broadcasted when missing locationId', () => {
  const result = playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 1,
    characterName: 'Aria'
  });
  assertFalse(result.broadcasted);
});

test('returns broadcasted: true on success', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(400, 'client_400', 10);

  const result = playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 400,
    characterName: 'Aria',
    locationId: 10
  });

  assertTrue(result.broadcasted);
  movementBroadcastService.reset();
});

test('notifies remaining players when a player leaves', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  // Set up two players in room 10
  movementBroadcastService.registerCharacter(500, 'client_500', 10);
  movementBroadcastService.registerCharacter(501, 'client_501', 10);

  // Player 500 leaves
  playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 500,
    characterName: 'Aria',
    locationId: 10
  });

  const sent = mockWSS.getSentMessages();
  const leaveMsg = sent.find(m => m.clientId === 'client_501' && m.message.type === 'player_left_room');
  assertTrue(leaveMsg !== undefined, 'remaining player should receive leave notification');
  movementBroadcastService.reset();
});

test('unregisters character after leaving', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(600, 'client_600', 10);

  playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 600,
    characterName: 'Aria',
    locationId: 10
  });

  const clientId = movementBroadcastService.getClientIdForCharacter(600);
  assertEqual(clientId, null, 'character should be unregistered after leaving');
  movementBroadcastService.reset();
});

test('leave message displayText mentions character name', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(700, 'client_700', 10);
  movementBroadcastService.registerCharacter(701, 'client_701', 10);

  playerPresenceNotifier.broadcastPlayerLeft({
    characterId: 700,
    characterName: 'Thorn',
    locationId: 10
  });

  const sent = mockWSS.getSentMessages();
  const leaveMsg = sent.find(m => m.clientId === 'client_701');
  assertTrue(leaveMsg !== undefined, 'remaining player should get a message');
  assertContains(leaveMsg.message.displayText, 'Thorn');
  movementBroadcastService.reset();
});

// ─── Summary ────────────────────────────────────────────────────────────────

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
