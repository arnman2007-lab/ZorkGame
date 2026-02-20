/**
 * Party Loot Distribution Service
 * Handles loot distribution options among party members after combat
 * Supports multiple distribution modes: Free for All, Round Robin,
 * Need Before Greed, Leader Distributes, and Random
 */

const partyService = require('./partyService');

// ============================================
// Constants
// ============================================

/**
 * Loot distribution modes
 */
const LOOT_MODES = {
  FREE_FOR_ALL: 'free_for_all',       // Anyone can pick up any drop
  ROUND_ROBIN: 'round_robin',         // Each drop goes to next member in order
  NEED_BEFORE_GREED: 'need_before_greed', // Members roll; need rolls beat greed rolls
  LEADER_DISTRIBUTES: 'leader_distributes', // Party leader assigns each drop
  RANDOM: 'random'                    // Random member receives each drop
};

/**
 * Roll types for Need Before Greed mode
 */
const ROLL_TYPES = {
  NEED: 'need',   // Character intends to use the item
  GREED: 'greed', // Character wants it but won't use it
  PASS: 'pass'    // Character does not want the item
};

/**
 * Result codes for loot distribution operations
 */
const LOOT_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  PARTY_NOT_FOUND: 'party_not_found',
  NOT_IN_PARTY: 'not_in_party',
  NOT_PARTY_LEADER: 'not_party_leader',
  INVALID_LOOT_MODE: 'invalid_loot_mode',
  NO_DROPS: 'no_drops',
  PENDING_ROLL: 'pending_roll',
  ROLL_ALREADY_SUBMITTED: 'roll_already_submitted',
  ROLL_NOT_FOUND: 'roll_not_found',
  INVALID_ROLL_TYPE: 'invalid_roll_type',
  ASSIGNMENT_NOT_FOUND: 'assignment_not_found',
  INVALID_TARGET: 'invalid_target'
};

/**
 * Default configuration
 */
const DEFAULT_CONFIG = {
  // Default loot mode for new parties
  defaultLootMode: LOOT_MODES.FREE_FOR_ALL,

  // Time (ms) before a pending NBG roll expires
  rollExpiryMs: 60 * 1000, // 1 minute

  // Time (ms) before a leader assignment expires
  assignmentExpiryMs: 5 * 60 * 1000, // 5 minutes

  // Whether to auto-assign unclaimed loot after expiry
  autoAssignExpired: true
};

// ============================================
// In-memory state
// ============================================

/**
 * Map of partyId -> loot mode setting
 * @type {Map<string, string>}
 */
const partyLootModes = new Map();

/**
 * Round-robin index per party
 * Map of partyId -> memberIndex (index into members array)
 * @type {Map<string, number>}
 */
const roundRobinIndex = new Map();

/**
 * Pending Need Before Greed rolls
 * Map of rollId -> { partyId, itemId, itemName, rolls: Map<characterId, {type, value}>, createdAt, expiresAt }
 * @type {Map<string, Object>}
 */
const pendingRolls = new Map();

/**
 * Pending leader assignments
 * Map of assignmentId -> { partyId, itemId, itemName, createdAt, expiresAt }
 * @type {Map<string, Object>}
 */
const pendingAssignments = new Map();

/**
 * Roll ID counter
 */
let rollIdCounter = 0;

/**
 * Assignment ID counter
 */
let assignmentIdCounter = 0;

/**
 * Current configuration
 */
let config = { ...DEFAULT_CONFIG };

// ============================================
// Configuration
// ============================================

/**
 * Configure the party loot service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config copy
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration to defaults
 */
function resetConfig() {
  config = { ...DEFAULT_CONFIG };
}

// ============================================
// Loot Mode Management
// ============================================

/**
 * Set the loot distribution mode for a party
 * Only the party leader may change the loot mode.
 * @param {string} partyId - Party ID
 * @param {number} characterId - Character ID making the request (must be leader)
 * @param {string} mode - Loot mode from LOOT_MODES
 * @returns {Object} Result
 */
