/**
 * Tutorial Progress Tracking Service Tests
 */

const tutorialProgressService = require('../server/services/tutorialProgressService');
const tutorialQuestService = require('../server/services/tutorialQuestService');
const tutorialCompletionRewardService = require('../server/services/tutorialCompletionRewardService');
const questService = require('../server/services/questService');

let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) throw new Error(`${message}: expected truthy but got "${value}"`);
}

function assertFalse(value, message) {
  if (value) throw new Error(`${message}: expected falsy but got "${value}"`);
}

function assertNull(value, message) {
  if (value !== null) throw new Error(`${message}: expected null but got "${value}"`);
}

function assertArray(value, message) {
  if (!Array.isArray(value)) throw new Error(`${message}: expected array but got ${typeof value}`);
}

// ==========================================
// Setup
// ==========================================

function setup() {
  questService.reset();
  tutorialQuestService.reset();
  tutorialCompletionRewardService.reset();
  tutorialProgressService.reset();
  tutorialQuestService.initializeTutorialChain();
}

// ==========================================
// Tests
// ==========================================

console.log('\nTutorial Progress Tracking Service Tests');
console.log('=========================================');

// ---- recordStepComplete validation ----
console.log('\n  recordStepComplete - validation');
setup();

test('rejects invalid characterId (0)', () => {
  const r = tutorialProgressService.recordStepComplete(0, 'step1');
  assertFalse(r.success, 'should fail');
  assertTrue(r.error.includes('characterId'), 'error mentions characterId');
});

test('rejects invalid characterId (string)', () => {
  const r = tutorialProgressService.recordStepComplete('1', 'step1');
  assertFalse(r.success, 'should fail');
});

test('rejects invalid characterId (float)', () => {
  const r = tutorialProgressService.recordStepComplete(1.5, 'step1');
  assertFalse(r.success, 'should fail');
});

test('rejects empty questId', () => {
  const r = tutorialProgressService.recordStepComplete(1, '');
  assertFalse(r.success, 'should fail');
  assertTrue(r.error.includes('questId'), 'error mentions questId');
});

test('rejects non-tutorial questId', () => {
  const r = tutorialProgressService.recordStepComplete(1, 'unknown-quest-id');
  assertFalse(r.success, 'should fail');
  assertTrue(r.error.includes('not a tutorial step'), 'error mentions step');
});

// ---- recordStepComplete success ----
console.log('\n  recordStepComplete - success');
setup();
const stepIds = tutorialQuestService.getTutorialStepIds();

test('records a valid step completion', () => {
  const r = tutorialProgressService.recordStepComplete(1, stepIds[0]);
  assertTrue(r.success, 'should succeed');
  assertEqual(r.characterId, 1, 'characterId matches');
  assertEqual(r.questId, stepIds[0], 'questId matches');
});

test('records the same step twice without error (idempotent)', () => {
  const r = tutorialProgressService.recordStepComplete(1, stepIds[0]);
  assertTrue(r.success, 'second record should succeed');
});

test('records different steps for same character', () => {
  const r = tutorialProgressService.recordStepComplete(1, stepIds[1]);
  assertTrue(r.success, 'should succeed');
});

test('records steps independently per character', () => {
  tutorialProgressService.recordStepComplete(2, stepIds[0]);
  const r1 = tutorialProgressService.getProgress(1);
  const r2 = tutorialProgressService.getProgress(2);
  assertEqual(r1.progress.stepsCompleted, 2, 'char 1 has 2 steps');
  assertEqual(r2.progress.stepsCompleted, 1, 'char 2 has 1 step');
});

// ---- getProgress validation ----
console.log('\n  getProgress - validation');
setup();

test('rejects invalid characterId', () => {
  const r = tutorialProgressService.getProgress(-1);
  assertFalse(r.success, 'should fail');
});

test('rejects invalid completedQuestIds type', () => {
  const r = tutorialProgressService.getProgress(1, { completedQuestIds: 'bad' });
  assertFalse(r.success, 'should fail');
  assertTrue(r.error.includes('completedQuestIds'), 'error mentions completedQuestIds');
});

test('fails if tutorial not initialized', () => {
  tutorialQuestService.reset();
  const r = tutorialProgressService.getProgress(1);
  assertFalse(r.success, 'should fail');
  assertTrue(r.error.includes('not initialized'), 'error mentions not initialized');
  // re-init for subsequent tests
  tutorialQuestService.initializeTutorialChain();
});

