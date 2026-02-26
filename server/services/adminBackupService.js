/**
 * Admin Backup Service
 * Manages database backup requests and tracks backup history.
 *
 * Since this service layer does not connect to a real database,
 * it records backup requests and tracks state transitions.
 * The actual backup execution (e.g. mysqldump) is handled by the transport layer.
 *
 * Workflow:
 *   1. Admin calls requestBackup() with optional label/destination
 *   2. Service records the request, sets state to 'pending', emits BACKUP_REQUESTED
 *   3. Transport layer starts execution and calls markInProgress()
 *   4. Transport layer calls completeBackup() on success or failBackup() on error
 *   5. getBackupLog() returns full history for auditing
 *
 * Backup states: pending | in_progress | completed | failed | canceled
 */

const EventEmitter = require('events');

const BACKUP_STATES = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELED: 'canceled'
};

const BACKUP_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  ALREADY_IN_PROGRESS: 'backup_already_in_progress',
  NO_ACTIVE_BACKUP: 'no_active_backup',
  BACKUP_NOT_FOUND: 'backup_not_found',
  LABEL_TOO_LONG: 'label_too_long',
  INVALID_STATE: 'invalid_state_transition'
};

const EVENTS = {
  BACKUP_REQUESTED: 'BACKUP_REQUESTED',
  BACKUP_STARTED: 'BACKUP_STARTED',
  BACKUP_COMPLETED: 'BACKUP_COMPLETED',
  BACKUP_FAILED: 'BACKUP_FAILED',
  BACKUP_CANCELED: 'BACKUP_CANCELED'
};

const MAX_LABEL_LENGTH = 200;

/** @type {Object|null} Currently active backup (pending or in_progress) */
let activeBackup = null;

/** @type {Array<Object>} Full backup history log (oldest first) */
const backupLog = [];
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state. Used in tests.
 */
function reset() {
  activeBackup = null;
  backupLog.length = 0;
  nextId = 1;
}

/**
 * Request a new database backup.
 *
 * @param {string|number} actorAdminId - Admin requesting the backup
 * @param {Object} [data]
 * @param {string} [data.label]       - Optional label/description for the backup
 * @param {string} [data.destination] - Optional destination path or identifier
 * @returns {{ success: boolean, backup?: Object, error?: string }}
 */
function requestBackup(actorAdminId, data = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: BACKUP_ERRORS.MISSING_ACTOR };
  }

  if (activeBackup !== null) {
    return { success: false, error: BACKUP_ERRORS.ALREADY_IN_PROGRESS };
  }

  if (data.label && data.label.length > MAX_LABEL_LENGTH) {
    return { success: false, error: BACKUP_ERRORS.LABEL_TOO_LONG };
  }

  const requestedAt = new Date().toISOString();

  const backup = {
    id: nextId++,
    actorAdminId: String(actorAdminId),
    label: data.label || null,
    destination: data.destination || null,
    state: BACKUP_STATES.PENDING,
    requestedAt,
    startedAt: null,
    completedAt: null,
    failedAt: null,
    canceledAt: null,
    error: null,
    filePath: null
  };

  activeBackup = backup;
  backupLog.push(backup);

  emitter.emit(EVENTS.BACKUP_REQUESTED, { backup });

  return { success: true, backup };
}

/**
 * Mark the active backup as in-progress (transport layer calls this when execution begins).
 *
 * @param {number} backupId
 * @returns {{ success: boolean, backup?: Object, error?: string }}
 */
function markInProgress(backupId) {
  if (!activeBackup || activeBackup.id !== backupId) {
    return { success: false, error: BACKUP_ERRORS.NO_ACTIVE_BACKUP };
  }

  if (activeBackup.state !== BACKUP_STATES.PENDING) {
    return { success: false, error: BACKUP_ERRORS.INVALID_STATE };
  }

  activeBackup.state = BACKUP_STATES.IN_PROGRESS;
  activeBackup.startedAt = new Date().toISOString();

  emitter.emit(EVENTS.BACKUP_STARTED, { backup: activeBackup });

  return { success: true, backup: activeBackup };
}

/**
 * Mark the active backup as completed.
 *
 * @param {number} backupId
 * @param {Object} [data]
 * @param {string} [data.filePath] - Path/identifier of the completed backup file
 * @returns {{ success: boolean, backup?: Object, error?: string }}
 */
function completeBackup(backupId, data = {}) {
  if (!activeBackup || activeBackup.id !== backupId) {
    return { success: false, error: BACKUP_ERRORS.NO_ACTIVE_BACKUP };
  }

  if (activeBackup.state !== BACKUP_STATES.IN_PROGRESS && activeBackup.state !== BACKUP_STATES.PENDING) {
    return { success: false, error: BACKUP_ERRORS.INVALID_STATE };
  }

  activeBackup.state = BACKUP_STATES.COMPLETED;
  activeBackup.completedAt = new Date().toISOString();
  activeBackup.filePath = data.filePath || null;

  const completed = activeBackup;
  activeBackup = null;

  emitter.emit(EVENTS.BACKUP_COMPLETED, { backup: completed });

  return { success: true, backup: completed };
}

