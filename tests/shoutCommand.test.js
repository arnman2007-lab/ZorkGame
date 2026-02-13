/**
 * Tests for Shout Command
 */

const shoutCommand = require('../server/commands/shoutCommand');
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

console.log('\n=== Shout Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isShoutCommand function', () => {
  assert(typeof shoutCommand.isShoutCommand === 'function');
});

test('module exports parseShoutCommand function', () => {
  assert(typeof shoutCommand.parseShoutCommand === 'function');
});

test('module exports executeShout function', () => {
  assert(typeof shoutCommand.executeShout === 'function');
});

test('module exports executeShoutCommand function', () => {
  assert(typeof shoutCommand.executeShoutCommand === 'function');
});

test('module exports formatShoutResult function', () => {
  assert(typeof shoutCommand.formatShoutResult === 'function');
});

test('module exports getShoutAliases function', () => {
  assert(typeof shoutCommand.getShoutAliases === 'function');
});

test('module exports getShoutPrefixes function', () => {
  assert(typeof shoutCommand.getShoutPrefixes === 'function');
});

test('module exports addShoutAlias function', () => {
  assert(typeof shoutCommand.addShoutAlias === 'function');
});

test('module exports addShoutPrefix function', () => {
  assert(typeof shoutCommand.addShoutPrefix === 'function');
});

test('module exports SHOUT_ALIASES array', () => {
  assert(Array.isArray(shoutCommand.SHOUT_ALIASES));
  assert(shoutCommand.SHOUT_ALIASES.length > 0);
});

test('module exports SHOUT_PREFIXES array', () => {
  assert(Array.isArray(shoutCommand.SHOUT_PREFIXES));
  assert(shoutCommand.SHOUT_PREFIXES.length > 0);
});

// ==========================================
// isShoutCommand Tests
// ==========================================

console.log('\n--- isShoutCommand Tests ---');

test('recognizes "shout" command', () => {
  assert(shoutCommand.isShoutCommand('shout') === true);
});

test('recognizes "yell" command', () => {
  assert(shoutCommand.isShoutCommand('yell') === true);
});

test('recognizes "holler" command', () => {
  assert(shoutCommand.isShoutCommand('holler') === true);
});

test('recognizes "shout hello" command', () => {
  assert(shoutCommand.isShoutCommand('shout hello') === true);
});

test('recognizes "yell greetings" command', () => {
  assert(shoutCommand.isShoutCommand('yell greetings') === true);
});

test('recognizes "holler everyone" command', () => {
  assert(shoutCommand.isShoutCommand('holler everyone') === true);
});

