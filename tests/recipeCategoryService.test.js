/**
 * Tests for Recipe Category Service
 * Tests category metadata, filtering, statistics, and formatting functions
 */

const assert = require('assert');

// Mock the recipeDiscoveryService
const mockRecipeDiscoveryService = {
  RECIPE_CATEGORIES: {
    WEAPONS: 'weapons',
    ARMOR: 'armor',
    CONSUMABLES: 'consumables',
    JEWELRY: 'jewelry',
    TOOLS: 'tools',
    MATERIALS: 'materials',
    ENCHANTING: 'enchanting',
    ALCHEMY: 'alchemy'
  },

  mockRecipes: [
    {
      id: 'recipe_iron_sword',
      name: 'Recipe: Iron Sword',
      category: 'weapons',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 10,
      rarity: 'common',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_steel_dagger',
      name: 'Recipe: Steel Dagger',
      category: 'weapons',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 15,
      rarity: 'uncommon',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_leather_armor',
      name: 'Recipe: Leather Armor',
      category: 'armor',
      skillRequired: 'leatherworking',
      skillLevelRequired: 5,
      rarity: 'common',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_chain_mail',
      name: 'Recipe: Chain Mail',
      category: 'armor',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 20,
      rarity: 'rare',
      purchasable: false,
      discoverable: true
    },
    {
      id: 'recipe_healing_potion',
      name: 'Recipe: Healing Potion',
      category: 'consumables',
      skillRequired: 'alchemy',
      skillLevelRequired: 1,
      rarity: 'common',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_mana_potion',
      name: 'Recipe: Mana Potion',
      category: 'consumables',
      skillRequired: 'alchemy',
      skillLevelRequired: 10,
      rarity: 'uncommon',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_copper_ring',
      name: 'Recipe: Copper Ring',
      category: 'jewelry',
      skillRequired: 'jewelcrafting',
      skillLevelRequired: 1,
      rarity: 'common',
      purchasable: true,
      discoverable: true
    },
    {
      id: 'recipe_fire_enchant',
      name: 'Recipe: Fire Enchantment',
      category: 'enchanting',
      skillRequired: 'enchanting',
      skillLevelRequired: 15,
      rarity: 'rare',
      purchasable: false,
      discoverable: true
    }
  ],

  mockKnownRecipes: {
    '1': ['recipe_iron_sword', 'recipe_healing_potion', 'recipe_copper_ring'],
    '2': ['recipe_leather_armor', 'recipe_chain_mail']
  },

  getAllRecipes() {
    return [...this.mockRecipes];
  },

  getRecipesByCategory(category) {
    return this.mockRecipes.filter(r => r.category === category);
  },

  getKnownRecipes(characterId) {
    const charId = characterId.toString();
    const knownIds = this.mockKnownRecipes[charId] || [];
    return this.mockRecipes.filter(r => knownIds.includes(r.id));
  }
};

// Replace the real module with our mock
require.cache[require.resolve('../server/services/recipeDiscoveryService')] = {
  exports: mockRecipeDiscoveryService
};

// Now require the service under test
const recipeCategoryService = require('../server/services/recipeCategoryService');

// Track test results
let passed = 0;
let failed = 0;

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

console.log('=== Recipe Category Service Tests ===\n');

// ============================================
// Constants Tests
// ============================================

console.log('--- Constants Tests ---');

test('CATEGORIES should have all expected categories', () => {
  const categories = recipeCategoryService.CATEGORIES;
  assert.strictEqual(categories.WEAPONS, 'weapons');
  assert.strictEqual(categories.ARMOR, 'armor');
  assert.strictEqual(categories.CONSUMABLES, 'consumables');
  assert.strictEqual(categories.JEWELRY, 'jewelry');
  assert.strictEqual(categories.TOOLS, 'tools');
  assert.strictEqual(categories.MATERIALS, 'materials');
  assert.strictEqual(categories.ENCHANTING, 'enchanting');
  assert.strictEqual(categories.ALCHEMY, 'alchemy');
});

