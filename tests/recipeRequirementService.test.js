/**
 * Recipe Requirement Service Tests
 * Tests for skill level and material requirement checking
 */

const assert = require('assert');

// Mock database
const mockDb = {
  queryResults: {},
  query: async function(sql, params) {
    const key = JSON.stringify({ sql, params });
    return this.queryResults[key] || [];
  },
  queryOne: async function(sql, params) {
    const key = JSON.stringify({ sql, params });
    return this.queryResults[key] || null;
  },
  setQueryResult: function(sql, params, result) {
    const key = JSON.stringify({ sql, params });
    this.queryResults[key] = result;
  },
  clearResults: function() {
    this.queryResults = {};
  }
};

// Mock modules before requiring the service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../database' || id === './database') {
    return mockDb;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the services
const recipeRequirementService = require('../server/services/recipeRequirementService');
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

console.log('\n=== Recipe Requirement Service Tests ===\n');

// Test Constants
console.log('Constants:');

test('REQUIREMENT_STATUS has correct values', () => {
  assert.strictEqual(recipeRequirementService.REQUIREMENT_STATUS.MET, 'met');
  assert.strictEqual(recipeRequirementService.REQUIREMENT_STATUS.NOT_MET, 'not_met');
  assert.strictEqual(recipeRequirementService.REQUIREMENT_STATUS.UNKNOWN, 'unknown');
});

test('CHECK_TYPE has correct values', () => {
  assert.strictEqual(recipeRequirementService.CHECK_TYPE.SKILL_LEVEL, 'skill_level');
  assert.strictEqual(recipeRequirementService.CHECK_TYPE.MATERIALS, 'materials');
  assert.strictEqual(recipeRequirementService.CHECK_TYPE.RECIPE_KNOWN, 'recipe_known');
  assert.strictEqual(recipeRequirementService.CHECK_TYPE.ALL, 'all');
});

// Test checkSkillRequirement
console.log('\ncheckSkillRequirement:');

async function runSkillTests() {
  await asyncTest('returns error when characterId is missing', async () => {
    const result = await recipeRequirementService.checkSkillRequirement(null, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.UNKNOWN);
  });

  await asyncTest('returns error when recipe does not exist', async () => {
    const result = await recipeRequirementService.checkSkillRequirement(1, 'nonexistent_recipe');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.UNKNOWN);
  });

  await asyncTest('returns NOT_MET when skill level is too low', async () => {
    // Mock skill query to return level 5, but recipe requires level 10
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.NOT_MET);
    assert.strictEqual(result.meetsRequirement, false);
    assert.strictEqual(result.currentLevel, 5);
    assert.strictEqual(result.requiredLevel, 10);
    assert.strictEqual(result.levelShortage, 5);
  });

  await asyncTest('returns MET when skill level meets requirement', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 15, experience: 1500 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.MET);
    assert.strictEqual(result.meetsRequirement, true);
    assert.strictEqual(result.currentLevel, 15);
    assert.strictEqual(result.requiredLevel, 10);
    assert.strictEqual(result.levelShortage, 0);
  });

  await asyncTest('returns MET when skill level exceeds requirement', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 50, experience: 50000 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.MET);
    assert.strictEqual(result.meetsRequirement, true);
    assert.strictEqual(result.currentLevel, 50);
    assert.strictEqual(result.requiredLevel, 1);
  });

  await asyncTest('includes recipe name in result', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 1, experience: 0 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.recipeName, 'Recipe: Minor Healing Potion');
    assert.strictEqual(result.skill, 'alchemy');
  });

  await asyncTest('includes message in result', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_healing_potion');
    assert(result.message.includes('alchemy'));
    assert(result.message.includes('5'));
    assert(result.message.includes('10'));
  });
}

// Test checkSkillRequirementBatch
console.log('\ncheckSkillRequirementBatch:');

