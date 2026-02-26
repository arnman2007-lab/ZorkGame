/**
 * Admin Restart Service
 * Manages server restart scheduling with countdown warnings.
 *
 * Workflow:
 *   1. Admin calls scheduleRestart() with a delay in seconds
 *   2. Service records the restart schedule and emits RESTART_SCHEDULED
 *   3. getWarningMessages() returns the set of warning broadcast texts to send
 *      at standard intervals (the WS/route layer handles actual broadcasting)
 *   4. Admin may call cancelRestart() before the deadline
 *   5. On actual shutdown the GracefulShutdownHandler handles saving state
 *
 * Warning intervals (broadcast these many seconds before restart):
 *   300, 120, 60, 30, 10, 5
 *
 * All restart actions are appended to an in-memory log for auditing.
 */

const EventEmitter = require('events');

const RESTART_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  ALREADY_SCHEDULED: 'restart_already_scheduled',
  INVALID_DELAY: 'invalid_delay',
  DELAY_TOO_SHORT: 'delay_too_short',
  NO_RESTART_SCHEDULED: 'no_restart_scheduled',
  REASON_TOO_LONG: 'reason_too_long'
};

const EVENTS = {
  RESTART_SCHEDULED: 'RESTART_SCHEDULED',
  RESTART_CANCELED: 'RESTART_CANCELED',
  WARNING_BROADCAST: 'WARNING_BROADCAST'
};

// Warning broadcast intervals in seconds before restart
const WARNING_INTERVALS = [300, 120, 60, 30, 10, 5];

const MIN_DELAY_SECONDS = 5;
const MAX_REASON_LENGTH = 500;

/** @type {Object|null} Current pending restart schedule */
let pendingRestart = null;

/** @type {Array<Object>} Restart action log (oldest first) */
const restartLog = [];
let nextLogId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  pendingRestart = null;
  restartLog.length = 0;
  nextLogId = 1;
}

/**
 * Schedule a server restart with warning broadcast plan.
 *
 * @param {string|number} actorAdminId - Admin initiating the restart
 * @param {Object} data
 * @param {number} data.delaySeconds  - Seconds until restart (min 5)
 * @param {string} [data.reason]      - Optional reason for restart
 * @returns {{ success: boolean, schedule?: Object, error?: string }}
 */
function scheduleRestart(actorAdminId, data) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: RESTART_ERRORS.MISSING_ACTOR };
  }

  if (pendingRestart !== null) {
    return { success: false, error: RESTART_ERRORS.ALREADY_SCHEDULED };
  }

  if (!data || data.delaySeconds === undefined || data.delaySeconds === null) {
    return { success: false, error: RESTART_ERRORS.INVALID_DELAY };
  }

  if (typeof data.delaySeconds !== 'number' || !Number.isFinite(data.delaySeconds) || data.delaySeconds !== Math.floor(data.delaySeconds)) {
    return { success: false, error: RESTART_ERRORS.INVALID_DELAY };
  }

  if (data.delaySeconds < MIN_DELAY_SECONDS) {
    return { success: false, error: RESTART_ERRORS.DELAY_TOO_SHORT };
  }

  if (data.reason && data.reason.length > MAX_REASON_LENGTH) {
    return { success: false, error: RESTART_ERRORS.REASON_TOO_LONG };
  }

  const scheduledAt = new Date().toISOString();
  const restartAt = new Date(Date.now() + data.delaySeconds * 1000).toISOString();

  // Compute which standard warning intervals apply given the delay
  const applicableWarnings = WARNING_INTERVALS.filter(interval => interval < data.delaySeconds);

  const schedule = {
    id: nextLogId++,
    actorAdminId,
    delaySeconds: data.delaySeconds,
    reason: data.reason || null,
    scheduledAt,
    restartAt,
    warningIntervals: applicableWarnings,
    status: 'scheduled'
  };

  pendingRestart = schedule;

  const logEntry = {
    id: schedule.id,
    action: 'schedule',
    actorAdminId,
    delaySeconds: data.delaySeconds,
    reason: data.reason || null,
    timestamp: scheduledAt,
    restartAt
  };

  restartLog.push(logEntry);
  emitter.emit(EVENTS.RESTART_SCHEDULED, { schedule });

  return { success: true, schedule };
}

