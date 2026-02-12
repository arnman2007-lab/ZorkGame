/**
 * Crafted Item Quality Service Tests
 * Tests for the crafted item quality system (normal, exceptional, masterwork)
 */

const assert = require('assert');

// Mock item properties parser
const mockItemPropertiesParser = {
  parseStats: function(statsJson) {
    if (!statsJson) {
      return { success: true, stats: {} };
    }
    try {
      const stats = typeof statsJson === 'string' ? JSON.parse(statsJson) : statsJson;
      return { success: true, stats };
    } catch {
      return { success: false, stats: {} };
    }
  }
};

// Mock modules before requiring the service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === './itemPropertiesParser' || id === '../services/itemPropertiesParser') {
    return mockItemPropertiesParser;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the service
const craftedItemQualityService = require('../server/services/craftedItemQualityService');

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

// ============================================
// Test Suites
// ============================================

console.log('\n=== Crafted Item Quality Service Tests ===\n');

// Test Constants
console.log('Constants:');

test('QUALITY_TIER has correct values', () => {
  assert.strictEqual(craftedItemQualityService.QUALITY_TIER.NORMAL, 'normal');
  assert.strictEqual(craftedItemQualityService.QUALITY_TIER.EXCEPTIONAL, 'exceptional');
  assert.strictEqual(craftedItemQualityService.QUALITY_TIER.MASTERWORK, 'masterwork');
});

test('QUALITY_THRESHOLDS are properly defined', () => {
  const thresholds = craftedItemQualityService.QUALITY_THRESHOLDS;
  assert.strictEqual(thresholds.MASTERWORK, 85);
  assert.strictEqual(thresholds.EXCEPTIONAL, 65);
  assert.strictEqual(thresholds.NORMAL, 0);
});

test('QUALITY_DATA has all tier types', () => {
  const tiers = Object.values(craftedItemQualityService.QUALITY_TIER);
  for (const tier of tiers) {
    const data = craftedItemQualityService.QUALITY_DATA[tier];
    assert.ok(data, `Missing data for tier: ${tier}`);
    assert.ok(data.name, 'Data should have name');
    assert.ok(typeof data.statMultiplier === 'number', 'Data should have statMultiplier');
    assert.ok(typeof data.valueMultiplier === 'number', 'Data should have valueMultiplier');
    assert.ok(typeof data.durabilityMultiplier === 'number', 'Data should have durabilityMultiplier');
  }
});

test('Quality multipliers are correctly ordered', () => {
  const normal = craftedItemQualityService.QUALITY_DATA.normal;
  const exceptional = craftedItemQualityService.QUALITY_DATA.exceptional;
  const masterwork = craftedItemQualityService.QUALITY_DATA.masterwork;

  assert.ok(normal.statMultiplier < exceptional.statMultiplier, 'Exceptional should have higher stat mult than normal');
  assert.ok(exceptional.statMultiplier < masterwork.statMultiplier, 'Masterwork should have higher stat mult than exceptional');

  assert.ok(normal.valueMultiplier < exceptional.valueMultiplier, 'Exceptional should have higher value mult than normal');
  assert.ok(exceptional.valueMultiplier < masterwork.valueMultiplier, 'Masterwork should have higher value mult than exceptional');
});

test('QUALITY_MODIFIERS has required fields', () => {
  const mods = craftedItemQualityService.QUALITY_MODIFIERS;
  assert.ok(typeof mods.BASE_QUALITY === 'number');
  assert.ok(typeof mods.MAX_QUALITY === 'number');
  assert.ok(typeof mods.MIN_QUALITY === 'number');
  assert.ok(typeof mods.SKILL_BONUS_PER_LEVEL === 'number');
});

// Test Quality Score Calculation
console.log('\nQuality Score Calculation:');

test('calculateQualityScore with default options', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    randomVariance: false
  });
  assert.ok(result.score, 'Should have a score');
  assert.strictEqual(result.score, 50, 'Base score should be 50');
  assert.ok(result.breakdown, 'Should have breakdown');
});

