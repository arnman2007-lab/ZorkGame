/**
 * Tests for Dialogue Quest Trigger Service
 * Covers: registerNodeTrigger, registerChoiceTrigger, removeTrigger,
 *         fireNodeTriggers, fireChoiceTriggers, getNodeTriggers, getChoiceTriggers
 */

const dialogueQuestTriggerService = require('../server/services/dialogueQuestTriggerService');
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

function resetAll() {
  dialogueQuestTriggerService.reset();
  questAcceptanceService.reset();
  questService.reset();
}

function addTestQuest(overrides = {}) {
  const r = questService.addQuest({
    title: 'Test Quest',
    description: 'A test quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 1, description: 'Kill a goblin' }],
    rewards: { experience: 50, currency: { silver: 1 }, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null,
    completionNpcId: null,
    isActive: true,
    sortOrder: 0,
    ...overrides
  });
  return r.quest;
}

console.log('\n=== Dialogue Quest Trigger Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports TRIGGER_RESULTS', () => {
  const r = dialogueQuestTriggerService.TRIGGER_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.TRIGGER_NOT_FOUND === 'trigger_not_found');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports TRIGGER_TYPES', () => {
  const t = dialogueQuestTriggerService.TRIGGER_TYPES;
  assert(t.ACCEPT_QUEST === 'accept_quest');
  assert(t.COMPLETE_QUEST === 'complete_quest');
  assert(t.ABANDON_QUEST === 'abandon_quest');
});

test('exports TRIGGER_EVENTS', () => {
  const e = dialogueQuestTriggerService.TRIGGER_EVENTS;
  assert(e.TRIGGER_REGISTERED === 'trigger_registered');
  assert(e.TRIGGER_FIRED === 'trigger_fired');
  assert(e.QUEST_ACCEPTED_VIA_DIALOGUE === 'quest_accepted_via_dialogue');
});

test('exports all required functions', () => {
  const fns = ['registerNodeTrigger', 'registerChoiceTrigger', 'removeTrigger',
    'fireNodeTriggers', 'fireChoiceTriggers', 'getNodeTriggers', 'getChoiceTriggers',
    'getAllTriggers', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof dialogueQuestTriggerService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// registerNodeTrigger
// ==========================================
console.log('\n--- registerNodeTrigger Tests ---');

test('fails for missing dialogueId', () => {
  const r = dialogueQuestTriggerService.registerNodeTrigger('', 'n1', 'accept_quest', 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueQuestTriggerService.TRIGGER_RESULTS.INVALID_DATA);
});

test('fails for missing nodeId', () => {
  const r = dialogueQuestTriggerService.registerNodeTrigger('d1', '', 'accept_quest', 'quest_1');
  assert(!r.success);
});

test('fails for invalid triggerType', () => {
  const r = dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'magic_type', 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueQuestTriggerService.TRIGGER_RESULTS.INVALID_DATA);
});

test('fails for missing questId', () => {
  const r = dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', '');
  assert(!r.success);
});

test('registers node trigger successfully', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'quest_1');
  assert(r.success, r.reason);
  assert(typeof r.triggerId === 'string');
});

test('registers multiple triggers on same node', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'quest_1');
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'quest_2');
  const { triggers } = dialogueQuestTriggerService.getNodeTriggers('d1', 'n1');
  assertEqual(triggers.length, 2);
});

// ==========================================
// registerChoiceTrigger
// ==========================================
console.log('\n--- registerChoiceTrigger Tests ---');

test('fails for missing choiceId', () => {
  const r = dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', '', 'accept_quest', 'quest_1');
  assert(!r.success);
});

test('registers choice trigger successfully', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', 'quest_1');
  assert(r.success, r.reason);
  assert(typeof r.triggerId === 'string');
});

test('choice trigger stored separately from node trigger', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'quest_A');
  dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', 'quest_B');
  const nodeTriggers = dialogueQuestTriggerService.getNodeTriggers('d1', 'n1').triggers;
  const choiceTriggers = dialogueQuestTriggerService.getChoiceTriggers('d1', 'n1', 'c1').triggers;
  assertEqual(nodeTriggers.length, 1);
  assertEqual(choiceTriggers.length, 1);
  assertEqual(nodeTriggers[0].questId, 'quest_A');
  assertEqual(choiceTriggers[0].questId, 'quest_B');
});

// ==========================================
// fireNodeTriggers
// ==========================================
console.log('\n--- fireNodeTriggers Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueQuestTriggerService.fireNodeTriggers(0, 'd1', 'n1');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueQuestTriggerService.TRIGGER_RESULTS.INVALID_CHARACTER);
});

test('returns empty results for node with no triggers', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.fireNodeTriggers(1, 'd1', 'n_none');
  assert(r.success);
  assertEqual(r.results.length, 0);
});

test('fires accept_quest trigger and accepts quest', () => {
  resetAll();
  const quest = addTestQuest();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', quest.id);
  const r = dialogueQuestTriggerService.fireNodeTriggers(1, 'd1', 'n1');
  assert(r.success);
  assertEqual(r.results.length, 1);
  assert(r.results[0].executed);
  assert(r.results[0].questResult.success);
  // Verify quest was actually accepted
  assert(questAcceptanceService.hasActiveQuest(1, quest.id));
});

test('fires multiple node triggers', () => {
  resetAll();
  const q1 = addTestQuest({ title: 'Quest 1' });
  const q2 = addTestQuest({ title: 'Quest 2' });
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', q1.id);
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', q2.id);
  const r = dialogueQuestTriggerService.fireNodeTriggers(1, 'd1', 'n1');
  assert(r.success);
  assertEqual(r.results.length, 2);
});

