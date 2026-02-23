/**
 * Tests for Conditional Dialogue Service
 * Covers: evaluateCondition, evaluateAllConditions, evaluateAnyCondition,
 *         filterChoicesByConditions, setFlag, clearFlag, getFlags
 */

const conditionalDialogueService = require('../server/services/conditionalDialogueService');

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

const TYPES = conditionalDialogueService.CONDITION_TYPES;

function makeContext(overrides = {}) {
  return {
    completedQuests: new Set(['quest_done']),
    activeQuests: new Set(['quest_active']),
    characterLevel: 10,
    ...overrides
  };
}

console.log('\n=== Conditional Dialogue Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports CONDITION_TYPES', () => {
  const t = conditionalDialogueService.CONDITION_TYPES;
  assert(t.QUEST_COMPLETED === 'quest_completed');
  assert(t.QUEST_ACTIVE === 'quest_active');
  assert(t.QUEST_NOT_ACTIVE === 'quest_not_active');
  assert(t.QUEST_NOT_COMPLETED === 'quest_not_completed');
  assert(t.CHARACTER_LEVEL_MIN === 'character_level_min');
  assert(t.CHARACTER_LEVEL_MAX === 'character_level_max');
  assert(t.FLAG_SET === 'flag_set');
  assert(t.FLAG_NOT_SET === 'flag_not_set');
});

test('exports CONDITION_RESULTS', () => {
  const r = conditionalDialogueService.CONDITION_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_CONDITION === 'invalid_condition');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports all required functions', () => {
  const fns = ['evaluateCondition', 'evaluateAllConditions', 'evaluateAnyCondition',
    'filterChoicesByConditions', 'setFlag', 'clearFlag', 'getFlags', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof conditionalDialogueService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// evaluateCondition
// ==========================================
console.log('\n--- evaluateCondition Tests ---');

test('fails for invalid characterId', () => {
  const r = conditionalDialogueService.evaluateCondition(0, { type: 'quest_completed', questId: 'q1' }, {});
  assert(!r.success);
  assertEqual(r.errorCode, conditionalDialogueService.CONDITION_RESULTS.INVALID_CHARACTER);
});

test('fails for null condition', () => {
  const r = conditionalDialogueService.evaluateCondition(1, null, {});
  assert(!r.success);
  assertEqual(r.errorCode, conditionalDialogueService.CONDITION_RESULTS.INVALID_CONDITION);
});

test('fails for invalid condition type', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'magic_check' }, {});
  assert(!r.success);
  assertEqual(r.errorCode, conditionalDialogueService.CONDITION_RESULTS.INVALID_CONDITION);
});

// quest_completed
test('quest_completed: met when quest in completedQuests', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_completed', questId: 'quest_done' }, makeContext());
  assert(r.success);
  assertEqual(r.met, true);
});

test('quest_completed: not met when quest not in completedQuests', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_completed', questId: 'quest_undone' }, makeContext());
  assert(r.success);
  assertEqual(r.met, false);
});

test('quest_completed: fails when questId missing', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_completed' }, {});
  assert(!r.success);
});

// quest_not_completed
test('quest_not_completed: met when quest not completed', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_not_completed', questId: 'quest_new' }, makeContext());
  assertEqual(r.met, true);
});

// quest_active
test('quest_active: met when quest is active', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_active', questId: 'quest_active' }, makeContext());
  assertEqual(r.met, true);
});

test('quest_active: not met when quest not active', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_active', questId: 'quest_inactive' }, makeContext());
  assertEqual(r.met, false);
});

// quest_not_active
test('quest_not_active: met when quest not active', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'quest_not_active', questId: 'quest_inactive' }, makeContext());
  assertEqual(r.met, true);
});

// character_level_min
test('character_level_min: met when level >= min', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'character_level_min', level: 5 }, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, true);
});

test('character_level_min: not met when level < min', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'character_level_min', level: 15 }, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, false);
});

