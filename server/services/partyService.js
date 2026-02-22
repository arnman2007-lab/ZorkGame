/**
 * Party Service
 * Handles party creation, management, and membership
 * Parties allow players to group together for adventuring
 */

const playerSessionManager = require('./playerSessionManager');

/**
 * Party states
 */
const PARTY_STATES = {
  ACTIVE: 'active',       // Party is active and accepting members
  DISBANDED: 'disbanded'  // Party has been disbanded
};

/**
 * Party result codes
 */
const PARTY_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  CHARACTER_NOT_ONLINE: 'character_not_online',
  ALREADY_IN_PARTY: 'already_in_party',
  PARTY_NOT_FOUND: 'party_not_found',
  NOT_PARTY_LEADER: 'not_party_leader',
  NOT_IN_PARTY: 'not_in_party',
  PARTY_FULL: 'party_full',
  INVALID_PARTY_NAME: 'invalid_party_name',
  INVITATION_NOT_FOUND: 'invitation_not_found',
  INVITATION_EXPIRED: 'invitation_expired',
  ALREADY_INVITED: 'already_invited',
  CANNOT_INVITE_SELF: 'cannot_invite_self',
  NOT_INVITATION_RECIPIENT: 'not_invitation_recipient',
  NOT_INVITATION_SENDER: 'not_invitation_sender'
};

/**
 * Party events
 */
const PARTY_EVENTS = {
  PARTY_CREATED: 'party_created',
  PARTY_DISBANDED: 'party_disbanded',
  MEMBER_JOINED: 'member_joined',
  MEMBER_LEFT: 'member_left',
  MEMBER_KICKED: 'member_kicked',
  LEADER_CHANGED: 'leader_changed',
  INVITATION_SENT: 'invitation_sent',
  INVITATION_ACCEPTED: 'invitation_accepted',
  INVITATION_DECLINED: 'invitation_declined',
  INVITATION_CANCELLED: 'invitation_cancelled',
  INVITATION_EXPIRED: 'invitation_expired'
};

/**
 * Default maximum party size
 */
const DEFAULT_MAX_PARTY_SIZE = 6;

/**
 * Maximum party name length
 */
const MAX_PARTY_NAME_LENGTH = 50;

/**
 * Minimum party name length
 */
const MIN_PARTY_NAME_LENGTH = 2;

/**
 * Default invitation expiration time in milliseconds (5 minutes)
 */
const DEFAULT_INVITATION_EXPIRY_MS = 5 * 60 * 1000;

/**
 * In-memory storage for active parties
 * Map of partyId -> party data
 * @type {Map<string, Object>}
 */
const activeParties = new Map();

/**
 * Map of characterId -> partyId for quick lookup
 * @type {Map<number, string>}
 */
const characterPartyMap = new Map();

/**
 * Map of invitationId -> invitation data for pending invitations
 * @type {Map<string, Object>}
 */
const pendingInvitations = new Map();

/**
 * Map of targetCharacterId -> Set of invitationIds for quick lookup
 * @type {Map<number, Set<string>>}
 */
const characterInvitations = new Map();

/**
 * Party ID counter
 * @type {number}
 */
let partyIdCounter = 0;

/**
 * Invitation ID counter
 * @type {number}
 */
let invitationIdCounter = 0;

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  maxPartySize: DEFAULT_MAX_PARTY_SIZE,
  requireOnline: true,
  invitationExpiryMs: DEFAULT_INVITATION_EXPIRY_MS
};

/**
 * Configure the party service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Generate a unique party ID
 * @returns {string} Party ID
 */
function generatePartyId() {
  partyIdCounter++;
  return `party_${Date.now()}_${partyIdCounter}`;
}

/**
 * Generate a unique invitation ID
 * @returns {string} Invitation ID
 */
function generateInvitationId() {
  invitationIdCounter++;
  return `inv_${Date.now()}_${invitationIdCounter}`;
}

/**
 * Emit a party event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[PartyService] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Validate a character ID
 * @param {number} characterId - Character ID
 * @returns {boolean} True if valid
 */
function validateCharacterId(characterId) {
  return characterId && typeof characterId === 'number' && characterId > 0 && Number.isInteger(characterId);
}

/**
 * Validate party name
 * @param {string} name - Party name
 * @returns {Object} Validation result { valid: boolean, error?: string }
 */
