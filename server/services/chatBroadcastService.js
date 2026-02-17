/**
 * Chat Broadcast Service
 * Handles broadcasting chat messages to players in specific rooms
 */

const movementBroadcastService = require('./movementBroadcastService');
const profanityFilter = require('../utils/profanityFilter');

/**
 * Chat message types
 */
const CHAT_MESSAGE_TYPES = {
  SAY: 'say',           // Local room chat
  SHOUT: 'shout',       // Reaches adjacent rooms
  WHISPER: 'whisper',   // Private message
  EMOTE: 'emote',       // Action/roleplay message
  GLOBAL: 'global',     // Server-wide chat
  PARTY: 'party',       // Party chat
  GUILD: 'guild',       // Guild chat
  SYSTEM: 'system',     // System announcements
  OOC: 'ooc'           // Out-of-character local chat
};

/**
 * Chat broadcast result types
 */
const BROADCAST_RESULT = {
  SUCCESS: 'success',
  NO_RECIPIENTS: 'no_recipients',
  INVALID_MESSAGE: 'invalid_message',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_LOCATION: 'invalid_location',
  NO_WEBSOCKET: 'no_websocket',
  FILTERED: 'filtered',
  PROFANITY_BLOCKED: 'profanity_blocked'
};

/**
 * Configuration for chat broadcasting
 */
const CHAT_CONFIG = {
  maxMessageLength: 500,
  minMessageLength: 1,
  shoutReach: 1,           // Number of rooms shout reaches
  rateLimit: {
    messagesPerMinute: 30,
    burstLimit: 5,
    burstWindow: 5000      // 5 seconds
  },
  formatting: {
    includeTimestamp: true,
    includeCharacterName: true,
    colorEnabled: true
  },
  profanityFilter: {
    enabled: true,         // Whether profanity filtering is enabled
    mode: 'censor',        // 'censor' = replace with asterisks, 'block' = reject message
    replacement: '*'       // Character to use for censoring
  }
};

/**
 * Rate limiting tracker per character
 */
const rateLimiter = new Map();

/**
 * Chat history per location (for new player catch-up)
 */
const locationChatHistory = new Map();

/**
 * Maximum messages to keep in location history
 */
const MAX_HISTORY_PER_LOCATION = 50;

/**
 * Adjacent room cache (locationId -> Set of adjacent locationIds)
 */
const adjacentRoomsCache = new Map();

/**
 * Location service reference for getting adjacent rooms
 */
let locationService = null;

/**
 * Set the location service reference
 * @param {Object} service - Location service instance
 */
function setLocationService(service) {
  locationService = service;
}

/**
 * Get the location service reference
 * @returns {Object|null} Location service or null
 */
function getLocationService() {
  return locationService;
}

/**
 * Create a chat message object
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.message - Chat message content
 * @param {string} params.messageType - Type of chat message
 * @param {number} [params.locationId] - Location where message was sent
 * @param {number} [params.targetCharacterId] - Target for whispers
 * @param {string} [params.targetCharacterName] - Target name for whispers
 * @returns {Object} Formatted chat message
 */
function createChatMessage({
  characterId,
  characterName,
  message,
  messageType,
  locationId = null,
  targetCharacterId = null,
  targetCharacterName = null
}) {
  const timestamp = Date.now();

  // Format display text based on message type
  let displayText;
  switch (messageType) {
    case CHAT_MESSAGE_TYPES.SAY:
      displayText = `${characterName} says, "${message}"`;
      break;
    case CHAT_MESSAGE_TYPES.SHOUT:
      displayText = `${characterName} shouts, "${message}"`;
      break;
    case CHAT_MESSAGE_TYPES.WHISPER:
      displayText = `${characterName} whispers to ${targetCharacterName || 'you'}, "${message}"`;
      break;
    case CHAT_MESSAGE_TYPES.EMOTE:
      displayText = `${characterName} ${message}`;
      break;
    case CHAT_MESSAGE_TYPES.GLOBAL:
      displayText = `[Global] ${characterName}: ${message}`;
      break;
    case CHAT_MESSAGE_TYPES.PARTY:
      displayText = `[Party] ${characterName}: ${message}`;
      break;
    case CHAT_MESSAGE_TYPES.GUILD:
      displayText = `[Guild] ${characterName}: ${message}`;
      break;
    case CHAT_MESSAGE_TYPES.SYSTEM:
      displayText = `[System] ${message}`;
      break;
    case CHAT_MESSAGE_TYPES.OOC:
      displayText = `[OOC] ${characterName}: ${message}`;
      break;
    default:
      displayText = `${characterName}: ${message}`;
  }

  return {
    type: 'chat_message',
    messageType,
    characterId,
    characterName,
    message,
    displayText,
    locationId,
    targetCharacterId,
    targetCharacterName,
    timestamp
  };
}