test('character_level_min: fails for invalid level', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'character_level_min', level: 0 }, {});
  assert(!r.success);
});

// character_level_max
test('character_level_max: met when level <= max', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'character_level_max', level: 15 }, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, true);
});

test('character_level_max: not met when level > max', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'character_level_max', level: 5 }, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, false);
});

// flag_set / flag_not_set
test('flag_set: not met when flag not set', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'flag_set', flag: 'talked_to_elder' }, {});
  assertEqual(r.met, false);
});

test('flag_set: met when flag is set', () => {
  conditionalDialogueService.reset();
  conditionalDialogueService.setFlag(1, 'talked_to_elder');
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'flag_set', flag: 'talked_to_elder' }, {});
  assertEqual(r.met, true);
});

test('flag_not_set: met when flag not set', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'flag_not_set', flag: 'some_flag' }, {});
  assertEqual(r.met, true);
});

test('flag_not_set: not met when flag is set', () => {
  conditionalDialogueService.reset();
  conditionalDialogueService.setFlag(1, 'villain_killed');
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'flag_not_set', flag: 'villain_killed' }, {});
  assertEqual(r.met, false);
});

test('flag_set: fails for missing flag name', () => {
  const r = conditionalDialogueService.evaluateCondition(1, { type: 'flag_set', flag: '' }, {});
  assert(!r.success);
});

// ==========================================
// evaluateAllConditions (AND)
// ==========================================
console.log('\n--- evaluateAllConditions Tests ---');

test('fails for invalid characterId', () => {
  const r = conditionalDialogueService.evaluateAllConditions(0, [], {});
  assert(!r.success);
});

test('fails for non-array conditions', () => {
  const r = conditionalDialogueService.evaluateAllConditions(1, 'not array', {});
  assert(!r.success);
});

test('empty conditions array = met', () => {
  const r = conditionalDialogueService.evaluateAllConditions(1, [], {});
  assert(r.success);
  assertEqual(r.met, true);
});

test('all conditions met = met', () => {
  conditionalDialogueService.reset();
  const conditions = [
    { type: 'quest_completed', questId: 'quest_done' },
    { type: 'character_level_min', level: 5 }
  ];
  const r = conditionalDialogueService.evaluateAllConditions(1, conditions, makeContext());
  assertEqual(r.met, true);
});

test('any condition fails = not met', () => {
  conditionalDialogueService.reset();
  const conditions = [
    { type: 'quest_completed', questId: 'quest_done' },
    { type: 'character_level_min', level: 20 } // fails
  ];
  const r = conditionalDialogueService.evaluateAllConditions(1, conditions, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, false);
  assert(r.failedCondition !== undefined);
});

// ==========================================
// evaluateAnyCondition (OR)
// ==========================================
console.log('\n--- evaluateAnyCondition Tests ---');

test('empty conditions = met', () => {
  const r = conditionalDialogueService.evaluateAnyCondition(1, [], {});
  assertEqual(r.met, true);
});

test('at least one met = met', () => {
  conditionalDialogueService.reset();
  const conditions = [
    { type: 'quest_completed', questId: 'nonexistent' }, // not met
    { type: 'quest_completed', questId: 'quest_done' }   // met
  ];
  const r = conditionalDialogueService.evaluateAnyCondition(1, conditions, makeContext());
  assertEqual(r.met, true);
});

test('none met = not met', () => {
  conditionalDialogueService.reset();
  const conditions = [
    { type: 'quest_completed', questId: 'not_done' },
    { type: 'character_level_min', level: 50 }
  ];
  const r = conditionalDialogueService.evaluateAnyCondition(1, conditions, makeContext({ characterLevel: 10 }));
  assertEqual(r.met, false);
});

// ==========================================
// filterChoicesByConditions
// ==========================================
console.log('\n--- filterChoicesByConditions Tests ---');

