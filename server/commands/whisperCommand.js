/**
 * Whisper Command
 * Parses and executes the "whisper" command for private messages
 * Whisper messages are sent directly to a target player and are not visible to others
 */

const chatBroadcastService = require('../services/chatBroadcastService');

// Whisper command aliases - commands that start with these will trigger whisper
const WHISPER_ALIASES = [
  'whisper',
  'tell',
  'msg',
  'pm',
  'w'
];

// Whisper prefixes - these expect target and text after them
const WHISPER_PREFIXES = [
  'whisper ',
  'tell ',
  'msg ',
  'pm ',
  'w '
];

/**
 * Check if input is a whisper command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a whisper command
 */
function isWhisperCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches (just "whisper" with no target/message - still a whisper command, but invalid)
  if (WHISPER_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a whisper prefix
  for (const prefix of WHISPER_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a whisper command to extract the target and message
 * Format: whisper <target> <message>
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isWhisper, target, and message
 */
function parseWhisperCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isWhisper: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isWhisper: false,
      error: 'Empty input'
    };
  }

  // Check for exact whisper alias without target/message
  if (WHISPER_ALIASES.includes(normalized)) {
    return {
      isWhisper: true,
      target: '',
      message: '',
      error: 'No target specified',
      originalInput: input
    };
  }

  // Check for whisper prefixes and extract target + message
  for (const prefix of WHISPER_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const remainder = trimmed.slice(prefix.length).trim();

      if (remainder.length === 0) {
        return {
          isWhisper: true,
          target: '',
          message: '',
          error: 'No target specified',
          originalInput: input
        };
      }

      // Split remainder into target and message
      // Target is the first word, message is everything after
      const spaceIndex = remainder.indexOf(' ');

      if (spaceIndex === -1) {
        // Only target, no message
        return {
          isWhisper: true,
          target: remainder,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }

      const target = remainder.slice(0, spaceIndex).trim();
      const message = remainder.slice(spaceIndex + 1).trim();

      if (message.length === 0) {
        return {
          isWhisper: true,
          target: target,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }

      return {
        isWhisper: true,
        target: target,
        message: message,
        originalInput: input
      };
    }
  }

  // Not a whisper command
  return {
    isWhisper: false,
    originalInput: input
  };
}

/**
 * Find a character by name (case-insensitive)
 * @param {string} name - Character name to find
 * @returns {Promise<Object|null>} Character data or null if not found
 */
async function findCharacterByName(name) {
  if (!name || typeof name !== 'string') {
    return null;
  }

  try {
    const db = require('../database');
    const rows = await db.query(
      'SELECT id, name FROM characters WHERE LOWER(name) = LOWER(?)',
      [name.trim()]
    );

    if (!rows || rows.length === 0) {
      return null;
    }

    return {
      id: rows[0].id,
      name: rows[0].name
    };
  } catch (error) {
    return null;
  }
}

/**
 * Execute the whisper command for a character
 * @param {number} characterId - ID of the character sending whisper
 * @param {string} targetName - Name of the target character
 * @param {string} message - Message to whisper
 * @param {Object} [options] - Options
 * @param {string} [options.characterName] - Sender character name (for testing)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @param {Object} [options.targetData] - Pre-loaded target data (for testing)
 * @returns {Promise<Object>} Result of the whisper command
 */
