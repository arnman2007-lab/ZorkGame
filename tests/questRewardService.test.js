/**
 * Tests for Quest Reward Service
 * Covers: previewQuestRewards, distributeQuestRewards, distributeMultipleQuestRewards,
 *         calculateTotalRewards, events
 */

const rewardService = require('../server/services/questRewardService');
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

// ==========================================
// Helpers
// ==========================================

function makeQuest(overrides = {}) {
  return {
    title: 'Test Quest',
    description: 'A test quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 3, description: 'Kill goblins' }],
    rewards: {
      experience: 200,
      currency: { gold: 5, silver: 10 },
      items: [{ id: 'item_sword', name: 'Iron Sword', quantity: 1 }]
    },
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
  rewardService.reset();
}

function addAndCompleteQuest(characterId, questOverrides = {}) {
  const q = questService.addQuest(makeQuest(questOverrides));
  questAcceptanceService.acceptQuest(characterId, q.quest.id);
  questAcceptanceService.markQuestCompleted(characterId, q.quest.id);
  return q.quest;
}

console.log('\n=== Quest Reward Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports REWARD_RESULTS', () => {
  const r = rewardService.REWARD_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.QUEST_NOT_FOUND === 'quest_definition_not_found');
  assert(r.QUEST_NOT_COMPLETED === 'quest_not_completed');
  assert(r.NO_REWARDS === 'no_rewards');
});

test('exports REWARD_EVENTS', () => {
  const e = rewardService.REWARD_EVENTS;
  assert(e.REWARDS_DISTRIBUTED === 'rewards_distributed');
  assert(e.EXPERIENCE_GRANTED === 'experience_granted');
  assert(e.CURRENCY_GRANTED === 'currency_granted');
  assert(e.ITEMS_GRANTED === 'items_granted');
});

test('exports all required functions', () => {
  const fns = ['distributeQuestRewards', 'distributeMultipleQuestRewards',
    'previewQuestRewards', 'calculateTotalRewards', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof rewardService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// previewQuestRewards
// ==========================================
console.log('\n--- previewQuestRewards Tests ---');

test('fails for unknown quest', () => {
  resetAll();
  const r = rewardService.previewQuestRewards('nonexistent_quest');
  assert(!r.success);
  assertEqual(r.errorCode, rewardService.REWARD_RESULTS.QUEST_NOT_FOUND);
});

test('returns experience, currency, items', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  const r = rewardService.previewQuestRewards(q.quest.id);
  assert(r.success);
  assertEqual(r.rewards.experience, 200);
  assertEqual(r.rewards.currency.gold, 5);
  assertEqual(r.rewards.currency.silver, 10);
  assertEqual(r.rewards.items.length, 1);
});

test('applies bonusMultiplier to experience', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ rewards: { experience: 100, currency: {}, items: [] } }));
  const r = rewardService.previewQuestRewards(q.quest.id, { bonusMultiplier: 1.5 });
  assert(r.success);
  assertEqual(r.rewards.experience, 150);
});

test('floors fractional experience after multiplier', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ rewards: { experience: 100, currency: {}, items: [] } }));
  const r = rewardService.previewQuestRewards(q.quest.id, { bonusMultiplier: 1.337 });
  assert(r.success);
  assertEqual(r.rewards.experience, 133);
});

test('defaults to 0 experience when not set', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ rewards: { currency: {}, items: [] } }));
  const r = rewardService.previewQuestRewards(q.quest.id);
  assert(r.success);
  assertEqual(r.rewards.experience, 0);
});

test('returns empty currency and items when not set', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ rewards: { experience: 50, currency: {}, items: [] } }));
  const r = rewardService.previewQuestRewards(q.quest.id);
  assert(r.success);
  assert(Object.keys(r.rewards.currency).length === 0);
  assert(r.rewards.items.length === 0);
});

test('preview does not modify quest rewards (returns copies)', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  const r = rewardService.previewQuestRewards(q.quest.id);
  r.rewards.currency.gold = 9999; // mutate the result
  // Preview again - should still be 5
  const r2 = rewardService.previewQuestRewards(q.quest.id);
  assertEqual(r2.rewards.currency.gold, 5);
});

// ==========================================
// distributeQuestRewards
// ==========================================
console.log('\n--- distributeQuestRewards Tests ---');

test('fails for invalid character', () => {
  const r = rewardService.distributeQuestRewards(0, 'quest_1');
  assert(!r.success);
  assertEqual(r.errorCode, rewardService.REWARD_RESULTS.INVALID_CHARACTER);
});