test('complete_quest trigger returns pending=true', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'complete_quest', 'quest_1');
  const r = dialogueQuestTriggerService.fireNodeTriggers(1, 'd1', 'n1');
  assert(r.success);
  assertEqual(r.results[0].questResult.pending, true);
});

// ==========================================
// fireChoiceTriggers
// ==========================================
console.log('\n--- fireChoiceTriggers Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueQuestTriggerService.fireChoiceTriggers(0, 'd1', 'n1', 'c1');
  assert(!r.success);
});

test('returns empty results for choice with no triggers', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.fireChoiceTriggers(1, 'd1', 'n1', 'c_none');
  assert(r.success);
  assertEqual(r.results.length, 0);
});

test('fires choice trigger on quest acceptance', () => {
  resetAll();
  const quest = addTestQuest();
  dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', quest.id);
  const r = dialogueQuestTriggerService.fireChoiceTriggers(1, 'd1', 'n1', 'c1');
  assert(r.success);
  assertEqual(r.results.length, 1);
  assert(r.results[0].questResult.success);
  assert(questAcceptanceService.hasActiveQuest(1, quest.id));
});

test('choice trigger only fires for matching choiceId', () => {
  resetAll();
  const quest = addTestQuest();
  dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', quest.id);
  const r = dialogueQuestTriggerService.fireChoiceTriggers(1, 'd1', 'n1', 'c2'); // different choice
  assert(r.success);
  assertEqual(r.results.length, 0);
  assert(!questAcceptanceService.hasActiveQuest(1, quest.id));
});

// ==========================================
// getNodeTriggers / getChoiceTriggers
// ==========================================
console.log('\n--- getNodeTriggers / getChoiceTriggers Tests ---');

test('getNodeTriggers returns empty for node without triggers', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.getNodeTriggers('d1', 'n_empty');
  assert(r.success);
  assertEqual(r.triggers.length, 0);
});

test('getNodeTriggers returns registered triggers', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'quest_1');
  const r = dialogueQuestTriggerService.getNodeTriggers('d1', 'n1');
  assert(r.success);
  assertEqual(r.triggers.length, 1);
  assertEqual(r.triggers[0].questId, 'quest_1');
  assertEqual(r.triggers[0].attachedTo, 'node');
});

test('getChoiceTriggers returns registered triggers', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', 'quest_2');
  const r = dialogueQuestTriggerService.getChoiceTriggers('d1', 'n1', 'c1');
  assert(r.success);
  assertEqual(r.triggers.length, 1);
  assertEqual(r.triggers[0].attachedTo, 'choice');
});

// ==========================================
// removeTrigger
// ==========================================
console.log('\n--- removeTrigger Tests ---');

test('fails for unknown triggerId', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.removeTrigger('trigger_9999');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueQuestTriggerService.TRIGGER_RESULTS.TRIGGER_NOT_FOUND);
});

test('removes node trigger', () => {
  dialogueQuestTriggerService.reset();
  const { triggerId } = dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'q1');
  const r = dialogueQuestTriggerService.removeTrigger(triggerId);
  assert(r.success);
  const nodeTriggers = dialogueQuestTriggerService.getNodeTriggers('d1', 'n1').triggers;
  assertEqual(nodeTriggers.length, 0);
});

test('removes choice trigger', () => {
  dialogueQuestTriggerService.reset();
  const { triggerId } = dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', 'q1');
  const r = dialogueQuestTriggerService.removeTrigger(triggerId);
  assert(r.success);
  const choiceTriggers = dialogueQuestTriggerService.getChoiceTriggers('d1', 'n1', 'c1').triggers;
  assertEqual(choiceTriggers.length, 0);
});

// ==========================================
// getAllTriggers
// ==========================================
console.log('\n--- getAllTriggers Tests ---');

test('returns empty initially', () => {
  dialogueQuestTriggerService.reset();
  const r = dialogueQuestTriggerService.getAllTriggers();
  assertEqual(r.total, 0);
});

test('returns all registered triggers', () => {
  dialogueQuestTriggerService.reset();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'q1');
  dialogueQuestTriggerService.registerChoiceTrigger('d1', 'n1', 'c1', 'accept_quest', 'q2');
  const r = dialogueQuestTriggerService.getAllTriggers();
  assertEqual(r.total, 2);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits TRIGGER_REGISTERED on registerNodeTrigger', () => {
  dialogueQuestTriggerService.reset();
  let fired = null;
  dialogueQuestTriggerService.on(dialogueQuestTriggerService.TRIGGER_EVENTS.TRIGGER_REGISTERED, (d) => { fired = d; });
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', 'q1');
  assert(fired !== null);
  assertEqual(fired.attachedTo, 'node');
});

test('emits QUEST_ACCEPTED_VIA_DIALOGUE on successful accept trigger', () => {
  resetAll();
  let fired = null;
  dialogueQuestTriggerService.on(dialogueQuestTriggerService.TRIGGER_EVENTS.QUEST_ACCEPTED_VIA_DIALOGUE, (d) => { fired = d; });
  const quest = addTestQuest();
  dialogueQuestTriggerService.registerNodeTrigger('d1', 'n1', 'accept_quest', quest.id);
  dialogueQuestTriggerService.fireNodeTriggers(1, 'd1', 'n1');
  assert(fired !== null);
  assertEqual(fired.questId, quest.id);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
