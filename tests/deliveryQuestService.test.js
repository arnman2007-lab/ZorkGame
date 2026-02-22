/**
 * Tests for Delivery Quest Service
 */

const deliveryQuestService = require('../server/services/deliveryQuestService');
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
  deliveryQuestService.reset();
}

function makeDeliveryData(overrides = {}) {
  return {
    title: 'Urgent Package',
    description: 'Deliver a package to the elder',
    deliveryTarget: 'village_elder',
    objectiveDescription: 'Deliver the package to the village elder',
    rewards: { experience: 100, currency: { gold: 2 }, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    ...overrides
  };
}

console.log('\n=== Delivery Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports DELIVERY_QUEST_RESULTS', () => {
  const r = deliveryQuestService.DELIVERY_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports DELIVERY_QUEST_EVENTS', () => {
  const e = deliveryQuestService.DELIVERY_QUEST_EVENTS;
  assert(e.ITEM_DELIVERED === 'item_delivered');
  assert(e.DELIVERY_OBJECTIVE_COMPLETED === 'delivery_objective_completed');
  assert(e.DELIVERY_QUEST_COMPLETED === 'delivery_quest_completed');
});

test('exports all required functions', () => {
  const fns = ['createDeliveryQuest', 'createMultiDeliveryQuest', 'processDeliverEvent',
    'getDeliveryQuestProgress', 'validateDeliverEvent', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof deliveryQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createDeliveryQuest
// ==========================================
console.log('\n--- createDeliveryQuest Tests ---');

test('fails for missing title', () => {
  const r = deliveryQuestService.createDeliveryQuest({ ...makeDeliveryData(), title: '' });
  assert(!r.success);
  assertEqual(r.errorCode, deliveryQuestService.DELIVERY_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing deliveryTarget', () => {
  const r = deliveryQuestService.createDeliveryQuest({ ...makeDeliveryData(), deliveryTarget: '' });
  assert(!r.success);
  assertEqual(r.errorCode, deliveryQuestService.DELIVERY_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing objectiveDescription', () => {
  const r = deliveryQuestService.createDeliveryQuest({ ...makeDeliveryData(), objectiveDescription: '' });
  assert(!r.success);
});

test('fails for null data', () => {
  const r = deliveryQuestService.createDeliveryQuest(null);
  assert(!r.success);
});

test('creates delivery quest successfully', () => {
  resetAll();
  const r = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  assert(r.success, r.reason);
  assertEqual(r.quest.type, 'deliver');
});

test('quest has deliver objective with correct target', () => {
  resetAll();
  const r = deliveryQuestService.createDeliveryQuest(makeDeliveryData({ deliveryTarget: 'blacksmith' }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].type, 'deliver');
  assertEqual(r.quest.objectives[0].target, 'blacksmith');
  assertEqual(r.quest.objectives[0].required, 1);
});

// ==========================================
// createMultiDeliveryQuest
// ==========================================
console.log('\n--- createMultiDeliveryQuest Tests ---');

test('fails for empty deliveries', () => {
  const r = deliveryQuestService.createMultiDeliveryQuest({
    title: 'Run', description: 'Make deliveries', deliveries: []
  });
  assert(!r.success);
});

test('fails for missing deliveryTarget in delivery', () => {
  const r = deliveryQuestService.createMultiDeliveryQuest({
    title: 'Run', description: 'Make deliveries',
    deliveries: [{ deliveryTarget: '', description: 'Deliver here' }]
  });
  assert(!r.success);
});

test('creates multi-delivery quest with multiple objectives', () => {
  resetAll();
  const r = deliveryQuestService.createMultiDeliveryQuest({
    title: 'Messenger',
    description: 'Deliver messages to the council',
    deliveries: [
      { deliveryTarget: 'npc_mayor', description: 'Deliver to the mayor' },
      { deliveryTarget: 'npc_guard', description: 'Deliver to the guard captain' }
    ],
    rewards: { experience: 200, currency: {}, items: [] }
  });
  assert(r.success, r.reason);
  assertEqual(r.quest.objectives.length, 2);
  assertEqual(r.quest.objectives[0].target, 'npc_mayor');
  assertEqual(r.quest.objectives[1].target, 'npc_guard');
});

// ==========================================
// processDeliverEvent
// ==========================================
console.log('\n--- processDeliverEvent Tests ---');

test('fails for invalid character', () => {
  const r = deliveryQuestService.processDeliverEvent(0, 'village_elder');
  assert(!r.success);
  assertEqual(r.errorCode, deliveryQuestService.DELIVERY_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for empty deliveryTarget', () => {
  const r = deliveryQuestService.processDeliverEvent(1, '');
  assert(!r.success);
  assertEqual(r.errorCode, deliveryQuestService.DELIVERY_QUEST_RESULTS.INVALID_DATA);
});

test('returns empty updates when no active delivery quests', () => {
  resetAll();
  const r = deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates matching delivery quest objective', () => {
  resetAll();
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData({ deliveryTarget: 'village_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('does not update quest for wrong delivery target', () => {
  resetAll();
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData({ deliveryTarget: 'village_elder' }));
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = deliveryQuestService.processDeliverEvent(1, 'blacksmith');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('marks quest completed on delivery', () => {
  resetAll();
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(r.success);
  assert(r.updates[0].questCompleted, 'quest should complete on single delivery');
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits ITEM_DELIVERED on deliver', () => {
  resetAll();
  let fired = null;
  deliveryQuestService.on(deliveryQuestService.DELIVERY_QUEST_EVENTS.ITEM_DELIVERED, data => { fired = data; });
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.deliveryTarget, 'village_elder');
});

test('emits DELIVERY_OBJECTIVE_COMPLETED when done', () => {
  resetAll();
  let fired = null;
  deliveryQuestService.on(deliveryQuestService.DELIVERY_QUEST_EVENTS.DELIVERY_OBJECTIVE_COMPLETED, data => { fired = data; });
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(fired !== null);
});

test('emits DELIVERY_QUEST_COMPLETED when quest done', () => {
  resetAll();
  let fired = null;
  deliveryQuestService.on(deliveryQuestService.DELIVERY_QUEST_EVENTS.DELIVERY_QUEST_COMPLETED, data => { fired = data; });
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assert(fired !== null);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  deliveryQuestService.on(deliveryQuestService.DELIVERY_QUEST_EVENTS.ITEM_DELIVERED, fn);
  deliveryQuestService.off(deliveryQuestService.DELIVERY_QUEST_EVENTS.ITEM_DELIVERED, fn);
  const q = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  deliveryQuestService.processDeliverEvent(1, 'village_elder');
  assertEqual(count, 0);
});

// ==========================================
// getDeliveryQuestProgress
// ==========================================
console.log('\n--- getDeliveryQuestProgress Tests ---');

test('fails for invalid character', () => {
  const r = deliveryQuestService.getDeliveryQuestProgress(0);
  assert(!r.success);
});

test('returns only deliver quest types', () => {
  resetAll();
  const dq = deliveryQuestService.createDeliveryQuest(makeDeliveryData());
  const killQ = questService.addQuest({
    title: 'Kill Quest', description: 'Kill enemies', type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    rewards: { experience: 50, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null, repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0
  });
  questAcceptanceService.acceptQuest(1, dq.quest.id);
  questAcceptanceService.acceptQuest(1, killQ.quest.id);
  const r = deliveryQuestService.getDeliveryQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questType, 'deliver');
});

// ==========================================
// validateDeliverEvent
// ==========================================
console.log('\n--- validateDeliverEvent Tests ---');

test('validates matching deliver event', () => {
  const obj = { id: 1, type: 'deliver', target: 'village_elder', required: 1, current: 0, completed: false, description: 'Deliver' };
  const r = deliveryQuestService.validateDeliverEvent(obj, 'village_elder');
  assert(r.valid, r.reason);
});

test('fails for wrong target', () => {
  const obj = { id: 1, type: 'deliver', target: 'village_elder', required: 1, current: 0, completed: false, description: 'Deliver' };
  const r = deliveryQuestService.validateDeliverEvent(obj, 'blacksmith');
  assert(!r.valid);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