test('calculateQualityScore with positive quality bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 25,
    randomVariance: false
  });
  assert.strictEqual(result.score, 75, 'Score should be 50 + 25 = 75');
});

test('calculateQualityScore with negative quality bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: -10,
    randomVariance: false
  });
  assert.strictEqual(result.score, 40, 'Score should be 50 - 10 = 40');
});

test('calculateQualityScore with skill level bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    skillLevel: 10,
    requiredLevel: 5,
    randomVariance: false
  });
  // 50 base + (10-5) * 0.5 = 50 + 2.5 = 52.5
  assert.strictEqual(result.score, 52.5, 'Skill level should add bonus');
  assert.strictEqual(result.breakdown.skillBonus, 2.5);
});

test('calculateQualityScore skill below required gives no bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    skillLevel: 3,
    requiredLevel: 10,
    randomVariance: false
  });
  assert.strictEqual(result.breakdown.skillBonus, 0, 'No bonus when below required');
  assert.strictEqual(result.score, 50);
});

test('calculateQualityScore with luck bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    luck: 10,
    randomVariance: false
  });
  // 50 base + 10 * 0.2 = 52
  assert.strictEqual(result.score, 52);
  assert.strictEqual(result.breakdown.luckBonus, 2);
});

test('calculateQualityScore with tool bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    toolBonus: 10,
    randomVariance: false
  });
  assert.strictEqual(result.score, 60);
  assert.strictEqual(result.breakdown.toolBonus, 10);
});

test('calculateQualityScore tool bonus is capped', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    toolBonus: 100, // Way over cap
    randomVariance: false
  });
  assert.strictEqual(result.breakdown.toolBonus, 15, 'Should be capped at 15');
});

test('calculateQualityScore with buff bonus', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    buffBonus: 5,
    randomVariance: false
  });
  assert.strictEqual(result.score, 55);
});

test('calculateQualityScore buff bonus is capped', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    buffBonus: 50, // Way over cap
    randomVariance: false
  });
  assert.strictEqual(result.breakdown.buffBonus, 10, 'Should be capped at 10');
});

test('calculateQualityScore is clamped to max', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 100,
    toolBonus: 100,
    buffBonus: 100,
    randomVariance: false
  });
  assert.strictEqual(result.score, 100, 'Should be capped at 100');
});

test('calculateQualityScore is clamped to min', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: -100,
    randomVariance: false
  });
  assert.strictEqual(result.score, 0, 'Should be clamped at 0');
});

test('calculateQualityScore with forced roll', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    randomVariance: true,
    forcedRoll: 1.0 // Max variance = +5
  });
  assert.strictEqual(result.score, 55);
  assert.strictEqual(result.breakdown.variance, 5);
});

test('calculateQualityScore with forced roll zero', () => {
  const result = craftedItemQualityService.calculateQualityScore({
    qualityBonus: 0,
    randomVariance: true,
    forcedRoll: 0 // Min variance = -5
  });
  assert.strictEqual(result.score, 45);
  assert.strictEqual(result.breakdown.variance, -5);
});

// Test Quality Tier Determination
console.log('\nQuality Tier Determination:');

test('getQualityTier returns normal for low scores', () => {
  assert.strictEqual(craftedItemQualityService.getQualityTier(0), 'normal');
  assert.strictEqual(craftedItemQualityService.getQualityTier(50), 'normal');
  assert.strictEqual(craftedItemQualityService.getQualityTier(64), 'normal');
});

test('getQualityTier returns exceptional for mid scores', () => {
  assert.strictEqual(craftedItemQualityService.getQualityTier(65), 'exceptional');
  assert.strictEqual(craftedItemQualityService.getQualityTier(75), 'exceptional');
  assert.strictEqual(craftedItemQualityService.getQualityTier(84), 'exceptional');
});

test('getQualityTier returns masterwork for high scores', () => {
  assert.strictEqual(craftedItemQualityService.getQualityTier(85), 'masterwork');
  assert.strictEqual(craftedItemQualityService.getQualityTier(90), 'masterwork');
  assert.strictEqual(craftedItemQualityService.getQualityTier(100), 'masterwork');
});