/**
 * Validate chat message content
 * @param {string} message - Message to validate
 * @returns {Object} Validation result { valid, reason }
 */
function validateMessage(message) {
  if (typeof message !== 'string') {
    return { valid: false, reason: 'Message must be a string' };
  }

  const trimmed = message.trim();

  if (trimmed.length < CHAT_CONFIG.minMessageLength) {
    return { valid: false, reason: 'Message is too short' };
  }

  if (trimmed.length > CHAT_CONFIG.maxMessageLength) {
    return { valid: false, reason: `Message exceeds maximum length of ${CHAT_CONFIG.maxMessageLength} characters` };
  }

  return { valid: true, message: trimmed };
}

/**
 * Filter a message for profanity
 * @param {string} message - Message to filter
 * @returns {Object} Filter result { passed, message, matches, blocked }
 */
function filterProfanity(message) {
  if (!CHAT_CONFIG.profanityFilter.enabled) {
    return { passed: true, message, matches: [], blocked: false };
  }

  const checkResult = profanityFilter.checkProfanity(message);

  if (checkResult.clean) {
    return { passed: true, message, matches: [], blocked: false };
  }

  // Message contains profanity
  if (CHAT_CONFIG.profanityFilter.mode === 'block') {
    return {
      passed: false,
      message: null,
      matches: checkResult.matches,
      blocked: true
    };
  }

  // Censor mode - replace profanity with asterisks
  const censoredMessage = profanityFilter.censorText(
    message,
    CHAT_CONFIG.profanityFilter.replacement
  );

  return {
    passed: true,
    message: censoredMessage,
    matches: checkResult.matches,
    blocked: false,
    censored: true,
    originalMessage: message
  };
}

/**
 * Check if profanity filter is enabled
 * @returns {boolean} True if filter is enabled
 */
function isProfanityFilterEnabled() {
  return CHAT_CONFIG.profanityFilter.enabled;
}

/**
 * Set profanity filter enabled state
 * @param {boolean} enabled - Whether to enable the filter
 */
function setProfanityFilterEnabled(enabled) {
  CHAT_CONFIG.profanityFilter.enabled = !!enabled;
}

/**
 * Get profanity filter mode
 * @returns {string} 'censor' or 'block'
 */
function getProfanityFilterMode() {
  return CHAT_CONFIG.profanityFilter.mode;
}

/**
 * Set profanity filter mode
 * @param {string} mode - 'censor' or 'block'
 * @returns {boolean} True if mode was set
 */
function setProfanityFilterMode(mode) {
  if (mode === 'censor' || mode === 'block') {
    CHAT_CONFIG.profanityFilter.mode = mode;
    return true;
  }
  return false;
}

/**
 * Get profanity filter replacement character
 * @returns {string} Replacement character
 */
function getProfanityFilterReplacement() {
  return CHAT_CONFIG.profanityFilter.replacement;
}

/**
 * Set profanity filter replacement character
 * @param {string} char - Replacement character
 */
function setProfanityFilterReplacement(char) {
  if (char && typeof char === 'string' && char.length > 0) {
    CHAT_CONFIG.profanityFilter.replacement = char.charAt(0);
  }
}

/**
 * Check rate limiting for a character
 * @param {number} characterId - Character ID to check
 * @returns {Object} Rate limit result { allowed, reason, remainingMs }
 */
function checkRateLimit(characterId) {
  const charId = String(characterId);
  const now = Date.now();

  if (!rateLimiter.has(charId)) {
    rateLimiter.set(charId, {
      timestamps: [],
      minuteCount: 0,
      minuteStart: now
    });
  }

  const limiter = rateLimiter.get(charId);

  // Clean up old timestamps
  limiter.timestamps = limiter.timestamps.filter(
    ts => now - ts < CHAT_CONFIG.rateLimit.burstWindow
  );

  // Reset minute counter if needed
  if (now - limiter.minuteStart >= 60000) {
    limiter.minuteCount = 0;
    limiter.minuteStart = now;
  }

  // Check burst limit
  if (limiter.timestamps.length >= CHAT_CONFIG.rateLimit.burstLimit) {
    const oldestTs = limiter.timestamps[0];
    const remainingMs = CHAT_CONFIG.rateLimit.burstWindow - (now - oldestTs);
    return {
      allowed: false,
      reason: 'Too many messages in a short time',
      remainingMs
    };
  }

  // Check per-minute limit
  if (limiter.minuteCount >= CHAT_CONFIG.rateLimit.messagesPerMinute) {
    const remainingMs = 60000 - (now - limiter.minuteStart);
    return {
      allowed: false,
      reason: 'Too many messages this minute',
      remainingMs
    };
  }

  return { allowed: true };
}