async function runSkillBatchTests() {
  await asyncTest('returns error for invalid parameters', async () => {
    const result = await recipeRequirementService.checkSkillRequirementBatch(null, []);
    assert.strictEqual(result.success, false);
  });

  await asyncTest('checks multiple recipes at once', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 8, experience: 800 }
    );
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'blacksmithing'],
      { skill_level: 1, experience: 0 }
    );

    const result = await recipeRequirementService.checkSkillRequirementBatch(1, [
      'recipe_minor_healing_potion',  // requires alchemy 1
      'recipe_healing_potion',         // requires alchemy 10
      'recipe_iron_dagger'             // requires blacksmithing 1
    ]);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.results.length, 3);
    assert.strictEqual(result.summary.met, 2);  // minor healing + iron dagger
    assert.strictEqual(result.summary.notMet, 1);  // healing potion (needs level 10)
  });

  await asyncTest('handles nonexistent recipes in batch', async () => {
    const result = await recipeRequirementService.checkSkillRequirementBatch(1, [
      'recipe_minor_healing_potion',
      'nonexistent_recipe'
    ]);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.results.length, 2);
    assert.strictEqual(result.results[1].status, recipeRequirementService.REQUIREMENT_STATUS.UNKNOWN);
    assert.strictEqual(result.results[1].error, 'RECIPE_NOT_FOUND');
  });
}

// Test checkMaterialRequirement
console.log('\ncheckMaterialRequirement:');

async function runMaterialTests() {
  await asyncTest('returns error when characterId is missing', async () => {
    const result = await recipeRequirementService.checkMaterialRequirement(null, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns error when recipe does not exist', async () => {
    const result = await recipeRequirementService.checkMaterialRequirement(1, 'nonexistent_recipe');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await asyncTest('returns MET when recipe has no materials', async () => {
    // Minor healing potion has no materials defined in DISCOVERABLE_RECIPES
    const result = await recipeRequirementService.checkMaterialRequirement(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, recipeRequirementService.REQUIREMENT_STATUS.MET);
    assert.strictEqual(result.meetsRequirement, true);
    assert.deepStrictEqual(result.materials, []);
    assert.deepStrictEqual(result.missingMaterials, []);
  });

  await asyncTest('includes recipe name in result', async () => {
    const result = await recipeRequirementService.checkMaterialRequirement(1, 'recipe_minor_healing_potion');
    assert.strictEqual(result.recipeName, 'Recipe: Minor Healing Potion');
    assert.strictEqual(result.recipeId, 'recipe_minor_healing_potion');
  });

  await asyncTest('returns message about no materials needed', async () => {
    const result = await recipeRequirementService.checkMaterialRequirement(1, 'recipe_minor_healing_potion');
    assert(result.message.includes('no materials'));
  });
}

// Test checkMaterialRequirementBatch
console.log('\ncheckMaterialRequirementBatch:');

async function runMaterialBatchTests() {
  await asyncTest('returns error for invalid parameters', async () => {
    const result = await recipeRequirementService.checkMaterialRequirementBatch(null, []);
    assert.strictEqual(result.success, false);
  });

  await asyncTest('checks multiple recipes at once', async () => {
    const result = await recipeRequirementService.checkMaterialRequirementBatch(1, [
      'recipe_minor_healing_potion',
      'recipe_healing_potion'
    ]);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.results.length, 2);
  });

  await asyncTest('includes summary in batch result', async () => {
    const result = await recipeRequirementService.checkMaterialRequirementBatch(1, [
      'recipe_minor_healing_potion',
      'recipe_iron_dagger'
    ]);

    assert.strictEqual(result.success, true);
    assert(result.summary.total >= 0);
    assert(result.summary.met >= 0);
    assert(result.summary.notMet >= 0);
  });
}

// Test checkAllRequirements
console.log('\ncheckAllRequirements:');

async function runAllRequirementsTests() {
  await asyncTest('returns error when characterId is missing', async () => {
    const result = await recipeRequirementService.checkAllRequirements(null, 'recipe_minor_healing_potion');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.canCraft, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns error when recipe does not exist', async () => {
    const result = await recipeRequirementService.checkAllRequirements(1, 'nonexistent_recipe');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.canCraft, false);
    assert.strictEqual(result.error, 'RECIPE_NOT_FOUND');
  });

  await asyncTest('checks recipe knowledge when checkKnown is true', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    // Character does not know the recipe
    recipeDiscoveryService.clearCharacterRecipeCache(1);

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: true
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, false);
    assert.strictEqual(result.checks.recipeKnown.meetsRequirement, false);
    assert(result.failures.some(f => f.type === recipeRequirementService.CHECK_TYPE.RECIPE_KNOWN));
  });

  await asyncTest('skips recipe knowledge check when checkKnown is false', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: false
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.checks.recipeKnown, undefined);
  });

  await asyncTest('checks skill requirement when checkSkill is true', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_healing_potion', {
      checkKnown: false,
      checkSkill: true,
      checkMaterials: false
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, false);
    assert.strictEqual(result.checks.skillLevel.meetsRequirement, false);
    assert(result.failures.some(f => f.type === recipeRequirementService.CHECK_TYPE.SKILL_LEVEL));
  });

  await asyncTest('skips skill check when checkSkill is false', async () => {
    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_healing_potion', {
      checkKnown: false,
      checkSkill: false,
      checkMaterials: false
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.checks.skillLevel, undefined);
  });

  await asyncTest('checks materials when checkMaterials is true', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: false,
      checkSkill: false,
      checkMaterials: true
    });

    assert.strictEqual(result.success, true);
    assert(result.checks.materials !== undefined);
  });

  await asyncTest('skips material check when checkMaterials is false', async () => {
    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: false,
      checkSkill: false,
      checkMaterials: false
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.checks.materials, undefined);
  });

  await asyncTest('returns canCraft true when all requirements met', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    // Learn the recipe
    await recipeDiscoveryService.learnRecipe(1, 'recipe_minor_healing_potion', 'found');

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: true,
      checkSkill: true,
      checkMaterials: true
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, true);
    assert.strictEqual(result.failures.length, 0);
  });

  await asyncTest('includes recipe info in result', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: false
    });

    assert.strictEqual(result.recipeId, 'recipe_minor_healing_potion');
    assert.strictEqual(result.recipeName, 'Recipe: Minor Healing Potion');
  });

  await asyncTest('includes message in result', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkAllRequirements(1, 'recipe_minor_healing_potion', {
      checkKnown: false
    });

    assert(result.message !== undefined);
    assert(result.message.length > 0);
  });
}

