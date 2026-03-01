/**
 * Movement Broadcast Service
 * Handles broadcasting player movement events to other players in rooms
 */

/**
 * Message types for movement broadcasts
 */
const MESSAGE_TYPES = {
  PLAYER_ARRIVED: 'player_arrived',
  PLAYER_DEPARTED: 'player_departed',
  PLAYER_TELEPORTED_IN: 'player_teleported_in',
  PLAYER_TELEPORTED_OUT: 'player_teleported_out',
  PLAYER_USED_PORTAL: 'player_used_portal',
  PLAYER_USED_CONNECTION: 'player_used_connection'
};

/**
 * Character-to-client mapping
 * Maps character IDs to WebSocket client IDs
 */
const characterToClient = new Map();

/**
 * Client-to-character mapping (reverse lookup)
 * Maps WebSocket client IDs to character IDs
 */
const clientToCharacter = new Map();

/**
 * Location-to-clients mapping
 * Maps location IDs to Sets of client IDs at that location
 */
const locationToClients = new Map();

/**
 * WebSocket server reference
 */
let wss = null;

/**
 * Set the WebSocket server instance
 * @param {WebSocket.Server} webSocketServer - WebSocket server instance
 */
function setWebSocketServer(webSocketServer) {
  wss = webSocketServer;
}

/**
 * Get the WebSocket server instance
 * @returns {WebSocket.Server|null} WebSocket server or null if not set
 */
function getWebSocketServer() {
  return wss;
}

/**
 * Register a character's WebSocket connection
 * @param {number} characterId - Character ID
 * @param {string} clientId - WebSocket client ID
 * @param {number} [locationId] - Optional initial location ID
 */
function registerCharacter(characterId, clientId, locationId = null) {
  if (!characterId || !clientId) {
    return;
  }

  // Remove any existing mapping for this character
  unregisterCharacter(characterId);

  // Remove any existing mapping for this client
  unregisterClient(clientId);

  // Create new mappings
  characterToClient.set(characterId, clientId);
  clientToCharacter.set(clientId, characterId);

  // Add to location if provided
  if (locationId) {
    addClientToLocation(clientId, locationId);
  }
}

/**
 * Unregister a character's WebSocket connection
 * @param {number} characterId - Character ID
 */
function unregisterCharacter(characterId) {
  if (!characterId) {
    return;
  }

  const clientId = characterToClient.get(characterId);
  if (clientId) {
    // Remove from location tracking
    removeClientFromAllLocations(clientId);

    // Remove mappings
    clientToCharacter.delete(clientId);
    characterToClient.delete(characterId);
  }
}

/**
 * Unregister a client's connection
 * @param {string} clientId - WebSocket client ID
 */
function unregisterClient(clientId) {
  if (!clientId) {
    return;
  }

  const characterId = clientToCharacter.get(clientId);
  if (characterId) {
    characterToClient.delete(characterId);
  }

  // Remove from location tracking
  removeClientFromAllLocations(clientId);

  clientToCharacter.delete(clientId);
}

/**
 * Get the client ID for a character
 * @param {number} characterId - Character ID
 * @returns {string|null} Client ID or null
 */
function getClientIdForCharacter(characterId) {
  return characterToClient.get(characterId) || null;
}

/**
 * Get the character ID for a client
 * @param {string} clientId - WebSocket client ID
 * @returns {number|null} Character ID or null
 */
function getCharacterIdForClient(clientId) {
  return clientToCharacter.get(clientId) || null;
}

/**
 * Add a client to a location's tracking
 * @param {string} clientId - WebSocket client ID
 * @param {number} locationId - Location ID
 */
function addClientToLocation(clientId, locationId) {
  if (!clientId || !locationId) {
    return;
  }

  // Remove from any previous location first
  removeClientFromAllLocations(clientId);

  if (!locationToClients.has(locationId)) {
    locationToClients.set(locationId, new Set());
  }
  locationToClients.get(locationId).add(clientId);
}

/**
 * Remove a client from all location tracking
 * @param {string} clientId - WebSocket client ID
 */
function removeClientFromAllLocations(clientId) {
  if (!clientId) {
    return;
  }

  for (const [, clients] of locationToClients) {
    clients.delete(clientId);
  }
}

/**
 * Get all client IDs at a location
 * @param {number} locationId - Location ID
 * @returns {Array<string>} Array of client IDs
 */
function getClientsAtLocation(locationId) {
  if (!locationId) {
    return [];
  }

  const clients = locationToClients.get(locationId);
  return clients ? Array.from(clients) : [];
}

/**
 * Update a character's tracked location
 * @param {number} characterId - Character ID
 * @param {number} newLocationId - New location ID
 */
function updateCharacterLocation(characterId, newLocationId) {
  const clientId = characterToClient.get(characterId);
  if (clientId && newLocationId) {
    addClientToLocation(clientId, newLocationId);
  }
}

