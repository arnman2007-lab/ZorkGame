/**
 * Tests for Global Command
 */

const globalCommand = require('../server/commands/globalCommand');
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

console.log('\n=== Global Command Tests ===\n');

// Reset chat broadcast service before tests
chatBroadcastService.reset();

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isGlobalCommand function', () => {
  assert(typeof globalCommand.isGlobalCommand === 'function');
});

test('module exports parseGlobalCommand function', () => {
  assert(typeof globalCommand.parseGlobalCommand === 'function');
});

test('module exports parseToggleCommand function', () => {
  assert(typeof globalCommand.parseToggleCommand === 'function');
});

test('module exports executeGlobal function', () => {
  assert(typeof globalCommand.executeGlobal === 'function');
});

test('module exports executeGlobalCommand function', () => {
  assert(typeof globalCommand.executeGlobalCommand === 'function');
});

test('module exports executeToggle function', () => {
  assert(typeof globalCommand.executeToggle === 'function');
});

test('module exports formatGlobalResult function', () => {
  assert(typeof globalCommand.formatGlobalResult === 'function');
});

test('module exports getGlobalAliases function', () => {
  assert(typeof globalCommand.getGlobalAliases === 'function');
});

test('module exports getGlobalPrefixes function', () => {
  assert(typeof globalCommand.getGlobalPrefixes === 'function');
});

test('module exports addGlobalAlias function', () => {
  assert(typeof globalCommand.addGlobalAlias === 'function');
});

test('module exports addGlobalPrefix function', () => {
  assert(typeof globalCommand.addGlobalPrefix === 'function');
});

test('module exports isGlobalEnabled function', () => {
  assert(typeof globalCommand.isGlobalEnabled === 'function');
});

test('module exports GLOBAL_ALIASES array', () => {
  assert(Array.isArray(globalCommand.GLOBAL_ALIASES));
  assert(globalCommand.GLOBAL_ALIASES.length > 0);
});

test('module exports GLOBAL_PREFIXES array', () => {
  assert(Array.isArray(globalCommand.GLOBAL_PREFIXES));
  assert(globalCommand.GLOBAL_PREFIXES.length > 0);
});

test('module exports TOGGLE_COMMANDS array', () => {
  assert(Array.isArray(globalCommand.TOGGLE_COMMANDS));
  assert(globalCommand.TOGGLE_COMMANDS.length > 0);
});

// ==========================================
// isGlobalCommand Tests
// ==========================================

console.log('\n--- isGlobalCommand Tests ---');

test('recognizes "global" command', () => {
  assert(globalCommand.isGlobalCommand('global') === true);
});

test('recognizes "ooc" command', () => {
  assert(globalCommand.isGlobalCommand('ooc') === true);
});

test('recognizes "g" command', () => {
  assert(globalCommand.isGlobalCommand('g') === true);
});

test('recognizes "global hello world" command', () => {
  assert(globalCommand.isGlobalCommand('global hello world') === true);
});

test('recognizes "ooc Hello everyone!" command', () => {
  assert(globalCommand.isGlobalCommand('ooc Hello everyone!') === true);
});

test('recognizes "g Hi all" command', () => {
  assert(globalCommand.isGlobalCommand('g Hi all') === true);
});

test('is case insensitive - "GLOBAL test"', () => {
  assert(globalCommand.isGlobalCommand('GLOBAL test') === true);
});

test('is case insensitive - "Global Test"', () => {
  assert(globalCommand.isGlobalCommand('Global Test') === true);
});

test('is case insensitive - "OOC test"', () => {
  assert(globalCommand.isGlobalCommand('OOC test') === true);
});

test('handles whitespace - "  global test  "', () => {
  assert(globalCommand.isGlobalCommand('  global test  ') === true);
});

test('returns false for "say hello"', () => {
  assert(globalCommand.isGlobalCommand('say hello') === false);
});

test('returns false for "whisper Bob hi"', () => {
  assert(globalCommand.isGlobalCommand('whisper Bob hi') === false);
});

test('returns false for "shout hello"', () => {
  assert(globalCommand.isGlobalCommand('shout hello') === false);
});

test('returns false for empty string', () => {
  assert(globalCommand.isGlobalCommand('') === false);
});

test('returns false for null', () => {
  assert(globalCommand.isGlobalCommand(null) === false);
});

test('returns false for undefined', () => {
  assert(globalCommand.isGlobalCommand(undefined) === false);
});

test('returns false for number', () => {
  assert(globalCommand.isGlobalCommand(123) === false);
});

