/**
 * Tests for Quest Retrieval Service
 * Covers: addQuest, getQuestById, getQuestsByType, getQuestsByNpc,
 *         getAllQuests, getAvailableQuests, removeQuest, validateQuest
 */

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

// Helper: minimal valid quest data
function makeQuest(overrides = {}) {
  return {
    title: 'Slay the Goblins',
    description: 'Kill 5 goblins threatening the village.',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    rewards: { experience: 500 },
    ...overrides
  };
}

console.log('\n=== Quest Retrieval Service Tests ===\n');

// ==========================================
// Exports and Constants
// ==========================================
console.log('--- Export Tests ---');

test('exports QUEST_TYPES', () => {
  const t = questService.QUEST_TYPES;
  assert(t.KILL === 'kill');
  assert(t.COLLECT === 'collect');
  assert(t.DELIVER === 'deliver');
  assert(t.EXPLORE === 'explore');
  assert(t.ESCORT === 'escort');
  assert(t.CHAIN === 'chain');
});

test('exports VALID_QUEST_TYPES array', () => {
  assert(Array.isArray(questService.VALID_QUEST_TYPES));
  assert(questService.VALID_QUEST_TYPES.includes('kill'));
  assert(questService.VALID_QUEST_TYPES.includes('collect'));
});

test('exports QUEST_RESULTS', () => {
  const r = questService.QUEST_RESULTS;
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.INVALID_QUEST === 'invalid_quest');
  assert(r.INVALID_TYPE === 'invalid_type');
  assert(r.QUEST_ALREADY_EXISTS === 'quest_already_exists');
  assert(r.LEVEL_REQUIREMENT_NOT_MET === 'level_requirement_not_met');
  assert(r.PREREQUISITE_NOT_MET === 'prerequisite_not_met');
});

test('exports QUEST_EVENTS', () => {
  const e = questService.QUEST_EVENTS;
  assert(e.QUEST_ADDED === 'quest_added');
  assert(e.QUEST_REMOVED === 'quest_removed');
  assert(e.QUEST_UPDATED === 'quest_updated');
});

test('exports all required functions', () => {
  const fns = ['addQuest', 'getQuestById', 'getQuestsByType', 'getQuestsByNpc',
    'getAllQuests', 'getAvailableQuests', 'removeQuest', 'validateQuest',
    'getQuestCount', 'getActiveQuestCount', 'reset', 'on', 'off'];
  for (const fn of fns) assert(typeof questService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// addQuest
// ==========================================
console.log('\n--- addQuest Tests ---');

test('can add a kill quest', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest());
  assert(r.success, r.error);
  assert(r.questId.startsWith('quest_'));
  assertEqual(r.quest.title, 'Slay the Goblins');
  assertEqual(r.quest.type, 'kill');
});

test('quest ID is assigned', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest());
  assert(typeof r.questId === 'string' && r.questId.length > 0);
  assertEqual(r.quest.id, r.questId);
});

test('quest IDs are unique', () => {
  questService.reset();
  const r1 = questService.addQuest(makeQuest({ title: 'Quest 1' }));
  const r2 = questService.addQuest(makeQuest({ title: 'Quest 2' }));
  assert(r1.questId !== r2.questId);
});

test('objectives are normalized with IDs', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest());
  assertEqual(r.quest.objectives[0].id, 1);
  assertEqual(r.quest.objectives[0].type, 'kill');
  assertEqual(r.quest.objectives[0].required, 5);
});

test('rewards default to 0 experience when not specified', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ rewards: undefined }));
  assert(r.success, r.error);
  assertEqual(r.quest.rewards.experience, 0);
});

test('requirements default to minLevel=1, no prerequisites', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest());
  assertEqual(r.quest.requirements.minLevel, 1);
  assertEqual(r.quest.requirements.maxLevel, null);
  assert(Array.isArray(r.quest.requirements.prerequisiteQuests));
  assertEqual(r.quest.requirements.prerequisiteQuests.length, 0);
});

test('title is trimmed', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ title: '  Goblin Hunt  ' }));
  assertEqual(r.quest.title, 'Goblin Hunt');
});

test('emits QUEST_ADDED event', () => {
  questService.reset();
  let fired = false;
  questService.on(questService.QUEST_EVENTS.QUEST_ADDED, () => { fired = true; });
  questService.addQuest(makeQuest());
  assert(fired);
});

test('quest is active by default', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest());
  assert(r.quest.isActive === true);
});

test('can add quest with giverNpcId', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ giverNpcId: 10 }));
  assert(r.success, r.error);
  assertEqual(r.quest.giverNpcId, 10);
});

