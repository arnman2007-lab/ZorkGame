/**
 * Tests for Say Command
 */

const sayCommand = require('../server/commands/sayCommand');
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

console.log('\n=== Say Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isSayCommand function', () => {
  assert(typeof sayCommand.isSayCommand === 'function');
});

test('module exports parseSayCommand function', () => {
  assert(typeof sayCommand.parseSayCommand === 'function');
});

test('module exports executeSay function', () => {
  assert(typeof sayCommand.executeSay === 'function');
});

test('module exports executeSayCommand function', () => {
  assert(typeof sayCommand.executeSayCommand === 'function');
});

test('module exports formatSayResult function', () => {
  assert(typeof sayCommand.formatSayResult === 'function');
});

test('module exports getSayAliases function', () => {
  assert(typeof sayCommand.getSayAliases === 'function');
});

test('module exports getSayPrefixes function', () => {
  assert(typeof sayCommand.getSayPrefixes === 'function');
});

test('module exports addSayAlias function', () => {
  assert(typeof sayCommand.addSayAlias === 'function');
});

test('module exports addSayPrefix function', () => {
  assert(typeof sayCommand.addSayPrefix === 'function');
});

test('module exports SAY_ALIASES array', () => {
  assert(Array.isArray(sayCommand.SAY_ALIASES));
  assert(sayCommand.SAY_ALIASES.length > 0);
});

test('module exports SAY_PREFIXES array', () => {
  assert(Array.isArray(sayCommand.SAY_PREFIXES));
  assert(sayCommand.SAY_PREFIXES.length > 0);
});

// ==========================================
// isSayCommand Tests
// ==========================================

console.log('\n--- isSayCommand Tests ---');

test('recognizes "say" command', () => {
  assert(sayCommand.isSayCommand('say') === true);
});

test('recognizes "speak" command', () => {
  assert(sayCommand.isSayCommand('speak') === true);
});

test('recognizes "talk" command', () => {
  assert(sayCommand.isSayCommand('talk') === true);
});

test('recognizes "say hello" command', () => {
  assert(sayCommand.isSayCommand('say hello') === true);
});

test('recognizes "speak greetings" command', () => {
  assert(sayCommand.isSayCommand('speak greetings') === true);
});

test('recognizes "talk everyone" command', () => {
  assert(sayCommand.isSayCommand('talk everyone') === true);
});

test('recognizes single quote shortcut', () => {
  assert(sayCommand.isSayCommand('\'hello') === true);
});

test('recognizes single quote with space', () => {
  assert(sayCommand.isSayCommand('\' hello') === true);
});

