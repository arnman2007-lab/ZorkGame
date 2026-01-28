/**
 * Item Properties Parser
 * Parses and validates item stats, effects, and requirements
 */

// ============================================
// Constants
// ============================================

// Valid stat types for items
const STAT_TYPES = {
  STRENGTH: 'strength',
  AGILITY: 'agility',
  INTELLIGENCE: 'intelligence',
  WISDOM: 'wisdom',
  CONSTITUTION: 'constitution',
  CHARISMA: 'charisma',
  ATTACK: 'attack',
  DEFENSE: 'defense',
  MAGIC_ATTACK: 'magic_attack',
  MAGIC_DEFENSE: 'magic_defense',
  ACCURACY: 'accuracy',
  EVASION: 'evasion',
  CRITICAL_CHANCE: 'critical_chance',
  CRITICAL_DAMAGE: 'critical_damage',
  SPEED: 'speed',
  HEALTH: 'health',
  MANA: 'mana',
  HEALTH_REGEN: 'health_regen',
  MANA_REGEN: 'mana_regen'
};

// Valid effect types
const EFFECT_TYPES = {
  BUFF: 'buff',
  DEBUFF: 'debuff',
  HEAL: 'heal',
  DAMAGE: 'damage',
  MANA_RESTORE: 'mana_restore',
  MANA_DRAIN: 'mana_drain',
  REGEN: 'regen',
  POISON: 'poison',
  STUN: 'stun',
  SLOW: 'slow',
  HASTE: 'haste',
  INVISIBILITY: 'invisibility',
  SHIELD: 'shield',
  RESISTANCE: 'resistance',
  VULNERABILITY: 'vulnerability',
  TELEPORT: 'teleport',
  SUMMON: 'summon'
};

// Effect trigger types
const EFFECT_TRIGGERS = {
  ON_EQUIP: 'onEquip',
  ON_UNEQUIP: 'onUnequip',
  ON_USE: 'onUse',
  ON_HIT: 'onHit',
  ON_ATTACKED: 'onAttacked',
  PASSIVE: 'passive'
};

// Damage types for effects
const DAMAGE_TYPES = {
  PHYSICAL: 'physical',
  FIRE: 'fire',
  ICE: 'ice',
  LIGHTNING: 'lightning',
  POISON: 'poison',
  HOLY: 'holy',
  DARK: 'dark',
  ARCANE: 'arcane'
};

// ============================================
// Stats Parsing
// ============================================

/**
 * Parse item stats from JSON
 * @param {Object|string|null} statsJson - Stats JSON object or string
 * @returns {Object} Parsed stats object with validation info
 */
function parseStats(statsJson) {
  const result = {
    success: true,
    stats: {},
    warnings: [],
    errors: []
  };

  if (statsJson === null || statsJson === undefined) {
    return result;
  }

  // Parse JSON string if needed
  let stats = statsJson;
  if (typeof statsJson === 'string') {
    try {
      stats = JSON.parse(statsJson);
    } catch (e) {
      result.success = false;
      result.errors.push('Invalid JSON format for stats');
      return result;
    }
  }

  if (typeof stats !== 'object' || Array.isArray(stats)) {
    result.success = false;
    result.errors.push('Stats must be a valid object');
    return result;
  }

  // Validate and normalize each stat
  const validStatNames = Object.values(STAT_TYPES);

  for (const [statName, value] of Object.entries(stats)) {
    const normalizedName = statName.toLowerCase().trim();

    // Check if stat name is valid
    if (!validStatNames.includes(normalizedName)) {
      result.warnings.push(`Unknown stat type: ${statName}`);
    }

    // Validate stat value
    if (typeof value !== 'number') {
      result.errors.push(`Stat "${statName}" must be a number, got ${typeof value}`);
      result.success = false;
      continue;
    }

    if (!Number.isFinite(value)) {
      result.errors.push(`Stat "${statName}" must be a finite number`);
      result.success = false;
      continue;
    }

    result.stats[normalizedName] = value;
  }

  return result;
}

/**
 * Get a specific stat value from parsed stats
 * @param {Object} stats - Parsed stats object
 * @param {string} statName - Name of the stat to get
 * @param {number} defaultValue - Default value if stat not found
 * @returns {number} Stat value
 */
function getStat(stats, statName, defaultValue = 0) {
  if (!stats || typeof stats !== 'object') {
    return defaultValue;
  }

  const normalizedName = statName.toLowerCase().trim();
  const value = stats[normalizedName];

  if (value === undefined || value === null) {
    return defaultValue;
  }

  return typeof value === 'number' ? value : defaultValue;
}

