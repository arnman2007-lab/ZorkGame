/**
 * Tests for cheatReportService.js
 */

const svc = require('../server/services/cheatReportService');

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

// ─── submitReport - valid ──────────────────────────────────────────────────────

section('submitReport - valid');
svc.clearAll();

let r = svc.submitReport('player1', 'player2', 'speed_hack', 'Ran across map instantly');
assert(r.success, 'submits valid report');
assert(typeof r.reportId === 'number', 'returns reportId');

r = svc.submitReport('player3', 'player2', 'bot_behavior', 'Never stops moving');
assert(r.success, 'second reporter can report same target');

// ─── submitReport - validation ─────────────────────────────────────────────────

section('submitReport - validation');
svc.clearAll();

r = svc.submitReport('', 'player2', 'speed_hack');
assert(!r.success, 'rejects empty reporterId');
assertEqual(r.error, svc.ERRORS.MISSING_REPORTER, 'error is reporter_id_required');

r = svc.submitReport('player1', '', 'speed_hack');
assert(!r.success, 'rejects empty targetId');
assertEqual(r.error, svc.ERRORS.MISSING_TARGET, 'error is target_id_required');

r = svc.submitReport('player1', 'player1', 'speed_hack');
assert(!r.success, 'rejects self-report');
assertEqual(r.error, svc.ERRORS.SELF_REPORT, 'error is cannot_report_self');

r = svc.submitReport('player1', 'player2', 'flying_hack');
assert(!r.success, 'rejects invalid cheat type');
assertEqual(r.error, svc.ERRORS.INVALID_TYPE, 'error is invalid_cheat_type');

// ─── Rate limiting / cooldown ──────────────────────────────────────────────────

section('Rate limiting / cooldown');
svc.clearAll();

r = svc.submitReport('player1', 'player2', 'speed_hack');
assert(r.success, 'first report succeeds');

r = svc.submitReport('player1', 'player2', 'bot_behavior');
assert(!r.success, 'second report on same target within cooldown fails');
assertEqual(r.error, svc.ERRORS.COOLDOWN_ACTIVE, 'error is report_cooldown_active');
assert(typeof r.cooldownRemainingMs === 'number', 'cooldownRemainingMs returned');
assert(r.cooldownRemainingMs > 0, 'cooldownRemainingMs > 0');

// Different target — no cooldown
r = svc.submitReport('player1', 'player3', 'currency_exploit');
assert(r.success, 'reporting different target not affected by cooldown');

// ─── getReport / getReports ────────────────────────────────────────────────────

section('getReport / getReports');
svc.clearAll();

const r1 = svc.submitReport('p1', 'target1', 'speed_hack', 'detail A');
const r2 = svc.submitReport('p2', 'target1', 'bot_behavior', 'detail B');
const r3 = svc.submitReport('p1', 'target2', 'item_duplication', 'detail C');

const all = svc.getReports();
assertEqual(all.length, 3, 'getReports returns all 3');

const byTarget = svc.getReports({ targetId: 'target1' });
assertEqual(byTarget.length, 2, 'filter by targetId returns 2');

const byReporter = svc.getReports({ reporterId: 'p1' });
assertEqual(byReporter.length, 2, 'filter by reporterId returns 2');

const byType = svc.getReports({ cheatType: 'speed_hack' });
assertEqual(byType.length, 1, 'filter by cheatType returns 1');

const single = svc.getReport(r1.reportId);
assert(single !== null, 'getReport returns report');
assertEqual(single.cheatType, 'speed_hack', 'report cheatType correct');
assertEqual(single.details, 'detail A', 'report details correct');
assertEqual(single.status, 'pending', 'report status is pending');

assert(svc.getReport(99999) === null, 'getReport returns null for unknown id');

// ─── getTargetSummary ─────────────────────────────────────────────────────────

section('getTargetSummary');
svc.clearAll();
svc.submitReport('pa', 'targetX', 'speed_hack');
svc.submitReport('pb', 'targetX', 'speed_hack');
svc.submitReport('pc', 'targetX', 'bot_behavior');

