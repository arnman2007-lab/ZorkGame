/**
 * Tests for bugReportService.js
 */

const svc = require('../server/services/bugReportService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── submitReport - valid ─────────────────────────────────────────────────────

section('submitReport - valid');
svc.reset();

let r = svc.submitReport('player1', {
  title: 'Sword clips through wall',
  description: 'When attacking north wall the sword model clips through.',
  category: 'gameplay',
  priority: 'high'
});
assert(r.success, 'creates valid report');
assert(r.report !== undefined, 'returns report');
assert(typeof r.report.id === 'number', 'id is number');
assertEqual(r.report.title, 'Sword clips through wall', 'title stored');
assertEqual(r.report.category, 'gameplay', 'category stored');
assertEqual(r.report.priority, 'high', 'priority stored');
assertEqual(r.report.status, 'open', 'status defaults to open');
assertEqual(r.report.reporterId, 'player1', 'reporterId stored');
assert(r.report.assignedTo === null, 'assignedTo is null');
assert(typeof r.report.createdAt === 'string', 'createdAt set');

// Defaults
r = svc.submitReport('player2', { title: 'Minor bug', description: 'Something is off.' });
assert(r.success, 'creates with minimal data');
assertEqual(r.report.category, 'other', 'default category is other');
assertEqual(r.report.priority, 'medium', 'default priority is medium');

// ─── submitReport - validation ────────────────────────────────────────────────

section('submitReport - validation');
svc.reset();

r = svc.submitReport('p', { title: '', description: 'desc' });
assert(!r.success, 'rejects empty title');
assertEqual(r.error, svc.ERRORS.MISSING_TITLE, 'error is title_required');

r = svc.submitReport('p', { title: 'Title' });
assert(!r.success, 'rejects missing description');
assertEqual(r.error, svc.ERRORS.MISSING_DESCRIPTION, 'error is description_required');

r = svc.submitReport('p', { title: 'x', description: 'y', category: 'aliens' });
assert(!r.success, 'rejects invalid category');
assertEqual(r.error, svc.ERRORS.INVALID_CATEGORY, 'error is invalid_category');

r = svc.submitReport('p', { title: 'x', description: 'y', priority: 'extreme' });
assert(!r.success, 'rejects invalid priority');
assertEqual(r.error, svc.ERRORS.INVALID_PRIORITY, 'error is invalid_priority');

// ─── updateReport ─────────────────────────────────────────────────────────────

section('updateReport');
svc.reset();

r = svc.submitReport('player1', { title: 'Bug A', description: 'It breaks.', category: 'ui' });
const id1 = r.report.id;

r = svc.updateReport('admin1', id1, { status: 'in_progress', assignedTo: 'admin1' });
assert(r.success, 'updateReport succeeds');
assertEqual(r.report.status, 'in_progress', 'status updated');
assertEqual(r.report.assignedTo, 'admin1', 'assignedTo updated');
assertEqual(r.report.lastUpdatedBy, 'admin1', 'lastUpdatedBy set');

// Not found
r = svc.updateReport('admin1', 9999, { status: 'closed' });
assert(!r.success, 'updateReport fails for unknown id');
assertEqual(r.error, svc.ERRORS.NOT_FOUND, 'error is report_not_found');

// Invalid status
r = svc.updateReport('admin1', id1, { status: 'flying' });
assert(!r.success, 'rejects invalid status');
assertEqual(r.error, svc.ERRORS.INVALID_STATUS, 'error is invalid_status');

// Resolve with resolution
r = svc.updateReport('admin1', id1, { status: 'resolved', resolution: 'Fixed in v1.2' });
assert(r.success, 'can resolve with resolution note');
assertEqual(r.report.resolution, 'Fixed in v1.2', 'resolution stored');

// ─── getReport ────────────────────────────────────────────────────────────────

section('getReport');
svc.reset();
r = svc.submitReport('p', { title: 'Lookup Test', description: 'desc' });
const lookupId = r.report.id;

const found = svc.getReport(lookupId);
assert(found !== null, 'getReport finds existing');
assertEqual(found.title, 'Lookup Test', 'correct report returned');

assert(svc.getReport(9999) === null, 'getReport returns null for unknown id');

// ─── listReports / countReports ───────────────────────────────────────────────

section('listReports / countReports');
svc.reset();
svc.submitReport('p1', { title: 'Bug 1', description: 'desc', category: 'crash', priority: 'critical' });
svc.submitReport('p2', { title: 'Bug 2', description: 'desc', category: 'ui', priority: 'low' });
svc.submitReport('p1', { title: 'Bug 3', description: 'desc', category: 'crash', priority: 'high' });

let list = svc.listReports();
assertEqual(list.length, 3, 'listReports returns all 3');
assertEqual(svc.countReports(), 3, 'countReports is 3');

list = svc.listReports({ category: 'crash' });
assertEqual(list.length, 2, 'category filter returns 2');

list = svc.listReports({ priority: 'low' });
assertEqual(list.length, 1, 'priority filter returns 1');

list = svc.listReports({ reporterId: 'p1' });
assertEqual(list.length, 2, 'reporterId filter returns 2');

list = svc.listReports({ status: 'open' });
assertEqual(list.length, 3, 'all reports open by default');

assertEqual(svc.countReports({ category: 'crash' }), 2, 'countReports with category');

// ─── Events ───────────────────────────────────────────────────────────────────

section('Events');
svc.reset();
const fired = {};
svc.on(svc.EVENTS.REPORT_CREATED, () => { fired.created = true; });
svc.on(svc.EVENTS.REPORT_UPDATED, () => { fired.updated = true; });
svc.on(svc.EVENTS.REPORT_RESOLVED, () => { fired.resolved = true; });
svc.on(svc.EVENTS.REPORT_CLOSED, () => { fired.closed = true; });

r = svc.submitReport('p', { title: 'Event Test', description: 'desc' });
assert(fired.created, 'REPORT_CREATED fires');

svc.updateReport('admin', r.report.id, { priority: 'high' });
assert(fired.updated, 'REPORT_UPDATED fires');

svc.updateReport('admin', r.report.id, { status: 'resolved' });
assert(fired.resolved, 'REPORT_RESOLVED fires');

svc.updateReport('admin', r.report.id, { status: 'closed' });
assert(fired.closed, 'REPORT_CLOSED fires');

// ─── Constants ────────────────────────────────────────────────────────────────

section('Constants');
assert(svc.CATEGORIES.includes('gameplay'), 'gameplay category exists');
assert(svc.CATEGORIES.includes('crash'), 'crash category exists');
assert(svc.CATEGORIES.includes('exploit'), 'exploit category exists');
assert(svc.STATUSES.includes('open'), 'open status exists');
assert(svc.STATUSES.includes('resolved'), 'resolved status exists');
assert(svc.PRIORITIES.includes('critical'), 'critical priority exists');
assert(svc.CATEGORIES.length >= 4, 'at least 4 categories');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