/**
 * Calculate total stat bonuses from multiple items
 * @param {Array<Object>} statObjects - Array of stats objects
 * @returns {Object} Combined stats
 */
function combineStats(...statObjects) {
  const combined = {};

  for (const stats of statObjects) {
    if (!stats || typeof stats !== 'object') continue;

    for (const [stat, value] of Object.entries(stats)) {
      if (typeof value !== 'number') continue;
      combined[stat] = (combined[stat] || 0) + value;
    }
  }

  return combined;
}

// ============================================
// Effects Parsing
// ============================================

/**
 * Parse a single effect object
 * @param {Object} effect - Effect object to parse
 * @param {string} trigger - Trigger context (onEquip, onUse, etc.)
 * @returns {Object} Parsed effect with validation info
 */
function parseEffect(effect, trigger) {
  const result = {
    success: true,
    effect: null,
    warnings: [],
    errors: []
  };

  if (!effect || typeof effect !== 'object') {
    result.success = false;
    result.errors.push('Effect must be an object');
    return result;
  }

  // Validate effect type
  const effectType = effect.type?.toLowerCase?.();
  const validEffectTypes = Object.values(EFFECT_TYPES);

  if (!effectType) {
    result.success = false;
    result.errors.push('Effect must have a type');
    return result;
  }

  if (!validEffectTypes.includes(effectType)) {
    result.warnings.push(`Unknown effect type: ${effect.type}`);
  }

  // Build parsed effect
  const parsedEffect = {
    type: effectType,
    trigger: trigger
  };

  // Parse common effect properties
  if (effect.value !== undefined) {
    if (typeof effect.value !== 'number') {
      result.errors.push('Effect value must be a number');
      result.success = false;
    } else {
      parsedEffect.value = effect.value;
    }
  }

  if (effect.stat !== undefined) {
    const normalizedStat = effect.stat.toLowerCase?.();
    if (!Object.values(STAT_TYPES).includes(normalizedStat)) {
      result.warnings.push(`Unknown stat for effect: ${effect.stat}`);
    }
    parsedEffect.stat = normalizedStat;
  }

  if (effect.duration !== undefined) {
    if (effect.duration !== null && typeof effect.duration !== 'number') {
      result.errors.push('Effect duration must be a number or null');
      result.success = false;
    } else {
      parsedEffect.duration = effect.duration; // in seconds, null = permanent
    }
  }

  if (effect.cooldown !== undefined) {
    if (typeof effect.cooldown !== 'number' || effect.cooldown < 0) {
      result.errors.push('Effect cooldown must be a non-negative number');
      result.success = false;
    } else {
      parsedEffect.cooldown = effect.cooldown; // in seconds
    }
  }

  if (effect.interval !== undefined) {
    if (typeof effect.interval !== 'number' || effect.interval <= 0) {
      result.errors.push('Effect interval must be a positive number');
      result.success = false;
    } else {
      parsedEffect.interval = effect.interval; // for periodic effects like regen
    }
  }

  if (effect.chance !== undefined) {
    if (typeof effect.chance !== 'number' || effect.chance < 0 || effect.chance > 100) {
      result.errors.push('Effect chance must be a number between 0 and 100');
      result.success = false;
    } else {
      parsedEffect.chance = effect.chance; // percentage chance to trigger
    }
  }

  if (effect.damageType !== undefined) {
    const normalizedDamageType = effect.damageType.toLowerCase?.();
    if (!Object.values(DAMAGE_TYPES).includes(normalizedDamageType)) {
      result.warnings.push(`Unknown damage type: ${effect.damageType}`);
    }
    parsedEffect.damageType = normalizedDamageType;
  }

  if (effect.stacks !== undefined) {
    if (typeof effect.stacks !== 'number' || effect.stacks <= 0) {
      result.errors.push('Effect stacks must be a positive number');
      result.success = false;
    } else {
      parsedEffect.stacks = effect.stacks;
    }
  }

  if (effect.target !== undefined) {
    parsedEffect.target = effect.target; // self, enemy, ally, area
  }

  if (effect.description !== undefined) {
    parsedEffect.description = String(effect.description);
  }

  if (result.success) {
    result.effect = parsedEffect;
  }

  return result;
}

