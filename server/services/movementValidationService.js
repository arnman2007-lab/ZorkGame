/**
 * Movement Validation Service
 * Validates player movement by checking if exits exist in the requested direction
 */

const locationService = require('./locationService');
const movementParser = require('../utils/movementParser');

/**
 * Validate if a player can move in a given direction from their current location
 * @param {number} locationId - Current location ID
 * @param {string} direction - Direction to move (n, s, e, w, ne, nw, se, sw, up, down or aliases)
 * @returns {Promise<Object>} Validation result with canMove, exit info, and error details
 */
async function validateMovementDirection(locationId, direction) {
  // Validate inputs
  if (!locationId || typeof locationId !== 'number') {
    return {
      canMove: false,
      error: 'Invalid location ID',
      errorCode: 'INVALID_LOCATION'
    };
  }

  if (!direction || typeof direction !== 'string') {
    return {
      canMove: false,
      error: 'Invalid direction',
      errorCode: 'INVALID_DIRECTION'
    };
  }

  // Normalize the direction using the movement parser
  const normalizedDirection = movementParser.normalizeDirection(direction);

  if (!normalizedDirection) {
    const suggestion = movementParser.findClosestDirection(direction);
    return {
      canMove: false,
      error: `Unknown direction: ${direction}`,
      errorCode: 'UNKNOWN_DIRECTION',
      suggestion: suggestion ? movementParser.getDirectionDisplayName(suggestion) : null
    };
  }

  // Check if an exit exists in this direction
  const exit = await locationService.getExitInDirection(locationId, normalizedDirection);

  if (!exit) {
    // Get available directions for helpful error message
    const availableDirections = await locationService.getAvailableDirections(locationId);

    return {
      canMove: false,
      error: `You cannot go ${movementParser.getDirectionDisplayName(normalizedDirection)} from here`,
      errorCode: 'NO_EXIT',
      direction: normalizedDirection,
      directionDisplayName: movementParser.getDirectionDisplayName(normalizedDirection),
      availableDirections: availableDirections,
      availableDirectionNames: availableDirections.map(d => locationService.getDirectionName(d))
    };
  }

  // Exit exists - check if it requires a key
  if (exit.requiresKey) {
    return {
      canMove: true,
      requiresKey: true,
      keyItemId: exit.requiresKey,
      exit: exit,
      direction: normalizedDirection,
      directionDisplayName: movementParser.getDirectionDisplayName(normalizedDirection),
      destination: exit.target
    };
  }

  // Exit exists and is freely accessible
  return {
    canMove: true,
    requiresKey: false,
    exit: exit,
    direction: normalizedDirection,
    directionDisplayName: movementParser.getDirectionDisplayName(normalizedDirection),
    destination: exit.target
  };
}

/**
 * Validate movement from a player command input
 * @param {number} locationId - Current location ID
 * @param {string} input - Player input (e.g., "n", "north", "go north")
 * @returns {Promise<Object>} Validation result
 */
async function validateMovementCommand(locationId, input) {
  // Validate inputs
  if (!locationId || typeof locationId !== 'number') {
    return {
      canMove: false,
      isMovementCommand: false,
      error: 'Invalid location ID',
      errorCode: 'INVALID_LOCATION'
    };
  }

  if (!input || typeof input !== 'string') {
    return {
      canMove: false,
      isMovementCommand: false,
      error: 'Invalid input',
      errorCode: 'INVALID_INPUT'
    };
  }

  // Parse the movement command
  const parseResult = movementParser.parseMovementCommand(input);

  if (!parseResult.isMovement) {
    return {
      canMove: false,
      isMovementCommand: false,
      originalInput: input,
      suggestion: parseResult.suggestion ? movementParser.getDirectionDisplayName(parseResult.suggestion) : null
    };
  }

  // It's a movement command, validate the direction
  const validationResult = await validateMovementDirection(locationId, parseResult.direction);

  return {
    ...validationResult,
    isMovementCommand: true,
    originalInput: input,
    parsedDirection: parseResult.direction
  };
}

/**
 * Check if a character can use an exit (including key requirements)
 * @param {Object} exit - Exit object from locationService
 * @param {Object} character - Character object with inventory
 * @returns {Object} Result with canUse boolean and reason
 */
