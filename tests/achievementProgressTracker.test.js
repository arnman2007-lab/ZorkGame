/**
 * Tests for Achievement Progress Tracker
 */

const {
  TRACKER_ERRORS,
  EVENTS,
  on,
  off,
  registerAchievement,
  getAchievement,
  updateProgress,
  getProgress,
  getAllProgress,
  getRequirementBreakdown,
  reset
} = require('../server/services/achievementProgressTracker');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ============================================
// Test Helpers
// ============================================

function makeAchievement(id, name, requirements) {
  return { id, name, requirements };
}

// ============================================
// Tests: registerAchievement / getAchievement
// ============================================

console.log('\n--- registerAchievement / getAchievement ---');
reset();

registerAchievement(makeAchievement('ach1', 'First Blood', [{ stat: 'kills', target: 1 }]));
assert(getAchievement('ach1') !== null, 'retrieves registered achievement');
assertEqual(getAchievement('ach1').name, 'First Blood', 'achievement name matches');
assert(getAchievement('nonexistent') === null, 'returns null for unknown id');
registerAchievement(null);
registerAchievement({ name: 'no-id' });
assert(getAchievement(undefined) === null, 'invalid id returns null');

// ============================================
// Tests: updateProgress - validation
// ============================================

console.log('\n--- updateProgress - input validation ---');
reset();

let r;
r = updateProgress(0, 'ach1', { kills: 1 });
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_CHARACTER, 'rejects invalid character id 0');

r = updateProgress(-1, 'ach1', { kills: 1 });
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_CHARACTER, 'rejects negative character id');

r = updateProgress(1, null, { kills: 1 });
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_ACHIEVEMENT, 'rejects null achievement id');

r = updateProgress(1, 'ach1', null);
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_STAT, 'rejects null stat updates');

r = updateProgress(1, 'ach1', [1, 2]);
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_STAT, 'rejects array stat updates');

// ============================================
// Tests: updateProgress - progress tracking
// ============================================

console.log('\n--- updateProgress - progress tracking ---');
reset();
registerAchievement(makeAchievement('kill100', 'Slayer', [{ stat: 'kills', target: 100 }]));

r = updateProgress(1, 'kill100', { kills: 50 });
assert(r.success, 'update succeeds');
assertEqual(r.percentComplete, 50, 'percent is 50 at 50/100 kills');
assert(!r.completed, 'not completed at 50%');

r = updateProgress(1, 'kill100', { kills: 100 });
assertEqual(r.percentComplete, 100, 'percent is 100 at 100/100');
assert(r.completed, 'marked complete at 100%');

// Rollback prevention - lower value should not reduce progress
r = updateProgress(1, 'kill100', { kills: 10 });
assertEqual(r.progress.kills, 100, 'lower value does not roll back progress');
assertEqual(r.percentComplete, 100, 'percentage stays at 100 after rollback attempt');

// ============================================
// Tests: updateProgress - multi-requirement
// ============================================

console.log('\n--- updateProgress - multi-requirement achievement ---');
reset();
registerAchievement(makeAchievement('crafter', 'Master Crafter', [
  { stat: 'itemsCrafted', target: 100 },
  { stat: 'recipesLearned', target: 10 }
]));

r = updateProgress(1, 'crafter', { itemsCrafted: 100 });
assertEqual(r.percentComplete, 50, '50% when only one of two requirements met');
assert(!r.completed, 'not completed with one req remaining');

r = updateProgress(1, 'crafter', { recipesLearned: 10 });
assertEqual(r.percentComplete, 100, '100% when both requirements met');
assert(r.completed, 'completed when both requirements met');

// ============================================
// Tests: getProgress
// ============================================

console.log('\n--- getProgress ---');
reset();
registerAchievement(makeAchievement('explorer', 'Explorer', [{ stat: 'locationsVisited', target: 20 }]));

r = getProgress(0, 'explorer');
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_CHARACTER, 'invalid character returns error');

r = getProgress(1, 'explorer');
assert(r.success, 'success for unseen character');
assertEqual(r.percentComplete, 0, '0% before any progress');
assert(!r.completed, 'not completed initially');

updateProgress(1, 'explorer', { locationsVisited: 10 });
r = getProgress(1, 'explorer');
assertEqual(r.percentComplete, 50, '50% after 10/20 locations');

// ============================================
// Tests: getAllProgress
// ============================================

