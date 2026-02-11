/**
 * Recipe Category Service
 * Manages recipe categorization with metadata, filtering, and organization utilities
 * Categories: weapons, armor, consumables, jewelry, tools, materials, enchanting, alchemy
 */

const recipeDiscoveryService = require('./recipeDiscoveryService');

// ============================================
// Category Constants
// ============================================

// Category IDs (imported from recipeDiscoveryService for consistency)
const CATEGORIES = recipeDiscoveryService.RECIPE_CATEGORIES;

// Category metadata with descriptions, icons, and display info
const CATEGORY_METADATA = {
  [CATEGORIES.WEAPONS]: {
    id: CATEGORIES.WEAPONS,
    name: 'Weapons',
    displayName: 'Weapons',
    description: 'Swords, daggers, bows, staffs, and other instruments of battle.',
    icon: '⚔️',
    textIcon: '[W]',
    sortOrder: 1,
    relatedSkills: ['blacksmithing', 'engineering'],
    itemTypes: ['sword', 'dagger', 'axe', 'mace', 'bow', 'staff', 'wand', 'polearm']
  },
  [CATEGORIES.ARMOR]: {
    id: CATEGORIES.ARMOR,
    name: 'Armor',
    displayName: 'Armor',
    description: 'Helmets, chest pieces, boots, and protective gear for battle.',
    icon: '🛡️',
    textIcon: '[A]',
    sortOrder: 2,
    relatedSkills: ['blacksmithing', 'leatherworking', 'tailoring'],
    itemTypes: ['helm', 'chest', 'legs', 'boots', 'gloves', 'shield', 'cloak']
  },
  [CATEGORIES.CONSUMABLES]: {
    id: CATEGORIES.CONSUMABLES,
    name: 'Consumables',
    displayName: 'Consumables',
    description: 'Potions, food, scrolls, and other one-time use items.',
    icon: '🧪',
    textIcon: '[C]',
    sortOrder: 3,
    relatedSkills: ['alchemy', 'cooking', 'enchanting'],
    itemTypes: ['potion', 'elixir', 'food', 'scroll', 'bomb', 'bandage']
  },
  [CATEGORIES.JEWELRY]: {
    id: CATEGORIES.JEWELRY,
    name: 'Jewelry',
    displayName: 'Jewelry',
    description: 'Rings, amulets, and other enchanted accessories.',
    icon: '💎',
    textIcon: '[J]',
    sortOrder: 4,
    relatedSkills: ['jewelcrafting', 'enchanting'],
    itemTypes: ['ring', 'amulet', 'necklace', 'bracelet', 'trinket']
  },
  [CATEGORIES.TOOLS]: {
    id: CATEGORIES.TOOLS,
    name: 'Tools',
    displayName: 'Tools',
    description: 'Crafting tools, gathering equipment, and utility items.',
    icon: '🔧',
    textIcon: '[T]',
    sortOrder: 5,
    relatedSkills: ['engineering', 'blacksmithing'],
    itemTypes: ['pickaxe', 'hammer', 'saw', 'needle', 'mortar', 'anvil', 'fishing_rod']
  },
  [CATEGORIES.MATERIALS]: {
    id: CATEGORIES.MATERIALS,
    name: 'Materials',
    displayName: 'Materials',
    description: 'Refined materials, components, and crafting ingredients.',
    icon: '📦',
    textIcon: '[M]',
    sortOrder: 6,
    relatedSkills: ['blacksmithing', 'leatherworking', 'tailoring', 'alchemy'],
    itemTypes: ['ingot', 'leather', 'cloth', 'gem', 'essence', 'reagent']
  },
  [CATEGORIES.ENCHANTING]: {
    id: CATEGORIES.ENCHANTING,
    name: 'Enchanting',
    displayName: 'Enchanting',
    description: 'Magical enchantments, runes, and item enhancements.',
    icon: '✨',
    textIcon: '[E]',
    sortOrder: 7,
    relatedSkills: ['enchanting'],
    itemTypes: ['enchant', 'rune', 'glyph', 'inscription', 'sigil']
  },
  [CATEGORIES.ALCHEMY]: {
    id: CATEGORIES.ALCHEMY,
    name: 'Alchemy',
    displayName: 'Alchemy',
    description: 'Alchemical transmutations, extracts, and reagent processing.',
    icon: '⚗️',
    textIcon: '[L]',
    sortOrder: 8,
    relatedSkills: ['alchemy'],
    itemTypes: ['transmute', 'extract', 'compound', 'oil', 'tincture']
  }
};