test('CATEGORY_METADATA should have metadata for all categories', () => {
  const metadata = recipeCategoryService.CATEGORY_METADATA;
  const categories = recipeCategoryService.CATEGORIES;

  for (const categoryId of Object.values(categories)) {
    assert.ok(metadata[categoryId], `Missing metadata for ${categoryId}`);
    assert.ok(metadata[categoryId].name, `Missing name for ${categoryId}`);
    assert.ok(metadata[categoryId].displayName, `Missing displayName for ${categoryId}`);
    assert.ok(metadata[categoryId].description, `Missing description for ${categoryId}`);
    assert.ok(metadata[categoryId].icon, `Missing icon for ${categoryId}`);
    assert.ok(metadata[categoryId].textIcon, `Missing textIcon for ${categoryId}`);
    assert.ok(typeof metadata[categoryId].sortOrder === 'number', `Missing sortOrder for ${categoryId}`);
    assert.ok(Array.isArray(metadata[categoryId].relatedSkills), `Missing relatedSkills for ${categoryId}`);
    assert.ok(Array.isArray(metadata[categoryId].itemTypes), `Missing itemTypes for ${categoryId}`);
  }
});

test('CATEGORY_ALIASES should have aliases for main categories', () => {
  const aliases = recipeCategoryService.CATEGORY_ALIASES;

  // Test some common aliases
  assert.strictEqual(aliases.weapons, 'weapons');
  assert.strictEqual(aliases.weapon, 'weapons');
  assert.strictEqual(aliases.armor, 'armor');
  assert.strictEqual(aliases.armour, 'armor');
  assert.strictEqual(aliases.consumables, 'consumables');
  assert.strictEqual(aliases.potions, 'consumables');
  assert.strictEqual(aliases.jewelry, 'jewelry');
  assert.strictEqual(aliases.jewellery, 'jewelry');
});

// ============================================
// Category Lookup Tests
// ============================================

console.log('\n--- Category Lookup Tests ---');

test('getAllCategoryIds should return all category IDs', () => {
  const ids = recipeCategoryService.getAllCategoryIds();
  assert.ok(Array.isArray(ids));
  assert.strictEqual(ids.length, 8);
  assert.ok(ids.includes('weapons'));
  assert.ok(ids.includes('armor'));
  assert.ok(ids.includes('consumables'));
});

test('getAllCategories should return all categories sorted by sortOrder', () => {
  const categories = recipeCategoryService.getAllCategories();
  assert.ok(Array.isArray(categories));
  assert.strictEqual(categories.length, 8);

  // Check sorted by sortOrder
  for (let i = 1; i < categories.length; i++) {
    assert.ok(categories[i].sortOrder >= categories[i - 1].sortOrder,
      `Categories not sorted: ${categories[i - 1].id} should come before ${categories[i].id}`);
  }
});

test('getCategoryById should return category metadata', () => {
  const weapons = recipeCategoryService.getCategoryById('weapons');
  assert.ok(weapons);
  assert.strictEqual(weapons.id, 'weapons');
  assert.strictEqual(weapons.name, 'Weapons');
  assert.ok(weapons.description);
  assert.ok(weapons.icon);
});

test('getCategoryById should return null for invalid category', () => {
  const result = recipeCategoryService.getCategoryById('invalid');
  assert.strictEqual(result, null);
});

test('getCategoryById should return null for null/undefined input', () => {
  assert.strictEqual(recipeCategoryService.getCategoryById(null), null);
  assert.strictEqual(recipeCategoryService.getCategoryById(undefined), null);
  assert.strictEqual(recipeCategoryService.getCategoryById(''), null);
});

test('getCategoryByName should resolve category from alias', () => {
  const result = recipeCategoryService.getCategoryByName('armour');
  assert.ok(result);
  assert.strictEqual(result.id, 'armor');
});

test('getCategoryByName should resolve category from direct ID', () => {
  const result = recipeCategoryService.getCategoryByName('consumables');
  assert.ok(result);
  assert.strictEqual(result.id, 'consumables');
});

test('getCategoryByName should return null for unknown name', () => {
  const result = recipeCategoryService.getCategoryByName('unknown');
  assert.strictEqual(result, null);
});

