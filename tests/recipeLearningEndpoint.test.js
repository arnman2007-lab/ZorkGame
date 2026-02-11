/**
 * Recipe Learning Endpoint Tests
 * Tests for POST /api/recipes/:characterId/learn endpoint
 */

// Test counters
let passed = 0;
let failed = 0;

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Async test function
async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Assertion helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// ============================================
// Mock setup
// ============================================

// Mock database
const mockDb = {
  queryOne: async (query, params) => {
    // Return a mock character for ownership check
    if (query.includes('SELECT') && query.includes('characters')) {
      const charId = params[0];
      if (charId === 1) {
        return { id: 1, user_id: 1, name: 'TestHero' };
      }
      if (charId === 2) {
        return { id: 2, user_id: 2, name: 'OtherHero' };
      }
      if (charId === 999) {
        return null; // Character not found
      }
    }
    return null;
  },
  query: async () => [[], null]
};

// Mock response object
function createMockRes() {
  const res = {
    statusCode: 200,
    data: null,
    error: function(message, options = {}, statusCode = 400) {
      this.statusCode = statusCode;
      this.data = { success: false, error: message, ...options };
      return this;
    },
    success: function(data) {
      this.statusCode = 200;
      this.data = { success: true, data };
      return this;
    },
    notFound: function(message) {
      this.statusCode = 404;
      this.data = { success: false, error: message };
      return this;
    },
    forbidden: function(message) {
      this.statusCode = 403;
      this.data = { success: false, error: message };
      return this;
    }
  };
  return res;
}

// Mock request object
function createMockReq(params = {}, body = {}, query = {}, userId = 1) {
  return {
    params,
    body,
    query,
    user: { id: userId }
  };
}

// ============================================
// Import modules
// ============================================

const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Recipe Learning Endpoint Tests ===\n');

// ============================================
// Route Module Tests
// ============================================

console.log('Route Module:');

test('recipes route module exports express router', () => {
  const recipesRouter = require('../server/routes/recipes');
  assert(recipesRouter, 'recipes router should be exported');
  assert(typeof recipesRouter === 'function', 'router should be a function');
});

// ============================================
// Recipe Discovery Service Integration Tests
// ============================================

console.log('\nRecipe Learning Integration:');

testAsync('learnRecipe works with valid source', async () => {
  // Clear cache first
  recipeDiscoveryService.clearCharacterRecipeCache(100);

  const result = await recipeDiscoveryService.learnRecipe(
    100, // test character
    'recipe_minor_healing_potion',
    'found',
    { location: 'forest' }
  );

  assert(result.success === true, 'should succeed');
  assert(result.recipe, 'should return recipe');
  assert(result.recipe.id === 'recipe_minor_healing_potion', 'should return correct recipe');
  assert(result.source === 'found', 'should return source');

  // Cleanup
  recipeDiscoveryService.clearCharacterRecipeCache(100);
});

testAsync('learnRecipe fails for invalid source', async () => {
  // Clear cache first to ensure recipe isn't already known
  recipeDiscoveryService.clearCharacterRecipeCache(100);

  const result = await recipeDiscoveryService.learnRecipe(
    100,
    'recipe_minor_healing_potion',
    'invalid_source',
    {}
  );

  assert(result.success === false, 'should fail');
  assert(result.error === 'INVALID_SOURCE', 'should return INVALID_SOURCE error');

  // Cleanup
  recipeDiscoveryService.clearCharacterRecipeCache(100);
});

testAsync('learnRecipe fails for non-existent recipe', async () => {
  const result = await recipeDiscoveryService.learnRecipe(
    100,
    'recipe_does_not_exist',
    'found',
    {}
  );

  assert(result.success === false, 'should fail');
  assert(result.error === 'RECIPE_NOT_FOUND', 'should return RECIPE_NOT_FOUND error');
});

testAsync('learnRecipe fails for already known recipe', async () => {
  // Clear and learn first
  recipeDiscoveryService.clearCharacterRecipeCache(101);

  await recipeDiscoveryService.learnRecipe(
    101,
    'recipe_healing_potion',
    'found',
    {}
  );

  // Try to learn again
  const result = await recipeDiscoveryService.learnRecipe(
    101,
    'recipe_healing_potion',
    'found',
    {}
  );

  assert(result.success === false, 'should fail');
  assert(result.error === 'ALREADY_KNOWN', 'should return ALREADY_KNOWN error');

  // Cleanup
  recipeDiscoveryService.clearCharacterRecipeCache(101);
});

// ============================================
// Discovery Source Tests
// ============================================

console.log('\nDiscovery Sources:');

testAsync('discoverRecipeFromFind works for discoverable recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(102);

  const result = await recipeDiscoveryService.discoverRecipeFromFind(
    102,
    'recipe_minor_healing_potion',
    'forest'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'found', 'should have "found" source');

  recipeDiscoveryService.clearCharacterRecipeCache(102);
});

