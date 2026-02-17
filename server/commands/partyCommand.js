/**
 * Party Command
 * Parses and executes the "party" command to display party member list
 */

const partyService = require('../services/partyService');

// Party command aliases
const PARTY_ALIASES = [
  'party',
  'group',
  'team',
  'members',
  'party members',
  'group members',
  'team members',
  'show party',
  'show group',
  'view party',
  'view group',
  'check party',
  'check group'
];

// Party prefixes for sub-commands (party list, party info, etc.)
const PARTY_PREFIXES = [
  'party ',
  'group ',
  'team '
];

// Subcommand types
const SUBCOMMAND_TYPES = {
  LIST: 'list',      // Show member list (default)
  INFO: 'info',      // Show party info with more details
  INVITATIONS: 'invitations'  // Show pending invitations
};

// Subcommand aliases
const SUBCOMMAND_ALIASES = {
  // LIST aliases
  list: SUBCOMMAND_TYPES.LIST,
  members: SUBCOMMAND_TYPES.LIST,
  show: SUBCOMMAND_TYPES.LIST,
  view: SUBCOMMAND_TYPES.LIST,

  // INFO aliases
  info: SUBCOMMAND_TYPES.INFO,
  status: SUBCOMMAND_TYPES.INFO,
  details: SUBCOMMAND_TYPES.INFO,

  // INVITATIONS aliases
  invitations: SUBCOMMAND_TYPES.INVITATIONS,
  invites: SUBCOMMAND_TYPES.INVITATIONS,
  pending: SUBCOMMAND_TYPES.INVITATIONS
};

/**
 * Check if input is a party command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a party command
 */
function isPartyCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check exact aliases
  if (PARTY_ALIASES.includes(normalized)) {
    return true;
  }

  // Check prefixes (party list, party info, etc.)
  for (const prefix of PARTY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a party command
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parsePartyCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isParty: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isParty: false,
      error: 'Empty input'
    };
  }

  // Check exact aliases - default to list
  if (PARTY_ALIASES.includes(normalized)) {
    return {
      isParty: true,
      subcommand: SUBCOMMAND_TYPES.LIST,
      originalInput: input
    };
  }

  // Check prefixes
  for (const prefix of PARTY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const arg = normalized.slice(prefix.length).trim();

      // If no argument or whitespace, default to list
      if (!arg) {
        return {
          isParty: true,
          subcommand: SUBCOMMAND_TYPES.LIST,
          originalInput: input
        };
      }

      // Check if argument is a known subcommand
      const subcommand = SUBCOMMAND_ALIASES[arg];
      if (subcommand) {
        return {
          isParty: true,
          subcommand,
          originalInput: input
        };
      }

      // Unknown subcommand - default to list but flag it
      return {
        isParty: true,
        subcommand: SUBCOMMAND_TYPES.LIST,
        unknownSubcommand: arg,
        originalInput: input
      };
    }
  }

  return {
    isParty: false,
    originalInput: input
  };
}

/**
 * Execute the party list command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options
 * @returns {Object} Result containing party member information
 */
function executePartyList(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get character's party
  const party = partyService.getCharacterParty(characterId);

  if (!party) {
    return {
      success: true,
      inParty: false,
      subcommand: SUBCOMMAND_TYPES.LIST,
      message: 'You are not in a party.'
    };
  }

  // Get party members
  const membersResult = partyService.getPartyMembers(party.id);

  if (!membersResult.success) {
    return {
      success: false,
      error: membersResult.error,
      errorCode: membersResult.errorCode
    };
  }

  return {
    success: true,
    inParty: true,
    subcommand: SUBCOMMAND_TYPES.LIST,
    partyId: party.id,
    partyName: party.name,
    partyState: party.state,
    leader: {
      characterId: party.leader.characterId,
      characterName: party.leader.characterName
    },
    members: membersResult.members,
    memberCount: membersResult.memberCount,
    maxSize: membersResult.maxSize,
    isLeader: party.leader.characterId === characterId
  };
}

/**
 * Execute the party info command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options
 * @returns {Object} Result containing detailed party information
 */
function executePartyInfo(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get character's party
  const party = partyService.getCharacterParty(characterId);

  if (!party) {
    return {
      success: true,
      inParty: false,
      subcommand: SUBCOMMAND_TYPES.INFO,
      message: 'You are not in a party.'
    };
  }

  // Get party members
  const membersResult = partyService.getPartyMembers(party.id);

  if (!membersResult.success) {
    return {
      success: false,
      error: membersResult.error,
      errorCode: membersResult.errorCode
    };
  }

  // Get pending invitations (only for leader)
  let pendingInvitations = [];
  if (party.leader.characterId === characterId) {
    pendingInvitations = partyService.getPartyInvitations(party.id);
  }

  return {
    success: true,
    inParty: true,
    subcommand: SUBCOMMAND_TYPES.INFO,
    partyId: party.id,
    partyName: party.name,
    partyState: party.state,
    createdAt: party.createdAt,
    leader: {
      characterId: party.leader.characterId,
      characterName: party.leader.characterName
    },
    members: membersResult.members,
    memberCount: membersResult.memberCount,
    maxSize: membersResult.maxSize,
    isLeader: party.leader.characterId === characterId,
    pendingInvitations,
    recentLog: (party.log || []).slice(-5) // Last 5 log entries
  };
}

