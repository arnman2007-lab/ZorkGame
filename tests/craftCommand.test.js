/**
 * Tests for Craft Command
 */

const craftCommand = require('../server/commands/craftCommand');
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

console.log('\n=== Craft Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isCraftCommand function', () => {
  assert(typeof craftCommand.isCraftCommand === 'function');
});

test('module exports parseCraftCommand function', () => {
  assert(typeof craftCommand.parseCraftCommand === 'function');
});

test('module exports findRecipeForCrafting function', () => {
  assert(typeof craftCommand.findRecipeForCrafting === 'function');
});

test('module exports findMatchingRecipes function', () => {
  assert(typeof craftCommand.findMatchingRecipes === 'function');
});

test('module exports executeCraftList function', () => {
  assert(typeof craftCommand.executeCraftList === 'function');
});

test('module exports executeCraftSelect function', () => {
  assert(typeof craftCommand.executeCraftSelect === 'function');
});

test('module exports executeCraftHelp function', () => {
  assert(typeof craftCommand.executeCraftHelp === 'function');
});

test('module exports executeCraftCommand function', () => {
  assert(typeof craftCommand.executeCraftCommand === 'function');
});

test('module exports formatCraftResult function', () => {
  assert(typeof craftCommand.formatCraftResult === 'function');
});

test('module exports formatCraftRecipeLine function', () => {
  assert(typeof craftCommand.formatCraftRecipeLine === 'function');
});

test('module exports getCraftAliases function', () => {
  assert(typeof craftCommand.getCraftAliases === 'function');
});

test('module exports getCraftPrefixes function', () => {
  assert(typeof craftCommand.getCraftPrefixes === 'function');
});

test('module exports addCraftAlias function', () => {
  assert(typeof craftCommand.addCraftAlias === 'function');
});

test('module exports addCraftPrefix function', () => {
  assert(typeof craftCommand.addCraftPrefix === 'function');
});

test('module exports CRAFT_ALIASES array', () => {
  assert(Array.isArray(craftCommand.CRAFT_ALIASES));
  assert(craftCommand.CRAFT_ALIASES.length > 0);
});

test('module exports CRAFT_PREFIXES array', () => {
  assert(Array.isArray(craftCommand.CRAFT_PREFIXES));
  assert(craftCommand.CRAFT_PREFIXES.length > 0);
});

test('module exports SUBCOMMAND_TYPES object', () => {
  assert(typeof craftCommand.SUBCOMMAND_TYPES === 'object');
  assert(craftCommand.SUBCOMMAND_TYPES.LIST === 'list');
  assert(craftCommand.SUBCOMMAND_TYPES.SELECT === 'select');
  assert(craftCommand.SUBCOMMAND_TYPES.HELP === 'help');
});

test('module exports HELP_KEYWORDS array', () => {
  assert(Array.isArray(craftCommand.HELP_KEYWORDS));
  assert(craftCommand.HELP_KEYWORDS.includes('help'));
});

test('module exports LIST_KEYWORDS array', () => {
  assert(Array.isArray(craftCommand.LIST_KEYWORDS));
  assert(craftCommand.LIST_KEYWORDS.includes('list'));
});

test('module exports RARITY_SYMBOLS object', () => {
  assert(typeof craftCommand.RARITY_SYMBOLS === 'object');
  assert(craftCommand.RARITY_SYMBOLS.common !== undefined);
  assert(craftCommand.RARITY_SYMBOLS.rare === '*');
  assert(craftCommand.RARITY_SYMBOLS.legendary === '\u2605');
});

test('module exports RARITY_DISPLAY_NAMES object', () => {
  assert(typeof craftCommand.RARITY_DISPLAY_NAMES === 'object');
  assert(craftCommand.RARITY_DISPLAY_NAMES.common === 'Common');
  assert(craftCommand.RARITY_DISPLAY_NAMES.legendary === 'Legendary');
});

// ==========================================
// isCraftCommand Tests
// ==========================================

console.log('\n--- isCraftCommand Tests ---');

test('recognizes "craft" command', () => {
  assert(craftCommand.isCraftCommand('craft') === true);
});