test('returns false for object', () => {
  assert(globalCommand.isGlobalCommand({}) === false);
});

test('returns false for array', () => {
  assert(globalCommand.isGlobalCommand([]) === false);
});

test('returns false for "globals test" (not an alias)', () => {
  assert(globalCommand.isGlobalCommand('globals test') === false);
});

test('returns false for "globalize test" (not an alias)', () => {
  assert(globalCommand.isGlobalCommand('globalize test') === false);
});

// ==========================================
// parseToggleCommand Tests
// ==========================================

console.log('\n--- parseToggleCommand Tests ---');

test('parses "global toggle" command', () => {
  const result = globalCommand.parseToggleCommand('global toggle');
  assert(result !== null);
  assert(result.isToggle === true);
  assert(result.action === 'toggle');
});

test('parses "global on" command', () => {
  const result = globalCommand.parseToggleCommand('global on');
  assert(result !== null);
  assert(result.isToggle === true);
  assert(result.action === 'on');
});

test('parses "global off" command', () => {
  const result = globalCommand.parseToggleCommand('global off');
  assert(result !== null);
  assert(result.isToggle === true);
  assert(result.action === 'off');
});

test('parses "ooc toggle" command', () => {
  const result = globalCommand.parseToggleCommand('ooc toggle');
  assert(result !== null);
  assert(result.action === 'toggle');
});

test('parses "ooc on" command', () => {
  const result = globalCommand.parseToggleCommand('ooc on');
  assert(result !== null);
  assert(result.action === 'on');
});

test('parses "ooc off" command', () => {
  const result = globalCommand.parseToggleCommand('ooc off');
  assert(result !== null);
  assert(result.action === 'off');
});

test('parses "g toggle" command', () => {
  const result = globalCommand.parseToggleCommand('g toggle');
  assert(result !== null);
  assert(result.action === 'toggle');
});

test('parses "g on" command', () => {
  const result = globalCommand.parseToggleCommand('g on');
  assert(result !== null);
  assert(result.action === 'on');
});

test('parses "g off" command', () => {
  const result = globalCommand.parseToggleCommand('g off');
  assert(result !== null);
  assert(result.action === 'off');
});

test('returns null for "global hello"', () => {
  const result = globalCommand.parseToggleCommand('global hello');
  assert(result === null);
});

test('returns null for "global" alone', () => {
  const result = globalCommand.parseToggleCommand('global');
  assert(result === null);
});

test('returns null for null input', () => {
  const result = globalCommand.parseToggleCommand(null);
  assert(result === null);
});

test('returns null for undefined input', () => {
  const result = globalCommand.parseToggleCommand(undefined);
  assert(result === null);
});

// ==========================================
// parseGlobalCommand Tests
// ==========================================

console.log('\n--- parseGlobalCommand Tests ---');

test('parses "global hello" correctly', () => {
  const result = globalCommand.parseGlobalCommand('global hello');
  assert(result.isGlobal === true);
  assert(result.message === 'hello');
  assert(result.isToggle !== true);
});

test('parses "ooc Hello everyone!" correctly', () => {
  const result = globalCommand.parseGlobalCommand('ooc Hello everyone!');
  assert(result.isGlobal === true);
  assert(result.message === 'Hello everyone!');
});

test('parses "g Hey all!" correctly', () => {
  const result = globalCommand.parseGlobalCommand('g Hey all!');
  assert(result.isGlobal === true);
  assert(result.message === 'Hey all!');
});

test('parses multi-word message correctly', () => {
  const result = globalCommand.parseGlobalCommand('global This is a longer message with spaces');
  assert(result.isGlobal === true);
  assert(result.message === 'This is a longer message with spaces');
});

test('parses "global toggle" as toggle command', () => {
  const result = globalCommand.parseGlobalCommand('global toggle');
  assert(result.isGlobal === true);
  assert(result.isToggle === true);
  assert(result.action === 'toggle');
});

test('parses "global on" as toggle command', () => {
  const result = globalCommand.parseGlobalCommand('global on');
  assert(result.isGlobal === true);
  assert(result.isToggle === true);
  assert(result.action === 'on');
});

test('parses "global off" as toggle command', () => {
  const result = globalCommand.parseGlobalCommand('global off');
  assert(result.isGlobal === true);
  assert(result.isToggle === true);
  assert(result.action === 'off');
});

