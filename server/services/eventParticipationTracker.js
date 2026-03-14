/**
 * Event Participation Tracker
 * Tracks which characters have participated in world events.
 * Pure in-memory service — use alongside worldEventService.
 *
 * Participation record shape:
 *   { characterId, eventId, joinedAt, lastActionAt, actionCount, actions: { [actionType]: count } }
 */

/**
 * eventId -> Map<characterId, participationRecord>
 * @type {Map<string, Map<string, Object>>}
 */
let participation = new Map();

// ==========================================
// Helpers
// ==========================================

function _getEventMap(eventId) {
  if (!participation.has(eventId)) {
    participation.set(eventId, new Map());
  }
  return participation.get(eventId);
}

// ==========================================
// Core API
// ==========================================

/**
 * Register a character as a participant in an event.
 * If the character has already joined, returns the existing record (idempotent).
 *
 * @param {string} eventId
 * @param {string|number} characterId
 * @returns {{ success: boolean, error?: string, participation?: Object, alreadyJoined?: boolean }}
 */
function joinEvent(eventId, characterId) {
  if (!eventId || !characterId) {
    return { success: false, error: 'eventId and characterId are required' };
  }

  const charId = String(characterId);
  const eventMap = _getEventMap(String(eventId));

  if (eventMap.has(charId)) {
    return { success: true, participation: eventMap.get(charId), alreadyJoined: true };
  }

  const record = {
    eventId: String(eventId),
    characterId: charId,
    joinedAt: Date.now(),
    lastActionAt: null,
    actionCount: 0,
    actions: {}
  };

  eventMap.set(charId, record);
  return { success: true, participation: record, alreadyJoined: false };
}

/**
 * Record an action taken by a character during an event.
 * Automatically joins the event if not already a participant.
 *
 * @param {string} eventId
 * @param {string|number} characterId
 * @param {string} [actionType='generic'] - e.g. 'kill', 'craft', 'collect'
 * @returns {{ success: boolean, error?: string, participation?: Object }}
 */
function recordAction(eventId, characterId, actionType = 'generic') {
  if (!eventId || !characterId) {
    return { success: false, error: 'eventId and characterId are required' };
  }

  const charId = String(characterId);
  const evId = String(eventId);

  // Auto-join if not already participating
  const eventMap = _getEventMap(evId);
  if (!eventMap.has(charId)) {
    joinEvent(evId, charId);
  }

  const record = eventMap.get(charId);
  record.actionCount++;
  record.lastActionAt = Date.now();
  record.actions[actionType] = (record.actions[actionType] || 0) + 1;

  return { success: true, participation: record };
}

// ==========================================
// Queries
// ==========================================

/**
 * Get all participation records for an event.
 * @param {string} eventId
 * @returns {Object[]}
 */
function getParticipants(eventId) {
  const eventMap = participation.get(String(eventId));
  if (!eventMap) return [];
  return Array.from(eventMap.values());
}

/**
 * Get a specific character's participation record for an event.
 * @param {string} eventId
 * @param {string|number} characterId
 * @returns {Object|null}
 */
function getParticipation(eventId, characterId) {
  const eventMap = participation.get(String(eventId));
  if (!eventMap) return null;
  return eventMap.get(String(characterId)) || null;
}

/**
 * Check if a character participated in an event.
 * @param {string} eventId
 * @param {string|number} characterId
 * @returns {boolean}
 */
function isParticipant(eventId, characterId) {
  return getParticipation(eventId, characterId) !== null;
}

/**
 * Get the number of participants in an event.
 * @param {string} eventId
 * @returns {number}
 */
function getParticipantCount(eventId) {
  const eventMap = participation.get(String(eventId));
  return eventMap ? eventMap.size : 0;
}

/**
 * Get all event IDs a character has participated in.
 * @param {string|number} characterId
 * @returns {string[]}
 */
function getCharacterEvents(characterId) {
  const charId = String(characterId);
  const eventIds = [];
  for (const [eventId, eventMap] of participation.entries()) {
    if (eventMap.has(charId)) {
      eventIds.push(eventId);
    }
  }
  return eventIds;
}

// ==========================================
// Management
// ==========================================

/**
 * Clear participation data for a specific event.
 * Useful after rewards are distributed.
 * @param {string} eventId
 * @returns {number} Number of records cleared
 */
function clearEvent(eventId) {
  const evId = String(eventId);
  const eventMap = participation.get(evId);
  const count = eventMap ? eventMap.size : 0;
  participation.delete(evId);
  return count;
}

/**
 * Get overall participation statistics.
 * @returns {{ totalEvents: number, totalParticipations: number }}
 */
function getStats() {
  let totalParticipations = 0;
  for (const eventMap of participation.values()) {
    totalParticipations += eventMap.size;
  }
  return {
    totalEvents: participation.size,
    totalParticipations
  };
}

/**
 * Reset all participation data. For testing.
 */
function reset() {
  participation.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  joinEvent,
  recordAction,
  getParticipants,
  getParticipation,
  isParticipant,
  getParticipantCount,
  getCharacterEvents,
  clearEvent,
  getStats,
  reset
};
