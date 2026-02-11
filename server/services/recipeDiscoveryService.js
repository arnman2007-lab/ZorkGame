/**
 * Recipe Discovery Service
 * Manages recipe discovery through various sources: finding, buying, and quest rewards
 * Handles recipe learning, known recipes tracking, and discovery sources
 */

const db = require('../database');

// ============================================
// Constants
// ============================================

// How recipes can be discovered
const DISCOVERY_SOURCES = {
  FOUND: 'found',           // Found in world (loot, treasure, exploration)
  PURCHASED: 'purchased',   // Bought from NPC/shop
  QUEST_REWARD: 'quest_reward',  // Reward from completing a quest
  TRAINER: 'trainer',       // Learned from skill trainer NPC
  CRAFTED: 'crafted',       // Discovered through experimentation (crafting)
  GIFT: 'gift',             // Gift from another player or NPC
  EVENT: 'event',           // From a special event
  STARTING: 'starting'      // Starting recipe for class/race
};

// Recipe rarity tiers
const RECIPE_RARITY = {
  COMMON: 'common',         // Easily found, basic crafting
  UNCOMMON: 'uncommon',     // Moderately rare
  RARE: 'rare',             // Hard to find
  EPIC: 'epic',             // Very rare, powerful items
  LEGENDARY: 'legendary'    // Extremely rare, best-in-slot items
};

// Drop chance modifiers by rarity (base percentages)
const RARITY_DROP_CHANCES = {
  common: 0.15,       // 15% base
  uncommon: 0.08,     // 8% base
  rare: 0.03,         // 3% base
  epic: 0.01,         // 1% base
  legendary: 0.002    // 0.2% base
};

// Rarity price multipliers for shop purchases
const RARITY_PRICE_MULTIPLIERS = {
  common: 1,
  uncommon: 3,
  rare: 10,
  epic: 50,
  legendary: 250
};

// Recipe categories for organization
const RECIPE_CATEGORIES = {
  WEAPONS: 'weapons',
  ARMOR: 'armor',
  CONSUMABLES: 'consumables',
  JEWELRY: 'jewelry',
  TOOLS: 'tools',
  MATERIALS: 'materials',
  ENCHANTING: 'enchanting',
  ALCHEMY: 'alchemy'
};

// Skill types that can have recipes
const CRAFTING_SKILLS = [
  'blacksmithing',
  'leatherworking',
  'tailoring',
  'alchemy',
  'enchanting',
  'jewelcrafting',
  'cooking',
  'engineering'
];

// ============================================
// In-Memory Storage
// ============================================

// Cache of all available recipes (loaded from DB)
let recipeCache = new Map();

// Cache of character known recipes
let characterRecipeCache = new Map();

// Discovery attempt tracking (to prevent spam)
let discoveryAttempts = new Map();

// ============================================
// Recipe Data Structures
// ============================================

// Sample recipe data structure for reference
const RECIPE_TEMPLATE = {
  id: null,
  name: '',
  description: '',
  category: RECIPE_CATEGORIES.CONSUMABLES,
  rarity: RECIPE_RARITY.COMMON,
  skillRequired: 'alchemy',
  skillLevelRequired: 1,
  materials: [],  // [{ itemId, quantity }]
  outputItemId: null,
  outputQuantity: 1,
  discoverable: true,
  purchasable: true,
  basePrice: 100,  // copper
  questReward: false,
  trainerAvailable: true
};

