/**
 * Admin Maintenance Service
 * Manages server maintenance mode toggle.
 *
 * Workflow:
 *   1. Admin calls enableMaintenance() with an optional message
 *   2. Service records the enabled state and emits MAINTENANCE_ENABLED
 *   3. Admin calls disableMaintenance() to bring the server back online
 *   4. All changes are appended to an in-memory log for auditing.
 *
 * While in maintenance mode the route/middleware layer is responsible
 * for rejecting regular player connections; this service only tracks state.
 */

const EventEmitter = require('events');

const MAINTENANCE_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  ALREADY_ENABLED: 'maintenance_already_enabled',
  NOT_ENABLED: 'maintenance_not_enabled',
  MESSAGE_TOO_LONG: 'message_too_long',
  REASON_TOO_LONG: 'reason_too_long'
};

const EVENTS = {
  MAINTENANCE_ENABLED: 'MAINTENANCE_ENABLED',
  MAINTENANCE_DISABLED: 'MAINTENANCE_DISABLED'
};

const MAX_MESSAGE_LENGTH = 500;
const MAX_REASON_LENGTH = 500;

/** @type {{ enabled: boolean, message: string|null, enabledAt: string|null, enabledBy: string|null }} */
let state = {
  enabled: false,
  message: null,
  enabledAt: null,
  enabledBy: null
};

/** @type {Array<Object>} Audit log (oldest first) */
const auditLog = [];
let nextLogId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  state = { enabled: false, message: null, enabledAt: null, enabledBy: null };
  auditLog.length = 0;
  nextLogId = 1;
}

/**
 * Enable maintenance mode.
 *
 * @param {string|number} actorAdminId
 * @param {Object} [data]
 * @param {string} [data.message] - Optional message shown to players
 * @returns {{ success: boolean, status?: Object, error?: string }}
 */
function enableMaintenance(actorAdminId, data = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: MAINTENANCE_ERRORS.MISSING_ACTOR };
  }

  if (state.enabled) {
    return { success: false, error: MAINTENANCE_ERRORS.ALREADY_ENABLED };
  }

  if (data.message && data.message.length > MAX_MESSAGE_LENGTH) {
    return { success: false, error: MAINTENANCE_ERRORS.MESSAGE_TOO_LONG };
  }

  const enabledAt = new Date().toISOString();

  state = {
    enabled: true,
    message: data.message || null,
    enabledAt,
    enabledBy: String(actorAdminId)
  };

  const entry = {
    id: nextLogId++,
    action: 'enable',
    actorAdminId: String(actorAdminId),
    message: data.message || null,
    timestamp: enabledAt
  };

  auditLog.push(entry);
  emitter.emit(EVENTS.MAINTENANCE_ENABLED, { status: getStatus(), entry });

  return { success: true, status: getStatus() };
}

/**
 * Disable maintenance mode.
 *
 * @param {string|number} actorAdminId
 * @param {Object} [data]
 * @param {string} [data.reason] - Optional reason for disabling
 * @returns {{ success: boolean, status?: Object, error?: string }}
 */
function disableMaintenance(actorAdminId, data = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: MAINTENANCE_ERRORS.MISSING_ACTOR };
  }

  if (!state.enabled) {
    return { success: false, error: MAINTENANCE_ERRORS.NOT_ENABLED };
  }

  if (data.reason && data.reason.length > MAX_REASON_LENGTH) {
    return { success: false, error: MAINTENANCE_ERRORS.REASON_TOO_LONG };
  }

  const disabledAt = new Date().toISOString();

  const entry = {
    id: nextLogId++,
    action: 'disable',
    actorAdminId: String(actorAdminId),
    reason: data.reason || null,
    timestamp: disabledAt
  };

  state = { enabled: false, message: null, enabledAt: null, enabledBy: null };

  auditLog.push(entry);
  emitter.emit(EVENTS.MAINTENANCE_DISABLED, { status: getStatus(), entry });

  return { success: true, status: getStatus() };
}

/**
 * Get current maintenance mode status.
 * @returns {{ enabled: boolean, message: string|null, enabledAt: string|null, enabledBy: string|null }}
 */
function getStatus() {
  return { ...state };
}

/**
 * Check if maintenance mode is currently enabled.
 * @returns {boolean}
 */
function isInMaintenance() {
  return state.enabled;
}

/**
 * Get audit log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string|number} [options.adminId]  - Filter by admin
 * @param {string}        [options.action]   - 'enable' | 'disable'
 * @param {number}        [options.limit=50]
 * @param {number}        [options.offset=0]
 * @returns {Array<Object>} Newest first
 */
function getLog({ adminId, action, limit = 50, offset = 0 } = {}) {
  let entries = [...auditLog].reverse();

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (action !== undefined) {
    entries = entries.filter(e => e.action === action);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count audit log entries with optional filtering.
 * @param {Object} [options]
 * @returns {number}
 */
function countLog({ adminId, action } = {}) {
  return getLog({ adminId, action, limit: Infinity }).length;
}

module.exports = {
  MAINTENANCE_ERRORS,
  EVENTS,
  MAX_MESSAGE_LENGTH,
  MAX_REASON_LENGTH,

  reset,
  enableMaintenance,
  disableMaintenance,
  getStatus,
  isInMaintenance,
  getLog,
  countLog,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
