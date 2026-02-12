/**
 * Craft Command
 * Parses and executes the "craft" command for crafting items from recipes
 */

const recipeDiscoveryService = require('../services/recipeDiscoveryService');
const recipeRequirementService = require('../services/recipeRequirementService');

// Craft command aliases
const CRAFT_ALIASES = [
  'craft',
  'make',
  'create',
  'build',
  'forge',
  'brew',
  'cook',
  'construct',
  'assemble'
];

// Craft command prefixes (for specifying what to craft)
const CRAFT_PREFIXES = [
  'craft ',
  'make ',
  'create ',
  'build ',
  'forge ',
  'brew ',
  'cook ',
  'construct ',
  'assemble '
];

// Subcommand types for craft command
const SUBCOMMAND_TYPES = {
  LIST: 'list',           // Show all craftable recipes
  SELECT: 'select',       // Craft a specific recipe by name/id
  HELP: 'help'            // Show craft help
};

// Help keywords
const HELP_KEYWORDS = ['help', '?', 'how', 'info'];

// List keywords
const LIST_KEYWORDS = ['list', 'all', 'available', 'craftable', 'what'];

/**
 * Check if input is a craft command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a craft command
 */
function isCraftCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact craft aliases (just the command alone)
  if (CRAFT_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a craft prefix (for specifying recipe)
  for (const prefix of CRAFT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a craft command to determine what to craft
 * @param {string} input - Player input string
 * @returns {Object} Parse result with command type and options
 */
function parseCraftCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isCraft: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isCraft: false,
      error: 'Empty input'
    };
  }

  // Check for exact craft command (no arguments - show list)
  if (CRAFT_ALIASES.includes(normalized)) {
    return {
      isCraft: true,
      subcommand: SUBCOMMAND_TYPES.LIST,
      originalInput: input
    };
  }

  // Check for prefixed craft commands
  for (const prefix of CRAFT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();
      const originalArgs = input.slice(prefix.length).trim();

      if (args.length === 0) {
        return {
          isCraft: true,
          subcommand: SUBCOMMAND_TYPES.LIST,
          originalInput: input
        };
      }

      // Check for help subcommand
      if (HELP_KEYWORDS.includes(args)) {
        return {
          isCraft: true,
          subcommand: SUBCOMMAND_TYPES.HELP,
          originalInput: input
        };
      }

      // Check for list subcommand
      if (LIST_KEYWORDS.includes(args)) {
        return {
          isCraft: true,
          subcommand: SUBCOMMAND_TYPES.LIST,
          originalInput: input
        };
      }

      // Otherwise, assume it's a recipe name/id to craft
      return {
        isCraft: true,
        subcommand: SUBCOMMAND_TYPES.SELECT,
        recipeName: originalArgs,
        recipeNameLower: args,
        originalInput: input
      };
    }
  }

  // Not a craft command
  return {
    isCraft: false,
    originalInput: input
  };
}

/**
 * Find a recipe by name or id (checks known recipes first, then all recipes)
 * @param {number|string} characterId - Character ID
 * @param {string} name - Recipe name or ID to search for
 * @returns {Object|null} Recipe object or null
 */
function findRecipeForCrafting(characterId, name) {
  if (!name || typeof name !== 'string') {
    return null;
  }

  const normalizedName = name.toLowerCase().trim();
  const knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);

  // Try exact match on known recipes first (by name)
  for (const recipe of knownRecipes) {
    if (recipe.name.toLowerCase() === normalizedName) {
      return { ...recipe, isKnown: true };
    }
  }

  // Try exact match by ID on known recipes
  for (const recipe of knownRecipes) {
    if (recipe.id.toLowerCase() === normalizedName) {
      return { ...recipe, isKnown: true };
    }
  }

  // Try partial match on known recipes
  for (const recipe of knownRecipes) {
    if (recipe.name.toLowerCase().includes(normalizedName)) {
      return { ...recipe, isKnown: true };
    }
  }

  // If not found in known recipes, check all recipes to give better error message
  const allRecipes = recipeDiscoveryService.getAllRecipes();

  // Try exact match on all recipes
  for (const recipe of allRecipes) {
    if (recipe.name.toLowerCase() === normalizedName) {
      return { ...recipe, isKnown: false };
    }
  }

  // Try exact match by ID on all recipes
  for (const recipe of allRecipes) {
    if (recipe.id.toLowerCase() === normalizedName) {
      return { ...recipe, isKnown: false };
    }
  }

  // Try partial match on all recipes
  for (const recipe of allRecipes) {
    if (recipe.name.toLowerCase().includes(normalizedName)) {
      return { ...recipe, isKnown: false };
    }
  }

  return null;
}