function setLootMode(partyId, characterId, mode) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: LOOT_RESULTS.INVALID_CHARACTER
    };
  }

  // Validate mode
  if (!mode || !Object.values(LOOT_MODES).includes(mode)) {
    return {
      success: false,
      error: `Invalid loot mode. Valid modes: ${Object.values(LOOT_MODES).join(', ')}`,
      errorCode: LOOT_RESULTS.INVALID_LOOT_MODE
    };
  }

  // Get party
  const party = partyService.getPartyById(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: LOOT_RESULTS.PARTY_NOT_FOUND
    };
  }

  // Only leader can change loot mode
  if (party.leader.characterId !== characterId) {
    return {
      success: false,
      error: 'Only the party leader can change loot distribution mode',
      errorCode: LOOT_RESULTS.NOT_PARTY_LEADER
    };
  }

  partyLootModes.set(partyId, mode);

  return {
    success: true,
    partyId,
    partyName: party.name,
    mode,
    message: `Loot distribution set to: ${formatModeName(mode)}`
  };
}

/**
 * Get the loot distribution mode for a party
 * @param {string} partyId - Party ID
 * @returns {string} Current loot mode
 */
function getLootMode(partyId) {
  return partyLootModes.get(partyId) || config.defaultLootMode;
}

// ============================================
// Loot Distribution
// ============================================

/**
 * Distribute a list of dropped items among party members
 * @param {string} partyId - Party ID
 * @param {Array<Object>} drops - Array of { itemId, itemName, quantity }
 * @param {Object} [options={}] - Options
 * @param {number} [options.sourceCharacterId] - Character who triggered the drops
 * @returns {Object} Distribution result
 */
function distributeLoot(partyId, drops, options = {}) {
  if (!drops || !Array.isArray(drops) || drops.length === 0) {
    return {
      success: false,
      error: 'No drops to distribute',
      errorCode: LOOT_RESULTS.NO_DROPS
    };
  }

  const party = partyService.getPartyById(partyId);
  if (!party) {
    return {
      success: false,
      error: 'Party not found',
      errorCode: LOOT_RESULTS.PARTY_NOT_FOUND
    };
  }

  const mode = getLootMode(partyId);
  const members = party.members || [];

  switch (mode) {
    case LOOT_MODES.FREE_FOR_ALL:
      return distributeFreeForAll(partyId, party, drops);

    case LOOT_MODES.ROUND_ROBIN:
      return distributeRoundRobin(partyId, party, drops, members);

    case LOOT_MODES.NEED_BEFORE_GREED:
      return initiateNeedBeforeGreed(partyId, party, drops, members);

    case LOOT_MODES.LEADER_DISTRIBUTES:
      return initiateLeaderDistribution(partyId, party, drops);

    case LOOT_MODES.RANDOM:
      return distributeRandom(partyId, party, drops, members);

    default:
      return distributeFreeForAll(partyId, party, drops);
  }
}

/**
 * Free for All: items are available to any party member to pick up
 * @param {string} partyId - Party ID
 * @param {Object} party - Party object
 * @param {Array} drops - Dropped items
 * @returns {Object} Distribution result
 */
function distributeFreeForAll(partyId, party, drops) {
  return {
    success: true,
    partyId,
    partyName: party.name,
    mode: LOOT_MODES.FREE_FOR_ALL,
    assignments: drops.map(drop => ({
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      assignedTo: null, // Free for all - anyone can take it
      assignedName: null
    })),
    message: `${drops.length} item(s) dropped. Free for all — first to pick up gets it!`,
    requiresAction: false
  };
}

/**
 * Round Robin: distribute drops sequentially among party members
 * @param {string} partyId - Party ID
 * @param {Object} party - Party object
 * @param {Array} drops - Dropped items
 * @param {Array} members - Party members
 * @returns {Object} Distribution result
 */
function distributeRoundRobin(partyId, party, drops, members) {
  if (members.length === 0) {
    return distributeFreeForAll(partyId, party, drops);
  }

  // Get or initialize the round-robin index
  let idx = roundRobinIndex.get(partyId) || 0;
  const assignments = [];

  for (const drop of drops) {
    const member = members[idx % members.length];
    assignments.push({
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      assignedTo: member.characterId,
      assignedName: member.characterName
    });
    idx++;
  }

  // Save the updated index
  roundRobinIndex.set(partyId, idx % members.length);

  const summary = assignments
    .map(a => `${a.itemName} → ${a.assignedName}`)
    .join(', ');

  return {
    success: true,
    partyId,
    partyName: party.name,
    mode: LOOT_MODES.ROUND_ROBIN,
    assignments,
    message: `Loot distributed (round robin): ${summary}`,
    requiresAction: false
  };
}