/**
 * Execute the party invitations command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options
 * @returns {Object} Result containing invitation information
 */
function executePartyInvitations(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get pending invitations for this character
  const invitations = partyService.getCharacterInvitations(characterId);

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.INVITATIONS,
    characterId,
    invitations,
    invitationCount: invitations.length
  };
}

/**
 * Execute the party command using parsed input
 * @param {number} characterId - ID of the character
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Object} Result
 */
function executePartyCommand(characterId, input, options = {}) {
  const parsed = parsePartyCommand(input);

  if (!parsed.isParty) {
    return {
      success: false,
      isPartyCommand: false,
      error: 'Not a party command',
      errorCode: 'NOT_PARTY_COMMAND'
    };
  }

  let result;
  switch (parsed.subcommand) {
    case SUBCOMMAND_TYPES.INFO:
      result = executePartyInfo(characterId, options);
      break;
    case SUBCOMMAND_TYPES.INVITATIONS:
      result = executePartyInvitations(characterId, options);
      break;
    case SUBCOMMAND_TYPES.LIST:
    default:
      result = executePartyList(characterId, options);
      break;
  }

  return {
    ...result,
    isPartyCommand: true,
    unknownSubcommand: parsed.unknownSubcommand
  };
}

/**
 * Format party list result for text output
 * @param {Object} result - Result from executePartyList or similar
 * @returns {string} Formatted text description
 */
function formatPartyResult(result) {
  if (!result) {
    return 'Could not retrieve party information.';
  }

  if (!result.success) {
    return result.error || 'An error occurred.';
  }

  // Handle not in party
  if (result.inParty === false) {
    if (result.subcommand === SUBCOMMAND_TYPES.INVITATIONS) {
      if (result.invitationCount === 0) {
        return 'You have no pending party invitations.';
      }
      // Show invitations even if not in party
      const lines = ['=== Pending Party Invitations ===', ''];
      for (const inv of result.invitations) {
        const expiresInSec = Math.floor(inv.expiresIn / 1000);
        const expiresStr = expiresInSec > 60
          ? `${Math.floor(expiresInSec / 60)}m ${expiresInSec % 60}s`
          : `${expiresInSec}s`;
        lines.push(`  ${inv.partyName} (invited by ${inv.inviterName})`);
        lines.push(`    Expires in: ${expiresStr}`);
        lines.push(`    Invitation ID: ${inv.id}`);
        lines.push('');
      }
      lines.push(`Total: ${result.invitationCount} invitation(s)`);
      lines.push('');
      lines.push('Use "accept <invitation_id>" or "decline <invitation_id>" to respond.');
      return lines.join('\n');
    }
    return result.message || 'You are not in a party.';
  }

  // Format based on subcommand
  switch (result.subcommand) {
    case SUBCOMMAND_TYPES.INFO:
      return formatPartyInfo(result);
    case SUBCOMMAND_TYPES.INVITATIONS:
      return formatPartyInvitations(result);
    case SUBCOMMAND_TYPES.LIST:
    default:
      return formatPartyList(result);
  }
}

/**
 * Format party list (members only)
 * @param {Object} result - Result from executePartyList
 * @returns {string} Formatted text
 */
function formatPartyList(result) {
  const lines = [];

  lines.push(`=== ${result.partyName} ===`);
  lines.push('');
  lines.push(`Members (${result.memberCount}/${result.maxSize}):`);

  for (const member of result.members) {
    const leaderTag = member.isLeader ? ' [Leader]' : '';
    lines.push(`  ${member.characterName}${leaderTag}`);
  }

  if (result.isLeader) {
    lines.push('');
    lines.push('You are the party leader.');
  }

  return lines.join('\n');
}

/**
 * Format party info (detailed)
 * @param {Object} result - Result from executePartyInfo
 * @returns {string} Formatted text
 */
