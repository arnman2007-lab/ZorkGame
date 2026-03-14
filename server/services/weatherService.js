/**
 * Weather Service
 * Manages weather conditions with gameplay effects.
 * Weather affects movement speed, visibility, magic power, and other mechanics.
 */

// Weather condition types
const WEATHER_TYPES = {
  CLEAR:        'clear',        // Clear skies, no effects
  CLOUDY:       'cloudy',       // Overcast, minor visibility reduction
  RAIN:         'rain',         // Rain, reduces movement, fire spells weaker
  HEAVY_RAIN:   'heavy_rain',   // Heavy rain, more movement penalty
  STORM:        'storm',        // Thunder/lightning, may interrupt actions
  FOG:          'fog',          // Dense fog, major visibility reduction
  SNOW:         'snow',         // Snowfall, cold damage, movement penalty
  BLIZZARD:     'blizzard',     // Severe snow, major penalties
  HEATWAVE:     'heatwave',     // Extreme heat, stamina drain
  WINDY:        'windy'         // Strong winds, ranged attacks affected
};

// Weather severity levels
const WEATHER_SEVERITY = {
  NONE:     0,
  MILD:     1,
  MODERATE: 2,
  SEVERE:   3,
  EXTREME:  4
};

// Weather transition probabilities (what weather can transition to what)
// Each entry: { nextWeather: string, probability: number (0-1) }
const WEATHER_TRANSITIONS = {
  [WEATHER_TYPES.CLEAR]:      [
    { next: WEATHER_TYPES.CLEAR,   prob: 0.5 },
    { next: WEATHER_TYPES.CLOUDY,  prob: 0.3 },
    { next: WEATHER_TYPES.WINDY,   prob: 0.15 },
    { next: WEATHER_TYPES.FOG,     prob: 0.05 }
  ],
  [WEATHER_TYPES.CLOUDY]:     [
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
    { next: WEATHER_TYPES.CLEAR,       prob: 0.25 },
    { next: WEATHER_TYPES.RAIN,        prob: 0.25 },
    { next: WEATHER_TYPES.FOG,         prob: 0.15 }
  ],
  [WEATHER_TYPES.RAIN]:       [
    { next: WEATHER_TYPES.RAIN,        prob: 0.4 },
    { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.25 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.25 },
    { next: WEATHER_TYPES.STORM,       prob: 0.10 }
  ],
  [WEATHER_TYPES.HEAVY_RAIN]: [
    { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.35 },
    { next: WEATHER_TYPES.RAIN,        prob: 0.35 },
    { next: WEATHER_TYPES.STORM,       prob: 0.20 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.10 }
  ],
  [WEATHER_TYPES.STORM]:      [
    { next: WEATHER_TYPES.STORM,       prob: 0.30 },
    { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.40 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 }
  ],
  [WEATHER_TYPES.FOG]:        [
    { next: WEATHER_TYPES.FOG,         prob: 0.35 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 },
    { next: WEATHER_TYPES.CLEAR,       prob: 0.25 }
  ],
  [WEATHER_TYPES.SNOW]:       [
    { next: WEATHER_TYPES.SNOW,        prob: 0.40 },
    { next: WEATHER_TYPES.BLIZZARD,    prob: 0.20 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
    { next: WEATHER_TYPES.CLEAR,       prob: 0.10 }
  ],
  [WEATHER_TYPES.BLIZZARD]:   [
    { next: WEATHER_TYPES.BLIZZARD,    prob: 0.30 },
    { next: WEATHER_TYPES.SNOW,        prob: 0.50 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 }
  ],
  [WEATHER_TYPES.HEATWAVE]:   [
    { next: WEATHER_TYPES.HEATWAVE,    prob: 0.45 },
    { next: WEATHER_TYPES.CLEAR,       prob: 0.40 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.15 }
  ],
  [WEATHER_TYPES.WINDY]:      [
    { next: WEATHER_TYPES.WINDY,       prob: 0.35 },
    { next: WEATHER_TYPES.CLEAR,       prob: 0.35 },
    { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 },
    { next: WEATHER_TYPES.STORM,       prob: 0.10 }
  ]
};

// Gameplay effects per weather type
const WEATHER_EFFECTS = {
  [WEATHER_TYPES.CLEAR]: {
    severity: WEATHER_SEVERITY.NONE,
    visibilityModifier: 1.0,
    movementModifier: 1.0,
    fireSpellModifier: 1.0,
    iceSpellModifier: 1.0,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 1.0,
    staminaDrainRate: 1.0,
    description: 'Clear skies'
  },
  [WEATHER_TYPES.CLOUDY]: {
    severity: WEATHER_SEVERITY.MILD,
    visibilityModifier: 0.9,
    movementModifier: 1.0,
    fireSpellModifier: 1.0,
    iceSpellModifier: 1.0,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 1.0,
    staminaDrainRate: 1.0,
    description: 'Overcast skies'
  },
  [WEATHER_TYPES.RAIN]: {
    severity: WEATHER_SEVERITY.MILD,
    visibilityModifier: 0.75,
    movementModifier: 0.9,
    fireSpellModifier: 0.7,
    iceSpellModifier: 1.1,
    lightningSpellModifier: 1.2,
    rangedAttackModifier: 0.85,
    staminaDrainRate: 1.1,
    description: 'Steady rainfall'
  },
  [WEATHER_TYPES.HEAVY_RAIN]: {
    severity: WEATHER_SEVERITY.MODERATE,
    visibilityModifier: 0.5,
    movementModifier: 0.75,
    fireSpellModifier: 0.5,
    iceSpellModifier: 1.2,
    lightningSpellModifier: 1.35,
    rangedAttackModifier: 0.65,
    staminaDrainRate: 1.2,
    description: 'Heavy downpour'
  },
  [WEATHER_TYPES.STORM]: {
    severity: WEATHER_SEVERITY.SEVERE,
    visibilityModifier: 0.35,
    movementModifier: 0.6,
    fireSpellModifier: 0.3,
    iceSpellModifier: 1.2,
    lightningSpellModifier: 1.5,
    rangedAttackModifier: 0.4,
    staminaDrainRate: 1.4,
    description: 'Violent thunderstorm'
  },
  [WEATHER_TYPES.FOG]: {
    severity: WEATHER_SEVERITY.MODERATE,
    visibilityModifier: 0.3,
    movementModifier: 0.85,
    fireSpellModifier: 1.0,
    iceSpellModifier: 1.0,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 0.6,
    staminaDrainRate: 1.0,
    description: 'Dense fog'
  },
  [WEATHER_TYPES.SNOW]: {
    severity: WEATHER_SEVERITY.MODERATE,
    visibilityModifier: 0.65,
    movementModifier: 0.8,
    fireSpellModifier: 1.15,
    iceSpellModifier: 0.85,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 0.75,
    staminaDrainRate: 1.2,
    coldDamageRate: 1.0,
    description: 'Snowfall'
  },
  [WEATHER_TYPES.BLIZZARD]: {
    severity: WEATHER_SEVERITY.EXTREME,
    visibilityModifier: 0.15,
    movementModifier: 0.5,
    fireSpellModifier: 1.3,
    iceSpellModifier: 0.6,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 0.3,
    staminaDrainRate: 1.6,
    coldDamageRate: 2.0,
    description: 'Raging blizzard'
  },
  [WEATHER_TYPES.HEATWAVE]: {
    severity: WEATHER_SEVERITY.SEVERE,
    visibilityModifier: 0.85,
    movementModifier: 0.85,
    fireSpellModifier: 1.4,
    iceSpellModifier: 1.3,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 0.9,
    staminaDrainRate: 1.5,
    description: 'Scorching heatwave'
  },
  [WEATHER_TYPES.WINDY]: {
    severity: WEATHER_SEVERITY.MILD,
    visibilityModifier: 0.85,
    movementModifier: 0.9,
    fireSpellModifier: 1.1,
    iceSpellModifier: 1.0,
    lightningSpellModifier: 1.0,
    rangedAttackModifier: 0.7,
    staminaDrainRate: 1.1,
    description: 'Strong winds'
  }
};

// Short atmospheric description lines for location display
const WEATHER_LOCATION_LINES = {
  [WEATHER_TYPES.CLEAR]:      'The sky is clear and the sun shines brightly.',
  [WEATHER_TYPES.CLOUDY]:     'Grey clouds hang overhead, dimming the light.',
  [WEATHER_TYPES.RAIN]:       'A steady rain falls from the darkened sky.',
  [WEATHER_TYPES.HEAVY_RAIN]: 'Heavy rain hammers down relentlessly, soaking everything.',
  [WEATHER_TYPES.STORM]:      'Thunder rumbles and lightning crackles across the stormy sky.',
  [WEATHER_TYPES.FOG]:        'A thick fog rolls in, obscuring your vision in all directions.',
  [WEATHER_TYPES.SNOW]:       'Snowflakes drift lazily down from a pale grey sky.',
  [WEATHER_TYPES.BLIZZARD]:   'A raging blizzard howls around you, making it nearly impossible to see.',
  [WEATHER_TYPES.HEATWAVE]:   'The air shimmers with oppressive heat, sapping your strength.',
  [WEATHER_TYPES.WINDY]:      'Strong winds buffet you from all sides, carrying leaves and dust.'
};

// Weather events
const WEATHER_EVENTS = {
  WEATHER_CHANGED: 'weather_changed',
  WEATHER_FORECAST: 'weather_forecast'
};

/**
 * Current weather per region: regionId -> WeatherState
 * @type {Map<string, Object>}
 */
let regionWeather = new Map();

/**
 * Weather history per region: regionId -> Array
 * @type {Map<string, Array>}
 */
let weatherHistory = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

const GLOBAL_REGION = '_global';

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const listener of listeners) {
      try { listener(data); } catch (e) { /* ignore */ }
    }
  }
}

