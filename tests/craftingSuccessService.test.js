/**
 * Crafting Success Service Tests
 * Tests for crafting success/failure calculations
 */

const assert = require('assert');

// Mock skill experience service
const mockSkillExperienceService = {
  skillLevels: {},
  getCharacterSkill: async function(characterId, skillName) {
    const key = `${characterId}_${skillName}`;
    return this.skillLevels[key] || { skillLevel: 1, rankName: 'Novice' };
  },
  setSkillLevel: function(characterId, skillName, level) {
    const key = `${characterId}_${skillName}`;
    this.skillLevels[key] = { skillLevel: level, rankName: 'Test' };
  },
  clearSkillLevels: function() {
    this.skillLevels = {};
  }
};

// Mock modules before requiring the service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === './skillExperienceService' || id === '../services/skillExperienceService') {
    return mockSkillExperienceService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the services
const craftingSuccessService = require('../server/services/craftingSuccessService');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// Test tracking
let testsPassed = 0;
let testsFailed = 0;
const failedTests = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    failedTests.push({ name, error: error.message });
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    failedTests.push({ name, error: error.message });
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// ============================================
// Test Suites
// ============================================

console.log('\n=== Crafting Success Service Tests ===\n');

// Test Constants
console.log('Constants:');

test('CRAFTING_OUTCOME has correct values', () => {
  assert.strictEqual(craftingSuccessService.CRAFTING_OUTCOME.CRITICAL_SUCCESS, 'critical_success');
  assert.strictEqual(craftingSuccessService.CRAFTING_OUTCOME.SUCCESS, 'success');
  assert.strictEqual(craftingSuccessService.CRAFTING_OUTCOME.PARTIAL_SUCCESS, 'partial_success');
  assert.strictEqual(craftingSuccessService.CRAFTING_OUTCOME.FAILURE, 'failure');
  assert.strictEqual(craftingSuccessService.CRAFTING_OUTCOME.CRITICAL_FAILURE, 'critical_failure');
});

test('OUTCOME_DATA has all outcome types', () => {
  const outcomeTypes = Object.values(craftingSuccessService.CRAFTING_OUTCOME);
  for (const type of outcomeTypes) {
    assert.ok(craftingSuccessService.OUTCOME_DATA[type], `Missing data for outcome: ${type}`);
    assert.ok(craftingSuccessService.OUTCOME_DATA[type].name);
    assert.ok(craftingSuccessService.OUTCOME_DATA[type].description);
    assert.ok(craftingSuccessService.OUTCOME_DATA[type].icon);
    assert.ok(typeof craftingSuccessService.OUTCOME_DATA[type].outputMultiplier === 'number');
  }
});

test('SUCCESS_CONFIG has required fields', () => {
  const config = craftingSuccessService.SUCCESS_CONFIG;
  assert.ok(typeof config.baseSuccessRate === 'number');
  assert.ok(typeof config.minSuccessRate === 'number');
  assert.ok(typeof config.maxSuccessRate === 'number');
  assert.ok(typeof config.criticalSuccessBase === 'number');
  assert.ok(typeof config.criticalFailureBase === 'number');
  assert.ok(config.baseSuccessRate >= 0 && config.baseSuccessRate <= 1);
});

test('DIFFICULTY_TIERS has correct structure', () => {
  const tiers = craftingSuccessService.DIFFICULTY_TIERS;
  assert.ok(tiers.TRIVIAL);
  assert.ok(tiers.EASY);
  assert.ok(tiers.NORMAL);
  assert.ok(tiers.CHALLENGING);
  assert.ok(tiers.HARD);
  assert.ok(tiers.VERY_HARD);
  assert.ok(tiers.EXTREME);

  for (const [, tier] of Object.entries(tiers)) {
    assert.ok(typeof tier.minDiff === 'number');
    assert.ok(tier.name);
    assert.ok(typeof tier.modifier === 'number');
  }
});

// Test Difficulty Calculation
console.log('\nDifficulty Calculation:');

