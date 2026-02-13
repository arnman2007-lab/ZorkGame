/**
 * Shout Command
 * Parses and executes the "shout" command for adjacent room chat
 * Shout messages reach the current room AND all adjacent rooms
 */

const chatBroadcastService = require('../services/chatBroadcastService');
const playerPositionService = require('../services/playerPositionService');

// Shout command aliases - commands that start with these will trigger shout
const SHOUT_ALIASES = [
  'shout',
  'yell',
  'holler'
];

// Shout prefixes - these expect text after them
const SHOUT_PREFIXES = [
  'shout ',
  'yell ',
  'holler '
];

/**
 * Check if input is a shout command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a shout command
 */
function isShoutCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches (just "shout" with no message - still a shout command, but invalid)
  if (SHOUT_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a shout prefix
  for (const prefix of SHOUT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a shout command to extract the message
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isShout and message
 */
function parseShoutCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isShout: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isShout: false,
      error: 'Empty input'
    };
  }

  // Check for exact shout alias without message
  if (SHOUT_ALIASES.includes(normalized)) {
    return {
      isShout: true,
      message: '',
      error: 'No message provided',
      originalInput: input
    };
  }

  // Check for shout prefixes and extract message
  for (const prefix of SHOUT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const message = trimmed.slice(prefix.length).trim();
      if (message.length === 0) {
        return {
          isShout: true,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }
      return {
        isShout: true,
        message: message,
        originalInput: input
      };
    }
  }

  // Not a shout command
  return {
    isShout: false,
    originalInput: input
  };
}

/**
 * Execute the shout command for a character
 * @param {number} characterId - ID of the character shouting
 * @param {string} message - Message to shout
 * @param {Object} [options] - Options
 * @param {string} [options.characterName] - Character name (for testing)
 * @param {number} [options.locationId] - Location ID (for testing)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Promise<Object>} Result of the shout command
 */
async function executeShout(characterId, message, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate message
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return {
      success: false,
      error: 'You need to shout something',
      errorCode: 'NO_MESSAGE'
    };
  }

  try {
    let characterName;
    let locationId;

    // Get character name
    if (options.characterName) {
      characterName = options.characterName;
    } else if (options.characterData) {
      characterName = options.characterData.name;
    } else {
      // Try to get from database
      const db = require('../database');
      const rows = await db.query(
        'SELECT name FROM characters WHERE id = ?',
        [characterId]
      );
      if (!rows || rows.length === 0) {
        return {
          success: false,
          error: 'Character not found',
          errorCode: 'CHARACTER_NOT_FOUND'
        };
      }
      characterName = rows[0].name;
    }

    // Get location ID
    if (options.locationId) {
      locationId = options.locationId;
    } else {
      // Get from player position service
      locationId = await playerPositionService.getCharacterLocationId(characterId);
      if (!locationId) {
        return {
          success: false,
          error: 'You are not in a valid location',
          errorCode: 'INVALID_LOCATION'
        };
      }
    }

    // Broadcast the shout to the room and adjacent rooms
    const broadcastResult = await chatBroadcastService.broadcastShout(
      locationId,
      {
        characterId,
        characterName,
        message: message.trim()
      },
      {
        includeSelf: true,
        addToHistory: true
      }
    );

    if (!broadcastResult.success) {
      return {
        success: false,
        error: broadcastResult.message || 'Could not shout message',
        errorCode: broadcastResult.result,
        characterId,
        characterName,
        locationId
      };
    }

    return {
      success: true,
      characterId,
      characterName,
      locationId,
      message: message.trim(),
      recipientCount: broadcastResult.recipientCount,
      roomsBroadcast: broadcastResult.roomsBroadcast,
      chatMessage: broadcastResult.chatMessage
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while shouting',
      errorCode: 'SHOUT_ERROR'
    };
  }
}

/**
 * Execute shout command from parsed input
 * @param {number} characterId - ID of the character shouting
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeShoutCommand(characterId, input, options = {}) {
  const parsed = parseShoutCommand(input);

  if (!parsed.isShout) {
    return {
      success: false,
      isShoutCommand: false,
      error: 'Not a shout command',
      errorCode: 'NOT_SHOUT_COMMAND'
    };
  }

  if (parsed.error && parsed.message === '') {
    return {
      success: false,
      isShoutCommand: true,
      error: 'What do you want to shout?',
      errorCode: 'NO_MESSAGE'
    };
  }

  const result = await executeShout(characterId, parsed.message, options);
  return {
    ...result,
    isShoutCommand: true
  };
}

/**
 * Format shout result for text output
 * @param {Object} shoutResult - Result from executeShout
 * @returns {string} Formatted text output
 */
function formatShoutResult(shoutResult) {
  if (!shoutResult) {
    return 'Could not shout.';
  }

  if (!shoutResult.success) {
    return shoutResult.error || 'Could not shout.';
  }

  // Return the display text from the chat message
  if (shoutResult.chatMessage && shoutResult.chatMessage.displayText) {
    return shoutResult.chatMessage.displayText;
  }

  // Fallback format
  return `You shout, "${shoutResult.message}"`;
}

/**
 * Get all shout command aliases
 * @returns {Array<string>} Array of shout command aliases
 */
function getShoutAliases() {
  return [...SHOUT_ALIASES];
}

/**
 * Get all shout command prefixes
 * @returns {Array<string>} Array of shout command prefixes
 */
function getShoutPrefixes() {
  return [...SHOUT_PREFIXES];
}

/**
 * Add a custom shout alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addShoutAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!SHOUT_ALIASES.includes(normalized)) {
    SHOUT_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom shout prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addShoutPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!SHOUT_PREFIXES.includes(normalized)) {
    SHOUT_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isShoutCommand,
  parseShoutCommand,

  // Execution functions
  executeShout,
  executeShoutCommand,

  // Formatting
  formatShoutResult,

  // Alias management
  getShoutAliases,
  getShoutPrefixes,
  addShoutAlias,
  addShoutPrefix,

  // Constants (for reference)
  SHOUT_ALIASES,
  SHOUT_PREFIXES
};