/**
 * Get weather effects for a weather type
 * @param {string} weatherType
 * @returns {Object}
 */
function getEffectsForType(weatherType) {
  return WEATHER_EFFECTS[weatherType] || WEATHER_EFFECTS[WEATHER_TYPES.CLEAR];
}

// ==========================================
// Weather state management
// ==========================================

/**
 * Set weather for a region
 * @param {string} weatherType - WEATHER_TYPES constant
 * @param {string} [regionId] - Region ID (default: global)
 * @returns {{success: boolean, error?: string, previous?: string, current: string, effects: Object}}
 */
function setWeather(weatherType, regionId = GLOBAL_REGION) {
  if (!weatherType || !Object.values(WEATHER_TYPES).includes(weatherType)) {
    return { success: false, error: `Invalid weather type: ${weatherType}` };
  }

  const previous = regionWeather.get(regionId);
  const previousType = previous ? previous.type : null;

  const weatherState = {
    type: weatherType,
    effects: getEffectsForType(weatherType),
    setAt: Date.now(),
    regionId
  };

  regionWeather.set(regionId, weatherState);

  // Record history
  if (!weatherHistory.has(regionId)) weatherHistory.set(regionId, []);
  weatherHistory.get(regionId).push({
    type: weatherType,
    timestamp: weatherState.setAt,
    previousType
  });

  if (previousType !== weatherType) {
    emitEvent(WEATHER_EVENTS.WEATHER_CHANGED, {
      regionId,
      previousType,
      currentType: weatherType,
      effects: weatherState.effects
    });
  }

  return {
    success: true,
    previous: previousType,
    current: weatherType,
    effects: weatherState.effects
  };
}

