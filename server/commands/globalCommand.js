/**
 * Global Command
 * Parses and executes the "global" command for server-wide chat
 * Includes optional toggle to enable/disable global chat for a character
 */

const chatBroadcastService = require('../services/chatBroadcastService');

// Global command aliases - commands that start with these will trigger global
const GLOBAL_ALIASES = [
  'global',
  'ooc',      // Out of character (often used for global chat)
  'g'         // Short alias
];

// Global prefixes - these expect text after them
const GLOBAL_PREFIXES = [
  'global ',
  'ooc ',
  'g '
];

// Toggle commands to enable/disable global chat
const TOGGLE_COMMANDS = [
  'global toggle',
  'global on',
  'global off',
  'ooc toggle',
  'ooc on',
  'ooc off',
  'g toggle',
  'g on',
  'g off'
];

/**
 * Check if input is a global chat command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a global command
 */
function isGlobalCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return false;
  }

  // Check for exact matches (just "global" with no message - still a global command, but invalid)
  if (GLOBAL_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a global prefix
  for (const prefix of GLOBAL_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Check if input is a toggle command
 * @param {string} input - Player input string
 * @returns {Object|null} Toggle info { action: 'toggle'|'on'|'off' } or null
 */
function parseToggleCommand(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.toLowerCase().trim();

  // Check for toggle commands
  for (const toggleCmd of TOGGLE_COMMANDS) {
    if (normalized === toggleCmd) {
      // Extract the action (toggle, on, or off)
      const parts = toggleCmd.split(' ');
      const action = parts[1]; // 'toggle', 'on', or 'off'
      return { isToggle: true, action };
    }
  }

  return null;
}

/**
 * Parse a global command to extract the message
 * @param {string} input - Player input string
 * @returns {Object} Parse result with isGlobal and message
 */
function parseGlobalCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isGlobal: false,
      error: 'Invalid input'
    };
  }

  const trimmed = input.trim();
  const normalized = trimmed.toLowerCase();

  if (trimmed.length === 0) {
    return {
      isGlobal: false,
      error: 'Empty input'
    };
  }

  // Check for toggle commands first
  const toggleInfo = parseToggleCommand(trimmed);
  if (toggleInfo) {
    return {
      isGlobal: true,
      isToggle: true,
      action: toggleInfo.action,
      message: '',
      originalInput: input
    };
  }

  // Check for exact global alias without message
  if (GLOBAL_ALIASES.includes(normalized)) {
    return {
      isGlobal: true,
      message: '',
      error: 'No message provided',
      originalInput: input
    };
  }

  // Check for global prefixes and extract message
  for (const prefix of GLOBAL_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const message = trimmed.slice(prefix.length).trim();
      if (message.length === 0) {
        return {
          isGlobal: true,
          message: '',
          error: 'No message provided',
          originalInput: input
        };
      }
      return {
        isGlobal: true,
        message: message,
        originalInput: input
      };
    }
  }

  // Not a global command
  return {
    isGlobal: false,
    originalInput: input
  };
}

/**
 * Execute the toggle action for global chat
 * @param {number} characterId - ID of the character
 * @param {string} action - Toggle action ('toggle', 'on', 'off')
 * @returns {Object} Result of the toggle
 */
function executeToggle(characterId, action) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  let newState;

  if (action === 'toggle') {
    newState = chatBroadcastService.toggleGlobalChat(characterId);
  } else if (action === 'on') {
    chatBroadcastService.setGlobalChatEnabled(characterId, true);
    newState = true;
  } else if (action === 'off') {
    chatBroadcastService.setGlobalChatEnabled(characterId, false);
    newState = false;
  } else {
    return {
      success: false,
      error: 'Invalid toggle action',
      errorCode: 'INVALID_ACTION'
    };
  }

  return {
    success: true,
    isToggle: true,
    enabled: newState,
    characterId
  };
}

/**
 * Execute the global command for a character
 * @param {number} characterId - ID of the character speaking
 * @param {string} message - Message to broadcast globally
 * @param {Object} [options] - Options
 * @param {string} [options.characterName] - Character name (for testing)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Promise<Object>} Result of the global command
 */
