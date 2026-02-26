/**
 * Tests for adminBackupService.js
 */

const backup = require('../server/services/adminBackupService');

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

// ─── requestBackup ─────────────────────────────────────────────────────────────

section('requestBackup - valid');
backup.reset();

let r = backup.requestBackup('admin1', { label: 'nightly', destination: '/backups/db.sql' });
assert(r.success, 'requestBackup succeeds');
assert(r.backup !== undefined, 'returns backup object');
assertEqual(r.backup.state, backup.BACKUP_STATES.PENDING, 'state is pending');
assertEqual(r.backup.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.backup.label, 'nightly', 'label stored');
assertEqual(r.backup.destination, '/backups/db.sql', 'destination stored');
assert(typeof r.backup.id === 'number', 'id is number');
assert(typeof r.backup.requestedAt === 'string', 'requestedAt set');
assert(r.backup.startedAt === null, 'startedAt is null initially');
assert(r.backup.completedAt === null, 'completedAt is null initially');

// Minimal args
backup.reset();
r = backup.requestBackup('admin2');
assert(r.success, 'requestBackup works with no data arg');
assertEqual(r.backup.label, null, 'label defaults to null');
assertEqual(r.backup.destination, null, 'destination defaults to null');

// ─── requestBackup - validation ────────────────────────────────────────────────

section('requestBackup - validation');
backup.reset();

r = backup.requestBackup(null);
assert(!r.success, 'rejects null actor');
assertEqual(r.error, backup.BACKUP_ERRORS.MISSING_ACTOR, 'error is actor_required');

r = backup.requestBackup('');
assert(!r.success, 'rejects empty string actor');

r = backup.requestBackup('admin1', { label: 'x'.repeat(201) });
assert(!r.success, 'rejects label over 200 chars');
assertEqual(r.error, backup.BACKUP_ERRORS.LABEL_TOO_LONG, 'error is label_too_long');

// Block concurrent backups
backup.requestBackup('admin1', { label: 'first' });
r = backup.requestBackup('admin2', { label: 'second' });
assert(!r.success, 'rejects second backup while one is active');
assertEqual(r.error, backup.BACKUP_ERRORS.ALREADY_IN_PROGRESS, 'error is backup_already_in_progress');

// ─── markInProgress ────────────────────────────────────────────────────────────

section('markInProgress');
backup.reset();

r = backup.requestBackup('admin1', { label: 'test' });
const id1 = r.backup.id;

r = backup.markInProgress(id1);
assert(r.success, 'markInProgress succeeds');
assertEqual(r.backup.state, backup.BACKUP_STATES.IN_PROGRESS, 'state transitions to in_progress');
assert(typeof r.backup.startedAt === 'string', 'startedAt set');

// Double mark
r = backup.markInProgress(id1);
assert(!r.success, 'markInProgress fails on already in_progress backup');

// Wrong id
backup.reset();
backup.requestBackup('admin1');
r = backup.markInProgress(9999);
assert(!r.success, 'markInProgress fails with wrong id');
assertEqual(r.error, backup.BACKUP_ERRORS.NO_ACTIVE_BACKUP, 'error is no_active_backup');

// ─── completeBackup ────────────────────────────────────────────────────────────

section('completeBackup');
backup.reset();

r = backup.requestBackup('admin1', { label: 'complete-test' });
const cid = r.backup.id;
backup.markInProgress(cid);

r = backup.completeBackup(cid, { filePath: '/backups/2024-01-01.sql' });
assert(r.success, 'completeBackup succeeds');
assertEqual(r.backup.state, backup.BACKUP_STATES.COMPLETED, 'state is completed');
assert(typeof r.backup.completedAt === 'string', 'completedAt set');
assertEqual(r.backup.filePath, '/backups/2024-01-01.sql', 'filePath stored');
assert(!backup.isBackupActive(), 'no active backup after completion');

// Complete without filePath
backup.reset();
r = backup.requestBackup('admin1');
const cid2 = r.backup.id;
backup.markInProgress(cid2);
r = backup.completeBackup(cid2);
assert(r.success, 'completeBackup works without filePath');
assertEqual(r.backup.filePath, null, 'filePath is null when not provided');

// Complete from pending state (skip markInProgress)
backup.reset();
r = backup.requestBackup('admin1');
const cid3 = r.backup.id;
r = backup.completeBackup(cid3);
assert(r.success, 'completeBackup works directly from pending state');
assertEqual(r.backup.state, backup.BACKUP_STATES.COMPLETED, 'state is completed');

// Wrong id
backup.reset();
backup.requestBackup('admin1');
r = backup.completeBackup(9999);
assert(!r.success, 'completeBackup fails with wrong id');

// No active backup
backup.reset();
r = backup.completeBackup(1);
assert(!r.success, 'completeBackup fails with no active backup');

// ─── failBackup ────────────────────────────────────────────────────────────────