test('fails when quest not completed by character', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  // Don't mark completed
  const r = rewardService.distributeQuestRewards(1, q.quest.id);
  assert(!r.success);
  assertEqual(r.errorCode, rewardService.REWARD_RESULTS.QUEST_NOT_COMPLETED);
});

test('fails when quest definition not found', () => {
  resetAll();
  // Manually mark as completed without quest in registry
  questAcceptanceService.markQuestCompleted(1, 'ghost_quest');
  const r = rewardService.distributeQuestRewards(1, 'ghost_quest');
  assert(!r.success);
  assertEqual(r.errorCode, rewardService.REWARD_RESULTS.QUEST_NOT_FOUND);
});

test('succeeds and returns rewards', () => {
  resetAll();
  const quest = addAndCompleteQuest(1);
  const r = rewardService.distributeQuestRewards(1, quest.id);
  assert(r.success, r.reason);
  assertEqual(r.rewards.experience, 200);
  assertEqual(r.rewards.currency.gold, 5);
  assertEqual(r.rewards.currency.silver, 10);
  assertEqual(r.rewards.items.length, 1);
});

test('applies bonusMultiplier to experience in distribution', () => {
  resetAll();
  const quest = addAndCompleteQuest(1, { rewards: { experience: 100, currency: {}, items: [] } });
  const r = rewardService.distributeQuestRewards(1, quest.id, { bonusMultiplier: 2 });
  assert(r.success);
  assertEqual(r.rewards.experience, 200);
});

test('includes quest title in response', () => {
  resetAll();
  const quest = addAndCompleteQuest(1, { title: 'Slay the Dragon' });
  const r = rewardService.distributeQuestRewards(1, quest.id);
  assert(r.success);
  assertEqual(r.questTitle, 'Slay the Dragon');
});

test('includes message in response', () => {
  resetAll();
  const quest = addAndCompleteQuest(1);
  const r = rewardService.distributeQuestRewards(1, quest.id);
  assert(r.success);
  assert(typeof r.message === 'string');
  assert(r.message.includes('Quest complete'));
});

test('message includes experience amount', () => {
  resetAll();
  const quest = addAndCompleteQuest(1);
  const r = rewardService.distributeQuestRewards(1, quest.id);
  assert(r.message.includes('200'));
});

test('skips completed check when requireCompleted=false', () => {
  resetAll();
  const q = questService.addQuest(makeQuest());
  questAcceptanceService.acceptQuest(1, q.quest.id);
  // Don't mark completed
  const r = rewardService.distributeQuestRewards(1, q.quest.id, { requireCompleted: false });
  assert(r.success, r.reason);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits REWARDS_DISTRIBUTED', () => {
  resetAll();
  let fired = null;
  rewardService.on(rewardService.REWARD_EVENTS.REWARDS_DISTRIBUTED, data => { fired = data; });
  const quest = addAndCompleteQuest(1);
  rewardService.distributeQuestRewards(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.questId, quest.id);
  assertEqual(fired.rewards.experience, 200);
});

test('emits EXPERIENCE_GRANTED when experience > 0', () => {
  resetAll();
  let fired = null;
  rewardService.on(rewardService.REWARD_EVENTS.EXPERIENCE_GRANTED, data => { fired = data; });
  const quest = addAndCompleteQuest(1);
  rewardService.distributeQuestRewards(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.experience, 200);
});

test('does not emit EXPERIENCE_GRANTED when experience is 0', () => {
  resetAll();
  let fired = false;
  rewardService.on(rewardService.REWARD_EVENTS.EXPERIENCE_GRANTED, () => { fired = true; });
  const quest = addAndCompleteQuest(1, { rewards: { experience: 0, currency: {}, items: [] } });
  rewardService.distributeQuestRewards(1, quest.id);
  assert(!fired);
});

test('emits CURRENCY_GRANTED when currency provided', () => {
  resetAll();
  let fired = null;
  rewardService.on(rewardService.REWARD_EVENTS.CURRENCY_GRANTED, data => { fired = data; });
  const quest = addAndCompleteQuest(1);
  rewardService.distributeQuestRewards(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.currency.gold, 5);
});

test('does not emit CURRENCY_GRANTED when no currency', () => {
  resetAll();
  let fired = false;
  rewardService.on(rewardService.REWARD_EVENTS.CURRENCY_GRANTED, () => { fired = true; });
  const quest = addAndCompleteQuest(1, { rewards: { experience: 100, currency: {}, items: [] } });
  rewardService.distributeQuestRewards(1, quest.id);
  assert(!fired);
});

