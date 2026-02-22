/**
 * Tests for Dialogue Choice Service
 * Covers: presentChoices, recordChoice, hasChosenBefore,
 *         getChoicesAtNode, getChoiceHistory, clearChoiceHistory,
 *         formatChoiceMenu, selectChoiceByNumber
 */

const dialogueChoiceService = require('../server/services/dialogueChoiceService');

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

function makeChoices() {
  return [
    { id: 'c1', text: 'Tell me about the dungeon', nextNodeId: 'n2' },
    { id: 'c2', text: 'Ask about quests', nextNodeId: 'n3' },
    { id: 'c3', text: 'Goodbye', nextNodeId: null }
  ];
}

console.log('\n=== Dialogue Choice Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports CHOICE_RESULTS', () => {
  const r = dialogueChoiceService.CHOICE_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_CHOICE === 'invalid_choice');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports CHOICE_EVENTS', () => {
  const e = dialogueChoiceService.CHOICE_EVENTS;
  assert(e.CHOICE_PRESENTED === 'choice_presented');
  assert(e.CHOICE_SELECTED === 'choice_selected');
  assert(e.CHOICE_HISTORY_CLEARED === 'choice_history_cleared');
});

test('exports all required functions', () => {
  const fns = ['presentChoices', 'recordChoice', 'hasChosenBefore',
    'getChoicesAtNode', 'getChoiceHistory', 'clearChoiceHistory',
    'formatChoiceMenu', 'selectChoiceByNumber', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof dialogueChoiceService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// presentChoices
// ==========================================
console.log('\n--- presentChoices Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueChoiceService.presentChoices(0, 'inst_1', 'n1', []);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueChoiceService.CHOICE_RESULTS.INVALID_CHARACTER);
});

test('fails for missing npcInstanceId', () => {
  const r = dialogueChoiceService.presentChoices(1, '', 'n1', []);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueChoiceService.CHOICE_RESULTS.INVALID_DATA);
});

test('fails for missing nodeId', () => {
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', '', []);
  assert(!r.success);
});

test('fails for non-array choices', () => {
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', 'not an array');
  assert(!r.success);
});

test('presents all choices with alreadyChosen flag', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  assert(r.success);
  assertEqual(r.total, 3);
  assert(r.choices.every(c => c.alreadyChosen === false));
});

test('marks previously chosen choices', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  assert(r.success);
  const c1 = r.choices.find(c => c.id === 'c1');
  const c2 = r.choices.find(c => c.id === 'c2');
  assertEqual(c1.alreadyChosen, true);
  assertEqual(c2.alreadyChosen, false);
});

test('hideAlreadyChosen filters chosen choices', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c2');
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices(), { hideAlreadyChosen: true });
  assert(r.success);
  assertEqual(r.total, 1); // only c3 remains
  assertEqual(r.choices[0].id, 'c3');
});

test('maxChoices limits returned choices', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices(), { maxChoices: 2 });
  assert(r.success);
  assertEqual(r.total, 2);
});

test('choices include original fields', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  assert(r.success);
  assert(r.choices[0].nextNodeId !== undefined);
  assert(r.choices[0].text !== undefined);
});

// ==========================================
// recordChoice
// ==========================================
console.log('\n--- recordChoice Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueChoiceService.recordChoice(0, 'inst_1', 'n1', 'c1');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueChoiceService.CHOICE_RESULTS.INVALID_CHARACTER);
});

test('fails for missing npcInstanceId', () => {
  const r = dialogueChoiceService.recordChoice(1, '', 'n1', 'c1');
  assert(!r.success);
});

test('fails for missing nodeId', () => {
  const r = dialogueChoiceService.recordChoice(1, 'inst_1', '', 'c1');
  assert(!r.success);
});

test('fails for missing choiceId', () => {
  const r = dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', '');
  assert(!r.success);
});

test('records choice successfully', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assert(r.success);
  assertEqual(r.isFirstTime, true);
});

test('isFirstTime false on second record', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  const r = dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assert(r.success);
  assertEqual(r.isFirstTime, false);
});

// ==========================================
// hasChosenBefore
// ==========================================
console.log('\n--- hasChosenBefore Tests ---');

test('returns false when no history', () => {
  dialogueChoiceService.reset();
  assertEqual(dialogueChoiceService.hasChosenBefore(1, 'inst_1', 'n1', 'c1'), false);
});

test('returns true after recording', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assertEqual(dialogueChoiceService.hasChosenBefore(1, 'inst_1', 'n1', 'c1'), true);
});

test('is per character (different characters)', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assertEqual(dialogueChoiceService.hasChosenBefore(2, 'inst_1', 'n1', 'c1'), false);
});

test('is per NPC instance', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assertEqual(dialogueChoiceService.hasChosenBefore(1, 'inst_2', 'n1', 'c1'), false);
});

// ==========================================
// getChoicesAtNode
// ==========================================
console.log('\n--- getChoicesAtNode Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueChoiceService.getChoicesAtNode(0, 'inst_1', 'n1');
  assert(!r.success);
});

test('returns empty when no choices made', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.getChoicesAtNode(1, 'inst_1', 'n1');
  assert(r.success);
  assertEqual(r.choiceIds.length, 0);
});

test('returns all choices made at node', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c2');
  const r = dialogueChoiceService.getChoicesAtNode(1, 'inst_1', 'n1');
  assert(r.success);
  assertEqual(r.choiceIds.length, 2);
  assert(r.choiceIds.includes('c1'));
  assert(r.choiceIds.includes('c2'));
});

