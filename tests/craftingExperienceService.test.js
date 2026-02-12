/**
 * Tests for Crafting Experience Service
 * Tests experience calculation, awarding, and integration with crafting outcomes
 */

const assert = require('assert');
const path = require('path');

// ============================================
// Mock Data
// ============================================

const mockRecipes = {
  1: {
    id: 1,
    name: 'Iron Sword',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 5,
    rarity: 'common'
  },
  2: {
    id: 2,
    name: 'Steel Dagger',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 15,
    rarity: 'uncommon'
  },
  3: {
    id: 3,
    name: 'Mithril Blade',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 50,
    rarity: 'rare'
  },
  4: {
    id: 4,
    name: 'Dragon Scale Armor',
    skillRequired: 'leatherworking',
    skillLevelRequired: 75,
    rarity: 'epic'
  },
  5: {
    id: 5,
    name: 'Legendary Excalibur',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 100,
    rarity: 'legendary'
  },
  6: {
    id: 6,
    name: 'Basic Potion',
    skillRequired: 'alchemy',
    skillLevelRequired: 1,
    rarity: 'common'
  }
};

const mockSkillData = {
  blacksmithing: { skillLevel: 10, experience: 500, rank: 'APPRENTICE', rankName: 'Apprentice' },
  leatherworking: { skillLevel: 20, experience: 2000, rank: 'JOURNEYMAN', rankName: 'Journeyman' },
  alchemy: { skillLevel: 1, experience: 0, rank: 'NOVICE', rankName: 'Novice' }
};

let addedExp = [];
let lastPreviewResult = null;

// ============================================
// Clear and mock dependencies
// ============================================

// Clear all relevant modules from cache
const modulePaths = [
  '../server/services/craftingExperienceService',
  '../server/services/craftingSuccessService',
  '../server/services/recipeDiscoveryService',
  '../server/services/recipeRarityService',
  '../server/services/skillExperienceService'
];

modulePaths.forEach(modulePath => {
  const fullPath = require.resolve(modulePath);
  if (require.cache[fullPath]) {
    delete require.cache[fullPath];
  }
});

// Mock recipeDiscoveryService
const mockRecipeDiscoveryService = {
  getRecipe: (id) => mockRecipes[id] || null,
  RECIPE_RARITY: {
    COMMON: 'common',
    UNCOMMON: 'uncommon',
    RARE: 'rare',
    EPIC: 'epic',
    LEGENDARY: 'legendary'
  },
  RARITY_DROP_CHANCES: {
    common: 0.05,
    uncommon: 0.03,
    rare: 0.01,
    epic: 0.005,
    legendary: 0.001
  },
  RARITY_PRICE_MULTIPLIERS: {
    common: 1,
    uncommon: 2,
    rare: 5,
    epic: 10,
    legendary: 25
  },
  getAllRecipes: () => Object.values(mockRecipes),
  getKnownRecipes: () => Object.values(mockRecipes)
};