test('getDifficultyTier returns TRIVIAL for skill >> required', () => {
  const tier = craftingSuccessService.getDifficultyTier(30, 5);
  assert.strictEqual(tier.name, 'Trivial');
  assert.ok(tier.modifier > 0);
});

test('getDifficultyTier returns EASY for skill > required by 10', () => {
  const tier = craftingSuccessService.getDifficultyTier(15, 5);
  assert.strictEqual(tier.name, 'Easy');
});

test('getDifficultyTier returns NORMAL for skill = required', () => {
  const tier = craftingSuccessService.getDifficultyTier(10, 10);
  assert.strictEqual(tier.name, 'Normal');
  assert.strictEqual(tier.modifier, 0);
});

test('getDifficultyTier returns CHALLENGING for skill slightly below', () => {
  const tier = craftingSuccessService.getDifficultyTier(7, 10);
  assert.strictEqual(tier.name, 'Challenging');
  assert.ok(tier.modifier < 0);
});

test('getDifficultyTier returns HARD for skill well below', () => {
  const tier = craftingSuccessService.getDifficultyTier(3, 10);
  assert.strictEqual(tier.name, 'Hard');
});

test('getDifficultyTier returns EXTREME for very low skill', () => {
  const tier = craftingSuccessService.getDifficultyTier(1, 50);
  assert.strictEqual(tier.name, 'Extreme');
  assert.ok(tier.modifier < -0.4);
});

test('calculateDifficultyModifier returns positive for high skill', () => {
  const mod = craftingSuccessService.calculateDifficultyModifier(20, 10);
  assert.ok(mod > 0, 'Should be positive');
  assert.ok(mod <= 0.25, 'Should be capped at 25%');
});

test('calculateDifficultyModifier returns zero for equal levels', () => {
  const mod = craftingSuccessService.calculateDifficultyModifier(10, 10);
  assert.strictEqual(mod, 0);
});

test('calculateDifficultyModifier returns negative for low skill', () => {
  const mod = craftingSuccessService.calculateDifficultyModifier(5, 10);
  assert.ok(mod < 0, 'Should be negative');
});

test('calculateDifficultyModifier has minimum cap', () => {
  const mod = craftingSuccessService.calculateDifficultyModifier(1, 100);
  assert.ok(mod >= -0.60, 'Should be capped at -60%');
});

// Test Success Rate Calculation
console.log('\nSuccess Rate Calculation:');

test('calculateSuccessRate uses base rate for equal skill', () => {
  const result = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10,
    rarity: 'common'
  });

  assert.ok(result.rate >= 0.65 && result.rate <= 0.75);
  assert.ok(result.breakdown.base > 0);
  assert.strictEqual(result.breakdown.difficulty, 0);
});

test('calculateSuccessRate increases with higher skill', () => {
  const lowSkill = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10
  });

  const highSkill = craftingSuccessService.calculateSuccessRate({
    skillLevel: 20,
    requiredLevel: 10
  });

  assert.ok(highSkill.rate > lowSkill.rate);
});

test('calculateSuccessRate decreases with lower skill', () => {
  const normalSkill = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10
  });

  const lowSkill = craftingSuccessService.calculateSuccessRate({
    skillLevel: 5,
    requiredLevel: 10
  });

  assert.ok(lowSkill.rate < normalSkill.rate);
});

test('calculateSuccessRate respects minimum rate', () => {
  // With extreme skill deficit and negative bonuses, rate should clamp to minimum
  const result = craftingSuccessService.calculateSuccessRate({
    skillLevel: 1,
    requiredLevel: 100,
    bonuses: { equipment: -0.5, buff: -0.5 }  // Extra penalties to hit minimum
  });

  assert.strictEqual(result.rate, craftingSuccessService.SUCCESS_CONFIG.minSuccessRate);
});

test('calculateSuccessRate respects maximum rate', () => {
  const result = craftingSuccessService.calculateSuccessRate({
    skillLevel: 100,
    requiredLevel: 1,
    bonuses: { equipment: 0.5, buff: 0.5 }
  });

  assert.strictEqual(result.rate, craftingSuccessService.SUCCESS_CONFIG.maxSuccessRate);
});