/**
 * Mark the active backup as failed.
 *
 * @param {number} backupId
 * @param {Object} [data]
 * @param {string} [data.error] - Error message describing what went wrong
 * @returns {{ success: boolean, backup?: Object, error?: string }}
 */
function failBackup(backupId, data = {}) {
  if (!activeBackup || activeBackup.id !== backupId) {
    return { success: false, error: BACKUP_ERRORS.NO_ACTIVE_BACKUP };
  }

  if (activeBackup.state !== BACKUP_STATES.IN_PROGRESS && activeBackup.state !== BACKUP_STATES.PENDING) {
    return { success: false, error: BACKUP_ERRORS.INVALID_STATE };
  }

  activeBackup.state = BACKUP_STATES.FAILED;
  activeBackup.failedAt = new Date().toISOString();
  activeBackup.error = data.error || 'Unknown error';

  const failed = activeBackup;
  activeBackup = null;

  emitter.emit(EVENTS.BACKUP_FAILED, { backup: failed });

  return { success: true, backup: failed };
}

/**
 * Cancel a pending backup (cannot cancel in-progress backups).
 *
 * @param {string|number} actorAdminId
 * @param {Object} [data]
 * @param {string} [data.reason]
 * @returns {{ success: boolean, backup?: Object, error?: string }}
 */
function cancelBackup(actorAdminId, data = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: BACKUP_ERRORS.MISSING_ACTOR };
  }

  if (!activeBackup) {
    return { success: false, error: BACKUP_ERRORS.NO_ACTIVE_BACKUP };
  }

  if (activeBackup.state !== BACKUP_STATES.PENDING) {
    return { success: false, error: BACKUP_ERRORS.INVALID_STATE };
  }

  activeBackup.state = BACKUP_STATES.CANCELED;
  activeBackup.canceledAt = new Date().toISOString();
  activeBackup.canceledBy = String(actorAdminId);
  activeBackup.cancelReason = data.reason || null;

  const canceled = activeBackup;
  activeBackup = null;

  emitter.emit(EVENTS.BACKUP_CANCELED, { backup: canceled });

  return { success: true, backup: canceled };
}

/**
 * Get the current active backup (pending or in_progress), or null.
 *
 * @returns {Object|null}
 */
function getActiveBackup() {
  return activeBackup;
}

/**
 * Check whether a backup is currently active.
 *
 * @returns {boolean}
 */
function isBackupActive() {
  return activeBackup !== null;
}

/**
 * Look up a backup record by ID from the log.
 *
 * @param {number} backupId
 * @returns {Object|null}
 */
function getBackupById(backupId) {
  return backupLog.find(b => b.id === backupId) || null;
}

/**
 * Get backup log entries with optional filtering.
 *
 * @param {Object} [opts]
 * @param {string|number} [opts.adminId]  - Filter by requesting admin
 * @param {string}        [opts.state]    - Filter by state
 * @param {number}        [opts.limit=50]
 * @param {number}        [opts.offset=0]
 * @returns {Array<Object>} Newest first
 */
function getBackupLog({ adminId, state, limit = 50, offset = 0 } = {}) {
  let entries = [...backupLog].reverse();

  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (state !== undefined) {
    entries = entries.filter(e => e.state === state);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count backup log entries with optional filtering.
 *
 * @param {Object} [opts]
 * @returns {number}
 */
function countBackupLog({ adminId, state } = {}) {
  return getBackupLog({ adminId, state, limit: Infinity }).length;
}

/**
 * Format a backup record as a human-readable status string.
 *
 * @param {Object} backup
 * @returns {string}
 */
function formatBackupStatus(backup) {
  if (!backup) return 'No backup record found.';

  const label = backup.label ? ` "${backup.label}"` : '';
  switch (backup.state) {
    case BACKUP_STATES.PENDING:
      return `Backup${label} #${backup.id} is pending (requested at ${backup.requestedAt}).`;
    case BACKUP_STATES.IN_PROGRESS:
      return `Backup${label} #${backup.id} is in progress (started at ${backup.startedAt}).`;
    case BACKUP_STATES.COMPLETED:
      return `Backup${label} #${backup.id} completed at ${backup.completedAt}.${backup.filePath ? ` File: ${backup.filePath}` : ''}`;
    case BACKUP_STATES.FAILED:
      return `Backup${label} #${backup.id} failed at ${backup.failedAt}. Error: ${backup.error}`;
    case BACKUP_STATES.CANCELED:
      return `Backup${label} #${backup.id} was canceled at ${backup.canceledAt}.`;
    default:
      return `Backup #${backup.id} is in unknown state: ${backup.state}`;
  }
}

module.exports = {
  BACKUP_STATES,
  BACKUP_ERRORS,
  EVENTS,
  MAX_LABEL_LENGTH,

  reset,
  requestBackup,
  markInProgress,
  completeBackup,
  failBackup,
  cancelBackup,
  getActiveBackup,
  isBackupActive,
  getBackupById,
  getBackupLog,
  countBackupLog,
  formatBackupStatus,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
