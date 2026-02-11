/**
 * Stats Command
 * Parses and executes stat-related commands including:
 * - stats: View current stat allocation
 * - allocate: Allocate stat points
 * - respec: Reset stat points
 */

const statPointAllocationService = require('../services/statPointAllocationService');

// ============================================
// Command Aliases
// ============================================

// Stats viewing aliases
const STATS_ALIASES = [
  'stats',
  'stat',
  'attributes',
  'attrs',
  'attribs',
  'character stats',
  'my stats',
  'view stats',
  'check stats'
];

// Allocate aliases
const ALLOCATE_ALIASES = [
  'allocate',
  'alloc',
  'spend',
  'add',
  'assign',
  'invest',
  'put'
];

// Respec aliases
const RESPEC_ALIASES = [
  'respec',
  'reset',
  'refund',
  'reset stats',
  'respec stats'
];

// Command prefixes for subcommands
const STATS_PREFIXES = ['stats ', 'stat '];
const ALLOCATE_PREFIXES = ['allocate ', 'alloc ', 'spend ', 'add ', 'assign ', 'invest ', 'put '];

// ============================================
// Subcommand Types
// ============================================

const SUBCOMMAND_TYPES = {
  VIEW: 'view',           // View current stats
  ALLOCATE: 'allocate',   // Allocate points to stat
  RESPEC: 'respec',       // Reset all allocations
  PREVIEW: 'preview',     // Preview an allocation
  TEMPLATE: 'template',   // Apply a build template
  EFFECTIVE: 'effective', // View effective stats with bonuses
  HELP: 'help'            // Show stats help
};

// ============================================
// Parsing Functions
// ============================================

/**
 * Check if input is a stats-related command
 * @param {string} input - Player input
 * @returns {boolean} True if stats command
 */
function isStatsCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check exact matches for stats viewing
  if (STATS_ALIASES.includes(normalized)) {
    return true;
  }

  // Check exact matches for allocate
  if (ALLOCATE_ALIASES.includes(normalized)) {
    return true;
  }

  // Check exact matches for respec
  if (RESPEC_ALIASES.includes(normalized)) {
    return true;
  }

  // Check prefixes
  for (const prefix of [...STATS_PREFIXES, ...ALLOCATE_PREFIXES]) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a stats command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseStatsCommand(input) {
  if (!input || typeof input !== 'string') {
    return { isStats: false, error: 'Invalid input' };
  }

  const normalized = input.toLowerCase().trim();
  const original = input.trim();

  if (normalized.length === 0) {
    return { isStats: false, error: 'Empty input' };
  }

  // Check for respec command
  if (RESPEC_ALIASES.includes(normalized)) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.RESPEC,
      originalInput: original
    };
  }

  // Check for exact stats aliases (view stats)
  if (STATS_ALIASES.includes(normalized)) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.VIEW,
      originalInput: original
    };
  }

  // Check for exact allocate aliases (show help if no args)
  if (ALLOCATE_ALIASES.includes(normalized)) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.HELP,
      helpType: 'allocate',
      originalInput: original
    };
  }

  // Check for stats subcommands
  for (const prefix of STATS_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();
      return parseStatsSubcommand(args, original);
    }
  }

  // Check for allocate subcommands
  for (const prefix of ALLOCATE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const args = normalized.slice(prefix.length).trim();
      return parseAllocateSubcommand(args, original);
    }
  }

  return { isStats: false, originalInput: original };
}

/**
 * Parse stats subcommand (after "stats " prefix)
 * @param {string} args - Arguments after prefix
 * @param {string} original - Original input
 * @returns {Object} Parse result
 */
