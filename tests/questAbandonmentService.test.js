/**
 * Tests for Quest Abandonment Service
 * Covers: canAbandonQuest, abandonQuest, abandonAllQuests,
 *         getAbandonmentHistory, hasAbandoned, getAbandonedAt, events
 */

const abandonmentService = require('../server/services/questAbandonmentService');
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

// ==========================================
// Helpers
// ==========================================

function makeQuest(overrides = {}) {
  return {
    title: 'Test Quest',
    description: 'A test quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 3, description: 'Kill goblins' }],
    rewards: { experience: 100, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: 100, prerequisiteQuests: [] },
    giverNpcId: null,
    completionNpcId: null,
    repeatable: false,
    cooldownHours: 0,
    isActive: true,
    sortOrder: 1,
    ...overrides
  };
}

function resetAll() {
  questService.reset();
  questAcceptanceService.reset();
  abandonmentService.reset();
}

function addAndAcceptQuest(characterId, questOverrides = {}) {
  const q = questService.addQuest(makeQuest(questOverrides));
  questAcceptanceService.acceptQuest(characterId, q.quest.id);
  return q.quest;
}

console.log('\n=== Quest Abandonment Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports ABANDONMENT_RESULTS', () => {
  const r = abandonmentService.ABANDONMENT_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.QUEST_NOT_ACTIVE === 'quest_not_active');
  assert(r.CANNOT_ABANDON === 'cannot_abandon');
});

test('exports ABANDONMENT_EVENTS', () => {
  assert(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED === 'quest_abandoned');
});

test('exports all required functions', () => {
  const fns = ['abandonQuest', 'abandonAllQuests', 'canAbandonQuest',
    'getAbandonmentHistory', 'hasAbandoned', 'getAbandonedAt', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof abandonmentService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// canAbandonQuest
// ==========================================
console.log('\n--- canAbandonQuest Tests ---');

test('fails for invalid character', () => {
  const r = abandonmentService.canAbandonQuest(0, 'quest_1');
  assert(!r.canAbandon);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.INVALID_CHARACTER);
});

test('fails when quest not active', () => {
  resetAll();
  const r = abandonmentService.canAbandonQuest(1, 'nonexistent_quest');
  assert(!r.canAbandon);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.QUEST_NOT_ACTIVE);
});

test('returns canAbandon=true for active quest', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  const r = abandonmentService.canAbandonQuest(1, quest.id);
  assert(r.canAbandon, r.reason);
});

// ==========================================
// abandonQuest
// ==========================================
console.log('\n--- abandonQuest Tests ---');

test('fails for invalid character', () => {
  const r = abandonmentService.abandonQuest(0, 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.INVALID_CHARACTER);
});

test('fails when quest not active', () => {
  resetAll();
  const r = abandonmentService.abandonQuest(1, 'nonexistent_quest');
  assert(!r.success);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.QUEST_NOT_ACTIVE);
});

test('succeeds for active quest', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  const r = abandonmentService.abandonQuest(1, quest.id);
  assert(r.success, r.reason);
  assertEqual(r.questId, quest.id);
});

test('quest is no longer active after abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  assert(questAcceptanceService.hasActiveQuest(1, quest.id));
  abandonmentService.abandonQuest(1, quest.id);
  assert(!questAcceptanceService.hasActiveQuest(1, quest.id));
});

test('quest is NOT marked as completed after abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  assert(!questAcceptanceService.hasCompletedQuest(1, quest.id));
});

test('includes questTitle in response', () => {
  resetAll();
  const quest = addAndAcceptQuest(1, { title: 'Slay the Dragon' });
  const r = abandonmentService.abandonQuest(1, quest.id);
  assert(r.success);
  assertEqual(r.questTitle, 'Slay the Dragon');
});

test('includes message in response', () => {
  resetAll();
  const quest = addAndAcceptQuest(1, { title: 'Hunt Wolves' });
  const r = abandonmentService.abandonQuest(1, quest.id);
  assert(r.message.includes('Hunt Wolves'));
});

test('accepts optional reason parameter', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  const r = abandonmentService.abandonQuest(1, quest.id, { reason: 'Too hard' });
  assert(r.success);
});

test('second abandon of same quest fails (no longer active)', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  const r = abandonmentService.abandonQuest(1, quest.id);
  assert(!r.success);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.QUEST_NOT_ACTIVE);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits QUEST_ABANDONED on abandon', () => {
  resetAll();
  let fired = null;
  abandonmentService.on(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED, data => { fired = data; });
  const quest = addAndAcceptQuest(1, { title: 'Hunt Wolves' });
  abandonmentService.abandonQuest(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.questId, quest.id);
  assertEqual(fired.questTitle, 'Hunt Wolves');
  assert(Number.isInteger(fired.abandonedAt));
});