// Test getCraftableRecipes
console.log('\ngetCraftableRecipes:');

async function runCraftableRecipesTests() {
  await asyncTest('returns error when characterId is missing', async () => {
    const result = await recipeRequirementService.getCraftableRecipes(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error, 'CHARACTER_ID_REQUIRED');
  });

  await asyncTest('returns empty lists when no recipes known', async () => {
    recipeDiscoveryService.clearCharacterRecipeCache(999);

    const result = await recipeRequirementService.getCraftableRecipes(999);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.craftable.length, 0);
    assert.strictEqual(result.notCraftable.length, 0);
  });

  await asyncTest('separates craftable and not craftable recipes', async () => {
    // Set up character with known recipes
    const charId = 100;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    // Low alchemy level - can craft minor but not regular
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId);

    assert.strictEqual(result.success, true);
    assert(result.craftable.some(r => r.recipeId === 'recipe_minor_healing_potion'));
    assert(result.notCraftable.some(r => r.recipeId === 'recipe_healing_potion'));
  });

  await asyncTest('filters by skill when specified', async () => {
    const charId = 101;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_iron_dagger', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'blacksmithing'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId, { skill: 'alchemy' });

    assert.strictEqual(result.success, true);
    // Should only include alchemy recipes
    for (const recipe of result.craftable) {
      assert.strictEqual(recipe.skill, 'alchemy');
    }
    for (const recipe of result.notCraftable) {
      assert.strictEqual(recipe.skill, 'alchemy');
    }
  });

  await asyncTest('includes summary in result', async () => {
    const charId = 102;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId);

    assert.strictEqual(result.success, true);
    assert(result.summary !== undefined);
    assert(result.summary.knownRecipes >= 0);
    assert(result.summary.craftableCount >= 0);
    assert(result.summary.notCraftableCount >= 0);
  });

  await asyncTest('includes recipe details in craftable list', async () => {
    const charId = 103;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId);
    const recipe = result.craftable.find(r => r.recipeId === 'recipe_minor_healing_potion');

    assert(recipe !== undefined);
    assert.strictEqual(recipe.skill, 'alchemy');
    assert.strictEqual(recipe.skillLevelRequired, 1);
    assert(recipe.category !== undefined);
    assert(recipe.rarity !== undefined);
    assert(recipe.outputItemId !== undefined);
  });

  await asyncTest('includes failure reasons in notCraftable list', async () => {
    const charId = 104;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    // Low skill level
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId);
    const recipe = result.notCraftable.find(r => r.recipeId === 'recipe_healing_potion');

    assert(recipe !== undefined);
    assert(recipe.failures !== undefined);
    assert(recipe.failures.length > 0);
  });
}