// Mock skillExperienceService
const mockSkillExperienceService = {
  SKILL_CATEGORIES: {
    COMBAT: 'combat',
    CRAFTING: 'crafting',
    GATHERING: 'gathering',
    MAGIC: 'magic',
    UTILITY: 'utility'
  },
  SKILL_TYPES: {
    blacksmithing: { category: 'crafting', displayName: 'Blacksmithing' },
    leatherworking: { category: 'crafting', displayName: 'Leatherworking' },
    alchemy: { category: 'crafting', displayName: 'Alchemy' }
  },
  isValidSkill: (skillName) => {
    const valid = ['blacksmithing', 'leatherworking', 'alchemy', 'crafting'];
    return valid.includes(skillName?.toLowerCase());
  },
  getCharacterSkill: async (characterId, skillName) => {
    if (!characterId) {
      return { skillName, skillLevel: 1, experience: 0, rank: 'NOVICE', rankName: 'Novice' };
    }
    const normalized = skillName?.toLowerCase();
    return mockSkillData[normalized] || { skillName, skillLevel: 1, experience: 0, rank: 'NOVICE', rankName: 'Novice' };
  },
  addSkillExperience: async (characterId, skillName, expAmount) => {
    if (!characterId || !skillName) {
      return { success: false, error: 'Missing parameters' };
    }
    addedExp.push({ characterId, skillName, expAmount });
    const currentLevel = mockSkillData[skillName]?.skillLevel || 1;
    const wouldLevelUp = expAmount > 100;
    return {
      success: true,
      skillName,
      expAdded: expAmount,
      oldLevel: currentLevel,
      newLevel: wouldLevelUp ? currentLevel + 1 : currentLevel,
      leveledUp: wouldLevelUp,
      levelsGained: wouldLevelUp ? 1 : 0,
      rankChanged: false,
      newRankName: 'Apprentice',
      progress: { progressPercent: 50 },
      notification: `+${expAmount} ${skillName} experience`
    };
  },
  previewSkillExperience: async (characterId, skillName, expAmount) => {
    const currentLevel = mockSkillData[skillName]?.skillLevel || 1;
    const wouldLevelUp = expAmount > 100;
    lastPreviewResult = {
      success: true,
      skillName,
      currentLevel,
      currentExp: mockSkillData[skillName]?.experience || 0,
      expToAdd: expAmount,
      newLevel: wouldLevelUp ? currentLevel + 1 : currentLevel,
      wouldLevelUp
    };
    return lastPreviewResult;
  }
};

// Mock recipeRarityService
const mockRecipeRarityService = {
  RARITIES: {
    COMMON: 'common',
    UNCOMMON: 'uncommon',
    RARE: 'rare',
    EPIC: 'epic',
    LEGENDARY: 'legendary'
  },
  getCraftingBonusChance: (rarity) => {
    const bonuses = {
      common: 0,
      uncommon: 0.05,
      rare: 0.10,
      epic: 0.15,
      legendary: 0.20
    };
    return bonuses[rarity?.toLowerCase()] || 0;
  }
};

// Mock craftingSuccessService
const mockCraftingSuccessService = {
  CRAFTING_OUTCOME: {
    CRITICAL_SUCCESS: 'critical_success',
    SUCCESS: 'success',
    PARTIAL_SUCCESS: 'partial_success',
    FAILURE: 'failure',
    CRITICAL_FAILURE: 'critical_failure'
  },
  getCharacterSkillLevel: async (characterId, skillName) => {
    if (!characterId || !skillName) return 1;
    const normalized = skillName?.toLowerCase();
    return mockSkillData[normalized]?.skillLevel || 1;
  }
};

// Set up the mocks in require cache
require.cache[require.resolve('../server/services/recipeDiscoveryService')] = {
  id: require.resolve('../server/services/recipeDiscoveryService'),
  filename: require.resolve('../server/services/recipeDiscoveryService'),
  loaded: true,
  exports: mockRecipeDiscoveryService
};

require.cache[require.resolve('../server/services/skillExperienceService')] = {
  id: require.resolve('../server/services/skillExperienceService'),
  filename: require.resolve('../server/services/skillExperienceService'),
  loaded: true,
  exports: mockSkillExperienceService
};

require.cache[require.resolve('../server/services/recipeRarityService')] = {
  id: require.resolve('../server/services/recipeRarityService'),
  filename: require.resolve('../server/services/recipeRarityService'),
  loaded: true,
  exports: mockRecipeRarityService
};

require.cache[require.resolve('../server/services/craftingSuccessService')] = {
  id: require.resolve('../server/services/craftingSuccessService'),
  filename: require.resolve('../server/services/craftingSuccessService'),
  loaded: true,
  exports: mockCraftingSuccessService
};

// Now require the service under test
const craftingExperienceService = require('../server/services/craftingExperienceService');

// ============================================
// Test utilities
// ============================================

let testsPassed = 0;
let testsFailed = 0;
const pendingTests = [];

function test(name, fn) {
  pendingTests.push(async () => {
    try {
      fn();
      testsPassed++;
      console.log(`  ✓ ${name}`);
    } catch (error) {
      testsFailed++;
      console.log(`  ✗ ${name}`);
      console.log(`    Error: ${error.message}`);
    }
  });
}

