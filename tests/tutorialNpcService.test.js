/**
 * Tests for Tutorial NPC Service
 * Covers: initializeTutorialNpcDialogues, getDialogueForPlayer,
 *         getGreetingDialogueId, getStepDialogueIds, getCompletionDialogueId,
 *         isInitialized, reset
 */

const tutorialNpcService = require('../server/services/tutorialNpcService');
const npcDialogueService = require('../server/services/npcDialogueService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Reset both services before each group
function resetAll() {
  tutorialNpcService.reset();
  npcDialogueService.reset();
}

// ==========================================
// Pre-init state
// ==========================================

test('isInitialized returns false before initialization', () => {
  resetAll();
  assert(!tutorialNpcService.isInitialized(), 'Should not be initialized');
});

test('getGreetingDialogueId returns null before initialization', () => {
  resetAll();
  assert(tutorialNpcService.getGreetingDialogueId() === null, 'Should be null');
});

test('getStepDialogueIds returns empty array before initialization', () => {
  resetAll();
  const ids = tutorialNpcService.getStepDialogueIds();
  assert(Array.isArray(ids), 'Should be array');
  assertEqual(ids.length, 0, 'Should be empty');
});

test('getCompletionDialogueId returns null before initialization', () => {
  resetAll();
  assert(tutorialNpcService.getCompletionDialogueId() === null, 'Should be null');
});

test('getDialogueForPlayer returns error before initialization', () => {
  resetAll();
  const result = tutorialNpcService.getDialogueForPlayer([], []);
  assert(!result.success, 'Should fail');
  assert(typeof result.error === 'string', 'Should have error message');
});

// ==========================================
// Initialization
// ==========================================

test('initializeTutorialNpcDialogues succeeds', () => {
  resetAll();
  const result = tutorialNpcService.initializeTutorialNpcDialogues();
  assert(result.success, `Init failed: ${result.error}`);
});

test('initializeTutorialNpcDialogues registers greeting dialogue', () => {
  resetAll();
  const result = tutorialNpcService.initializeTutorialNpcDialogues();
  assert(result.success, `Init failed: ${result.error}`);
  assert(typeof result.greetingDialogueId === 'string', 'greetingDialogueId should be a string');
  assert(result.greetingDialogueId.length > 0, 'greetingDialogueId should not be empty');
});

test('initializeTutorialNpcDialogues registers 5 step dialogues', () => {
  resetAll();
  const result = tutorialNpcService.initializeTutorialNpcDialogues();
  assert(result.success, `Init failed: ${result.error}`);
  assertEqual(result.stepDialogueIds.length, 5, 'Should have 5 step dialogue IDs');
});

test('initializeTutorialNpcDialogues registers completion dialogue', () => {
  resetAll();
  const result = tutorialNpcService.initializeTutorialNpcDialogues();
  assert(result.success, `Init failed: ${result.error}`);
  assert(typeof result.completionDialogueId === 'string', 'completionDialogueId should be a string');
});

test('isInitialized returns true after initialization', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  assert(tutorialNpcService.isInitialized(), 'Should be initialized');
});

test('all dialogue IDs are unique', () => {
  resetAll();
  const result = tutorialNpcService.initializeTutorialNpcDialogues();
  assert(result.success, `Init failed: ${result.error}`);
  const allIds = [result.greetingDialogueId, ...result.stepDialogueIds, result.completionDialogueId];
  const unique = new Set(allIds);
  assertEqual(unique.size, allIds.length, 'All dialogue IDs should be unique');
});

// ==========================================
// Registered dialogues are retrievable
// ==========================================

test('greeting dialogue is retrievable from npcDialogueService', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const id = tutorialNpcService.getGreetingDialogueId();
  const result = npcDialogueService.getDialogue(id);
  assert(result.success, `Dialogue not found: ${result.reason}`);
});

test('each step dialogue is retrievable from npcDialogueService', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  for (let i = 0; i < ids.length; i++) {
    const result = npcDialogueService.getDialogue(ids[i]);
    assert(result.success, `Step ${i + 1} dialogue not found: ${result.reason}`);
  }
});

test('completion dialogue is retrievable from npcDialogueService', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const id = tutorialNpcService.getCompletionDialogueId();
  const result = npcDialogueService.getDialogue(id);
  assert(result.success, `Dialogue not found: ${result.reason}`);
});

test('all dialogues belong to TUTORIAL_GUIDE_NPC_ID', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const allIds = [
    tutorialNpcService.getGreetingDialogueId(),
    ...tutorialNpcService.getStepDialogueIds(),
    tutorialNpcService.getCompletionDialogueId()
  ];
  for (const id of allIds) {
    const result = npcDialogueService.getDialogue(id);
    assert(result.success, `Dialogue ${id} not found`);
    assertEqual(result.dialogue.npcId, tutorialNpcService.TUTORIAL_GUIDE_NPC_ID, `Dialogue ${id} should belong to tutorial guide NPC`);
  }
});

// ==========================================
// getDialogueForPlayer
// ==========================================

test('getDialogueForPlayer with no tutorial IDs returns greeting phase', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const result = tutorialNpcService.getDialogueForPlayer([], []);
  assert(result.success, `Failed: ${result.error}`);
  assertEqual(result.phase, 'greeting', 'Should be greeting phase');
  assertEqual(result.dialogueId, tutorialNpcService.getGreetingDialogueId(), 'Should return greeting dialogue');
});

