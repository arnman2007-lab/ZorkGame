/**
 * Tests for Quest Objective Validator
 * Covers: validateObjective, validateQuestEvent, convenience validators,
 *         all objective types (kill, collect, deliver, explore, escort, chain)
 */

const validator = require('../server/services/questObjectiveValidator');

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

// Helper: make an objective
function makeObjective(overrides = {}) {
  return {
    id: 1,
    type: 'kill',
    target: 'goblin',
    required: 5,
    current: 0,
    completed: false,
    description: 'Kill goblins',
    ...overrides
  };
}

// Helper: make a kill event
function killEvent(target = 'goblin', amount = 1) {
  return { type: 'kill', target, amount };
}

console.log('\n=== Quest Objective Validator Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports VALIDATOR_RESULTS', () => {
  const r = validator.VALIDATOR_RESULTS;
  assert(r.VALID === 'valid');
  assert(r.TYPE_MISMATCH === 'type_mismatch');
  assert(r.TARGET_MISMATCH === 'target_mismatch');
  assert(r.OBJECTIVE_COMPLETE === 'objective_complete');
  assert(r.INVALID_OBJECTIVE === 'invalid_objective');
  assert(r.INVALID_EVENT === 'invalid_event');
});

test('exports all required functions', () => {
  const fns = ['validateObjective', 'validateQuestEvent',
    'validateKillEvent', 'validateCollectEvent', 'validateExploreEvent', 'validateDeliverEvent',
    'isSupportedObjectiveType', 'getSupportedObjectiveTypes'];
  for (const fn of fns) assert(typeof validator[fn] === 'function', `Missing: ${fn}`);
});

test('isSupportedObjectiveType returns true for all types', () => {
  for (const t of ['kill', 'collect', 'deliver', 'explore', 'escort', 'chain']) {
    assert(validator.isSupportedObjectiveType(t), `${t} should be supported`);
  }
});

test('getSupportedObjectiveTypes returns all types', () => {
  const types = validator.getSupportedObjectiveTypes();
  assert(Array.isArray(types));
  assert(types.includes('kill'));
  assert(types.includes('collect'));
  assert(types.includes('deliver'));
  assert(types.includes('explore'));
  assert(types.includes('escort'));
  assert(types.includes('chain'));
});

// ==========================================
// validateObjective - general
// ==========================================
console.log('\n--- validateObjective General Tests ---');

test('returns valid=true for matching event', () => {
  const r = validator.validateObjective(makeObjective(), killEvent('goblin'));
  assert(r.valid, r.reason);
  assertEqual(r.effectiveAmount, 1);
});

test('effectiveAmount defaults to 1 when event has no amount', () => {
  const r = validator.validateObjective(makeObjective(), { type: 'kill', target: 'goblin' });
  assert(r.valid);
  assertEqual(r.effectiveAmount, 1);
});

test('effectiveAmount uses event amount when provided', () => {
  const r = validator.validateObjective(makeObjective(), killEvent('goblin', 3));
  assert(r.valid);
  assertEqual(r.effectiveAmount, 3);
});

test('fails for completed objective', () => {
  const obj = makeObjective({ completed: true });
  const r = validator.validateObjective(obj, killEvent('goblin'));
  assert(!r.valid);
  assertEqual(r.errorCode, validator.VALIDATOR_RESULTS.OBJECTIVE_COMPLETE);
});

test('fails for null objective', () => {
  const r = validator.validateObjective(null, killEvent('goblin'));
  assert(!r.valid);
  assertEqual(r.errorCode, validator.VALIDATOR_RESULTS.INVALID_OBJECTIVE);
});

test('fails for null event', () => {
  const r = validator.validateObjective(makeObjective(), null);
  assert(!r.valid);
  assertEqual(r.errorCode, validator.VALIDATOR_RESULTS.INVALID_EVENT);
});

// ==========================================
// Kill objective validation
// ==========================================
console.log('\n--- Kill Objective Tests ---');

test('valid: kill event matches kill objective', () => {
  const r = validator.validateObjective(makeObjective({ target: 'goblin' }), killEvent('goblin'));
  assert(r.valid, r.reason);
});

