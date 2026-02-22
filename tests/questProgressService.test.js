/**
 * Tests for Quest Progress Service
 * Covers: updateObjectiveProgress, processGameEvent, getQuestProgress, getQuestProgressById
 */

const questService = require('../server/services/questService');
const questAcceptanceService = require('../server/services/questAcceptanceService');
const questProgressService = require('../server/services/questProgressService');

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

function resetAll() {
  questService.reset();
  questAcceptanceService.reset();
  questProgressService.reset();
}

// Helper: add a kill quest and accept it for characterId
function setupActiveQuest(characterId = 1, targetName = 'goblin', required = 5) {
  const r = questService.addQuest({
    title: `Kill ${targetName}`,
    description: `Kill ${required} ${targetName}s.`,
    type: 'kill',
    objectives: [{ type: 'kill', target: targetName, required, description: `Kill ${targetName}s` }]
  });
  if (!r.success) throw new Error(`addQuest failed: ${r.error}`);
  const accepted = questAcceptanceService.acceptQuest(characterId, r.questId);
  if (!accepted.success) throw new Error(`acceptQuest failed: ${accepted.error}`);
  return { questId: r.questId, objectiveId: 1 };
}

// Helper: add a multi-objective quest and accept it
function setupMultiObjectiveQuest(characterId = 1) {
  const r = questService.addQuest({
    title: 'Multi Quest',
    description: 'Kill and collect.',
    type: 'kill',
    objectives: [
      { type: 'kill', target: 'goblin', required: 3, description: 'Kill goblins' },
      { type: 'collect', target: 'herb', required: 5, description: 'Gather herbs' }
    ]
  });
  if (!r.success) throw new Error(`addQuest failed: ${r.error}`);
  const accepted = questAcceptanceService.acceptQuest(characterId, r.questId);
  if (!accepted.success) throw new Error(`acceptQuest failed: ${accepted.error}`);
  return r.questId;
}

console.log('\n=== Quest Progress Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports PROGRESS_RESULTS', () => {
  const r = questProgressService.PROGRESS_RESULTS;
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.OBJECTIVE_NOT_FOUND === 'objective_not_found');
  assert(r.INVALID_PROGRESS === 'invalid_progress');
  assert(r.QUEST_ALREADY_COMPLETE === 'quest_already_complete');
});

test('exports PROGRESS_EVENTS', () => {
  const e = questProgressService.PROGRESS_EVENTS;
  assert(e.OBJECTIVE_PROGRESS === 'objective_progress');
  assert(e.OBJECTIVE_COMPLETED === 'objective_completed');
  assert(e.QUEST_COMPLETED === 'quest_completed');
});

test('exports all required functions', () => {
  const fns = ['updateObjectiveProgress', 'processGameEvent', 'getQuestProgress',
    'getQuestProgressById', 'reset', 'on', 'off'];
  for (const fn of fns) assert(typeof questProgressService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// updateObjectiveProgress
// ==========================================
console.log('\n--- updateObjectiveProgress Tests ---');

test('increments objective progress by 1', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 5);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(r.success, r.error);
  assertEqual(r.objective.current, 1);
  assert(!r.objectiveCompleted);
  assert(!r.questCompleted);
});

test('increments by custom amount', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 10);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 3);
  assert(r.success, r.error);
  assertEqual(r.objective.current, 3);
});

test('caps progress at required', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 5);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 100);
  assert(r.success, r.error);
  assertEqual(r.objective.current, 5);
  assert(r.objectiveCompleted);
});

test('marks objective complete when reaching required', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 3);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 2);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(r.objectiveCompleted);
  assert(r.objective.completed === true);
});

test('single-objective quest completes when objective completes', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 2);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(r.questCompleted);
});

test('emits OBJECTIVE_PROGRESS event', () => {
  resetAll();
  let fired = false;
  questProgressService.on(questProgressService.PROGRESS_EVENTS.OBJECTIVE_PROGRESS, () => { fired = true; });
  const { questId, objectiveId } = setupActiveQuest();
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(fired);
});

test('emits OBJECTIVE_COMPLETED event when objective done', () => {
  resetAll();
  let fired = false;
  questProgressService.on(questProgressService.PROGRESS_EVENTS.OBJECTIVE_COMPLETED, () => { fired = true; });
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 1);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(fired);
});

test('emits QUEST_COMPLETED event when all objectives done', () => {
  resetAll();
  let fired = false;
  questProgressService.on(questProgressService.PROGRESS_EVENTS.QUEST_COMPLETED, () => { fired = true; });
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 1);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(fired);
});

test('already completed objective returns success (no-op)', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 1);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  assert(r.success);
  assert(!r.objectiveCompleted);
});

test('fails when quest already complete', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 1);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 1);
  // Mark quest complete in acceptance service
  questAcceptanceService.markQuestCompleted(1, questId);
  // Try to add more progress
  const questId2 = setupActiveQuest(1, 'orc', 1).questId;
  // Now try to update the removed quest
  const r = questProgressService.updateObjectiveProgress(1, questId, 1, 1);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.QUEST_NOT_FOUND);
});

test('fails for unknown objective ID', () => {
  resetAll();
  const { questId } = setupActiveQuest();
  const r = questProgressService.updateObjectiveProgress(1, questId, 99, 1);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.OBJECTIVE_NOT_FOUND);
});

