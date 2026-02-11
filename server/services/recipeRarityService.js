/**
 * Recipe Rarity Service
 * Manages recipe rarity tiers with metadata, filtering, bonuses, and display utilities
 * Tiers: common, uncommon, rare, epic, legendary
 */

const recipeDiscoveryService = require('./recipeDiscoveryService');

// ============================================
// Rarity Constants
// ============================================

// Rarity tier IDs (imported from recipeDiscoveryService for consistency)
const RARITIES = recipeDiscoveryService.RECIPE_RARITY;

// Rarity order for sorting (lowest to highest)
const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

// Rarity metadata with descriptions, colors, and display info
const RARITY_METADATA = {
  [RARITIES.COMMON]: {
    id: RARITIES.COMMON,
    name: 'Common',
    displayName: 'Common',
    description: 'Basic recipes that are easily found and learned.',
    color: '#9d9d9d',  // Gray
    colorName: 'gray',
    icon: '○',
    textIcon: '[C]',
    symbol: ' ',
    border: '─',
    sortOrder: 1,
    dropChance: recipeDiscoveryService.RARITY_DROP_CHANCES.common,
    priceMultiplier: recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.common,
    craftingBonusChance: 0,
    qualityBonus: 0,
    experienceMultiplier: 1.0
  },
  [RARITIES.UNCOMMON]: {
    id: RARITIES.UNCOMMON,
    name: 'Uncommon',
    displayName: 'Uncommon',
    description: 'Moderately rare recipes with improved crafting potential.',
    color: '#1eff00',  // Green
    colorName: 'green',
    icon: '◐',
    textIcon: '[U]',
    symbol: '+',
    border: '═',
    sortOrder: 2,
    dropChance: recipeDiscoveryService.RARITY_DROP_CHANCES.uncommon,
    priceMultiplier: recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.uncommon,
    craftingBonusChance: 0.05,  // 5% bonus crafting success
    qualityBonus: 5,
    experienceMultiplier: 1.25
  },
  [RARITIES.RARE]: {
    id: RARITIES.RARE,
    name: 'Rare',
    displayName: 'Rare',
    description: 'Hard to find recipes that produce superior items.',
    color: '#0070dd',  // Blue
    colorName: 'blue',
    icon: '●',
    textIcon: '[R]',
    symbol: '*',
    border: '╪',
    sortOrder: 3,
    dropChance: recipeDiscoveryService.RARITY_DROP_CHANCES.rare,
    priceMultiplier: recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.rare,
    craftingBonusChance: 0.10,  // 10% bonus crafting success
    qualityBonus: 10,
    experienceMultiplier: 1.5
  },
  [RARITIES.EPIC]: {
    id: RARITIES.EPIC,
    name: 'Epic',
    displayName: 'Epic',
    description: 'Very rare recipes for powerful, sought-after items.',
    color: '#a335ee',  // Purple
    colorName: 'purple',
    icon: '◆',
    textIcon: '[E]',
    symbol: '!',
    border: '╬',
    sortOrder: 4,
    dropChance: recipeDiscoveryService.RARITY_DROP_CHANCES.epic,
    priceMultiplier: recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.epic,
    craftingBonusChance: 0.15,  // 15% bonus crafting success
    qualityBonus: 20,
    experienceMultiplier: 2.0
  },
  [RARITIES.LEGENDARY]: {
    id: RARITIES.LEGENDARY,
    name: 'Legendary',
    displayName: 'Legendary',
    description: 'Extremely rare recipes of immense power, known only to master crafters.',
    color: '#ff8000',  // Orange
    colorName: 'orange',
    icon: '★',
    textIcon: '[L]',
    symbol: '★',
    border: '◈',
    sortOrder: 5,
    dropChance: recipeDiscoveryService.RARITY_DROP_CHANCES.legendary,
    priceMultiplier: recipeDiscoveryService.RARITY_PRICE_MULTIPLIERS.legendary,
    craftingBonusChance: 0.20,  // 20% bonus crafting success
    qualityBonus: 35,
    experienceMultiplier: 3.0
  }
};

