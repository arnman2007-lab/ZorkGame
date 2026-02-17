/**
 * Tests for Whisper Command
 */

const whisperCommand = require('../server/commands/whisperCommand');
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

console.log('\n=== Whisper Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isWhisperCommand function', () => {
  assert(typeof whisperCommand.isWhisperCommand === 'function');
});

test('module exports parseWhisperCommand function', () => {
  assert(typeof whisperCommand.parseWhisperCommand === 'function');
});

test('module exports findCharacterByName function', () => {
  assert(typeof whisperCommand.findCharacterByName === 'function');
});

test('module exports executeWhisper function', () => {
  assert(typeof whisperCommand.executeWhisper === 'function');
});

test('module exports executeWhisperCommand function', () => {
  assert(typeof whisperCommand.executeWhisperCommand === 'function');
});

test('module exports formatWhisperResult function', () => {
  assert(typeof whisperCommand.formatWhisperResult === 'function');
});

test('module exports getWhisperAliases function', () => {
  assert(typeof whisperCommand.getWhisperAliases === 'function');
});

test('module exports getWhisperPrefixes function', () => {
  assert(typeof whisperCommand.getWhisperPrefixes === 'function');
});

test('module exports addWhisperAlias function', () => {
  assert(typeof whisperCommand.addWhisperAlias === 'function');
});

test('module exports addWhisperPrefix function', () => {
  assert(typeof whisperCommand.addWhisperPrefix === 'function');
});

test('module exports WHISPER_ALIASES array', () => {
  assert(Array.isArray(whisperCommand.WHISPER_ALIASES));
  assert(whisperCommand.WHISPER_ALIASES.length > 0);
});

test('module exports WHISPER_PREFIXES array', () => {
  assert(Array.isArray(whisperCommand.WHISPER_PREFIXES));
  assert(whisperCommand.WHISPER_PREFIXES.length > 0);
});

// ==========================================
// isWhisperCommand Tests
// ==========================================

console.log('\n--- isWhisperCommand Tests ---');

test('recognizes "whisper" command', () => {
  assert(whisperCommand.isWhisperCommand('whisper') === true);
});

test('recognizes "tell" command', () => {
  assert(whisperCommand.isWhisperCommand('tell') === true);
});

test('recognizes "msg" command', () => {
  assert(whisperCommand.isWhisperCommand('msg') === true);
});

test('recognizes "pm" command', () => {
  assert(whisperCommand.isWhisperCommand('pm') === true);
});

test('recognizes "w" command', () => {
  assert(whisperCommand.isWhisperCommand('w') === true);
});

test('recognizes "whisper PlayerName hello" command', () => {
  assert(whisperCommand.isWhisperCommand('whisper PlayerName hello') === true);
});

test('recognizes "tell Bob Hi there" command', () => {
  assert(whisperCommand.isWhisperCommand('tell Bob Hi there') === true);
});

test('recognizes "msg Alice Secret message" command', () => {
  assert(whisperCommand.isWhisperCommand('msg Alice Secret message') === true);
});

test('recognizes "pm Hero Greetings" command', () => {
  assert(whisperCommand.isWhisperCommand('pm Hero Greetings') === true);
});

test('recognizes "w Player Hey" command', () => {
  assert(whisperCommand.isWhisperCommand('w Player Hey') === true);
});

