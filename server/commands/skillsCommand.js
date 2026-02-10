/**
 * Skills Command
 * Parses and executes the "skills" command to display character skills
 */

const skillExperienceService = require('../services/skillExperienceService');

// Skills command aliases
const SKILLS_ALIASES = [
  'skills',
  'skill',
  'abilities',
  'talents',
  'proficiencies',
  'stats skills',
  'check skills',
  'view skills'
];

// Skills command prefixes (for subcommands)
const SKILLS_PREFIXES = [
  'skills ',
  'skill '
];

// Subcommand types
const SUBCOMMAND_TYPES = {
  ALL: 'all',           // Show all skills (default)
  CATEGORY: 'category', // Filter by category
  DETAIL: 'detail'      // Show detailed info for one skill
};

// Category aliases
const CATEGORY_ALIASES = {
  // Combat category
  combat: skillExperienceService.SKILL_CATEGORIES.COMBAT,
  fighting: skillExperienceService.SKILL_CATEGORIES.COMBAT,
  weapons: skillExperienceService.SKILL_CATEGORIES.COMBAT,
  weapon: skillExperienceService.SKILL_CATEGORIES.COMBAT,

  // Crafting category
  crafting: skillExperienceService.SKILL_CATEGORIES.CRAFTING,
  craft: skillExperienceService.SKILL_CATEGORIES.CRAFTING,
  professions: skillExperienceService.SKILL_CATEGORIES.CRAFTING,
  profession: skillExperienceService.SKILL_CATEGORIES.CRAFTING,

  // Gathering category
  gathering: skillExperienceService.SKILL_CATEGORIES.GATHERING,
  gather: skillExperienceService.SKILL_CATEGORIES.GATHERING,
  harvesting: skillExperienceService.SKILL_CATEGORIES.GATHERING,

  // Magic category
  magic: skillExperienceService.SKILL_CATEGORIES.MAGIC,
  spells: skillExperienceService.SKILL_CATEGORIES.MAGIC,
  casting: skillExperienceService.SKILL_CATEGORIES.MAGIC,
  arcane: skillExperienceService.SKILL_CATEGORIES.MAGIC,

  // Utility category
  utility: skillExperienceService.SKILL_CATEGORIES.UTILITY,
  misc: skillExperienceService.SKILL_CATEGORIES.UTILITY,
  other: skillExperienceService.SKILL_CATEGORIES.UTILITY
};

/**
 * Check if input is a skills command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a skills command
 */
function isSkillsCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact skills aliases
  if (SKILLS_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a skills prefix (for subcommands)
  for (const prefix of SKILLS_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a skills command to determine the subcommand and options
 * @param {string} input - Player input string
 * @returns {Object} Parse result with command type and options
 */
function parseSkillsCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isSkills: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isSkills: false,
      error: 'Empty input'
    };
  }

  // Check for exact skills commands (show all skills)
  if (SKILLS_ALIASES.includes(normalized)) {
    return {
      isSkills: true,
      subcommand: SUBCOMMAND_TYPES.ALL,
      originalInput: input
    };
  }

  // Check for prefixed skills commands (with subcommand)
  for (const prefix of SKILLS_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();

      if (args.length === 0) {
        return {
          isSkills: true,
          subcommand: SUBCOMMAND_TYPES.ALL,
          originalInput: input
        };
      }

      // Check for 'all' subcommand
      if (args === 'all' || args === 'list') {
        return {
          isSkills: true,
          subcommand: SUBCOMMAND_TYPES.ALL,
          originalInput: input
        };
      }

      // Check for category filter
      if (CATEGORY_ALIASES[args]) {
        return {
          isSkills: true,
          subcommand: SUBCOMMAND_TYPES.CATEGORY,
          category: CATEGORY_ALIASES[args],
          originalInput: input
        };
      }

      // Check if it's a valid skill name for detail view
      if (skillExperienceService.isValidSkill(args)) {
        return {
          isSkills: true,
          subcommand: SUBCOMMAND_TYPES.DETAIL,
          skillName: args,
          originalInput: input
        };
      }

      // Try with underscores instead of spaces (e.g., "two handed swords" -> "two_handed_swords")
      const underscored = args.replace(/\s+/g, '_');
      if (skillExperienceService.isValidSkill(underscored)) {
        return {
          isSkills: true,
          subcommand: SUBCOMMAND_TYPES.DETAIL,
          skillName: underscored,
          originalInput: input
        };
      }

      // Unknown argument - could be a skill name or category they don't have
      return {
        isSkills: true,
        subcommand: SUBCOMMAND_TYPES.DETAIL,
        skillName: args,
        unknownSkill: true,
        originalInput: input
      };
    }
  }

  // Not a skills command
  return {
    isSkills: false,
    originalInput: input
  };
}