// Rarity aliases for user input parsing
const RARITY_ALIASES = {
  // Common
  common: RARITIES.COMMON,
  normal: RARITIES.COMMON,
  basic: RARITIES.COMMON,
  standard: RARITIES.COMMON,
  white: RARITIES.COMMON,
  gray: RARITIES.COMMON,
  grey: RARITIES.COMMON,

  // Uncommon
  uncommon: RARITIES.UNCOMMON,
  green: RARITIES.UNCOMMON,
  improved: RARITIES.UNCOMMON,
  better: RARITIES.UNCOMMON,

  // Rare
  rare: RARITIES.RARE,
  blue: RARITIES.RARE,
  superior: RARITIES.RARE,

  // Epic
  epic: RARITIES.EPIC,
  purple: RARITIES.EPIC,
  exceptional: RARITIES.EPIC,
  powerful: RARITIES.EPIC,

  // Legendary
  legendary: RARITIES.LEGENDARY,
  orange: RARITIES.LEGENDARY,
  artifact: RARITIES.LEGENDARY,
  mythic: RARITIES.LEGENDARY,
  godlike: RARITIES.LEGENDARY
};

// ============================================
// Rarity Lookup Functions
// ============================================

/**
 * Get all rarity IDs in order
 * @returns {Array<string>} Array of rarity IDs from lowest to highest
 */
function getAllRarityIds() {
  return [...RARITY_ORDER];
}

/**
 * Get all rarities with metadata
 * @returns {Array<Object>} Array of rarity metadata objects sorted by sortOrder
 */
