/**
 * Tests for Party Command
 */

const partyCommand = require('../server/commands/partyCommand');
const partyService = require('../server/services/partyService');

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

// Reset party service before tests
partyService.reset();
partyService.configure({ requireOnline: false });

console.log('\n=== Party Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isPartyCommand function', () => {
  assert(typeof partyCommand.isPartyCommand === 'function');
});

test('module exports parsePartyCommand function', () => {
  assert(typeof partyCommand.parsePartyCommand === 'function');
});

test('module exports executePartyList function', () => {
  assert(typeof partyCommand.executePartyList === 'function');
});

test('module exports executePartyInfo function', () => {
  assert(typeof partyCommand.executePartyInfo === 'function');
});

test('module exports executePartyInvitations function', () => {
  assert(typeof partyCommand.executePartyInvitations === 'function');
});

test('module exports executePartyCommand function', () => {
  assert(typeof partyCommand.executePartyCommand === 'function');
});

test('module exports formatPartyResult function', () => {
  assert(typeof partyCommand.formatPartyResult === 'function');
});

test('module exports formatPartyList function', () => {
  assert(typeof partyCommand.formatPartyList === 'function');
});

test('module exports formatPartyInfo function', () => {
  assert(typeof partyCommand.formatPartyInfo === 'function');
});

test('module exports formatPartyInvitations function', () => {
  assert(typeof partyCommand.formatPartyInvitations === 'function');
});

test('module exports formatMemberLine function', () => {
  assert(typeof partyCommand.formatMemberLine === 'function');
});

test('module exports getPartyAliases function', () => {
  assert(typeof partyCommand.getPartyAliases === 'function');
});

test('module exports getPartyPrefixes function', () => {
  assert(typeof partyCommand.getPartyPrefixes === 'function');
});

test('module exports getSubcommandAliases function', () => {
  assert(typeof partyCommand.getSubcommandAliases === 'function');
});

test('module exports addPartyAlias function', () => {
  assert(typeof partyCommand.addPartyAlias === 'function');
});

test('module exports addPartyPrefix function', () => {
  assert(typeof partyCommand.addPartyPrefix === 'function');
});

test('module exports PARTY_ALIASES array', () => {
  assert(Array.isArray(partyCommand.PARTY_ALIASES));
  assert(partyCommand.PARTY_ALIASES.length > 0);
});

test('module exports PARTY_PREFIXES array', () => {
  assert(Array.isArray(partyCommand.PARTY_PREFIXES));
  assert(partyCommand.PARTY_PREFIXES.length > 0);
});

test('module exports SUBCOMMAND_TYPES object', () => {
  assert(typeof partyCommand.SUBCOMMAND_TYPES === 'object');
  assert(partyCommand.SUBCOMMAND_TYPES.LIST === 'list');
  assert(partyCommand.SUBCOMMAND_TYPES.INFO === 'info');
  assert(partyCommand.SUBCOMMAND_TYPES.INVITATIONS === 'invitations');
});

test('module exports SUBCOMMAND_ALIASES object', () => {
  assert(typeof partyCommand.SUBCOMMAND_ALIASES === 'object');
});

// ==========================================
// isPartyCommand Tests
// ==========================================

console.log('\n--- isPartyCommand Tests ---');

test('recognizes "party" command', () => {
  assert(partyCommand.isPartyCommand('party') === true);
});

test('recognizes "group" command', () => {
  assert(partyCommand.isPartyCommand('group') === true);
});

test('recognizes "team" command', () => {
  assert(partyCommand.isPartyCommand('team') === true);
});

test('recognizes "members" command', () => {
  assert(partyCommand.isPartyCommand('members') === true);
});

test('recognizes "party members" command', () => {
  assert(partyCommand.isPartyCommand('party members') === true);
});

test('recognizes "show party" command', () => {
  assert(partyCommand.isPartyCommand('show party') === true);
});

