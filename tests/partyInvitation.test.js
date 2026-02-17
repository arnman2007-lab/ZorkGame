/**
 * Tests for Party Invitation System
 * Tests for party invitation sending, accepting, declining, and cancelling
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

  test('exports DEFAULT_INVITATION_EXPIRY_MS constant', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.DEFAULT_INVITATION_EXPIRY_MS, 'number');
    assert.strictEqual(service.DEFAULT_INVITATION_EXPIRY_MS, 5 * 60 * 1000);
  }),

  test('exports invitation-related PARTY_RESULTS codes', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(service.PARTY_RESULTS.INVITATION_NOT_FOUND, 'invitation_not_found');
    assert.strictEqual(service.PARTY_RESULTS.INVITATION_EXPIRED, 'invitation_expired');
    assert.strictEqual(service.PARTY_RESULTS.ALREADY_INVITED, 'already_invited');
    assert.strictEqual(service.PARTY_RESULTS.CANNOT_INVITE_SELF, 'cannot_invite_self');
    assert.strictEqual(service.PARTY_RESULTS.NOT_INVITATION_RECIPIENT, 'not_invitation_recipient');
    assert.strictEqual(service.PARTY_RESULTS.NOT_INVITATION_SENDER, 'not_invitation_sender');
  }),

  test('exports invitation-related PARTY_EVENTS', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(service.PARTY_EVENTS.INVITATION_SENT, 'invitation_sent');
    assert.strictEqual(service.PARTY_EVENTS.INVITATION_ACCEPTED, 'invitation_accepted');
    assert.strictEqual(service.PARTY_EVENTS.INVITATION_DECLINED, 'invitation_declined');
    assert.strictEqual(service.PARTY_EVENTS.INVITATION_CANCELLED, 'invitation_cancelled');
    assert.strictEqual(service.PARTY_EVENTS.INVITATION_EXPIRED, 'invitation_expired');
  }),

  test('exports invitation functions', async () => {
    const service = require('../server/services/partyService');
    assert.strictEqual(typeof service.sendInvitation, 'function');
    assert.strictEqual(typeof service.acceptInvitation, 'function');
    assert.strictEqual(typeof service.declineInvitation, 'function');
    assert.strictEqual(typeof service.cancelInvitation, 'function');
    assert.strictEqual(typeof service.getCharacterInvitations, 'function');
    assert.strictEqual(typeof service.getInvitationById, 'function');
    assert.strictEqual(typeof service.hasActiveInvitation, 'function');
    assert.strictEqual(typeof service.getPartyInvitations, 'function');
    assert.strictEqual(typeof service.getPendingInvitationCount, 'function');
    assert.strictEqual(typeof service.cleanupExpiredInvitations, 'function');
    assert.strictEqual(typeof service.generateInvitationId, 'function');
  }),

  // ============================================
  // Send Invitation Tests
  // ============================================

  test('sendInvitation fails with invalid inviter ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, null, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('sendInvitation fails with invalid target ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('sendInvitation fails when inviting self', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.CANNOT_INVITE_SELF);
  }),

  test('sendInvitation fails for non-existent party', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const result = service.sendInvitation('fake_party', 1, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_NOT_FOUND);
  }),

  test('sendInvitation fails when non-leader tries to invite', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 999, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.NOT_PARTY_LEADER);
  }),

  test('sendInvitation fails when target is already in a party', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    // Create two parties
    const party1 = service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });
    service.createParty(2, {
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    // Try to invite character 2 who is already in party2
    const result = service.sendInvitation(party1.partyId, 1, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.ALREADY_IN_PARTY);
  }),

  test('sendInvitation fails when target already has pending invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    // Send first invitation
    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' },
      isOnline: () => true
    });

    // Try to send duplicate invitation
    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' },
      isOnline: () => true
    });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.ALREADY_INVITED);
  }),

  test('sendInvitation fails when target is offline and requireOnline is true', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: true });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' },
      isOnline: () => false
    });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.CHARACTER_NOT_ONLINE);
  }),

  test('sendInvitation succeeds with valid parameters', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' },
      isOnline: () => true
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.invitationId);
    assert.ok(result.invitation);
    assert.strictEqual(result.invitation.partyId, party.partyId);
    assert.strictEqual(result.invitation.targetId, 2);
    assert.strictEqual(result.invitation.targetName, 'Target');
    assert.strictEqual(result.invitation.inviterId, 1);
    assert.strictEqual(result.invitation.inviterName, 'Leader');
  }),

  test('sendInvitation returns correct invitation structure', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    assert.ok(result.invitation.id.startsWith('inv_'));
    assert.strictEqual(result.invitation.partyName, 'Test Party');
    assert.ok(result.invitation.expiresAt > Date.now());
  }),

  test('sendInvitation emits INVITATION_SENT event', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    let eventReceived = false;
    let eventData = null;

    service.on(service.PARTY_EVENTS.INVITATION_SENT, (data) => {
      eventReceived = true;
      eventData = data;
    });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    assert.strictEqual(eventReceived, true);
    assert.strictEqual(eventData.targetId, 2);
    assert.strictEqual(eventData.inviterId, 1);
  }),

  test('sendInvitation fails when party is full', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, maxPartySize: 1 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_FULL);
  }),

  // ============================================
  // Accept Invitation Tests
  // ============================================

  test('acceptInvitation fails with invalid character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.acceptInvitation('inv_123', null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('acceptInvitation fails for non-existent invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.acceptInvitation('fake_invitation', 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVITATION_NOT_FOUND);
  }),

  test('acceptInvitation fails when not the recipient', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Try to accept as someone else
    const result = service.acceptInvitation(invitation.invitationId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.NOT_INVITATION_RECIPIENT);
  }),

  test('acceptInvitation fails when invitation is expired', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, invitationExpiryMs: 1 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    const result = service.acceptInvitation(invitation.invitationId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVITATION_EXPIRED);
  }),

  test('acceptInvitation fails when party no longer exists', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Disband party
    service.disbandParty(party.partyId, 1);

    const result = service.acceptInvitation(invitation.invitationId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_NOT_FOUND);
  }),

  test('acceptInvitation fails when character is already in a party', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party1 = service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party1.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Character 2 creates their own party
    service.createParty(2, {
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    const result = service.acceptInvitation(invitation.invitationId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.ALREADY_IN_PARTY);
  }),

  test('acceptInvitation succeeds with valid invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.acceptInvitation(invitation.invitationId, 2, {
      characterData: { name: 'Target' }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partyId, party.partyId);
    assert.strictEqual(result.party.memberCount, 2);
    assert.ok(result.party.members.some(m => m.characterId === 2));
  }),

  test('acceptInvitation adds character to party correctly', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.acceptInvitation(invitation.invitationId, 2, {
      characterData: { name: 'Target' }
    });

    assert.strictEqual(service.isCharacterInParty(2), true);
    const charParty = service.getCharacterParty(2);
    assert.strictEqual(charParty.id, party.partyId);
  }),

  test('acceptInvitation removes all pending invitations for character', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    // Create two parties
    const party1 = service.createParty(1, {
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });
    const party2 = service.createParty(3, {
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    // Send invitations to same character from both parties
    const inv1 = service.sendInvitation(party1.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });
    service.sendInvitation(party2.partyId, 3, 2, {
      targetData: { name: 'Target' }
    });

    // Accept first invitation
    service.acceptInvitation(inv1.invitationId, 2, {
      characterData: { name: 'Target' }
    });

    // All invitations should be cleared
    assert.strictEqual(service.getCharacterInvitations(2).length, 0);
  }),

  test('acceptInvitation emits INVITATION_ACCEPTED and MEMBER_JOINED events', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    let acceptedReceived = false;
    let joinedReceived = false;

    service.on(service.PARTY_EVENTS.INVITATION_ACCEPTED, () => {
      acceptedReceived = true;
    });
    service.on(service.PARTY_EVENTS.MEMBER_JOINED, () => {
      joinedReceived = true;
    });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.acceptInvitation(invitation.invitationId, 2, {
      characterData: { name: 'Target' }
    });

    assert.strictEqual(acceptedReceived, true);
    assert.strictEqual(joinedReceived, true);
  }),

  test('acceptInvitation fails when party is now full', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, maxPartySize: 2 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    // Send two invitations
    const inv1 = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target2' }
    });
    const inv2 = service.sendInvitation(party.partyId, 1, 3, {
      targetData: { name: 'Target3' }
    });

    // Accept first (party now full: leader + new member = 2)
    service.acceptInvitation(inv1.invitationId, 2, {
      characterData: { name: 'Target2' }
    });

    // Accept second should fail
    const result = service.acceptInvitation(inv2.invitationId, 3, {
      characterData: { name: 'Target3' }
    });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.PARTY_FULL);
  }),

  // ============================================
  // Decline Invitation Tests
  // ============================================

  test('declineInvitation fails with invalid character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.declineInvitation('inv_123', null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('declineInvitation fails for non-existent invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.declineInvitation('fake_invitation', 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVITATION_NOT_FOUND);
  }),

  test('declineInvitation fails when not the recipient', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.declineInvitation(invitation.invitationId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.NOT_INVITATION_RECIPIENT);
  }),

  test('declineInvitation succeeds with valid invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.declineInvitation(invitation.invitationId, 2);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partyId, party.partyId);
    assert.strictEqual(result.partyName, 'Test Party');
  }),

  test('declineInvitation removes invitation from storage', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.declineInvitation(invitation.invitationId, 2);

    assert.strictEqual(service.getInvitationById(invitation.invitationId), null);
    assert.strictEqual(service.getCharacterInvitations(2).length, 0);
  }),

  test('declineInvitation emits INVITATION_DECLINED event', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    let eventReceived = false;
    let eventData = null;

    service.on(service.PARTY_EVENTS.INVITATION_DECLINED, (data) => {
      eventReceived = true;
      eventData = data;
    });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.declineInvitation(invitation.invitationId, 2);

    assert.strictEqual(eventReceived, true);
    assert.strictEqual(eventData.targetId, 2);
  }),

  // ============================================
  // Cancel Invitation Tests
  // ============================================

  test('cancelInvitation fails with invalid character ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.cancelInvitation('inv_123', null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVALID_CHARACTER);
  }),

  test('cancelInvitation fails for non-existent invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.cancelInvitation('fake_invitation', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.INVITATION_NOT_FOUND);
  }),

  test('cancelInvitation fails when not the inviter', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Try to cancel as someone else
    const result = service.cancelInvitation(invitation.invitationId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.PARTY_RESULTS.NOT_INVITATION_SENDER);
  }),

  test('cancelInvitation succeeds as inviter', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.cancelInvitation(invitation.invitationId, 1);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partyId, party.partyId);
    assert.strictEqual(result.targetId, 2);
    assert.strictEqual(result.targetName, 'Target');
  }),

  test('cancelInvitation removes invitation from storage', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.cancelInvitation(invitation.invitationId, 1);

    assert.strictEqual(service.getInvitationById(invitation.invitationId), null);
  }),

  test('cancelInvitation emits INVITATION_CANCELLED event', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    let eventReceived = false;
    let eventData = null;

    service.on(service.PARTY_EVENTS.INVITATION_CANCELLED, (data) => {
      eventReceived = true;
      eventData = data;
    });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    service.cancelInvitation(invitation.invitationId, 1);

    assert.strictEqual(eventReceived, true);
    assert.strictEqual(eventData.cancelledBy, 1);
  }),

  // ============================================
  // Invitation Lookup Tests
  // ============================================

  test('getCharacterInvitations returns empty array when no invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getCharacterInvitations(999);
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  }),

  test('getCharacterInvitations returns pending invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const invitations = service.getCharacterInvitations(2);
    assert.strictEqual(invitations.length, 1);
    assert.strictEqual(invitations[0].partyName, 'Test Party');
    assert.ok(invitations[0].expiresIn > 0);
  }),

  test('getCharacterInvitations excludes expired invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, invitationExpiryMs: 1 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    const invitations = service.getCharacterInvitations(2);
    assert.strictEqual(invitations.length, 0);
  }),

  test('getInvitationById returns null for non-existent invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getInvitationById('fake_id');
    assert.strictEqual(result, null);
  }),

  test('getInvitationById returns invitation for valid ID', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.getInvitationById(invitation.invitationId);
    assert.ok(result);
    assert.strictEqual(result.targetId, 2);
  }),

  test('hasActiveInvitation returns false when no invitation', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.hasActiveInvitation('party_123', 999);
    assert.strictEqual(result, false);
  }),

  test('hasActiveInvitation returns true when invitation exists', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.hasActiveInvitation(party.partyId, 2);
    assert.strictEqual(result, true);
  }),

  test('hasActiveInvitation returns false for different party', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const result = service.hasActiveInvitation('other_party', 2);
    assert.strictEqual(result, false);
  }),

  test('getPartyInvitations returns empty array when no invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const result = service.getPartyInvitations('party_123');
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  }),

  test('getPartyInvitations returns pending invitations for party', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target2' }
    });
    service.sendInvitation(party.partyId, 1, 3, {
      targetData: { name: 'Target3' }
    });

    const invitations = service.getPartyInvitations(party.partyId);
    assert.strictEqual(invitations.length, 2);
  }),

  test('getPendingInvitationCount returns correct count', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    assert.strictEqual(service.getPendingInvitationCount(), 0);

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target2' }
    });

    assert.strictEqual(service.getPendingInvitationCount(), 1);

    service.sendInvitation(party.partyId, 1, 3, {
      targetData: { name: 'Target3' }
    });

    assert.strictEqual(service.getPendingInvitationCount(), 2);
  }),

  // ============================================
  // Expiration Tests
  // ============================================

  test('cleanupExpiredInvitations removes expired invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, invitationExpiryMs: 1 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    assert.strictEqual(service.getPendingInvitationCount(), 1);

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    const expiredCount = service.cleanupExpiredInvitations();
    assert.strictEqual(expiredCount, 1);
    assert.strictEqual(service.getPendingInvitationCount(), 0);
    assert.strictEqual(service.getInvitationById(invitation.invitationId), null);
  }),

  test('cleanupExpiredInvitations emits INVITATION_EXPIRED event', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, invitationExpiryMs: 1 });

    let eventReceived = false;

    service.on(service.PARTY_EVENTS.INVITATION_EXPIRED, () => {
      eventReceived = true;
    });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    service.cleanupExpiredInvitations();

    assert.strictEqual(eventReceived, true);
  }),

  test('cleanupExpiredInvitations keeps non-expired invitations', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false, invitationExpiryMs: 60000 });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    const expiredCount = service.cleanupExpiredInvitations();
    assert.strictEqual(expiredCount, 0);
    assert.strictEqual(service.getPendingInvitationCount(), 1);
  }),

  // ============================================
  // Stats Tests
  // ============================================

  test('getStats includes pendingInvitations count', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    let stats = service.getStats();
    assert.strictEqual(stats.pendingInvitations, 0);

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    stats = service.getStats();
    assert.strictEqual(stats.pendingInvitations, 1);
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears all invitation state', async () => {
    const service = require('../server/services/partyService');
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });

    assert.strictEqual(service.getPendingInvitationCount(), 1);

    service.reset();

    assert.strictEqual(service.getPendingInvitationCount(), 0);
  }),

  test('reset restores default invitationExpiryMs', async () => {
    const service = require('../server/services/partyService');

    service.configure({ invitationExpiryMs: 1000 });
    assert.strictEqual(service.getConfig().invitationExpiryMs, 1000);

    service.reset();

    assert.strictEqual(service.getConfig().invitationExpiryMs, service.DEFAULT_INVITATION_EXPIRY_MS);
  }),

  // ============================================
  // ID Generation Tests
  // ============================================

  test('generateInvitationId returns unique IDs', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const id1 = service.generateInvitationId();
    const id2 = service.generateInvitationId();

    assert.ok(id1.startsWith('inv_'));
    assert.ok(id2.startsWith('inv_'));
    assert.notStrictEqual(id1, id2);
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('getConfig includes invitationExpiryMs', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    const config = service.getConfig();
    assert.strictEqual(config.invitationExpiryMs, service.DEFAULT_INVITATION_EXPIRY_MS);
  }),

  test('configure updates invitationExpiryMs', async () => {
    const service = require('../server/services/partyService');
    service.reset();

    service.configure({ invitationExpiryMs: 10000 });
    const config = service.getConfig();
    assert.strictEqual(config.invitationExpiryMs, 10000);

    service.reset();
  }),

  // ============================================
  // Edge Cases
  // ============================================

  test('can send invitation to character with same name as different character', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'SameName' },
      isOnline: () => true
    });

    // Different character ID, same name (allowed)
    const result = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'SameName' }
    });

    assert.strictEqual(result.success, true);
  }),

  test('accepting invitation uses provided character name over stored name', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party = service.createParty(1, {
      leaderData: { name: 'Leader' },
      isOnline: () => true
    });

    const invitation = service.sendInvitation(party.partyId, 1, 2, {
      targetData: { name: 'OldName' }
    });

    const result = service.acceptInvitation(invitation.invitationId, 2, {
      characterData: { name: 'NewName' }
    });

    assert.strictEqual(result.success, true);
    const member = result.party.members.find(m => m.characterId === 2);
    assert.strictEqual(member.characterName, 'NewName');
  }),

  test('invitations to same character from different parties work independently', async () => {
    const service = require('../server/services/partyService');
    service.reset();
    service.configure({ requireOnline: false });

    const party1 = service.createParty(1, {
      name: 'Party 1',
      leaderData: { name: 'Leader1' },
      isOnline: () => true
    });
    const party2 = service.createParty(3, {
      name: 'Party 2',
      leaderData: { name: 'Leader2' },
      isOnline: () => true
    });

    const inv1 = service.sendInvitation(party1.partyId, 1, 2, {
      targetData: { name: 'Target' }
    });
    const inv2 = service.sendInvitation(party2.partyId, 3, 2, {
      targetData: { name: 'Target' }
    });

    assert.strictEqual(inv1.success, true);
    assert.strictEqual(inv2.success, true);

    const invitations = service.getCharacterInvitations(2);
    assert.strictEqual(invitations.length, 2);
    assert.ok(invitations.some(i => i.partyName === 'Party 1'));
    assert.ok(invitations.some(i => i.partyName === 'Party 2'));
  })
];

// Run all tests
async function runTests() {
  console.log('Running Party Invitation Tests...\n');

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
