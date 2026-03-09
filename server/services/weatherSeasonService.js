/**
 * Weather Season Service
 * Defines game seasons and seasonal weather biases.
 * Each season shifts the probability of certain weather types,
 * making winter snowier, summer hotter, spring rainier, etc.
 */

const {
  WEATHER_TYPES,
  WEATHER_TRANSITIONS,
  GLOBAL_REGION
} = require('./weatherService');

// ==========================================
// Season definitions
// ==========================================

const SEASONS = {
  SPRING: 'spring',
  SUMMER: 'summer',
  AUTUMN: 'autumn',
  WINTER: 'winter'
};

// Season order for advancement
const SEASON_ORDER = [SEASONS.SPRING, SEASONS.SUMMER, SEASONS.AUTUMN, SEASONS.WINTER];

// Season metadata
const SEASON_INFO = {
  [SEASONS.SPRING]: {
    name: 'Spring',
    description: 'Mild rains and warming winds as the world awakens.',
    icon: '🌱',
    durationDays: 30
  },
  [SEASONS.SUMMER]: {
    name: 'Summer',
    description: 'Clear skies and scorching heat dominate the land.',
    icon: '☀️',
    durationDays: 30
  },
  [SEASONS.AUTUMN]: {
    name: 'Autumn',
    description: 'Crisp winds and overcast skies as leaves begin to fall.',
    icon: '🍂',
    durationDays: 30
  },
  [SEASONS.WINTER]: {
    name: 'Winter',
    description: 'Snow and bitter cold grip the realm.',
    icon: '❄️',
    durationDays: 30
  }
};

/**
 * Seasonal weather transition overrides.
 * These REPLACE the base transitions from weatherService for each season.
 * Probabilities within each entry must sum to 1.0.
 */