test('getQualityData returns data for valid tier', () => {
  const data = craftedItemQualityService.getQualityData('exceptional');
  assert.ok(data);
  assert.strictEqual(data.name, 'Exceptional');
  assert.strictEqual(data.statMultiplier, 1.15);
});

test('getQualityData returns null for invalid tier', () => {
  const data = craftedItemQualityService.getQualityData('invalid');
  assert.strictEqual(data, null);
});

test('getQualityTiers returns all tiers', () => {
  const tiers = craftedItemQualityService.getQualityTiers();
  assert.ok(tiers.NORMAL);
  assert.ok(tiers.EXCEPTIONAL);
  assert.ok(tiers.MASTERWORK);
});

test('getQualityThresholds returns thresholds', () => {
  const thresholds = craftedItemQualityService.getQualityThresholds();
  assert.ok(typeof thresholds.MASTERWORK === 'number');
  assert.ok(typeof thresholds.EXCEPTIONAL === 'number');
});

test('getDistanceToNextTier from normal', () => {
  const result = craftedItemQualityService.getDistanceToNextTier(50);
  assert.strictEqual(result.currentTier, 'normal');
  assert.strictEqual(result.nextTier, 'exceptional');
  assert.strictEqual(result.distance, 15); // 65 - 50
  assert.strictEqual(result.canImprove, true);
});

test('getDistanceToNextTier from exceptional', () => {
  const result = craftedItemQualityService.getDistanceToNextTier(70);
  assert.strictEqual(result.currentTier, 'exceptional');
  assert.strictEqual(result.nextTier, 'masterwork');
  assert.strictEqual(result.distance, 15); // 85 - 70
});

test('getDistanceToNextTier from masterwork', () => {
  const result = craftedItemQualityService.getDistanceToNextTier(90);
  assert.strictEqual(result.currentTier, 'masterwork');
  assert.strictEqual(result.nextTier, null);
  assert.strictEqual(result.canImprove, false);
});

// Test Stat Modification
console.log('\nStat Modification:');

test('applyQualityToStats for normal tier', () => {
  const stats = { attack: 10, defense: 5 };
  const result = craftedItemQualityService.applyQualityToStats(stats, 'normal');
  assert.strictEqual(result.attack, 10, 'Normal should not modify stats');
  assert.strictEqual(result.defense, 5);
});

test('applyQualityToStats for exceptional tier', () => {
  const stats = { attack: 10, defense: 5 };
  const result = craftedItemQualityService.applyQualityToStats(stats, 'exceptional');
  assert.strictEqual(result.attack, 11.5, 'Exceptional should give +15%');
  assert.strictEqual(result.defense, 5.75);
});

test('applyQualityToStats for masterwork tier', () => {
  const stats = { attack: 10, defense: 5 };
  const result = craftedItemQualityService.applyQualityToStats(stats, 'masterwork');
  assert.strictEqual(result.attack, 13, 'Masterwork should give +30%');
  assert.strictEqual(result.defense, 6.5);
});

test('applyQualityToStats handles empty stats', () => {
  const result = craftedItemQualityService.applyQualityToStats({}, 'masterwork');
  assert.deepStrictEqual(result, {});
});

test('applyQualityToStats handles null stats', () => {
  const result = craftedItemQualityService.applyQualityToStats(null, 'masterwork');
  assert.deepStrictEqual(result, {});
});

test('applyQualityToValue for normal tier', () => {
  const result = craftedItemQualityService.applyQualityToValue(100, 'normal');
  assert.strictEqual(result, 100);
});

test('applyQualityToValue for exceptional tier', () => {
  const result = craftedItemQualityService.applyQualityToValue(100, 'exceptional');
  assert.strictEqual(result, 150, 'Exceptional should give +50% value');
});

test('applyQualityToValue for masterwork tier', () => {
  const result = craftedItemQualityService.applyQualityToValue(100, 'masterwork');
  assert.strictEqual(result, 250, 'Masterwork should give +150% value');
});