test('getDialogueForPlayer with no completed quests returns step_1', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const stepIds = ['q1', 'q2', 'q3', 'q4', 'q5'];
  const result = tutorialNpcService.getDialogueForPlayer([], stepIds);
  assert(result.success, `Failed: ${result.error}`);
  assertEqual(result.phase, 'step_1', 'Should be step_1 phase');
  assertEqual(result.dialogueId, tutorialNpcService.getStepDialogueIds()[0], 'Should return step 1 dialogue');
});

test('getDialogueForPlayer with step 1 complete returns step_2', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const stepIds = ['q1', 'q2', 'q3', 'q4', 'q5'];
  const result = tutorialNpcService.getDialogueForPlayer(['q1'], stepIds);
  assert(result.success, `Failed: ${result.error}`);
  assertEqual(result.phase, 'step_2', 'Should be step_2 phase');
  assertEqual(result.dialogueId, tutorialNpcService.getStepDialogueIds()[1], 'Should return step 2 dialogue');
});

test('getDialogueForPlayer with steps 1-3 complete returns step_4', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const stepIds = ['q1', 'q2', 'q3', 'q4', 'q5'];
  const result = tutorialNpcService.getDialogueForPlayer(['q1', 'q2', 'q3'], stepIds);
  assert(result.success, `Failed: ${result.error}`);
  assertEqual(result.phase, 'step_4', 'Should be step_4 phase');
});

test('getDialogueForPlayer with all steps complete returns complete phase', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const stepIds = ['q1', 'q2', 'q3', 'q4', 'q5'];
  const result = tutorialNpcService.getDialogueForPlayer(['q1', 'q2', 'q3', 'q4', 'q5'], stepIds);
  assert(result.success, `Failed: ${result.error}`);
  assertEqual(result.phase, 'complete', 'Should be complete phase');
  assertEqual(result.dialogueId, tutorialNpcService.getCompletionDialogueId(), 'Should return completion dialogue');
});

// ==========================================
// Dialogue tree structure
// ==========================================

test('greeting dialogue root node has choices', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const id = tutorialNpcService.getGreetingDialogueId();
  const result = npcDialogueService.getDialogue(id);
  const root = result.dialogue.nodes[result.dialogue.rootNodeId];
  assert(root.choices.length > 0, 'Greeting root node should have choices');
});

test('each step dialogue root node has choices', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  for (let i = 0; i < ids.length; i++) {
    const result = npcDialogueService.getDialogue(ids[i]);
    const root = result.dialogue.nodes[result.dialogue.rootNodeId];
    assert(root.choices.length > 0, `Step ${i + 1} root node should have choices`);
  }
});

test('step 1 dialogue root text mentions look command', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  const result = npcDialogueService.getDialogue(ids[0]);
  const root = result.dialogue.nodes[result.dialogue.rootNodeId];
  assert(root.text.toLowerCase().includes('look'), 'Step 1 should mention the look command');
});

test('step 2 dialogue root text mentions examine command', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  const result = npcDialogueService.getDialogue(ids[1]);
  const root = result.dialogue.nodes[result.dialogue.rootNodeId];
  assert(root.text.toLowerCase().includes('examine'), 'Step 2 should mention the examine command');
});

test('step 3 dialogue root text mentions take command', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  const result = npcDialogueService.getDialogue(ids[2]);
  const root = result.dialogue.nodes[result.dialogue.rootNodeId];
  assert(root.text.toLowerCase().includes('take'), 'Step 3 should mention the take command');
});

test('step 4 dialogue root text mentions attack command', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  const result = npcDialogueService.getDialogue(ids[3]);
  const root = result.dialogue.nodes[result.dialogue.rootNodeId];
  assert(root.text.toLowerCase().includes('attack'), 'Step 4 should mention the attack command');
});

test('step 5 dialogue tree can be fully traversed via conversation', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  const ids = tutorialNpcService.getStepDialogueIds();
  const dialogueId = ids[4]; // step 5

  // Start conversation
  const startResult = npcDialogueService.startConversation(1, 'npc_tutorial_1', dialogueId);
  assert(startResult.success, `Failed to start conversation: ${startResult.reason}`);
  assert(startResult.node.choices.length > 0, 'Root node should have choices');

  // Pick first choice
  const firstChoice = startResult.node.choices[0];
  const advanceResult = npcDialogueService.makeChoice(1, 'npc_tutorial_1', firstChoice.id);
  assert(advanceResult.success, `Failed to make choice: ${advanceResult.reason}`);
});

// ==========================================
// Reset
// ==========================================

test('reset clears all state', () => {
  resetAll();
  tutorialNpcService.initializeTutorialNpcDialogues();
  assert(tutorialNpcService.isInitialized(), 'Should be initialized before reset');

  tutorialNpcService.reset();
  assert(!tutorialNpcService.isInitialized(), 'Should not be initialized after reset');
  assert(tutorialNpcService.getGreetingDialogueId() === null, 'greetingDialogueId should be null after reset');
  assertEqual(tutorialNpcService.getStepDialogueIds().length, 0, 'stepDialogueIds should be empty after reset');
  assert(tutorialNpcService.getCompletionDialogueId() === null, 'completionDialogueId should be null after reset');
});

// ==========================================
// Summary
// ==========================================

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
