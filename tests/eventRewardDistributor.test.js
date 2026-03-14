/**
 * Tests for eventRewardDistributor
 */

const dist = require('../server/services/eventRewardDistributor');
const { REWARD_TYPES, DISTRIBUTION_STRATEGY } = dist;

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  const ok = actual === expected;
  if (ok) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
    failed++;
  }
}

function test(name, fn) {
  console.log(`\n${name}`);
  fn();
}

// ==========================================
// Sample data helpers
// ==========================================

function makeParticipants(...actionCounts) {
  return actionCounts.map((count, i) => ({
    characterId: String(i + 1),
    eventId: 'evt1',
    actionCount: count,
    joinedAt: Date.now(),
    lastActionAt: Date.now(),
    actions: {}
  }));
}

// ==========================================
// validateReward
// ==========================================

test('validateReward - valid currency reward', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.CURRENCY, amount: 100 });
  assert(r.valid, 'currency reward with amount is valid');
});

test('validateReward - valid experience reward', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.EXPERIENCE, amount: 500 });
  assert(r.valid, 'experience reward with amount is valid');
});

test('validateReward - valid item reward', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.ITEM, itemId: 'sword_001', quantity: 1 });
  assert(r.valid, 'item reward with itemId is valid');
});

test('validateReward - item reward without quantity defaults ok', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.ITEM, itemId: 'potion_001' });
  assert(r.valid, 'item reward without quantity is valid (quantity optional)');
});

test('validateReward - missing type', () => {
  const r = dist.validateReward({ amount: 100 });
  assert(!r.valid, 'invalid without type');
});

test('validateReward - currency with zero amount', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.CURRENCY, amount: 0 });
  assert(!r.valid, 'currency amount must be positive');
});

test('validateReward - item without itemId', () => {
  const r = dist.validateReward({ type: REWARD_TYPES.ITEM, quantity: 2 });
  assert(!r.valid, 'item reward requires itemId');
});

test('validateReward - null input', () => {
  const r = dist.validateReward(null);
  assert(!r.valid, 'null is invalid');
});

// ==========================================
// validateConfig
// ==========================================

test('validateConfig - valid equal strategy', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 50 }
  });
  assert(r.valid, 'equal strategy config is valid');
});

test('validateConfig - valid threshold strategy', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.THRESHOLD,
    minimumActions: 3,
    reward: { type: REWARD_TYPES.EXPERIENCE, amount: 200 }
  });
  assert(r.valid, 'threshold strategy config is valid');
});

test('validateConfig - threshold strategy missing minimumActions', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.THRESHOLD,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 50 }
  });
  assert(!r.valid, 'threshold without minimumActions is invalid');
});

test('validateConfig - valid ranked strategy', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [
      { rank: 1, reward: { type: REWARD_TYPES.CURRENCY, amount: 1000 } },
      { rank: 2, reward: { type: REWARD_TYPES.CURRENCY, amount: 500 } },
      { minRank: 3, maxRank: 10, reward: { type: REWARD_TYPES.CURRENCY, amount: 100 } }
    ]
  });
  assert(r.valid, 'ranked strategy with mixed rank/range tiers is valid');
});

test('validateConfig - ranked strategy empty tiers', () => {
  const r = dist.validateConfig({ strategy: DISTRIBUTION_STRATEGY.RANKED, tiers: [] });
  assert(!r.valid, 'ranked with empty tiers is invalid');
});

test('validateConfig - ranked strategy tier without rank or range', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [{ reward: { type: REWARD_TYPES.CURRENCY, amount: 100 } }]
  });
  assert(!r.valid, 'ranked tier without rank/minRank+maxRank is invalid');
});

test('validateConfig - ranked strategy tier with inverted range', () => {
  const r = dist.validateConfig({
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [{ minRank: 5, maxRank: 2, reward: { type: REWARD_TYPES.CURRENCY, amount: 100 } }]
  });
  assert(!r.valid, 'minRank > maxRank is invalid');
});

test('validateConfig - unknown strategy', () => {
  const r = dist.validateConfig({ strategy: 'lottery' });
  assert(!r.valid, 'unknown strategy is invalid');
});

