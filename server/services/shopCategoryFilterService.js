/**
 * Shop Category Filter Service
 * Provides robust category filtering for shop items with:
 * - Category normalization (plural handling)
 * - Category synonyms/aliases
 * - Fuzzy matching for typos
 * - Category hierarchy (parent categories)
 * - Integration with shop inventory service
 */

/**
 * Standard category names
 */
const CATEGORIES = {
  WEAPON: 'weapon',
  ARMOR: 'armor',
  POTION: 'potion',
  SCROLL: 'scroll',
  FOOD: 'food',
  MATERIAL: 'material',
  TOOL: 'tool',
  ACCESSORY: 'accessory',
  CONSUMABLE: 'consumable',
  QUEST: 'quest',
  MISC: 'misc',
  MAGIC: 'magic',
  CLOTHING: 'clothing',
  JEWELRY: 'jewelry',
  AMMUNITION: 'ammunition',
  CONTAINER: 'container'
};

/**
 * Category synonyms and aliases
 * Maps alternative names to standard category names
 */
const CATEGORY_SYNONYMS = {
  // Weapon synonyms
  'weapons': 'weapon',
  'arms': 'weapon',
  'blades': 'weapon',
  'swords': 'weapon',
  'axes': 'weapon',
  'maces': 'weapon',
  'bows': 'weapon',
  'staffs': 'weapon',
  'staves': 'weapon',
  'daggers': 'weapon',
  'wands': 'weapon',
  'armament': 'weapon',
  'armaments': 'weapon',

  // Armor synonyms
  'armors': 'armor',
  'armour': 'armor',
  'armours': 'armor',
  'protection': 'armor',
  'defensive': 'armor',
  'gear': 'armor',
  'plate': 'armor',
  'mail': 'armor',
  'shields': 'armor',

  // Potion synonyms
  'potions': 'potion',
  'elixirs': 'potion',
  'elixir': 'potion',
  'tonics': 'potion',
  'tonic': 'potion',
  'brews': 'potion',
  'brew': 'potion',
  'drinks': 'potion',
  'healing': 'potion',
  'medicine': 'potion',
  'medicines': 'potion',
  'remedies': 'potion',
  'remedy': 'potion',

  // Scroll synonyms
  'scrolls': 'scroll',
  'spells': 'scroll',
  'spell': 'scroll',
  'tomes': 'scroll',
  'tome': 'scroll',
  'books': 'scroll',
  'book': 'scroll',
  'scripts': 'scroll',

  // Food synonyms
  'foods': 'food',
  'meals': 'food',
  'meal': 'food',
  'rations': 'food',
  'ration': 'food',
  'provisions': 'food',
  'sustenance': 'food',
  'edibles': 'food',
  'edible': 'food',
  'snacks': 'food',
  'snack': 'food',

  // Material synonyms
  'materials': 'material',
  'mats': 'material',
  'mat': 'material',
  'crafting': 'material',
  'components': 'material',
  'component': 'material',
  'ingredients': 'material',
  'ingredient': 'material',
  'resources': 'material',
  'resource': 'material',
  'supplies': 'material',
  'supply': 'material',
  'reagents': 'material',
  'reagent': 'material',

  // Tool synonyms
  'tools': 'tool',
  'implements': 'tool',
  'implement': 'tool',
  'utilities': 'tool',
  'utility': 'tool',

  // Accessory synonyms
  'accessories': 'accessory',
  'trinkets': 'accessory',
  'trinket': 'accessory',
  'charms': 'accessory',
  'charm': 'accessory',
  'amulets': 'accessory',
  'amulet': 'accessory',
  'rings': 'accessory',
  'ring': 'accessory',
  'necklaces': 'accessory',
  'necklace': 'accessory',
  'pendants': 'accessory',
  'pendant': 'accessory',

  // Consumable synonyms
  'consumables': 'consumable',
  'usables': 'consumable',
  'usable': 'consumable',
  'disposables': 'consumable',
  'disposable': 'consumable',

  // Quest synonyms
  'quests': 'quest',
  'quest items': 'quest',
  'questitem': 'quest',
  'questitems': 'quest',
  'special': 'quest',

  // Misc synonyms
  'miscellaneous': 'misc',
  'other': 'misc',
  'others': 'misc',
  'various': 'misc',
  'general': 'misc',
  'junk': 'misc',

  // Magic synonyms
  'magical': 'magic',
  'arcane': 'magic',
  'enchanted': 'magic',
  'mystical': 'magic',
  'magics': 'magic',

  // Clothing synonyms
  'clothes': 'clothing',
  'garments': 'clothing',
  'garment': 'clothing',
  'apparel': 'clothing',
  'robes': 'clothing',
  'robe': 'clothing',
  'cloaks': 'clothing',
  'cloak': 'clothing',

  // Jewelry synonyms
  'jewellery': 'jewelry',
  'jewels': 'jewelry',
  'jewel': 'jewelry',
  'gems': 'jewelry',
  'gem': 'jewelry',

  // Ammunition synonyms
  'ammo': 'ammunition',
  'arrows': 'ammunition',
  'arrow': 'ammunition',
  'bolts': 'ammunition',
  'bolt': 'ammunition',
  'projectiles': 'ammunition',
  'projectile': 'ammunition',

  // Container synonyms
  'containers': 'container',
  'bags': 'container',
  'bag': 'container',
  'pouches': 'container',
  'pouch': 'container',
  'sacks': 'container',
  'sack': 'container',
  'boxes': 'container',
  'box': 'container'
};

