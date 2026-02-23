/**
 * Reputation Command
 * Allows players to view their reputation standing with NPCs and factions.
 * Usage: reputation [npc|faction] [name], rep, standing
 */

const npcReputationService = require('../services/npcReputationService');

// Command aliases
const REPUTATION_ALIASES = new Set([
  'reputation', 'rep', 'standing', 'honor', 'relations'
]);

// Subcommand types
const SUBCOMMAND_TYPES = {
  VIEW_ALL: 'view_all',      // reputation (show all)
  VIEW_NPC: 'view_npc',      // reputation npc <name>
  VIEW_FACTION: 'view_faction', // reputation faction <name>
  HELP: 'help'
};

// ==========================================
// Command recognition
// ==========================================

/**
 * Check if input is a reputation command
 * @param {string} input
 * @returns {boolean}
 */
function isReputationCommand(input) {
  if (!input || typeof input !== 'string') return false;
  const lower = input.trim().toLowerCase();
  if (!lower) return false;
  const firstWord = lower.split(/\s+/)[0];
  return REPUTATION_ALIASES.has(firstWord);
}

// ==========================================
// Parsing
// ==========================================

/**
 * Parse a reputation command into structured data
 * @param {string} input
 * @returns {{isReputation: boolean, subcommand?: string, target?: string, targetType?: string}}
 */
function parseReputationCommand(input) {
  if (!input || typeof input !== 'string') return { isReputation: false };
  const trimmed = input.trim();
  if (!trimmed) return { isReputation: false };
  const lower = trimmed.toLowerCase();
  const parts = lower.split(/\s+/);
  const command = parts[0];

  if (!REPUTATION_ALIASES.has(command)) return { isReputation: false };

  // Base case: just "reputation" or alias
  if (parts.length === 1) {
    return { isReputation: true, subcommand: SUBCOMMAND_TYPES.VIEW_ALL };
  }

  const sub = parts[1];

  // reputation help
  if (sub === 'help') {
    return { isReputation: true, subcommand: SUBCOMMAND_TYPES.HELP };
  }

  // reputation npc <name>
  if (sub === 'npc' && parts.length >= 3) {
    return {
      isReputation: true,
      subcommand: SUBCOMMAND_TYPES.VIEW_NPC,
      target: parts.slice(2).join(' '),
      targetType: 'npc'
    };
  }

  // reputation faction <name>
  if ((sub === 'faction' || sub === 'fac') && parts.length >= 3) {
    return {
      isReputation: true,
      subcommand: SUBCOMMAND_TYPES.VIEW_FACTION,
      target: parts.slice(2).join(' '),
      targetType: 'faction'
    };
  }

  // reputation <name> — treat as NPC or faction name lookup
  if (parts.length >= 2) {
    return {
      isReputation: true,
      subcommand: SUBCOMMAND_TYPES.VIEW_NPC,
      target: parts.slice(1).join(' '),
      targetType: 'auto'
    };
  }

  return { isReputation: true, subcommand: SUBCOMMAND_TYPES.VIEW_ALL };
}

// ==========================================
// Execution (pure, no DB)
// ==========================================

/**
 * Execute view all reputations (pure, uses in-memory service)
 * @param {string} characterId
 * @returns {Object}
 */
function executeViewAll(characterId) {
  // This returns the config/meta — actual per-NPC data requires DB lookup
  // For pure execution we return the standing tiers info
  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.VIEW_ALL,
    characterId,
    standingTiers: npcReputationService.STANDING
  };
}

/**
 * Execute help subcommand
 * @returns {Object}
 */
function executeHelp() {
  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.HELP
  };
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format reputation view all result
 * @param {Object} result
 * @param {Array} reputationList - Array of {name, type, value, standing} objects
 * @returns {string}
 */
function formatViewAllResult(result, reputationList = []) {
  if (!result || !result.success) {
    return result ? result.error || 'Failed to retrieve reputation.' : 'Failed to retrieve reputation.';
  }

  const lines = ['=== Your Reputations ==='];

  if (reputationList.length === 0) {
    lines.push('You have no reputation history with any NPCs or factions yet.');
    lines.push('Complete quests, trade, and interact with the world to build your reputation.');
    return lines.join('\n');
  }

  // Group by type
  const npcs = reputationList.filter(r => r.type === 'npc');
  const factions = reputationList.filter(r => r.type === 'faction');

  if (factions.length > 0) {
    lines.push('\n--- Factions ---');
    for (const r of factions) {
      const sign = r.value > 0 ? '+' : '';
      lines.push(`  ${r.name}: ${r.standing} (${sign}${r.value})`);
    }
  }

  if (npcs.length > 0) {
    lines.push('\n--- NPCs ---');
    for (const r of npcs) {
      const sign = r.value > 0 ? '+' : '';
      lines.push(`  ${r.name}: ${r.standing} (${sign}${r.value})`);
    }
  }

  return lines.join('\n');
}

/**
 * Format NPC reputation detail result
 * @param {Object} result - from npcReputationService.formatReputationSummary context
 * @param {string} npcName
 * @param {string} characterId
 * @param {string} npcId
 * @returns {string}
 */
function formatNpcReputationResult(npcName, characterId, npcId) {
  return npcReputationService.formatReputationSummary(characterId, npcId, npcName);
}

/**
 * Format help text
 * @returns {string}
 */
function formatHelpResult() {
  return [
    '=== Reputation Commands ===',
    '',
    'reputation               - View all your reputations',
    'reputation <name>        - View reputation with NPC or faction by name',
    'reputation npc <name>    - View NPC reputation detail',
    'reputation faction <name>- View faction reputation detail',
    'reputation help          - Show this help message',
    '',
    '--- Standing Tiers ---',
    '  Exalted    (+900 to +1000) - Maximum standing',
    '  Revered    (+750 to +899)  - Exceptional standing',
    '  Honored    (+500 to +749)  - High standing',
    '  Friendly   (+100 to +499)  - Good standing, better prices',
    '  Neutral    (-99  to +99 )  - Default standing',
    '  Unfriendly (-100 to -499)  - Poor standing, worse prices',
    '  Hostile    (-500 to -749)  - May attack you',
    '  Hated      (-750 to -1000) - Will attack on sight',
    '',
    'Completing quests, trading fairly, and giving gifts increases reputation.',
    'Stealing, attacking, and abandoning quests decreases reputation.'
  ].join('\n');
}

/**
 * Format faction reputation result
 * @param {string} factionName
 * @param {string} characterId
 * @param {string} factionId
 * @returns {string}
 */
function formatFactionReputationResult(factionName, characterId, factionId) {
  const value = npcReputationService.getFactionReputation(characterId, factionId);
  const standing = npcReputationService.getFactionStanding(characterId, factionId);
  const sign = value > 0 ? '+' : '';

  return [
    `=== Reputation: ${factionName} (Faction) ===`,
    `Standing: ${standing}`,
    `Value: ${sign}${value} / ${npcReputationService.MAX_REPUTATION}`
  ].join('\n');
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  SUBCOMMAND_TYPES,
  REPUTATION_ALIASES,
  // Parsing
  isReputationCommand,
  parseReputationCommand,
  // Execution
  executeViewAll,
  executeHelp,
  // Formatting
  formatViewAllResult,
  formatNpcReputationResult,
  formatFactionReputationResult,
  formatHelpResult
};