// Predefined discoverable recipes (before DB integration)
const DISCOVERABLE_RECIPES = {
  // Alchemy Recipes
  'recipe_minor_healing_potion': {
    id: 'recipe_minor_healing_potion',
    name: 'Recipe: Minor Healing Potion',
    description: 'A simple formula for brewing a minor healing potion.',
    category: RECIPE_CATEGORIES.ALCHEMY,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'alchemy',
    skillLevelRequired: 1,
    outputItemId: 'minor_healing_potion',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 50,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['forest', 'meadow', 'village'],
    dropFromNpcs: ['goblin', 'bandit']
  },
  'recipe_healing_potion': {
    id: 'recipe_healing_potion',
    name: 'Recipe: Healing Potion',
    description: 'A formula for brewing a standard healing potion.',
    category: RECIPE_CATEGORIES.ALCHEMY,
    rarity: RECIPE_RARITY.UNCOMMON,
    skillRequired: 'alchemy',
    skillLevelRequired: 10,
    outputItemId: 'healing_potion',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 200,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['dungeon', 'cave', 'ruins'],
    dropFromNpcs: ['orc_shaman', 'witch']
  },
  'recipe_mana_potion': {
    id: 'recipe_mana_potion',
    name: 'Recipe: Mana Potion',
    description: 'A mystical formula for restoring magical energy.',
    category: RECIPE_CATEGORIES.ALCHEMY,
    rarity: RECIPE_RARITY.UNCOMMON,
    skillRequired: 'alchemy',
    skillLevelRequired: 15,
    outputItemId: 'mana_potion',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 300,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['mage_tower', 'library', 'arcane_sanctum'],
    dropFromNpcs: ['mage', 'sorcerer']
  },
  'recipe_antidote': {
    id: 'recipe_antidote',
    name: 'Recipe: Antidote',
    description: 'A cure for common poisons.',
    category: RECIPE_CATEGORIES.ALCHEMY,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'alchemy',
    skillLevelRequired: 5,
    outputItemId: 'antidote',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 75,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['swamp', 'jungle', 'apothecary'],
    dropFromNpcs: ['snake', 'spider', 'herbalist']
  },

  // Blacksmithing Recipes
  'recipe_iron_dagger': {
    id: 'recipe_iron_dagger',
    name: 'Recipe: Iron Dagger',
    description: 'Basic smithing instructions for an iron dagger.',
    category: RECIPE_CATEGORIES.WEAPONS,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'blacksmithing',
    skillLevelRequired: 1,
    outputItemId: 'iron_dagger',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 100,
    questReward: false,
    trainerAvailable: true,
    dropLocations: ['smithy', 'mine', 'village'],
    dropFromNpcs: ['bandit', 'goblin_warrior']
  },
  'recipe_iron_sword': {
    id: 'recipe_iron_sword',
    name: 'Recipe: Iron Sword',
    description: 'Instructions for forging a reliable iron sword.',
    category: RECIPE_CATEGORIES.WEAPONS,
    rarity: RECIPE_RARITY.UNCOMMON,
    skillRequired: 'blacksmithing',
    skillLevelRequired: 10,
    outputItemId: 'iron_sword',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 350,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['barracks', 'armory', 'ruins'],
    dropFromNpcs: ['orc_warrior', 'knight']
  },
  'recipe_steel_sword': {
    id: 'recipe_steel_sword',
    name: 'Recipe: Steel Sword',
    description: 'Advanced smithing techniques for a steel blade.',
    category: RECIPE_CATEGORIES.WEAPONS,
    rarity: RECIPE_RARITY.RARE,
    skillRequired: 'blacksmithing',
    skillLevelRequired: 25,
    outputItemId: 'steel_sword',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 1500,
    questReward: true,
    trainerAvailable: false,
    dropLocations: ['forge', 'dungeon', 'castle'],
    dropFromNpcs: ['master_smith_ghost', 'elite_guard']
  },

  // Leatherworking Recipes
  'recipe_leather_armor': {
    id: 'recipe_leather_armor',
    name: 'Recipe: Leather Armor',
    description: 'Pattern for crafting basic leather armor.',
    category: RECIPE_CATEGORIES.ARMOR,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'leatherworking',
    skillLevelRequired: 1,
    outputItemId: 'leather_armor',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 80,
    questReward: false,
    trainerAvailable: true,
    dropLocations: ['tannery', 'hunting_lodge', 'forest'],
    dropFromNpcs: ['hunter', 'wolf']
  },
  'recipe_leather_boots': {
    id: 'recipe_leather_boots',
    name: 'Recipe: Leather Boots',
    description: 'Pattern for crafting sturdy leather boots.',
    category: RECIPE_CATEGORIES.ARMOR,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'leatherworking',
    skillLevelRequired: 5,
    outputItemId: 'leather_boots',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 60,
    questReward: false,
    trainerAvailable: true,
    dropLocations: ['tannery', 'cobbler', 'village'],
    dropFromNpcs: ['wolf', 'bear']
  },

  // Cooking Recipes
  'recipe_roasted_meat': {
    id: 'recipe_roasted_meat',
    name: 'Recipe: Roasted Meat',
    description: 'A simple recipe for roasting meat over an open fire.',
    category: RECIPE_CATEGORIES.CONSUMABLES,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'cooking',
    skillLevelRequired: 1,
    outputItemId: 'roasted_meat',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 25,
    questReward: false,
    trainerAvailable: true,
    dropLocations: ['tavern', 'kitchen', 'campsite'],
    dropFromNpcs: []
  },
  'recipe_hearty_stew': {
    id: 'recipe_hearty_stew',
    name: 'Recipe: Hearty Stew',
    description: 'A filling stew that restores health and stamina.',
    category: RECIPE_CATEGORIES.CONSUMABLES,
    rarity: RECIPE_RARITY.UNCOMMON,
    skillRequired: 'cooking',
    skillLevelRequired: 15,
    outputItemId: 'hearty_stew',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 150,
    questReward: true,
    trainerAvailable: true,
    dropLocations: ['tavern', 'inn', 'manor'],
    dropFromNpcs: ['chef']
  },

  // Jewelcrafting Recipes
  'recipe_copper_ring': {
    id: 'recipe_copper_ring',
    name: 'Recipe: Copper Ring',
    description: 'Basic jewelry design for a copper ring.',
    category: RECIPE_CATEGORIES.JEWELRY,
    rarity: RECIPE_RARITY.COMMON,
    skillRequired: 'jewelcrafting',
    skillLevelRequired: 1,
    outputItemId: 'copper_ring',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 40,
    questReward: false,
    trainerAvailable: true,
    dropLocations: ['jeweler', 'mine', 'treasure_chest'],
    dropFromNpcs: ['thief', 'merchant']
  },
  'recipe_silver_amulet': {
    id: 'recipe_silver_amulet',
    name: 'Recipe: Silver Amulet',
    description: 'Design for crafting a silver amulet with minor enchantment slots.',
    category: RECIPE_CATEGORIES.JEWELRY,
    rarity: RECIPE_RARITY.RARE,
    skillRequired: 'jewelcrafting',
    skillLevelRequired: 20,
    outputItemId: 'silver_amulet',
    outputQuantity: 1,
    discoverable: true,
    purchasable: true,
    basePrice: 800,
    questReward: true,
    trainerAvailable: false,
    dropLocations: ['temple', 'crypt', 'noble_manor'],
    dropFromNpcs: ['noble', 'priest']
  },

  // Epic/Legendary Recipes
  'recipe_flamebrand_sword': {
    id: 'recipe_flamebrand_sword',
    name: 'Recipe: Flamebrand Sword',
    description: 'Ancient dwarven techniques for forging a blade imbued with fire.',
    category: RECIPE_CATEGORIES.WEAPONS,
    rarity: RECIPE_RARITY.EPIC,
    skillRequired: 'blacksmithing',
    skillLevelRequired: 50,
    outputItemId: 'flamebrand_sword',
    outputQuantity: 1,
    discoverable: true,
    purchasable: false,
    basePrice: 50000,
    questReward: true,
    trainerAvailable: false,
    dropLocations: ['volcano', 'dragon_lair', 'ancient_forge'],
    dropFromNpcs: ['fire_elemental', 'dragon']
  },
  'recipe_elixir_of_immortality': {
    id: 'recipe_elixir_of_immortality',
    name: 'Recipe: Elixir of Immortality',
    description: 'The legendary formula sought by alchemists for centuries.',
    category: RECIPE_CATEGORIES.ALCHEMY,
    rarity: RECIPE_RARITY.LEGENDARY,
    skillRequired: 'alchemy',
    skillLevelRequired: 75,
    outputItemId: 'elixir_of_immortality',
    outputQuantity: 1,
    discoverable: true,
    purchasable: false,
    basePrice: 500000,
    questReward: true,
    trainerAvailable: false,
    dropLocations: ['philosophers_tomb', 'ancient_library'],
    dropFromNpcs: ['lich', 'ancient_alchemist']
  }
};

