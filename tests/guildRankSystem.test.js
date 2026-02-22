/**
 * Tests for Guild Rank / Role System
 * Covers: validatePermissions, hasPermission, getGuildRanks, getGuildRank,
 *         createGuildRank, deleteGuildRank, updateGuildRank, setMemberRank, getMemberRank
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

// Helper: create a guild, return guildId (leaderId = 1)
function createTestGuild(leaderId = 1, name = 'Test Guild', tag = 'TG') {
  const r = guildService.createGuild(leaderId, { name, tag, leaderData: { name: `Leader${leaderId}` } });
  if (!r.success) throw new Error(`createGuild failed: ${r.error}`);
  return r.guildId;
}

// Helper: add a member directly with a specified rank
function addMember(guildId, characterId, characterName, rankName = 'Member') {
  const guild = guildService.getGuildById(guildId);
  guild.members.push({ characterId, characterName, rankName, joinedAt: Date.now() });
  guildService._registerTestGuild(guild);
}

console.log('\n=== Guild Rank System Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports VALID_PERMISSIONS array', () => {
  assert(Array.isArray(guildService.VALID_PERMISSIONS));
  assert(guildService.VALID_PERMISSIONS.includes('canInvite'));
  assert(guildService.VALID_PERMISSIONS.includes('canKick'));
  assert(guildService.VALID_PERMISSIONS.includes('canPromote'));
  assert(guildService.VALID_PERMISSIONS.includes('canDemote'));
  assert(guildService.VALID_PERMISSIONS.includes('canBank'));
  assert(guildService.VALID_PERMISSIONS.includes('canManage'));
  assert(guildService.VALID_PERMISSIONS.includes('canDisband'));
});

test('exports all rank functions', () => {
  const fns = ['validatePermissions', 'hasPermission', 'getGuildRanks', 'getGuildRank',
    'createGuildRank', 'deleteGuildRank', 'updateGuildRank', 'setMemberRank', 'getMemberRank'];
  for (const fn of fns) assert(typeof guildService[fn] === 'function', `Missing: ${fn}`);
});

test('GUILD_RESULTS has rank codes', () => {
  const r = guildService.GUILD_RESULTS;
  assert(r.RANK_NOT_FOUND === 'rank_not_found');
  assert(r.RANK_ALREADY_EXISTS === 'rank_already_exists');
  assert(r.CANNOT_MODIFY_GUILD_MASTER === 'cannot_modify_guild_master');
  assert(r.RANK_HAS_MEMBERS === 'rank_has_members');
  assert(r.INVALID_RANK_ORDER === 'invalid_rank_order');
  assert(r.INSUFFICIENT_RANK === 'insufficient_rank');
  assert(r.INVALID_PERMISSIONS === 'invalid_permissions');
  assert(r.NO_MANAGE_PERMISSION === 'no_manage_permission');
  assert(r.NO_PROMOTE_PERMISSION === 'no_promote_permission');
  assert(r.NO_DEMOTE_PERMISSION === 'no_demote_permission');
});

test('GUILD_EVENTS has rank events', () => {
  const e = guildService.GUILD_EVENTS;
  assert(e.RANK_CREATED === 'rank_created');
  assert(e.RANK_DELETED === 'rank_deleted');
  assert(e.RANK_UPDATED === 'rank_updated');
  assert(e.RANK_CHANGED === 'rank_changed');
});

// ==========================================
// validatePermissions
// ==========================================
console.log('\n--- validatePermissions Tests ---');

test('valid permissions object passes', () => {
  const r = guildService.validatePermissions({ canInvite: true, canKick: false });
  assert(r.valid, r.error);
  assertEqual(r.permissions.canInvite, true);
  assertEqual(r.permissions.canKick, false);
});

test('empty object is valid', () => {
  assert(guildService.validatePermissions({}).valid);
});

test('unknown key is rejected', () => {
  const r = guildService.validatePermissions({ canFly: true });
  assert(!r.valid);
  assert(r.error.includes('canFly'));
});

test('non-boolean value is rejected', () => {
  const r = guildService.validatePermissions({ canInvite: 1 });
  assert(!r.valid);
});

test('array is rejected', () => {
  assert(!guildService.validatePermissions([]).valid);
});

test('null is rejected', () => {
  assert(!guildService.validatePermissions(null).valid);
});

// ==========================================
// hasPermission
// ==========================================
console.log('\n--- hasPermission Tests ---');

test('Guild Master has all permissions', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  assert(guildService.hasPermission(guildId, 1, 'canInvite'));
  assert(guildService.hasPermission(guildId, 1, 'canKick'));
  assert(guildService.hasPermission(guildId, 1, 'canManage'));
  assert(guildService.hasPermission(guildId, 1, 'canDisband'));
});

test('Member has no permissions by default', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  assert(!guildService.hasPermission(guildId, 2, 'canInvite'));
  assert(!guildService.hasPermission(guildId, 2, 'canKick'));
  assert(!guildService.hasPermission(guildId, 2, 'canManage'));
});

test('Officer has canInvite and canKick but not canManage', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  assert(guildService.hasPermission(guildId, 2, 'canInvite'));
  assert(guildService.hasPermission(guildId, 2, 'canKick'));
  assert(!guildService.hasPermission(guildId, 2, 'canManage'));
});

test('hasPermission returns false for unknown guild', () => {
  guildService.reset();
  assert(!guildService.hasPermission('guild_99999_1', 1, 'canInvite'));
});

test('hasPermission returns false for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  assert(!guildService.hasPermission(guildId, 99, 'canInvite'));
});

// ==========================================
// getGuildRanks
// ==========================================
console.log('\n--- getGuildRanks Tests ---');

test('returns 3 default ranks for new guild', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildRanks(guildId);
  assert(r.success, r.error);
  assertEqual(r.ranks.length, 3);
});

test('ranks are ordered by rankOrder', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildRanks(guildId);
  assertEqual(r.ranks[0].rankOrder, 0);
  assertEqual(r.ranks[1].rankOrder, 1);
  assertEqual(r.ranks[2].rankOrder, 2);
});

test('memberCount is correct for each rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.getGuildRanks(guildId);
  const memberRank = r.ranks.find(rk => rk.rankName === 'Member');
  assertEqual(memberRank.memberCount, 1);
  const gmRank = r.ranks.find(rk => rk.rankName === 'Guild Master');
  assertEqual(gmRank.memberCount, 1);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.getGuildRanks('guild_99999_1');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

// ==========================================
// getGuildRank
// ==========================================
console.log('\n--- getGuildRank Tests ---');

test('returns specific rank by name', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildRank(guildId, 'Guild Master');
  assert(r.success, r.error);
  assertEqual(r.rank.rankOrder, 0);
  assert(r.rank.permissions.canDisband === true);
});

test('fails for unknown rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildRank(guildId, 'Archmage');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_NOT_FOUND);
});

// ==========================================
// createGuildRank
// ==========================================
console.log('\n--- createGuildRank Tests ---');

test('Guild Master can create a new rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'Veteran', 3);
  assert(r.success, r.error);
  assertEqual(r.rank.rankName, 'Veteran');
  assertEqual(r.rank.rankOrder, 3);
});

test('new rank appears in getGuildRanks', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 3);
  const ranks = guildService.getGuildRanks(guildId);
  assert(ranks.ranks.some(r => r.rankName === 'Veteran'));
});

test('new rank is sorted correctly', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 3);
  const ranks = guildService.getGuildRanks(guildId);
  // Should be: GM(0), Officer(1), Member(2), Veteran(3)
  assertEqual(ranks.ranks[3].rankName, 'Veteran');
});

test('permissions default to all false when not specified', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Initiate', 5);
  const r = guildService.getGuildRank(guildId, 'Initiate');
  assert(r.rank.permissions.canInvite === false);
  assert(r.rank.permissions.canKick === false);
});

test('permissions are applied when provided', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Recruiter', 5, { canInvite: true });
  const r = guildService.getGuildRank(guildId, 'Recruiter');
  assert(r.rank.permissions.canInvite === true);
  assert(r.rank.permissions.canKick === false);
});

test('emits RANK_CREATED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.RANK_CREATED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 5);
  assert(fired);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.createGuildRank('g1', 0, 'Test', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 99, 'Test', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails when actor lacks canManage permission (Member)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.createGuildRank(guildId, 2, 'Newrank', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_MANAGE_PERMISSION);
});

test('fails for duplicate rank name', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'Member', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_ALREADY_EXISTS);
});

test('fails for rank name conflict (case-insensitive)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'MEMBER', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_ALREADY_EXISTS);
});

test('fails for duplicate rankOrder', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'NewRank', 2); // 2 = Member
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_RANK_ORDER);
});

test('fails for rankOrder = 0', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'GodRank', 0);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_RANK_ORDER);
});

test('fails when actor without canManage tries to create rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer'); // Officer has no canManage
  const r = guildService.createGuildRank(guildId, 2, 'SuperOfficer', 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_MANAGE_PERMISSION);
});

test('fails when creating rank at or above own authority (canManage actor)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  // Give Member canManage via updateGuildRank, then test INSUFFICIENT_RANK
  guildService.createGuildRank(guildId, 1, 'Manager', 3, { canManage: true });
  addMember(guildId, 2, 'Bob', 'Manager'); // rankOrder=3
  // Manager (order=3) tries to create rank at order 3 (equal to own) -> INSUFFICIENT_RANK (authority check fires first)
  const r1 = guildService.createGuildRank(guildId, 2, 'NewRank', 3);
  assert(!r1.success);
  assertEqual(r1.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
  // Manager tries to create rank at order 2 (above own) -> INSUFFICIENT_RANK
  const r2 = guildService.createGuildRank(guildId, 2, 'SuperRank', 2);
  assert(!r2.success);
  assertEqual(r2.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
});

test('fails for invalid permissions', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.createGuildRank(guildId, 1, 'Test', 5, { canFly: true });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_PERMISSIONS);
});

// ==========================================
// deleteGuildRank
// ==========================================
console.log('\n--- deleteGuildRank Tests ---');

test('Guild Master can delete a non-essential rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 5);
  const r = guildService.deleteGuildRank(guildId, 1, 'Veteran');
  assert(r.success, r.error);
  assert(!guildService.getGuildRanks(guildId).ranks.some(rk => rk.rankName === 'Veteran'));
});

test('members of deleted rank are reassigned to Member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 5);
  addMember(guildId, 2, 'Alice', 'Veteran');
  guildService.deleteGuildRank(guildId, 1, 'Veteran');
  const guild = guildService.getGuildById(guildId);
  const alice = guild.members.find(m => m.characterId === 2);
  assertEqual(alice.rankName, 'Member');
});

test('delete result includes reassigned array', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 5);
  addMember(guildId, 2, 'Alice', 'Veteran');
  const r = guildService.deleteGuildRank(guildId, 1, 'Veteran');
  assert(r.reassigned.includes(2));
});

test('emits RANK_DELETED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.RANK_DELETED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.createGuildRank(guildId, 1, 'Veteran', 5);
  guildService.deleteGuildRank(guildId, 1, 'Veteran');
  assert(fired);
});

test('cannot delete Guild Master rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.deleteGuildRank(guildId, 1, 'Guild Master');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER);
});

test('fails for unknown rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.deleteGuildRank(guildId, 1, 'Archmage');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_NOT_FOUND);
});

test('fails for non-member actor', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.deleteGuildRank(guildId, 99, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails when actor lacks canManage', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.deleteGuildRank(guildId, 2, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_MANAGE_PERMISSION);
});

test('fails when actor tries to delete rank above own authority', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  // Create Manager rank with canManage at order 3 (below Officer at 1)
  guildService.createGuildRank(guildId, 1, 'Manager', 3, { canManage: true });
  addMember(guildId, 2, 'Bob', 'Manager'); // rankOrder=3
  // Manager (order=3) tries to delete Officer rank (order=1, higher authority)
  const r = guildService.deleteGuildRank(guildId, 2, 'Officer');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
});

// ==========================================
// updateGuildRank
// ==========================================
console.log('\n--- updateGuildRank Tests ---');

test('can rename a rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.updateGuildRank(guildId, 1, 'Member', { newName: 'Adventurer' });
  assert(r.success, r.error);
  assertEqual(r.rank.rankName, 'Adventurer');
});

test('renaming updates member rankName references', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.updateGuildRank(guildId, 1, 'Member', { newName: 'Adventurer' });
  const guild = guildService.getGuildById(guildId);
  const alice = guild.members.find(m => m.characterId === 2);
  assertEqual(alice.rankName, 'Adventurer');
});

test('can update permissions (merge)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.updateGuildRank(guildId, 1, 'Member', { permissions: { canInvite: true } });
  const r = guildService.getGuildRank(guildId, 'Member');
  assert(r.rank.permissions.canInvite === true);
  assert(r.rank.permissions.canKick === false); // unchanged
});

test('emits RANK_UPDATED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.RANK_UPDATED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.updateGuildRank(guildId, 1, 'Member', { newName: 'Adventurer' });
  assert(fired);
});

test('fails for duplicate new name', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.updateGuildRank(guildId, 1, 'Member', { newName: 'Officer' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_ALREADY_EXISTS);
});

test('fails for unknown rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.updateGuildRank(guildId, 1, 'Archmage', { newName: 'Mage' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_NOT_FOUND);
});

test('fails when actor lacks canManage', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.updateGuildRank(guildId, 2, 'Member', { newName: 'Newbie' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_MANAGE_PERMISSION);
});

test('fails for invalid permissions', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.updateGuildRank(guildId, 1, 'Member', { permissions: { canFly: true } });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_PERMISSIONS);
});

// ==========================================
// setMemberRank
// ==========================================
console.log('\n--- setMemberRank Tests ---');

test('Guild Master can promote a Member to Officer', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.setMemberRank(guildId, 1, 2, 'Officer');
  assert(r.success, r.error);
  assert(r.isPromotion);
  assertEqual(r.newRankName, 'Officer');
});

test('Guild Master can demote an Officer to Member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Officer');
  const r = guildService.setMemberRank(guildId, 1, 2, 'Member');
  assert(r.success, r.error);
  assert(r.isDemotion);
  assertEqual(r.newRankName, 'Member');
});

test('rank change is reflected on member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.setMemberRank(guildId, 1, 2, 'Officer');
  const guild = guildService.getGuildById(guildId);
  const alice = guild.members.find(m => m.characterId === 2);
  assertEqual(alice.rankName, 'Officer');
});

test('emits RANK_CHANGED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.RANK_CHANGED, () => { fired = true; });
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.setMemberRank(guildId, 1, 2, 'Officer');
  assert(fired);
});

test('cannot assign Guild Master rank via setMemberRank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.setMemberRank(guildId, 1, 2, 'Guild Master');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER);
});

test('cannot target self', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.setMemberRank(guildId, 1, 1, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.CANNOT_TARGET_SELF);
});

test('fails for unknown rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.setMemberRank(guildId, 1, 2, 'Archmage');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.RANK_NOT_FOUND);
});

test('fails for non-member target', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.setMemberRank(guildId, 1, 99, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('Officer cannot promote above own rank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');   // rankOrder=1
  addMember(guildId, 3, 'Alice', 'Member');  // rankOrder=2
  // Officer tries to promote Alice to Officer (equal to own rank)
  const r = guildService.setMemberRank(guildId, 2, 3, 'Officer');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
});

test('Officer cannot change rank of Guild Master', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  const r = guildService.setMemberRank(guildId, 2, 1, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INSUFFICIENT_RANK);
});

test('Member without canPromote cannot promote', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  addMember(guildId, 3, 'Bob', 'Member');
  const r = guildService.setMemberRank(guildId, 2, 3, 'Officer');
  assert(!r.success);
  // Member cannot even try (canManage=false blocks the promote path)
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.setMemberRank('g1', 0, 2, 'Member');
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// getMemberRank
// ==========================================
console.log('\n--- getMemberRank Tests ---');

test('returns rank info for Guild Master', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getMemberRank(guildId, 1);
  assert(r.success, r.error);
  assertEqual(r.rankName, 'Guild Master');
  assertEqual(r.rankOrder, 0);
  assert(r.permissions.canDisband === true);
});

test('returns rank info for Member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.getMemberRank(guildId, 2);
  assert(r.success, r.error);
  assertEqual(r.rankName, 'Member');
  assert(r.permissions.canInvite === false);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getMemberRank(guildId, 99);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.getMemberRank('guild_99999_1', 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
