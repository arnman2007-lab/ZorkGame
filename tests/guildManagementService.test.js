/**
 * Tests for Guild Management Interface
 * Covers: kickGuildMember, leaveGuild
 * (promote/demote covered by guildRankSystem.test.js via setMemberRank)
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

console.log('\n=== Guild Management Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports management functions', () => {
  assert(typeof guildService.kickGuildMember === 'function', 'Missing kickGuildMember');
  assert(typeof guildService.leaveGuild === 'function', 'Missing leaveGuild');
});

// ==========================================
// kickGuildMember
// ==========================================
console.log('\n--- kickGuildMember Tests ---');

test('Guild Master can kick a Member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.kickGuildMember(guildId, 1, 2);
  assert(r.success, r.error);
  assertEqual(r.kickedId, 2);
  assertEqual(r.kickedName, 'Alice');
  assert(r.message.includes('Alice'));
});

test('kicked member is removed from guild', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.kickGuildMember(guildId, 1, 2);
  const guild = guildService.getGuildById(guildId);
  assert(!guild.members.some(m => m.characterId === 2));
});

test('kicked member removed from characterGuildMap', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.kickGuildMember(guildId, 1, 2);
  assert(!guildService.isCharacterInGuild(2));
});

test('Officer (canKick=true) can kick a Member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  addMember(guildId, 3, 'Alice', 'Member');
  const r = guildService.kickGuildMember(guildId, 2, 3);
  assert(r.success, r.error);
});

test('emits MEMBER_KICKED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.MEMBER_KICKED, () => { fired = true; });
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.kickGuildMember(guildId, 1, 2);
  assert(fired);
});

test('kick posts system message to chat', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.kickGuildMember(guildId, 1, 2);
  const guild = guildService.getGuildById(guildId);
  const kickMsg = guild.chatLog.find(m => m.messageType === 'kick');
  assert(kickMsg !== undefined);
  assert(kickMsg.message.includes('Alice'));
});

test('cannot kick self', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.kickGuildMember(guildId, 1, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.CANNOT_TARGET_SELF);
});

test('cannot kick Guild Master', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  const r = guildService.kickGuildMember(guildId, 2, 1); // Officer tries to kick GM
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER);
});

test('Member (canKick=false) cannot kick', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  addMember(guildId, 3, 'Bob', 'Member');
  const r = guildService.kickGuildMember(guildId, 2, 3);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_KICK_PERMISSION);
});

test('Officer cannot kick another Officer (equal rank)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  addMember(guildId, 3, 'Carol', 'Officer');
  const r = guildService.kickGuildMember(guildId, 2, 3);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
});

test('fails for non-member target', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.kickGuildMember(guildId, 1, 99);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for non-member actor', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.kickGuildMember(guildId, 99, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.kickGuildMember('guild_99999_1', 1, 2);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.kickGuildMember('g1', 0, 2);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails for invalid target ID', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.kickGuildMember(guildId, 1, 0);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// leaveGuild
// ==========================================
console.log('\n--- leaveGuild Tests ---');

test('Member can leave the guild', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.leaveGuild(guildId, 2);
  assert(r.success, r.error);
  assert(!r.disbanded);
  assert(r.message.includes('left'));
});

test('leaving member is removed from guild', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.leaveGuild(guildId, 2);
  const guild = guildService.getGuildById(guildId);
  assert(!guild.members.some(m => m.characterId === 2));
});

test('leaving member removed from characterGuildMap', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.leaveGuild(guildId, 2);
  assert(!guildService.isCharacterInGuild(2));
});

test('emits MEMBER_LEFT event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.MEMBER_LEFT, () => { fired = true; });
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.leaveGuild(guildId, 2);
  assert(fired);
});

test('leave posts system message to chat', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.leaveGuild(guildId, 2);
  const guild = guildService.getGuildById(guildId);
  const leaveMsg = guild.chatLog.find(m => m.messageType === 'leave');
  assert(leaveMsg !== undefined);
  assert(leaveMsg.message.includes('Alice'));
});

test('Guild Master cannot leave with members remaining', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.leaveGuild(guildId, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_GUILD_LEADER);
});

test('Guild Master can leave if sole member (disbands)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.leaveGuild(guildId, 1);
  assert(r.success, r.error);
  assert(r.disbanded);
});

test('guild is disbanded when last member leaves', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.leaveGuild(guildId, 1);
  const guild = guildService.getGuildById(guildId);
  assert(guild === null || guild === undefined);
});

test('disbanded via leave emits GUILD_DISBANDED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.GUILD_DISBANDED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.leaveGuild(guildId, 1);
  assert(fired);
});

test('Officer leaving does not disband guild', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  const r = guildService.leaveGuild(guildId, 2);
  assert(r.success, r.error);
  assert(!r.disbanded);
  // Guild still exists
  const guild = guildService.getGuildById(guildId);
  assert(guild !== null && guild !== undefined);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.leaveGuild(guildId, 99);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.leaveGuild('guild_99999_1', 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.leaveGuild('g1', 0);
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
