/**
 * Tests for Party Leader Command
 * Covers: kick, disband, promote (transfer leadership), leave
 */

const partyLeaderCommand = require('../server/commands/partyLeaderCommand');
const partyService = require('../server/services/partyService');

let passed = 0;
let failed = 0;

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

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Helper: create a party with members using partyService
function setupParty(leaderId = 1, members = []) {
  partyService.reset();
  partyService.configure({ requireOnline: false });

  const result = partyService.createParty(leaderId, {
    leaderData: { name: 'Leader' }
  });
  const partyId = result.partyId;

  // Add additional members by creating and accepting invitations
  for (const { id, name } of members) {
    partyService.sendInvitation(partyId, leaderId, id, { targetData: { name } });
    const invs = partyService.getCharacterInvitations(id);
    if (invs.length > 0) {
      partyService.acceptInvitation(invs[0].id, id, { characterData: { name } });
    }
  }

  return partyId;
}

console.log('\n=== Party Leader Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('exports isPartyLeaderCommand', () => {
  assert(typeof partyLeaderCommand.isPartyLeaderCommand === 'function');
});

test('exports parsePartyLeaderCommand', () => {
  assert(typeof partyLeaderCommand.parsePartyLeaderCommand === 'function');
});

test('exports executeKick', () => {
  assert(typeof partyLeaderCommand.executeKick === 'function');
});

test('exports executeDisband', () => {
  assert(typeof partyLeaderCommand.executeDisband === 'function');
});

test('exports executePromote', () => {
  assert(typeof partyLeaderCommand.executePromote === 'function');
});

test('exports executeLeave', () => {
  assert(typeof partyLeaderCommand.executeLeave === 'function');
});

test('exports executePartyLeaderCommand', () => {
  assert(typeof partyLeaderCommand.executePartyLeaderCommand === 'function');
});

test('exports formatLeaderResult', () => {
  assert(typeof partyLeaderCommand.formatLeaderResult === 'function');
});

test('exports LEADER_SUBCOMMAND_TYPES', () => {
  const t = partyLeaderCommand.LEADER_SUBCOMMAND_TYPES;
  assert(t.KICK && t.DISBAND && t.PROMOTE && t.LEAVE);
});

// ==========================================
// isPartyLeaderCommand Tests
// ==========================================

console.log('\n--- isPartyLeaderCommand Tests ---');

test('identifies "party kick Bob"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party kick Bob'));
});

test('identifies "party disband"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party disband'));
});

test('identifies "party promote Alice"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party promote Alice'));
});

test('identifies "party leave"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party leave'));
});

test('identifies "group kick Bob"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('group kick Bob'));
});

test('identifies "team leave"', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('team leave'));
});

test('identifies "party remove Bob" (alias for kick)', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party remove Bob'));
});

test('identifies "party transfer Alice" (alias for promote)', () => {
  assert(partyLeaderCommand.isPartyLeaderCommand('party transfer Alice'));
});

test('rejects "party list"', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand('party list'));
});

test('rejects "party info"', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand('party info'));
});

test('rejects plain "party"', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand('party'));
});

test('rejects non-party input', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand('look around'));
});

test('rejects empty string', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand(''));
});

test('rejects null', () => {
  assert(!partyLeaderCommand.isPartyLeaderCommand(null));
});

// ==========================================
// parsePartyLeaderCommand Tests
// ==========================================

console.log('\n--- parsePartyLeaderCommand Tests ---');

test('parses "party kick Bob" correctly', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party kick Bob');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'kick');
  assertEqual(r.targetName, 'bob');
});

test('parses "party disband" correctly', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party disband');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'disband');
  assertEqual(r.targetName, null);
});

test('parses "party promote Alice" correctly', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party promote Alice');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'promote');
  assertEqual(r.targetName, 'alice');
});

test('parses "party leave" correctly', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party leave');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'leave');
  assertEqual(r.targetName, null);
});

test('parses multi-word name in kick', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party kick King Arthur');
  assert(r.isLeaderCommand);
  assertEqual(r.targetName, 'king arthur');
});

test('flags missing target for kick', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party kick');
  assert(r.isLeaderCommand);
  assert(r.missingTarget);
});

test('flags missing target for promote', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party promote');
  assert(r.isLeaderCommand);
  assert(r.missingTarget);
});

test('returns isLeaderCommand false for "party list"', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party list');
  assert(!r.isLeaderCommand);
});

test('parses "party quit" as leave alias', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party quit');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'leave');
});

test('parses "party dissolve" as disband alias', () => {
  const r = partyLeaderCommand.parsePartyLeaderCommand('party dissolve');
  assert(r.isLeaderCommand);
  assertEqual(r.subcommand, 'disband');
});

// ==========================================
// executeKick Tests
// ==========================================

console.log('\n--- executeKick Tests ---');

