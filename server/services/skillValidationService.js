/**
 * Skill Validation Service
 * Validates skill level requirements for items, recipes, abilities, and connections
 * Provides unified validation logic with detailed error messages
 */

const skillExperienceService = require('./skillExperienceService');

// ============================================
// Constants
// ============================================

// Validation result types
const VALIDATION_RESULT = {
  SUCCESS: 'success',
  SKILL_TOO_LOW: 'skill_too_low',
  SKILL_NOT_FOUND: 'skill_not_found',
  INVALID_REQUIREMENT: 'invalid_requirement'
};

// Requirement combination types
const REQUIREMENT_TYPE = {
  ALL: 'all',  // All requirements must be met (AND)
  ANY: 'any'   // At least one requirement must be met (OR)
};

// ============================================
// Single Skill Validation
// ============================================

/**
 * Validate if a character meets a single skill level requirement
 * @param {number} characterId - Character ID
 * @param {string} skillName - Required skill name
 * @param {number} requiredLevel - Minimum required level
 * @returns {Promise<Object>} Validation result
 */
async function validateSkillRequirement(characterId, skillName, requiredLevel) {
  // Validate input parameters
  if (!characterId) {
    return {
      success: false,
      result: VALIDATION_RESULT.INVALID_REQUIREMENT,
      error: 'Character ID is required'
    };
  }

  if (!skillName || typeof skillName !== 'string') {
    return {
      success: false,
      result: VALIDATION_RESULT.INVALID_REQUIREMENT,
      error: 'Skill name is required'
    };
  }

  // Validate required level
  const level = parseInt(requiredLevel, 10);
  if (isNaN(level) || level < 1) {
    return {
      success: false,
      result: VALIDATION_RESULT.INVALID_REQUIREMENT,
      error: 'Required level must be a positive number'
    };
  }

  // Normalize skill name
  const normalizedSkillName = skillName.toLowerCase().trim();

  // Check if skill is valid
  if (!skillExperienceService.isValidSkill(normalizedSkillName)) {
    return {
      success: false,
      result: VALIDATION_RESULT.SKILL_NOT_FOUND,
      error: `Unknown skill: ${skillName}`,
      skillName: normalizedSkillName,
      requiredLevel: level
    };
  }

  // Get character's skill data
  const characterSkill = await skillExperienceService.getCharacterSkill(
    characterId,
    normalizedSkillName
  );

  const currentLevel = characterSkill.skillLevel || 1;
  const skillInfo = skillExperienceService.getSkillInfo(normalizedSkillName);
  const displayName = skillInfo?.displayName || normalizedSkillName;

  // Check if requirement is met
  if (currentLevel >= level) {
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      skillName: normalizedSkillName,
      displayName,
      requiredLevel: level,
      currentLevel,
      exceeded: currentLevel - level
    };
  }

  // Requirement not met
  return {
    success: false,
    result: VALIDATION_RESULT.SKILL_TOO_LOW,
    skillName: normalizedSkillName,
    displayName,
    requiredLevel: level,
    currentLevel,
    deficit: level - currentLevel,
    error: `${displayName} skill too low. Required: ${level}, Current: ${currentLevel}`
  };
}

/**
 * Check if a character meets a single skill requirement (simpler API)
 * @param {number} characterId - Character ID
 * @param {string} skillName - Required skill name
 * @param {number} requiredLevel - Minimum required level
 * @returns {Promise<boolean>} True if requirement is met
 */
async function meetsSkillRequirement(characterId, skillName, requiredLevel) {
  const result = await validateSkillRequirement(characterId, skillName, requiredLevel);
  return result.success;
}

// ============================================
// Multiple Skill Validation
// ============================================

/**
 * Validate multiple skill requirements
 * @param {number} characterId - Character ID
 * @param {Array<{skillName: string, level: number}>} requirements - Array of requirements
 * @param {string} [type='all'] - 'all' (AND) or 'any' (OR)
 * @returns {Promise<Object>} Combined validation result
 */
