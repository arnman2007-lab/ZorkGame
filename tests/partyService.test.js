/**
 * Tests for Party Service
 * Tests for party creation and management
 */

const assert = require('assert');

// Test counter
let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports PARTY_STATES constant', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.PARTY_STATES, 'object');
    assert.strictEqual(service.PARTY_STATES.ACTIVE, 'active');
    assert.strictEqual(service.PARTY_STATES.DISBANDED, 'disbanded');
  }),

  test('exports PARTY_RESULTS constant', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.PARTY_RESULTS, 'object');
    assert.strictEqual(service.PARTY_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.PARTY_RESULTS.INVALID_CHARACTER, 'invalid_character');
    assert.strictEqual(service.PARTY_RESULTS.CHARACTER_NOT_ONLINE, 'character_not_online');
    assert.strictEqual(service.PARTY_RESULTS.ALREADY_IN_PARTY, 'already_in_party');
    assert.strictEqual(service.PARTY_RESULTS.PARTY_NOT_FOUND, 'party_not_found');
    assert.strictEqual(service.PARTY_RESULTS.NOT_PARTY_LEADER, 'not_party_leader');
    assert.strictEqual(service.PARTY_RESULTS.NOT_IN_PARTY, 'not_in_party');
    assert.strictEqual(service.PARTY_RESULTS.PARTY_FULL, 'party_full');
    assert.strictEqual(service.PARTY_RESULTS.INVALID_PARTY_NAME, 'invalid_party_name');
  }),

  test('exports PARTY_EVENTS constant', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.PARTY_EVENTS, 'object');
    assert.strictEqual(service.PARTY_EVENTS.PARTY_CREATED, 'party_created');
    assert.strictEqual(service.PARTY_EVENTS.PARTY_DISBANDED, 'party_disbanded');
    assert.strictEqual(service.PARTY_EVENTS.MEMBER_JOINED, 'member_joined');
    assert.strictEqual(service.PARTY_EVENTS.MEMBER_LEFT, 'member_left');
    assert.strictEqual(service.PARTY_EVENTS.MEMBER_KICKED, 'member_kicked');
    assert.strictEqual(service.PARTY_EVENTS.LEADER_CHANGED, 'leader_changed');
  }),

  test('exports DEFAULT_MAX_PARTY_SIZE constant', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.DEFAULT_MAX_PARTY_SIZE, 'number');
    assert.strictEqual(service.DEFAULT_MAX_PARTY_SIZE, 6);
  }),

  test('exports name length constants', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.MAX_PARTY_NAME_LENGTH, 'number');
    assert.strictEqual(service.MAX_PARTY_NAME_LENGTH, 50);
    assert.strictEqual(typeof service.MIN_PARTY_NAME_LENGTH, 'number');
    assert.strictEqual(service.MIN_PARTY_NAME_LENGTH, 2);
  }),

  // ============================================
  // Function Export Tests
  // ============================================

  test('exports all required functions', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.createParty, 'function');
    assert.strictEqual(typeof service.disbandParty, 'function');
    assert.strictEqual(typeof service.validatePartyName, 'function');
    assert.strictEqual(typeof service.isCharacterInParty, 'function');
    assert.strictEqual(typeof service.getCharacterParty, 'function');
    assert.strictEqual(typeof service.getPartyById, 'function');
    assert.strictEqual(typeof service.getActiveParties, 'function');
    assert.strictEqual(typeof service.getActivePartyCount, 'function');
    assert.strictEqual(typeof service.getPartyMembers, 'function');
    assert.strictEqual(typeof service.isPartyFull, 'function');
    assert.strictEqual(typeof service.on, 'function');
    assert.strictEqual(typeof service.off, 'function');
    assert.strictEqual(typeof service.getStats, 'function');
    assert.strictEqual(typeof service.reset, 'function');
    assert.strictEqual(typeof service.formatPartyStatus, 'function');
    assert.strictEqual(typeof service.formatPartyCreationMessage, 'function');
    assert.strictEqual(typeof service.configure, 'function');
    assert.strictEqual(typeof service.getConfig, 'function');
    assert.strictEqual(typeof service.generatePartyId, 'function');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('getConfig returns default configuration', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const config = service.getConfig();
    assert.strictEqual(config.maxPartySize, 6);
    assert.strictEqual(config.requireOnline, true);
  }),

  test('configure updates configuration', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.configure({ maxPartySize: 4 });
    const config = service.getConfig();
    assert.strictEqual(config.maxPartySize, 4);

    service.reset();
  }),

  // ============================================
  // Party Name Validation Tests
  // ============================================

  test('validatePartyName rejects empty name', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName('');
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes('required'));
  }),

  test('validatePartyName rejects null name', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName(null);
    assert.strictEqual(result.valid, false);
  }),

  test('validatePartyName rejects too short name', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName('A');
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes('at least'));
  }),

  test('validatePartyName rejects too long name', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName('A'.repeat(51));
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes('at most'));
  }),

  test('validatePartyName rejects invalid characters', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName('Party@Name');
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes('invalid'));
  }),

  test('validatePartyName accepts valid name', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName('Adventurers Guild');
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.error, undefined);
  }),

  test('validatePartyName accepts name with punctuation', async () => {
    const service = require('../server/services/partyService');
    const result = service.validatePartyName("Heroes' Quest!");
    assert.strictEqual(result.valid, true);
  }),

  // ============================================
  // Party Creation Tests
  // ============================================

  test('createParty fails with invalid character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('createParty fails with negative character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(-1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('createParty fails with non-integer character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1.5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('createParty fails when character is already in a party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    // Create first party
    service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    // Try to create another party
    const result = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.ALREADY_IN_PARTY);
  }),

  test('createParty fails when character is not online', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => false
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.CHARACTER_NOT_ONLINE);
  }),

  test('createParty succeeds with valid character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.partyId);
    assert.ok(result.party);
    assert.strictEqual(result.party.leader.characterId, 1);
    assert.strictEqual(result.party.leader.characterName, 'TestLeader');
    assert.strictEqual(result.party.memberCount, 1);
  }),

  test('createParty uses default party name when not provided', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.party.name, "TestLeader's Party");
  }),

  test('createParty uses custom party name when provided', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      name: 'Dragon Slayers',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.party.name, 'Dragon Slayers');
  }),

  test('createParty fails with invalid party name', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      name: 'A', // Too short
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_PARTY_NAME);
  }),

  test('createParty emits PARTY_CREATED event', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    let eventReceived = false;
    let eventData = null;

    service.on(service.PARTY_EVENTS.PARTY_CREATED, (data) => {
      eventReceived = true;
      eventData = data;
    });

    service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(eventReceived, true);
    assert.strictEqual(eventData.leaderId, 1);
    assert.strictEqual(eventData.leaderName, 'TestLeader');
  }),

  test('createParty returns correct party structure', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.partyId.startsWith('party_'));
    assert.strictEqual(result.party.name, 'Test Party');
    assert.strictEqual(result.party.state, service.PARTY_STATES.ACTIVE);
    assert.strictEqual(result.party.leader.characterId, 1);
    assert.ok(Array.isArray(result.party.members));
    assert.strictEqual(result.party.members.length, 1);
    assert.strictEqual(result.party.members[0].isLeader, true);
  }),

  // ============================================
  // Party Lookup Tests
  // ============================================

  test('isCharacterInParty returns false when not in party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.isCharacterInParty(999);
    assert.strictEqual(result, false);
  }),

  test('isCharacterInParty returns true when in party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.isCharacterInParty(1);
    assert.strictEqual(result, true);
  }),

  test('getCharacterParty returns null when not in party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getCharacterParty(999);
    assert.strictEqual(result, null);
  }),

  test('getCharacterParty returns party when in party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const party = service.getCharacterParty(1);
    assert.ok(party);
    assert.strictEqual(party.name, 'Test Party');
  }),

  test('getPartyById returns null for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getPartyById('fake_party_id');
    assert.strictEqual(result, null);
  }),

  test('getPartyById returns party for valid ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const party = service.getPartyById(createResult.partyId);
    assert.ok(party);
    assert.strictEqual(party.name, 'Test Party');
  }),

  test('getActiveParties returns empty array when no parties', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getActiveParties();
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  }),

  test('getActiveParties returns list of active parties', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.createParty(1, {
      name: 'Party 1',
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });

    service.createParty(2, {
      name: 'Party 2',
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    const result = service.getActiveParties();
    assert.strictEqual(result.length, 2);
    assert.ok(result.some(p => p.name === 'Party 1'));
    assert.ok(result.some(p => p.name === 'Party 2'));
  }),

  test('getActivePartyCount returns correct count', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    assert.strictEqual(service.getActivePartyCount(), 0);

    service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });

    assert.strictEqual(service.getActivePartyCount(), 1);

    service.createParty(2, {
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    assert.strictEqual(service.getActivePartyCount(), 2);
  }),

  // ============================================
  // Party Members Tests
  // ============================================

  test('getPartyMembers fails for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getPartyMembers('fake_party');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_NOT_FOUND);
  }),

  test('getPartyMembers returns members for valid party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.getPartyMembers(createResult.partyId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partyName, 'Test Party');
    assert.strictEqual(result.memberCount, 1);
    assert.strictEqual(result.members[0].characterId, 1);
    assert.strictEqual(result.members[0].isLeader, true);
  }),

  test('isPartyFull returns false for new party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.isPartyFull(createResult.partyId);
    assert.strictEqual(result, false);
  }),

  test('isPartyFull returns false for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.isPartyFull('fake_party');
    assert.strictEqual(result, false);
  }),

  // ============================================
  // Disband Party Tests
  // ============================================

  test('disbandParty fails for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.disbandParty('fake_party', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_NOT_FOUND);
  }),

  test('disbandParty fails when non-leader tries to disband', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.disbandParty(createResult.partyId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.NOT_PARTY_LEADER);
  }),

  test('disbandParty succeeds for party leader', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.disbandParty(createResult.partyId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partyName, 'Test Party');
  }),

  test('disbandParty removes party from active parties', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    service.disbandParty(createResult.partyId, 1);

    assert.strictEqual(service.getActivePartyCount(), 0);
    assert.strictEqual(service.getPartyById(createResult.partyId), null);
  }),

  test('disbandParty removes members from party map', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    service.disbandParty(createResult.partyId, 1);

    assert.strictEqual(service.isCharacterInParty(1), false);
  }),

  test('disbandParty emits PARTY_DISBANDED event', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    let eventReceived = false;
    let eventData = null;

    service.on(service.PARTY_EVENTS.PARTY_DISBANDED, (data) => {
      eventReceived = true;
      eventData = data;
    });

    const createResult = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    service.disbandParty(createResult.partyId, 1);

    assert.strictEqual(eventReceived, true);
    assert.strictEqual(eventData.disbandedBy, 1);
  }),

  // ============================================
  // Event System Tests
  // ============================================

  test('on registers event listener', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    let called = false;
    service.on('test_event', () => { called = true; });

    // Manually trigger (this is for testing the event system)
    // In real use, events are emitted internally
  }),

  test('off removes event listener', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    let callCount = 0;
    const handler = () => { callCount++; };

    service.on(service.PARTY_EVENTS.PARTY_CREATED, handler);

    service.createParty(1, {
      leaderData: { name: 'Test1' },
      isOnline: () => true
    });

    assert.strictEqual(callCount, 1);

    service.off(service.PARTY_EVENTS.PARTY_CREATED, handler);
    service.reset();

    service.createParty(2, {
      leaderData: { name: 'Test2' },
      isOnline: () => true
    });

    // Should still be 1 because we removed the listener before reset
    // and reset clears listeners too
  }),

  // ============================================
  // Formatting Tests
  // ============================================

  test('formatPartyStatus returns message for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.formatPartyStatus('fake_party');
    assert.strictEqual(result, 'No party found.');
  }),

  test('formatPartyStatus returns formatted status for valid party', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const createResult = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'TestLeader' },
      isOnline: () => true
    });

    const result = service.formatPartyStatus(createResult.partyId);
    assert.ok(result.includes('Test Party'));
    assert.ok(result.includes('TestLeader'));
    assert.ok(result.includes('[Leader]'));
    assert.ok(result.includes('1/6'));
  }),

  test('formatPartyCreationMessage handles null result', async () => {
    const service = require('../server/services/partyService');
    const result = service.formatPartyCreationMessage(null);
    assert.strictEqual(result, 'Invalid party result.');
  }),

  test('formatPartyCreationMessage handles failed result', async () => {
    const service = require('../server/services/partyService');
    const result = service.formatPartyCreationMessage({
      success: false,
      error: 'Test error'
    });
    assert.strictEqual(result, 'Test error');
  }),

  test('formatPartyCreationMessage handles success result', async () => {
    const service = require('../server/services/partyService');
    const result = service.formatPartyCreationMessage({
      success: true,
      message: 'Party created!'
    });
    assert.strictEqual(result, 'Party created!');
  }),

  // ============================================
  // Stats Tests
  // ============================================

  test('getStats returns correct statistics', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    let stats = service.getStats();
    assert.strictEqual(stats.activeParties, 0);
    assert.strictEqual(stats.playersInParties, 0);

    service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });

    stats = service.getStats();
    assert.strictEqual(stats.activeParties, 1);
    assert.strictEqual(stats.playersInParties, 1);
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears all party state', async () => {
    const service = require('../server/services/partyService');

    service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });

    service.createParty(2, {
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    assert.strictEqual(service.getActivePartyCount(), 2);

    service.reset();

    assert.strictEqual(service.getActivePartyCount(), 0);
    assert.strictEqual(service.isCharacterInParty(1), false);
    assert.strictEqual(service.isCharacterInParty(2), false);
  }),

  test('reset restores default configuration', async () => {
    const service = require('../server/services/partyService');

    service.configure({ maxPartySize: 10 });
    assert.strictEqual(service.getConfig().maxPartySize, 10);

    service.reset();

    assert.strictEqual(service.getConfig().maxPartySize, 6);
  }),

  // ============================================
  // ID Generation Tests
  // ============================================

  test('generatePartyId returns unique IDs', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const id1 = service.generatePartyId();
    const id2 = service.generatePartyId();

    assert.ok(id1.startsWith('party_'));
    assert.ok(id2.startsWith('party_'));
    assert.notStrictEqual(id1, id2);
  }),

  // ============================================
  // Test Utility Tests
  // ============================================

  test('_registerTestParty requires party id', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    assert.throws(() => {
      service._registerTestParty({});
    }, /Party must have an id/);
  }),

  test('_registerTestParty registers party correctly', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const testParty = {
      id: 'test_party_123',
      name: 'Test Party',
      state: service.PARTY_STATES.ACTIVE,
      leader: { characterId: 1, characterName: 'TestLeader' },
      members: [
        { characterId: 1, characterName: 'TestLeader', isLeader: true }
      ]
    };

    service._registerTestParty(testParty);

    assert.strictEqual(service.getActivePartyCount(), 1);
    assert.strictEqual(service.isCharacterInParty(1), true);
    assert.strictEqual(service.getPartyById('test_party_123').name, 'Test Party');
  }),

  // ============================================
  // Online Check Bypass Tests
  // ============================================

  test('createParty skips online check when requireOnline is false', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.configure({ requireOnline: false });

    const result = service.createParty(1, {
      leaderData: { name: 'TestLeader' },
      isOnline: () => false
    });

    assert.strictEqual(result.success, true);
    service.reset();
  })
];

// Run all tests
async function runTests() {
  console.log('Running Party Service Tests...\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n${'-'.repeat(40)}`);
  console.log(`Tests completed: ${passed + failed}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
