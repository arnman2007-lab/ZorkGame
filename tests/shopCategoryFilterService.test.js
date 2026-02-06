/**
 * Tests for Shop Category Filter Service
 */

const shopCategoryFilterService = require('../server/services/shopCategoryFilterService');

// Track test results
let passed = 0;
let failed = 0;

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

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Reset before tests
shopCategoryFilterService.reset();

console.log('\n=== Shop Category Filter Service Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports CATEGORIES constant', () => {
  assert(typeof shopCategoryFilterService.CATEGORIES === 'object');
  assert(shopCategoryFilterService.CATEGORIES.WEAPON === 'weapon');
  assert(shopCategoryFilterService.CATEGORIES.ARMOR === 'armor');
  assert(shopCategoryFilterService.CATEGORIES.POTION === 'potion');
});

test('module exports CATEGORY_SYNONYMS constant', () => {
  assert(typeof shopCategoryFilterService.CATEGORY_SYNONYMS === 'object');
  assert(shopCategoryFilterService.CATEGORY_SYNONYMS['weapons'] === 'weapon');
  assert(shopCategoryFilterService.CATEGORY_SYNONYMS['potions'] === 'potion');
});

test('module exports CATEGORY_HIERARCHY constant', () => {
  assert(typeof shopCategoryFilterService.CATEGORY_HIERARCHY === 'object');
  assert(Array.isArray(shopCategoryFilterService.CATEGORY_HIERARCHY['equipment']));
  assert(shopCategoryFilterService.CATEGORY_HIERARCHY['equipment'].includes('weapon'));
});

test('module exports configure function', () => {
  assert(typeof shopCategoryFilterService.configure === 'function');
});

test('module exports getConfig function', () => {
  assert(typeof shopCategoryFilterService.getConfig === 'function');
});

test('module exports normalizeCategory function', () => {
  assert(typeof shopCategoryFilterService.normalizeCategory === 'function');
});

test('module exports resolveCategory function', () => {
  assert(typeof shopCategoryFilterService.resolveCategory === 'function');
});

test('module exports isValidCategory function', () => {
  assert(typeof shopCategoryFilterService.isValidCategory === 'function');
});

test('module exports filterItemsByCategory function', () => {
  assert(typeof shopCategoryFilterService.filterItemsByCategory === 'function');
});

test('module exports groupItemsByCategory function', () => {
  assert(typeof shopCategoryFilterService.groupItemsByCategory === 'function');
});

test('module exports formatCategory function', () => {
  assert(typeof shopCategoryFilterService.formatCategory === 'function');
});

test('module exports formatCategoryList function', () => {
  assert(typeof shopCategoryFilterService.formatCategoryList === 'function');
});

test('module exports reset function', () => {
  assert(typeof shopCategoryFilterService.reset === 'function');
});

// ==========================================
// Configuration Tests
// ==========================================

console.log('\n--- Configuration Tests ---');

test('getConfig returns default configuration', () => {
  shopCategoryFilterService.reset();
  const config = shopCategoryFilterService.getConfig();
  assert(config.enableFuzzyMatching === true);
  assert(config.fuzzyMatchThreshold === 0.7);
  assert(config.maxFuzzyDistance === 2);
  assert(config.caseSensitive === false);
});

test('configure updates configuration', () => {
  shopCategoryFilterService.configure({ enableFuzzyMatching: false });
  const config = shopCategoryFilterService.getConfig();
  assert(config.enableFuzzyMatching === false);
  shopCategoryFilterService.reset();
});

test('configure preserves unset options', () => {
  shopCategoryFilterService.configure({ fuzzyMatchThreshold: 0.5 });
  const config = shopCategoryFilterService.getConfig();
  assert(config.fuzzyMatchThreshold === 0.5);
  assert(config.enableFuzzyMatching === true); // preserved
  shopCategoryFilterService.reset();
});

// ==========================================
// normalizeCategory Tests
// ==========================================

console.log('\n--- normalizeCategory Tests ---');

test('normalizes standard category to itself', () => {
  const result = shopCategoryFilterService.normalizeCategory('weapon');
  assert(result.success === true);
  assert(result.normalized === 'weapon');
  assert(result.wasNormalized === false);
});

test('normalizes uppercase to lowercase', () => {
  const result = shopCategoryFilterService.normalizeCategory('WEAPON');
  assert(result.success === true);
  assert(result.normalized === 'weapon');
  assert(result.wasNormalized === true);
});