async function validateSkillRequirements(characterId, requirements, type = REQUIREMENT_TYPE.ALL) {
  if (!characterId) {
    return {
      success: false,
      result: VALIDATION_RESULT.INVALID_REQUIREMENT,
      error: 'Character ID is required'
    };
  }

  if (!Array.isArray(requirements) || requirements.length === 0) {
    // No requirements = success
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      requirements: [],
      met: [],
      unmet: [],
      message: 'No skill requirements'
    };
  }

  // Validate each requirement
  const results = [];
  for (const req of requirements) {
    if (!req || typeof req !== 'object') {
      continue;
    }

    const skillName = req.skillName || req.skill || req.name;
    const requiredLevel = req.level || req.requiredLevel || req.minLevel || 1;

    const result = await validateSkillRequirement(characterId, skillName, requiredLevel);
    results.push(result);
  }

  const met = results.filter(r => r.success);
  const unmet = results.filter(r => !r.success);

  // Determine overall success based on type
  let success;
  let message;

  if (type === REQUIREMENT_TYPE.ANY) {
    // ANY: at least one requirement must be met
    success = met.length > 0 || results.length === 0;
    if (success) {
      message = met.length > 0
        ? `Meets requirement: ${met[0].displayName} level ${met[0].currentLevel}`
        : 'No skill requirements';
    } else {
      message = `Does not meet any skill requirements. Missing: ${unmet.map(u => `${u.displayName} (need ${u.requiredLevel})`).join(', ')}`;
    }
  } else {
    // ALL: all requirements must be met
    success = unmet.length === 0;
    if (success) {
      message = 'All skill requirements met';
    } else {
      message = `Missing skill requirements: ${unmet.map(u => `${u.displayName} (need ${u.requiredLevel}, have ${u.currentLevel})`).join(', ')}`;
    }
  }

  return {
    success,
    result: success ? VALIDATION_RESULT.SUCCESS : VALIDATION_RESULT.SKILL_TOO_LOW,
    requirementType: type,
    totalRequirements: results.length,
    metCount: met.length,
    unmetCount: unmet.length,
    requirements: results,
    met,
    unmet,
    message
  };
}

/**
 * Check if a character meets all skill requirements (simpler API)
 * @param {number} characterId - Character ID
 * @param {Array<{skillName: string, level: number}>} requirements - Array of requirements
 * @returns {Promise<boolean>} True if all requirements are met
 */
async function meetsAllSkillRequirements(characterId, requirements) {
  const result = await validateSkillRequirements(characterId, requirements, REQUIREMENT_TYPE.ALL);
  return result.success;
}

/**
 * Check if a character meets any skill requirement (simpler API)
 * @param {number} characterId - Character ID
 * @param {Array<{skillName: string, level: number}>} requirements - Array of requirements
 * @returns {Promise<boolean>} True if at least one requirement is met
 */
async function meetsAnySkillRequirement(characterId, requirements) {
  const result = await validateSkillRequirements(characterId, requirements, REQUIREMENT_TYPE.ANY);
  return result.success;
}

// ============================================
// Specific Validation Contexts
// ============================================

/**
 * Validate skill requirements for using an item
 * Items can have skill requirements in their stats_json
 * @param {number} characterId - Character ID
 * @param {Object} item - Item object with stats_json
 * @returns {Promise<Object>} Validation result with item context
 */
async function validateItemSkillRequirements(characterId, item) {
  if (!item) {
    return {
      success: false,
      error: 'Item is required',
      item: null
    };
  }

  // Parse stats_json if needed
  let stats = item.stats_json || item.stats;
  if (typeof stats === 'string') {
    try {
      stats = JSON.parse(stats);
    } catch {
      stats = {};
    }
  }
  stats = stats || {};

  // Check for skill requirements in various formats
  const requirements = [];

  // Format 1: requiresSkill + requiresSkillLevel
  if (stats.requiresSkill) {
    requirements.push({
      skillName: stats.requiresSkill,
      level: stats.requiresSkillLevel || stats.requiredLevel || 1
    });
  }

  // Format 2: skillRequirements array
  if (Array.isArray(stats.skillRequirements)) {
    requirements.push(...stats.skillRequirements);
  }

  // Format 3: requirements.skills array
  if (stats.requirements && Array.isArray(stats.requirements.skills)) {
    requirements.push(...stats.requirements.skills);
  }

  // If no requirements, item is usable
  if (requirements.length === 0) {
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      item: {
        id: item.id,
        name: item.name
      },
      requirements: [],
      message: `${item.name} has no skill requirements`
    };
  }

  // Validate requirements
  const validationResult = await validateSkillRequirements(
    characterId,
    requirements,
    REQUIREMENT_TYPE.ALL
  );

  return {
    ...validationResult,
    item: {
      id: item.id,
      name: item.name
    },
    message: validationResult.success
      ? `You meet all skill requirements for ${item.name}`
      : `Cannot use ${item.name}: ${validationResult.message}`
  };
}