function getAllRarities() {
  return Object.values(RARITY_METADATA)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Get rarity metadata by ID
 * @param {string} rarityId - Rarity ID
 * @returns {Object|null} Rarity metadata or null if not found
 */
function getRarityById(rarityId) {
  if (!rarityId || typeof rarityId !== 'string') {
    return null;
  }

  const normalized = rarityId.toLowerCase().trim();
  return RARITY_METADATA[normalized] || null;
}

/**
 * Get rarity metadata by name or alias
 * @param {string} nameOrAlias - Rarity name or alias
 * @returns {Object|null} Rarity metadata or null if not found
 */
function getRarityByName(nameOrAlias) {
  if (!nameOrAlias || typeof nameOrAlias !== 'string') {
    return null;
  }

  const normalized = nameOrAlias.toLowerCase().trim();

  // Check if it's an alias
  const rarityId = RARITY_ALIASES[normalized];
  if (rarityId) {
    return RARITY_METADATA[rarityId] || null;
  }

  // Check if it's a direct rarity ID
  if (RARITY_METADATA[normalized]) {
    return RARITY_METADATA[normalized];
  }

  return null;
}

/**
 * Resolve a rarity name/alias to a rarity ID
 * @param {string} input - Rarity name, alias, or ID
 * @returns {string|null} Rarity ID or null if not found
 */
function resolveRarityId(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.toLowerCase().trim();

  // Check alias first
  if (RARITY_ALIASES[normalized]) {
    return RARITY_ALIASES[normalized];
  }

  // Check if it's already a valid rarity ID
  if (RARITY_METADATA[normalized]) {
    return normalized;
  }

  return null;
}

/**
 * Check if a string is a valid rarity ID or alias
 * @param {string} input - String to check
 * @returns {boolean} True if valid rarity
 */
function isValidRarity(input) {
  return resolveRarityId(input) !== null;
}

/**
 * Get the display name for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {string} Display name or the ID itself if not found
 */
function getRarityDisplayName(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.displayName : rarityId;
}

/**
 * Get the description for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {string} Description or empty string if not found
 */
function getRarityDescription(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.description : '';
}

/**
 * Get the icon for a rarity
 * @param {string} rarityId - Rarity ID
 * @param {boolean} [useTextIcon=false] - Use text icon instead of symbol
 * @returns {string} Icon or empty string if not found
 */
function getRarityIcon(rarityId, useTextIcon = false) {
  const rarity = getRarityById(rarityId);
  if (!rarity) return '';
  return useTextIcon ? rarity.textIcon : rarity.icon;
}

/**
 * Get the symbol for a rarity (used in lists)
 * @param {string} rarityId - Rarity ID
 * @returns {string} Symbol or space if not found
 */
function getRaritySymbol(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.symbol : ' ';
}

/**
 * Get the color for a rarity
 * @param {string} rarityId - Rarity ID
 * @param {boolean} [returnHex=true] - Return hex color (true) or color name (false)
 * @returns {string} Color value or empty string if not found
 */
function getRarityColor(rarityId, returnHex = true) {
  const rarity = getRarityById(rarityId);
  if (!rarity) return '';
  return returnHex ? rarity.color : rarity.colorName;
}

/**
 * Get all aliases for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {Array<string>} Array of aliases
 */
function getRarityAliases(rarityId) {
  if (!rarityId) return [];

  const normalized = rarityId.toLowerCase().trim();
  const aliases = [];

  for (const [alias, rId] of Object.entries(RARITY_ALIASES)) {
    if (rId === normalized) {
      aliases.push(alias);
    }
  }

  return aliases;
}

// ============================================
// Rarity Comparison Functions
// ============================================

/**
 * Get the sort order index for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Sort order index (0-4) or -1 if not found
 */
function getRaritySortOrder(rarityId) {
  const resolved = resolveRarityId(rarityId);
  if (!resolved) return -1;
  return RARITY_ORDER.indexOf(resolved);
}

/**
 * Compare two rarities
 * @param {string} rarity1 - First rarity ID
 * @param {string} rarity2 - Second rarity ID
 * @returns {number} -1 if rarity1 < rarity2, 0 if equal, 1 if rarity1 > rarity2
 */
function compareRarities(rarity1, rarity2) {
  const order1 = getRaritySortOrder(rarity1);
  const order2 = getRaritySortOrder(rarity2);

  if (order1 < order2) return -1;
  if (order1 > order2) return 1;
  return 0;
}

/**
 * Check if a rarity is at least a certain tier
 * @param {string} rarityId - Rarity to check
 * @param {string} minimumRarity - Minimum rarity required
 * @returns {boolean} True if rarityId is >= minimumRarity
 */
function isRarityAtLeast(rarityId, minimumRarity) {
  return compareRarities(rarityId, minimumRarity) >= 0;
}

/**
 * Check if a rarity is at most a certain tier
 * @param {string} rarityId - Rarity to check
 * @param {string} maximumRarity - Maximum rarity allowed
 * @returns {boolean} True if rarityId is <= maximumRarity
 */
function isRarityAtMost(rarityId, maximumRarity) {
  return compareRarities(rarityId, maximumRarity) <= 0;
}

/**
 * Check if a rarity is between two tiers (inclusive)
 * @param {string} rarityId - Rarity to check
 * @param {string} minRarity - Minimum rarity
 * @param {string} maxRarity - Maximum rarity
 * @returns {boolean} True if rarityId is between min and max
 */
function isRarityBetween(rarityId, minRarity, maxRarity) {
  return isRarityAtLeast(rarityId, minRarity) && isRarityAtMost(rarityId, maxRarity);
}

/**
 * Get the next rarity tier
 * @param {string} rarityId - Current rarity ID
 * @returns {string|null} Next rarity ID or null if already legendary
 */
function getNextRarity(rarityId) {
  const index = getRaritySortOrder(rarityId);
  if (index < 0 || index >= RARITY_ORDER.length - 1) return null;
  return RARITY_ORDER[index + 1];
}

/**
 * Get the previous rarity tier
 * @param {string} rarityId - Current rarity ID
 * @returns {string|null} Previous rarity ID or null if already common
 */
function getPreviousRarity(rarityId) {
  const index = getRaritySortOrder(rarityId);
  if (index <= 0) return null;
  return RARITY_ORDER[index - 1];
}

// ============================================
// Recipe Filtering Functions
// ============================================

/**
 * Get all recipes of a specific rarity
 * @param {string} rarityId - Rarity ID
 * @returns {Array<Object>} Array of recipe objects
 */
function getRecipesByRarity(rarityId) {
  const resolved = resolveRarityId(rarityId);
  if (!resolved) return [];

  return recipeDiscoveryService.getRecipesByRarity(resolved);
}

/**
 * Get known recipes of a specific rarity for a character
 * @param {number|string} characterId - Character ID
 * @param {string} rarityId - Rarity ID
 * @returns {Array<Object>} Array of known recipe objects
 */
function getKnownRecipesByRarity(characterId, rarityId) {
  const resolved = resolveRarityId(rarityId);
  if (!resolved) return [];

  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);
  return knownRecipes.filter(recipe => recipe.rarity === resolved);
}

/**
 * Get recipes grouped by rarity
 * @param {Array<Object>} [recipes=null] - Optional array of recipes (uses all recipes if null)
 * @returns {Object} Object with rarity IDs as keys and arrays of recipes as values
 */
function groupRecipesByRarity(recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  const grouped = {};

  // Initialize all rarities with empty arrays
  for (const rarityId of RARITY_ORDER) {
    grouped[rarityId] = [];
  }
  grouped['unknown'] = [];

  // Group recipes
  for (const recipe of recipeList) {
    const rarity = recipe.rarity;
    if (rarity && grouped[rarity]) {
      grouped[rarity].push(recipe);
    } else {
      grouped['unknown'].push(recipe);
    }
  }

  return grouped;
}

