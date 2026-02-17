/**
 * Tests for Chat Profanity Filter Integration
 */

const chatBroadcastService = require('../server/services/chatBroadcastService');
const profanityFilter = require('../server/utils/profanityFilter');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`\u2713 ${name}`);
  } catch (error) {
    failed++;
    console.log(`\u2717 ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`\u2713 ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`\u2717 ${name}`);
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

// Reset state before each test section
function resetState() {
  chatBroadcastService.reset();
  profanityFilter.reset();
}

console.log('\n=== Chat Profanity Filter Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports filterProfanity function', () => {
  assert(typeof chatBroadcastService.filterProfanity === 'function');
});

test('module exports isProfanityFilterEnabled function', () => {
  assert(typeof chatBroadcastService.isProfanityFilterEnabled === 'function');
});

test('module exports setProfanityFilterEnabled function', () => {
  assert(typeof chatBroadcastService.setProfanityFilterEnabled === 'function');
});

test('module exports getProfanityFilterMode function', () => {
  assert(typeof chatBroadcastService.getProfanityFilterMode === 'function');
});

test('module exports setProfanityFilterMode function', () => {
  assert(typeof chatBroadcastService.setProfanityFilterMode === 'function');
});

test('module exports getProfanityFilterReplacement function', () => {
  assert(typeof chatBroadcastService.getProfanityFilterReplacement === 'function');
});

test('module exports setProfanityFilterReplacement function', () => {
  assert(typeof chatBroadcastService.setProfanityFilterReplacement === 'function');
});

test('module exports PROFANITY_BLOCKED in BROADCAST_RESULT', () => {
  assert(chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED === 'profanity_blocked');
});

// ==========================================
// Filter Configuration Tests
// ==========================================

console.log('\n--- Filter Configuration Tests ---');

test('profanity filter is enabled by default', () => {
  resetState();
  assert(chatBroadcastService.isProfanityFilterEnabled() === true);
});

test('can disable profanity filter', () => {
  resetState();
  chatBroadcastService.setProfanityFilterEnabled(false);
  assert(chatBroadcastService.isProfanityFilterEnabled() === false);
});

test('can enable profanity filter', () => {
  resetState();
  chatBroadcastService.setProfanityFilterEnabled(false);
  chatBroadcastService.setProfanityFilterEnabled(true);
  assert(chatBroadcastService.isProfanityFilterEnabled() === true);
});

test('default filter mode is censor', () => {
  resetState();
  assert(chatBroadcastService.getProfanityFilterMode() === 'censor');
});

test('can set filter mode to block', () => {
  resetState();
  const result = chatBroadcastService.setProfanityFilterMode('block');
  assert(result === true);
  assert(chatBroadcastService.getProfanityFilterMode() === 'block');
});

test('can set filter mode to censor', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.setProfanityFilterMode('censor');
  assert(result === true);
  assert(chatBroadcastService.getProfanityFilterMode() === 'censor');
});

test('rejects invalid filter mode', () => {
  resetState();
  const result = chatBroadcastService.setProfanityFilterMode('invalid');
  assert(result === false);
  assert(chatBroadcastService.getProfanityFilterMode() === 'censor');
});

test('default replacement character is asterisk', () => {
  resetState();
  assert(chatBroadcastService.getProfanityFilterReplacement() === '*');
});

test('can set replacement character', () => {
  resetState();
  chatBroadcastService.setProfanityFilterReplacement('#');
  assert(chatBroadcastService.getProfanityFilterReplacement() === '#');
});

test('replacement character uses only first character', () => {
  resetState();
  chatBroadcastService.setProfanityFilterReplacement('###');
  assert(chatBroadcastService.getProfanityFilterReplacement() === '#');
});

test('reset restores default filter config', () => {
  chatBroadcastService.setProfanityFilterEnabled(false);
  chatBroadcastService.setProfanityFilterMode('block');
  chatBroadcastService.setProfanityFilterReplacement('#');
  chatBroadcastService.reset();
  assert(chatBroadcastService.isProfanityFilterEnabled() === true);
  assert(chatBroadcastService.getProfanityFilterMode() === 'censor');
  assert(chatBroadcastService.getProfanityFilterReplacement() === '*');
});

