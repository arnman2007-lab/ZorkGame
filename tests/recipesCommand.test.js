/**
 * Tests for Recipes Command
 */

const recipesCommand = require('../server/commands/recipesCommand');
const recipeDiscoveryService = require('../server/services/recipeDiscoveryService');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
  asyncTests.push(promise);
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Recipes Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isRecipesCommand function', () => {
  assert(typeof recipesCommand.isRecipesCommand === 'function');
});

test('module exports parseRecipesCommand function', () => {
  assert(typeof recipesCommand.parseRecipesCommand === 'function');
});

test('module exports executeRecipes function', () => {
  assert(typeof recipesCommand.executeRecipes === 'function');
});

test('module exports executeRecipesCommand function', () => {
  assert(typeof recipesCommand.executeRecipesCommand === 'function');
});

test('module exports executeAllRecipes function', () => {
  assert(typeof recipesCommand.executeAllRecipes === 'function');
});

test('module exports executeSkillRecipes function', () => {
  assert(typeof recipesCommand.executeSkillRecipes === 'function');
});

test('module exports executeCategoryRecipes function', () => {
  assert(typeof recipesCommand.executeCategoryRecipes === 'function');
});

test('module exports executeRecipeDetail function', () => {
  assert(typeof recipesCommand.executeRecipeDetail === 'function');
});

test('module exports executeRecipeSearch function', () => {
  assert(typeof recipesCommand.executeRecipeSearch === 'function');
});

test('module exports formatRecipesResult function', () => {
  assert(typeof recipesCommand.formatRecipesResult === 'function');
});

test('module exports formatRecipeLine function', () => {
  assert(typeof recipesCommand.formatRecipeLine === 'function');
});

test('module exports findRecipeByName function', () => {
  assert(typeof recipesCommand.findRecipeByName === 'function');
});

test('module exports getRecipesAliases function', () => {
  assert(typeof recipesCommand.getRecipesAliases === 'function');
});

test('module exports getRecipesPrefixes function', () => {
  assert(typeof recipesCommand.getRecipesPrefixes === 'function');
});

test('module exports getSkillAliases function', () => {
  assert(typeof recipesCommand.getSkillAliases === 'function');
});

test('module exports getCategoryAliases function', () => {
  assert(typeof recipesCommand.getCategoryAliases === 'function');
});

test('module exports addRecipesAlias function', () => {
  assert(typeof recipesCommand.addRecipesAlias === 'function');
});

test('module exports addRecipesPrefix function', () => {
  assert(typeof recipesCommand.addRecipesPrefix === 'function');
});

test('module exports RECIPES_ALIASES array', () => {
  assert(Array.isArray(recipesCommand.RECIPES_ALIASES));
  assert(recipesCommand.RECIPES_ALIASES.length > 0);
});

test('module exports RECIPES_PREFIXES array', () => {
  assert(Array.isArray(recipesCommand.RECIPES_PREFIXES));
  assert(recipesCommand.RECIPES_PREFIXES.length > 0);
});

test('module exports SUBCOMMAND_TYPES object', () => {
  assert(typeof recipesCommand.SUBCOMMAND_TYPES === 'object');
  assert(recipesCommand.SUBCOMMAND_TYPES.ALL === 'all');
  assert(recipesCommand.SUBCOMMAND_TYPES.SKILL === 'skill');
  assert(recipesCommand.SUBCOMMAND_TYPES.CATEGORY === 'category');
  assert(recipesCommand.SUBCOMMAND_TYPES.DETAIL === 'detail');
  assert(recipesCommand.SUBCOMMAND_TYPES.SEARCH === 'search');
});

test('module exports SKILL_ALIASES object', () => {
  assert(typeof recipesCommand.SKILL_ALIASES === 'object');
});

test('module exports CATEGORY_ALIASES object', () => {
  assert(typeof recipesCommand.CATEGORY_ALIASES === 'object');
});

test('module exports RARITY_SYMBOLS object', () => {
  assert(typeof recipesCommand.RARITY_SYMBOLS === 'object');
});