test('recognizes "view party" command', () => {
  assert(partyCommand.isPartyCommand('view party') === true);
});

test('recognizes "check party" command', () => {
  assert(partyCommand.isPartyCommand('check party') === true);
});

test('recognizes party with subcommand (party list)', () => {
  assert(partyCommand.isPartyCommand('party list') === true);
});

test('recognizes party with subcommand (party info)', () => {
  assert(partyCommand.isPartyCommand('party info') === true);
});

test('recognizes party with subcommand (party invites)', () => {
  assert(partyCommand.isPartyCommand('party invites') === true);
});

test('is case insensitive', () => {
  assert(partyCommand.isPartyCommand('PARTY') === true);
  assert(partyCommand.isPartyCommand('Party') === true);
  assert(partyCommand.isPartyCommand('GROUP') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(partyCommand.isPartyCommand('  party  ') === true);
  assert(partyCommand.isPartyCommand(' group ') === true);
});

test('rejects null input', () => {
  assert(partyCommand.isPartyCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(partyCommand.isPartyCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(partyCommand.isPartyCommand('') === false);
});

test('rejects non-string input', () => {
  assert(partyCommand.isPartyCommand(123) === false);
  assert(partyCommand.isPartyCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(partyCommand.isPartyCommand('look') === false);
  assert(partyCommand.isPartyCommand('inventory') === false);
  assert(partyCommand.isPartyCommand('attack') === false);
  assert(partyCommand.isPartyCommand('skills') === false);
});

// ==========================================
// parsePartyCommand Tests
// ==========================================

console.log('\n--- parsePartyCommand Tests ---');

test('parses "party" correctly (default to list)', () => {
  const result = partyCommand.parsePartyCommand('party');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
  assert(result.originalInput === 'party');
});

test('parses "group" correctly (default to list)', () => {
  const result = partyCommand.parsePartyCommand('group');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
});

test('parses "team" correctly (default to list)', () => {
  const result = partyCommand.parsePartyCommand('team');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
});

test('parses "party list" correctly', () => {
  const result = partyCommand.parsePartyCommand('party list');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
});

test('parses "party members" correctly', () => {
  const result = partyCommand.parsePartyCommand('party members');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
});

test('parses "party show" correctly', () => {
  const result = partyCommand.parsePartyCommand('party show');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
});

test('parses "party info" correctly', () => {
  const result = partyCommand.parsePartyCommand('party info');
  assert(result.isParty === true);
  assert(result.subcommand === 'info');
});

test('parses "party status" correctly', () => {
  const result = partyCommand.parsePartyCommand('party status');
  assert(result.isParty === true);
  assert(result.subcommand === 'info');
});

test('parses "party details" correctly', () => {
  const result = partyCommand.parsePartyCommand('party details');
  assert(result.isParty === true);
  assert(result.subcommand === 'info');
});

test('parses "party invitations" correctly', () => {
  const result = partyCommand.parsePartyCommand('party invitations');
  assert(result.isParty === true);
  assert(result.subcommand === 'invitations');
});

test('parses "party invites" correctly', () => {
  const result = partyCommand.parsePartyCommand('party invites');
  assert(result.isParty === true);
  assert(result.subcommand === 'invitations');
});

test('parses "party pending" correctly', () => {
  const result = partyCommand.parsePartyCommand('party pending');
  assert(result.isParty === true);
  assert(result.subcommand === 'invitations');
});

test('parses unknown subcommand (defaults to list with flag)', () => {
  const result = partyCommand.parsePartyCommand('party unknownsub');
  assert(result.isParty === true);
  assert(result.subcommand === 'list');
  assert(result.unknownSubcommand === 'unknownsub');
});

test('parses case insensitive', () => {
  const result = partyCommand.parsePartyCommand('PARTY INFO');
  assert(result.isParty === true);
  assert(result.subcommand === 'info');
});

test('returns error for null input', () => {
  const result = partyCommand.parsePartyCommand(null);
  assert(result.isParty === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = partyCommand.parsePartyCommand(undefined);
  assert(result.isParty === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = partyCommand.parsePartyCommand('');
  assert(result.isParty === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = partyCommand.parsePartyCommand('   ');
  assert(result.isParty === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = partyCommand.parsePartyCommand('look');
  assert(result.isParty === false);
  assert(result.originalInput === 'look');
});

// ==========================================
// executePartyList Tests
// ==========================================

console.log('\n--- executePartyList Tests ---');

test('returns error for invalid character ID (null)', () => {
  partyService.reset();
  const result = partyCommand.executePartyList(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for invalid character ID (0)', () => {
  partyService.reset();
  const result = partyCommand.executePartyList(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for invalid character ID (negative)', () => {
  partyService.reset();
  const result = partyCommand.executePartyList(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for invalid character ID (float)', () => {
  partyService.reset();
  const result = partyCommand.executePartyList(1.5);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns error for invalid character ID (string)', () => {
  partyService.reset();
  const result = partyCommand.executePartyList('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns not in party for character without party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyList(999);
  assert(result.success === true);
  assert(result.inParty === false);
  assert(result.message === 'You are not in a party.');
});

test('returns party members for character in party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  // Create a party
  const createResult = partyService.createParty(1, {
    name: 'Test Party',
    leaderData: { name: 'TestLeader' }
  });
  assert(createResult.success === true);

  const result = partyCommand.executePartyList(1);
  assert(result.success === true);
  assert(result.inParty === true);
  assert(result.partyName === 'Test Party');
  assert(result.memberCount === 1);
  assert(result.isLeader === true);
  assert(Array.isArray(result.members));
  assert(result.members.length === 1);
  assert(result.members[0].characterName === 'TestLeader');
  assert(result.members[0].isLeader === true);
});

test('shows multiple members in party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  // Create party and add member
  const createResult = partyService.createParty(1, {
    name: 'Multi Party',
    leaderData: { name: 'Leader' }
  });

  const inviteResult = partyService.sendInvitation(
    createResult.partyId, 1, 2,
    { targetData: { name: 'Member1' } }
  );

  partyService.acceptInvitation(inviteResult.invitationId, 2);

  const result = partyCommand.executePartyList(1);
  assert(result.success === true);
  assert(result.memberCount === 2);
  assert(result.members.length === 2);
});

test('non-leader sees party correctly', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  // Create party
  partyService.createParty(1, {
    name: 'Test Party',
    leaderData: { name: 'Leader' }
  });

  // Add member
  const party = partyService.getCharacterParty(1);
  const inviteResult = partyService.sendInvitation(
    party.id, 1, 2,
    { targetData: { name: 'Member' } }
  );
  partyService.acceptInvitation(inviteResult.invitationId, 2);

  // Check from member perspective
  const result = partyCommand.executePartyList(2);
  assert(result.success === true);
  assert(result.isLeader === false);
  assert(result.memberCount === 2);
});

// ==========================================
// executePartyInfo Tests
// ==========================================

console.log('\n--- executePartyInfo Tests ---');

test('returns error for invalid character ID', () => {
  partyService.reset();
  const result = partyCommand.executePartyInfo(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns not in party for character without party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyInfo(999);
  assert(result.success === true);
  assert(result.inParty === false);
  assert(result.subcommand === 'info');
});

test('returns detailed party info for leader', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  partyService.createParty(1, {
    name: 'Info Test Party',
    leaderData: { name: 'InfoLeader' }
  });

  const result = partyCommand.executePartyInfo(1);
  assert(result.success === true);
  assert(result.inParty === true);
  assert(result.subcommand === 'info');
  assert(result.partyName === 'Info Test Party');
  assert(result.isLeader === true);
  assert(Array.isArray(result.members));
  assert(typeof result.createdAt === 'number');
  assert(Array.isArray(result.pendingInvitations));
  assert(Array.isArray(result.recentLog));
});

test('non-leader does not see pending invitations', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  // Create party
  partyService.createParty(1, {
    name: 'Test Party',
    leaderData: { name: 'Leader' }
  });

  // Add member
  const party = partyService.getCharacterParty(1);
  const inviteResult = partyService.sendInvitation(
    party.id, 1, 2,
    { targetData: { name: 'Member' } }
  );
  partyService.acceptInvitation(inviteResult.invitationId, 2);

  // Send another invitation
  partyService.sendInvitation(
    party.id, 1, 3,
    { targetData: { name: 'Pending' } }
  );

  // Check from member perspective
  const result = partyCommand.executePartyInfo(2);
  assert(result.success === true);
  assert(result.pendingInvitations.length === 0); // Member doesn't see pending
});

// ==========================================
// executePartyInvitations Tests
// ==========================================

console.log('\n--- executePartyInvitations Tests ---');

test('returns error for invalid character ID', () => {
  partyService.reset();
  const result = partyCommand.executePartyInvitations(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('returns empty invitations for character with none', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyInvitations(999);
  assert(result.success === true);
  assert(result.subcommand === 'invitations');
  assert(result.invitationCount === 0);
  assert(Array.isArray(result.invitations));
  assert(result.invitations.length === 0);
});

test('returns pending invitations for character', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  // Create party and send invitation
  partyService.createParty(1, {
    name: 'Invite Test Party',
    leaderData: { name: 'Leader' }
  });

  const party = partyService.getCharacterParty(1);
  partyService.sendInvitation(
    party.id, 1, 5,
    { targetData: { name: 'Invitee' } }
  );

  const result = partyCommand.executePartyInvitations(5);
  assert(result.success === true);
  assert(result.invitationCount === 1);
  assert(result.invitations.length === 1);
  assert(result.invitations[0].partyName === 'Invite Test Party');
  assert(result.invitations[0].inviterName === 'Leader');
});

// ==========================================
// executePartyCommand Tests
// ==========================================

console.log('\n--- executePartyCommand Tests ---');

test('returns not party command for unrecognized input', () => {
  const result = partyCommand.executePartyCommand(1, 'look');
  assert(result.success === false);
  assert(result.isPartyCommand === false);
  assert(result.errorCode === 'NOT_PARTY_COMMAND');
});

test('executes party command for "party" input', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyCommand(999, 'party');
  assert(result.success === true);
  assert(result.isPartyCommand === true);
  assert(result.subcommand === 'list');
});

test('executes party command for "group" input', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyCommand(999, 'group');
  assert(result.success === true);
  assert(result.isPartyCommand === true);
});

test('executes info subcommand for "party info" input', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyCommand(999, 'party info');
  assert(result.success === true);
  assert(result.isPartyCommand === true);
  assert(result.subcommand === 'info');
});

test('executes invitations subcommand for "party invites" input', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyCommand(999, 'party invites');
  assert(result.success === true);
  assert(result.isPartyCommand === true);
  assert(result.subcommand === 'invitations');
});

test('passes through invalid character error', () => {
  const result = partyCommand.executePartyCommand(0, 'party');
  assert(result.success === false);
  assert(result.isPartyCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

test('flags unknown subcommand', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyCommand.executePartyCommand(999, 'party unknownsub');
  assert(result.success === true);
  assert(result.isPartyCommand === true);
  assert(result.unknownSubcommand === 'unknownsub');
});

// ==========================================
// formatPartyResult Tests
// ==========================================

console.log('\n--- formatPartyResult Tests ---');

test('formats null result', () => {
  const result = partyCommand.formatPartyResult(null);
  assert(result === 'Could not retrieve party information.');
});

test('formats undefined result', () => {
  const result = partyCommand.formatPartyResult(undefined);
  assert(result === 'Could not retrieve party information.');
});

test('formats error result', () => {
  const result = partyCommand.formatPartyResult({
    success: false,
    error: 'Something went wrong'
  });
  assert(result === 'Something went wrong');
});

test('formats not in party message', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    inParty: false,
    message: 'You are not in a party.'
  });
  assert(result === 'You are not in a party.');
});

test('formats party list', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    inParty: true,
    subcommand: 'list',
    partyName: 'Test Party',
    memberCount: 2,
    maxSize: 6,
    isLeader: true,
    members: [
      { characterName: 'Leader', isLeader: true },
      { characterName: 'Member', isLeader: false }
    ]
  });
  assert(result.includes('Test Party'));
  assert(result.includes('Members (2/6)'));
  assert(result.includes('Leader'));
  assert(result.includes('[Leader]'));
  assert(result.includes('Member'));
  assert(result.includes('You are the party leader'));
});

test('formats party list for non-leader', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    inParty: true,
    subcommand: 'list',
    partyName: 'Test Party',
    memberCount: 2,
    maxSize: 6,
    isLeader: false,
    members: [
      { characterName: 'Leader', isLeader: true },
      { characterName: 'Member', isLeader: false }
    ]
  });
  assert(result.includes('Test Party'));
  assert(!result.includes('You are the party leader'));
});

