/**
 * Party Leader Command
 * Handles party leader controls: kick, disband, promote (transfer leadership), leave
 * Commands: "party kick <name>", "party disband", "party promote <name>", "party leave"
 */

const partyService = require('../services/partyService');

/**
 * Leader subcommand types
 */
const LEADER_SUBCOMMAND_TYPES = {
  KICK: 'kick',
  DISBAND: 'disband',
  PROMOTE: 'promote',
  LEAVE: 'leave'
};

/**
 * Command prefixes that trigger leader commands
 */
const LEADER_PREFIXES = ['party ', 'group ', 'team '];

/**
 * Subcommand keyword aliases
 */
const SUBCOMMAND_ALIASES = {
  // KICK aliases
  kick: LEADER_SUBCOMMAND_TYPES.KICK,
  remove: LEADER_SUBCOMMAND_TYPES.KICK,
  boot: LEADER_SUBCOMMAND_TYPES.KICK,

  // DISBAND aliases
  disband: LEADER_SUBCOMMAND_TYPES.DISBAND,
  dissolve: LEADER_SUBCOMMAND_TYPES.DISBAND,
  breakup: LEADER_SUBCOMMAND_TYPES.DISBAND,

  // PROMOTE aliases
  promote: LEADER_SUBCOMMAND_TYPES.PROMOTE,
  transfer: LEADER_SUBCOMMAND_TYPES.PROMOTE,
  leader: LEADER_SUBCOMMAND_TYPES.PROMOTE,
  makeleader: LEADER_SUBCOMMAND_TYPES.PROMOTE,

  // LEAVE aliases
  leave: LEADER_SUBCOMMAND_TYPES.LEAVE,
  quit: LEADER_SUBCOMMAND_TYPES.LEAVE,
  exit: LEADER_SUBCOMMAND_TYPES.LEAVE
};

/**
 * Commands that require a target name argument
 */
const COMMANDS_REQUIRING_TARGET = new Set([
  LEADER_SUBCOMMAND_TYPES.KICK,
  LEADER_SUBCOMMAND_TYPES.PROMOTE
]);

/**
 * Check if input is a party leader command
 * @param {string} input - Player input string
 * @returns {boolean} True if input matches a leader command
 */
function isPartyLeaderCommand(input) {
  if (!input || typeof input !== 'string') return false;
  const normalized = input.toLowerCase().trim();
  if (!normalized) return false;

  for (const prefix of LEADER_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const rest = normalized.slice(prefix.length).trim();
      const keyword = rest.split(/\s+/)[0];
      if (keyword && SUBCOMMAND_ALIASES[keyword] !== undefined) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Parse a party leader command
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parsePartyLeaderCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return { isLeaderCommand: false, error: 'Invalid input' };
  }

  const normalized = input.toLowerCase().trim();
  if (!normalized) {
    return { isLeaderCommand: false, error: 'Empty input' };
  }

  for (const prefix of LEADER_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const rest = normalized.slice(prefix.length).trim();
      const parts = rest.split(/\s+/);
      const keyword = parts[0];
      const subcommand = SUBCOMMAND_ALIASES[keyword];

      if (!subcommand) {
        return { isLeaderCommand: false, originalInput: input };
      }

      const targetName = parts.slice(1).join(' ').trim() || null;

      // Require a target for kick and promote
      if (COMMANDS_REQUIRING_TARGET.has(subcommand) && !targetName) {
        return {
          isLeaderCommand: true,
          subcommand,
          targetName: null,
          missingTarget: true,
          originalInput: input
        };
      }

      return {
        isLeaderCommand: true,
        subcommand,
        targetName,
        originalInput: input
      };
    }
  }

  return { isLeaderCommand: false, originalInput: input };
}

/**
 * Resolve a member by name within a party
 * @param {Object} party - Party object
 * @param {string} targetName - Case-insensitive character name to find
 * @returns {Object|null} Matched member or null
 */
function findMemberByName(party, targetName) {
  if (!party || !targetName) return null;
  const lower = targetName.toLowerCase();
  return party.members.find(m => m.characterName.toLowerCase() === lower) || null;
}

/**
 * Execute party kick command
 * @param {number} characterId - Character ID of the leader
 * @param {string} targetName - Name of the member to kick
 * @param {Object} [options] - Options
 * @param {Object} [options.partyOverride] - Party object override for testing
 * @returns {Object} Result
 */
function executeKick(characterId, targetName, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: 'INVALID_CHARACTER' };
  }

  if (!targetName || typeof targetName !== 'string' || !targetName.trim()) {
    return { success: false, error: 'You must specify a character name to kick', errorCode: 'MISSING_TARGET' };
  }

  const party = options.partyOverride || partyService.getCharacterParty(characterId);
  if (!party) {
    return { success: false, error: 'You are not in a party', errorCode: 'NOT_IN_PARTY' };
  }

  if (party.leader.characterId !== characterId) {
    return { success: false, error: 'Only the party leader can kick members', errorCode: 'NOT_PARTY_LEADER' };
  }

  const target = findMemberByName(party, targetName.trim());
  if (!target) {
    return {
      success: false,
      error: `No party member named "${targetName}" was found`,
      errorCode: 'NOT_IN_PARTY'
    };
  }

  if (target.characterId === characterId) {
    return {
      success: false,
      error: 'You cannot kick yourself. Use "party disband" or "party leave" instead.',
      errorCode: 'CANNOT_KICK_SELF'
    };
  }

  return partyService.kickMember(party.id, characterId, target.characterId);
}