function parseStatsSubcommand(args, original) {
  if (!args || args.length === 0) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.VIEW,
      originalInput: original
    };
  }

  // "stats help"
  if (args === 'help' || args === '?') {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.HELP,
      originalInput: original
    };
  }

  // "stats effective" or "stats full"
  if (args === 'effective' || args === 'full' || args === 'total') {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.EFFECTIVE,
      originalInput: original
    };
  }

  // "stats respec"
  if (args === 'respec' || args === 'reset') {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.RESPEC,
      originalInput: original
    };
  }

  // "stats template" or "stats templates"
  if (args === 'template' || args === 'templates' || args === 'builds') {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.TEMPLATE,
      showTemplates: true,
      originalInput: original
    };
  }

  // "stats template <name>"
  if (args.startsWith('template ')) {
    const templateName = args.slice('template '.length).trim();
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.TEMPLATE,
      templateName,
      originalInput: original
    };
  }

  // "stats preview <allocations>"
  if (args.startsWith('preview ')) {
    const allocArgs = args.slice('preview '.length).trim();
    const allocations = parseAllocationArgs(allocArgs);
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.PREVIEW,
      allocations,
      originalInput: original
    };
  }

  // Check if it's a stat name (e.g., "stats strength")
  const statInfo = statPointAllocationService.getStatInfo(args);
  if (statInfo) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.VIEW,
      viewStat: statInfo.name,
      originalInput: original
    };
  }

  // Unknown subcommand - could be typo, show help
  return {
    isStats: true,
    subcommand: SUBCOMMAND_TYPES.HELP,
    unknownArg: args,
    originalInput: original
  };
}

/**
 * Parse allocate subcommand
 * @param {string} args - Arguments after allocate prefix
 * @param {string} original - Original input
 * @returns {Object} Parse result
 */
function parseAllocateSubcommand(args, original) {
  if (!args || args.length === 0) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.HELP,
      helpType: 'allocate',
      originalInput: original
    };
  }

  // "allocate help"
  if (args === 'help' || args === '?') {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.HELP,
      helpType: 'allocate',
      originalInput: original
    };
  }

  // "allocate all <stat>" - allocate all points to one stat
  if (args.startsWith('all ')) {
    const statName = args.slice(4).trim();
    const statInfo = statPointAllocationService.getStatInfo(statName);
    if (!statInfo) {
      return {
        isStats: true,
        subcommand: SUBCOMMAND_TYPES.ALLOCATE,
        error: `Unknown stat: ${statName}`,
        originalInput: original
      };
    }
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.ALLOCATE,
      allocateAll: true,
      stat: statInfo.name,
      originalInput: original
    };
  }

  // "allocate template <name>" - use build template
  if (args.startsWith('template ')) {
    const templateName = args.slice('template '.length).trim();
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.TEMPLATE,
      templateName,
      applyTemplate: true,
      originalInput: original
    };
  }

  // Parse allocation arguments
  const allocations = parseAllocationArgs(args);

  if (allocations.error) {
    return {
      isStats: true,
      subcommand: SUBCOMMAND_TYPES.ALLOCATE,
      error: allocations.error,
      originalInput: original
    };
  }

  return {
    isStats: true,
    subcommand: SUBCOMMAND_TYPES.ALLOCATE,
    allocations: allocations.parsed,
    singleStat: allocations.singleStat,
    singlePoints: allocations.singlePoints,
    originalInput: original
  };
}

/**
 * Parse allocation arguments (e.g., "str 5" or "strength 3 agility 2")
 * @param {string} args - Allocation arguments
 * @returns {Object} Parsed allocations
 */