test('recognizes "make" command', () => {
  assert(craftCommand.isCraftCommand('make') === true);
});

test('recognizes "create" command', () => {
  assert(craftCommand.isCraftCommand('create') === true);
});

test('recognizes "build" command', () => {
  assert(craftCommand.isCraftCommand('build') === true);
});

test('recognizes "forge" command', () => {
  assert(craftCommand.isCraftCommand('forge') === true);
});

test('recognizes "brew" command', () => {
  assert(craftCommand.isCraftCommand('brew') === true);
});

test('recognizes "cook" command', () => {
  assert(craftCommand.isCraftCommand('cook') === true);
});

test('recognizes "construct" command', () => {
  assert(craftCommand.isCraftCommand('construct') === true);
});

test('recognizes "assemble" command', () => {
  assert(craftCommand.isCraftCommand('assemble') === true);
});

test('recognizes craft with prefix (recipe name)', () => {
  assert(craftCommand.isCraftCommand('craft iron dagger') === true);
  assert(craftCommand.isCraftCommand('make health potion') === true);
  assert(craftCommand.isCraftCommand('brew antidote') === true);
});

test('recognizes craft with help keyword', () => {
  assert(craftCommand.isCraftCommand('craft help') === true);
  assert(craftCommand.isCraftCommand('craft ?') === true);
});

test('recognizes craft with list keyword', () => {
  assert(craftCommand.isCraftCommand('craft list') === true);
  assert(craftCommand.isCraftCommand('craft all') === true);
});