/**
 * Parse all effects from effects JSON
 * @param {Object|string|null} effectsJson - Effects JSON object or string
 * @returns {Object} Parsed effects by trigger with validation info
 */
function parseEffects(effectsJson) {
  const result = {
    success: true,
    effects: {
      onEquip: [],
      onUnequip: [],
      onUse: [],
      onHit: [],
      onAttacked: [],
      passive: []
    },
    warnings: [],
    errors: []
  };

  if (effectsJson === null || effectsJson === undefined) {
    return result;
  }

  // Parse JSON string if needed
  let effects = effectsJson;
  if (typeof effectsJson === 'string') {
    try {
      effects = JSON.parse(effectsJson);
    } catch (e) {
      result.success = false;
      result.errors.push('Invalid JSON format for effects');
      return result;
    }
  }

  if (typeof effects !== 'object' || Array.isArray(effects)) {
    result.success = false;
    result.errors.push('Effects must be a valid object');
    return result;
  }

  // Parse each trigger type
  for (const [trigger, effectList] of Object.entries(effects)) {
    const normalizedTrigger = trigger;

    // Validate trigger type
    if (!Object.values(EFFECT_TRIGGERS).includes(normalizedTrigger)) {
      result.warnings.push(`Unknown effect trigger: ${trigger}`);
      continue;
    }

    if (!Array.isArray(effectList)) {
      result.errors.push(`Effects for "${trigger}" must be an array`);
      result.success = false;
      continue;
    }

    // Parse each effect in the trigger list
    for (let i = 0; i < effectList.length; i++) {
      const effectResult = parseEffect(effectList[i], normalizedTrigger);

      result.warnings.push(...effectResult.warnings.map(w => `${trigger}[${i}]: ${w}`));

      if (!effectResult.success) {
        result.errors.push(...effectResult.errors.map(e => `${trigger}[${i}]: ${e}`));
        result.success = false;
      } else if (effectResult.effect) {
        result.effects[normalizedTrigger].push(effectResult.effect);
      }
    }
  }

  return result;
}

/**
 * Get effects for a specific trigger
 * @param {Object} effects - Parsed effects object
 * @param {string} trigger - Trigger type (onEquip, onUse, etc.)
 * @returns {Array} Array of effects for that trigger
 */
function getEffectsByTrigger(effects, trigger) {
  if (!effects || typeof effects !== 'object') {
    return [];
  }

  return effects[trigger] || [];
}

/**
 * Check if item has any effects of a specific type
 * @param {Object} effects - Parsed effects object
 * @param {string} effectType - Effect type to check for
 * @returns {boolean} True if item has the effect type
 */
function hasEffectType(effects, effectType) {
  if (!effects || typeof effects !== 'object') {
    return false;
  }

  const normalizedType = effectType.toLowerCase();

  for (const triggerEffects of Object.values(effects)) {
    if (Array.isArray(triggerEffects)) {
      if (triggerEffects.some(e => e.type === normalizedType)) {
        return true;
      }
    }
  }

  return false;
}

// ============================================
// Requirements Parsing
// ============================================

/**
 * Parse item requirements from JSON
 * @param {Object|string|null} requirementsJson - Requirements JSON object or string
 * @returns {Object} Parsed requirements with validation info
 */
