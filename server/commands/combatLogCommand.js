/**
 * Combat Log Command
 * Parses and executes commands to view combat history and logs
 * Supports viewing combat history list, individual logs, and statistics
 */

const combatLogService = require('../services/combatLogService');

/**
 * Command aliases for viewing combat logs
 */
const COMBAT_LOG_ALIASES = [
  'combatlog',
  'combatlogs',
  'clog',
  'battles',
  'battlelog',
  'fightlog',
  'combathistory'
];

/**
 * Command aliases for combat statistics
 */
const COMBAT_STATS_ALIASES = [
  'combatstats',
  'battlestats',
  'cstats',
  'fstats',
  'fightstats'
];

/**
 * Subcommand types
 */
const SUBCOMMAND_TYPES = {
  LIST: 'list',
  VIEW: 'view',
  STATS: 'stats',
  ENTRIES: 'entries',
  CLEAR: 'clear',
  LAST: 'last',
  RECENT: 'recent'
};

/**
 * Check if input is a combat log command
 * @param {string} input - Player input
 * @returns {boolean} True if combat log command
 */
function isCombatLogCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  const firstWord = normalized.split(/\s+/)[0];

  return COMBAT_LOG_ALIASES.includes(firstWord) || COMBAT_STATS_ALIASES.includes(firstWord);
}

/**
 * Parse a combat log command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseCombatLogCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isValid: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();
  const parts = normalized.split(/\s+/);
  const command = parts[0];

  // Check for stats command
  if (COMBAT_STATS_ALIASES.includes(command)) {
    return {
      isValid: true,
      command: 'stats',
      subcommand: SUBCOMMAND_TYPES.STATS,
      originalInput: input
    };
  }

  // Check for combat log command
  if (!COMBAT_LOG_ALIASES.includes(command)) {
    return {
      isValid: false,
      error: 'Not a combat log command'
    };
  }

  // Parse subcommand and arguments
  if (parts.length === 1) {
    // Just "combatlog" - show list
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.LIST,
      originalInput: input
    };
  }

  const arg = parts[1];

  // Check for named subcommands
  if (arg === 'list' || arg === 'history') {
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.LIST,
      limit: parts[2] ? parseInt(parts[2], 10) : 0,
      originalInput: input
    };
  }

  if (arg === 'stats' || arg === 'statistics') {
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.STATS,
      originalInput: input
    };
  }

  if (arg === 'last' || arg === 'recent') {
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.LAST,
      detailed: parts[2] === 'detailed' || parts[2] === 'full',
      originalInput: input
    };
  }

  if (arg === 'entries') {
    const logIndex = parts[2] ? parseInt(parts[2], 10) - 1 : 0;
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.ENTRIES,
      logIndex: isNaN(logIndex) ? 0 : logIndex,
      originalInput: input
    };
  }

  if (arg === 'clear') {
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.CLEAR,
      originalInput: input
    };
  }

  // Check if arg is a number (view specific log)
  const logNumber = parseInt(arg, 10);
  if (!isNaN(logNumber) && logNumber > 0) {
    const detailed = parts[2] === 'detailed' || parts[2] === 'full';
    return {
      isValid: true,
      command: 'combatlog',
      subcommand: SUBCOMMAND_TYPES.VIEW,
      logIndex: logNumber - 1, // Convert to 0-based index
      detailed,
      originalInput: input
    };
  }

  // Unknown subcommand - treat as list with potential limit
  return {
    isValid: true,
    command: 'combatlog',
    subcommand: SUBCOMMAND_TYPES.LIST,
    originalInput: input
  };
}

/**
 * Execute a combat log list command
 * @param {number} characterId - Character ID
 * @param {number} limit - Maximum logs to show
 * @returns {Object} Result
 */
function executeCombatLogList(characterId, limit = 10) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const logs = combatLogService.getCharacterCombatLogs(characterId, limit);

  if (logs.length === 0) {
    return {
      success: true,
      hasLogs: false,
      message: 'No combat history found. Engage in combat to start tracking.',
      displayText: 'You have no recorded combat history yet.'
    };
  }

  const displayText = combatLogService.formatCombatLogList(logs);

  return {
    success: true,
    hasLogs: true,
    logCount: logs.length,
    logs,
    message: `Found ${logs.length} combat log(s).`,
    displayText
  };
}

/**
 * Execute a combat log view command
 * @param {number} characterId - Character ID
 * @param {number} logIndex - Log index (0-based)
 * @param {boolean} detailed - Include detailed entries
 * @returns {Object} Result
 */
function executeCombatLogView(characterId, logIndex, detailed = false) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const log = combatLogService.getCombatLogByIndex(characterId, logIndex);

  if (!log) {
    return {
      success: false,
      error: `Combat log #${logIndex + 1} not found.`,
      errorCode: 'LOG_NOT_FOUND'
    };
  }

  const displayText = combatLogService.formatCombatLog(log, detailed);

  return {
    success: true,
    log,
    logIndex: logIndex + 1,
    detailed,
    message: `Viewing combat log #${logIndex + 1}.`,
    displayText
  };
}