/**
 * Record a sent message for rate limiting
 * @param {number} characterId - Character ID
 */
function recordMessage(characterId) {
  const charId = String(characterId);
  const now = Date.now();

  if (!rateLimiter.has(charId)) {
    rateLimiter.set(charId, {
      timestamps: [],
      minuteCount: 0,
      minuteStart: now
    });
  }

  const limiter = rateLimiter.get(charId);
  limiter.timestamps.push(now);
  limiter.minuteCount++;
}

/**
 * Add a message to location chat history
 * @param {number} locationId - Location ID
 * @param {Object} chatMessage - Chat message object
 */
function addToHistory(locationId, chatMessage) {
  const locId = String(locationId);

  if (!locationChatHistory.has(locId)) {
    locationChatHistory.set(locId, []);
  }

  const history = locationChatHistory.get(locId);
  history.push(chatMessage);

  // Trim to max history size
  while (history.length > MAX_HISTORY_PER_LOCATION) {
    history.shift();
  }
}

/**
 * Get chat history for a location
 * @param {number} locationId - Location ID
 * @param {Object} [options] - Options
 * @param {number} [options.limit] - Maximum messages to return
 * @param {number} [options.since] - Only messages after this timestamp
 * @returns {Array} Array of chat messages
 */
function getLocationHistory(locationId, options = {}) {
  const locId = String(locationId);
  const history = locationChatHistory.get(locId) || [];

  let filtered = history;

  if (options.since) {
    filtered = filtered.filter(msg => msg.timestamp > options.since);
  }

  if (options.limit && options.limit > 0) {
    filtered = filtered.slice(-options.limit);
  }

  return filtered;
}

/**
 * Clear chat history for a location
 * @param {number} locationId - Location ID
 */
function clearLocationHistory(locationId) {
  const locId = String(locationId);
  locationChatHistory.delete(locId);
}

/**
 * Get adjacent locations for shout messages
 * @param {number} locationId - Source location ID
 * @returns {Promise<Array<number>>} Array of adjacent location IDs
 */
async function getAdjacentLocations(locationId) {
  const locId = String(locationId);

  // Check cache first
  if (adjacentRoomsCache.has(locId)) {
    return Array.from(adjacentRoomsCache.get(locId));
  }

  // If no location service, return empty
  if (!locationService) {
    return [];
  }

  try {
    const exits = await locationService.getExitsFromLocation(locationId);
    const adjacentIds = new Set();

    for (const exit of exits) {
      if (exit.targetLocationId) {
        adjacentIds.add(exit.targetLocationId);
      }
    }

    // Cache the result
    adjacentRoomsCache.set(locId, adjacentIds);

    return Array.from(adjacentIds);
  } catch (err) {
    return [];
  }
}

/**
 * Clear adjacent room cache for a location
 * @param {number} locationId - Location ID
 */
function clearAdjacentCache(locationId) {
  if (locationId) {
    adjacentRoomsCache.delete(String(locationId));
  } else {
    adjacentRoomsCache.clear();
  }
}

/**
 * Broadcast a "say" message to all players in the same room
 * @param {number} locationId - Location ID to broadcast to
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.message - Chat message content
 * @param {Object} [options] - Broadcast options
 * @param {boolean} [options.includeself] - Send to sender as well
 * @param {boolean} [options.addToHistory] - Add to location history
 * @returns {Object} Broadcast result
 */
function broadcastToRoom(locationId, params, options = {}) {
  const { characterId, characterName, message } = params;
  const { includeSelf = false, addToHistory: shouldAddToHistory = true } = options;

  // Validate inputs
  if (!locationId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_LOCATION,
      message: 'Location ID is required'
    };
  }

  if (!characterId || !characterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Character ID and name are required'
    };
  }

  // Validate message
  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your message contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(characterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Create the chat message (use filtered message if censored)
  const chatMessage = createChatMessage({
    characterId,
    characterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.SAY,
    locationId
  });

  // Get the sender's client ID to optionally exclude
  const senderClientId = includeSelf ? null : movementBroadcastService.getClientIdForCharacter(characterId);

  // Broadcast to the room
  movementBroadcastService.broadcastToLocation(locationId, chatMessage, senderClientId);

  // Record for rate limiting
  recordMessage(characterId);

  // Add to history
  if (shouldAddToHistory) {
    addToHistory(locationId, chatMessage);
  }

  // Count recipients
  const clients = movementBroadcastService.getClientsAtLocation(locationId);
  const recipientCount = includeSelf ? clients.length : clients.filter(id => id !== senderClientId).length;

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount,
    chatMessage
  };
}

/**
 * Broadcast a "shout" message to current room and adjacent rooms
 * @param {number} locationId - Source location ID
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.message - Chat message content
 * @param {Object} [options] - Broadcast options
 * @returns {Promise<Object>} Broadcast result
 */