test('calculateSuccessRate includes rarity bonus', () => {
  const common = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10,
    rarity: 'common'
  });

  const legendary = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10,
    rarity: 'legendary'
  });

  assert.ok(legendary.rate > common.rate);
  assert.ok(legendary.breakdown.rarity > common.breakdown.rarity);
});

test('calculateSuccessRate includes equipment and buff bonuses', () => {
  const noBonuses = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10
  });

  const withBonuses = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10,
    bonuses: { equipment: 0.05, buff: 0.03 }
  });

  assert.ok(withBonuses.rate > noBonuses.rate);
  assert.strictEqual(withBonuses.breakdown.equipment, 0.05);
  assert.strictEqual(withBonuses.breakdown.buff, 0.03);
});

// Test Critical Chance Calculations
console.log('\nCritical Chance Calculations:');

test('calculateCriticalSuccessChance starts at base rate', () => {
  const chance = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  assert.ok(chance >= 0.05 && chance <= 0.10);
});

test('calculateCriticalSuccessChance increases with skill above requirement', () => {
  const low = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  const high = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 30,
    requiredLevel: 10
  });

  assert.ok(high > low);
});

test('calculateCriticalSuccessChance increases with luck', () => {
  const noLuck = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 10,
    requiredLevel: 10,
    luck: 0
  });

  const withLuck = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 10,
    requiredLevel: 10,
    luck: 50
  });

  assert.ok(withLuck > noLuck);
});

test('calculateCriticalSuccessChance is capped at 25%', () => {
  const chance = craftingSuccessService.calculateCriticalSuccessChance({
    skillLevel: 100,
    requiredLevel: 1,
    rarity: 'legendary',
    luck: 100
  });

  assert.ok(chance <= 0.25);
});

test('calculateCriticalFailureChance starts at base rate', () => {
  const chance = craftingSuccessService.calculateCriticalFailureChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  assert.ok(chance >= 0.04 && chance <= 0.06);
});

test('calculateCriticalFailureChance increases when below required', () => {
  const equal = craftingSuccessService.calculateCriticalFailureChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  const below = craftingSuccessService.calculateCriticalFailureChance({
    skillLevel: 5,
    requiredLevel: 10
  });

  assert.ok(below > equal);
});

test('calculateCriticalFailureChance decreases when above required', () => {
  const equal = craftingSuccessService.calculateCriticalFailureChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  const above = craftingSuccessService.calculateCriticalFailureChance({
    skillLevel: 20,
    requiredLevel: 10
  });

  assert.ok(above < equal);
});

test('calculatePartialSuccessChance starts at base 30%', () => {
  const chance = craftingSuccessService.calculatePartialSuccessChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  assert.ok(chance >= 0.29 && chance <= 0.31);
});

test('calculatePartialSuccessChance increases with skill', () => {
  const low = craftingSuccessService.calculatePartialSuccessChance({
    skillLevel: 10,
    requiredLevel: 10
  });

  const high = craftingSuccessService.calculatePartialSuccessChance({
    skillLevel: 20,
    requiredLevel: 10
  });

  assert.ok(high > low);
});

// Test Outcome Rolling
console.log('\nOutcome Rolling:');

test('rollCraftingOutcome returns SUCCESS with high roll', () => {
  const outcome = craftingSuccessService.rollCraftingOutcome({
    success: 0.7,
    criticalSuccess: 0.05,
    criticalFailure: 0.05,
    partialSuccess: 0.3
  }, 0.5);

  assert.strictEqual(outcome.outcome, 'success');
  assert.strictEqual(outcome.isSuccess, true);
});

test('rollCraftingOutcome returns FAILURE with low roll', () => {
  const outcome = craftingSuccessService.rollCraftingOutcome({
    success: 0.7,
    criticalSuccess: 0.05,
    criticalFailure: 0.02,
    partialSuccess: 0.3
  }, 0.9);

  assert.ok(['failure', 'partial_success'].includes(outcome.outcome));
});

