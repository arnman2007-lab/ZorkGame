/**
 * Player Position Update Service
 * Handles updating player position in the database and memory
 */

const db = require('../database');
const locationService = require('./locationService');
const movementValidationService = require('./movementValidationService');
const movementParser = require('../utils/movementParser');

/**
 * Get a character's current position
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Position info or null if not found
 */
async function getCharacterPosition(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return null;
  }

  const character = await db.queryOne(
    `SELECT id, name, current_map, x_coord, y_coord
     FROM characters WHERE id = ?`,
    [characterId]
  );

  if (!character) {
    return null;
  }

  return {
    characterId: character.id,
    characterName: character.name,
    mapId: character.current_map,
    x: character.x_coord,
    y: character.y_coord
  };
}

/**
 * Get the location ID for a character's current position
 * @param {number} characterId - Character ID
 * @returns {Promise<number|null>} Location ID or null
 */
async function getCharacterLocationId(characterId) {
  const position = await getCharacterPosition(characterId);
  if (!position || !position.mapId) {
    return null;
  }

  const location = await locationService.getLocationByCoords(
    position.mapId,
    position.x,
    position.y
  );

  return location ? location.id : null;
}

/**
 * Update a character's position directly (by coordinates)
 * @param {number} characterId - Character ID
 * @param {number} mapId - New map ID
 * @param {number} x - New X coordinate
 * @param {number} y - New Y coordinate
 * @returns {Promise<Object>} Result with success status and new position
 */
async function updatePosition(characterId, mapId, x, y) {
  // Validate inputs
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!mapId || typeof mapId !== 'number') {
    return {
      success: false,
      error: 'Invalid map ID',
      errorCode: 'INVALID_MAP'
    };
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return {
      success: false,
      error: 'Invalid coordinates',
      errorCode: 'INVALID_COORDINATES'
    };
  }

  // Check if character exists
  const character = await db.queryOne(
    'SELECT id, user_id, name FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  // Validate the target location exists
  const targetLocation = await locationService.getLocationByCoords(mapId, x, y);
  if (!targetLocation) {
    return {
      success: false,
      error: 'Target location does not exist',
      errorCode: 'INVALID_LOCATION'
    };
  }

  // Update the character's position
  await db.query(
    `UPDATE characters
     SET current_map = ?, x_coord = ?, y_coord = ?
     WHERE id = ?`,
    [mapId, x, y, characterId]
  );

  return {
    success: true,
    characterId: characterId,
    characterName: character.name,
    previousPosition: null, // Not tracked in this basic update
    newPosition: {
      mapId: mapId,
      x: x,
      y: y,
      locationId: targetLocation.id,
      locationTitle: targetLocation.title
    }
  };
}

/**
 * Move a character in a direction from their current location
 * @param {number} characterId - Character ID
 * @param {string} direction - Direction to move (n, s, e, w, etc.)
 * @param {Object} [options] - Optional settings
 * @param {Object} [options.character] - Character object with inventory (for key checks)
 * @returns {Promise<Object>} Result with success status, positions, and location info
 */
async function moveCharacter(characterId, direction, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get character's current position
  const currentPosition = await getCharacterPosition(characterId);
  if (!currentPosition) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  if (!currentPosition.mapId) {
    return {
      success: false,
      error: 'Character has no current location',
      errorCode: 'NO_CURRENT_LOCATION'
    };
  }

  // Get current location ID
  const currentLocation = await locationService.getLocationByCoords(
    currentPosition.mapId,
    currentPosition.x,
    currentPosition.y
  );

  if (!currentLocation) {
    return {
      success: false,
      error: 'Current location not found',
      errorCode: 'CURRENT_LOCATION_NOT_FOUND'
    };
  }

  // Validate the movement
  const character = options.character || null;
  const validationResult = character
    ? await movementValidationService.validateCompleteMovement(currentLocation.id, direction, character)
    : await movementValidationService.validateMovementDirection(currentLocation.id, direction);

  if (!validationResult.canMove) {
    return {
      success: false,
      error: validationResult.error,
      errorCode: validationResult.errorCode,
      direction: validationResult.direction,
      directionDisplayName: validationResult.directionDisplayName,
      availableDirections: validationResult.availableDirections,
      suggestion: validationResult.suggestion
    };
  }

  // Get the destination from the exit
  const destination = validationResult.destination;
  if (!destination) {
    return {
      success: false,
      error: 'Destination location not found',
      errorCode: 'DESTINATION_NOT_FOUND'
    };
  }

  // Update the character's position
  await db.query(
    `UPDATE characters
     SET current_map = ?, x_coord = ?, y_coord = ?
     WHERE id = ?`,
    [destination.mapId, destination.x, destination.y, characterId]
  );

  return {
    success: true,
    characterId: characterId,
    characterName: currentPosition.characterName,
    direction: validationResult.direction,
    directionDisplayName: validationResult.directionDisplayName,
    previousPosition: {
      mapId: currentPosition.mapId,
      x: currentPosition.x,
      y: currentPosition.y,
      locationId: currentLocation.id,
      locationTitle: currentLocation.title
    },
    newPosition: {
      mapId: destination.mapId,
      x: destination.x,
      y: destination.y,
      locationId: destination.id,
      locationTitle: destination.title
    }
  };
}

