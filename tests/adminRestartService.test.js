/**
 * Tests for adminRestartService.js
 */

const restart = require('../server/services/adminRestartService');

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

// ─── scheduleRestart - valid ──────────────────────────────────────────────────

section('scheduleRestart - valid');
restart.reset();

let r = restart.scheduleRestart('admin1', { delaySeconds: 300, reason: 'Maintenance' });
assert(r.success, 'schedules restart successfully');
assert(r.schedule !== undefined, 'returns schedule');
assert(typeof r.schedule.id === 'number', 'schedule has id');
assertEqual(r.schedule.delaySeconds, 300, 'delaySeconds stored');
assertEqual(r.schedule.reason, 'Maintenance', 'reason stored');
assertEqual(r.schedule.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.schedule.status, 'scheduled', 'status is scheduled');
assert(typeof r.schedule.scheduledAt === 'string', 'scheduledAt is string');
assert(typeof r.schedule.restartAt === 'string', 'restartAt is string');
assert(Array.isArray(r.schedule.warningIntervals), 'warningIntervals is array');

// ─── scheduleRestart - warning intervals ────────────────────────────────────

section('scheduleRestart - warning intervals');
restart.reset();

// 300 seconds delay: intervals < 300 are [120, 60, 30, 10, 5]
r = restart.scheduleRestart('admin1', { delaySeconds: 300 });
assert(r.schedule.warningIntervals.includes(120), '120s interval included for 300s delay');
assert(r.schedule.warningIntervals.includes(60), '60s interval included');
assert(!r.schedule.warningIntervals.includes(300), '300s interval not included (not < delay)');

restart.reset();
// 60 seconds delay: only 30, 10, 5 apply
r = restart.scheduleRestart('admin1', { delaySeconds: 60 });
assert(r.schedule.warningIntervals.includes(30), '30s included for 60s delay');
assert(!r.schedule.warningIntervals.includes(60), '60s not included (equal, not less)');
assert(!r.schedule.warningIntervals.includes(120), '120s not included');

restart.reset();
// 5 second delay (minimum): no intervals apply (no intervals < 5)
r = restart.scheduleRestart('admin1', { delaySeconds: 5 });
assertEqual(r.schedule.warningIntervals.length, 0, 'no warning intervals for 5s delay');

// ─── scheduleRestart - validation ────────────────────────────────────────────

section('scheduleRestart - validation');
restart.reset();

r = restart.scheduleRestart(null, { delaySeconds: 60 });
assert(!r.success, 'rejects null actor');
assertEqual(r.error, restart.RESTART_ERRORS.MISSING_ACTOR, 'error is actor_required');

r = restart.scheduleRestart('admin1', { delaySeconds: 4 });
assert(!r.success, 'rejects delay below minimum');
assertEqual(r.error, restart.RESTART_ERRORS.DELAY_TOO_SHORT, 'error is delay_too_short');

r = restart.scheduleRestart('admin1', { delaySeconds: -1 });
assert(!r.success, 'rejects negative delay');

r = restart.scheduleRestart('admin1', { delaySeconds: 1.5 });
assert(!r.success, 'rejects non-integer delay');
assertEqual(r.error, restart.RESTART_ERRORS.INVALID_DELAY, 'error is invalid_delay');

r = restart.scheduleRestart('admin1', { delaySeconds: 'soon' });
assert(!r.success, 'rejects string delay');
assertEqual(r.error, restart.RESTART_ERRORS.INVALID_DELAY, 'error is invalid_delay');

r = restart.scheduleRestart('admin1', {});
assert(!r.success, 'rejects missing delaySeconds');
assertEqual(r.error, restart.RESTART_ERRORS.INVALID_DELAY, 'error is invalid_delay');

const longReason = 'x'.repeat(501);
r = restart.scheduleRestart('admin1', { delaySeconds: 60, reason: longReason });
assert(!r.success, 'rejects reason over 500 chars');
assertEqual(r.error, restart.RESTART_ERRORS.REASON_TOO_LONG, 'error is reason_too_long');

// ─── scheduleRestart - duplicate ─────────────────────────────────────────────

section('scheduleRestart - already scheduled');
restart.reset();

restart.scheduleRestart('admin1', { delaySeconds: 120 });
r = restart.scheduleRestart('admin2', { delaySeconds: 60 });
assert(!r.success, 'rejects second schedule while one is pending');
assertEqual(r.error, restart.RESTART_ERRORS.ALREADY_SCHEDULED, 'error is restart_already_scheduled');

// ─── cancelRestart ────────────────────────────────────────────────────────────

section('cancelRestart');
restart.reset();

restart.scheduleRestart('admin1', { delaySeconds: 300 });
r = restart.cancelRestart('admin2', { reason: 'Emergency resolved' });
assert(r.success, 'cancelRestart succeeds');
assert(r.record !== undefined, 'returns record');
assertEqual(r.record.action, 'cancel', 'action is cancel');
assertEqual(r.record.actorAdminId, 'admin2', 'actorAdminId stored');
assertEqual(r.record.reason, 'Emergency resolved', 'reason stored');
assert(!restart.isRestartScheduled(), 'restart no longer scheduled after cancel');

// Cancel when nothing scheduled
r = restart.cancelRestart('admin1');
assert(!r.success, 'cancelRestart fails if none scheduled');
assertEqual(r.error, restart.RESTART_ERRORS.NO_RESTART_SCHEDULED, 'error is no_restart_scheduled');

