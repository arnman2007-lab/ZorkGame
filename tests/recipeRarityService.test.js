/**
 * Tests for Recipe Rarity Service
 * Tests rarity metadata, filtering, comparison, bonuses, and formatting functions
 */

const assert = require('assert');

// Mock the recipeDiscoveryService
const mockRecipeDiscoveryService = {
  RECIPE_RARITY: {
    COMMON: 'common',
    UNCOMMON: 'uncommon',
    RARE: 'rare',
    EPIC: 'epic',
    LEGENDARY: 'legendary'
  },

  RARITY_DROP_CHANCES: {
    common: 0.15,
    uncommon: 0.08,
    rare: 0.03,
    epic: 0.01,
    legendary: 0.002
  },

  RARITY_PRICE_MULTIPLIERS: {
    common: 1,
    uncommon: 3,
    rare: 10,
    epic: 50,
    legendary: 250
  },

  mockRecipes: [
    {
      id: 'recipe_iron_dagger',
      name: 'Recipe: Iron Dagger',
      rarity: 'common',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 1
    },
    {
      id: 'recipe_healing_potion',
      name: 'Recipe: Healing Potion',
      rarity: 'common',
      skillRequired: 'alchemy',
      skillLevelRequired: 1
    },
    {
      id: 'recipe_iron_sword',
      name: 'Recipe: Iron Sword',
      rarity: 'uncommon',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 10
    },
    {
      id: 'recipe_mana_potion',
      name: 'Recipe: Mana Potion',
      rarity: 'uncommon',
      skillRequired: 'alchemy',
      skillLevelRequired: 15
    },
    {
      id: 'recipe_steel_sword',
      name: 'Recipe: Steel Sword',
      rarity: 'rare',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 25
    },
    {
      id: 'recipe_silver_amulet',
      name: 'Recipe: Silver Amulet',
      rarity: 'rare',
      skillRequired: 'jewelcrafting',
      skillLevelRequired: 20
    },
    {
      id: 'recipe_flamebrand_sword',
      name: 'Recipe: Flamebrand Sword',
      rarity: 'epic',
      skillRequired: 'blacksmithing',
      skillLevelRequired: 50
    },
    {
      id: 'recipe_elixir_of_immortality',
      name: 'Recipe: Elixir of Immortality',
      rarity: 'legendary',
      skillRequired: 'alchemy',
      skillLevelRequired: 75
    }
  ],

  mockKnownRecipes: {
    '1': ['recipe_iron_dagger', 'recipe_healing_potion', 'recipe_iron_sword'],
    '2': ['recipe_steel_sword', 'recipe_flamebrand_sword']
  },

  getAllRecipes() {
    return [...this.mockRecipes];
  },

  getRecipesByRarity(rarity) {
    return this.mockRecipes.filter(r => r.rarity === rarity);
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
const recipeRarityService = require('../server/services/recipeRarityService');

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

console.log('=== Recipe Rarity Service Tests ===\n');

// ============================================
// Constants Tests
// ============================================

console.log('--- Constants ---');

test('RARITIES contains all five tiers', () => {
  assert.strictEqual(recipeRarityService.RARITIES.COMMON, 'common');
  assert.strictEqual(recipeRarityService.RARITIES.UNCOMMON, 'uncommon');
  assert.strictEqual(recipeRarityService.RARITIES.RARE, 'rare');
  assert.strictEqual(recipeRarityService.RARITIES.EPIC, 'epic');
  assert.strictEqual(recipeRarityService.RARITIES.LEGENDARY, 'legendary');
});

test('RARITY_ORDER is sorted from lowest to highest', () => {
  const order = recipeRarityService.RARITY_ORDER;
  assert.strictEqual(order[0], 'common');
  assert.strictEqual(order[1], 'uncommon');
  assert.strictEqual(order[2], 'rare');
  assert.strictEqual(order[3], 'epic');
  assert.strictEqual(order[4], 'legendary');
  assert.strictEqual(order.length, 5);
});

test('RARITY_METADATA contains all five rarities', () => {
  const metadata = recipeRarityService.RARITY_METADATA;
  assert.ok(metadata['common']);
  assert.ok(metadata['uncommon']);
  assert.ok(metadata['rare']);
  assert.ok(metadata['epic']);
  assert.ok(metadata['legendary']);
});

test('RARITY_ALIASES maps various inputs to rarity IDs', () => {
  const aliases = recipeRarityService.RARITY_ALIASES;
  assert.strictEqual(aliases['white'], 'common');
  assert.strictEqual(aliases['green'], 'uncommon');
  assert.strictEqual(aliases['blue'], 'rare');
  assert.strictEqual(aliases['purple'], 'epic');
  assert.strictEqual(aliases['orange'], 'legendary');
});

// ============================================
// Rarity Lookup Tests
// ============================================

console.log('\n--- Rarity Lookup ---');

test('getAllRarityIds returns array of rarity IDs in order', () => {
  const ids = recipeRarityService.getAllRarityIds();
  assert.strictEqual(ids.length, 5);
  assert.strictEqual(ids[0], 'common');
  assert.strictEqual(ids[4], 'legendary');
});

test('getAllRarities returns array of rarity metadata sorted by sortOrder', () => {
  const rarities = recipeRarityService.getAllRarities();
  assert.strictEqual(rarities.length, 5);
  assert.strictEqual(rarities[0].id, 'common');
  assert.strictEqual(rarities[0].sortOrder, 1);
  assert.strictEqual(rarities[4].id, 'legendary');
  assert.strictEqual(rarities[4].sortOrder, 5);
});

test('getRarityById returns correct rarity metadata', () => {
  const common = recipeRarityService.getRarityById('common');
  assert.strictEqual(common.id, 'common');
  assert.strictEqual(common.displayName, 'Common');
  assert.strictEqual(common.colorName, 'gray');

  const legendary = recipeRarityService.getRarityById('legendary');
  assert.strictEqual(legendary.id, 'legendary');
  assert.strictEqual(legendary.displayName, 'Legendary');
  assert.strictEqual(legendary.colorName, 'orange');
});

test('getRarityById returns null for invalid input', () => {
  assert.strictEqual(recipeRarityService.getRarityById(null), null);
  assert.strictEqual(recipeRarityService.getRarityById(''), null);
  assert.strictEqual(recipeRarityService.getRarityById('invalid'), null);
  assert.strictEqual(recipeRarityService.getRarityById(123), null);
});

test('getRarityByName resolves aliases', () => {
  const green = recipeRarityService.getRarityByName('green');
  assert.strictEqual(green.id, 'uncommon');

  const purple = recipeRarityService.getRarityByName('purple');
  assert.strictEqual(purple.id, 'epic');

  const artifact = recipeRarityService.getRarityByName('artifact');
  assert.strictEqual(artifact.id, 'legendary');
});

test('getRarityByName returns null for invalid input', () => {
  assert.strictEqual(recipeRarityService.getRarityByName(null), null);
  assert.strictEqual(recipeRarityService.getRarityByName('bogus'), null);
});

test('resolveRarityId normalizes input to rarity ID', () => {
  assert.strictEqual(recipeRarityService.resolveRarityId('COMMON'), 'common');
  assert.strictEqual(recipeRarityService.resolveRarityId('Green'), 'uncommon');
  assert.strictEqual(recipeRarityService.resolveRarityId('  rare  '), 'rare');
  assert.strictEqual(recipeRarityService.resolveRarityId('LEGENDARY'), 'legendary');
});

test('resolveRarityId returns null for invalid input', () => {
  assert.strictEqual(recipeRarityService.resolveRarityId(null), null);
  assert.strictEqual(recipeRarityService.resolveRarityId(''), null);
  assert.strictEqual(recipeRarityService.resolveRarityId('unknown'), null);
});

test('isValidRarity returns true for valid rarities and aliases', () => {
  assert.strictEqual(recipeRarityService.isValidRarity('common'), true);
  assert.strictEqual(recipeRarityService.isValidRarity('GREEN'), true);
  assert.strictEqual(recipeRarityService.isValidRarity('mythic'), true);
  assert.strictEqual(recipeRarityService.isValidRarity('invalid'), false);
});

test('getRarityDisplayName returns proper display name', () => {
  assert.strictEqual(recipeRarityService.getRarityDisplayName('common'), 'Common');
  assert.strictEqual(recipeRarityService.getRarityDisplayName('legendary'), 'Legendary');
  assert.strictEqual(recipeRarityService.getRarityDisplayName('invalid'), 'invalid');
});

test('getRarityDescription returns proper description', () => {
  const desc = recipeRarityService.getRarityDescription('legendary');
  assert.ok(desc.includes('Extremely rare'));
});

test('getRarityIcon returns icon or text icon', () => {
  assert.strictEqual(recipeRarityService.getRarityIcon('common'), '○');
  assert.strictEqual(recipeRarityService.getRarityIcon('legendary'), '★');
  assert.strictEqual(recipeRarityService.getRarityIcon('rare', true), '[R]');
});

test('getRaritySymbol returns list symbol', () => {
  assert.strictEqual(recipeRarityService.getRaritySymbol('common'), ' ');
  assert.strictEqual(recipeRarityService.getRaritySymbol('uncommon'), '+');
  assert.strictEqual(recipeRarityService.getRaritySymbol('legendary'), '★');
});

test('getRarityColor returns hex or color name', () => {
  assert.strictEqual(recipeRarityService.getRarityColor('common'), '#9d9d9d');
  assert.strictEqual(recipeRarityService.getRarityColor('legendary'), '#ff8000');
  assert.strictEqual(recipeRarityService.getRarityColor('rare', false), 'blue');
});

test('getRarityAliases returns all aliases for a rarity', () => {
  const commonAliases = recipeRarityService.getRarityAliases('common');
  assert.ok(commonAliases.includes('common'));
  assert.ok(commonAliases.includes('white'));
  assert.ok(commonAliases.includes('gray'));
  assert.ok(commonAliases.includes('basic'));
});

// ============================================
// Rarity Comparison Tests
// ============================================

console.log('\n--- Rarity Comparison ---');

test('getRaritySortOrder returns correct order index', () => {
  assert.strictEqual(recipeRarityService.getRaritySortOrder('common'), 0);
  assert.strictEqual(recipeRarityService.getRaritySortOrder('uncommon'), 1);
  assert.strictEqual(recipeRarityService.getRaritySortOrder('rare'), 2);
  assert.strictEqual(recipeRarityService.getRaritySortOrder('epic'), 3);
  assert.strictEqual(recipeRarityService.getRaritySortOrder('legendary'), 4);
  assert.strictEqual(recipeRarityService.getRaritySortOrder('invalid'), -1);
});

test('compareRarities returns correct comparison result', () => {
  assert.strictEqual(recipeRarityService.compareRarities('common', 'rare'), -1);
  assert.strictEqual(recipeRarityService.compareRarities('rare', 'common'), 1);
  assert.strictEqual(recipeRarityService.compareRarities('epic', 'epic'), 0);
  assert.strictEqual(recipeRarityService.compareRarities('legendary', 'common'), 1);
});

test('isRarityAtLeast checks minimum rarity', () => {
  assert.strictEqual(recipeRarityService.isRarityAtLeast('rare', 'common'), true);
  assert.strictEqual(recipeRarityService.isRarityAtLeast('rare', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityAtLeast('rare', 'epic'), false);
  assert.strictEqual(recipeRarityService.isRarityAtLeast('legendary', 'common'), true);
});

test('isRarityAtMost checks maximum rarity', () => {
  assert.strictEqual(recipeRarityService.isRarityAtMost('common', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityAtMost('rare', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityAtMost('epic', 'rare'), false);
  assert.strictEqual(recipeRarityService.isRarityAtMost('common', 'legendary'), true);
});

test('isRarityBetween checks range (inclusive)', () => {
  assert.strictEqual(recipeRarityService.isRarityBetween('uncommon', 'common', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityBetween('common', 'common', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityBetween('rare', 'common', 'rare'), true);
  assert.strictEqual(recipeRarityService.isRarityBetween('epic', 'common', 'rare'), false);
  assert.strictEqual(recipeRarityService.isRarityBetween('legendary', 'rare', 'legendary'), true);
});

test('getNextRarity returns next tier', () => {
  assert.strictEqual(recipeRarityService.getNextRarity('common'), 'uncommon');
  assert.strictEqual(recipeRarityService.getNextRarity('rare'), 'epic');
  assert.strictEqual(recipeRarityService.getNextRarity('legendary'), null);
  assert.strictEqual(recipeRarityService.getNextRarity('invalid'), null);
});

test('getPreviousRarity returns previous tier', () => {
  assert.strictEqual(recipeRarityService.getPreviousRarity('legendary'), 'epic');
  assert.strictEqual(recipeRarityService.getPreviousRarity('rare'), 'uncommon');
  assert.strictEqual(recipeRarityService.getPreviousRarity('common'), null);
  assert.strictEqual(recipeRarityService.getPreviousRarity('invalid'), null);
});

// ============================================
// Recipe Filtering Tests
// ============================================

console.log('\n--- Recipe Filtering ---');

test('getRecipesByRarity returns recipes of specific rarity', () => {
  const common = recipeRarityService.getRecipesByRarity('common');
  assert.strictEqual(common.length, 2);
  assert.ok(common.every(r => r.rarity === 'common'));

  const rare = recipeRarityService.getRecipesByRarity('rare');
  assert.strictEqual(rare.length, 2);
});

test('getRecipesByRarity handles aliases', () => {
  const green = recipeRarityService.getRecipesByRarity('green');
  assert.strictEqual(green.length, 2);
  assert.ok(green.every(r => r.rarity === 'uncommon'));
});

test('getRecipesByRarity returns empty for invalid rarity', () => {
  const invalid = recipeRarityService.getRecipesByRarity('invalid');
  assert.strictEqual(invalid.length, 0);
});

test('getKnownRecipesByRarity returns known recipes of specific rarity', () => {
  const knownCommon = recipeRarityService.getKnownRecipesByRarity('1', 'common');
  assert.strictEqual(knownCommon.length, 2);

  const knownUncommon = recipeRarityService.getKnownRecipesByRarity('1', 'uncommon');
  assert.strictEqual(knownUncommon.length, 1);
});

test('groupRecipesByRarity groups recipes correctly', () => {
  const grouped = recipeRarityService.groupRecipesByRarity();
  assert.strictEqual(grouped['common'].length, 2);
  assert.strictEqual(grouped['uncommon'].length, 2);
  assert.strictEqual(grouped['rare'].length, 2);
  assert.strictEqual(grouped['epic'].length, 1);
  assert.strictEqual(grouped['legendary'].length, 1);
});

test('groupRecipesByRarity handles custom recipe list', () => {
  const recipes = [
    { id: 'r1', name: 'R1', rarity: 'rare' },
    { id: 'r2', name: 'R2', rarity: 'rare' },
    { id: 'r3', name: 'R3', rarity: 'epic' }
  ];
  const grouped = recipeRarityService.groupRecipesByRarity(recipes);
  assert.strictEqual(grouped['rare'].length, 2);
  assert.strictEqual(grouped['epic'].length, 1);
  assert.strictEqual(grouped['common'].length, 0);
});

test('getRecipesAtLeastRarity filters by minimum rarity', () => {
  const rareOrBetter = recipeRarityService.getRecipesAtLeastRarity('rare');
  assert.strictEqual(rareOrBetter.length, 4); // 2 rare + 1 epic + 1 legendary
  assert.ok(rareOrBetter.every(r =>
    ['rare', 'epic', 'legendary'].includes(r.rarity)
  ));
});

test('getRecipesAtMostRarity filters by maximum rarity', () => {
  const uncommonOrLess = recipeRarityService.getRecipesAtMostRarity('uncommon');
  assert.strictEqual(uncommonOrLess.length, 4); // 2 common + 2 uncommon
  assert.ok(uncommonOrLess.every(r =>
    ['common', 'uncommon'].includes(r.rarity)
  ));
});

test('getRecipesBetweenRarities filters by range', () => {
  const midRange = recipeRarityService.getRecipesBetweenRarities('uncommon', 'epic');
  assert.strictEqual(midRange.length, 5); // 2 uncommon + 2 rare + 1 epic
  assert.ok(midRange.every(r =>
    ['uncommon', 'rare', 'epic'].includes(r.rarity)
  ));
});

test('sortRecipesByRarity sorts ascending by default', () => {
  const recipes = [
    { id: 'r1', rarity: 'epic' },
    { id: 'r2', rarity: 'common' },
    { id: 'r3', rarity: 'rare' }
  ];
  const sorted = recipeRarityService.sortRecipesByRarity(recipes);
  assert.strictEqual(sorted[0].rarity, 'common');
  assert.strictEqual(sorted[1].rarity, 'rare');
  assert.strictEqual(sorted[2].rarity, 'epic');
});

test('sortRecipesByRarity can sort descending', () => {
  const recipes = [
    { id: 'r1', rarity: 'common' },
    { id: 'r2', rarity: 'legendary' },
    { id: 'r3', rarity: 'rare' }
  ];
  const sorted = recipeRarityService.sortRecipesByRarity(recipes, false);
  assert.strictEqual(sorted[0].rarity, 'legendary');
  assert.strictEqual(sorted[1].rarity, 'rare');
  assert.strictEqual(sorted[2].rarity, 'common');
});

// ============================================
// Statistics Tests
// ============================================

console.log('\n--- Statistics ---');

test('getRecipeCountByRarity counts recipes per rarity', () => {
  const counts = recipeRarityService.getRecipeCountByRarity();
  assert.strictEqual(counts['common'], 2);
  assert.strictEqual(counts['uncommon'], 2);
  assert.strictEqual(counts['rare'], 2);
  assert.strictEqual(counts['epic'], 1);
  assert.strictEqual(counts['legendary'], 1);
});

test('getKnownRecipeCountByRarity counts known recipes', () => {
  const counts = recipeRarityService.getKnownRecipeCountByRarity('1');
  assert.strictEqual(counts['common'], 2);
  assert.strictEqual(counts['uncommon'], 1);
  assert.strictEqual(counts['rare'], 0);
});

test('getRarityStatistics returns stats for all rarities', () => {
  const stats = recipeRarityService.getRarityStatistics();
  assert.strictEqual(stats.length, 5);
  assert.strictEqual(stats[0].id, 'common');
  assert.strictEqual(stats[0].totalRecipes, 2);
});

test('getRarityStatistics includes known counts when character provided', () => {
  const stats = recipeRarityService.getRarityStatistics('1');
  const commonStat = stats.find(s => s.id === 'common');
  assert.strictEqual(commonStat.totalRecipes, 2);
  assert.strictEqual(commonStat.knownRecipes, 2);
  assert.strictEqual(commonStat.completionPercent, 100);
});

test('getHighestRarity returns highest rarity from recipes', () => {
  const recipes = [
    { rarity: 'common' },
    { rarity: 'rare' },
    { rarity: 'uncommon' }
  ];
  const highest = recipeRarityService.getHighestRarity(recipes);
  assert.strictEqual(highest.id, 'rare');
});

test('getHighestRarity returns null for empty array', () => {
  assert.strictEqual(recipeRarityService.getHighestRarity([]), null);
  assert.strictEqual(recipeRarityService.getHighestRarity(null), null);
});

test('getLowestRarity returns lowest rarity from recipes', () => {
  const recipes = [
    { rarity: 'epic' },
    { rarity: 'rare' },
    { rarity: 'legendary' }
  ];
  const lowest = recipeRarityService.getLowestRarity(recipes);
  assert.strictEqual(lowest.id, 'rare');
});

// ============================================
// Crafting Bonus Tests
// ============================================

console.log('\n--- Crafting Bonuses ---');

test('getCraftingBonusChance returns correct bonus', () => {
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('common'), 0);
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('uncommon'), 0.05);
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('rare'), 0.10);
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('epic'), 0.15);
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('legendary'), 0.20);
});

test('getQualityBonus returns correct bonus', () => {
  assert.strictEqual(recipeRarityService.getQualityBonus('common'), 0);
  assert.strictEqual(recipeRarityService.getQualityBonus('rare'), 10);
  assert.strictEqual(recipeRarityService.getQualityBonus('legendary'), 35);
});

test('getExperienceMultiplier returns correct multiplier', () => {
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('common'), 1.0);
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('uncommon'), 1.25);
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('rare'), 1.5);
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('epic'), 2.0);
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('legendary'), 3.0);
});