/**
 * Move a character using a player command string
 * @param {number} characterId - Character ID
 * @param {string} command - Player command (e.g., "n", "north", "go north")
 * @param {Object} [options] - Optional settings
 * @param {Object} [options.character] - Character object with inventory (for key checks)
 * @returns {Promise<Object>} Result with success status, positions, and location info
 */
async function moveCharacterByCommand(characterId, command, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      isMovementCommand: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate command
  if (!command || typeof command !== 'string') {
    return {
      success: false,
      isMovementCommand: false,
      error: 'Invalid command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Parse the movement command
  const parseResult = movementParser.parseMovementCommand(command);

  if (!parseResult.isMovement) {
    return {
      success: false,
      isMovementCommand: false,
      originalCommand: command,
      suggestion: parseResult.suggestion ? movementParser.getDirectionDisplayName(parseResult.suggestion) : null
    };
  }

  // It's a movement command, execute the move
  const moveResult = await moveCharacter(characterId, parseResult.direction, options);

  return {
    ...moveResult,
    isMovementCommand: true,
    originalCommand: command
  };
}

/**
 * Teleport a character directly to a location (bypasses exit validation)
 * @param {number} characterId - Character ID
 * @param {number} targetLocationId - Target location ID
 * @returns {Promise<Object>} Result with success status and new position
 */
async function teleportToLocation(characterId, targetLocationId) {
  // Validate inputs
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return {
      success: false,
      error: 'Invalid location ID',
      errorCode: 'INVALID_LOCATION'
    };
  }

  // Check if character exists
  const character = await db.queryOne(
    'SELECT id, name, current_map, x_coord, y_coord FROM characters WHERE id = ?',
    [characterId]
  );

  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  // Get target location
  const targetLocation = await locationService.getLocationById(targetLocationId);
  if (!targetLocation) {
    return {
      success: false,
      error: 'Target location does not exist',
      errorCode: 'LOCATION_NOT_FOUND'
    };
  }

  // Store previous position
  const previousPosition = character.current_map ? {
    mapId: character.current_map,
    x: character.x_coord,
    y: character.y_coord
  } : null;

  // Update the character's position
  await db.query(
    `UPDATE characters
     SET current_map = ?, x_coord = ?, y_coord = ?
     WHERE id = ?`,
    [targetLocation.mapId, targetLocation.x, targetLocation.y, characterId]
  );

  return {
    success: true,
    characterId: characterId,
    characterName: character.name,
    teleported: true,
    previousPosition: previousPosition,
    newPosition: {
      mapId: targetLocation.mapId,
      x: targetLocation.x,
      y: targetLocation.y,
      locationId: targetLocation.id,
      locationTitle: targetLocation.title
    }
  };
}

/**
 * Use a portal to move a character
 * @param {number} characterId - Character ID
 * @param {number} portalId - Portal ID to use
 * @param {Object} [characterData] - Character data for requirement checking
 * @returns {Promise<Object>} Result with success status and new position
 */
async function usePortal(characterId, portalId, characterData = null) {
  // Validate inputs
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!portalId || typeof portalId !== 'number') {
    return {
      success: false,
      error: 'Invalid portal ID',
      errorCode: 'INVALID_PORTAL'
    };
  }

  // Get character's current position
  const currentPosition = await getCharacterPosition(characterId);
  if (!currentPosition) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  // Get current location ID
  const currentLocation = await locationService.getLocationByCoords(
    currentPosition.mapId,
    currentPosition.x,
    currentPosition.y
  );

  if (!currentLocation) {
    return {
      success: false,
      error: 'Current location not found',
      errorCode: 'CURRENT_LOCATION_NOT_FOUND'
    };
  }

  // Get the portal
  const portal = await locationService.getPortalById(portalId);
  if (!portal) {
    return {
      success: false,
      error: 'Portal not found',
      errorCode: 'PORTAL_NOT_FOUND'
    };
  }

  // Check if portal is at current location
  if (portal.location1Id !== currentLocation.id && portal.location2Id !== currentLocation.id) {
    return {
      success: false,
      error: 'Portal is not at your current location',
      errorCode: 'PORTAL_NOT_HERE'
    };
  }

  // Check if portal is active
  if (!portal.isActive) {
    return {
      success: false,
      error: 'This portal is currently inactive',
      errorCode: 'PORTAL_INACTIVE'
    };
  }

  // Check portal requirements if character data provided
  if (characterData) {
    const canUse = locationService.canUsePortal(portal, characterData);
    if (!canUse.canUse) {
      return {
        success: false,
        error: canUse.reasons.join(', '),
        errorCode: 'PORTAL_REQUIREMENTS_NOT_MET',
        requirements: canUse.reasons
      };
    }
  }

  // Get the destination (the other end of the portal)
  const destination = await locationService.getPortalDestination(portalId, currentLocation.id);
  if (!destination) {
    return {
      success: false,
      error: 'Portal destination not found',
      errorCode: 'DESTINATION_NOT_FOUND'
    };
  }

  // Update the character's position
  await db.query(
    `UPDATE characters
     SET current_map = ?, x_coord = ?, y_coord = ?
     WHERE id = ?`,
    [destination.mapId, destination.x, destination.y, characterId]
  );

  return {
    success: true,
    characterId: characterId,
    characterName: currentPosition.characterName,
    usedPortal: true,
    portalName: portal.name,
    previousPosition: {
      mapId: currentPosition.mapId,
      x: currentPosition.x,
      y: currentPosition.y,
      locationId: currentLocation.id,
      locationTitle: currentLocation.title
    },
    newPosition: {
      mapId: destination.mapId,
      x: destination.x,
      y: destination.y,
      locationId: destination.id,
      locationTitle: destination.title
    }
  };
}

