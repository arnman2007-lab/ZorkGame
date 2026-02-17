/**
 * Tests for History Command
 */

const historyCommand = require('../server/commands/historyCommand');
const chatBroadcastService = require('../server/services/chatBroadcastService');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
  asyncTests.push(promise);
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== History Command Tests ===\n');

// Reset chat service before tests
chatBroadcastService.reset();

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isHistoryCommand function', () => {
  assert(typeof historyCommand.isHistoryCommand === 'function');
});

test('module exports parseHistoryCommand function', () => {
  assert(typeof historyCommand.parseHistoryCommand === 'function');
});

test('module exports parseHistoryArguments function', () => {
  assert(typeof historyCommand.parseHistoryArguments === 'function');
});

test('module exports executeHistory function', () => {
  assert(typeof historyCommand.executeHistory === 'function');
});

test('module exports executeHistoryCommand function', () => {
  assert(typeof historyCommand.executeHistoryCommand === 'function');
});

test('module exports formatHistoryMessage function', () => {
  assert(typeof historyCommand.formatHistoryMessage === 'function');
});

test('module exports formatHistoryResult function', () => {
  assert(typeof historyCommand.formatHistoryResult === 'function');
});

test('module exports getHistoryAliases function', () => {
  assert(typeof historyCommand.getHistoryAliases === 'function');
});

test('module exports getHistoryPrefixes function', () => {
  assert(typeof historyCommand.getHistoryPrefixes === 'function');
});

test('module exports addHistoryAlias function', () => {
  assert(typeof historyCommand.addHistoryAlias === 'function');
});

test('module exports addHistoryPrefix function', () => {
  assert(typeof historyCommand.addHistoryPrefix === 'function');
});

test('module exports getHistoryConfig function', () => {
  assert(typeof historyCommand.getHistoryConfig === 'function');
});

test('module exports HISTORY_TYPES object', () => {
  assert(typeof historyCommand.HISTORY_TYPES === 'object');
  assert(historyCommand.HISTORY_TYPES.LOCAL === 'local');
  assert(historyCommand.HISTORY_TYPES.GLOBAL === 'global');
  assert(historyCommand.HISTORY_TYPES.ALL === 'all');
});

test('module exports HISTORY_ALIASES array', () => {
  assert(Array.isArray(historyCommand.HISTORY_ALIASES));
  assert(historyCommand.HISTORY_ALIASES.length > 0);
});

test('module exports HISTORY_PREFIXES array', () => {
  assert(Array.isArray(historyCommand.HISTORY_PREFIXES));
  assert(historyCommand.HISTORY_PREFIXES.length > 0);
});

test('module exports DEFAULT_HISTORY_LIMIT constant', () => {
  assert(typeof historyCommand.DEFAULT_HISTORY_LIMIT === 'number');
  assert(historyCommand.DEFAULT_HISTORY_LIMIT === 50);
});

test('module exports MAX_HISTORY_LIMIT constant', () => {
  assert(typeof historyCommand.MAX_HISTORY_LIMIT === 'number');
  assert(historyCommand.MAX_HISTORY_LIMIT === 100);
});

test('module exports MIN_HISTORY_LIMIT constant', () => {
  assert(typeof historyCommand.MIN_HISTORY_LIMIT === 'number');
  assert(historyCommand.MIN_HISTORY_LIMIT === 1);
});

// ==========================================
// isHistoryCommand Tests
// ==========================================

console.log('\n--- isHistoryCommand Tests ---');

test('isHistoryCommand returns false for null', () => {
  assert(historyCommand.isHistoryCommand(null) === false);
});

test('isHistoryCommand returns false for undefined', () => {
  assert(historyCommand.isHistoryCommand(undefined) === false);
});

test('isHistoryCommand returns false for empty string', () => {
  assert(historyCommand.isHistoryCommand('') === false);
});

test('isHistoryCommand returns false for whitespace', () => {
  assert(historyCommand.isHistoryCommand('   ') === false);
});

test('isHistoryCommand returns false for non-string', () => {
  assert(historyCommand.isHistoryCommand(123) === false);
  assert(historyCommand.isHistoryCommand({}) === false);
});