test('resolveCategoryId should resolve aliases to category IDs', () => {
  assert.strictEqual(recipeCategoryService.resolveCategoryId('weapons'), 'weapons');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('weapon'), 'weapons');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('armour'), 'armor');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('potions'), 'consumables');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('jewellery'), 'jewelry');
});

test('resolveCategoryId should return null for invalid input', () => {
  assert.strictEqual(recipeCategoryService.resolveCategoryId('invalid'), null);
  assert.strictEqual(recipeCategoryService.resolveCategoryId(null), null);
  assert.strictEqual(recipeCategoryService.resolveCategoryId(''), null);
});

test('isValidCategory should return true for valid categories', () => {
  assert.strictEqual(recipeCategoryService.isValidCategory('weapons'), true);
  assert.strictEqual(recipeCategoryService.isValidCategory('armor'), true);
  assert.strictEqual(recipeCategoryService.isValidCategory('armour'), true);
  assert.strictEqual(recipeCategoryService.isValidCategory('potions'), true);
});

test('isValidCategory should return false for invalid categories', () => {
  assert.strictEqual(recipeCategoryService.isValidCategory('invalid'), false);
  assert.strictEqual(recipeCategoryService.isValidCategory(null), false);
  assert.strictEqual(recipeCategoryService.isValidCategory(''), false);
});

test('getCategoryDisplayName should return display name', () => {
  assert.strictEqual(recipeCategoryService.getCategoryDisplayName('weapons'), 'Weapons');
  assert.strictEqual(recipeCategoryService.getCategoryDisplayName('armor'), 'Armor');
  assert.strictEqual(recipeCategoryService.getCategoryDisplayName('consumables'), 'Consumables');
});

test('getCategoryDisplayName should return ID for invalid category', () => {
  assert.strictEqual(recipeCategoryService.getCategoryDisplayName('invalid'), 'invalid');
});

test('getCategoryDescription should return description', () => {
  const desc = recipeCategoryService.getCategoryDescription('weapons');
  assert.ok(desc);
  assert.ok(desc.includes('sword') || desc.includes('battle') || desc.includes('Sword'));
});

test('getCategoryDescription should return empty string for invalid category', () => {
  assert.strictEqual(recipeCategoryService.getCategoryDescription('invalid'), '');
});

test('getCategoryIcon should return emoji icon by default', () => {
  const icon = recipeCategoryService.getCategoryIcon('weapons');
  assert.ok(icon);
  assert.strictEqual(icon, '⚔️');
});

test('getCategoryIcon should return text icon when requested', () => {
  const icon = recipeCategoryService.getCategoryIcon('weapons', true);
  assert.ok(icon);
  assert.strictEqual(icon, '[W]');
});

test('getCategoryIcon should return empty string for invalid category', () => {
  assert.strictEqual(recipeCategoryService.getCategoryIcon('invalid'), '');
});

test('getCategoryRelatedSkills should return related skills', () => {
  const skills = recipeCategoryService.getCategoryRelatedSkills('weapons');
  assert.ok(Array.isArray(skills));
  assert.ok(skills.includes('blacksmithing'));
});

test('getCategoryRelatedSkills should return empty array for invalid category', () => {
  const skills = recipeCategoryService.getCategoryRelatedSkills('invalid');
  assert.ok(Array.isArray(skills));
  assert.strictEqual(skills.length, 0);
});

test('getCategoryAliases should return aliases for a category', () => {
  const aliases = recipeCategoryService.getCategoryAliases('weapons');
  assert.ok(Array.isArray(aliases));
  assert.ok(aliases.includes('weapons'));
  assert.ok(aliases.includes('weapon'));
});

test('getCategoryAliases should return empty array for invalid category', () => {
  const aliases = recipeCategoryService.getCategoryAliases('invalid');
  assert.ok(Array.isArray(aliases));
  assert.strictEqual(aliases.length, 0);
});

// ============================================
// Recipe Filtering Tests
// ============================================

console.log('\n--- Recipe Filtering Tests ---');