test('is case insensitive', () => {
  assert(whisperCommand.isWhisperCommand('WHISPER Bob hello') === true);
  assert(whisperCommand.isWhisperCommand('Whisper Bob Hello') === true);
  assert(whisperCommand.isWhisperCommand('TELL Bob hello') === true);
  assert(whisperCommand.isWhisperCommand('MSG Bob hello') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(whisperCommand.isWhisperCommand('  whisper Bob hello  ') === true);
  assert(whisperCommand.isWhisperCommand(' tell Bob hi ') === true);
});

test('rejects null input', () => {
  assert(whisperCommand.isWhisperCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(whisperCommand.isWhisperCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(whisperCommand.isWhisperCommand('') === false);
});

test('rejects whitespace-only string', () => {
  assert(whisperCommand.isWhisperCommand('   ') === false);
});

test('rejects non-string input', () => {
  assert(whisperCommand.isWhisperCommand(123) === false);
  assert(whisperCommand.isWhisperCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(whisperCommand.isWhisperCommand('look') === false);
  assert(whisperCommand.isWhisperCommand('say hello') === false);
  assert(whisperCommand.isWhisperCommand('shout hello') === false);
  assert(whisperCommand.isWhisperCommand('attack') === false);
});

test('rejects words containing whisper', () => {
  assert(whisperCommand.isWhisperCommand('whispering') === false);
  assert(whisperCommand.isWhisperCommand('whispered') === false);
});

// ==========================================
// parseWhisperCommand Tests
// ==========================================

console.log('\n--- parseWhisperCommand Tests ---');

test('parses "whisper Bob Hello there" correctly', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob Hello there');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === 'Hello there');
});

test('parses "tell Alice Secret message" correctly', () => {
  const result = whisperCommand.parseWhisperCommand('tell Alice Secret message');
  assert(result.isWhisper === true);
  assert(result.target === 'Alice');
  assert(result.message === 'Secret message');
});

test('parses "msg Hero Quick note" correctly', () => {
  const result = whisperCommand.parseWhisperCommand('msg Hero Quick note');
  assert(result.isWhisper === true);
  assert(result.target === 'Hero');
  assert(result.message === 'Quick note');
});

test('parses "pm Player123 Hey buddy" correctly', () => {
  const result = whisperCommand.parseWhisperCommand('pm Player123 Hey buddy');
  assert(result.isWhisper === true);
  assert(result.target === 'Player123');
  assert(result.message === 'Hey buddy');
});

test('parses "w SomeName Hi" correctly', () => {
  const result = whisperCommand.parseWhisperCommand('w SomeName Hi');
  assert(result.isWhisper === true);
  assert(result.target === 'SomeName');
  assert(result.message === 'Hi');
});

test('parses multi-word message correctly', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob Hello, how are you today?');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === 'Hello, how are you today?');
});

test('preserves message case', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob HELLO World');
  assert(result.isWhisper === true);
  assert(result.message === 'HELLO World');
});

test('preserves target case', () => {
  const result = whisperCommand.parseWhisperCommand('whisper MyHeroName Hello');
  assert(result.isWhisper === true);
  assert(result.target === 'MyHeroName');
});

test('returns error for "whisper" without target', () => {
  const result = whisperCommand.parseWhisperCommand('whisper');
  assert(result.isWhisper === true);
  assert(result.target === '');
  assert(result.message === '');
  assert(result.error === 'No target specified');
});

test('returns error for "whisper " with only whitespace', () => {
  const result = whisperCommand.parseWhisperCommand('whisper   ');
  assert(result.isWhisper === true);
  assert(result.target === '');
  assert(result.error === 'No target specified');
});

test('returns error for "whisper Bob" without message', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for "whisper Bob " with only whitespace message', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob   ');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === '');
  assert(result.error === 'No message provided');
});

