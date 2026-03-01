/**
 * Targeted Broadcast Service Tests
 */

const targetedBroadcastService = require('../server/services/targetedBroadcastService');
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

// Setup: register a mock WSS and two characters
function setupWithCharacters() {
  movementBroadcastService.reset();
  targetedBroadcastService.reset();

  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);
  movementBroadcastService.registerCharacter(1, 'client-1');
  movementBroadcastService.registerCharacter(2, 'client-2');

  return mockWSS;
}

// Tests
console.log('\nTargeted Broadcast Service Tests\n');

console.log('Module Structure:');

test('exports MESSAGE_TYPES constant', () => {
  assertTrue(targetedBroadcastService.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof targetedBroadcastService.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES contains expected types', () => {
  const types = targetedBroadcastService.MESSAGE_TYPES;
  assertEqual(types.DIRECT_MESSAGE, 'direct_message');
  assertEqual(types.PERSONAL_NOTICE, 'personal_notice');
  assertEqual(types.SYSTEM_ALERT, 'system_alert');
  assertEqual(types.WHISPER, 'whisper');
  assertEqual(types.TRADE_NOTIFICATION, 'trade_notification');
  assertEqual(types.PARTY_INVITE, 'party_invite');
  assertEqual(types.GUILD_INVITE, 'guild_invite');
});

test('exports all required functions', () => {
  const fns = [
    'configure', 'getConfig', 'reset', 'getStats',
    'sendToCharacter', 'sendToCharacters', 'isCharacterReachable',
    'sendDirectMessage', 'sendPersonalNotice', 'sendSystemAlert',
    'sendWhisper', 'sendTradeNotification', 'sendPartyInvite', 'sendGuildInvite'
  ];
  for (const fn of fns) {
    assertEqual(typeof targetedBroadcastService[fn], 'function', `${fn} should be a function`);
  }
});

console.log('\nConfiguration:');

test('getConfig returns default config', () => {
  targetedBroadcastService.reset();
  const cfg = targetedBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

test('configure updates config', () => {
  targetedBroadcastService.reset();
  targetedBroadcastService.configure({ logBroadcasts: true });
  const cfg = targetedBroadcastService.getConfig();
  assertEqual(cfg.logBroadcasts, true);
  assertEqual(cfg.enabled, true);
});

test('reset restores default config', () => {
  targetedBroadcastService.configure({ enabled: false, logBroadcasts: true });
  targetedBroadcastService.reset();
  const cfg = targetedBroadcastService.getConfig();
  assertEqual(cfg.enabled, true);
  assertEqual(cfg.logBroadcasts, false);
});

test('getStats returns initial statistics', () => {
  targetedBroadcastService.reset();
  const s = targetedBroadcastService.getStats();
  assertEqual(s.totalSent, 0);
  assertEqual(s.failedDeliveries, 0);
  assertTrue(s.sentByType !== undefined);
});

console.log('\nCore: sendToCharacter:');

test('returns sent=true when character is connected', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacter(1, { type: 'personal_notice', text: 'Hello' });
  assertTrue(result.sent, 'should be sent');
  assertEqual(result.characterId, 1);
  assertEqual(result.clientId, 'client-1');
  assertEqual(mockWSS.getSentMessages().length, 1);
  assertEqual(mockWSS.getSentMessages()[0].clientId, 'client-1');
});

test('returns sent=false for invalid characterId (null)', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacter(null, { type: 'test' });
  assertFalse(result.sent);
  assertContains(result.reason, 'Invalid');
});

test('returns sent=false for invalid characterId (string)', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacter('1', { type: 'test' });
  assertFalse(result.sent);
});

test('returns sent=false for invalid message (null)', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacter(1, null);
  assertFalse(result.sent);
  assertContains(result.reason, 'Invalid message');
});

test('returns sent=false when character is not connected', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacter(99, { type: 'test' });
  assertFalse(result.sent);
  assertContains(result.reason, 'not connected');
});

test('returns sent=false when broadcasting is disabled', () => {
  setupWithCharacters();
  targetedBroadcastService.configure({ enabled: false });
  const result = targetedBroadcastService.sendToCharacter(1, { type: 'test' });
  assertFalse(result.sent);
  assertContains(result.reason, 'disabled');
  targetedBroadcastService.configure({ enabled: true });
});

test('tracks stats on successful send', () => {
  setupWithCharacters();
  targetedBroadcastService.sendToCharacter(1, { type: 'personal_notice', text: 'Hi' });
  const s = targetedBroadcastService.getStats();
  assertEqual(s.totalSent, 1);
  assertEqual(s.sentByType['personal_notice'], 1);
  assertTrue(s.lastSentTime !== null);
});

test('tracks failed deliveries on unconnected character', () => {
  setupWithCharacters();
  targetedBroadcastService.sendToCharacter(99, { type: 'test' });
  const s = targetedBroadcastService.getStats();
  assertEqual(s.failedDeliveries, 1);
});

console.log('\nCore: sendToCharacters:');

