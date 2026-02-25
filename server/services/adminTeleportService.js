/**
 * Admin Teleport Service
 * Records and manages admin-initiated teleport operations.
 *
 * The actual character position update (DB) is performed by the route handler
 * via playerPositionService.teleportToLocation(). This service maintains
 * an in-memory teleport log for auditing and history queries.
 */

const EventEmitter = require('events');

const TELEPORT_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  MISSING_CHARACTER: 'character_id_required',
  MISSING_LOCATION: 'location_id_required',
  INVALID_CHARACTER: 'invalid_character_id',
  INVALID_LOCATION: 'invalid_location_id',
  NOT_FOUND: 'teleport_not_found'
};

const EVENTS = {
  TELEPORT_RECORDED: 'TELEPORT_RECORDED'
};

/** @type {Array<Object>} Teleport log entries, newest-last */
const teleportLog = [];
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  teleportLog.length = 0;
  nextId = 1;
}

/**
 * Record an admin-initiated teleport in the log.
 *
 * @param {string|number} actorAdminId  - Admin user ID performing the teleport
 * @param {Object} data
 * @param {number}  data.characterId         - Character being teleported
 * @param {number}  data.locationId          - Destination location ID
 * @param {string}  [data.characterName]     - Character name (for display)
 * @param {string}  [data.locationTitle]     - Location title (for display)
 * @param {number}  [data.fromLocationId]    - Origin location ID
 * @param {string}  [data.fromLocationTitle] - Origin location title
 * @param {string}  [data.reason]            - Optional reason for teleport
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function recordTeleport(actorAdminId, data) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: TELEPORT_ERRORS.MISSING_ACTOR };
  }

  if (!data || (data.characterId === undefined || data.characterId === null)) {
    return { success: false, error: TELEPORT_ERRORS.MISSING_CHARACTER };
  }

  if (data.locationId === undefined || data.locationId === null) {
    return { success: false, error: TELEPORT_ERRORS.MISSING_LOCATION };
  }

  if (typeof data.characterId !== 'number' || !Number.isInteger(data.characterId) || data.characterId < 1) {
    return { success: false, error: TELEPORT_ERRORS.INVALID_CHARACTER };
  }

  if (typeof data.locationId !== 'number' || !Number.isInteger(data.locationId) || data.locationId < 1) {
    return { success: false, error: TELEPORT_ERRORS.INVALID_LOCATION };
  }

  const record = {
    id: nextId++,
    actorAdminId,
    characterId: data.characterId,
    characterName: data.characterName || null,
    locationId: data.locationId,
    locationTitle: data.locationTitle || null,
    fromLocationId: data.fromLocationId || null,
    fromLocationTitle: data.fromLocationTitle || null,
    reason: data.reason || null,
    teleportedAt: new Date().toISOString()
  };

  teleportLog.push(record);

  emitter.emit(EVENTS.TELEPORT_RECORDED, { record });

  return { success: true, record };
}

/**
 * Get teleport log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {number}        [options.characterId]  - Filter by character
 * @param {string|number} [options.adminId]      - Filter by admin
 * @param {number}        [options.limit=50]     - Max entries to return
 * @param {number}        [options.offset=0]     - Entries to skip
 * @returns {Array<Object>} Filtered log entries (newest first)
 */
function getTeleportLog({ characterId, adminId, limit = 50, offset = 0 } = {}) {
  let entries = [...teleportLog].reverse(); // newest first

  if (characterId !== undefined) {
    entries = entries.filter(e => e.characterId === characterId);
  }

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count teleport log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {number}        [options.characterId]
 * @param {string|number} [options.adminId]
 * @returns {number}
 */
function countTeleports({ characterId, adminId } = {}) {
  let entries = teleportLog;

  if (characterId !== undefined) {
    entries = entries.filter(e => e.characterId === characterId);
  }

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }

  return entries.length;
}

/**
 * Get the most recent teleport record for a character.
 *
 * @param {number} characterId
 * @returns {Object|null}
 */
function getLastTeleport(characterId) {
  if (typeof characterId !== 'number') return null;

  for (let i = teleportLog.length - 1; i >= 0; i--) {
    if (teleportLog[i].characterId === characterId) {
      return teleportLog[i];
    }
  }
  return null;
}

/**
 * Get a single teleport record by ID.
 *
 * @param {number} id
 * @returns {Object|null}
 */
function getTeleportById(id) {
  return teleportLog.find(e => e.id === id) || null;
}

module.exports = {
  TELEPORT_ERRORS,
  EVENTS,

  reset,
  recordTeleport,
  getTeleportLog,
  countTeleports,
  getLastTeleport,
  getTeleportById,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
