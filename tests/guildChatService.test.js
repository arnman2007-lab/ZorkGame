/**
 * Tests for Guild Chat Channel
 * Covers: sendGuildMessage, getGuildChatHistory, addSystemGuildMessage
 */

const guildService = require('../server/services/guildService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Helper: create a guild
function createTestGuild(leaderId = 1, name = 'Test Guild', tag = 'TG') {
  const r = guildService.createGuild(leaderId, { name, tag, leaderData: { name: `Leader${leaderId}` } });
  if (!r.success) throw new Error(`createGuild failed: ${r.error}`);
  return r.guildId;
}

// Helper: add a member directly
function addMember(guildId, characterId, characterName, rankName = 'Member') {
  const guild = guildService.getGuildById(guildId);
  guild.members.push({ characterId, characterName, rankName, joinedAt: Date.now() });
  guildService._registerTestGuild(guild);
}

console.log('\n=== Guild Chat Service Tests ===\n');

// ==========================================
// Exports and Constants
// ==========================================
console.log('--- Export Tests ---');

test('exports chat functions', () => {
  const fns = ['sendGuildMessage', 'getGuildChatHistory', 'addSystemGuildMessage'];
  for (const fn of fns) assert(typeof guildService[fn] === 'function', `Missing: ${fn}`);
});

test('exports VALID_MESSAGE_TYPES', () => {
  assert(Array.isArray(guildService.VALID_MESSAGE_TYPES));
  assert(guildService.VALID_MESSAGE_TYPES.includes('chat'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('system'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('join'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('leave'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('kick'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('promote'));
  assert(guildService.VALID_MESSAGE_TYPES.includes('demote'));
});

test('exports chat result codes', () => {
  const r = guildService.GUILD_RESULTS;
  assert(r.MESSAGE_EMPTY === 'message_empty');
  assert(r.MESSAGE_TOO_LONG === 'message_too_long');
  assert(r.PROFANITY_DETECTED === 'profanity_detected');
  assert(r.INVALID_MESSAGE_TYPE === 'invalid_message_type');
});

test('exports chat events', () => {
  const e = guildService.GUILD_EVENTS;
  assert(e.MESSAGE_SENT === 'message_sent');
  assert(e.SYSTEM_MESSAGE === 'system_message');
});

test('exports chat constants', () => {
  assert(typeof guildService.DEFAULT_MAX_CHAT_MESSAGE_LENGTH === 'number');
  assert(guildService.DEFAULT_MAX_CHAT_MESSAGE_LENGTH > 0);
  assert(typeof guildService.DEFAULT_MAX_CHAT_LOG_SIZE === 'number');
  assert(guildService.DEFAULT_MAX_CHAT_LOG_SIZE > 0);
});

test('new guild starts with empty chatLog', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const guild = guildService.getGuildById(guildId);
  assert(Array.isArray(guild.chatLog));
  assertEqual(guild.chatLog.length, 0);
});

// ==========================================
// sendGuildMessage
// ==========================================
console.log('\n--- sendGuildMessage Tests ---');

test('member can send a message', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.sendGuildMessage(guildId, 1, 'Hello guild!');
  assert(r.success, r.error);
  assert(r.messageId.startsWith('gchat_'));
  assertEqual(r.message, 'Hello guild!');
});

test('message appears in guild chatLog', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Test message');
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog.length, 1);
  assertEqual(guild.chatLog[0].message, 'Test message');
  assertEqual(guild.chatLog[0].messageType, 'chat');
  assertEqual(guild.chatLog[0].characterId, 1);
});

test('message includes characterName', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Hello!');
  const guild = guildService.getGuildById(guildId);
  assert(guild.chatLog[0].characterName === 'Leader1');
});

test('message is trimmed', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, '  Hello!  ');
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog[0].message, 'Hello!');
});

test('Officer member can send a message', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  const r = guildService.sendGuildMessage(guildId, 2, 'Hi from officer');
  assert(r.success, r.error);
});

test('emits MESSAGE_SENT event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.MESSAGE_SENT, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Hello!');
  assert(fired);
});

test('message IDs are unique', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r1 = guildService.sendGuildMessage(guildId, 1, 'First');
  const r2 = guildService.sendGuildMessage(guildId, 1, 'Second');
  assert(r1.messageId !== r2.messageId);
});

test('fails for empty message', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.sendGuildMessage(guildId, 1, '');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.MESSAGE_EMPTY);
});

test('fails for whitespace-only message', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.sendGuildMessage(guildId, 1, '   ');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.MESSAGE_EMPTY);
});

test('fails for message exceeding max length', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const longMsg = 'a'.repeat(guildService.DEFAULT_MAX_CHAT_MESSAGE_LENGTH + 1);
  const r = guildService.sendGuildMessage(guildId, 1, longMsg);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.MESSAGE_TOO_LONG);
});