test('getRecipesByCategory should return recipes in category', () => {
  const recipes = recipeCategoryService.getRecipesByCategory('weapons');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 2);
  assert.ok(recipes.every(r => r.category === 'weapons'));
});

test('getRecipesByCategory should resolve aliases', () => {
  const recipes = recipeCategoryService.getRecipesByCategory('armour');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 2);
  assert.ok(recipes.every(r => r.category === 'armor'));
});

test('getRecipesByCategory should return empty array for invalid category', () => {
  const recipes = recipeCategoryService.getRecipesByCategory('invalid');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 0);
});

test('getKnownRecipesByCategory should return known recipes in category', () => {
  const recipes = recipeCategoryService.getKnownRecipesByCategory(1, 'weapons');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 1);
  assert.strictEqual(recipes[0].id, 'recipe_iron_sword');
});

test('getKnownRecipesByCategory should return empty array if none known', () => {
  const recipes = recipeCategoryService.getKnownRecipesByCategory(1, 'armor');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 0);
});

test('groupRecipesByCategory should group all recipes', () => {
  const grouped = recipeCategoryService.groupRecipesByCategory();
  assert.ok(typeof grouped === 'object');
  assert.ok(Array.isArray(grouped['weapons']));
  assert.strictEqual(grouped['weapons'].length, 2);
  assert.strictEqual(grouped['armor'].length, 2);
  assert.strictEqual(grouped['consumables'].length, 2);
  assert.strictEqual(grouped['jewelry'].length, 1);
  assert.strictEqual(grouped['enchanting'].length, 1);
});

test('groupRecipesByCategory should include uncategorized key', () => {
  const grouped = recipeCategoryService.groupRecipesByCategory();
  assert.ok('uncategorized' in grouped);
  assert.ok(Array.isArray(grouped['uncategorized']));
});

test('groupRecipesByCategory should accept custom recipe list', () => {
  const customRecipes = [
    { id: 'r1', name: 'R1', category: 'weapons' },
    { id: 'r2', name: 'R2', category: 'weapons' }
  ];
  const grouped = recipeCategoryService.groupRecipesByCategory(customRecipes);
  assert.strictEqual(grouped['weapons'].length, 2);
  assert.strictEqual(grouped['armor'].length, 0);
});

test('getKnownRecipesGroupedByCategory should group known recipes', () => {
  const grouped = recipeCategoryService.getKnownRecipesGroupedByCategory(1);
  assert.ok(typeof grouped === 'object');
  assert.strictEqual(grouped['weapons'].length, 1);
  assert.strictEqual(grouped['consumables'].length, 1);
  assert.strictEqual(grouped['jewelry'].length, 1);
});

test('filterRecipes should filter by category', () => {
  const recipes = recipeCategoryService.filterRecipes({ category: 'weapons' });
  assert.strictEqual(recipes.length, 2);
  assert.ok(recipes.every(r => r.category === 'weapons'));
});

test('filterRecipes should filter by skill', () => {
  const recipes = recipeCategoryService.filterRecipes({ skill: 'blacksmithing' });
  assert.ok(recipes.length > 0);
  assert.ok(recipes.every(r => r.skillRequired === 'blacksmithing'));
});

test('filterRecipes should filter by rarity', () => {
  const recipes = recipeCategoryService.filterRecipes({ rarity: 'rare' });
  assert.ok(recipes.length > 0);
  assert.ok(recipes.every(r => r.rarity === 'rare'));
});

test('filterRecipes should filter by minSkillLevel', () => {
  const recipes = recipeCategoryService.filterRecipes({ minSkillLevel: 15 });
  assert.ok(recipes.length > 0);
  assert.ok(recipes.every(r => (r.skillLevelRequired || 1) >= 15));
});

test('filterRecipes should filter by maxSkillLevel', () => {
  const recipes = recipeCategoryService.filterRecipes({ maxSkillLevel: 5 });
  assert.ok(recipes.length > 0);
  assert.ok(recipes.every(r => (r.skillLevelRequired || 1) <= 5));
});