/**
 * Send a message to all clients at a location
 * @param {number} locationId - Location ID
 * @param {Object} message - Message to send
 * @param {string|null} excludeClientId - Client ID to exclude
 */
function broadcastToLocation(locationId, message, excludeClientId = null) {
  if (!wss || !locationId) {
    return;
  }

  const clients = getClientsAtLocation(locationId);

  for (const clientId of clients) {
    if (clientId !== excludeClientId) {
      wss.sendToClient(clientId, message);
    }
  }
}

/**
 * Create a departure message
 * @param {Object} params - Message parameters
 * @param {string} params.characterName - Name of the departing character
 * @param {number} params.characterId - ID of the departing character
 * @param {string} [params.direction] - Direction of departure
 * @param {string} [params.directionDisplayName] - Human-readable direction
 * @param {string} [params.locationTitle] - Title of the location they went to
 * @returns {Object} Formatted departure message
 */
function createDepartureMessage({
  characterName,
  characterId,
  direction = null,
  directionDisplayName = null,
  locationTitle = null
}) {
  let displayText;
  if (direction) {
    displayText = `${characterName} left heading ${directionDisplayName || direction}.`;
  } else if (locationTitle) {
    displayText = `${characterName} left towards ${locationTitle}.`;
  } else {
    displayText = `${characterName} left.`;
  }

  return {
    type: MESSAGE_TYPES.PLAYER_DEPARTED,
    characterId,
    characterName,
    direction,
    directionDisplayName,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create an arrival message
 * @param {Object} params - Message parameters
 * @param {string} params.characterName - Name of the arriving character
 * @param {number} params.characterId - ID of the arriving character
 * @param {string} [params.direction] - Direction they came from
 * @param {string} [params.directionDisplayName] - Human-readable direction
 * @param {string} [params.locationTitle] - Title of the location they came from
 * @returns {Object} Formatted arrival message
 */
function createArrivalMessage({
  characterName,
  characterId,
  direction = null,
  directionDisplayName = null,
  locationTitle = null
}) {
  let displayText;
  if (direction) {
    // Get opposite direction for "arrived from" messaging
    const OPPOSITE_DIRECTIONS = {
      'n': 's', 's': 'n', 'e': 'w', 'w': 'e',
      'ne': 'sw', 'nw': 'se', 'se': 'nw', 'sw': 'ne',
      'up': 'down', 'down': 'up'
    };
    const DIRECTION_NAMES = {
      'n': 'the north', 's': 'the south', 'e': 'the east', 'w': 'the west',
      'ne': 'the northeast', 'nw': 'the northwest', 'se': 'the southeast', 'sw': 'the southwest',
      'up': 'above', 'down': 'below'
    };
    const fromDirection = OPPOSITE_DIRECTIONS[direction] || direction;
    const fromDisplayName = DIRECTION_NAMES[fromDirection] || `the ${fromDirection}`;
    displayText = `${characterName} arrived from ${fromDisplayName}.`;
  } else if (locationTitle) {
    displayText = `${characterName} arrived from ${locationTitle}.`;
  } else {
    displayText = `${characterName} arrived.`;
  }

  return {
    type: MESSAGE_TYPES.PLAYER_ARRIVED,
    characterId,
    characterName,
    direction,
    directionDisplayName,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a teleport message
 * @param {Object} params - Message parameters
 * @param {string} params.characterName - Character name
 * @param {number} params.characterId - Character ID
 * @param {boolean} params.isArrival - True if arriving, false if departing
 * @returns {Object} Formatted teleport message
 */
function createTeleportMessage({ characterName, characterId, isArrival }) {
  const displayText = isArrival
    ? `${characterName} appeared in a flash of light.`
    : `${characterName} vanished in a flash of light.`;

  return {
    type: isArrival ? MESSAGE_TYPES.PLAYER_TELEPORTED_IN : MESSAGE_TYPES.PLAYER_TELEPORTED_OUT,
    characterId,
    characterName,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a portal usage message
 * @param {Object} params - Message parameters
 * @param {string} params.characterName - Character name
 * @param {number} params.characterId - Character ID
 * @param {string} params.portalName - Name of the portal
 * @param {boolean} params.isArrival - True if arriving, false if departing
 * @returns {Object} Formatted portal message
 */
function createPortalMessage({ characterName, characterId, portalName, isArrival }) {
  const displayText = isArrival
    ? `${characterName} stepped out of ${portalName || 'a portal'}.`
    : `${characterName} stepped into ${portalName || 'a portal'}.`;

  return {
    type: MESSAGE_TYPES.PLAYER_USED_PORTAL,
    characterId,
    characterName,
    portalName,
    isArrival,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a special connection usage message
 * @param {Object} params - Message parameters
 * @param {string} params.characterName - Character name
 * @param {number} params.characterId - Character ID
 * @param {string} params.connectionDisplayName - Display name of the connection
 * @param {boolean} params.isArrival - True if arriving, false if departing
 * @returns {Object} Formatted special connection message
 */
function createSpecialConnectionMessage({ characterName, characterId, connectionDisplayName, isArrival }) {
  const displayText = isArrival
    ? `${characterName} emerged from ${connectionDisplayName || 'a passage'}.`
    : `${characterName} went through ${connectionDisplayName || 'a passage'}.`;

  return {
    type: MESSAGE_TYPES.PLAYER_USED_CONNECTION,
    characterId,
    characterName,
    connectionDisplayName,
    isArrival,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Broadcast a player movement to both origin and destination rooms
 * @param {Object} moveResult - Result from playerPositionService move functions
 * @returns {Object} Broadcast result with counts
 */
function broadcastMovement(moveResult) {
  if (!moveResult || !moveResult.success) {
    return { broadcasted: false, reason: 'Invalid or unsuccessful move' };
  }

  const {
    characterId,
    characterName,
    direction,
    directionDisplayName,
    previousPosition,
    newPosition,
    teleported,
    usedPortal,
    portalName,
    usedSpecialConnection,
    connectionDisplayName
  } = moveResult;

  const movingClientId = getClientIdForCharacter(characterId);
  let departureCount = 0;
  let arrivalCount = 0;

  // Broadcast departure to previous location
  if (previousPosition && previousPosition.locationId) {
    let departureMessage;

    if (teleported) {
      departureMessage = createTeleportMessage({
        characterName,
        characterId,
        isArrival: false
      });
    } else if (usedPortal) {
      departureMessage = createPortalMessage({
        characterName,
        characterId,
        portalName,
        isArrival: false
      });
    } else if (usedSpecialConnection) {
      departureMessage = createSpecialConnectionMessage({
        characterName,
        characterId,
        connectionDisplayName,
        isArrival: false
      });
    } else {
      departureMessage = createDepartureMessage({
        characterName,
        characterId,
        direction,
        directionDisplayName
      });
    }

    const departureClients = getClientsAtLocation(previousPosition.locationId);
    departureCount = departureClients.filter(id => id !== movingClientId).length;
    broadcastToLocation(previousPosition.locationId, departureMessage, movingClientId);
  }

  // Broadcast arrival to new location
  if (newPosition && newPosition.locationId) {
    let arrivalMessage;

    if (teleported) {
      arrivalMessage = createTeleportMessage({
        characterName,
        characterId,
        isArrival: true
      });
    } else if (usedPortal) {
      arrivalMessage = createPortalMessage({
        characterName,
        characterId,
        portalName,
        isArrival: true
      });
    } else if (usedSpecialConnection) {
      arrivalMessage = createSpecialConnectionMessage({
        characterName,
        characterId,
        connectionDisplayName,
        isArrival: true
      });
    } else {
      arrivalMessage = createArrivalMessage({
        characterName,
        characterId,
        direction,
        directionDisplayName,
        locationTitle: previousPosition ? previousPosition.locationTitle : null
      });
    }

    const arrivalClients = getClientsAtLocation(newPosition.locationId);
    arrivalCount = arrivalClients.filter(id => id !== movingClientId).length;
    broadcastToLocation(newPosition.locationId, arrivalMessage, movingClientId);

    // Update the character's tracked location
    updateCharacterLocation(characterId, newPosition.locationId);
  }

  return {
    broadcasted: true,
    departureNotifications: departureCount,
    arrivalNotifications: arrivalCount
  };
}

/**
 * Get all connected client IDs (all registered WebSocket clients)
 * @returns {string[]} Array of all connected client IDs
 */
function getAllConnectedClientIds() {
  return Array.from(clientToCharacter.keys());
}

/**
 * Get statistics about current tracking state
 * @returns {Object} Statistics object
 */
function getStats() {
  let totalClientsTracked = 0;
  for (const [, clients] of locationToClients) {
    totalClientsTracked += clients.size;
  }

  return {
    registeredCharacters: characterToClient.size,
    registeredClients: clientToCharacter.size,
    trackedLocations: locationToClients.size,
    totalClientsTracked
  };
}

/**
 * Clear all tracking data (useful for testing)
 */
function reset() {
  characterToClient.clear();
  clientToCharacter.clear();
  locationToClients.clear();
  wss = null;
}

module.exports = {
  // Configuration
  setWebSocketServer,
  getWebSocketServer,

  // Character/Client registration
  registerCharacter,
  unregisterCharacter,
  unregisterClient,
  getClientIdForCharacter,
  getCharacterIdForClient,

  // Location tracking
  addClientToLocation,
  removeClientFromAllLocations,
  getClientsAtLocation,
  updateCharacterLocation,
  getAllConnectedClientIds,

  // Broadcasting
  broadcastToLocation,
  broadcastMovement,

  // Message creators
  createDepartureMessage,
  createArrivalMessage,
  createTeleportMessage,
  createPortalMessage,
  createSpecialConnectionMessage,

  // Utilities
  getStats,
  reset,

  // Constants
  MESSAGE_TYPES
};