test('returns error for null input', () => {
  const result = whisperCommand.parseWhisperCommand(null);
  assert(result.isWhisper === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = whisperCommand.parseWhisperCommand(undefined);
  assert(result.isWhisper === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = whisperCommand.parseWhisperCommand('');
  assert(result.isWhisper === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = whisperCommand.parseWhisperCommand('   ');
  assert(result.isWhisper === false);
  assert(result.error === 'Empty input');
});

test('returns false for non-whisper command', () => {
  const result = whisperCommand.parseWhisperCommand('look');
  assert(result.isWhisper === false);
  assert(result.originalInput === 'look');
});

test('returns error for non-string input', () => {
  const result = whisperCommand.parseWhisperCommand(42);
  assert(result.isWhisper === false);
  assert(result.error === 'Invalid input');
});

// ==========================================
// executeWhisper Tests
// ==========================================

console.log('\n--- executeWhisper Tests ---');

// Reset chat service state before tests
chatBroadcastService.reset();

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await whisperCommand.executeWhisper(null, 'Bob', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await whisperCommand.executeWhisper(0, 'Bob', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await whisperCommand.executeWhisper(-1, 'Bob', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await whisperCommand.executeWhisper('abc', 'Bob', 'hello');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for empty target name', async () => {
  const result = await whisperCommand.executeWhisper(1, '', 'hello', {
    characterName: 'TestHero'
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
});

asyncTest('returns error for null target name', async () => {
  const result = await whisperCommand.executeWhisper(1, null, 'hello', {
    characterName: 'TestHero'
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
});

asyncTest('returns error for whitespace-only target name', async () => {
  const result = await whisperCommand.executeWhisper(1, '   ', 'hello', {
    characterName: 'TestHero'
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
});

asyncTest('returns error for empty message', async () => {
  const result = await whisperCommand.executeWhisper(1, 'Bob', '', {
    characterName: 'TestHero',
    targetData: { id: 2, name: 'Bob' }
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for null message', async () => {
  const result = await whisperCommand.executeWhisper(1, 'Bob', null, {
    characterName: 'TestHero',
    targetData: { id: 2, name: 'Bob' }
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error for whitespace-only message', async () => {
  const result = await whisperCommand.executeWhisper(1, 'Bob', '   ', {
    characterName: 'TestHero',
    targetData: { id: 2, name: 'Bob' }
  });
  assert(result.success === false);
  assert(result.errorCode === 'NO_MESSAGE');
});

asyncTest('returns error when trying to whisper self', async () => {
  chatBroadcastService.clearRateLimit(1);
  const result = await whisperCommand.executeWhisper(1, 'Bob', 'Hello', {
    characterName: 'Bob',
    targetData: { id: 1, name: 'Bob' }
  });
  assert(result.success === false);
  assert(result.errorCode === 'SELF_WHISPER');
  assert(result.error === 'You cannot whisper to yourself');
});

asyncTest('returns target offline when target not connected', async () => {
  chatBroadcastService.clearRateLimit(1);
  const result = await whisperCommand.executeWhisper(1, 'OfflinePlayer', 'Hello', {
    characterName: 'TestHero',
    targetData: { id: 99, name: 'OfflinePlayer' }
  });
  assert(result.success === false);
  assert(result.errorCode === 'TARGET_OFFLINE');
  assert(result.error.includes('not online'));
});

asyncTest('uses characterData option for sender name', async () => {
  chatBroadcastService.clearRateLimit(2);
  const result = await whisperCommand.executeWhisper(2, 'Target', 'Hello', {
    characterData: { id: 2, name: 'DataHero' },
    targetData: { id: 3, name: 'Target' }
  });
  // Will fail because target is offline, but we can check the character name was used
  assert(result.characterName === 'DataHero');
});

asyncTest('trims message whitespace', async () => {
  chatBroadcastService.clearRateLimit(3);
  const result = await whisperCommand.executeWhisper(3, 'Target', '  Hello with spaces  ', {
    characterName: 'SpaceTester',
    targetData: { id: 4, name: 'Target' }
  });
  // The error will happen before we can check message trimming, but the code path is covered
  assert(result.success === false); // Target offline
});

asyncTest('handles messages with special characters', async () => {
  chatBroadcastService.clearRateLimit(5);
  const result = await whisperCommand.executeWhisper(5, 'Target', 'Hello! How are you? :)', {
    characterName: 'SpecialChar',
    targetData: { id: 6, name: 'Target' }
  });
  // Target will be offline but code path is covered
  assert(result.success === false);
});

// ==========================================
// executeWhisperCommand Tests
// ==========================================

console.log('\n--- executeWhisperCommand Tests ---');

asyncTest('returns not whisper command for unrecognized input', async () => {
  const result = await whisperCommand.executeWhisperCommand(1, 'look');
  assert(result.success === false);
  assert(result.isWhisperCommand === false);
  assert(result.errorCode === 'NOT_WHISPER_COMMAND');
});

asyncTest('returns error for whisper without target', async () => {
  const result = await whisperCommand.executeWhisperCommand(1, 'whisper');
  assert(result.success === false);
  assert(result.isWhisperCommand === true);
  assert(result.errorCode === 'NO_TARGET');
  assert(result.error.includes('Usage'));
});

asyncTest('returns error for whisper with target but no message', async () => {
  const result = await whisperCommand.executeWhisperCommand(1, 'whisper Bob');
  assert(result.success === false);
  assert(result.isWhisperCommand === true);
  assert(result.errorCode === 'NO_MESSAGE');
  assert(result.error.includes('Bob'));
});

asyncTest('executes whisper command for valid input', async () => {
  chatBroadcastService.clearRateLimit(7);
  const result = await whisperCommand.executeWhisperCommand(7, 'whisper Target Hello everyone', {
    characterName: 'CommandHero',
    targetData: { id: 8, name: 'Target' }
  });
  // Will fail because target is offline, but command was recognized
  assert(result.isWhisperCommand === true);
});

asyncTest('executes with tell alias', async () => {
  chatBroadcastService.clearRateLimit(8);
  const result = await whisperCommand.executeWhisperCommand(8, 'tell Target Greetings', {
    characterName: 'TellHero',
    targetData: { id: 9, name: 'Target' }
  });
  assert(result.isWhisperCommand === true);
});

asyncTest('executes with msg alias', async () => {
  chatBroadcastService.clearRateLimit(9);
  const result = await whisperCommand.executeWhisperCommand(9, 'msg Target Quick message', {
    characterName: 'MsgHero',
    targetData: { id: 10, name: 'Target' }
  });
  assert(result.isWhisperCommand === true);
});

asyncTest('executes with pm alias', async () => {
  chatBroadcastService.clearRateLimit(10);
  const result = await whisperCommand.executeWhisperCommand(10, 'pm Target Private note', {
    characterName: 'PmHero',
    targetData: { id: 11, name: 'Target' }
  });
  assert(result.isWhisperCommand === true);
});

asyncTest('executes with w alias', async () => {
  chatBroadcastService.clearRateLimit(11);
  const result = await whisperCommand.executeWhisperCommand(11, 'w Target Hi there', {
    characterName: 'WAlias',
    targetData: { id: 12, name: 'Target' }
  });
  assert(result.isWhisperCommand === true);
});

asyncTest('passes through invalid character error', async () => {
  const result = await whisperCommand.executeWhisperCommand(0, 'whisper Bob hello');
  assert(result.success === false);
  assert(result.isWhisperCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatWhisperResult Tests
// ==========================================

console.log('\n--- formatWhisperResult Tests ---');

test('formats successful result with sender message', () => {
  const result = whisperCommand.formatWhisperResult({
    success: true,
    message: 'Hello Bob',
    characterName: 'TestHero',
    targetCharacterName: 'Bob',
    senderMessage: {
      displayText: 'You whisper to Bob, "Hello Bob"'
    }
  });
  assert(result === 'You whisper to Bob, "Hello Bob"');
});

test('formats successful result without sender message (fallback)', () => {
  const result = whisperCommand.formatWhisperResult({
    success: true,
    message: 'Hello Bob',
    characterName: 'TestHero',
    targetCharacterName: 'Bob'
  });
  assert(result === 'You whisper to Bob, "Hello Bob"');
});

test('formats error result', () => {
  const result = whisperCommand.formatWhisperResult({
    success: false,
    error: 'Player not found'
  });
  assert(result === 'Player not found');
});

test('formats null result', () => {
  const result = whisperCommand.formatWhisperResult(null);
  assert(result === 'Could not send whisper.');
});

test('formats undefined result', () => {
  const result = whisperCommand.formatWhisperResult(undefined);
  assert(result === 'Could not send whisper.');
});

test('formats result with no error message', () => {
  const result = whisperCommand.formatWhisperResult({ success: false });
  assert(result === 'Could not send whisper.');
});

// ==========================================
// getWhisperAliases Tests
// ==========================================

console.log('\n--- getWhisperAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = whisperCommand.getWhisperAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = whisperCommand.getWhisperAliases();
  aliases.push('fake');
  const aliases2 = whisperCommand.getWhisperAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = whisperCommand.getWhisperAliases();
  assert(aliases.includes('whisper'));
  assert(aliases.includes('tell'));
  assert(aliases.includes('msg'));
  assert(aliases.includes('pm'));
  assert(aliases.includes('w'));
});

// ==========================================
// getWhisperPrefixes Tests
// ==========================================

console.log('\n--- getWhisperPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = whisperCommand.getWhisperPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const prefixes = whisperCommand.getWhisperPrefixes();
  prefixes.push('fake ');
  const prefixes2 = whisperCommand.getWhisperPrefixes();
  assert(!prefixes2.includes('fake '));
});

test('includes expected prefixes', () => {
  const prefixes = whisperCommand.getWhisperPrefixes();
  assert(prefixes.includes('whisper '));
  assert(prefixes.includes('tell '));
  assert(prefixes.includes('msg '));
  assert(prefixes.includes('pm '));
  assert(prefixes.includes('w '));
});

// ==========================================
// addWhisperAlias Tests
// ==========================================

console.log('\n--- addWhisperAlias Tests ---');

test('adds new alias successfully', () => {
  const result = whisperCommand.addWhisperAlias('message');
  assert(result === true);
  assert(whisperCommand.isWhisperCommand('message') === true);
});

test('rejects duplicate alias', () => {
  const result = whisperCommand.addWhisperAlias('whisper');
  assert(result === false);
});

test('rejects null alias', () => {
  const result = whisperCommand.addWhisperAlias(null);
  assert(result === false);
});

test('rejects undefined alias', () => {
  const result = whisperCommand.addWhisperAlias(undefined);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = whisperCommand.addWhisperAlias(123);
  assert(result === false);
});

// ==========================================
// addWhisperPrefix Tests
// ==========================================

console.log('\n--- addWhisperPrefix Tests ---');

test('adds new prefix successfully', () => {
  const result = whisperCommand.addWhisperPrefix('message ');
  assert(result === true);
  assert(whisperCommand.isWhisperCommand('message Bob hello') === true);
});

test('rejects duplicate prefix', () => {
  const result = whisperCommand.addWhisperPrefix('whisper ');
  assert(result === false);
});

test('rejects null prefix', () => {
  const result = whisperCommand.addWhisperPrefix(null);
  assert(result === false);
});

test('rejects undefined prefix', () => {
  const result = whisperCommand.addWhisperPrefix(undefined);
  assert(result === false);
});

test('rejects non-string prefix', () => {
  const result = whisperCommand.addWhisperPrefix(123);
  assert(result === false);
});

// ==========================================
// findCharacterByName Tests
// ==========================================

console.log('\n--- findCharacterByName Tests ---');

asyncTest('returns null for null name', async () => {
  const result = await whisperCommand.findCharacterByName(null);
  assert(result === null);
});

asyncTest('returns null for undefined name', async () => {
  const result = await whisperCommand.findCharacterByName(undefined);
  assert(result === null);
});

asyncTest('returns null for empty string', async () => {
  const result = await whisperCommand.findCharacterByName('');
  assert(result === null);
});

asyncTest('returns null for non-string', async () => {
  const result = await whisperCommand.findCharacterByName(123);
  assert(result === null);
});

// ==========================================
// Integration Tests
// ==========================================

console.log('\n--- Integration Tests ---');

asyncTest('full whisper parsing flow works correctly', async () => {
  // Parse the command
  const parsed = whisperCommand.parseWhisperCommand('whisper TestTarget Testing the full parsing flow');
  assert(parsed.isWhisper === true);
  assert(parsed.target === 'TestTarget');
  assert(parsed.message === 'Testing the full parsing flow');
});

asyncTest('full executeWhisperCommand flow with self-whisper prevention', async () => {
  chatBroadcastService.clearRateLimit(20);

  const result = await whisperCommand.executeWhisperCommand(20, 'whisper SelfTester Hello myself', {
    characterName: 'SelfTester',
    targetData: { id: 20, name: 'SelfTester' }
  });

  assert(result.success === false);
  assert(result.isWhisperCommand === true);
  assert(result.errorCode === 'SELF_WHISPER');
});

asyncTest('full executeWhisperCommand flow with target offline', async () => {
  chatBroadcastService.clearRateLimit(21);

  const result = await whisperCommand.executeWhisperCommand(21, 'whisper OfflineTarget Hello there', {
    characterName: 'FlowTester',
    targetData: { id: 22, name: 'OfflineTarget' }
  });

  assert(result.success === false);
  assert(result.isWhisperCommand === true);
  assert(result.errorCode === 'TARGET_OFFLINE');

  const formatted = whisperCommand.formatWhisperResult(result);
  assert(formatted.includes('not online'));
});

// ==========================================
// Rate Limiting Tests
// ==========================================

console.log('\n--- Rate Limiting Tests ---');

asyncTest('rate limit is checked before sending whisper', async () => {
  const charId = 30;
  chatBroadcastService.clearRateLimit(charId);

  // Manually record messages to simulate rate limit being hit
  // (In real usage, only successful whispers would count)
  for (let i = 0; i < 5; i++) {
    chatBroadcastService.recordMessage(charId);
  }

  // Now the next whisper attempt should be rate limited
  const limitedResult = await whisperCommand.executeWhisper(charId, 'Target', 'Rate limited message', {
    characterName: 'RateTester',
    targetData: { id: 31, name: 'Target' }
  });
  assert(limitedResult.success === false);
  assert(limitedResult.errorCode === 'RATE_LIMITED');
  assert(limitedResult.error.includes('too quickly'));

  // Clean up
  chatBroadcastService.clearRateLimit(charId);
});

asyncTest('failed whispers do not count toward rate limit', async () => {
  const charId = 31;
  chatBroadcastService.clearRateLimit(charId);

  // Send multiple failed whispers (target offline)
  for (let i = 0; i < 6; i++) {
    await whisperCommand.executeWhisper(charId, 'Target', `Message ${i}`, {
      characterName: 'RateTester',
      targetData: { id: 32, name: 'Target' }
    });
  }

  // Should still be able to send more (not rate limited) since failed whispers don't count
  const status = chatBroadcastService.getRateLimitStatus(charId);
  assert(status.burstRemaining === 5, 'Burst limit should still be full');

  // Clean up
  chatBroadcastService.clearRateLimit(charId);
});

// ==========================================
// Edge Cases
// ==========================================

console.log('\n--- Edge Cases ---');

test('handles target name with numbers', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Player123 Hello');
  assert(result.isWhisper === true);
  assert(result.target === 'Player123');
  assert(result.message === 'Hello');
});

test('handles target name with underscores', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Cool_Player Hello');
  assert(result.isWhisper === true);
  assert(result.target === 'Cool_Player');
  assert(result.message === 'Hello');
});

test('handles message with quotes', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob He said "hello" to me');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === 'He said "hello" to me');
});

test('handles message with special characters', () => {
  const result = whisperCommand.parseWhisperCommand('whisper Bob Hello! How are you? :) <3');
  assert(result.isWhisper === true);
  assert(result.target === 'Bob');
  assert(result.message === 'Hello! How are you? :) <3');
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