section('failBackup');
backup.reset();

r = backup.requestBackup('admin1');
const fid = r.backup.id;
backup.markInProgress(fid);

r = backup.failBackup(fid, { error: 'disk full' });
assert(r.success, 'failBackup succeeds');
assertEqual(r.backup.state, backup.BACKUP_STATES.FAILED, 'state is failed');
assert(typeof r.backup.failedAt === 'string', 'failedAt set');
assertEqual(r.backup.error, 'disk full', 'error message stored');
assert(!backup.isBackupActive(), 'no active backup after failure');

// Default error message
backup.reset();
r = backup.requestBackup('admin1');
const fid2 = r.backup.id;
r = backup.failBackup(fid2);
assert(r.success, 'failBackup works without error message');
assertEqual(r.backup.error, 'Unknown error', 'default error message set');

// Wrong id
backup.reset();
backup.requestBackup('admin1');
r = backup.failBackup(9999);
assert(!r.success, 'failBackup fails with wrong id');

// ─── cancelBackup ──────────────────────────────────────────────────────────────

section('cancelBackup');
backup.reset();

r = backup.requestBackup('admin1');
r = backup.cancelBackup('admin2', { reason: 'admin changed mind' });
assert(r.success, 'cancelBackup succeeds on pending');
assertEqual(r.backup.state, backup.BACKUP_STATES.CANCELED, 'state is canceled');
assert(typeof r.backup.canceledAt === 'string', 'canceledAt set');
assertEqual(r.backup.canceledBy, 'admin2', 'canceledBy stored');
assertEqual(r.backup.cancelReason, 'admin changed mind', 'cancelReason stored');
assert(!backup.isBackupActive(), 'no active backup after cancel');

// Cannot cancel in_progress
backup.reset();
r = backup.requestBackup('admin1');
const xid = r.backup.id;
backup.markInProgress(xid);
r = backup.cancelBackup('admin1');
assert(!r.success, 'cannot cancel in_progress backup');
assertEqual(r.error, backup.BACKUP_ERRORS.INVALID_STATE, 'error is invalid_state_transition');

// No active backup
backup.reset();
r = backup.cancelBackup('admin1');
assert(!r.success, 'cancelBackup fails with no active backup');

// Missing actor
backup.reset();
backup.requestBackup('admin1');
r = backup.cancelBackup('');
assert(!r.success, 'cancelBackup rejects empty actor');

// ─── getActiveBackup / isBackupActive ─────────────────────────────────────────

section('getActiveBackup / isBackupActive');
backup.reset();

assert(!backup.isBackupActive(), 'isBackupActive is false initially');
assert(backup.getActiveBackup() === null, 'getActiveBackup returns null initially');

backup.requestBackup('admin1', { label: 'check-active' });
assert(backup.isBackupActive(), 'isBackupActive is true after request');
assert(backup.getActiveBackup() !== null, 'getActiveBackup returns object');
assertEqual(backup.getActiveBackup().label, 'check-active', 'getActiveBackup returns correct backup');

// ─── getBackupById ─────────────────────────────────────────────────────────────

section('getBackupById');
backup.reset();

r = backup.requestBackup('admin1', { label: 'findme' });
const savedId = r.backup.id;
backup.completeBackup(savedId, { filePath: '/backups/x.sql' });

const found = backup.getBackupById(savedId);
assert(found !== null, 'getBackupById finds completed backup');
assertEqual(found.label, 'findme', 'correct backup returned');
assertEqual(found.state, backup.BACKUP_STATES.COMPLETED, 'state is completed');

const notFound = backup.getBackupById(9999);
assert(notFound === null, 'getBackupById returns null for unknown id');

// ─── getBackupLog / countBackupLog ─────────────────────────────────────────────

section('getBackupLog / countBackupLog');
backup.reset();

backup.requestBackup('admin1', { label: 'log1' });
backup.completeBackup(1, { filePath: '/a.sql' });

backup.requestBackup('admin2', { label: 'log2' });
backup.failBackup(2, { error: 'timeout' });

backup.requestBackup('admin1', { label: 'log3' });
backup.cancelBackup('admin1');

let log = backup.getBackupLog();
assertEqual(log.length, 3, 'getBackupLog returns all 3 entries');

// Filter by adminId
log = backup.getBackupLog({ adminId: 'admin1' });
assertEqual(log.length, 2, 'adminId filter returns 2 for admin1');

log = backup.getBackupLog({ adminId: 'admin2' });
assertEqual(log.length, 1, 'adminId filter returns 1 for admin2');

// Filter by state
log = backup.getBackupLog({ state: backup.BACKUP_STATES.COMPLETED });
assertEqual(log.length, 1, 'state filter returns 1 completed');

log = backup.getBackupLog({ state: backup.BACKUP_STATES.FAILED });
assertEqual(log.length, 1, 'state filter returns 1 failed');