test('is case insensitive', () => {
  assert(craftCommand.isCraftCommand('CRAFT') === true);
  assert(craftCommand.isCraftCommand('Craft') === true);
  assert(craftCommand.isCraftCommand('MAKE') === true);
  assert(craftCommand.isCraftCommand('Brew') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(craftCommand.isCraftCommand('  craft  ') === true);
  assert(craftCommand.isCraftCommand(' make ') === true);
});

test('rejects null input', () => {
  assert(craftCommand.isCraftCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(craftCommand.isCraftCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(craftCommand.isCraftCommand('') === false);
});

test('rejects non-string input', () => {
  assert(craftCommand.isCraftCommand(123) === false);
  assert(craftCommand.isCraftCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(craftCommand.isCraftCommand('look') === false);
  assert(craftCommand.isCraftCommand('inventory') === false);
  assert(craftCommand.isCraftCommand('attack') === false);
  assert(craftCommand.isCraftCommand('recipes') === false);
});

// ==========================================
// parseCraftCommand Tests
// ==========================================

console.log('\n--- parseCraftCommand Tests ---');

test('parses "craft" correctly (show list)', () => {
  const result = craftCommand.parseCraftCommand('craft');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
  assert(result.originalInput === 'craft');
});

test('parses "make" correctly (show list)', () => {
  const result = craftCommand.parseCraftCommand('make');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "forge" correctly (show list)', () => {
  const result = craftCommand.parseCraftCommand('forge');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "brew" correctly (show list)', () => {
  const result = craftCommand.parseCraftCommand('brew');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "craft list" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft list');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "craft all" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft all');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "craft available" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft available');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('parses "craft help" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft help');
  assert(result.isCraft === true);
  assert(result.subcommand === 'help');
});

test('parses "craft ?" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft ?');
  assert(result.isCraft === true);
  assert(result.subcommand === 'help');
});

test('parses "craft how" correctly', () => {
  const result = craftCommand.parseCraftCommand('craft how');
  assert(result.isCraft === true);
  assert(result.subcommand === 'help');
});

test('parses "craft iron dagger" correctly (select recipe)', () => {
  const result = craftCommand.parseCraftCommand('craft iron dagger');
  assert(result.isCraft === true);
  assert(result.subcommand === 'select');
  assert(result.recipeName === 'iron dagger');
  assert(result.recipeNameLower === 'iron dagger');
});

test('parses "make health potion" correctly (select recipe)', () => {
  const result = craftCommand.parseCraftCommand('make health potion');
  assert(result.isCraft === true);
  assert(result.subcommand === 'select');
  assert(result.recipeName === 'health potion');
});

test('parses "brew antidote" correctly (select recipe)', () => {
  const result = craftCommand.parseCraftCommand('brew antidote');
  assert(result.isCraft === true);
  assert(result.subcommand === 'select');
  assert(result.recipeName === 'antidote');
});

test('parses "forge steel sword" correctly (select recipe)', () => {
  const result = craftCommand.parseCraftCommand('forge steel sword');
  assert(result.isCraft === true);
  assert(result.subcommand === 'select');
  assert(result.recipeName === 'steel sword');
});

test('preserves original case in recipeName', () => {
  const result = craftCommand.parseCraftCommand('craft Iron Dagger');
  assert(result.recipeName === 'Iron Dagger');
  assert(result.recipeNameLower === 'iron dagger');
});

test('parses case insensitive input', () => {
  const result = craftCommand.parseCraftCommand('CRAFT HELP');
  assert(result.isCraft === true);
  assert(result.subcommand === 'help');
});

test('handles craft with empty args as list', () => {
  const result = craftCommand.parseCraftCommand('craft ');
  assert(result.isCraft === true);
  assert(result.subcommand === 'list');
});

test('returns error for null input', () => {
  const result = craftCommand.parseCraftCommand(null);
  assert(result.isCraft === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = craftCommand.parseCraftCommand(undefined);
  assert(result.isCraft === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = craftCommand.parseCraftCommand('');
  assert(result.isCraft === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = craftCommand.parseCraftCommand('   ');
  assert(result.isCraft === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = craftCommand.parseCraftCommand('look');
  assert(result.isCraft === false);
  assert(result.originalInput === 'look');
});

// ==========================================
// findRecipeForCrafting Tests
// ==========================================

console.log('\n--- findRecipeForCrafting Tests ---');

test('returns null for null input', () => {
  const recipe = craftCommand.findRecipeForCrafting(1, null);
  assert(recipe === null);
});

test('returns null for undefined input', () => {
  const recipe = craftCommand.findRecipeForCrafting(1, undefined);
  assert(recipe === null);
});

test('returns null for non-string input', () => {
  const recipe = craftCommand.findRecipeForCrafting(1, 123);
  assert(recipe === null);
});

test('returns null for empty string', () => {
  const recipe = craftCommand.findRecipeForCrafting(1, '');
  assert(recipe === null);
});

test('returns null for non-existent recipe', () => {
  const recipe = craftCommand.findRecipeForCrafting(9999, 'nonexistentrecipe12345');
  assert(recipe === null);
});

test('finds recipe by exact name in all recipes', () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const recipe = craftCommand.findRecipeForCrafting(9999, allRecipes[0].name);
    assert(recipe !== null);
    assert(recipe.name === allRecipes[0].name);
    assert(recipe.isKnown === false); // Character 9999 doesn't know it
  }
});

test('finds recipe by id in all recipes', () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const recipe = craftCommand.findRecipeForCrafting(9999, allRecipes[0].id);
    assert(recipe !== null);
    assert(recipe.id === allRecipes[0].id);
  }
});

// ==========================================
// findMatchingRecipes Tests
// ==========================================

console.log('\n--- findMatchingRecipes Tests ---');

test('returns empty array for null search term', () => {
  const recipes = craftCommand.findMatchingRecipes(1, null);
  assert(Array.isArray(recipes));
  assert(recipes.length === 0);
});

test('returns empty array for undefined search term', () => {
  const recipes = craftCommand.findMatchingRecipes(1, undefined);
  assert(Array.isArray(recipes));
  assert(recipes.length === 0);
});

test('returns empty array for non-string search term', () => {
  const recipes = craftCommand.findMatchingRecipes(1, 123);
  assert(Array.isArray(recipes));
  assert(recipes.length === 0);
});

test('finds matching recipes from all recipes when knownOnly is false', () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const searchTerm = allRecipes[0].name.substring(0, 3);
    const recipes = craftCommand.findMatchingRecipes(9999, searchTerm, false);
    assert(Array.isArray(recipes));
    assert(recipes.length > 0);
  }
});