test('formats party info', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    inParty: true,
    subcommand: 'info',
    partyName: 'Info Party',
    partyState: 'active',
    memberCount: 1,
    maxSize: 6,
    isLeader: true,
    leader: { characterName: 'Leader' },
    members: [
      { characterName: 'Leader', isLeader: true, joinedAt: Date.now() }
    ],
    pendingInvitations: [],
    recentLog: [{ message: 'Party created.' }]
  });
  assert(result.includes('Info Party'));
  assert(result.includes('Status: active'));
  assert(result.includes('Leader: Leader'));
  assert(result.includes('Members: 1/6'));
  assert(result.includes('Party Members:'));
  assert(result.includes('Recent Activity:'));
});

test('formats empty invitations', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    subcommand: 'invitations',
    invitationCount: 0,
    invitations: []
  });
  assert(result === 'You have no pending party invitations.');
});

test('formats pending invitations', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    subcommand: 'invitations',
    invitationCount: 1,
    invitations: [{
      id: 'inv_123',
      partyName: 'Cool Party',
      inviterName: 'Inviter',
      expiresIn: 120000 // 2 minutes
    }]
  });
  assert(result.includes('Pending Party Invitations'));
  assert(result.includes('Cool Party'));
  assert(result.includes('invited by Inviter'));
  assert(result.includes('Expires in:'));
  assert(result.includes('inv_123'));
  assert(result.includes('Total: 1 invitation(s)'));
  assert(result.includes('accept'));
  assert(result.includes('decline'));
});

