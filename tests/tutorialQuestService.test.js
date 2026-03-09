/**
 * Tutorial Quest Service Tests
 */

const questService = require('../server/services/questService');
const tutorialQuestService = require('../server/services/tutorialQuestService');

// Test utilities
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
  if (!value) {
    throw new Error(`${message}: expected truthy value but got "${value}"`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy value but got "${value}"`);
  }
}

// Reset state before tests
questService.reset();
tutorialQuestService.reset();

console.log('\nTutorial Quest Service Tests');
console.log('============================');

// --- Step definitions ---
console.log('\n  Step Definitions');

test('getTutorialStepDefinitions returns 5 steps', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  assertEqual(defs.length, 5, 'Should have 5 tutorial steps');
});

test('Step 1 is of type explore', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  assertEqual(defs[0].type, 'explore', 'Step 1 type');
});

test('Step 3 is of type collect', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  assertEqual(defs[2].type, 'collect', 'Step 3 type');
});

test('Step 4 is of type kill', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  assertEqual(defs[3].type, 'kill', 'Step 4 type');
});

test('Step 5 is of type deliver', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  assertEqual(defs[4].type, 'deliver', 'Step 5 type');
});

test('All steps have sortOrder 1-5', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  for (let i = 0; i < defs.length; i++) {
    assertEqual(defs[i].sortOrder, i + 1, `Step ${i + 1} sortOrder`);
  }
});

test('All steps have at least one objective', () => {
  const defs = tutorialQuestService.getTutorialStepDefinitions();
  for (let i = 0; i < defs.length; i++) {
    assertTrue(Array.isArray(defs[i].objectives) && defs[i].objectives.length > 0, `Step ${i + 1} has objectives`);
  }
});

// --- Before initialization ---
console.log('\n  Before Initialization');

test('getTutorialStepIds returns empty array before init', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  assertEqual(ids.length, 0, 'Should be empty before init');
});

test('getTutorialSteps fails before init', () => {
  const result = tutorialQuestService.getTutorialSteps();
  assertFalse(result.success, 'Should fail before init');
});

test('isTutorialComplete returns false before init', () => {
  const complete = tutorialQuestService.isTutorialComplete([]);
  assertFalse(complete, 'Should not be complete before init');
});

test('getNextTutorialStep returns nulls before init', () => {
  const next = tutorialQuestService.getNextTutorialStep([]);
  assertEqual(next.stepId, null, 'stepId should be null');
  assertEqual(next.stepNumber, null, 'stepNumber should be null');
  assertEqual(next.quest, null, 'quest should be null');
});

// --- Initialization ---
console.log('\n  Chain Initialization');

let initResult;
test('initializeTutorialChain succeeds', () => {
  initResult = tutorialQuestService.initializeTutorialChain();
  assertTrue(initResult.success, 'Should succeed');
});

test('initializeTutorialChain returns 5 step IDs', () => {
  assertEqual(initResult.stepIds.length, 5, 'Should return 5 step IDs');
});

test('All step IDs are unique strings', () => {
  const ids = initResult.stepIds;
  const unique = new Set(ids);
  assertEqual(unique.size, 5, 'All IDs should be unique');
  for (const id of ids) {
    assertTrue(typeof id === 'string', 'ID should be a string');
  }
});

test('getTutorialStepIds returns 5 IDs after init', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  assertEqual(ids.length, 5, 'Should return 5 IDs');
});

// --- Quest service registration ---
console.log('\n  Quest Registration');

test('All tutorial steps are in quest registry', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  for (const id of ids) {
    const result = questService.getQuestById(id);
    assertTrue(result.success, `Quest ${id} should be in registry`);
  }
});

test('Steps have correct titles', () => {
  const steps = tutorialQuestService.getTutorialSteps();
  assertTrue(steps.success, 'getTutorialSteps should succeed');
  assertEqual(steps.steps.length, 5, 'Should have 5 steps');
  assertTrue(steps.steps[0].title.includes('First Steps'), 'Step 1 title');
  assertTrue(steps.steps[4].title.includes('Ready for Adventure'), 'Step 5 title');
});

test('Step 2 has step 1 as prerequisite', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  const step2 = questService.getQuestById(ids[1]);
  assertTrue(step2.success, 'Step 2 should be found');
  assertTrue(step2.quest.requirements.prerequisiteQuests.includes(ids[0]), 'Step 2 prereq should be step 1 ID');
});

test('Step 3 has step 2 as prerequisite', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  const step3 = questService.getQuestById(ids[2]);
  assertTrue(step3.success, 'Step 3 should be found');
  assertTrue(step3.quest.requirements.prerequisiteQuests.includes(ids[1]), 'Step 3 prereq should be step 2 ID');
});

test('Step 4 has step 3 as prerequisite', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  const step4 = questService.getQuestById(ids[3]);
  assertTrue(step4.success, 'Step 4 should be found');
  assertTrue(step4.quest.requirements.prerequisiteQuests.includes(ids[2]), 'Step 4 prereq should be step 3 ID');
});

test('Step 5 has step 4 as prerequisite', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  const step5 = questService.getQuestById(ids[4]);
  assertTrue(step5.success, 'Step 5 should be found');
  assertTrue(step5.quest.requirements.prerequisiteQuests.includes(ids[3]), 'Step 5 prereq should be step 4 ID');
});

test('Step 1 has no prerequisites', () => {
  const ids = tutorialQuestService.getTutorialStepIds();
  const step1 = questService.getQuestById(ids[0]);
  assertTrue(step1.success, 'Step 1 should be found');
  assertEqual(step1.quest.requirements.prerequisiteQuests.length, 0, 'Step 1 should have no prereqs');
});

// --- Completion tracking ---
console.log('\n  Completion Tracking');

const stepIds = tutorialQuestService.getTutorialStepIds();

test('isTutorialComplete false when no quests completed', () => {
  assertFalse(tutorialQuestService.isTutorialComplete([]), 'Should not be complete');
});

test('isTutorialComplete false when partially completed', () => {
  assertFalse(tutorialQuestService.isTutorialComplete([stepIds[0], stepIds[1]]), 'Partial completion should be false');
});

test('isTutorialComplete true when all 5 steps completed', () => {
  assertTrue(tutorialQuestService.isTutorialComplete([...stepIds]), 'All steps complete should be true');
});

// --- Next step ---
console.log('\n  Next Step Navigation');

test('getNextTutorialStep returns step 1 when none completed', () => {
  const next = tutorialQuestService.getNextTutorialStep([]);
  assertEqual(next.stepId, stepIds[0], 'Should return step 1 ID');
  assertEqual(next.stepNumber, 1, 'Should be step number 1');
  assertTrue(next.quest !== null, 'Quest should be non-null');
});

test('getNextTutorialStep returns step 3 when steps 1+2 completed', () => {
  const next = tutorialQuestService.getNextTutorialStep([stepIds[0], stepIds[1]]);
  assertEqual(next.stepId, stepIds[2], 'Should return step 3 ID');
  assertEqual(next.stepNumber, 3, 'Should be step number 3');
});

test('getNextTutorialStep returns null when all complete', () => {
  const next = tutorialQuestService.getNextTutorialStep([...stepIds]);
  assertEqual(next.stepId, null, 'Should return null when all done');
  assertEqual(next.stepNumber, null, 'stepNumber should be null');
});

// --- Rewards ---
console.log('\n  Rewards');

test('Steps have increasing experience rewards', () => {
  const steps = tutorialQuestService.getTutorialSteps().steps;
  for (let i = 1; i < steps.length; i++) {
    assertTrue(
      steps[i].rewards.experience >= steps[i - 1].rewards.experience,
      `Step ${i + 1} XP (${steps[i].rewards.experience}) >= step ${i} XP (${steps[i - 1].rewards.experience})`
    );
  }
});

test('Final step has highest experience reward', () => {
  const steps = tutorialQuestService.getTutorialSteps().steps;
  const lastXp = steps[4].rewards.experience;
  assertTrue(lastXp >= 200, `Final step XP ${lastXp} should be >= 200`);
});

// --- Summary ---
console.log('\n============================');
console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);
console.log('============================\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
