/**
 * Time of Day Service
 * Manages the in-game day/night cycle with configurable time progression.
 * Time affects NPC schedules, monster spawns, visibility, and shop hours.
 */

// Time of day periods (each covers a portion of the 24-hour cycle)
const TIME_PERIODS = {
  MIDNIGHT:    'midnight',    // 0:00 - 3:59  (dark, dangerous)
  DAWN:        'dawn',        // 4:00 - 5:59  (transitioning, mist)
  MORNING:     'morning',     // 6:00 - 11:59 (bright, safe)
  AFTERNOON:   'afternoon',   // 12:00 - 17:59 (peak activity)
  EVENING:     'evening',     // 18:00 - 21:59 (winding down)
  NIGHT:       'night'        // 22:00 - 23:59 (dark, dangerous)
};

// Hour ranges for each period
const PERIOD_RANGES = {
  [TIME_PERIODS.MIDNIGHT]:  { start: 0,  end: 3  },
  [TIME_PERIODS.DAWN]:      { start: 4,  end: 5  },
  [TIME_PERIODS.MORNING]:   { start: 6,  end: 11 },
  [TIME_PERIODS.AFTERNOON]: { start: 12, end: 17 },
  [TIME_PERIODS.EVENING]:   { start: 18, end: 21 },
  [TIME_PERIODS.NIGHT]:     { start: 22, end: 23 }
};

// Gameplay modifiers for each time period
const PERIOD_EFFECTS = {
  [TIME_PERIODS.MIDNIGHT]: {
    visibilityModifier: 0.2,
    monsterSpawnRate: 1.8,
    npcActivity: 0.1,    // Most NPCs asleep
    shopOpen: false,
    xpModifier: 1.0,
    stealthBonus: 1.5,
    description: 'The dead of night shrouds everything in darkness.'
  },
  [TIME_PERIODS.DAWN]: {
    visibilityModifier: 0.6,
    monsterSpawnRate: 1.3,
    npcActivity: 0.3,
    shopOpen: false,
    xpModifier: 1.0,
    stealthBonus: 1.2,
    description: 'The first light of dawn breaks through the darkness.'
  },
  [TIME_PERIODS.MORNING]: {
    visibilityModifier: 1.0,
    monsterSpawnRate: 0.8,
    npcActivity: 1.0,
    shopOpen: true,
    xpModifier: 1.0,
    stealthBonus: 0.8,
    description: 'A bright morning fills the land with light.'
  },
  [TIME_PERIODS.AFTERNOON]: {
    visibilityModifier: 1.0,
    monsterSpawnRate: 0.7,
    npcActivity: 1.0,
    shopOpen: true,
    xpModifier: 1.0,
    stealthBonus: 0.7,
    description: 'The sun hangs high in the afternoon sky.'
  },
  [TIME_PERIODS.EVENING]: {
    visibilityModifier: 0.75,
    monsterSpawnRate: 1.2,
    npcActivity: 0.6,
    shopOpen: false,
    xpModifier: 1.0,
    stealthBonus: 1.1,
    description: 'The sun dips toward the horizon as evening falls.'
  },
  [TIME_PERIODS.NIGHT]: {
    visibilityModifier: 0.35,
    monsterSpawnRate: 1.5,
    npcActivity: 0.15,
    shopOpen: false,
    xpModifier: 1.1, // Night bonus XP
    stealthBonus: 1.4,
    description: 'Darkness envelops the land.'
  }
};

// Default configuration
const DEFAULT_CONFIG = {
  realSecondsPerGameHour: 60,  // 1 real minute = 1 game hour (24-min full day)
  startHour: 8,                // Game starts at 8:00 AM
  startMinute: 0
};

// Time-of-day events
const TIME_EVENTS = {
  HOUR_CHANGED:   'hour_changed',
  PERIOD_CHANGED: 'period_changed',
  DAWN:           'dawn',
  SUNRISE:        'sunrise',
  SUNSET:         'sunset',
  MIDNIGHT:       'midnight_event'
};

/**
 * Game time state
 */
let gameTime = {
  hour: DEFAULT_CONFIG.startHour,
  minute: DEFAULT_CONFIG.startMinute,
  day: 1,
  running: false,
  lastRealTimestamp: null,
  config: { ...DEFAULT_CONFIG }
};

/**
 * Interval tracking for time progression
 */
let timeIntervalId = null;

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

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
 * Determine time period from hour
 * @param {number} hour - 0-23
 * @returns {string} TIME_PERIODS constant
 */
function getPeriodForHour(hour) {
  for (const [period, range] of Object.entries(PERIOD_RANGES)) {
    if (hour >= range.start && hour <= range.end) {
      return period;
    }
  }
  return TIME_PERIODS.MIDNIGHT;
}