function formatPartyInfo(result) {
  const lines = [];

  lines.push(`=== ${result.partyName} ===`);
  lines.push('');
  lines.push(`Status: ${result.partyState}`);
  lines.push(`Leader: ${result.leader.characterName}`);
  lines.push(`Members: ${result.memberCount}/${result.maxSize}`);

  // Member list
  lines.push('');
  lines.push('Party Members:');
  for (const member of result.members) {
    const leaderTag = member.isLeader ? ' [Leader]' : '';
    const joinedDate = new Date(member.joinedAt).toLocaleString();
    lines.push(`  ${member.characterName}${leaderTag}`);
    lines.push(`    Joined: ${joinedDate}`);
  }

  // Pending invitations (leader only)
  if (result.isLeader && result.pendingInvitations.length > 0) {
    lines.push('');
    lines.push('Pending Invitations:');
    for (const inv of result.pendingInvitations) {
      const expiresInSec = Math.floor(inv.expiresIn / 1000);
      const expiresStr = expiresInSec > 60
        ? `${Math.floor(expiresInSec / 60)}m ${expiresInSec % 60}s`
        : `${expiresInSec}s`;
      lines.push(`  ${inv.targetName} (expires in ${expiresStr})`);
    }
  }

  // Recent activity
  if (result.recentLog && result.recentLog.length > 0) {
    lines.push('');
    lines.push('Recent Activity:');
    for (const entry of result.recentLog) {
      lines.push(`  - ${entry.message}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format party invitations
 * @param {Object} result - Result from executePartyInvitations
 * @returns {string} Formatted text
 */
function formatPartyInvitations(result) {
  if (result.invitationCount === 0) {
    return 'You have no pending party invitations.';
  }

  const lines = ['=== Pending Party Invitations ===', ''];

  for (const inv of result.invitations) {
    const expiresInSec = Math.floor(inv.expiresIn / 1000);
    const expiresStr = expiresInSec > 60
      ? `${Math.floor(expiresInSec / 60)}m ${expiresInSec % 60}s`
      : `${expiresInSec}s`;
    lines.push(`  ${inv.partyName} (invited by ${inv.inviterName})`);
    lines.push(`    Expires in: ${expiresStr}`);
    lines.push(`    Invitation ID: ${inv.id}`);
    lines.push('');
  }

  lines.push(`Total: ${result.invitationCount} invitation(s)`);
  lines.push('');
  lines.push('Use "accept <invitation_id>" or "decline <invitation_id>" to respond.');

  return lines.join('\n');
}

/**
 * Format a single party member line
 * @param {Object} member - Member object
 * @param {Object} options - Formatting options
 * @returns {string} Formatted member line
 */
function formatMemberLine(member, options = {}) {
  const leaderTag = member.isLeader ? ' [Leader]' : '';
  const showJoinDate = options.showJoinDate !== false && member.joinedAt;

  let line = `${member.characterName}${leaderTag}`;

  if (showJoinDate) {
    const joinedDate = new Date(member.joinedAt).toLocaleString();
    line += ` (joined: ${joinedDate})`;
  }

  return line;
}

/**
 * Get all party command aliases
 * @returns {Array<string>} Array of party command aliases
 */
function getPartyAliases() {
  return [...PARTY_ALIASES];
}

/**
 * Get all party command prefixes
 * @returns {Array<string>} Array of party command prefixes
 */
function getPartyPrefixes() {
  return [...PARTY_PREFIXES];
}

/**
 * Get subcommand aliases
 * @returns {Object} Copy of subcommand aliases
 */
function getSubcommandAliases() {
  return { ...SUBCOMMAND_ALIASES };
}

/**
 * Add a custom alias
 * @param {string} alias - Alias to add
 * @returns {boolean} True if added
 */
function addPartyAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }
  const normalized = alias.toLowerCase().trim();
  if (PARTY_ALIASES.includes(normalized)) {
    return false;
  }
  PARTY_ALIASES.push(normalized);
  return true;
}

/**
 * Add a custom prefix
 * @param {string} prefix - Prefix to add
 * @returns {boolean} True if added
 */
function addPartyPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }
  const normalized = prefix.toLowerCase();
  if (PARTY_PREFIXES.includes(normalized)) {
    return false;
  }
  PARTY_PREFIXES.push(normalized);
  return true;
}

module.exports = {
  // Command detection and parsing
  isPartyCommand,
  parsePartyCommand,

  // Execution functions
  executePartyList,
  executePartyInfo,
  executePartyInvitations,
  executePartyCommand,

  // Formatting
  formatPartyResult,
  formatPartyList,
  formatPartyInfo,
  formatPartyInvitations,
  formatMemberLine,

  // Accessors
  getPartyAliases,
  getPartyPrefixes,
  getSubcommandAliases,
  addPartyAlias,
  addPartyPrefix,

  // Constants
  PARTY_ALIASES,
  PARTY_PREFIXES,
  SUBCOMMAND_TYPES,
  SUBCOMMAND_ALIASES
};
