/**
 * Recipes Command
 * Parses and executes the "recipes" command to display known recipes
 */

const recipeDiscoveryService = require('../services/recipeDiscoveryService');

// Recipes command aliases
const RECIPES_ALIASES = [
  'recipes',
  'recipe',
  'recipebook',
  'recipe book',
  'known recipes',
  'my recipes',
  'crafting recipes',
  'view recipes',
  'check recipes',
  'list recipes'
];

// Recipes command prefixes (for subcommands)
const RECIPES_PREFIXES = [
  'recipes ',
  'recipe '
];

// Subcommand types
const SUBCOMMAND_TYPES = {
  ALL: 'all',           // Show all known recipes (default)
  SKILL: 'skill',       // Filter by crafting skill
  CATEGORY: 'category', // Filter by recipe category
  DETAIL: 'detail',     // Show detailed info for one recipe
  SEARCH: 'search'      // Search recipes by name
};

// Skill aliases for filtering
const SKILL_ALIASES = {
  // Blacksmithing
  blacksmithing: 'blacksmithing',
  smithing: 'blacksmithing',
  smith: 'blacksmithing',
  forge: 'blacksmithing',
  metalwork: 'blacksmithing',

  // Leatherworking
  leatherworking: 'leatherworking',
  leather: 'leatherworking',
  leatherwork: 'leatherworking',
  tanning: 'leatherworking',

  // Tailoring
  tailoring: 'tailoring',
  tailor: 'tailoring',
  sewing: 'tailoring',
  cloth: 'tailoring',

  // Alchemy
  alchemy: 'alchemy',
  potions: 'alchemy',
  potion: 'alchemy',
  brewing: 'alchemy',

  // Enchanting
  enchanting: 'enchanting',
  enchant: 'enchanting',
  magic: 'enchanting',

  // Jewelcrafting
  jewelcrafting: 'jewelcrafting',
  jewelry: 'jewelcrafting',
  jeweler: 'jewelcrafting',
  gems: 'jewelcrafting',

  // Cooking
  cooking: 'cooking',
  cook: 'cooking',
  food: 'cooking',
  culinary: 'cooking',

  // Engineering
  engineering: 'engineering',
  engineer: 'engineering',
  gadgets: 'engineering',
  mechanical: 'engineering'
};

// Category aliases for filtering
const CATEGORY_ALIASES = {
  // Weapons
  weapons: recipeDiscoveryService.RECIPE_CATEGORIES.WEAPONS,
  weapon: recipeDiscoveryService.RECIPE_CATEGORIES.WEAPONS,
  arms: recipeDiscoveryService.RECIPE_CATEGORIES.WEAPONS,

  // Armor
  armor: recipeDiscoveryService.RECIPE_CATEGORIES.ARMOR,
  armour: recipeDiscoveryService.RECIPE_CATEGORIES.ARMOR,
  protective: recipeDiscoveryService.RECIPE_CATEGORIES.ARMOR,

  // Consumables
  consumables: recipeDiscoveryService.RECIPE_CATEGORIES.CONSUMABLES,
  consumable: recipeDiscoveryService.RECIPE_CATEGORIES.CONSUMABLES,
  potions: recipeDiscoveryService.RECIPE_CATEGORIES.CONSUMABLES,

  // Jewelry
  jewelry: recipeDiscoveryService.RECIPE_CATEGORIES.JEWELRY,
  jewellery: recipeDiscoveryService.RECIPE_CATEGORIES.JEWELRY,
  rings: recipeDiscoveryService.RECIPE_CATEGORIES.JEWELRY,
  amulets: recipeDiscoveryService.RECIPE_CATEGORIES.JEWELRY,

  // Tools
  tools: recipeDiscoveryService.RECIPE_CATEGORIES.TOOLS,
  tool: recipeDiscoveryService.RECIPE_CATEGORIES.TOOLS,

  // Materials
  materials: recipeDiscoveryService.RECIPE_CATEGORIES.MATERIALS,
  material: recipeDiscoveryService.RECIPE_CATEGORIES.MATERIALS,
  components: recipeDiscoveryService.RECIPE_CATEGORIES.MATERIALS,

  // Enchanting
  enchanting: recipeDiscoveryService.RECIPE_CATEGORIES.ENCHANTING,
  enchants: recipeDiscoveryService.RECIPE_CATEGORIES.ENCHANTING,

  // Alchemy
  alchemy: recipeDiscoveryService.RECIPE_CATEGORIES.ALCHEMY,
  alchemical: recipeDiscoveryService.RECIPE_CATEGORIES.ALCHEMY
};