// Category aliases for user input parsing
const CATEGORY_ALIASES = {
  // Weapons
  weapons: CATEGORIES.WEAPONS,
  weapon: CATEGORIES.WEAPONS,
  arms: CATEGORIES.WEAPONS,
  swords: CATEGORIES.WEAPONS,
  blades: CATEGORIES.WEAPONS,
  combat: CATEGORIES.WEAPONS,

  // Armor
  armor: CATEGORIES.ARMOR,
  armour: CATEGORIES.ARMOR,
  protective: CATEGORIES.ARMOR,
  protection: CATEGORIES.ARMOR,
  gear: CATEGORIES.ARMOR,
  defense: CATEGORIES.ARMOR,
  defence: CATEGORIES.ARMOR,

  // Consumables
  consumables: CATEGORIES.CONSUMABLES,
  consumable: CATEGORIES.CONSUMABLES,
  potions: CATEGORIES.CONSUMABLES,
  food: CATEGORIES.CONSUMABLES,
  drinks: CATEGORIES.CONSUMABLES,
  usable: CATEGORIES.CONSUMABLES,
  usables: CATEGORIES.CONSUMABLES,

  // Jewelry
  jewelry: CATEGORIES.JEWELRY,
  jewellery: CATEGORIES.JEWELRY,
  rings: CATEGORIES.JEWELRY,
  amulets: CATEGORIES.JEWELRY,
  accessories: CATEGORIES.JEWELRY,
  trinkets: CATEGORIES.JEWELRY,

  // Tools
  tools: CATEGORIES.TOOLS,
  tool: CATEGORIES.TOOLS,
  equipment: CATEGORIES.TOOLS,
  utility: CATEGORIES.TOOLS,
  gathering: CATEGORIES.TOOLS,

  // Materials
  materials: CATEGORIES.MATERIALS,
  material: CATEGORIES.MATERIALS,
  components: CATEGORIES.MATERIALS,
  component: CATEGORIES.MATERIALS,
  ingredients: CATEGORIES.MATERIALS,
  reagents: CATEGORIES.MATERIALS,
  crafting: CATEGORIES.MATERIALS,

  // Enchanting
  enchanting: CATEGORIES.ENCHANTING,
  enchants: CATEGORIES.ENCHANTING,
  enchantment: CATEGORIES.ENCHANTING,
  enchantments: CATEGORIES.ENCHANTING,
  runes: CATEGORIES.ENCHANTING,
  magic: CATEGORIES.ENCHANTING,

  // Alchemy
  alchemy: CATEGORIES.ALCHEMY,
  alchemical: CATEGORIES.ALCHEMY,
  transmutation: CATEGORIES.ALCHEMY,
  extracts: CATEGORIES.ALCHEMY
};

// ============================================
// Category Lookup Functions
// ============================================

/**
 * Get all category IDs
 * @returns {Array<string>} Array of category IDs
 */
function getAllCategoryIds() {
  return Object.values(CATEGORIES);
}

/**
 * Get all categories with metadata
 * @returns {Array<Object>} Array of category metadata objects sorted by sortOrder
 */