/**
 * Random: each drop goes to a random party member
 * @param {string} partyId - Party ID
 * @param {Object} party - Party object
 * @param {Array} drops - Dropped items
 * @param {Array} members - Party members
 * @param {Function} [randomFn] - Random function override for testing
 * @returns {Object} Distribution result
 */
function distributeRandom(partyId, party, drops, members, randomFn) {
  if (members.length === 0) {
    return distributeFreeForAll(partyId, party, drops);
  }

  const rng = randomFn || Math.random;
  const assignments = drops.map(drop => {
    const member = members[Math.floor(rng() * members.length)];
    return {
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      assignedTo: member.characterId,
      assignedName: member.characterName
    };
  });

  const summary = assignments
    .map(a => `${a.itemName} → ${a.assignedName}`)
    .join(', ');

  return {
    success: true,
    partyId,
    partyName: party.name,
    mode: LOOT_MODES.RANDOM,
    assignments,
    message: `Loot distributed (random): ${summary}`,
    requiresAction: false
  };
}

/**
 * Initiate Need Before Greed rolls for each dropped item
 * Returns pending roll IDs; members must call submitRoll() within expiry time
 * @param {string} partyId - Party ID
 * @param {Object} party - Party object
 * @param {Array} drops - Dropped items
 * @param {Array} members - Party members
 * @returns {Object} Initiation result with pending roll IDs
 */
function initiateNeedBeforeGreed(partyId, party, drops, members) {
  if (members.length === 0) {
    return distributeFreeForAll(partyId, party, drops);
  }

  const now = Date.now();
  const expiresAt = now + config.rollExpiryMs;
  const createdRolls = [];

  for (const drop of drops) {
    rollIdCounter++;
    const rollId = `roll_${now}_${rollIdCounter}`;

    const rollEntry = {
      id: rollId,
      partyId,
      partyName: party.name,
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      rolls: new Map(), // characterId -> { type, value }
      memberCount: members.length,
      createdAt: now,
      expiresAt
    };

    pendingRolls.set(rollId, rollEntry);
    createdRolls.push({
      rollId,
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      expiresAt
    });
  }

  return {
    success: true,
    partyId,
    partyName: party.name,
    mode: LOOT_MODES.NEED_BEFORE_GREED,
    pendingRolls: createdRolls,
    message: `${drops.length} item(s) up for roll! Use 'need', 'greed', or 'pass' within 60 seconds.`,
    requiresAction: true
  };
}

/**
 * Submit a roll for a Need Before Greed item
 * @param {string} rollId - Roll ID
 * @param {number} characterId - Character ID submitting the roll
 * @param {string} rollType - ROLL_TYPES value (need, greed, pass)
 * @param {Object} [options={}] - Options
 * @param {Function} [options.randomFn] - Random function override for testing
 * @returns {Object} Roll result (may include winner if all have rolled)
 */