// Test getMissingRequirements
console.log('\ngetMissingRequirements:');

async function runMissingRequirementsTests() {
  await asyncTest('returns canCraft true when all requirements met', async () => {
    const charId = 200;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_minor_healing_potion');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, true);
    assert.strictEqual(result.missingRequirements.length, 0);
  });

  await asyncTest('includes recipe not known in missing requirements', async () => {
    const charId = 201;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_minor_healing_potion');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, false);
    assert(result.missingRequirements.some(r => r.type === 'recipe'));
  });

  await asyncTest('includes skill level in missing requirements', async () => {
    const charId = 202;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_healing_potion');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.canCraft, false);
    const skillReq = result.missingRequirements.find(r => r.type === 'skill');
    assert(skillReq !== undefined);
    assert.strictEqual(skillReq.skill, 'alchemy');
    assert.strictEqual(skillReq.levelsNeeded, 5);
  });

  await asyncTest('includes description for each missing requirement', async () => {
    const charId = 203;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_healing_potion');

    for (const req of result.missingRequirements) {
      assert(req.description !== undefined);
      assert(req.description.length > 0);
    }
  });

  await asyncTest('includes message summarizing missing requirements', async () => {
    const charId = 204;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_minor_healing_potion');

    assert(result.message !== undefined);
    assert(result.message.length > 0);
  });
}

// Test formatting functions
console.log('\nFormatting functions:');