function getAllCategories() {
  return Object.values(CATEGORY_METADATA)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Get category metadata by ID
 * @param {string} categoryId - Category ID
 * @returns {Object|null} Category metadata or null if not found
 */
function getCategoryById(categoryId) {
  if (!categoryId || typeof categoryId !== 'string') {
    return null;
  }

  const normalized = categoryId.toLowerCase().trim();
  return CATEGORY_METADATA[normalized] || null;
}

/**
 * Get category metadata by name or alias
 * @param {string} nameOrAlias - Category name or alias
 * @returns {Object|null} Category metadata or null if not found
 */
function getCategoryByName(nameOrAlias) {
  if (!nameOrAlias || typeof nameOrAlias !== 'string') {
    return null;
  }

  const normalized = nameOrAlias.toLowerCase().trim();

  // Check if it's an alias
  const categoryId = CATEGORY_ALIASES[normalized];
  if (categoryId) {
    return CATEGORY_METADATA[categoryId] || null;
  }

  // Check if it's a direct category ID
  if (CATEGORY_METADATA[normalized]) {
    return CATEGORY_METADATA[normalized];
  }

  return null;
}

/**
 * Resolve a category name/alias to a category ID
 * @param {string} input - Category name, alias, or ID
 * @returns {string|null} Category ID or null if not found
 */
function resolveCategoryId(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.toLowerCase().trim();

  // Check alias first
  if (CATEGORY_ALIASES[normalized]) {
    return CATEGORY_ALIASES[normalized];
  }

  // Check if it's already a valid category ID
  if (CATEGORY_METADATA[normalized]) {
    return normalized;
  }

  return null;
}

/**
 * Check if a string is a valid category ID or alias
 * @param {string} input - String to check
 * @returns {boolean} True if valid category
 */
function isValidCategory(input) {
  return resolveCategoryId(input) !== null;
}

/**
 * Get the display name for a category
 * @param {string} categoryId - Category ID
 * @returns {string} Display name or the ID itself if not found
 */
function getCategoryDisplayName(categoryId) {
  const category = getCategoryById(categoryId);
  return category ? category.displayName : categoryId;
}

/**
 * Get the description for a category
 * @param {string} categoryId - Category ID
 * @returns {string} Description or empty string if not found
 */
function getCategoryDescription(categoryId) {
  const category = getCategoryById(categoryId);
  return category ? category.description : '';
}

/**
 * Get the icon for a category
 * @param {string} categoryId - Category ID
 * @param {boolean} [useTextIcon=false] - Use text icon instead of emoji
 * @returns {string} Icon or empty string if not found
 */
function getCategoryIcon(categoryId, useTextIcon = false) {
  const category = getCategoryById(categoryId);
  if (!category) return '';
  return useTextIcon ? category.textIcon : category.icon;
}

/**
 * Get related skills for a category
 * @param {string} categoryId - Category ID
 * @returns {Array<string>} Array of related skill names
 */
function getCategoryRelatedSkills(categoryId) {
  const category = getCategoryById(categoryId);
  return category ? [...category.relatedSkills] : [];
}

/**
 * Get all aliases for a category
 * @param {string} categoryId - Category ID
 * @returns {Array<string>} Array of aliases
 */
function getCategoryAliases(categoryId) {
  if (!categoryId) return [];

  const normalized = categoryId.toLowerCase().trim();
  const aliases = [];

  for (const [alias, catId] of Object.entries(CATEGORY_ALIASES)) {
    if (catId === normalized) {
      aliases.push(alias);
    }
  }

  return aliases;
}

// ============================================
// Recipe Filtering Functions
// ============================================

/**
 * Get all recipes in a category
 * @param {string} categoryId - Category ID
 * @returns {Array<Object>} Array of recipe objects
 */
function getRecipesByCategory(categoryId) {
  const resolved = resolveCategoryId(categoryId);
  if (!resolved) return [];

  return recipeDiscoveryService.getRecipesByCategory(resolved);
}

/**
 * Get known recipes in a category for a character
 * @param {number|string} characterId - Character ID
 * @param {string} categoryId - Category ID
 * @returns {Array<Object>} Array of known recipe objects
 */
function getKnownRecipesByCategory(characterId, categoryId) {
  const resolved = resolveCategoryId(categoryId);
  if (!resolved) return [];

  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);
  return knownRecipes.filter(recipe => recipe.category === resolved);
}

/**
 * Get recipes grouped by category
 * @param {Array<Object>} [recipes=null] - Optional array of recipes (uses all recipes if null)
 * @returns {Object} Object with category IDs as keys and arrays of recipes as values
 */
function groupRecipesByCategory(recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  const grouped = {};

  // Initialize all categories with empty arrays
  for (const categoryId of getAllCategoryIds()) {
    grouped[categoryId] = [];
  }
  grouped['uncategorized'] = [];

  // Group recipes
  for (const recipe of recipeList) {
    const category = recipe.category;
    if (category && grouped[category]) {
      grouped[category].push(recipe);
    } else {
      grouped['uncategorized'].push(recipe);
    }
  }

  return grouped;
}

/**
 * Get known recipes grouped by category for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Object with category IDs as keys and arrays of recipes as values
 */
function getKnownRecipesGroupedByCategory(characterId) {
  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);
  return groupRecipesByCategory(knownRecipes);
}