function parseRequirements(requirementsJson) {
  const result = {
    success: true,
    requirements: {
      level: null,
      classes: [],
      races: [],
      skills: [],
      stats: {},
      quests: []
    },
    warnings: [],
    errors: []
  };

  if (requirementsJson === null || requirementsJson === undefined) {
    return result;
  }

  // Parse JSON string if needed
  let requirements = requirementsJson;
  if (typeof requirementsJson === 'string') {
    try {
      requirements = JSON.parse(requirementsJson);
    } catch (e) {
      result.success = false;
      result.errors.push('Invalid JSON format for requirements');
      return result;
    }
  }

  if (typeof requirements !== 'object' || Array.isArray(requirements)) {
    result.success = false;
    result.errors.push('Requirements must be a valid object');
    return result;
  }

  // Parse level requirement
  if (requirements.level !== undefined) {
    if (typeof requirements.level !== 'number' || requirements.level < 1) {
      result.errors.push('Level requirement must be a positive number');
      result.success = false;
    } else {
      result.requirements.level = Math.floor(requirements.level);
    }
  }

  // Parse class requirements
  if (requirements.class !== undefined) {
    const classes = Array.isArray(requirements.class)
      ? requirements.class
      : [requirements.class];

    for (const cls of classes) {
      if (typeof cls !== 'string') {
        result.errors.push('Class requirement must be a string');
        result.success = false;
      } else {
        result.requirements.classes.push(cls.toLowerCase().trim());
      }
    }
  }

  // Parse race requirements
  if (requirements.race !== undefined) {
    const races = Array.isArray(requirements.race)
      ? requirements.race
      : [requirements.race];

    for (const race of races) {
      if (typeof race !== 'string') {
        result.errors.push('Race requirement must be a string');
        result.success = false;
      } else {
        result.requirements.races.push(race.toLowerCase().trim());
      }
    }
  }

  // Parse skill requirements
  if (requirements.skills !== undefined) {
    if (!Array.isArray(requirements.skills)) {
      result.errors.push('Skills requirement must be an array');
      result.success = false;
    } else {
      for (const skill of requirements.skills) {
        if (!skill || typeof skill !== 'object') {
          result.errors.push('Skill requirement must be an object');
          result.success = false;
          continue;
        }

        if (!skill.name || typeof skill.name !== 'string') {
          result.errors.push('Skill requirement must have a name');
          result.success = false;
          continue;
        }

        const skillLevel = skill.level !== undefined ? skill.level : 1;
        if (typeof skillLevel !== 'number' || skillLevel < 1) {
          result.errors.push(`Invalid skill level for ${skill.name}`);
          result.success = false;
          continue;
        }

        result.requirements.skills.push({
          name: skill.name.toLowerCase().trim(),
          level: Math.floor(skillLevel)
        });
      }
    }
  }

  // Parse stat requirements
  if (requirements.stats !== undefined) {
    if (typeof requirements.stats !== 'object' || Array.isArray(requirements.stats)) {
      result.errors.push('Stats requirement must be an object');
      result.success = false;
    } else {
      const validStatNames = Object.values(STAT_TYPES);

      for (const [statName, value] of Object.entries(requirements.stats)) {
        const normalizedName = statName.toLowerCase().trim();

        if (!validStatNames.includes(normalizedName)) {
          result.warnings.push(`Unknown stat requirement: ${statName}`);
        }

        if (typeof value !== 'number' || value < 0) {
          result.errors.push(`Stat requirement "${statName}" must be a non-negative number`);
          result.success = false;
          continue;
        }

        result.requirements.stats[normalizedName] = Math.floor(value);
      }
    }
  }

  // Parse quest requirements
  if (requirements.quest !== undefined) {
    const quests = Array.isArray(requirements.quest)
      ? requirements.quest
      : [requirements.quest];

    for (const quest of quests) {
      if (typeof quest !== 'number' || quest < 1) {
        result.errors.push('Quest requirement must be a positive number (quest ID)');
        result.success = false;
      } else {
        result.requirements.quests.push(Math.floor(quest));
      }
    }
  }

  return result;
}

/**
 * Check if a character meets item requirements
 * @param {Object} requirements - Parsed requirements object
 * @param {Object} character - Character data
 * @param {Object} options - Check options
 * @param {Array} options.completedQuests - Array of completed quest IDs
 * @param {Object} options.skills - Character skills { skillName: level }
 * @returns {Object} Result with canEquip boolean and unmet requirements list
 */