function parseAllocationArgs(args) {
  if (!args || args.length === 0) {
    return { error: 'No allocation specified' };
  }

  const tokens = args.split(/\s+/);
  const parsed = {};
  let singleStat = null;
  let singlePoints = null;

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    // Check if it's a stat name
    const statInfo = statPointAllocationService.getStatInfo(token);

    if (statInfo) {
      // Next token should be points
      const pointsToken = tokens[i + 1];

      if (!pointsToken) {
        // Just stat name, assume 1 point
        parsed[statInfo.name] = (parsed[statInfo.name] || 0) + 1;
        singleStat = statInfo.name;
        singlePoints = 1;
        i++;
      } else {
        const points = parseInt(pointsToken, 10);
        if (isNaN(points) || points < 1) {
          // Not a valid number, assume 1 point
          parsed[statInfo.name] = (parsed[statInfo.name] || 0) + 1;
          singleStat = statInfo.name;
          singlePoints = 1;
          i++;
        } else {
          parsed[statInfo.name] = (parsed[statInfo.name] || 0) + points;
          singleStat = statInfo.name;
          singlePoints = points;
          i += 2;
        }
      }
    } else {
      // Try to parse as number (for "5 str" format)
      const num = parseInt(token, 10);
      if (!isNaN(num) && num > 0 && tokens[i + 1]) {
        const nextStatInfo = statPointAllocationService.getStatInfo(tokens[i + 1]);
        if (nextStatInfo) {
          parsed[nextStatInfo.name] = (parsed[nextStatInfo.name] || 0) + num;
          singleStat = nextStatInfo.name;
          singlePoints = num;
          i += 2;
          continue;
        }
      }

      return { error: `Unknown stat or invalid format: ${token}` };
    }
  }

  if (Object.keys(parsed).length === 0) {
    return { error: 'No valid allocations found' };
  }

  return {
    parsed,
    singleStat: Object.keys(parsed).length === 1 ? singleStat : null,
    singlePoints: Object.keys(parsed).length === 1 ? singlePoints : null
  };
}

// ============================================
// Execution Functions
// ============================================

/**
 * Execute a stats command
 * @param {number} characterId - Character ID
 * @param {Object} parsed - Parsed command
 * @returns {Promise<Object>} Execution result
 */
async function executeStatsCommand(characterId, parsed) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!parsed.isStats) {
    return {
      success: false,
      isStatsCommand: false,
      error: 'Not a stats command',
      errorCode: 'NOT_STATS_COMMAND'
    };
  }

  if (parsed.error) {
    return {
      success: false,
      isStatsCommand: true,
      error: parsed.error,
      errorCode: 'PARSE_ERROR'
    };
  }

  try {
    switch (parsed.subcommand) {
      case SUBCOMMAND_TYPES.VIEW:
        return await executeView(characterId, parsed);

      case SUBCOMMAND_TYPES.ALLOCATE:
        return await executeAllocate(characterId, parsed);

      case SUBCOMMAND_TYPES.RESPEC:
        return await executeRespec(characterId);

      case SUBCOMMAND_TYPES.PREVIEW:
        return await executePreview(characterId, parsed);

      case SUBCOMMAND_TYPES.TEMPLATE:
        return await executeTemplate(characterId, parsed);

      case SUBCOMMAND_TYPES.EFFECTIVE:
        return await executeEffective(characterId);

      case SUBCOMMAND_TYPES.HELP:
      default:
        return executeHelp(parsed);
    }
  } catch (error) {
    console.error('[StatsCommand] Error executing command:', error);
    return {
      success: false,
      isStatsCommand: true,
      error: 'An error occurred',
      errorCode: 'EXECUTION_ERROR'
    };
  }
}

/**
 * Execute view stats command
 * @param {number} characterId - Character ID
 * @param {Object} parsed - Parsed command
 * @returns {Promise<Object>} Result
 */
async function executeView(characterId, parsed) {
  const result = await statPointAllocationService.getStatStatus(characterId);

  if (!result.success) {
    return { ...result, isStatsCommand: true };
  }

  // If viewing specific stat, add extra info
  if (parsed.viewStat) {
    const statInfo = statPointAllocationService.getStatInfo(parsed.viewStat);
    result.focusStat = parsed.viewStat;
    result.focusStatInfo = statInfo;
  }

  return {
    ...result,
    isStatsCommand: true,
    subcommand: SUBCOMMAND_TYPES.VIEW
  };
}