function submitRoll(rollId, characterId, rollType, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: LOOT_RESULTS.INVALID_CHARACTER
    };
  }

  // Validate roll type
  if (!rollType || !Object.values(ROLL_TYPES).includes(rollType)) {
    return {
      success: false,
      error: `Invalid roll type. Use: ${Object.values(ROLL_TYPES).join(', ')}`,
      errorCode: LOOT_RESULTS.INVALID_ROLL_TYPE
    };
  }

  // Get the pending roll
  const rollEntry = pendingRolls.get(rollId);
  if (!rollEntry) {
    return {
      success: false,
      error: 'Roll not found or already resolved',
      errorCode: LOOT_RESULTS.ROLL_NOT_FOUND
    };
  }

  // Check expiry
  if (rollEntry.expiresAt <= Date.now()) {
    return resolveExpiredRoll(rollId, rollEntry, options.randomFn);
  }

  // Check if character already rolled
  if (rollEntry.rolls.has(characterId)) {
    return {
      success: false,
      error: 'You have already rolled for this item',
      errorCode: LOOT_RESULTS.ROLL_ALREADY_SUBMITTED
    };
  }

  // Verify character is in the party
  const party = partyService.getPartyById(rollEntry.partyId);
  const isMember = party && party.members.some(m => m.characterId === characterId);
  if (!isMember) {
    return {
      success: false,
      error: 'You are not a member of this party',
      errorCode: LOOT_RESULTS.NOT_IN_PARTY
    };
  }

  // Generate roll value (1-100)
  const rng = options.randomFn || Math.random;
  const rollValue = rollType === ROLL_TYPES.PASS ? 0 : Math.floor(rng() * 100) + 1;

  // Store roll
  rollEntry.rolls.set(characterId, { type: rollType, value: rollValue });

  // Check if all party members have rolled
  if (rollEntry.rolls.size >= rollEntry.memberCount) {
    return resolveRoll(rollId, rollEntry);
  }

  const remaining = rollEntry.memberCount - rollEntry.rolls.size;
  return {
    success: true,
    rollId,
    itemId: rollEntry.itemId,
    itemName: rollEntry.itemName,
    characterId,
    rollType,
    rollValue,
    pending: true,
    remainingRolls: remaining,
    message: `You rolled ${rollType === ROLL_TYPES.PASS ? 'Pass' : rollValue} for ${rollEntry.itemName}. Waiting for ${remaining} more roll(s).`
  };
}

/**
 * Resolve a Need Before Greed roll and determine the winner
 * @param {string} rollId - Roll ID
 * @param {Object} rollEntry - Roll entry
 * @returns {Object} Resolution result with winner
 */
function resolveRoll(rollId, rollEntry) {
  const rolls = rollEntry.rolls;

  // Collect need and greed rolls
  const needRolls = [];
  const greedRolls = [];

  for (const [characterId, roll] of rolls) {
    if (roll.type === ROLL_TYPES.NEED) {
      needRolls.push({ characterId, value: roll.value });
    } else if (roll.type === ROLL_TYPES.GREED) {
      greedRolls.push({ characterId, value: roll.value });
    }
  }

  let winner = null;
  let winnerPool = needRolls.length > 0 ? needRolls : greedRolls;

  if (winnerPool.length > 0) {
    // Highest roll wins
    winnerPool.sort((a, b) => b.value - a.value);
    winner = winnerPool[0];
  }

  // Build roll summary
  const rollSummary = [];
  for (const [characterId, roll] of rolls) {
    rollSummary.push({
      characterId,
      rollType: roll.type,
      rollValue: roll.value
    });
  }

  // Remove from pending
  pendingRolls.delete(rollId);

  const result = {
    success: true,
    rollId,
    partyId: rollEntry.partyId,
    partyName: rollEntry.partyName,
    itemId: rollEntry.itemId,
    itemName: rollEntry.itemName,
    quantity: rollEntry.quantity,
    resolved: true,
    rolls: rollSummary,
    winner: winner ? winner.characterId : null,
    message: winner
      ? `${rollEntry.itemName} awarded to character #${winner.characterId} (rolled ${winner.value})`
      : `${rollEntry.itemName} — no one wanted it. Item remains unclaimed.`
  };

  return result;
}

/**
 * Resolve an expired roll (auto-award to highest roller if any)
 * @param {string} rollId - Roll ID
 * @param {Object} rollEntry - Roll entry
 * @param {Function} [randomFn] - Random function for ties
 * @returns {Object} Resolution result
 */
function resolveExpiredRoll(rollId, rollEntry, randomFn) {
  if (rollEntry.rolls.size === 0) {
    pendingRolls.delete(rollId);
    return {
      success: true,
      rollId,
      partyId: rollEntry.partyId,
      itemId: rollEntry.itemId,
      itemName: rollEntry.itemName,
      resolved: true,
      expired: true,
      winner: null,
      message: `Roll for ${rollEntry.itemName} expired with no participants. Item unclaimed.`
    };
  }

  return resolveRoll(rollId, rollEntry);
}

// ============================================
// Leader Distribution
// ============================================