test('valid: kill objective with null target matches any enemy', () => {
  const r = validator.validateObjective(makeObjective({ target: null }), killEvent('goblin'));
  assert(r.valid, r.reason);
});

test('valid: kill target matching is case-insensitive', () => {
  const r = validator.validateObjective(makeObjective({ target: 'Goblin' }), killEvent('goblin'));
  assert(r.valid, r.reason);
});

test('invalid: wrong kill target', () => {
  const r = validator.validateObjective(makeObjective({ target: 'goblin' }), killEvent('orc'));
  assert(!r.valid);
  assert(r.reason.includes('orc'));
});

test('invalid: collect event on kill objective', () => {
  const r = validator.validateObjective(makeObjective({ type: 'kill' }), { type: 'collect', target: 'goblin' });
  assert(!r.valid);
  assertEqual(r.errorCode, validator.VALIDATOR_RESULTS.TYPE_MISMATCH);
});

// ==========================================
// Collect objective validation
// ==========================================
console.log('\n--- Collect Objective Tests ---');

test('valid: collect event matches collect objective', () => {
  const obj = makeObjective({ type: 'collect', target: 'herb' });
  const r = validator.validateObjective(obj, { type: 'collect', target: 'herb', amount: 2 });
  assert(r.valid, r.reason);
  assertEqual(r.effectiveAmount, 2);
});

test('valid: collect with null target matches any item', () => {
  const obj = makeObjective({ type: 'collect', target: null });
  const r = validator.validateObjective(obj, { type: 'collect', target: 'herb' });
  assert(r.valid, r.reason);
});

test('invalid: wrong item in collect event', () => {
  const obj = makeObjective({ type: 'collect', target: 'herb' });
  const r = validator.validateObjective(obj, { type: 'collect', target: 'wood' });
  assert(!r.valid);
  assert(r.reason.includes('wood'));
});

test('invalid: kill event on collect objective', () => {
  const obj = makeObjective({ type: 'collect', target: 'herb' });
  const r = validator.validateObjective(obj, { type: 'kill', target: 'herb' });
  assert(!r.valid);
});

// ==========================================
// Deliver objective validation
// ==========================================
console.log('\n--- Deliver Objective Tests ---');

test('valid: deliver event matches deliver objective', () => {
  const obj = makeObjective({ type: 'deliver', target: 'village_elder' });
  const r = validator.validateObjective(obj, { type: 'deliver', target: 'village_elder' });
  assert(r.valid, r.reason);
});

test('invalid: wrong deliver target', () => {
  const obj = makeObjective({ type: 'deliver', target: 'village_elder' });
  const r = validator.validateObjective(obj, { type: 'deliver', target: 'blacksmith' });
  assert(!r.valid);
});

test('invalid: kill event on deliver objective', () => {
  const obj = makeObjective({ type: 'deliver', target: 'village_elder' });
  const r = validator.validateObjective(obj, { type: 'kill', target: 'village_elder' });
  assert(!r.valid);
});

// ==========================================
// Explore objective validation
// ==========================================
console.log('\n--- Explore Objective Tests ---');

test('valid: explore event matches explore objective', () => {
  const obj = makeObjective({ type: 'explore', target: 'dark_forest' });
  const r = validator.validateObjective(obj, { type: 'explore', target: 'dark_forest' });
  assert(r.valid, r.reason);
  assertEqual(r.effectiveAmount, 1);
});

test('valid: case-insensitive explore target', () => {
  const obj = makeObjective({ type: 'explore', target: 'Dark Forest' });
  const r = validator.validateObjective(obj, { type: 'explore', target: 'dark forest' });
  assert(r.valid, r.reason);
});

test('invalid: wrong explore location', () => {
  const obj = makeObjective({ type: 'explore', target: 'dark_forest' });
  const r = validator.validateObjective(obj, { type: 'explore', target: 'mountain_top' });
  assert(!r.valid);
});

// ==========================================
// Escort objective validation
// ==========================================
console.log('\n--- Escort Objective Tests ---');

test('valid: escort event matches escort objective', () => {
  const obj = makeObjective({ type: 'escort', target: 'princess' });
  const r = validator.validateObjective(obj, { type: 'escort', target: 'princess' });
  assert(r.valid, r.reason);
});