testAsync('discoverRecipeFromPurchase works for purchasable recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(103);

  const result = await recipeDiscoveryService.discoverRecipeFromPurchase(
    103,
    'recipe_iron_dagger',
    100,
    'Blacksmith'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'purchased', 'should have "purchased" source');

  recipeDiscoveryService.clearCharacterRecipeCache(103);
});

testAsync('discoverRecipeFromPurchase fails for non-purchasable recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(104);

  // Flamebrand sword is not purchasable
  const result = await recipeDiscoveryService.discoverRecipeFromPurchase(
    104,
    'recipe_flamebrand_sword',
    50000,
    'Merchant'
  );

  assert(result.success === false, 'should fail');
  assert(result.error === 'NOT_PURCHASABLE', 'should return NOT_PURCHASABLE error');

  recipeDiscoveryService.clearCharacterRecipeCache(104);
});

testAsync('discoverRecipeFromQuest works for quest reward recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(105);

  const result = await recipeDiscoveryService.discoverRecipeFromQuest(
    105,
    'recipe_minor_healing_potion',
    'quest_1',
    'The Herbalist Quest'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'quest_reward', 'should have "quest_reward" source');

  recipeDiscoveryService.clearCharacterRecipeCache(105);
});

testAsync('discoverRecipeFromTrainer works for trainer-available recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(106);

  const result = await recipeDiscoveryService.discoverRecipeFromTrainer(
    106,
    'recipe_roasted_meat',
    'Master Chef',
    50
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'trainer', 'should have "trainer" source');

  recipeDiscoveryService.clearCharacterRecipeCache(106);
});

testAsync('discoverRecipeFromTrainer fails for non-trainable recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(107);

  // Steel sword is not available from trainers
  const result = await recipeDiscoveryService.discoverRecipeFromTrainer(
    107,
    'recipe_steel_sword',
    'Trainer',
    1000
  );

  assert(result.success === false, 'should fail');
  assert(result.error === 'NOT_TRAINABLE', 'should return NOT_TRAINABLE error');

  recipeDiscoveryService.clearCharacterRecipeCache(107);
});

testAsync('discoverStartingRecipe works', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(108);

  const result = await recipeDiscoveryService.discoverStartingRecipe(
    108,
    'recipe_minor_healing_potion',
    'alchemist_class'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'starting', 'should have "starting" source');

  recipeDiscoveryService.clearCharacterRecipeCache(108);
});

testAsync('discoverRecipeFromGift works', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(109);

  const result = await recipeDiscoveryService.discoverRecipeFromGift(
    109,
    'recipe_copper_ring',
    'FriendPlayer'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'gift', 'should have "gift" source');

  recipeDiscoveryService.clearCharacterRecipeCache(109);
});

testAsync('discoverRecipeFromEvent works', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(110);

  const result = await recipeDiscoveryService.discoverRecipeFromEvent(
    110,
    'recipe_hearty_stew',
    'HarvestFestival'
  );

  assert(result.success === true, 'should succeed');
  assert(result.source === 'event', 'should have "event" source');

  recipeDiscoveryService.clearCharacterRecipeCache(110);
});

// ============================================
// Known Recipes Tests
// ============================================

console.log('\nKnown Recipes:');

testAsync('getKnownRecipes returns learned recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(111);

  // Learn some recipes
  await recipeDiscoveryService.learnRecipe(111, 'recipe_minor_healing_potion', 'found', {});
  await recipeDiscoveryService.learnRecipe(111, 'recipe_iron_dagger', 'purchased', {});

  const known = recipeDiscoveryService.getKnownRecipes(111);

  assert(known.length === 2, 'should have 2 known recipes');
  assert(known.some(r => r.id === 'recipe_minor_healing_potion'), 'should include minor healing potion');
  assert(known.some(r => r.id === 'recipe_iron_dagger'), 'should include iron dagger');

  recipeDiscoveryService.clearCharacterRecipeCache(111);
});

testAsync('getKnownRecipesBySkill filters correctly', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(112);

  // Learn recipes from different skills
  await recipeDiscoveryService.learnRecipe(112, 'recipe_minor_healing_potion', 'found', {}); // alchemy
  await recipeDiscoveryService.learnRecipe(112, 'recipe_iron_dagger', 'found', {}); // blacksmithing

  const alchemyRecipes = recipeDiscoveryService.getKnownRecipesBySkill(112, 'alchemy');
  const blacksmithingRecipes = recipeDiscoveryService.getKnownRecipesBySkill(112, 'blacksmithing');

  assert(alchemyRecipes.length === 1, 'should have 1 alchemy recipe');
  assert(alchemyRecipes[0].id === 'recipe_minor_healing_potion', 'should be minor healing potion');

  assert(blacksmithingRecipes.length === 1, 'should have 1 blacksmithing recipe');
  assert(blacksmithingRecipes[0].id === 'recipe_iron_dagger', 'should be iron dagger');

  recipeDiscoveryService.clearCharacterRecipeCache(112);
});