/**
 * Cancel a pending server restart.
 *
 * @param {string|number} actorAdminId - Admin canceling the restart
 * @param {Object} [data]
 * @param {string} [data.reason]       - Optional reason for cancellation
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function cancelRestart(actorAdminId, data = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: RESTART_ERRORS.MISSING_ACTOR };
  }

  if (pendingRestart === null) {
    return { success: false, error: RESTART_ERRORS.NO_RESTART_SCHEDULED };
  }

  const canceledAt = new Date().toISOString();

  const record = {
    id: nextLogId++,
    action: 'cancel',
    actorAdminId,
    reason: data.reason || null,
    timestamp: canceledAt,
    canceledScheduleId: pendingRestart.id
  };

  restartLog.push(record);
  emitter.emit(EVENTS.RESTART_CANCELED, { record, previousSchedule: pendingRestart });

  pendingRestart = null;

  return { success: true, record };
}

/**
 * Check if a restart is currently scheduled.
 *
 * @returns {boolean}
 */
function isRestartScheduled() {
  return pendingRestart !== null;
}

/**
 * Get the current pending restart schedule, or null if none.
 *
 * @returns {Object|null}
 */
function getRestartInfo() {
  return pendingRestart;
}

/**
 * Generate warning broadcast messages for a given delay.
 * Returns an array of { secondsBefore, message } objects for each
 * applicable warning interval.
 *
 * @param {number} delaySeconds
 * @param {string} [reason]
 * @returns {Array<{ secondsBefore: number, message: string }>}
 */
function getWarningMessages(delaySeconds, reason) {
  const applicable = WARNING_INTERVALS.filter(interval => interval < delaySeconds);
  return applicable.map(secondsBefore => {
    const label = formatTime(secondsBefore);
    const reasonSuffix = reason ? ` Reason: ${reason}` : '';
    return {
      secondsBefore,
      message: `[SYSTEM] Server restarting in ${label}.${reasonSuffix} Please find a safe location.`
    };
  });
}

/**
 * Format seconds into a human-readable time string.
 *
 * @param {number} seconds
 * @returns {string}
 */
function formatTime(seconds) {
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60);
    return `${mins} minute${mins !== 1 ? 's' : ''}`;
  }
  return `${seconds} second${seconds !== 1 ? 's' : ''}`;
}

/**
 * Get restart log entries with optional filtering.
 *
 * @param {Object} [options]
 * @param {string|number} [options.adminId]  - Filter by admin
 * @param {string}        [options.action]   - 'schedule' | 'cancel'
 * @param {number}        [options.limit=50]
 * @param {number}        [options.offset=0]
 * @returns {Array<Object>} Newest first
 */
function getRestartLog({ adminId, action, limit = 50, offset = 0 } = {}) {
  let entries = [...restartLog].reverse();

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (action !== undefined) {
    entries = entries.filter(e => e.action === action);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count restart log entries with optional filtering.
 *
 * @param {Object} [options]
 * @returns {number}
 */
function countRestartLog({ adminId, action } = {}) {
  return getRestartLog({ adminId, action, limit: Infinity }).length;
}

module.exports = {
  RESTART_ERRORS,
  EVENTS,
  WARNING_INTERVALS,
  MIN_DELAY_SECONDS,
  MAX_REASON_LENGTH,

  reset,
  scheduleRestart,
  cancelRestart,
  isRestartScheduled,
  getRestartInfo,
  getWarningMessages,
  formatTime,
  getRestartLog,
  countRestartLog,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