test('rollCraftingOutcome returns CRITICAL_SUCCESS with very high roll', () => {
  const outcome = craftingSuccessService.rollCraftingOutcome({
    success: 0.7,
    criticalSuccess: 0.10,
    criticalFailure: 0.05,
    partialSuccess: 0.3
  }, 0.01);

  assert.strictEqual(outcome.outcome, 'critical_success');
  assert.strictEqual(outcome.isCritical, true);
});

test('rollCraftingOutcome includes correct outcome data', () => {
  const outcome = craftingSuccessService.rollCraftingOutcome({
    success: 0.7,
    criticalSuccess: 0.05,
    criticalFailure: 0.05,
    partialSuccess: 0.3
  }, 0.5);

  assert.ok(outcome.name);
  assert.ok(outcome.description);
  assert.ok(outcome.icon);
  assert.ok(typeof outcome.outputMultiplier === 'number');
  assert.ok(typeof outcome.experienceMultiplier === 'number');
});

// Test Utility Functions
console.log('\nUtility Functions:');

test('getOutcomeData returns correct data', () => {
  const data = craftingSuccessService.getOutcomeData('success');
  assert.strictEqual(data.name, 'Success');
  assert.strictEqual(data.outputMultiplier, 1.0);
});

test('getOutcomeData returns null for invalid outcome', () => {
  const data = craftingSuccessService.getOutcomeData('invalid');
  assert.strictEqual(data, null);
});

test('isSuccessOutcome returns true for success outcomes', () => {
  assert.strictEqual(craftingSuccessService.isSuccessOutcome('critical_success'), true);
  assert.strictEqual(craftingSuccessService.isSuccessOutcome('success'), true);
  assert.strictEqual(craftingSuccessService.isSuccessOutcome('partial_success'), true);
});

test('isSuccessOutcome returns false for failure outcomes', () => {
  assert.strictEqual(craftingSuccessService.isSuccessOutcome('failure'), false);
  assert.strictEqual(craftingSuccessService.isSuccessOutcome('critical_failure'), false);
});

test('producesOutput returns true for success outcomes', () => {
  assert.strictEqual(craftingSuccessService.producesOutput('critical_success'), true);
  assert.strictEqual(craftingSuccessService.producesOutput('success'), true);
  assert.strictEqual(craftingSuccessService.producesOutput('partial_success'), true);
});

test('producesOutput returns false for failure outcomes', () => {
  assert.strictEqual(craftingSuccessService.producesOutput('failure'), false);
  assert.strictEqual(craftingSuccessService.producesOutput('critical_failure'), false);
});

test('calculateOutputQuantity applies correct multipliers', () => {
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(10, 'critical_success'), 15);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(10, 'success'), 10);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(10, 'partial_success'), 5);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(10, 'failure'), 0);
});

test('calculateMaterialRefund returns materials for failure', () => {
  const materials = [
    { itemId: 1, quantity: 10 },
    { itemId: 2, quantity: 4 }
  ];

  const refund = craftingSuccessService.calculateMaterialRefund(materials, 'failure');
  assert.ok(refund.length > 0);
  assert.strictEqual(refund[0].itemId, 1);
  assert.strictEqual(refund[0].quantity, 5); // 50% of 10
  assert.strictEqual(refund[1].itemId, 2);
  assert.strictEqual(refund[1].quantity, 2); // 50% of 4
});

test('calculateMaterialRefund returns empty for critical failure', () => {
  const materials = [{ itemId: 1, quantity: 10 }];
  const refund = craftingSuccessService.calculateMaterialRefund(materials, 'critical_failure');
  assert.strictEqual(refund.length, 0);
});

test('calculateMaterialRefund returns bonus for critical success', () => {
  const materials = [{ itemId: 1, quantity: 10 }];
  const refund = craftingSuccessService.calculateMaterialRefund(materials, 'critical_success');
  assert.ok(refund.length > 0);
  assert.strictEqual(refund[0].quantity, 2); // 25% of 10
});

// Test Async Functions
console.log('\nAsync Functions:');

// Add some test recipes
const testRecipeId = recipeDiscoveryService.getAllRecipes()[0]?.id;