test('isHistoryCommand returns true for "history"', () => {
  assert(historyCommand.isHistoryCommand('history') === true);
});

test('isHistoryCommand returns true for "HISTORY" (case insensitive)', () => {
  assert(historyCommand.isHistoryCommand('HISTORY') === true);
});

test('isHistoryCommand returns true for "hist"', () => {
  assert(historyCommand.isHistoryCommand('hist') === true);
});

test('isHistoryCommand returns true for "chatlog"', () => {
  assert(historyCommand.isHistoryCommand('chatlog') === true);
});

test('isHistoryCommand returns true for "log"', () => {
  assert(historyCommand.isHistoryCommand('log') === true);
});

test('isHistoryCommand returns true for "history local"', () => {
  assert(historyCommand.isHistoryCommand('history local') === true);
});

test('isHistoryCommand returns true for "history global"', () => {
  assert(historyCommand.isHistoryCommand('history global') === true);
});

test('isHistoryCommand returns true for "history 50"', () => {
  assert(historyCommand.isHistoryCommand('history 50') === true);
});

test('isHistoryCommand returns true for "hist global 20"', () => {
  assert(historyCommand.isHistoryCommand('hist global 20') === true);
});

test('isHistoryCommand returns false for "say hello"', () => {
  assert(historyCommand.isHistoryCommand('say hello') === false);
});

test('isHistoryCommand returns false for "look"', () => {
  assert(historyCommand.isHistoryCommand('look') === false);
});

// ==========================================
// parseHistoryCommand Tests
// ==========================================

console.log('\n--- parseHistoryCommand Tests ---');

test('parseHistoryCommand returns error for null', () => {
  const result = historyCommand.parseHistoryCommand(null);
  assert(result.isHistory === false);
  assert(result.error === 'Invalid input');
});

test('parseHistoryCommand returns error for undefined', () => {
  const result = historyCommand.parseHistoryCommand(undefined);
  assert(result.isHistory === false);
  assert(result.error === 'Invalid input');
});

test('parseHistoryCommand returns error for empty string', () => {
  const result = historyCommand.parseHistoryCommand('');
  assert(result.isHistory === false);
  assert(result.error === 'Empty input');
});

test('parseHistoryCommand parses "history" with defaults', () => {
  const result = historyCommand.parseHistoryCommand('history');
  assert(result.isHistory === true);
  assert(result.type === 'local');
  assert(result.limit === 50);
});

test('parseHistoryCommand parses "history local"', () => {
  const result = historyCommand.parseHistoryCommand('history local');
  assert(result.isHistory === true);
  assert(result.type === 'local');
});

test('parseHistoryCommand parses "history room" as local', () => {
  const result = historyCommand.parseHistoryCommand('history room');
  assert(result.isHistory === true);
  assert(result.type === 'local');
});

test('parseHistoryCommand parses "history here" as local', () => {
  const result = historyCommand.parseHistoryCommand('history here');
  assert(result.isHistory === true);
  assert(result.type === 'local');
});

test('parseHistoryCommand parses "history global"', () => {
  const result = historyCommand.parseHistoryCommand('history global');
  assert(result.isHistory === true);
  assert(result.type === 'global');
});

test('parseHistoryCommand parses "history ooc" as global', () => {
  const result = historyCommand.parseHistoryCommand('history ooc');
  assert(result.isHistory === true);
  assert(result.type === 'global');
});

test('parseHistoryCommand parses "history world" as global', () => {
  const result = historyCommand.parseHistoryCommand('history world');
  assert(result.isHistory === true);
  assert(result.type === 'global');
});

test('parseHistoryCommand parses "history all"', () => {
  const result = historyCommand.parseHistoryCommand('history all');
  assert(result.isHistory === true);
  assert(result.type === 'all');
});

test('parseHistoryCommand parses "history combined" as all', () => {
  const result = historyCommand.parseHistoryCommand('history combined');
  assert(result.isHistory === true);
  assert(result.type === 'all');
});

test('parseHistoryCommand parses numeric limit', () => {
  const result = historyCommand.parseHistoryCommand('history 25');
  assert(result.isHistory === true);
  assert(result.limit === 25);
});