test('knowsRecipe returns correct value', () => {
  recipeDiscoveryService.clearCharacterRecipeCache(113);

  // Initially doesn't know recipe
  assert(recipeDiscoveryService.knowsRecipe(113, 'recipe_minor_healing_potion') === false, 'should not know recipe initially');
});

testAsync('knowsRecipe returns true after learning', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(114);

  await recipeDiscoveryService.learnRecipe(114, 'recipe_minor_healing_potion', 'found', {});

  assert(recipeDiscoveryService.knowsRecipe(114, 'recipe_minor_healing_potion') === true, 'should know recipe after learning');

  recipeDiscoveryService.clearCharacterRecipeCache(114);
});

testAsync('getKnownRecipeCount returns correct count', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(115);

  assert(recipeDiscoveryService.getKnownRecipeCount(115) === 0, 'should have 0 recipes initially');

  await recipeDiscoveryService.learnRecipe(115, 'recipe_minor_healing_potion', 'found', {});
  assert(recipeDiscoveryService.getKnownRecipeCount(115) === 1, 'should have 1 recipe after learning');

  await recipeDiscoveryService.learnRecipe(115, 'recipe_iron_dagger', 'found', {});
  assert(recipeDiscoveryService.getKnownRecipeCount(115) === 2, 'should have 2 recipes after learning another');

  recipeDiscoveryService.clearCharacterRecipeCache(115);
});

// ============================================
// Unlearn Tests
// ============================================

console.log('\nUnlearn Recipes:');

testAsync('unlearnRecipe removes known recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(116);

  // Learn first
  await recipeDiscoveryService.learnRecipe(116, 'recipe_minor_healing_potion', 'found', {});
  assert(recipeDiscoveryService.knowsRecipe(116, 'recipe_minor_healing_potion') === true, 'should know recipe');

  // Unlearn
  const result = await recipeDiscoveryService.unlearnRecipe(116, 'recipe_minor_healing_potion');

  assert(result.success === true, 'should succeed');
  assert(recipeDiscoveryService.knowsRecipe(116, 'recipe_minor_healing_potion') === false, 'should not know recipe after unlearning');

  recipeDiscoveryService.clearCharacterRecipeCache(116);
});

testAsync('unlearnRecipe fails for unknown recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache(117);

  const result = await recipeDiscoveryService.unlearnRecipe(117, 'recipe_minor_healing_potion');

  assert(result.success === false, 'should fail');
  assert(result.error === 'NOT_KNOWN', 'should return NOT_KNOWN error');

  recipeDiscoveryService.clearCharacterRecipeCache(117);
});

// ============================================
// Validation Tests
// ============================================

console.log('\nValidation:');

test('DISCOVERY_SOURCES has all required sources', () => {
  const sources = recipeDiscoveryService.DISCOVERY_SOURCES;

  assert(sources.FOUND === 'found', 'should have FOUND');
  assert(sources.PURCHASED === 'purchased', 'should have PURCHASED');
  assert(sources.QUEST_REWARD === 'quest_reward', 'should have QUEST_REWARD');
  assert(sources.TRAINER === 'trainer', 'should have TRAINER');
  assert(sources.CRAFTED === 'crafted', 'should have CRAFTED');
  assert(sources.GIFT === 'gift', 'should have GIFT');
  assert(sources.EVENT === 'event', 'should have EVENT');
  assert(sources.STARTING === 'starting', 'should have STARTING');
});

test('getRecipe returns null for non-existent recipe', () => {
  const recipe = recipeDiscoveryService.getRecipe('recipe_does_not_exist');
  assert(recipe === null, 'should return null for non-existent recipe');
});

test('getRecipe returns recipe data for valid recipe', () => {
  const recipe = recipeDiscoveryService.getRecipe('recipe_minor_healing_potion');

  assert(recipe !== null, 'should return recipe');
  assert(recipe.id === 'recipe_minor_healing_potion', 'should have correct id');
  assert(recipe.name === 'Recipe: Minor Healing Potion', 'should have correct name');
  assert(recipe.skillRequired === 'alchemy', 'should have correct skill');
});

// ============================================
// Server Integration Test
// ============================================

console.log('\nServer Integration:');

test('server index includes recipes routes', () => {
  // Read the server index to verify recipes route is registered
  const fs = require('fs');
  const path = require('path');
  const indexPath = path.join(__dirname, '../server/index.js');
  const indexContent = fs.readFileSync(indexPath, 'utf8');

  assert(indexContent.includes("require('./routes/recipes')"), 'should require recipes routes');
  assert(indexContent.includes("app.use('/api/recipes'"), 'should register /api/recipes route');
});

// ============================================
// Run async tests and report
// ============================================

async function runTests() {
  // Wait for all async tests to complete
  await new Promise(resolve => setTimeout(resolve, 100));

  console.log('\n========================================');
  console.log(`Tests completed: ${passed} passed, ${failed} failed`);
  console.log('========================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

// Run the tests
runTests();