/**
 * Category hierarchy - maps parent categories to their children
 * Allows searches like "all equipment" to include weapons + armor
 */
const CATEGORY_HIERARCHY = {
  'equipment': ['weapon', 'armor', 'accessory', 'clothing', 'jewelry'],
  'combat': ['weapon', 'armor', 'ammunition'],
  'consumables': ['potion', 'food', 'scroll', 'consumable'],
  'supplies': ['material', 'tool', 'container', 'ammunition'],
  'wearable': ['armor', 'clothing', 'accessory', 'jewelry']
};

/**
 * Configuration
 */
let config = {
  enableFuzzyMatching: true,
  fuzzyMatchThreshold: 0.7,  // Minimum similarity score (0-1) for fuzzy matches
  maxFuzzyDistance: 2,       // Maximum Levenshtein distance for fuzzy matches
  caseSensitive: false
};

/**
 * Configure the service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Normalize a category string
 * Handles plurals, synonyms, and casing
 * @param {string} category - Category string to normalize
 * @returns {Object} { normalized, original, wasNormalized, wasSynonym }
 */
function normalizeCategory(category) {
  if (category === null || category === undefined || typeof category !== 'string') {
    return {
      success: false,
      normalized: null,
      original: category,
      error: 'Invalid category input'
    };
  }

  const original = category;
  const trimmedOriginal = category.trim();

  // Handle empty string after trim
  if (trimmedOriginal.length === 0) {
    return {
      success: false,
      normalized: null,
      original: category,
      error: 'Empty category'
    };
  }

  let normalized = config.caseSensitive ? trimmedOriginal : trimmedOriginal.toLowerCase();
  let wasNormalized = false;
  let wasSynonym = false;

  // Track if case was changed
  const caseChanged = !config.caseSensitive && trimmedOriginal !== trimmedOriginal.toLowerCase();

  // Check if it's a hierarchy parent key first (don't treat as synonym)
  if (CATEGORY_HIERARCHY[normalized]) {
    // It's a hierarchy key - return as-is
    wasNormalized = caseChanged;
  }
  // Check if it's a known synonym
  else if (CATEGORY_SYNONYMS[normalized]) {
    normalized = CATEGORY_SYNONYMS[normalized];
    wasNormalized = true;
    wasSynonym = true;
  }
  // Check if it's a standard category
  else if (Object.values(CATEGORIES).includes(normalized)) {
    // Already a standard category - was normalized if case changed
    wasNormalized = caseChanged;
  }
  // Try removing trailing 's' for simple plural handling
  else if (normalized.endsWith('s') && normalized.length > 2) {
    const singularized = normalized.slice(0, -1);
    if (Object.values(CATEGORIES).includes(singularized)) {
      normalized = singularized;
      wasNormalized = true;
    } else if (CATEGORY_SYNONYMS[singularized]) {
      normalized = CATEGORY_SYNONYMS[singularized];
      wasNormalized = true;
      wasSynonym = true;
    }
  }

  return {
    success: true,
    normalized,
    original,
    wasNormalized,
    wasSynonym
  };
}