log = backup.getBackupLog({ state: backup.BACKUP_STATES.CANCELED });
assertEqual(log.length, 1, 'state filter returns 1 canceled');

// Pagination
log = backup.getBackupLog({ limit: 2 });
assertEqual(log.length, 2, 'limit works');

log = backup.getBackupLog({ limit: 2, offset: 1 });
assertEqual(log.length, 2, 'offset works');

log = backup.getBackupLog({ limit: 2, offset: 2 });
assertEqual(log.length, 1, 'offset near end works');

assertEqual(backup.countBackupLog(), 3, 'countBackupLog returns 3');
assertEqual(backup.countBackupLog({ adminId: 'admin1' }), 2, 'countBackupLog with adminId filter');
assertEqual(backup.countBackupLog({ state: backup.BACKUP_STATES.FAILED }), 1, 'countBackupLog with state filter');

// Newest first ordering
backup.reset();
backup.requestBackup('admin1', { label: 'first' });
const first = backup.getActiveBackup().id;
backup.completeBackup(first);

backup.requestBackup('admin1', { label: 'second' });
const second = backup.getActiveBackup().id;
backup.completeBackup(second);

log = backup.getBackupLog();
assert(log[0].id > log[1].id, 'getBackupLog returns newest first');

// ─── formatBackupStatus ────────────────────────────────────────────────────────

section('formatBackupStatus');
backup.reset();

r = backup.requestBackup('admin1', { label: 'morning' });
const pBk = backup.getBackupById(r.backup.id);
let msg = backup.formatBackupStatus(pBk);
assert(msg.includes('pending'), 'format shows pending state');
assert(msg.includes('morning'), 'format includes label');
assert(msg.includes(String(pBk.id)), 'format includes id');

backup.markInProgress(pBk.id);
const ipBk = backup.getActiveBackup();
msg = backup.formatBackupStatus(ipBk);
assert(msg.includes('in progress'), 'format shows in_progress state');

backup.completeBackup(pBk.id, { filePath: '/db.sql' });
const doneBk = backup.getBackupById(pBk.id);
msg = backup.formatBackupStatus(doneBk);
assert(msg.includes('completed'), 'format shows completed state');
assert(msg.includes('/db.sql'), 'format includes filePath');

// Null backup
msg = backup.formatBackupStatus(null);
assert(msg.includes('No backup'), 'handles null backup');

// Failed backup
backup.reset();
r = backup.requestBackup('admin1');
const failId = r.backup.id;
backup.failBackup(failId, { error: 'out of disk space' });
const failBk = backup.getBackupById(failId);
msg = backup.formatBackupStatus(failBk);
assert(msg.includes('failed'), 'format shows failed state');
assert(msg.includes('out of disk space'), 'format includes error message');

// Canceled backup
backup.reset();
r = backup.requestBackup('admin1');
backup.cancelBackup('admin2');
const cancelBk = backup.getBackupById(r.backup.id);
msg = backup.formatBackupStatus(cancelBk);
assert(msg.includes('canceled'), 'format shows canceled state');

// ─── Events ────────────────────────────────────────────────────────────────────

section('Events');
backup.reset();

const fired = {};
backup.on(backup.EVENTS.BACKUP_REQUESTED, () => { fired.requested = true; });
backup.on(backup.EVENTS.BACKUP_STARTED, () => { fired.started = true; });
backup.on(backup.EVENTS.BACKUP_COMPLETED, () => { fired.completed = true; });
backup.on(backup.EVENTS.BACKUP_FAILED, () => { fired.failed = true; });
backup.on(backup.EVENTS.BACKUP_CANCELED, () => { fired.canceled = true; });

r = backup.requestBackup('admin1', { label: 'event-test' });
assert(fired.requested, 'BACKUP_REQUESTED fires');

backup.markInProgress(r.backup.id);
assert(fired.started, 'BACKUP_STARTED fires');

backup.completeBackup(r.backup.id);
assert(fired.completed, 'BACKUP_COMPLETED fires');

backup.reset();
r = backup.requestBackup('admin1');
backup.markInProgress(r.backup.id);
backup.failBackup(r.backup.id, { error: 'oops' });
assert(fired.failed, 'BACKUP_FAILED fires');

backup.reset();
r = backup.requestBackup('admin1');
backup.cancelBackup('admin1');
assert(fired.canceled, 'BACKUP_CANCELED fires');

// ─── IDs increment ────────────────────────────────────────────────────────────

section('ID management');
backup.reset();

r = backup.requestBackup('admin1');
assertEqual(r.backup.id, 1, 'first id is 1');
backup.completeBackup(1);

r = backup.requestBackup('admin1');
assertEqual(r.backup.id, 2, 'second id is 2');
backup.completeBackup(2);

backup.reset();
r = backup.requestBackup('admin1');
assertEqual(r.backup.id, 1, 'reset restarts id at 1');

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