async function broadcastShout(locationId, params, options = {}) {
  const { characterId, characterName, message } = params;
  const { includeSelf = false, addToHistory: shouldAddToHistory = true } = options;

  // Validate inputs
  if (!locationId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_LOCATION,
      message: 'Location ID is required'
    };
  }

  if (!characterId || !characterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Character ID and name are required'
    };
  }

  // Validate message
  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your message contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(characterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Create the shout message (use filtered message if censored)
  const chatMessage = createChatMessage({
    characterId,
    characterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.SHOUT,
    locationId
  });

  // Create distant version for adjacent rooms
  const distantMessage = {
    ...chatMessage,
    displayText: `You hear ${characterName} shout from nearby, "${profanityResult.message}"`,
    isDistant: true
  };

  // Get sender's client ID
  const senderClientId = includeSelf ? null : movementBroadcastService.getClientIdForCharacter(characterId);

  let totalRecipients = 0;
  const roomsBroadcast = [];

  // Broadcast to source room
  movementBroadcastService.broadcastToLocation(locationId, chatMessage, senderClientId);
  const sourceClients = movementBroadcastService.getClientsAtLocation(locationId);
  const sourceRecipients = includeSelf ? sourceClients.length : sourceClients.filter(id => id !== senderClientId).length;
  totalRecipients += sourceRecipients;
  roomsBroadcast.push({ locationId, recipients: sourceRecipients, isSource: true });

  // Broadcast to adjacent rooms
  const adjacentLocations = await getAdjacentLocations(locationId);
  for (const adjLocationId of adjacentLocations) {
    movementBroadcastService.broadcastToLocation(adjLocationId, distantMessage, senderClientId);
    const adjClients = movementBroadcastService.getClientsAtLocation(adjLocationId);
    const adjRecipients = adjClients.filter(id => id !== senderClientId).length;
    totalRecipients += adjRecipients;
    roomsBroadcast.push({ locationId: adjLocationId, recipients: adjRecipients, isSource: false });
  }

  // Record for rate limiting
  recordMessage(characterId);

  // Add to source room history
  if (shouldAddToHistory) {
    addToHistory(locationId, chatMessage);
  }

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount: totalRecipients,
    roomsBroadcast,
    chatMessage
  };
}

/**
 * Send a message to a specific character (whisper)
 * @param {Object} params - Message parameters
 * @param {number} params.senderCharacterId - Sender character ID
 * @param {string} params.senderCharacterName - Sender character name
 * @param {number} params.targetCharacterId - Target character ID
 * @param {string} params.targetCharacterName - Target character name
 * @param {string} params.message - Chat message content
 * @returns {Object} Send result
 */
function sendWhisper(params) {
  const { senderCharacterId, senderCharacterName, targetCharacterId, targetCharacterName, message } = params;

  // Validate inputs
  if (!senderCharacterId || !senderCharacterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Sender character ID and name are required'
    };
  }

  if (!targetCharacterId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Target character ID is required'
    };
  }

  // Validate message
  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your message contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(senderCharacterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Get target client ID
  const targetClientId = movementBroadcastService.getClientIdForCharacter(targetCharacterId);
  if (!targetClientId) {
    return {
      success: false,
      result: BROADCAST_RESULT.NO_RECIPIENTS,
      message: 'Target character is not online'
    };
  }

  // Create the whisper message for recipient (use filtered message if censored)
  const recipientMessage = createChatMessage({
    characterId: senderCharacterId,
    characterName: senderCharacterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.WHISPER,
    targetCharacterId,
    targetCharacterName
  });

  // Create confirmation message for sender
  const senderMessage = {
    ...recipientMessage,
    displayText: `You whisper to ${targetCharacterName}, "${profanityResult.message}"`,
    isSenderCopy: true
  };

  // Send to target
  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    return {
      success: false,
      result: BROADCAST_RESULT.NO_WEBSOCKET,
      message: 'WebSocket server not available'
    };
  }

  wss.sendToClient(targetClientId, recipientMessage);

  // Send confirmation to sender
  const senderClientId = movementBroadcastService.getClientIdForCharacter(senderCharacterId);
  if (senderClientId) {
    wss.sendToClient(senderClientId, senderMessage);
  }

  // Record for rate limiting
  recordMessage(senderCharacterId);

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount: 1,
    chatMessage: recipientMessage,
    senderMessage
  };
}

/**
 * Broadcast an emote action to the room
 * @param {number} locationId - Location ID
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.action - Emote action text (e.g., "waves hello")
 * @param {Object} [options] - Broadcast options
 * @returns {Object} Broadcast result
 */