// ==========================================
// calculateRewards - equal
// ==========================================

test('calculateRewards - equal: all participants get reward', () => {
  const participants = makeParticipants(5, 2, 8);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 100 }
  };
  const results = dist.calculateRewards(participants, config);
  assertEqual(results.length, 3, 'all 3 participants rewarded');
  assert(results.every(r => r.reward.amount === 100), 'all receive 100 copper');
});

test('calculateRewards - equal: empty participants returns empty', () => {
  const results = dist.calculateRewards([], {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 50 }
  });
  assertEqual(results.length, 0, 'empty participants → empty results');
});

// ==========================================
// calculateRewards - threshold
// ==========================================

test('calculateRewards - threshold: only qualifying participants rewarded', () => {
  const participants = makeParticipants(1, 5, 3, 10, 2);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.THRESHOLD,
    minimumActions: 3,
    reward: { type: REWARD_TYPES.EXPERIENCE, amount: 300 }
  };
  const results = dist.calculateRewards(participants, config);
  // actionCounts: 1 (no), 5 (yes), 3 (yes), 10 (yes), 2 (no) → 3 qualify
  assertEqual(results.length, 3, '3 participants meet threshold');
  assert(results.every(r => r.reward.amount === 300), 'all qualifying get 300 XP');
});

test('calculateRewards - threshold: none qualify', () => {
  const participants = makeParticipants(1, 0, 2);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.THRESHOLD,
    minimumActions: 5,
    reward: { type: REWARD_TYPES.EXPERIENCE, amount: 200 }
  };
  const results = dist.calculateRewards(participants, config);
  assertEqual(results.length, 0, 'none qualify when all below threshold');
});

// ==========================================
// calculateRewards - ranked
// ==========================================

test('calculateRewards - ranked: participants sorted by actionCount', () => {
  const participants = makeParticipants(3, 10, 7); // chars 1,2,3 with 3,10,7 actions
  const config = {
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [
      { rank: 1, reward: { type: REWARD_TYPES.CURRENCY, amount: 1000 } },
      { rank: 2, reward: { type: REWARD_TYPES.CURRENCY, amount: 500 } },
      { rank: 3, reward: { type: REWARD_TYPES.CURRENCY, amount: 250 } }
    ]
  };
  const results = dist.calculateRewards(participants, config);
  assertEqual(results.length, 3, 'all 3 rewarded');
  // char2 (10 actions) → rank 1 → 1000; char3 (7) → rank 2 → 500; char1 (3) → rank 3 → 250
  assertEqual(results[0].characterId, '2', 'rank 1 is char2');
  assertEqual(results[0].reward.amount, 1000, 'rank 1 gets 1000');
  assertEqual(results[1].characterId, '3', 'rank 2 is char3');
  assertEqual(results[1].reward.amount, 500, 'rank 2 gets 500');
  assertEqual(results[2].characterId, '1', 'rank 3 is char1');
  assertEqual(results[2].reward.amount, 250, 'rank 3 gets 250');
});

test('calculateRewards - ranked: participants beyond tier range get no reward', () => {
  const participants = makeParticipants(10, 8, 6, 4, 2);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [
      { rank: 1, reward: { type: REWARD_TYPES.CURRENCY, amount: 1000 } },
      { rank: 2, reward: { type: REWARD_TYPES.CURRENCY, amount: 500 } }
    ]
  };
  const results = dist.calculateRewards(participants, config);
  assertEqual(results.length, 2, 'only top 2 receive rewards');
});

test('calculateRewards - ranked: range tier covers multiple ranks', () => {
  const participants = makeParticipants(10, 8, 6, 4, 2);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [
      { rank: 1, reward: { type: REWARD_TYPES.CURRENCY, amount: 1000 } },
      { minRank: 2, maxRank: 5, reward: { type: REWARD_TYPES.CURRENCY, amount: 200 } }
    ]
  };
  const results = dist.calculateRewards(participants, config);
  assertEqual(results.length, 5, 'all 5 participants rewarded via range tier');
  assertEqual(results[0].reward.amount, 1000, 'rank 1 gets 1000');
  assertEqual(results[1].reward.amount, 200, 'rank 2 gets 200 (range tier)');
  assertEqual(results[4].reward.amount, 200, 'rank 5 gets 200 (range tier)');
});