function validatePartyName(name) {
  if (!name || typeof name !== 'string') {
    return { valid: false, error: 'Party name is required' };
  }

  const trimmed = name.trim();

  if (trimmed.length < MIN_PARTY_NAME_LENGTH) {
    return { valid: false, error: `Party name must be at least ${MIN_PARTY_NAME_LENGTH} characters` };
  }

  if (trimmed.length > MAX_PARTY_NAME_LENGTH) {
    return { valid: false, error: `Party name must be at most ${MAX_PARTY_NAME_LENGTH} characters` };
  }

  // Allow letters, numbers, spaces, and basic punctuation
  const nameRegex = /^[a-zA-Z0-9 '\-!?]+$/;
  if (!nameRegex.test(trimmed)) {
    return { valid: false, error: 'Party name contains invalid characters' };
  }

  return { valid: true };
}

/**
 * Check if a character is in a party
 * @param {number} characterId - Character ID
 * @returns {boolean} True if in party
 */
function isCharacterInParty(characterId) {
  return characterPartyMap.has(characterId);
}

/**
 * Get party for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Party object or null
 */
function getCharacterParty(characterId) {
  const partyId = characterPartyMap.get(characterId);
  return partyId ? activeParties.get(partyId) : null;
}

/**
 * Get party by ID
 * @param {string} partyId - Party ID
 * @returns {Object|null} Party object or null
 */
function getPartyById(partyId) {
  return activeParties.get(partyId) || null;
}

/**
 * Get all active parties
 * @returns {Array<Object>} List of active party summaries
 */
function getActiveParties() {
  const parties = [];
  for (const [partyId, party] of activeParties) {
    parties.push({
      id: partyId,
      name: party.name,
      state: party.state,
      leader: {
        characterId: party.leader.characterId,
        characterName: party.leader.characterName
      },
      memberCount: party.members.length,
      maxSize: party.maxSize,
      createdAt: party.createdAt
    });
  }
  return parties;
}

/**
 * Get count of active parties
 * @returns {number} Active party count
 */
function getActivePartyCount() {
  return activeParties.size;
}

/**
 * Create a new party
 * @param {number} leaderId - Character ID of the party leader
 * @param {Object} options - Party options
 * @param {string} [options.name] - Party name (optional, defaults to leader's party)
 * @param {Object} [options.leaderData] - Pre-loaded leader character data (for testing)
 * @param {Function} [options.isOnline] - Override for online check (for testing)
 * @returns {Object} Party creation result
 */
function createParty(leaderId, options = {}) {
  // Validate leader ID
  if (!validateCharacterId(leaderId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Check if leader is already in a party
  if (isCharacterInParty(leaderId)) {
    return {
      success: false,
      error: 'You are already in a party',
      errorCode: PARTY_RESULTS.ALREADY_IN_PARTY
    };
  }

  // Check online status
  if (config.requireOnline) {
    const isOnline = options.isOnline || ((id) => playerSessionManager.isCharacterOnline(id));
    if (!isOnline(leaderId)) {
      return {
        success: false,
        error: 'You must be online to create a party',
        errorCode: PARTY_RESULTS.CHARACTER_NOT_ONLINE
      };
    }
  }

  // Get leader name from options or use default
  const leaderName = (options.leaderData && options.leaderData.name) || `Character #${leaderId}`;

  // Validate and set party name
  let partyName;
  if (options.name) {
    const nameValidation = validatePartyName(options.name);
    if (!nameValidation.valid) {
      return {
        success: false,
        error: nameValidation.error,
        errorCode: PARTY_RESULTS.INVALID_PARTY_NAME
      };
    }
    partyName = options.name.trim();
  } else {
    partyName = `${leaderName}'s Party`;
  }

  // Generate party ID
  const partyId = generatePartyId();

  // Create party instance
  const party = {
    id: partyId,
    name: partyName,
    state: PARTY_STATES.ACTIVE,
    createdAt: Date.now(),

    // Leader
    leader: {
      characterId: leaderId,
      characterName: leaderName
    },

    // Members (includes leader)
    members: [{
      characterId: leaderId,
      characterName: leaderName,
      joinedAt: Date.now(),
      isLeader: true
    }],

    // Party settings
    maxSize: config.maxPartySize,

    // Party log
    log: [{
      action: 'party_created',
      message: `${leaderName} created the party.`,
      timestamp: Date.now()
    }]
  };

  // Store party in maps
  activeParties.set(partyId, party);
  characterPartyMap.set(leaderId, partyId);

  // Emit party created event
  emitEvent(PARTY_EVENTS.PARTY_CREATED, {
    partyId,
    party,
    leaderId,
    leaderName
  });

  return {
    success: true,
    partyId,
    party: {
      id: partyId,
      name: party.name,
      state: party.state,
      leader: {
        characterId: party.leader.characterId,
        characterName: party.leader.characterName
      },
      members: party.members.map(m => ({
        characterId: m.characterId,
        characterName: m.characterName,
        isLeader: m.isLeader
      })),
      memberCount: party.members.length,
      maxSize: party.maxSize
    },
    message: `Party "${partyName}" created successfully!`
  };
}

/**
 * Disband a party
 * @param {string} partyId - Party ID
 * @param {number} characterId - Character ID requesting disband (must be leader)
 * @returns {Object} Disband result
 */
function disbandParty(partyId, characterId) {
  const party = activeParties.get(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Only leader can disband
  if (party.leader.characterId !== characterId) {
    return {
      success: false,
      error: 'Only the party leader can disband the party',
      errorCode: PARTY_RESULTS.NOT_PARTY_LEADER
    };
  }

  // Update state
  party.state = PARTY_STATES.DISBANDED;
  party.disbandedAt = Date.now();

  party.log.push({
    action: 'party_disbanded',
    message: `${party.leader.characterName} disbanded the party.`,
    timestamp: Date.now()
  });

  // Remove all members from map
  for (const member of party.members) {
    characterPartyMap.delete(member.characterId);
  }

  // Remove party from map
  activeParties.delete(partyId);

  // Emit disbanded event
  emitEvent(PARTY_EVENTS.PARTY_DISBANDED, {
    partyId,
    party,
    disbandedBy: characterId
  });

  return {
    success: true,
    partyId,
    partyName: party.name,
    message: `Party "${party.name}" has been disbanded.`
  };
}

/**
 * Send a party invitation to a character
 * @param {string} partyId - Party ID
 * @param {number} inviterId - Character ID of the inviter (must be party leader)
 * @param {number} targetId - Character ID of the character to invite
 * @param {Object} options - Optional settings
 * @param {Object} [options.targetData] - Pre-loaded target character data (for testing)
 * @param {Function} [options.isOnline] - Override for online check (for testing)
 * @returns {Object} Invitation result
 */
function sendInvitation(partyId, inviterId, targetId, options = {}) {
  // Validate inviter ID
  if (!validateCharacterId(inviterId)) {
    return {
      success: false,
      error: 'Invalid inviter character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Validate target ID
  if (!validateCharacterId(targetId)) {
    return {
      success: false,
      error: 'Invalid target character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Cannot invite self
  if (inviterId === targetId) {
    return {
      success: false,
      error: 'You cannot invite yourself to the party',
      errorCode: PARTY_RESULTS.CANNOT_INVITE_SELF
    };
  }

  // Get party
  const party = activeParties.get(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Only leader can invite
  if (party.leader.characterId !== inviterId) {
    return {
      success: false,
      error: 'Only the party leader can invite players',
      errorCode: PARTY_RESULTS.NOT_PARTY_LEADER
    };
  }

  // Check if party is full
  if (party.members.length >= party.maxSize) {
    return {
      success: false,
      error: 'Party is full',
      errorCode: PARTY_RESULTS.PARTY_FULL
    };
  }

  // Check if target is already in a party
  if (isCharacterInParty(targetId)) {
    return {
      success: false,
      error: 'Player is already in a party',
      errorCode: PARTY_RESULTS.ALREADY_IN_PARTY
    };
  }

  // Check if target is already invited to this party
  if (hasActiveInvitation(partyId, targetId)) {
    return {
      success: false,
      error: 'Player already has a pending invitation to this party',
      errorCode: PARTY_RESULTS.ALREADY_INVITED
    };
  }

  // Check online status if required
  if (config.requireOnline) {
    const isOnline = options.isOnline || ((id) => playerSessionManager.isCharacterOnline(id));
    if (!isOnline(targetId)) {
      return {
        success: false,
        error: 'Player is not online',
        errorCode: PARTY_RESULTS.CHARACTER_NOT_ONLINE
      };
    }
  }

  // Get target name from options or use default
  const targetName = (options.targetData && options.targetData.name) || `Character #${targetId}`;

  // Generate invitation ID
  const invitationId = generateInvitationId();
  const expiresAt = Date.now() + config.invitationExpiryMs;

  // Create invitation
  const invitation = {
    id: invitationId,
    partyId,
    partyName: party.name,
    inviterId,
    inviterName: party.leader.characterName,
    targetId,
    targetName,
    createdAt: Date.now(),
    expiresAt
  };

  // Store invitation
  pendingInvitations.set(invitationId, invitation);

  // Add to character's invitations
  if (!characterInvitations.has(targetId)) {
    characterInvitations.set(targetId, new Set());
  }
  characterInvitations.get(targetId).add(invitationId);

  // Add to party log
  party.log.push({
    action: 'invitation_sent',
    message: `${party.leader.characterName} invited ${targetName} to the party.`,
    timestamp: Date.now()
  });

  // Emit event
  emitEvent(PARTY_EVENTS.INVITATION_SENT, {
    invitationId,
    invitation,
    partyId,
    partyName: party.name,
    inviterId,
    inviterName: party.leader.characterName,
    targetId,
    targetName,
    expiresAt
  });

  return {
    success: true,
    invitationId,
    invitation: {
      id: invitationId,
      partyId,
      partyName: party.name,
      inviterId,
      inviterName: party.leader.characterName,
      targetId,
      targetName,
      expiresAt
    },
    message: `Invitation sent to ${targetName}.`
  };
}

/**
 * Check if a character has an active invitation to a specific party
 * @param {string} partyId - Party ID
 * @param {number} characterId - Character ID
 * @returns {boolean} True if has active invitation
 */
function hasActiveInvitation(partyId, characterId) {
  const invitationIds = characterInvitations.get(characterId);
  if (!invitationIds) return false;

  for (const invId of invitationIds) {
    const inv = pendingInvitations.get(invId);
    if (inv && inv.partyId === partyId && inv.expiresAt > Date.now()) {
      return true;
    }
  }
  return false;
}

/**
 * Get pending invitations for a character
 * @param {number} characterId - Character ID
 * @returns {Array<Object>} List of pending invitations
 */
function getCharacterInvitations(characterId) {
  const invitationIds = characterInvitations.get(characterId);
  if (!invitationIds) return [];

  const invitations = [];
  const now = Date.now();

  for (const invId of invitationIds) {
    const inv = pendingInvitations.get(invId);
    if (inv && inv.expiresAt > now) {
      invitations.push({
        id: inv.id,
        partyId: inv.partyId,
        partyName: inv.partyName,
        inviterId: inv.inviterId,
        inviterName: inv.inviterName,
        expiresAt: inv.expiresAt,
        expiresIn: inv.expiresAt - now
      });
    }
  }

  return invitations;
}

/**
 * Get an invitation by ID
 * @param {string} invitationId - Invitation ID
 * @returns {Object|null} Invitation or null
 */
function getInvitationById(invitationId) {
  return pendingInvitations.get(invitationId) || null;
}

/**
 * Accept a party invitation
 * @param {string} invitationId - Invitation ID
 * @param {number} characterId - Character ID accepting the invitation
 * @param {Object} options - Optional settings
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Object} Accept result
 */
function acceptInvitation(invitationId, characterId, options = {}) {
  // Validate character ID
  if (!validateCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Get invitation
  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return {
      success: false,
      error: 'Invitation not found',
      errorCode: PARTY_RESULTS.INVITATION_NOT_FOUND
    };
  }

  // Check if recipient is correct
  if (invitation.targetId !== characterId) {
    return {
      success: false,
      error: 'This invitation is not for you',
      errorCode: PARTY_RESULTS.NOT_INVITATION_RECIPIENT
    };
  }

  // Check if expired
  if (invitation.expiresAt <= Date.now()) {
    removeInvitation(invitationId);
    return {
      success: false,
      error: 'Invitation has expired',
      errorCode: PARTY_RESULTS.INVITATION_EXPIRED
    };
  }

  // Get party
  const party = activeParties.get(invitation.partyId);
  if (!party) {
    removeInvitation(invitationId);
    return {
      success: false,
      error: 'Party no longer exists',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Check if party is full
  if (party.members.length >= party.maxSize) {
    return {
      success: false,
      error: 'Party is full',
      errorCode: PARTY_RESULTS.PARTY_FULL
    };
  }

  // Check if already in a party
  if (isCharacterInParty(characterId)) {
    removeInvitation(invitationId);
    return {
      success: false,
      error: 'You are already in a party',
      errorCode: PARTY_RESULTS.ALREADY_IN_PARTY
    };
  }

  // Get character name from options or use stored name
  const characterName = (options.characterData && options.characterData.name) || invitation.targetName;

  // Add member to party
  const member = {
    characterId,
    characterName,
    joinedAt: Date.now(),
    isLeader: false
  };

  party.members.push(member);
  characterPartyMap.set(characterId, invitation.partyId);

  // Add to party log
  party.log.push({
    action: 'member_joined',
    message: `${characterName} joined the party.`,
    timestamp: Date.now()
  });

  // Remove the accepted invitation and all other invitations for this character
  removeAllCharacterInvitations(characterId);

  // Emit events
  emitEvent(PARTY_EVENTS.INVITATION_ACCEPTED, {
    invitationId,
    partyId: invitation.partyId,
    partyName: party.name,
    characterId,
    characterName,
    inviterId: invitation.inviterId
  });

  emitEvent(PARTY_EVENTS.MEMBER_JOINED, {
    partyId: invitation.partyId,
    party,
    member,
    characterId,
    characterName
  });

  return {
    success: true,
    partyId: invitation.partyId,
    party: {
      id: party.id,
      name: party.name,
      state: party.state,
      leader: {
        characterId: party.leader.characterId,
        characterName: party.leader.characterName
      },
      members: party.members.map(m => ({
        characterId: m.characterId,
        characterName: m.characterName,
        isLeader: m.isLeader
      })),
      memberCount: party.members.length,
      maxSize: party.maxSize
    },
    message: `You have joined "${party.name}".`
  };
}

/**
 * Decline a party invitation
 * @param {string} invitationId - Invitation ID
 * @param {number} characterId - Character ID declining the invitation
 * @returns {Object} Decline result
 */
function declineInvitation(invitationId, characterId) {
  // Validate character ID
  if (!validateCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Get invitation
  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return {
      success: false,
      error: 'Invitation not found',
      errorCode: PARTY_RESULTS.INVITATION_NOT_FOUND
    };
  }

  // Check if recipient is correct
  if (invitation.targetId !== characterId) {
    return {
      success: false,
      error: 'This invitation is not for you',
      errorCode: PARTY_RESULTS.NOT_INVITATION_RECIPIENT
    };
  }

  // Get party for logging (may be null if disbanded)
  const party = activeParties.get(invitation.partyId);
  if (party) {
    party.log.push({
      action: 'invitation_declined',
      message: `${invitation.targetName} declined the party invitation.`,
      timestamp: Date.now()
    });
  }

  // Emit event before removing
  emitEvent(PARTY_EVENTS.INVITATION_DECLINED, {
    invitationId,
    partyId: invitation.partyId,
    partyName: invitation.partyName,
    targetId: invitation.targetId,
    targetName: invitation.targetName,
    inviterId: invitation.inviterId
  });

  // Remove invitation
  removeInvitation(invitationId);

  return {
    success: true,
    partyId: invitation.partyId,
    partyName: invitation.partyName,
    message: `You declined the invitation to "${invitation.partyName}".`
  };
}

/**
 * Cancel a party invitation (by the inviter)
 * @param {string} invitationId - Invitation ID
 * @param {number} characterId - Character ID cancelling (must be inviter/leader)
 * @returns {Object} Cancel result
 */
function cancelInvitation(invitationId, characterId) {
  // Validate character ID
  if (!validateCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  // Get invitation
  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return {
      success: false,
      error: 'Invitation not found',
      errorCode: PARTY_RESULTS.INVITATION_NOT_FOUND
    };
  }

  // Check if character is the inviter (party leader)
  if (invitation.inviterId !== characterId) {
    return {
      success: false,
      error: 'Only the party leader who sent the invitation can cancel it',
      errorCode: PARTY_RESULTS.NOT_INVITATION_SENDER
    };
  }

  // Get party for logging (may be null if disbanded)
  const party = activeParties.get(invitation.partyId);
  if (party) {
    party.log.push({
      action: 'invitation_cancelled',
      message: `${invitation.inviterName} cancelled the invitation to ${invitation.targetName}.`,
      timestamp: Date.now()
    });
  }

  // Emit event before removing
  emitEvent(PARTY_EVENTS.INVITATION_CANCELLED, {
    invitationId,
    partyId: invitation.partyId,
    partyName: invitation.partyName,
    targetId: invitation.targetId,
    targetName: invitation.targetName,
    inviterId: invitation.inviterId,
    cancelledBy: characterId
  });

  // Remove invitation
  removeInvitation(invitationId);

  return {
    success: true,
    partyId: invitation.partyId,
    partyName: invitation.partyName,
    targetId: invitation.targetId,
    targetName: invitation.targetName,
    message: `Invitation to ${invitation.targetName} has been cancelled.`
  };
}

/**
 * Remove an invitation from storage
 * @param {string} invitationId - Invitation ID
 */
function removeInvitation(invitationId) {
  const invitation = pendingInvitations.get(invitationId);
  if (invitation) {
    // Remove from character's invitation set
    const invSet = characterInvitations.get(invitation.targetId);
    if (invSet) {
      invSet.delete(invitationId);
      if (invSet.size === 0) {
        characterInvitations.delete(invitation.targetId);
      }
    }
    // Remove from pending invitations
    pendingInvitations.delete(invitationId);
  }
}

/**
 * Remove all pending invitations for a character
 * @param {number} characterId - Character ID
 */
function removeAllCharacterInvitations(characterId) {
  const invitationIds = characterInvitations.get(characterId);
  if (invitationIds) {
    for (const invId of invitationIds) {
      pendingInvitations.delete(invId);
    }
    characterInvitations.delete(characterId);
  }
}

/**
 * Clean up expired invitations
 * @returns {number} Number of expired invitations removed
 */
function cleanupExpiredInvitations() {
  const now = Date.now();
  let expiredCount = 0;

  for (const [invId, invitation] of pendingInvitations) {
    if (invitation.expiresAt <= now) {
      // Emit expiration event
      emitEvent(PARTY_EVENTS.INVITATION_EXPIRED, {
        invitationId: invId,
        partyId: invitation.partyId,
        partyName: invitation.partyName,
        targetId: invitation.targetId,
        targetName: invitation.targetName,
        inviterId: invitation.inviterId
      });

      removeInvitation(invId);
      expiredCount++;
    }
  }

  return expiredCount;
}

/**
 * Get all pending invitations for a party
 * @param {string} partyId - Party ID
 * @returns {Array<Object>} List of pending invitations
 */
function getPartyInvitations(partyId) {
  const invitations = [];
  const now = Date.now();

  for (const [invId, inv] of pendingInvitations) {
    if (inv.partyId === partyId && inv.expiresAt > now) {
      invitations.push({
        id: inv.id,
        targetId: inv.targetId,
        targetName: inv.targetName,
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
        expiresIn: inv.expiresAt - now
      });
    }
  }

  return invitations;
}

/**
 * Get count of pending invitations
 * @returns {number} Count of pending invitations
 */
function getPendingInvitationCount() {
  return pendingInvitations.size;
}

/**
 * Kick a member from the party
 * @param {string} partyId - Party ID
 * @param {number} leaderId - Character ID of the leader requesting kick
 * @param {number} targetId - Character ID of the member to kick
 * @returns {Object} Kick result
 */
function kickMember(partyId, leaderId, targetId) {
  if (!validateCharacterId(leaderId)) {
    return {
      success: false,
      error: 'Invalid leader character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  if (!validateCharacterId(targetId)) {
    return {
      success: false,
      error: 'Invalid target character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  const party = activeParties.get(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Only leader can kick
  if (party.leader.characterId !== leaderId) {
    return {
      success: false,
      error: 'Only the party leader can kick members',
      errorCode: PARTY_RESULTS.NOT_PARTY_LEADER
    };
  }

  // Cannot kick self
  if (leaderId === targetId) {
    return {
      success: false,
      error: 'You cannot kick yourself. Use "party disband" or "party leave" instead.',
      errorCode: PARTY_RESULTS.CANNOT_INVITE_SELF
    };
  }

  // Find target member
  const memberIndex = party.members.findIndex(m => m.characterId === targetId);
  if (memberIndex === -1) {
    return {
      success: false,
      error: 'That character is not in the party',
      errorCode: PARTY_RESULTS.NOT_IN_PARTY
    };
  }

  const kickedMember = party.members[memberIndex];

  // Remove from members array
  party.members.splice(memberIndex, 1);

  // Remove from characterPartyMap
  characterPartyMap.delete(targetId);

  // Log the kick
  party.log.push({
    action: 'member_kicked',
    message: `${party.leader.characterName} kicked ${kickedMember.characterName} from the party.`,
    timestamp: Date.now()
  });

  // Emit event
  emitEvent(PARTY_EVENTS.MEMBER_KICKED, {
    partyId,
    partyName: party.name,
    leaderId,
    leaderName: party.leader.characterName,
    kickedId: targetId,
    kickedName: kickedMember.characterName
  });

  return {
    success: true,
    partyId,
    partyName: party.name,
    kickedId: targetId,
    kickedName: kickedMember.characterName,
    message: `${kickedMember.characterName} has been kicked from the party.`
  };
}

/**
 * Transfer party leadership to another member
 * @param {string} partyId - Party ID
 * @param {number} leaderId - Character ID of the current leader
 * @param {number} newLeaderId - Character ID of the new leader
 * @returns {Object} Transfer result
 */
function transferLeadership(partyId, leaderId, newLeaderId) {
  if (!validateCharacterId(leaderId)) {
    return {
      success: false,
      error: 'Invalid leader character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  if (!validateCharacterId(newLeaderId)) {
    return {
      success: false,
      error: 'Invalid new leader character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  if (leaderId === newLeaderId) {
    return {
      success: false,
      error: 'You are already the party leader',
      errorCode: PARTY_RESULTS.ALREADY_IN_PARTY
    };
  }

  const party = activeParties.get(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Only current leader can transfer
  if (party.leader.characterId !== leaderId) {
    return {
      success: false,
      error: 'Only the party leader can transfer leadership',
      errorCode: PARTY_RESULTS.NOT_PARTY_LEADER
    };
  }

  // Find new leader in party members
  const newLeaderMember = party.members.find(m => m.characterId === newLeaderId);
  if (!newLeaderMember) {
    return {
      success: false,
      error: 'That character is not in the party',
      errorCode: PARTY_RESULTS.NOT_IN_PARTY
    };
  }

  const oldLeaderName = party.leader.characterName;

  // Update isLeader flags on members
  for (const member of party.members) {
    member.isLeader = (member.characterId === newLeaderId);
  }

  // Update leader record
  party.leader = {
    characterId: newLeaderId,
    characterName: newLeaderMember.characterName
  };

  // Log the leadership change
  party.log.push({
    action: 'leader_changed',
    message: `${oldLeaderName} transferred leadership to ${newLeaderMember.characterName}.`,
    timestamp: Date.now()
  });

  // Emit event
  emitEvent(PARTY_EVENTS.LEADER_CHANGED, {
    partyId,
    partyName: party.name,
    oldLeaderId: leaderId,
    oldLeaderName,
    newLeaderId,
    newLeaderName: newLeaderMember.characterName
  });

  return {
    success: true,
    partyId,
    partyName: party.name,
    oldLeaderId: leaderId,
    oldLeaderName,
    newLeaderId,
    newLeaderName: newLeaderMember.characterName,
    message: `Leadership has been transferred to ${newLeaderMember.characterName}.`
  };
}

/**
 * Leave the party voluntarily
 * If leader leaves and other members exist, leadership auto-transfers to the next member.
 * If leader is the only member, the party is disbanded.
 * @param {number} characterId - Character ID leaving the party
 * @returns {Object} Leave result
 */
function leaveParty(characterId) {
  if (!validateCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: PARTY_RESULTS.INVALID_CHARACTER
    };
  }

  const partyId = characterPartyMap.get(characterId);
  if (!partyId) {
    return {
      success: false,
      error: 'You are not in a party',
      errorCode: PARTY_RESULTS.NOT_IN_PARTY
    };
  }

  const party = activeParties.get(partyId);
  if (!party) {
    characterPartyMap.delete(characterId);
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  const leavingMember = party.members.find(m => m.characterId === characterId);
  if (!leavingMember) {
    characterPartyMap.delete(characterId);
    return {
      success: false,
      error: 'You are not in this party',
      errorCode: PARTY_RESULTS.NOT_IN_PARTY
    };
  }

  const isLeader = party.leader.characterId === characterId;
  const remainingMembers = party.members.filter(m => m.characterId !== characterId);

  // Remove the leaving member
  party.members = remainingMembers;
  characterPartyMap.delete(characterId);

  // If leader leaves and no one remains, disband
  if (isLeader && remainingMembers.length === 0) {
    party.state = PARTY_STATES.DISBANDED;
    party.disbandedAt = Date.now();
    activeParties.delete(partyId);

    emitEvent(PARTY_EVENTS.PARTY_DISBANDED, {
      partyId,
      party,
      disbandedBy: characterId
    });

    return {
      success: true,
      partyId,
      partyName: party.name,
      wasLeader: true,
      disbanded: true,
      newLeader: null,
      message: `You left the party. The party "${party.name}" has been disbanded.`
    };
  }

  // Log the departure
  party.log.push({
    action: 'member_left',
    message: `${leavingMember.characterName} left the party.`,
    timestamp: Date.now()
  });

  emitEvent(PARTY_EVENTS.MEMBER_LEFT, {
    partyId,
    partyName: party.name,
    characterId,
    characterName: leavingMember.characterName
  });

  // If leader left but others remain, auto-transfer to first remaining member
  let newLeaderName = null;
  if (isLeader && remainingMembers.length > 0) {
    const newLeader = remainingMembers[0];
    newLeader.isLeader = true;
    party.leader = {
      characterId: newLeader.characterId,
      characterName: newLeader.characterName
    };
    newLeaderName = newLeader.characterName;

    party.log.push({
      action: 'leader_changed',
      message: `${newLeader.characterName} is now the party leader.`,
      timestamp: Date.now()
    });

    emitEvent(PARTY_EVENTS.LEADER_CHANGED, {
      partyId,
      partyName: party.name,
      oldLeaderId: characterId,
      oldLeaderName: leavingMember.characterName,
      newLeaderId: newLeader.characterId,
      newLeaderName: newLeader.characterName
    });
  }

  return {
    success: true,
    partyId,
    partyName: party.name,
    wasLeader: isLeader,
    disbanded: false,
    newLeader: newLeaderName,
    message: isLeader
      ? `You left the party. ${newLeaderName} is now the party leader.`
      : `You left "${party.name}".`
  };
}

/**
 * Get party members
 * @param {string} partyId - Party ID
 * @returns {Object} Result with members array or error
 */
function getPartyMembers(partyId) {
  const party = activeParties.get(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: PARTY_RESULTS.PARTY_NOT_FOUND
    };
  }

  return {
    success: true,
    partyId,
    partyName: party.name,
    members: party.members.map(m => ({
      characterId: m.characterId,
      characterName: m.characterName,
      isLeader: m.isLeader,
      joinedAt: m.joinedAt
    })),
    memberCount: party.members.length,
    maxSize: party.maxSize
  };
}

/**
 * Check if party is full
 * @param {string} partyId - Party ID
 * @returns {boolean} True if party is at max capacity
 */
function isPartyFull(partyId) {
  const party = activeParties.get(partyId);
  if (!party) return false;
  return party.members.length >= party.maxSize;
}

/**
 * Format party status for display
 * @param {string} partyId - Party ID
 * @returns {string} Formatted party status
 */
function formatPartyStatus(partyId) {
  const party = activeParties.get(partyId);
  if (!party) {
    return 'No party found.';
  }

  const lines = [
    `=== ${party.name} ===`,
    `Status: ${party.state}`,
    `Members (${party.members.length}/${party.maxSize}):`,
    ...party.members.map(m => `  ${m.isLeader ? '[Leader] ' : '  '}${m.characterName}`)
  ];

  return lines.join('\n');
}

/**
 * Format party creation result for display
 * @param {Object} result - Result from createParty
 * @returns {string} Formatted message
 */
function formatPartyCreationMessage(result) {
  if (!result) {
    return 'Invalid party result.';
  }

  if (!result.success) {
    return result.error || 'Party creation failed.';
  }

  return result.message;
}

/**
 * Get operational stats
 * @returns {Object} Stats
 */
function getStats() {
  return {
    activeParties: activeParties.size,
    playersInParties: characterPartyMap.size,
    pendingInvitations: pendingInvitations.size
  };
}

/**
 * Reset all party state (for testing)
 */
function reset() {
  activeParties.clear();
  characterPartyMap.clear();
  pendingInvitations.clear();
  characterInvitations.clear();
  eventListeners.clear();
  partyIdCounter = 0;
  invitationIdCounter = 0;

  config = {
    maxPartySize: DEFAULT_MAX_PARTY_SIZE,
    requireOnline: true,
    invitationExpiryMs: DEFAULT_INVITATION_EXPIRY_MS
  };
}

/**
 * Register a mock party for testing
 * @param {Object} party - Party object to register
 */
function _registerTestParty(party) {
  if (!party || !party.id) {
    throw new Error('Party must have an id');
  }
  activeParties.set(party.id, party);
  if (party.members) {
    for (const member of party.members) {
      characterPartyMap.set(member.characterId, party.id);
    }
  }
}

module.exports = {
  // Constants
  PARTY_STATES,
  PARTY_RESULTS,
  PARTY_EVENTS,
  DEFAULT_MAX_PARTY_SIZE,
  MAX_PARTY_NAME_LENGTH,
  MIN_PARTY_NAME_LENGTH,
  DEFAULT_INVITATION_EXPIRY_MS,

  // Configuration
  configure,
  getConfig,

  // Core functions
  createParty,
  disbandParty,
  kickMember,
  transferLeadership,
  leaveParty,
  validatePartyName,

  // Party lookup
  isCharacterInParty,
  getCharacterParty,
  getPartyById,
  getActiveParties,
  getActivePartyCount,
  getPartyMembers,
  isPartyFull,

  // Invitation functions
  sendInvitation,
  acceptInvitation,
  declineInvitation,
  cancelInvitation,
  getCharacterInvitations,
  getInvitationById,
  hasActiveInvitation,
  getPartyInvitations,
  getPendingInvitationCount,
  cleanupExpiredInvitations,

  // Events
  on,
  off,

  // Utilities
  getStats,
  reset,
  formatPartyStatus,
  formatPartyCreationMessage,
  generatePartyId,
  generateInvitationId,

  // Testing utilities
  _registerTestParty
};