/**
 * Get recipes at or above a minimum rarity
 * @param {string} minimumRarity - Minimum rarity tier
 * @param {Array<Object>} [recipes=null] - Optional recipes to filter
 * @returns {Array<Object>} Filtered recipes
 */
function getRecipesAtLeastRarity(minimumRarity, recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  return recipeList.filter(recipe => isRarityAtLeast(recipe.rarity, minimumRarity));
}

/**
 * Get recipes at or below a maximum rarity
 * @param {string} maximumRarity - Maximum rarity tier
 * @param {Array<Object>} [recipes=null] - Optional recipes to filter
 * @returns {Array<Object>} Filtered recipes
 */
function getRecipesAtMostRarity(maximumRarity, recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  return recipeList.filter(recipe => isRarityAtMost(recipe.rarity, maximumRarity));
}

/**
 * Get recipes between two rarity tiers
 * @param {string} minRarity - Minimum rarity
 * @param {string} maxRarity - Maximum rarity
 * @param {Array<Object>} [recipes=null] - Optional recipes to filter
 * @returns {Array<Object>} Filtered recipes
 */
function getRecipesBetweenRarities(minRarity, maxRarity, recipes = null) {
  const recipeList = recipes || recipeDiscoveryService.getAllRecipes();
  return recipeList.filter(recipe => isRarityBetween(recipe.rarity, minRarity, maxRarity));
}

/**
 * Sort recipes by rarity
 * @param {Array<Object>} recipes - Recipes to sort
 * @param {boolean} [ascending=true] - Sort ascending (common first) or descending
 * @returns {Array<Object>} Sorted recipes (new array)
 */
function sortRecipesByRarity(recipes, ascending = true) {
  return [...recipes].sort((a, b) => {
    const comparison = compareRarities(a.rarity, b.rarity);
    return ascending ? comparison : -comparison;
  });
}

// ============================================
// Rarity Statistics Functions
// ============================================

/**
 * Get recipe count by rarity
 * @param {Array<Object>} [recipes=null] - Optional recipes to count (uses all if null)
 * @returns {Object} Object with rarity IDs as keys and counts as values
 */
function getRecipeCountByRarity(recipes = null) {
  const grouped = groupRecipesByRarity(recipes);
  const counts = {};

  for (const [rarity, rarityRecipes] of Object.entries(grouped)) {
    counts[rarity] = rarityRecipes.length;
  }

  return counts;
}

/**
 * Get known recipe count by rarity for a character
 * @param {number|string} characterId - Character ID
 * @returns {Object} Object with rarity IDs as keys and counts as values
 */
function getKnownRecipeCountByRarity(characterId) {
  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);
  return getRecipeCountByRarity(knownRecipes);
}

/**
 * Get rarity statistics including total and known recipes
 * @param {number|string} [characterId=null] - Optional character ID for known counts
 * @returns {Array<Object>} Array of rarity stats sorted by sortOrder
 */
function getRarityStatistics(characterId = null) {
  const allRecipes = recipeDiscoveryService.getAllRecipes();
  const totalCounts = getRecipeCountByRarity(allRecipes);

  const knownCounts = characterId
    ? getKnownRecipeCountByRarity(characterId)
    : {};

  const stats = [];

  for (const rarity of getAllRarities()) {
    const totalCount = totalCounts[rarity.id] || 0;
    const knownCount = knownCounts[rarity.id] || 0;

    stats.push({
      ...rarity,
      totalRecipes: totalCount,
      knownRecipes: knownCount,
      completionPercent: totalCount > 0 ? Math.round((knownCount / totalCount) * 100) : 0
    });
  }

  return stats;
}

/**
 * Get the highest rarity from a list of recipes
 * @param {Array<Object>} recipes - Recipes to check
 * @returns {Object|null} Rarity metadata of highest rarity, or null if no recipes
 */
function getHighestRarity(recipes) {
  if (!recipes || recipes.length === 0) return null;

  let highest = null;
  let highestOrder = -1;

  for (const recipe of recipes) {
    const order = getRaritySortOrder(recipe.rarity);
    if (order > highestOrder) {
      highestOrder = order;
      highest = recipe.rarity;
    }
  }

  return getRarityById(highest);
}

/**
 * Get the lowest rarity from a list of recipes
 * @param {Array<Object>} recipes - Recipes to check
 * @returns {Object|null} Rarity metadata of lowest rarity, or null if no recipes
 */