test('is case insensitive', () => {
  assert(sayCommand.isSayCommand('SAY hello') === true);
  assert(sayCommand.isSayCommand('Say Hello') === true);
  assert(sayCommand.isSayCommand('SPEAK hello') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(sayCommand.isSayCommand('  say hello  ') === true);
  assert(sayCommand.isSayCommand(' speak hi ') === true);
});

test('rejects null input', () => {
  assert(sayCommand.isSayCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(sayCommand.isSayCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(sayCommand.isSayCommand('') === false);
});

test('rejects whitespace-only string', () => {
  assert(sayCommand.isSayCommand('   ') === false);
});

test('rejects non-string input', () => {
  assert(sayCommand.isSayCommand(123) === false);
  assert(sayCommand.isSayCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(sayCommand.isSayCommand('look') === false);
  assert(sayCommand.isSayCommand('inventory') === false);
  assert(sayCommand.isSayCommand('attack') === false);
  assert(sayCommand.isSayCommand('help') === false);
});

test('rejects words containing say', () => {
  assert(sayCommand.isSayCommand('saying') === false);
  assert(sayCommand.isSayCommand('assay') === false);
});

// ==========================================
// parseSayCommand Tests
// ==========================================

console.log('\n--- parseSayCommand Tests ---');

test('parses "say hello" correctly', () => {
  const result = sayCommand.parseSayCommand('say hello');
  assert(result.isSay === true);
  assert(result.message === 'hello');
});

test('parses "speak greetings" correctly', () => {
  const result = sayCommand.parseSayCommand('speak greetings');
  assert(result.isSay === true);
  assert(result.message === 'greetings');
});

test('parses "talk to everyone" correctly', () => {
  const result = sayCommand.parseSayCommand('talk to everyone');
  assert(result.isSay === true);
  assert(result.message === 'to everyone');
});

test('parses single quote shortcut correctly', () => {
  const result = sayCommand.parseSayCommand('\'hello world');
  assert(result.isSay === true);
  assert(result.message === 'hello world');
});

test('parses single quote with space correctly', () => {
  const result = sayCommand.parseSayCommand('\' hello world');
  assert(result.isSay === true);
  assert(result.message === 'hello world');
});

test('parses multi-word message correctly', () => {
  const result = sayCommand.parseSayCommand('say Hello everyone, how are you?');
  assert(result.isSay === true);
  assert(result.message === 'Hello everyone, how are you?');
});

test('preserves message case', () => {
  const result = sayCommand.parseSayCommand('say HELLO World');
  assert(result.isSay === true);
  assert(result.message === 'HELLO World');
});

test('returns error for "say" without message', () => {
  const result = sayCommand.parseSayCommand('say');
  assert(result.isSay === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for "say " with only whitespace', () => {
  const result = sayCommand.parseSayCommand('say   ');
  assert(result.isSay === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for null input', () => {
  const result = sayCommand.parseSayCommand(null);
  assert(result.isSay === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = sayCommand.parseSayCommand(undefined);
  assert(result.isSay === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = sayCommand.parseSayCommand('');
  assert(result.isSay === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = sayCommand.parseSayCommand('   ');
  assert(result.isSay === false);
  assert(result.error === 'Empty input');
});

test('returns false for non-say command', () => {
  const result = sayCommand.parseSayCommand('look');
  assert(result.isSay === false);
  assert(result.originalInput === 'look');
});

test('returns error for non-string input', () => {
  const result = sayCommand.parseSayCommand(42);
  assert(result.isSay === false);
  assert(result.error === 'Invalid input');
});

// ==========================================
// executeSay Tests
// ==========================================

console.log('\n--- executeSay Tests ---');

// Reset chat service state before tests
chatBroadcastService.reset();

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await sayCommand.executeSay(null, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await sayCommand.executeSay(0, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await sayCommand.executeSay(-1, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await sayCommand.executeSay('abc', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for empty message', async () => {
  const result = await sayCommand.executeSay(1, '', {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for null message', async () => {
  const result = await sayCommand.executeSay(1, null, {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for whitespace-only message', async () => {
  const result = await sayCommand.executeSay(1, '   ', {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('executes say with provided character name and location', async () => {
  chatBroadcastService.clearRateLimit(1);
  const result = await sayCommand.executeSay(1, 'Hello world', {
    characterName: 'TestHero',
    locationId: 100
  });
  assert(result.success === true);
  assert(result.characterId === 1);
  assert(result.characterName === 'TestHero');
  assert(result.locationId === 100);
  assert(result.message === 'Hello world');
});

asyncTest('executes say with characterData option', async () => {
  chatBroadcastService.clearRateLimit(2);
  const result = await sayCommand.executeSay(2, 'Greetings', {
    characterData: { id: 2, name: 'DataHero' },
    locationId: 101
  });
  assert(result.success === true);
  assert(result.characterId === 2);
  assert(result.characterName === 'DataHero');
  assert(result.message === 'Greetings');
});

asyncTest('trims message whitespace', async () => {
  chatBroadcastService.clearRateLimit(3);
  const result = await sayCommand.executeSay(3, '  Hello with spaces  ', {
    characterName: 'SpaceTester',
    locationId: 102
  });
  assert(result.success === true);
  assert(result.message === 'Hello with spaces');
});

asyncTest('returns chat message object', async () => {
  chatBroadcastService.clearRateLimit(4);
  const result = await sayCommand.executeSay(4, 'Test message', {
    characterName: 'MessageTester',
    locationId: 103
  });
  assert(result.success === true);
  assert(result.chatMessage !== undefined);
  assert(result.chatMessage.messageType === 'say');
  assert(result.chatMessage.displayText.includes('MessageTester'));
  assert(result.chatMessage.displayText.includes('Test message'));
});

asyncTest('handles long messages (within limit)', async () => {
  chatBroadcastService.clearRateLimit(5);
  const longMessage = 'A'.repeat(400);
  const result = await sayCommand.executeSay(5, longMessage, {
    characterName: 'LongTalker',
    locationId: 104
  });
  assert(result.success === true);
  assert(result.message === longMessage);
});

asyncTest('handles messages with special characters', async () => {
  chatBroadcastService.clearRateLimit(6);
  const result = await sayCommand.executeSay(6, 'Hello! How are you? :)', {
    characterName: 'SpecialChar',
    locationId: 105
  });
  assert(result.success === true);
  assert(result.message === 'Hello! How are you? :)');
});

// ==========================================
// executeSayCommand Tests
// ==========================================

console.log('\n--- executeSayCommand Tests ---');

asyncTest('returns not say command for unrecognized input', async () => {
  const result = await sayCommand.executeSayCommand(1, 'look');
  assert(result.success === false);
  assert(result.isSayCommand === false);
  assert(result.errorCode === 'NOT_SAY_COMMAND');
});

asyncTest('returns error for say without message', async () => {
  const result = await sayCommand.executeSayCommand(1, 'say');
  assert(result.success === false);
  assert(result.isSayCommand === true);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('executes say command for valid input', async () => {
  chatBroadcastService.clearRateLimit(7);
  const result = await sayCommand.executeSayCommand(7, 'say Hello everyone', {
    characterName: 'CommandHero',
    locationId: 106
  });
  assert(result.success === true);
  assert(result.isSayCommand === true);
  assert(result.message === 'Hello everyone');
});

asyncTest('executes with speak alias', async () => {
  chatBroadcastService.clearRateLimit(8);
  const result = await sayCommand.executeSayCommand(8, 'speak Greetings', {
    characterName: 'SpeakHero',
    locationId: 107
  });
  assert(result.success === true);
  assert(result.isSayCommand === true);
  assert(result.message === 'Greetings');
});

asyncTest('executes with quote shortcut', async () => {
  chatBroadcastService.clearRateLimit(9);
  const result = await sayCommand.executeSayCommand(9, '\'Quick message', {
    characterName: 'QuoteHero',
    locationId: 108
  });
  assert(result.success === true);
  assert(result.isSayCommand === true);
  assert(result.message === 'Quick message');
});

asyncTest('passes through invalid character error', async () => {
  const result = await sayCommand.executeSayCommand(0, 'say hello');
  assert(result.success === false);
  assert(result.isSayCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatSayResult Tests
// ==========================================

console.log('\n--- formatSayResult Tests ---');

test('formats successful result with chat message', () => {
  const result = sayCommand.formatSayResult({
    success: true,
    message: 'Hello world',
    characterName: 'TestHero',
    chatMessage: {
      displayText: 'TestHero says, "Hello world"'
    }
  });
  assert(result === 'TestHero says, "Hello world"');
});

test('formats successful result without chat message (fallback)', () => {
  const result = sayCommand.formatSayResult({
    success: true,
    message: 'Hello world',
    characterName: 'TestHero'
  });
  assert(result === 'You say, "Hello world"');
});

test('formats error result', () => {
  const result = sayCommand.formatSayResult({
    success: false,
    error: 'Character not found'
  });
  assert(result === 'Character not found');
});

test('formats null result', () => {
  const result = sayCommand.formatSayResult(null);
  assert(result === 'Could not speak.');
});

test('formats undefined result', () => {
  const result = sayCommand.formatSayResult(undefined);
  assert(result === 'Could not speak.');
});

test('formats result with no error message', () => {
  const result = sayCommand.formatSayResult({ success: false });
  assert(result === 'Could not speak.');
});

// ==========================================
// getSayAliases Tests
// ==========================================

console.log('\n--- getSayAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = sayCommand.getSayAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = sayCommand.getSayAliases();
  aliases.push('fake');
  const aliases2 = sayCommand.getSayAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = sayCommand.getSayAliases();
  assert(aliases.includes('say'));
  assert(aliases.includes('speak'));
  assert(aliases.includes('talk'));
  assert(aliases.includes('\''));
});

// ==========================================
// getSayPrefixes Tests
// ==========================================

console.log('\n--- getSayPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = sayCommand.getSayPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const prefixes = sayCommand.getSayPrefixes();
  prefixes.push('fake ');
  const prefixes2 = sayCommand.getSayPrefixes();
  assert(!prefixes2.includes('fake '));
});

test('includes expected prefixes', () => {
  const prefixes = sayCommand.getSayPrefixes();
  assert(prefixes.includes('say '));
  assert(prefixes.includes('speak '));
  assert(prefixes.includes('talk '));
});

// ==========================================
// addSayAlias Tests
// ==========================================

console.log('\n--- addSayAlias Tests ---');

test('adds new alias successfully', () => {
  const result = sayCommand.addSayAlias('utter');
  assert(result === true);
  assert(sayCommand.isSayCommand('utter') === true);
});

test('rejects duplicate alias', () => {
  const result = sayCommand.addSayAlias('say');
  assert(result === false);
});

test('rejects null alias', () => {
  const result = sayCommand.addSayAlias(null);
  assert(result === false);
});

test('rejects undefined alias', () => {
  const result = sayCommand.addSayAlias(undefined);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = sayCommand.addSayAlias(123);
  assert(result === false);
});

// ==========================================
// addSayPrefix Tests
// ==========================================

console.log('\n--- addSayPrefix Tests ---');

test('adds new prefix successfully', () => {
  const result = sayCommand.addSayPrefix('utter ');
  assert(result === true);
  assert(sayCommand.isSayCommand('utter hello') === true);
});

test('rejects duplicate prefix', () => {
  const result = sayCommand.addSayPrefix('say ');
  assert(result === false);
});

test('rejects null prefix', () => {
  const result = sayCommand.addSayPrefix(null);
  assert(result === false);
});

test('rejects undefined prefix', () => {
  const result = sayCommand.addSayPrefix(undefined);
  assert(result === false);
});

test('rejects non-string prefix', () => {
  const result = sayCommand.addSayPrefix(123);
  assert(result === false);
});

// ==========================================
// Integration Tests
// ==========================================

console.log('\n--- Integration Tests ---');

asyncTest('full say flow works correctly', async () => {
  chatBroadcastService.clearRateLimit(10);

  // Parse the command
  const parsed = sayCommand.parseSayCommand('say Testing the full flow');
  assert(parsed.isSay === true);
  assert(parsed.message === 'Testing the full flow');

  // Execute the say
  const result = await sayCommand.executeSay(10, parsed.message, {
    characterName: 'FlowTester',
    locationId: 110
  });
  assert(result.success === true);

  // Format the result
  const formatted = sayCommand.formatSayResult(result);
  assert(formatted.includes('FlowTester'));
  assert(formatted.includes('Testing the full flow'));
});

asyncTest('full executeSayCommand flow works correctly', async () => {
  chatBroadcastService.clearRateLimit(11);

  const result = await sayCommand.executeSayCommand(11, 'say Complete command flow', {
    characterName: 'CommandFlowTester',
    locationId: 111
  });

  assert(result.success === true);
  assert(result.isSayCommand === true);
  assert(result.message === 'Complete command flow');

  const formatted = sayCommand.formatSayResult(result);
  assert(formatted.includes('CommandFlowTester'));
  assert(formatted.includes('Complete command flow'));
});

// ==========================================
// Rate Limiting Tests
// ==========================================

console.log('\n--- Rate Limiting Tests ---');

asyncTest('respects rate limiting', async () => {
  const charId = 12;
  chatBroadcastService.clearRateLimit(charId);

  // Send messages up to burst limit
  for (let i = 0; i < 5; i++) {
    const result = await sayCommand.executeSay(charId, `Message ${i}`, {
      characterName: 'RateTester',
      locationId: 112
    });
    assert(result.success === true, `Message ${i} should succeed`);
  }

  // Next message should be rate limited
  const limitedResult = await sayCommand.executeSay(charId, 'Rate limited message', {
    characterName: 'RateTester',
    locationId: 112
  });
  assert(limitedResult.success === false);
  assert(limitedResult.errorCode === 'filtered');

  // Clean up
  chatBroadcastService.clearRateLimit(charId);
});

// ==========================================
// Run all async tests and report results
// ==========================================

Promise.all(asyncTests)
  .then(() => {
    console.log('\n=================================');
    console.log(`Tests: ${passed} passed, ${failed} failed`);
    console.log('=================================\n');
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test suite error:', error);
    process.exit(1);
  });