test('formats invitations when not in party', () => {
  const result = partyCommand.formatPartyResult({
    success: true,
    inParty: false,
    subcommand: 'invitations',
    invitationCount: 1,
    invitations: [{
      id: 'inv_456',
      partyName: 'Another Party',
      inviterName: 'Someone',
      expiresIn: 60000
    }]
  });
  assert(result.includes('Pending Party Invitations'));
  assert(result.includes('Another Party'));
});

// ==========================================
// formatMemberLine Tests
// ==========================================

console.log('\n--- formatMemberLine Tests ---');

test('formats leader member line', () => {
  const result = partyCommand.formatMemberLine({
    characterName: 'TestLeader',
    isLeader: true,
    joinedAt: Date.now()
  });
  assert(result.includes('TestLeader'));
  assert(result.includes('[Leader]'));
});

test('formats regular member line', () => {
  const result = partyCommand.formatMemberLine({
    characterName: 'TestMember',
    isLeader: false,
    joinedAt: Date.now()
  });
  assert(result.includes('TestMember'));
  assert(!result.includes('[Leader]'));
});

test('includes join date by default', () => {
  const result = partyCommand.formatMemberLine({
    characterName: 'Member',
    isLeader: false,
    joinedAt: Date.now()
  });
  assert(result.includes('joined:'));
});