test('returns empty array for character with no known recipes and knownOnly true', () => {
  const recipes = craftCommand.findMatchingRecipes(9999, 'potion', true);
  assert(Array.isArray(recipes));
  assert(recipes.length === 0);
});

// ==========================================
// executeCraftList Tests
// ==========================================

console.log('\n--- executeCraftList Tests ---');

asyncTest('returns error for null character ID', async () => {
  const result = await craftCommand.executeCraftList(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for zero character ID', async () => {
  const result = await craftCommand.executeCraftList(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for negative character ID', async () => {
  const result = await craftCommand.executeCraftList(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for non-numeric string character ID', async () => {
  const result = await craftCommand.executeCraftList('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('handles valid numeric string character ID', async () => {
  const result = await craftCommand.executeCraftList('9999');
  assert(result.success === true);
  assert(result.subcommand === 'list');
  assert(typeof result.characterId === 'number');
  assert(result.characterId === 9999);
});

asyncTest('returns craftable recipes list for valid character', async () => {
  const result = await craftCommand.executeCraftList(9999);
  assert(result.success === true);
  assert(result.subcommand === 'list');
  assert(Array.isArray(result.craftable));
  assert(Array.isArray(result.notCraftable));
  assert(typeof result.summary === 'object');
});

asyncTest('includes summary in list result', async () => {
  const result = await craftCommand.executeCraftList(9999);
  assert(result.success === true);
  assert(typeof result.summary.knownRecipes !== 'undefined');
});

// ==========================================
// executeCraftSelect Tests
// ==========================================

console.log('\n--- executeCraftSelect Tests ---');

asyncTest('returns error for null character ID in select', async () => {
  const result = await craftCommand.executeCraftSelect(null, 'iron dagger');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for zero character ID in select', async () => {
  const result = await craftCommand.executeCraftSelect(0, 'iron dagger');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for missing recipe name', async () => {
  const result = await craftCommand.executeCraftSelect(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'RECIPE_NAME_REQUIRED');
});

asyncTest('returns error for empty recipe name', async () => {
  const result = await craftCommand.executeCraftSelect(1, '');
  assert(result.success === false);
  assert(result.errorCode === 'RECIPE_NAME_REQUIRED');
});

asyncTest('returns error for whitespace-only recipe name', async () => {
  const result = await craftCommand.executeCraftSelect(1, '   ');
  assert(result.success === false);
  assert(result.errorCode === 'RECIPE_NAME_REQUIRED');
});

asyncTest('returns error for non-existent recipe', async () => {
  const result = await craftCommand.executeCraftSelect(1, 'nonexistentrecipe12345');
  assert(result.success === false);
  assert(result.errorCode === 'RECIPE_NOT_FOUND');
  assert(result.error.includes('nonexistentrecipe12345'));
});

asyncTest('provides suggestions for similar recipe names', async () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const partialName = allRecipes[0].name.substring(0, 3);
    const result = await craftCommand.executeCraftSelect(9999, partialName + 'xyz123');
    if (!result.success && result.suggestions) {
      assert(Array.isArray(result.suggestions));
    }
  }
});

asyncTest('returns error when recipe is not known', async () => {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  if (allRecipes.length > 0) {
    const result = await craftCommand.executeCraftSelect(9999, allRecipes[0].name);
    // Character 9999 doesn't know any recipes
    assert(result.success === false);
    assert(result.errorCode === 'RECIPE_NOT_KNOWN');
  }
});

// ==========================================
// executeCraftHelp Tests
// ==========================================

console.log('\n--- executeCraftHelp Tests ---');

test('returns help information', () => {
  const result = craftCommand.executeCraftHelp();
  assert(result.success === true);
  assert(result.subcommand === 'help');
  assert(Array.isArray(result.helpText));
  assert(result.helpText.length > 0);
});

test('help text includes basic commands', () => {
  const result = craftCommand.executeCraftHelp();
  const helpText = result.helpText.join('\n');
  assert(helpText.includes('craft'));
  assert(helpText.includes('list'));
  assert(helpText.includes('help'));
});

test('help text includes examples', () => {
  const result = craftCommand.executeCraftHelp();
  const helpText = result.helpText.join('\n');
  assert(helpText.includes('Examples'));
  assert(helpText.includes('iron dagger') || helpText.includes('healing'));
});

// ==========================================
// executeCraftCommand Tests
// ==========================================

console.log('\n--- executeCraftCommand Tests ---');

asyncTest('returns not craft command for unrecognized input', async () => {
  const result = await craftCommand.executeCraftCommand(1, 'look');
  assert(result.success === false);
  assert(result.isCraftCommand === false);
  assert(result.errorCode === 'NOT_CRAFT_COMMAND');
});

asyncTest('executes list for "craft" input', async () => {
  const result = await craftCommand.executeCraftCommand(9999, 'craft');
  assert(result.success === true);
  assert(result.isCraftCommand === true);
  assert(result.subcommand === 'list');
});

asyncTest('executes list for "make" input', async () => {
  const result = await craftCommand.executeCraftCommand(9999, 'make');
  assert(result.success === true);
  assert(result.isCraftCommand === true);
  assert(result.subcommand === 'list');
});

asyncTest('executes help for "craft help" input', async () => {
  const result = await craftCommand.executeCraftCommand(9999, 'craft help');
  assert(result.success === true);
  assert(result.isCraftCommand === true);
  assert(result.subcommand === 'help');
});

asyncTest('executes select for "craft iron dagger" input', async () => {
  const result = await craftCommand.executeCraftCommand(9999, 'craft iron dagger');
  // Will fail if recipe not found or not known, but should be a craft command
  assert(result.isCraftCommand === true);
  assert(result.subcommand === 'select' || result.errorCode);
});

asyncTest('passes through invalid character error', async () => {
  const result = await craftCommand.executeCraftCommand(0, 'craft');
  assert(result.success === false);
  assert(result.isCraftCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatCraftRecipeLine Tests
// ==========================================

console.log('\n--- formatCraftRecipeLine Tests ---');

test('formats recipe with rarity symbol and skill level', () => {
  const recipe = {
    name: 'Minor Health Potion',
    skillLevelRequired: 5,
    rarity: 'common'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe);
  assert(result.includes('Minor Health Potion'));
  assert(result.includes('Lvl 5'));
});

test('formats recipe using recipeName if available', () => {
  const recipe = {
    recipeName: 'Display Name',
    name: 'Internal Name',
    skillLevelRequired: 10,
    rarity: 'uncommon'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe);
  assert(result.includes('Display Name'));
});

test('formats recipe without skill level when option is false', () => {
  const recipe = {
    name: 'Iron Sword',
    skillLevelRequired: 10,
    rarity: 'uncommon'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe, { showSkillLevel: false });
  assert(result.includes('Iron Sword'));
  assert(!result.includes('Lvl'));
});

test('formats rare recipe with asterisk symbol', () => {
  const recipe = {
    name: 'Enchanted Blade',
    skillLevelRequired: 20,
    rarity: 'rare'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe, { showRarity: true });
  assert(result.includes('*'));
  assert(result.includes('Enchanted Blade'));
});

test('formats epic recipe with exclamation symbol', () => {
  const recipe = {
    name: 'Dragon Armor',
    skillLevelRequired: 50,
    rarity: 'epic'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe, { showRarity: true });
  assert(result.includes('!'));
  assert(result.includes('Dragon Armor'));
});

test('formats legendary recipe with star symbol', () => {
  const recipe = {
    name: 'Legendary Weapon',
    skillLevelRequired: 100,
    rarity: 'legendary'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe, { showRarity: true });
  assert(result.includes('\u2605'));
  assert(result.includes('Legendary Weapon'));
});

test('handles missing skill level gracefully', () => {
  const recipe = {
    name: 'Simple Recipe',
    rarity: 'common'
  };
  const result = craftCommand.formatCraftRecipeLine(recipe);
  assert(result.includes('Simple Recipe'));
  assert(result.includes('Lvl 1'));
});

test('handles missing rarity gracefully', () => {
  const recipe = {
    name: 'Basic Item',
    skillLevelRequired: 5
  };
  const result = craftCommand.formatCraftRecipeLine(recipe);
  assert(result.includes('Basic Item'));
});

// ==========================================
// formatCraftResult Tests
// ==========================================

console.log('\n--- formatCraftResult Tests ---');

test('formats null result', () => {
  const result = craftCommand.formatCraftResult(null);
  assert(result === 'Could not process craft command.');
});

test('formats undefined result', () => {
  const result = craftCommand.formatCraftResult(undefined);
  assert(result === 'Could not process craft command.');
});

test('formats non-craft command error', () => {
  const result = craftCommand.formatCraftResult({
    success: false,
    isCraftCommand: false,
    error: 'Not a craft command'
  });
  assert(result === 'Not a craft command');
});

test('formats help result', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'help',
    helpText: ['Line 1', 'Line 2', 'Line 3']
  });
  assert(result === 'Line 1\nLine 2\nLine 3');
});

test('formats empty craftable list', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'list',
    craftable: [],
    notCraftable: [],
    summary: { knownRecipes: 0 }
  });
  assert(result.includes('Craftable Recipes'));
  assert(result.includes('cannot craft any recipes'));
});