test('leader can kick a party member', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeKick(1, 'Alice');
  assert(result.success, result.error);
  assertEqual(result.kickedName, 'Alice');
  assert(!partyService.isCharacterInParty(2));
});

test('kick removes member from party', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }, { id: 3, name: 'Bob' }]);
  partyLeaderCommand.executeKick(1, 'Alice');
  const party = partyService.getCharacterParty(1);
  const names = party.members.map(m => m.characterName);
  assert(!names.includes('Alice'));
  assert(names.includes('Bob'));
});

test('kick fails for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }, { id: 3, name: 'Bob' }]);
  const result = partyLeaderCommand.executeKick(2, 'Bob');
  assert(!result.success);
  assertEqual(result.errorCode, 'NOT_PARTY_LEADER');
});

test('kick fails when target not in party', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeKick(1, 'Nobody');
  assert(!result.success);
  assertEqual(result.errorCode, 'NOT_IN_PARTY');
});

test('kick fails when trying to kick self', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeKick(1, 'Leader');
  assert(!result.success);
  assertEqual(result.errorCode, 'CANNOT_KICK_SELF');
});

test('kick fails with no party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyLeaderCommand.executeKick(99, 'Nobody');
  assert(!result.success);
});

test('kick fails with invalid character ID', () => {
  const result = partyLeaderCommand.executeKick(-1, 'Bob');
  assert(!result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('kick fails with missing target name', () => {
  const result = partyLeaderCommand.executeKick(1, '');
  assert(!result.success);
  assertEqual(result.errorCode, 'MISSING_TARGET');
});

test('kick is case-insensitive', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeKick(1, 'ALICE');
  assert(result.success, result.error);
});

// ==========================================
// executeDisband Tests
// ==========================================

console.log('\n--- executeDisband Tests ---');

test('leader can disband party', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeDisband(1);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(1));
  assert(!partyService.isCharacterInParty(2));
});

test('disband fails for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeDisband(2);
  assert(!result.success);
  assertEqual(result.errorCode, 'NOT_PARTY_LEADER');
});

test('disband fails when not in party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyLeaderCommand.executeDisband(99);
  assert(!result.success);
});

test('disband fails with invalid character ID', () => {
  const result = partyLeaderCommand.executeDisband(0);
  assert(!result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('disband removes all members from characterPartyMap', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }, { id: 3, name: 'Bob' }]);
  partyLeaderCommand.executeDisband(1);
  assert(!partyService.isCharacterInParty(1));
  assert(!partyService.isCharacterInParty(2));
  assert(!partyService.isCharacterInParty(3));
});

// ==========================================
// executePromote Tests
// ==========================================

console.log('\n--- executePromote Tests ---');

test('leader can promote another member', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePromote(1, 'Alice');
  assert(result.success, result.error);
  assertEqual(result.newLeaderName, 'Alice');
  const party = partyService.getCharacterParty(1);
  assertEqual(party.leader.characterId, 2);
});

test('promoted member becomes leader in member list', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  partyLeaderCommand.executePromote(1, 'Alice');
  const party = partyService.getCharacterParty(1);
  const alice = party.members.find(m => m.characterId === 2);
  assert(alice.isLeader);
  const leader = party.members.find(m => m.characterId === 1);
  assert(!leader.isLeader);
});

test('promote fails for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }, { id: 3, name: 'Bob' }]);
  const result = partyLeaderCommand.executePromote(2, 'Bob');
  assert(!result.success);
  assertEqual(result.errorCode, 'NOT_PARTY_LEADER');
});

test('promote fails when target not in party', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePromote(1, 'Nobody');
  assert(!result.success);
  assertEqual(result.errorCode, 'NOT_IN_PARTY');
});

test('promote fails when trying to promote self', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePromote(1, 'Leader');
  assert(!result.success);
  assertEqual(result.errorCode, 'ALREADY_LEADER');
});

test('promote fails with invalid character ID', () => {
  const result = partyLeaderCommand.executePromote(null, 'Alice');
  assert(!result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('promote fails with missing target name', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePromote(1, '');
  assert(!result.success);
  assertEqual(result.errorCode, 'MISSING_TARGET');
});

test('promote is case-insensitive', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePromote(1, 'ALICE');
  assert(result.success, result.error);
});

// ==========================================
// executeLeave Tests
// ==========================================

console.log('\n--- executeLeave Tests ---');

test('non-leader member can leave party', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeLeave(2);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(2));
  assert(partyService.isCharacterInParty(1));
});

test('leader leaving with members auto-transfers leadership', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeLeave(1);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(1));
  assert(partyService.isCharacterInParty(2));
  assertEqual(result.newLeader, 'Alice');
  assert(!result.disbanded);
});

test('leader leaving as only member disbands party', () => {
  setupParty(1, []);
  const result = partyLeaderCommand.executeLeave(1);
  assert(result.success, result.error);
  assert(result.disbanded);
  assert(!partyService.isCharacterInParty(1));
});