/**
 * Validate skill requirements for crafting a recipe
 * @param {number} characterId - Character ID
 * @param {Object} recipe - Recipe object
 * @returns {Promise<Object>} Validation result with recipe context
 */
async function validateRecipeSkillRequirements(characterId, recipe) {
  if (!recipe) {
    return {
      success: false,
      error: 'Recipe is required',
      recipe: null
    };
  }

  const requirements = [];

  // Recipes have skill_required field (format: "skillName:level" or just "skillName")
  if (recipe.skill_required) {
    const [skillName, levelStr] = recipe.skill_required.split(':');
    const level = parseInt(levelStr, 10) || 1;
    requirements.push({ skillName, level });
  }

  // Check for additional skill requirements in JSON
  let materialsJson = recipe.materials_json;
  if (typeof materialsJson === 'string') {
    try {
      materialsJson = JSON.parse(materialsJson);
    } catch {
      materialsJson = {};
    }
  }

  if (materialsJson?.skillRequirements) {
    requirements.push(...materialsJson.skillRequirements);
  }

  // If no requirements, recipe is craftable (skill-wise)
  if (requirements.length === 0) {
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      recipe: {
        id: recipe.id,
        name: recipe.name
      },
      requirements: [],
      message: `${recipe.name} has no skill requirements`
    };
  }

  // Validate requirements
  const validationResult = await validateSkillRequirements(
    characterId,
    requirements,
    REQUIREMENT_TYPE.ALL
  );

  return {
    ...validationResult,
    recipe: {
      id: recipe.id,
      name: recipe.name
    },
    message: validationResult.success
      ? `You meet all skill requirements to craft ${recipe.name}`
      : `Cannot craft ${recipe.name}: ${validationResult.message}`
  };
}

/**
 * Validate skill requirements for using a special connection
 * @param {number} characterId - Character ID
 * @param {Object} connection - Special connection object
 * @returns {Promise<Object>} Validation result with connection context
 */
async function validateConnectionSkillRequirements(characterId, connection) {
  if (!connection) {
    return {
      success: false,
      error: 'Connection is required',
      connection: null
    };
  }

  const requirements = [];

  // Connections use requiresSkill + requiresSkillLevel
  if (connection.requiresSkill) {
    requirements.push({
      skillName: connection.requiresSkill,
      level: connection.requiresSkillLevel || 1
    });
  }

  // If no requirements, connection is usable (skill-wise)
  if (requirements.length === 0) {
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      connection: {
        id: connection.id,
        displayName: connection.displayName || connection.keyword
      },
      requirements: [],
      message: 'No skill requirements for this passage'
    };
  }

  // Validate requirements
  const validationResult = await validateSkillRequirements(
    characterId,
    requirements,
    REQUIREMENT_TYPE.ALL
  );

  const connectionName = connection.displayName || connection.keyword || 'this passage';

  return {
    ...validationResult,
    connection: {
      id: connection.id,
      displayName: connectionName
    },
    message: validationResult.success
      ? `You can use ${connectionName}`
      : `Cannot use ${connectionName}: ${validationResult.message}`
  };
}

/**
 * Validate skill requirements for using an ability
 * @param {number} characterId - Character ID
 * @param {Object} ability - Ability object with skill requirements
 * @returns {Promise<Object>} Validation result with ability context
 */