/**
 * Use a special connection to move a character
 * @param {number} characterId - Character ID
 * @param {number} connectionId - Special connection ID
 * @param {Object} [characterData] - Character data for requirement checking
 * @returns {Promise<Object>} Result with success status and new position
 */
async function useSpecialConnection(characterId, connectionId, characterData = null) {
  // Validate inputs
  if (!characterId || typeof characterId !== 'number') {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!connectionId || typeof connectionId !== 'number') {
    return {
      success: false,
      error: 'Invalid connection ID',
      errorCode: 'INVALID_CONNECTION'
    };
  }

  // Get character's current position
  const currentPosition = await getCharacterPosition(characterId);
  if (!currentPosition) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  // Get current location ID
  const currentLocation = await locationService.getLocationByCoords(
    currentPosition.mapId,
    currentPosition.x,
    currentPosition.y
  );

  if (!currentLocation) {
    return {
      success: false,
      error: 'Current location not found',
      errorCode: 'CURRENT_LOCATION_NOT_FOUND'
    };
  }

  // Get the special connection
  const connection = await locationService.getSpecialConnectionById(connectionId);
  if (!connection) {
    return {
      success: false,
      error: 'Special connection not found',
      errorCode: 'CONNECTION_NOT_FOUND'
    };
  }

  // Check if connection is from current location
  if (connection.locationId !== currentLocation.id) {
    return {
      success: false,
      error: 'This passage is not accessible from here',
      errorCode: 'CONNECTION_NOT_HERE'
    };
  }

  // Check connection requirements if character data provided
  if (characterData) {
    const canUse = locationService.canUseSpecialConnection(connection, characterData);
    if (!canUse.canUse) {
      return {
        success: false,
        error: canUse.failureMessage || canUse.reasons.join(', '),
        errorCode: 'CONNECTION_REQUIREMENTS_NOT_MET',
        requirements: canUse.reasons
      };
    }
  }

  // Get the target location
  const targetLocation = await locationService.getLocationById(connection.targetLocationId);
  if (!targetLocation) {
    return {
      success: false,
      error: 'Target location not found',
      errorCode: 'DESTINATION_NOT_FOUND'
    };
  }

  // Update the character's position
  await db.query(
    `UPDATE characters
     SET current_map = ?, x_coord = ?, y_coord = ?
     WHERE id = ?`,
    [targetLocation.mapId, targetLocation.x, targetLocation.y, characterId]
  );

  return {
    success: true,
    characterId: characterId,
    characterName: currentPosition.characterName,
    usedSpecialConnection: true,
    connectionDisplayName: connection.displayName,
    successMessage: connection.successMessage,
    previousPosition: {
      mapId: currentPosition.mapId,
      x: currentPosition.x,
      y: currentPosition.y,
      locationId: currentLocation.id,
      locationTitle: currentLocation.title
    },
    newPosition: {
      mapId: targetLocation.mapId,
      x: targetLocation.x,
      y: targetLocation.y,
      locationId: targetLocation.id,
      locationTitle: targetLocation.title
    }
  };
}

/**
 * Get all characters at a specific location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Optional filters
 * @param {number} [options.excludeCharacterId] - Character ID to exclude from results
 * @returns {Promise<Array>} Array of character info at the location
 */
async function getCharactersAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  // Get the location to find map and coordinates
  const location = await locationService.getLocationById(locationId);
  if (!location) {
    return [];
  }

  let query = `
    SELECT id, name, race, class, level
    FROM characters
    WHERE current_map = ? AND x_coord = ? AND y_coord = ?
  `;
  const params = [location.mapId, location.x, location.y];

  if (options.excludeCharacterId) {
    query += ' AND id != ?';
    params.push(options.excludeCharacterId);
  }

  const characters = await db.query(query, params);

  return characters.map(char => ({
    id: char.id,
    name: char.name,
    race: char.race,
    class: char.class,
    level: char.level
  }));
}

module.exports = {
  // Position getters
  getCharacterPosition,
  getCharacterLocationId,
  getCharactersAtLocation,

  // Position updates
  updatePosition,
  moveCharacter,
  moveCharacterByCommand,
  teleportToLocation,

  // Special movement
  usePortal,
  useSpecialConnection
};
