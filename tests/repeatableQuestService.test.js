/**
 * Tests for Repeatable Quest Service
 * Covers: createDailyQuest, createWeeklyQuest, createRepeatableQuest,
 *         checkCooldown, recordCompletion, acceptRepeatableQuest,
 *         getAvailableRepeatableQuests, getCharacterCooldowns
 */

const repeatableQuestService = require('../server/services/repeatableQuestService');
const questService = require('../server/services/questService');
const questAcceptanceService = require('../server/services/questAcceptanceService');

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
  repeatableQuestService.reset();
}

const HOUR_MS = 60 * 60 * 1000;

function makeQuestData(overrides = {}) {
  return {
    title: 'Daily Bounty',
    description: 'Complete the daily bounty',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 5, description: 'Kill goblins' }],
    rewards: { experience: 100, currency: { silver: 5 }, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null,
    completionNpcId: null,
    isActive: true,
    sortOrder: 0,
    ...overrides
  };
}

console.log('\n=== Repeatable Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports COOLDOWN_PERIODS', () => {
  const c = repeatableQuestService.COOLDOWN_PERIODS;
  assertEqual(c.DAILY, 24);
  assertEqual(c.WEEKLY, 168);
});

test('exports REPEATABLE_QUEST_RESULTS', () => {
  const r = repeatableQuestService.REPEATABLE_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.NOT_REPEATABLE === 'not_repeatable');
  assert(r.ON_COOLDOWN === 'on_cooldown');
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
});

test('exports all required functions', () => {
  const fns = ['createDailyQuest', 'createWeeklyQuest', 'createRepeatableQuest',
    'recordCompletion', 'checkCooldown', 'acceptRepeatableQuest',
    'getAvailableRepeatableQuests', 'getCharacterCooldowns', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof repeatableQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createDailyQuest
// ==========================================
console.log('\n--- createDailyQuest Tests ---');

test('creates daily quest with repeatable=true and cooldownHours=24', () => {
  resetAll();
  const r = repeatableQuestService.createDailyQuest(makeQuestData());
  assert(r.success, r.reason || r.error);
  assertEqual(r.quest.repeatable, true);
  assertEqual(r.quest.cooldownHours, 24);
});

test('daily quest is accessible via questService', () => {
  resetAll();
  const r = repeatableQuestService.createDailyQuest(makeQuestData({ title: 'Daily Bounty' }));
  assert(r.success);
  const got = questService.getQuestById(r.quest.id);
  assert(got.success);
  assertEqual(got.quest.repeatable, true);
});

// ==========================================
// createWeeklyQuest
// ==========================================
console.log('\n--- createWeeklyQuest Tests ---');

test('creates weekly quest with cooldownHours=168', () => {
  resetAll();
  const r = repeatableQuestService.createWeeklyQuest(makeQuestData({ title: 'Weekly Challenge' }));
  assert(r.success, r.reason || r.error);
  assertEqual(r.quest.cooldownHours, 168);
});

// ==========================================
// createRepeatableQuest
// ==========================================
console.log('\n--- createRepeatableQuest Tests ---');

test('fails for invalid cooldownHours', () => {
  const r = repeatableQuestService.createRepeatableQuest(makeQuestData(), 0);
  assert(!r.success);
  assertEqual(r.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.INVALID_DATA);
});

test('fails for non-integer cooldownHours', () => {
  const r = repeatableQuestService.createRepeatableQuest(makeQuestData(), 2.5);
  assert(!r.success);
});

test('creates custom cooldown repeatable quest', () => {
  resetAll();
  const r = repeatableQuestService.createRepeatableQuest(makeQuestData({ title: 'Custom Repeatable' }), 12);
  assert(r.success, r.reason || r.error);
  assertEqual(r.quest.cooldownHours, 12);
  assertEqual(r.quest.repeatable, true);
});

// ==========================================
// recordCompletion
// ==========================================
console.log('\n--- recordCompletion Tests ---');

test('fails for invalid character', () => {
  resetAll();
  const r = repeatableQuestService.createDailyQuest(makeQuestData());
  const result = repeatableQuestService.recordCompletion(0, r.quest.id);
  assert(!result.success);
  assertEqual(result.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for non-existent quest', () => {
  const result = repeatableQuestService.recordCompletion(1, 'nonexistent_quest');
  assert(!result.success);
  assertEqual(result.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.QUEST_NOT_FOUND);
});

test('fails for non-repeatable quest', () => {
  resetAll();
  const q = questService.addQuest({ ...makeQuestData(), repeatable: false });
  const result = repeatableQuestService.recordCompletion(1, q.quest.id);
  assert(!result.success);
  assertEqual(result.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.NOT_REPEATABLE);
});

test('records completion successfully', () => {
  resetAll();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  const result = repeatableQuestService.recordCompletion(1, q.quest.id);
  assert(result.success);
});

// ==========================================
// checkCooldown
// ==========================================
console.log('\n--- checkCooldown Tests ---');

test('fails for invalid character', () => {
  const r = repeatableQuestService.checkCooldown(0, 'quest_1');
  assert(!r.available);
  assertEqual(r.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for non-repeatable quest', () => {
  resetAll();
  const q = questService.addQuest({ ...makeQuestData(), repeatable: false });
  const r = repeatableQuestService.checkCooldown(1, q.quest.id);
  assert(!r.available);
  assertEqual(r.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.NOT_REPEATABLE);
});

test('available=true when never completed', () => {
  resetAll();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  const r = repeatableQuestService.checkCooldown(1, q.quest.id);
  assert(r.available, r.reason);
  assertEqual(r.lastCompletedAt, null);
});

test('on cooldown immediately after completion', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.checkCooldown(1, q.quest.id, now + 1000); // 1 second later
  assert(!r.available);
  assertEqual(r.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.ON_COOLDOWN);
  assert(r.cooldownRemainingMs > 0);
});

test('available again after cooldown period', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  // Check 25 hours later (past 24-hour cooldown)
  const r = repeatableQuestService.checkCooldown(1, q.quest.id, now + 25 * HOUR_MS);
  assert(r.available, `Expected available, got: ${r.reason}`);
});

test('cooldownRemainingHours is ceil of remaining time', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  // 12 hours later - 12 hours remain
  const r = repeatableQuestService.checkCooldown(1, q.quest.id, now + 12 * HOUR_MS);
  assert(!r.available);
  assertEqual(r.cooldownRemainingHours, 12);
});

test('weekly quest requires 168-hour cooldown', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createWeeklyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  // Check 100 hours later - still on cooldown
  const r1 = repeatableQuestService.checkCooldown(1, q.quest.id, now + 100 * HOUR_MS);
  assert(!r1.available);
  // Check 169 hours later - available
  const r2 = repeatableQuestService.checkCooldown(1, q.quest.id, now + 169 * HOUR_MS);
  assert(r2.available);
});

// ==========================================
// acceptRepeatableQuest
// ==========================================
console.log('\n--- acceptRepeatableQuest Tests ---');

test('fails when on cooldown', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.acceptRepeatableQuest(1, q.quest.id, { now: now + 1000 });
  assert(!r.success);
  assertEqual(r.errorCode, repeatableQuestService.REPEATABLE_QUEST_RESULTS.ON_COOLDOWN);
  assert(r.cooldownRemainingMs > 0);
});