test('module exports RARITY_DISPLAY_NAMES object', () => {
  assert(typeof recipesCommand.RARITY_DISPLAY_NAMES === 'object');
});

// ==========================================
// isRecipesCommand Tests
// ==========================================

console.log('\n--- isRecipesCommand Tests ---');

test('recognizes "recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('recipes') === true);
});

test('recognizes "recipe" command', () => {
  assert(recipesCommand.isRecipesCommand('recipe') === true);
});

test('recognizes "recipebook" command', () => {
  assert(recipesCommand.isRecipesCommand('recipebook') === true);
});

test('recognizes "recipe book" command', () => {
  assert(recipesCommand.isRecipesCommand('recipe book') === true);
});

test('recognizes "known recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('known recipes') === true);
});

test('recognizes "my recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('my recipes') === true);
});

test('recognizes "crafting recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('crafting recipes') === true);
});

test('recognizes "view recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('view recipes') === true);
});

test('recognizes "check recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('check recipes') === true);
});

test('recognizes "list recipes" command', () => {
  assert(recipesCommand.isRecipesCommand('list recipes') === true);
});

test('recognizes recipes with prefix (skill)', () => {
  assert(recipesCommand.isRecipesCommand('recipes alchemy') === true);
  assert(recipesCommand.isRecipesCommand('recipes blacksmithing') === true);
});

test('recognizes recipes with prefix (category)', () => {
  assert(recipesCommand.isRecipesCommand('recipes weapons') === true);
  assert(recipesCommand.isRecipesCommand('recipes consumables') === true);
});

test('is case insensitive', () => {
  assert(recipesCommand.isRecipesCommand('RECIPES') === true);
  assert(recipesCommand.isRecipesCommand('Recipes') === true);
  assert(recipesCommand.isRecipesCommand('RECIPE BOOK') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(recipesCommand.isRecipesCommand('  recipes  ') === true);
  assert(recipesCommand.isRecipesCommand(' recipe ') === true);
});

test('rejects null input', () => {
  assert(recipesCommand.isRecipesCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(recipesCommand.isRecipesCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(recipesCommand.isRecipesCommand('') === false);
});

test('rejects non-string input', () => {
  assert(recipesCommand.isRecipesCommand(123) === false);
  assert(recipesCommand.isRecipesCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(recipesCommand.isRecipesCommand('look') === false);
  assert(recipesCommand.isRecipesCommand('inventory') === false);
  assert(recipesCommand.isRecipesCommand('attack') === false);
  assert(recipesCommand.isRecipesCommand('skills') === false);
});

// ==========================================
// parseRecipesCommand Tests
// ==========================================

console.log('\n--- parseRecipesCommand Tests ---');

test('parses "recipes" correctly (show all)', () => {
  const result = recipesCommand.parseRecipesCommand('recipes');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'all');
  assert(result.originalInput === 'recipes');
});

test('parses "recipe" correctly (show all)', () => {
  const result = recipesCommand.parseRecipesCommand('recipe');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'all');
});

test('parses "recipebook" correctly (show all)', () => {
  const result = recipesCommand.parseRecipesCommand('recipebook');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'all');
});

test('parses "recipes all" correctly', () => {
  const result = recipesCommand.parseRecipesCommand('recipes all');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'all');
});

test('parses "recipes list" correctly', () => {
  const result = recipesCommand.parseRecipesCommand('recipes list');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'all');
});

test('parses skill filter "recipes alchemy"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes alchemy');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'alchemy');
});

test('parses skill filter "recipes blacksmithing"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes blacksmithing');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'blacksmithing');
});

test('parses skill filter "recipes cooking"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes cooking');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'cooking');
});

test('parses skill alias "recipes potions"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes potions');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'alchemy');
});

test('parses skill alias "recipes smithing"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes smithing');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'blacksmithing');
});

test('parses skill alias "recipes leather"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes leather');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'leatherworking');
});