/**
 * Execute party disband command
 * @param {number} characterId - Character ID of the leader
 * @param {Object} [options] - Options
 * @param {Object} [options.partyOverride] - Party object override for testing
 * @returns {Object} Result
 */
function executeDisband(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: 'INVALID_CHARACTER' };
  }

  const party = options.partyOverride || partyService.getCharacterParty(characterId);
  if (!party) {
    return { success: false, error: 'You are not in a party', errorCode: 'NOT_IN_PARTY' };
  }

  if (party.leader.characterId !== characterId) {
    return { success: false, error: 'Only the party leader can disband the party', errorCode: 'NOT_PARTY_LEADER' };
  }

  return partyService.disbandParty(party.id, characterId);
}

/**
 * Execute party promote (transfer leadership) command
 * @param {number} characterId - Character ID of the current leader
 * @param {string} targetName - Name of the member to promote
 * @param {Object} [options] - Options
 * @param {Object} [options.partyOverride] - Party object override for testing
 * @returns {Object} Result
 */
function executePromote(characterId, targetName, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: 'INVALID_CHARACTER' };
  }

  if (!targetName || typeof targetName !== 'string' || !targetName.trim()) {
    return { success: false, error: 'You must specify a character name to promote', errorCode: 'MISSING_TARGET' };
  }

  const party = options.partyOverride || partyService.getCharacterParty(characterId);
  if (!party) {
    return { success: false, error: 'You are not in a party', errorCode: 'NOT_IN_PARTY' };
  }

  if (party.leader.characterId !== characterId) {
    return { success: false, error: 'Only the party leader can promote members', errorCode: 'NOT_PARTY_LEADER' };
  }

  const target = findMemberByName(party, targetName.trim());
  if (!target) {
    return {
      success: false,
      error: `No party member named "${targetName}" was found`,
      errorCode: 'NOT_IN_PARTY'
    };
  }

  if (target.characterId === characterId) {
    return {
      success: false,
      error: 'You are already the party leader',
      errorCode: 'ALREADY_LEADER'
    };
  }

  return partyService.transferLeadership(party.id, characterId, target.characterId);
}

/**
 * Execute party leave command
 * @param {number} characterId - Character ID of the member leaving
 * @returns {Object} Result
 */
function executeLeave(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0 || !Number.isInteger(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: 'INVALID_CHARACTER' };
  }
  return partyService.leaveParty(characterId);
}

/**
 * Execute a party leader command from parsed input
 * @param {number} characterId - Character ID
 * @param {string} input - Raw player input
 * @param {Object} [options] - Options
 * @returns {Object} Result
 */
function executePartyLeaderCommand(characterId, input, options = {}) {
  const parsed = parsePartyLeaderCommand(input);

  if (!parsed.isLeaderCommand) {
    return {
      success: false,
      isLeaderCommand: false,
      error: 'Not a party leader command',
      errorCode: 'NOT_LEADER_COMMAND'
    };
  }

  if (parsed.missingTarget) {
    const verb = parsed.subcommand === LEADER_SUBCOMMAND_TYPES.KICK ? 'kick' : 'promote';
    return {
      success: false,
      isLeaderCommand: true,
      error: `Usage: party ${verb} <character name>`,
      errorCode: 'MISSING_TARGET'
    };
  }

  let result;
  switch (parsed.subcommand) {
    case LEADER_SUBCOMMAND_TYPES.KICK:
      result = executeKick(characterId, parsed.targetName, options);
      break;
    case LEADER_SUBCOMMAND_TYPES.DISBAND:
      result = executeDisband(characterId, options);
      break;
    case LEADER_SUBCOMMAND_TYPES.PROMOTE:
      result = executePromote(characterId, parsed.targetName, options);
      break;
    case LEADER_SUBCOMMAND_TYPES.LEAVE:
      result = executeLeave(characterId);
      break;
    default:
      result = { success: false, error: 'Unknown leader subcommand', errorCode: 'UNKNOWN_SUBCOMMAND' };
  }

  return { ...result, isLeaderCommand: true, subcommand: parsed.subcommand };
}

/**
 * Format a party leader command result for text output
 * @param {Object} result - Result from execute functions
 * @returns {string} Formatted message
 */
function formatLeaderResult(result) {
  if (!result) return 'An error occurred.';
  if (!result.success) return result.error || 'Command failed.';
  return result.message || 'Done.';
}

module.exports = {
  // Detection and parsing
  isPartyLeaderCommand,
  parsePartyLeaderCommand,

  // Execution
  executeKick,
  executeDisband,
  executePromote,
  executeLeave,
  executePartyLeaderCommand,

  // Formatting
  formatLeaderResult,

  // Constants
  LEADER_SUBCOMMAND_TYPES,
  LEADER_PREFIXES,
  SUBCOMMAND_ALIASES,
  COMMANDS_REQUIRING_TARGET
};