/**
 * Initiate leader-distributes mode for dropped items
 * Creates pending assignments for the leader to resolve
 * @param {string} partyId - Party ID
 * @param {Object} party - Party object
 * @param {Array} drops - Dropped items
 * @returns {Object} Initiation result with pending assignment IDs
 */
function initiateLeaderDistribution(partyId, party, drops) {
  const now = Date.now();
  const expiresAt = now + config.assignmentExpiryMs;
  const createdAssignments = [];

  for (const drop of drops) {
    assignmentIdCounter++;
    const assignmentId = `assign_${now}_${assignmentIdCounter}`;

    const assignment = {
      id: assignmentId,
      partyId,
      partyName: party.name,
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      createdAt: now,
      expiresAt
    };

    pendingAssignments.set(assignmentId, assignment);
    createdAssignments.push({
      assignmentId,
      itemId: drop.itemId,
      itemName: drop.itemName,
      quantity: drop.quantity || 1,
      expiresAt
    });
  }

  return {
    success: true,
    partyId,
    partyName: party.name,
    mode: LOOT_MODES.LEADER_DISTRIBUTES,
    pendingAssignments: createdAssignments,
    message: `${drops.length} item(s) waiting for leader to distribute. Use 'assign <assignmentId> <player>' to assign.`,
    requiresAction: true
  };
}

/**
 * Leader assigns a pending loot item to a party member
 * @param {string} assignmentId - Assignment ID
 * @param {number} leaderId - Character ID of the leader making the assignment
 * @param {number} targetCharacterId - Character ID of the recipient
 * @returns {Object} Assignment result
 */
function assignLoot(assignmentId, leaderId, targetCharacterId) {
  // Validate IDs
  if (!leaderId || typeof leaderId !== 'number' || leaderId <= 0) {
    return {
      success: false,
      error: 'Invalid leader character ID',
      errorCode: LOOT_RESULTS.INVALID_CHARACTER
    };
  }

  if (!targetCharacterId || typeof targetCharacterId !== 'number' || targetCharacterId <= 0) {
    return {
      success: false,
      error: 'Invalid target character ID',
      errorCode: LOOT_RESULTS.INVALID_TARGET
    };
  }

  // Get the pending assignment
  const assignment = pendingAssignments.get(assignmentId);
  if (!assignment) {
    return {
      success: false,
      error: 'Assignment not found or already resolved',
      errorCode: LOOT_RESULTS.ASSIGNMENT_NOT_FOUND
    };
  }

  // Verify leader is party leader
  const party = partyService.getPartyById(assignment.partyId);
  if (!party) {
    pendingAssignments.delete(assignmentId);
    return {
      success: false,
      error: 'Party no longer exists',
      errorCode: LOOT_RESULTS.PARTY_NOT_FOUND
    };
  }

  if (party.leader.characterId !== leaderId) {
    return {
      success: false,
      error: 'Only the party leader can assign loot',
      errorCode: LOOT_RESULTS.NOT_PARTY_LEADER
    };
  }

  // Verify target is a party member
  const targetMember = party.members.find(m => m.characterId === targetCharacterId);
  if (!targetMember) {
    return {
      success: false,
      error: 'Target player is not a member of this party',
      errorCode: LOOT_RESULTS.INVALID_TARGET
    };
  }

  // Remove from pending
  pendingAssignments.delete(assignmentId);

  return {
    success: true,
    assignmentId,
    partyId: assignment.partyId,
    partyName: party.name,
    itemId: assignment.itemId,
    itemName: assignment.itemName,
    quantity: assignment.quantity,
    assignedTo: targetCharacterId,
    assignedName: targetMember.characterName,
    message: `${assignment.itemName} assigned to ${targetMember.characterName}.`
  };
}

// ============================================
// Pending Roll / Assignment Queries
// ============================================

/**
 * Get all pending rolls for a party
 * @param {string} partyId - Party ID
 * @returns {Array<Object>} Pending roll summaries
 */