/**
 * Calculate Levenshtein distance between two strings
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {number} Edit distance
 */
function levenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Calculate similarity score between two strings (0-1)
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {number} Similarity score (0-1)
 */
function calculateSimilarity(a, b) {
  const distance = levenshteinDistance(a.toLowerCase(), b.toLowerCase());
  const maxLength = Math.max(a.length, b.length);
  if (maxLength === 0) return 1;
  return 1 - (distance / maxLength);
}

/**
 * Find fuzzy matches for a category string
 * @param {string} input - Input string to match
 * @param {Array<string>} candidates - Array of candidate strings
 * @returns {Array<Object>} Array of matches with scores
 */
function findFuzzyMatches(input, candidates) {
  if (!input || !candidates || candidates.length === 0) {
    return [];
  }

  const normalizedInput = input.toLowerCase();
  const matches = [];

  for (const candidate of candidates) {
    const normalizedCandidate = candidate.toLowerCase();
    const similarity = calculateSimilarity(normalizedInput, normalizedCandidate);
    const distance = levenshteinDistance(normalizedInput, normalizedCandidate);

    if (similarity >= config.fuzzyMatchThreshold && distance <= config.maxFuzzyDistance) {
      matches.push({
        match: candidate,
        similarity,
        distance
      });
    }
  }

  // Sort by similarity (descending)
  matches.sort((a, b) => b.similarity - a.similarity);

  return matches;
}

/**
 * Resolve a category input to a standard category or list of categories
 * Handles normalization, synonyms, hierarchy, and fuzzy matching
 * @param {string} input - Category input string
 * @returns {Object} Resolution result with categories
 */
function resolveCategory(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      success: false,
      error: 'Invalid category input',
      categories: [],
      original: input
    };
  }

  // Delegate to normalizeCategory for empty string handling
  const normalized = normalizeCategory(input);

  if (!normalized.success) {
    return {
      success: false,
      error: normalized.error,
      categories: [],
      original: input
    };
  }

  // Check if it's a hierarchy parent
  const normalizedLower = normalized.normalized.toLowerCase();
  if (CATEGORY_HIERARCHY[normalizedLower]) {
    return {
      success: true,
      categories: [...CATEGORY_HIERARCHY[normalizedLower]],
      original: input,
      normalized: normalized.normalized,
      isHierarchy: true,
      hierarchyName: normalizedLower
    };
  }

  // Check if the normalized category is valid
  const allValidCategories = [
    ...Object.values(CATEGORIES),
    ...Object.keys(CATEGORY_HIERARCHY)
  ];

  if (allValidCategories.includes(normalized.normalized)) {
    return {
      success: true,
      categories: [normalized.normalized],
      original: input,
      normalized: normalized.normalized,
      wasNormalized: normalized.wasNormalized,
      wasSynonym: normalized.wasSynonym
    };
  }

  // Try fuzzy matching if enabled
  if (config.enableFuzzyMatching) {
    const allCandidates = [
      ...Object.values(CATEGORIES),
      ...Object.keys(CATEGORY_SYNONYMS),
      ...Object.keys(CATEGORY_HIERARCHY)
    ];

    const fuzzyMatches = findFuzzyMatches(normalized.normalized, allCandidates);

    if (fuzzyMatches.length > 0) {
      const bestMatch = fuzzyMatches[0];
      // Resolve the best match to a standard category
      const resolvedMatch = normalizeCategory(bestMatch.match);

      // Check if it's a hierarchy
      if (CATEGORY_HIERARCHY[bestMatch.match.toLowerCase()]) {
        return {
          success: true,
          categories: [...CATEGORY_HIERARCHY[bestMatch.match.toLowerCase()]],
          original: input,
          normalized: bestMatch.match,
          isFuzzyMatch: true,
          fuzzyScore: bestMatch.similarity,
          isHierarchy: true,
          hierarchyName: bestMatch.match.toLowerCase()
        };
      }

      return {
        success: true,
        categories: [resolvedMatch.normalized],
        original: input,
        normalized: resolvedMatch.normalized,
        isFuzzyMatch: true,
        fuzzyScore: bestMatch.similarity,
        suggestedCategories: fuzzyMatches.slice(0, 3).map(m => m.match)
      };
    }
  }

  // No match found
  return {
    success: false,
    error: 'Unknown category',
    categories: [],
    original: input,
    attemptedNormalized: normalized.normalized,
    suggestions: getSuggestions(normalized.normalized)
  };
}

