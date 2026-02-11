/**
 * Recipe Requirement Service
 * Validates skill level and material requirements for crafting recipes
 * Checks if a character can craft a specific recipe
 */

const db = require('../database');
const recipeDiscoveryService = require('./recipeDiscoveryService');
const skillExperienceService = require('./skillExperienceService');
const inventoryService = require('./inventoryService');

// ============================================
// Requirement Check Result Types
// ============================================

const REQUIREMENT_STATUS = {
  MET: 'met',           // Requirement is satisfied
  NOT_MET: 'not_met',   // Requirement is not satisfied
  UNKNOWN: 'unknown'    // Requirement cannot be checked (missing data)
};

const CHECK_TYPE = {
  SKILL_LEVEL: 'skill_level',
  MATERIALS: 'materials',
  RECIPE_KNOWN: 'recipe_known',
  ALL: 'all'
};

// ============================================
// Skill Level Checking
// ============================================

/**
 * Check if a character meets the skill level requirement for a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Promise<Object>} Skill requirement check result
 */
async function checkSkillRequirement(characterId, recipeId) {
  if (!characterId) {
    return {
      success: false,
      status: REQUIREMENT_STATUS.UNKNOWN,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  // Get the recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      status: REQUIREMENT_STATUS.UNKNOWN,
      error: 'RECIPE_NOT_FOUND',
      message: 'Recipe does not exist.'
    };
  }

  const requiredSkill = recipe.skillRequired;
  const requiredLevel = recipe.skillLevelRequired || 1;

  // Get character's skill level
  const characterSkill = await skillExperienceService.getCharacterSkill(
    characterId,
    requiredSkill
  );

  const currentLevel = characterSkill.skillLevel || 1;
  const meetsRequirement = currentLevel >= requiredLevel;

  return {
    success: true,
    status: meetsRequirement ? REQUIREMENT_STATUS.MET : REQUIREMENT_STATUS.NOT_MET,
    recipeId: recipe.id,
    recipeName: recipe.name,
    skill: requiredSkill,
    requiredLevel,
    currentLevel,
    levelShortage: meetsRequirement ? 0 : requiredLevel - currentLevel,
    meetsRequirement,
    rankName: characterSkill.rankName,
    message: meetsRequirement
      ? `You have ${requiredSkill} level ${currentLevel} (required: ${requiredLevel}).`
      : `Your ${requiredSkill} skill is level ${currentLevel}, but level ${requiredLevel} is required.`
  };
}

/**
 * Check skill requirements for multiple recipes
 * @param {number|string} characterId - Character ID
 * @param {Array<string|number>} recipeIds - Array of recipe IDs
 * @returns {Promise<Object>} Batch skill check results
 */
async function checkSkillRequirementBatch(characterId, recipeIds) {
  if (!characterId || !Array.isArray(recipeIds)) {
    return {
      success: false,
      error: 'Invalid parameters'
    };
  }

  const results = [];
  const skillCache = new Map();

  for (const recipeId of recipeIds) {
    const recipe = recipeDiscoveryService.getRecipe(recipeId);
    if (!recipe) {
      results.push({
        recipeId,
        status: REQUIREMENT_STATUS.UNKNOWN,
        error: 'RECIPE_NOT_FOUND'
      });
      continue;
    }

    const requiredSkill = recipe.skillRequired;
    const requiredLevel = recipe.skillLevelRequired || 1;

    // Use cached skill data if available
    let characterSkill;
    if (skillCache.has(requiredSkill)) {
      characterSkill = skillCache.get(requiredSkill);
    } else {
      characterSkill = await skillExperienceService.getCharacterSkill(
        characterId,
        requiredSkill
      );
      skillCache.set(requiredSkill, characterSkill);
    }

    const currentLevel = characterSkill.skillLevel || 1;
    const meetsRequirement = currentLevel >= requiredLevel;

    results.push({
      recipeId: recipe.id,
      recipeName: recipe.name,
      skill: requiredSkill,
      requiredLevel,
      currentLevel,
      status: meetsRequirement ? REQUIREMENT_STATUS.MET : REQUIREMENT_STATUS.NOT_MET,
      meetsRequirement
    });
  }

  const metCount = results.filter(r => r.status === REQUIREMENT_STATUS.MET).length;

  return {
    success: true,
    characterId,
    results,
    summary: {
      total: results.length,
      met: metCount,
      notMet: results.length - metCount
    }
  };
}