test('normalizes plural form to singular', () => {
  const result = shopCategoryFilterService.normalizeCategory('weapons');
  assert(result.success === true);
  assert(result.normalized === 'weapon');
  assert(result.wasNormalized === true);
  assert(result.wasSynonym === true);
});

test('normalizes synonym to standard category', () => {
  const result = shopCategoryFilterService.normalizeCategory('arms');
  assert(result.success === true);
  assert(result.normalized === 'weapon');
  assert(result.wasSynonym === true);
});

test('normalizes "potions" synonym', () => {
  const result = shopCategoryFilterService.normalizeCategory('potions');
  assert(result.success === true);
  assert(result.normalized === 'potion');
});

test('normalizes "elixirs" synonym', () => {
  const result = shopCategoryFilterService.normalizeCategory('elixirs');
  assert(result.success === true);
  assert(result.normalized === 'potion');
});

test('normalizes "armour" synonym (British spelling)', () => {
  const result = shopCategoryFilterService.normalizeCategory('armour');
  assert(result.success === true);
  assert(result.normalized === 'armor');
});

test('normalizes "mats" synonym', () => {
  const result = shopCategoryFilterService.normalizeCategory('mats');
  assert(result.success === true);
  assert(result.normalized === 'material');
});

test('handles whitespace', () => {
  const result = shopCategoryFilterService.normalizeCategory('  weapon  ');
  assert(result.success === true);
  assert(result.normalized === 'weapon');
});

test('fails for null input', () => {
  const result = shopCategoryFilterService.normalizeCategory(null);
  assert(result.success === false);
  assert(result.error === 'Invalid category input');
});

test('fails for undefined input', () => {
  const result = shopCategoryFilterService.normalizeCategory(undefined);
  assert(result.success === false);
});

test('fails for non-string input', () => {
  const result = shopCategoryFilterService.normalizeCategory(123);
  assert(result.success === false);
});

// ==========================================
// resolveCategory Tests
// ==========================================

console.log('\n--- resolveCategory Tests ---');

test('resolves standard category', () => {
  const result = shopCategoryFilterService.resolveCategory('weapon');
  assert(result.success === true);
  assert(Array.isArray(result.categories));
  assert(result.categories.length === 1);
  assert(result.categories[0] === 'weapon');
});

test('resolves synonym to standard category', () => {
  const result = shopCategoryFilterService.resolveCategory('blades');
  assert(result.success === true);
  assert(result.categories[0] === 'weapon');
});

test('resolves hierarchy parent to multiple categories', () => {
  const result = shopCategoryFilterService.resolveCategory('equipment');
  assert(result.success === true);
  assert(result.isHierarchy === true);
  assert(result.categories.includes('weapon'));
  assert(result.categories.includes('armor'));
  assert(result.categories.includes('accessory'));
});

test('resolves "combat" hierarchy', () => {
  const result = shopCategoryFilterService.resolveCategory('combat');
  assert(result.success === true);
  assert(result.isHierarchy === true);
  assert(result.categories.includes('weapon'));
  assert(result.categories.includes('armor'));
  assert(result.categories.includes('ammunition'));
});

test('resolves "consumables" hierarchy', () => {
  const result = shopCategoryFilterService.resolveCategory('consumables');
  assert(result.success === true);
  assert(result.isHierarchy === true);
  assert(result.categories.includes('potion'));
  assert(result.categories.includes('food'));
  assert(result.categories.includes('scroll'));
});

test('fuzzy matches typo "wepons" to "weapon"', () => {
  shopCategoryFilterService.reset();
  const result = shopCategoryFilterService.resolveCategory('wepon');
  assert(result.success === true);
  assert(result.isFuzzyMatch === true);
  assert(result.categories[0] === 'weapon');
});

test('fuzzy matches typo "armr" to "armor"', () => {
  const result = shopCategoryFilterService.resolveCategory('armr');
  assert(result.success === true);
  assert(result.isFuzzyMatch === true);
  assert(result.categories[0] === 'armor');
});

test('fails for completely invalid category', () => {
  const result = shopCategoryFilterService.resolveCategory('xyzabc123');
  assert(result.success === false);
  assert(result.error === 'Unknown category');
  assert(Array.isArray(result.suggestions));
});

test('fails for empty string', () => {
  const result = shopCategoryFilterService.resolveCategory('');
  assert(result.success === false);
  assert(result.error === 'Empty category');
});

test('fails for null input', () => {
  const result = shopCategoryFilterService.resolveCategory(null);
  assert(result.success === false);
});