/**
 * Get suggestions for a category string that doesn't match
 * @param {string} input - Input string
 * @returns {Array<string>} Array of suggested categories
 */
function getSuggestions(input) {
  if (!input) return [];

  const allCandidates = Object.values(CATEGORIES);
  const fuzzyMatches = findFuzzyMatches(input, allCandidates);

  if (fuzzyMatches.length > 0) {
    return fuzzyMatches.slice(0, 3).map(m => m.match);
  }

  // Return some common categories if no fuzzy matches
  return ['weapon', 'armor', 'potion', 'material'].slice(0, 3);
}

/**
 * Check if a category is valid
 * @param {string} category - Category to check
 * @returns {boolean} True if valid
 */
function isValidCategory(category) {
  const resolved = resolveCategory(category);
  return resolved.success;
}

/**
 * Get all standard categories
 * @returns {Array<string>} Array of standard category names
 */
function getStandardCategories() {
  return Object.values(CATEGORIES);
}

/**
 * Get all category synonyms
 * @returns {Object} Map of synonyms to standard categories
 */
function getCategorySynonyms() {
  return { ...CATEGORY_SYNONYMS };
}

/**
 * Get category hierarchy
 * @returns {Object} Map of parent categories to child arrays
 */
function getCategoryHierarchy() {
  return { ...CATEGORY_HIERARCHY };
}

/**
 * Add a custom synonym
 * @param {string} synonym - Synonym string
 * @param {string} standardCategory - Standard category it maps to
 * @returns {boolean} True if added
 */
function addSynonym(synonym, standardCategory) {
  if (!synonym || typeof synonym !== 'string') return false;
  if (!standardCategory || typeof standardCategory !== 'string') return false;

  const normalizedSynonym = synonym.toLowerCase().trim();
  const normalizedCategory = standardCategory.toLowerCase().trim();

  // Verify the standard category exists
  if (!Object.values(CATEGORIES).includes(normalizedCategory) &&
      !CATEGORY_SYNONYMS[normalizedCategory]) {
    return false;
  }

  // Get the actual standard category
  const targetCategory = CATEGORY_SYNONYMS[normalizedCategory] || normalizedCategory;

  CATEGORY_SYNONYMS[normalizedSynonym] = targetCategory;
  return true;
}

/**
 * Remove a custom synonym
 * @param {string} synonym - Synonym to remove
 * @returns {boolean} True if removed
 */
function removeSynonym(synonym) {
  if (!synonym || typeof synonym !== 'string') return false;
  const normalizedSynonym = synonym.toLowerCase().trim();

  if (CATEGORY_SYNONYMS[normalizedSynonym]) {
    delete CATEGORY_SYNONYMS[normalizedSynonym];
    return true;
  }
  return false;
}

/**
 * Filter items by category
 * @param {Array<Object>} items - Array of items to filter
 * @param {string} category - Category to filter by
 * @param {Object} [options] - Options
 * @param {string} [options.categoryField='category'] - Field name for category
 * @returns {Object} Result with filtered items
 */