function broadcastEmote(locationId, params, options = {}) {
  const { characterId, characterName, action } = params;
  const { includeSelf = true, addToHistory: shouldAddToHistory = true } = options;

  // Validate inputs
  if (!locationId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_LOCATION,
      message: 'Location ID is required'
    };
  }

  if (!characterId || !characterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Character ID and name are required'
    };
  }

  // Validate action
  const validation = validateMessage(action);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your emote contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(characterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Create the emote message (use filtered message if censored)
  const chatMessage = createChatMessage({
    characterId,
    characterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.EMOTE,
    locationId
  });

  // Get sender's client ID
  const senderClientId = includeSelf ? null : movementBroadcastService.getClientIdForCharacter(characterId);

  // Broadcast to the room
  movementBroadcastService.broadcastToLocation(locationId, chatMessage, senderClientId);

  // Record for rate limiting
  recordMessage(characterId);

  // Add to history
  if (shouldAddToHistory) {
    addToHistory(locationId, chatMessage);
  }

  // Count recipients
  const clients = movementBroadcastService.getClientsAtLocation(locationId);
  const recipientCount = includeSelf ? clients.length : clients.filter(id => id !== senderClientId).length;

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount,
    chatMessage
  };
}

/**
 * Broadcast a system message to a room
 * @param {number} locationId - Location ID
 * @param {string} message - System message
 * @param {Object} [options] - Broadcast options
 * @returns {Object} Broadcast result
 */
function broadcastSystemMessage(locationId, message, options = {}) {
  const { addToHistory: shouldAddToHistory = false } = options;

  if (!locationId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_LOCATION,
      message: 'Location ID is required'
    };
  }

  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  const chatMessage = createChatMessage({
    characterId: 0,
    characterName: 'System',
    message: validation.message,
    messageType: CHAT_MESSAGE_TYPES.SYSTEM,
    locationId
  });

  movementBroadcastService.broadcastToLocation(locationId, chatMessage, null);

  if (shouldAddToHistory) {
    addToHistory(locationId, chatMessage);
  }

  const clients = movementBroadcastService.getClientsAtLocation(locationId);

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount: clients.length,
    chatMessage
  };
}

/**
 * Get rate limit status for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Rate limit status
 */
function getRateLimitStatus(characterId) {
  const charId = String(characterId);
  const now = Date.now();

  if (!rateLimiter.has(charId)) {
    return {
      messagesInBurst: 0,
      messagesInMinute: 0,
      burstRemaining: CHAT_CONFIG.rateLimit.burstLimit,
      minuteRemaining: CHAT_CONFIG.rateLimit.messagesPerMinute
    };
  }

  const limiter = rateLimiter.get(charId);

  // Clean up old timestamps
  const recentTimestamps = limiter.timestamps.filter(
    ts => now - ts < CHAT_CONFIG.rateLimit.burstWindow
  );

  // Check if minute needs reset
  const minuteCount = now - limiter.minuteStart >= 60000 ? 0 : limiter.minuteCount;

  return {
    messagesInBurst: recentTimestamps.length,
    messagesInMinute: minuteCount,
    burstRemaining: Math.max(0, CHAT_CONFIG.rateLimit.burstLimit - recentTimestamps.length),
    minuteRemaining: Math.max(0, CHAT_CONFIG.rateLimit.messagesPerMinute - minuteCount)
  };
}

/**
 * Clear rate limiting for a character
 * @param {number} characterId - Character ID
 */
function clearRateLimit(characterId) {
  if (characterId) {
    rateLimiter.delete(String(characterId));
  } else {
    rateLimiter.clear();
  }
}

/**
 * Global chat toggle tracking per character
 * Characters can toggle global chat on/off
 * Default is ON (true)
 */
const globalChatToggle = new Map();

/**
 * Global chat history for new player catch-up
 */
const globalChatHistory = [];

/**
 * Maximum messages to keep in global history
 */
const MAX_GLOBAL_HISTORY = 100;

/**
 * Set global chat toggle for a character
 * @param {number} characterId - Character ID
 * @param {boolean} enabled - Whether global chat is enabled
 */
function setGlobalChatEnabled(characterId, enabled) {
  globalChatToggle.set(String(characterId), enabled);
}

/**
 * Get global chat toggle for a character
 * @param {number} characterId - Character ID
 * @returns {boolean} Whether global chat is enabled (default: true)
 */
function isGlobalChatEnabled(characterId) {
  const charId = String(characterId);
  if (!globalChatToggle.has(charId)) {
    return true; // Default is enabled
  }
  return globalChatToggle.get(charId);
}

/**
 * Toggle global chat for a character
 * @param {number} characterId - Character ID
 * @returns {boolean} New toggle state
 */
function toggleGlobalChat(characterId) {
  const currentState = isGlobalChatEnabled(characterId);
  setGlobalChatEnabled(characterId, !currentState);
  return !currentState;
}