// ==========================================
// distributeRewards
// ==========================================

test('distributeRewards - success with no applyFn', () => {
  const participants = makeParticipants(5, 10);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 100 }
  };
  const out = dist.distributeRewards('evt1', participants, config);
  assert(out.success, 'distributeRewards succeeds');
  assertEqual(out.eventId, 'evt1', 'eventId preserved');
  assertEqual(out.strategy, DISTRIBUTION_STRATEGY.EQUAL, 'strategy preserved');
  assertEqual(out.totalParticipants, 2, 'totalParticipants = 2');
  assertEqual(out.rewardedCount, 2, 'rewardedCount = 2');
  assertEqual(out.results.length, 2, '2 result entries');
  assert(out.results.every(r => r.applied), 'all applied (no applyFn → applied=true)');
});

test('distributeRewards - applyFn called for each recipient', () => {
  const participants = makeParticipants(3, 7, 5);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.EXPERIENCE, amount: 200 }
  };
  const applied = [];
  dist.distributeRewards('evt2', participants, config, (charId, reward) => {
    applied.push({ charId, reward });
  });
  assertEqual(applied.length, 3, 'applyFn called 3 times');
  assert(applied.every(a => a.reward.amount === 200), 'each call receives correct reward');
});

test('distributeRewards - applyFn errors are captured per-result', () => {
  const participants = makeParticipants(5);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 50 }
  };
  const out = dist.distributeRewards('evt3', participants, config, () => {
    throw new Error('DB unavailable');
  });
  assert(out.success, 'overall success still true');
  assertEqual(out.rewardedCount, 0, 'rewardedCount = 0 (all failed)');
  assertEqual(out.results[0].applied, false, 'applied is false');
  assert(out.results[0].applyError.includes('DB unavailable'), 'applyError recorded');
});

test('distributeRewards - missing eventId returns error', () => {
  const out = dist.distributeRewards('', [], {
    strategy: DISTRIBUTION_STRATEGY.EQUAL,
    reward: { type: REWARD_TYPES.CURRENCY, amount: 50 }
  });
  assert(!out.success, 'fails without eventId');
  assert(!!out.error, 'error message present');
});

test('distributeRewards - invalid config returns error', () => {
  const out = dist.distributeRewards('evt4', [], { strategy: 'bad' });
  assert(!out.success, 'fails with invalid config');
  assert(!!out.error, 'error message present');
});

test('distributeRewards - threshold strategy filters correctly', () => {
  const participants = makeParticipants(1, 5, 10, 2, 8);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.THRESHOLD,
    minimumActions: 5,
    reward: { type: REWARD_TYPES.ITEM, itemId: 'event_badge' }
  };
  const rewards = [];
  const out = dist.distributeRewards('evt5', participants, config, (charId) => {
    rewards.push(charId);
  });
  assert(out.success, 'success');
  assertEqual(out.rewardedCount, 3, '3 participants meet threshold of 5');
  assertEqual(rewards.length, 3, 'applyFn called 3 times');
});

test('distributeRewards - ranked strategy distributes in rank order', () => {
  const participants = makeParticipants(5, 20, 15);
  const config = {
    strategy: DISTRIBUTION_STRATEGY.RANKED,
    tiers: [
      { rank: 1, reward: { type: REWARD_TYPES.CURRENCY, amount: 1000 } },
      { rank: 2, reward: { type: REWARD_TYPES.CURRENCY, amount: 500 } },
      { rank: 3, reward: { type: REWARD_TYPES.CURRENCY, amount: 250 } }
    ]
  };
  const out = dist.distributeRewards('evt6', participants, config);
  assert(out.success, 'success');
  assertEqual(out.results[0].reward.amount, 1000, 'rank 1 gets 1000');
  assertEqual(out.results[1].reward.amount, 500, 'rank 2 gets 500');
  assertEqual(out.results[2].reward.amount, 250, 'rank 3 gets 250');
});

// ==========================================
// Summary
// ==========================================

console.log(`\n==========================================`);
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log(`==========================================\n`);

if (failed > 0) {
  process.exit(1);
}