test('formats empty craftable list with known recipes', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'list',
    craftable: [],
    notCraftable: [],
    summary: { knownRecipes: 5 }
  });
  assert(result.includes('Craftable Recipes'));
  assert(result.includes('know 5 recipes'));
  assert(result.includes('lack the required skill level or materials'));
});

test('formats craftable list with recipes', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'list',
    craftable: [
      { recipeName: 'Iron Dagger', skill: 'blacksmithing', skillLevelRequired: 5, rarity: 'common' },
      { recipeName: 'Health Potion', skill: 'alchemy', skillLevelRequired: 3, rarity: 'common' }
    ],
    notCraftable: [],
    summary: { knownRecipes: 2 }
  });
  assert(result.includes('Craftable Recipes'));
  assert(result.includes('Iron Dagger'));
  assert(result.includes('Health Potion'));
  assert(result.includes('Blacksmithing'));
  assert(result.includes('Alchemy'));
  assert(result.includes('Ready to craft: 2'));
});

test('formats list error', () => {
  const result = craftCommand.formatCraftResult({
    success: false,
    subcommand: 'list',
    error: 'Failed to get recipes'
  });
  assert(result === 'Failed to get recipes');
});

test('formats select error with suggestions', () => {
  const result = craftCommand.formatCraftResult({
    success: false,
    isCraftCommand: true,
    subcommand: 'select',
    error: 'Recipe not found',
    suggestions: ['Iron Dagger', 'Iron Sword']
  });
  assert(result.includes('Recipe not found'));
  assert(result.includes('Did you mean'));
  assert(result.includes('Iron Dagger'));
  assert(result.includes('Iron Sword'));
});

