/**
 * Party Chat Command
 * Parses and executes the "party chat" (p) command for party-only chat
 * Messages sent with this command are only visible to party members
 */

const chatBroadcastService = require('../services/chatBroadcastService');
const partyService = require('../services/partyService');

// Party chat command aliases
const PARTY_CHAT_ALIASES = [
  'p',
  'party',
  'pc',
  'partychat'
];

// Party chat prefixes - these expect text after them
const PARTY_CHAT_PREFIXES = [
  'p ',
  'party ',
  'pc ',
  'partychat '
];

/**
 * Check if input is a party chat command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a party chat command
 */
function isPartyChatCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches (just "p" or "party" with no message)
  if (PARTY_CHAT_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a party chat prefix
  for (const prefix of PARTY_CHAT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a party chat command to extract the message
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isPartyChat and message
 */
function parsePartyChatCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isPartyChat: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isPartyChat: false,
      error: 'Empty input'
    };
  }

  // Check for exact party alias without message
  if (PARTY_CHAT_ALIASES.includes(normalized)) {
    return {
      isPartyChat: true,
      message: '',
      error: 'No message provided',
      originalInput: input
    };
  }

  // Check for party chat prefixes and extract message
  for (const prefix of PARTY_CHAT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const message = trimmed.slice(prefix.length).trim();
      if (message.length === 0) {
        return {
          isPartyChat: true,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }
      return {
        isPartyChat: true,
        message: message,
        originalInput: input
      };
    }
  }

  // Not a party chat command
  return {
    isPartyChat: false,
    originalInput: input
  };
}

/**
 * Execute the party chat command for a character
 * @param {number} characterId - ID of the character speaking
 * @param {string} message - Message to broadcast to party
 * @param {Object} [options] - Options
 * @param {string} [options.characterName] - Character name (for testing)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @param {Object} [options.partyOverride] - Override party lookup (for testing)
 * @returns {Promise<Object>} Result of the party chat command
 */
async function executePartyChat(characterId, message, options = {}) {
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
      error: 'You need to say something to your party',
      errorCode: 'NO_MESSAGE'
    };
  }

  // Get character's party
  let party;
  if (options.partyOverride) {
    party = options.partyOverride;
  } else {
    party = partyService.getCharacterParty(characterId);
  }

  if (!party) {
    return {
      success: false,
      error: 'You are not in a party',
      errorCode: 'NOT_IN_PARTY'
    };
  }

  try {
    let characterName;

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

    // Get party member IDs
    const memberIds = party.members.map(m => m.characterId);

    // Broadcast the message to party members
    const broadcastResult = chatBroadcastService.broadcastPartyChat(
      {
        characterId,
        characterName,
        message: message.trim(),
        partyId: party.id,
        memberIds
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
        partyId: party.id,
        partyName: party.name
      };
    }

    return {
      success: true,
      characterId,
      characterName,
      message: message.trim(),
      partyId: party.id,
      partyName: party.name,
      recipientCount: broadcastResult.recipientCount,
      chatMessage: broadcastResult.chatMessage
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while broadcasting',
      errorCode: 'PARTY_CHAT_ERROR'
    };
  }
}

/**
 * Execute party chat command from parsed input
 * @param {number} characterId - ID of the character speaking
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executePartyChatCommand(characterId, input, options = {}) {
  const parsed = parsePartyChatCommand(input);

  if (!parsed.isPartyChat) {
    return {
      success: false,
      isPartyChatCommand: false,
      error: 'Not a party chat command',
      errorCode: 'NOT_PARTY_CHAT_COMMAND'
    };
  }

  if (parsed.error && parsed.message === '') {
    return {
      success: false,
      isPartyChatCommand: true,
      error: 'What do you want to say to your party?',
      errorCode: 'NO_MESSAGE'
    };
  }

  const result = await executePartyChat(characterId, parsed.message, options);
  return {
    ...result,
    isPartyChatCommand: true
  };
}

/**
 * Format party chat result for text output
 * @param {Object} result - Result from executePartyChat
 * @returns {string} Formatted text output
 */
function formatPartyChatResult(result) {
  if (!result) {
    return 'Could not send message to party.';
  }

  if (!result.success) {
    return result.error || 'Could not send message to party.';
  }

  // Return the display text from the chat message
  if (result.chatMessage && result.chatMessage.displayText) {
    return result.chatMessage.displayText;
  }

  // Fallback format
  return `[Party] ${result.characterName}: ${result.message}`;
}

/**
 * Get party chat history for a character
 * @param {number} characterId - Character ID
 * @param {Object} [options] - Options
 * @param {number} [options.limit] - Maximum messages to return
 * @param {number} [options.since] - Only messages after this timestamp
 * @returns {Object} Result with history array or error
 */
function getPartyChatHistory(characterId, options = {}) {
  // Get character's party
  const party = partyService.getCharacterParty(characterId);

  if (!party) {
    return {
      success: false,
      error: 'You are not in a party',
      errorCode: 'NOT_IN_PARTY',
      history: []
    };
  }

  const history = chatBroadcastService.getPartyHistory(party.id, options);

  return {
    success: true,
    partyId: party.id,
    partyName: party.name,
    history,
    messageCount: history.length
  };
}

/**
 * Get all party chat command aliases
 * @returns {Array<string>} Array of party chat command aliases
 */
function getPartyChatAliases() {
  return [...PARTY_CHAT_ALIASES];
}

/**
 * Get all party chat command prefixes
 * @returns {Array<string>} Array of party chat command prefixes
 */
function getPartyChatPrefixes() {
  return [...PARTY_CHAT_PREFIXES];
}

/**
 * Add a custom party chat alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addPartyChatAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!PARTY_CHAT_ALIASES.includes(normalized)) {
    PARTY_CHAT_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom party chat prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addPartyChatPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!PARTY_CHAT_PREFIXES.includes(normalized)) {
    PARTY_CHAT_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isPartyChatCommand,
  parsePartyChatCommand,

  // Execution functions
  executePartyChat,
  executePartyChatCommand,

  // Formatting
  formatPartyChatResult,

  // History
  getPartyChatHistory,

  // Alias management
  getPartyChatAliases,
  getPartyChatPrefixes,
  addPartyChatAlias,
  addPartyChatPrefix,

  // Constants (for reference)
  PARTY_CHAT_ALIASES,
  PARTY_CHAT_PREFIXES
};