function canUseExit(exit, character) {
  if (!exit) {
    return {
      canUse: false,
      reason: 'Exit does not exist'
    };
  }

  if (!character) {
    return {
      canUse: false,
      reason: 'Invalid character'
    };
  }

  // If exit requires a key, check inventory
  if (exit.requiresKey) {
    const hasKey = character.inventory &&
      character.inventory.some(item => item.itemId === exit.requiresKey);

    if (!hasKey) {
      return {
        canUse: false,
        reason: 'This passage requires a key',
        requiresItemId: exit.requiresKey
      };
    }
  }

  return {
    canUse: true,
    reason: null
  };
}

/**
 * Validate complete movement including character requirements
 * @param {number} locationId - Current location ID
 * @param {string} direction - Direction to move
 * @param {Object} character - Character object with inventory
 * @returns {Promise<Object>} Complete validation result
 */
async function validateCompleteMovement(locationId, direction, character) {
  // First validate the direction and exit existence
  const directionValidation = await validateMovementDirection(locationId, direction);

  if (!directionValidation.canMove) {
    return directionValidation;
  }

  // Now check if character can use the exit
  const exitUsage = canUseExit(directionValidation.exit, character);

  if (!exitUsage.canUse) {
    return {
      canMove: false,
      error: exitUsage.reason,
      errorCode: 'EXIT_BLOCKED',
      direction: directionValidation.direction,
      directionDisplayName: directionValidation.directionDisplayName,
      exit: directionValidation.exit,
      requiresItemId: exitUsage.requiresItemId
    };
  }

  return {
    canMove: true,
    direction: directionValidation.direction,
    directionDisplayName: directionValidation.directionDisplayName,
    exit: directionValidation.exit,
    destination: directionValidation.destination
  };
}

/**
 * Get all valid movement options from a location
 * @param {number} locationId - Current location ID
 * @param {Object} [character] - Optional character to check key requirements
 * @returns {Promise<Object>} Object with exits grouped by accessibility
 */
async function getMovementOptions(locationId, character = null) {
  if (!locationId || typeof locationId !== 'number') {
    return {
      exits: [],
      accessible: [],
      blocked: [],
      error: 'Invalid location ID'
    };
  }

  const exits = await locationService.getExitsFromLocation(locationId);

  if (!character) {
    // No character provided, return all exits as accessible
    return {
      exits: exits,
      accessible: exits,
      blocked: []
    };
  }

  const accessible = [];
  const blocked = [];

  for (const exit of exits) {
    const canUse = canUseExit(exit, character);
    if (canUse.canUse) {
      accessible.push(exit);
    } else {
      blocked.push({
        ...exit,
        blockReason: canUse.reason,
        requiresItemId: canUse.requiresItemId
      });
    }
  }

  return {
    exits: exits,
    accessible: accessible,
    blocked: blocked
  };
}

/**
 * Format exits for display to player
 * @param {Array} exits - Array of exit objects
 * @returns {string} Formatted string of available exits
 */
function formatExitsForDisplay(exits) {
  if (!exits || exits.length === 0) {
    return 'There are no obvious exits.';
  }

  const directionNames = exits.map(exit => exit.directionName || locationService.getDirectionName(exit.direction));

  if (directionNames.length === 1) {
    return `Obvious exit: ${directionNames[0]}`;
  }

  if (directionNames.length === 2) {
    return `Obvious exits: ${directionNames[0]} and ${directionNames[1]}`;
  }

  const lastDirection = directionNames.pop();
  return `Obvious exits: ${directionNames.join(', ')}, and ${lastDirection}`;
}

/**
 * Validate that the destination location exists
 * @param {number} targetLocationId - Target location ID
 * @returns {Promise<Object>} Validation result with location info
 */
async function validateDestination(targetLocationId) {
  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return {
      isValid: false,
      error: 'Invalid target location ID',
      errorCode: 'INVALID_TARGET'
    };
  }

  const location = await locationService.getLocationById(targetLocationId);

  if (!location) {
    return {
      isValid: false,
      error: 'Destination does not exist',
      errorCode: 'DESTINATION_NOT_FOUND'
    };
  }

  return {
    isValid: true,
    location: location
  };
}

module.exports = {
  // Core validation functions
  validateMovementDirection,
  validateMovementCommand,
  validateCompleteMovement,
  validateDestination,

  // Helper functions
  canUseExit,
  getMovementOptions,
  formatExitsForDisplay
};