const summary = svc.getTargetSummary('targetX');
assertEqual(summary.total, 3, 'summary total is 3');
assertEqual(summary.pending, 3, 'summary pending is 3');
assertEqual(summary.uniqueReporters, 3, 'summary uniqueReporters is 3');
assertEqual(summary.byType.speed_hack, 2, 'byType speed_hack is 2');
assertEqual(summary.byType.bot_behavior, 1, 'byType bot_behavior is 1');

const emptySum = svc.getTargetSummary('nobody');
assertEqual(emptySum.total, 0, 'empty summary for unknown target');

// ─── resolveReport ────────────────────────────────────────────────────────────

section('resolveReport');
svc.clearAll();

const rpt = svc.submitReport('r1', 'suspect1', 'teleport_hack');
const resolved = svc.resolveReport(rpt.reportId, 'mod1', 'actioned', 'Confirmed teleport abuse');
assert(resolved.success, 'resolveReport succeeds');

const after = svc.getReport(rpt.reportId);
assertEqual(after.status, 'actioned', 'report status updated to actioned');
assertEqual(after.resolvedBy, 'mod1', 'resolvedBy set');
assert(after.resolvedAt !== null, 'resolvedAt set');

// filter by resolved status
const pending = svc.getReports({ status: 'pending' });
assertEqual(pending.length, 0, 'no pending reports after resolution');

const actioned = svc.getReports({ status: 'actioned' });
assertEqual(actioned.length, 1, '1 actioned report');

// dismiss
svc.clearAll();
const rpt2 = svc.submitReport('r1', 'innocent', 'other');
const dismissed = svc.resolveReport(rpt2.reportId, 'mod2', 'dismissed');
assert(dismissed.success, 'dismiss succeeds');
assertEqual(svc.getReport(rpt2.reportId).status, 'dismissed', 'status is dismissed');

// Invalid
const bad = svc.resolveReport(rpt2.reportId, 'mod2', 'teleported');
assert(!bad.success, 'rejects invalid resolution');

const notFound = svc.resolveReport(99999, 'mod1', 'dismissed');
assert(!notFound.success, 'resolveReport fails for unknown id');
assertEqual(notFound.error, svc.ERRORS.NOT_FOUND, 'error is report_not_found');

// ─── Auto-queue threshold ─────────────────────────────────────────────────────

section('Auto-queue threshold');
svc.clearAll();
// Set low threshold for testing
svc.updateConfig({ autoQueueThreshold: 2 });

svc.submitReport('ua', 'badActor', 'speed_hack');
svc.submitReport('ub', 'badActor', 'speed_hack');
// At this point, 2 unique reporters — threshold hit, should not throw
// (manualReviewQueueService.addToQueue is called internally; we just verify no crash)
assert(true, 'auto-queue threshold does not throw');

svc.resetConfig();

// ─── getStats ─────────────────────────────────────────────────────────────────

section('getStats');
svc.clearAll();

svc.submitReport('s1', 't1', 'speed_hack');
const rA = svc.submitReport('s2', 't2', 'bot_behavior');
svc.resolveReport(rA.reportId, 'mod1', 'dismissed');

const stats = svc.getStats();
assertEqual(stats.total, 2, 'stats total is 2');
assertEqual(stats.pending, 1, 'stats pending is 1');
assertEqual(stats.dismissed, 1, 'stats dismissed is 1');
assertEqual(stats.actioned, 0, 'stats actioned is 0');

// ─── CHEAT_TYPES constant ─────────────────────────────────────────────────────

section('CHEAT_TYPES');
assert(Array.isArray(svc.CHEAT_TYPES), 'CHEAT_TYPES is an array');
assert(svc.CHEAT_TYPES.includes('speed_hack'), 'includes speed_hack');
assert(svc.CHEAT_TYPES.includes('teleport_hack'), 'includes teleport_hack');
assert(svc.CHEAT_TYPES.includes('item_duplication'), 'includes item_duplication');
assert(svc.CHEAT_TYPES.includes('other'), 'includes other');
assert(svc.CHEAT_TYPES.length >= 5, 'at least 5 cheat types');

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