function filterItemsByCategory(items, category, options = {}) {
  const { categoryField = 'category' } = options;

  if (!items || !Array.isArray(items)) {
    return {
      success: false,
      error: 'Invalid items array',
      items: [],
      filteredCount: 0,
      totalCount: 0
    };
  }

  if (!category) {
    return {
      success: true,
      items: [...items],
      filteredCount: items.length,
      totalCount: items.length,
      category: null,
      message: 'No category filter applied'
    };
  }

  const resolved = resolveCategory(category);

  if (!resolved.success) {
    return {
      success: false,
      error: resolved.error,
      items: [],
      filteredCount: 0,
      totalCount: items.length,
      category: category,
      suggestions: resolved.suggestions
    };
  }

  const categoriesToMatch = resolved.categories;
  const filteredItems = items.filter(item => {
    const itemCategory = item[categoryField];
    if (!itemCategory) return false;

    const normalizedItemCategory = normalizeCategory(itemCategory);
    return categoriesToMatch.includes(normalizedItemCategory.normalized);
  });

  return {
    success: true,
    items: filteredItems,
    filteredCount: filteredItems.length,
    totalCount: items.length,
    category: resolved.normalized || category,
    categories: resolved.categories,
    isHierarchy: resolved.isHierarchy || false,
    isFuzzyMatch: resolved.isFuzzyMatch || false
  };
}

/**
 * Get items grouped by category
 * @param {Array<Object>} items - Array of items
 * @param {Object} [options] - Options
 * @param {string} [options.categoryField='category'] - Field name for category
 * @returns {Object} Items grouped by category
 */
function groupItemsByCategory(items, options = {}) {
  const { categoryField = 'category' } = options;

  if (!items || !Array.isArray(items)) {
    return {
      success: false,
      error: 'Invalid items array',
      groups: {},
      categories: []
    };
  }

  const groups = {};
  const uncategorized = [];

  for (const item of items) {
    const itemCategory = item[categoryField];

    if (!itemCategory) {
      uncategorized.push(item);
      continue;
    }

    const normalized = normalizeCategory(itemCategory);
    const category = normalized.success ? normalized.normalized : itemCategory;

    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(item);
  }

  if (uncategorized.length > 0) {
    groups['uncategorized'] = uncategorized;
  }

  const categories = Object.keys(groups).filter(c => c !== 'uncategorized');
  if (groups['uncategorized']) {
    categories.push('uncategorized');
  }

  return {
    success: true,
    groups,
    categories,
    totalItems: items.length,
    categoryCount: Object.keys(groups).length
  };
}

/**
 * Format category for display
 * @param {string} category - Category to format
 * @returns {string} Formatted category name
 */
function formatCategory(category) {
  if (!category || typeof category !== 'string') return 'Unknown';

  const normalized = normalizeCategory(category);
  const cat = normalized.success ? normalized.normalized : category;

  // Capitalize first letter
  return cat.charAt(0).toUpperCase() + cat.slice(1);
}

/**
 * Format categories list for display
 * @param {Array<string>} categories - Array of category names
 * @returns {string} Formatted list
 */
function formatCategoryList(categories) {
  if (!categories || !Array.isArray(categories) || categories.length === 0) {
    return 'None';
  }

  return categories.map(formatCategory).join(', ');
}

/**
 * Reset the service (for testing)
 */
function reset() {
  config = {
    enableFuzzyMatching: true,
    fuzzyMatchThreshold: 0.7,
    maxFuzzyDistance: 2,
    caseSensitive: false
  };
}

module.exports = {
  // Constants
  CATEGORIES,
  CATEGORY_SYNONYMS,
  CATEGORY_HIERARCHY,

  // Configuration
  configure,
  getConfig,

  // Category resolution
  normalizeCategory,
  resolveCategory,
  isValidCategory,
  getSuggestions,

  // Category info
  getStandardCategories,
  getCategorySynonyms,
  getCategoryHierarchy,

  // Synonym management
  addSynonym,
  removeSynonym,

  // Item filtering
  filterItemsByCategory,
  groupItemsByCategory,

  // Formatting
  formatCategory,
  formatCategoryList,

  // Utility
  calculateSimilarity,
  levenshteinDistance,
  findFuzzyMatches,

  // Testing
  reset
};