async function executeWhisper(characterId, targetName, message, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate target name
  if (!targetName || typeof targetName !== 'string' || targetName.trim().length === 0) {
    return {
      success: false,
      error: 'Who do you want to whisper to?',
      errorCode: 'NO_TARGET'
    };
  }

  // Validate message
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return {
      success: false,
      error: 'What do you want to whisper?',
      errorCode: 'NO_MESSAGE'
    };
  }

  try {
    let senderName;
    let targetCharacter;

    // Get sender character name
    if (options.characterName) {
      senderName = options.characterName;
    } else if (options.characterData) {
      senderName = options.characterData.name;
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
      senderName = rows[0].name;
    }

    // Get target character
    if (options.targetData) {
      targetCharacter = options.targetData;
    } else {
      targetCharacter = await findCharacterByName(targetName);
      if (!targetCharacter) {
        return {
          success: false,
          error: `Player "${targetName}" not found`,
          errorCode: 'TARGET_NOT_FOUND'
        };
      }
    }

    // Check if trying to whisper self
    if (targetCharacter.id === characterId) {
      return {
        success: false,
        error: 'You cannot whisper to yourself',
        errorCode: 'SELF_WHISPER'
      };
    }

    // Send the whisper using chatBroadcastService
    const whisperResult = chatBroadcastService.sendWhisper({
      senderCharacterId: characterId,
      senderCharacterName: senderName,
      targetCharacterId: targetCharacter.id,
      targetCharacterName: targetCharacter.name,
      message: message.trim()
    });

    if (!whisperResult.success) {
      // Map broadcast result to user-friendly error
      let userError = whisperResult.message || 'Could not send whisper';
      let errorCode = whisperResult.result;

      if (whisperResult.result === chatBroadcastService.BROADCAST_RESULT.NO_RECIPIENTS) {
        userError = `${targetCharacter.name} is not online`;
        errorCode = 'TARGET_OFFLINE';
      } else if (whisperResult.result === chatBroadcastService.BROADCAST_RESULT.FILTERED) {
        userError = 'You are sending messages too quickly';
        errorCode = 'RATE_LIMITED';
      }

      return {
        success: false,
        error: userError,
        errorCode: errorCode,
        characterId,
        characterName: senderName,
        targetCharacterId: targetCharacter.id,
        targetCharacterName: targetCharacter.name
      };
    }

    return {
      success: true,
      characterId,
      characterName: senderName,
      targetCharacterId: targetCharacter.id,
      targetCharacterName: targetCharacter.name,
      message: message.trim(),
      chatMessage: whisperResult.chatMessage,
      senderMessage: whisperResult.senderMessage
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while whispering',
      errorCode: 'WHISPER_ERROR'
    };
  }
}

/**
 * Execute whisper command from parsed input
 * @param {number} characterId - ID of the character sending whisper
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeWhisperCommand(characterId, input, options = {}) {
  const parsed = parseWhisperCommand(input);

  if (!parsed.isWhisper) {
    return {
      success: false,
      isWhisperCommand: false,
      error: 'Not a whisper command',
      errorCode: 'NOT_WHISPER_COMMAND'
    };
  }

  if (parsed.error && parsed.target === '') {
    return {
      success: false,
      isWhisperCommand: true,
      error: 'Usage: whisper <player> <message>',
      errorCode: 'NO_TARGET'
    };
  }

  if (parsed.error && parsed.message === '') {
    return {
      success: false,
      isWhisperCommand: true,
      error: `What do you want to whisper to ${parsed.target}?`,
      errorCode: 'NO_MESSAGE'
    };
  }

  const result = await executeWhisper(characterId, parsed.target, parsed.message, options);
  return {
    ...result,
    isWhisperCommand: true
  };
}

/**
 * Format whisper result for text output
 * @param {Object} whisperResult - Result from executeWhisper
 * @returns {string} Formatted text output
 */
function formatWhisperResult(whisperResult) {
  if (!whisperResult) {
    return 'Could not send whisper.';
  }

  if (!whisperResult.success) {
    return whisperResult.error || 'Could not send whisper.';
  }

  // Return the display text from the sender message
  if (whisperResult.senderMessage && whisperResult.senderMessage.displayText) {
    return whisperResult.senderMessage.displayText;
  }

  // Fallback format
  return `You whisper to ${whisperResult.targetCharacterName}, "${whisperResult.message}"`;
}

/**
 * Get all whisper command aliases
 * @returns {Array<string>} Array of whisper command aliases
 */
function getWhisperAliases() {
  return [...WHISPER_ALIASES];
}

/**
 * Get all whisper command prefixes
 * @returns {Array<string>} Array of whisper command prefixes
 */
function getWhisperPrefixes() {
  return [...WHISPER_PREFIXES];
}

/**
 * Add a custom whisper alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addWhisperAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!WHISPER_ALIASES.includes(normalized)) {
    WHISPER_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom whisper prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addWhisperPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!WHISPER_PREFIXES.includes(normalized)) {
    WHISPER_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isWhisperCommand,
  parseWhisperCommand,

  // Character lookup
  findCharacterByName,

  // Execution functions
  executeWhisper,
  executeWhisperCommand,

  // Formatting
  formatWhisperResult,

  // Alias management
  getWhisperAliases,
  getWhisperPrefixes,
  addWhisperAlias,
  addWhisperPrefix,

  // Constants (for reference)
  WHISPER_ALIASES,
  WHISPER_PREFIXES
};