/**
 * Execute a skills command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options for the skills command
 * @param {string} [options.subcommand='all'] - Subcommand type
 * @param {string} [options.category] - Category filter
 * @param {string} [options.skillName] - Specific skill name
 * @returns {Promise<Object>} Result containing the skills data
 */
async function executeSkills(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  const subcommand = options.subcommand || SUBCOMMAND_TYPES.ALL;

  try {
    switch (subcommand) {
      case SUBCOMMAND_TYPES.CATEGORY:
        return await executeCategorySkills(characterId, options.category);

      case SUBCOMMAND_TYPES.DETAIL:
        return await executeSkillDetail(characterId, options.skillName, options.unknownSkill);

      case SUBCOMMAND_TYPES.ALL:
      default:
        return await executeAllSkills(characterId);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while retrieving skills',
      errorCode: 'SKILLS_ERROR'
    };
  }
}

/**
 * Execute full skills display (all skills grouped by category)
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} All skills data
 */
async function executeAllSkills(characterId) {
  const skills = await skillExperienceService.getAllCharacterSkills(characterId);

  // Group skills by category
  const skillsByCategory = {};
  const categories = skillExperienceService.getAllCategories();

  for (const category of categories) {
    skillsByCategory[category] = [];
  }

  for (const skill of skills) {
    const category = skill.category || skillExperienceService.SKILL_CATEGORIES.UTILITY;
    if (!skillsByCategory[category]) {
      skillsByCategory[category] = [];
    }

    // Add progress info
    const progress = skillExperienceService.getExpProgress(skill.experience);
    skillsByCategory[category].push({
      ...skill,
      progress
    });
  }

  // Count total skills
  const totalSkills = skills.length;
  const categoryCounts = {};
  for (const [category, categorySkills] of Object.entries(skillsByCategory)) {
    categoryCounts[category] = categorySkills.length;
  }

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.ALL,
    characterId,
    skills,
    skillsByCategory,
    totalSkills,
    categoryCounts,
    categories
  };
}

/**
 * Execute skills display for a specific category
 * @param {number} characterId - ID of the character
 * @param {string} category - Category to filter by
 * @returns {Promise<Object>} Filtered skills data
 */