async function validateAbilitySkillRequirements(characterId, ability) {
  if (!ability) {
    return {
      success: false,
      error: 'Ability is required',
      ability: null
    };
  }

  const requirements = [];

  // Abilities can have various requirement formats
  if (ability.requiresSkill) {
    requirements.push({
      skillName: ability.requiresSkill,
      level: ability.requiresSkillLevel || ability.minLevel || 1
    });
  }

  if (Array.isArray(ability.skillRequirements)) {
    requirements.push(...ability.skillRequirements);
  }

  // If no requirements, ability is usable (skill-wise)
  if (requirements.length === 0) {
    return {
      success: true,
      result: VALIDATION_RESULT.SUCCESS,
      ability: {
        id: ability.id,
        name: ability.name
      },
      requirements: [],
      message: `${ability.name} has no skill requirements`
    };
  }

  // Validate requirements
  const validationResult = await validateSkillRequirements(
    characterId,
    requirements,
    REQUIREMENT_TYPE.ALL
  );

  return {
    ...validationResult,
    ability: {
      id: ability.id,
      name: ability.name
    },
    message: validationResult.success
      ? `You can use ${ability.name}`
      : `Cannot use ${ability.name}: ${validationResult.message}`
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Format a skill requirement for display
 * @param {Object} requirement - Skill requirement object
 * @returns {string} Formatted string
 */
function formatRequirement(requirement) {
  if (!requirement) return 'Unknown requirement';

  const skillName = requirement.displayName || requirement.skillName || 'Unknown';
  const level = requirement.requiredLevel || requirement.level || 1;

  return `${skillName} level ${level}`;
}

/**
 * Format multiple requirements for display
 * @param {Array} requirements - Array of skill requirements
 * @param {string} [type='all'] - 'all' or 'any'
 * @returns {string} Formatted string
 */
function formatRequirements(requirements, type = REQUIREMENT_TYPE.ALL) {
  if (!Array.isArray(requirements) || requirements.length === 0) {
    return 'No skill requirements';
  }

  const formatted = requirements.map(formatRequirement);

  if (type === REQUIREMENT_TYPE.ANY) {
    return `Requires one of: ${formatted.join(' OR ')}`;
  }

  if (formatted.length === 1) {
    return `Requires: ${formatted[0]}`;
  }

  return `Requires: ${formatted.join(', ')}`;
}

/**
 * Get missing skill requirements with detailed info
 * @param {number} characterId - Character ID
 * @param {Array<{skillName: string, level: number}>} requirements - Array of requirements
 * @returns {Promise<Array>} Array of unmet requirements with training info
 */
async function getMissingRequirements(characterId, requirements) {
  const result = await validateSkillRequirements(characterId, requirements, REQUIREMENT_TYPE.ALL);

  if (result.success) {
    return [];
  }

  return result.unmet.map(req => ({
    skillName: req.skillName,
    displayName: req.displayName,
    requiredLevel: req.requiredLevel,
    currentLevel: req.currentLevel,
    deficit: req.deficit,
    rank: skillExperienceService.getRankFromLevel(req.currentLevel),
    requiredRank: skillExperienceService.getRankFromLevel(req.requiredLevel),
    suggestion: `Train ${req.displayName} to level ${req.requiredLevel} (currently ${req.currentLevel})`
  }));
}

/**
 * Check if requirements can ever be met (checks for valid skills)
 * @param {Array<{skillName: string, level: number}>} requirements - Array of requirements
 * @returns {Object} Validation of requirements themselves
 */
function validateRequirementDefinitions(requirements) {
  if (!Array.isArray(requirements)) {
    return {
      valid: false,
      error: 'Requirements must be an array',
      invalidRequirements: []
    };
  }

  const invalidRequirements = [];

  for (const req of requirements) {
    if (!req || typeof req !== 'object') {
      invalidRequirements.push({ requirement: req, error: 'Invalid requirement format' });
      continue;
    }

    const skillName = req.skillName || req.skill || req.name;
    const level = req.level || req.requiredLevel || req.minLevel;

    if (!skillName) {
      invalidRequirements.push({ requirement: req, error: 'Missing skill name' });
      continue;
    }

    if (!skillExperienceService.isValidSkill(skillName)) {
      invalidRequirements.push({ requirement: req, error: `Unknown skill: ${skillName}` });
      continue;
    }

    if (level !== undefined && (isNaN(parseInt(level, 10)) || level < 1)) {
      invalidRequirements.push({ requirement: req, error: `Invalid level: ${level}` });
    }
  }

  return {
    valid: invalidRequirements.length === 0,
    invalidRequirements,
    error: invalidRequirements.length > 0
      ? `Found ${invalidRequirements.length} invalid requirement(s)`
      : null
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  VALIDATION_RESULT,
  REQUIREMENT_TYPE,

  // Single skill validation
  validateSkillRequirement,
  meetsSkillRequirement,

  // Multiple skill validation
  validateSkillRequirements,
  meetsAllSkillRequirements,
  meetsAnySkillRequirement,

  // Context-specific validation
  validateItemSkillRequirements,
  validateRecipeSkillRequirements,
  validateConnectionSkillRequirements,
  validateAbilitySkillRequirements,

  // Utility functions
  formatRequirement,
  formatRequirements,
  getMissingRequirements,
  validateRequirementDefinitions
};