/**
 * Find multiple matching recipes for a search term
 * @param {number|string} characterId - Character ID
 * @param {string} searchTerm - Search term
 * @param {boolean} knownOnly - Only search known recipes
 * @returns {Array} Array of matching recipes
 */
function findMatchingRecipes(characterId, searchTerm, knownOnly = true) {
  if (!searchTerm || typeof searchTerm !== 'string') {
    return [];
  }

  const normalizedTerm = searchTerm.toLowerCase().trim();
  const recipes = knownOnly
    ? recipeDiscoveryService.getKnownRecipes(characterId)
    : recipeDiscoveryService.getAllRecipes();

  return recipes.filter(recipe => {
    const name = recipe.name.toLowerCase();
    const id = recipe.id.toLowerCase();
    return name.includes(normalizedTerm) || id.includes(normalizedTerm);
  }).map(recipe => ({
    ...recipe,
    isKnown: knownOnly || recipeDiscoveryService.knowsRecipe(characterId, recipe.id)
  }));
}

/**
 * Execute craft command - list available craftable recipes
 * @param {number|string} characterId - Character ID
 * @param {Object} [options] - Options
 * @param {string} [options.skill] - Filter by skill
 * @param {string} [options.category] - Filter by category
 * @returns {Promise<Object>} Result with craftable recipes
 */