test('is case insensitive', () => {
  assert(shoutCommand.isShoutCommand('SHOUT hello') === true);
  assert(shoutCommand.isShoutCommand('Shout Hello') === true);
  assert(shoutCommand.isShoutCommand('YELL hello') === true);
  assert(shoutCommand.isShoutCommand('HOLLER hello') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(shoutCommand.isShoutCommand('  shout hello  ') === true);
  assert(shoutCommand.isShoutCommand(' yell hi ') === true);
});

test('rejects null input', () => {
  assert(shoutCommand.isShoutCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(shoutCommand.isShoutCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(shoutCommand.isShoutCommand('') === false);
});

test('rejects whitespace-only string', () => {
  assert(shoutCommand.isShoutCommand('   ') === false);
});

test('rejects non-string input', () => {
  assert(shoutCommand.isShoutCommand(123) === false);
  assert(shoutCommand.isShoutCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(shoutCommand.isShoutCommand('look') === false);
  assert(shoutCommand.isShoutCommand('inventory') === false);
  assert(shoutCommand.isShoutCommand('attack') === false);
  assert(shoutCommand.isShoutCommand('help') === false);
  assert(shoutCommand.isShoutCommand('say') === false);
});

test('rejects words containing shout', () => {
  assert(shoutCommand.isShoutCommand('shouting') === false);
  assert(shoutCommand.isShoutCommand('aboutshout') === false);
});

// ==========================================
// parseShoutCommand Tests
// ==========================================

console.log('\n--- parseShoutCommand Tests ---');

test('parses "shout hello" correctly', () => {
  const result = shoutCommand.parseShoutCommand('shout hello');
  assert(result.isShout === true);
  assert(result.message === 'hello');
});

test('parses "yell greetings" correctly', () => {
  const result = shoutCommand.parseShoutCommand('yell greetings');
  assert(result.isShout === true);
  assert(result.message === 'greetings');
});

test('parses "holler to everyone" correctly', () => {
  const result = shoutCommand.parseShoutCommand('holler to everyone');
  assert(result.isShout === true);
  assert(result.message === 'to everyone');
});

test('parses multi-word message correctly', () => {
  const result = shoutCommand.parseShoutCommand('shout Hello everyone, help!');
  assert(result.isShout === true);
  assert(result.message === 'Hello everyone, help!');
});

test('preserves message case', () => {
  const result = shoutCommand.parseShoutCommand('shout HELP ME NOW');
  assert(result.isShout === true);
  assert(result.message === 'HELP ME NOW');
});

test('returns error for "shout" without message', () => {
  const result = shoutCommand.parseShoutCommand('shout');
  assert(result.isShout === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for "shout " with only whitespace', () => {
  const result = shoutCommand.parseShoutCommand('shout   ');
  assert(result.isShout === true);
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for null input', () => {
  const result = shoutCommand.parseShoutCommand(null);
  assert(result.isShout === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = shoutCommand.parseShoutCommand(undefined);
  assert(result.isShout === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = shoutCommand.parseShoutCommand('');
  assert(result.isShout === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = shoutCommand.parseShoutCommand('   ');
  assert(result.isShout === false);
  assert(result.error === 'Empty input');
});

test('returns false for non-shout command', () => {
  const result = shoutCommand.parseShoutCommand('look');
  assert(result.isShout === false);
  assert(result.originalInput === 'look');
});

test('returns error for non-string input', () => {
  const result = shoutCommand.parseShoutCommand(42);
  assert(result.isShout === false);
  assert(result.error === 'Invalid input');
});

// ==========================================
// executeShout Tests
// ==========================================

console.log('\n--- executeShout Tests ---');

// Reset chat service state before tests
chatBroadcastService.reset();

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await shoutCommand.executeShout(null, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await shoutCommand.executeShout(0, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await shoutCommand.executeShout(-1, 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await shoutCommand.executeShout('abc', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for empty message', async () => {
  const result = await shoutCommand.executeShout(1, '', {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for null message', async () => {
  const result = await shoutCommand.executeShout(1, null, {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for whitespace-only message', async () => {
  const result = await shoutCommand.executeShout(1, '   ', {
    characterName: 'TestHero',
    locationId: 1
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('executes shout with provided character name and location', async () => {
  chatBroadcastService.clearRateLimit(1);
  const result = await shoutCommand.executeShout(1, 'Hello world', {
    characterName: 'TestHero',
    locationId: 100
  });
  assert(result.success === true);
  assert(result.characterId === 1);
  assert(result.characterName === 'TestHero');
  assert(result.locationId === 100);
  assert(result.message === 'Hello world');
});

asyncTest('executes shout with characterData option', async () => {
  chatBroadcastService.clearRateLimit(2);
  const result = await shoutCommand.executeShout(2, 'Danger ahead!', {
    characterData: { id: 2, name: 'DataHero' },
    locationId: 101
  });
  assert(result.success === true);
  assert(result.characterId === 2);
  assert(result.characterName === 'DataHero');
  assert(result.message === 'Danger ahead!');
});

asyncTest('trims message whitespace', async () => {
  chatBroadcastService.clearRateLimit(3);
  const result = await shoutCommand.executeShout(3, '  Help me!  ', {
    characterName: 'SpaceTester',
    locationId: 102
  });
  assert(result.success === true);
  assert(result.message === 'Help me!');
});

asyncTest('returns chat message object with shout type', async () => {
  chatBroadcastService.clearRateLimit(4);
  const result = await shoutCommand.executeShout(4, 'Test shout', {
    characterName: 'MessageTester',
    locationId: 103
  });
  assert(result.success === true);
  assert(result.chatMessage !== undefined);
  assert(result.chatMessage.messageType === 'shout');
  assert(result.chatMessage.displayText.includes('MessageTester'));
  assert(result.chatMessage.displayText.includes('Test shout'));
});

asyncTest('returns roomsBroadcast array', async () => {
  chatBroadcastService.clearRateLimit(5);
  const result = await shoutCommand.executeShout(5, 'Broadcast test', {
    characterName: 'BroadcastTester',
    locationId: 104
  });
  assert(result.success === true);
  assert(Array.isArray(result.roomsBroadcast));
  assert(result.roomsBroadcast.length >= 1); // At least the source room
  assert(result.roomsBroadcast[0].isSource === true);
});

asyncTest('handles long messages (within limit)', async () => {
  chatBroadcastService.clearRateLimit(6);
  const longMessage = 'A'.repeat(400);
  const result = await shoutCommand.executeShout(6, longMessage, {
    characterName: 'LongShouter',
    locationId: 105
  });
  assert(result.success === true);
  assert(result.message === longMessage);
});

asyncTest('handles messages with special characters', async () => {
  chatBroadcastService.clearRateLimit(7);
  const result = await shoutCommand.executeShout(7, 'Help! Anyone there?! :O', {
    characterName: 'SpecialChar',
    locationId: 106
  });
  assert(result.success === true);
  assert(result.message === 'Help! Anyone there?! :O');
});

// ==========================================
// executeShoutCommand Tests
// ==========================================

console.log('\n--- executeShoutCommand Tests ---');

asyncTest('returns not shout command for unrecognized input', async () => {
  const result = await shoutCommand.executeShoutCommand(1, 'look');
  assert(result.success === false);
  assert(result.isShoutCommand === false);
  assert(result.errorCode === 'NOT_SHOUT_COMMAND');
});

asyncTest('returns error for shout without message', async () => {
  const result = await shoutCommand.executeShoutCommand(1, 'shout');
  assert(result.success === false);
  assert(result.isShoutCommand === true);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('executes shout command for valid input', async () => {
  chatBroadcastService.clearRateLimit(8);
  const result = await shoutCommand.executeShoutCommand(8, 'shout Help everyone', {
    characterName: 'CommandHero',
    locationId: 107
  });
  assert(result.success === true);
  assert(result.isShoutCommand === true);
  assert(result.message === 'Help everyone');
});

asyncTest('executes with yell alias', async () => {
  chatBroadcastService.clearRateLimit(9);
  const result = await shoutCommand.executeShoutCommand(9, 'yell Warning!', {
    characterName: 'YellHero',
    locationId: 108
  });
  assert(result.success === true);
  assert(result.isShoutCommand === true);
  assert(result.message === 'Warning!');
});

asyncTest('executes with holler alias', async () => {
  chatBroadcastService.clearRateLimit(10);
  const result = await shoutCommand.executeShoutCommand(10, 'holler Over here!', {
    characterName: 'HollerHero',
    locationId: 109
  });
  assert(result.success === true);
  assert(result.isShoutCommand === true);
  assert(result.message === 'Over here!');
});

asyncTest('passes through invalid character error', async () => {
  const result = await shoutCommand.executeShoutCommand(0, 'shout hello');
  assert(result.success === false);
  assert(result.isShoutCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatShoutResult Tests
// ==========================================

console.log('\n--- formatShoutResult Tests ---');

test('formats successful result with chat message', () => {
  const result = shoutCommand.formatShoutResult({
    success: true,
    message: 'Hello world',
    characterName: 'TestHero',
    chatMessage: {
      displayText: 'TestHero shouts, "Hello world"'
    }
  });
  assert(result === 'TestHero shouts, "Hello world"');
});

test('formats successful result without chat message (fallback)', () => {
  const result = shoutCommand.formatShoutResult({
    success: true,
    message: 'Hello world',
    characterName: 'TestHero'
  });
  assert(result === 'You shout, "Hello world"');
});

test('formats error result', () => {
  const result = shoutCommand.formatShoutResult({
    success: false,
    error: 'Character not found'
  });
  assert(result === 'Character not found');
});

test('formats null result', () => {
  const result = shoutCommand.formatShoutResult(null);
  assert(result === 'Could not shout.');
});

test('formats undefined result', () => {
  const result = shoutCommand.formatShoutResult(undefined);
  assert(result === 'Could not shout.');
});

test('formats result with no error message', () => {
  const result = shoutCommand.formatShoutResult({ success: false });
  assert(result === 'Could not shout.');
});

// ==========================================
// getShoutAliases Tests
// ==========================================

console.log('\n--- getShoutAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = shoutCommand.getShoutAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = shoutCommand.getShoutAliases();
  aliases.push('fake');
  const aliases2 = shoutCommand.getShoutAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = shoutCommand.getShoutAliases();
  assert(aliases.includes('shout'));
  assert(aliases.includes('yell'));
  assert(aliases.includes('holler'));
});

// ==========================================
// getShoutPrefixes Tests
// ==========================================

console.log('\n--- getShoutPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = shoutCommand.getShoutPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const prefixes = shoutCommand.getShoutPrefixes();
  prefixes.push('fake ');
  const prefixes2 = shoutCommand.getShoutPrefixes();
  assert(!prefixes2.includes('fake '));
});

test('includes expected prefixes', () => {
  const prefixes = shoutCommand.getShoutPrefixes();
  assert(prefixes.includes('shout '));
  assert(prefixes.includes('yell '));
  assert(prefixes.includes('holler '));
});

// ==========================================
// addShoutAlias Tests
// ==========================================

console.log('\n--- addShoutAlias Tests ---');

test('adds new alias successfully', () => {
  const result = shoutCommand.addShoutAlias('scream');
  assert(result === true);
  assert(shoutCommand.isShoutCommand('scream') === true);
});

test('rejects duplicate alias', () => {
  const result = shoutCommand.addShoutAlias('shout');
  assert(result === false);
});

test('rejects null alias', () => {
  const result = shoutCommand.addShoutAlias(null);
  assert(result === false);
});

test('rejects undefined alias', () => {
  const result = shoutCommand.addShoutAlias(undefined);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = shoutCommand.addShoutAlias(123);
  assert(result === false);
});

// ==========================================
// addShoutPrefix Tests
// ==========================================

console.log('\n--- addShoutPrefix Tests ---');

test('adds new prefix successfully', () => {
  const result = shoutCommand.addShoutPrefix('scream ');
  assert(result === true);
  assert(shoutCommand.isShoutCommand('scream hello') === true);
});

test('rejects duplicate prefix', () => {
  const result = shoutCommand.addShoutPrefix('shout ');
  assert(result === false);
});

test('rejects null prefix', () => {
  const result = shoutCommand.addShoutPrefix(null);
  assert(result === false);
});

test('rejects undefined prefix', () => {
  const result = shoutCommand.addShoutPrefix(undefined);
  assert(result === false);
});

test('rejects non-string prefix', () => {
  const result = shoutCommand.addShoutPrefix(123);
  assert(result === false);
});

// ==========================================
// Integration Tests
// ==========================================

console.log('\n--- Integration Tests ---');

asyncTest('full shout flow works correctly', async () => {
  chatBroadcastService.clearRateLimit(11);

  // Parse the command
  const parsed = shoutCommand.parseShoutCommand('shout Testing the full flow');
  assert(parsed.isShout === true);
  assert(parsed.message === 'Testing the full flow');

  // Execute the shout
  const result = await shoutCommand.executeShout(11, parsed.message, {
    characterName: 'FlowTester',
    locationId: 110
  });
  assert(result.success === true);

  // Format the result
  const formatted = shoutCommand.formatShoutResult(result);
  assert(formatted.includes('FlowTester'));
  assert(formatted.includes('Testing the full flow'));
});

asyncTest('full executeShoutCommand flow works correctly', async () => {
  chatBroadcastService.clearRateLimit(12);

  const result = await shoutCommand.executeShoutCommand(12, 'shout Complete command flow', {
    characterName: 'CommandFlowTester',
    locationId: 111
  });

  assert(result.success === true);
  assert(result.isShoutCommand === true);
  assert(result.message === 'Complete command flow');

  const formatted = shoutCommand.formatShoutResult(result);
  assert(formatted.includes('CommandFlowTester'));
  assert(formatted.includes('Complete command flow'));
});

asyncTest('shout differs from say in message type', async () => {
  chatBroadcastService.clearRateLimit(13);

  const result = await shoutCommand.executeShout(13, 'Type test', {
    characterName: 'TypeTester',
    locationId: 112
  });

  assert(result.success === true);
  assert(result.chatMessage.messageType === 'shout');
  assert(result.chatMessage.displayText.includes('shouts'));
});

// ==========================================
// Rate Limiting Tests
// ==========================================

console.log('\n--- Rate Limiting Tests ---');

asyncTest('respects rate limiting', async () => {
  const charId = 14;
  chatBroadcastService.clearRateLimit(charId);

  // Send messages up to burst limit
  for (let i = 0; i < 5; i++) {
    const result = await shoutCommand.executeShout(charId, `Message ${i}`, {
      characterName: 'RateTester',
      locationId: 113
    });
    assert(result.success === true, `Message ${i} should succeed`);
  }

  // Next message should be rate limited
  const limitedResult = await shoutCommand.executeShout(charId, 'Rate limited message', {
    characterName: 'RateTester',
    locationId: 113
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