test('formats select success with recipe details', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'select',
    recipe: {
      name: 'Iron Dagger',
      description: 'A simple iron dagger',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 5,
      rarity: 'common',
      outputItemId: 'iron_dagger',
      outputQuantity: 1,
      materials: [{ itemId: 'iron_ore', quantity: 2 }]
    },
    canCraft: true,
    checks: {
      skillLevel: { meetsRequirement: true, skill: 'blacksmithing', currentLevel: 10, requiredLevel: 5 },
      materials: { materials: [{ itemName: 'Iron Ore', hasSufficient: true, currentQuantity: 5, requiredQuantity: 2 }] }
    }
  });
  assert(result.includes('Iron Dagger'));
  assert(result.includes('simple iron dagger'));
  assert(result.includes('Skill: blacksmithing'));
  assert(result.includes('Level 5'));
  assert(result.includes('Common'));
  assert(result.includes('Materials Required'));
  assert(result.includes('Iron Ore'));
  assert(result.includes('Ready to craft'));
});

test('formats select success when cannot craft', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'select',
    recipe: {
      name: 'Steel Sword',
      description: 'A powerful steel sword',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 20,
      rarity: 'uncommon',
      outputItemId: 'steel_sword',
      outputQuantity: 1,
      materials: []
    },
    canCraft: false,
    checks: {
      skillLevel: { meetsRequirement: false, skill: 'blacksmithing', currentLevel: 10, requiredLevel: 20 }
    },
    failures: [
      { message: 'Blacksmithing skill too low (10/20)' }
    ]
  });
  assert(result.includes('Steel Sword'));
  assert(result.includes('Cannot craft yet'));
  assert(result.includes('Blacksmithing skill too low'));
});

