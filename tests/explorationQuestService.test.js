/**
 * Tests for Exploration Quest Service
 */

const explorationQuestService = require('../server/services/explorationQuestService');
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
  explorationQuestService.reset();
}

function makeExploreData(overrides = {}) {
  return {
    title: 'Explore the Dark Forest',
    description: 'Venture into the dark forest',
    location: 'dark_forest',
    objectiveDescription: 'Visit the dark forest',
    rewards: { experience: 100, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    ...overrides
  };
}

console.log('\n=== Exploration Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports EXPLORATION_QUEST_RESULTS', () => {
  const r = explorationQuestService.EXPLORATION_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports EXPLORATION_QUEST_EVENTS', () => {
  const e = explorationQuestService.EXPLORATION_QUEST_EVENTS;
  assert(e.LOCATION_VISITED === 'location_visited');
  assert(e.EXPLORATION_OBJECTIVE_COMPLETED === 'exploration_objective_completed');
  assert(e.EXPLORATION_QUEST_COMPLETED === 'exploration_quest_completed');
});

test('exports all required functions', () => {
  const fns = ['createExplorationQuest', 'createMultiLocationQuest', 'processExploreEvent',
    'getExplorationQuestProgress', 'validateExploreEvent', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof explorationQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createExplorationQuest
// ==========================================
console.log('\n--- createExplorationQuest Tests ---');

test('fails for missing title', () => {
  const r = explorationQuestService.createExplorationQuest({ ...makeExploreData(), title: '' });
  assert(!r.success);
  assertEqual(r.errorCode, explorationQuestService.EXPLORATION_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing location', () => {
  const r = explorationQuestService.createExplorationQuest({ ...makeExploreData(), location: '' });
  assert(!r.success);
  assertEqual(r.errorCode, explorationQuestService.EXPLORATION_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing objectiveDescription', () => {
  const r = explorationQuestService.createExplorationQuest({ ...makeExploreData(), objectiveDescription: '' });
  assert(!r.success);
});

test('fails for null data', () => {
  assert(!explorationQuestService.createExplorationQuest(null).success);
});

test('creates exploration quest successfully', () => {
  resetAll();
  const r = explorationQuestService.createExplorationQuest(makeExploreData());
  assert(r.success, r.reason);
  assertEqual(r.quest.type, 'explore');
});

test('quest has explore objective with correct location', () => {
  resetAll();
  const r = explorationQuestService.createExplorationQuest(makeExploreData({ location: 'mountain_peak' }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].type, 'explore');
  assertEqual(r.quest.objectives[0].target, 'mountain_peak');
  assertEqual(r.quest.objectives[0].required, 1);
});

// ==========================================
// createMultiLocationQuest
// ==========================================
console.log('\n--- createMultiLocationQuest Tests ---');

test('fails for empty locations', () => {
  const r = explorationQuestService.createMultiLocationQuest({
    title: 'Explore', description: 'Visit places', locations: []
  });
  assert(!r.success);
});

test('fails for missing location in entry', () => {
  const r = explorationQuestService.createMultiLocationQuest({
    title: 'Explore', description: 'Visit places',
    locations: [{ location: '', description: 'Go here' }]
  });
  assert(!r.success);
});

test('creates multi-location quest with multiple objectives', () => {
  resetAll();
  const r = explorationQuestService.createMultiLocationQuest({
    title: 'Grand Tour',
    description: 'Visit all major landmarks',
    locations: [
      { location: 'dark_forest', description: 'Visit the dark forest' },
      { location: 'mountain_peak', description: 'Climb the mountain peak' },
      { location: 'ancient_ruins', description: 'Explore the ancient ruins' }
    ],
    rewards: { experience: 500, currency: {}, items: [] }
  });
  assert(r.success, r.reason);
  assertEqual(r.quest.objectives.length, 3);
  assertEqual(r.quest.objectives[0].target, 'dark_forest');
  assertEqual(r.quest.objectives[1].target, 'mountain_peak');
  assertEqual(r.quest.objectives[2].target, 'ancient_ruins');
});

// ==========================================
// processExploreEvent
// ==========================================
console.log('\n--- processExploreEvent Tests ---');

test('fails for invalid character', () => {
  const r = explorationQuestService.processExploreEvent(0, 'dark_forest');
  assert(!r.success);
  assertEqual(r.errorCode, explorationQuestService.EXPLORATION_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for empty location', () => {
  const r = explorationQuestService.processExploreEvent(1, '');
  assert(!r.success);
  assertEqual(r.errorCode, explorationQuestService.EXPLORATION_QUEST_RESULTS.INVALID_DATA);
});

test('returns empty updates when no active explore quests', () => {
  resetAll();
  const r = explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates matching explore quest objective', () => {
  resetAll();
  const q = explorationQuestService.createExplorationQuest(makeExploreData({ location: 'dark_forest' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('does not update quest for wrong location', () => {
  resetAll();
  const q = explorationQuestService.createExplorationQuest(makeExploreData({ location: 'dark_forest' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = explorationQuestService.processExploreEvent(1, 'mountain_peak');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('marks quest completed on visiting location', () => {
  resetAll();
  const q = explorationQuestService.createExplorationQuest(makeExploreData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(r.success);
  assert(r.updates[0].questCompleted, 'quest should complete on single location visit');
});

test('multi-location quest completes only after all visited', () => {
  resetAll();
  const q = explorationQuestService.createMultiLocationQuest({
    title: 'Tour', description: 'Visit places',
    locations: [
      { location: 'forest', description: 'Visit forest' },
      { location: 'mountain', description: 'Visit mountain' }
    ],
    rewards: { experience: 200, currency: {}, items: [] }
  });
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r1 = explorationQuestService.processExploreEvent(1, 'forest');
  assert(!r1.updates[0].questCompleted, 'quest should not complete after first location');
  const r2 = explorationQuestService.processExploreEvent(1, 'mountain');
  assert(r2.updates[0].questCompleted, 'quest should complete after second location');
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits LOCATION_VISITED on explore', () => {
  resetAll();
  let fired = null;
  explorationQuestService.on(explorationQuestService.EXPLORATION_QUEST_EVENTS.LOCATION_VISITED, data => { fired = data; });
  const q = explorationQuestService.createExplorationQuest(makeExploreData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(fired !== null);
  assertEqual(fired.location, 'dark_forest');
});

test('emits EXPLORATION_OBJECTIVE_COMPLETED when done', () => {
  resetAll();
  let fired = null;
  explorationQuestService.on(explorationQuestService.EXPLORATION_QUEST_EVENTS.EXPLORATION_OBJECTIVE_COMPLETED, data => { fired = data; });
  const q = explorationQuestService.createExplorationQuest(makeExploreData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(fired !== null);
});

test('emits EXPLORATION_QUEST_COMPLETED when quest done', () => {
  resetAll();
  let fired = null;
  explorationQuestService.on(explorationQuestService.EXPLORATION_QUEST_EVENTS.EXPLORATION_QUEST_COMPLETED, data => { fired = data; });
  const q = explorationQuestService.createExplorationQuest(makeExploreData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  explorationQuestService.processExploreEvent(1, 'dark_forest');
  assert(fired !== null);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  explorationQuestService.on(explorationQuestService.EXPLORATION_QUEST_EVENTS.LOCATION_VISITED, fn);
  explorationQuestService.off(explorationQuestService.EXPLORATION_QUEST_EVENTS.LOCATION_VISITED, fn);
  const q = explorationQuestService.createExplorationQuest(makeExploreData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  explorationQuestService.processExploreEvent(1, 'dark_forest');
  assertEqual(count, 0);
});

// ==========================================
// getExplorationQuestProgress
// ==========================================
console.log('\n--- getExplorationQuestProgress Tests ---');

test('fails for invalid character', () => {
  assert(!explorationQuestService.getExplorationQuestProgress(0).success);
});

test('returns only explore quest types', () => {
  resetAll();
  const eq = explorationQuestService.createExplorationQuest(makeExploreData());
  const killQ = questService.addQuest({
    title: 'Kill', description: 'Kill', type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 1, description: 'Kill' }],
    rewards: { experience: 0, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null, repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0
  });
  questAcceptanceService.acceptQuest(1, eq.quest.id);
  questAcceptanceService.acceptQuest(1, killQ.quest.id);
  const r = explorationQuestService.getExplorationQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questType, 'explore');
});

// ==========================================
// validateExploreEvent
// ==========================================
console.log('\n--- validateExploreEvent Tests ---');

test('validates matching explore event', () => {
  const obj = { id: 1, type: 'explore', target: 'dark_forest', required: 1, current: 0, completed: false, description: 'Explore' };
  assert(explorationQuestService.validateExploreEvent(obj, 'dark_forest').valid);
});

test('fails for wrong location', () => {
  const obj = { id: 1, type: 'explore', target: 'dark_forest', required: 1, current: 0, completed: false, description: 'Explore' };
  assert(!explorationQuestService.validateExploreEvent(obj, 'mountain').valid);
});

test('case-insensitive location matching', () => {
  const obj = { id: 1, type: 'explore', target: 'Dark Forest', required: 1, current: 0, completed: false, description: 'Explore' };
  assert(explorationQuestService.validateExploreEvent(obj, 'dark forest').valid);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