if (testRecipeId) {
  asyncTest('calculateCraftingProbabilities returns correct structure', async () => {
    mockSkillExperienceService.setSkillLevel(1, 'blacksmithing', 15);

    const result = await craftingSuccessService.calculateCraftingProbabilities(1, testRecipeId);

    assert.strictEqual(result.success, true);
    assert.ok(result.recipeId);
    assert.ok(result.recipeName);
    assert.ok(result.probabilities);
    assert.ok(typeof result.probabilities.success === 'number');
    assert.ok(typeof result.probabilities.criticalSuccess === 'number');
    assert.ok(typeof result.probabilities.criticalFailure === 'number');
    assert.ok(result.probabilitiesPercent);
  });

  asyncTest('calculateCraftingProbabilities returns error for invalid recipe', async () => {
    const result = await craftingSuccessService.calculateCraftingProbabilities(1, 'invalid-recipe-id');

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  asyncTest('performCraftingRoll returns complete outcome', async () => {
    mockSkillExperienceService.setSkillLevel(1, 'blacksmithing', 20);

    const result = await craftingSuccessService.performCraftingRoll(1, testRecipeId);

    assert.strictEqual(result.success, true);
    assert.ok(result.outcome);
    assert.ok(result.outcomeData);
    assert.ok(typeof result.isSuccess === 'boolean');
    assert.ok(typeof result.isCritical === 'boolean');
    assert.ok(typeof result.outputMultiplier === 'number');
  });

  asyncTest('performCraftingRoll respects forced roll', async () => {
    mockSkillExperienceService.setSkillLevel(1, 'blacksmithing', 50);

    // Force a success roll
    const successResult = await craftingSuccessService.performCraftingRoll(1, testRecipeId, {
      forcedRoll: 0.01
    });

    assert.ok(successResult.isSuccess);

    // Force a failure roll
    const failResult = await craftingSuccessService.performCraftingRoll(1, testRecipeId, {
      forcedRoll: 0.99
    });

    assert.ok(!failResult.isSuccess || failResult.outcome === 'partial_success');
  });

  asyncTest('calculateBatchSuccessRates works with multiple recipes', async () => {
    const recipes = recipeDiscoveryService.getAllRecipes().slice(0, 3);
    const recipeIds = recipes.map(r => r.id);

    mockSkillExperienceService.setSkillLevel(2, 'blacksmithing', 10);
    mockSkillExperienceService.setSkillLevel(2, 'alchemy', 15);
    mockSkillExperienceService.setSkillLevel(2, 'cooking', 5);

    const result = await craftingSuccessService.calculateBatchSuccessRates(2, recipeIds);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.results.length, recipeIds.length);

    for (const r of result.results) {
      assert.ok(r.recipeId || r.error);
      if (r.recipeId) {
        assert.ok(typeof r.successRate === 'number');
        assert.ok(r.difficulty);
      }
    }
  });

  asyncTest('calculateBatchSuccessRates returns error for non-array', async () => {
    const result = await craftingSuccessService.calculateBatchSuccessRates(1, 'not-an-array');

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_INPUT');
  });

} else {
  console.log('  (Skipping async tests - no recipes available)');
}

// Test Formatting Functions
console.log('\nFormatting Functions:');

test('formatDifficultyTier returns formatted string', () => {
  const tier = craftingSuccessService.getDifficultyTier(10, 10);
  const formatted = craftingSuccessService.formatDifficultyTier(tier);

  assert.ok(formatted.includes('Normal'));
  assert.ok(formatted.includes('+0%'));
});

test('formatDifficultyTier shows modifier sign correctly', () => {
  const easyTier = craftingSuccessService.getDifficultyTier(20, 5);
  const easyFormatted = craftingSuccessService.formatDifficultyTier(easyTier);
  assert.ok(easyFormatted.includes('+'));

  const hardTier = craftingSuccessService.getDifficultyTier(5, 15);
  const hardFormatted = craftingSuccessService.formatDifficultyTier(hardTier);
  assert.ok(hardFormatted.includes('-'));
});

if (testRecipeId) {
  asyncTest('formatSuccessProbability returns formatted output', async () => {
    mockSkillExperienceService.setSkillLevel(1, 'blacksmithing', 10);

    const probResult = await craftingSuccessService.calculateCraftingProbabilities(1, testRecipeId);
    const formatted = craftingSuccessService.formatSuccessProbability(probResult);

    assert.ok(formatted.includes('==='));
    assert.ok(formatted.includes('Skill:'));
    assert.ok(formatted.includes('Difficulty:'));
    assert.ok(formatted.includes('Success:'));
    assert.ok(formatted.includes('%'));
  });

  asyncTest('formatCraftingOutcome returns formatted output', async () => {
    mockSkillExperienceService.setSkillLevel(1, 'blacksmithing', 20);

    const result = await craftingSuccessService.performCraftingRoll(1, testRecipeId);
    const formatted = craftingSuccessService.formatCraftingOutcome(result);

    assert.ok(formatted.includes(result.outcomeData.name));
    assert.ok(formatted.includes('Recipe:'));
    assert.ok(formatted.includes('Skill:'));
  });
}

// Test Edge Cases
console.log('\nEdge Cases:');

test('getDifficultyTier handles skill level 1', () => {
  const tier = craftingSuccessService.getDifficultyTier(1, 1);
  assert.strictEqual(tier.name, 'Normal');
});

test('calculateSuccessRate handles zero bonuses', () => {
  const result = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10,
    bonuses: {}
  });

  assert.ok(result.rate > 0);
});