test('includes rarity legend in list format', () => {
  const result = craftCommand.formatCraftResult({
    success: true,
    subcommand: 'list',
    craftable: [
      { recipeName: 'Test Recipe', skill: 'alchemy', skillLevelRequired: 1, rarity: 'common' }
    ],
    notCraftable: [],
    summary: { knownRecipes: 1 }
  });
  assert(result.includes('Rarity:'));
  assert(result.includes('Common'));
  assert(result.includes('Legendary'));
});

// ==========================================
// getCraftAliases Tests
// ==========================================

console.log('\n--- getCraftAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = craftCommand.getCraftAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = craftCommand.getCraftAliases();
  aliases.push('fake');
  const aliases2 = craftCommand.getCraftAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = craftCommand.getCraftAliases();
  assert(aliases.includes('craft'));
  assert(aliases.includes('make'));
  assert(aliases.includes('create'));
  assert(aliases.includes('forge'));
  assert(aliases.includes('brew'));
});

// ==========================================
// getCraftPrefixes Tests
// ==========================================

console.log('\n--- getCraftPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = craftCommand.getCraftPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('includes expected prefixes', () => {
  const prefixes = craftCommand.getCraftPrefixes();
  assert(prefixes.includes('craft '));
  assert(prefixes.includes('make '));
  assert(prefixes.includes('forge '));
  assert(prefixes.includes('brew '));
});

// ==========================================
// addCraftAlias Tests
// ==========================================

console.log('\n--- addCraftAlias Tests ---');

test('adds new alias', () => {
  const before = craftCommand.getCraftAliases().length;
  const result = craftCommand.addCraftAlias('testcraftalias123');
  assert(result === true);
  const after = craftCommand.getCraftAliases().length;
  assert(after === before + 1);
  assert(craftCommand.getCraftAliases().includes('testcraftalias123'));
});

test('does not add duplicate alias', () => {
  craftCommand.addCraftAlias('duplicatecraftalias');
  const before = craftCommand.getCraftAliases().length;
  const result = craftCommand.addCraftAlias('duplicatecraftalias');
  assert(result === false);
  const after = craftCommand.getCraftAliases().length;
  assert(after === before);
});

test('rejects null alias', () => {
  const result = craftCommand.addCraftAlias(null);
  assert(result === false);
});

test('rejects undefined alias', () => {
  const result = craftCommand.addCraftAlias(undefined);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = craftCommand.addCraftAlias(123);
  assert(result === false);
});

// ==========================================
// addCraftPrefix Tests
// ==========================================

console.log('\n--- addCraftPrefix Tests ---');

test('adds new prefix', () => {
  const before = craftCommand.getCraftPrefixes().length;
  const result = craftCommand.addCraftPrefix('testcraftprefix ');
  assert(result === true);
  const after = craftCommand.getCraftPrefixes().length;
  assert(after === before + 1);
});

test('does not add duplicate prefix', () => {
  craftCommand.addCraftPrefix('dupcraftprefix ');
  const before = craftCommand.getCraftPrefixes().length;
  const result = craftCommand.addCraftPrefix('dupcraftprefix ');
  assert(result === false);
  const after = craftCommand.getCraftPrefixes().length;
  assert(after === before);
});

test('rejects null prefix', () => {
  const result = craftCommand.addCraftPrefix(null);
  assert(result === false);
});

test('rejects undefined prefix', () => {
  const result = craftCommand.addCraftPrefix(undefined);
  assert(result === false);
});

test('rejects non-string prefix', () => {
  const result = craftCommand.addCraftPrefix(123);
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