test('applyQualityToDurability for normal tier', () => {
  const result = craftedItemQualityService.applyQualityToDurability(100, 'normal');
  assert.strictEqual(result, 100);
});

test('applyQualityToDurability for exceptional tier', () => {
  const result = craftedItemQualityService.applyQualityToDurability(100, 'exceptional');
  assert.strictEqual(result, 125, 'Exceptional should give +25% durability');
});

test('applyQualityToDurability for masterwork tier', () => {
  const result = craftedItemQualityService.applyQualityToDurability(100, 'masterwork');
  assert.strictEqual(result, 150, 'Masterwork should give +50% durability');
});

test('applyQualityToName for normal tier', () => {
  const result = craftedItemQualityService.applyQualityToName('Iron Sword', 'normal');
  assert.strictEqual(result, 'Iron Sword', 'Normal should not modify name');
});

test('applyQualityToName for exceptional tier', () => {
  const result = craftedItemQualityService.applyQualityToName('Iron Sword', 'exceptional');
  assert.strictEqual(result, 'Fine Iron Sword');
});

test('applyQualityToName for masterwork tier', () => {
  const result = craftedItemQualityService.applyQualityToName('Iron Sword', 'masterwork');
  assert.strictEqual(result, 'Masterwork Iron Sword');
});

// Test Full Item Quality Application
console.log('\nFull Item Quality Application:');

test('applyQualityToItem with valid item', () => {
  const item = {
    name: 'Iron Sword',
    stats_json: '{"attack": 10}',
    value_copper: 100,
    max_durability: 100
  };
  const result = craftedItemQualityService.applyQualityToItem(item, 'exceptional', 70);

  assert.ok(result.success);
  assert.strictEqual(result.item.name, 'Fine Iron Sword');
  assert.strictEqual(result.item.baseName, 'Iron Sword');
  assert.strictEqual(result.item.stats.attack, 11.5);
  assert.strictEqual(result.item.value_copper, 150);
  assert.strictEqual(result.item.max_durability, 125);
  assert.strictEqual(result.quality.tier, 'exceptional');
  assert.strictEqual(result.quality.score, 70);
});

test('applyQualityToItem returns error for invalid item', () => {
  const result = craftedItemQualityService.applyQualityToItem(null, 'exceptional');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'INVALID_ITEM');
});

test('applyQualityToItem returns error for invalid tier', () => {
  const result = craftedItemQualityService.applyQualityToItem({name: 'Test'}, 'invalid');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'INVALID_QUALITY_TIER');
});

test('applyQualityToItem includes modifications breakdown', () => {
  const item = {
    name: 'Iron Sword',
    stats: { attack: 10 },
    value_copper: 100,
    max_durability: 100
  };
  const result = craftedItemQualityService.applyQualityToItem(item, 'masterwork', 90);

  assert.ok(result.modifications);
  assert.deepStrictEqual(result.modifications.stats.original, { attack: 10 });
  assert.strictEqual(result.modifications.stats.modified.attack, 13);
  assert.strictEqual(result.modifications.value.original, 100);
  assert.strictEqual(result.modifications.value.modified, 250);
});

// Test Crafting Integration
console.log('\nCrafting Integration:');

test('determineCraftingQuality with valid crafting result', () => {
  const craftingResult = {
    producesOutput: true,
    qualityBonus: 25,
    skillLevel: 10,
    requiredLevel: 5,
    outcome: 'critical_success'
  };
  const result = craftedItemQualityService.determineCraftingQuality(craftingResult, {
    forcedRoll: 0.5 // No variance
  });

  assert.ok(result.success);
  assert.ok(result.producesOutput);
  assert.ok(result.qualityTier);
  assert.ok(result.qualityScore > 0);
});

test('determineCraftingQuality with no output', () => {
  const craftingResult = {
    producesOutput: false,
    outcome: 'failure'
  };
  const result = craftedItemQualityService.determineCraftingQuality(craftingResult);

  assert.ok(result.success);
  assert.strictEqual(result.producesOutput, false);
  assert.strictEqual(result.qualityTier, null);
});

