/**
 * Tests for Collection Quest Service
 * Covers: createCollectionQuest, createMultiCollectionQuest, processCollectEvent,
 *         getCollectionQuestProgress, validateCollectEvent, events
 */

const collectionQuestService = require('../server/services/collectionQuestService');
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
  collectionQuestService.reset();
}

function makeCollectData(overrides = {}) {
  return {
    title: 'Herb Gatherer',
    description: 'Gather 5 healing herbs',
    itemType: 'herb',
    collectCount: 5,
    objectiveDescription: 'Collect healing herbs',
    rewards: { experience: 100, currency: { gold: 2 }, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    ...overrides
  };
}

console.log('\n=== Collection Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports COLLECTION_QUEST_RESULTS', () => {
  const r = collectionQuestService.COLLECTION_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports COLLECTION_QUEST_EVENTS', () => {
  const e = collectionQuestService.COLLECTION_QUEST_EVENTS;
  assert(e.ITEM_COLLECTED === 'item_collected');
  assert(e.COLLECTION_OBJECTIVE_COMPLETED === 'collection_objective_completed');
  assert(e.COLLECTION_QUEST_COMPLETED === 'collection_quest_completed');
});

test('exports all required functions', () => {
  const fns = ['createCollectionQuest', 'createMultiCollectionQuest', 'processCollectEvent',
    'getCollectionQuestProgress', 'validateCollectEvent', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof collectionQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createCollectionQuest
// ==========================================
console.log('\n--- createCollectionQuest Tests ---');

test('fails for missing title', () => {
  const r = collectionQuestService.createCollectionQuest({ ...makeCollectData(), title: '' });
  assert(!r.success);
  assertEqual(r.errorCode, collectionQuestService.COLLECTION_QUEST_RESULTS.INVALID_DATA);
});

test('fails for invalid collectCount', () => {
  const r = collectionQuestService.createCollectionQuest({ ...makeCollectData(), collectCount: 0 });
  assert(!r.success);
});

test('fails for missing objectiveDescription', () => {
  const r = collectionQuestService.createCollectionQuest({ ...makeCollectData(), objectiveDescription: '' });
  assert(!r.success);
});

test('fails for null data', () => {
  const r = collectionQuestService.createCollectionQuest(null);
  assert(!r.success);
});

test('creates collection quest successfully', () => {
  resetAll();
  const r = collectionQuestService.createCollectionQuest(makeCollectData());
  assert(r.success, r.reason);
  assertEqual(r.quest.type, 'collect');
});

test('quest has collect objective with correct target', () => {
  resetAll();
  const r = collectionQuestService.createCollectionQuest(makeCollectData({ itemType: 'mushroom', collectCount: 10 }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].type, 'collect');
  assertEqual(r.quest.objectives[0].target, 'mushroom');
  assertEqual(r.quest.objectives[0].required, 10);
});

test('null itemType creates wildcard collect objective', () => {
  resetAll();
  const r = collectionQuestService.createCollectionQuest(makeCollectData({ itemType: null }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].target, null);
});

// ==========================================
// createMultiCollectionQuest
// ==========================================
console.log('\n--- createMultiCollectionQuest Tests ---');

test('fails for empty collectTargets', () => {
  const r = collectionQuestService.createMultiCollectionQuest({
    title: 'Gather', description: 'Collect stuff', collectTargets: []
  });
  assert(!r.success);
});

test('fails for invalid collectCount in target', () => {
  const r = collectionQuestService.createMultiCollectionQuest({
    title: 'Gather', description: 'Collect stuff',
    collectTargets: [{ itemType: 'herb', collectCount: 0, description: 'Collect herbs' }]
  });
  assert(!r.success);
});

test('creates multi-collection quest with multiple objectives', () => {
  resetAll();
  const r = collectionQuestService.createMultiCollectionQuest({
    title: 'Alchemy Ingredients',
    description: 'Collect various ingredients',
    collectTargets: [
      { itemType: 'herb', collectCount: 5, description: 'Collect herbs' },
      { itemType: 'mushroom', collectCount: 3, description: 'Collect mushrooms' }
    ],
    rewards: { experience: 200, currency: {}, items: [] }
  });
  assert(r.success, r.reason);
  assertEqual(r.quest.objectives.length, 2);
  assertEqual(r.quest.objectives[0].target, 'herb');
  assertEqual(r.quest.objectives[1].target, 'mushroom');
});

// ==========================================
// processCollectEvent
// ==========================================
console.log('\n--- processCollectEvent Tests ---');

test('fails for invalid character', () => {
  const r = collectionQuestService.processCollectEvent(0, 'herb');
  assert(!r.success);
  assertEqual(r.errorCode, collectionQuestService.COLLECTION_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for empty itemType', () => {
  const r = collectionQuestService.processCollectEvent(1, '');
  assert(!r.success);
  assertEqual(r.errorCode, collectionQuestService.COLLECTION_QUEST_RESULTS.INVALID_DATA);
});

test('returns empty updates when no active collection quests', () => {
  resetAll();
  const r = collectionQuestService.processCollectEvent(1, 'herb');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates matching collection quest objective', () => {
  resetAll();
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ itemType: 'herb', collectCount: 5 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = collectionQuestService.processCollectEvent(1, 'herb');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('does not update quest for wrong item type', () => {
  resetAll();
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ itemType: 'herb', collectCount: 5 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = collectionQuestService.processCollectEvent(1, 'wood');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates wildcard (null target) collect objective for any item', () => {
  resetAll();
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ itemType: null, collectCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = collectionQuestService.processCollectEvent(1, 'anything');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('processes collect amount correctly', () => {
  resetAll();
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ collectCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  collectionQuestService.processCollectEvent(1, 'herb', 4);
  const progress = questProgressService.getQuestProgressById(1, q.quest.id);
  assertEqual(progress.quest.objectives[0].current, 4);
});

test('marks quest completed when collect count reached', () => {
  resetAll();
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ collectCount: 3 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = collectionQuestService.processCollectEvent(1, 'herb', 3);
  assert(r.success);
  assert(r.updates[0].questCompleted);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits ITEM_COLLECTED when collection progresses quest', () => {
  resetAll();
  let fired = null;
  collectionQuestService.on(collectionQuestService.COLLECTION_QUEST_EVENTS.ITEM_COLLECTED, data => { fired = data; });
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ collectCount: 10 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  collectionQuestService.processCollectEvent(1, 'herb');
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.itemType, 'herb');
});

test('emits COLLECTION_OBJECTIVE_COMPLETED when objective done', () => {
  resetAll();
  let fired = null;
  collectionQuestService.on(collectionQuestService.COLLECTION_QUEST_EVENTS.COLLECTION_OBJECTIVE_COMPLETED, data => { fired = data; });
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ collectCount: 2 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  collectionQuestService.processCollectEvent(1, 'herb', 2);
  assert(fired !== null);
});

test('emits COLLECTION_QUEST_COMPLETED when quest done', () => {
  resetAll();
  let fired = null;
  collectionQuestService.on(collectionQuestService.COLLECTION_QUEST_EVENTS.COLLECTION_QUEST_COMPLETED, data => { fired = data; });
  const q = collectionQuestService.createCollectionQuest(makeCollectData({ collectCount: 1 }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  collectionQuestService.processCollectEvent(1, 'herb');
  assert(fired !== null);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  collectionQuestService.on(collectionQuestService.COLLECTION_QUEST_EVENTS.ITEM_COLLECTED, fn);
  collectionQuestService.off(collectionQuestService.COLLECTION_QUEST_EVENTS.ITEM_COLLECTED, fn);
  const q = collectionQuestService.createCollectionQuest(makeCollectData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  collectionQuestService.processCollectEvent(1, 'herb');
  assertEqual(count, 0);
});

// ==========================================
// getCollectionQuestProgress
// ==========================================
console.log('\n--- getCollectionQuestProgress Tests ---');

test('fails for invalid character', () => {
  const r = collectionQuestService.getCollectionQuestProgress(0);
  assert(!r.success);
});

test('returns only collect quest types', () => {
  resetAll();
  const cq = collectionQuestService.createCollectionQuest(makeCollectData());
  const killQ = questService.addQuest({
    title: 'Kill Quest', description: 'Kill enemies', type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    rewards: { experience: 50, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null, repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0
  });
  questAcceptanceService.acceptQuest(1, cq.quest.id);
  questAcceptanceService.acceptQuest(1, killQ.quest.id);
  const r = collectionQuestService.getCollectionQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questType, 'collect');
});

// ==========================================
// validateCollectEvent
// ==========================================
console.log('\n--- validateCollectEvent Tests ---');

test('validates matching collect event', () => {
  const objective = { id: 1, type: 'collect', target: 'herb', required: 5, current: 0, completed: false, description: 'Collect' };
  const r = collectionQuestService.validateCollectEvent(objective, 'herb');
  assert(r.valid, r.reason);
});

test('fails for wrong item', () => {
  const objective = { id: 1, type: 'collect', target: 'herb', required: 5, current: 0, completed: false, description: 'Collect' };
  const r = collectionQuestService.validateCollectEvent(objective, 'wood');
  assert(!r.valid);
});

test('validates with amount', () => {
  const objective = { id: 1, type: 'collect', target: 'herb', required: 5, current: 0, completed: false, description: 'Collect' };
  const r = collectionQuestService.validateCollectEvent(objective, 'herb', 3);
  assert(r.valid);
  assertEqual(r.effectiveAmount, 3);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