// ============================================
// Cache Management
// ============================================

/**
 * Load all recipes from database into cache
 * @returns {Promise<Map>} Recipe cache
 */
async function loadRecipeCache() {
  try {
    // First, load from predefined recipes
    for (const [id, recipe] of Object.entries(DISCOVERABLE_RECIPES)) {
      recipeCache.set(id, { ...recipe });
    }

    // Then try to load from database (if available)
    if (db && typeof db.query === 'function') {
      const [rows] = await db.query('SELECT * FROM recipes');
      if (rows && rows.length > 0) {
        for (const row of rows) {
          const recipe = {
            id: row.id,
            name: row.name,
            skillRequired: row.skill_required,
            materials: JSON.parse(row.materials_json || '[]'),
            outputItemId: row.output_item_id,
            outputQuantity: row.output_quantity,
            // Default values for DB recipes
            rarity: RECIPE_RARITY.COMMON,
            discoverable: true,
            purchasable: true,
            basePrice: 100
          };
          recipeCache.set(row.id.toString(), recipe);
        }
      }
    }

    return recipeCache;
  } catch (error) {
    // Database might not be available, use predefined recipes only
    console.log('Recipe cache loaded from predefined recipes only');
    return recipeCache;
  }
}

/**
 * Load character's known recipes into cache
 * @param {number|string} characterId - Character ID
 * @returns {Promise<Set>} Set of known recipe IDs
 */
async function loadCharacterRecipes(characterId) {
  const charId = characterId.toString();

  if (!characterRecipeCache.has(charId)) {
    characterRecipeCache.set(charId, new Set());
  }

  try {
    if (db && typeof db.query === 'function') {
      const [rows] = await db.query(
        'SELECT recipe_id FROM character_recipes WHERE character_id = ?',
        [characterId]
      );

      if (rows && rows.length > 0) {
        const knownRecipes = characterRecipeCache.get(charId);
        for (const row of rows) {
          knownRecipes.add(row.recipe_id.toString());
        }
      }
    }
  } catch (error) {
    // Database might not be available
  }

  return characterRecipeCache.get(charId);
}