console.log('\n--- getAllProgress ---');
reset();
registerAchievement(makeAchievement('a1', 'Kill 10', [{ stat: 'kills', target: 10 }]));
registerAchievement(makeAchievement('a2', 'Craft 5', [{ stat: 'itemsCrafted', target: 5 }]));

r = getAllProgress(0);
assert(!r.success && r.error === TRACKER_ERRORS.INVALID_CHARACTER, 'invalid character returns error');

r = getAllProgress(1);
assert(r.success, 'success for valid character');
assertEqual(r.summary.length, 2, 'summary has 2 achievements');
assertEqual(r.totalCompleted, 0, 'none completed initially');
assertEqual(r.overallPercent, 0, 'overall 0% initially');

updateProgress(1, 'a1', { kills: 10 });
r = getAllProgress(1);
assertEqual(r.totalCompleted, 1, '1 completed after finishing a1');
assertEqual(r.overallPercent, 50, 'overall 50% with 1/2 complete');

updateProgress(1, 'a2', { itemsCrafted: 5 });
r = getAllProgress(1);
assertEqual(r.totalCompleted, 2, '2 completed when both done');
assertEqual(r.overallPercent, 100, 'overall 100% with all complete');

// ============================================
// Tests: getRequirementBreakdown
// ============================================

console.log('\n--- getRequirementBreakdown ---');
reset();
registerAchievement(makeAchievement('warrior', 'Warrior', [
  { stat: 'kills', target: 50 },
  { stat: 'deaths', target: 10 }
]));

r = getRequirementBreakdown(0, 'warrior');
assert(!r.success, 'invalid character returns error');

r = getRequirementBreakdown(1, 'nonexistent');
assert(!r.success && r.error === TRACKER_ERRORS.NOT_FOUND, 'unknown achievement returns not_found');

r = getRequirementBreakdown(1, 'warrior');
assert(r.success, 'success for valid inputs');
assertEqual(r.breakdown.length, 2, 'breakdown has 2 requirements');
assertEqual(r.breakdown[0].stat, 'kills', 'first stat is kills');
assertEqual(r.breakdown[0].current, 0, 'kills starts at 0');
assertEqual(r.breakdown[0].target, 50, 'kills target is 50');
assertEqual(r.breakdown[0].percent, 0, 'kills 0%');

updateProgress(1, 'warrior', { kills: 25, deaths: 10 });
r = getRequirementBreakdown(1, 'warrior');
assertEqual(r.breakdown[0].current, 25, 'kills updated to 25');
assertEqual(r.breakdown[0].percent, 50, 'kills at 50%');
assertEqual(r.breakdown[1].current, 10, 'deaths updated to 10');
assertEqual(r.breakdown[1].percent, 100, 'deaths at 100%');

// ============================================
// Tests: events
// ============================================

console.log('\n--- events ---');
reset();
registerAchievement(makeAchievement('ev1', 'EventTest', [{ stat: 'kills', target: 5 }]));

const progressEvents = [];
const completeEvents = [];

on(EVENTS.PROGRESS_UPDATED, data => progressEvents.push(data));
on(EVENTS.PROGRESS_COMPLETE, data => completeEvents.push(data));

updateProgress(1, 'ev1', { kills: 3 });
assert(progressEvents.length === 1, 'progress_updated event fired');
assertEqual(progressEvents[0].percentComplete, 60, 'event contains correct percent');
assert(completeEvents.length === 0, 'progress_complete not yet fired');

updateProgress(1, 'ev1', { kills: 5 });
assert(completeEvents.length === 1, 'progress_complete fired on completion');
assertEqual(completeEvents[0].achievementId, 'ev1', 'event contains achievement id');

// Fire again - should not fire complete again
updateProgress(1, 'ev1', { kills: 5 });
assert(completeEvents.length === 1, 'progress_complete not fired again for already-completed achievement');

// ============================================
// Tests: off (remove listener)
// ============================================

console.log('\n--- off ---');
reset();
registerAchievement(makeAchievement('ev2', 'EventOff', [{ stat: 'kills', target: 1 }]));

let callCount = 0;
const handler = () => callCount++;
on(EVENTS.PROGRESS_UPDATED, handler);
updateProgress(1, 'ev2', { kills: 0 });
assert(callCount === 1, 'listener fires once');
off(EVENTS.PROGRESS_UPDATED, handler);
updateProgress(1, 'ev2', { kills: 0 });
assert(callCount === 1, 'listener does not fire after off');

// ============================================
// Summary
// ============================================

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
