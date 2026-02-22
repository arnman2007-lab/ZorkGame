/**
 * Tests for Kill Quest Service
 * Covers: createKillQuest, createMultiKillQuest, processKillEvent,
 *         getKillQuestProgress, validateKillEvent, events
 */

const killQuestService = require('../server/services/killQuestService');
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

// ==========================================
// Helpers
// ==========================================

function resetAll() {
  questService.reset();
  questAcceptanceService.reset();
  questProgressService.reset();
  killQuestService.reset();
}

function makeKillQuestData(overrides = {}) {
  return {
    title: 'Goblin Slayer',
    description: 'Kill 5 goblins in the forest',
    enemyType: 'goblin',
    killCount: 5,
    objectiveDescription: 'Kill goblins',
    rewards: { experience: 150, currency: { gold: 3 }, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    ...overrides
  };
}

console.log('\n=== Kill Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports KILL_QUEST_RESULTS', () => {
  const r = killQuestService.KILL_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
  assert(r.NO_MATCHING_QUESTS === 'no_matching_quests');
});

test('exports KILL_QUEST_EVENTS', () => {
  const e = killQuestService.KILL_QUEST_EVENTS;
  assert(e.KILL_RECORDED === 'kill_recorded');
  assert(e.KILL_OBJECTIVE_COMPLETED === 'kill_objective_completed');
  assert(e.KILL_QUEST_COMPLETED === 'kill_quest_completed');
});

test('exports all required functions', () => {
  const fns = ['createKillQuest', 'createMultiKillQuest', 'processKillEvent',
    'getKillQuestProgress', 'validateKillEvent', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof killQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createKillQuest
// ==========================================
console.log('\n--- createKillQuest Tests ---');

test('fails for missing title', () => {
  const r = killQuestService.createKillQuest({ ...makeKillQuestData(), title: '' });
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing description', () => {
  const r = killQuestService.createKillQuest({ ...makeKillQuestData(), description: '' });
  assert(!r.success);
});

test('fails for invalid killCount (zero)', () => {
  const r = killQuestService.createKillQuest({ ...makeKillQuestData(), killCount: 0 });
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_DATA);
});

test('fails for invalid killCount (non-integer)', () => {
  const r = killQuestService.createKillQuest({ ...makeKillQuestData(), killCount: 5.5 });
  assert(!r.success);
});

test('fails for missing objectiveDescription', () => {
  const r = killQuestService.createKillQuest({ ...makeKillQuestData(), objectiveDescription: '' });
  assert(!r.success);
});

test('fails for null data', () => {
  const r = killQuestService.createKillQuest(null);
  assert(!r.success);
});

test('creates kill quest successfully', () => {
  resetAll();
  const r = killQuestService.createKillQuest(makeKillQuestData());
  assert(r.success, r.reason);
  assert(r.quest);
  assertEqual(r.quest.type, 'kill');
});

test('quest has kill objective with correct target', () => {
  resetAll();
  const r = killQuestService.createKillQuest(makeKillQuestData({ enemyType: 'orc' }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].type, 'kill');
  assertEqual(r.quest.objectives[0].target, 'orc');
  assertEqual(r.quest.objectives[0].required, 5);
});

test('null enemyType creates wildcard kill objective', () => {
  resetAll();
  const r = killQuestService.createKillQuest(makeKillQuestData({ enemyType: null }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].target, null);
});

test('includes rewards in quest', () => {
  resetAll();
  const r = killQuestService.createKillQuest(makeKillQuestData());
  assert(r.success);
  assertEqual(r.quest.rewards.experience, 150);
});

// ==========================================
// createMultiKillQuest
// ==========================================
console.log('\n--- createMultiKillQuest Tests ---');

test('fails for empty killTargets', () => {
  const r = killQuestService.createMultiKillQuest({
    title: 'Hunt', description: 'Kill stuff',
    killTargets: []
  });
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_DATA);
});

test('fails for invalid killCount in target', () => {
  const r = killQuestService.createMultiKillQuest({
    title: 'Hunt', description: 'Kill stuff',
    killTargets: [{ enemyType: 'goblin', killCount: 0, description: 'Kill goblins' }]
  });
  assert(!r.success);
});

test('fails for missing description in target', () => {
  const r = killQuestService.createMultiKillQuest({
    title: 'Hunt', description: 'Kill stuff',
    killTargets: [{ enemyType: 'goblin', killCount: 3, description: '' }]
  });
  assert(!r.success);
});

test('creates multi-kill quest with multiple objectives', () => {
  resetAll();
  const r = killQuestService.createMultiKillQuest({
    title: 'Monster Hunt',
    description: 'Hunt multiple monsters',
    killTargets: [
      { enemyType: 'goblin', killCount: 5, description: 'Kill goblins' },
      { enemyType: 'orc', killCount: 3, description: 'Kill orcs' }
    ],
    rewards: { experience: 300, currency: {}, items: [] }
  });
  assert(r.success, r.reason);
  assertEqual(r.quest.objectives.length, 2);
  assertEqual(r.quest.objectives[0].target, 'goblin');
  assertEqual(r.quest.objectives[0].required, 5);
  assertEqual(r.quest.objectives[1].target, 'orc');
  assertEqual(r.quest.objectives[1].required, 3);
});

// ==========================================
// processKillEvent
// ==========================================
console.log('\n--- processKillEvent Tests ---');

test('fails for invalid character', () => {
  const r = killQuestService.processKillEvent(0, 'goblin');
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for empty enemyType', () => {
  const r = killQuestService.processKillEvent(1, '');
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_DATA);
});

test('returns empty updates when no active kill quests', () => {
  resetAll();
  const r = killQuestService.processKillEvent(1, 'goblin');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates matching kill quest objective', () => {
  resetAll();
  const q = killQuestService.createKillQuest(makeKillQuestData({ enemyType: 'goblin', killCount: 5 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = killQuestService.processKillEvent(1, 'goblin');
  assert(r.success);
  assertEqual(r.updates.length, 1);
  assertEqual(r.updates[0].questId, q.quest.id);
});

test('does not update quest for wrong enemy', () => {
  resetAll();
  const q = killQuestService.createKillQuest(makeKillQuestData({ enemyType: 'goblin', killCount: 5 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = killQuestService.processKillEvent(1, 'orc');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates wildcard (null target) kill objective for any enemy', () => {
  resetAll();
  const q = killQuestService.createKillQuest(makeKillQuestData({ enemyType: null, killCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = killQuestService.processKillEvent(1, 'dragon');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('processes kill amount correctly', () => {
  resetAll();
  const q = killQuestService.createKillQuest(makeKillQuestData({ killCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  killQuestService.processKillEvent(1, 'goblin', 3);
  const progress = questProgressService.getQuestProgressById(1, q.quest.id);
  assertEqual(progress.quest.objectives[0].current, 3);
});

test('marks quest completed when kill count reached', () => {
  resetAll();
  const q = killQuestService.createKillQuest(makeKillQuestData({ killCount: 3 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = killQuestService.processKillEvent(1, 'goblin', 3);
  assert(r.success);
  assert(r.updates[0].questCompleted);
});

test('matches multiple quests for same enemy type', () => {
  resetAll();
  const q1 = killQuestService.createKillQuest(makeKillQuestData({ title: 'Quest A', enemyType: 'goblin', killCount: 5 }));
  const q2 = killQuestService.createKillQuest(makeKillQuestData({ title: 'Quest B', enemyType: null, killCount: 10 }));
  questAcceptanceService.acceptQuest(1, q1.quest.id);
  questAcceptanceService.acceptQuest(1, q2.quest.id);
  const r = killQuestService.processKillEvent(1, 'goblin');
  assert(r.success);
  assertEqual(r.updates.length, 2);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits KILL_RECORDED when kill progresses quest', () => {
  resetAll();
  let fired = null;
  killQuestService.on(killQuestService.KILL_QUEST_EVENTS.KILL_RECORDED, data => { fired = data; });
  const q = killQuestService.createKillQuest(makeKillQuestData({ killCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  killQuestService.processKillEvent(1, 'goblin');
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.enemyType, 'goblin');
});

test('emits KILL_OBJECTIVE_COMPLETED when objective is done', () => {
  resetAll();
  let fired = null;
  killQuestService.on(killQuestService.KILL_QUEST_EVENTS.KILL_OBJECTIVE_COMPLETED, data => { fired = data; });
  const q = killQuestService.createKillQuest(makeKillQuestData({ killCount: 2 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  killQuestService.processKillEvent(1, 'goblin', 2);
  assert(fired !== null);
  assertEqual(fired.questId, q.quest.id);
});

test('emits KILL_QUEST_COMPLETED when quest is done', () => {
  resetAll();
  let fired = null;
  killQuestService.on(killQuestService.KILL_QUEST_EVENTS.KILL_QUEST_COMPLETED, data => { fired = data; });
  const q = killQuestService.createKillQuest(makeKillQuestData({ killCount: 1 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  killQuestService.processKillEvent(1, 'goblin');
  assert(fired !== null);
  assertEqual(fired.questId, q.quest.id);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  killQuestService.on(killQuestService.KILL_QUEST_EVENTS.KILL_RECORDED, fn);
  killQuestService.off(killQuestService.KILL_QUEST_EVENTS.KILL_RECORDED, fn);
  const q = killQuestService.createKillQuest(makeKillQuestData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  killQuestService.processKillEvent(1, 'goblin');
  assertEqual(count, 0);
});

// ==========================================
// getKillQuestProgress
// ==========================================
console.log('\n--- getKillQuestProgress Tests ---');

test('fails for invalid character', () => {
  const r = killQuestService.getKillQuestProgress(0);
  assert(!r.success);
  assertEqual(r.errorCode, killQuestService.KILL_QUEST_RESULTS.INVALID_CHARACTER);
});

test('returns empty when no active kill quests', () => {
  resetAll();
  const r = killQuestService.getKillQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('returns only kill quest types', () => {
  resetAll();
  const killQ = killQuestService.createKillQuest(makeKillQuestData());
  // Add a non-kill quest directly
  const collectQ = questService.addQuest({
    title: 'Collect Herbs',
    description: 'Gather herbs',
    type: 'collect',
    objectives: [{ type: 'collect', target: 'herb', required: 5, description: 'Collect herbs' }],
    rewards: { experience: 50, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null,
    repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0
  });
  questAcceptanceService.acceptQuest(1, killQ.quest.id);
  questAcceptanceService.acceptQuest(1, collectQ.quest.id);
  const r = killQuestService.getKillQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questType, 'kill');
});

// ==========================================
// validateKillEvent
// ==========================================
console.log('\n--- validateKillEvent Tests ---');

test('validates matching kill event', () => {
  const objective = { id: 1, type: 'kill', target: 'goblin', required: 5, current: 0, completed: false, description: 'Kill' };
  const r = killQuestService.validateKillEvent(objective, 'goblin');
  assert(r.valid, r.reason);
});

test('fails for wrong enemy', () => {
  const objective = { id: 1, type: 'kill', target: 'goblin', required: 5, current: 0, completed: false, description: 'Kill' };
  const r = killQuestService.validateKillEvent(objective, 'orc');
  assert(!r.valid);
});

test('case-insensitive validation', () => {
  const objective = { id: 1, type: 'kill', target: 'Goblin', required: 5, current: 0, completed: false, description: 'Kill' };
  const r = killQuestService.validateKillEvent(objective, 'goblin');
  assert(r.valid, r.reason);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