function asyncTest(name, fn) {
  pendingTests.push(async () => {
    try {
      await fn();
      testsPassed++;
      console.log(`  ✓ ${name}`);
    } catch (error) {
      testsFailed++;
      console.log(`  ✗ ${name}`);
      console.log(`    Error: ${error.message}`);
    }
  });
}

function beforeEach() {
  addedExp = [];
  lastPreviewResult = null;
}

function describe(name) {
  pendingTests.push(async () => {
    console.log(`\n${name}:`);
  });
}

// ============================================
// Tests
// ============================================

async function runTests() {
  console.log('\n=== Crafting Experience Service Tests ===\n');

  // ----------------------------------------
  // Constants Tests
  // ----------------------------------------
  describe('Constants');

  test('should export CRAFTING_EXP_CONFIG', () => {
    assert(craftingExperienceService.CRAFTING_EXP_CONFIG);
    assert.strictEqual(typeof craftingExperienceService.CRAFTING_EXP_CONFIG.baseExp, 'number');
    assert.strictEqual(typeof craftingExperienceService.CRAFTING_EXP_CONFIG.minExp, 'number');
    assert.strictEqual(typeof craftingExperienceService.CRAFTING_EXP_CONFIG.maxExpPerCraft, 'number');
  });

  test('should export OUTCOME_EXP_MULTIPLIERS', () => {
    assert(craftingExperienceService.OUTCOME_EXP_MULTIPLIERS);
    assert.strictEqual(craftingExperienceService.OUTCOME_EXP_MULTIPLIERS.success, 1.0);
    assert.strictEqual(craftingExperienceService.OUTCOME_EXP_MULTIPLIERS.critical_success, 2.0);
    assert.strictEqual(craftingExperienceService.OUTCOME_EXP_MULTIPLIERS.failure, 0.25);
  });

  test('should export RARITY_EXP_MULTIPLIERS', () => {
    assert(craftingExperienceService.RARITY_EXP_MULTIPLIERS);
    assert.strictEqual(craftingExperienceService.RARITY_EXP_MULTIPLIERS.common, 1.0);
    assert.strictEqual(craftingExperienceService.RARITY_EXP_MULTIPLIERS.legendary, 3.0);
  });

  test('should export DIFFICULTY_EXP_MODIFIERS', () => {
    assert(craftingExperienceService.DIFFICULTY_EXP_MODIFIERS);
    assert.strictEqual(craftingExperienceService.DIFFICULTY_EXP_MODIFIERS.normal, 1.0);
    assert.strictEqual(craftingExperienceService.DIFFICULTY_EXP_MODIFIERS.trivial, 0.1);
  });

  // ----------------------------------------
  // calculateBaseRecipeExp Tests
  // ----------------------------------------
  describe('calculateBaseRecipeExp');

  test('should calculate base exp for recipe', () => {
    const recipe = mockRecipes[1]; // Level 5 recipe
    const baseExp = craftingExperienceService.calculateBaseRecipeExp(recipe);
    // baseExp = 25 + (5 * 2) = 35
    assert.strictEqual(baseExp, 35);
  });

  test('should calculate higher base exp for higher level recipe', () => {
    const recipe = mockRecipes[3]; // Level 50 recipe
    const baseExp = craftingExperienceService.calculateBaseRecipeExp(recipe);
    // baseExp = 25 + (50 * 2) = 125
    assert.strictEqual(baseExp, 125);
  });

  test('should return default base exp for null recipe', () => {
    const baseExp = craftingExperienceService.calculateBaseRecipeExp(null);
    assert.strictEqual(baseExp, 25); // Default baseExp
  });

  // ----------------------------------------
  // Multiplier Getter Tests
  // ----------------------------------------
  describe('Multiplier Getters');

  test('getRarityExpMultiplier should return correct values', () => {
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('common'), 1.0);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('uncommon'), 1.25);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('rare'), 1.5);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('epic'), 2.0);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('legendary'), 3.0);
  });

  test('getRarityExpMultiplier should handle case insensitivity', () => {
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('RARE'), 1.5);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('Epic'), 2.0);
  });

  test('getRarityExpMultiplier should return 1.0 for unknown rarity', () => {
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier('unknown'), 1.0);
    assert.strictEqual(craftingExperienceService.getRarityExpMultiplier(null), 1.0);
  });

  test('getOutcomeExpMultiplier should return correct values', () => {
    assert.strictEqual(craftingExperienceService.getOutcomeExpMultiplier('critical_success'), 2.0);
    assert.strictEqual(craftingExperienceService.getOutcomeExpMultiplier('success'), 1.0);
    assert.strictEqual(craftingExperienceService.getOutcomeExpMultiplier('partial_success'), 0.5);
    assert.strictEqual(craftingExperienceService.getOutcomeExpMultiplier('failure'), 0.25);
    assert.strictEqual(craftingExperienceService.getOutcomeExpMultiplier('critical_failure'), 0.1);
  });

  test('getDifficultyExpModifier should return correct values', () => {
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('trivial'), 0.1);
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('easy'), 0.5);
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('normal'), 1.0);
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('challenging'), 1.25);
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('hard'), 1.5);
    assert.strictEqual(craftingExperienceService.getDifficultyExpModifier('extreme'), 2.0);
  });

  // ----------------------------------------
  // calculateCraftingExperience Tests
  // ----------------------------------------
  describe('calculateCraftingExperience');

  test('should calculate experience for successful craft', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1], // Iron Sword, level 5, common
      outcome: 'success',
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    assert(result.expGained > 0);
    assert.strictEqual(result.outcome, 'success');
    assert.strictEqual(result.recipe.name, 'Iron Sword');
  });

  test('should apply outcome multiplier correctly', () => {
    const successResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[6], // Basic Potion, level 1, common
      outcome: 'success',
      difficulty: 'normal'
    });

    const critSuccessResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[6],
      outcome: 'critical_success',
      difficulty: 'normal'
    });

    // Critical success should give 2x experience
    assert.strictEqual(critSuccessResult.expGained, successResult.expGained * 2);
  });

  test('should apply rarity multiplier correctly', () => {
    const commonResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1], // common
      outcome: 'success',
      difficulty: 'normal'
    });

    const rareRecipe = { ...mockRecipes[1], rarity: 'rare', skillLevelRequired: mockRecipes[1].skillLevelRequired };
    const rareResult = craftingExperienceService.calculateCraftingExperience({
      recipe: rareRecipe,
      outcome: 'success',
      difficulty: 'normal'
    });

    // Rare (1.5x) should give more than common (1.0x)
    assert(rareResult.expGained > commonResult.expGained);
  });

  test('should apply difficulty modifier correctly', () => {
    const normalResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'normal'
    });

    const hardResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'hard'
    });

    // Hard difficulty (1.5x) should give more exp
    assert(hardResult.expGained > normalResult.expGained);
  });

  test('should apply first-time bonus correctly', () => {
    const normalResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'normal',
      firstTime: false
    });

    const firstTimeResult = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'normal',
      firstTime: true
    });

    // First time should give 2x exp
    assert.strictEqual(firstTimeResult.expGained, normalResult.expGained * 2);
  });

  test('should include breakdown in result', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'normal'
    });

    assert(result.breakdown);
    assert.strictEqual(typeof result.breakdown.base, 'number');
    assert.strictEqual(typeof result.breakdown.rarityMultiplier, 'number');
    assert.strictEqual(typeof result.breakdown.outcomeMultiplier, 'number');
    assert.strictEqual(typeof result.breakdown.difficultyModifier, 'number');
  });

  test('should return error for missing recipe', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: null,
      outcome: 'success'
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_REQUIRED');
  });

  test('should return error for missing outcome', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: null
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'OUTCOME_REQUIRED');
  });

  test('should cap experience at max value', () => {
    // Create a recipe that would give massive exp
    const legendaryRecipe = {
      id: 999,
      name: 'Super Legendary Item',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 100,
      rarity: 'legendary'
    };

    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: legendaryRecipe,
      outcome: 'critical_success',
      difficulty: 'extreme',
      firstTime: true,
      bonusMultiplier: 5.0
    });

    // Should be capped at maxExpPerCraft (500)
    assert(result.expGained <= 500);
  });

  test('should enforce minimum experience', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[6], // Level 1 recipe
      outcome: 'critical_failure', // 0.1x
      difficulty: 'trivial' // 0.1x
    });

    // Should still give at least minExp (1)
    assert(result.expGained >= 1);
  });

  // ----------------------------------------
  // calculateBatchCraftingExperience Tests
  // ----------------------------------------
  describe('calculateBatchCraftingExperience');

  test('should calculate batch experience with diminishing returns', () => {
    const result = craftingExperienceService.calculateBatchCraftingExperience({
      recipe: mockRecipes[1],
      quantity: 3,
      outcomes: ['success', 'success', 'success'],
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.quantity, 3);
    assert.strictEqual(result.itemExp.length, 3);

    // Each subsequent item should give less exp
    assert(result.itemExp[0].diminishedExp > result.itemExp[1].diminishedExp);
    assert(result.itemExp[1].diminishedExp > result.itemExp[2].diminishedExp);
  });

  test('should handle mixed outcomes in batch', () => {
    const result = craftingExperienceService.calculateBatchCraftingExperience({
      recipe: mockRecipes[1],
      quantity: 3,
      outcomes: ['critical_success', 'success', 'failure'],
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    // First item (crit success) should have higher base exp than second (success)
    assert(result.itemExp[0].baseExp > result.itemExp[1].baseExp);
    // Third item (failure) should have lower base exp
    assert(result.itemExp[1].baseExp > result.itemExp[2].baseExp);
  });

  test('should apply first-time bonus only to first item', () => {
    const result = craftingExperienceService.calculateBatchCraftingExperience({
      recipe: mockRecipes[1],
      quantity: 2,
      outcomes: ['success', 'success'],
      difficulty: 'normal',
      firstTime: true
    });

    // First item should have first-time bonus in base
    // Both should have same outcome but first has 2x from first-time
    const firstBaseWithoutDiminishing = result.itemExp[0].baseExp;
    const secondBaseWithoutDiminishing = result.itemExp[1].baseExp;
    assert.strictEqual(firstBaseWithoutDiminishing, secondBaseWithoutDiminishing * 2);
  });

  test('should return error for invalid quantity', () => {
    const result = craftingExperienceService.calculateBatchCraftingExperience({
      recipe: mockRecipes[1],
      quantity: 0
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_QUANTITY');
  });

  test('should return error for missing recipe in batch', () => {
    const result = craftingExperienceService.calculateBatchCraftingExperience({
      recipe: null,
      quantity: 1
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_REQUIRED');
  });

  // ----------------------------------------
  // awardCraftingExperience Tests (async)
  // ----------------------------------------
  describe('awardCraftingExperience');

  asyncTest('should award experience for crafting', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: 1,
      outcome: 'success',
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    assert(result.expGained > 0);
    assert.strictEqual(result.skill, 'blacksmithing');
    assert.strictEqual(addedExp.length, 1);
    assert.strictEqual(addedExp[0].skillName, 'blacksmithing');
  });

  asyncTest('should return error for missing character ID', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardCraftingExperience(null, {
      recipeId: 1,
      outcome: 'success'
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  asyncTest('should return error for missing recipe ID', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: null,
      outcome: 'success'
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_ID_REQUIRED');
  });

  asyncTest('should return error for non-existent recipe', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: 9999,
      outcome: 'success'
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  asyncTest('should include level-up information', async () => {
    beforeEach();

    // Use recipe that gives enough exp to level up (> 100 from mock)
    const result = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: 5, // Legendary recipe with high exp
      outcome: 'critical_success',
      difficulty: 'hard',
      firstTime: true
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(typeof result.leveledUp, 'boolean');
    assert.strictEqual(typeof result.oldLevel, 'number');
    assert.strictEqual(typeof result.newLevel, 'number');
  });

  // ----------------------------------------
  // awardBatchCraftingExperience Tests (async)
  // ----------------------------------------
  describe('awardBatchCraftingExperience');

  asyncTest('should award batch experience', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardBatchCraftingExperience(1, {
      recipeId: 1,
      quantity: 3,
      outcomes: ['success', 'success', 'success'],
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    assert(result.totalExpGained > 0);
    assert.strictEqual(result.quantity, 3);
    assert.strictEqual(addedExp.length, 1); // Single call with total exp
  });

  asyncTest('should return error for missing character ID in batch', async () => {
    beforeEach();

    const result = await craftingExperienceService.awardBatchCraftingExperience(null, {
      recipeId: 1,
      quantity: 3
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  // ----------------------------------------
  // previewCraftingExperience Tests (async)
  // ----------------------------------------
  describe('previewCraftingExperience');

  asyncTest('should preview experience gain', async () => {
    beforeEach();

    const result = await craftingExperienceService.previewCraftingExperience(1, 1, {
      outcome: 'success',
      difficulty: 'normal'
    });

    assert.strictEqual(result.success, true);
    assert(result.expectedExp > 0);
    assert(result.expByOutcome);
    assert.strictEqual(typeof result.expByOutcome.success, 'number');
    assert.strictEqual(typeof result.expByOutcome.critical_success, 'number');
    assert.strictEqual(typeof result.wouldLevelUp, 'boolean');
  });

  asyncTest('should show experience for all outcomes in preview', async () => {
    beforeEach();

    const result = await craftingExperienceService.previewCraftingExperience(1, 1);

    assert(result.expByOutcome.critical_success > result.expByOutcome.success);
    assert(result.expByOutcome.success > result.expByOutcome.partial_success);
    assert(result.expByOutcome.partial_success > result.expByOutcome.failure);
    assert(result.expByOutcome.failure > result.expByOutcome.critical_failure);
  });

  asyncTest('should return error for non-existent recipe in preview', async () => {
    beforeEach();

    const result = await craftingExperienceService.previewCraftingExperience(1, 9999);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  // ----------------------------------------
  // processCraftingExperience Tests (async)
  // ----------------------------------------
  describe('processCraftingExperience');

  asyncTest('should process crafting result and award experience', async () => {
    beforeEach();

    const mockCraftingResult = {
      success: true,
      recipeId: 1,
      recipeName: 'Iron Sword',
      outcome: 'success',
      outcomeData: {
        name: 'Success',
        description: 'You successfully crafted the item.',
        icon: '✓'
      },
      difficulty: { name: 'normal' },
      isSuccess: true,
      isCritical: false,
      producesOutput: true,
      outputMultiplier: 1.0,
      qualityBonus: 0,
      materialRefund: 0
    };

    const result = await craftingExperienceService.processCraftingExperience(1, mockCraftingResult);

    assert.strictEqual(result.success, true);
    assert(result.expGained > 0);
    assert(result.craftingOutcome);
    assert.strictEqual(result.craftingOutcome.outcome, 'success');
  });

  asyncTest('should return error for invalid crafting result', async () => {
    beforeEach();

    const result = await craftingExperienceService.processCraftingExperience(1, null);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_CRAFTING_RESULT');
  });

  asyncTest('should return error for failed crafting result', async () => {
    beforeEach();

    const result = await craftingExperienceService.processCraftingExperience(1, {
      success: false,
      error: 'RECIPE_NOT_FOUND'
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'INVALID_CRAFTING_RESULT');
  });

  // ----------------------------------------
  // Formatting Tests
  // ----------------------------------------
  describe('Formatting Functions');

  asyncTest('formatCraftingExpGain should format experience gain', async () => {
    beforeEach();

    const awardResult = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: 1,
      outcome: 'success',
      difficulty: 'normal'
    });

    const formatted = craftingExperienceService.formatCraftingExpGain(awardResult);

    assert.strictEqual(typeof formatted, 'string');
    assert(formatted.includes('+'));
    assert(formatted.includes('experience'));
  });

  test('formatCraftingExpGain should format error result', () => {
    const formatted = craftingExperienceService.formatCraftingExpGain({
      success: false,
      message: 'Test error'
    });

    assert(formatted.includes('Error'));
  });

  asyncTest('formatCraftingExpGain should show first-time bonus', async () => {
    beforeEach();

    const awardResult = await craftingExperienceService.awardCraftingExperience(1, {
      recipeId: 1,
      outcome: 'success',
      firstTime: true
    });
    awardResult.firstTime = true; // Ensure flag is set in result

    const formatted = craftingExperienceService.formatCraftingExpGain(awardResult);

    assert(formatted.includes('First-time'));
  });

  asyncTest('formatBatchCraftingExpGain should format batch experience', async () => {
    beforeEach();

    const batchResult = await craftingExperienceService.awardBatchCraftingExperience(1, {
      recipeId: 1,
      quantity: 3,
      outcomes: ['success', 'success', 'success']
    });

    const formatted = craftingExperienceService.formatBatchCraftingExpGain(batchResult);

    assert.strictEqual(typeof formatted, 'string');
    assert(formatted.includes('3 crafted'));
  });

  asyncTest('formatCraftingExpPreview should format preview', async () => {
    beforeEach();

    const preview = await craftingExperienceService.previewCraftingExperience(1, 1);
    const formatted = craftingExperienceService.formatCraftingExpPreview(preview);

    assert.strictEqual(typeof formatted, 'string');
    assert(formatted.includes('Experience Preview'));
    assert(formatted.includes('Success'));
    assert(formatted.includes('Critical Success'));
  });

  // ----------------------------------------
  // Utility Function Tests
  // ----------------------------------------
  describe('Utility Functions');

  test('getConfig should return all configuration', () => {
    const config = craftingExperienceService.getConfig();

    assert(config.baseExp);
    assert(config.outcomeMultipliers);
    assert(config.rarityMultipliers);
    assert(config.difficultyModifiers);
  });

  test('getOutcomeMultiplier should return outcome multiplier', () => {
    assert.strictEqual(craftingExperienceService.getOutcomeMultiplier('success'), 1.0);
    assert.strictEqual(craftingExperienceService.getOutcomeMultiplier('critical_success'), 2.0);
  });

  test('getRarityMultiplier should return rarity multiplier', () => {
    assert.strictEqual(craftingExperienceService.getRarityMultiplier('common'), 1.0);
    assert.strictEqual(craftingExperienceService.getRarityMultiplier('legendary'), 3.0);
  });

  test('getDifficultyModifier should return difficulty modifier', () => {
    assert.strictEqual(craftingExperienceService.getDifficultyModifier('normal'), 1.0);
    assert.strictEqual(craftingExperienceService.getDifficultyModifier('hard'), 1.5);
  });

  // ----------------------------------------
  // Edge Case Tests
  // ----------------------------------------
  describe('Edge Cases');

  test('should handle recipe with no skillRequired', () => {
    const recipe = {
      id: 100,
      name: 'Mystery Item',
      skillLevelRequired: 10
      // No skillRequired
    };

    const result = craftingExperienceService.calculateCraftingExperience({
      recipe,
      outcome: 'success'
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.recipe.skill, undefined);
  });

  test('should handle recipe with no skillLevelRequired', () => {
    const recipe = {
      id: 100,
      name: 'Basic Item',
      skillRequired: 'crafting'
      // No skillLevelRequired
    };

    const result = craftingExperienceService.calculateCraftingExperience({
      recipe,
      outcome: 'success'
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.recipe.level, 1); // Should default to 1
  });

  test('should handle unknown outcome type', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'unknown_outcome'
    });

    // Should use default multiplier of 1.0
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.breakdown.outcomeMultiplier, 1.0);
  });

  test('should handle unknown difficulty', () => {
    const result = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'unknown_difficulty'
    });

    // Should use default modifier of 1.0
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.breakdown.difficultyModifier, 1.0);
  });

  test('should handle very_hard difficulty with underscore or space', () => {
    const result1 = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'very_hard'
    });

    const result2 = craftingExperienceService.calculateCraftingExperience({
      recipe: mockRecipes[1],
      outcome: 'success',
      difficulty: 'Very Hard'
    });

    assert.strictEqual(result1.success, true);
    assert.strictEqual(result2.success, true);
    assert.strictEqual(result1.breakdown.difficultyModifier, result2.breakdown.difficultyModifier);
  });

  // Run all pending tests
  for (const testFn of pendingTests) {
    await testFn();
  }

  // ----------------------------------------
  // Summary
  // ----------------------------------------
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total: ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    process.exit(1);
  }
}

// Run tests
runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