async function executeGlobal(characterId, message, options = {}) {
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

  // Check if character has global chat enabled
  if (!chatBroadcastService.isGlobalChatEnabled(characterId)) {
    return {
      success: false,
      error: 'You have global chat disabled. Use "global on" or "global toggle" to enable it.',
      errorCode: 'GLOBAL_DISABLED'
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

    // Broadcast the message globally
    const broadcastResult = chatBroadcastService.broadcastGlobal(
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
        characterName
      };
    }

    return {
      success: true,
      characterId,
      characterName,
      message: message.trim(),
      recipientCount: broadcastResult.recipientCount,
      chatMessage: broadcastResult.chatMessage
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while broadcasting',
      errorCode: 'GLOBAL_ERROR'
    };
  }
}

/**
 * Execute global command from parsed input
 * @param {number} characterId - ID of the character speaking
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeGlobalCommand(characterId, input, options = {}) {
  const parsed = parseGlobalCommand(input);

  if (!parsed.isGlobal) {
    return {
      success: false,
      isGlobalCommand: false,
      error: 'Not a global command',
      errorCode: 'NOT_GLOBAL_COMMAND'
    };
  }

  // Handle toggle commands
  if (parsed.isToggle) {
    const result = executeToggle(characterId, parsed.action);
    return {
      ...result,
      isGlobalCommand: true
    };
  }

  if (parsed.error && parsed.message === '') {
    return {
      success: false,
      isGlobalCommand: true,
      error: 'What do you want to say globally?',
      errorCode: 'NO_MESSAGE'
    };
  }

  const result = await executeGlobal(characterId, parsed.message, options);
  return {
    ...result,
    isGlobalCommand: true
  };
}

/**
 * Format global result for text output
 * @param {Object} globalResult - Result from executeGlobal or executeToggle
 * @returns {string} Formatted text output
 */
function formatGlobalResult(globalResult) {
  if (!globalResult) {
    return 'Could not broadcast.';
  }

  if (!globalResult.success) {
    return globalResult.error || 'Could not broadcast.';
  }

  // Handle toggle result
  if (globalResult.isToggle) {
    return globalResult.enabled
      ? 'Global chat is now enabled.'
      : 'Global chat is now disabled.';
  }

  // Return the display text from the chat message
  if (globalResult.chatMessage && globalResult.chatMessage.displayText) {
    return globalResult.chatMessage.displayText;
  }

  // Fallback format
  return `[Global] ${globalResult.characterName}: ${globalResult.message}`;
}

/**
 * Get all global command aliases
 * @returns {Array<string>} Array of global command aliases
 */
function getGlobalAliases() {
  return [...GLOBAL_ALIASES];
}

/**
 * Get all global command prefixes
 * @returns {Array<string>} Array of global command prefixes
 */
function getGlobalPrefixes() {
  return [...GLOBAL_PREFIXES];
}

/**
 * Add a custom global alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addGlobalAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!GLOBAL_ALIASES.includes(normalized)) {
    GLOBAL_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom global prefix
 * @param {string} prefix - New prefix to add (should include trailing space)
 * @returns {boolean} True if added successfully
 */
function addGlobalPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  if (!GLOBAL_PREFIXES.includes(normalized)) {
    GLOBAL_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Check if a character has global chat enabled
 * @param {number} characterId - Character ID to check
 * @returns {boolean} Whether global chat is enabled for this character
 */
function isGlobalEnabled(characterId) {
  return chatBroadcastService.isGlobalChatEnabled(characterId);
}

module.exports = {
  // Parsing functions
  isGlobalCommand,
  parseGlobalCommand,
  parseToggleCommand,

  // Execution functions
  executeGlobal,
  executeGlobalCommand,
  executeToggle,

  // Formatting
  formatGlobalResult,

  // Alias management
  getGlobalAliases,
  getGlobalPrefixes,
  addGlobalAlias,
  addGlobalPrefix,

  // Toggle management
  isGlobalEnabled,

  // Constants (for reference)
  GLOBAL_ALIASES,
  GLOBAL_PREFIXES,
  TOGGLE_COMMANDS
};