test('getDropChance returns correct drop chance', () => {
  assert.strictEqual(recipeRarityService.getDropChance('common'), 0.15);
  assert.strictEqual(recipeRarityService.getDropChance('legendary'), 0.002);
});

test('getPriceMultiplier returns correct multiplier', () => {
  assert.strictEqual(recipeRarityService.getPriceMultiplier('common'), 1);
  assert.strictEqual(recipeRarityService.getPriceMultiplier('epic'), 50);
  assert.strictEqual(recipeRarityService.getPriceMultiplier('legendary'), 250);
});

test('calculateCraftingBonuses returns all bonuses for recipe', () => {
  const recipe = { rarity: 'rare', skillRequired: 'blacksmithing' };
  const bonuses = recipeRarityService.calculateCraftingBonuses(recipe, 10);

  assert.strictEqual(bonuses.bonusChance, 0.10);
  assert.strictEqual(bonuses.qualityBonus, 10);
  assert.strictEqual(bonuses.experienceMultiplier, 1.5);
  assert.ok(bonuses.effectiveBonusChance >= 0.10); // Base + skill bonus
});

test('calculateCraftingBonuses handles null recipe', () => {
  const bonuses = recipeRarityService.calculateCraftingBonuses(null);
  assert.strictEqual(bonuses.bonusChance, 0);
  assert.strictEqual(bonuses.experienceMultiplier, 1.0);
});