test('parseHistoryCommand parses type and limit together', () => {
  const result = historyCommand.parseHistoryCommand('history global 30');
  assert(result.isHistory === true);
  assert(result.type === 'global');
  assert(result.limit === 30);
});

test('parseHistoryCommand parses limit and type in reverse order', () => {
  const result = historyCommand.parseHistoryCommand('history 20 local');
  assert(result.isHistory === true);
  assert(result.type === 'local');
  assert(result.limit === 20);
});

test('parseHistoryCommand caps limit at MAX_HISTORY_LIMIT', () => {
  const result = historyCommand.parseHistoryCommand('history 200');
  assert(result.isHistory === true);
  assert(result.limit === 100);
  assert(result.error !== undefined);
});

test('parseHistoryCommand enforces MIN_HISTORY_LIMIT', () => {
  const result = historyCommand.parseHistoryCommand('history 0');
  assert(result.isHistory === true);
  assert(result.limit === 1);
  assert(result.error !== undefined);
});

test('parseHistoryCommand works with hist alias', () => {
  const result = historyCommand.parseHistoryCommand('hist global 15');
  assert(result.isHistory === true);
  assert(result.type === 'global');
  assert(result.limit === 15);
});

test('parseHistoryCommand returns false for non-history commands', () => {
  const result = historyCommand.parseHistoryCommand('say hello');
  assert(result.isHistory === false);
});

// ==========================================
// parseHistoryArguments Tests
// ==========================================

console.log('\n--- parseHistoryArguments Tests ---');

test('parseHistoryArguments returns defaults for empty string', () => {
  const result = historyCommand.parseHistoryArguments('');
  assert(result.type === 'local');
  assert(result.limit === 50);
});

test('parseHistoryArguments returns defaults for null', () => {
  const result = historyCommand.parseHistoryArguments(null);
  assert(result.type === 'local');
  assert(result.limit === 50);
});

test('parseHistoryArguments parses "local"', () => {
  const result = historyCommand.parseHistoryArguments('local');
  assert(result.type === 'local');
});

test('parseHistoryArguments parses "global"', () => {
  const result = historyCommand.parseHistoryArguments('global');
  assert(result.type === 'global');
});

test('parseHistoryArguments parses "all"', () => {
  const result = historyCommand.parseHistoryArguments('all');
  assert(result.type === 'all');
});

test('parseHistoryArguments parses number', () => {
  const result = historyCommand.parseHistoryArguments('42');
  assert(result.limit === 42);
});

test('parseHistoryArguments parses type and number', () => {
  const result = historyCommand.parseHistoryArguments('global 35');
  assert(result.type === 'global');
  assert(result.limit === 35);
});

// ==========================================
// executeHistory Tests
// ==========================================

console.log('\n--- executeHistory Tests ---');

asyncTest('executeHistory fails with invalid character ID (null)', async () => {
  const result = await historyCommand.executeHistory(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeHistory fails with invalid character ID (0)', async () => {
  const result = await historyCommand.executeHistory(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeHistory fails with invalid character ID (negative)', async () => {
  const result = await historyCommand.executeHistory(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeHistory fails with invalid character ID (string)', async () => {
  const result = await historyCommand.executeHistory('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeHistory succeeds with local type and locationId provided', async () => {
  // Add some messages to location history first
  chatBroadcastService.reset();
  const locationId = 101;

  // Manually add to history
  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello world',
    displayText: 'TestPlayer says, "Hello world"',
    messageType: 'say',
    timestamp: Date.now() - 1000
  });

  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId
  });

  assert(result.success === true);
  assert(result.type === 'local');
  assert(Array.isArray(result.messages));
  assert(result.messageCount >= 0);
});

asyncTest('executeHistory returns empty array for location with no history', async () => {
  chatBroadcastService.reset();
  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId: 9999
  });

  assert(result.success === true);
  assert(result.messages.length === 0);
  assert(result.messageCount === 0);
});