const SEASONAL_TRANSITIONS = {
  [SEASONS.SPRING]: {
    [WEATHER_TYPES.CLEAR]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.25 },
      { next: WEATHER_TYPES.WINDY,       prob: 0.10 }
    ],
    [WEATHER_TYPES.CLOUDY]:     [
      { next: WEATHER_TYPES.RAIN,        prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.20 },
      { next: WEATHER_TYPES.FOG,         prob: 0.15 }
    ],
    [WEATHER_TYPES.RAIN]:       [
      { next: WEATHER_TYPES.RAIN,        prob: 0.45 },
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.20 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.25 },
      { next: WEATHER_TYPES.STORM,       prob: 0.10 }
    ],
    [WEATHER_TYPES.HEAVY_RAIN]: [
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.30 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.40 },
      { next: WEATHER_TYPES.STORM,       prob: 0.15 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.15 }
    ],
    [WEATHER_TYPES.STORM]:      [
      { next: WEATHER_TYPES.STORM,       prob: 0.25 },
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.45 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 }
    ],
    [WEATHER_TYPES.FOG]:        [
      { next: WEATHER_TYPES.FOG,         prob: 0.30 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.10 }
    ],
    [WEATHER_TYPES.SNOW]:       [
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.50 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.30 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.20 }
    ],
    [WEATHER_TYPES.BLIZZARD]:   [
      { next: WEATHER_TYPES.SNOW,        prob: 0.60 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 }
    ],
    [WEATHER_TYPES.HEATWAVE]:   [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.60 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 }
    ],
    [WEATHER_TYPES.WINDY]:      [
      { next: WEATHER_TYPES.WINDY,       prob: 0.30 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.30 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.25 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.15 }
    ]
  },

  [SEASONS.SUMMER]: {
    [WEATHER_TYPES.CLEAR]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.55 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 },
      { next: WEATHER_TYPES.HEATWAVE,    prob: 0.20 },
      { next: WEATHER_TYPES.WINDY,       prob: 0.05 }
    ],
    [WEATHER_TYPES.CLOUDY]:     [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.STORM,       prob: 0.20 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.15 }
    ],
    [WEATHER_TYPES.RAIN]:       [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.35 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.30 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.25 },
      { next: WEATHER_TYPES.STORM,       prob: 0.10 }
    ],
    [WEATHER_TYPES.HEAVY_RAIN]: [
      { next: WEATHER_TYPES.RAIN,        prob: 0.45 },
      { next: WEATHER_TYPES.STORM,       prob: 0.25 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.10 }
    ],
    [WEATHER_TYPES.STORM]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
      { next: WEATHER_TYPES.STORM,       prob: 0.30 }
    ],
    [WEATHER_TYPES.FOG]:        [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.50 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.FOG,         prob: 0.20 }
    ],
    [WEATHER_TYPES.SNOW]:       [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.80 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 }
    ],
    [WEATHER_TYPES.BLIZZARD]:   [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.70 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 }
    ],
    [WEATHER_TYPES.HEATWAVE]:   [
      { next: WEATHER_TYPES.HEATWAVE,    prob: 0.50 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.40 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.10 }
    ],
    [WEATHER_TYPES.WINDY]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.50 },
      { next: WEATHER_TYPES.WINDY,       prob: 0.25 },
      { next: WEATHER_TYPES.HEATWAVE,    prob: 0.15 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.10 }
    ]
  },

  [SEASONS.AUTUMN]: {
    [WEATHER_TYPES.CLEAR]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.30 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
      { next: WEATHER_TYPES.WINDY,       prob: 0.20 },
      { next: WEATHER_TYPES.FOG,         prob: 0.15 }
    ],
    [WEATHER_TYPES.CLOUDY]:     [
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.25 },
      { next: WEATHER_TYPES.FOG,         prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.20 }
    ],
    [WEATHER_TYPES.RAIN]:       [
      { next: WEATHER_TYPES.RAIN,        prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.20 },
      { next: WEATHER_TYPES.STORM,       prob: 0.15 }
    ],
    [WEATHER_TYPES.HEAVY_RAIN]: [
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.30 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.35 },
      { next: WEATHER_TYPES.STORM,       prob: 0.20 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.15 }
    ],
    [WEATHER_TYPES.STORM]:      [
      { next: WEATHER_TYPES.STORM,       prob: 0.30 },
      { next: WEATHER_TYPES.HEAVY_RAIN,  prob: 0.40 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 }
    ],
    [WEATHER_TYPES.FOG]:        [
      { next: WEATHER_TYPES.FOG,         prob: 0.40 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.15 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.10 }
    ],
    [WEATHER_TYPES.SNOW]:       [
      { next: WEATHER_TYPES.SNOW,        prob: 0.30 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.30 }
    ],
    [WEATHER_TYPES.BLIZZARD]:   [
      { next: WEATHER_TYPES.SNOW,        prob: 0.60 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.40 }
    ],
    [WEATHER_TYPES.HEATWAVE]:   [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.70 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 }
    ],
    [WEATHER_TYPES.WINDY]:      [
      { next: WEATHER_TYPES.WINDY,       prob: 0.40 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.STORM,       prob: 0.15 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.15 }
    ]
  },

  [SEASONS.WINTER]: {
    [WEATHER_TYPES.CLEAR]:      [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.30 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.25 },
      { next: WEATHER_TYPES.FOG,         prob: 0.15 }
    ],
    [WEATHER_TYPES.CLOUDY]:     [
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.35 },
      { next: WEATHER_TYPES.FOG,         prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.15 }
    ],
    [WEATHER_TYPES.RAIN]:       [
      { next: WEATHER_TYPES.SNOW,        prob: 0.40 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.25 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.25 },
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.10 }
    ],
    [WEATHER_TYPES.HEAVY_RAIN]: [
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.30 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.40 },
      { next: WEATHER_TYPES.RAIN,        prob: 0.20 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.10 }
    ],
    [WEATHER_TYPES.STORM]:      [
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.45 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 }
    ],
    [WEATHER_TYPES.FOG]:        [
      { next: WEATHER_TYPES.FOG,         prob: 0.40 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.35 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.15 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.10 }
    ],
    [WEATHER_TYPES.SNOW]:       [
      { next: WEATHER_TYPES.SNOW,        prob: 0.50 },
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.25 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.05 }
    ],
    [WEATHER_TYPES.BLIZZARD]:   [
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.40 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.45 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.15 }
    ],
    [WEATHER_TYPES.HEATWAVE]:   [
      { next: WEATHER_TYPES.CLEAR,       prob: 0.50 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.SNOW,        prob: 0.20 }
    ],
    [WEATHER_TYPES.WINDY]:      [
      { next: WEATHER_TYPES.SNOW,        prob: 0.35 },
      { next: WEATHER_TYPES.CLOUDY,      prob: 0.30 },
      { next: WEATHER_TYPES.BLIZZARD,    prob: 0.20 },
      { next: WEATHER_TYPES.CLEAR,       prob: 0.15 }
    ]
  }
};

// ==========================================
// State
// ==========================================

/** Current season per region: regionId -> season string */
let regionSeasons = new Map();

/** Season start timestamps: regionId -> timestamp */
let seasonStartTimes = new Map();

/** Season event listeners */
let seasonEventListeners = new Map();

const SEASON_EVENTS = {
  SEASON_CHANGED: 'season_changed'
};

// ==========================================
// Internal helpers
// ==========================================

function emitSeasonEvent(event, data) {
  const listeners = seasonEventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (e) { /* ignore */ }
    }
  }
}

// ==========================================
// Season management
// ==========================================

/**
 * Get the current season for a region.
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {string} Season key from SEASONS
 */
function getCurrentSeason(regionId = GLOBAL_REGION) {
  return regionSeasons.get(regionId) || SEASONS.SPRING;
}

/**
 * Set the season for a region.
 * @param {string} season - SEASONS constant
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {{ success: boolean, error?: string, previous?: string, current: string }}
 */