/**
 * Execute allocate command
 * @param {number} characterId - Character ID
 * @param {Object} parsed - Parsed command
 * @returns {Promise<Object>} Result
 */
async function executeAllocate(characterId, parsed) {
  // Allocate all points to one stat
  if (parsed.allocateAll) {
    const status = await statPointAllocationService.getStatStatus(characterId);
    if (!status.success) {
      return { ...status, isStatsCommand: true };
    }

    if (status.unallocatedPoints <= 0) {
      return {
        success: false,
        isStatsCommand: true,
        error: 'No unallocated stat points',
        errorCode: 'NO_POINTS'
      };
    }

    const result = await statPointAllocationService.allocateStat(
      characterId,
      parsed.stat,
      status.unallocatedPoints
    );

    return {
      ...result,
      isStatsCommand: true,
      subcommand: SUBCOMMAND_TYPES.ALLOCATE
    };
  }

  // Single stat allocation
  if (parsed.singleStat) {
    const result = await statPointAllocationService.allocateStat(
      characterId,
      parsed.singleStat,
      parsed.singlePoints
    );

    return {
      ...result,
      isStatsCommand: true,
      subcommand: SUBCOMMAND_TYPES.ALLOCATE
    };
  }

  // Multiple stat allocation
  if (parsed.allocations) {
    const result = await statPointAllocationService.allocateMultipleStats(
      characterId,
      parsed.allocations
    );

    return {
      ...result,
      isStatsCommand: true,
      subcommand: SUBCOMMAND_TYPES.ALLOCATE
    };
  }

  return {
    success: false,
    isStatsCommand: true,
    error: 'No allocation specified',
    errorCode: 'NO_ALLOCATION'
  };
}

/**
 * Execute respec command
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function executeRespec(characterId) {
  // First get respec info
  const info = await statPointAllocationService.getRespecInfo(characterId);

  if (!info.success) {
    return { ...info, isStatsCommand: true };
  }

  if (!info.canRespec) {
    if (info.totalAllocated === 0) {
      return {
        success: false,
        isStatsCommand: true,
        error: 'No stat points to reset',
        errorCode: 'NOTHING_TO_RESET'
      };
    }
    if (info.onCooldown) {
      return {
        success: false,
        isStatsCommand: true,
        error: `Respec on cooldown. ${info.hoursRemaining} hours remaining.`,
        errorCode: 'RESPEC_COOLDOWN',
        hoursRemaining: info.hoursRemaining
      };
    }
    if (!info.cost.isFree && info.currentCopper < info.cost.cost) {
      return {
        success: false,
        isStatsCommand: true,
        error: `Not enough gold. Required: ${info.cost.formatted}`,
        errorCode: 'INSUFFICIENT_FUNDS',
        requiredFormatted: info.cost.formatted,
        haveFormatted: info.currentCopperFormatted
      };
    }
  }

  // Execute respec
  const result = await statPointAllocationService.respecStats(characterId);

  return {
    ...result,
    isStatsCommand: true,
    subcommand: SUBCOMMAND_TYPES.RESPEC
  };
}

/**
 * Execute preview command
 * @param {number} characterId - Character ID
 * @param {Object} parsed - Parsed command
 * @returns {Promise<Object>} Result
 */
async function executePreview(characterId, parsed) {
  if (!parsed.allocations) {
    return {
      success: false,
      isStatsCommand: true,
      error: 'No allocations to preview',
      errorCode: 'NO_ALLOCATION'
    };
  }

  const result = await statPointAllocationService.previewAllocation(
    characterId,
    parsed.allocations
  );

  return {
    ...result,
    isStatsCommand: true,
    subcommand: SUBCOMMAND_TYPES.PREVIEW
  };
}

/**
 * Execute template command
 * @param {number} characterId - Character ID
 * @param {Object} parsed - Parsed command
 * @returns {Promise<Object>} Result
 */