test('fails for invalid characterId', () => {
  const r = conditionalDialogueService.filterChoicesByConditions(0, [], {});
  assert(!r.success);
});

test('fails for non-array choices', () => {
  const r = conditionalDialogueService.filterChoicesByConditions(1, null, {});
  assert(!r.success);
});

test('choice with no condition always included', () => {
  conditionalDialogueService.reset();
  const choices = [{ id: 'c1', text: 'Hello' }]; // no condition
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext());
  assert(r.success);
  assertEqual(r.choices.length, 1);
});

test('choice with met condition included', () => {
  conditionalDialogueService.reset();
  const choices = [{
    id: 'c1', text: 'Quest talk',
    condition: { type: 'quest_completed', questId: 'quest_done' }
  }];
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext());
  assertEqual(r.choices.length, 1);
});

test('choice with unmet condition excluded', () => {
  conditionalDialogueService.reset();
  const choices = [{
    id: 'c1', text: 'High level talk',
    condition: { type: 'character_level_min', level: 50 }
  }];
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext({ characterLevel: 5 }));
  assertEqual(r.choices.length, 0);
});

test('array condition (AND) — all met = included', () => {
  conditionalDialogueService.reset();
  const choices = [{
    id: 'c1', text: 'Special',
    condition: [
      { type: 'quest_completed', questId: 'quest_done' },
      { type: 'character_level_min', level: 5 }
    ]
  }];
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext());
  assertEqual(r.choices.length, 1);
});

test('array condition — one unmet = excluded', () => {
  conditionalDialogueService.reset();
  const choices = [{
    id: 'c1', text: 'Special',
    condition: [
      { type: 'quest_completed', questId: 'quest_done' },
      { type: 'character_level_min', level: 50 }
    ]
  }];
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext({ characterLevel: 5 }));
  assertEqual(r.choices.length, 0);
});

test('mixed conditional and unconditional choices', () => {
  conditionalDialogueService.reset();
  const choices = [
    { id: 'c1', text: 'Always visible' }, // no condition
    { id: 'c2', text: 'Level gated', condition: { type: 'character_level_min', level: 50 } }
  ];
  const r = conditionalDialogueService.filterChoicesByConditions(1, choices, makeContext({ characterLevel: 5 }));
  assertEqual(r.choices.length, 1);
  assertEqual(r.choices[0].id, 'c1');
});

// ==========================================
// Flag management
// ==========================================
console.log('\n--- Flag Management Tests ---');

test('setFlag fails for invalid characterId', () => {
  const r = conditionalDialogueService.setFlag(0, 'flag');
  assert(!r.success);
});

test('setFlag fails for empty flagName', () => {
  const r = conditionalDialogueService.setFlag(1, '');
  assert(!r.success);
});

test('setFlag sets a flag', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.setFlag(1, 'my_flag');
  assert(r.success);
  const flags = conditionalDialogueService.getFlags(1);
  assert(flags.flags['my_flag'] !== undefined);
});

test('clearFlag removes a flag', () => {
  conditionalDialogueService.reset();
  conditionalDialogueService.setFlag(1, 'temp_flag');
  conditionalDialogueService.clearFlag(1, 'temp_flag');
  const flags = conditionalDialogueService.getFlags(1);
  assert(flags.flags['temp_flag'] === undefined);
});

test('getFlags returns empty object when no flags', () => {
  conditionalDialogueService.reset();
  const r = conditionalDialogueService.getFlags(1);
  assert(r.success);
  assertEqual(Object.keys(r.flags).length, 0);
});

test('getFlags fails for invalid characterId', () => {
  const r = conditionalDialogueService.getFlags(0);
  assert(!r.success);
});

test('flags are per character', () => {
  conditionalDialogueService.reset();
  conditionalDialogueService.setFlag(1, 'char1_flag');
  const r2 = conditionalDialogueService.getFlags(2);
  assert(r2.flags['char1_flag'] === undefined);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