test('parses category filter "recipes weapons"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes weapons');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'weapons');
});

test('parses category filter "recipes armor"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes armor');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'armor');
});

test('parses category filter "recipes consumables"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes consumables');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'consumables');
});

test('parses category alias "recipes armour"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes armour');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'armor');
});

test('parses search prefix "recipes search potion"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes search potion');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'search');
  assert(result.searchTerm === 'potion');
});

test('parses search prefix "recipes find sword"', () => {
  const result = recipesCommand.parseRecipesCommand('recipes find sword');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'search');
  assert(result.searchTerm === 'sword');
});

test('parses unknown argument as search', () => {
  const result = recipesCommand.parseRecipesCommand('recipes unknownterm');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'search');
  assert(result.searchTerm === 'unknownterm');
  assert(result.unknownRecipe === true);
});

test('parses case insensitive input', () => {
  const result = recipesCommand.parseRecipesCommand('RECIPES ALCHEMY');
  assert(result.isRecipes === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'alchemy');
});

test('returns error for null input', () => {
  const result = recipesCommand.parseRecipesCommand(null);
  assert(result.isRecipes === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = recipesCommand.parseRecipesCommand(undefined);
  assert(result.isRecipes === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = recipesCommand.parseRecipesCommand('');
  assert(result.isRecipes === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = recipesCommand.parseRecipesCommand('   ');
  assert(result.isRecipes === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = recipesCommand.parseRecipesCommand('look');
  assert(result.isRecipes === false);
  assert(result.originalInput === 'look');
});

// ==========================================
// findRecipeByName Tests
// ==========================================

console.log('\n--- findRecipeByName Tests ---');

test('finds recipe by exact name', () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const recipe = recipesCommand.findRecipeByName(allRecipes[0].name);
    assert(recipe !== null);
    assert(recipe.name === allRecipes[0].name);
  }
});

test('finds recipe by id', () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const recipe = recipesCommand.findRecipeByName(allRecipes[0].id);
    assert(recipe !== null);
    assert(recipe.id === allRecipes[0].id);
  }
});

test('returns null for non-existent recipe', () => {
  const recipe = recipesCommand.findRecipeByName('nonexistentrecipe12345');
  assert(recipe === null);
});

test('returns null for null input', () => {
  const recipe = recipesCommand.findRecipeByName(null);
  assert(recipe === null);
});

test('returns null for undefined input', () => {
  const recipe = recipesCommand.findRecipeByName(undefined);
  assert(recipe === null);
});

test('returns null for non-string input', () => {
  const recipe = recipesCommand.findRecipeByName(123);
  assert(recipe === null);
});

// ==========================================
// executeRecipes Tests
// ==========================================

