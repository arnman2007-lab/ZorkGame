/**
 * Weather Combat Service
 * Applies weather effects to combat: accuracy, damage type modifiers, etc.
 * Rain reduces accuracy, fog reduces visibility/accuracy, blizzard hampers all attacks, etc.
 */

const weatherService = require('./weatherService');

// ============================================
// Weather accuracy modifiers per weather type
// Negative values reduce hit chance (% points)
// ============================================

const WEATHER_ACCURACY_MODIFIERS = {
  [weatherService.WEATHER_TYPES.CLEAR]:      { melee: 0,   ranged: 0,   spell: 0   },
  [weatherService.WEATHER_TYPES.CLOUDY]:     { melee: -2,  ranged: -3,  spell: -1  },
  [weatherService.WEATHER_TYPES.RAIN]:       { melee: -10, ranged: -15, spell: -5  },
  [weatherService.WEATHER_TYPES.HEAVY_RAIN]: { melee: -20, ranged: -30, spell: -10 },
  [weatherService.WEATHER_TYPES.STORM]:      { melee: -25, ranged: -40, spell: -15 },
  [weatherService.WEATHER_TYPES.FOG]:        { melee: -20, ranged: -35, spell: -10 },
  [weatherService.WEATHER_TYPES.SNOW]:       { melee: -12, ranged: -18, spell: -5  },
  [weatherService.WEATHER_TYPES.BLIZZARD]:   { melee: -30, ranged: -50, spell: -20 },
  [weatherService.WEATHER_TYPES.HEATWAVE]:   { melee: -5,  ranged: -8,  spell: -3  },
  [weatherService.WEATHER_TYPES.WINDY]:      { melee: -3,  ranged: -20, spell: -5  }
};

// Spell damage type modifiers per weather (multiplicative)
// Pulled from weatherService.WEATHER_EFFECTS for convenience
const WEATHER_SPELL_MODIFIERS = {
  [weatherService.WEATHER_TYPES.CLEAR]:      { fire: 1.0,  ice: 1.0,  lightning: 1.0  },
  [weatherService.WEATHER_TYPES.CLOUDY]:     { fire: 1.0,  ice: 1.0,  lightning: 1.0  },
  [weatherService.WEATHER_TYPES.RAIN]:       { fire: 0.7,  ice: 1.1,  lightning: 1.2  },
  [weatherService.WEATHER_TYPES.HEAVY_RAIN]: { fire: 0.5,  ice: 1.2,  lightning: 1.35 },
  [weatherService.WEATHER_TYPES.STORM]:      { fire: 0.3,  ice: 1.2,  lightning: 1.5  },
  [weatherService.WEATHER_TYPES.FOG]:        { fire: 1.0,  ice: 1.0,  lightning: 1.0  },
  [weatherService.WEATHER_TYPES.SNOW]:       { fire: 1.15, ice: 0.85, lightning: 1.0  },
  [weatherService.WEATHER_TYPES.BLIZZARD]:   { fire: 1.3,  ice: 0.6,  lightning: 1.0  },
  [weatherService.WEATHER_TYPES.HEATWAVE]:   { fire: 1.4,  ice: 1.3,  lightning: 1.0  },
  [weatherService.WEATHER_TYPES.WINDY]:      { fire: 1.1,  ice: 1.0,  lightning: 1.0  }
};

/**
 * Get combat modifiers for the current weather in a region.
 * @param {string} [regionId] - Region ID (defaults to global)
 * @returns {Object} modifiers: { hitChanceBonus, spellModifiers, weatherType, description }
 */
function getWeatherCombatModifiers(regionId) {
  const weather = weatherService.getCurrentWeather(regionId);
  const type = weather.type;

  const accuracy = WEATHER_ACCURACY_MODIFIERS[type] || WEATHER_ACCURACY_MODIFIERS[weatherService.WEATHER_TYPES.CLEAR];
  const spellMods = WEATHER_SPELL_MODIFIERS[type] || WEATHER_SPELL_MODIFIERS[weatherService.WEATHER_TYPES.CLEAR];

  return {
    weatherType: type,
    description: weather.effects.description,
    accuracy,       // { melee, ranged, spell } hit chance bonuses (negative = penalty)
    spellModifiers: spellMods  // { fire, ice, lightning } damage multipliers
  };
}

/**
 * Apply weather modifiers to attack options used by damageCalculationService.
 * Modifies hitChanceBonus and skillDamageMultiplier based on current weather.
 *
 * @param {Object} attackOptions - Existing attack options object
 * @param {string} [regionId] - Region ID for weather lookup
 * @returns {Object} New attack options with weather modifiers merged in
 */
function applyWeatherToCombatOptions(attackOptions, regionId) {
  const mods = getWeatherCombatModifiers(regionId);
  const options = { ...attackOptions };

  // Determine attack type: default to melee
  const attackType = options.attackType || 'melee';

  // Select accuracy penalty based on attack type
  let accuracyPenalty = 0;
  if (attackType === 'ranged') {
    accuracyPenalty = mods.accuracy.ranged;
  } else if (attackType === 'spell') {
    accuracyPenalty = mods.accuracy.spell;
  } else {
    accuracyPenalty = mods.accuracy.melee;
  }

  // Accumulate onto existing hitChanceBonus
  options.hitChanceBonus = (options.hitChanceBonus || 0) + accuracyPenalty;

  // Apply spell damage modifier if attack type is spell
  if (attackType === 'spell' && options.damageType) {
    const spellType = options.damageType; // e.g. 'fire', 'ice', 'lightning'
    const spellMod = mods.spellModifiers[spellType];
    if (spellMod !== undefined && spellMod !== 1.0) {
      const existing = options.skillDamageMultiplier || 1.0;
      options.skillDamageMultiplier = existing * spellMod;
    }
  }

  // Attach weather info for logging/display
  options.weatherEffect = {
    type: mods.weatherType,
    description: mods.description,
    accuracyPenalty
  };

  return options;
}

/**
 * Format a short message about weather's combat effect (for combat log).
 * Returns an empty string when weather has no effect.
 * @param {string} [regionId]
 * @param {string} [attackType] - 'melee', 'ranged', or 'spell'
 * @returns {string}
 */
function formatWeatherCombatEffect(regionId, attackType = 'melee') {
  const mods = getWeatherCombatModifiers(regionId);
  const type = mods.weatherType;

  if (type === weatherService.WEATHER_TYPES.CLEAR) return '';

  let accuracyPenalty = 0;
  if (attackType === 'ranged') {
    accuracyPenalty = mods.accuracy.ranged;
  } else if (attackType === 'spell') {
    accuracyPenalty = mods.accuracy.spell;
  } else {
    accuracyPenalty = mods.accuracy.melee;
  }

  if (accuracyPenalty === 0) return '';

  const penaltyAbs = Math.abs(accuracyPenalty);
  return `[${mods.description}: -${penaltyAbs}% accuracy]`;
}

module.exports = {
  WEATHER_ACCURACY_MODIFIERS,
  WEATHER_SPELL_MODIFIERS,
  getWeatherCombatModifiers,
  applyWeatherToCombatOptions,
  formatWeatherCombatEffect
};