async function runFormattingTests() {
  await asyncTest('formatRequirementCheck formats successful check', async () => {
    const charId = 300;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkAllRequirements(charId, 'recipe_minor_healing_potion');
    const formatted = recipeRequirementService.formatRequirementCheck(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Recipe: Minor Healing Potion'));
    assert(formatted.includes('Ready to craft') || formatted.includes('✓'));
  });

  await asyncTest('formatRequirementCheck formats failed check', async () => {
    const charId = 301;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.checkAllRequirements(charId, 'recipe_healing_potion');
    const formatted = recipeRequirementService.formatRequirementCheck(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Recipe: Healing Potion'));
    assert(formatted.includes('Cannot craft') || formatted.includes('✗'));
  });

  await asyncTest('formatRequirementCheck handles error result', async () => {
    const result = await recipeRequirementService.checkAllRequirements(1, 'nonexistent');
    const formatted = recipeRequirementService.formatRequirementCheck(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Error'));
  });

  await asyncTest('formatMissingRequirements formats missing list', async () => {
    const charId = 302;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 5, experience: 500 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_healing_potion');
    const formatted = recipeRequirementService.formatMissingRequirements(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Missing'));
    assert(formatted.includes('alchemy') || formatted.includes('Alchemy'));
  });

  await asyncTest('formatMissingRequirements shows all requirements met', async () => {
    const charId = 303;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getMissingRequirements(charId, 'recipe_minor_healing_potion');
    const formatted = recipeRequirementService.formatMissingRequirements(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('All requirements met') || formatted.includes('✓'));
  });

  await asyncTest('formatCraftableRecipes formats list', async () => {
    const charId = 304;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);
    await recipeDiscoveryService.learnRecipe(charId, 'recipe_minor_healing_potion', 'found');

    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [charId, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.getCraftableRecipes(charId);
    const formatted = recipeRequirementService.formatCraftableRecipes(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Craftable Recipes'));
    assert(formatted.includes('alchemy') || formatted.includes('Alchemy'));
  });

  await asyncTest('formatCraftableRecipes handles empty list', async () => {
    const charId = 305;
    recipeDiscoveryService.clearCharacterRecipeCache(charId);

    const result = await recipeRequirementService.getCraftableRecipes(charId);
    const formatted = recipeRequirementService.formatCraftableRecipes(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('No recipes'));
  });

  await asyncTest('formatCraftableRecipes handles error', async () => {
    const result = { success: false, error: 'Test error' };
    const formatted = recipeRequirementService.formatCraftableRecipes(result);

    assert(typeof formatted === 'string');
    assert(formatted.includes('Error'));
  });
}

// Test edge cases
console.log('\nEdge cases:');

async function runEdgeCaseTests() {
  await asyncTest('handles character with no skills in database', async () => {
    mockDb.clearResults();
    // No skill result will return default level 1

    const result = await recipeRequirementService.checkSkillRequirement(999, 'recipe_minor_healing_potion');

    assert.strictEqual(result.success, true);
    // Default level 1 should meet level 1 requirement
    assert.strictEqual(result.meetsRequirement, true);
    assert.strictEqual(result.currentLevel, 1);
  });

  await asyncTest('handles exact skill level match', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_healing_potion');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.meetsRequirement, true);
    assert.strictEqual(result.currentLevel, 10);
    assert.strictEqual(result.requiredLevel, 10);
  });

  await asyncTest('handles string character ID', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      ['1', 'alchemy'],
      { skill_level: 10, experience: 1000 }
    );

    const result = await recipeRequirementService.checkSkillRequirement('1', 'recipe_minor_healing_potion');

    assert.strictEqual(result.success, true);
  });

  await asyncTest('handles legendary recipe requirements', async () => {
    mockDb.setQueryResult(
      'SELECT skill_level, experience FROM skills WHERE character_id = ? AND skill_name = ?',
      [1, 'alchemy'],
      { skill_level: 50, experience: 50000 }
    );

    const result = await recipeRequirementService.checkSkillRequirement(1, 'recipe_elixir_of_immortality');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.meetsRequirement, false);
    assert.strictEqual(result.requiredLevel, 75);
    assert.strictEqual(result.levelShortage, 25);
  });
}

// ============================================
// Run all tests
// ============================================

async function runAllTests() {
  await runSkillTests();
  console.log('\ncheckSkillRequirementBatch:');
  await runSkillBatchTests();
  console.log('\ncheckMaterialRequirement:');
  await runMaterialTests();
  console.log('\ncheckMaterialRequirementBatch:');
  await runMaterialBatchTests();
  console.log('\ncheckAllRequirements:');
  await runAllRequirementsTests();
  console.log('\ngetCraftableRecipes:');
  await runCraftableRecipesTests();
  console.log('\ngetMissingRequirements:');
  await runMissingRequirementsTests();
  console.log('\nFormatting functions:');
  await runFormattingTests();
  console.log('\nEdge cases:');
  await runEdgeCaseTests();

  // Print summary
  console.log('\n=== Test Summary ===');
  console.log(`Total: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);

  if (failedTests.length > 0) {
    console.log('\nFailed tests:');
    for (const { name, error } of failedTests) {
      console.log(`  - ${name}: ${error}`);
    }
  }

  // Exit with appropriate code
  process.exit(testsFailed > 0 ? 1 : 0);
}

// Run tests
runAllTests().catch(err => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