console.log('\n--- executeRecipes Tests ---');

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await recipesCommand.executeRecipes(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await recipesCommand.executeRecipes(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await recipesCommand.executeRecipes(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await recipesCommand.executeRecipes('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeAllRecipes returns empty recipes for character with no recipes', async () => {
  const result = await recipesCommand.executeAllRecipes(9999);
  assert(result.success === true);
  assert(result.subcommand === 'all');
  assert(result.totalRecipes === 0);
  assert(Array.isArray(result.recipes));
  assert(typeof result.recipesBySkill === 'object');
});

asyncTest('executeSkillRecipes returns error for missing skill', async () => {
  const result = await recipesCommand.executeSkillRecipes(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeSkillRecipes returns empty for skill with no recipes', async () => {
  const result = await recipesCommand.executeSkillRecipes(9999, 'alchemy');
  assert(result.success === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'alchemy');
  assert(result.count === 0);
});

asyncTest('executeCategoryRecipes returns error for missing category', async () => {
  const result = await recipesCommand.executeCategoryRecipes(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeCategoryRecipes returns empty for category with no recipes', async () => {
  const result = await recipesCommand.executeCategoryRecipes(9999, 'weapons');
  assert(result.success === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'weapons');
  assert(result.count === 0);
});

asyncTest('executeRecipeDetail returns error for missing recipe ID', async () => {
  const result = await recipesCommand.executeRecipeDetail(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeRecipeDetail returns error for non-existent recipe', async () => {
  const result = await recipesCommand.executeRecipeDetail(1, 'nonexistent_recipe_12345');
  assert(result.success === false);
  assert(result.errorCode === 'RECIPE_NOT_FOUND');
});

asyncTest('executeRecipeSearch returns error for missing search term', async () => {
  const result = await recipesCommand.executeRecipeSearch(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeRecipeSearch returns empty for no matching recipes', async () => {
  const result = await recipesCommand.executeRecipeSearch(9999, 'nonexistenttermxyz');
  assert(result.success === true);
  assert(result.subcommand === 'search');
  assert(result.count === 0);
});

// ==========================================
// executeRecipesCommand Tests
// ==========================================

console.log('\n--- executeRecipesCommand Tests ---');

asyncTest('returns not recipes command for unrecognized input', async () => {
  const result = await recipesCommand.executeRecipesCommand(1, 'look');
  assert(result.success === false);
  assert(result.isRecipesCommand === false);
  assert(result.errorCode === 'NOT_RECIPES_COMMAND');
});

asyncTest('executes recipes command for "recipes" input', async () => {
  const result = await recipesCommand.executeRecipesCommand(9999, 'recipes');
  assert(result.success === true);
  assert(result.isRecipesCommand === true);
  assert(result.subcommand === 'all');
});

asyncTest('executes recipes command for "recipe" input', async () => {
  const result = await recipesCommand.executeRecipesCommand(9999, 'recipe');
  assert(result.success === true);
  assert(result.isRecipesCommand === true);
  assert(result.subcommand === 'all');
});

asyncTest('executes skill filter for "recipes alchemy" input', async () => {
  const result = await recipesCommand.executeRecipesCommand(9999, 'recipes alchemy');
  assert(result.success === true);
  assert(result.isRecipesCommand === true);
  assert(result.subcommand === 'skill');
  assert(result.skill === 'alchemy');
});

asyncTest('executes category filter for "recipes weapons" input', async () => {
  const result = await recipesCommand.executeRecipesCommand(9999, 'recipes weapons');
  assert(result.success === true);
  assert(result.isRecipesCommand === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'weapons');
});

asyncTest('executes search for "recipes search potion" input', async () => {
  const result = await recipesCommand.executeRecipesCommand(9999, 'recipes search potion');
  assert(result.success === true);
  assert(result.isRecipesCommand === true);
  assert(result.subcommand === 'search');
  assert(result.searchTerm === 'potion');
});

asyncTest('passes through invalid character error', async () => {
  const result = await recipesCommand.executeRecipesCommand(0, 'recipes');
  assert(result.success === false);
  assert(result.isRecipesCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatRecipeLine Tests
// ==========================================

console.log('\n--- formatRecipeLine Tests ---');

test('formats recipe with rarity symbol and skill level', () => {
  const recipe = {
    name: 'Minor Health Potion',
    skillLevelRequired: 5,
    rarity: 'common'
  };
  const result = recipesCommand.formatRecipeLine(recipe);
  assert(result.includes('Minor Health Potion'));
  assert(result.includes('Lvl 5'));
});

test('formats recipe without skill level when option is false', () => {
  const recipe = {
    name: 'Iron Sword',
    skillLevelRequired: 10,
    rarity: 'uncommon'
  };
  const result = recipesCommand.formatRecipeLine(recipe, { showSkillLevel: false });
  assert(result.includes('Iron Sword'));
  assert(!result.includes('Lvl'));
});

test('formats rare recipe with asterisk symbol', () => {
  const recipe = {
    name: 'Enchanted Blade',
    skillLevelRequired: 20,
    rarity: 'rare'
  };
  const result = recipesCommand.formatRecipeLine(recipe, { showRarity: true });
  assert(result.includes('*'));
  assert(result.includes('Enchanted Blade'));
});

test('formats epic recipe with exclamation symbol', () => {
  const recipe = {
    name: 'Dragon Armor',
    skillLevelRequired: 50,
    rarity: 'epic'
  };
  const result = recipesCommand.formatRecipeLine(recipe, { showRarity: true });
  assert(result.includes('!'));
  assert(result.includes('Dragon Armor'));
});

test('formats legendary recipe with star symbol', () => {
  const recipe = {
    name: 'Legendary Weapon',
    skillLevelRequired: 100,
    rarity: 'legendary'
  };
  const result = recipesCommand.formatRecipeLine(recipe, { showRarity: true });
  assert(result.includes('\u2605'));
  assert(result.includes('Legendary Weapon'));
});

test('handles missing skill level gracefully', () => {
  const recipe = {
    name: 'Simple Recipe',
    rarity: 'common'
  };
  const result = recipesCommand.formatRecipeLine(recipe);
  assert(result.includes('Simple Recipe'));
  assert(result.includes('Lvl 1'));
});

// ==========================================
// formatRecipesResult Tests
// ==========================================

console.log('\n--- formatRecipesResult Tests ---');

test('formats empty recipes message', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'all',
    totalRecipes: 0,
    recipes: [],
    recipesBySkill: {},
    skills: []
  });
  assert(result.includes('Known Recipes'));
  assert(result.includes("You don't know any recipes yet"));
});

test('formats all recipes with skill grouping', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'all',
    totalRecipes: 2,
    recipes: [
      { name: 'Health Potion', skillRequired: 'alchemy', skillLevelRequired: 5, rarity: 'common' },
      { name: 'Iron Sword', skillRequired: 'blacksmithing', skillLevelRequired: 10, rarity: 'uncommon' }
    ],
    recipesBySkill: {
      alchemy: [{ name: 'Health Potion', skillRequired: 'alchemy', skillLevelRequired: 5, rarity: 'common' }],
      blacksmithing: [{ name: 'Iron Sword', skillRequired: 'blacksmithing', skillLevelRequired: 10, rarity: 'uncommon' }]
    },
    skillCounts: { alchemy: 1, blacksmithing: 1 },
    skills: ['alchemy', 'blacksmithing']
  });
  assert(result.includes('Known Recipes'));
  assert(result.includes('Alchemy'));
  assert(result.includes('Health Potion'));
  assert(result.includes('Blacksmithing'));
  assert(result.includes('Iron Sword'));
  assert(result.includes('Total Recipes: 2'));
});

test('formats skill recipes', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'skill',
    skill: 'alchemy',
    skillDisplayName: 'Alchemy',
    count: 1,
    recipes: [
      { name: 'Health Potion', skillLevelRequired: 5, rarity: 'common' }
    ]
  });
  assert(result.includes('Alchemy Recipes'));
  assert(result.includes('Health Potion'));
  assert(result.includes('Total: 1 recipe(s)'));
});

test('formats empty skill recipes message', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'skill',
    skill: 'enchanting',
    skillDisplayName: 'Enchanting',
    count: 0,
    recipes: []
  });
  assert(result.includes('Enchanting Recipes'));
  assert(result.includes("don't know any enchanting recipes"));
});

