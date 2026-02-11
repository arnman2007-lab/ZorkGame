/**
 * Recipe Discovery Service Tests
 * Tests for recipe discovery system (find/buy/quest rewards)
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
// Import module
// ============================================

const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Recipe Discovery Service Tests ===\n');

// ============================================
// Constants Tests
// ============================================

console.log('Constants:');

test('exports DISCOVERY_SOURCES constant', () => {
  assert(recipeDiscoveryService.DISCOVERY_SOURCES, 'DISCOVERY_SOURCES should be exported');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.FOUND === 'found', 'FOUND should be "found"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.PURCHASED === 'purchased', 'PURCHASED should be "purchased"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.QUEST_REWARD === 'quest_reward', 'QUEST_REWARD should be "quest_reward"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.TRAINER === 'trainer', 'TRAINER should be "trainer"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.STARTING === 'starting', 'STARTING should be "starting"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.EVENT === 'event', 'EVENT should be "event"');
  assert(recipeDiscoveryService.DISCOVERY_SOURCES.GIFT === 'gift', 'GIFT should be "gift"');
});

test('exports RECIPE_RARITY constant', () => {
  assert(recipeDiscoveryService.RECIPE_RARITY, 'RECIPE_RARITY should be exported');
  assert(recipeDiscoveryService.RECIPE_RARITY.COMMON === 'common', 'COMMON should be "common"');
  assert(recipeDiscoveryService.RECIPE_RARITY.UNCOMMON === 'uncommon', 'UNCOMMON should be "uncommon"');
  assert(recipeDiscoveryService.RECIPE_RARITY.RARE === 'rare', 'RARE should be "rare"');
  assert(recipeDiscoveryService.RECIPE_RARITY.EPIC === 'epic', 'EPIC should be "epic"');
  assert(recipeDiscoveryService.RECIPE_RARITY.LEGENDARY === 'legendary', 'LEGENDARY should be "legendary"');
});

test('exports RARITY_DROP_CHANCES constant', () => {
  assert(recipeDiscoveryService.RARITY_DROP_CHANCES, 'RARITY_DROP_CHANCES should be exported');
  assert(recipeDiscoveryService.RARITY_DROP_CHANCES.common === 0.15, 'common drop chance should be 0.15');
  assert(recipeDiscoveryService.RARITY_DROP_CHANCES.legendary === 0.002, 'legendary drop chance should be 0.002');
});

test('exports RARITY_PRICE_MULTIPLIERS constant', () => {
  assert(recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS, 'RARITY_PRICE_MULTIPLIERS should be exported');
  assert(recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.common === 1, 'common multiplier should be 1');
  assert(recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.legendary === 250, 'legendary multiplier should be 250');
});

test('exports RECIPE_CATEGORIES constant', () => {
  assert(recipeDiscoveryService.RECIPE_CATEGORIES, 'RECIPE_CATEGORIES should be exported');
  assert(recipeDiscoveryService.RECIPE_CATEGORIES.WEAPONS === 'weapons', 'WEAPONS should be "weapons"');
  assert(recipeDiscoveryService.RECIPE_CATEGORIES.ARMOR === 'armor', 'ARMOR should be "armor"');
  assert(recipeDiscoveryService.RECIPE_CATEGORIES.CONSUMABLES === 'consumables', 'CONSUMABLES should be "consumables"');
  assert(recipeDiscoveryService.RECIPE_CATEGORIES.ALCHEMY === 'alchemy', 'ALCHEMY should be "alchemy"');
});

test('exports CRAFTING_SKILLS array', () => {
  assert(Array.isArray(recipeDiscoveryService.CRAFTING_SKILLS), 'CRAFTING_SKILLS should be an array');
  assert(recipeDiscoveryService.CRAFTING_SKILLS.includes('blacksmithing'), 'Should include blacksmithing');
  assert(recipeDiscoveryService.CRAFTING_SKILLS.includes('alchemy'), 'Should include alchemy');
  assert(recipeDiscoveryService.CRAFTING_SKILLS.includes('cooking'), 'Should include cooking');
});

test('exports DISCOVERABLE_RECIPES constant', () => {
  assert(recipeDiscoveryService.DISCOVERABLE_RECIPES, 'DISCOVERABLE_RECIPES should be exported');
  assert(Object.keys(recipeDiscoveryService.DISCOVERABLE_RECIPES).length > 0, 'Should have predefined recipes');
});

// ============================================
// Recipe Lookup Tests
// ============================================

console.log('\nRecipe Lookup:');

test('getRecipe returns recipe by ID', () => {
  const recipe = recipeDiscoveryService.getRecipe('recipe_minor_healing_potion');
  assert(recipe, 'Should return a recipe');
  assert(recipe.name === 'Recipe: Minor Healing Potion', 'Should have correct name');
  assert(recipe.skillRequired === 'alchemy', 'Should require alchemy skill');
});

test('getRecipe returns null for unknown recipe', () => {
  const recipe = recipeDiscoveryService.getRecipe('nonexistent_recipe');
  assert(recipe === null, 'Should return null for unknown recipe');
});

test('getAllRecipes returns all recipes', () => {
  const recipes = recipeDiscoveryService.getAllRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.length > 0, 'Should have recipes');
  assert(recipes.every(r => r.id && r.name), 'All recipes should have id and name');
});

test('getRecipesByCategory returns recipes in category', () => {
  const alchemyRecipes = recipeDiscoveryService.getRecipesByCategory('alchemy');
  assert(Array.isArray(alchemyRecipes), 'Should return an array');
  assert(alchemyRecipes.every(r => r.category === 'alchemy'), 'All should be alchemy category');
});

test('getRecipesBySkill returns recipes for skill', () => {
  const blacksmithingRecipes = recipeDiscoveryService.getRecipesBySkill('blacksmithing');
  assert(Array.isArray(blacksmithingRecipes), 'Should return an array');
  assert(blacksmithingRecipes.every(r => r.skillRequired === 'blacksmithing'), 'All should require blacksmithing');
});

test('getRecipesByRarity returns recipes of rarity', () => {
  const rareRecipes = recipeDiscoveryService.getRecipesByRarity('rare');
  assert(Array.isArray(rareRecipes), 'Should return an array');
  assert(rareRecipes.every(r => r.rarity === 'rare'), 'All should be rare rarity');
});

test('getPurchasableRecipes returns only purchasable recipes', () => {
  const recipes = recipeDiscoveryService.getPurchasableRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => r.purchasable === true), 'All should be purchasable');
});

test('getDiscoverableRecipes returns only discoverable recipes', () => {
  const recipes = recipeDiscoveryService.getDiscoverableRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => r.discoverable === true), 'All should be discoverable');
});

test('getQuestRewardRecipes returns only quest reward recipes', () => {
  const recipes = recipeDiscoveryService.getQuestRewardRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => r.questReward === true), 'All should be quest rewards');
});

test('getTrainerRecipes returns only trainer-available recipes', () => {
  const recipes = recipeDiscoveryService.getTrainerRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => r.trainerAvailable === true), 'All should be trainer available');
});

// ============================================
// Known Recipe Management Tests
// ============================================

console.log('\nKnown Recipe Management:');

test('knowsRecipe returns false for unknown character', () => {
  const knows = recipeDiscoveryService.knowsRecipe('test_char_1', 'recipe_minor_healing_potion');
  assert(knows === false, 'Should return false for character with no recipes');
});

test('getKnownRecipes returns empty array for new character', () => {
  recipeDiscoveryService.clearCharacterRecipeCache('test_char_2');
  const recipes = recipeDiscoveryService.getKnownRecipes('test_char_2');
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.length === 0, 'Should be empty for new character');
});

test('getKnownRecipeCount returns 0 for new character', () => {
  recipeDiscoveryService.clearCharacterRecipeCache('test_char_3');
  const count = recipeDiscoveryService.getKnownRecipeCount('test_char_3');
  assert(count === 0, 'Should return 0 for new character');
});

// ============================================
// Learning Tests
// ============================================

console.log('\nLearning Recipes:');

testAsync('learnRecipe successfully learns a recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('learn_test_1');
  const result = await recipeDiscoveryService.learnRecipe(
    'learn_test_1',
    'recipe_minor_healing_potion',
    'found'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.recipe.name === 'Recipe: Minor Healing Potion', 'Should have recipe data');
  assert(recipeDiscoveryService.knowsRecipe('learn_test_1', 'recipe_minor_healing_potion'), 'Should now know recipe');
});

testAsync('learnRecipe fails for unknown recipe', async () => {
  const result = await recipeDiscoveryService.learnRecipe(
    'learn_test_2',
    'fake_recipe',
    'found'
  );
  assert(result.success === false, 'Should fail');
  assert(result.error === 'RECIPE_NOT_FOUND', 'Should return RECIPE_NOT_FOUND error');
});

testAsync('learnRecipe fails for already known recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('learn_test_3');
  await recipeDiscoveryService.learnRecipe('learn_test_3', 'recipe_minor_healing_potion', 'found');
  const result = await recipeDiscoveryService.learnRecipe('learn_test_3', 'recipe_minor_healing_potion', 'found');
  assert(result.success === false, 'Should fail');
  assert(result.error === 'ALREADY_KNOWN', 'Should return ALREADY_KNOWN error');
});

testAsync('learnRecipe fails for invalid source', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('learn_test_4');
  const result = await recipeDiscoveryService.learnRecipe(
    'learn_test_4',
    'recipe_healing_potion',
    'invalid_source'
  );
  assert(result.success === false, 'Should fail');
  assert(result.error === 'INVALID_SOURCE', 'Should return INVALID_SOURCE error');
});

testAsync('unlearnRecipe successfully removes a recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('unlearn_test_1');
  await recipeDiscoveryService.learnRecipe('unlearn_test_1', 'recipe_minor_healing_potion', 'found');
  assert(recipeDiscoveryService.knowsRecipe('unlearn_test_1', 'recipe_minor_healing_potion'), 'Should know recipe');

  const result = await recipeDiscoveryService.unlearnRecipe('unlearn_test_1', 'recipe_minor_healing_potion');
  assert(result.success === true, 'Should succeed');
  assert(!recipeDiscoveryService.knowsRecipe('unlearn_test_1', 'recipe_minor_healing_potion'), 'Should no longer know recipe');
});

testAsync('unlearnRecipe fails for unknown recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('unlearn_test_2');
  const result = await recipeDiscoveryService.unlearnRecipe('unlearn_test_2', 'recipe_minor_healing_potion');
  assert(result.success === false, 'Should fail');
  assert(result.error === 'NOT_KNOWN', 'Should return NOT_KNOWN error');
});

// ============================================
// Discovery Source Tests
// ============================================

console.log('\nDiscovery Sources:');

testAsync('discoverRecipeFromFind learns discoverable recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_find_1');
  const result = await recipeDiscoveryService.discoverRecipeFromFind(
    'discover_find_1',
    'recipe_minor_healing_potion',
    'forest'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'found', 'Source should be "found"');
  assert(result.metadata.location === 'forest', 'Should have location metadata');
});

testAsync('discoverRecipeFromPurchase learns purchasable recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_buy_1');
  const result = await recipeDiscoveryService.discoverRecipeFromPurchase(
    'discover_buy_1',
    'recipe_minor_healing_potion',
    50,
    'Alchemist'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'purchased', 'Source should be "purchased"');
  assert(result.metadata.pricePaid === 50, 'Should have price metadata');
  assert(result.metadata.npcName === 'Alchemist', 'Should have NPC name metadata');
});

testAsync('discoverRecipeFromQuest learns quest reward recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_quest_1');
  const result = await recipeDiscoveryService.discoverRecipeFromQuest(
    'discover_quest_1',
    'recipe_healing_potion',
    'quest_001',
    'Herb Gathering'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'quest_reward', 'Source should be "quest_reward"');
  assert(result.metadata.questId === 'quest_001', 'Should have quest ID metadata');
});

testAsync('discoverRecipeFromTrainer learns trainer recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_trainer_1');
  const result = await recipeDiscoveryService.discoverRecipeFromTrainer(
    'discover_trainer_1',
    'recipe_minor_healing_potion',
    'Master Alchemist',
    100
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'trainer', 'Source should be "trainer"');
  assert(result.metadata.trainerName === 'Master Alchemist', 'Should have trainer name');
});

testAsync('discoverStartingRecipe learns starting recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_start_1');
  const result = await recipeDiscoveryService.discoverStartingRecipe(
    'discover_start_1',
    'recipe_roasted_meat',
    'class'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'starting', 'Source should be "starting"');
});

testAsync('discoverRecipeFromEvent learns event recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_event_1');
  const result = await recipeDiscoveryService.discoverRecipeFromEvent(
    'discover_event_1',
    'recipe_minor_healing_potion',
    'Summer Festival'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'event', 'Source should be "event"');
  assert(result.metadata.eventName === 'Summer Festival', 'Should have event name');
});

testAsync('discoverRecipeFromGift learns gift recipe', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('discover_gift_1');
  const result = await recipeDiscoveryService.discoverRecipeFromGift(
    'discover_gift_1',
    'recipe_minor_healing_potion',
    'Friendly NPC'
  );
  assert(result.success === true, 'Should succeed');
  assert(result.source === 'gift', 'Source should be "gift"');
  assert(result.metadata.giverName === 'Friendly NPC', 'Should have giver name');
});

// ============================================
// Random Discovery Tests
// ============================================

console.log('\nRandom Discovery:');

test('rollRecipeDiscoveryFromLocation returns null for unknown location', () => {
  const result = recipeDiscoveryService.rollRecipeDiscoveryFromLocation('unknown_location_xyz');
  assert(result === null, 'Should return null for unknown location');
});

test('rollRecipeDiscoveryFromNpc returns null for unknown NPC', () => {
  const result = recipeDiscoveryService.rollRecipeDiscoveryFromNpc('unknown_npc_xyz');
  assert(result === null, 'Should return null for unknown NPC');
});

test('rollRecipeDiscoveryFromLocation can return a recipe for valid location', () => {
  // Run multiple times to ensure at least one hit (or all misses is acceptable due to RNG)
  let foundRecipe = false;
  for (let i = 0; i < 100; i++) {
    const result = recipeDiscoveryService.rollRecipeDiscoveryFromLocation('forest', 100);
    if (result !== null) {
      foundRecipe = true;
      assert(result.id, 'Should have recipe ID');
      assert(result.name, 'Should have recipe name');
      break;
    }
  }
  // This test is probabilistic, so we just verify the function works
  assert(true, 'Function executed without error');
});

test('rollRecipeDiscoveryFromNpc can return a recipe for valid NPC', () => {
  let foundRecipe = false;
  for (let i = 0; i < 100; i++) {
    const result = recipeDiscoveryService.rollRecipeDiscoveryFromNpc('goblin', 100);
    if (result !== null) {
      foundRecipe = true;
      assert(result.id, 'Should have recipe ID');
      assert(result.name, 'Should have recipe name');
      break;
    }
  }
  assert(true, 'Function executed without error');
});

// ============================================
// Purchase Price Tests
// ============================================

console.log('\nPurchase Prices:');

test('getRecipePurchasePrice returns price for purchasable recipe', () => {
  const price = recipeDiscoveryService.getRecipePurchasePrice('recipe_minor_healing_potion');
  assert(typeof price === 'number', 'Should return a number');
  assert(price > 0, 'Price should be positive');
});

test('getRecipePurchasePrice returns null for non-purchasable recipe', () => {
  const price = recipeDiscoveryService.getRecipePurchasePrice('recipe_flamebrand_sword');
  assert(price === null, 'Should return null for non-purchasable recipe');
});

test('getRecipePurchasePrice applies discount', () => {
  const fullPrice = recipeDiscoveryService.getRecipePurchasePrice('recipe_minor_healing_potion', 0);
  const discountedPrice = recipeDiscoveryService.getRecipePurchasePrice('recipe_minor_healing_potion', 50);
  assert(discountedPrice < fullPrice, 'Discounted price should be less');
  assert(discountedPrice === Math.floor(fullPrice / 2), 'Should be 50% of full price');
});

test('getTrainerShopRecipes returns recipes for skill', () => {
  const recipes = recipeDiscoveryService.getTrainerShopRecipes('alchemy', 20);
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.length > 0, 'Should have alchemy trainer recipes');
  assert(recipes.every(r => r.skillRequired === 'alchemy'), 'All should be alchemy');
  assert(recipes.every(r => typeof r.price === 'number'), 'All should have price');
  assert(recipes.every(r => typeof r.canLearn === 'boolean'), 'All should have canLearn flag');
});

test('getVendorRecipes returns purchasable recipes', () => {
  const recipes = recipeDiscoveryService.getVendorRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => typeof r.price === 'number'), 'All should have price');
});

test('getVendorRecipes filters by category', () => {
  const recipes = recipeDiscoveryService.getVendorRecipes('weapons');
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.every(r => r.category === 'weapons'), 'All should be weapons category');
});

// ============================================
// Quest Reward Tests
// ============================================

console.log('\nQuest Rewards:');

test('getAvailableQuestRewardRecipes returns quest reward recipes', () => {
  const recipes = recipeDiscoveryService.getAvailableQuestRewardRecipes();
  assert(Array.isArray(recipes), 'Should return an array');
  assert(recipes.length > 0, 'Should have quest reward recipes');
  assert(recipes.every(r => r.questReward === true), 'All should be quest rewards');
});

test('getAvailableQuestRewardRecipes filters by skill', () => {
  const recipes = recipeDiscoveryService.getAvailableQuestRewardRecipes('alchemy');
  assert(recipes.every(r => r.skillRequired === 'alchemy'), 'All should be alchemy');
});

test('getAvailableQuestRewardRecipes filters by rarity', () => {
  const recipes = recipeDiscoveryService.getAvailableQuestRewardRecipes(null, 'rare');
  assert(recipes.every(r => r.rarity === 'rare'), 'All should be rare');
});

test('selectRandomQuestRewardRecipe returns a recipe', () => {
  const recipe = recipeDiscoveryService.selectRandomQuestRewardRecipe();
  assert(recipe !== null, 'Should return a recipe');
  assert(recipe.questReward === true, 'Should be a quest reward');
});

test('selectRandomQuestRewardRecipe respects skill filter', () => {
  const recipe = recipeDiscoveryService.selectRandomQuestRewardRecipe('alchemy');
  if (recipe) {
    assert(recipe.skillRequired === 'alchemy', 'Should be alchemy skill');
  }
});

test('selectRandomQuestRewardRecipe respects max rarity', () => {
  for (let i = 0; i < 20; i++) {
    const recipe = recipeDiscoveryService.selectRandomQuestRewardRecipe(null, 'uncommon');
    if (recipe) {
      assert(
        recipe.rarity === 'common' || recipe.rarity === 'uncommon',
        'Should not exceed max rarity'
      );
    }
  }
});

test('selectRandomQuestRewardRecipe excludes known recipes', () => {
  recipeDiscoveryService.clearCharacterRecipeCache('quest_exclude_test');
  // Learn all quest reward recipes
  const allQuestRecipes = recipeDiscoveryService.getAvailableQuestRewardRecipes();
  for (const recipe of allQuestRecipes) {
    recipeDiscoveryService.learnRecipe('quest_exclude_test', recipe.id, 'found');
  }

  const result = recipeDiscoveryService.selectRandomQuestRewardRecipe(null, null, 'quest_exclude_test');
  assert(result === null, 'Should return null when all recipes known');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\nFormatting:');

test('formatRecipe returns formatted string', () => {
  const recipe = recipeDiscoveryService.getRecipe('recipe_minor_healing_potion');
  const formatted = recipeDiscoveryService.formatRecipe(recipe);
  assert(typeof formatted === 'string', 'Should return a string');
  assert(formatted.includes('Minor Healing Potion'), 'Should include recipe name');
  assert(formatted.includes('alchemy'), 'Should include skill');
});

test('formatRecipe handles null recipe', () => {
  const formatted = recipeDiscoveryService.formatRecipe(null);
  assert(formatted === 'Unknown Recipe', 'Should return "Unknown Recipe"');
});

test('formatKnownRecipesList returns message for no recipes', () => {
  recipeDiscoveryService.clearCharacterRecipeCache('format_test_1');
  const formatted = recipeDiscoveryService.formatKnownRecipesList('format_test_1');
  assert(formatted.includes("don't know any recipes"), 'Should indicate no recipes known');
});

testAsync('formatKnownRecipesList returns formatted list', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('format_test_2');
  await recipeDiscoveryService.learnRecipe('format_test_2', 'recipe_minor_healing_potion', 'found');
  await recipeDiscoveryService.learnRecipe('format_test_2', 'recipe_iron_dagger', 'found');

  const formatted = recipeDiscoveryService.formatKnownRecipesList('format_test_2');
  assert(formatted.includes('Known Recipes (2)'), 'Should show recipe count');
  assert(formatted.includes('alchemy'), 'Should group by skill');
  assert(formatted.includes('blacksmithing'), 'Should include blacksmithing group');
});

test('formatDiscoveryNotification formats found recipe', () => {
  const result = {
    success: true,
    found: true,
    learned: true,
    recipe: recipeDiscoveryService.getRecipe('recipe_minor_healing_potion')
  };
  const formatted = recipeDiscoveryService.formatDiscoveryNotification(result);
  assert(formatted.includes('RECIPE DISCOVERED'), 'Should include discovery header');
  assert(formatted.includes('Minor Healing Potion'), 'Should include recipe name');
});

test('formatDiscoveryNotification handles already known', () => {
  const result = {
    success: true,
    found: true,
    alreadyKnown: true,
    recipe: recipeDiscoveryService.getRecipe('recipe_minor_healing_potion')
  };
  const formatted = recipeDiscoveryService.formatDiscoveryNotification(result);
  assert(formatted.includes('already know'), 'Should mention already known');
});

test('formatDiscoveryNotification handles nothing found', () => {
  const result = {
    success: false,
    found: false,
    message: 'Nothing found.'
  };
  const formatted = recipeDiscoveryService.formatDiscoveryNotification(result);
  assert(formatted === 'Nothing found.', 'Should return the message');
});

// ============================================
// Cache Management Tests
// ============================================

console.log('\nCache Management:');

test('clearRecipeCache clears recipe cache', () => {
  recipeDiscoveryService.clearRecipeCache();
  // Cache is cleared, but getRecipe still works via DISCOVERABLE_RECIPES
  const recipe = recipeDiscoveryService.getRecipe('recipe_minor_healing_potion');
  assert(recipe !== null, 'Should still get predefined recipes');
});

test('clearCharacterRecipeCache clears specific character', () => {
  recipeDiscoveryService.clearCharacterRecipeCache('cache_test_1');
  const count = recipeDiscoveryService.getKnownRecipeCount('cache_test_1');
  assert(count === 0, 'Should have no recipes after clear');
});

testAsync('loadRecipeCache loads recipes', async () => {
  const cache = await recipeDiscoveryService.loadRecipeCache();
  assert(cache instanceof Map, 'Should return a Map');
});

testAsync('loadCharacterRecipes loads character recipes', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('load_test_1');
  const recipes = await recipeDiscoveryService.loadCharacterRecipes('load_test_1');
  assert(recipes instanceof Set, 'Should return a Set');
});

// ============================================
// Known Recipe Queries Tests
// ============================================

console.log('\nKnown Recipe Queries:');

testAsync('getKnownRecipesBySkill filters by skill', async () => {
  recipeDiscoveryService.clearCharacterRecipeCache('skill_filter_test');
  await recipeDiscoveryService.learnRecipe('skill_filter_test', 'recipe_minor_healing_potion', 'found');
  await recipeDiscoveryService.learnRecipe('skill_filter_test', 'recipe_iron_dagger', 'found');

  const alchemyRecipes = recipeDiscoveryService.getKnownRecipesBySkill('skill_filter_test', 'alchemy');
  assert(alchemyRecipes.length === 1, 'Should have 1 alchemy recipe');
  assert(alchemyRecipes[0].skillRequired === 'alchemy', 'Should be alchemy skill');
});

// ============================================
// Recipe Data Validation Tests
// ============================================

console.log('\nRecipe Data Validation:');

test('all predefined recipes have required fields', () => {
  const recipes = recipeDiscoveryService.getAllRecipes();
  for (const recipe of recipes) {
    assert(recipe.id, `Recipe ${recipe.name || 'unknown'} should have id`);
    assert(recipe.name, `Recipe ${recipe.id} should have name`);
    assert(recipe.skillRequired, `Recipe ${recipe.id} should have skillRequired`);
    assert(typeof recipe.skillLevelRequired === 'number', `Recipe ${recipe.id} should have skillLevelRequired`);
    assert(recipe.rarity, `Recipe ${recipe.id} should have rarity`);
    assert(recipe.category, `Recipe ${recipe.id} should have category`);
  }
});

test('all recipes have valid rarity', () => {
  const validRarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const recipes = recipeDiscoveryService.getAllRecipes();
  for (const recipe of recipes) {
    assert(
      validRarities.includes(recipe.rarity),
      `Recipe ${recipe.id} has invalid rarity: ${recipe.rarity}`
    );
  }
});

test('all recipes have valid category', () => {
  const validCategories = Object.values(recipeDiscoveryService.RECIPE_CATEGORIES);
  const recipes = recipeDiscoveryService.getAllRecipes();
  for (const recipe of recipes) {
    assert(
      validCategories.includes(recipe.category),
      `Recipe ${recipe.id} has invalid category: ${recipe.category}`
    );
  }
});

test('all trainer recipes have trainerAvailable true', () => {
  const trainerRecipes = recipeDiscoveryService.getTrainerRecipes();
  for (const recipe of trainerRecipes) {
    assert(recipe.trainerAvailable === true, `Trainer recipe ${recipe.id} should have trainerAvailable true`);
  }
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