/**
 * Execute a combat log entries command
 * @param {number} characterId - Character ID
 * @param {number} logIndex - Log index (0-based)
 * @param {number} limit - Maximum entries to show
 * @returns {Object} Result
 */
function executeCombatLogEntries(characterId, logIndex, limit = 50) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const log = combatLogService.getCombatLogByIndex(characterId, logIndex);

  if (!log) {
    return {
      success: false,
      error: `Combat log #${logIndex + 1} not found.`,
      errorCode: 'LOG_NOT_FOUND'
    };
  }

  const entries = combatLogService.getCombatLogEntries(characterId, logIndex, limit);

  if (entries.length === 0) {
    return {
      success: true,
      hasEntries: false,
      message: 'No entries found in this combat log.',
      displayText: 'This combat log has no entries.'
    };
  }

  // Format entries for display
  const lines = [
    `Combat Log #${logIndex + 1} - ${log.opponentName}`,
    '='.repeat(40)
  ];

  for (const entry of entries) {
    const turnPrefix = entry.turn > 0 ? `[T${entry.turn}] ` : '';
    lines.push(`${turnPrefix}${entry.message}`);
  }

  return {
    success: true,
    hasEntries: true,
    entryCount: entries.length,
    entries,
    message: `Showing ${entries.length} entries.`,
    displayText: lines.join('\n')
  };
}

/**
 * Execute a combat stats command
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function executeCombatStats(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const stats = combatLogService.getCharacterCombatStats(characterId);

  if (stats.totalCombats === 0) {
    return {
      success: true,
      hasStats: false,
      message: 'No combat statistics available.',
      displayText: 'You have no recorded combat history yet.'
    };
  }

  const displayText = combatLogService.formatCombatStats(stats);

  return {
    success: true,
    hasStats: true,
    stats,
    message: 'Combat statistics retrieved.',
    displayText
  };
}

/**
 * Execute a combat log clear command
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function executeCombatLogClear(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const result = combatLogService.clearCharacterCombatLogs(characterId);

  return {
    success: true,
    logsCleared: result.logsCleared,
    message: result.logsCleared ? 'Combat history cleared.' : 'No combat history to clear.',
    displayText: result.logsCleared
      ? 'Your combat history has been cleared.'
      : 'You have no combat history to clear.'
  };
}

/**
 * Execute a combat log last command
 * @param {number} characterId - Character ID
 * @param {boolean} detailed - Include detailed entries
 * @returns {Object} Result
 */
function executeCombatLogLast(characterId, detailed = false) {
  return executeCombatLogView(characterId, 0, detailed);
}

/**
 * Execute a combat log command (parses input and executes)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @returns {Object} Result
 */
function executeCombatLogCommand(characterId, input) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const parsed = parseCombatLogCommand(input);

  if (!parsed.isValid) {
    return {
      success: false,
      error: parsed.error || 'Invalid command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  switch (parsed.subcommand) {
    case SUBCOMMAND_TYPES.LIST:
      return executeCombatLogList(characterId, parsed.limit || 10);

    case SUBCOMMAND_TYPES.VIEW:
      return executeCombatLogView(characterId, parsed.logIndex, parsed.detailed);

    case SUBCOMMAND_TYPES.STATS:
      return executeCombatStats(characterId);

    case SUBCOMMAND_TYPES.ENTRIES:
      return executeCombatLogEntries(characterId, parsed.logIndex);

    case SUBCOMMAND_TYPES.CLEAR:
      return executeCombatLogClear(characterId);

    case SUBCOMMAND_TYPES.LAST:
    case SUBCOMMAND_TYPES.RECENT:
      return executeCombatLogLast(characterId, parsed.detailed);

    default:
      return executeCombatLogList(characterId);
  }
}

/**
 * Get help text for combat log commands
 * @returns {string} Help text
 */
function getHelpText() {
  return [
    'Combat Log Commands:',
    '  combatlog             - View your combat history',
    '  combatlog <number>    - View details of a specific battle',
    '  combatlog last        - View your most recent battle',
    '  combatlog stats       - View your combat statistics',
    '  combatlog entries <n> - View all entries for battle #n',
    '  combatlog clear       - Clear your combat history',
    '',
    'Aliases: clog, battles, battlelog, fightlog',
    'Stats aliases: combatstats, battlestats, cstats'
  ].join('\n');
}

/**
 * Get command aliases
 * @returns {string[]} All command aliases
 */
function getAllAliases() {
  return [...COMBAT_LOG_ALIASES, ...COMBAT_STATS_ALIASES];
}

module.exports = {
  // Constants
  COMBAT_LOG_ALIASES,
  COMBAT_STATS_ALIASES,
  SUBCOMMAND_TYPES,

  // Parse functions
  isCombatLogCommand,
  parseCombatLogCommand,

  // Execute functions
  executeCombatLogList,
  executeCombatLogView,
  executeCombatLogEntries,
  executeCombatStats,
  executeCombatLogClear,
  executeCombatLogLast,
  executeCombatLogCommand,

  // Help
  getHelpText,
  getAllAliases
};