test('can add collect quest', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({
    title: 'Gather Herbs',
    type: 'collect',
    objectives: [{ type: 'collect', target: 'herb', required: 10, description: 'Gather herbs' }]
  }));
  assert(r.success, r.error);
  assertEqual(r.quest.type, 'collect');
});

test('can add repeatable quest with cooldown', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ repeatable: true, cooldownHours: 24 }));
  assert(r.success, r.error);
  assert(r.quest.repeatable === true);
  assertEqual(r.quest.cooldownHours, 24);
});

test('fails for missing title', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ title: '' }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for missing description', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ description: '' }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for invalid type', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ type: 'gossip' }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for empty objectives', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ objectives: [] }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for objective with invalid required count', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({
    objectives: [{ type: 'kill', required: 0, description: 'Kill nothing' }]
  }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for minLevel > maxLevel', () => {
  questService.reset();
  const r = questService.addQuest(makeQuest({ requirements: { minLevel: 10, maxLevel: 5 } }));
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

test('fails for null quest data', () => {
  questService.reset();
  const r = questService.addQuest(null);
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

// ==========================================
// getQuestById
// ==========================================
console.log('\n--- getQuestById Tests ---');

test('returns quest by ID', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest());
  const r = questService.getQuestById(questId);
  assert(r.success, r.error);
  assertEqual(r.quest.id, questId);
  assertEqual(r.quest.title, 'Slay the Goblins');
});

test('fails for unknown quest ID', () => {
  questService.reset();
  const r = questService.getQuestById('quest_99999');
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.QUEST_NOT_FOUND);
});

// ==========================================
// getQuestsByType
// ==========================================
console.log('\n--- getQuestsByType Tests ---');

test('returns quests filtered by type', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Kill Quest 1' })); // kill
  questService.addQuest(makeQuest({ title: 'Kill Quest 2' })); // kill
  questService.addQuest(makeQuest({
    title: 'Collect Quest',
    type: 'collect',
    objectives: [{ type: 'collect', target: 'herb', required: 5, description: 'Gather herbs' }]
  }));
  const r = questService.getQuestsByType('kill');
  assert(r.success, r.error);
  assertEqual(r.quests.length, 2);
  assertEqual(r.total, 2);
  assert(r.quests.every(q => q.type === 'kill'));
});

test('returns empty array when no quests of type', () => {
  questService.reset();
  questService.addQuest(makeQuest());
  const r = questService.getQuestsByType('escort');
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('fails for invalid type', () => {
  questService.reset();
  const r = questService.getQuestsByType('gossip');
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_TYPE);
});

// ==========================================
// getQuestsByNpc
// ==========================================
console.log('\n--- getQuestsByNpc Tests ---');

test('returns quests for a specific NPC', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'NPC 5 Quest', giverNpcId: 5 }));
  questService.addQuest(makeQuest({ title: 'NPC 6 Quest', giverNpcId: 6 }));
  const r = questService.getQuestsByNpc(5);
  assert(r.success, r.error);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].title, 'NPC 5 Quest');
});

test('returns empty when NPC has no quests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ giverNpcId: 1 }));
  const r = questService.getQuestsByNpc(99);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('NPC can have multiple quests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Quest A', giverNpcId: 10 }));
  questService.addQuest(makeQuest({ title: 'Quest B', giverNpcId: 10 }));
  const r = questService.getQuestsByNpc(10);
  assertEqual(r.quests.length, 2);
});

test('fails for invalid NPC ID', () => {
  questService.reset();
  const r = questService.getQuestsByNpc(0);
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_QUEST);
});

// ==========================================
// getAllQuests
// ==========================================
console.log('\n--- getAllQuests Tests ---');

test('returns all active quests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Quest 1' }));
  questService.addQuest(makeQuest({ title: 'Quest 2' }));
  questService.addQuest(makeQuest({ title: 'Quest 3' }));
  const r = questService.getAllQuests();
  assertEqual(r.total, 3);
  assertEqual(r.quests.length, 3);
});

test('returns empty when no quests', () => {
  questService.reset();
  const r = questService.getAllQuests();
  assertEqual(r.total, 0);
  assert(Array.isArray(r.quests));
});

// ==========================================
// getAvailableQuests
// ==========================================
console.log('\n--- getAvailableQuests Tests ---');

test('returns quests available to character', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Basic Quest', requirements: { minLevel: 1 } }));
  questService.addQuest(makeQuest({ title: 'High Level Quest', requirements: { minLevel: 20 } }));
  const r = questService.getAvailableQuests(5);
  assert(r.success, r.error);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].title, 'Basic Quest');
});

