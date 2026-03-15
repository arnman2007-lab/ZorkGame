/**
 * Bug Report Service
 * Allows players to submit bug reports and admins to manage them.
 */

const EventEmitter = require('events');

const CATEGORIES = ['gameplay', 'ui', 'crash', 'exploit', 'performance', 'other'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

const ERRORS = {
  NOT_FOUND: 'report_not_found',
  MISSING_TITLE: 'title_required',
  MISSING_DESCRIPTION: 'description_required',
  INVALID_CATEGORY: 'invalid_category',
  INVALID_STATUS: 'invalid_status',
  INVALID_PRIORITY: 'invalid_priority'
};

const EVENTS = {
  REPORT_CREATED: 'REPORT_CREATED',
  REPORT_UPDATED: 'REPORT_UPDATED',
  REPORT_RESOLVED: 'REPORT_RESOLVED',
  REPORT_CLOSED: 'REPORT_CLOSED'
};

const reports = new Map();
let nextId = 1;
const emitter = new EventEmitter();

function validate(data) {
  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return ERRORS.MISSING_TITLE;
  }
  if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
    return ERRORS.MISSING_DESCRIPTION;
  }
  if (data.category && !CATEGORIES.includes(data.category)) {
    return ERRORS.INVALID_CATEGORY;
  }
  if (data.status && !STATUSES.includes(data.status)) {
    return ERRORS.INVALID_STATUS;
  }
  if (data.priority && !PRIORITIES.includes(data.priority)) {
    return ERRORS.INVALID_PRIORITY;
  }
  return null;
}

/**
 * Submit a new bug report.
 * @param {string|number} reporterId - Player character or user ID
 * @param {Object} data
 * @returns {{success: boolean, report?: Object, error?: string}}
 */
function submitReport(reporterId, data) {
  const err = validate(data);
  if (err) return { success: false, error: err };

  const id = nextId++;
  const report = {
    id,
    title: data.title.trim(),
    description: data.description.trim(),
    category: data.category || 'other',
    priority: data.priority || 'medium',
    status: 'open',
    reporterId: String(reporterId),
    assignedTo: null,
    resolution: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  reports.set(id, report);
  emitter.emit(EVENTS.REPORT_CREATED, { id, reporterId: String(reporterId) });
  return { success: true, report };
}

/**
 * Update a bug report (admin use).
 * @param {string|number} actorId
 * @param {number} reportId
 * @param {Object} changes
 * @returns {{success: boolean, report?: Object, error?: string}}
 */
function updateReport(actorId, reportId, changes) {
  const report = reports.get(reportId);
  if (!report) return { success: false, error: ERRORS.NOT_FOUND };

  const merged = { ...report, ...changes };
  const err = validate(merged);
  if (err) return { success: false, error: err };

  const ALLOWED = ['title', 'description', 'category', 'priority', 'status', 'assignedTo', 'resolution'];
  for (const key of ALLOWED) {
    if (key in changes) {
      report[key] = (key === 'title' || key === 'description')
        ? changes[key].trim()
        : changes[key];
    }
  }
  report.updatedAt = new Date().toISOString();
  report.lastUpdatedBy = String(actorId);

  if (changes.status === 'resolved') {
    emitter.emit(EVENTS.REPORT_RESOLVED, { id: reportId, actorId: String(actorId) });
  } else if (changes.status === 'closed') {
    emitter.emit(EVENTS.REPORT_CLOSED, { id: reportId, actorId: String(actorId) });
  } else {
    emitter.emit(EVENTS.REPORT_UPDATED, { id: reportId, actorId: String(actorId) });
  }

  return { success: true, report };
}

/**
 * Get a single report by ID.
 * @param {number} reportId
 * @returns {Object|null}
 */
function getReport(reportId) {
  return reports.get(reportId) || null;
}

/**
 * List reports with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.status]
 * @param {string} [opts.category]
 * @param {string} [opts.priority]
 * @param {string} [opts.reporterId]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listReports({ status = '', category = '', priority = '', reporterId = '', limit = 50, offset = 0 } = {}) {
  let list = Array.from(reports.values());
  if (status) list = list.filter(r => r.status === status);
  if (category) list = list.filter(r => r.category === category);
  if (priority) list = list.filter(r => r.priority === priority);
  if (reporterId) list = list.filter(r => r.reporterId === String(reporterId));
  return list.slice(offset, offset + limit);
}

/**
 * Count reports matching filters.
 */
function countReports(opts = {}) {
  return listReports({ ...opts, limit: Infinity }).length;
}

function reset() {
  reports.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  CATEGORIES,
  STATUSES,
  PRIORITIES,
  ERRORS,
  EVENTS,
  submitReport,
  updateReport,
  getReport,
  listReports,
  countReports,
  reset,
  on,
  off
};