async function executeCraftList(characterId, options = {}) {
  if (!characterId) {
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

  try {
    // Load character recipes
    await recipeDiscoveryService.loadCharacterRecipes(charId);

    // Get craftable recipes using requirement service
    const craftableResult = await recipeRequirementService.getCraftableRecipes(charId, {
      skill: options.skill,
      category: options.category
    });

    if (!craftableResult.success) {
      return {
        success: false,
        error: craftableResult.error || 'Failed to get craftable recipes',
        errorCode: craftableResult.errorCode || 'CRAFT_ERROR'
      };
    }

    return {
      success: true,
      subcommand: SUBCOMMAND_TYPES.LIST,
      characterId: charId,
      craftable: craftableResult.craftable,
      notCraftable: craftableResult.notCraftable,
      summary: craftableResult.summary
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while getting craftable recipes',
      errorCode: 'CRAFT_ERROR'
    };
  }
}

/**
 * Execute craft command - select and validate a specific recipe
 * @param {number|string} characterId - Character ID
 * @param {string} recipeName - Recipe name or ID to craft
 * @returns {Promise<Object>} Result with recipe validation
 */
async function executeCraftSelect(characterId, recipeName) {
  if (!characterId) {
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

  if (!recipeName || typeof recipeName !== 'string' || recipeName.trim().length === 0) {
    return {
      success: false,
      error: 'Recipe name is required',
      errorCode: 'RECIPE_NAME_REQUIRED'
    };
  }

  try {
    // Load character recipes
    await recipeDiscoveryService.loadCharacterRecipes(charId);

    // Find the recipe
    const recipe = findRecipeForCrafting(charId, recipeName);

    if (!recipe) {
      // Check for similar recipes to suggest
      const allMatches = findMatchingRecipes(charId, recipeName, false);

      return {
        success: false,
        error: `Recipe not found: "${recipeName}"`,
        errorCode: 'RECIPE_NOT_FOUND',
        suggestions: allMatches.slice(0, 3).map(r => r.name)
      };
    }

    // Check if character knows the recipe
    if (!recipe.isKnown) {
      return {
        success: false,
        error: `You do not know how to craft "${recipe.name}". Learn this recipe first.`,
        errorCode: 'RECIPE_NOT_KNOWN',
        recipe: {
          id: recipe.id,
          name: recipe.name,
          description: recipe.description,
          skillRequired: recipe.skillRequired,
          skillLevelRequired: recipe.skillLevelRequired || 1
        }
      };
    }

    // Check all requirements for crafting
    const requirementCheck = await recipeRequirementService.checkAllRequirements(charId, recipe.id, {
      checkKnown: false  // Already verified above
    });

    return {
      success: true,
      subcommand: SUBCOMMAND_TYPES.SELECT,
      characterId: charId,
      recipe: {
        id: recipe.id,
        name: recipe.name,
        description: recipe.description,
        category: recipe.category,
        rarity: recipe.rarity,
        skillRequired: recipe.skillRequired,
        skillLevelRequired: recipe.skillLevelRequired || 1,
        outputItemId: recipe.outputItemId,
        outputQuantity: recipe.outputQuantity || 1,
        materials: recipe.materials || []
      },
      canCraft: requirementCheck.canCraft,
      checks: requirementCheck.checks,
      failures: requirementCheck.failures,
      message: requirementCheck.message
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while checking recipe',
      errorCode: 'CRAFT_ERROR'
    };
  }
}

/**
 * Execute craft help command
 * @returns {Object} Help information
 */
function executeCraftHelp() {
  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.HELP,
    helpText: [
      '=== Crafting Help ===',
      '',
      'Commands:',
      '  craft              - List all craftable recipes',
      '  craft list         - List all craftable recipes',
      '  craft <name>       - Craft a specific recipe',
      '  craft help         - Show this help',
      '',
      'Examples:',
      '  craft iron dagger  - Craft an iron dagger',
      '  craft healing      - Craft a healing potion',
      '  make leather armor - Make leather armor',
      '  brew antidote      - Brew an antidote',
      '',
      'Notes:',
      '  - You must know a recipe before you can craft it',
      '  - Recipes require specific skill levels',
      '  - Materials are consumed when crafting',
      '  - Use "recipes" to see your known recipes'
    ]
  };
}

/**
 * Execute a craft command for a character using parsed command
 * @param {number|string} characterId - Character ID
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options
 * @returns {Promise<Object>} Result containing the craft result or error
 */
async function executeCraftCommand(characterId, input, options = {}) {
  const parsed = parseCraftCommand(input);

  if (!parsed.isCraft) {
    return {
      success: false,
      isCraftCommand: false,
      error: 'Not a craft command',
      errorCode: 'NOT_CRAFT_COMMAND'
    };
  }

  let result;

  switch (parsed.subcommand) {
    case SUBCOMMAND_TYPES.HELP:
      result = executeCraftHelp();
      break;

    case SUBCOMMAND_TYPES.SELECT:
      result = await executeCraftSelect(characterId, parsed.recipeName);
      break;

    case SUBCOMMAND_TYPES.LIST:
    default:
      result = await executeCraftList(characterId, options);
      break;
  }

  return {
    ...result,
    isCraftCommand: true
  };
}

// ============================================
// Formatting Functions
// ============================================

// Rarity symbols for display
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
 * Format a single recipe for display in craft list
 * @param {Object} recipe - Recipe data
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted recipe line
 */
function formatCraftRecipeLine(recipe, options = {}) {
  const { showRarity = true, showSkillLevel = true } = options;

  const raritySymbol = showRarity ? (RARITY_SYMBOLS[recipe.rarity] || ' ') : '';
  let line = `${raritySymbol} ${recipe.recipeName || recipe.name}`;

  if (showSkillLevel) {
    line += ` (Lvl ${recipe.skillLevelRequired || 1})`;
  }

  return line;
}

/**
 * Format craft command result for text output
 * @param {Object} craftResult - Result from executeCraftCommand
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted text description
 */
function formatCraftResult(craftResult, options = {}) {
  if (!craftResult) {
    return 'Could not process craft command.';
  }

  if (!craftResult.success && !craftResult.isCraftCommand) {
    return craftResult.error || 'Not a craft command.';
  }

  const lines = [];

  switch (craftResult.subcommand) {
    case SUBCOMMAND_TYPES.HELP:
      return craftResult.helpText.join('\n');

    case SUBCOMMAND_TYPES.LIST:
      if (!craftResult.success) {
        return craftResult.error || 'Could not retrieve craftable recipes.';
      }

      lines.push('=== Craftable Recipes ===');
      lines.push('');

      if (craftResult.craftable.length === 0) {
        lines.push('You cannot craft any recipes right now.');
        lines.push('');
        if (craftResult.summary.knownRecipes > 0) {
          lines.push(`You know ${craftResult.summary.knownRecipes} recipes, but lack the required skill level or materials.`);
        } else {
          lines.push('Learn some recipes first with "recipes" command.');
        }
      } else {
        // Group by skill
        const bySkill = {};
        for (const recipe of craftResult.craftable) {
          const skill = recipe.skill || 'other';
          if (!bySkill[skill]) {
            bySkill[skill] = [];
          }
          bySkill[skill].push(recipe);
        }

        // Display skill names nicely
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

        for (const [skill, recipes] of Object.entries(bySkill)) {
          lines.push(`-- ${skillDisplayNames[skill] || skill} --`);
          for (const recipe of recipes) {
            lines.push('  ' + formatCraftRecipeLine(recipe, options));
          }
          lines.push('');
        }

        lines.push(`Ready to craft: ${craftResult.craftable.length} of ${craftResult.summary.knownRecipes} known recipes`);
        lines.push('');
        lines.push('Use "craft <recipe name>" to craft an item.');
      }

      // Show legend
      lines.push('');
      lines.push('Rarity: [space]=Common, +=Uncommon, *=Rare, !=Epic, \u2605=Legendary');
      break;

    case SUBCOMMAND_TYPES.SELECT:
      if (!craftResult.success) {
        let errorMsg = craftResult.error;

        if (craftResult.suggestions && craftResult.suggestions.length > 0) {
          errorMsg += `\n\nDid you mean: ${craftResult.suggestions.join(', ')}?`;
        }

        return errorMsg;
      }

      const recipe = craftResult.recipe;
      lines.push(`=== Craft: ${recipe.name} ===`);
      lines.push('');
      lines.push(recipe.description || 'No description available.');
      lines.push('');
      lines.push(`Skill: ${recipe.skillRequired} (Level ${recipe.skillLevelRequired})`);
      lines.push(`Rarity: ${RARITY_DISPLAY_NAMES[recipe.rarity] || recipe.rarity}`);
      lines.push(`Output: ${recipe.outputItemId} x${recipe.outputQuantity}`);

      // Show materials
      if (recipe.materials && recipe.materials.length > 0) {
        lines.push('');
        lines.push('Materials Required:');

        const materialCheck = craftResult.checks && craftResult.checks.materials;
        if (materialCheck && materialCheck.materials) {
          for (const mat of materialCheck.materials) {
            const status = mat.hasSufficient ? '\u2713' : '\u2717';
            lines.push(`  ${status} ${mat.itemName}: ${mat.currentQuantity}/${mat.requiredQuantity}`);
          }
        } else {
          for (const mat of recipe.materials) {
            lines.push(`  - ${mat.itemId || mat.name}: x${mat.quantity || 1}`);
          }
        }
      }

      // Show skill check
      const skillCheck = craftResult.checks && craftResult.checks.skillLevel;
      if (skillCheck) {
        lines.push('');
        const status = skillCheck.meetsRequirement ? '\u2713' : '\u2717';
        lines.push(`${status} Skill: ${skillCheck.skill} ${skillCheck.currentLevel}/${skillCheck.requiredLevel}`);
      }

      // Show can craft status
      lines.push('');
      if (craftResult.canCraft) {
        lines.push('\u2713 Ready to craft!');
        lines.push('');
        lines.push('(Actual crafting will be implemented in the next task)');
      } else {
        lines.push('\u2717 Cannot craft yet');
        if (craftResult.failures && craftResult.failures.length > 0) {
          for (const failure of craftResult.failures) {
            lines.push(`  - ${failure.message}`);
          }
        }
      }
      break;

    default:
      return craftResult.error || 'Unknown craft command type.';
  }

  return lines.join('\n');
}

// ============================================
// Alias Management Functions
// ============================================

/**
 * Get all craft command aliases
 * @returns {Array<string>} Array of craft command aliases
 */
function getCraftAliases() {
  return [...CRAFT_ALIASES];
}

/**
 * Get all craft prefixes
 * @returns {Array<string>} Array of craft prefixes
 */
function getCraftPrefixes() {
  return [...CRAFT_PREFIXES];
}

/**
 * Add a custom craft alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addCraftAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!CRAFT_ALIASES.includes(normalized)) {
    CRAFT_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom craft prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addCraftPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!CRAFT_PREFIXES.includes(normalized)) {
    CRAFT_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Parsing functions
  isCraftCommand,
  parseCraftCommand,

  // Recipe finding
  findRecipeForCrafting,
  findMatchingRecipes,

  // Execution functions
  executeCraftList,
  executeCraftSelect,
  executeCraftHelp,
  executeCraftCommand,

  // Formatting
  formatCraftResult,
  formatCraftRecipeLine,

  // Alias management
  getCraftAliases,
  getCraftPrefixes,
  addCraftAlias,
  addCraftPrefix,

  // Constants (for reference)
  CRAFT_ALIASES,
  CRAFT_PREFIXES,
  SUBCOMMAND_TYPES,
  HELP_KEYWORDS,
  LIST_KEYWORDS,
  RARITY_SYMBOLS,
  RARITY_DISPLAY_NAMES
};
