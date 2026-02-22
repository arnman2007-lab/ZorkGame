/**
 * Tests for Quest Completion Service
 * Covers: checkQuestCompletion, checkQuestReadyForTurnIn, completeQuest,
 *         isQuestComplete, getCompletableQuests, events
 */

const completionService = require('../server/services/questCompletionService');
const questAcceptanceService = require('../server/services/questAcceptanceService');
const questService = require('../server/services/questService');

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

// ==========================================
// Test setup helpers
// ==========================================

let charId = 1;

function makeQuest(overrides = {}) {
  return {
    title: 'Test Quest',
    description: 'A test quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 3, description: 'Kill goblins' }],
    rewards: { experience: 100, currency: 50, items: [] },
    requirements: { minLevel: 1, maxLevel: 100, prerequisiteQuests: [] },
    giverNpcId: null,
    completionNpcId: null,
    repeatable: false,
    cooldownHours: 0,
    isActive: true,
    sortOrder: 1,
    ...overrides
  };
}

function setupActiveQuestAllDone(cId, questId) {
  // Add quest to acceptance service with all objectives completed
  const record = questAcceptanceService._getMutableActiveQuest(cId, questId);
  if (record) {
    for (const obj of record.objectives) {
      obj.current = obj.required;
      obj.completed = true;
    }
  }
}

// Reset all services before each group
function resetAll() {
  questAcceptanceService.reset();
  questService.reset();
  completionService.reset();
}

console.log('\n=== Quest Completion Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports COMPLETION_RESULTS', () => {
  const r = completionService.COMPLETION_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.QUEST_NOT_COMPLETE === 'quest_not_complete');
  assert(r.WRONG_NPC === 'wrong_npc');
  assert(r.QUEST_DEFINITION_NOT_FOUND === 'quest_definition_not_found');
});

test('exports COMPLETION_EVENTS', () => {
  const e = completionService.COMPLETION_EVENTS;
  assert(e.QUEST_COMPLETED === 'quest_completed');
  assert(e.QUEST_TURNED_IN === 'quest_turned_in');
});

test('exports all required functions', () => {
  const fns = ['checkQuestCompletion', 'checkQuestReadyForTurnIn', 'completeQuest',
    'isQuestComplete', 'getCompletableQuests', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof completionService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// checkQuestCompletion
// ==========================================
console.log('\n--- checkQuestCompletion Tests ---');

test('returns not-ready for invalid character', () => {
  const r = completionService.checkQuestCompletion(0, 'quest_1');
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.INVALID_CHARACTER);
});

test('returns not-ready for quest not in active quests', () => {
  resetAll();
  const r = completionService.checkQuestCompletion(1, 'nonexistent_quest');
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.QUEST_NOT_FOUND);
});

test('returns not-ready when objectives are incomplete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = completionService.checkQuestCompletion(1, q.quest.id);
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.QUEST_NOT_COMPLETE);
  assert(Array.isArray(r.objectives));
});

test('returns ready when all objectives complete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestCompletion(1, q.quest.id);
  assert(r.ready, r.reason);
  assert(Array.isArray(r.objectives));
  assert(r.objectives.every(obj => obj.completed));
});

test('returns objective snapshot', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestCompletion(1, q.quest.id);
  assert(r.objectives.length === 1);
  assertEqual(r.objectives[0].completed, true);
});

// ==========================================
// checkQuestReadyForTurnIn
// ==========================================
console.log('\n--- checkQuestReadyForTurnIn Tests ---');

test('returns not-ready for invalid character', () => {
  const r = completionService.checkQuestReadyForTurnIn(0, 'quest_1');
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.INVALID_CHARACTER);
});

test('ready when no completion NPC required', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: null }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id);
  assert(r.ready, r.reason);
  assertEqual(r.requiresNpc, false);
});

test('not ready when requires NPC but no current NPC provided', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id, null);
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.WRONG_NPC);
  assertEqual(r.completionNpcId, 'npc_elder');
});

test('not ready when requires NPC but wrong NPC provided', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id, 'npc_blacksmith');
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.WRONG_NPC);
});

test('ready when correct NPC provided', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id, 'npc_elder');
  assert(r.ready, r.reason);
  assertEqual(r.requiresNpc, true);
  assertEqual(r.completionNpcId, 'npc_elder');
});

test('not ready when objectives incomplete (NPC check)', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  // Don't complete objectives
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id, 'npc_elder');
  assert(!r.ready);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.QUEST_NOT_COMPLETE);
});