test('provides suggestions for unknown category', () => {
  const result = shopCategoryFilterService.resolveCategory('unknowncat');
  assert(result.success === false);
  assert(Array.isArray(result.suggestions));
  assert(result.suggestions.length > 0);
});

// ==========================================
// isValidCategory Tests
// ==========================================

console.log('\n--- isValidCategory Tests ---');

test('returns true for standard category', () => {
  assert(shopCategoryFilterService.isValidCategory('weapon') === true);
});

test('returns true for synonym', () => {
  assert(shopCategoryFilterService.isValidCategory('potions') === true);
});

test('returns true for hierarchy parent', () => {
  assert(shopCategoryFilterService.isValidCategory('equipment') === true);
});

test('returns true for fuzzy-matchable typo', () => {
  assert(shopCategoryFilterService.isValidCategory('wepon') === true);
});

test('returns false for completely invalid', () => {
  assert(shopCategoryFilterService.isValidCategory('xyzabc123') === false);
});

test('returns false for empty string', () => {
  assert(shopCategoryFilterService.isValidCategory('') === false);
});

test('returns false for null', () => {
  assert(shopCategoryFilterService.isValidCategory(null) === false);
});

// ==========================================
// getStandardCategories Tests
// ==========================================

console.log('\n--- getStandardCategories Tests ---');

test('returns array of standard categories', () => {
  const categories = shopCategoryFilterService.getStandardCategories();
  assert(Array.isArray(categories));
  assert(categories.includes('weapon'));
  assert(categories.includes('armor'));
  assert(categories.includes('potion'));
  assert(categories.includes('material'));
});

test('returns more than 10 categories', () => {
  const categories = shopCategoryFilterService.getStandardCategories();
  assert(categories.length >= 10);
});

// ==========================================
// Synonym Management Tests
// ==========================================

console.log('\n--- Synonym Management Tests ---');

test('addSynonym adds new synonym', () => {
  shopCategoryFilterService.reset();
  const added = shopCategoryFilterService.addSynonym('blade', 'weapon');
  assert(added === true);
  const result = shopCategoryFilterService.resolveCategory('blade');
  assert(result.success === true);
  assert(result.categories[0] === 'weapon');
});

test('addSynonym fails for invalid synonym', () => {
  const added = shopCategoryFilterService.addSynonym(null, 'weapon');
  assert(added === false);
});

test('addSynonym fails for invalid category', () => {
  const added = shopCategoryFilterService.addSynonym('test', 'invalidcat');
  assert(added === false);
});

test('removeSynonym removes synonym', () => {
  shopCategoryFilterService.addSynonym('customsynonym', 'weapon');
  const removed = shopCategoryFilterService.removeSynonym('customsynonym');
  assert(removed === true);
});

test('removeSynonym returns false for non-existent synonym', () => {
  const removed = shopCategoryFilterService.removeSynonym('nonexistent');
  assert(removed === false);
});

// ==========================================
// filterItemsByCategory Tests
// ==========================================

console.log('\n--- filterItemsByCategory Tests ---');

const testItems = [
  { id: 1, name: 'Sword', category: 'weapon' },
  { id: 2, name: 'Axe', category: 'weapon' },
  { id: 3, name: 'Shield', category: 'armor' },
  { id: 4, name: 'Helmet', category: 'armor' },
  { id: 5, name: 'Health Potion', category: 'potion' },
  { id: 6, name: 'Mana Potion', category: 'potion' },
  { id: 7, name: 'Iron Ore', category: 'material' },
  { id: 8, name: 'Mystery Item', category: null }
];

test('filters items by standard category', () => {
  shopCategoryFilterService.reset();
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, 'weapon');
  assert(result.success === true);
  assert(result.filteredCount === 2);
  assert(result.items[0].name === 'Sword');
  assert(result.items[1].name === 'Axe');
});

test('filters items by synonym', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, 'potions');
  assert(result.success === true);
  assert(result.filteredCount === 2);
  assert(result.items[0].name === 'Health Potion');
});

test('filters items by hierarchy', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, 'combat');
  assert(result.success === true);
  // combat = weapon + armor + ammunition
  assert(result.filteredCount === 4); // 2 weapons + 2 armor
  assert(result.isHierarchy === true);
});

test('returns all items when no category provided', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, null);
  assert(result.success === true);
  assert(result.filteredCount === testItems.length);
});

test('returns empty array for invalid category', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, 'xyzabc123');
  assert(result.success === false);
  assert(result.filteredCount === 0);
  assert(Array.isArray(result.suggestions));
});