test('formats category recipes', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'category',
    category: 'weapons',
    categoryDisplayName: 'Weapons',
    count: 1,
    recipes: [
      { name: 'Iron Sword', skillLevelRequired: 10, rarity: 'uncommon' }
    ]
  });
  assert(result.includes('Weapons Recipes'));
  assert(result.includes('Iron Sword'));
  assert(result.includes('Total: 1 recipe(s)'));
});

test('formats empty category message', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'category',
    category: 'armor',
    categoryDisplayName: 'Armor',
    count: 0,
    recipes: []
  });
  assert(result.includes('Armor Recipes'));
  assert(result.includes("don't know any armor recipes"));
});

test('formats recipe detail', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'detail',
    recipeId: 'health_potion',
    recipeName: 'Health Potion',
    description: 'Restores health when consumed',
    rarity: 'common',
    rarityDisplayName: 'Common',
    skillRequired: 'alchemy',
    skillLevelRequired: 5,
    category: 'consumables',
    outputItemId: 'health_potion_item',
    outputQuantity: 1,
    materials: [
      { itemId: 'herb', quantity: 2 },
      { name: 'water', quantity: 1 }
    ],
    known: true
  });
  assert(result.includes('Health Potion'));
  assert(result.includes('Restores health'));
  assert(result.includes('Rarity: Common'));
  assert(result.includes('Skill Required: alchemy'));
  assert(result.includes('Level 5'));
  assert(result.includes('Category: consumables'));
  assert(result.includes('Materials:'));
  assert(result.includes('herb x2'));
  assert(result.includes('water x1'));
});