/**
 * Filter recipes by multiple criteria including category
 * @param {Object} filters - Filter criteria
 * @param {string} [filters.category] - Category ID or alias
 * @param {string} [filters.skill] - Skill name
 * @param {string} [filters.rarity] - Rarity level
 * @param {number} [filters.minSkillLevel] - Minimum skill level
 * @param {number} [filters.maxSkillLevel] - Maximum skill level
 * @param {boolean} [filters.purchasable] - Filter by purchasable
 * @param {boolean} [filters.discoverable] - Filter by discoverable
 * @param {Array<Object>} [recipes=null] - Optional recipes to filter (uses all if null)
 * @returns {Array<Object>} Filtered recipes
 */
function filterRecipes(filters = {}, recipes = null) {
  let recipeList = recipes || recipeDiscoveryService.getAllRecipes();

  // Filter by category
  if (filters.category) {
    const categoryId = resolveCategoryId(filters.category);
    if (categoryId) {
      recipeList = recipeList.filter(r => r.category === categoryId);
    }
  }

  // Filter by skill
  if (filters.skill) {
    recipeList = recipeList.filter(r => r.skillRequired === filters.skill);
  }

  // Filter by rarity
  if (filters.rarity) {
    recipeList = recipeList.filter(r => r.rarity === filters.rarity);
  }

  // Filter by minimum skill level
  if (typeof filters.minSkillLevel === 'number') {
    recipeList = recipeList.filter(r => (r.skillLevelRequired || 1) >= filters.minSkillLevel);
  }

  // Filter by maximum skill level
  if (typeof filters.maxSkillLevel === 'number') {
    recipeList = recipeList.filter(r => (r.skillLevelRequired || 1) <= filters.maxSkillLevel);
  }

  // Filter by purchasable
  if (typeof filters.purchasable === 'boolean') {
    recipeList = recipeList.filter(r => r.purchasable === filters.purchasable);
  }

  // Filter by discoverable
  if (typeof filters.discoverable === 'boolean') {
    recipeList = recipeList.filter(r => r.discoverable === filters.discoverable);
  }

  return recipeList;
}

// ============================================
// Category Statistics Functions
// ============================================

/**
 * Get recipe count by category
 * @param {Array<Object>} [recipes=null] - Optional recipes to count (uses all if null)
 * @returns {Object} Object with category IDs as keys and counts as values
 */
function getRecipeCountByCategory(recipes = null) {
  const grouped = groupRecipesByCategory(recipes);
  const counts = {};

  for (const [category, categoryRecipes] of Object.entries(grouped)) {
    counts[category] = categoryRecipes.length;
  }

  return counts;
}

/**
 * Get known recipe count by category for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Object with category IDs as keys and counts as values
 */
function getKnownRecipeCountByCategory(characterId) {
  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);
  return getRecipeCountByCategory(knownRecipes);
}

/**
 * Get category statistics including total and known recipes
 * @param {number|string} [characterId=null] - Optional character ID for known counts
 * @returns {Array<Object>} Array of category stats sorted by sortOrder
 */
function getCategoryStatistics(characterId = null) {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  const totalCounts = getRecipeCountByCategory(allRecipes);

  const knownCounts = characterId
    ? getKnownRecipeCountByCategory(characterId)
    : {};

  const stats = [];

  for (const category of getAllCategories()) {
    const totalCount = totalCounts[category.id] || 0;
    const knownCount = knownCounts[category.id] || 0;

    stats.push({
      ...category,
      totalRecipes: totalCount,
      knownRecipes: knownCount,
      completionPercent: totalCount > 0 ? Math.round((knownCount / totalCount) * 100) : 0
    });
  }

  return stats;
}

/**
 * Get total recipe count across all categories
 * @param {Array<Object>} [recipes=null] - Optional recipes to count
 * @returns {number} Total count
 */
function getTotalRecipeCount(recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  return recipeList.length;
}

/**
 * Get category with most recipes
 * @param {Array<Object>} [recipes=null] - Optional recipes to analyze
 * @returns {Object|null} Category metadata with count, or null if no recipes
 */