/**
 * Clear recipe cache
 */
function clearRecipeCache() {
  recipeCache.clear();
}

/**
 * Clear character recipe cache
 * @param {number|string} [characterId] - Optional specific character to clear
 */
function clearCharacterRecipeCache(characterId) {
  if (characterId) {
    characterRecipeCache.delete(characterId.toString());
  } else {
    characterRecipeCache.clear();
  }
}

// ============================================
// Recipe Lookup Functions
// ============================================

/**
 * Get a recipe by ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Object|null} Recipe data or null
 */
function getRecipe(recipeId) {
  const id = recipeId.toString();

  // Check predefined recipes first
  if (DISCOVERABLE_RECIPES[id]) {
    return { ...DISCOVERABLE_RECIPES[id] };
  }

  // Check cache
  if (recipeCache.has(id)) {
    return { ...recipeCache.get(id) };
  }

  return null;
}

/**
 * Get all recipes
 * @returns {Array} Array of all recipes
 */
function getAllRecipes() {
  const recipes = [];

  for (const recipe of Object.values(DISCOVERABLE_RECIPES)) {
    recipes.push({ ...recipe });
  }

  return recipes;
}

/**
 * Get recipes by category
 * @param {string} category - Recipe category
 * @returns {Array} Array of recipes in category
 */
function getRecipesByCategory(category) {
  return getAllRecipes().filter(r => r.category === category);
}

/**
 * Get recipes by skill
 * @param {string} skill - Crafting skill name
 * @returns {Array} Array of recipes for skill
 */
function getRecipesBySkill(skill) {
  return getAllRecipes().filter(r => r.skillRequired === skill);
}

/**
 * Get recipes by rarity
 * @param {string} rarity - Rarity tier
 * @returns {Array} Array of recipes of rarity
 */
function getRecipesByRarity(rarity) {
  return getAllRecipes().filter(r => r.rarity === rarity);
}

/**
 * Get purchasable recipes
 * @returns {Array} Array of purchasable recipes
 */
function getPurchasableRecipes() {
  return getAllRecipes().filter(r => r.purchasable);
}

/**
 * Get discoverable recipes (can be found in world)
 * @returns {Array} Array of discoverable recipes
 */
function getDiscoverableRecipes() {
  return getAllRecipes().filter(r => r.discoverable);
}

/**
 * Get quest reward recipes
 * @returns {Array} Array of quest reward recipes
 */
function getQuestRewardRecipes() {
  return getAllRecipes().filter(r => r.questReward);
}

/**
 * Get trainer-available recipes
 * @returns {Array} Array of recipes learnable from trainers
 */
function getTrainerRecipes() {
  return getAllRecipes().filter(r => r.trainerAvailable);
}

// ============================================
// Known Recipe Management
// ============================================

/**
 * Check if character knows a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {boolean} True if character knows recipe
 */
function knowsRecipe(characterId, recipeId) {
  const charId = characterId.toString();
  const rId = recipeId.toString();

  if (!characterRecipeCache.has(charId)) {
    characterRecipeCache.set(charId, new Set());
  }

  return characterRecipeCache.get(charId).has(rId);
}

/**
 * Get all known recipes for a character
 * @param {number|string} characterId - Character ID
 * @returns {Array} Array of known recipe objects
 */
function getKnownRecipes(characterId) {
  const charId = characterId.toString();

  if (!characterRecipeCache.has(charId)) {
    characterRecipeCache.set(charId, new Set());
    return [];
  }

  const knownIds = characterRecipeCache.get(charId);
  const recipes = [];

  for (const recipeId of knownIds) {
    const recipe = getRecipe(recipeId);
    if (recipe) {
      recipes.push(recipe);
    }
  }

  return recipes;
}

/**
 * Get known recipes by skill
 * @param {number|string} characterId - Character ID
 * @param {string} skill - Skill name
 * @returns {Array} Array of known recipes for skill
 */
function getKnownRecipesBySkill(characterId, skill) {
  return getKnownRecipes(characterId).filter(r => r.skillRequired === skill);
}

/**
 * Get count of known recipes
 * @param {number|string} characterId - Character ID
 * @returns {number} Count of known recipes
 */
function getKnownRecipeCount(characterId) {
  const charId = characterId.toString();

  if (!characterRecipeCache.has(charId)) {
    return 0;
  }

  return characterRecipeCache.get(charId).size;
}

// ============================================
// Recipe Learning Functions
// ============================================

/**
 * Learn a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} source - Discovery source
 * @param {Object} [metadata={}] - Additional metadata
 * @returns {Object} Learn result
 */
