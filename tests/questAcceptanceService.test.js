/**
 * Tests for Quest Acceptance Service
 * Covers: acceptQuest, getCharacterActiveQuests, getActiveQuest,
 *         hasActiveQuest, hasCompletedQuest, getCompletedQuestIds,
 *         getActiveQuestCount, markQuestCompleted, removeActiveQuest
 */

const questService = require('../server/services/questService');
const questAcceptanceService = require('../server/services/questAcceptanceService');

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

// Helper: add and return a quest ID
function addKillQuest(title = 'Slay Goblins', minLevel = 1) {
  const r = questService.addQuest({
    title,
    description: 'Kill some goblins.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    rewards: { experience: 200 },
    requirements: { minLevel }
  });
  if (!r.success) throw new Error(`addQuest failed: ${r.error}`);
  return r.questId;
}

function resetAll() {
  questService.reset();
  questAcceptanceService.reset();
}

console.log('\n=== Quest Acceptance Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports ACCEPTANCE_RESULTS', () => {
  const r = questAcceptanceService.ACCEPTANCE_RESULTS;
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.ALREADY_ACCEPTED === 'already_accepted');
  assert(r.LEVEL_REQUIREMENT_NOT_MET === 'level_requirement_not_met');
  assert(r.PREREQUISITE_NOT_MET === 'prerequisite_not_met');
  assert(r.QUEST_INACTIVE === 'quest_inactive');
  assert(r.MAX_ACTIVE_QUESTS === 'max_active_quests');
  assert(r.ALREADY_COMPLETED === 'already_completed');
});

test('exports ACCEPTANCE_EVENTS', () => {
  assert(questAcceptanceService.ACCEPTANCE_EVENTS.QUEST_ACCEPTED === 'quest_accepted');
});

test('exports all required functions', () => {
  const fns = ['acceptQuest', 'getCharacterActiveQuests', 'getActiveQuest',
    'hasActiveQuest', 'hasCompletedQuest', 'getCompletedQuestIds',
    'getActiveQuestCount', 'markQuestCompleted', 'removeActiveQuest', 'reset'];
  for (const fn of fns) assert(typeof questAcceptanceService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// acceptQuest
// ==========================================
console.log('\n--- acceptQuest Tests ---');

test('character can accept a quest', () => {
  resetAll();
  const questId = addKillQuest();
  const r = questAcceptanceService.acceptQuest(1, questId);
  assert(r.success, r.error);
  assert(r.message.includes('Slay Goblins'));
  assert(r.activeQuest !== undefined);
});

test('active quest record has correct structure', () => {
  resetAll();
  const questId = addKillQuest();
  const r = questAcceptanceService.acceptQuest(1, questId);
  const aq = r.activeQuest;
  assertEqual(aq.questId, questId);
  assertEqual(aq.characterId, 1);
  assertEqual(aq.questType, 'kill');
  assert(Array.isArray(aq.objectives));
  assertEqual(aq.objectives[0].current, 0);
  assertEqual(aq.objectives[0].completed, false);
  assert(typeof aq.acceptedAt === 'number');
});

test('quest appears in active quests after acceptance', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  assert(questAcceptanceService.hasActiveQuest(1, questId));
});

test('emits QUEST_ACCEPTED event', () => {
  resetAll();
  let fired = false;
  questAcceptanceService.on(questAcceptanceService.ACCEPTANCE_EVENTS.QUEST_ACCEPTED, () => { fired = true; });
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  assert(fired);
});

test('multiple characters can accept same quest', () => {
  resetAll();
  const questId = addKillQuest();
  const r1 = questAcceptanceService.acceptQuest(1, questId);
  const r2 = questAcceptanceService.acceptQuest(2, questId);
  assert(r1.success, r1.error);
  assert(r2.success, r2.error);
});

test('character can accept multiple quests', () => {
  resetAll();
  const q1 = addKillQuest('Quest 1');
  const q2 = addKillQuest('Quest 2');
  questAcceptanceService.acceptQuest(1, q1);
  questAcceptanceService.acceptQuest(1, q2);
  assertEqual(questAcceptanceService.getActiveQuestCount(1), 2);
});

test('fails for already accepted quest', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  const r = questAcceptanceService.acceptQuest(1, questId);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.ALREADY_ACCEPTED);
});

test('fails for unknown quest', () => {
  resetAll();
  const r = questAcceptanceService.acceptQuest(1, 'quest_99999');
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.QUEST_NOT_FOUND);
});

test('fails when level too low', () => {
  resetAll();
  const questId = addKillQuest('High Level Quest', 10);
  const r = questAcceptanceService.acceptQuest(1, questId, { characterLevel: 5 });
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.LEVEL_REQUIREMENT_NOT_MET);
});

test('allows acceptance when level meets requirement', () => {
  resetAll();
  const questId = addKillQuest('Lv10 Quest', 10);
  const r = questAcceptanceService.acceptQuest(1, questId, { characterLevel: 10 });
  assert(r.success, r.error);
});

test('fails when prerequisite not completed', () => {
  resetAll();
  const q1 = addKillQuest('Part 1');
  const q2Result = questService.addQuest({
    title: 'Part 2',
    description: 'Follow-up quest.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'orc', required: 3, description: 'Kill orcs' }],
    requirements: { prerequisiteQuests: [q1] }
  });
  const q2 = q2Result.questId;
  const r = questAcceptanceService.acceptQuest(1, q2);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.PREREQUISITE_NOT_MET);
  assert(Array.isArray(r.missingPrerequisites));
  assert(r.missingPrerequisites.includes(q1));
});