// Cancel with missing actor
restart.scheduleRestart('admin1', { delaySeconds: 60 });
r = restart.cancelRestart(null);
assert(!r.success, 'cancelRestart rejects null actor');
assertEqual(r.error, restart.RESTART_ERRORS.MISSING_ACTOR, 'error is actor_required');

// ─── isRestartScheduled / getRestartInfo ─────────────────────────────────────

section('isRestartScheduled / getRestartInfo');
restart.reset();

assert(!restart.isRestartScheduled(), 'no restart initially');
assert(restart.getRestartInfo() === null, 'getRestartInfo returns null initially');

restart.scheduleRestart('admin1', { delaySeconds: 60 });
assert(restart.isRestartScheduled(), 'restart is scheduled after scheduling');
const info = restart.getRestartInfo();
assert(info !== null, 'getRestartInfo returns object');
assertEqual(info.delaySeconds, 60, 'info has correct delay');

restart.cancelRestart('admin1');
assert(!restart.isRestartScheduled(), 'not scheduled after cancel');
assert(restart.getRestartInfo() === null, 'getRestartInfo null after cancel');

// ─── getWarningMessages ───────────────────────────────────────────────────────

section('getWarningMessages');
restart.reset();

const msgs = restart.getWarningMessages(300, 'Maintenance');
assert(Array.isArray(msgs), 'returns array');
assert(msgs.length > 0, 'at least one warning message for 300s');
assert(msgs.every(m => typeof m.secondsBefore === 'number'), 'all have secondsBefore');
assert(msgs.every(m => typeof m.message === 'string'), 'all have message string');
assert(msgs.every(m => m.secondsBefore < 300), 'all intervals less than delay');
const maintenanceMsg = msgs.find(m => m.secondsBefore === 60);
assert(maintenanceMsg !== undefined, '60s warning exists');
assert(maintenanceMsg.message.includes('Maintenance'), 'message includes reason');
assert(maintenanceMsg.message.includes('minute'), 'message formats time as minutes');

// No reason
const noReasonMsgs = restart.getWarningMessages(300);
assert(noReasonMsgs.every(m => !m.message.includes('Reason:')), 'no Reason: when omitted');

// Short delay
const shortMsgs = restart.getWarningMessages(5);
assertEqual(shortMsgs.length, 0, 'no warnings for 5s delay');

const tenSecMsgs = restart.getWarningMessages(10);
assert(tenSecMsgs.length > 0, 'at least one warning for 10s delay');
assert(tenSecMsgs[0].message.includes('second'), 'seconds message for short intervals');

// ─── formatTime ──────────────────────────────────────────────────────────────

section('formatTime');
assertEqual(restart.formatTime(5), '5 seconds', '5 → "5 seconds"');
assertEqual(restart.formatTime(1), '1 second', '1 → "1 second"');
assertEqual(restart.formatTime(60), '1 minute', '60 → "1 minute"');
assertEqual(restart.formatTime(120), '2 minutes', '120 → "2 minutes"');
assertEqual(restart.formatTime(300), '5 minutes', '300 → "5 minutes"');

// ─── getRestartLog / countRestartLog ─────────────────────────────────────────

section('getRestartLog / countRestartLog');
restart.reset();

restart.scheduleRestart('admin1', { delaySeconds: 60 });
restart.cancelRestart('admin2', { reason: 'Test' });
restart.scheduleRestart('admin1', { delaySeconds: 120 });

const log = restart.getRestartLog();
assertEqual(log.length, 3, 'log has 3 entries');
// Newest first
assertEqual(log[0].action, 'schedule', 'newest entry is schedule');

const scheduleLog = restart.getRestartLog({ action: 'schedule' });
assertEqual(scheduleLog.length, 2, 'two schedule entries');

const cancelLog = restart.getRestartLog({ action: 'cancel' });
assertEqual(cancelLog.length, 1, 'one cancel entry');

const admin1Log = restart.getRestartLog({ adminId: 'admin1' });
assertEqual(admin1Log.length, 2, 'two entries for admin1');

const admin2Log = restart.getRestartLog({ adminId: 'admin2' });
assertEqual(admin2Log.length, 1, 'one entry for admin2');

assertEqual(restart.countRestartLog(), 3, 'countRestartLog is 3');
assertEqual(restart.countRestartLog({ action: 'cancel' }), 1, 'countRestartLog cancel is 1');

// Pagination
const page1 = restart.getRestartLog({ limit: 2, offset: 0 });
assertEqual(page1.length, 2, 'limit 2 returns 2');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
restart.reset();

const fired = {};
restart.on(restart.EVENTS.RESTART_SCHEDULED, () => { fired.scheduled = true; });
restart.on(restart.EVENTS.RESTART_CANCELED, () => { fired.canceled = true; });

restart.scheduleRestart('admin1', { delaySeconds: 60 });
assert(fired.scheduled, 'RESTART_SCHEDULED fires');

restart.cancelRestart('admin1');
assert(fired.canceled, 'RESTART_CANCELED fires');

// ─── Constants ───────────────────────────────────────────────────────────────

section('Constants');
assert(Array.isArray(restart.WARNING_INTERVALS), 'WARNING_INTERVALS is array');
assert(restart.WARNING_INTERVALS.length >= 4, 'at least 4 warning intervals');
assert(restart.WARNING_INTERVALS.includes(60), '60s interval defined');
assert(restart.WARNING_INTERVALS.includes(30), '30s interval defined');
assertEqual(restart.MIN_DELAY_SECONDS, 5, 'MIN_DELAY_SECONDS is 5');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