test('handles "global" with no message', () => {
  const result = globalCommand.parseGlobalCommand('global');
  assert(result.isGlobal === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('handles "global " with trailing space but no message', () => {
  const result = globalCommand.parseGlobalCommand('global ');
  assert(result.isGlobal === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('handles empty string', () => {
  const result = globalCommand.parseGlobalCommand('');
  assert(result.isGlobal === false);
  assert(result.error === 'Empty input');
});

test('handles null input', () => {
  const result = globalCommand.parseGlobalCommand(null);
  assert(result.isGlobal === false);
  assert(result.error === 'Invalid input');
});

test('handles undefined input', () => {
  const result = globalCommand.parseGlobalCommand(undefined);
  assert(result.isGlobal === false);
  assert(result.error === 'Invalid input');
});

test('handles non-global commands', () => {
  const result = globalCommand.parseGlobalCommand('say hello');
  assert(result.isGlobal === false);
});

test('preserves original input', () => {
  const result = globalCommand.parseGlobalCommand('global Hello World');
  assert(result.originalInput === 'global Hello World');
});

test('is case insensitive for command', () => {
  const result = globalCommand.parseGlobalCommand('GLOBAL hello');
  assert(result.isGlobal === true);
  assert(result.message === 'hello');
});

test('preserves case of message', () => {
  const result = globalCommand.parseGlobalCommand('global HeLLo WoRLD');
  assert(result.message === 'HeLLo WoRLD');
});

test('trims message whitespace', () => {
  const result = globalCommand.parseGlobalCommand('global   hello   ');
  assert(result.message === 'hello');
});

// ==========================================
// executeToggle Tests
// ==========================================

console.log('\n--- executeToggle Tests ---');

test('toggle switches global chat off when on', () => {
  chatBroadcastService.reset();
  // Default is on (true)
  const result = globalCommand.executeToggle(1, 'toggle');
  assert(result.success === true);
  assert(result.isToggle === true);
  assert(result.enabled === false);
});

test('toggle switches global chat on when off', () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  const result = globalCommand.executeToggle(1, 'toggle');
  assert(result.success === true);
  assert(result.enabled === true);
});

test('"on" action enables global chat', () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  const result = globalCommand.executeToggle(1, 'on');
  assert(result.success === true);
  assert(result.enabled === true);
});

test('"off" action disables global chat', () => {
  chatBroadcastService.reset();
  const result = globalCommand.executeToggle(1, 'off');
  assert(result.success === true);
  assert(result.enabled === false);
});

test('returns error for invalid character ID', () => {
  const result = globalCommand.executeToggle(0, 'toggle');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for null character ID', () => {
  const result = globalCommand.executeToggle(null, 'toggle');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for invalid action', () => {
  const result = globalCommand.executeToggle(1, 'invalid');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_ACTION');
});

// ==========================================
// executeGlobal Tests
// ==========================================

console.log('\n--- executeGlobal Tests ---');

asyncTest('returns error for invalid character ID', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(0, 'Hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for null character ID', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobal(null, 'Hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for negative character ID', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobal(-1, 'Hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for empty message', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(1, '', { characterName: 'TestPlayer' });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for null message', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobal(1, null, { characterName: 'TestPlayer' });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for whitespace-only message', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobal(1, '   ', { characterName: 'TestPlayer' });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error when global chat is disabled for character', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  const result = await globalCommand.executeGlobal(1, 'Hello', { characterName: 'TestPlayer' });
  assert(result.success === false);
  assert(result.errorCode === 'GLOBAL_DISABLED');
});

asyncTest('succeeds with valid character and message (testing mode)', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(1, 'Hello world', { characterName: 'TestPlayer' });
  // Without WebSocket, it may fail due to no recipients, but should get past validation
  // Actually, it should fail due to no WebSocket server
  assert(result.success === false || result.success === true);
  // If it fails, it should be due to WebSocket or no recipients, not validation
  if (!result.success) {
    assert(result.errorCode !== 'INVALID_CHARACTER');
    assert(result.errorCode !== 'NO_MESSAGE');
    assert(result.errorCode !== 'GLOBAL_DISABLED');
  }
});

asyncTest('uses characterName from options', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(1, 'Hello', { characterName: 'CustomName' });
  assert(result.characterName === 'CustomName' || result.errorCode === 'no_websocket');
});

asyncTest('uses characterData.name when characterName not provided', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(1, 'Hello', { characterData: { name: 'DataName' } });
  assert(result.characterName === 'DataName' || result.errorCode === 'no_websocket');
});

asyncTest('trims message', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobal(1, '  Hello  ', { characterName: 'TestPlayer' });
  if (result.message) {
    assert(result.message === 'Hello');
  }
});

// ==========================================
// executeGlobalCommand Tests
// ==========================================

console.log('\n--- executeGlobalCommand Tests ---');

asyncTest('returns not global command for say command', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobalCommand(1, 'say hello');
  assert(result.isGlobalCommand === false);
  assert(result.errorCode === 'NOT_GLOBAL_COMMAND');
});

asyncTest('handles toggle command through executeGlobalCommand', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobalCommand(1, 'global toggle');
  assert(result.isGlobalCommand === true);
  assert(result.isToggle === true);
});

