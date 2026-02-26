/**
 * Admin Announce Service
 * Records and manages server-wide announcements made by admins.
 *
 * Announce channels:
 *   - 'global'  : Sent to all connected players (default)
 *   - 'zone'    : Sent to players in a specific map/zone
 *   - 'system'  : High-priority system notification
 *
 * Priority levels:
 *   - 'normal'  : Standard announcement (default)
 *   - 'urgent'  : Highlighted/urgent message
 *
 * This service maintains an in-memory announcement log for auditing.
 * Actual broadcast to connected players is handled by the route handler / WS layer.
 */

const EventEmitter = require('events');

const ANNOUNCE_CHANNELS = {
  GLOBAL: 'global',
  ZONE: 'zone',
  SYSTEM: 'system'
};

const ANNOUNCE_PRIORITIES = {
  NORMAL: 'normal',
  URGENT: 'urgent'
};

const ANNOUNCE_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  MISSING_MESSAGE: 'message_required',
  INVALID_MESSAGE: 'invalid_message',
  MESSAGE_TOO_LONG: 'message_too_long',
  INVALID_CHANNEL: 'invalid_channel',
  INVALID_PRIORITY: 'invalid_priority',
  MISSING_ZONE: 'zone_id_required_for_zone_channel'
};

const EVENTS = {
  ANNOUNCEMENT_RECORDED: 'ANNOUNCEMENT_RECORDED'
};

const MAX_MESSAGE_LENGTH = 1000;

/** @type {Array<Object>} Announcement log entries, oldest-first */
const announceLog = [];
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  announceLog.length = 0;
  nextId = 1;
}

/**
 * Record an admin-initiated server announcement.
 *
 * @param {string|number} actorAdminId - Admin user ID making the announcement
 * @param {Object} data
 * @param {string}  data.message      - Announcement text (required, 1-1000 chars)
 * @param {string}  [data.channel]    - 'global' | 'zone' | 'system' (default: 'global')
 * @param {string}  [data.priority]   - 'normal' | 'urgent' (default: 'normal')
 * @param {number}  [data.zoneId]     - Required when channel === 'zone'
 * @param {string}  [data.zoneTitle]  - Human-readable zone name (for display)
 * @param {string}  [data.reason]     - Optional admin note / reason
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function recordAnnouncement(actorAdminId, data) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: ANNOUNCE_ERRORS.MISSING_ACTOR };
  }

  if (!data || data.message === undefined || data.message === null) {
    return { success: false, error: ANNOUNCE_ERRORS.MISSING_MESSAGE };
  }

  if (typeof data.message !== 'string' || data.message.trim().length === 0) {
    return { success: false, error: ANNOUNCE_ERRORS.INVALID_MESSAGE };
  }

  if (data.message.length > MAX_MESSAGE_LENGTH) {
    return { success: false, error: ANNOUNCE_ERRORS.MESSAGE_TOO_LONG };
  }

  const channel = data.channel !== undefined ? data.channel : ANNOUNCE_CHANNELS.GLOBAL;
  const validChannels = Object.values(ANNOUNCE_CHANNELS);
  if (!validChannels.includes(channel)) {
    return { success: false, error: ANNOUNCE_ERRORS.INVALID_CHANNEL };
  }

  const priority = data.priority !== undefined ? data.priority : ANNOUNCE_PRIORITIES.NORMAL;
  const validPriorities = Object.values(ANNOUNCE_PRIORITIES);
  if (!validPriorities.includes(priority)) {
    return { success: false, error: ANNOUNCE_ERRORS.INVALID_PRIORITY };
  }

  // Zone channel requires a zoneId
  if (channel === ANNOUNCE_CHANNELS.ZONE) {
    if (data.zoneId === undefined || data.zoneId === null) {
      return { success: false, error: ANNOUNCE_ERRORS.MISSING_ZONE };
    }
  }

  const record = {
    id: nextId++,
    actorAdminId,
    message: data.message.trim(),
    channel,
    priority,
    zoneId: (channel === ANNOUNCE_CHANNELS.ZONE && data.zoneId !== undefined) ? data.zoneId : null,
    zoneTitle: data.zoneTitle || null,
    reason: data.reason || null,
    announcedAt: new Date().toISOString()
  };

  announceLog.push(record);
  emitter.emit(EVENTS.ANNOUNCEMENT_RECORDED, { record });

  return { success: true, record };
}

/**
 * Get announcement log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string|number} [options.adminId]   - Filter by admin
 * @param {string}        [options.channel]   - Filter by channel
 * @param {string}        [options.priority]  - Filter by priority
 * @param {number}        [options.zoneId]    - Filter by zone
 * @param {number}        [options.limit=50]  - Max entries to return
 * @param {number}        [options.offset=0]  - Entries to skip
 * @returns {Array<Object>} Filtered entries (newest first)
 */
function getAnnouncementLog({ adminId, channel, priority, zoneId, limit = 50, offset = 0 } = {}) {
  let entries = [...announceLog].reverse();

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (channel !== undefined) {
    entries = entries.filter(e => e.channel === channel);
  }
  if (priority !== undefined) {
    entries = entries.filter(e => e.priority === priority);
  }
  if (zoneId !== undefined) {
    entries = entries.filter(e => e.zoneId === zoneId);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count announcement log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string|number} [options.adminId]
 * @param {string}        [options.channel]
 * @param {string}        [options.priority]
 * @param {number}        [options.zoneId]
 * @returns {number}
 */
function countAnnouncements({ adminId, channel, priority, zoneId } = {}) {
  return getAnnouncementLog({ adminId, channel, priority, zoneId, limit: Infinity }).length;
}

/**
 * Get a single announcement record by ID.
 *
 * @param {number} id
 * @returns {Object|null}
 */
function getAnnouncementById(id) {
  return announceLog.find(e => e.id === id) || null;
}

/**
 * Get the most recent announcement from a given admin.
 *
 * @param {string|number} adminId
 * @returns {Object|null}
 */
function getLastAnnouncement(adminId) {
  if (adminId === undefined || adminId === null) return null;
  for (let i = announceLog.length - 1; i >= 0; i--) {
    if (String(announceLog[i].actorAdminId) === String(adminId)) {
      return announceLog[i];
    }
  }
  return null;
}

module.exports = {
  ANNOUNCE_CHANNELS,
  ANNOUNCE_PRIORITIES,
  ANNOUNCE_ERRORS,
  EVENTS,
  MAX_MESSAGE_LENGTH,

  reset,
  recordAnnouncement,
  getAnnouncementLog,
  countAnnouncements,
  getAnnouncementById,
  getLastAnnouncement,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