test('allows acceptance when prerequisite completed', () => {
  resetAll();
  const q1 = addKillQuest('Part 1');
  const q2Result = questService.addQuest({
    title: 'Part 2',
    description: 'Follow-up quest.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'orc', required: 3, description: 'Kill orcs' }],
    requirements: { prerequisiteQuests: [q1] }
  });
  const q2 = q2Result.questId;
  questAcceptanceService.markQuestCompleted(1, q1);
  const r = questAcceptanceService.acceptQuest(1, q2);
  assert(r.success, r.error);
});

test('fails when max active quests reached', () => {
  resetAll();
  questAcceptanceService.configure({ maxActiveQuests: 2 });
  const q1 = addKillQuest('Quest 1');
  const q2 = addKillQuest('Quest 2');
  const q3 = addKillQuest('Quest 3');
  questAcceptanceService.acceptQuest(1, q1);
  questAcceptanceService.acceptQuest(1, q2);
  const r = questAcceptanceService.acceptQuest(1, q3);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.MAX_ACTIVE_QUESTS);
});

test('fails for already completed non-repeatable quest', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.markQuestCompleted(1, questId);
  const r = questAcceptanceService.acceptQuest(1, questId);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.ALREADY_COMPLETED);
});

test('can re-accept completed repeatable quest', () => {
  resetAll();
  const r = questService.addQuest({
    title: 'Daily Kill Quest',
    description: 'Kill goblins daily.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    repeatable: true
  });
  const questId = r.questId;
  questAcceptanceService.markQuestCompleted(1, questId);
  const r2 = questAcceptanceService.acceptQuest(1, questId);
  assert(r2.success, r2.error);
});

test('fails for inactive quest', () => {
  resetAll();
  const r = questService.addQuest({
    title: 'Inactive Quest',
    description: 'Not available.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 1, description: 'Kill goblin' }],
    isActive: false
  });
  const rAccept = questAcceptanceService.acceptQuest(1, r.questId);
  assert(!rAccept.success);
  assertEqual(rAccept.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.QUEST_INACTIVE);
});

test('fails for invalid character ID', () => {
  resetAll();
  const questId = addKillQuest();
  const r = questAcceptanceService.acceptQuest(0, questId);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// getCharacterActiveQuests
// ==========================================
console.log('\n--- getCharacterActiveQuests Tests ---');

test('returns empty list for character with no quests', () => {
  resetAll();
  const r = questAcceptanceService.getCharacterActiveQuests(1);
  assert(r.success, r.error);
  assertEqual(r.total, 0);
  assert(Array.isArray(r.activeQuests));
});

test('returns accepted quests', () => {
  resetAll();
  const q1 = addKillQuest('Quest 1');
  const q2 = addKillQuest('Quest 2');
  questAcceptanceService.acceptQuest(1, q1);
  questAcceptanceService.acceptQuest(1, q2);
  const r = questAcceptanceService.getCharacterActiveQuests(1);
  assertEqual(r.total, 2);
});

test('fails for invalid character ID', () => {
  resetAll();
  const r = questAcceptanceService.getCharacterActiveQuests(0);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// getActiveQuest
// ==========================================
console.log('\n--- getActiveQuest Tests ---');

test('returns specific active quest', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  const r = questAcceptanceService.getActiveQuest(1, questId);
  assert(r.success, r.error);
  assertEqual(r.activeQuest.questId, questId);
});

test('fails for quest not active', () => {
  resetAll();
  const questId = addKillQuest();
  const r = questAcceptanceService.getActiveQuest(1, questId);
  assert(!r.success);
  assertEqual(r.errorCode, questAcceptanceService.ACCEPTANCE_RESULTS.QUEST_NOT_FOUND);
});

// ==========================================
// hasCompletedQuest / getCompletedQuestIds
// ==========================================
console.log('\n--- Completion Tracking Tests ---');

test('hasCompletedQuest returns false before completion', () => {
  resetAll();
  const questId = addKillQuest();
  assert(!questAcceptanceService.hasCompletedQuest(1, questId));
});

test('hasCompletedQuest returns true after markQuestCompleted', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.markQuestCompleted(1, questId);
  assert(questAcceptanceService.hasCompletedQuest(1, questId));
});

test('markQuestCompleted removes from active quests', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  questAcceptanceService.markQuestCompleted(1, questId);
  assert(!questAcceptanceService.hasActiveQuest(1, questId));
});

test('getCompletedQuestIds returns completed quest IDs', () => {
  resetAll();
  const q1 = addKillQuest('Quest 1');
  const q2 = addKillQuest('Quest 2');
  questAcceptanceService.markQuestCompleted(1, q1);
  questAcceptanceService.markQuestCompleted(1, q2);
  const ids = questAcceptanceService.getCompletedQuestIds(1);
  assert(ids.includes(q1));
  assert(ids.includes(q2));
});

// ==========================================
// removeActiveQuest
// ==========================================
console.log('\n--- removeActiveQuest Tests ---');

test('removes quest from active list', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  questAcceptanceService.removeActiveQuest(1, questId);
  assert(!questAcceptanceService.hasActiveQuest(1, questId));
});

test('does not add to completed list', () => {
  resetAll();
  const questId = addKillQuest();
  questAcceptanceService.acceptQuest(1, questId);
  questAcceptanceService.removeActiveQuest(1, questId);
  assert(!questAcceptanceService.hasCompletedQuest(1, questId));
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