test('filterRecipes should filter by purchasable', () => {
  const purchasable = recipeCategoryService.filterRecipes({ purchasable: true });
  assert.ok(purchasable.every(r => r.purchasable === true));

  const notPurchasable = recipeCategoryService.filterRecipes({ purchasable: false });
  assert.ok(notPurchasable.every(r => r.purchasable === false));
});

test('filterRecipes should combine multiple filters', () => {
  const recipes = recipeCategoryService.filterRecipes({
    category: 'weapons',
    skill: 'blacksmithing',
    maxSkillLevel: 15
  });
  assert.ok(recipes.length > 0);
  assert.ok(recipes.every(r =>
    r.category === 'weapons' &&
    r.skillRequired === 'blacksmithing' &&
    (r.skillLevelRequired || 1) <= 15
  ));
});

test('filterRecipes should accept custom recipe list', () => {
  const customRecipes = [
    { id: 'r1', name: 'R1', category: 'weapons', rarity: 'common' },
    { id: 'r2', name: 'R2', category: 'weapons', rarity: 'rare' }
  ];
  const filtered = recipeCategoryService.filterRecipes({ rarity: 'common' }, customRecipes);
  assert.strictEqual(filtered.length, 1);
  assert.strictEqual(filtered[0].id, 'r1');
});

// ============================================
// Statistics Tests
// ============================================

console.log('\n--- Statistics Tests ---');

test('getRecipeCountByCategory should return counts', () => {
  const counts = recipeCategoryService.getRecipeCountByCategory();
  assert.ok(typeof counts === 'object');
  assert.strictEqual(counts['weapons'], 2);
  assert.strictEqual(counts['armor'], 2);
  assert.strictEqual(counts['consumables'], 2);
  assert.strictEqual(counts['jewelry'], 1);
  assert.strictEqual(counts['enchanting'], 1);
});

test('getKnownRecipeCountByCategory should return known counts', () => {
  const counts = recipeCategoryService.getKnownRecipeCountByCategory(1);
  assert.ok(typeof counts === 'object');
  assert.strictEqual(counts['weapons'], 1);
  assert.strictEqual(counts['consumables'], 1);
  assert.strictEqual(counts['jewelry'], 1);
  assert.strictEqual(counts['armor'], 0);
});

test('getCategoryStatistics should return stats for all categories', () => {
  const stats = recipeCategoryService.getCategoryStatistics();
  assert.ok(Array.isArray(stats));
  assert.strictEqual(stats.length, 8);

  // Check that each stat has expected properties
  for (const stat of stats) {
    assert.ok(stat.id);
    assert.ok(stat.name);
    assert.ok(typeof stat.totalRecipes === 'number');
  }
});

test('getCategoryStatistics should include known counts when characterId provided', () => {
  const stats = recipeCategoryService.getCategoryStatistics(1);

  const weaponsStat = stats.find(s => s.id === 'weapons');
  assert.ok(weaponsStat);
  assert.strictEqual(weaponsStat.totalRecipes, 2);
  assert.strictEqual(weaponsStat.knownRecipes, 1);
  assert.strictEqual(weaponsStat.completionPercent, 50);
});

test('getCategoryStatistics should return sorted by sortOrder', () => {
  const stats = recipeCategoryService.getCategoryStatistics();

  for (let i = 1; i < stats.length; i++) {
    assert.ok(stats[i].sortOrder >= stats[i - 1].sortOrder);
  }
});

test('getTotalRecipeCount should return total count', () => {
  const count = recipeCategoryService.getTotalRecipeCount();
  assert.strictEqual(count, 8);
});

test('getTotalRecipeCount should count custom recipe list', () => {
  const customRecipes = [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }];
  const count = recipeCategoryService.getTotalRecipeCount(customRecipes);
  assert.strictEqual(count, 3);
});

test('getLargestCategory should return category with most recipes', () => {
  const largest = recipeCategoryService.getLargestCategory();
  assert.ok(largest);
  assert.ok(largest.id);
  assert.ok(typeof largest.recipeCount === 'number');
  assert.ok(largest.recipeCount >= 2);
});

