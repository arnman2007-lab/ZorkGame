/**
 * Tests for Guild Service
 * Covers: guild creation, validation, uniqueness, lookups, disband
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

function assertNotNull(val, message) {
  if (val === null || val === undefined) throw new Error(message || 'Expected non-null value');
}

function setup() {
  guildService.reset();
}

console.log('\n=== Guild Service Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('exports GUILD_STATES', () => {
  const s = guildService.GUILD_STATES;
  assert(s.ACTIVE === 'active');
  assert(s.DISBANDED === 'disbanded');
});

test('exports GUILD_RESULTS', () => {
  const r = guildService.GUILD_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.ALREADY_IN_GUILD === 'already_in_guild');
  assert(r.GUILD_NOT_FOUND === 'guild_not_found');
  assert(r.NOT_GUILD_LEADER === 'not_guild_leader');
  assert(r.INVALID_GUILD_NAME === 'invalid_guild_name');
  assert(r.INVALID_GUILD_TAG === 'invalid_guild_tag');
  assert(r.NAME_TAKEN === 'name_taken');
  assert(r.TAG_TAKEN === 'tag_taken');
});

test('exports GUILD_EVENTS', () => {
  const e = guildService.GUILD_EVENTS;
  assert(e.GUILD_CREATED === 'guild_created');
  assert(e.GUILD_DISBANDED === 'guild_disbanded');
  assert(e.MEMBER_JOINED === 'member_joined');
  assert(e.MEMBER_LEFT === 'member_left');
  assert(e.MEMBER_KICKED === 'member_kicked');
  assert(e.LEADER_CHANGED === 'leader_changed');
});

test('exports DEFAULT_RANKS with 3 default ranks', () => {
  const ranks = guildService.DEFAULT_RANKS;
  assert(Array.isArray(ranks));
  assert(ranks.length === 3);
  assertEqual(ranks[0].rankName, 'Guild Master');
  assertEqual(ranks[1].rankName, 'Officer');
  assertEqual(ranks[2].rankName, 'Member');
});

test('exports all required functions', () => {
  const fns = ['createGuild', 'disbandGuild', 'validateGuildName', 'validateGuildTag',
    'validateRequirements', 'isCharacterInGuild', 'getCharacterGuild', 'getGuildById',
    'getGuildByName', 'getGuildByTag', 'getActiveGuilds', 'getActiveGuildCount',
    'getGuildMembers', 'configure', 'getConfig', 'getStats', 'reset', 'on', 'off',
    'formatGuildStatus', 'generateGuildId', '_publicGuild', '_registerTestGuild'];
  for (const fn of fns) {
    assert(typeof guildService[fn] === 'function', `Missing function: ${fn}`);
  }
});

// ==========================================
// validateGuildName Tests
// ==========================================

console.log('\n--- validateGuildName Tests ---');

test('valid name passes', () => {
  const r = guildService.validateGuildName('Knights of the Round');
  assert(r.valid, r.error);
});

test('rejects empty string', () => {
  assert(!guildService.validateGuildName('').valid);
});

test('rejects null', () => {
  assert(!guildService.validateGuildName(null).valid);
});

test('rejects too short name (1 char)', () => {
  assert(!guildService.validateGuildName('A').valid);
});

test('rejects name over 100 chars', () => {
  assert(!guildService.validateGuildName('A'.repeat(101)).valid);
});

test('accepts name at min length (2 chars)', () => {
  assert(guildService.validateGuildName('AB').valid);
});

test('accepts name at max length (100 chars)', () => {
  assert(guildService.validateGuildName('A'.repeat(100)).valid);
});

test('rejects name with special chars', () => {
  assert(!guildService.validateGuildName('Guild@Name').valid);
});

test('accepts name with apostrophe and hyphen', () => {
  assert(guildService.validateGuildName("King's Guard").valid);
  assert(guildService.validateGuildName('Iron-Wolves').valid);
});

// ==========================================
// validateGuildTag Tests
// ==========================================

console.log('\n--- validateGuildTag Tests ---');

test('valid tag passes', () => {
  assert(guildService.validateGuildTag('KGT').valid);
});

test('rejects empty tag', () => {
  assert(!guildService.validateGuildTag('').valid);
});

test('rejects null tag', () => {
  assert(!guildService.validateGuildTag(null).valid);
});

test('rejects tag too short (1 char)', () => {
  assert(!guildService.validateGuildTag('A').valid);
});

test('rejects tag over 10 chars', () => {
  assert(!guildService.validateGuildTag('ABCDEFGHIJK').valid);
});

test('accepts tag at min length (2 chars)', () => {
  assert(guildService.validateGuildTag('AB').valid);
});

test('accepts tag at max length (10 chars)', () => {
  assert(guildService.validateGuildTag('ABCDE12345').valid);
});

test('rejects tag with spaces', () => {
  assert(!guildService.validateGuildTag('AB C').valid);
});

test('rejects tag with special chars', () => {
  assert(!guildService.validateGuildTag('K-GT').valid);
});

// ==========================================
// validateRequirements Tests
// ==========================================

console.log('\n--- validateRequirements Tests ---');

test('null requirements is valid', () => {
  const r = guildService.validateRequirements(null);
  assert(r.valid);
  assert(r.requirements === null);
});

test('undefined requirements is valid', () => {
  assert(guildService.validateRequirements(undefined).valid);
});

test('empty object is valid (returns null)', () => {
  const r = guildService.validateRequirements({});
  assert(r.valid);
  assert(r.requirements === null);
});

test('valid minLevel is accepted', () => {
  const r = guildService.validateRequirements({ minLevel: 10 });
  assert(r.valid);
  assertEqual(r.requirements.minLevel, 10);
});

test('invalid minLevel (float) is rejected', () => {
  assert(!guildService.validateRequirements({ minLevel: 10.5 }).valid);
});

test('invalid minLevel (0) is rejected', () => {
  assert(!guildService.validateRequirements({ minLevel: 0 }).valid);
});

test('valid minExperience is accepted', () => {
  const r = guildService.validateRequirements({ minExperience: 1000 });
  assert(r.valid);
  assertEqual(r.requirements.minExperience, 1000);
});

test('applicationRequired boolean is accepted', () => {
  const r = guildService.validateRequirements({ applicationRequired: true });
  assert(r.valid);
  assertEqual(r.requirements.applicationRequired, true);
});

test('invalid applicationRequired (string) is rejected', () => {
  assert(!guildService.validateRequirements({ applicationRequired: 'yes' }).valid);
});

test('array requirements are rejected', () => {
  assert(!guildService.validateRequirements([]).valid);
});

// ==========================================
// createGuild Tests
// ==========================================

console.log('\n--- createGuild Tests ---');

test('successfully creates a guild', () => {
  setup();
  const r = guildService.createGuild(1, {
    name: 'Knights of Valor',
    tag: 'KOV',
    leaderData: { name: 'Arthur' }
  });
  assert(r.success, r.error);
  assertNotNull(r.guildId);
  assertEqual(r.guild.name, 'Knights of Valor');
  assertEqual(r.guild.tag, 'KOV');
});

test('tag is stored uppercased', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Mystic Order', tag: 'mso', leaderData: { name: 'Merlin' } });
  assert(r.success, r.error);
  assertEqual(r.guild.tag, 'MSO');
});

test('leader is added as first member with Guild Master rank', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Iron Fist', tag: 'IF', leaderData: { name: 'Bob' } });
  assert(r.success, r.error);
  assertEqual(r.guild.members.length, 1);
  assertEqual(r.guild.members[0].characterId, 1);
  assertEqual(r.guild.members[0].rankName, 'Guild Master');
});

test('3 default ranks are created', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Shadow Clan', tag: 'SC', leaderData: { name: 'Ninja' } });
  assert(r.success, r.error);
  assertEqual(r.guild.ranks.length, 3);
  assertEqual(r.guild.ranks[0].rankName, 'Guild Master');
  assertEqual(r.guild.ranks[1].rankName, 'Officer');
  assertEqual(r.guild.ranks[2].rankName, 'Member');
});

test('leader is tracked in characterGuildMap', () => {
  setup();
  guildService.createGuild(1, { name: 'Blazing Sun', tag: 'BS', leaderData: { name: 'Leo' } });
  assert(guildService.isCharacterInGuild(1));
});

test('guild fires GUILD_CREATED event', () => {
  setup();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.GUILD_CREATED, () => { fired = true; });
  guildService.createGuild(1, { name: 'Fire Guild', tag: 'FG', leaderData: { name: 'Pyro' } });
  assert(fired);
});

test('fails with invalid character ID', () => {
  setup();
  const r = guildService.createGuild(-1, { name: 'Test', tag: 'TST' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails when character already in guild', () => {
  setup();
  guildService.createGuild(1, { name: 'First Guild', tag: 'FG1', leaderData: { name: 'Hero' } });
  const r = guildService.createGuild(1, { name: 'Second Guild', tag: 'SG2', leaderData: { name: 'Hero' } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.ALREADY_IN_GUILD);
});

test('fails with invalid guild name', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'A', tag: 'TST' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_GUILD_NAME);
});

test('fails with invalid guild tag', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Valid Name', tag: 'A' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_GUILD_TAG);
});

test('fails with duplicate name', () => {
  setup();
  guildService.createGuild(1, { name: 'Iron Legion', tag: 'IL1', leaderData: { name: 'Alpha' } });
  const r = guildService.createGuild(2, { name: 'Iron Legion', tag: 'IL2', leaderData: { name: 'Beta' } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NAME_TAKEN);
});

test('name uniqueness check is case-insensitive', () => {
  setup();
  guildService.createGuild(1, { name: 'Iron Legion', tag: 'IL1', leaderData: { name: 'Alpha' } });
  const r = guildService.createGuild(2, { name: 'IRON LEGION', tag: 'IL2', leaderData: { name: 'Beta' } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NAME_TAKEN);
});

test('fails with duplicate tag', () => {
  setup();
  guildService.createGuild(1, { name: 'Guild One', tag: 'TST', leaderData: { name: 'Alpha' } });
  const r = guildService.createGuild(2, { name: 'Guild Two', tag: 'tst', leaderData: { name: 'Beta' } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.TAG_TAKEN);
});

test('fails with invalid requirements', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Req Guild', tag: 'RQ', requirements: { minLevel: 0 } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_REQUIREMENTS);
});

test('accepts valid requirements', () => {
  setup();
  const r = guildService.createGuild(1, {
    name: 'Elite Order',
    tag: 'EO',
    requirements: { minLevel: 20, applicationRequired: true },
    leaderData: { name: 'Boss' }
  });
  assert(r.success, r.error);
  assertEqual(r.guild.requirements.minLevel, 20);
  assertEqual(r.guild.requirements.applicationRequired, true);
});

test('description is stored trimmed', () => {
  setup();
  const r = guildService.createGuild(1, {
    name: 'Desc Guild',
    tag: 'DG',
    description: '  A fine guild  ',
    leaderData: { name: 'Desc' }
  });
  assert(r.success, r.error);
  assertEqual(r.guild.description, 'A fine guild');
});

test('guild level starts at 1', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Level Guild', tag: 'LG', leaderData: { name: 'Guy' } });
  assertEqual(r.guild.level, 1);
  assertEqual(r.guild.experience, 0);
});

// ==========================================
// Lookup Tests
// ==========================================

console.log('\n--- Lookup Tests ---');

test('getGuildById returns guild', () => {
  setup();
  const r = guildService.createGuild(1, { name: 'Lookup Guild', tag: 'LU', leaderData: { name: 'Find' } });
  const guild = guildService.getGuildById(r.guildId);
  assertNotNull(guild);
  assertEqual(guild.name, 'Lookup Guild');
});

test('getGuildById returns null for unknown id', () => {
  setup();
  assert(guildService.getGuildById('guild_99999_1') === null);
});

test('getGuildByName returns guild (case-insensitive)', () => {
  setup();
  guildService.createGuild(1, { name: 'Silver Arrows', tag: 'SA', leaderData: { name: 'Robin' } });
  assertNotNull(guildService.getGuildByName('silver arrows'));
  assertNotNull(guildService.getGuildByName('SILVER ARROWS'));
});

test('getGuildByTag returns guild (case-insensitive)', () => {
  setup();
  guildService.createGuild(1, { name: 'Silver Arrows', tag: 'SA', leaderData: { name: 'Robin' } });
  assertNotNull(guildService.getGuildByTag('sa'));
  assertNotNull(guildService.getGuildByTag('SA'));
});

test('getCharacterGuild returns guild for leader', () => {
  setup();
  guildService.createGuild(1, { name: 'Hero Guild', tag: 'HG', leaderData: { name: 'Hero' } });
  const guild = guildService.getCharacterGuild(1);
  assertNotNull(guild);
  assertEqual(guild.name, 'Hero Guild');
});

test('getCharacterGuild returns null when not in guild', () => {
  setup();
  assert(guildService.getCharacterGuild(99) === null);
});

test('isCharacterInGuild returns true for member', () => {
  setup();
  guildService.createGuild(1, { name: 'Check Guild', tag: 'CG', leaderData: { name: 'Check' } });
  assert(guildService.isCharacterInGuild(1));
});

test('isCharacterInGuild returns false for non-member', () => {
  setup();
  assert(!guildService.isCharacterInGuild(999));
});

test('getActiveGuilds returns list', () => {
  setup();
  guildService.createGuild(1, { name: 'Guild A', tag: 'GA', leaderData: { name: 'A' } });
  guildService.createGuild(2, { name: 'Guild B', tag: 'GB', leaderData: { name: 'B' } });
  const guilds = guildService.getActiveGuilds();
  assertEqual(guilds.length, 2);
});

test('getActiveGuildCount returns correct count', () => {
  setup();
  guildService.createGuild(1, { name: 'One', tag: 'ONE', leaderData: { name: 'A' } });
  guildService.createGuild(2, { name: 'Two', tag: 'TWO', leaderData: { name: 'B' } });
  assertEqual(guildService.getActiveGuildCount(), 2);
});

test('getGuildMembers returns correct data', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Members Guild', tag: 'MG', leaderData: { name: 'Boss' } });
  const r = guildService.getGuildMembers(cr.guildId);
  assert(r.success);
  assertEqual(r.memberCount, 1);
  assertEqual(r.members[0].characterId, 1);
  assertEqual(r.members[0].rankName, 'Guild Master');
});

test('getGuildMembers returns error for unknown guild', () => {
  setup();
  const r = guildService.getGuildMembers('guild_99999_1');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

// ==========================================
// disbandGuild Tests
// ==========================================

console.log('\n--- disbandGuild Tests ---');

test('leader can disband the guild', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Temp Guild', tag: 'TG', leaderData: { name: 'Boss' } });
  const r = guildService.disbandGuild(cr.guildId, 1);
  assert(r.success, r.error);
  assert(!guildService.isCharacterInGuild(1));
  assert(guildService.getGuildById(cr.guildId) === null);
});

test('disband clears name from index', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Unique Name', tag: 'UN', leaderData: { name: 'Boss' } });
  guildService.disbandGuild(cr.guildId, 1);
  assert(guildService.getGuildByName('Unique Name') === null);
});

test('disband clears tag from index', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Tag Test', tag: 'TT', leaderData: { name: 'Boss' } });
  guildService.disbandGuild(cr.guildId, 1);
  assert(guildService.getGuildByTag('TT') === null);
});

test('after disband, new guild with same name can be created', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Reborn Guild', tag: 'RG1', leaderData: { name: 'A' } });
  guildService.disbandGuild(cr.guildId, 1);
  const r2 = guildService.createGuild(2, { name: 'Reborn Guild', tag: 'RG2', leaderData: { name: 'B' } });
  assert(r2.success, r2.error);
});

test('disband fails for non-leader', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Protected', tag: 'PRO', leaderData: { name: 'Boss' } });
  const r = guildService.disbandGuild(cr.guildId, 2);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_GUILD_LEADER);
});

test('disband fails for unknown guild', () => {
  setup();
  const r = guildService.disbandGuild('guild_99999_1', 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('GUILD_DISBANDED event fires on disband', () => {
  setup();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.GUILD_DISBANDED, () => { fired = true; });
  const cr = guildService.createGuild(1, { name: 'Event Guild', tag: 'EG', leaderData: { name: 'Boss' } });
  guildService.disbandGuild(cr.guildId, 1);
  assert(fired);
});

// ==========================================
// Configuration Tests
// ==========================================

console.log('\n--- Configuration Tests ---');

test('configure changes maxMembers', () => {
  setup();
  guildService.configure({ maxMembers: 50 });
  const r = guildService.createGuild(1, { name: 'Config Guild', tag: 'CFG', leaderData: { name: 'Cfg' } });
  assertEqual(r.guild.maxMembers, 50);
});

test('getConfig returns current config', () => {
  setup();
  guildService.configure({ maxMembers: 25, bankCapacity: 10 });
  const cfg = guildService.getConfig();
  assertEqual(cfg.maxMembers, 25);
  assertEqual(cfg.bankCapacity, 10);
});

test('reset restores default config', () => {
  guildService.configure({ maxMembers: 5 });
  guildService.reset();
  const cfg = guildService.getConfig();
  assertEqual(cfg.maxMembers, guildService.DEFAULT_MAX_MEMBERS);
});

// ==========================================
// Stats and Utilities
// ==========================================

console.log('\n--- Stats and Utilities ---');

test('getStats returns correct counts', () => {
  setup();
  guildService.createGuild(1, { name: 'Stat Guild', tag: 'STG', leaderData: { name: 'A' } });
  const stats = guildService.getStats();
  assertEqual(stats.activeGuilds, 1);
  assertEqual(stats.playersInGuilds, 1);
});

test('formatGuildStatus returns formatted string', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Display Guild', tag: 'DIS', leaderData: { name: 'Leader' } });
  const text = guildService.formatGuildStatus(cr.guildId);
  assert(text.includes('Display Guild'));
  assert(text.includes('DIS'));
  assert(text.includes('Leader'));
});

test('formatGuildStatus returns error for unknown guild', () => {
  setup();
  const text = guildService.formatGuildStatus('guild_99999_1');
  assert(text.includes('No guild found'));
});

test('_publicGuild omits internal fields (log)', () => {
  setup();
  const cr = guildService.createGuild(1, { name: 'Public Guild', tag: 'PG', leaderData: { name: 'Boss' } });
  const guild = guildService.getGuildById(cr.guildId);
  const pub = guildService._publicGuild(guild);
  assert(!('log' in pub));
});

test('generateGuildId returns unique IDs', () => {
  setup();
  const id1 = guildService.generateGuildId();
  const id2 = guildService.generateGuildId();
  assert(id1 !== id2);
  assert(id1.startsWith('guild_'));
});

test('_registerTestGuild registers a guild for testing', () => {
  setup();
  const guild = {
    id: 'guild_test_1',
    name: 'Test Guild',
    tag: 'TG',
    state: 'active',
    leader: { characterId: 42, characterName: 'TestLeader' },
    members: [{ characterId: 42, characterName: 'TestLeader', rankName: 'Guild Master', joinedAt: Date.now() }],
    ranks: [],
    maxMembers: 100,
    bankCapacity: 50,
    requirements: null,
    level: 1,
    experience: 0,
    createdAt: Date.now()
  };
  guildService._registerTestGuild(guild);
  assertNotNull(guildService.getGuildById('guild_test_1'));
  assert(guildService.isCharacterInGuild(42));
});

// ==========================================
// Summary
// ==========================================

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