// ==========================================
// filterProfanity Function Tests
// ==========================================

console.log('\n--- filterProfanity Function Tests ---');

test('clean message passes filter', () => {
  resetState();
  const result = chatBroadcastService.filterProfanity('Hello world');
  assert(result.passed === true);
  assert(result.message === 'Hello world');
  assert(result.matches.length === 0);
  assert(result.blocked === false);
});

test('profane message is censored by default', () => {
  resetState();
  const result = chatBroadcastService.filterProfanity('Hello damn world');
  assert(result.passed === true);
  assert(result.message.includes('****'));
  assert(result.message.includes('Hello'));
  assert(result.message.includes('world'));
  assert(result.matches.length > 0);
  assert(result.blocked === false);
  assert(result.censored === true);
});

test('profane message is blocked in block mode', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.filterProfanity('Hello damn world');
  assert(result.passed === false);
  assert(result.message === null);
  assert(result.matches.length > 0);
  assert(result.blocked === true);
});

test('uses custom replacement character', () => {
  resetState();
  chatBroadcastService.setProfanityFilterReplacement('#');
  const result = chatBroadcastService.filterProfanity('Hello damn world');
  assert(result.passed === true);
  assert(result.message.includes('####'));
});

test('filter is bypassed when disabled', () => {
  resetState();
  chatBroadcastService.setProfanityFilterEnabled(false);
  const result = chatBroadcastService.filterProfanity('Hello damn world');
  assert(result.passed === true);
  assert(result.message === 'Hello damn world');
  assert(result.matches.length === 0);
  assert(result.blocked === false);
});

test('detects multiple profane words', () => {
  resetState();
  const result = chatBroadcastService.filterProfanity('damn this crap');
  assert(result.passed === true);
  assert(result.censored === true);
  assert(result.matches.length >= 2);
});

test('preserves original message in censored result', () => {
  resetState();
  const result = chatBroadcastService.filterProfanity('Hello damn world');
  assert(result.originalMessage === 'Hello damn world');
});

// ==========================================
// broadcastToRoom Integration Tests
// ==========================================

console.log('\n--- broadcastToRoom Integration Tests ---');

test('say broadcasts clean message', () => {
  resetState();
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello world'
  });
  assert(result.success === true);
  assert(result.chatMessage.message === 'Hello world');
});

test('say censors profane message in censor mode', () => {
  resetState();
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === true);
  assert(result.chatMessage.message.includes('****'));
  assert(!result.chatMessage.message.toLowerCase().includes('damn'));
});

test('say blocks profane message in block mode', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
  assert(result.message === 'Your message contains inappropriate language');
  assert(result.matches.length > 0);
});

test('say allows profane message when filter disabled', () => {
  resetState();
  chatBroadcastService.setProfanityFilterEnabled(false);
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === true);
  assert(result.chatMessage.message === 'Hello damn world');
});

// ==========================================
// broadcastShout Integration Tests
// ==========================================

console.log('\n--- broadcastShout Integration Tests ---');

asyncTest('shout broadcasts clean message', async () => {
  resetState();
  const result = await chatBroadcastService.broadcastShout(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello world!'
  });
  assert(result.success === true);
  assert(result.chatMessage.message === 'Hello world!');
});

asyncTest('shout censors profane message in censor mode', async () => {
  resetState();
  const result = await chatBroadcastService.broadcastShout(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === true);
  assert(result.chatMessage.message.includes('****'));
  assert(!result.chatMessage.message.toLowerCase().includes('damn'));
});