// Rarity display symbols
const RARITY_SYMBOLS = {
  common: ' ',
  uncommon: '+',
  rare: '*',
  epic: '!',
  legendary: '\u2605' // Star character
};

// Rarity display names
const RARITY_DISPLAY_NAMES = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary'
};

/**
 * Check if input is a recipes command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a recipes command
 */
function isRecipesCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact recipes aliases
  if (RECIPES_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a recipes prefix (for subcommands)
  for (const prefix of RECIPES_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a recipes command to determine the subcommand and options
 * @param {string} input - Player input string
 * @returns {Object} Parse result with command type and options
 */
function parseRecipesCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isRecipes: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isRecipes: false,
      error: 'Empty input'
    };
  }

  // Check for exact recipes commands (show all recipes)
  if (RECIPES_ALIASES.includes(normalized)) {
    return {
      isRecipes: true,
      subcommand: SUBCOMMAND_TYPES.ALL,
      originalInput: input
    };
  }

  // Check for prefixed recipes commands (with subcommand)
  for (const prefix of RECIPES_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();

      if (args.length === 0) {
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.ALL,
          originalInput: input
        };
      }

      // Check for 'all' or 'list' subcommand
      if (args === 'all' || args === 'list') {
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.ALL,
          originalInput: input
        };
      }

      // Check for skill filter
      if (SKILL_ALIASES[args]) {
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.SKILL,
          skill: SKILL_ALIASES[args],
          originalInput: input
        };
      }

      // Check for category filter
      if (CATEGORY_ALIASES[args]) {
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.CATEGORY,
          category: CATEGORY_ALIASES[args],
          originalInput: input
        };
      }

      // Check for search prefix
      if (args.startsWith('search ') || args.startsWith('find ')) {
        const searchTerm = args.replace(/^(search|find)\s+/, '').trim();
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.SEARCH,
          searchTerm,
          originalInput: input
        };
      }

      // Check if it's a specific recipe name for detail view
      const recipe = findRecipeByName(args);
      if (recipe) {
        return {
          isRecipes: true,
          subcommand: SUBCOMMAND_TYPES.DETAIL,
          recipeId: recipe.id,
          recipeName: recipe.name,
          originalInput: input
        };
      }

      // Unknown argument - could be a recipe name they don't have
      return {
        isRecipes: true,
        subcommand: SUBCOMMAND_TYPES.SEARCH,
        searchTerm: args,
        unknownRecipe: true,
        originalInput: input
      };
    }
  }

  // Not a recipes command
  return {
    isRecipes: false,
    originalInput: input
  };
}

/**
 * Find a recipe by name (exact or partial match)
 * @param {string} name - Recipe name to search for
 * @returns {Object|null} Recipe object or null
 */
function findRecipeByName(name) {
  if (!name || typeof name !== 'string') {
    return null;
  }

  const normalizedName = name.toLowerCase().trim();
  const allRecipes = recipeDiscoveryService.getAllRecipes();

  // Try exact match first
  for (const recipe of allRecipes) {
    if (recipe.name.toLowerCase() === normalizedName) {
      return recipe;
    }
    if (recipe.id.toLowerCase() === normalizedName) {
      return recipe;
    }
  }

  // Try partial match
  for (const recipe of allRecipes) {
    if (recipe.name.toLowerCase().includes(normalizedName)) {
      return recipe;
    }
  }

  return null;
}

/**
 * Execute a recipes command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options for the recipes command
 * @param {string} [options.subcommand='all'] - Subcommand type
 * @param {string} [options.skill] - Skill filter
 * @param {string} [options.category] - Category filter
 * @param {string} [options.recipeId] - Specific recipe ID
 * @param {string} [options.searchTerm] - Search term
 * @returns {Promise<Object>} Result containing the recipes data
 */