test('allows message exactly at max length', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const maxMsg = 'a'.repeat(guildService.DEFAULT_MAX_CHAT_MESSAGE_LENGTH);
  const r = guildService.sendGuildMessage(guildId, 1, maxMsg);
  assert(r.success, r.error);
});

test('fails for profanity', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.sendGuildMessage(guildId, 1, 'You are a fucking idiot');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.PROFANITY_DETECTED);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.sendGuildMessage(guildId, 99, 'Hello');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.sendGuildMessage('guild_99999_1', 1, 'Hello');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.sendGuildMessage('g1', 0, 'Hello');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('old messages trimmed when log exceeds maxChatLogSize', () => {
  guildService.reset();
  guildService.configure({ maxChatLogSize: 3 });
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Msg 1');
  guildService.sendGuildMessage(guildId, 1, 'Msg 2');
  guildService.sendGuildMessage(guildId, 1, 'Msg 3');
  guildService.sendGuildMessage(guildId, 1, 'Msg 4');
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog.length, 3);
  assertEqual(guild.chatLog[0].message, 'Msg 2'); // oldest remaining
  assertEqual(guild.chatLog[2].message, 'Msg 4'); // newest
});

// ==========================================
// addSystemGuildMessage
// ==========================================
console.log('\n--- addSystemGuildMessage Tests ---');

test('can add a system message', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.addSystemGuildMessage(guildId, 'Alice has joined the guild.', 'join', 2);
  assert(r.success, r.error);
  assert(r.messageId.startsWith('gchat_'));
});

test('system message appears in chatLog', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.addSystemGuildMessage(guildId, 'Alice has joined the guild.', 'join', 2);
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog.length, 1);
  assertEqual(guild.chatLog[0].messageType, 'join');
  assertEqual(guild.chatLog[0].characterId, 2);
});

test('default message type is system', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.addSystemGuildMessage(guildId, 'Guild leveled up!');
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog[0].messageType, 'system');
});

test('system message with no characterId has null characterId', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.addSystemGuildMessage(guildId, 'A system event occurred.');
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.chatLog[0].characterId, null);
});

test('emits SYSTEM_MESSAGE event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.SYSTEM_MESSAGE, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.addSystemGuildMessage(guildId, 'System event.');
  assert(fired);
});

test('all valid message types accepted', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  for (const t of guildService.VALID_MESSAGE_TYPES) {
    const r = guildService.addSystemGuildMessage(guildId, `Event: ${t}`, t);
    assert(r.success, `Failed for type ${t}: ${r.error}`);
  }
});

test('fails for invalid message type', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.addSystemGuildMessage(guildId, 'Test', 'invalid_type');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_MESSAGE_TYPE);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.addSystemGuildMessage('guild_99999_1', 'Test', 'system');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

// ==========================================
// getGuildChatHistory
// ==========================================
console.log('\n--- getGuildChatHistory Tests ---');

test('member can view chat history', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Hello!');
  const r = guildService.getGuildChatHistory(guildId, 1);
  assert(r.success, r.error);
  assertEqual(r.messages.length, 1);
  assertEqual(r.messages[0].message, 'Hello!');
});

test('messages returned most recent first', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'First');
  guildService.sendGuildMessage(guildId, 1, 'Second');
  guildService.sendGuildMessage(guildId, 1, 'Third');
  const r = guildService.getGuildChatHistory(guildId, 1);
  assertEqual(r.messages[0].message, 'Third');
  assertEqual(r.messages[2].message, 'First');
});

test('returns total message count', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'A');
  guildService.sendGuildMessage(guildId, 1, 'B');
  guildService.addSystemGuildMessage(guildId, 'System event');
  const r = guildService.getGuildChatHistory(guildId, 1);
  assertEqual(r.total, 3);
});

test('limit option works', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  for (let i = 1; i <= 10; i++) {
    guildService.sendGuildMessage(guildId, 1, `Msg ${i}`);
  }
  const r = guildService.getGuildChatHistory(guildId, 1, { limit: 5 });
  assertEqual(r.messages.length, 5);
  assertEqual(r.messages[0].message, 'Msg 10'); // most recent
});

test('messageType filter works', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Chat message');
  guildService.addSystemGuildMessage(guildId, 'System event', 'join');
  const r = guildService.getGuildChatHistory(guildId, 1, { messageType: 'chat' });
  assert(r.success);
  assertEqual(r.messages.length, 1);
  assertEqual(r.messages[0].messageType, 'chat');
});

test('filter returns empty when no match', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.sendGuildMessage(guildId, 1, 'Hello');
  const r = guildService.getGuildChatHistory(guildId, 1, { messageType: 'kick' });
  assert(r.success);
  assertEqual(r.messages.length, 0);
});

test('fails for invalid message type filter', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildChatHistory(guildId, 1, { messageType: 'gossip' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_MESSAGE_TYPE);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildChatHistory(guildId, 99);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.getGuildChatHistory('guild_99999_1', 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.getGuildChatHistory('g1', 0);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