function getLowestRarity(recipes) {
  if (!recipes || recipes.length === 0) return null;

  let lowest = null;
  let lowestOrder = Infinity;

  for (const recipe of recipes) {
    const order = getRaritySortOrder(recipe.rarity);
    if (order >= 0 && order < lowestOrder) {
      lowestOrder = order;
      lowest = recipe.rarity;
    }
  }

  return getRarityById(lowest);
}

// ============================================
// Crafting Bonus Functions
// ============================================

/**
 * Get crafting bonus chance for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Bonus chance (0-1) or 0 if not found
 */
function getCraftingBonusChance(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.craftingBonusChance : 0;
}

/**
 * Get quality bonus for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Quality bonus or 0 if not found
 */
function getQualityBonus(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.qualityBonus : 0;
}

/**
 * Get experience multiplier for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Experience multiplier or 1 if not found
 */
function getExperienceMultiplier(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.experienceMultiplier : 1.0;
}

/**
 * Get drop chance for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Drop chance (0-1) or 0 if not found
 */
function getDropChance(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.dropChance : 0;
}

/**
 * Get price multiplier for a rarity
 * @param {string} rarityId - Rarity ID
 * @returns {number} Price multiplier or 1 if not found
 */
function getPriceMultiplier(rarityId) {
  const rarity = getRarityById(rarityId);
  return rarity ? rarity.priceMultiplier : 1;
}

/**
 * Calculate total crafting bonuses for a recipe
 * @param {Object} recipe - Recipe object
 * @param {number} [skillLevel=1] - Crafter's skill level
 * @returns {Object} Bonus calculations
 */