async function executeRecipes(characterId, options = {}) {
  if (!characterId || (typeof characterId !== 'number' && typeof characterId !== 'string')) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const charId = typeof characterId === 'string' ? parseInt(characterId, 10) : characterId;
  if (isNaN(charId) || charId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const subcommand = options.subcommand || SUBCOMMAND_TYPES.ALL;

  try {
    // Load character recipes from cache/database
    await recipeDiscoveryService.loadCharacterRecipes(charId);

    switch (subcommand) {
      case SUBCOMMAND_TYPES.SKILL:
        return await executeSkillRecipes(charId, options.skill);

      case SUBCOMMAND_TYPES.CATEGORY:
        return await executeCategoryRecipes(charId, options.category);

      case SUBCOMMAND_TYPES.DETAIL:
        return await executeRecipeDetail(charId, options.recipeId, options.recipeName);

      case SUBCOMMAND_TYPES.SEARCH:
        return await executeRecipeSearch(charId, options.searchTerm, options.unknownRecipe);

      case SUBCOMMAND_TYPES.ALL:
      default:
        return await executeAllRecipes(charId);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while retrieving recipes',
      errorCode: 'RECIPES_ERROR'
    };
  }
}

/**
 * Execute full recipes display (all known recipes grouped by skill)
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} All known recipes data
 */
async function executeAllRecipes(characterId) {
  const recipes = recipeDiscoveryService.getKnownRecipes(characterId);

  // Group recipes by skill
  const recipesBySkill = {};
  for (const skill of recipeDiscoveryService.CRAFTING_SKILLS) {
    recipesBySkill[skill] = [];
  }
  recipesBySkill['other'] = [];

  for (const recipe of recipes) {
    const skill = recipe.skillRequired || 'other';
    if (!recipesBySkill[skill]) {
      recipesBySkill[skill] = [];
    }
    recipesBySkill[skill].push(recipe);
  }

  // Count totals
  const totalRecipes = recipes.length;
  const skillCounts = {};
  for (const [skill, skillRecipes] of Object.entries(recipesBySkill)) {
    skillCounts[skill] = skillRecipes.length;
  }

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.ALL,
    characterId,
    recipes,
    recipesBySkill,
    totalRecipes,
    skillCounts,
    skills: recipeDiscoveryService.CRAFTING_SKILLS
  };
}

/**
 * Execute recipes display for a specific crafting skill
 * @param {number} characterId - ID of the character
 * @param {string} skill - Skill to filter by
 * @returns {Promise<Object>} Filtered recipes data
 */