test('determineCraftingQuality with invalid result', () => {
  const result = craftedItemQualityService.determineCraftingQuality(null);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, 'INVALID_CRAFTING_RESULT');
});

test('determineCraftingQuality critical success should give high quality', () => {
  const craftingResult = {
    producesOutput: true,
    qualityBonus: 25, // Critical success bonus
    skillLevel: 15,
    requiredLevel: 5
  };
  const result = craftedItemQualityService.determineCraftingQuality(craftingResult, {
    forcedRoll: 0.5
  });

  // 50 base + 25 outcome + (15-5)*0.5 = 50 + 25 + 5 = 80
  assert.ok(result.qualityScore >= 75, `Expected >= 75, got ${result.qualityScore}`);
});

test('determineCraftingQuality partial success should give lower quality', () => {
  const craftingResult = {
    producesOutput: true,
    qualityBonus: -10, // Partial success penalty
    skillLevel: 5,
    requiredLevel: 5
  };
  const result = craftedItemQualityService.determineCraftingQuality(craftingResult, {
    forcedRoll: 0.5
  });

  // 50 base - 10 outcome = 40 (normal)
  assert.strictEqual(result.qualityTier, 'normal');
});

test('determineCraftingQuality includes distance to next tier', () => {
  const craftingResult = {
    producesOutput: true,
    qualityBonus: 0,
    skillLevel: 5,
    requiredLevel: 5
  };
  const result = craftedItemQualityService.determineCraftingQuality(craftingResult, {
    forcedRoll: 0.5
  });

  assert.ok(result.distanceToNext);
  assert.strictEqual(result.distanceToNext.currentTier, 'normal');
  assert.strictEqual(result.distanceToNext.nextTier, 'exceptional');
});

test('previewCraftingQuality returns quality preview', () => {
  const result = craftedItemQualityService.previewCraftingQuality({
    skillLevel: 10,
    requiredLevel: 5
  });

  assert.ok(result.baseScore > 0);
  assert.ok(result.outcomes);
  assert.ok(result.outcomes.critical_success);
  assert.ok(result.outcomes.success);
  assert.ok(result.outcomes.partial_success);
  assert.ok(result.thresholds);
});

test('previewCraftingQuality critical success has higher tier chance', () => {
  const result = craftedItemQualityService.previewCraftingQuality({
    skillLevel: 10,
    requiredLevel: 5
  });

  const critScore = result.outcomes.critical_success.avgScore;
  const normalScore = result.outcomes.success.avgScore;
  assert.ok(critScore > normalScore, 'Critical should have higher avg score');
});

// Test Quality Comparison
console.log('\nQuality Comparison:');

test('compareQualityTiers normal < exceptional', () => {
  const result = craftedItemQualityService.compareQualityTiers('normal', 'exceptional');
  assert.strictEqual(result, -1);
});

test('compareQualityTiers exceptional < masterwork', () => {
  const result = craftedItemQualityService.compareQualityTiers('exceptional', 'masterwork');
  assert.strictEqual(result, -1);
});

test('compareQualityTiers masterwork > normal', () => {
  const result = craftedItemQualityService.compareQualityTiers('masterwork', 'normal');
  assert.strictEqual(result, 1);
});

test('compareQualityTiers same tier = 0', () => {
  const result = craftedItemQualityService.compareQualityTiers('exceptional', 'exceptional');
  assert.strictEqual(result, 0);
});

test('isQualityBetter masterwork vs normal', () => {
  assert.strictEqual(craftedItemQualityService.isQualityBetter('masterwork', 'normal'), true);
  assert.strictEqual(craftedItemQualityService.isQualityBetter('normal', 'masterwork'), false);
});

test('isQualityBetter same tier', () => {
  assert.strictEqual(craftedItemQualityService.isQualityBetter('normal', 'normal'), false);
});