test('calculateCraftingBonuses caps effective bonus at 50%', () => {
  const recipe = { rarity: 'legendary' };
  const bonuses = recipeRarityService.calculateCraftingBonuses(recipe, 100);
  assert.ok(bonuses.effectiveBonusChance <= 0.50);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n--- Formatting ---');

test('formatRarity returns formatted string with icon', () => {
  const formatted = recipeRarityService.formatRarity('legendary');
  assert.ok(formatted.includes('★'));
  assert.ok(formatted.includes('Legendary'));
});

test('formatRarity uses text icon when requested', () => {
  const formatted = recipeRarityService.formatRarity('rare', { useTextIcon: true });
  assert.ok(formatted.includes('[R]'));
});

test('formatRarity includes description when requested', () => {
  const formatted = recipeRarityService.formatRarity('epic', { showDescription: true });
  assert.ok(formatted.includes('Epic'));
  assert.ok(formatted.includes('Very rare'));
});

test('formatRarityList returns all rarities formatted', () => {
  const list = recipeRarityService.formatRarityList();
  assert.ok(list.includes('Common'));
  assert.ok(list.includes('Uncommon'));
  assert.ok(list.includes('Rare'));
  assert.ok(list.includes('Epic'));
  assert.ok(list.includes('Legendary'));
});

test('formatRarityList can show bonuses', () => {
  const list = recipeRarityService.formatRarityList({ showBonuses: true });
  assert.ok(list.includes('Drop:'));
  assert.ok(list.includes('Price:'));
  assert.ok(list.includes('XP:'));
});

test('formatRarityStatistics shows recipe counts', () => {
  const stats = recipeRarityService.formatRarityStatistics();
  assert.ok(stats.includes('Common'));
  assert.ok(stats.includes('recipes'));
  assert.ok(stats.includes('Total:'));
});

test('formatRarityStatistics shows progress with character', () => {
  const stats = recipeRarityService.formatRarityStatistics('1', { showProgress: true });
  assert.ok(stats.includes('/'));
  assert.ok(stats.includes('%'));
});

test('createProgressBar creates correct bar', () => {
  assert.strictEqual(recipeRarityService.createProgressBar(0, 5), '[░░░░░]');
  assert.strictEqual(recipeRarityService.createProgressBar(100, 5), '[█████]');
  assert.strictEqual(recipeRarityService.createProgressBar(50, 10), '[█████░░░░░]');
});

test('formatRecipesByRarity groups and formats recipes', () => {
  const recipes = mockRecipeDiscoveryService.getAllRecipes();
  const formatted = recipeRarityService.formatRecipesByRarity(recipes);
  assert.ok(formatted.includes('Common'));
  assert.ok(formatted.includes('Legendary'));
  assert.ok(formatted.includes('Recipe:'));
});

test('formatRecipeNameWithRarity adds rarity prefix', () => {
  const recipe = { name: 'Test Recipe', rarity: 'rare' };
  const formatted = recipeRarityService.formatRecipeNameWithRarity(recipe);
  assert.ok(formatted.includes('●')); // Rare icon
  assert.ok(formatted.includes('Test Recipe'));
});

test('formatRecipeNameWithRarity handles text icon option', () => {
  const recipe = { name: 'Epic Item', rarity: 'epic' };
  const formatted = recipeRarityService.formatRecipeNameWithRarity(recipe, { useTextIcon: true });
  assert.ok(formatted.includes('[E]'));
  assert.ok(formatted.includes('Epic Item'));
});

test('formatRecipeNameWithRarity handles bracket option', () => {
  const recipe = { name: 'Common Item', rarity: 'common' };
  const formatted = recipeRarityService.formatRecipeNameWithRarity(recipe, {
    showIcon: false,
    showBrackets: true
  });
  assert.ok(formatted.includes('[Common]'));
});

// ============================================
// Edge Cases
// ============================================

console.log('\n--- Edge Cases ---');

test('handles recipes with no rarity', () => {
  const recipes = [{ id: 'no_rarity', name: 'No Rarity Recipe' }];
  const grouped = recipeRarityService.groupRecipesByRarity(recipes);
  assert.strictEqual(grouped['unknown'].length, 1);
});

test('handles empty recipe arrays', () => {
  const grouped = recipeRarityService.groupRecipesByRarity([]);
  assert.strictEqual(grouped['common'].length, 0);

  const counts = recipeRarityService.getRecipeCountByRarity([]);
  assert.strictEqual(counts['common'], 0);
});

test('handles case-insensitive rarity input', () => {
  assert.ok(recipeRarityService.isValidRarity('COMMON'));
  assert.ok(recipeRarityService.isValidRarity('Rare'));
  assert.ok(recipeRarityService.isValidRarity('LEGENDARY'));
});

test('handles trimming whitespace in input', () => {
  const rarity = recipeRarityService.resolveRarityId('  epic  ');
  assert.strictEqual(rarity, 'epic');
});

test('returns defaults for invalid rarity in bonus functions', () => {
  assert.strictEqual(recipeRarityService.getCraftingBonusChance('invalid'), 0);
  assert.strictEqual(recipeRarityService.getQualityBonus('invalid'), 0);
  assert.strictEqual(recipeRarityService.getExperienceMultiplier('invalid'), 1.0);
});

// ============================================
// Report Results
// ============================================

console.log('\n' + '='.repeat(40));
console.log(`Tests: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log('='.repeat(40));

if (failed > 0) {
  process.exit(1);
}