test('returns empty array for invalid items', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(null, 'weapon');
  assert(result.success === false);
  assert(result.items.length === 0);
});

test('uses custom categoryField option', () => {
  const customItems = [
    { id: 1, name: 'Item 1', type: 'weapon' },
    { id: 2, name: 'Item 2', type: 'armor' }
  ];
  const result = shopCategoryFilterService.filterItemsByCategory(customItems, 'weapon', { categoryField: 'type' });
  assert(result.success === true);
  assert(result.filteredCount === 1);
  assert(result.items[0].name === 'Item 1');
});

test('filters by fuzzy-matched category', () => {
  const result = shopCategoryFilterService.filterItemsByCategory(testItems, 'wepon');
  assert(result.success === true);
  assert(result.isFuzzyMatch === true);
  assert(result.filteredCount === 2);
});

// ==========================================
// groupItemsByCategory Tests
// ==========================================

console.log('\n--- groupItemsByCategory Tests ---');

test('groups items by category', () => {
  shopCategoryFilterService.reset();
  const result = shopCategoryFilterService.groupItemsByCategory(testItems);
  assert(result.success === true);
  assert(Object.keys(result.groups).length > 0);
  assert(result.groups['weapon'].length === 2);
  assert(result.groups['armor'].length === 2);
  assert(result.groups['potion'].length === 2);
});

test('handles uncategorized items', () => {
  const result = shopCategoryFilterService.groupItemsByCategory(testItems);
  assert(result.groups['uncategorized'].length === 1);
  assert(result.groups['uncategorized'][0].name === 'Mystery Item');
});

test('returns correct category count', () => {
  const result = shopCategoryFilterService.groupItemsByCategory(testItems);
  assert(result.categoryCount === 5); // weapon, armor, potion, material, uncategorized
});

test('returns correct total items', () => {
  const result = shopCategoryFilterService.groupItemsByCategory(testItems);
  assert(result.totalItems === testItems.length);
});

test('handles empty items array', () => {
  const result = shopCategoryFilterService.groupItemsByCategory([]);
  assert(result.success === true);
  assert(Object.keys(result.groups).length === 0);
  assert(result.totalItems === 0);
});

test('fails for invalid items', () => {
  const result = shopCategoryFilterService.groupItemsByCategory(null);
  assert(result.success === false);
});

test('uses custom categoryField option', () => {
  const customItems = [
    { id: 1, name: 'Item 1', type: 'weapon' },
    { id: 2, name: 'Item 2', type: 'armor' }
  ];
  const result = shopCategoryFilterService.groupItemsByCategory(customItems, { categoryField: 'type' });
  assert(result.success === true);
  assert(result.groups['weapon'].length === 1);
  assert(result.groups['armor'].length === 1);
});

// ==========================================
// formatCategory Tests
// ==========================================

console.log('\n--- formatCategory Tests ---');

test('capitalizes standard category', () => {
  assert(shopCategoryFilterService.formatCategory('weapon') === 'Weapon');
});

test('capitalizes and normalizes synonym', () => {
  const formatted = shopCategoryFilterService.formatCategory('weapons');
  assert(formatted === 'Weapon');
});

test('handles null input', () => {
  assert(shopCategoryFilterService.formatCategory(null) === 'Unknown');
});

test('handles empty string', () => {
  assert(shopCategoryFilterService.formatCategory('') === 'Unknown');
});

// ==========================================
// formatCategoryList Tests
// ==========================================

console.log('\n--- formatCategoryList Tests ---');

test('formats category list', () => {
  const formatted = shopCategoryFilterService.formatCategoryList(['weapon', 'armor', 'potion']);
  assert(formatted === 'Weapon, Armor, Potion');
});

test('handles single category', () => {
  const formatted = shopCategoryFilterService.formatCategoryList(['weapon']);
  assert(formatted === 'Weapon');
});

test('handles empty array', () => {
  const formatted = shopCategoryFilterService.formatCategoryList([]);
  assert(formatted === 'None');
});

test('handles null input', () => {
  const formatted = shopCategoryFilterService.formatCategoryList(null);
  assert(formatted === 'None');
});

// ==========================================
// Utility Function Tests
// ==========================================

console.log('\n--- Utility Function Tests ---');

test('calculateSimilarity returns 1 for identical strings', () => {
  const similarity = shopCategoryFilterService.calculateSimilarity('weapon', 'weapon');
  assert(similarity === 1);
});

test('calculateSimilarity returns high score for similar strings', () => {
  const similarity = shopCategoryFilterService.calculateSimilarity('weapon', 'wepon');
  assert(similarity > 0.8);
});