/**
 * Broadcast a global message to all connected players
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.message - Chat message content
 * @param {Object} [options] - Broadcast options
 * @param {boolean} [options.includeSelf] - Send to sender as well
 * @param {boolean} [options.addToHistory] - Add to global history
 * @returns {Object} Broadcast result
 */
function broadcastGlobal(params, options = {}) {
  const { characterId, characterName, message } = params;
  const { includeSelf = true, addToHistory: shouldAddToHistory = true } = options;

  // Validate inputs
  if (!characterId || !characterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Character ID and name are required'
    };
  }

  // Validate message
  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your message contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(characterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Create the global chat message (use filtered message if censored)
  const chatMessage = createChatMessage({
    characterId,
    characterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.GLOBAL,
    locationId: null
  });

  // Get sender's client ID
  const senderClientId = includeSelf ? null : movementBroadcastService.getClientIdForCharacter(characterId);

  // Get all connected characters
  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    return {
      success: false,
      result: BROADCAST_RESULT.NO_WEBSOCKET,
      message: 'WebSocket server not available'
    };
  }

  // Get all registered character/client pairs
  // We need to iterate through all connected clients and check their global chat toggle
  let recipientCount = 0;

  // Use the characterToClient map from movementBroadcastService by getting all clients
  // We'll use a method to get all registered characters
  const allLocations = getAllTrackedLocations();
  const sentClients = new Set();

  for (const locationId of allLocations) {
    const clientsAtLocation = movementBroadcastService.getClientsAtLocation(locationId);
    for (const clientId of clientsAtLocation) {
      // Skip if already sent to this client
      if (sentClients.has(clientId)) {
        continue;
      }

      // Skip sender if not including self
      if (clientId === senderClientId) {
        continue;
      }

      // Get the character ID for this client
      const recipientCharId = movementBroadcastService.getCharacterIdForClient(clientId);
      if (!recipientCharId) {
        continue;
      }

      // Check if recipient has global chat enabled
      if (!isGlobalChatEnabled(recipientCharId)) {
        continue;
      }

      // Send the message
      wss.sendToClient(clientId, chatMessage);
      sentClients.add(clientId);
      recipientCount++;
    }
  }

  // Send to self if requested and self has global chat enabled
  if (includeSelf && isGlobalChatEnabled(characterId)) {
    const selfClientId = movementBroadcastService.getClientIdForCharacter(characterId);
    if (selfClientId && !sentClients.has(selfClientId)) {
      wss.sendToClient(selfClientId, chatMessage);
      recipientCount++;
    }
  }

  // Record for rate limiting
  recordMessage(characterId);

  // Add to global history
  if (shouldAddToHistory) {
    globalChatHistory.push(chatMessage);
    while (globalChatHistory.length > MAX_GLOBAL_HISTORY) {
      globalChatHistory.shift();
    }
  }

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount,
    chatMessage
  };
}

/**
 * Get all tracked location IDs
 * Helper function to iterate through all locations
 * @returns {Array<number>} Array of location IDs
 */
function getAllTrackedLocations() {
  // Get stats which tells us how many locations there are
  const stats = movementBroadcastService.getStats();
  if (stats.trackedLocations === 0) {
    return [];
  }

  // We need to access all locations - use a workaround by checking location IDs
  // This is a bit of a hack but works with the current architecture
  const locations = [];

  // Try common location IDs (typical game maps start at 1)
  // This is necessary because movementBroadcastService doesn't expose all location IDs directly
  for (let i = 1; i <= 10000; i++) {
    const clients = movementBroadcastService.getClientsAtLocation(i);
    if (clients.length > 0) {
      locations.push(i);
    }
    // Stop early if we've found all tracked locations
    if (locations.length >= stats.trackedLocations) {
      break;
    }
  }

  return locations;
}

/**
 * Get global chat history
 * @param {Object} [options] - Options
 * @param {number} [options.limit] - Maximum messages to return
 * @param {number} [options.since] - Only messages after this timestamp
 * @returns {Array} Array of global chat messages
 */
function getGlobalHistory(options = {}) {
  let filtered = globalChatHistory;

  if (options.since) {
    filtered = filtered.filter(msg => msg.timestamp > options.since);
  }

  if (options.limit && options.limit > 0) {
    filtered = filtered.slice(-options.limit);
  }

  return [...filtered];
}

/**
 * Clear global chat history
 */
function clearGlobalHistory() {
  globalChatHistory.length = 0;
}

/**
 * Get chat configuration
 * @returns {Object} Current chat configuration
 */
function getChatConfig() {
  return { ...CHAT_CONFIG };
}

/**
 * Update chat configuration
 * @param {Object} updates - Configuration updates
 * @returns {Object} Updated configuration
 */
