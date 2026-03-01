/**
 * Player Presence Notifier
 * Broadcasts player join/leave room notifications to other players in the same room.
 * Covers session-based presence: player connects and enters a room (join),
 * or player disconnects/logs off from a room (leave).
 */

const movementBroadcastService = require('./movementBroadcastService');

/**
 * Message types for presence notifications
 */
const MESSAGE_TYPES = {
  PLAYER_JOINED_ROOM: 'player_joined_room',
  PLAYER_LEFT_ROOM: 'player_left_room'
};

/**
 * Create a player-joined-room message
 * @param {Object} params
 * @param {number} params.characterId - ID of the joining character
 * @param {string} params.characterName - Name of the joining character
 * @param {number} params.locationId - Location ID they joined in
 * @returns {Object} Formatted message
 */
function createJoinMessage({ characterId, characterName, locationId }) {
  return {
    type: MESSAGE_TYPES.PLAYER_JOINED_ROOM,
    characterId,
    characterName,
    locationId,
    displayText: `${characterName} has entered the realm.`,
    timestamp: Date.now()
  };
}

/**
 * Create a player-left-room message
 * @param {Object} params
 * @param {number} params.characterId - ID of the leaving character
 * @param {string} params.characterName - Name of the leaving character
 * @param {number} params.locationId - Location ID they left from
 * @returns {Object} Formatted message
 */
function createLeaveMessage({ characterId, characterName, locationId }) {
  return {
    type: MESSAGE_TYPES.PLAYER_LEFT_ROOM,
    characterId,
    characterName,
    locationId,
    displayText: `${characterName} has left the realm.`,
    timestamp: Date.now()
  };
}

/**
 * Broadcast a join notification to all other players in the room.
 * Also registers the character/client in the movement broadcast service so
 * subsequent broadcasts (movement, combat, etc.) can reach them.
 *
 * @param {Object} params
 * @param {number} params.characterId - Joining character's ID
 * @param {string} params.characterName - Joining character's name
 * @param {number} params.locationId - Location they joined in
 * @param {string} params.clientId - WebSocket client ID for the joining player
 * @returns {Object} Result with broadcasted flag and notified count
 */
function broadcastPlayerJoined({ characterId, characterName, locationId, clientId }) {
  if (!characterId || !characterName || !locationId) {
    return { broadcasted: false, reason: 'Missing required parameters' };
  }

  // Register the character in the movement broadcast service tracking
  if (clientId) {
    movementBroadcastService.registerCharacter(characterId, clientId, locationId);
  }

  const message = createJoinMessage({ characterId, characterName, locationId });

  // Broadcast to everyone else in the room (exclude the joining player)
  const joiningClientId = movementBroadcastService.getClientIdForCharacter(characterId);
  const clients = movementBroadcastService.getClientsAtLocation(locationId);
  const notified = clients.filter(id => id !== joiningClientId).length;

  movementBroadcastService.broadcastToLocation(locationId, message, joiningClientId);

  return {
    broadcasted: true,
    locationId,
    notified
  };
}

/**
 * Broadcast a leave notification to all remaining players in the room.
 * Also unregisters the character/client from the movement broadcast service.
 *
 * @param {Object} params
 * @param {number} params.characterId - Leaving character's ID
 * @param {string} params.characterName - Leaving character's name
 * @param {number} params.locationId - Location they are leaving from
 * @returns {Object} Result with broadcasted flag and notified count
 */
function broadcastPlayerLeft({ characterId, characterName, locationId }) {
  if (!characterId || !characterName || !locationId) {
    return { broadcasted: false, reason: 'Missing required parameters' };
  }

  const leavingClientId = movementBroadcastService.getClientIdForCharacter(characterId);
  const clients = movementBroadcastService.getClientsAtLocation(locationId);
  const notified = clients.filter(id => id !== leavingClientId).length;

  const message = createLeaveMessage({ characterId, characterName, locationId });

  // Broadcast to everyone remaining before unregistering
  movementBroadcastService.broadcastToLocation(locationId, message, leavingClientId);

  // Unregister the character so they no longer receive room broadcasts
  movementBroadcastService.unregisterCharacter(characterId);

  return {
    broadcasted: true,
    locationId,
    notified
  };
}

module.exports = {
  MESSAGE_TYPES,
  createJoinMessage,
  createLeaveMessage,
  broadcastPlayerJoined,
  broadcastPlayerLeft
};