// ==========================================
// getChoiceHistory
// ==========================================
console.log('\n--- getChoiceHistory Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueChoiceService.getChoiceHistory(0, 'inst_1');
  assert(!r.success);
});

test('fails for missing npcInstanceId', () => {
  const r = dialogueChoiceService.getChoiceHistory(1, '');
  assert(!r.success);
});

test('returns empty history when none recorded', () => {
  dialogueChoiceService.reset();
  const r = dialogueChoiceService.getChoiceHistory(1, 'inst_1');
  assert(r.success);
  assertEqual(r.history.length, 0);
});

test('returns history grouped by nodeId', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n2', 'c3');
  const r = dialogueChoiceService.getChoiceHistory(1, 'inst_1');
  assert(r.success);
  assertEqual(r.history.length, 2);
  const n1History = r.history.find(h => h.nodeId === 'n1');
  assert(n1History !== undefined);
  assert(n1History.choiceIds.includes('c1'));
});

test('history is per npc instance', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  const r = dialogueChoiceService.getChoiceHistory(1, 'inst_2');
  assert(r.success);
  assertEqual(r.history.length, 0);
});

// ==========================================
// clearChoiceHistory
// ==========================================
console.log('\n--- clearChoiceHistory Tests ---');

test('fails for invalid characterId', () => {
  const r = dialogueChoiceService.clearChoiceHistory(0, 'inst_1');
  assert(!r.success);
});

test('fails for missing npcInstanceId', () => {
  const r = dialogueChoiceService.clearChoiceHistory(1, '');
  assert(!r.success);
});

test('clears all history for character+npc', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n2', 'c2');
  const r = dialogueChoiceService.clearChoiceHistory(1, 'inst_1');
  assert(r.success);
  assertEqual(r.clearedCount, 2);
  assert(!dialogueChoiceService.hasChosenBefore(1, 'inst_1', 'n1', 'c1'));
});

test('does not affect other npc history', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.recordChoice(1, 'inst_2', 'n1', 'c1');
  dialogueChoiceService.clearChoiceHistory(1, 'inst_1');
  assert(dialogueChoiceService.hasChosenBefore(1, 'inst_2', 'n1', 'c1'));
});

// ==========================================
// formatChoiceMenu
// ==========================================
console.log('\n--- formatChoiceMenu Tests ---');

test('returns empty for non-array', () => {
  assertEqual(dialogueChoiceService.formatChoiceMenu(null).length, 0);
});

test('returns numbered menu', () => {
  dialogueChoiceService.reset();
  const { choices } = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  const menu = dialogueChoiceService.formatChoiceMenu(choices);
  assertEqual(menu.length, 3);
  assert(menu[0].startsWith('1.'));
  assert(menu[1].startsWith('2.'));
  assert(menu[2].startsWith('3.'));
});

test('marks already chosen choices with asterisk', () => {
  dialogueChoiceService.reset();
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  const { choices } = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  const menu = dialogueChoiceService.formatChoiceMenu(choices);
  assert(menu[0].includes('*')); // c1 was chosen
  assert(!menu[1].includes('*')); // c2 was not
});

// ==========================================
// selectChoiceByNumber
// ==========================================
console.log('\n--- selectChoiceByNumber Tests ---');

test('fails for empty choices', () => {
  const r = dialogueChoiceService.selectChoiceByNumber([], 1);
  assert(!r.success);
});

test('fails for number out of range', () => {
  dialogueChoiceService.reset();
  const { choices } = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  const r = dialogueChoiceService.selectChoiceByNumber(choices, 0);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueChoiceService.CHOICE_RESULTS.INVALID_CHOICE);
});

test('fails for number beyond length', () => {
  dialogueChoiceService.reset();
  const { choices } = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  const r = dialogueChoiceService.selectChoiceByNumber(choices, 99);
  assert(!r.success);
});

test('selects choice by 1-based number', () => {
  dialogueChoiceService.reset();
  const { choices } = dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  const r = dialogueChoiceService.selectChoiceByNumber(choices, 2);
  assert(r.success);
  assertEqual(r.choice.id, 'c2');
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits CHOICE_PRESENTED on presentChoices', () => {
  dialogueChoiceService.reset();
  let fired = null;
  dialogueChoiceService.on(dialogueChoiceService.CHOICE_EVENTS.CHOICE_PRESENTED, (d) => { fired = d; });
  dialogueChoiceService.presentChoices(1, 'inst_1', 'n1', makeChoices());
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
});

test('emits CHOICE_SELECTED on recordChoice', () => {
  dialogueChoiceService.reset();
  let fired = null;
  dialogueChoiceService.on(dialogueChoiceService.CHOICE_EVENTS.CHOICE_SELECTED, (d) => { fired = d; });
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  assert(fired !== null);
  assertEqual(fired.choiceId, 'c1');
  assertEqual(fired.isFirstTime, true);
});

test('emits CHOICE_HISTORY_CLEARED on clearChoiceHistory', () => {
  dialogueChoiceService.reset();
  let fired = false;
  dialogueChoiceService.on(dialogueChoiceService.CHOICE_EVENTS.CHOICE_HISTORY_CLEARED, () => { fired = true; });
  dialogueChoiceService.recordChoice(1, 'inst_1', 'n1', 'c1');
  dialogueChoiceService.clearChoiceHistory(1, 'inst_1');
  assert(fired);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