/**
 * Format hour to 12-hour clock string
 * @param {number} hour
 * @param {number} minute
 * @returns {string}
 */
function formatTime12h(hour, minute) {
  const ampm = hour < 12 ? 'AM' : 'PM';
  const h = hour % 12 || 12;
  const m = String(minute).padStart(2, '0');
  return `${h}:${m} ${ampm}`;
}

/**
 * Format hour to 24-hour clock string
 * @param {number} hour
 * @param {number} minute
 * @returns {string}
 */
function formatTime24h(hour, minute) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// ==========================================
// Time management
// ==========================================

/**
 * Get current game time
 * @returns {{hour: number, minute: number, day: number, period: string, effects: Object}}
 */
function getCurrentTime() {
  const period = getPeriodForHour(gameTime.hour);
  return {
    hour: gameTime.hour,
    minute: gameTime.minute,
    day: gameTime.day,
    period,
    effects: PERIOD_EFFECTS[period],
    running: gameTime.running
  };
}

/**
 * Set the current game time
 * @param {number} hour - 0-23
 * @param {number} [minute=0] - 0-59
 * @param {number} [day] - Keep current day if not specified
 * @returns {{success: boolean, error?: string, time: Object}}
 */
function setTime(hour, minute = 0, day = null) {
  if (typeof hour !== 'number' || hour < 0 || hour > 23) {
    return { success: false, error: 'hour must be 0-23' };
  }
  if (typeof minute !== 'number' || minute < 0 || minute > 59) {
    return { success: false, error: 'minute must be 0-59' };
  }

  const oldPeriod = getPeriodForHour(gameTime.hour);
  const oldHour = gameTime.hour;

  gameTime.hour = hour;
  gameTime.minute = minute;
  if (day !== null && typeof day === 'number' && day > 0) {
    gameTime.day = day;
  }

  const newPeriod = getPeriodForHour(hour);

  if (oldHour !== hour) {
    emitEvent(TIME_EVENTS.HOUR_CHANGED, { oldHour, newHour: hour, minute, day: gameTime.day });
    _checkSpecialEvents(oldHour, hour);
  }

  if (oldPeriod !== newPeriod) {
    emitEvent(TIME_EVENTS.PERIOD_CHANGED, { oldPeriod, newPeriod, effects: PERIOD_EFFECTS[newPeriod] });
  }

  return { success: true, time: getCurrentTime() };
}

/**
 * Advance time by a number of game hours and minutes
 * @param {number} hours
 * @param {number} [minutes=0]
 * @returns {{success: boolean, time: Object, daysAdvanced: number}}
 */
function advanceTime(hours, minutes = 0) {
  if (typeof hours !== 'number' || hours < 0) return { success: false, error: 'hours must be >= 0' };

  const totalMinutes = gameTime.minute + (minutes || 0) + hours * 60;
  const totalHoursAdded = Math.floor(totalMinutes / 60);
  const newMinute = totalMinutes % 60;
  const totalHours = gameTime.hour + totalHoursAdded;
  const daysAdvanced = Math.floor(totalHours / 24);
  const newHour = totalHours % 24;

  gameTime.day += daysAdvanced;

  return setTime(newHour, newMinute);
}

/**
 * Check for special time events (dawn, sunrise, sunset, midnight)
 */
function _checkSpecialEvents(oldHour, newHour) {
  // Sunrise: 6 AM
  if (oldHour < 6 && newHour >= 6) {
    emitEvent(TIME_EVENTS.SUNRISE, { hour: newHour, day: gameTime.day });
  }
  // Dawn: 4 AM
  if (oldHour < 4 && newHour >= 4 && newHour < 6) {
    emitEvent(TIME_EVENTS.DAWN, { hour: newHour, day: gameTime.day });
  }
  // Sunset: 18 (6 PM)
  if (oldHour < 18 && newHour >= 18) {
    emitEvent(TIME_EVENTS.SUNSET, { hour: newHour, day: gameTime.day });
  }
  // Midnight
  if (newHour === 0 && oldHour !== 0) {
    emitEvent(TIME_EVENTS.MIDNIGHT_EVENT, { day: gameTime.day });
  }
}

// ==========================================
// Configuration
// ==========================================

/**
 * Update time progression config
 * @param {Object} config - {realSecondsPerGameHour, startHour, startMinute}
 * @returns {{success: boolean, config: Object}}
 */