test('leave fails when not in party', () => {
  partyService.reset();
  partyService.configure({ requireOnline: false });
  const result = partyLeaderCommand.executeLeave(99);
  assert(!result.success);
  assertEqual(result.errorCode, partyService.PARTY_RESULTS.NOT_IN_PARTY);
});

test('leave fails with invalid character ID', () => {
  const result = partyLeaderCommand.executeLeave(0);
  assert(!result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('leave result includes wasLeader flag for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeLeave(2);
  assertEqual(result.wasLeader, false);
});

test('leave result includes wasLeader flag for leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executeLeave(1);
  assertEqual(result.wasLeader, true);
});

// ==========================================
// executePartyLeaderCommand (unified) Tests
// ==========================================

console.log('\n--- executePartyLeaderCommand (unified) Tests ---');

test('routes "party kick Alice" correctly', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePartyLeaderCommand(1, 'party kick Alice');
  assert(result.isLeaderCommand);
  assert(result.success, result.error);
  assertEqual(result.subcommand, 'kick');
});

test('routes "party disband" correctly', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePartyLeaderCommand(1, 'party disband');
  assert(result.isLeaderCommand);
  assert(result.success, result.error);
  assertEqual(result.subcommand, 'disband');
});

test('routes "party promote Alice" correctly', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePartyLeaderCommand(1, 'party promote Alice');
  assert(result.isLeaderCommand);
  assert(result.success, result.error);
  assertEqual(result.subcommand, 'promote');
});

test('routes "party leave" correctly', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyLeaderCommand.executePartyLeaderCommand(2, 'party leave');
  assert(result.isLeaderCommand);
  assert(result.success, result.error);
  assertEqual(result.subcommand, 'leave');
});

test('returns usage hint for "party kick" with no name', () => {
  const result = partyLeaderCommand.executePartyLeaderCommand(1, 'party kick');
  assert(result.isLeaderCommand);
  assert(!result.success);
  assertEqual(result.errorCode, 'MISSING_TARGET');
  assert(result.error.includes('party kick'));
});

test('returns isLeaderCommand false for "party list"', () => {
  const result = partyLeaderCommand.executePartyLeaderCommand(1, 'party list');
  assert(!result.isLeaderCommand);
});

// ==========================================
// formatLeaderResult Tests
// ==========================================

console.log('\n--- formatLeaderResult Tests ---');

test('formats successful kick result', () => {
  const msg = partyLeaderCommand.formatLeaderResult({
    success: true,
    message: 'Alice has been kicked from the party.'
  });
  assert(msg.includes('Alice'));
});

test('formats error result', () => {
  const msg = partyLeaderCommand.formatLeaderResult({
    success: false,
    error: 'Only the party leader can kick members'
  });
  assert(msg.includes('leader'));
});

test('handles null result', () => {
  const msg = partyLeaderCommand.formatLeaderResult(null);
  assert(typeof msg === 'string');
  assert(msg.length > 0);
});

test('uses default message when result.message is missing', () => {
  const msg = partyLeaderCommand.formatLeaderResult({ success: true });
  assert(typeof msg === 'string');
});

// ==========================================
// partyService integration Tests
// ==========================================

console.log('\n--- partyService Integration Tests ---');

test('partyService.kickMember removes member', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const party = partyService.getCharacterParty(1);
  const result = partyService.kickMember(party.id, 1, 2);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(2));
});

test('partyService.kickMember fails for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }, { id: 3, name: 'Bob' }]);
  const party = partyService.getCharacterParty(1);
  const result = partyService.kickMember(party.id, 2, 3);
  assert(!result.success);
  assertEqual(result.errorCode, partyService.PARTY_RESULTS.NOT_PARTY_LEADER);
});

test('partyService.transferLeadership updates leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const party = partyService.getCharacterParty(1);
  const result = partyService.transferLeadership(party.id, 1, 2);
  assert(result.success, result.error);
  const updated = partyService.getCharacterParty(1);
  assertEqual(updated.leader.characterId, 2);
});

test('partyService.leaveParty for non-leader', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyService.leaveParty(2);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(2));
});

test('partyService.leaveParty for leader auto-promotes', () => {
  setupParty(1, [{ id: 2, name: 'Alice' }]);
  const result = partyService.leaveParty(1);
  assert(result.success, result.error);
  assert(!partyService.isCharacterInParty(1));
  const party = partyService.getCharacterParty(2);
  assertEqual(party.leader.characterId, 2);
});

test('partyService.leaveParty for sole member disbands', () => {
  setupParty(1, []);
  const result = partyService.leaveParty(1);
  assert(result.success, result.error);
  assert(result.disbanded);
  assert(!partyService.isCharacterInParty(1));
});

// ==========================================
// Summary
// ==========================================

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