test('getLargestCategory should work with custom recipe list', () => {
  const customRecipes = [
    { id: 'r1', category: 'armor' },
    { id: 'r2', category: 'armor' },
    { id: 'r3', category: 'armor' },
    { id: 'r4', category: 'weapons' }
  ];
  const largest = recipeCategoryService.getLargestCategory(customRecipes);
  assert.ok(largest);
  assert.strictEqual(largest.id, 'armor');
  assert.strictEqual(largest.recipeCount, 3);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n--- Formatting Tests ---');

test('formatCategory should format with icon by default', () => {
  const formatted = recipeCategoryService.formatCategory('weapons');
  assert.ok(formatted.includes('⚔️'));
  assert.ok(formatted.includes('Weapons'));
});

test('formatCategory should format with text icon when requested', () => {
  const formatted = recipeCategoryService.formatCategory('weapons', { useTextIcon: true });
  assert.ok(formatted.includes('[W]'));
  assert.ok(formatted.includes('Weapons'));
});

test('formatCategory should include description when requested', () => {
  const formatted = recipeCategoryService.formatCategory('weapons', { showDescription: true });
  assert.ok(formatted.includes('Weapons'));
  assert.ok(formatted.includes(':'));
});

test('formatCategory should omit icon when requested', () => {
  const formatted = recipeCategoryService.formatCategory('weapons', { showIcon: false });
  assert.ok(!formatted.includes('⚔️'));
  assert.ok(formatted.includes('Weapons'));
});

test('formatCategory should return ID for invalid category', () => {
  const formatted = recipeCategoryService.formatCategory('invalid');
  assert.strictEqual(formatted, 'invalid');
});

test('formatCategoryList should return formatted list', () => {
  const list = recipeCategoryService.formatCategoryList();
  assert.ok(list.includes('Recipe Categories'));
  assert.ok(list.includes('Weapons'));
  assert.ok(list.includes('Armor'));
  assert.ok(list.includes('Consumables'));
});

test('formatCategoryList should use text icons when requested', () => {
  const list = recipeCategoryService.formatCategoryList({ useTextIcon: true });
  assert.ok(list.includes('[W]'));
  assert.ok(list.includes('[A]'));
});

test('formatCategoryStatistics should format stats without characterId', () => {
  const stats = recipeCategoryService.formatCategoryStatistics();
  assert.ok(stats.includes('Recipe Categories'));
  assert.ok(stats.includes('Weapons'));
  assert.ok(stats.includes('recipes'));
});

test('formatCategoryStatistics should format stats with characterId', () => {
  const stats = recipeCategoryService.formatCategoryStatistics(1);
  assert.ok(stats.includes('Recipe Categories'));
  assert.ok(stats.includes('/'));  // Shows known/total format
});

test('formatCategoryStatistics should show progress bar when enabled', () => {
  const stats = recipeCategoryService.formatCategoryStatistics(1, { showProgress: true });
  assert.ok(stats.includes('['));  // Progress bar character
  assert.ok(stats.includes('%'));
});

test('createProgressBar should create valid progress bar', () => {
  const bar0 = recipeCategoryService.createProgressBar(0, 10);
  assert.ok(bar0.startsWith('['));
  assert.ok(bar0.endsWith(']'));
  assert.strictEqual(bar0.length, 12);  // [ + 10 chars + ]

  const bar50 = recipeCategoryService.createProgressBar(50, 10);
  assert.ok(bar50.includes('█'));
  assert.ok(bar50.includes('░'));

  const bar100 = recipeCategoryService.createProgressBar(100, 10);
  assert.ok(!bar100.includes('░'));
});

test('formatRecipesByCategory should group and format recipes', () => {
  const allRecipes = mockRecipeDiscoveryService.getAllRecipes();
  const formatted = recipeCategoryService.formatRecipesByCategory(allRecipes);

  assert.ok(formatted.includes('Weapons'));
  assert.ok(formatted.includes('Armor'));
  assert.ok(formatted.includes('Consumables'));
  assert.ok(formatted.includes('Iron Sword'));
  assert.ok(formatted.includes('Healing Potion'));
});

test('formatRecipesByCategory should show rarity symbols', () => {
  const recipes = [
    { id: 'r1', name: 'Common Item', category: 'weapons', rarity: 'common' },
    { id: 'r2', name: 'Rare Item', category: 'weapons', rarity: 'rare' }
  ];
  const formatted = recipeCategoryService.formatRecipesByCategory(recipes, { showRarity: true });

  assert.ok(formatted.includes('Common Item'));
  assert.ok(formatted.includes('Rare Item'));
  assert.ok(formatted.includes('*'));  // Rare symbol
});

test('formatRecipesByCategory should hide rarity when requested', () => {
  const recipes = [
    { id: 'r1', name: 'Test Item', category: 'weapons', rarity: 'rare' }
  ];
  const formatted = recipeCategoryService.formatRecipesByCategory(recipes, { showRarity: false });
  assert.ok(formatted.includes('Test Item'));
});

// ============================================
// Category Suggestion Tests
// ============================================

console.log('\n--- Category Suggestion Tests ---');

test('suggestCategoryForRecipe should return existing category', () => {
  const recipe = { id: 'r1', name: 'Test', category: 'weapons' };
  const suggestion = recipeCategoryService.suggestCategoryForRecipe(recipe);
  assert.strictEqual(suggestion, 'weapons');
});

test('suggestCategoryForRecipe should suggest based on item name', () => {
  const recipe = { id: 'r1', name: 'Iron Sword', outputItemId: 'iron_sword' };
  const suggestion = recipeCategoryService.suggestCategoryForRecipe(recipe);
  assert.strictEqual(suggestion, 'weapons');
});

test('suggestCategoryForRecipe should suggest based on potion in name', () => {
  const recipe = { id: 'r1', name: 'Healing Potion', outputItemId: 'healing_potion' };
  const suggestion = recipeCategoryService.suggestCategoryForRecipe(recipe);
  assert.strictEqual(suggestion, 'consumables');
});

test('suggestCategoryForRecipe should return null for null recipe', () => {
  assert.strictEqual(recipeCategoryService.suggestCategoryForRecipe(null), null);
});

test('validateRecipeCategory should return valid for valid category', () => {
  const recipe = { id: 'r1', name: 'Test', category: 'weapons' };
  const result = recipeCategoryService.validateRecipeCategory(recipe);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.category, 'weapons');
});

test('validateRecipeCategory should return invalid for missing category', () => {
  const recipe = { id: 'r1', name: 'Test' };
  const result = recipeCategoryService.validateRecipeCategory(recipe);
  assert.strictEqual(result.isValid, false);
  assert.ok(result.error.includes('no category'));
});

test('validateRecipeCategory should return invalid for invalid category', () => {
  const recipe = { id: 'r1', name: 'Test', category: 'invalid_category' };
  const result = recipeCategoryService.validateRecipeCategory(recipe);
  assert.strictEqual(result.isValid, false);
  assert.ok(result.error.includes('Invalid category'));
});

test('validateRecipeCategory should return invalid for null recipe', () => {
  const result = recipeCategoryService.validateRecipeCategory(null);
  assert.strictEqual(result.isValid, false);
  assert.ok(result.error);
});

test('validateRecipeCategory should include suggestion when invalid', () => {
  const recipe = { id: 'r1', name: 'Iron Sword', outputItemId: 'iron_sword' };
  const result = recipeCategoryService.validateRecipeCategory(recipe);
  assert.strictEqual(result.isValid, false);
  assert.ok(result.suggestion);  // Should suggest weapons
});

// ============================================
// Edge Cases
// ============================================

console.log('\n--- Edge Case Tests ---');

test('should handle empty recipe list in groupRecipesByCategory', () => {
  const grouped = recipeCategoryService.groupRecipesByCategory([]);
  assert.ok(typeof grouped === 'object');
  assert.strictEqual(grouped['weapons'].length, 0);
  assert.strictEqual(grouped['uncategorized'].length, 0);
});

test('should handle character with no known recipes', () => {
  const recipes = recipeCategoryService.getKnownRecipesByCategory(999, 'weapons');
  assert.ok(Array.isArray(recipes));
  assert.strictEqual(recipes.length, 0);
});

test('should handle case insensitivity in category resolution', () => {
  assert.strictEqual(recipeCategoryService.resolveCategoryId('WEAPONS'), 'weapons');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('Armor'), 'armor');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('ARMOUR'), 'armor');
});