function updateChatConfig(updates) {
  if (updates.maxMessageLength !== undefined) {
    CHAT_CONFIG.maxMessageLength = Math.max(1, Math.min(2000, updates.maxMessageLength));
  }
  if (updates.minMessageLength !== undefined) {
    CHAT_CONFIG.minMessageLength = Math.max(1, updates.minMessageLength);
  }
  if (updates.shoutReach !== undefined) {
    CHAT_CONFIG.shoutReach = Math.max(1, Math.min(5, updates.shoutReach));
  }
  if (updates.rateLimit) {
    if (updates.rateLimit.messagesPerMinute !== undefined) {
      CHAT_CONFIG.rateLimit.messagesPerMinute = Math.max(1, updates.rateLimit.messagesPerMinute);
    }
    if (updates.rateLimit.burstLimit !== undefined) {
      CHAT_CONFIG.rateLimit.burstLimit = Math.max(1, updates.rateLimit.burstLimit);
    }
    if (updates.rateLimit.burstWindow !== undefined) {
      CHAT_CONFIG.rateLimit.burstWindow = Math.max(1000, updates.rateLimit.burstWindow);
    }
  }

  return getChatConfig();
}

/**
 * Format a chat message for display
 * @param {Object} chatMessage - Chat message object
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted message string
 */
function formatChatMessage(chatMessage, options = {}) {
  const { includeTimestamp = true, includeType = false } = options;

  let formatted = '';

  if (includeTimestamp) {
    const date = new Date(chatMessage.timestamp);
    const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    formatted += `[${timeStr}] `;
  }

  if (includeType && chatMessage.messageType !== CHAT_MESSAGE_TYPES.SAY) {
    formatted += `(${chatMessage.messageType}) `;
  }

  formatted += chatMessage.displayText;

  return formatted;
}

/**
 * Party chat history storage
 * Map of partyId -> array of chat messages
 * @type {Map<string, Array>}
 */
const partyChatHistory = new Map();

/**
 * Maximum messages to keep in party history
 */
const MAX_PARTY_HISTORY = 50;

/**
 * Add a message to party chat history
 * @param {string} partyId - Party ID
 * @param {Object} chatMessage - Chat message object
 */
function addToPartyHistory(partyId, chatMessage) {
  if (!partyId) return;

  if (!partyChatHistory.has(partyId)) {
    partyChatHistory.set(partyId, []);
  }

  const history = partyChatHistory.get(partyId);
  history.push(chatMessage);

  // Trim to max history size
  while (history.length > MAX_PARTY_HISTORY) {
    history.shift();
  }
}

/**
 * Get chat history for a party
 * @param {string} partyId - Party ID
 * @param {Object} [options] - Options
 * @param {number} [options.limit] - Maximum messages to return
 * @param {number} [options.since] - Only messages after this timestamp
 * @returns {Array} Array of chat messages
 */
function getPartyHistory(partyId, options = {}) {
  if (!partyId) return [];

  const history = partyChatHistory.get(partyId) || [];

  let filtered = history;

  if (options.since) {
    filtered = filtered.filter(msg => msg.timestamp > options.since);
  }

  if (options.limit && options.limit > 0) {
    filtered = filtered.slice(-options.limit);
  }

  return [...filtered];
}

/**
 * Clear chat history for a party
 * @param {string} partyId - Party ID (if null, clears all party histories)
 */
function clearPartyHistory(partyId) {
  if (partyId) {
    partyChatHistory.delete(partyId);
  } else {
    partyChatHistory.clear();
  }
}

/**
 * Broadcast a party chat message to all party members
 * @param {Object} params - Message parameters
 * @param {number} params.characterId - Sender character ID
 * @param {string} params.characterName - Sender character name
 * @param {string} params.message - Chat message content
 * @param {string} params.partyId - Party ID
 * @param {Array<number>} params.memberIds - Array of party member character IDs
 * @param {Object} [options] - Broadcast options
 * @param {boolean} [options.includeSelf] - Send to sender as well (default: true)
 * @param {boolean} [options.addToHistory] - Add to party history (default: true)
 * @returns {Object} Broadcast result
 */