async function executeTemplate(characterId, parsed) {
  // Show available templates
  if (parsed.showTemplates) {
    const templates = statPointAllocationService.getBuildTemplates();
    return {
      success: true,
      isStatsCommand: true,
      subcommand: SUBCOMMAND_TYPES.TEMPLATE,
      showTemplates: true,
      templates
    };
  }

  // Apply template
  if (parsed.templateName) {
    const template = statPointAllocationService.getBuildTemplate(parsed.templateName);

    if (!template) {
      return {
        success: false,
        isStatsCommand: true,
        error: `Unknown template: ${parsed.templateName}`,
        errorCode: 'UNKNOWN_TEMPLATE',
        availableTemplates: Object.keys(statPointAllocationService.getBuildTemplates())
      };
    }

    if (parsed.applyTemplate) {
      const result = await statPointAllocationService.allocateByTemplate(
        characterId,
        parsed.templateName
      );

      return {
        ...result,
        isStatsCommand: true,
        subcommand: SUBCOMMAND_TYPES.TEMPLATE
      };
    }

    // Just show template info
    return {
      success: true,
      isStatsCommand: true,
      subcommand: SUBCOMMAND_TYPES.TEMPLATE,
      template,
      showTemplateInfo: true
    };
  }

  return {
    success: false,
    isStatsCommand: true,
    error: 'No template specified',
    errorCode: 'NO_TEMPLATE'
  };
}

/**
 * Execute effective stats command
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function executeEffective(characterId) {
  const result = await statPointAllocationService.getEffectiveStats(characterId);

  return {
    ...result,
    isStatsCommand: true,
    subcommand: SUBCOMMAND_TYPES.EFFECTIVE
  };
}

/**
 * Execute help command
 * @param {Object} parsed - Parsed command
 * @returns {Object} Help result
 */