function calculateCraftingBonuses(recipe, skillLevel = 1) {
  if (!recipe || !recipe.rarity) {
    return {
      bonusChance: 0,
      qualityBonus: 0,
      experienceMultiplier: 1.0,
      effectiveBonusChance: 0
    };
  }

  const rarity = getRarityById(recipe.rarity);
  if (!rarity) {
    return {
      bonusChance: 0,
      qualityBonus: 0,
      experienceMultiplier: 1.0,
      effectiveBonusChance: 0
    };
  }

  // Skill level can provide additional bonus
  const skillBonus = Math.min(skillLevel * 0.002, 0.10); // Max 10% from skill

  return {
    bonusChance: rarity.craftingBonusChance,
    qualityBonus: rarity.qualityBonus,
    experienceMultiplier: rarity.experienceMultiplier,
    effectiveBonusChance: Math.min(rarity.craftingBonusChance + skillBonus, 0.50) // Cap at 50%
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format rarity for display
 * @param {string} rarityId - Rarity ID
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icon
 * @param {boolean} [options.showDescription=false] - Include description
 * @param {boolean} [options.useTextIcon=false] - Use text icon instead of symbol
 * @returns {string} Formatted rarity string
 */
function formatRarity(rarityId, options = {}) {
  const { showIcon = true, showDescription = false, useTextIcon = false } = options;

  const rarity = getRarityById(rarityId);
  if (!rarity) return rarityId;

  let result = '';

  if (showIcon) {
    result += (useTextIcon ? rarity.textIcon : rarity.icon) + ' ';
  }

  result += rarity.displayName;

  if (showDescription) {
    result += `: ${rarity.description}`;
  }

  return result;
}

/**
 * Format rarity list for display
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icons
 * @param {boolean} [options.showDescription=true] - Include descriptions
 * @param {boolean} [options.showBonuses=false] - Include crafting bonuses
 * @param {boolean} [options.useTextIcon=false] - Use text icons instead of symbols
 * @returns {string} Formatted rarity list
 */
function formatRarityList(options = {}) {
  const { showIcon = true, showDescription = true, showBonuses = false, useTextIcon = false } = options;

  const lines = ['=== Recipe Rarities ===', ''];

  for (const rarity of getAllRarities()) {
    let line = '';

    if (showIcon) {
      line += (useTextIcon ? rarity.textIcon : rarity.icon) + ' ';
    }

    line += rarity.displayName;

    if (showDescription) {
      line += ` - ${rarity.description}`;
    }

    lines.push(line);

    if (showBonuses) {
      lines.push(`    Drop: ${(rarity.dropChance * 100).toFixed(1)}% | Price: x${rarity.priceMultiplier} | XP: x${rarity.experienceMultiplier}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format rarity statistics for display
 * @param {number|string} [characterId=null] - Optional character ID for known counts
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include icons
 * @param {boolean} [options.showProgress=true] - Show progress bar
 * @param {boolean} [options.useTextIcon=false] - Use text icons
 * @returns {string} Formatted statistics
 */
function formatRarityStatistics(characterId = null, options = {}) {
  const { showIcon = true, showProgress = true, useTextIcon = false } = options;

  const stats = getRarityStatistics(characterId);
  const lines = ['=== Recipes by Rarity ===', ''];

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
 * Format recipes by rarity for display
 * @param {Array<Object>} recipes - Recipes to format
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include rarity icons
 * @param {boolean} [options.showSkill=true] - Include skill level
 * @param {boolean} [options.useTextIcon=false] - Use text icons
 * @returns {string} Formatted recipes grouped by rarity
 */
function formatRecipesByRarity(recipes, options = {}) {
  const { showIcon = true, showSkill = true, useTextIcon = false } = options;

  const grouped = groupRecipesByRarity(recipes);
  const lines = [];

  for (const rarity of getAllRarities()) {
    const rarityRecipes = grouped[rarity.id];
    if (!rarityRecipes || rarityRecipes.length === 0) continue;

    // Rarity header
    let header = '';
    if (showIcon) {
      header += (useTextIcon ? rarity.textIcon : rarity.icon) + ' ';
    }
    header += `${rarity.displayName} (${rarityRecipes.length})`;
    lines.push(header);
    lines.push(rarity.border.repeat(header.length));

    // Recipes
    for (const recipe of rarityRecipes) {
      let line = `  ${rarity.symbol} ${recipe.name}`;
      if (showSkill && recipe.skillLevelRequired) {
        line += ` (${recipe.skillRequired} Lvl ${recipe.skillLevelRequired})`;
      }
      lines.push(line);
    }

    lines.push('');
  }

  // Unknown rarity
  const unknown = grouped['unknown'];
  if (unknown && unknown.length > 0) {
    lines.push('Unknown Rarity');
    lines.push('-'.repeat(14));
    for (const recipe of unknown) {
      lines.push(`  ? ${recipe.name}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format a recipe name with rarity prefix
 * @param {Object} recipe - Recipe object
 * @param {Object} [options={}] - Formatting options
 * @param {boolean} [options.showIcon=true] - Include rarity icon
 * @param {boolean} [options.showBrackets=true] - Wrap rarity in brackets
 * @param {boolean} [options.useTextIcon=false] - Use text icon
 * @returns {string} Formatted recipe name
 */
function formatRecipeNameWithRarity(recipe, options = {}) {
  const { showIcon = true, showBrackets = true, useTextIcon = false } = options;

  if (!recipe) return 'Unknown Recipe';

  const rarity = getRarityById(recipe.rarity);
  if (!rarity) return recipe.name || 'Unknown Recipe';

  let prefix = '';

  if (showIcon) {
    prefix = useTextIcon ? rarity.textIcon : rarity.icon;
  } else if (showBrackets) {
    prefix = `[${rarity.displayName}]`;
  }

  return prefix ? `${prefix} ${recipe.name}` : recipe.name;
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  RARITIES,
  RARITY_ORDER,
  RARITY_METADATA,
  RARITY_ALIASES,

  // Rarity lookup
  getAllRarityIds,
  getAllRarities,
  getRarityById,
  getRarityByName,
  resolveRarityId,
  isValidRarity,
  getRarityDisplayName,
  getRarityDescription,
  getRarityIcon,
  getRaritySymbol,
  getRarityColor,
  getRarityAliases,

  // Rarity comparison
  getRaritySortOrder,
  compareRarities,
  isRarityAtLeast,
  isRarityAtMost,
  isRarityBetween,
  getNextRarity,
  getPreviousRarity,

  // Recipe filtering
  getRecipesByRarity,
  getKnownRecipesByRarity,
  groupRecipesByRarity,
  getRecipesAtLeastRarity,
  getRecipesAtMostRarity,
  getRecipesBetweenRarities,
  sortRecipesByRarity,

  // Statistics
  getRecipeCountByRarity,
  getKnownRecipeCountByRarity,
  getRarityStatistics,
  getHighestRarity,
  getLowestRarity,

  // Crafting bonuses
  getCraftingBonusChance,
  getQualityBonus,
  getExperienceMultiplier,
  getDropChance,
  getPriceMultiplier,
  calculateCraftingBonuses,

  // Formatting
  formatRarity,
  formatRarityList,
  formatRarityStatistics,
  createProgressBar,
  formatRecipesByRarity,
  formatRecipeNameWithRarity
};