asyncTest('shout blocks profane message in block mode', async () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = await chatBroadcastService.broadcastShout(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

asyncTest('shout allows profane message when filter disabled', async () => {
  resetState();
  chatBroadcastService.setProfanityFilterEnabled(false);
  const result = await chatBroadcastService.broadcastShout(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn world'
  });
  assert(result.success === true);
  assert(result.chatMessage.message === 'Hello damn world');
});

// ==========================================
// sendWhisper Integration Tests
// ==========================================

console.log('\n--- sendWhisper Integration Tests ---');

test('whisper filters profane message', () => {
  resetState();
  // Note: This will fail at NO_RECIPIENTS since we don't have a real target connected
  // But we can test the profanity blocking which happens before recipient check
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.sendWhisper({
    senderCharacterId: 1,
    senderCharacterName: 'TestPlayer',
    targetCharacterId: 2,
    targetCharacterName: 'Target',
    message: 'Hello damn world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
  assert(result.message === 'Your message contains inappropriate language');
});

test('whisper allows clean message', () => {
  resetState();
  // Will fail at NO_RECIPIENTS but shows profanity check passed
  const result = chatBroadcastService.sendWhisper({
    senderCharacterId: 1,
    senderCharacterName: 'TestPlayer',
    targetCharacterId: 2,
    targetCharacterName: 'Target',
    message: 'Hello friend'
  });
  // Should fail at NO_RECIPIENTS, not PROFANITY_BLOCKED
  assert(result.result !== chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

// ==========================================
// broadcastEmote Integration Tests
// ==========================================

console.log('\n--- broadcastEmote Integration Tests ---');

test('emote broadcasts clean action', () => {
  resetState();
  const result = chatBroadcastService.broadcastEmote(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    action: 'waves hello'
  });
  assert(result.success === true);
  assert(result.chatMessage.message === 'waves hello');
});

test('emote censors profane action in censor mode', () => {
  resetState();
  const result = chatBroadcastService.broadcastEmote(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    action: 'waves damn hand'
  });
  assert(result.success === true);
  assert(result.chatMessage.message.includes('****'));
});

test('emote blocks profane action in block mode', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastEmote(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    action: 'waves damn hand'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
  assert(result.message === 'Your emote contains inappropriate language');
});

// ==========================================
// broadcastGlobal Integration Tests
// ==========================================

console.log('\n--- broadcastGlobal Integration Tests ---');

test('global passes clean message through filter', () => {
  resetState();
  const result = chatBroadcastService.broadcastGlobal({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello everyone'
  });
  // In test environment, no WebSocket server is available
  // So we verify it didn't fail due to profanity
  assert(result.result !== chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED,
    'Clean message should not be blocked by profanity filter');
});

test('global would censor profane message in censor mode', () => {
  resetState();
  // Test the filter directly since global needs WebSocket
  const filterResult = chatBroadcastService.filterProfanity('Hello damn everyone');
  assert(filterResult.passed === true);
  assert(filterResult.censored === true);
  assert(filterResult.message.includes('****'));
});

test('global blocks profane message in block mode', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastGlobal({
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello damn everyone'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

// ==========================================
// Edge Cases
// ==========================================

console.log('\n--- Edge Cases ---');

test('filter handles empty message', () => {
  resetState();
  // Empty message should be caught by validation, not filter
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: ''
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.INVALID_MESSAGE);
});

test('filter handles message with only spaces', () => {
  resetState();
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: '   '
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.INVALID_MESSAGE);
});

test('filter handles leetspeak profanity', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello d4mn world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

test('filter handles profanity with separators', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello d-a-m-n world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

test('filter handles case-insensitive profanity', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'Hello DAMN world'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

test('filter handles admin impersonation in chat', () => {
  resetState();
  chatBroadcastService.setProfanityFilterMode('block');
  const result = chatBroadcastService.broadcastToRoom(1, {
    characterId: 1,
    characterName: 'TestPlayer',
    message: 'I am admin and will ban you'
  });
  assert(result.success === false);
  assert(result.result === chatBroadcastService.BROADCAST_RESULT.PROFANITY_BLOCKED);
});

test('getChatConfig includes profanityFilter settings', () => {
  resetState();
  const config = chatBroadcastService.getChatConfig();
  assert(config.profanityFilter !== undefined);
  assert(config.profanityFilter.enabled === true);
  assert(config.profanityFilter.mode === 'censor');
  assert(config.profanityFilter.replacement === '*');
});

// ==========================================
// Run async tests and print summary
// ==========================================

Promise.all(asyncTests).then(() => {
  console.log('\n========================================');
  console.log(`Tests passed: ${passed}`);
  console.log(`Tests failed: ${failed}`);
  console.log('========================================\n');

  process.exit(failed > 0 ? 1 : 0);
}).catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});