/**
 * Get current weather for a region
 * @param {string} [regionId] - Region ID (default: global)
 * @returns {Object} WeatherState or default clear weather
 */
function getCurrentWeather(regionId = GLOBAL_REGION) {
  return regionWeather.get(regionId) || {
    type: WEATHER_TYPES.CLEAR,
    effects: getEffectsForType(WEATHER_TYPES.CLEAR),
    setAt: null,
    regionId
  };
}

/**
 * Get current weather type for a region
 * @param {string} [regionId]
 * @returns {string}
 */
function getCurrentWeatherType(regionId = GLOBAL_REGION) {
  const state = regionWeather.get(regionId);
  return state ? state.type : WEATHER_TYPES.CLEAR;
}

/**
 * Get weather effects for a region
 * @param {string} [regionId]
 * @returns {Object}
 */
function getWeatherEffects(regionId = GLOBAL_REGION) {
  const state = getCurrentWeather(regionId);
  return state.effects;
}

// ==========================================
// Weather progression
// ==========================================

/**
 * Advance weather to next state using transition probabilities
 * @param {string} [regionId]
 * @returns {{success: boolean, previous: string, current: string, changed: boolean}}
 */
function advanceWeather(regionId = GLOBAL_REGION) {
  const currentType = getCurrentWeatherType(regionId);
  const transitions = WEATHER_TRANSITIONS[currentType];

  if (!transitions || transitions.length === 0) {
    return { success: true, previous: currentType, current: currentType, changed: false };
  }

  // Weighted random selection from transitions
  const rand = Math.random();
  let cumulative = 0;
  let nextType = currentType;

  for (const transition of transitions) {
    cumulative += transition.prob;
    if (rand <= cumulative) {
      nextType = transition.next;
      break;
    }
  }

  const changed = nextType !== currentType;
  setWeather(nextType, regionId);

  return { success: true, previous: currentType, current: nextType, changed };
}

