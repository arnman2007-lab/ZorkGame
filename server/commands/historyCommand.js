/**
 * History Command
 * Retrieves chat history for the current location, global chat, or whispers
 */

const chatBroadcastService = require('../services/chatBroadcastService');
const playerPositionService = require('../services/playerPositionService');

// Default number of messages to retrieve
const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 100;
const MIN_HISTORY_LIMIT = 1;

// History command aliases
const HISTORY_ALIASES = [
  'history',
  'hist',
  'chatlog',
  'log'
];

// History prefixes
const HISTORY_PREFIXES = [
  'history ',
  'hist ',
  'chatlog ',
  'log '
];

// History types
const HISTORY_TYPES = {
  LOCAL: 'local',      // Room-specific chat (say, shout, emote)
  GLOBAL: 'global',    // Server-wide global chat
  ALL: 'all'           // Combined history (local + global)
};

/**
 * Check if input is a history command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a history command
 */
function isHistoryCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches
  if (HISTORY_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a history prefix
  for (const prefix of HISTORY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a history command to extract type and limit
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isHistory, type, and limit
 */
function parseHistoryCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isHistory: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isHistory: false,
      error: 'Empty input'
    };
  }

  // Default values
  let type = HISTORY_TYPES.LOCAL;
  let limit = DEFAULT_HISTORY_LIMIT;

  // Check for exact history alias without arguments
  if (HISTORY_ALIASES.includes(normalized)) {
    return {
      isHistory: true,
      type,
      limit,
      originalInput: input
    };
  }

  // Check for history prefixes and extract arguments
  for (const prefix of HISTORY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = trimmed.slice(prefix.length).trim();
      const parseResult = parseHistoryArguments(args);

      return {
        isHistory: true,
        type: parseResult.type,
        limit: parseResult.limit,
        originalInput: input,
        error: parseResult.error
      };
    }
  }

  // Not a history command
  return {
    isHistory: false,
    originalInput: input
  };
}

/**
 * Parse history command arguments (type and limit)
 * @param {string} args - Arguments string
 * @returns {Object} Parsed type and limit
 */
function parseHistoryArguments(args) {
  if (!args || typeof args !== 'string') {
    return {
      type: HISTORY_TYPES.LOCAL,
      limit: DEFAULT_HISTORY_LIMIT
    };
  }

  const parts = args.toLowerCase().trim().split(/\s+/);
  let type = HISTORY_TYPES.LOCAL;
  let limit = DEFAULT_HISTORY_LIMIT;
  let error = null;

  for (const part of parts) {
    // Check if it's a type keyword
    if (part === 'local' || part === 'room' || part === 'here') {
      type = HISTORY_TYPES.LOCAL;
    } else if (part === 'global' || part === 'ooc' || part === 'world') {
      type = HISTORY_TYPES.GLOBAL;
    } else if (part === 'all' || part === 'combined') {
      type = HISTORY_TYPES.ALL;
    } else {
      // Try to parse as number
      const num = parseInt(part, 10);
      if (!isNaN(num)) {
        if (num < MIN_HISTORY_LIMIT) {
          limit = MIN_HISTORY_LIMIT;
          error = `Minimum history limit is ${MIN_HISTORY_LIMIT}`;
        } else if (num > MAX_HISTORY_LIMIT) {
          limit = MAX_HISTORY_LIMIT;
          error = `Maximum history limit is ${MAX_HISTORY_LIMIT}`;
        } else {
          limit = num;
        }
      }
    }
  }

  return { type, limit, error };
}

/**
 * Execute the history command for a character
 * @param {number} characterId - ID of the character requesting history
 * @param {Object} [options] - Options
 * @param {string} [options.type] - Type of history (local, global, all)
 * @param {number} [options.limit] - Maximum messages to retrieve
 * @param {number} [options.locationId] - Location ID (for testing)
 * @param {number} [options.since] - Only messages after this timestamp
 * @returns {Promise<Object>} Result with history messages
 */
async function executeHistory(characterId, options = {}) {
  const {
    type = HISTORY_TYPES.LOCAL,
    limit = DEFAULT_HISTORY_LIMIT,
    locationId: providedLocationId,
    since
  } = options;

  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate limit
  const validLimit = Math.max(MIN_HISTORY_LIMIT, Math.min(MAX_HISTORY_LIMIT, limit));

  try {
    let locationId = providedLocationId;

    // Get location if needed (for local history)
    if ((type === HISTORY_TYPES.LOCAL || type === HISTORY_TYPES.ALL) && !locationId) {
      locationId = await playerPositionService.getCharacterLocationId(characterId);
      if (!locationId) {
        return {
          success: false,
          error: 'You are not in a valid location',
          errorCode: 'INVALID_LOCATION'
        };
      }
    }

    const messages = [];

    // Get local history
    if (type === HISTORY_TYPES.LOCAL || type === HISTORY_TYPES.ALL) {
      const localHistory = chatBroadcastService.getLocationHistory(locationId, {
        limit: type === HISTORY_TYPES.ALL ? Math.ceil(validLimit / 2) : validLimit,
        since
      });
      messages.push(...localHistory.map(msg => ({ ...msg, source: 'local' })));
    }

    // Get global history
    if (type === HISTORY_TYPES.GLOBAL || type === HISTORY_TYPES.ALL) {
      const globalHistory = chatBroadcastService.getGlobalHistory({
        limit: type === HISTORY_TYPES.ALL ? Math.ceil(validLimit / 2) : validLimit,
        since
      });
      messages.push(...globalHistory.map(msg => ({ ...msg, source: 'global' })));
    }

    // Sort by timestamp if combining
    if (type === HISTORY_TYPES.ALL) {
      messages.sort((a, b) => a.timestamp - b.timestamp);
    }

    // Apply final limit
    const finalMessages = messages.slice(-validLimit);

    return {
      success: true,
      characterId,
      locationId,
      type,
      limit: validLimit,
      messages: finalMessages,
      messageCount: finalMessages.length
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while retrieving history',
      errorCode: 'HISTORY_ERROR'
    };
  }
}