asyncTest('executeHistory retrieves global history', async () => {
  chatBroadcastService.reset();

  // Add to global history manually
  const globalMsg = {
    characterId: 2,
    characterName: 'GlobalPlayer',
    message: 'Hello everyone!',
    displayText: '[Global] GlobalPlayer: Hello everyone!',
    messageType: 'global',
    timestamp: Date.now()
  };

  // Access the getGlobalHistory and internal global history
  // We need to add via broadcastGlobal simulation or direct access
  // Since we can't directly add to global history, we'll test empty case
  const result = await historyCommand.executeHistory(1, {
    type: 'global'
  });

  assert(result.success === true);
  assert(result.type === 'global');
  assert(Array.isArray(result.messages));
});

asyncTest('executeHistory retrieves combined history with type "all"', async () => {
  chatBroadcastService.reset();
  const locationId = 102;

  // Add local message
  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'LocalPlayer',
    message: 'Local message',
    displayText: 'LocalPlayer says, "Local message"',
    messageType: 'say',
    timestamp: Date.now() - 500
  });

  const result = await historyCommand.executeHistory(1, {
    type: 'all',
    locationId
  });

  assert(result.success === true);
  assert(result.type === 'all');
  assert(Array.isArray(result.messages));
});

asyncTest('executeHistory respects limit parameter', async () => {
  chatBroadcastService.reset();
  const locationId = 103;

  // Add multiple messages
  for (let i = 0; i < 10; i++) {
    chatBroadcastService.addToHistory(locationId, {
      characterId: 1,
      characterName: 'TestPlayer',
      message: `Message ${i}`,
      displayText: `TestPlayer says, "Message ${i}"`,
      messageType: 'say',
      timestamp: Date.now() - (10 - i) * 100
    });
  }

  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId,
    limit: 5
  });

  assert(result.success === true);
  assert(result.messages.length === 5);
  assert(result.limit === 5);
});

asyncTest('executeHistory respects since parameter', async () => {
  chatBroadcastService.reset();
  const locationId = 104;
  const now = Date.now();

  // Add old message
  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'OldPlayer',
    message: 'Old message',
    displayText: 'OldPlayer says, "Old message"',
    messageType: 'say',
    timestamp: now - 10000
  });

  // Add new message
  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'NewPlayer',
    message: 'New message',
    displayText: 'NewPlayer says, "New message"',
    messageType: 'say',
    timestamp: now - 100
  });

  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId,
    since: now - 5000
  });

  assert(result.success === true);
  assert(result.messages.length === 1);
  assert(result.messages[0].message === 'New message');
});

asyncTest('executeHistory adds source field to messages', async () => {
  chatBroadcastService.reset();
  const locationId = 105;

  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'Player',
    message: 'Test',
    displayText: 'Player says, "Test"',
    messageType: 'say',
    timestamp: Date.now()
  });

  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId
  });

  assert(result.success === true);
  assert(result.messages[0].source === 'local');
});

asyncTest('executeHistory caps limit at MAX_HISTORY_LIMIT', async () => {
  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId: 106,
    limit: 200
  });

  assert(result.success === true);
  assert(result.limit === 100);
});

asyncTest('executeHistory enforces MIN_HISTORY_LIMIT', async () => {
  const result = await historyCommand.executeHistory(1, {
    type: 'local',
    locationId: 107,
    limit: 0
  });

  assert(result.success === true);
  assert(result.limit === 1);
});

// ==========================================
// executeHistoryCommand Tests
// ==========================================

console.log('\n--- executeHistoryCommand Tests ---');

asyncTest('executeHistoryCommand returns false for non-history command', async () => {
  const result = await historyCommand.executeHistoryCommand(1, 'say hello');
  assert(result.success === false);
  assert(result.isHistoryCommand === false);
  assert(result.errorCode === 'NOT_HISTORY_COMMAND');
});

asyncTest('executeHistoryCommand parses and executes "history"', async () => {
  const result = await historyCommand.executeHistoryCommand(1, 'history', {
    locationId: 108
  });
  assert(result.isHistoryCommand === true);
  assert(result.type === 'local');
});

asyncTest('executeHistoryCommand parses and executes "history global 25"', async () => {
  const result = await historyCommand.executeHistoryCommand(1, 'history global 25');
  assert(result.isHistoryCommand === true);
  assert(result.type === 'global');
  assert(result.limit === 25);
});