function setConfig(config) {
  if (config.realSecondsPerGameHour !== undefined) {
    if (typeof config.realSecondsPerGameHour !== 'number' || config.realSecondsPerGameHour <= 0) {
      return { success: false, error: 'realSecondsPerGameHour must be positive' };
    }
    gameTime.config.realSecondsPerGameHour = config.realSecondsPerGameHour;
  }
  if (config.startHour !== undefined) {
    if (typeof config.startHour !== 'number' || config.startHour < 0 || config.startHour > 23) {
      return { success: false, error: 'startHour must be 0-23' };
    }
    gameTime.config.startHour = config.startHour;
  }
  if (config.startMinute !== undefined) {
    if (typeof config.startMinute !== 'number' || config.startMinute < 0 || config.startMinute > 59) {
      return { success: false, error: 'startMinute must be 0-59' };
    }
    gameTime.config.startMinute = config.startMinute;
  }
  return { success: true, config: { ...gameTime.config } };
}

/**
 * Get current config
 * @returns {Object}
 */
function getConfig() {
  return { ...gameTime.config };
}

// ==========================================
// Queries
// ==========================================

/**
 * Get current time period
 * @returns {string}
 */
function getCurrentPeriod() {
  return getPeriodForHour(gameTime.hour);
}

/**
 * Get effects for the current time period
 * @returns {Object}
 */
function getCurrentEffects() {
  return PERIOD_EFFECTS[getCurrentPeriod()];
}

/**
 * Check if it's currently daytime (morning or afternoon)
 * @returns {boolean}
 */
function isDaytime() {
  const period = getCurrentPeriod();
  return period === TIME_PERIODS.MORNING || period === TIME_PERIODS.AFTERNOON;
}

/**
 * Check if shops are currently open
 * @returns {boolean}
 */
function areShopsOpen() {
  return getCurrentEffects().shopOpen;
}

/**
 * Check if it's safe from extra monster spawns
 * @returns {boolean}
 */
function isSafeHours() {
  return getCurrentEffects().monsterSpawnRate <= 1.0;
}

/**
 * Get hours until a specific time period begins
 * @param {string} period - TIME_PERIODS constant
 * @returns {number} Hours until period starts (0 if already in that period)
 */
function getHoursUntilPeriod(period) {
  if (getCurrentPeriod() === period) return 0;

  const targetStart = PERIOD_RANGES[period]?.start;
  if (targetStart === undefined) return -1;

  const currentHour = gameTime.hour;
  if (targetStart > currentHour) {
    return targetStart - currentHour;
  }
  return 24 - currentHour + targetStart;
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format current time for player display
 * @param {boolean} [use24h=false]
 * @returns {string}
 */
function formatCurrentTime(use24h = false) {
  const { hour, minute, day, period } = getCurrentTime();
  const timeStr = use24h
    ? formatTime24h(hour, minute)
    : formatTime12h(hour, minute);

  return `Day ${day}, ${timeStr} (${period})`;
}

/**
 * Format full time status including effects
 * @returns {string}
 */
function formatTimeStatus() {
  const { hour, minute, day, period, effects } = getCurrentTime();
  const timeStr = formatTime12h(hour, minute);

  const lines = [
    `=== Time of Day ===`,
    `Day ${day} — ${timeStr}`,
    `Period: ${period}`,
    `${effects.description}`,
    ''
  ];

  if (!effects.shopOpen) {
    lines.push('Shops are closed at this hour.');
  }

  if (effects.monsterSpawnRate > 1.2) {
    lines.push(`Warning: Monsters are more active at night (${Math.round(effects.monsterSpawnRate * 100)}% spawn rate)`);
  }

  if (effects.visibilityModifier < 0.7) {
    lines.push(`Visibility reduced (${Math.round(effects.visibilityModifier * 100)}%)`);
  }

  if (effects.xpModifier > 1.0) {
    lines.push(`Night bonus: +${Math.round((effects.xpModifier - 1) * 100)}% XP`);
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
  if (timeIntervalId) {
    clearInterval(timeIntervalId);
    timeIntervalId = null;
  }
  gameTime = {
    hour: DEFAULT_CONFIG.startHour,
    minute: DEFAULT_CONFIG.startMinute,
    day: 1,
    running: false,
    lastRealTimestamp: null,
    config: { ...DEFAULT_CONFIG }
  };
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  TIME_PERIODS,
  PERIOD_RANGES,
  PERIOD_EFFECTS,
  TIME_EVENTS,
  DEFAULT_CONFIG,
  // Internal utilities
  getPeriodForHour,
  formatTime12h,
  formatTime24h,
  // Time management
  getCurrentTime,
  setTime,
  advanceTime,
  // Configuration
  setConfig,
  getConfig,
  // Queries
  getCurrentPeriod,
  getCurrentEffects,
  isDaytime,
  areShopsOpen,
  isSafeHours,
  getHoursUntilPeriod,
  // Formatting
  formatCurrentTime,
  formatTimeStatus,
  // Events
  on,
  off,
  // Testing
  reset
};