function setSeason(season, regionId = GLOBAL_REGION) {
  if (!season || !Object.values(SEASONS).includes(season)) {
    return { success: false, error: `Invalid season: ${season}` };
  }

  const previous = regionSeasons.get(regionId) || null;
  regionSeasons.set(regionId, season);
  seasonStartTimes.set(regionId, Date.now());

  if (previous !== season) {
    emitSeasonEvent(SEASON_EVENTS.SEASON_CHANGED, {
      regionId,
      previousSeason: previous,
      currentSeason: season,
      info: SEASON_INFO[season]
    });
  }

  return { success: true, previous, current: season };
}

/**
 * Advance to the next season in cycle order.
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {{ success: boolean, previous: string, current: string, changed: boolean }}
 */
function advanceSeason(regionId = GLOBAL_REGION) {
  const current = getCurrentSeason(regionId);
  const idx = SEASON_ORDER.indexOf(current);
  const nextIdx = (idx + 1) % SEASON_ORDER.length;
  const next = SEASON_ORDER[nextIdx];

  setSeason(next, regionId);
  return { success: true, previous: current, current: next, changed: next !== current };
}

/**
 * Get season info object.
 * @param {string} season
 * @returns {Object}
 */
function getSeasonInfo(season) {
  return SEASON_INFO[season] || SEASON_INFO[SEASONS.SPRING];
}

/**
 * Get all seasons in cycle order.
 * @returns {string[]}
 */
function getAllSeasons() {
  return [...SEASON_ORDER];
}

// ==========================================
// Seasonal weather transitions
// ==========================================

/**
 * Get the weather transition table for a given season.
 * Falls back to base WEATHER_TRANSITIONS if no seasonal override exists.
 * @param {string} season
 * @returns {Object} transition map { weatherType: [{next, prob}] }
 */
function getSeasonalTransitionTable(season) {
  return SEASONAL_TRANSITIONS[season] || WEATHER_TRANSITIONS;
}

/**
 * Get seasonal transitions for a specific weather type.
 * @param {string} weatherType
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {Array<{next: string, prob: number}>}
 */
function getSeasonalTransitions(weatherType, regionId = GLOBAL_REGION) {
  const season = getCurrentSeason(regionId);
  const table = getSeasonalTransitionTable(season);
  return table[weatherType] || WEATHER_TRANSITIONS[weatherType] || [];
}

/**
 * Perform a weighted random pick from seasonal transitions.
 * @param {string} currentWeather
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {string} next weather type
 */
function pickNextWeatherForSeason(currentWeather, regionId = GLOBAL_REGION) {
  const transitions = getSeasonalTransitions(currentWeather, regionId);
  if (!transitions || transitions.length === 0) return currentWeather;

  const rand = Math.random();
  let cumulative = 0;

  for (const t of transitions) {
    cumulative += t.prob;
    if (rand <= cumulative) return t.next;
  }

  return transitions[transitions.length - 1].next;
}

/**
 * Get the most likely next weather for the current season.
 * @param {string} currentWeather
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {string}
 */
function getMostLikelySeasonalNext(currentWeather, regionId = GLOBAL_REGION) {
  const transitions = getSeasonalTransitions(currentWeather, regionId);
  if (!transitions || transitions.length === 0) return currentWeather;

  let best = transitions[0];
  for (const t of transitions) {
    if (t.prob > best.prob) best = t;
  }
  return best.next;
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format season description for players.
 * @param {string} [regionId=GLOBAL_REGION]
 * @returns {string}
 */
function formatCurrentSeason(regionId = GLOBAL_REGION) {
  const season = getCurrentSeason(regionId);
  const info = SEASON_INFO[season];
  return `Season: ${info.name} - ${info.description}`;
}

/**
 * Format season change announcement.
 * @param {string} previous
 * @param {string} current
 * @returns {string}
 */
function formatSeasonChange(previous, current) {
  const info = SEASON_INFO[current];
  if (!previous) {
    return `The current season is ${info.name}. ${info.description}`;
  }
  const prevInfo = SEASON_INFO[previous];
  return `The season has changed from ${prevInfo.name} to ${info.name}. ${info.description}`;
}

// ==========================================
// Event system
// ==========================================

function on(event, callback) {
  if (!seasonEventListeners.has(event)) seasonEventListeners.set(event, new Set());
  seasonEventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = seasonEventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ==========================================
// State reset (for testing)
// ==========================================

function reset() {
  regionSeasons.clear();
  seasonStartTimes.clear();
  seasonEventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  SEASONS,
  SEASON_ORDER,
  SEASON_INFO,
  SEASONAL_TRANSITIONS,
  SEASON_EVENTS,
  GLOBAL_REGION,
  // Season management
  getCurrentSeason,
  setSeason,
  advanceSeason,
  getSeasonInfo,
  getAllSeasons,
  // Weather integration
  getSeasonalTransitionTable,
  getSeasonalTransitions,
  pickNextWeatherForSeason,
  getMostLikelySeasonalNext,
  // Formatting
  formatCurrentSeason,
  formatSeasonChange,
  // Events
  on,
  off,
  // Testing
  reset
};