test('event includes reason when provided', () => {
  resetAll();
  let fired = null;
  abandonmentService.on(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED, data => { fired = data; });
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id, { reason: 'Player quit' });
  assert(fired !== null);
  assertEqual(fired.reason, 'Player quit');
});

test('event reason is null when not provided', () => {
  resetAll();
  let fired = null;
  abandonmentService.on(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED, data => { fired = data; });
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.reason, null);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  abandonmentService.on(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED, fn);
  abandonmentService.off(abandonmentService.ABANDONMENT_EVENTS.QUEST_ABANDONED, fn);
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  assertEqual(count, 0);
});

// ==========================================
// abandonAllQuests
// ==========================================
console.log('\n--- abandonAllQuests Tests ---');

test('fails for invalid character', () => {
  const r = abandonmentService.abandonAllQuests(0);
  assert(!r.success);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.INVALID_CHARACTER);
});

test('returns empty when no active quests', () => {
  resetAll();
  const r = abandonmentService.abandonAllQuests(1);
  assert(r.success);
  assertEqual(r.count, 0);
  assert(Array.isArray(r.abandoned));
});

test('abandons all active quests', () => {
  resetAll();
  const q1 = addAndAcceptQuest(1, { title: 'Quest A' });
  const q2 = addAndAcceptQuest(1, { title: 'Quest B' });
  const r = abandonmentService.abandonAllQuests(1);
  assert(r.success);
  assertEqual(r.count, 2);
  assert(!questAcceptanceService.hasActiveQuest(1, q1.id));
  assert(!questAcceptanceService.hasActiveQuest(1, q2.id));
});

test('returns list of abandoned quest ids', () => {
  resetAll();
  const q = addAndAcceptQuest(1);
  const r = abandonmentService.abandonAllQuests(1);
  assert(r.abandoned.includes(q.id));
});

// ==========================================
// hasAbandoned & getAbandonedAt
// ==========================================
console.log('\n--- hasAbandoned & getAbandonedAt Tests ---');

test('hasAbandoned returns false for invalid character', () => {
  assert(!abandonmentService.hasAbandoned(0, 'quest_1'));
});

test('hasAbandoned returns false before abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  assert(!abandonmentService.hasAbandoned(1, quest.id));
});

test('hasAbandoned returns true after abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  assert(abandonmentService.hasAbandoned(1, quest.id));
});

test('getAbandonedAt returns null before abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  assertEqual(abandonmentService.getAbandonedAt(1, quest.id), null);
});

test('getAbandonedAt returns timestamp after abandonment', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  const before = Date.now();
  abandonmentService.abandonQuest(1, quest.id);
  const ts = abandonmentService.getAbandonedAt(1, quest.id);
  assert(ts !== null);
  assert(ts >= before);
  assert(ts <= Date.now());
});

// ==========================================
// getAbandonmentHistory
// ==========================================
console.log('\n--- getAbandonmentHistory Tests ---');

test('fails for invalid character', () => {
  const r = abandonmentService.getAbandonmentHistory(0);
  assert(!r.success);
  assertEqual(r.errorCode, abandonmentService.ABANDONMENT_RESULTS.INVALID_CHARACTER);
});

test('returns empty history for character with no abandonments', () => {
  resetAll();
  const r = abandonmentService.getAbandonmentHistory(1);
  assert(r.success);
  assertEqual(r.history.length, 0);
});

test('records abandonment in history', () => {
  resetAll();
  const quest = addAndAcceptQuest(1);
  abandonmentService.abandonQuest(1, quest.id);
  const r = abandonmentService.getAbandonmentHistory(1);
  assert(r.success);
  assertEqual(r.history.length, 1);
  assertEqual(r.history[0].questId, quest.id);
  assert(Number.isInteger(r.history[0].abandonedAt));
});

test('history is sorted newest-first', () => {
  resetAll();
  const q1 = addAndAcceptQuest(1, { title: 'Quest A' });
  const q2 = addAndAcceptQuest(1, { title: 'Quest B' });
  abandonmentService.abandonQuest(1, q1.id);
  abandonmentService.abandonQuest(1, q2.id);
  const r = abandonmentService.getAbandonmentHistory(1);
  assert(r.success);
  assert(r.history[0].abandonedAt >= r.history[1].abandonedAt);
});

test('history is per-character (does not mix characters)', () => {
  resetAll();
  const q1 = addAndAcceptQuest(1);
  const q2 = addAndAcceptQuest(2, { title: 'Other Quest' });
  abandonmentService.abandonQuest(1, q1.id);
  abandonmentService.abandonQuest(2, q2.id);
  const r1 = abandonmentService.getAbandonmentHistory(1);
  const r2 = abandonmentService.getAbandonmentHistory(2);
  assertEqual(r1.history.length, 1);
  assertEqual(r2.history.length, 1);
  assertEqual(r1.history[0].questId, q1.id);
  assertEqual(r2.history[0].questId, q2.id);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