// ---- getProgress - fresh character ----
console.log('\n  getProgress - fresh character (no steps done)');
setup();

test('returns success for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertTrue(r.success, 'should succeed');
});

test('stepsCompleted is 0 for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertEqual(r.progress.stepsCompleted, 0, 'stepsCompleted');
});

test('totalSteps equals 5', () => {
  const r = tutorialProgressService.getProgress(99);
  assertEqual(r.progress.totalSteps, 5, 'totalSteps');
});

test('percentComplete is 0 for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertEqual(r.progress.percentComplete, 0, 'percentComplete');
});

test('isComplete is false for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertFalse(r.progress.isComplete, 'isComplete');
});

test('currentStep is 1 for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertEqual(r.progress.currentStep, 1, 'currentStep');
});

test('rewardClaimed is false for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  assertFalse(r.progress.rewardClaimed, 'rewardClaimed');
});

test('steps array has 5 entries', () => {
  const r = tutorialProgressService.getProgress(99);
  assertArray(r.progress.steps, 'steps');
  assertEqual(r.progress.steps.length, 5, 'steps length');
});

test('all steps are not completed for fresh character', () => {
  const r = tutorialProgressService.getProgress(99);
  const allFalse = r.progress.steps.every(s => !s.completed);
  assertTrue(allFalse, 'all steps not completed');
});

test('step entries have stepNumber, questId, title, completed', () => {
  const r = tutorialProgressService.getProgress(99);
  const step = r.progress.steps[0];
  assertEqual(step.stepNumber, 1, 'stepNumber');
  assertEqual(step.questId, stepIds[0], 'questId');
  assertTrue(typeof step.title === 'string' && step.title.length > 0, 'title present');
  assertFalse(step.completed, 'completed false');
});

// ---- getProgress - partial progress ----
console.log('\n  getProgress - partial progress');
setup();

test('reflects in-memory recorded steps', () => {
  tutorialProgressService.recordStepComplete(10, stepIds[0]);
  tutorialProgressService.recordStepComplete(10, stepIds[1]);
  const r = tutorialProgressService.getProgress(10);
  assertEqual(r.progress.stepsCompleted, 2, 'stepsCompleted');
});

test('currentStep advances past completed steps', () => {
  const r = tutorialProgressService.getProgress(10);
  assertEqual(r.progress.currentStep, 3, 'currentStep should be 3');
});

test('percentComplete is 40 with 2 of 5 done', () => {
  const r = tutorialProgressService.getProgress(10);
  assertEqual(r.progress.percentComplete, 40, 'percentComplete');
});

test('step.completed flags are correct', () => {
  const r = tutorialProgressService.getProgress(10);
  assertTrue(r.progress.steps[0].completed, 'step 1 done');
  assertTrue(r.progress.steps[1].completed, 'step 2 done');
  assertFalse(r.progress.steps[2].completed, 'step 3 not done');
});

// ---- getProgress - with completedQuestIds override ----
console.log('\n  getProgress - completedQuestIds override');
setup();

test('accepts completedQuestIds from DB and reflects them', () => {
  const r = tutorialProgressService.getProgress(20, { completedQuestIds: [stepIds[0], stepIds[1], stepIds[2]] });
  assertTrue(r.success, 'should succeed');
  assertEqual(r.progress.stepsCompleted, 3, 'stepsCompleted');
  assertEqual(r.progress.percentComplete, 60, 'percentComplete');
});

test('merges DB completedQuestIds into in-memory state', () => {
  // already called above with char 20 having 3 steps
  const r = tutorialProgressService.getProgress(20);
  assertEqual(r.progress.stepsCompleted, 3, 'in-memory reflects merged state');
});

test('ignores non-tutorial quest IDs in completedQuestIds', () => {
  const r = tutorialProgressService.getProgress(21, { completedQuestIds: ['not-a-step', stepIds[0]] });
  assertEqual(r.progress.stepsCompleted, 1, 'only tutorial steps counted');
});

// ---- getProgress - full completion ----
console.log('\n  getProgress - complete tutorial');
setup();