test('getQualityImprovement normal to exceptional', () => {
  const result = craftedItemQualityService.getQualityImprovement('normal', 'exceptional');
  assert.ok(result.success);
  assert.strictEqual(result.statImprovement, 15);
  assert.strictEqual(result.valueImprovement, 50);
  assert.strictEqual(result.durabilityImprovement, 25);
});

test('getQualityImprovement normal to masterwork', () => {
  const result = craftedItemQualityService.getQualityImprovement('normal', 'masterwork');
  assert.ok(result.success);
  assert.strictEqual(result.statImprovement, 30);
  assert.strictEqual(result.valueImprovement, 150);
  assert.strictEqual(result.durabilityImprovement, 50);
});

test('getQualityImprovement invalid tier', () => {
  const result = craftedItemQualityService.getQualityImprovement('invalid', 'normal');
  assert.strictEqual(result.success, false);
});

// Test Formatting Functions
console.log('\nFormatting Functions:');

test('formatQualityTier for normal', () => {
  const result = craftedItemQualityService.formatQualityTier('normal');
  assert.strictEqual(result, 'Normal');
});

test('formatQualityTier for exceptional with icon', () => {
  const result = craftedItemQualityService.formatQualityTier('exceptional', { showIcon: true });
  assert.ok(result.includes('Exceptional'));
  assert.ok(result.includes('◆'));
});

test('formatQualityTier for masterwork with icon', () => {
  const result = craftedItemQualityService.formatQualityTier('masterwork', { showIcon: true });
  assert.ok(result.includes('Masterwork'));
  assert.ok(result.includes('★'));
});

test('formatQualityTier for invalid tier', () => {
  const result = craftedItemQualityService.formatQualityTier('invalid');
  assert.strictEqual(result, 'invalid');
});

test('formatQualityScore formats correctly', () => {
  assert.strictEqual(craftedItemQualityService.formatQualityScore(75), '75/100');
  assert.strictEqual(craftedItemQualityService.formatQualityScore(50.5), '51/100');
});

test('formatQualityBreakdown returns formatted string', () => {
  const breakdown = {
    base: 50,
    outcomeBonus: 25,
    skillBonus: 5,
    luckBonus: 2,
    toolBonus: 10,
    buffBonus: 5,
    variance: 3,
    finalScore: 100
  };
  const result = craftedItemQualityService.formatQualityBreakdown(breakdown);

  assert.ok(result.includes('Base: 50'));
  assert.ok(result.includes('Outcome: +25'));
  assert.ok(result.includes('Skill: +5'));
  assert.ok(result.includes('Final: 100'));
});

test('formatQualityBreakdown handles null', () => {
  const result = craftedItemQualityService.formatQualityBreakdown(null);
  assert.strictEqual(result, '');
});

test('formatCraftedItemQuality formats item correctly', () => {
  const itemWithQuality = {
    success: true,
    item: {
      name: 'Fine Iron Sword'
    },
    quality: {
      tier: 'exceptional',
      tierName: 'Exceptional',
      score: 70,
      icon: '◆'
    },
    modifications: {
      stats: {
        original: { attack: 10 },
        modified: { attack: 11.5 }
      },
      value: {
        original: 100,
        modified: 150
      },
      durability: {
        original: 100,
        modified: 125
      }
    }
  };

  const result = craftedItemQualityService.formatCraftedItemQuality(itemWithQuality);
  assert.ok(result.includes('Fine Iron Sword'));
  assert.ok(result.includes('Exceptional'));
  assert.ok(result.includes('70/100'));
});

test('formatCraftedItemQuality handles error', () => {
  const result = craftedItemQualityService.formatCraftedItemQuality({
    success: false,
    message: 'Test error'
  });
  assert.ok(result.includes('Error'));
});

// Summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsFailed}`);

if (failedTests.length > 0) {
  console.log('\nFailed tests:');
  failedTests.forEach(t => {
    console.log(`  - ${t.name}: ${t.error}`);
  });
}

process.exit(testsFailed > 0 ? 1 : 0);