test('hides join date when option is false', () => {
  const result = partyCommand.formatMemberLine({
    characterName: 'Member',
    isLeader: false,
    joinedAt: Date.now()
  }, { showJoinDate: false });
  assert(!result.includes('joined:'));
});

// ==========================================
// getPartyAliases Tests
// ==========================================

console.log('\n--- getPartyAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = partyCommand.getPartyAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = partyCommand.getPartyAliases();
  aliases.push('fake');
  const aliases2 = partyCommand.getPartyAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = partyCommand.getPartyAliases();
  assert(aliases.includes('party'));
  assert(aliases.includes('group'));
  assert(aliases.includes('team'));
  assert(aliases.includes('members'));
});

// ==========================================
// getPartyPrefixes Tests
// ==========================================

console.log('\n--- getPartyPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = partyCommand.getPartyPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('includes expected prefixes', () => {
  const prefixes = partyCommand.getPartyPrefixes();
  assert(prefixes.includes('party '));
  assert(prefixes.includes('group '));
});

// ==========================================
// getSubcommandAliases Tests
// ==========================================

console.log('\n--- getSubcommandAliases Tests ---');

test('returns object of subcommand aliases', () => {
  const aliases = partyCommand.getSubcommandAliases();
  assert(typeof aliases === 'object');
});