asyncTest('executeHistoryCommand includes parse warning for limit exceeded', async () => {
  const result = await historyCommand.executeHistoryCommand(1, 'history 500', {
    locationId: 109
  });
  assert(result.isHistoryCommand === true);
  assert(result.limit === 100);
  assert(result.parseWarning !== undefined);
});

// ==========================================
// formatHistoryMessage Tests
// ==========================================

console.log('\n--- formatHistoryMessage Tests ---');

test('formatHistoryMessage formats message with timestamp', () => {
  const msg = {
    displayText: 'TestPlayer says, "Hello"',
    timestamp: new Date('2024-01-15T10:30:00').getTime()
  };

  const result = historyCommand.formatHistoryMessage(msg, { includeTimestamp: true });
  assert(result.includes('TestPlayer says, "Hello"'));
  // Timestamp should be included
  assert(result.includes('['));
  assert(result.includes(']'));
});

test('formatHistoryMessage formats message without timestamp', () => {
  const msg = {
    displayText: 'TestPlayer says, "Hello"',
    timestamp: Date.now()
  };

  const result = historyCommand.formatHistoryMessage(msg, { includeTimestamp: false });
  assert(result === 'TestPlayer says, "Hello"');
});

test('formatHistoryMessage includes source when requested', () => {
  const msg = {
    displayText: 'TestPlayer says, "Hello"',
    source: 'local',
    timestamp: Date.now()
  };

  const result = historyCommand.formatHistoryMessage(msg, {
    includeTimestamp: false,
    includeSource: true
  });
  assert(result.includes('(local)'));
  assert(result.includes('TestPlayer says, "Hello"'));
});

test('formatHistoryMessage uses message fallback if no displayText', () => {
  const msg = {
    message: 'Hello world',
    timestamp: Date.now()
  };

  const result = historyCommand.formatHistoryMessage(msg, { includeTimestamp: false });
  assert(result === 'Hello world');
});

// ==========================================
// formatHistoryResult Tests
// ==========================================

console.log('\n--- formatHistoryResult Tests ---');

test('formatHistoryResult handles null result', () => {
  const result = historyCommand.formatHistoryResult(null);
  assert(result === 'Could not retrieve chat history.');
});

test('formatHistoryResult handles failed result', () => {
  const result = historyCommand.formatHistoryResult({
    success: false,
    error: 'Custom error message'
  });
  assert(result === 'Custom error message');
});

test('formatHistoryResult shows empty message for local type', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'local',
    messages: [],
    messageCount: 0
  });
  assert(result === 'No recent chat messages in this location.');
});

test('formatHistoryResult shows empty message for global type', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'global',
    messages: [],
    messageCount: 0
  });
  assert(result === 'No recent global chat messages.');
});

test('formatHistoryResult shows empty message for all type', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'all',
    messages: [],
    messageCount: 0
  });
  assert(result === 'No recent chat messages.');
});

test('formatHistoryResult formats messages with header', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'local',
    messages: [
      {
        displayText: 'Player says, "Hello"',
        timestamp: Date.now()
      }
    ],
    messageCount: 1
  });

  assert(result.includes('=== Local Chat History (1 messages) ==='));
  assert(result.includes('Player says, "Hello"'));
});

test('formatHistoryResult includes source for all type', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'all',
    messages: [
      {
        displayText: 'Player says, "Hello"',
        source: 'local',
        timestamp: Date.now()
      }
    ],
    messageCount: 1
  });

  assert(result.includes('(local)'));
});

test('formatHistoryResult formats multiple messages', () => {
  const result = historyCommand.formatHistoryResult({
    success: true,
    type: 'local',
    messages: [
      { displayText: 'Message 1', timestamp: Date.now() - 1000 },
      { displayText: 'Message 2', timestamp: Date.now() }
    ],
    messageCount: 2
  });

  assert(result.includes('(2 messages)'));
  assert(result.includes('Message 1'));
  assert(result.includes('Message 2'));
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getHistoryAliases returns copy of aliases array', () => {
  const aliases = historyCommand.getHistoryAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('history'));
  assert(aliases.includes('hist'));
  assert(aliases.includes('chatlog'));
  assert(aliases.includes('log'));
});