// ============================================
// Material Checking
// ============================================

/**
 * Check if a character has the required materials for a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Promise<Object>} Material requirement check result
 */
async function checkMaterialRequirement(characterId, recipeId) {
  if (!characterId) {
    return {
      success: false,
      status: REQUIREMENT_STATUS.UNKNOWN,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  // Get the recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      status: REQUIREMENT_STATUS.UNKNOWN,
      error: 'RECIPE_NOT_FOUND',
      message: 'Recipe does not exist.'
    };
  }

  // Check if recipe has materials defined
  const materials = recipe.materials || [];

  if (materials.length === 0) {
    return {
      success: true,
      status: REQUIREMENT_STATUS.MET,
      recipeId: recipe.id,
      recipeName: recipe.name,
      materials: [],
      missingMaterials: [],
      meetsRequirement: true,
      message: 'This recipe requires no materials.'
    };
  }

  // Check each material
  const materialResults = [];
  const missingMaterials = [];
  let allMaterialsMet = true;

  for (const material of materials) {
    const itemId = material.itemId;
    const requiredQuantity = material.quantity || 1;

    // Get item details from database
    let itemInfo;
    try {
      itemInfo = await db.queryOne(
        'SELECT id, name FROM items WHERE id = ?',
        [itemId]
      );
    } catch {
      itemInfo = null;
    }

    // Check character's inventory for this item
    const hasItemResult = await inventoryService.hasItem(characterId, itemId);
    const currentQuantity = hasItemResult.quantity || 0;
    const hasSufficient = currentQuantity >= requiredQuantity;

    const materialResult = {
      itemId,
      itemName: itemInfo ? itemInfo.name : `Item #${itemId}`,
      requiredQuantity,
      currentQuantity,
      hasSufficient,
      shortage: hasSufficient ? 0 : requiredQuantity - currentQuantity
    };

    materialResults.push(materialResult);

    if (!hasSufficient) {
      allMaterialsMet = false;
      missingMaterials.push(materialResult);
    }
  }

  return {
    success: true,
    status: allMaterialsMet ? REQUIREMENT_STATUS.MET : REQUIREMENT_STATUS.NOT_MET,
    recipeId: recipe.id,
    recipeName: recipe.name,
    materials: materialResults,
    missingMaterials,
    meetsRequirement: allMaterialsMet,
    message: allMaterialsMet
      ? 'You have all required materials.'
      : `Missing ${missingMaterials.length} material(s) for this recipe.`
  };
}

/**
 * Check material requirements for multiple recipes
 * @param {number|string} characterId - Character ID
 * @param {Array<string|number>} recipeIds - Array of recipe IDs
 * @returns {Promise<Object>} Batch material check results
 */
async function checkMaterialRequirementBatch(characterId, recipeIds) {
  if (!characterId || !Array.isArray(recipeIds)) {
    return {
      success: false,
      error: 'Invalid parameters'
    };
  }

  const results = [];

  for (const recipeId of recipeIds) {
    const result = await checkMaterialRequirement(characterId, recipeId);
    results.push({
      recipeId,
      recipeName: result.recipeName || 'Unknown',
      status: result.status,
      meetsRequirement: result.meetsRequirement,
      missingCount: result.missingMaterials ? result.missingMaterials.length : 0
    });
  }

  const metCount = results.filter(r => r.status === REQUIREMENT_STATUS.MET).length;

  return {
    success: true,
    characterId,
    results,
    summary: {
      total: results.length,
      met: metCount,
      notMet: results.length - metCount
    }
  };
}