async function learnRecipe(characterId, recipeId, source, metadata = {}) {
  const charId = characterId.toString();
  const rId = recipeId.toString();

  // Validate recipe exists
  const recipe = getRecipe(rId);
  if (!recipe) {
    return {
      success: false,
      error: 'RECIPE_NOT_FOUND',
      message: 'Recipe does not exist.'
    };
  }

  // Check if already known
  if (knowsRecipe(charId, rId)) {
    return {
      success: false,
      error: 'ALREADY_KNOWN',
      message: `You already know the recipe for ${recipe.name}.`,
      recipe
    };
  }

  // Validate source
  if (!Object.values(DISCOVERY_SOURCES).includes(source)) {
    return {
      success: false,
      error: 'INVALID_SOURCE',
      message: 'Invalid discovery source.'
    };
  }

  // Initialize character cache if needed
  if (!characterRecipeCache.has(charId)) {
    characterRecipeCache.set(charId, new Set());
  }

  // Add to cache
  characterRecipeCache.get(charId).add(rId);

  // Persist to database
  let dbSaved = false;
  try {
    if (db && typeof db.query === 'function') {
      await db.query(
        'INSERT INTO character_recipes (character_id, recipe_id) VALUES (?, ?)',
        [characterId, recipeId]
      );
      dbSaved = true;
    }
  } catch (error) {
    // Database error, but recipe is learned in memory
    console.error('Failed to save recipe to database:', error.message);
  }

  return {
    success: true,
    recipe,
    source,
    metadata,
    dbSaved,
    message: `You have learned: ${recipe.name}!`
  };
}

/**
 * Unlearn a recipe (admin/special cases)
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Object} Unlearn result
 */
async function unlearnRecipe(characterId, recipeId) {
  const charId = characterId.toString();
  const rId = recipeId.toString();

  // Check if known
  if (!knowsRecipe(charId, rId)) {
    return {
      success: false,
      error: 'NOT_KNOWN',
      message: 'You do not know this recipe.'
    };
  }

  const recipe = getRecipe(rId);

  // Remove from cache
  characterRecipeCache.get(charId).delete(rId);

  // Remove from database
  try {
    if (db && typeof db.query === 'function') {
      await db.query(
        'DELETE FROM character_recipes WHERE character_id = ? AND recipe_id = ?',
        [characterId, recipeId]
      );
    }
  } catch (error) {
    console.error('Failed to remove recipe from database:', error.message);
  }

  return {
    success: true,
    recipe,
    message: `You have forgotten: ${recipe ? recipe.name : recipeId}`
  };
}

// ============================================
// Discovery Functions
// ============================================

/**
 * Discover a recipe from finding it in the world
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} [location='unknown'] - Where it was found
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromFind(characterId, recipeId, location = 'unknown') {
  const recipe = getRecipe(recipeId);

  if (!recipe || !recipe.discoverable) {
    return {
      success: false,
      error: 'NOT_DISCOVERABLE',
      message: 'This recipe cannot be found in the world.'
    };
  }

  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.FOUND, {
    location,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe from purchasing
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {number} pricePaid - Price paid in copper
 * @param {string} [npcName='merchant'] - NPC/shop name
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromPurchase(characterId, recipeId, pricePaid, npcName = 'merchant') {
  const recipe = getRecipe(recipeId);

  if (!recipe || !recipe.purchasable) {
    return {
      success: false,
      error: 'NOT_PURCHASABLE',
      message: 'This recipe is not available for purchase.'
    };
  }

  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.PURCHASED, {
    pricePaid,
    npcName,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe from quest reward
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string|number} questId - Quest ID that rewarded it
 * @param {string} [questName='unknown'] - Quest name
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromQuest(characterId, recipeId, questId, questName = 'unknown') {
  const recipe = getRecipe(recipeId);

  if (!recipe || !recipe.questReward) {
    return {
      success: false,
      error: 'NOT_QUEST_REWARD',
      message: 'This recipe is not a quest reward.'
    };
  }

  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.QUEST_REWARD, {
    questId,
    questName,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe from trainer
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} [trainerName='trainer'] - Trainer name
 * @param {number} [trainingCost=0] - Cost paid for training
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromTrainer(characterId, recipeId, trainerName = 'trainer', trainingCost = 0) {
  const recipe = getRecipe(recipeId);

  if (!recipe || !recipe.trainerAvailable) {
    return {
      success: false,
      error: 'NOT_TRAINABLE',
      message: 'This recipe cannot be learned from a trainer.'
    };
  }

  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.TRAINER, {
    trainerName,
    trainingCost,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe as a starting recipe (class/race)
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} [reason='class'] - Reason for starting recipe
 * @returns {Object} Discovery result
 */
async function discoverStartingRecipe(characterId, recipeId, reason = 'class') {
  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.STARTING, {
    reason,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe from an event
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} eventName - Event name
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromEvent(characterId, recipeId, eventName) {
  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.EVENT, {
    eventName,
    timestamp: Date.now()
  });
}