function executeHelp(parsed) {
  return {
    success: true,
    isStatsCommand: true,
    subcommand: SUBCOMMAND_TYPES.HELP,
    helpType: parsed.helpType || 'general',
    unknownArg: parsed.unknownArg
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format stats command result for display
 * @param {Object} result - Command result
 * @returns {string} Formatted text
 */
function formatStatsResult(result) {
  if (!result) {
    return 'No result';
  }

  if (!result.success && !result.subcommand) {
    return result.error || 'Command failed';
  }

  switch (result.subcommand) {
    case SUBCOMMAND_TYPES.VIEW:
      return formatViewResult(result);

    case SUBCOMMAND_TYPES.ALLOCATE:
      return statPointAllocationService.formatAllocationResult(result);

    case SUBCOMMAND_TYPES.RESPEC:
      return statPointAllocationService.formatRespecResult(result);

    case SUBCOMMAND_TYPES.PREVIEW:
      return formatPreviewResult(result);

    case SUBCOMMAND_TYPES.TEMPLATE:
      return formatTemplateResult(result);

    case SUBCOMMAND_TYPES.EFFECTIVE:
      return formatEffectiveResult(result);

    case SUBCOMMAND_TYPES.HELP:
      return formatHelpResult(result);

    default:
      return result.error || 'Unknown command';
  }
}

/**
 * Format view result
 * @param {Object} result - View result
 * @returns {string} Formatted text
 */
function formatViewResult(result) {
  if (!result.success) {
    return result.error || 'Could not retrieve stats';
  }

  // If focusing on a specific stat
  if (result.focusStat && result.focusStatInfo) {
    const info = result.focusStatInfo;
    const allocated = result.allocatedStats[result.focusStat] || 0;
    const detail = result.statDetails[result.focusStat];

    const lines = [];
    lines.push(`=== ${info.displayName} (${info.abbreviation}) ===`);
    lines.push('');
    lines.push(info.description);
    lines.push('');
    lines.push(`Allocated Points: ${allocated}`);
    lines.push(`Points Until Cap: ${detail.pointsUntilCap}`);

    if (info.derivedBonuses) {
      lines.push('');
      lines.push('Derived Bonuses:');
      for (const [derived, bonus] of Object.entries(info.derivedBonuses)) {
        lines.push(`  +${bonus} ${derived} per point`);
      }
    }

    return lines.join('\n');
  }

  return statPointAllocationService.formatStatStatus(result);
}

/**
 * Format preview result
 * @param {Object} result - Preview result
 * @returns {string} Formatted text
 */
function formatPreviewResult(result) {
  if (!result.success) {
    return result.error || 'Could not preview allocation';
  }

  const lines = [];

  lines.push('=== Allocation Preview ===');
  lines.push('');

  if (!result.canAllocate) {
    lines.push('*** CANNOT ALLOCATE ***');
    if (result.insufficientPoints) {
      lines.push(`Not enough points. Need: ${result.pointsNeeded}, Have: ${result.currentPoints}`);
    }
    if (result.errors) {
      for (const error of result.errors) {
        lines.push(`- ${error}`);
      }
    }
    lines.push('');
  }

  lines.push('Proposed Changes:');
  for (const [stat, change] of Object.entries(result.changes)) {
    lines.push(`  ${change.displayName}: ${change.current} → ${change.afterAllocation} (+${change.pointsToAdd})`);
  }

  if (result.derivedStatChanges) {
    if (result.derivedStatChanges.maxHealth) {
      const h = result.derivedStatChanges.maxHealth;
      lines.push(`  Max Health: ${h.current} → ${h.after} (+${h.change})`);
    }
    if (result.derivedStatChanges.maxMana) {
      const m = result.derivedStatChanges.maxMana;
      lines.push(`  Max Mana: ${m.current} → ${m.after} (+${m.change})`);
    }
  }

  lines.push('');
  lines.push(`Points: ${result.currentPoints} → ${result.pointsAfter} (-${result.pointsNeeded})`);

  if (result.canAllocate) {
    lines.push('');
    lines.push('Use "allocate" command to apply.');
  }

  return lines.join('\n');
}

/**
 * Format template result
 * @param {Object} result - Template result
 * @returns {string} Formatted text
 */
function formatTemplateResult(result) {
  if (!result.success && !result.showTemplates && !result.showTemplateInfo) {
    return result.error || 'Template command failed';
  }

  const lines = [];

  // Show all templates
  if (result.showTemplates) {
    lines.push('=== Build Templates ===');
    lines.push('');

    for (const [key, template] of Object.entries(result.templates)) {
      lines.push(`${template.name}:`);
      lines.push(`  ${template.description}`);
      const dist = Object.entries(template.distribution)
        .map(([s, r]) => `${statPointAllocationService.capitalize(s)}:${r}`)
        .join(', ');
      lines.push(`  Distribution: ${dist}`);
      lines.push('');
    }

    lines.push('Usage: "allocate template <name>" to apply');
    return lines.join('\n');
  }

  // Show template info
  if (result.showTemplateInfo) {
    const t = result.template;
    lines.push(`=== ${t.name} Build ===`);
    lines.push('');
    lines.push(t.description);
    lines.push('');
    lines.push('Point Distribution (per cycle):');
    for (const [stat, ratio] of Object.entries(t.distribution)) {
      lines.push(`  ${statPointAllocationService.capitalize(stat)}: ${ratio}`);
    }
    lines.push('');
    lines.push(`Use "allocate template ${result.template.name.toLowerCase()}" to apply.`);
    return lines.join('\n');
  }

  // Template was applied - use allocation format
  if (result.success) {
    return statPointAllocationService.formatAllocationResult(result);
  }

  return result.error || 'Unknown template result';
}

/**
 * Format effective stats result
 * @param {Object} result - Effective stats result
 * @returns {string} Formatted text
 */
function formatEffectiveResult(result) {
  if (!result.success) {
    return result.error || 'Could not retrieve effective stats';
  }

  const lines = [];

  lines.push(`=== ${result.characterName}'s Effective Stats ===`);
  lines.push(`Level ${result.level} ${statPointAllocationService.capitalize(result.race)} ${statPointAllocationService.capitalize(result.class)}`);
  lines.push('');

  lines.push('Stat       Base  Race  Alloc  Total');
  lines.push('─────────────────────────────────────');

  for (const stat of statPointAllocationService.getConfig().allocatableStats) {
    const b = result.breakdown[stat];
    const baseStr = b.base.toString().padStart(4);
    const raceStr = (b.raceBonus >= 0 ? '+' + b.raceBonus : b.raceBonus.toString()).padStart(5);
    const allocStr = ('+' + b.allocated).padStart(6);
    const totalStr = b.total.toString().padStart(6);

    lines.push(`${b.abbreviation}        ${baseStr}  ${raceStr}  ${allocStr}  ${totalStr}`);
  }

  lines.push('─────────────────────────────────────');
  lines.push(`Max Health: ${result.maxHealth}`);
  lines.push(`Max Mana: ${result.maxMana}`);

  return lines.join('\n');
}

/**
 * Format help result
 * @param {Object} result - Help result
 * @returns {string} Formatted text
 */
function formatHelpResult(result) {
  const lines = [];

  if (result.unknownArg) {
    lines.push(`Unknown argument: ${result.unknownArg}`);
    lines.push('');
  }

  if (result.helpType === 'allocate') {
    lines.push('=== Stat Allocation Help ===');
    lines.push('');
    lines.push('Commands:');
    lines.push('  allocate <stat> [points]  - Allocate points (default: 1)');
    lines.push('  allocate all <stat>       - Allocate all points to stat');
    lines.push('  allocate template <name>  - Use build template');
    lines.push('');
    lines.push('Examples:');
    lines.push('  allocate str              - Add 1 to strength');
    lines.push('  allocate str 5            - Add 5 to strength');
    lines.push('  allocate str 3 agi 2      - Add 3 str, 2 agi');
    lines.push('  allocate all constitution - Spend all on constitution');
    lines.push('');
    lines.push('Stats: STR, AGI, INT, WIS, CON, CHA');
  } else {
    lines.push('=== Stats Commands ===');
    lines.push('');
    lines.push('Viewing:');
    lines.push('  stats           - View current allocations');
    lines.push('  stats effective - View total stats with bonuses');
    lines.push('  stats <stat>    - View specific stat details');
    lines.push('');
    lines.push('Allocating:');
    lines.push('  allocate <stat> [points] - Spend stat points');
    lines.push('  allocate help            - Allocation help');
    lines.push('');
    lines.push('Templates:');
    lines.push('  stats templates          - View build templates');
    lines.push('  allocate template <name> - Apply template');
    lines.push('');
    lines.push('Resetting:');
    lines.push('  respec                   - Reset all allocations');
    lines.push('');
    lines.push('Stats: strength, agility, intelligence, wisdom, constitution, charisma');
    lines.push('Abbreviations: STR, AGI, INT, WIS, CON, CHA');
  }

  return lines.join('\n');
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Parsing
  isStatsCommand,
  parseStatsCommand,
  parseAllocationArgs,

  // Execution
  executeStatsCommand,
  executeView,
  executeAllocate,
  executeRespec,
  executePreview,
  executeTemplate,
  executeEffective,
  executeHelp,

  // Formatting
  formatStatsResult,
  formatViewResult,
  formatPreviewResult,
  formatTemplateResult,
  formatEffectiveResult,
  formatHelpResult,

  // Constants
  STATS_ALIASES,
  ALLOCATE_ALIASES,
  RESPEC_ALIASES,
  SUBCOMMAND_TYPES
};