test('formats recipe detail when not known', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'detail',
    recipeId: 'rare_sword',
    recipeName: 'Rare Sword',
    description: 'A powerful weapon',
    rarity: 'rare',
    rarityDisplayName: 'Rare',
    skillRequired: 'blacksmithing',
    skillLevelRequired: 30,
    category: 'weapons',
    outputItemId: 'rare_sword_item',
    outputQuantity: 1,
    materials: [],
    known: false,
    purchasable: true,
    basePrice: 5000
  });
  assert(result.includes('Rare Sword'));
  assert(result.includes('You do not know this recipe'));
  assert(result.includes('can be purchased'));
  assert(result.includes('5000 copper'));
});

test('formats search results', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'search',
    searchTerm: 'potion',
    count: 2,
    recipes: [
      { name: 'Health Potion', skillLevelRequired: 5, rarity: 'common' },
      { name: 'Mana Potion', skillLevelRequired: 10, rarity: 'uncommon' }
    ]
  });
  assert(result.includes('Recipe Search'));
  assert(result.includes('potion'));
  assert(result.includes('Health Potion'));
  assert(result.includes('Mana Potion'));
  assert(result.includes('Found: 2 recipe(s)'));
});

test('formats empty search results', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'search',
    searchTerm: 'nonexistent',
    count: 0,
    recipes: [],
    unknownRecipe: false
  });
  assert(result.includes('Recipe Search'));
  assert(result.includes('No matching recipes found'));
});

test('formats search for unknown recipe', () => {
  const result = recipesCommand.formatRecipesResult({
    success: true,
    subcommand: 'search',
    searchTerm: 'unknownrecipe',
    count: 0,
    recipes: [],
    unknownRecipe: true
  });
  assert(result.includes('Recipe Search'));
  assert(result.includes("don't know any recipes matching"));
  assert(result.includes('Use "recipes" to see all'));
});

test('formats error result', () => {
  const result = recipesCommand.formatRecipesResult({
    success: false,
    error: 'Character not found'
  });
  assert(result === 'Character not found');
});

test('formats null result', () => {
  const result = recipesCommand.formatRecipesResult(null);
  assert(result === 'Could not retrieve recipes.');
});

test('formats undefined result', () => {
  const result = recipesCommand.formatRecipesResult(undefined);
  assert(result === 'Could not retrieve recipes.');
});

// ==========================================
// getRecipesAliases Tests
// ==========================================

console.log('\n--- getRecipesAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = recipesCommand.getRecipesAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = recipesCommand.getRecipesAliases();
  aliases.push('fake');
  const aliases2 = recipesCommand.getRecipesAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = recipesCommand.getRecipesAliases();
  assert(aliases.includes('recipes'));
  assert(aliases.includes('recipe'));
  assert(aliases.includes('recipebook'));
});

// ==========================================
// getRecipesPrefixes Tests
// ==========================================

console.log('\n--- getRecipesPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = recipesCommand.getRecipesPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('includes expected prefixes', () => {
  const prefixes = recipesCommand.getRecipesPrefixes();
  assert(prefixes.includes('recipes '));
  assert(prefixes.includes('recipe '));
});