test('getHistoryPrefixes returns copy of prefixes array', () => {
  const prefixes = historyCommand.getHistoryPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('history '));
  assert(prefixes.includes('hist '));
});

test('addHistoryAlias adds new alias', () => {
  const result = historyCommand.addHistoryAlias('chathistory');
  assert(result === true);
  assert(historyCommand.isHistoryCommand('chathistory') === true);
});

test('addHistoryAlias rejects duplicate', () => {
  const result = historyCommand.addHistoryAlias('history');
  assert(result === false);
});

test('addHistoryAlias rejects null', () => {
  const result = historyCommand.addHistoryAlias(null);
  assert(result === false);
});

test('addHistoryAlias rejects non-string', () => {
  const result = historyCommand.addHistoryAlias(123);
  assert(result === false);
});

test('addHistoryPrefix adds new prefix', () => {
  const result = historyCommand.addHistoryPrefix('showlog ');
  assert(result === true);
  assert(historyCommand.isHistoryCommand('showlog test') === true);
});

test('addHistoryPrefix rejects duplicate', () => {
  const result = historyCommand.addHistoryPrefix('history ');
  assert(result === false);
});

test('addHistoryPrefix rejects null', () => {
  const result = historyCommand.addHistoryPrefix(null);
  assert(result === false);
});

// ==========================================
// Configuration Tests
// ==========================================

console.log('\n--- Configuration Tests ---');

test('getHistoryConfig returns correct values', () => {
  const config = historyCommand.getHistoryConfig();
  assert(config.defaultLimit === 50);
  assert(config.maxLimit === 100);
  assert(config.minLimit === 1);
  assert(config.types.LOCAL === 'local');
  assert(config.types.GLOBAL === 'global');
  assert(config.types.ALL === 'all');
});

// ==========================================
// Integration Tests
// ==========================================

console.log('\n--- Integration Tests ---');

asyncTest('full workflow: add messages, retrieve history, format output', async () => {
  chatBroadcastService.reset();
  const locationId = 200;

  // Add several messages
  for (let i = 1; i <= 5; i++) {
    chatBroadcastService.addToHistory(locationId, {
      characterId: i,
      characterName: `Player${i}`,
      message: `Message number ${i}`,
      displayText: `Player${i} says, "Message number ${i}"`,
      messageType: 'say',
      timestamp: Date.now() - (5 - i) * 1000
    });
  }

  // Execute history command
  const result = await historyCommand.executeHistoryCommand(1, 'history local 3', {
    locationId
  });

  assert(result.success === true);
  assert(result.isHistoryCommand === true);
  assert(result.messages.length === 3);
  assert(result.limit === 3);

  // Format the result
  const formatted = historyCommand.formatHistoryResult(result);
  assert(formatted.includes('=== Local Chat History (3 messages) ==='));
  assert(formatted.includes('Player'));
});

asyncTest('combined history sorts by timestamp', async () => {
  chatBroadcastService.reset();
  const locationId = 201;
  const now = Date.now();

  // Add local messages with specific timestamps
  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'LocalPlayer',
    message: 'First local',
    displayText: 'LocalPlayer says, "First local"',
    messageType: 'say',
    timestamp: now - 3000
  });

  chatBroadcastService.addToHistory(locationId, {
    characterId: 1,
    characterName: 'LocalPlayer',
    message: 'Second local',
    displayText: 'LocalPlayer says, "Second local"',
    messageType: 'say',
    timestamp: now - 1000
  });

  // Get combined history
  const result = await historyCommand.executeHistory(1, {
    type: 'all',
    locationId
  });

  assert(result.success === true);

  // Messages should be sorted by timestamp
  for (let i = 1; i < result.messages.length; i++) {
    assert(result.messages[i].timestamp >= result.messages[i - 1].timestamp,
      'Messages should be sorted by timestamp');
  }
});

// Run all async tests and output summary
Promise.all(asyncTests).then(() => {
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}).catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});