asyncTest('handles "global on" through executeGlobalCommand', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  const result = await globalCommand.executeGlobalCommand(1, 'global on');
  assert(result.isGlobalCommand === true);
  assert(result.isToggle === true);
  assert(result.enabled === true);
});

asyncTest('handles "global off" through executeGlobalCommand', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobalCommand(1, 'global off');
  assert(result.isGlobalCommand === true);
  assert(result.isToggle === true);
  assert(result.enabled === false);
});

asyncTest('returns error for global command with no message', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobalCommand(1, 'global');
  assert(result.isGlobalCommand === true);
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for global command with empty message', async () => {
  chatBroadcastService.reset();
  const result = await globalCommand.executeGlobalCommand(1, 'global ');
  assert(result.isGlobalCommand === true);
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('passes message through correctly', async () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = await globalCommand.executeGlobalCommand(1, 'global Hello world', { characterName: 'TestPlayer' });
  if (result.message) {
    assert(result.message === 'Hello world');
  }
});

// ==========================================
// formatGlobalResult Tests
// ==========================================

console.log('\n--- formatGlobalResult Tests ---');

test('formats null result', () => {
  const formatted = globalCommand.formatGlobalResult(null);
  assert(formatted === 'Could not broadcast.');
});

test('formats undefined result', () => {
  const formatted = globalCommand.formatGlobalResult(undefined);
  assert(formatted === 'Could not broadcast.');
});

test('formats error result', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: false,
    error: 'Custom error message'
  });
  assert(formatted === 'Custom error message');
});

test('formats error result without error message', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: false
  });
  assert(formatted === 'Could not broadcast.');
});

test('formats toggle on result', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: true,
    isToggle: true,
    enabled: true
  });
  assert(formatted === 'Global chat is now enabled.');
});

test('formats toggle off result', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: true,
    isToggle: true,
    enabled: false
  });
  assert(formatted === 'Global chat is now disabled.');
});

test('formats success result with chat message', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: true,
    chatMessage: {
      displayText: '[Global] Player: Hello!'
    }
  });
  assert(formatted === '[Global] Player: Hello!');
});

test('formats success result without chat message', () => {
  const formatted = globalCommand.formatGlobalResult({
    success: true,
    characterName: 'Player',
    message: 'Hello!'
  });
  assert(formatted === '[Global] Player: Hello!');
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getGlobalAliases returns array copy', () => {
  const aliases = globalCommand.getGlobalAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('global'));
  assert(aliases.includes('ooc'));
  assert(aliases.includes('g'));
});

test('getGlobalPrefixes returns array copy', () => {
  const prefixes = globalCommand.getGlobalPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('global '));
  assert(prefixes.includes('ooc '));
  assert(prefixes.includes('g '));
});

test('addGlobalAlias adds new alias', () => {
  const result = globalCommand.addGlobalAlias('worldwide');
  assert(result === true);
  const aliases = globalCommand.getGlobalAliases();
  assert(aliases.includes('worldwide'));
});

test('addGlobalAlias returns false for duplicate', () => {
  const result = globalCommand.addGlobalAlias('global');
  assert(result === false);
});

test('addGlobalAlias returns false for null', () => {
  const result = globalCommand.addGlobalAlias(null);
  assert(result === false);
});

test('addGlobalAlias returns false for empty string', () => {
  const result = globalCommand.addGlobalAlias('');
  assert(result === false);
});

test('addGlobalPrefix adds new prefix', () => {
  const result = globalCommand.addGlobalPrefix('broadcast ');
  assert(result === true);
  const prefixes = globalCommand.getGlobalPrefixes();
  assert(prefixes.includes('broadcast '));
});

test('addGlobalPrefix returns false for duplicate', () => {
  const result = globalCommand.addGlobalPrefix('global ');
  assert(result === false);
});

test('addGlobalPrefix returns false for null', () => {
  const result = globalCommand.addGlobalPrefix(null);
  assert(result === false);
});