test('succeeds when cooldown expired', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.acceptRepeatableQuest(1, q.quest.id, { now: now + 25 * HOUR_MS });
  assert(r.success, r.error || r.reason);
});

test('succeeds on first attempt (never completed)', () => {
  resetAll();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  const r = repeatableQuestService.acceptRepeatableQuest(1, q.quest.id);
  assert(r.success, r.error || r.reason);
});

// ==========================================
// getAvailableRepeatableQuests
// ==========================================
console.log('\n--- getAvailableRepeatableQuests Tests ---');

test('fails for invalid character', () => {
  const r = repeatableQuestService.getAvailableRepeatableQuests(0);
  assert(!r.success);
});

test('returns empty when no repeatable quests', () => {
  resetAll();
  const r = repeatableQuestService.getAvailableRepeatableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('returns available repeatable quests', () => {
  resetAll();
  repeatableQuestService.createDailyQuest(makeQuestData({ title: 'Daily A' }));
  repeatableQuestService.createDailyQuest(makeQuestData({ title: 'Daily B' }));
  const r = repeatableQuestService.getAvailableRepeatableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 2);
});

test('excludes quests on cooldown', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData({ title: 'Daily' }));
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.getAvailableRepeatableQuests(1, { now: now + 1000 });
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

test('excludes currently active quests', () => {
  resetAll();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  const r = repeatableQuestService.getAvailableRepeatableQuests(1);
  assert(r.success);
  assertEqual(r.quests.length, 0);
});

// ==========================================
// getCharacterCooldowns
// ==========================================
console.log('\n--- getCharacterCooldowns Tests ---');

test('fails for invalid character', () => {
  assert(!repeatableQuestService.getCharacterCooldowns(0).success);
});

test('returns empty when no completions recorded', () => {
  resetAll();
  const r = repeatableQuestService.getCharacterCooldowns(1);
  assert(r.success);
  assertEqual(r.cooldowns.length, 0);
});

test('returns cooldown status for completed quests', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.getCharacterCooldowns(1, now + 1000);
  assert(r.success);
  assertEqual(r.cooldowns.length, 1);
  assertEqual(r.cooldowns[0].questId, q.quest.id);
  assertEqual(r.cooldowns[0].available, false);
  assert(r.cooldowns[0].cooldownRemainingMs > 0);
});

test('shows available=true after cooldown for completed quests', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r = repeatableQuestService.getCharacterCooldowns(1, now + 25 * HOUR_MS);
  assert(r.success);
  assertEqual(r.cooldowns[0].available, true);
  assertEqual(r.cooldowns[0].cooldownRemainingMs, 0);
});

test('cooldowns are per-character', () => {
  resetAll();
  const now = Date.now();
  const q = repeatableQuestService.createDailyQuest(makeQuestData());
  repeatableQuestService.recordCompletion(1, q.quest.id, now);
  const r2 = repeatableQuestService.getCharacterCooldowns(2, now);
  assert(r2.success);
  assertEqual(r2.cooldowns.length, 0);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