function getPartyPendingRolls(partyId) {
  const now = Date.now();
  const result = [];

  for (const [rollId, entry] of pendingRolls) {
    if (entry.partyId === partyId && entry.expiresAt > now) {
      result.push({
        rollId,
        itemId: entry.itemId,
        itemName: entry.itemName,
        quantity: entry.quantity,
        rollCount: entry.rolls.size,
        memberCount: entry.memberCount,
        expiresAt: entry.expiresAt,
        expiresIn: entry.expiresAt - now
      });
    }
  }

  return result;
}

/**
 * Get all pending assignments for a party
 * @param {string} partyId - Party ID
 * @returns {Array<Object>} Pending assignment summaries
 */
function getPartyPendingAssignments(partyId) {
  const now = Date.now();
  const result = [];

  for (const [assignmentId, entry] of pendingAssignments) {
    if (entry.partyId === partyId && entry.expiresAt > now) {
      result.push({
        assignmentId,
        itemId: entry.itemId,
        itemName: entry.itemName,
        quantity: entry.quantity,
        expiresAt: entry.expiresAt,
        expiresIn: entry.expiresAt - now
      });
    }
  }

  return result;
}

/**
 * Clean up expired rolls and assignments
 * @returns {Object} Count of expired items removed
 */
function cleanupExpired() {
  const now = Date.now();
  let expiredRolls = 0;
  let expiredAssignments = 0;

  for (const [rollId, entry] of pendingRolls) {
    if (entry.expiresAt <= now) {
      pendingRolls.delete(rollId);
      expiredRolls++;
    }
  }

  for (const [assignmentId, entry] of pendingAssignments) {
    if (entry.expiresAt <= now) {
      pendingAssignments.delete(assignmentId);
      expiredAssignments++;
    }
  }

  return { expiredRolls, expiredAssignments };
}

// ============================================
// Formatting
// ============================================

/**
 * Format a human-readable loot mode name
 * @param {string} mode - Loot mode constant
 * @returns {string} Human-readable name
 */
function formatModeName(mode) {
  const names = {
    [LOOT_MODES.FREE_FOR_ALL]: 'Free for All',
    [LOOT_MODES.ROUND_ROBIN]: 'Round Robin',
    [LOOT_MODES.NEED_BEFORE_GREED]: 'Need Before Greed',
    [LOOT_MODES.LEADER_DISTRIBUTES]: 'Leader Distributes',
    [LOOT_MODES.RANDOM]: 'Random'
  };
  return names[mode] || mode;
}

/**
 * Format a loot distribution result for display
 * @param {Object} result - Result from distributeLoot or assignLoot
 * @returns {string} Formatted display string
 */
function formatLootResult(result) {
  if (!result) return 'Invalid loot result.';
  if (!result.success) return result.error || 'Loot distribution failed.';

  return result.message || 'Loot distributed.';
}

/**
 * Format loot mode status for a party
 * @param {string} partyId - Party ID
 * @returns {string} Formatted status string
 */
function formatLootModeStatus(partyId) {
  const mode = getLootMode(partyId);
  const party = partyService.getPartyById(partyId);
  const partyName = party ? party.name : 'Party';

  return `${partyName} loot mode: ${formatModeName(mode)}`;
}

// ============================================
// Reset (for testing)
// ============================================

/**
 * Reset all state (for testing)
 */
function reset() {
  partyLootModes.clear();
  roundRobinIndex.clear();
  pendingRolls.clear();
  pendingAssignments.clear();
  rollIdCounter = 0;
  assignmentIdCounter = 0;
  resetConfig();
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  LOOT_MODES,
  ROLL_TYPES,
  LOOT_RESULTS,
  DEFAULT_CONFIG,

  // Configuration
  configure,
  getConfig,
  resetConfig,

  // Loot mode management
  setLootMode,
  getLootMode,

  // Distribution
  distributeLoot,
  distributeFreeForAll,
  distributeRoundRobin,
  distributeRandom,
  initiateNeedBeforeGreed,
  initiateLeaderDistribution,

  // Need Before Greed rolls
  submitRoll,
  resolveRoll,

  // Leader assignment
  assignLoot,

  // Queries
  getPartyPendingRolls,
  getPartyPendingAssignments,
  cleanupExpired,

  // Formatting
  formatModeName,
  formatLootResult,
  formatLootModeStatus,

  // Reset
  reset
};
