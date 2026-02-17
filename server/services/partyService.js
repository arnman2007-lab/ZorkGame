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
  INVALID_PARTY_NAME: 'invalid_party_name'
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
  LEADER_CHANGED: 'leader_changed'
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
 * Party ID counter
 * @type {number}
 */
let partyIdCounter = 0;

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
  requireOnline: true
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
    playersInParties: characterPartyMap.size
  };
}

/**
 * Reset all party state (for testing)
 */
function reset() {
  activeParties.clear();
  characterPartyMap.clear();
  eventListeners.clear();
  partyIdCounter = 0;

  config = {
    maxPartySize: DEFAULT_MAX_PARTY_SIZE,
    requireOnline: true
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

  // Configuration
  configure,
  getConfig,

  // Core functions
  createParty,
  disbandParty,
  validatePartyName,

  // Party lookup
  isCharacterInParty,
  getCharacterParty,
  getPartyById,
  getActiveParties,
  getActivePartyCount,
  getPartyMembers,
  isPartyFull,

  // Events
  on,
  off,

  // Utilities
  getStats,
  reset,
  formatPartyStatus,
  formatPartyCreationMessage,
  generatePartyId,

  // Testing utilities
  _registerTestParty
};