/**
 * Discover a recipe from a gift
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {string} [giverName='unknown'] - Who gave the recipe
 * @returns {Object} Discovery result
 */
async function discoverRecipeFromGift(characterId, recipeId, giverName = 'unknown') {
  return learnRecipe(characterId, recipeId, DISCOVERY_SOURCES.GIFT, {
    giverName,
    timestamp: Date.now()
  });
}

// ============================================
// Random Discovery System
// ============================================

/**
 * Roll for random recipe discovery from a location
 * @param {string} locationType - Type of location
 * @param {number} [luckModifier=0] - Luck stat modifier
 * @returns {Object|null} Discovered recipe or null
 */
function rollRecipeDiscoveryFromLocation(locationType, luckModifier = 0) {
  const eligibleRecipes = getDiscoverableRecipes().filter(recipe => {
    return recipe.dropLocations && recipe.dropLocations.includes(locationType);
  });

  if (eligibleRecipes.length === 0) {
    return null;
  }

  // Try each eligible recipe
  for (const recipe of eligibleRecipes) {
    const baseChance = RARITY_DROP_CHANCES[recipe.rarity] || 0.05;
    const adjustedChance = baseChance * (1 + luckModifier * 0.01);

    if (Math.random() < adjustedChance) {
      return { ...recipe };
    }
  }

  return null;
}

/**
 * Roll for random recipe discovery from NPC defeat
 * @param {string} npcType - Type of NPC defeated
 * @param {number} [luckModifier=0] - Luck stat modifier
 * @returns {Object|null} Discovered recipe or null
 */
function rollRecipeDiscoveryFromNpc(npcType, luckModifier = 0) {
  const eligibleRecipes = getDiscoverableRecipes().filter(recipe => {
    return recipe.dropFromNpcs && recipe.dropFromNpcs.includes(npcType);
  });

  if (eligibleRecipes.length === 0) {
    return null;
  }

  // Try each eligible recipe
  for (const recipe of eligibleRecipes) {
    const baseChance = RARITY_DROP_CHANCES[recipe.rarity] || 0.05;
    const adjustedChance = baseChance * (1 + luckModifier * 0.01);

    if (Math.random() < adjustedChance) {
      return { ...recipe };
    }
  }

  return null;
}

/**
 * Attempt to discover a random recipe at a location
 * @param {number|string} characterId - Character ID
 * @param {string} locationType - Location type
 * @param {number} [luckModifier=0] - Luck modifier
 * @returns {Promise<Object>} Discovery attempt result
 */
async function attemptLocationDiscovery(characterId, locationType, luckModifier = 0) {
  const charId = characterId.toString();

  // Rate limiting check
  const attemptKey = `${charId}:location:${Date.now() - (Date.now() % 60000)}`; // 1 minute window
  const currentAttempts = discoveryAttempts.get(attemptKey) || 0;

  if (currentAttempts >= 5) {
    return {
      success: false,
      error: 'RATE_LIMITED',
      message: 'You have searched this area too recently. Try again later.',
      cooldown: 60
    };
  }

  discoveryAttempts.set(attemptKey, currentAttempts + 1);

  // Roll for discovery
  const discoveredRecipe = rollRecipeDiscoveryFromLocation(locationType, luckModifier);

  if (!discoveredRecipe) {
    return {
      success: false,
      found: false,
      message: 'You search the area but find nothing of interest.'
    };
  }

  // Check if already known
  if (knowsRecipe(charId, discoveredRecipe.id)) {
    return {
      success: true,
      found: true,
      alreadyKnown: true,
      recipe: discoveredRecipe,
      message: `You found a ${discoveredRecipe.name}, but you already know this recipe.`
    };
  }

  // Learn the recipe
  const learnResult = await discoverRecipeFromFind(characterId, discoveredRecipe.id, locationType);

  return {
    success: learnResult.success,
    found: true,
    learned: learnResult.success,
    recipe: discoveredRecipe,
    message: learnResult.message
  };
}

/**
 * Attempt to discover a recipe from defeating an NPC
 * @param {number|string} characterId - Character ID
 * @param {string} npcType - NPC type
 * @param {number} [luckModifier=0] - Luck modifier
 * @returns {Promise<Object>} Discovery attempt result
 */
async function attemptNpcDiscovery(characterId, npcType, luckModifier = 0) {
  const charId = characterId.toString();

  // Roll for discovery
  const discoveredRecipe = rollRecipeDiscoveryFromNpc(npcType, luckModifier);

  if (!discoveredRecipe) {
    return {
      success: false,
      found: false,
      message: 'The enemy dropped no recipes.'
    };
  }

  // Check if already known
  if (knowsRecipe(charId, discoveredRecipe.id)) {
    return {
      success: true,
      found: true,
      alreadyKnown: true,
      recipe: discoveredRecipe,
      message: `You found a ${discoveredRecipe.name}, but you already know this recipe.`
    };
  }

  // Learn the recipe
  const learnResult = await discoverRecipeFromFind(characterId, discoveredRecipe.id, `npc:${npcType}`);

  return {
    success: learnResult.success,
    found: true,
    learned: learnResult.success,
    recipe: discoveredRecipe,
    message: learnResult.message
  };
}