test('filters by minLevel', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Lv5+ Quest', requirements: { minLevel: 5 } }));
  const r1 = questService.getAvailableQuests(3);
  assertEqual(r1.quests.length, 0);
  const r2 = questService.getAvailableQuests(5);
  assertEqual(r2.quests.length, 1);
});

test('filters by maxLevel', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Beginner Quest', requirements: { minLevel: 1, maxLevel: 10 } }));
  const r1 = questService.getAvailableQuests(5);
  assertEqual(r1.quests.length, 1);
  const r2 = questService.getAvailableQuests(11);
  assertEqual(r2.quests.length, 0);
});

test('prerequisite quests gate availability', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest({ title: 'Part 1' }));
  questService.addQuest(makeQuest({
    title: 'Part 2',
    requirements: { prerequisiteQuests: [questId] }
  }));
  // Without Part 1 completed
  const r1 = questService.getAvailableQuests(1, []);
  assertEqual(r1.quests.length, 1); // Only Part 1
  // With Part 1 completed
  const r2 = questService.getAvailableQuests(1, [questId]);
  assertEqual(r2.quests.length, 1); // Only Part 2 (Part 1 already done, not repeatable)
});

test('completed non-repeatable quests not shown', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest({ title: 'Done Quest' }));
  const r = questService.getAvailableQuests(1, [questId]);
  assertEqual(r.quests.length, 0);
});

test('completed repeatable quests are still shown', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest({ title: 'Daily Quest', repeatable: true }));
  const r = questService.getAvailableQuests(1, [questId]);
  assertEqual(r.quests.length, 1);
});

test('type filter works in getAvailableQuests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Kill Quest' })); // kill
  questService.addQuest(makeQuest({
    title: 'Collect Quest',
    type: 'collect',
    objectives: [{ type: 'collect', target: 'herb', required: 3, description: 'Gather herbs' }]
  }));
  const r = questService.getAvailableQuests(1, [], { type: 'collect' });
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].type, 'collect');
});

test('npcId filter works in getAvailableQuests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'NPC 1 Quest', giverNpcId: 1 }));
  questService.addQuest(makeQuest({ title: 'NPC 2 Quest', giverNpcId: 2 }));
  const r = questService.getAvailableQuests(1, [], { npcId: 1 });
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].title, 'NPC 1 Quest');
});

test('fails for invalid character level', () => {
  questService.reset();
  const r = questService.getAvailableQuests(0);
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// removeQuest
// ==========================================
console.log('\n--- removeQuest Tests ---');

test('can remove a quest', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest());
  const r = questService.removeQuest(questId);
  assert(r.success, r.error);
  assertEqual(r.questId, questId);
});

test('removed quest not returned in getAllQuests', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest());
  questService.removeQuest(questId);
  const all = questService.getAllQuests();
  assertEqual(all.total, 0);
});

test('removed quest not returned by type', () => {
  questService.reset();
  const { questId } = questService.addQuest(makeQuest());
  questService.removeQuest(questId);
  const byType = questService.getQuestsByType('kill');
  assertEqual(byType.quests.length, 0);
});

test('emits QUEST_REMOVED event', () => {
  questService.reset();
  let fired = false;
  questService.on(questService.QUEST_EVENTS.QUEST_REMOVED, () => { fired = true; });
  const { questId } = questService.addQuest(makeQuest());
  questService.removeQuest(questId);
  assert(fired);
});

test('fails for unknown quest ID', () => {
  questService.reset();
  const r = questService.removeQuest('quest_99999');
  assert(!r.success);
  assertEqual(r.errorCode, questService.QUEST_RESULTS.QUEST_NOT_FOUND);
});

// ==========================================
// getQuestCount / getActiveQuestCount
// ==========================================
console.log('\n--- Quest Count Tests ---');

test('getQuestCount returns total quests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Quest 1' }));
  questService.addQuest(makeQuest({ title: 'Quest 2' }));
  assertEqual(questService.getQuestCount(), 2);
});

test('getActiveQuestCount returns active quests', () => {
  questService.reset();
  questService.addQuest(makeQuest({ title: 'Quest 1' }));
  questService.addQuest(makeQuest({ title: 'Quest 2', isActive: false }));
  assertEqual(questService.getActiveQuestCount(), 1);
});

// ==========================================
// validateQuest
// ==========================================
console.log('\n--- validateQuest Tests ---');

test('validates a correct quest', () => {
  questService.reset();
  const r = questService.validateQuest(makeQuest());
  assert(r.valid, r.error);
});

test('returns error for invalid quest', () => {
  questService.reset();
  const r = questService.validateQuest({ title: 'Missing fields' });
  assert(!r.valid);
  assert(typeof r.error === 'string');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