test('calculateSuccessRate handles missing rarity', () => {
  const result = craftingSuccessService.calculateSuccessRate({
    skillLevel: 10,
    requiredLevel: 10
  });

  assert.ok(result.rate > 0);
});

test('calculateOutputQuantity handles edge quantity values', () => {
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(0, 'success'), 0);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(1, 'success'), 1);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(1, 'partial_success'), 0);
  assert.strictEqual(craftingSuccessService.calculateOutputQuantity(3, 'partial_success'), 1);
});

test('calculateMaterialRefund handles empty materials', () => {
  const refund = craftingSuccessService.calculateMaterialRefund([], 'failure');
  assert.strictEqual(refund.length, 0);
});

test('calculateMaterialRefund filters out zero quantity refunds', () => {
  const materials = [{ itemId: 1, quantity: 1 }];
  const refund = craftingSuccessService.calculateMaterialRefund(materials, 'failure');
  // 50% of 1 = 0, should be filtered out
  assert.strictEqual(refund.length, 0);
});

// Test getters
console.log('\nGetter Functions:');

test('getOutcomeTypes returns all types', () => {
  const types = craftingSuccessService.getOutcomeTypes();
  assert.ok(types.CRITICAL_SUCCESS);
  assert.ok(types.SUCCESS);
  assert.ok(types.PARTIAL_SUCCESS);
  assert.ok(types.FAILURE);
  assert.ok(types.CRITICAL_FAILURE);
});

test('getDifficultyTiers returns all tiers', () => {
  const tiers = craftingSuccessService.getDifficultyTiers();
  assert.ok(Object.keys(tiers).length >= 7);
});

test('getSuccessConfig returns config copy', () => {
  const config = craftingSuccessService.getSuccessConfig();
  assert.ok(typeof config.baseSuccessRate === 'number');

  // Ensure it's a copy
  config.baseSuccessRate = 999;
  const config2 = craftingSuccessService.getSuccessConfig();
  assert.notStrictEqual(config2.baseSuccessRate, 999);
});

// Cleanup
mockSkillExperienceService.clearSkillLevels();

// ============================================
// Run async tests and print summary
// ============================================

async function runAsyncTests() {
  // Wait a bit for async tests to complete
  await new Promise(resolve => setTimeout(resolve, 100));

  console.log('\n=== Test Summary ===');
  console.log(`Total: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);

  if (failedTests.length > 0) {
    console.log('\nFailed Tests:');
    for (const test of failedTests) {
      console.log(`  - ${test.name}: ${test.error}`);
    }
    process.exit(1);
  }

  console.log('\nAll tests passed!');
}

runAsyncTests();