function checkRequirements(requirements, character, options = {}) {
  const result = {
    canEquip: true,
    unmetRequirements: []
  };

  if (!requirements || typeof requirements !== 'object') {
    return result;
  }

  if (!character || typeof character !== 'object') {
    result.canEquip = false;
    result.unmetRequirements.push('Invalid character data');
    return result;
  }

  const { completedQuests = [], skills = {} } = options;

  // Check level requirement
  if (requirements.level !== null && requirements.level !== undefined) {
    const charLevel = character.level || 1;
    if (charLevel < requirements.level) {
      result.canEquip = false;
      result.unmetRequirements.push(`Requires level ${requirements.level} (you are level ${charLevel})`);
    }
  }

  // Check class requirement
  if (requirements.classes && requirements.classes.length > 0) {
    const charClass = (character.class || '').toLowerCase().trim();
    if (!requirements.classes.includes(charClass)) {
      result.canEquip = false;
      const classNames = requirements.classes.join(', ');
      result.unmetRequirements.push(`Requires class: ${classNames}`);
    }
  }

  // Check race requirement
  if (requirements.races && requirements.races.length > 0) {
    const charRace = (character.race || '').toLowerCase().trim();
    if (!requirements.races.includes(charRace)) {
      result.canEquip = false;
      const raceNames = requirements.races.join(', ');
      result.unmetRequirements.push(`Requires race: ${raceNames}`);
    }
  }

  // Check skill requirements
  if (requirements.skills && requirements.skills.length > 0) {
    for (const reqSkill of requirements.skills) {
      const charSkillLevel = skills[reqSkill.name] || 0;
      if (charSkillLevel < reqSkill.level) {
        result.canEquip = false;
        result.unmetRequirements.push(
          `Requires ${reqSkill.name} skill level ${reqSkill.level} (you have ${charSkillLevel})`
        );
      }
    }
  }

  // Check stat requirements
  if (requirements.stats && Object.keys(requirements.stats).length > 0) {
    for (const [statName, requiredValue] of Object.entries(requirements.stats)) {
      const charStat = character[statName] || character.stats?.[statName] || 0;
      if (charStat < requiredValue) {
        result.canEquip = false;
        result.unmetRequirements.push(
          `Requires ${statName} ${requiredValue} (you have ${charStat})`
        );
      }
    }
  }

  // Check quest requirements
  if (requirements.quests && requirements.quests.length > 0) {
    for (const questId of requirements.quests) {
      if (!completedQuests.includes(questId)) {
        result.canEquip = false;
        result.unmetRequirements.push(`Requires completion of quest #${questId}`);
      }
    }
  }

  return result;
}

/**
 * Check if item has any requirements
 * @param {Object} requirements - Parsed requirements object
 * @returns {boolean} True if item has any requirements
 */
function hasRequirements(requirements) {
  if (!requirements || typeof requirements !== 'object') {
    return false;
  }

  if (requirements.level !== null && requirements.level !== undefined) {
    return true;
  }

  if (requirements.classes && requirements.classes.length > 0) {
    return true;
  }

  if (requirements.races && requirements.races.length > 0) {
    return true;
  }

  if (requirements.skills && requirements.skills.length > 0) {
    return true;
  }

  if (requirements.stats && Object.keys(requirements.stats).length > 0) {
    return true;
  }

  if (requirements.quests && requirements.quests.length > 0) {
    return true;
  }

  return false;
}

// ============================================
// Full Item Properties Parsing
// ============================================

/**
 * Parse all item properties (stats, effects, requirements)
 * @param {Object} item - Item object with stats_json, effects_json, requirements_json
 * @returns {Object} Parsed properties with validation info
 */