test('fails for invalid amount (0)', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest();
  const r = questProgressService.updateObjectiveProgress(1, questId, objectiveId, 0);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.INVALID_PROGRESS);
});

test('fails for inactive quest', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest();
  const r = questProgressService.updateObjectiveProgress(1, 'quest_99999', objectiveId, 1);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.QUEST_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  resetAll();
  const r = questProgressService.updateObjectiveProgress(0, 'quest_1', 1, 1);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// processGameEvent
// ==========================================
console.log('\n--- processGameEvent Tests ---');

test('auto-progresses matching quest objective', () => {
  resetAll();
  const { questId } = setupActiveQuest(1, 'goblin', 5);
  const r = questProgressService.processGameEvent(1, 'kill', 'goblin');
  assert(r.success, r.error);
  assertEqual(r.updates.length, 1);
  assertEqual(r.updates[0].questId, questId);
});

test('returns empty updates when no matching quests', () => {
  resetAll();
  setupActiveQuest(1, 'goblin', 5);
  const r = questProgressService.processGameEvent(1, 'kill', 'orc'); // wrong target
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('auto-completes quest when final objective met', () => {
  resetAll();
  setupActiveQuest(1, 'goblin', 1);
  const r = questProgressService.processGameEvent(1, 'kill', 'goblin');
  assertEqual(r.updates[0].questCompleted, true);
});

test('progresses multiple matching quests at once', () => {
  resetAll();
  setupActiveQuest(1, 'goblin', 5);
  const r2 = questService.addQuest({
    title: 'More Goblins',
    description: 'Kill more goblins.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 3, description: 'Kill goblins' }]
  });
  questAcceptanceService.acceptQuest(1, r2.questId);
  const r = questProgressService.processGameEvent(1, 'kill', 'goblin');
  assert(r.success);
  assertEqual(r.updates.length, 2);
});

test('does not progress wrong event type', () => {
  resetAll();
  setupActiveQuest(1, 'goblin', 5);
  const r = questProgressService.processGameEvent(1, 'collect', 'goblin');
  assertEqual(r.updates.length, 0);
});

test('returns empty for character with no active quests', () => {
  resetAll();
  const r = questProgressService.processGameEvent(99, 'kill', 'goblin');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('fails for invalid character ID', () => {
  resetAll();
  const r = questProgressService.processGameEvent(0, 'kill', 'goblin');
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// getQuestProgress
// ==========================================
console.log('\n--- getQuestProgress Tests ---');

test('returns progress for all active quests', () => {
  resetAll();
  setupActiveQuest(1, 'goblin', 5);
  setupActiveQuest(1, 'orc', 3);
  const r = questProgressService.getQuestProgress(1);
  assert(r.success, r.error);
  assertEqual(r.quests.length, 2);
});

test('shows objective progress', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 5);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 3);
  const r = questProgressService.getQuestProgress(1);
  assertEqual(r.quests[0].objectives[0].current, 3);
  assertEqual(r.quests[0].completedObjectives, 0);
});

test('shows isComplete when all objectives done', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 2);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 2);
  const r = questProgressService.getQuestProgress(1);
  assert(r.quests[0].isComplete === true);
});

test('returns empty quests list for character with no active quests', () => {
  resetAll();
  const r = questProgressService.getQuestProgress(99);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('fails for invalid character ID', () => {
  resetAll();
  const r = questProgressService.getQuestProgress(0);
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// getQuestProgressById
// ==========================================
console.log('\n--- getQuestProgressById Tests ---');

test('returns progress for specific quest', () => {
  resetAll();
  const { questId, objectiveId } = setupActiveQuest(1, 'goblin', 5);
  questProgressService.updateObjectiveProgress(1, questId, objectiveId, 2);
  const r = questProgressService.getQuestProgressById(1, questId);
  assert(r.success, r.error);
  assertEqual(r.quest.questId, questId);
  assertEqual(r.quest.objectives[0].current, 2);
  assertEqual(r.quest.completedObjectives, 0);
  assertEqual(r.quest.totalObjectives, 1);
});

test('fails for inactive quest', () => {
  resetAll();
  const r = questProgressService.getQuestProgressById(1, 'quest_99999');
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.QUEST_NOT_FOUND);
});

test('fails for invalid character ID', () => {
  resetAll();
  const r = questProgressService.getQuestProgressById(0, 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, questProgressService.PROGRESS_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// Multi-objective quest
// ==========================================
console.log('\n--- Multi-Objective Tests ---');

test('only completes quest when all objectives done', () => {
  resetAll();
  const questId = setupMultiObjectiveQuest(1);
  // Complete first objective
  const r1 = questProgressService.updateObjectiveProgress(1, questId, 1, 3);
  assert(r1.objectiveCompleted);
  assert(!r1.questCompleted);
  // Complete second objective
  const r2 = questProgressService.updateObjectiveProgress(1, questId, 2, 5);
  assert(r2.objectiveCompleted);
  assert(r2.questCompleted);
});

test('processGameEvent handles multiple objective types in same quest', () => {
  resetAll();
  const questId = setupMultiObjectiveQuest(1);
  questProgressService.processGameEvent(1, 'kill', 'goblin', 3);
  questProgressService.processGameEvent(1, 'collect', 'herb', 5);
  const r = questProgressService.getQuestProgressById(1, questId);
  assert(r.quest.isComplete);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