test('sends to multiple connected characters', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacters([1, 2], { type: 'system_alert', text: 'Alert' });
  assertTrue(result.sent);
  assertEqual(result.delivered, 2);
  assertEqual(result.failed, 0);
  assertEqual(result.total, 2);
  assertEqual(mockWSS.getSentMessages().length, 2);
});

test('partial delivery when some characters not connected', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacters([1, 99], { type: 'test' });
  assertTrue(result.sent, 'should have at least one delivery');
  assertEqual(result.delivered, 1);
  assertEqual(result.failed, 1);
  assertEqual(mockWSS.getSentMessages().length, 1);
});

test('returns sent=false for empty array', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacters([], { type: 'test' });
  assertFalse(result.sent);
  assertContains(result.reason, 'No target');
});

test('returns sent=false for non-array input', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacters(1, { type: 'test' });
  assertFalse(result.sent);
});

test('returns sent=false when disabled', () => {
  setupWithCharacters();
  targetedBroadcastService.configure({ enabled: false });
  const result = targetedBroadcastService.sendToCharacters([1, 2], { type: 'test' });
  assertFalse(result.sent);
  targetedBroadcastService.configure({ enabled: true });
});

test('includes per-character results in output', () => {
  setupWithCharacters();
  const result = targetedBroadcastService.sendToCharacters([1, 99], { type: 'test' });
  assertEqual(result.results.length, 2);
  assertEqual(result.results[0].characterId, 1);
  assertEqual(result.results[1].characterId, 99);
});

console.log('\nUtility: isCharacterReachable:');

test('returns true for connected character', () => {
  setupWithCharacters();
  assertTrue(targetedBroadcastService.isCharacterReachable(1));
});

test('returns false for unconnected character', () => {
  setupWithCharacters();
  assertFalse(targetedBroadcastService.isCharacterReachable(99));
});

test('returns false for null characterId', () => {
  setupWithCharacters();
  assertFalse(targetedBroadcastService.isCharacterReachable(null));
});

console.log('\nConvenience: sendDirectMessage:');

test('sends direct_message type to target character', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendDirectMessage(1, 'Hello there', {
    senderCharacterId: 2,
    senderName: 'Alice'
  });
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'direct_message');
  assertEqual(msg.text, 'Hello there');
  assertEqual(msg.senderName, 'Alice');
  assertEqual(msg.senderCharacterId, 2);
});

test('sendDirectMessage works without sender options', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendDirectMessage(1, 'Test message');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.senderName, null);
  assertEqual(msg.senderCharacterId, null);
});

console.log('\nConvenience: sendPersonalNotice:');

test('sends personal_notice type', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendPersonalNotice(1, 'You gained XP!');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'personal_notice');
  assertEqual(msg.text, 'You gained XP!');
});

console.log('\nConvenience: sendSystemAlert:');

test('sends system_alert with default info severity', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendSystemAlert(1, 'Server restarting soon');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'system_alert');
  assertEqual(msg.severity, 'info');
  assertEqual(msg.text, 'Server restarting soon');
});

test('sends system_alert with custom severity', () => {
  const mockWSS = setupWithCharacters();
  targetedBroadcastService.sendSystemAlert(1, 'Ban incoming', 'warning');
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.severity, 'warning');
});

console.log('\nConvenience: sendWhisper:');

test('sends whisper with displayText', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendWhisper(2, 1, 'Bob', 'Meet me at the inn');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'whisper');
  assertEqual(msg.senderName, 'Bob');
  assertEqual(msg.senderCharacterId, 1);
  assertEqual(msg.text, 'Meet me at the inn');
  assertContains(msg.displayText, 'Bob');
  assertContains(msg.displayText, 'Meet me at the inn');
});

console.log('\nConvenience: sendTradeNotification:');

test('sends trade_notification with event and data', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendTradeNotification(1, 'offer', { itemId: 5, amount: 100 });
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'trade_notification');
  assertEqual(msg.event, 'offer');
  assertEqual(msg.data.itemId, 5);
});

console.log('\nConvenience: sendPartyInvite:');

test('sends party_invite with displayText', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendPartyInvite(2, 1, 'Alice', 'party-abc');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'party_invite');
  assertEqual(msg.inviterName, 'Alice');
  assertEqual(msg.partyId, 'party-abc');
  assertContains(msg.displayText, 'Alice');
});

console.log('\nConvenience: sendGuildInvite:');

test('sends guild_invite with guild name in displayText', () => {
  const mockWSS = setupWithCharacters();
  const result = targetedBroadcastService.sendGuildInvite(2, 1, 'Alice', 'Dragon Guard', 'guild-xyz');
  assertTrue(result.sent);
  const msg = mockWSS.getSentMessages()[0].message;
  assertEqual(msg.type, 'guild_invite');
  assertEqual(msg.guildName, 'Dragon Guard');
  assertEqual(msg.guildId, 'guild-xyz');
  assertContains(msg.displayText, 'Dragon Guard');
  assertContains(msg.displayText, 'Alice');
});

// Summary
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