/**
 * Get the next likely weather based on transition probabilities
 * (highest probability transition)
 * @param {string} weatherType
 * @returns {string}
 */
function getMostLikelyNext(weatherType) {
  const transitions = WEATHER_TRANSITIONS[weatherType];
  if (!transitions || transitions.length === 0) return weatherType;

  let best = transitions[0];
  for (const t of transitions) {
    if (t.prob > best.prob) best = t;
  }
  return best.next;
}

// ==========================================
// Weather queries
// ==========================================

/**
 * Get all regions with active weather
 * @returns {string[]}
 */
function getRegionsWithWeather() {
  return Array.from(regionWeather.keys());
}

/**
 * Get weather history for a region
 * @param {string} [regionId]
 * @param {number} [limit=10]
 * @returns {Array}
 */
function getWeatherHistory(regionId = GLOBAL_REGION, limit = 10) {
  const history = weatherHistory.get(regionId) || [];
  return history.slice(-limit);
}

/**
 * Check if current weather is severe (level 3+)
 * @param {string} [regionId]
 * @returns {boolean}
 */
function isWeatherSevere(regionId = GLOBAL_REGION) {
  const effects = getWeatherEffects(regionId);
  return effects.severity >= WEATHER_SEVERITY.SEVERE;
}

/**
 * Check if current weather affects fire spells
 * @param {string} [regionId]
 * @returns {boolean}
 */
function isFireWeakened(regionId = GLOBAL_REGION) {
  return getWeatherEffects(regionId).fireSpellModifier < 1.0;
}

/**
 * Check if ranged attacks are penalized
 * @param {string} [regionId]
 * @returns {boolean}
 */
