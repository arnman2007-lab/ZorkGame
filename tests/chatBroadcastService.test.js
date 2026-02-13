/**
 * Chat Broadcast Service Tests
 */

const chatBroadcastService = require('../server/services/chatBroadcastService');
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

async function asyncTest(name, fn) {
  try {
    await fn();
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

function assertGreaterThan(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} > ${expected}`);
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

// Mock location service
function createMockLocationService() {
  const exits = new Map();

  return {
    setExits: (locationId, exitList) => {
      exits.set(String(locationId), exitList);
    },
    getExitsFromLocation: async (locationId) => {
      return exits.get(String(locationId)) || [];
    }
  };
}

// Setup and teardown
function setup() {
  chatBroadcastService.reset();
  movementBroadcastService.reset();

  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  return mockWSS;
}

// Tests
console.log('\nChat Broadcast Service Tests\n');

console.log('Module Structure:');

test('exports CHAT_MESSAGE_TYPES constant', () => {
  assertTrue(chatBroadcastService.CHAT_MESSAGE_TYPES, 'CHAT_MESSAGE_TYPES should exist');
  assertEqual(typeof chatBroadcastService.CHAT_MESSAGE_TYPES, 'object');
});

test('CHAT_MESSAGE_TYPES contains expected types', () => {
  const types = chatBroadcastService.CHAT_MESSAGE_TYPES;
  assertEqual(types.SAY, 'say');
  assertEqual(types.SHOUT, 'shout');
  assertEqual(types.WHISPER, 'whisper');
  assertEqual(types.EMOTE, 'emote');
  assertEqual(types.GLOBAL, 'global');
  assertEqual(types.PARTY, 'party');
  assertEqual(types.GUILD, 'guild');
  assertEqual(types.SYSTEM, 'system');
  assertEqual(types.OOC, 'ooc');
});

test('exports BROADCAST_RESULT constant', () => {
  assertTrue(chatBroadcastService.BROADCAST_RESULT, 'BROADCAST_RESULT should exist');
  assertEqual(typeof chatBroadcastService.BROADCAST_RESULT, 'object');
});

test('BROADCAST_RESULT contains expected values', () => {
  const results = chatBroadcastService.BROADCAST_RESULT;
  assertEqual(results.SUCCESS, 'success');
  assertEqual(results.NO_RECIPIENTS, 'no_recipients');
  assertEqual(results.INVALID_MESSAGE, 'invalid_message');
  assertEqual(results.INVALID_CHARACTER, 'invalid_character');
  assertEqual(results.INVALID_LOCATION, 'invalid_location');
  assertEqual(results.NO_WEBSOCKET, 'no_websocket');
  assertEqual(results.FILTERED, 'filtered');
});

test('exports all required functions', () => {
  assertEqual(typeof chatBroadcastService.getChatConfig, 'function');
  assertEqual(typeof chatBroadcastService.updateChatConfig, 'function');
  assertEqual(typeof chatBroadcastService.setLocationService, 'function');
  assertEqual(typeof chatBroadcastService.getLocationService, 'function');
  assertEqual(typeof chatBroadcastService.createChatMessage, 'function');
  assertEqual(typeof chatBroadcastService.validateMessage, 'function');
  assertEqual(typeof chatBroadcastService.formatChatMessage, 'function');
  assertEqual(typeof chatBroadcastService.broadcastToRoom, 'function');
  assertEqual(typeof chatBroadcastService.broadcastShout, 'function');
  assertEqual(typeof chatBroadcastService.broadcastEmote, 'function');
  assertEqual(typeof chatBroadcastService.broadcastSystemMessage, 'function');
  assertEqual(typeof chatBroadcastService.sendWhisper, 'function');
  assertEqual(typeof chatBroadcastService.addToHistory, 'function');
  assertEqual(typeof chatBroadcastService.getLocationHistory, 'function');
  assertEqual(typeof chatBroadcastService.clearLocationHistory, 'function');
  assertEqual(typeof chatBroadcastService.getAdjacentLocations, 'function');
  assertEqual(typeof chatBroadcastService.clearAdjacentCache, 'function');
  assertEqual(typeof chatBroadcastService.checkRateLimit, 'function');
  assertEqual(typeof chatBroadcastService.recordMessage, 'function');
  assertEqual(typeof chatBroadcastService.getRateLimitStatus, 'function');
  assertEqual(typeof chatBroadcastService.clearRateLimit, 'function');
  assertEqual(typeof chatBroadcastService.getStats, 'function');
  assertEqual(typeof chatBroadcastService.reset, 'function');
});

console.log('\nMessage Creation:');

test('createChatMessage creates SAY message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello world',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });

  assertEqual(msg.type, 'chat_message');
  assertEqual(msg.messageType, 'say');
  assertEqual(msg.characterId, 1);
  assertEqual(msg.characterName, 'TestPlayer');
  assertEqual(msg.message, 'Hello world');
  assertEqual(msg.locationId, 100);
  assertContains(msg.displayText, 'TestPlayer says,');
  assertContains(msg.displayText, 'Hello world');
  assertTrue(msg.timestamp > 0);
});

test('createChatMessage creates SHOUT message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Help!',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SHOUT,
    locationId: 100
  });

  assertContains(msg.displayText, 'TestPlayer shouts,');
  assertContains(msg.displayText, 'Help!');
});

test('createChatMessage creates WHISPER message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Sender',
    message: 'Secret message',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.WHISPER,
    targetCharacterId: 2,
    targetCharacterName: 'Receiver'
  });

  assertContains(msg.displayText, 'Sender whispers to Receiver');
  assertContains(msg.displayText, 'Secret message');
  assertEqual(msg.targetCharacterId, 2);
  assertEqual(msg.targetCharacterName, 'Receiver');
});

test('createChatMessage creates EMOTE message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'waves hello',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.EMOTE,
    locationId: 100
  });

  assertEqual(msg.displayText, 'TestPlayer waves hello');
});

test('createChatMessage creates GLOBAL message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello everyone!',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.GLOBAL
  });

  assertContains(msg.displayText, '[Global]');
  assertContains(msg.displayText, 'TestPlayer');
  assertContains(msg.displayText, 'Hello everyone!');
});

test('createChatMessage creates SYSTEM message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 0,
    characterName: 'System',
    message: 'Server restarting in 5 minutes',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SYSTEM
  });

  assertContains(msg.displayText, '[System]');
  assertContains(msg.displayText, 'Server restarting');
});

test('createChatMessage creates PARTY message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'PartyMember',
    message: 'Ready to fight',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.PARTY
  });

  assertContains(msg.displayText, '[Party]');
  assertContains(msg.displayText, 'PartyMember');
});

test('createChatMessage creates GUILD message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'GuildMember',
    message: 'Guild meeting tonight',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.GUILD
  });

  assertContains(msg.displayText, '[Guild]');
  assertContains(msg.displayText, 'GuildMember');
});

test('createChatMessage creates OOC message with correct format', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'BRB in 5 minutes',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.OOC
  });

  assertContains(msg.displayText, '[OOC]');
  assertContains(msg.displayText, 'Player');
});

console.log('\nMessage Validation:');

test('validateMessage accepts valid messages', () => {
  const result = chatBroadcastService.validateMessage('Hello world');
  assertTrue(result.valid);
  assertEqual(result.message, 'Hello world');
});

test('validateMessage trims whitespace', () => {
  const result = chatBroadcastService.validateMessage('  Hello world  ');
  assertTrue(result.valid);
  assertEqual(result.message, 'Hello world');
});

test('validateMessage rejects empty messages', () => {
  const result = chatBroadcastService.validateMessage('');
  assertFalse(result.valid);
  assertContains(result.reason, 'short');
});

test('validateMessage rejects whitespace-only messages', () => {
  const result = chatBroadcastService.validateMessage('   ');
  assertFalse(result.valid);
  assertContains(result.reason, 'short');
});

test('validateMessage rejects non-string input', () => {
  const result = chatBroadcastService.validateMessage(123);
  assertFalse(result.valid);
  assertContains(result.reason, 'string');
});

test('validateMessage rejects messages exceeding max length', () => {
  const longMessage = 'a'.repeat(600);
  const result = chatBroadcastService.validateMessage(longMessage);
  assertFalse(result.valid);
  assertContains(result.reason, 'exceeds');
});

console.log('\nMessage Formatting:');

test('formatChatMessage includes timestamp by default', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY
  });

  const formatted = chatBroadcastService.formatChatMessage(msg);
  assertContains(formatted, '[');
  assertContains(formatted, ']');
  assertContains(formatted, 'Player says,');
});

test('formatChatMessage can exclude timestamp', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY
  });

  const formatted = chatBroadcastService.formatChatMessage(msg, { includeTimestamp: false });
  assertEqual(formatted, msg.displayText);
});

test('formatChatMessage can include message type', () => {
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Hello!',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SHOUT
  });

  const formatted = chatBroadcastService.formatChatMessage(msg, { includeType: true, includeTimestamp: false });
  assertContains(formatted, '(shout)');
});

console.log('\nRoom Broadcasting:');

test('broadcastToRoom requires location ID', () => {
  setup();

  const result = chatBroadcastService.broadcastToRoom(null, {
    characterId: 1,
    characterName: 'Player',
    message: 'Hello'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.INVALID_LOCATION);
});

test('broadcastToRoom requires character ID and name', () => {
  setup();

  const result = chatBroadcastService.broadcastToRoom(100, {
    message: 'Hello'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.INVALID_CHARACTER);
});

test('broadcastToRoom validates message', () => {
  setup();

  const result = chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player',
    message: ''
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.INVALID_MESSAGE);
});

test('broadcastToRoom successfully broadcasts to room', () => {
  const mockWSS = setup();

  // Register a character and client in the room
  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  const result = chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player',
    message: 'Hello everyone!'
  });

  assertTrue(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.SUCCESS);
  assertTrue(result.chatMessage);
  assertEqual(result.chatMessage.messageType, 'say');
});

test('broadcastToRoom excludes sender by default', () => {
  const mockWSS = setup();

  // Register sender and another player in the room
  movementBroadcastService.registerCharacter(1, 'client-1', 100);
  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  const result = chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player1',
    message: 'Hello'
  });

  assertTrue(result.success);

  // Check that message was sent only to client-2
  const sentMessages = mockWSS.getSentMessages();
  const recipientIds = sentMessages.map(m => m.clientId);
  assertTrue(recipientIds.includes('client-2'));
  assertFalse(recipientIds.includes('client-1'));
});

test('broadcastToRoom can include sender', () => {
  const mockWSS = setup();

  movementBroadcastService.registerCharacter(1, 'client-1', 100);

  const result = chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player1',
    message: 'Hello'
  }, { includeSelf: true });

  assertTrue(result.success);

  const sentMessages = mockWSS.getSentMessages();
  const recipientIds = sentMessages.map(m => m.clientId);
  assertTrue(recipientIds.includes('client-1'));
});

test('broadcastToRoom adds to history by default', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player',
    message: 'Test message'
  });

  const history = chatBroadcastService.getLocationHistory(100);
  assertEqual(history.length, 1);
  assertEqual(history[0].message, 'Test message');
});

test('broadcastToRoom can skip adding to history', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player',
    message: 'Test message'
  }, { addToHistory: false });

  const history = chatBroadcastService.getLocationHistory(100);
  assertEqual(history.length, 0);
});

console.log('\nEmote Broadcasting:');

test('broadcastEmote creates emote message', () => {
  const mockWSS = setup();

  movementBroadcastService.registerCharacter(1, 'client-1', 100);

  const result = chatBroadcastService.broadcastEmote(100, {
    characterId: 1,
    characterName: 'Gandalf',
    action: 'strokes his beard thoughtfully'
  });

  assertTrue(result.success);
  assertEqual(result.chatMessage.messageType, 'emote');
  assertEqual(result.chatMessage.displayText, 'Gandalf strokes his beard thoughtfully');
});

test('broadcastEmote includes sender by default', () => {
  const mockWSS = setup();

  movementBroadcastService.registerCharacter(1, 'client-1', 100);

  chatBroadcastService.broadcastEmote(100, {
    characterId: 1,
    characterName: 'Gandalf',
    action: 'waves'
  });

  const sentMessages = mockWSS.getSentMessages();
  const recipientIds = sentMessages.map(m => m.clientId);
  assertTrue(recipientIds.includes('client-1'));
});

console.log('\nSystem Message Broadcasting:');

test('broadcastSystemMessage sends system announcement', () => {
  const mockWSS = setup();

  movementBroadcastService.registerCharacter(1, 'client-1', 100);
  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  const result = chatBroadcastService.broadcastSystemMessage(100, 'Server maintenance in 5 minutes');

  assertTrue(result.success);
  assertEqual(result.chatMessage.messageType, 'system');
  assertContains(result.chatMessage.displayText, '[System]');
  assertEqual(result.recipientCount, 2);
});

test('broadcastSystemMessage does not add to history by default', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  movementBroadcastService.registerCharacter(1, 'client-1', 100);

  chatBroadcastService.broadcastSystemMessage(100, 'Test announcement');

  const history = chatBroadcastService.getLocationHistory(100);
  assertEqual(history.length, 0);
});

console.log('\nWhisper System:');

test('sendWhisper requires sender info', () => {
  setup();

  const result = chatBroadcastService.sendWhisper({
    targetCharacterId: 2,
    targetCharacterName: 'Target',
    message: 'Hello'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.INVALID_CHARACTER);
});

test('sendWhisper requires target character', () => {
  setup();

  const result = chatBroadcastService.sendWhisper({
    senderCharacterId: 1,
    senderCharacterName: 'Sender',
    message: 'Hello'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.INVALID_CHARACTER);
});

test('sendWhisper fails if target is offline', () => {
  setup();

  // Target not registered
  const result = chatBroadcastService.sendWhisper({
    senderCharacterId: 1,
    senderCharacterName: 'Sender',
    targetCharacterId: 2,
    targetCharacterName: 'Target',
    message: 'Secret message'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.NO_RECIPIENTS);
});

test('sendWhisper sends to target when online', () => {
  const mockWSS = setup();

  // Register both sender and target
  movementBroadcastService.registerCharacter(1, 'client-1', 100);
  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  const result = chatBroadcastService.sendWhisper({
    senderCharacterId: 1,
    senderCharacterName: 'Sender',
    targetCharacterId: 2,
    targetCharacterName: 'Target',
    message: 'Secret message'
  });

  assertTrue(result.success);
  assertEqual(result.recipientCount, 1);

  // Check messages sent
  const sentMessages = mockWSS.getSentMessages();

  // Should have sent to target
  const targetMessage = sentMessages.find(m => m.clientId === 'client-2');
  assertTrue(targetMessage, 'Should send to target');
  assertContains(targetMessage.message.displayText, 'whispers');

  // Should have sent confirmation to sender
  const senderMessage = sentMessages.find(m => m.clientId === 'client-1');
  assertTrue(senderMessage, 'Should send confirmation to sender');
  assertTrue(senderMessage.message.isSenderCopy, 'Should mark as sender copy');
});

// Shout Broadcasting tests moved to async section at end

console.log('\nChat History:');

test('addToHistory stores messages', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });

  chatBroadcastService.addToHistory(100, msg);

  const history = chatBroadcastService.getLocationHistory(100);
  assertEqual(history.length, 1);
  assertEqual(history[0].message, 'Test');
});

test('getLocationHistory returns empty array for unknown location', () => {
  setup();

  const history = chatBroadcastService.getLocationHistory(9999);
  assertEqual(history.length, 0);
});

test('getLocationHistory respects limit option', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  // Add multiple messages
  for (let i = 0; i < 10; i++) {
    const msg = chatBroadcastService.createChatMessage({
      characterId: 1,
      characterName: 'Player',
      message: `Message ${i}`,
      messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
      locationId: 100
    });
    chatBroadcastService.addToHistory(100, msg);
  }

  const history = chatBroadcastService.getLocationHistory(100, { limit: 5 });
  assertEqual(history.length, 5);
  // Should get the last 5 messages
  assertEqual(history[0].message, 'Message 5');
  assertEqual(history[4].message, 'Message 9');
});

test('getLocationHistory respects since option', () => {
  setup();
  chatBroadcastService.clearLocationHistory(100);

  const baseTime = Date.now();

  // Add messages with different timestamps (manually set)
  const msg1 = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Old message',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });
  msg1.timestamp = baseTime - 10000;
  chatBroadcastService.addToHistory(100, msg1);

  const msg2 = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'New message',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });
  msg2.timestamp = baseTime;
  chatBroadcastService.addToHistory(100, msg2);

  const history = chatBroadcastService.getLocationHistory(100, { since: baseTime - 5000 });
  assertEqual(history.length, 1);
  assertEqual(history[0].message, 'New message');
});

test('clearLocationHistory removes history', () => {
  setup();

  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });
  chatBroadcastService.addToHistory(100, msg);

  chatBroadcastService.clearLocationHistory(100);

  const history = chatBroadcastService.getLocationHistory(100);
  assertEqual(history.length, 0);
});

console.log('\nRate Limiting:');

test('checkRateLimit allows initial messages', () => {
  setup();

  const result = chatBroadcastService.checkRateLimit(1);
  assertTrue(result.allowed);
});

test('checkRateLimit tracks burst limit', () => {
  setup();

  // Record several messages quickly
  for (let i = 0; i < 5; i++) {
    chatBroadcastService.recordMessage(1);
  }

  const result = chatBroadcastService.checkRateLimit(1);
  assertFalse(result.allowed);
  assertContains(result.reason, 'short time');
  assertTrue(result.remainingMs > 0);
});

test('getRateLimitStatus returns accurate status', () => {
  setup();

  // Fresh character should have full limits
  const status1 = chatBroadcastService.getRateLimitStatus(1);
  assertEqual(status1.messagesInBurst, 0);
  assertEqual(status1.messagesInMinute, 0);

  // After recording messages
  chatBroadcastService.recordMessage(1);
  chatBroadcastService.recordMessage(1);

  const status2 = chatBroadcastService.getRateLimitStatus(1);
  assertEqual(status2.messagesInBurst, 2);
  assertEqual(status2.messagesInMinute, 2);
});

test('clearRateLimit resets rate limiting', () => {
  setup();

  // Fill up rate limit
  for (let i = 0; i < 5; i++) {
    chatBroadcastService.recordMessage(1);
  }

  const before = chatBroadcastService.checkRateLimit(1);
  assertFalse(before.allowed);

  // Clear rate limit
  chatBroadcastService.clearRateLimit(1);

  const after = chatBroadcastService.checkRateLimit(1);
  assertTrue(after.allowed);
});

test('broadcastToRoom respects rate limiting', () => {
  setup();

  movementBroadcastService.registerCharacter(2, 'client-2', 100);

  // Fill up rate limit
  for (let i = 0; i < 5; i++) {
    chatBroadcastService.recordMessage(1);
  }

  const result = chatBroadcastService.broadcastToRoom(100, {
    characterId: 1,
    characterName: 'Player',
    message: 'Hello'
  });

  assertFalse(result.success);
  assertEqual(result.result, chatBroadcastService.BROADCAST_RESULT.FILTERED);
});

console.log('\nConfiguration:');

test('getChatConfig returns configuration', () => {
  const config = chatBroadcastService.getChatConfig();

  assertTrue(config.maxMessageLength > 0);
  assertTrue(config.minMessageLength > 0);
  assertTrue(config.shoutReach > 0);
  assertTrue(config.rateLimit);
  assertTrue(config.rateLimit.messagesPerMinute > 0);
  assertTrue(config.rateLimit.burstLimit > 0);
  assertTrue(config.rateLimit.burstWindow > 0);
});

test('updateChatConfig updates configuration', () => {
  const before = chatBroadcastService.getChatConfig();
  const newMaxLength = 1000;

  chatBroadcastService.updateChatConfig({ maxMessageLength: newMaxLength });

  const after = chatBroadcastService.getChatConfig();
  assertEqual(after.maxMessageLength, newMaxLength);

  // Restore
  chatBroadcastService.updateChatConfig({ maxMessageLength: before.maxMessageLength });
});

test('updateChatConfig enforces valid ranges', () => {
  // Save original config
  const originalConfig = chatBroadcastService.getChatConfig();

  // Try to set invalid values
  chatBroadcastService.updateChatConfig({ maxMessageLength: -100 });
  const config = chatBroadcastService.getChatConfig();
  assertTrue(config.maxMessageLength >= 1);

  chatBroadcastService.updateChatConfig({ shoutReach: 100 });
  const config2 = chatBroadcastService.getChatConfig();
  assertTrue(config2.shoutReach <= 5);

  // Restore original config
  chatBroadcastService.updateChatConfig({
    maxMessageLength: originalConfig.maxMessageLength,
    shoutReach: originalConfig.shoutReach
  });
});

console.log('\nAdjacent Room Cache:');

asyncTest('getAdjacentLocations caches results', async () => {
  setup();

  const mockLocationService = createMockLocationService();
  mockLocationService.setExits(100, [
    { targetLocationId: 101 },
    { targetLocationId: 102 }
  ]);
  chatBroadcastService.setLocationService(mockLocationService);
  chatBroadcastService.clearAdjacentCache();

  // First call
  const adjacent1 = await chatBroadcastService.getAdjacentLocations(100);
  assertEqual(adjacent1.length, 2);

  // Change exits (simulating update)
  mockLocationService.setExits(100, [
    { targetLocationId: 103 }
  ]);

  // Second call should return cached result
  const adjacent2 = await chatBroadcastService.getAdjacentLocations(100);
  assertEqual(adjacent2.length, 2);  // Still cached
});

test('clearAdjacentCache clears specific location', () => {
  setup();

  chatBroadcastService.clearAdjacentCache(100);

  const stats = chatBroadcastService.getStats();
  // Stats should reflect cleared cache
  assertEqual(stats.cachedAdjacentRooms, 0);
});

console.log('\nStatistics:');

test('getStats returns accurate statistics', () => {
  setup();

  // Add some history
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });
  chatBroadcastService.addToHistory(100, msg);
  chatBroadcastService.addToHistory(100, msg);

  // Add rate limiting
  chatBroadcastService.recordMessage(1);
  chatBroadcastService.recordMessage(2);

  const stats = chatBroadcastService.getStats();

  assertGreaterThan(stats.locationsWithHistory, 0);
  assertGreaterThan(stats.totalHistoryMessages, 0);
  assertGreaterThan(stats.charactersRateLimited, 0);
});

console.log('\nReset:');

test('reset clears all state', () => {
  setup();

  // Add some state
  const msg = chatBroadcastService.createChatMessage({
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    messageType: chatBroadcastService.CHAT_MESSAGE_TYPES.SAY,
    locationId: 100
  });
  chatBroadcastService.addToHistory(100, msg);
  chatBroadcastService.recordMessage(1);
  chatBroadcastService.setLocationService({});

  // Reset
  chatBroadcastService.reset();

  // Verify reset
  const stats = chatBroadcastService.getStats();
  assertEqual(stats.locationsWithHistory, 0);
  assertEqual(stats.totalHistoryMessages, 0);
  assertEqual(stats.charactersRateLimited, 0);
  assertEqual(chatBroadcastService.getLocationService(), null);
});

// Run async tests sequentially and print results
(async () => {
  console.log('\nShout Broadcasting:');

  // Shout test 1: broadcasts to current and adjacent rooms
  await asyncTest('broadcastShout broadcasts to current and adjacent rooms', async () => {
    const mockWSS = setup();
    // Clear any rate limits from previous tests
    chatBroadcastService.clearRateLimit();

    // Set up location service with exits
    const mockLocationService = createMockLocationService();
    mockLocationService.setExits(100, [
      { targetLocationId: 101 },
      { targetLocationId: 102 }
    ]);
    chatBroadcastService.setLocationService(mockLocationService);
    chatBroadcastService.clearAdjacentCache();

    // Register players in different rooms
    movementBroadcastService.registerCharacter(1, 'client-1', 100);  // Shouter
    movementBroadcastService.registerCharacter(2, 'client-2', 100);  // Same room
    movementBroadcastService.registerCharacter(3, 'client-3', 101);  // Adjacent room 1
    movementBroadcastService.registerCharacter(4, 'client-4', 102);  // Adjacent room 2

    const result = await chatBroadcastService.broadcastShout(100, {
      characterId: 1,
      characterName: 'Shouter',
      message: 'Help!'
    });

    assertTrue(result.success, `Shout should succeed but got: ${JSON.stringify(result)}`);
    assertEqual(result.chatMessage.messageType, 'shout');
    assertTrue(result.roomsBroadcast.length >= 1);

    const sentMessages = mockWSS.getSentMessages();

    // Check same room got full message
    const sameRoomMsg = sentMessages.find(m => m.clientId === 'client-2');
    assertTrue(sameRoomMsg, 'Same room should receive message');
    assertContains(sameRoomMsg.message.displayText, 'shouts');

    // Check adjacent rooms got distant message
    const adjMsg1 = sentMessages.find(m => m.clientId === 'client-3');
    assertTrue(adjMsg1, 'Adjacent room 1 should receive message');
    assertContains(adjMsg1.message.displayText, 'hear');
    assertTrue(adjMsg1.message.isDistant);
  });

  // Shout test 2: works without location service
  await asyncTest('broadcastShout works without location service', async () => {
    setup();
    chatBroadcastService.setLocationService(null);
    // Clear any rate limits from previous tests
    chatBroadcastService.clearRateLimit();

    movementBroadcastService.registerCharacter(2, 'client-2', 100);

    const result = await chatBroadcastService.broadcastShout(100, {
      characterId: 1,
      characterName: 'Shouter',
      message: 'Help!'
    });

    assertTrue(result.success, `Shout should succeed but got: ${JSON.stringify(result)}`);
    assertEqual(result.roomsBroadcast.length, 1);  // Only source room
  });

  console.log('\n----------------------------');
  console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
})();