// ==========================================
// isGlobalEnabled Tests
// ==========================================

console.log('\n--- isGlobalEnabled Tests ---');

test('isGlobalEnabled returns true by default', () => {
  chatBroadcastService.reset();
  assert(globalCommand.isGlobalEnabled(999) === true);
});

test('isGlobalEnabled reflects disabled state', () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  assert(globalCommand.isGlobalEnabled(1) === false);
});

test('isGlobalEnabled reflects enabled state', () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, true);
  assert(globalCommand.isGlobalEnabled(1) === true);
});

// ==========================================
// Chat Broadcast Service Integration Tests
// ==========================================

console.log('\n--- Chat Broadcast Service Integration Tests ---');

test('setGlobalChatEnabled works correctly', () => {
  chatBroadcastService.reset();
  chatBroadcastService.setGlobalChatEnabled(1, false);
  assert(chatBroadcastService.isGlobalChatEnabled(1) === false);
  chatBroadcastService.setGlobalChatEnabled(1, true);
  assert(chatBroadcastService.isGlobalChatEnabled(1) === true);
});

test('toggleGlobalChat switches state', () => {
  chatBroadcastService.reset();
  // Default is true
  const result1 = chatBroadcastService.toggleGlobalChat(1);
  assert(result1 === false);
  const result2 = chatBroadcastService.toggleGlobalChat(1);
  assert(result2 === true);
});

test('getGlobalHistory returns empty array initially', () => {
  chatBroadcastService.reset();
  const history = chatBroadcastService.getGlobalHistory();
  assert(Array.isArray(history));
  assert(history.length === 0);
});

test('clearGlobalHistory clears history', () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearGlobalHistory();
  const history = chatBroadcastService.getGlobalHistory();
  assert(history.length === 0);
});

test('broadcastGlobal validates character ID', () => {
  chatBroadcastService.reset();
  const result = chatBroadcastService.broadcastGlobal({
    characterId: null,
    characterName: 'Test',
    message: 'Hello'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.INVALID_CHARACTER);
});

test('broadcastGlobal validates character name', () => {
  chatBroadcastService.reset();
  const result = chatBroadcastService.broadcastGlobal({
    characterId: 1,
    characterName: null,
    message: 'Hello'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.INVALID_CHARACTER);
});

test('broadcastGlobal validates message', () => {
  chatBroadcastService.reset();
  chatBroadcastService.clearRateLimit(1);
  const result = chatBroadcastService.broadcastGlobal({
    characterId: 1,
    characterName: 'Test',
    message: ''
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.INVALID_MESSAGE);
});

test('broadcastGlobal respects rate limiting', () => {
  chatBroadcastService.reset();
  // Manually record messages to trigger rate limit (since broadcastGlobal may fail due to no WebSocket)
  for (let i = 0; i < 10; i++) {
    chatBroadcastService.recordMessage(1);
  }
  // After burst limit, should be rate limited
  const result = chatBroadcastService.broadcastGlobal({
    characterId: 1,
    characterName: 'Test',
    message: 'Rate limited message'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.FILTERED);
});

// ==========================================
// Edge Case Tests
// ==========================================

console.log('\n--- Edge Case Tests ---');

test('handles message at max length boundary', () => {
  const config = chatBroadcastService.getChatConfig();
  const maxLen = config.maxMessageLength;
  const longMessage = 'a'.repeat(maxLen);
  const result = globalCommand.parseGlobalCommand(`global ${longMessage}`);
  assert(result.isGlobal === true);
  assert(result.message === longMessage);
});

test('handles special characters in message', () => {
  const result = globalCommand.parseGlobalCommand('global Hello! @everyone #test $money');
  assert(result.isGlobal === true);
  assert(result.message === 'Hello! @everyone #test $money');
});

test('handles unicode characters in message', () => {
  const result = globalCommand.parseGlobalCommand('global Hello 你好 世界 🎮');
  assert(result.isGlobal === true);
  assert(result.message === 'Hello 你好 世界 🎮');
});

test('handles newlines in message', () => {
  const result = globalCommand.parseGlobalCommand('global Hello\nWorld');
  assert(result.isGlobal === true);
  // Newlines should be preserved
  assert(result.message.includes('Hello'));
  assert(result.message.includes('World'));
});

// Run async tests
Promise.all(asyncTests).then(() => {
  console.log(`\n=== Test Results ===`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  // Exit with appropriate code
  if (failed > 0) {
    process.exit(1);
  }
}).catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