function isRangedPenalized(regionId = GLOBAL_REGION) {
  return getWeatherEffects(regionId).rangedAttackModifier < 0.9;
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format weather description for players
 * @param {string} [regionId]
 * @returns {string}
 */
function formatCurrentWeather(regionId = GLOBAL_REGION) {
  const state = getCurrentWeather(regionId);
  const effects = state.effects;
  const lines = [`Weather: ${effects.description}`];

  const penalties = [];
  const bonuses = [];

  if (effects.visibilityModifier < 0.8) {
    penalties.push(`Visibility reduced (${Math.round(effects.visibilityModifier * 100)}%)`);
  }
  if (effects.movementModifier < 0.9) {
    penalties.push(`Movement slowed (${Math.round(effects.movementModifier * 100)}%)`);
  }
  if (effects.fireSpellModifier < 1.0) {
    penalties.push(`Fire spells weakened (${Math.round(effects.fireSpellModifier * 100)}%)`);
  }
  if (effects.rangedAttackModifier < 0.9) {
    penalties.push(`Ranged attacks penalized (${Math.round(effects.rangedAttackModifier * 100)}%)`);
  }
  if (effects.staminaDrainRate > 1.1) {
    penalties.push(`Stamina drains faster (${Math.round(effects.staminaDrainRate * 100)}%)`);
  }
  if (effects.fireSpellModifier > 1.0) {
    bonuses.push(`Fire spells boosted (${Math.round(effects.fireSpellModifier * 100)}%)`);
  }
  if (effects.lightningSpellModifier > 1.0) {
    bonuses.push(`Lightning spells boosted (${Math.round(effects.lightningSpellModifier * 100)}%)`);
  }
  if (effects.iceSpellModifier > 1.0) {
    bonuses.push(`Ice spells boosted (${Math.round(effects.iceSpellModifier * 100)}%)`);
  }

  if (penalties.length > 0) {
    lines.push('Penalties:');
    penalties.forEach(p => lines.push(`  - ${p}`));
  }
  if (bonuses.length > 0) {
    lines.push('Bonuses:');
    bonuses.forEach(b => lines.push(`  + ${b}`));
  }

  return lines.join('\n');
}

/**
 * Get a short atmospheric weather line for location descriptions
 * @param {string} [regionId]
 * @returns {string} Single sentence describing current weather conditions
 */
function getWeatherLocationLine(regionId = GLOBAL_REGION) {
  const weatherType = getCurrentWeatherType(regionId);
  return WEATHER_LOCATION_LINES[weatherType] || 'The weather is unremarkable.';
}

/**
 * Format weather change announcement
 * @param {string} previousType
 * @param {string} currentType
 * @param {string} [regionId]
 * @returns {string}
 */
function formatWeatherChange(previousType, currentType, regionId = GLOBAL_REGION) {
  const effects = getEffectsForType(currentType);
  const lines = [];

  if (!previousType) {
    lines.push(`The weather is ${effects.description.toLowerCase()}.`);
  } else {
    lines.push(`The weather has changed to: ${effects.description}`);
  }

  const { severity } = effects;
  if (severity >= WEATHER_SEVERITY.SEVERE) {
    lines.push('Warning: Severe weather conditions!');
  }

  return lines.join('\n');
}

// ==========================================
// Event system
// ==========================================

function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ==========================================
// State reset (for testing)
// ==========================================

function reset() {
  regionWeather.clear();
  weatherHistory.clear();
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  WEATHER_TYPES,
  WEATHER_SEVERITY,
  WEATHER_TRANSITIONS,
  WEATHER_EFFECTS,
  WEATHER_EVENTS,
  GLOBAL_REGION,
  // Internal
  getEffectsForType,
  // State management
  setWeather,
  getCurrentWeather,
  getCurrentWeatherType,
  getWeatherEffects,
  // Progression
  advanceWeather,
  getMostLikelyNext,
  // Queries
  getRegionsWithWeather,
  getWeatherHistory,
  isWeatherSevere,
  isFireWeakened,
  isRangedPenalized,
  // Formatting
  formatCurrentWeather,
  formatWeatherChange,
  getWeatherLocationLine,
  WEATHER_LOCATION_LINES,
  // Events
  on,
  off,
  // Testing
  reset
};
