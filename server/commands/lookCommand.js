/**
 * Look Command
 * Parses and executes the "look" command to describe the current location
 */

const visibilityService = require('../services/visibilityService');
const locationService = require('../services/locationService');
const playerPositionService = require('../services/playerPositionService');

// Look command aliases
const LOOK_ALIASES = [
  'look',
  'l',
  'examine room',
  'look around',
  'look room',
  'where am i',
  'whereami'
];

// Look prefixes (with trailing space to require a target)
const LOOK_PREFIXES = [
  'look at ',
  'look in ',
  'look inside ',
  'look on ',
  'look under ',
  'look behind ',
  'look through '
];

/**
 * Check if input is a look command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a look command
 */
function isLookCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact look aliases (look at room, not just "look")
  if (LOOK_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a look prefix (for examining specific things)
  for (const prefix of LOOK_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a look command to determine what to look at
 * @param {string} input - Player input string
 * @returns {Object} Parse result with command type and target
 */
function parseLookCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isLook: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isLook: false,
      error: 'Empty input'
    };
  }

  // Check for room look commands (no specific target)
  if (LOOK_ALIASES.includes(normalized)) {
    return {
      isLook: true,
      type: 'room',
      originalInput: input
    };
  }

  // Check for prefixed look commands (looking at something specific)
  for (const prefix of LOOK_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();
      return {
        isLook: true,
        type: 'target',
        prefix: prefix.replace('look ', '').trim(),
        target: target,
        originalInput: input
      };
    }
  }

  // Not a look command
  return {
    isLook: false,
    originalInput: input
  };
}

/**
 * Execute a look command for a character
 * @param {number} characterId - ID of the character looking
 * @param {Object} [options] - Options for the look command
 * @param {boolean} [options.brief=false] - Return brief description only
 * @param {boolean} [options.includeHidden=false] - Include hidden special connections (admin mode)
 * @returns {Promise<Object>} Result containing the location description
 */
async function executeLook(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    // Get character's current position
    const position = await playerPositionService.getCharacterPosition(characterId);

    if (!position) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    // Get the location ID for the current position
    const locationId = await playerPositionService.getCharacterLocationId(characterId);

    if (!locationId) {
      return {
        success: false,
        error: 'Character is not at a valid location',
        errorCode: 'INVALID_LOCATION'
      };
    }

    // Get the full location view or description based on options
    if (options.brief) {
      // Brief mode - just title, description, and exits
      const location = await locationService.getLocationById(locationId);
      const exits = await locationService.getExitsFromLocation(locationId);

      if (!location) {
        return {
          success: false,
          error: 'Location not found',
          errorCode: 'LOCATION_NOT_FOUND'
        };
      }

      const exitDirs = exits.map(e => locationService.getDirectionName(e.direction));
      const exitsText = exitDirs.length > 0
        ? `Exits: ${exitDirs.join(', ')}`
        : 'There are no obvious exits.';

      return {
        success: true,
        brief: true,
        characterId,
        locationId,
        title: location.title,
        description: location.description,
        exits: exitsText,
        rawExits: exits,
        isSafeZone: location.isSafeZone
      };
    }

    // Full look - get comprehensive location description
    const description = await visibilityService.getLocationDescription(locationId, {
      viewingCharacterId: characterId,
      includeHiddenConnections: options.includeHidden || false
    });

    if (!description) {
      return {
        success: false,
        error: 'Could not get location description',
        errorCode: 'DESCRIPTION_ERROR'
      };
    }

    return {
      success: true,
      brief: false,
      characterId,
      locationId,
      title: description.title,
      fullDescription: description.fullDescription,
      sections: description.sections,
      raw: description.raw
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while looking',
      errorCode: 'LOOK_ERROR'
    };
  }
}

/**
 * Execute a look command for a character using parsed command
 * @param {number} characterId - ID of the character looking
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options for the look command
 * @returns {Promise<Object>} Result containing the look result or error
 */
async function executeLookCommand(characterId, input, options = {}) {
  const parsed = parseLookCommand(input);

  if (!parsed.isLook) {
    return {
      success: false,
      isLookCommand: false,
      error: 'Not a look command',
      errorCode: 'NOT_LOOK_COMMAND'
    };
  }

  // For room look commands
  if (parsed.type === 'room') {
    const result = await executeLook(characterId, options);
    return {
      ...result,
      isLookCommand: true,
      commandType: 'room'
    };
  }

  // For targeted look commands (looking at specific things)
  // This will be expanded in the "examine" command task
  if (parsed.type === 'target') {
    return {
      success: false,
      isLookCommand: true,
      commandType: 'target',
      target: parsed.target,
      prefix: parsed.prefix,
      error: 'Use the "examine" command to inspect specific objects',
      errorCode: 'USE_EXAMINE'
    };
  }

  return {
    success: false,
    isLookCommand: true,
    error: 'Unknown look command type',
    errorCode: 'UNKNOWN_LOOK_TYPE'
  };
}

/**
 * Format look result for text output
 * @param {Object} lookResult - Result from executeLook
 * @returns {string} Formatted text description
 */
function formatLookResult(lookResult) {
  if (!lookResult || !lookResult.success) {
    return lookResult?.error || 'You see nothing of interest.';
  }

  if (lookResult.brief) {
    const lines = [
      lookResult.title,
      lookResult.description,
      '',
      lookResult.exits
    ];

    if (lookResult.isSafeZone) {
      lines.push('This is a safe zone - no combat is allowed here.');
    }

    return lines.join('\n');
  }

  return lookResult.fullDescription;
}

/**
 * Get all look command aliases
 * @returns {Array<string>} Array of look command aliases
 */
function getLookAliases() {
  return [...LOOK_ALIASES];
}

/**
 * Get all look prefixes
 * @returns {Array<string>} Array of look prefixes
 */
function getLookPrefixes() {
  return [...LOOK_PREFIXES];
}

/**
 * Add a custom look alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addLookAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!LOOK_ALIASES.includes(normalized)) {
    LOOK_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom look prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addLookPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!LOOK_PREFIXES.includes(normalized)) {
    LOOK_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isLookCommand,
  parseLookCommand,

  // Execution functions
  executeLook,
  executeLookCommand,

  // Formatting
  formatLookResult,

  // Alias management
  getLookAliases,
  getLookPrefixes,
  addLookAlias,
  addLookPrefix,

  // Constants (for reference)
  LOOK_ALIASES,
  LOOK_PREFIXES
};