function broadcastPartyChat(params, options = {}) {
  const { characterId, characterName, message, partyId, memberIds } = params;
  const { includeSelf = true, addToHistory: shouldAddToHistory = true } = options;

  // Validate inputs
  if (!characterId || !characterName) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_CHARACTER,
      message: 'Character ID and name are required'
    };
  }

  if (!partyId) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_LOCATION,
      message: 'Party ID is required'
    };
  }

  if (!memberIds || !Array.isArray(memberIds) || memberIds.length === 0) {
    return {
      success: false,
      result: BROADCAST_RESULT.NO_RECIPIENTS,
      message: 'No party members to send to'
    };
  }

  // Validate message
  const validation = validateMessage(message);
  if (!validation.valid) {
    return {
      success: false,
      result: BROADCAST_RESULT.INVALID_MESSAGE,
      message: validation.reason
    };
  }

  // Filter profanity
  const profanityResult = filterProfanity(validation.message);
  if (!profanityResult.passed) {
    return {
      success: false,
      result: BROADCAST_RESULT.PROFANITY_BLOCKED,
      message: 'Your message contains inappropriate language',
      matches: profanityResult.matches
    };
  }

  // Check rate limit
  const rateCheck = checkRateLimit(characterId);
  if (!rateCheck.allowed) {
    return {
      success: false,
      result: BROADCAST_RESULT.FILTERED,
      message: rateCheck.reason,
      remainingMs: rateCheck.remainingMs
    };
  }

  // Create the party chat message (use filtered message if censored)
  const chatMessage = createChatMessage({
    characterId,
    characterName,
    message: profanityResult.message,
    messageType: CHAT_MESSAGE_TYPES.PARTY,
    locationId: null
  });

  // Add partyId to the message for context
  chatMessage.partyId = partyId;

  // Get sender's client ID
  const senderClientId = includeSelf ? null : movementBroadcastService.getClientIdForCharacter(characterId);

  // Get WebSocket server
  const wss = movementBroadcastService.getWebSocketServer();
  if (!wss) {
    return {
      success: false,
      result: BROADCAST_RESULT.NO_WEBSOCKET,
      message: 'WebSocket server not available'
    };
  }

  let recipientCount = 0;
  const sentClients = new Set();

  // Send to each party member
  for (const memberId of memberIds) {
    // Skip sender if not including self
    if (!includeSelf && memberId === characterId) {
      continue;
    }

    const clientId = movementBroadcastService.getClientIdForCharacter(memberId);
    if (clientId && !sentClients.has(clientId)) {
      wss.sendToClient(clientId, chatMessage);
      sentClients.add(clientId);
      recipientCount++;
    }
  }

  // Record for rate limiting
  recordMessage(characterId);

  // Add to party history
  if (shouldAddToHistory) {
    addToPartyHistory(partyId, chatMessage);
  }

  return {
    success: true,
    result: BROADCAST_RESULT.SUCCESS,
    recipientCount,
    chatMessage,
    partyId
  };
}

/**
 * Get statistics about chat broadcasting
 * @returns {Object} Chat statistics
 */
function getStats() {
  let totalHistoryMessages = 0;
  for (const [, history] of locationChatHistory) {
    totalHistoryMessages += history.length;
  }

  return {
    locationsWithHistory: locationChatHistory.size,
    totalHistoryMessages,
    charactersRateLimited: rateLimiter.size,
    cachedAdjacentRooms: adjacentRoomsCache.size
  };
}

/**
 * Reset all chat service state (useful for testing)
 */
function reset() {
  rateLimiter.clear();
  locationChatHistory.clear();
  adjacentRoomsCache.clear();
  globalChatToggle.clear();
  globalChatHistory.length = 0;
  partyChatHistory.clear();
  locationService = null;
  // Reset profanity filter config to defaults
  CHAT_CONFIG.profanityFilter.enabled = true;
  CHAT_CONFIG.profanityFilter.mode = 'censor';
  CHAT_CONFIG.profanityFilter.replacement = '*';
}

module.exports = {
  // Constants
  CHAT_MESSAGE_TYPES,
  BROADCAST_RESULT,

  // Configuration
  getChatConfig,
  updateChatConfig,
  setLocationService,
  getLocationService,

  // Message creation
  createChatMessage,
  validateMessage,
  formatChatMessage,

  // Profanity filtering
  filterProfanity,
  isProfanityFilterEnabled,
  setProfanityFilterEnabled,
  getProfanityFilterMode,
  setProfanityFilterMode,
  getProfanityFilterReplacement,
  setProfanityFilterReplacement,

  // Broadcasting
  broadcastToRoom,
  broadcastShout,
  broadcastEmote,
  broadcastSystemMessage,
  sendWhisper,
  broadcastGlobal,
  broadcastPartyChat,

  // History management
  addToHistory,
  getLocationHistory,
  clearLocationHistory,
  getGlobalHistory,
  clearGlobalHistory,
  addToPartyHistory,
  getPartyHistory,
  clearPartyHistory,

  // Adjacent rooms
  getAdjacentLocations,
  clearAdjacentCache,

  // Rate limiting
  checkRateLimit,
  recordMessage,
  getRateLimitStatus,
  clearRateLimit,

  // Global chat toggle
  setGlobalChatEnabled,
  isGlobalChatEnabled,
  toggleGlobalChat,

  // Utilities
  getStats,
  reset
};