test('returns a copy (not reference to original)', () => {
  const aliases = partyCommand.getSubcommandAliases();
  aliases.fakesub = 'fake';
  const aliases2 = partyCommand.getSubcommandAliases();
  assert(aliases2.fakesub === undefined);
});

test('includes expected subcommand aliases', () => {
  const aliases = partyCommand.getSubcommandAliases();
  assert(aliases.list === 'list');
  assert(aliases.members === 'list');
  assert(aliases.info === 'info');
  assert(aliases.status === 'info');
  assert(aliases.invitations === 'invitations');
  assert(aliases.invites === 'invitations');
});

// ==========================================
// addPartyAlias Tests
// ==========================================

console.log('\n--- addPartyAlias Tests ---');

test('adds new alias', () => {
  const before = partyCommand.getPartyAliases().length;
  const result = partyCommand.addPartyAlias('testpartyalias123');
  assert(result === true);
  const after = partyCommand.getPartyAliases().length;
  assert(after === before + 1);
  assert(partyCommand.getPartyAliases().includes('testpartyalias123'));
});

test('does not add duplicate alias', () => {
  partyCommand.addPartyAlias('duppartyalias');
  const before = partyCommand.getPartyAliases().length;
  const result = partyCommand.addPartyAlias('duppartyalias');
  assert(result === false);
  const after = partyCommand.getPartyAliases().length;
  assert(after === before);
});

test('rejects null alias', () => {
  const result = partyCommand.addPartyAlias(null);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = partyCommand.addPartyAlias(123);
  assert(result === false);
});

// ==========================================
// addPartyPrefix Tests
// ==========================================

console.log('\n--- addPartyPrefix Tests ---');

test('adds new prefix', () => {
  const before = partyCommand.getPartyPrefixes().length;
  const result = partyCommand.addPartyPrefix('testprefix ');
  assert(result === true);
  const after = partyCommand.getPartyPrefixes().length;
  assert(after === before + 1);
});

test('does not add duplicate prefix', () => {
  partyCommand.addPartyPrefix('dupprefix ');
  const before = partyCommand.getPartyPrefixes().length;
  const result = partyCommand.addPartyPrefix('dupprefix ');
  assert(result === false);
  const after = partyCommand.getPartyPrefixes().length;
  assert(after === before);
});

test('rejects null prefix', () => {
  const result = partyCommand.addPartyPrefix(null);
  assert(result === false);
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