/**
 * Execute history command from parsed input
 * @param {number} characterId - ID of the character
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeHistoryCommand(characterId, input, options = {}) {
  const parsed = parseHistoryCommand(input);

  if (!parsed.isHistory) {
    return {
      success: false,
      isHistoryCommand: false,
      error: 'Not a history command',
      errorCode: 'NOT_HISTORY_COMMAND'
    };
  }

  const result = await executeHistory(characterId, {
    type: parsed.type,
    limit: parsed.limit,
    ...options
  });

  return {
    ...result,
    isHistoryCommand: true,
    parseWarning: parsed.error
  };
}

/**
 * Format a single history message for display
 * @param {Object} message - Chat message object
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted message string
 */
function formatHistoryMessage(message, options = {}) {
  const { includeTimestamp = true, includeSource = false } = options;

  let formatted = '';

  if (includeTimestamp && message.timestamp) {
    const date = new Date(message.timestamp);
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    formatted += `[${timeStr}] `;
  }

  if (includeSource && message.source) {
    formatted += `(${message.source}) `;
  }

  formatted += message.displayText || message.message || '';

  return formatted;
}

/**
 * Format history result for text output
 * @param {Object} historyResult - Result from executeHistory
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted text output
 */
function formatHistoryResult(historyResult, options = {}) {
  if (!historyResult) {
    return 'Could not retrieve chat history.';
  }

  if (!historyResult.success) {
    return historyResult.error || 'Could not retrieve chat history.';
  }

  const { messages, type, messageCount } = historyResult;
  const { includeTimestamp = true } = options;

  if (!messages || messages.length === 0) {
    switch (type) {
      case HISTORY_TYPES.LOCAL:
        return 'No recent chat messages in this location.';
      case HISTORY_TYPES.GLOBAL:
        return 'No recent global chat messages.';
      case HISTORY_TYPES.ALL:
        return 'No recent chat messages.';
      default:
        return 'No recent chat messages.';
    }
  }

  // Build header
  let header;
  switch (type) {
    case HISTORY_TYPES.LOCAL:
      header = `=== Local Chat History (${messageCount} messages) ===`;
      break;
    case HISTORY_TYPES.GLOBAL:
      header = `=== Global Chat History (${messageCount} messages) ===`;
      break;
    case HISTORY_TYPES.ALL:
      header = `=== Chat History (${messageCount} messages) ===`;
      break;
    default:
      header = `=== Chat History (${messageCount} messages) ===`;
  }

  // Format each message
  const formattedMessages = messages.map(msg =>
    formatHistoryMessage(msg, {
      includeTimestamp,
      includeSource: type === HISTORY_TYPES.ALL
    })
  );

  return [header, ...formattedMessages].join('\n');
}

/**
 * Get all history command aliases
 * @returns {Array<string>} Array of history command aliases
 */
function getHistoryAliases() {
  return [...HISTORY_ALIASES];
}

/**
 * Get all history command prefixes
 * @returns {Array<string>} Array of history command prefixes
 */
function getHistoryPrefixes() {
  return [...HISTORY_PREFIXES];
}

/**
 * Add a custom history alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addHistoryAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!HISTORY_ALIASES.includes(normalized)) {
    HISTORY_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom history prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addHistoryPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!HISTORY_PREFIXES.includes(normalized)) {
    HISTORY_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Get history configuration
 * @returns {Object} Configuration values
 */
function getHistoryConfig() {
  return {
    defaultLimit: DEFAULT_HISTORY_LIMIT,
    maxLimit: MAX_HISTORY_LIMIT,
    minLimit: MIN_HISTORY_LIMIT,
    types: { ...HISTORY_TYPES }
  };
}

module.exports = {
  // Constants
  HISTORY_TYPES,
  HISTORY_ALIASES,
  HISTORY_PREFIXES,
  DEFAULT_HISTORY_LIMIT,
  MAX_HISTORY_LIMIT,
  MIN_HISTORY_LIMIT,

  // Parsing functions
  isHistoryCommand,
  parseHistoryCommand,
  parseHistoryArguments,

  // Execution functions
  executeHistory,
  executeHistoryCommand,

  // Formatting
  formatHistoryMessage,
  formatHistoryResult,

  // Alias management
  getHistoryAliases,
  getHistoryPrefixes,
  addHistoryAlias,
  addHistoryPrefix,

  // Configuration
  getHistoryConfig
};