test('isComplete is true when all 5 steps done', () => {
  for (const id of stepIds) tutorialProgressService.recordStepComplete(30, id);
  const r = tutorialProgressService.getProgress(30);
  assertTrue(r.progress.isComplete, 'isComplete');
});

test('percentComplete is 100 when all done', () => {
  const r = tutorialProgressService.getProgress(30);
  assertEqual(r.progress.percentComplete, 100, 'percentComplete');
});

test('currentStep is null when all done', () => {
  const r = tutorialProgressService.getProgress(30);
  assertNull(r.progress.currentStep, 'currentStep');
});

test('currentStepTitle is null when all done', () => {
  const r = tutorialProgressService.getProgress(30);
  assertNull(r.progress.currentStepTitle, 'currentStepTitle');
});

test('all step.completed flags are true when done', () => {
  const r = tutorialProgressService.getProgress(30);
  const allDone = r.progress.steps.every(s => s.completed);
  assertTrue(allDone, 'all steps completed');
});

// ---- rewardClaimed reflection ----
console.log('\n  getProgress - rewardClaimed');
setup();

test('rewardClaimed is false before claiming', () => {
  for (const id of stepIds) tutorialProgressService.recordStepComplete(40, id);
  const r = tutorialProgressService.getProgress(40);
  assertFalse(r.progress.rewardClaimed, 'not yet claimed');
});

test('rewardClaimed is true after claiming reward', () => {
  tutorialCompletionRewardService.grantCompletionReward(40, { skipCompletionCheck: true });
  const r = tutorialProgressService.getProgress(40);
  assertTrue(r.progress.rewardClaimed, 'reward claimed');
});

// ---- isTutorialComplete ----
console.log('\n  isTutorialComplete');
setup();

test('returns false for invalid characterId', () => {
  assertFalse(tutorialProgressService.isTutorialComplete(0), 'invalid id');
});

test('returns false for fresh character', () => {
  assertFalse(tutorialProgressService.isTutorialComplete(50), 'fresh');
});

test('returns false for partial progress', () => {
  tutorialProgressService.recordStepComplete(50, stepIds[0]);
  assertFalse(tutorialProgressService.isTutorialComplete(50), 'partial');
});

test('returns true when all steps done (in-memory)', () => {
  for (const id of stepIds) tutorialProgressService.recordStepComplete(51, id);
  assertTrue(tutorialProgressService.isTutorialComplete(51), 'complete');
});

test('returns true via completedQuestIds override', () => {
  assertTrue(tutorialProgressService.isTutorialComplete(52, { completedQuestIds: stepIds }), 'override complete');
});

// ---- formatProgress ----
console.log('\n  formatProgress');
setup();

test('returns unavailable string for invalid characterId', () => {
  const s = tutorialProgressService.formatProgress(-1);
  assertTrue(s.includes('unavailable'), 'unavailable message');
});

test('includes step counts for incomplete progress', () => {
  tutorialProgressService.recordStepComplete(60, stepIds[0]);
  const s = tutorialProgressService.formatProgress(60);
  assertTrue(s.includes('1/5'), '1/5 steps');
  assertTrue(s.includes('20%'), '20%');
});

test('includes "Complete" when all done', () => {
  for (const id of stepIds) tutorialProgressService.recordStepComplete(61, id);
  const s = tutorialProgressService.formatProgress(61);
  assertTrue(s.includes('Complete'), 'Complete in message');
});

test('mentions unclaimed reward when complete and not yet claimed', () => {
  const s = tutorialProgressService.formatProgress(61);
  assertTrue(s.includes('not yet claimed'), 'not yet claimed');
});

test('mentions claimed reward after claiming', () => {
  tutorialCompletionRewardService.grantCompletionReward(61, { skipCompletionCheck: true });
  const s = tutorialProgressService.formatProgress(61);
  assertTrue(s.includes('reward claimed'), 'reward claimed');
});

// ---- reset ----
console.log('\n  reset');
setup();

test('reset clears all character progress', () => {
  tutorialProgressService.recordStepComplete(70, stepIds[0]);
  tutorialProgressService.reset();
  const r = tutorialProgressService.getProgress(70);
  assertEqual(r.progress.stepsCompleted, 0, 'cleared after reset');
});

// ==========================================
// Summary
// ==========================================

console.log(`\n  ${testsPassed} passed, ${testsFailed} failed\n`);
if (testsFailed > 0) process.exit(1);