async function executeCategorySkills(characterId, category) {
  if (!category) {
    return {
      success: false,
      error: 'Category is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  const skills = await skillExperienceService.getCharacterSkillsByCategory(characterId, category);

  // Add progress info to each skill
  const skillsWithProgress = skills.map(skill => ({
    ...skill,
    progress: skillExperienceService.getExpProgress(skill.experience)
  }));

  // Get category display name
  const categoryDisplayNames = {
    [skillExperienceService.SKILL_CATEGORIES.COMBAT]: 'Combat',
    [skillExperienceService.SKILL_CATEGORIES.CRAFTING]: 'Crafting',
    [skillExperienceService.SKILL_CATEGORIES.GATHERING]: 'Gathering',
    [skillExperienceService.SKILL_CATEGORIES.MAGIC]: 'Magic',
    [skillExperienceService.SKILL_CATEGORIES.UTILITY]: 'Utility'
  };

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.CATEGORY,
    characterId,
    category,
    categoryDisplayName: categoryDisplayNames[category] || category,
    skills: skillsWithProgress,
    count: skillsWithProgress.length
  };
}

/**
 * Execute detailed skill display for one skill
 * @param {number} characterId - ID of the character
 * @param {string} skillName - Skill name to show
 * @param {boolean} unknownSkill - Whether the skill is not recognized
 * @returns {Promise<Object>} Detailed skill data
 */
async function executeSkillDetail(characterId, skillName, unknownSkill = false) {
  if (!skillName) {
    return {
      success: false,
      error: 'Skill name is required',
      errorCode: 'VALIDATION_ERROR'
    };
  }

  // Check if skill is valid
  const skillInfo = skillExperienceService.getSkillInfo(skillName);

  if (!skillInfo && unknownSkill) {
    return {
      success: false,
      error: `Unknown skill: ${skillName}. Use 'skills' to see available skills.`,
      errorCode: 'UNKNOWN_SKILL'
    };
  }

  if (!skillInfo) {
    return {
      success: false,
      error: `Invalid skill: ${skillName}`,
      errorCode: 'INVALID_SKILL'
    };
  }

  // Get character's skill data
  const skill = await skillExperienceService.getCharacterSkill(characterId, skillName);
  const progress = skillExperienceService.getExpProgress(skill.experience);

  // Get exp requirements
  const expForNextLevel = skillExperienceService.getExpForLevel(skill.skillLevel + 1);
  const totalExpForLevel = skillExperienceService.getTotalExpForLevel(skill.skillLevel);
  const totalExpForNextLevel = skillExperienceService.getTotalExpForLevel(skill.skillLevel + 1);

  // Get rank thresholds for display
  const rankThresholds = [];
  for (const [rankName, range] of Object.entries(skillExperienceService.SKILL_RANKS)) {
    rankThresholds.push({
      rank: rankName,
      rankName: skillExperienceService.getRankDisplayName(rankName),
      minLevel: range.min,
      maxLevel: range.max === Infinity ? 100 : range.max,
      isCurrentRank: skill.rank === rankName
    });
  }

  return {
    success: true,
    subcommand: SUBCOMMAND_TYPES.DETAIL,
    characterId,
    skillName: skillInfo.skillName,
    displayName: skillInfo.displayName,
    category: skillInfo.category,
    skillLevel: skill.skillLevel,
    experience: skill.experience,
    rank: skill.rank,
    rankName: skill.rankName,
    progress,
    expForNextLevel,
    totalExpForLevel,
    totalExpForNextLevel,
    rankThresholds,
    isMaxLevel: skill.skillLevel >= skillExperienceService.EXP_CURVE.maxLevel
  };
}

/**
 * Execute a skills command for a character using parsed command
 * @param {number} characterId - ID of the character
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options
 * @returns {Promise<Object>} Result containing the skills result or error
 */
async function executeSkillsCommand(characterId, input, options = {}) {
  const parsed = parseSkillsCommand(input);

  if (!parsed.isSkills) {
    return {
      success: false,
      isSkillsCommand: false,
      error: 'Not a skills command',
      errorCode: 'NOT_SKILLS_COMMAND'
    };
  }

  const result = await executeSkills(characterId, {
    ...options,
    subcommand: parsed.subcommand,
    category: parsed.category,
    skillName: parsed.skillName,
    unknownSkill: parsed.unknownSkill
  });

  return {
    ...result,
    isSkillsCommand: true
  };
}

/**
 * Format a single skill for display in a list
 * @param {Object} skill - Skill data object
 * @param {Object} options - Formatting options
 * @returns {string} Formatted skill line
 */
function formatSkillLine(skill, options = {}) {
  const { showProgress = true, showExp = false, barWidth = 15 } = options;

  let line = `${skill.displayName || skill.skillName} - Level ${skill.skillLevel}`;

  // Add rank
  line += ` (${skill.rankName})`;

  // Add progress bar
  if (showProgress && skill.progress && !skill.progress.isMaxLevel) {
    const bar = skillExperienceService.generateProgressBar(skill.progress.progressPercent, barWidth);
    line += `\n    ${bar} ${skill.progress.progressPercent}%`;
  }

  // Add exp values
  if (showExp && skill.progress) {
    const expIn = skillExperienceService.formatExp(skill.progress.expInLevel);
    const expNeeded = skillExperienceService.formatExp(skill.progress.expNeeded);
    line += ` [${expIn}/${expNeeded}]`;
  }

  return line;
}

/**
 * Format skills result for text output
 * @param {Object} skillsResult - Result from executeSkills
 * @param {Object} options - Formatting options
 * @returns {string} Formatted text description
 */
function formatSkillsResult(skillsResult, options = {}) {
  if (!skillsResult || !skillsResult.success) {
    return skillsResult?.error || 'Could not retrieve skills.';
  }

  const { showProgress = true, showExp = false, compact = false } = options;
  const lines = [];

  switch (skillsResult.subcommand) {
    case SUBCOMMAND_TYPES.ALL:
      lines.push('=== Your Skills ===');
      lines.push('');

      if (skillsResult.totalSkills === 0) {
        lines.push('You have not developed any skills yet.');
        lines.push('');
        lines.push('Skills are gained through combat, crafting, gathering, and other activities.');
      } else {
        // Display skills grouped by category
        const categoryOrder = ['combat', 'magic', 'crafting', 'gathering', 'utility'];
        const categoryNames = {
          combat: 'Combat Skills',
          magic: 'Magic Skills',
          crafting: 'Crafting Skills',
          gathering: 'Gathering Skills',
          utility: 'Utility Skills'
        };

        for (const category of categoryOrder) {
          const categorySkills = skillsResult.skillsByCategory[category] || [];
          if (categorySkills.length > 0) {
            lines.push(`-- ${categoryNames[category]} --`);
            for (const skill of categorySkills) {
              lines.push('  ' + formatSkillLine(skill, { showProgress, showExp, barWidth: 12 }));
            }
            lines.push('');
          }
        }

        lines.push(`Total Skills: ${skillsResult.totalSkills}`);
      }
      break;

    case SUBCOMMAND_TYPES.CATEGORY:
      lines.push(`=== ${skillsResult.categoryDisplayName} Skills ===`);
      lines.push('');

      if (skillsResult.count === 0) {
        lines.push(`You have no ${skillsResult.categoryDisplayName.toLowerCase()} skills.`);
      } else {
        for (const skill of skillsResult.skills) {
          lines.push('  ' + formatSkillLine(skill, { showProgress, showExp }));
        }
        lines.push('');
        lines.push(`Total: ${skillsResult.count} ${skillsResult.categoryDisplayName.toLowerCase()} skill(s)`);
      }
      break;

    case SUBCOMMAND_TYPES.DETAIL:
      lines.push(`=== ${skillsResult.displayName} ===`);
      lines.push('');
      lines.push(`Level: ${skillsResult.skillLevel}`);
      lines.push(`Rank: ${skillsResult.rankName}`);
      lines.push(`Category: ${skillsResult.category}`);
      lines.push('');

      if (skillsResult.isMaxLevel) {
        lines.push('** MASTERED **');
        lines.push('You have achieved maximum level in this skill!');
      } else {
        const bar = skillExperienceService.generateProgressBar(
          skillsResult.progress.progressPercent,
          20
        );
        lines.push(`Progress to Level ${skillsResult.skillLevel + 1}:`);
        lines.push(`  ${bar} ${skillsResult.progress.progressPercent}%`);
        lines.push(`  ${skillExperienceService.formatExp(skillsResult.progress.expInLevel)} / ${skillExperienceService.formatExp(skillsResult.progress.expNeeded)} exp`);
        lines.push(`  Remaining: ${skillExperienceService.formatExp(skillsResult.progress.expToNextLevel)} exp`);
      }

      lines.push('');
      lines.push('Rank Progression:');
      for (const threshold of skillsResult.rankThresholds) {
        const marker = threshold.isCurrentRank ? ' <--' : '';
        lines.push(`  ${threshold.rankName}: Level ${threshold.minLevel}-${threshold.maxLevel}${marker}`);
      }
      break;

    default:
      lines.push('Unknown skills display type.');
  }

  return lines.join('\n');
}

/**
 * Get all skills command aliases
 * @returns {Array<string>} Array of skills command aliases
 */
function getSkillsAliases() {
  return [...SKILLS_ALIASES];
}

/**
 * Get all skills prefixes
 * @returns {Array<string>} Array of skills prefixes
 */
function getSkillsPrefixes() {
  return [...SKILLS_PREFIXES];
}

/**
 * Get all category aliases
 * @returns {Object} Category aliases mapping
 */
function getCategoryAliases() {
  return { ...CATEGORY_ALIASES };
}

/**
 * Add a custom skills alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addSkillsAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!SKILLS_ALIASES.includes(normalized)) {
    SKILLS_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom skills prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addSkillsPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!SKILLS_PREFIXES.includes(normalized)) {
    SKILLS_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isSkillsCommand,
  parseSkillsCommand,

  // Execution functions
  executeSkills,
  executeSkillsCommand,
  executeAllSkills,
  executeCategorySkills,
  executeSkillDetail,

  // Formatting
  formatSkillsResult,
  formatSkillLine,

  // Alias management
  getSkillsAliases,
  getSkillsPrefixes,
  getCategoryAliases,
  addSkillsAlias,
  addSkillsPrefix,

  // Constants (for reference)
  SKILLS_ALIASES,
  SKILLS_PREFIXES,
  SUBCOMMAND_TYPES,
  CATEGORY_ALIASES
};
