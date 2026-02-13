/**
 * Say Command
 * Parses and executes the "say" command for local room chat
 */

const chatBroadcastService = require('../services/chatBroadcastService');
const playerPositionService = require('../services/playerPositionService');

// Say command aliases - commands that start with these will trigger say
const SAY_ALIASES = [
  'say',
  'speak',
  'talk',
  '\''  // Single quote shortcut for say
];

// Say prefixes - these expect text after them
const SAY_PREFIXES = [
  'say ',
  'speak ',
  'talk ',
  '\' '  // Quote with space
];

/**
 * Check if input is a say command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a say command
 */
function isSayCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches (just "say" with no message - still a say command, but invalid)
  if (SAY_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a say prefix
  for (const prefix of SAY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  // Special case: starts with single quote
  if (normalized.startsWith('\'')) {
    return true;
  }

  return false;
}

/**
 * Parse a say command to extract the message
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isSay and message
 */
function parseSayCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isSay: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isSay: false,
      error: 'Empty input'
    };
  }

  // Check for exact say alias without message
  if (SAY_ALIASES.includes(normalized)) {
    return {
      isSay: true,
      message: '',
      error: 'No message provided',
      originalInput: input
    };
  }

  // Check for say prefixes and extract message
  for (const prefix of SAY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const message = trimmed.slice(prefix.length).trim();
      if (message.length === 0) {
        return {
          isSay: true,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }
      return {
        isSay: true,
        message: message,
        originalInput: input
      };
    }
  }

  // Special case: starts with single quote (but not handled by prefix)
  if (normalized.startsWith('\'')) {
    const message = trimmed.slice(1).trim();
    if (message.length === 0) {
      return {
        isSay: true,
        message: '',
        error: 'No message provided',
        originalInput: input
      };
    }
    return {
      isSay: true,
      message: message,
      originalInput: input
    };
  }

  // Not a say command
  return {
    isSay: false,
    originalInput: input
  };
}

/**
 * Execute the say command for a character
 * @param {number} characterId - ID of the character speaking
 * @param {string} message - Message to say
 * @param {Object} [options] - Options
 * @param {string} [options.characterName] - Character name (for testing)
 * @param {number} [options.locationId] - Location ID (for testing)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Promise<Object>} Result of the say command
 */
async function executeSay(characterId, message, options = {}) {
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
      error: 'You need to say something',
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

    // Broadcast the message to the room
    const broadcastResult = chatBroadcastService.broadcastToRoom(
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
        error: broadcastResult.message || 'Could not send message',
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
      chatMessage: broadcastResult.chatMessage
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while speaking',
      errorCode: 'SAY_ERROR'
    };
  }
}

/**
 * Execute say command from parsed input
 * @param {number} characterId - ID of the character speaking
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeSayCommand(characterId, input, options = {}) {
  const parsed = parseSayCommand(input);

  if (!parsed.isSay) {
    return {
      success: false,
      isSayCommand: false,
      error: 'Not a say command',
      errorCode: 'NOT_SAY_COMMAND'
    };
  }

  if (parsed.error && parsed.message === '') {
    return {
      success: false,
      isSayCommand: true,
      error: 'What do you want to say?',
      errorCode: 'NO_MESSAGE'
    };
  }

  const result = await executeSay(characterId, parsed.message, options);
  return {
    ...result,
    isSayCommand: true
  };
}

/**
 * Format say result for text output
 * @param {Object} sayResult - Result from executeSay
 * @returns {string} Formatted text output
 */
function formatSayResult(sayResult) {
  if (!sayResult) {
    return 'Could not speak.';
  }

  if (!sayResult.success) {
    return sayResult.error || 'Could not speak.';
  }

  // Return the display text from the chat message
  if (sayResult.chatMessage && sayResult.chatMessage.displayText) {
    return sayResult.chatMessage.displayText;
  }

  // Fallback format
  return `You say, "${sayResult.message}"`;
}

/**
 * Get all say command aliases
 * @returns {Array<string>} Array of say command aliases
 */
function getSayAliases() {
  return [...SAY_ALIASES];
}

/**
 * Get all say command prefixes
 * @returns {Array<string>} Array of say command prefixes
 */
function getSayPrefixes() {
  return [...SAY_PREFIXES];
}

/**
 * Add a custom say alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addSayAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!SAY_ALIASES.includes(normalized)) {
    SAY_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom say prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addSayPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!SAY_PREFIXES.includes(normalized)) {
    SAY_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isSayCommand,
  parseSayCommand,

  // Execution functions
  executeSay,
  executeSayCommand,

  // Formatting
  formatSayResult,

  // Alias management
  getSayAliases,
  getSayPrefixes,
  addSayAlias,
  addSayPrefix,

  // Constants (for reference)
  SAY_ALIASES,
  SAY_PREFIXES
};