async function executeSkillRecipes(characterId, skill) {
  if (!skill) {
    return {
      success: false,
      error: 'Skill is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  const recipes = recipeDiscoveryService.getKnownRecipesBySkill(characterId, skill);

  // Sort by skill level required
  recipes.sort((a, b) => (a.skillLevelRequired || 1) - (b.skillLevelRequired || 1));

  // Get skill display name
  const skillDisplayNames = {
    blacksmithing: 'Blacksmithing',
    leatherworking: 'Leatherworking',
    tailoring: 'Tailoring',
    alchemy: 'Alchemy',
    enchanting: 'Enchanting',
    jewelcrafting: 'Jewelcrafting',
    cooking: 'Cooking',
    engineering: 'Engineering'
  };

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.SKILL,
    characterId,
    skill,
    skillDisplayName: skillDisplayNames[skill] || skill,
    recipes,
    count: recipes.length
  };
}

/**
 * Execute recipes display for a specific category
 * @param {number} characterId - ID of the character
 * @param {string} category - Category to filter by
 * @returns {Promise<Object>} Filtered recipes data
 */
async function executeCategoryRecipes(characterId, category) {
  if (!category) {
    return {
      success: false,
      error: 'Category is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  const allKnown = recipeDiscoveryService.getKnownRecipes(characterId);
  const recipes = allKnown.filter(r => r.category === category);

  // Sort by skill level required
  recipes.sort((a, b) => (a.skillLevelRequired || 1) - (b.skillLevelRequired || 1));

  // Get category display name
  const categoryDisplayNames = {
    weapons: 'Weapons',
    armor: 'Armor',
    consumables: 'Consumables',
    jewelry: 'Jewelry',
    tools: 'Tools',
    materials: 'Materials',
    enchanting: 'Enchanting',
    alchemy: 'Alchemy'
  };

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.CATEGORY,
    characterId,
    category,
    categoryDisplayName: categoryDisplayNames[category] || category,
    recipes,
    count: recipes.length
  };
}

/**
 * Execute detailed recipe display for one recipe
 * @param {number} characterId - ID of the character
 * @param {string} recipeId - Recipe ID to show
 * @param {string} recipeName - Recipe name (for display)
 * @returns {Promise<Object>} Detailed recipe data
 */
async function executeRecipeDetail(characterId, recipeId, recipeName) {
  if (!recipeId) {
    return {
      success: false,
      error: 'Recipe ID is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  // Get recipe info
  const recipe = recipeDiscoveryService.getRecipe(recipeId);

  if (!recipe) {
    return {
      success: false,
      error: `Recipe not found: ${recipeName || recipeId}`,
      errorCode: 'RECIPE_NOT_FOUND'
    };
  }

  // Check if character knows this recipe
  const known = recipeDiscoveryService.knowsRecipe(characterId, recipeId);

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.DETAIL,
    characterId,
    recipe,
    known,
    recipeId: recipe.id,
    recipeName: recipe.name,
    description: recipe.description,
    skillRequired: recipe.skillRequired,
    skillLevelRequired: recipe.skillLevelRequired || 1,
    category: recipe.category,
    rarity: recipe.rarity,
    rarityDisplayName: RARITY_DISPLAY_NAMES[recipe.rarity] || recipe.rarity,
    outputItemId: recipe.outputItemId,
    outputQuantity: recipe.outputQuantity || 1,
    materials: recipe.materials || [],
    purchasable: recipe.purchasable,
    basePrice: recipe.basePrice
  };
}

/**
 * Execute recipe search
 * @param {number} characterId - ID of the character
 * @param {string} searchTerm - Search term
 * @param {boolean} unknownRecipe - Whether this was an unknown recipe lookup
 * @returns {Promise<Object>} Search results
 */
async function executeRecipeSearch(characterId, searchTerm, unknownRecipe = false) {
  if (!searchTerm) {
    return {
      success: false,
      error: 'Search term is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  const normalizedTerm = searchTerm.toLowerCase().trim();
  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);

  // Search through known recipes
  const matchingRecipes = knownRecipes.filter(recipe => {
    const name = (recipe.name || '').toLowerCase();
    const description = (recipe.description || '').toLowerCase();
    const skill = (recipe.skillRequired || '').toLowerCase();
    const category = (recipe.category || '').toLowerCase();

    return name.includes(normalizedTerm) ||
           description.includes(normalizedTerm) ||
           skill.includes(normalizedTerm) ||
           category.includes(normalizedTerm);
  });

  // Sort by relevance (name match first)
  matchingRecipes.sort((a, b) => {
    const aNameMatch = a.name.toLowerCase().includes(normalizedTerm);
    const bNameMatch = b.name.toLowerCase().includes(normalizedTerm);
    if (aNameMatch && !bNameMatch) return -1;
    if (!aNameMatch && bNameMatch) return 1;
    return 0;
  });

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.SEARCH,
    characterId,
    searchTerm,
    recipes: matchingRecipes,
    count: matchingRecipes.length,
    unknownRecipe
  };
}

/**
 * Execute a recipes command for a character using parsed command
 * @param {number} characterId - ID of the character
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options
 * @returns {Promise<Object>} Result containing the recipes result or error
 */
async function executeRecipesCommand(characterId, input, options = {}) {
  const parsed = parseRecipesCommand(input);

  if (!parsed.isRecipes) {
    return {
      success: false,
      isRecipesCommand: false,
      error: 'Not a recipes command',
      errorCode: 'NOT_RECIPES_COMMAND'
    };
  }

  const result = await executeRecipes(characterId, {
    ...options,
    subcommand: parsed.subcommand,
    skill: parsed.skill,
    category: parsed.category,
    recipeId: parsed.recipeId,
    recipeName: parsed.recipeName,
    searchTerm: parsed.searchTerm,
    unknownRecipe: parsed.unknownRecipe
  });

  return {
    ...result,
    isRecipesCommand: true
  };
}

/**
 * Format a single recipe for display in a list
 * @param {Object} recipe - Recipe data object
 * @param {Object} options - Formatting options
 * @returns {string} Formatted recipe line
 */
function formatRecipeLine(recipe, options = {}) {
  const { showSkillLevel = true, showRarity = true } = options;

  const raritySymbol = showRarity ? (RARITY_SYMBOLS[recipe.rarity] || ' ') : '';
  let line = `${raritySymbol} ${recipe.name}`;

  if (showSkillLevel) {
    line += ` (Lvl ${recipe.skillLevelRequired || 1})`;
  }

  return line;
}

/**
 * Format recipes result for text output
 * @param {Object} recipesResult - Result from executeRecipes
 * @param {Object} options - Formatting options
 * @returns {string} Formatted text description
 */
function formatRecipesResult(recipesResult, options = {}) {
  if (!recipesResult || !recipesResult.success) {
    return recipesResult?.error || 'Could not retrieve recipes.';
  }

  const { showSkillLevel = true, showRarity = true } = options;
  const lines = [];

  switch (recipesResult.subcommand) {
    case SUBCOMMAND_TYPES.ALL:
      lines.push('=== Known Recipes ===');
      lines.push('');

      if (recipesResult.totalRecipes === 0) {
        lines.push('You don\'t know any recipes yet.');
        lines.push('');
        lines.push('Recipes can be found, purchased from vendors, or earned as quest rewards.');
      } else {
        // Display recipes grouped by skill
        const skillDisplayNames = {
          blacksmithing: 'Blacksmithing',
          leatherworking: 'Leatherworking',
          tailoring: 'Tailoring',
          alchemy: 'Alchemy',
          enchanting: 'Enchanting',
          jewelcrafting: 'Jewelcrafting',
          cooking: 'Cooking',
          engineering: 'Engineering'
        };

        for (const skill of recipesResult.skills) {
          const skillRecipes = recipesResult.recipesBySkill[skill] || [];
          if (skillRecipes.length > 0) {
            lines.push(`-- ${skillDisplayNames[skill] || skill} --`);
            for (const recipe of skillRecipes) {
              lines.push('  ' + formatRecipeLine(recipe, { showSkillLevel, showRarity }));
            }
            lines.push('');
          }
        }

        // Check for 'other' category
        const otherRecipes = recipesResult.recipesBySkill['other'] || [];
        if (otherRecipes.length > 0) {
          lines.push('-- Other --');
          for (const recipe of otherRecipes) {
            lines.push('  ' + formatRecipeLine(recipe, { showSkillLevel, showRarity }));
          }
          lines.push('');
        }

        lines.push(`Total Recipes: ${recipesResult.totalRecipes}`);
        lines.push('');
        lines.push('Rarity: [space]=Common, +=Uncommon, *=Rare, !=Epic, \u2605=Legendary');
      }
      break;

    case SUBCOMMAND_TYPES.SKILL:
      lines.push(`=== ${recipesResult.skillDisplayName} Recipes ===`);
      lines.push('');

      if (recipesResult.count === 0) {
        lines.push(`You don't know any ${recipesResult.skillDisplayName.toLowerCase()} recipes.`);
      } else {
        for (const recipe of recipesResult.recipes) {
          lines.push('  ' + formatRecipeLine(recipe, { showSkillLevel, showRarity }));
        }
        lines.push('');
        lines.push(`Total: ${recipesResult.count} recipe(s)`);
      }
      break;

    case SUBCOMMAND_TYPES.CATEGORY:
      lines.push(`=== ${recipesResult.categoryDisplayName} Recipes ===`);
      lines.push('');

      if (recipesResult.count === 0) {
        lines.push(`You don't know any ${recipesResult.categoryDisplayName.toLowerCase()} recipes.`);
      } else {
        for (const recipe of recipesResult.recipes) {
          lines.push('  ' + formatRecipeLine(recipe, { showSkillLevel, showRarity }));
        }
        lines.push('');
        lines.push(`Total: ${recipesResult.count} recipe(s)`);
      }
      break;

    case SUBCOMMAND_TYPES.DETAIL:
      lines.push(`=== ${recipesResult.recipeName} ===`);
      lines.push('');
      lines.push(recipesResult.description || 'No description available.');
      lines.push('');
      lines.push(`Rarity: ${recipesResult.rarityDisplayName}`);
      lines.push(`Skill Required: ${recipesResult.skillRequired} (Level ${recipesResult.skillLevelRequired})`);
      lines.push(`Category: ${recipesResult.category}`);
      lines.push(`Output: ${recipesResult.outputItemId} x${recipesResult.outputQuantity}`);

      if (recipesResult.materials && recipesResult.materials.length > 0) {
        lines.push('');
        lines.push('Materials:');
        for (const material of recipesResult.materials) {
          lines.push(`  - ${material.itemId || material.name} x${material.quantity || 1}`);
        }
      }

      if (!recipesResult.known) {
        lines.push('');
        lines.push('** You do not know this recipe **');
        if (recipesResult.purchasable) {
          lines.push(`This recipe can be purchased for ${recipesResult.basePrice} copper.`);
        }
      }
      break;

    case SUBCOMMAND_TYPES.SEARCH:
      lines.push(`=== Recipe Search: "${recipesResult.searchTerm}" ===`);
      lines.push('');

      if (recipesResult.count === 0) {
        if (recipesResult.unknownRecipe) {
          lines.push(`You don't know any recipes matching "${recipesResult.searchTerm}".`);
          lines.push('');
          lines.push('Use "recipes" to see all your known recipes.');
        } else {
          lines.push('No matching recipes found.');
        }
      } else {
        for (const recipe of recipesResult.recipes) {
          lines.push('  ' + formatRecipeLine(recipe, { showSkillLevel, showRarity }));
        }
        lines.push('');
        lines.push(`Found: ${recipesResult.count} recipe(s)`);
      }
      break;

    default:
      lines.push('Unknown recipes display type.');
  }

  return lines.join('\n');
}

/**
 * Get all recipes command aliases
 * @returns {Array<string>} Array of recipes command aliases
 */
function getRecipesAliases() {
  return [...RECIPES_ALIASES];
}

/**
 * Get all recipes prefixes
 * @returns {Array<string>} Array of recipes prefixes
 */
function getRecipesPrefixes() {
  return [...RECIPES_PREFIXES];
}

/**
 * Get all skill aliases
 * @returns {Object} Skill aliases mapping
 */
function getSkillAliases() {
  return { ...SKILL_ALIASES };
}

/**
 * Get all category aliases
 * @returns {Object} Category aliases mapping
 */
function getCategoryAliases() {
  return { ...CATEGORY_ALIASES };
}

/**
 * Add a custom recipes alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addRecipesAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!RECIPES_ALIASES.includes(normalized)) {
    RECIPES_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom recipes prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addRecipesPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!RECIPES_PREFIXES.includes(normalized)) {
    RECIPES_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isRecipesCommand,
  parseRecipesCommand,

  // Execution functions
  executeRecipes,
  executeRecipesCommand,
  executeAllRecipes,
  executeSkillRecipes,
  executeCategoryRecipes,
  executeRecipeDetail,
  executeRecipeSearch,

  // Helper functions
  findRecipeByName,

  // Formatting
  formatRecipesResult,
  formatRecipeLine,

  // Alias management
  getRecipesAliases,
  getRecipesPrefixes,
  getSkillAliases,
  getCategoryAliases,
  addRecipesAlias,
  addRecipesPrefix,

  // Constants (for reference)
  RECIPES_ALIASES,
  RECIPES_PREFIXES,
  SUBCOMMAND_TYPES,
  SKILL_ALIASES,
  CATEGORY_ALIASES,
  RARITY_SYMBOLS,
  RARITY_DISPLAY_NAMES
};