// ============================================
// Purchase Functions
// ============================================

/**
 * Get the purchase price for a recipe
 * @param {string|number} recipeId - Recipe ID
 * @param {number} [discount=0] - Discount percentage (0-100)
 * @returns {number|null} Price in copper or null if not purchasable
 */
function getRecipePurchasePrice(recipeId, discount = 0) {
  const recipe = getRecipe(recipeId);

  if (!recipe || !recipe.purchasable) {
    return null;
  }

  const basePrice = recipe.basePrice || 100;
  const rarityMultiplier = RARITY_PRICE_MULTIPLIERS[recipe.rarity] || 1;
  const fullPrice = basePrice * rarityMultiplier;

  const discountAmount = fullPrice * (discount / 100);
  return Math.floor(fullPrice - discountAmount);
}

/**
 * Get all recipes available for purchase from a skill trainer
 * @param {string} skill - Skill type
 * @param {number} [playerSkillLevel=1] - Player's skill level
 * @returns {Array} Array of purchasable recipes
 */
function getTrainerShopRecipes(skill, playerSkillLevel = 1) {
  return getTrainerRecipes()
    .filter(r => r.skillRequired === skill)
    .map(recipe => ({
      ...recipe,
      price: getRecipePurchasePrice(recipe.id),
      canLearn: recipe.skillLevelRequired <= playerSkillLevel,
      requiresLevel: recipe.skillLevelRequired
    }))
    .sort((a, b) => a.skillLevelRequired - b.skillLevelRequired);
}

/**
 * Get vendor recipe shop inventory
 * @param {string} [category=null] - Optional category filter
 * @returns {Array} Array of purchasable recipes with prices
 */
function getVendorRecipes(category = null) {
  let recipes = getPurchasableRecipes();

  if (category) {
    recipes = recipes.filter(r => r.category === category);
  }

  return recipes.map(recipe => ({
    ...recipe,
    price: getRecipePurchasePrice(recipe.id)
  }));
}

// ============================================
// Quest Reward Functions
// ============================================

/**
 * Get recipes that can be quest rewards
 * @param {string} [skill=null] - Optional skill filter
 * @param {string} [rarity=null] - Optional rarity filter
 * @returns {Array} Array of quest reward recipes
 */
function getAvailableQuestRewardRecipes(skill = null, rarity = null) {
  let recipes = getQuestRewardRecipes();

  if (skill) {
    recipes = recipes.filter(r => r.skillRequired === skill);
  }

  if (rarity) {
    recipes = recipes.filter(r => r.rarity === rarity);
  }

  return recipes;
}

/**
 * Select a random quest reward recipe
 * @param {string} [skill=null] - Optional skill filter
 * @param {string} [maxRarity=null] - Maximum rarity to include
 * @param {number|string} [characterId=null] - Optional character to exclude known recipes
 * @returns {Object|null} Random recipe or null
 */
