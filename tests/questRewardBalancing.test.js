/**
 * Quest Reward Balancing Tests
 * Verifies that all beginner quests have balanced rewards (XP, currency, items).
 */

const {
  BALANCE_THRESHOLDS,
  calculateItemRewardValue,
  getTotalCurrency,
  validateQuestRewards,
  validateAllQuests,
  getQuestBalanceMetrics
} = require('../server/services/questRewardBalancingService');

const { QUESTS } = require('../database/seeds/beginnerQuests');
const { ITEMS } = require('../database/seeds/items');

// Build item value lookup from items seed
const ITEM_VALUES = {};
for (const item of ITEMS) {
  ITEM_VALUES[item.name] = item.value_copper;
}

let passed = 0;
let failed = 0;

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    console.error(`  FAIL [${label}]: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  } else {
    console.log(`  pass [${label}]`);
    passed++;
  }
}

function assertTrue(value, label) {
  if (!value) {
    console.error(`  FAIL [${label}]: expected truthy, got ${JSON.stringify(value)}`);
    failed++;
  } else {
    console.log(`  pass [${label}]`);
    passed++;
  }
}

function assertFalse(value, label) {
  if (value) {
    console.error(`  FAIL [${label}]: expected falsy, got ${JSON.stringify(value)}`);
    failed++;
  } else {
    console.log(`  pass [${label}]`);
    passed++;
  }
}

function assertInRange(value, min, max, label) {
  if (value < min || value > max) {
    console.error(`  FAIL [${label}]: ${value} not in [${min}, ${max}]`);
    failed++;
  } else {
    console.log(`  pass [${label}]`);
    passed++;
  }
}

// ==========================================
// Section 1: calculateItemRewardValue
// ==========================================
console.log('\n=== calculateItemRewardValue ===');

(function testItemValueCalculation() {
  const values = { 'Small Health Potion': 30, 'Iron Dagger': 75 };

  assertEqual(
    calculateItemRewardValue([], values),
    0,
    'empty items list returns 0'
  );

  assertEqual(
    calculateItemRewardValue([{ name: 'Small Health Potion', quantity: 1 }], values),
    30,
    'single item, quantity 1'
  );

  assertEqual(
    calculateItemRewardValue([{ name: 'Small Health Potion', quantity: 2 }], values),
    60,
    'single item, quantity 2'
  );

  assertEqual(
    calculateItemRewardValue([
      { name: 'Small Health Potion', quantity: 2 },
      { name: 'Iron Dagger', quantity: 1 }
    ], values),
    135,
    'multiple items'
  );

  assertEqual(
    calculateItemRewardValue([{ name: 'Unknown Item', quantity: 1 }], values),
    0,
    'unknown item defaults to 0 value'
  );

  assertEqual(
    calculateItemRewardValue(null, values),
    0,
    'null items returns 0'
  );
})();

// ==========================================
// Section 2: getTotalCurrency
// ==========================================
console.log('\n=== getTotalCurrency ===');

(function testGetTotalCurrency() {
  assertEqual(getTotalCurrency({ copper: 50, silver: 0, gold: 0 }), 50, 'copper only');
  assertEqual(getTotalCurrency({ copper: 0, silver: 1, gold: 0 }), 100, '1 silver = 100 copper');
  assertEqual(getTotalCurrency({ copper: 0, silver: 0, gold: 1 }), 10000, '1 gold = 10000 copper');
  assertEqual(getTotalCurrency({ copper: 30, silver: 0, gold: 0 }), 30, '30 copper');
  assertEqual(getTotalCurrency({}), 0, 'empty object returns 0');
  assertEqual(getTotalCurrency(null), 0, 'null returns 0');
  assertEqual(getTotalCurrency({ copper: 80, silver: 1, gold: 0 }), 180, 'mixed copper and silver');
})();

// ==========================================
// Section 3: validateQuestRewards - Valid cases
// ==========================================
console.log('\n=== validateQuestRewards - valid quests ===');

(function testValidQuestRewards() {
  const validKillQuest = {
    title: 'Test Kill Quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'wolf', required: 3 }],
    rewards: { experience: 75, currency: { copper: 50, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r1 = validateQuestRewards(validKillQuest, ITEM_VALUES);
  assertTrue(r1.valid, 'kill quest with 25 XP/kill is valid');
  assertEqual(r1.errors.length, 0, 'kill quest has no errors');

  const validCollectQuest = {
    title: 'Test Collect Quest',
    type: 'collect',
    objectives: [{ type: 'collect', target: 'herb', required: 5 }],
    rewards: { experience: 50, currency: { copper: 30, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r2 = validateQuestRewards(validCollectQuest, ITEM_VALUES);
  assertTrue(r2.valid, 'collect quest with 10 XP/item is valid');

  const validDeliverQuest = {
    title: 'Test Deliver Quest',
    type: 'deliver',
    objectives: [{ type: 'deliver', target: 'bread', required: 1 }],
    rewards: { experience: 40, currency: { copper: 20, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r3 = validateQuestRewards(validDeliverQuest, ITEM_VALUES);
  assertTrue(r3.valid, 'deliver quest with 40 XP is valid');

  const validExploreQuest = {
    title: 'Test Explore Quest',
    type: 'explore',
    objectives: [{ type: 'explore', target: 'locations', required: 3 }],
    rewards: { experience: 60, currency: { copper: 25, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r4 = validateQuestRewards(validExploreQuest, ITEM_VALUES);
  assertTrue(r4.valid, 'explore quest with 20 XP/location is valid');
})();

// ==========================================
// Section 4: validateQuestRewards - Invalid cases
// ==========================================
console.log('\n=== validateQuestRewards - invalid quests ===');

(function testInvalidQuestRewards() {
  // XP too low
  const lowXpQuest = {
    title: 'Too Easy',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'rat', required: 3 }],
    rewards: { experience: 10, currency: { copper: 10, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r1 = validateQuestRewards(lowXpQuest, ITEM_VALUES);
  assertFalse(r1.valid, 'quest with 10 XP is invalid (below min 25)');
  assertTrue(r1.errors.some(e => e.includes('XP too low')), 'reports XP too low error');

  // XP too high
  const highXpQuest = {
    title: 'Too Hard',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'dragon', required: 3 }],
    rewards: { experience: 300, currency: { copper: 200, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r2 = validateQuestRewards(highXpQuest, ITEM_VALUES);
  assertFalse(r2.valid, 'quest with 300 XP is invalid (above max 200)');
  assertTrue(r2.errors.some(e => e.includes('XP too high')), 'reports XP too high error');

  // XP per kill too low
  const lowXpPerKillQuest = {
    title: 'Stingy Kill',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'enemy', required: 5 }],
    rewards: { experience: 30, currency: { copper: 20, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r3 = validateQuestRewards(lowXpPerKillQuest, ITEM_VALUES);
  assertFalse(r3.valid, 'kill quest with 6 XP/kill is invalid (below min 15)');
  assertTrue(r3.errors.some(e => e.includes('XP per kill too low')), 'reports XP per kill too low');

  // XP per kill too high
  const highXpPerKillQuest = {
    title: 'Overpowered Kill',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 2 }],
    rewards: { experience: 150, currency: { copper: 100, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r4 = validateQuestRewards(highXpPerKillQuest, ITEM_VALUES);
  assertFalse(r4.valid, 'kill quest with 75 XP/kill is invalid (above max 45)');
  assertTrue(r4.errors.some(e => e.includes('XP per kill too high')), 'reports XP per kill too high');

  // Currency/XP ratio too low
  const lowCurrencyRatioQuest = {
    title: 'Cheap Quest',
    type: 'deliver',
    objectives: [{ type: 'deliver', target: 'package', required: 1 }],
    rewards: { experience: 75, currency: { copper: 5, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r5 = validateQuestRewards(lowCurrencyRatioQuest, ITEM_VALUES);
  assertFalse(r5.valid, 'quest with 0.07 currency/XP ratio is invalid (below min 0.30)');
  assertTrue(r5.errors.some(e => e.includes('Currency/XP ratio too low')), 'reports currency ratio too low');

  // Currency/XP ratio too high
  const highCurrencyRatioQuest = {
    title: 'Gold Rush',
    type: 'deliver',
    objectives: [{ type: 'deliver', target: 'package', required: 1 }],
    rewards: { experience: 25, currency: { copper: 0, silver: 5, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r6 = validateQuestRewards(highCurrencyRatioQuest, ITEM_VALUES);
  assertFalse(r6.valid, 'quest with 500/25=20.0 currency/XP ratio is invalid (above max 1.20)');
  assertTrue(r6.errors.some(e => e.includes('Currency/XP ratio too high')), 'reports currency ratio too high');

  // Item reward value too high for level 1
  const highItemValueQuest = {
    title: 'Lavish Reward',
    type: 'explore',
    objectives: [{ type: 'explore', target: 'loc', required: 3 }],
    rewards: {
      experience: 60,
      currency: { copper: 25, silver: 0, gold: 0 },
      items: [{ name: 'Iron Chainmail', quantity: 1 }]  // 400 copper
    },
    requirements: { minLevel: 1 }
  };
  const r7 = validateQuestRewards(highItemValueQuest, ITEM_VALUES);
  assertFalse(r7.valid, 'quest giving 400-copper item at level 1 is invalid (above max 150)');
  assertTrue(r7.errors.some(e => e.includes('Item reward value too high')), 'reports item value too high');

  // Delivery XP too low
  const lowDeliveryXpQuest = {
    title: 'Trivial Errand',
    type: 'deliver',
    objectives: [{ type: 'deliver', target: 'note', required: 1 }],
    rewards: { experience: 15, currency: { copper: 15, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r8 = validateQuestRewards(lowDeliveryXpQuest, ITEM_VALUES);
  assertFalse(r8.valid, 'delivery quest with 15 XP is invalid (below min 25)');

  // Explore XP per location too high
  const highExploreXpQuest = {
    title: 'Scenic Tour',
    type: 'explore',
    objectives: [{ type: 'explore', target: 'loc', required: 2 }],
    rewards: { experience: 100, currency: { copper: 60, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r9 = validateQuestRewards(highExploreXpQuest, ITEM_VALUES);
  assertFalse(r9.valid, 'explore quest with 50 XP/location is invalid (above max 25)');
  assertTrue(r9.errors.some(e => e.includes('XP per location too high')), 'reports XP per location too high');
})();

// ==========================================
// Section 5: Level 2 item reward cap
// ==========================================
console.log('\n=== validateQuestRewards - level 2 item value cap ===');

(function testLevel2ItemCap() {
  // Iron Dagger (75 copper) at level 2 is allowed (max 250)
  const level2Quest = {
    title: 'Bandit Bounty',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'bandit', required: 3 }],
    rewards: {
      experience: 100,
      currency: { copper: 80, silver: 0, gold: 0 },
      items: [{ name: 'Iron Dagger', quantity: 1 }]  // 75 copper
    },
    requirements: { minLevel: 2 }
  };
  const r1 = validateQuestRewards(level2Quest, ITEM_VALUES);
  assertTrue(r1.valid, 'level 2 quest with 75-copper item reward is valid');

  // Iron Chainmail (400 copper) at level 2 exceeds max 250
  const overLevel2Quest = {
    title: 'Too Rich',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'bandit', required: 3 }],
    rewards: {
      experience: 100,
      currency: { copper: 80, silver: 0, gold: 0 },
      items: [{ name: 'Iron Chainmail', quantity: 1 }]  // 400 copper
    },
    requirements: { minLevel: 2 }
  };
  const r2 = validateQuestRewards(overLevel2Quest, ITEM_VALUES);
  assertFalse(r2.valid, 'level 2 quest with 400-copper item is invalid (above max 250)');
})();

// ==========================================
// Section 6: No-currency warning
// ==========================================
console.log('\n=== validateQuestRewards - no currency warning ===');

(function testNoCurrencyWarning() {
  const noCurrencyQuest = {
    title: 'Thankless Task',
    type: 'explore',
    objectives: [{ type: 'explore', target: 'loc', required: 2 }],
    rewards: { experience: 25, currency: { copper: 0, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const r = validateQuestRewards(noCurrencyQuest, ITEM_VALUES);
  assertTrue(r.valid, 'quest with no currency but valid XP is valid');
  assertTrue(r.warnings.some(w => w.includes('no currency')), 'warns about missing currency');
})();

// ==========================================
// Section 7: validateAllQuests
// ==========================================
console.log('\n=== validateAllQuests ===');

(function testValidateAllQuests() {
  const allValid = [
    {
      title: 'Quest A',
      type: 'kill',
      objectives: [{ type: 'kill', target: 'wolf', required: 3 }],
      rewards: { experience: 75, currency: { copper: 50, silver: 0, gold: 0 }, items: [] },
      requirements: { minLevel: 1 }
    },
    {
      title: 'Quest B',
      type: 'collect',
      objectives: [{ type: 'collect', target: 'herb', required: 5 }],
      rewards: { experience: 50, currency: { copper: 30, silver: 0, gold: 0 }, items: [] },
      requirements: { minLevel: 1 }
    }
  ];
  const r1 = validateAllQuests(allValid, ITEM_VALUES);
  assertTrue(r1.allValid, 'all valid quests returns allValid=true');
  assertEqual(r1.results.length, 2, 'returns results for each quest');

  const oneInvalid = [
    ...allValid,
    {
      title: 'Bad Quest',
      type: 'kill',
      objectives: [{ type: 'kill', target: 'rat', required: 5 }],
      rewards: { experience: 10, currency: { copper: 5, silver: 0, gold: 0 }, items: [] },
      requirements: { minLevel: 1 }
    }
  ];
  const r2 = validateAllQuests(oneInvalid, ITEM_VALUES);
  assertFalse(r2.allValid, 'mix of valid/invalid quests returns allValid=false');
  assertEqual(r2.results.length, 3, 'returns results for all quests');
  assertFalse(r2.results[2].valid, 'invalid quest is flagged in results');

  const r3 = validateAllQuests([], ITEM_VALUES);
  assertTrue(r3.allValid, 'empty quests list returns allValid=true');
  assertEqual(r3.results.length, 0, 'empty results for empty input');
})();

// ==========================================
// Section 8: getQuestBalanceMetrics
// ==========================================
console.log('\n=== getQuestBalanceMetrics ===');

(function testGetQuestBalanceMetrics() {
  const killQuest = {
    title: 'Wolf Hunt',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'wolf', required: 3 }],
    rewards: { experience: 75, currency: { copper: 50, silver: 0, gold: 0 }, items: [] },
    requirements: { minLevel: 1 }
  };
  const m = getQuestBalanceMetrics(killQuest, ITEM_VALUES);
  assertEqual(m.xp, 75, 'metrics xp correct');
  assertEqual(m.totalCurrencyCopper, 50, 'metrics currency correct');
  assertEqual(m.itemRewardValueCopper, 0, 'metrics item value correct');
  assertEqual(m.objectiveCount, 3, 'metrics objective count correct');
  assertEqual(m.xpPerObjective, 25, 'metrics XP per kill correct');
  assertEqual(m.currencyToXpRatio, 0.67, 'metrics currency ratio correct');
})();

// ==========================================
// Section 9: ALL BEGINNER QUESTS are balanced
// ==========================================
console.log('\n=== All beginner quests pass balance validation ===');

(function testBeginnerQuestBalance() {
  const { allValid, results } = validateAllQuests(QUESTS, ITEM_VALUES);

  for (const result of results) {
    if (!result.valid) {
      console.error(`  FAIL [${result.title}]: ${result.errors.join('; ')}`);
      failed++;
    } else {
      console.log(`  pass [${result.title}]`);
      passed++;
    }
  }

  assertTrue(allValid, 'all 5 beginner quests pass balance validation');
  assertEqual(results.length, 5, 'exactly 5 beginner quests validated');
})();

// ==========================================
// Section 10: Balance thresholds are correct
// ==========================================
console.log('\n=== BALANCE_THRESHOLDS structure ===');

(function testBalanceThresholds() {
  assertTrue(BALANCE_THRESHOLDS.xpPerKill.min >= 10, 'kill XP min is reasonable');
  assertTrue(BALANCE_THRESHOLDS.xpPerKill.max <= 60, 'kill XP max is reasonable');
  assertTrue(BALANCE_THRESHOLDS.xpPerCollect.min >= 1, 'collect XP min is reasonable');
  assertTrue(BALANCE_THRESHOLDS.xpPerExploreLocation.max <= 30, 'explore XP max is reasonable');
  assertTrue(BALANCE_THRESHOLDS.currencyToXpRatio.min > 0, 'currency ratio min is positive');
  assertTrue(BALANCE_THRESHOLDS.currencyToXpRatio.max <= 2.0, 'currency ratio max is bounded');
  assertTrue(BALANCE_THRESHOLDS.maxItemValueCopperLevel1 < BALANCE_THRESHOLDS.maxItemValueCopperLevel2,
    'level 2 allows higher item values than level 1');
})();

// ==========================================
// Results
// ==========================================
console.log(`\n=============================`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error('TESTS FAILED');
  process.exit(1);
} else {
  console.log('All tests passed!');
  process.exit(0);
}
