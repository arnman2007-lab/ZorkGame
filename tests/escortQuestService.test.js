/**
 * Tests for Escort Quest Service
 */

const escortQuestService = require('../server/services/escortQuestService');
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
  escortQuestService.reset();
}

function makeEscortData(overrides = {}) {
  return {
    title: 'Protect the Princess',
    description: 'Escort the princess safely to the castle',
    npcTarget: 'princess',
    objectiveDescription: 'Escort the princess to the castle',
    rewards: { experience: 300, currency: { gold: 10 }, items: [] },
    requirements: { minLevel: 5, maxLevel: null, prerequisiteQuests: [] },
    ...overrides
  };
}

console.log('\n=== Escort Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports ESCORT_QUEST_RESULTS', () => {
  const r = escortQuestService.ESCORT_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports ESCORT_QUEST_EVENTS', () => {
  const e = escortQuestService.ESCORT_QUEST_EVENTS;
  assert(e.NPC_ESCORTED === 'npc_escorted');
  assert(e.ESCORT_OBJECTIVE_COMPLETED === 'escort_objective_completed');
  assert(e.ESCORT_QUEST_COMPLETED === 'escort_quest_completed');
});

test('exports all required functions', () => {
  const fns = ['createEscortQuest', 'createMultiEscortQuest', 'processEscortEvent',
    'getEscortQuestProgress', 'validateEscortEvent', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof escortQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createEscortQuest
// ==========================================
console.log('\n--- createEscortQuest Tests ---');

test('fails for missing title', () => {
  const r = escortQuestService.createEscortQuest({ ...makeEscortData(), title: '' });
  assert(!r.success);
  assertEqual(r.errorCode, escortQuestService.ESCORT_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing npcTarget', () => {
  const r = escortQuestService.createEscortQuest({ ...makeEscortData(), npcTarget: '' });
  assert(!r.success);
  assertEqual(r.errorCode, escortQuestService.ESCORT_QUEST_RESULTS.INVALID_DATA);
});

test('fails for missing objectiveDescription', () => {
  const r = escortQuestService.createEscortQuest({ ...makeEscortData(), objectiveDescription: '' });
  assert(!r.success);
});

test('fails for null data', () => {
  assert(!escortQuestService.createEscortQuest(null).success);
});

test('creates escort quest successfully', () => {
  resetAll();
  const r = escortQuestService.createEscortQuest(makeEscortData());
  assert(r.success, r.reason);
  assertEqual(r.quest.type, 'escort');
});

test('quest has escort objective with correct NPC target', () => {
  resetAll();
  const r = escortQuestService.createEscortQuest(makeEscortData({ npcTarget: 'merchant' }));
  assert(r.success);
  assertEqual(r.quest.objectives[0].type, 'escort');
  assertEqual(r.quest.objectives[0].target, 'merchant');
  assertEqual(r.quest.objectives[0].required, 1);
});

// ==========================================
// createMultiEscortQuest
// ==========================================
console.log('\n--- createMultiEscortQuest Tests ---');

test('fails for empty escorts', () => {
  const r = escortQuestService.createMultiEscortQuest({
    title: 'Guard Duty', description: 'Escort VIPs', escorts: []
  });
  assert(!r.success);
});

test('fails for missing npcTarget in escort', () => {
  const r = escortQuestService.createMultiEscortQuest({
    title: 'Guard Duty', description: 'Escort VIPs',
    escorts: [{ npcTarget: '', description: 'Escort someone' }]
  });
  assert(!r.success);
});

test('creates multi-escort quest with multiple objectives', () => {
  resetAll();
  const r = escortQuestService.createMultiEscortQuest({
    title: 'Royal Convoy',
    description: 'Escort the royal family',
    escorts: [
      { npcTarget: 'king', description: 'Escort the king' },
      { npcTarget: 'queen', description: 'Escort the queen' }
    ],
    rewards: { experience: 600, currency: {}, items: [] }
  });
  assert(r.success, r.reason);
  assertEqual(r.quest.objectives.length, 2);
  assertEqual(r.quest.objectives[0].target, 'king');
  assertEqual(r.quest.objectives[1].target, 'queen');
});

// ==========================================
// processEscortEvent
// ==========================================
console.log('\n--- processEscortEvent Tests ---');

test('fails for invalid character', () => {
  const r = escortQuestService.processEscortEvent(0, 'princess');
  assert(!r.success);
  assertEqual(r.errorCode, escortQuestService.ESCORT_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for empty npcTarget', () => {
  const r = escortQuestService.processEscortEvent(1, '');
  assert(!r.success);
  assertEqual(r.errorCode, escortQuestService.ESCORT_QUEST_RESULTS.INVALID_DATA);
});

test('returns empty updates when no active escort quests', () => {
  resetAll();
  const r = escortQuestService.processEscortEvent(1, 'princess');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('updates matching escort quest objective', () => {
  resetAll();
  const q = escortQuestService.createEscortQuest(makeEscortData({ npcTarget: 'princess' }));
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  const r = escortQuestService.processEscortEvent(1, 'princess');
  assert(r.success);
  assertEqual(r.updates.length, 1);
});

test('does not update quest for wrong NPC', () => {
  resetAll();
  const q = escortQuestService.createEscortQuest(makeEscortData({ npcTarget: 'princess' }));
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  const r = escortQuestService.processEscortEvent(1, 'merchant');
  assert(r.success);
  assertEqual(r.updates.length, 0);
});

test('marks quest completed on escort completion', () => {
  resetAll();
  const q = escortQuestService.createEscortQuest(makeEscortData());
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  const r = escortQuestService.processEscortEvent(1, 'princess');
  assert(r.success);
  assert(r.updates[0].questCompleted);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits NPC_ESCORTED on escort', () => {
  resetAll();
  let fired = null;
  escortQuestService.on(escortQuestService.ESCORT_QUEST_EVENTS.NPC_ESCORTED, data => { fired = data; });
  const q = escortQuestService.createEscortQuest(makeEscortData());
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  escortQuestService.processEscortEvent(1, 'princess');
  assert(fired !== null);
  assertEqual(fired.npcTarget, 'princess');
});

test('emits ESCORT_OBJECTIVE_COMPLETED when done', () => {
  resetAll();
  let fired = null;
  escortQuestService.on(escortQuestService.ESCORT_QUEST_EVENTS.ESCORT_OBJECTIVE_COMPLETED, data => { fired = data; });
  const q = escortQuestService.createEscortQuest(makeEscortData());
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  escortQuestService.processEscortEvent(1, 'princess');
  assert(fired !== null);
});

test('emits ESCORT_QUEST_COMPLETED when quest done', () => {
  resetAll();
  let fired = null;
  escortQuestService.on(escortQuestService.ESCORT_QUEST_EVENTS.ESCORT_QUEST_COMPLETED, data => { fired = data; });
  const q = escortQuestService.createEscortQuest(makeEscortData());
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  escortQuestService.processEscortEvent(1, 'princess');
  assert(fired !== null);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  escortQuestService.on(escortQuestService.ESCORT_QUEST_EVENTS.NPC_ESCORTED, fn);
  escortQuestService.off(escortQuestService.ESCORT_QUEST_EVENTS.NPC_ESCORTED, fn);
  const q = escortQuestService.createEscortQuest(makeEscortData());
  questAcceptanceService.acceptQuest(1, q.quest.id, { characterLevel: 5 });
  escortQuestService.processEscortEvent(1, 'princess');
  assertEqual(count, 0);
});

// ==========================================
// getEscortQuestProgress
// ==========================================
console.log('\n--- getEscortQuestProgress Tests ---');

test('fails for invalid character', () => {
  assert(!escortQuestService.getEscortQuestProgress(0).success);
});

test('returns only escort quest types', () => {
  resetAll();
  const eq = escortQuestService.createEscortQuest(makeEscortData());
  const killQ = questService.addQuest({
    title: 'Kill', description: 'Kill', type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 1, description: 'Kill' }],
    rewards: { experience: 0, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null, repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0
  });
  questAcceptanceService.acceptQuest(1, eq.quest.id, { characterLevel: 5 });
  questAcceptanceService.acceptQuest(1, killQ.quest.id);
  const r = escortQuestService.getEscortQuestProgress(1);
  assert(r.success);
  assertEqual(r.quests.length, 1);
  assertEqual(r.quests[0].questType, 'escort');
});

// ==========================================
// validateEscortEvent
// ==========================================
console.log('\n--- validateEscortEvent Tests ---');

test('validates matching escort event', () => {
  const obj = { id: 1, type: 'escort', target: 'princess', required: 1, current: 0, completed: false, description: 'Escort' };
  assert(escortQuestService.validateEscortEvent(obj, 'princess').valid);
});

test('fails for wrong NPC target', () => {
  const obj = { id: 1, type: 'escort', target: 'princess', required: 1, current: 0, completed: false, description: 'Escort' };
  assert(!escortQuestService.validateEscortEvent(obj, 'merchant').valid);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