function getLargestCategory(recipes = null) {
  const counts = getRecipeCountByCategory(recipes);

  let maxCategory = null;
  let maxCount = 0;

  for (const [categoryId, count] of Object.entries(counts)) {
    if (count > maxCount && categoryId !== 'uncategorized') {
      maxCategory = categoryId;
      maxCount = count;
    }
  }

  if (!maxCategory) return null;

  return {
    ...getCategoryById(maxCategory),
    recipeCount: maxCount
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format category for display
 * @param {string} categoryId - Category ID
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icon
 * @param {boolean} [options.showDescription=false] - Include description
 * @param {boolean} [options.useTextIcon=false] - Use text icon instead of emoji
 * @returns {string} Formatted category string
 */
function formatCategory(categoryId, options = {}) {
  const { showIcon = true, showDescription = false, useTextIcon = false } = options;

  const category = getCategoryById(categoryId);
  if (!category) return categoryId;

  let result = '';

  if (showIcon) {
    result += (useTextIcon ? category.textIcon : category.icon) + ' ';
  }

  result += category.displayName;

  if (showDescription) {
    result += `: ${category.description}`;
  }

  return result;
}

/**
 * Format category list for display
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icons
 * @param {boolean} [options.showDescription=true] - Include descriptions
 * @param {boolean} [options.useTextIcon=false] - Use text icons instead of emoji
 * @returns {string} Formatted category list
 */
function formatCategoryList(options = {}) {
  const { showIcon = true, showDescription = true, useTextIcon = false } = options;

  const lines = ['=== Recipe Categories ===', ''];

  for (const category of getAllCategories()) {
    let line = '';

    if (showIcon) {
      line += (useTextIcon ? category.textIcon : category.icon) + ' ';
    }

    line += category.displayName;

    if (showDescription) {
      line += ` - ${category.description}`;
    }

    lines.push(line);
  }

  return lines.join('\n');
}

/**
 * Format category statistics for display
 * @param {number|string} [characterId=null] - Optional character ID for known counts
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icons
 * @param {boolean} [options.showProgress=true] - Show progress bar
 * @param {boolean} [options.useTextIcon=false] - Use text icons
 * @returns {string} Formatted statistics
 */
function formatCategoryStatistics(characterId = null, options = {}) {
  const { showIcon = true, showProgress = true, useTextIcon = false } = options;

  const stats = getCategoryStatistics(characterId);
  const lines = ['=== Recipe Categories ===', ''];

  for (const stat of stats) {
    let line = '';

    if (showIcon) {
      line += (useTextIcon ? stat.textIcon : stat.icon) + ' ';
    }

    line += `${stat.displayName}: `;

    if (characterId) {
      line += `${stat.knownRecipes}/${stat.totalRecipes}`;

      if (showProgress && stat.totalRecipes > 0) {
        const progressBar = createProgressBar(stat.completionPercent, 10);
        line += ` ${progressBar} ${stat.completionPercent}%`;
      }
    } else {
      line += `${stat.totalRecipes} recipes`;
    }

    lines.push(line);
  }

  // Add total line
  const totalAll = stats.reduce((sum, s) => sum + s.totalRecipes, 0);
  const totalKnown = stats.reduce((sum, s) => sum + s.knownRecipes, 0);

  lines.push('');
  if (characterId) {
    const totalPercent = totalAll > 0 ? Math.round((totalKnown / totalAll) * 100) : 0;
    lines.push(`Total: ${totalKnown}/${totalAll} (${totalPercent}%)`);
  } else {
    lines.push(`Total: ${totalAll} recipes`);
  }

  return lines.join('\n');
}

/**
 * Create a text-based progress bar
 * @param {number} percent - Percentage (0-100)
 * @param {number} [width=10] - Width of progress bar
 * @returns {string} Progress bar string
 */
function createProgressBar(percent, width = 10) {
  const filled = Math.round((percent / 100) * width);
  const empty = width - filled;
  return '[' + '█'.repeat(filled) + '░'.repeat(empty) + ']';
}

/**
 * Format recipes by category for display
 * @param {Array<Object>} recipes - Recipes to format
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include category icons
 * @param {boolean} [options.showRarity=true] - Include rarity symbols
 * @param {boolean} [options.useTextIcon=false] - Use text icons
 * @returns {string} Formatted recipes grouped by category
 */
function formatRecipesByCategory(recipes, options = {}) {
  const { showIcon = true, showRarity = true, useTextIcon = false } = options;

  const grouped = groupRecipesByCategory(recipes);
  const lines = [];

  const raritySymbols = {
    common: ' ',
    uncommon: '+',
    rare: '*',
    epic: '!',
    legendary: '★'
  };

  for (const category of getAllCategories()) {
    const categoryRecipes = grouped[category.id];
    if (!categoryRecipes || categoryRecipes.length === 0) continue;

    // Category header
    let header = '';
    if (showIcon) {
      header += (useTextIcon ? category.textIcon : category.icon) + ' ';
    }
    header += `${category.displayName} (${categoryRecipes.length})`;
    lines.push(header);
    lines.push('-'.repeat(header.length));

    // Recipes
    for (const recipe of categoryRecipes) {
      let line = '  ';
      if (showRarity) {
        line += (raritySymbols[recipe.rarity] || ' ') + ' ';
      }
      line += recipe.name;
      if (recipe.skillLevelRequired) {
        line += ` (Lvl ${recipe.skillLevelRequired})`;
      }
      lines.push(line);
    }

    lines.push('');
  }

  // Uncategorized
  const uncategorized = grouped['uncategorized'];
  if (uncategorized && uncategorized.length > 0) {
    lines.push('Uncategorized');
    lines.push('-'.repeat(13));
    for (const recipe of uncategorized) {
      let line = '  ';
      if (showRarity) {
        line += (raritySymbols[recipe.rarity] || ' ') + ' ';
      }
      line += recipe.name;
      lines.push(line);
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ============================================
// Category Suggestion Functions
// ============================================

/**
 * Suggest a category for a recipe based on its properties
 * @param {Object} recipe - Recipe object
 * @returns {string|null} Suggested category ID or null if no suggestion
 */
function suggestCategoryForRecipe(recipe) {
  if (!recipe) return null;

  // Check item types in each category
  for (const category of getAllCategories()) {
    if (recipe.category === category.id) {
      return category.id;
    }

    // Check if output item name matches category item types
    const outputName = (recipe.outputItemId || recipe.name || '').toLowerCase();

    for (const itemType of category.itemTypes) {
      if (outputName.includes(itemType)) {
        return category.id;
      }
    }

    // Check if skill matches category related skills
    if (category.relatedSkills.includes(recipe.skillRequired)) {
      // Return skill-based suggestion only if it's a strong match
      if (category.id === CATEGORIES.ALCHEMY && recipe.skillRequired === 'alchemy') {
        return CATEGORIES.CONSUMABLES; // Alchemy typically produces consumables
      }
      if (category.id === CATEGORIES.ENCHANTING && recipe.skillRequired === 'enchanting') {
        return CATEGORIES.ENCHANTING;
      }
    }
  }

  return null;
}

/**
 * Validate that a recipe has a valid category
 * @param {Object} recipe - Recipe object
 * @returns {Object} Validation result with isValid and suggestion
 */
function validateRecipeCategory(recipe) {
  if (!recipe) {
    return {
      isValid: false,
      error: 'Recipe is null or undefined',
      suggestion: null
    };
  }

  if (!recipe.category) {
    return {
      isValid: false,
      error: 'Recipe has no category',
      suggestion: suggestCategoryForRecipe(recipe)
    };
  }

  if (!isValidCategory(recipe.category)) {
    return {
      isValid: false,
      error: `Invalid category: ${recipe.category}`,
      suggestion: suggestCategoryForRecipe(recipe)
    };
  }

  return {
    isValid: true,
    category: recipe.category,
    suggestion: null
  };
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  CATEGORIES,
  CATEGORY_METADATA,
  CATEGORY_ALIASES,

  // Category lookup
  getAllCategoryIds,
  getAllCategories,
  getCategoryById,
  getCategoryByName,
  resolveCategoryId,
  isValidCategory,
  getCategoryDisplayName,
  getCategoryDescription,
  getCategoryIcon,
  getCategoryRelatedSkills,
  getCategoryAliases,

  // Recipe filtering
  getRecipesByCategory,
  getKnownRecipesByCategory,
  groupRecipesByCategory,
  getKnownRecipesGroupedByCategory,
  filterRecipes,

  // Statistics
  getRecipeCountByCategory,
  getKnownRecipeCountByCategory,
  getCategoryStatistics,
  getTotalRecipeCount,
  getLargestCategory,

  // Formatting
  formatCategory,
  formatCategoryList,
  formatCategoryStatistics,
  createProgressBar,
  formatRecipesByCategory,

  // Category suggestions
  suggestCategoryForRecipe,
  validateRecipeCategory
};