test('emits ITEMS_GRANTED when items provided', () => {
  resetAll();
  let fired = null;
  rewardService.on(rewardService.REWARD_EVENTS.ITEMS_GRANTED, data => { fired = data; });
  const quest = addAndCompleteQuest(1);
  rewardService.distributeQuestRewards(1, quest.id);
  assert(fired !== null);
  assertEqual(fired.items.length, 1);
});

test('does not emit ITEMS_GRANTED when no items', () => {
  resetAll();
  let fired = false;
  rewardService.on(rewardService.REWARD_EVENTS.ITEMS_GRANTED, () => { fired = true; });
  const quest = addAndCompleteQuest(1, { rewards: { experience: 100, currency: {}, items: [] } });
  rewardService.distributeQuestRewards(1, quest.id);
  assert(!fired);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  rewardService.on(rewardService.REWARD_EVENTS.REWARDS_DISTRIBUTED, fn);
  rewardService.off(rewardService.REWARD_EVENTS.REWARDS_DISTRIBUTED, fn);
  const quest = addAndCompleteQuest(1);
  rewardService.distributeQuestRewards(1, quest.id);
  assertEqual(count, 0);
});

// ==========================================
// distributeMultipleQuestRewards
// ==========================================
console.log('\n--- distributeMultipleQuestRewards Tests ---');

test('fails for invalid character', () => {
  const r = rewardService.distributeMultipleQuestRewards(0, ['q1', 'q2']);
  assert(!r.success);
  assertEqual(r.errorCode, rewardService.REWARD_RESULTS.INVALID_CHARACTER);
});

test('returns empty results for empty array', () => {
  const r = rewardService.distributeMultipleQuestRewards(1, []);
  assert(r.success);
  assertEqual(r.results.length, 0);
});

test('distributes rewards for multiple quests', () => {
  resetAll();
  const q1 = addAndCompleteQuest(1, { title: 'Quest A' });
  const q2 = addAndCompleteQuest(1, { title: 'Quest B' });
  const r = rewardService.distributeMultipleQuestRewards(1, [q1.id, q2.id]);
  assert(r.success);
  assertEqual(r.results.length, 2);
  assert(r.results.every(res => res.success));
});

test('includes questId in each result', () => {
  resetAll();
  const q = addAndCompleteQuest(1);
  const r = rewardService.distributeMultipleQuestRewards(1, [q.id]);
  assertEqual(r.results[0].questId, q.id);
});

// ==========================================
// calculateTotalRewards
// ==========================================
console.log('\n--- calculateTotalRewards Tests ---');

test('returns zero totals for empty array', () => {
  const r = rewardService.calculateTotalRewards([]);
  assert(r.success);
  assertEqual(r.totals.experience, 0);
  assert(Object.keys(r.totals.currency).length === 0);
  assertEqual(r.totals.items.length, 0);
});

test('sums experience across quests', () => {
  resetAll();
  const q1 = questService.addQuest(makeQuest({ rewards: { experience: 100, currency: {}, items: [] } }));
  const q2 = questService.addQuest(makeQuest({ rewards: { experience: 250, currency: {}, items: [] } }));
  const r = rewardService.calculateTotalRewards([q1.quest.id, q2.quest.id]);
  assert(r.success);
  assertEqual(r.totals.experience, 350);
});

test('sums currency of same type across quests', () => {
  resetAll();
  const q1 = questService.addQuest(makeQuest({ rewards: { experience: 0, currency: { gold: 3 }, items: [] } }));
  const q2 = questService.addQuest(makeQuest({ rewards: { experience: 0, currency: { gold: 7 }, items: [] } }));
  const r = rewardService.calculateTotalRewards([q1.quest.id, q2.quest.id]);
  assert(r.success);
  assertEqual(r.totals.currency.gold, 10);
});

test('skips unknown quest ids', () => {
  resetAll();
  const q = questService.addQuest(makeQuest({ rewards: { experience: 100, currency: {}, items: [] } }));
  const r = rewardService.calculateTotalRewards([q.quest.id, 'nonexistent_quest']);
  assert(r.success);
  assertEqual(r.totals.experience, 100);
});

test('collects all items from multiple quests', () => {
  resetAll();
  const q1 = questService.addQuest(makeQuest({ rewards: { experience: 0, currency: {}, items: [{ id: 'sword' }] } }));
  const q2 = questService.addQuest(makeQuest({ rewards: { experience: 0, currency: {}, items: [{ id: 'shield' }, { id: 'helm' }] } }));
  const r = rewardService.calculateTotalRewards([q1.quest.id, q2.quest.id]);
  assert(r.success);
  assertEqual(r.totals.items.length, 3);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