test('invalid: wrong escort target', () => {
  const obj = makeObjective({ type: 'escort', target: 'princess' });
  const r = validator.validateObjective(obj, { type: 'escort', target: 'merchant' });
  assert(!r.valid);
});

// ==========================================
// Chain objective validation
// ==========================================
console.log('\n--- Chain Objective Tests ---');

test('valid: chain event matches chain objective', () => {
  const obj = makeObjective({ type: 'chain', target: 'quest_1' });
  const r = validator.validateObjective(obj, { type: 'chain', target: 'quest_1' });
  assert(r.valid, r.reason);
});

test('invalid: wrong chain target', () => {
  const obj = makeObjective({ type: 'chain', target: 'quest_1' });
  const r = validator.validateObjective(obj, { type: 'chain', target: 'quest_2' });
  assert(!r.valid);
});

// ==========================================
// validateQuestEvent
// ==========================================
console.log('\n--- validateQuestEvent Tests ---');

test('returns matching objectives for event', () => {
  const activeQuest = {
    questId: 'quest_1',
    objectives: [
      makeObjective({ id: 1, type: 'kill', target: 'goblin' }),
      makeObjective({ id: 2, type: 'collect', target: 'herb' })
    ]
  };
  const matches = validator.validateQuestEvent(activeQuest, killEvent('goblin'));
  assertEqual(matches.length, 1);
  assertEqual(matches[0].objectiveId, 1);
  assertEqual(matches[0].effectiveAmount, 1);
});

test('returns empty when no objectives match', () => {
  const activeQuest = {
    questId: 'quest_1',
    objectives: [makeObjective({ id: 1, type: 'kill', target: 'goblin' })]
  };
  const matches = validator.validateQuestEvent(activeQuest, { type: 'kill', target: 'orc' });
  assertEqual(matches.length, 0);
});

test('matches multiple objectives of same type', () => {
  const activeQuest = {
    questId: 'quest_1',
    objectives: [
      makeObjective({ id: 1, type: 'kill', target: null }), // any kill
      makeObjective({ id: 2, type: 'kill', target: 'goblin' }) // specific kill
    ]
  };
  const matches = validator.validateQuestEvent(activeQuest, killEvent('goblin'));
  assertEqual(matches.length, 2);
});

test('skips completed objectives', () => {
  const activeQuest = {
    questId: 'quest_1',
    objectives: [
      makeObjective({ id: 1, type: 'kill', target: 'goblin', completed: true }),
      makeObjective({ id: 2, type: 'kill', target: 'goblin', completed: false })
    ]
  };
  const matches = validator.validateQuestEvent(activeQuest, killEvent('goblin'));
  assertEqual(matches.length, 1);
  assertEqual(matches[0].objectiveId, 2);
});

test('returns empty array for null activeQuest', () => {
  const matches = validator.validateQuestEvent(null, killEvent('goblin'));
  assert(Array.isArray(matches));
  assertEqual(matches.length, 0);
});

// ==========================================
// Convenience validators
// ==========================================
console.log('\n--- Convenience Validator Tests ---');

test('validateKillEvent works', () => {
  const obj = makeObjective({ type: 'kill', target: 'goblin' });
  const r = validator.validateKillEvent(obj, 'goblin');
  assert(r.valid, r.reason);
});

test('validateKillEvent fails for wrong enemy', () => {
  const obj = makeObjective({ type: 'kill', target: 'goblin' });
  const r = validator.validateKillEvent(obj, 'orc');
  assert(!r.valid);
});

test('validateCollectEvent works', () => {
  const obj = makeObjective({ type: 'collect', target: 'herb' });
  const r = validator.validateCollectEvent(obj, 'herb', 3);
  assert(r.valid, r.reason);
  assertEqual(r.effectiveAmount, 3);
});

test('validateExploreEvent works', () => {
  const obj = makeObjective({ type: 'explore', target: 'cave' });
  const r = validator.validateExploreEvent(obj, 'cave');
  assert(r.valid, r.reason);
});

test('validateDeliverEvent works', () => {
  const obj = makeObjective({ type: 'deliver', target: 'merchant' });
  const r = validator.validateDeliverEvent(obj, 'merchant');
  assert(r.valid, r.reason);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