// ==========================================
// getSkillAliases Tests
// ==========================================

console.log('\n--- getSkillAliases Tests ---');

test('returns object of skill aliases', () => {
  const aliases = recipesCommand.getSkillAliases();
  assert(typeof aliases === 'object');
});

test('returns a copy (not reference to original)', () => {
  const aliases = recipesCommand.getSkillAliases();
  aliases.fakeskill = 'fake';
  const aliases2 = recipesCommand.getSkillAliases();
  assert(aliases2.fakeskill === undefined);
});

test('includes expected skill aliases', () => {
  const aliases = recipesCommand.getSkillAliases();
  assert(aliases.alchemy === 'alchemy');
  assert(aliases.potions === 'alchemy');
  assert(aliases.blacksmithing === 'blacksmithing');
  assert(aliases.smithing === 'blacksmithing');
  assert(aliases.cooking === 'cooking');
});

// ==========================================
// getCategoryAliases Tests
// ==========================================

console.log('\n--- getCategoryAliases Tests ---');

test('returns object of category aliases', () => {
  const aliases = recipesCommand.getCategoryAliases();
  assert(typeof aliases === 'object');
});

test('returns a copy (not reference to original)', () => {
  const aliases = recipesCommand.getCategoryAliases();
  aliases.fakecategory = 'fake';
  const aliases2 = recipesCommand.getCategoryAliases();
  assert(aliases2.fakecategory === undefined);
});

test('includes expected category aliases', () => {
  const aliases = recipesCommand.getCategoryAliases();
  assert(aliases.weapons === 'weapons');
  assert(aliases.armor === 'armor');
  assert(aliases.armour === 'armor');
  assert(aliases.consumables === 'consumables');
});

// ==========================================
// addRecipesAlias Tests
// ==========================================

console.log('\n--- addRecipesAlias Tests ---');

test('adds new alias', () => {
  const before = recipesCommand.getRecipesAliases().length;
  const result = recipesCommand.addRecipesAlias('testrecipealias123');
  assert(result === true);
  const after = recipesCommand.getRecipesAliases().length;
  assert(after === before + 1);
  assert(recipesCommand.getRecipesAliases().includes('testrecipealias123'));
});

test('does not add duplicate alias', () => {
  recipesCommand.addRecipesAlias('duplicaterecipealias');
  const before = recipesCommand.getRecipesAliases().length;
  const result = recipesCommand.addRecipesAlias('duplicaterecipealias');
  assert(result === false);
  const after = recipesCommand.getRecipesAliases().length;
  assert(after === before);
});

test('rejects null alias', () => {
  const result = recipesCommand.addRecipesAlias(null);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = recipesCommand.addRecipesAlias(123);
  assert(result === false);
});

// ==========================================
// addRecipesPrefix Tests
// ==========================================

console.log('\n--- addRecipesPrefix Tests ---');

test('adds new prefix', () => {
  const before = recipesCommand.getRecipesPrefixes().length;
  const result = recipesCommand.addRecipesPrefix('testrecipeprefix ');
  assert(result === true);
  const after = recipesCommand.getRecipesPrefixes().length;
  assert(after === before + 1);
});

test('does not add duplicate prefix', () => {
  recipesCommand.addRecipesPrefix('duprecipeprefix ');
  const before = recipesCommand.getRecipesPrefixes().length;
  const result = recipesCommand.addRecipesPrefix('duprecipeprefix ');
  assert(result === false);
  const after = recipesCommand.getRecipesPrefixes().length;
  assert(after === before);
});

test('rejects null prefix', () => {
  const result = recipesCommand.addRecipesPrefix(null);
  assert(result === false);
});

// ==========================================
// Run all async tests and report results
// ==========================================

Promise.all(asyncTests)
  .then(() => {
    console.log('\n=================================');
    console.log(`Tests: ${passed} passed, ${failed} failed`);
    console.log('=================================\n');
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test suite error:', error);
    process.exit(1);
  });