test('should handle whitespace in category resolution', () => {
  assert.strictEqual(recipeCategoryService.resolveCategoryId('  weapons  '), 'weapons');
  assert.strictEqual(recipeCategoryService.resolveCategoryId('\tarmor\n'), 'armor');
});

test('should handle recipes with missing skillLevelRequired in filter', () => {
  const recipes = [
    { id: 'r1', category: 'weapons' },
    { id: 'r2', category: 'weapons', skillLevelRequired: 10 }
  ];
  const filtered = recipeCategoryService.filterRecipes({ maxSkillLevel: 5 }, recipes);
  assert.strictEqual(filtered.length, 1);
  assert.strictEqual(filtered[0].id, 'r1');  // skillLevelRequired defaults to 1
});

test('should not include uncategorized in getLargestCategory result', () => {
  const recipes = [
    { id: 'r1' },  // uncategorized
    { id: 'r2' },  // uncategorized
    { id: 'r3' },  // uncategorized
    { id: 'r4', category: 'weapons' }
  ];
  const largest = recipeCategoryService.getLargestCategory(recipes);
  assert.ok(largest);
  assert.strictEqual(largest.id, 'weapons');
  assert.strictEqual(largest.recipeCount, 1);
});

// ============================================
// Module Export Tests
// ============================================