function parseItemProperties(item) {
  const result = {
    success: true,
    stats: {},
    effects: {
      onEquip: [],
      onUnequip: [],
      onUse: [],
      onHit: [],
      onAttacked: [],
      passive: []
    },
    requirements: {
      level: null,
      classes: [],
      races: [],
      skills: [],
      stats: {},
      quests: []
    },
    warnings: [],
    errors: []
  };

  if (!item || typeof item !== 'object') {
    result.success = false;
    result.errors.push('Item must be an object');
    return result;
  }

  // Parse stats
  const statsResult = parseStats(item.stats_json || item.stats);
  if (!statsResult.success) {
    result.success = false;
  }
  result.stats = statsResult.stats;
  result.warnings.push(...statsResult.warnings.map(w => `Stats: ${w}`));
  result.errors.push(...statsResult.errors.map(e => `Stats: ${e}`));

  // Parse effects
  const effectsResult = parseEffects(item.effects_json || item.effects);
  if (!effectsResult.success) {
    result.success = false;
  }
  result.effects = effectsResult.effects;
  result.warnings.push(...effectsResult.warnings.map(w => `Effects: ${w}`));
  result.errors.push(...effectsResult.errors.map(e => `Effects: ${e}`));

  // Parse requirements
  const requirementsResult = parseRequirements(item.requirements_json || item.requirements);
  if (!requirementsResult.success) {
    result.success = false;
  }
  result.requirements = requirementsResult.requirements;
  result.warnings.push(...requirementsResult.warnings.map(w => `Requirements: ${w}`));
  result.errors.push(...requirementsResult.errors.map(e => `Requirements: ${e}`));

  return result;
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format stats for display
 * @param {Object} stats - Parsed stats object
 * @returns {Array<string>} Array of formatted stat lines
 */
function formatStats(stats) {
  if (!stats || typeof stats !== 'object' || Object.keys(stats).length === 0) {
    return [];
  }

  const lines = [];
  for (const [stat, value] of Object.entries(stats)) {
    const sign = value >= 0 ? '+' : '';
    const displayName = stat.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    lines.push(`${displayName}: ${sign}${value}`);
  }
  return lines;
}

/**
 * Format effects for display
 * @param {Object} effects - Parsed effects object
 * @returns {Array<string>} Array of formatted effect lines
 */
function formatEffects(effects) {
  if (!effects || typeof effects !== 'object') {
    return [];
  }

  const lines = [];
  const triggerLabels = {
    onEquip: 'When Equipped',
    onUnequip: 'When Removed',
    onUse: 'On Use',
    onHit: 'On Hit',
    onAttacked: 'When Attacked',
    passive: 'Passive'
  };

  for (const [trigger, effectList] of Object.entries(effects)) {
    if (!Array.isArray(effectList) || effectList.length === 0) continue;

    const label = triggerLabels[trigger] || trigger;

    for (const effect of effectList) {
      let desc = effect.description || formatEffectDescription(effect);
      if (effect.chance !== undefined && effect.chance < 100) {
        desc = `${effect.chance}% chance: ${desc}`;
      }
      lines.push(`[${label}] ${desc}`);
    }
  }

  return lines;
}

/**
 * Format a single effect into a description
 * @param {Object} effect - Effect object
 * @returns {string} Effect description
 */
function formatEffectDescription(effect) {
  const type = effect.type;
  const value = effect.value;
  const stat = effect.stat;
  const duration = effect.duration;

  switch (type) {
    case 'buff':
      return `+${value} ${stat}${duration ? ` for ${duration}s` : ''}`;
    case 'debuff':
      return `-${value} ${stat}${duration ? ` for ${duration}s` : ''}`;
    case 'heal':
      return `Restore ${value} health`;
    case 'damage':
      return `Deal ${value} ${effect.damageType || ''} damage`.trim();
    case 'mana_restore':
      return `Restore ${value} mana`;
    case 'regen':
      return `Regenerate ${value} ${stat} every ${effect.interval || 5}s`;
    case 'poison':
      return `${value} poison damage over ${duration || 10}s`;
    case 'stun':
      return `Stun for ${duration || 2}s`;
    case 'shield':
      return `Absorb ${value} damage${duration ? ` for ${duration}s` : ''}`;
    default:
      return `${type}${value !== undefined ? `: ${value}` : ''}`;
  }
}

/**
 * Format requirements for display
 * @param {Object} requirements - Parsed requirements object
 * @returns {Array<string>} Array of formatted requirement lines
 */
function formatRequirements(requirements) {
  if (!requirements || typeof requirements !== 'object') {
    return [];
  }

  const lines = [];

  if (requirements.level) {
    lines.push(`Level ${requirements.level} required`);
  }

  if (requirements.classes && requirements.classes.length > 0) {
    const classes = requirements.classes.map(c => c.charAt(0).toUpperCase() + c.slice(1));
    lines.push(`Class: ${classes.join(', ')}`);
  }

  if (requirements.races && requirements.races.length > 0) {
    const races = requirements.races.map(r => r.charAt(0).toUpperCase() + r.slice(1));
    lines.push(`Race: ${races.join(', ')}`);
  }

  if (requirements.skills && requirements.skills.length > 0) {
    for (const skill of requirements.skills) {
      const skillName = skill.name.charAt(0).toUpperCase() + skill.name.slice(1);
      lines.push(`${skillName} skill level ${skill.level}`);
    }
  }

  if (requirements.stats && Object.keys(requirements.stats).length > 0) {
    for (const [stat, value] of Object.entries(requirements.stats)) {
      const statName = stat.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      lines.push(`${statName}: ${value} minimum`);
    }
  }

  if (requirements.quests && requirements.quests.length > 0) {
    lines.push(`Requires quest completion`);
  }

  return lines;
}

module.exports = {
  // Constants
  STAT_TYPES,
  EFFECT_TYPES,
  EFFECT_TRIGGERS,
  DAMAGE_TYPES,

  // Stats functions
  parseStats,
  getStat,
  combineStats,

  // Effects functions
  parseEffect,
  parseEffects,
  getEffectsByTrigger,
  hasEffectType,

  // Requirements functions
  parseRequirements,
  checkRequirements,
  hasRequirements,

  // Full item parsing
  parseItemProperties,

  // Formatting functions
  formatStats,
  formatEffects,
  formatEffectDescription,
  formatRequirements
};