function selectRandomQuestRewardRecipe(skill = null, maxRarity = null, characterId = null) {
  let recipes = getQuestRewardRecipes();

  if (skill) {
    recipes = recipes.filter(r => r.skillRequired === skill);
  }

  if (maxRarity) {
    const rarityOrder = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    const maxIndex = rarityOrder.indexOf(maxRarity);
    if (maxIndex >= 0) {
      recipes = recipes.filter(r => rarityOrder.indexOf(r.rarity) <= maxIndex);
    }
  }

  // Exclude known recipes if character specified
  if (characterId) {
    recipes = recipes.filter(r => !knowsRecipe(characterId, r.id));
  }

  if (recipes.length === 0) {
    return null;
  }

  // Weight by rarity (common more likely)
  const weights = {
    common: 50,
    uncommon: 30,
    rare: 15,
    epic: 4,
    legendary: 1
  };

  const weightedRecipes = [];
  for (const recipe of recipes) {
    const weight = weights[recipe.rarity] || 10;
    for (let i = 0; i < weight; i++) {
      weightedRecipes.push(recipe);
    }
  }

  const randomIndex = Math.floor(Math.random() * weightedRecipes.length);
  return { ...weightedRecipes[randomIndex] };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format recipe for display
 * @param {Object} recipe - Recipe object
 * @returns {string} Formatted string
 */
function formatRecipe(recipe) {
  if (!recipe) return 'Unknown Recipe';

  const lines = [
    `=== ${recipe.name} ===`,
    recipe.description || 'No description available.',
    '',
    `Skill: ${recipe.skillRequired} (Level ${recipe.skillLevelRequired || 1})`,
    `Category: ${recipe.category || 'general'}`,
    `Rarity: ${recipe.rarity || 'common'}`,
    `Output: ${recipe.outputItemId} x${recipe.outputQuantity || 1}`
  ];

  if (recipe.purchasable && recipe.basePrice) {
    const price = getRecipePurchasePrice(recipe.id);
    lines.push(`Price: ${price} copper`);
  }

  return lines.join('\n');
}

/**
 * Format known recipes list
 * @param {number|string} characterId - Character ID
 * @param {string} [skill=null] - Optional skill filter
 * @returns {string} Formatted list
 */
function formatKnownRecipesList(characterId, skill = null) {
  let recipes = getKnownRecipes(characterId);

  if (skill) {
    recipes = recipes.filter(r => r.skillRequired === skill);
  }

  if (recipes.length === 0) {
    return skill
      ? `You don't know any ${skill} recipes.`
      : 'You don\'t know any recipes yet.';
  }

  const lines = [`=== Known Recipes (${recipes.length}) ===`, ''];

  // Group by skill
  const bySkill = {};
  for (const recipe of recipes) {
    const skill = recipe.skillRequired || 'general';
    if (!bySkill[skill]) bySkill[skill] = [];
    bySkill[skill].push(recipe);
  }

  for (const [skillName, skillRecipes] of Object.entries(bySkill)) {
    lines.push(`[${skillName}]`);
    for (const recipe of skillRecipes) {
      const raritySymbol = {
        common: ' ',
        uncommon: '+',
        rare: '*',
        epic: '!',
        legendary: '★'
      }[recipe.rarity] || ' ';
      lines.push(`  ${raritySymbol} ${recipe.name} (Lvl ${recipe.skillLevelRequired || 1})`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format discovery notification
 * @param {Object} discoverResult - Result from discovery function
 * @returns {string} Formatted notification
 */
function formatDiscoveryNotification(discoverResult) {
  if (!discoverResult.success || !discoverResult.found) {
    return discoverResult.message || 'Nothing found.';
  }

  const recipe = discoverResult.recipe;
  const rarityColors = {
    common: '',
    uncommon: '[Uncommon] ',
    rare: '[Rare] ',
    epic: '[Epic] ',
    legendary: '[LEGENDARY] '
  };

  const rarityPrefix = rarityColors[recipe.rarity] || '';

  if (discoverResult.alreadyKnown) {
    return `You found ${rarityPrefix}${recipe.name}, but you already know this recipe.`;
  }

  return [
    '╔══════════════════════════════════════╗',
    '║     RECIPE DISCOVERED!               ║',
    '╚══════════════════════════════════════╝',
    '',
    `${rarityPrefix}${recipe.name}`,
    '',
    recipe.description || '',
    '',
    `Skill Required: ${recipe.skillRequired} (Level ${recipe.skillLevelRequired || 1})`
  ].join('\n');
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  DISCOVERY_SOURCES,
  RECIPE_RARITY,
  RARITY_DROP_CHANCES,
  RARITY_PRICE_MULTIPLIERS,
  RECIPE_CATEGORIES,
  CRAFTING_SKILLS,
  DISCOVERABLE_RECIPES,

  // Cache management
  loadRecipeCache,
  loadCharacterRecipes,
  clearRecipeCache,
  clearCharacterRecipeCache,

  // Recipe lookup
  getRecipe,
  getAllRecipes,
  getRecipesByCategory,
  getRecipesBySkill,
  getRecipesByRarity,
  getPurchasableRecipes,
  getDiscoverableRecipes,
  getQuestRewardRecipes,
  getTrainerRecipes,

  // Known recipe management
  knowsRecipe,
  getKnownRecipes,
  getKnownRecipesBySkill,
  getKnownRecipeCount,

  // Learning functions
  learnRecipe,
  unlearnRecipe,

  // Discovery functions
  discoverRecipeFromFind,
  discoverRecipeFromPurchase,
  discoverRecipeFromQuest,
  discoverRecipeFromTrainer,
  discoverStartingRecipe,
  discoverRecipeFromEvent,
  discoverRecipeFromGift,

  // Random discovery
  rollRecipeDiscoveryFromLocation,
  rollRecipeDiscoveryFromNpc,
  attemptLocationDiscovery,
  attemptNpcDiscovery,

  // Purchase functions
  getRecipePurchasePrice,
  getTrainerShopRecipes,
  getVendorRecipes,

  // Quest reward functions
  getAvailableQuestRewardRecipes,
  selectRandomQuestRewardRecipe,

  // Formatting
  formatRecipe,
  formatKnownRecipesList,
  formatDiscoveryNotification
};