// ============================================
// Combined Requirement Checking
// ============================================

/**
 * Check all requirements (skill level, materials, recipe knowledge) for crafting a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @param {Object} [options={}] - Options
 * @param {boolean} [options.checkKnown=true] - Whether to check if character knows the recipe
 * @param {boolean} [options.checkSkill=true] - Whether to check skill requirement
 * @param {boolean} [options.checkMaterials=true] - Whether to check material requirements
 * @returns {Promise<Object>} Complete requirement check result
 */
async function checkAllRequirements(characterId, recipeId, options = {}) {
  const {
    checkKnown = true,
    checkSkill = true,
    checkMaterials = true
  } = options;

  if (!characterId) {
    return {
      success: false,
      canCraft: false,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  // Get the recipe
  const recipe = recipeDiscoveryService.getRecipe(recipeId);
  if (!recipe) {
    return {
      success: false,
      canCraft: false,
      error: 'RECIPE_NOT_FOUND',
      message: 'Recipe does not exist.'
    };
  }

  const results = {
    success: true,
    recipeId: recipe.id,
    recipeName: recipe.name,
    checks: {},
    failures: [],
    canCraft: true
  };

  // Check if character knows the recipe
  if (checkKnown) {
    const knowsRecipe = recipeDiscoveryService.knowsRecipe(characterId, recipeId);
    results.checks.recipeKnown = {
      type: CHECK_TYPE.RECIPE_KNOWN,
      status: knowsRecipe ? REQUIREMENT_STATUS.MET : REQUIREMENT_STATUS.NOT_MET,
      meetsRequirement: knowsRecipe
    };

    if (!knowsRecipe) {
      results.canCraft = false;
      results.failures.push({
        type: CHECK_TYPE.RECIPE_KNOWN,
        message: 'You do not know this recipe.'
      });
    }
  }

  // Check skill requirement
  if (checkSkill) {
    const skillResult = await checkSkillRequirement(characterId, recipeId);
    results.checks.skillLevel = {
      type: CHECK_TYPE.SKILL_LEVEL,
      status: skillResult.status,
      meetsRequirement: skillResult.meetsRequirement,
      skill: skillResult.skill,
      requiredLevel: skillResult.requiredLevel,
      currentLevel: skillResult.currentLevel,
      levelShortage: skillResult.levelShortage
    };

    if (!skillResult.meetsRequirement) {
      results.canCraft = false;
      results.failures.push({
        type: CHECK_TYPE.SKILL_LEVEL,
        message: skillResult.message,
        skill: skillResult.skill,
        requiredLevel: skillResult.requiredLevel,
        currentLevel: skillResult.currentLevel
      });
    }
  }

  // Check material requirements
  if (checkMaterials) {
    const materialResult = await checkMaterialRequirement(characterId, recipeId);
    results.checks.materials = {
      type: CHECK_TYPE.MATERIALS,
      status: materialResult.status,
      meetsRequirement: materialResult.meetsRequirement,
      materials: materialResult.materials,
      missingMaterials: materialResult.missingMaterials
    };

    if (!materialResult.meetsRequirement) {
      results.canCraft = false;
      results.failures.push({
        type: CHECK_TYPE.MATERIALS,
        message: materialResult.message,
        missingMaterials: materialResult.missingMaterials
      });
    }
  }

  // Generate summary message
  if (results.canCraft) {
    results.message = `You can craft ${recipe.name}.`;
  } else {
    const failureMessages = results.failures.map(f => f.message);
    results.message = `Cannot craft ${recipe.name}: ${failureMessages.join(' ')}`;
  }

  return results;
}

/**
 * Check which known recipes a character can currently craft
 * @param {number|string} characterId - Character ID
 * @param {Object} [options={}] - Options
 * @param {string} [options.skill] - Filter by skill type
 * @param {string} [options.category] - Filter by recipe category
 * @returns {Promise<Object>} List of craftable recipes
 */
async function getCraftableRecipes(characterId, options = {}) {
  const { skill, category } = options;

  if (!characterId) {
    return {
      success: false,
      error: 'CHARACTER_ID_REQUIRED',
      message: 'Character ID is required.'
    };
  }

  // Get all known recipes
  let knownRecipes = recipeDiscoveryService.getKnownRecipes(characterId);

  // Apply filters
  if (skill) {
    knownRecipes = knownRecipes.filter(r => r.skillRequired === skill);
  }
  if (category) {
    knownRecipes = knownRecipes.filter(r => r.category === category);
  }

  const craftable = [];
  const notCraftable = [];

  for (const recipe of knownRecipes) {
    const checkResult = await checkAllRequirements(characterId, recipe.id, {
      checkKnown: false  // Already know it's known
    });

    if (checkResult.canCraft) {
      craftable.push({
        recipeId: recipe.id,
        recipeName: recipe.name,
        skill: recipe.skillRequired,
        skillLevelRequired: recipe.skillLevelRequired || 1,
        category: recipe.category,
        rarity: recipe.rarity,
        outputItemId: recipe.outputItemId,
        outputQuantity: recipe.outputQuantity || 1
      });
    } else {
      notCraftable.push({
        recipeId: recipe.id,
        recipeName: recipe.name,
        skill: recipe.skillRequired,
        skillLevelRequired: recipe.skillLevelRequired || 1,
        category: recipe.category,
        rarity: recipe.rarity,
        failures: checkResult.failures
      });
    }
  }

  return {
    success: true,
    characterId,
    craftable,
    notCraftable,
    summary: {
      knownRecipes: knownRecipes.length,
      craftableCount: craftable.length,
      notCraftableCount: notCraftable.length
    }
  };
}

/**
 * Get missing requirements summary for a recipe
 * @param {number|string} characterId - Character ID
 * @param {string|number} recipeId - Recipe ID
 * @returns {Promise<Object>} Missing requirements summary
 */
async function getMissingRequirements(characterId, recipeId) {
  const checkResult = await checkAllRequirements(characterId, recipeId);

  if (!checkResult.success) {
    return checkResult;
  }

  if (checkResult.canCraft) {
    return {
      success: true,
      canCraft: true,
      recipeId: checkResult.recipeId,
      recipeName: checkResult.recipeName,
      missingRequirements: [],
      message: 'All requirements met. Ready to craft!'
    };
  }

  const missingRequirements = [];

  // Process failures into a user-friendly format
  for (const failure of checkResult.failures) {
    switch (failure.type) {
      case CHECK_TYPE.RECIPE_KNOWN:
        missingRequirements.push({
          type: 'recipe',
          description: 'Learn this recipe first',
          details: 'You do not know this recipe.'
        });
        break;

      case CHECK_TYPE.SKILL_LEVEL:
        missingRequirements.push({
          type: 'skill',
          description: `Increase ${failure.skill} to level ${failure.requiredLevel}`,
          details: `Current level: ${failure.currentLevel}, Required: ${failure.requiredLevel}`,
          skill: failure.skill,
          levelsNeeded: failure.requiredLevel - failure.currentLevel
        });
        break;

      case CHECK_TYPE.MATERIALS:
        for (const material of failure.missingMaterials) {
          missingRequirements.push({
            type: 'material',
            description: `Obtain ${material.shortage} more ${material.itemName}`,
            details: `Have: ${material.currentQuantity}, Need: ${material.requiredQuantity}`,
            itemId: material.itemId,
            itemName: material.itemName,
            shortage: material.shortage
          });
        }
        break;
    }
  }

  return {
    success: true,
    canCraft: false,
    recipeId: checkResult.recipeId,
    recipeName: checkResult.recipeName,
    missingRequirements,
    message: `Missing ${missingRequirements.length} requirement(s) to craft ${checkResult.recipeName}.`
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format requirement check result for display
 * @param {Object} checkResult - Result from checkAllRequirements
 * @returns {string} Formatted string
 */
function formatRequirementCheck(checkResult) {
  if (!checkResult.success) {
    return `Error: ${checkResult.message}`;
  }

  const lines = [];
  lines.push(`=== ${checkResult.recipeName} ===`);
  lines.push('');

  // Recipe knowledge check
  if (checkResult.checks.recipeKnown) {
    const known = checkResult.checks.recipeKnown.meetsRequirement;
    lines.push(`Recipe Known: ${known ? '✓ Yes' : '✗ No'}`);
  }

  // Skill requirement
  if (checkResult.checks.skillLevel) {
    const skill = checkResult.checks.skillLevel;
    const met = skill.meetsRequirement;
    lines.push(`${skill.skill}: ${met ? '✓' : '✗'} Level ${skill.currentLevel}/${skill.requiredLevel}`);
  }

  // Materials
  if (checkResult.checks.materials) {
    const materials = checkResult.checks.materials;
    if (materials.materials && materials.materials.length > 0) {
      lines.push('');
      lines.push('Materials:');
      for (const mat of materials.materials) {
        const met = mat.hasSufficient;
        lines.push(`  ${met ? '✓' : '✗'} ${mat.itemName}: ${mat.currentQuantity}/${mat.requiredQuantity}`);
      }
    }
  }

  lines.push('');
  lines.push(checkResult.canCraft ? '✓ Ready to craft!' : '✗ Cannot craft yet');

  return lines.join('\n');
}

/**
 * Format missing requirements for display
 * @param {Object} missingResult - Result from getMissingRequirements
 * @returns {string} Formatted string
 */
function formatMissingRequirements(missingResult) {
  if (!missingResult.success) {
    return `Error: ${missingResult.message}`;
  }

  if (missingResult.canCraft) {
    return `✓ ${missingResult.recipeName}: All requirements met!`;
  }

  const lines = [];
  lines.push(`=== Missing for ${missingResult.recipeName} ===`);
  lines.push('');

  for (const req of missingResult.missingRequirements) {
    lines.push(`• ${req.description}`);
    if (req.details) {
      lines.push(`  (${req.details})`);
    }
  }

  return lines.join('\n');
}

/**
 * Format craftable recipes list
 * @param {Object} craftableResult - Result from getCraftableRecipes
 * @returns {string} Formatted string
 */
function formatCraftableRecipes(craftableResult) {
  if (!craftableResult.success) {
    return `Error: ${craftableResult.error}`;
  }

  const lines = [];
  const { craftable, summary } = craftableResult;

  lines.push(`=== Craftable Recipes (${summary.craftableCount}/${summary.knownRecipes}) ===`);
  lines.push('');

  if (craftable.length === 0) {
    lines.push('No recipes can be crafted with current resources.');
  } else {
    // Group by skill
    const bySkill = {};
    for (const recipe of craftable) {
      if (!bySkill[recipe.skill]) {
        bySkill[recipe.skill] = [];
      }
      bySkill[recipe.skill].push(recipe);
    }

    for (const [skillName, recipes] of Object.entries(bySkill)) {
      lines.push(`[${skillName}]`);
      for (const recipe of recipes) {
        const raritySymbol = {
          common: ' ',
          uncommon: '+',
          rare: '*',
          epic: '!',
          legendary: '★'
        }[recipe.rarity] || ' ';
        lines.push(`  ${raritySymbol} ${recipe.recipeName} (Lvl ${recipe.skillLevelRequired})`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

// ============================================
// Module Exports
// ============================================

module.exports = {
  // Constants
  REQUIREMENT_STATUS,
  CHECK_TYPE,

  // Skill checking
  checkSkillRequirement,
  checkSkillRequirementBatch,

  // Material checking
  checkMaterialRequirement,
  checkMaterialRequirementBatch,

  // Combined checking
  checkAllRequirements,
  getCraftableRecipes,
  getMissingRequirements,

  // Formatting
  formatRequirementCheck,
  formatMissingRequirements,
  formatCraftableRecipes
};