test('calculateSimilarity returns low score for different strings', () => {
  const similarity = shopCategoryFilterService.calculateSimilarity('weapon', 'xyz');
  assert(similarity < 0.5);
});

test('levenshteinDistance returns 0 for identical strings', () => {
  const distance = shopCategoryFilterService.levenshteinDistance('test', 'test');
  assert(distance === 0);
});

test('levenshteinDistance returns 1 for single char difference', () => {
  const distance = shopCategoryFilterService.levenshteinDistance('test', 'text');
  assert(distance === 1);
});

test('findFuzzyMatches returns matches above threshold', () => {
  const matches = shopCategoryFilterService.findFuzzyMatches('wepon', ['weapon', 'armor', 'potion']);
  assert(matches.length === 1);
  assert(matches[0].match === 'weapon');
});

test('findFuzzyMatches returns empty for no matches', () => {
  const matches = shopCategoryFilterService.findFuzzyMatches('xyz', ['weapon', 'armor', 'potion']);
  assert(matches.length === 0);
});

// ==========================================
// Fuzzy Matching Config Tests
// ==========================================

console.log('\n--- Fuzzy Matching Config Tests ---');

test('disabling fuzzy matching prevents fuzzy matches', () => {
  shopCategoryFilterService.configure({ enableFuzzyMatching: false });
  const result = shopCategoryFilterService.resolveCategory('wepon');
  assert(result.success === false);
  shopCategoryFilterService.reset();
});

test('adjusting threshold affects fuzzy matching', () => {
  shopCategoryFilterService.configure({ fuzzyMatchThreshold: 0.99 }); // Very high threshold
  const result = shopCategoryFilterService.resolveCategory('wepon');
  assert(result.success === false);
  shopCategoryFilterService.reset();
});

// ==========================================
// Edge Case Tests
// ==========================================

console.log('\n--- Edge Case Tests ---');

test('handles mixed case input', () => {
  const result = shopCategoryFilterService.resolveCategory('WeApOn');
  assert(result.success === true);
  assert(result.categories[0] === 'weapon');
});

test('handles extra whitespace', () => {
  const result = shopCategoryFilterService.resolveCategory('   weapon   ');
  assert(result.success === true);
  assert(result.categories[0] === 'weapon');
});

test('resolves deeply nested synonym', () => {
  // "healing" -> "potion"
  const result = shopCategoryFilterService.resolveCategory('healing');
  assert(result.success === true);
  assert(result.categories[0] === 'potion');
});

test('getSuggestions returns suggestions for partial match', () => {
  const suggestions = shopCategoryFilterService.getSuggestions('weap');
  assert(Array.isArray(suggestions));
  // Should suggest weapon since it's similar
});

test('resolves ammunition synonyms', () => {
  const result = shopCategoryFilterService.resolveCategory('arrows');
  assert(result.success === true);
  assert(result.categories[0] === 'ammunition');
});

test('resolves container synonyms', () => {
  const result = shopCategoryFilterService.resolveCategory('bags');
  assert(result.success === true);
  assert(result.categories[0] === 'container');
});

test('resolves jewelry synonyms', () => {
  const result = shopCategoryFilterService.resolveCategory('jewellery');
  assert(result.success === true);
  assert(result.categories[0] === 'jewelry');
});

// ==========================================
// Integration-like Tests
// ==========================================

console.log('\n--- Integration-like Tests ---');

test('full workflow: resolve -> filter -> format', () => {
  shopCategoryFilterService.reset();

  // User types "weapons" (plural)
  const resolved = shopCategoryFilterService.resolveCategory('weapons');
  assert(resolved.success === true);

  // Filter items
  const filtered = shopCategoryFilterService.filterItemsByCategory(testItems, 'weapons');
  assert(filtered.success === true);
  assert(filtered.filteredCount === 2);

  // Format for display
  const formatted = shopCategoryFilterService.formatCategory(filtered.category);
  assert(formatted === 'Weapon');
});

test('hierarchy workflow: resolve equipment -> filter -> get all combat gear', () => {
  const resolved = shopCategoryFilterService.resolveCategory('equipment');
  assert(resolved.success === true);
  assert(resolved.isHierarchy === true);

  const filtered = shopCategoryFilterService.filterItemsByCategory(testItems, 'equipment');
  assert(filtered.success === true);
  // equipment = weapon + armor + accessory + clothing + jewelry
  // testItems has 2 weapons + 2 armor = 4
  assert(filtered.filteredCount === 4);
});

// Run report
console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