test('ready when quest definition not found (no NPC constraint)', () => {
  resetAll();
  // Accept quest without adding to questService registry
  // We need to add it to acceptance service manually via acceptQuest, but that requires questService
  // Instead: add to questService, accept, then check with unknown questId is not possible
  // Test: quest in acceptance service but not in questService (definition removed) → still ready
  const q = questService.addQuest(makeQuest({ completionNpcId: null }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  questService.removeQuest(q.quest.id); // remove from registry
  const r = completionService.checkQuestReadyForTurnIn(1, q.quest.id, null);
  assert(r.ready, r.reason);
  assertEqual(r.requiresNpc, false);
});

// ==========================================
// completeQuest
// ==========================================
console.log('\n--- completeQuest Tests ---');

test('fails for invalid character', () => {
  const r = completionService.completeQuest(0, 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.INVALID_CHARACTER);
});

test('fails when quest not in active quests', () => {
  resetAll();
  const r = completionService.completeQuest(1, 'nonexistent_quest');
  assert(!r.success);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.QUEST_NOT_FOUND);
});

test('fails when objectives incomplete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = completionService.completeQuest(1, q.quest.id);
  assert(!r.success);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.QUEST_NOT_COMPLETE);
});

test('fails when wrong NPC for quest with completionNpcId', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.completeQuest(1, q.quest.id, { currentNpcId: 'npc_blacksmith' });
  assert(!r.success);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.WRONG_NPC);
});

test('succeeds when no NPC required and all objectives done', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: null }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.completeQuest(1, q.quest.id);
  assert(r.success, r.reason);
  assertEqual(r.questId, q.quest.id);
  assert(typeof r.questTitle === 'string');
  assert(r.message.includes('Quest complete'));
});

test('succeeds with correct NPC and all objectives done', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.completeQuest(1, q.quest.id, { currentNpcId: 'npc_elder' });
  assert(r.success, r.reason);
});

test('quest moves from active to completed after completeQuest', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  assert(questAcceptanceService.hasActiveQuest(1, q.quest.id));
  completionService.completeQuest(1, q.quest.id);
  assert(!questAcceptanceService.hasActiveQuest(1, q.quest.id));
  assert(questAcceptanceService.hasCompletedQuest(1, q.quest.id));
});

test('skipNpcCheck bypasses NPC validation', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.completeQuest(1, q.quest.id, { skipNpcCheck: true });
  assert(r.success, r.reason);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits QUEST_COMPLETED on completeQuest', () => {
  resetAll();
  let fired = null;
  completionService.on(completionService.COMPLETION_EVENTS.QUEST_COMPLETED, data => { fired = data; });
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  completionService.completeQuest(1, q.quest.id);
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.questId, q.quest.id);
});

test('emits QUEST_TURNED_IN on completeQuest', () => {
  resetAll();
  let fired = null;
  completionService.on(completionService.COMPLETION_EVENTS.QUEST_TURNED_IN, data => { fired = data; });
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  completionService.completeQuest(1, q.quest.id);
  assert(fired !== null);
  assertEqual(fired.questId, q.quest.id);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  completionService.on(completionService.COMPLETION_EVENTS.QUEST_COMPLETED, fn);
  completionService.off(completionService.COMPLETION_EVENTS.QUEST_COMPLETED, fn);
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  completionService.completeQuest(1, q.quest.id);
  assertEqual(count, 0);
});

// ==========================================
// isQuestComplete
// ==========================================
console.log('\n--- isQuestComplete Tests ---');

test('returns false for invalid character', () => {
  assert(!completionService.isQuestComplete(0, 'quest_1'));
});

test('returns false when quest not active', () => {
  resetAll();
  assert(!completionService.isQuestComplete(1, 'nonexistent_quest'));
});

test('returns false when objectives incomplete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  assert(!completionService.isQuestComplete(1, q.quest.id));
});

test('returns true when all objectives complete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  assert(completionService.isQuestComplete(1, q.quest.id));
});

// ==========================================
// getCompletableQuests
// ==========================================
console.log('\n--- getCompletableQuests Tests ---');

test('fails for invalid character', () => {
  const r = completionService.getCompletableQuests(0);
  assert(!r.success);
  assertEqual(r.errorCode, completionService.COMPLETION_RESULTS.INVALID_CHARACTER);
});

test('returns empty array when no quests active', () => {
  resetAll();
  const r = completionService.getCompletableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('returns quests where all objectives done', () => {
  resetAll();
  const q1 = questService.addQuest(makeQuest({ title: 'Quest A' }));
  const q2 = questService.addQuest(makeQuest({ title: 'Quest B' }));
  questAcceptanceService.acceptQuest(1, q1.quest.id);
  questAcceptanceService.acceptQuest(1, q2.quest.id);
  setupActiveQuestAllDone(1, q1.quest.id);
  // q2 left incomplete
  const r = completionService.getCompletableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questId, q1.quest.id);
});

test('includes requiresNpc and completionNpcId in results', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ completionNpcId: 'npc_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  setupActiveQuestAllDone(1, q.quest.id);
  const r = completionService.getCompletableQuests(1);
  assert(r.success);
  assert(r.quests.length === 1);
  assertEqual(r.quests[0].requiresNpc, true);
  assertEqual(r.quests[0].completionNpcId, 'npc_elder');
});

test('returns empty when all quests are incomplete', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = completionService.getCompletableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