console.log('\n--- Module Export Tests ---');

test('module should export all expected functions', () => {
  // Constants
  assert.ok(recipeCategoryService.CATEGORIES);
  assert.ok(recipeCategoryService.CATEGORY_METADATA);
  assert.ok(recipeCategoryService.CATEGORY_ALIASES);

  // Category lookup
  assert.ok(typeof recipeCategoryService.getAllCategoryIds === 'function');
  assert.ok(typeof recipeCategoryService.getAllCategories === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryById === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryByName === 'function');
  assert.ok(typeof recipeCategoryService.resolveCategoryId === 'function');
  assert.ok(typeof recipeCategoryService.isValidCategory === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryDisplayName === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryDescription === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryIcon === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryRelatedSkills === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryAliases === 'function');

  // Recipe filtering
  assert.ok(typeof recipeCategoryService.getRecipesByCategory === 'function');
  assert.ok(typeof recipeCategoryService.getKnownRecipesByCategory === 'function');
  assert.ok(typeof recipeCategoryService.groupRecipesByCategory === 'function');
  assert.ok(typeof recipeCategoryService.getKnownRecipesGroupedByCategory === 'function');
  assert.ok(typeof recipeCategoryService.filterRecipes === 'function');

  // Statistics
  assert.ok(typeof recipeCategoryService.getRecipeCountByCategory === 'function');
  assert.ok(typeof recipeCategoryService.getKnownRecipeCountByCategory === 'function');
  assert.ok(typeof recipeCategoryService.getCategoryStatistics === 'function');
  assert.ok(typeof recipeCategoryService.getTotalRecipeCount === 'function');
  assert.ok(typeof recipeCategoryService.getLargestCategory === 'function');

  // Formatting
  assert.ok(typeof recipeCategoryService.formatCategory === 'function');
  assert.ok(typeof recipeCategoryService.formatCategoryList === 'function');
  assert.ok(typeof recipeCategoryService.formatCategoryStatistics === 'function');
  assert.ok(typeof recipeCategoryService.createProgressBar === 'function');
  assert.ok(typeof recipeCategoryService.formatRecipesByCategory === 'function');

  // Category suggestions
  assert.ok(typeof recipeCategoryService.suggestCategoryForRecipe === 'function');
  assert.ok(typeof recipeCategoryService.validateRecipeCategory === 'function');
});

// ============================================
// Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
