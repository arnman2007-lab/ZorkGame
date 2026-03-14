/**
 * Seasonal Event Service
 * Manages seasonal holidays and festivals tied to the in-game calendar.
 * Seasons cycle every 360 in-game days. Each season is 90 days.
 * Integrates with worldEventService to create event instances.
 */

const worldEventSvc = require('./worldEventService');

// ==========================================
// Seasons
// ==========================================

const SEASONS = {
  WINTER: 'winter',
  SPRING: 'spring',
  SUMMER: 'summer',
  AUTUMN: 'autumn'
};

// Season date ranges (1-indexed in-game days, cycle repeats every 360 days)
const SEASON_RANGES = [
  { season: SEASONS.WINTER, start: 1,   end: 90  },
  { season: SEASONS.SPRING, start: 91,  end: 180 },
  { season: SEASONS.SUMMER, start: 181, end: 270 },
  { season: SEASONS.AUTUMN, start: 271, end: 360 }
];

// Season display info
const SEASON_INFO = {
  [SEASONS.WINTER]: {
    name: 'Winter',
    description: 'A cold season of ice and snow. Monsters are more aggressive at night.',
    icon: '*',
    color: 'silver'
  },
  [SEASONS.SPRING]: {
    name: 'Spring',
    description: 'A season of renewal. Crafting yields bonus materials.',
    icon: '~',
    color: 'green'
  },
  [SEASONS.SUMMER]: {
    name: 'Summer',
    description: 'A warm season of activity. Shop prices are more favorable.',
    icon: 'o',
    color: 'yellow'
  },
  [SEASONS.AUTUMN]: {
    name: 'Autumn',
    description: 'A harvest season. Experience gains are increased.',
    icon: '#',
    color: 'orange'
  }
};

// ==========================================
// Seasonal event definitions
// ==========================================

/**
 * Each entry describes a recurring seasonal holiday/festival.
 * startDay/endDay are relative to season start (1 = first day of season).
 * durationMs is how long the world event runs once triggered.
 * effects are applied to worldEventService events.
 */
const SEASONAL_EVENTS = [
  // ---- Winter ----
  {
    id: 'feast_of_frost',
    season: SEASONS.WINTER,
    name: 'Feast of Frost',
    description: 'The annual winter feast! Towns overflow with warm food and cheer. Gold rewards from quests are doubled.',
    seasonDayStart: 1,
    seasonDayEnd: 7,
    durationMs: 7 * 24 * 60 * 60 * 1000, // 7 real days
    effects: { goldModifier: 2.0 },
    eventType: 'festival',
    announceMessage: 'The Feast of Frost has begun! Celebrate the winter with doubled quest gold rewards!'
  },
  {
    id: 'winter_solstice',
    season: SEASONS.WINTER,
    name: 'Winter Solstice Festival',
    description: 'The longest night of the year. Ancient magic stirs and monsters drop rare loot.',
    seasonDayStart: 45,
    seasonDayEnd: 47,
    durationMs: 3 * 24 * 60 * 60 * 1000, // 3 real days
    effects: { dropRateModifier: 1.75 },
    eventType: 'festival',
    announceMessage: 'The Winter Solstice is upon us! Monster loot drops are dramatically increased!'
  },

  // ---- Spring ----
  {
    id: 'spring_awakening',
    season: SEASONS.SPRING,
    name: 'Spring Awakening Festival',
    description: 'Life returns to the land. A joyous festival of flowers and song. Experience gains are tripled!',
    seasonDayStart: 1,
    seasonDayEnd: 7,
    durationMs: 7 * 24 * 60 * 60 * 1000,
    effects: { xpMultiplier: 3.0 },
    eventType: 'festival',
    announceMessage: 'The Spring Awakening Festival has begun! Earn triple experience for a week!'
  },
  {
    id: 'day_of_renewal',
    season: SEASONS.SPRING,
    name: 'Day of Renewal',
    description: 'A sacred day of renewal. All player deaths grant a small experience bonus upon respawn.',
    seasonDayStart: 45,
    seasonDayEnd: 45,
    durationMs: 24 * 60 * 60 * 1000,
    effects: { xpMultiplier: 1.5, respawnXpBonus: true },
    eventType: 'blessing',
    announceMessage: 'The Day of Renewal is here! Death itself offers a silver lining today.'
  },

  // ---- Summer ----
  {
    id: 'midsummer_harvest',
    season: SEASONS.SUMMER,
    name: 'Midsummer Harvest Festival',
    description: 'A week-long summer celebration. Merchants offer their finest wares at reduced prices.',
    seasonDayStart: 1,
    seasonDayEnd: 7,
    durationMs: 7 * 24 * 60 * 60 * 1000,
    effects: { goldModifier: 1.5, shopDiscountModifier: 0.8 },
    eventType: 'festival',
    announceMessage: 'The Midsummer Harvest Festival begins! Shop prices are reduced across the realm!'
  },
  {
    id: 'grand_tournament',
    season: SEASONS.SUMMER,
    name: 'Grand Tournament',
    description: 'Warriors and mages compete for glory. All combat experience is doubled during the tournament.',
    seasonDayStart: 45,
    seasonDayEnd: 52,
    durationMs: 8 * 24 * 60 * 60 * 1000,
    effects: { xpMultiplier: 2.0, combatXpBonus: true },
    eventType: 'festival',
    announceMessage: 'The Grand Tournament has begun! Double combat experience for all brave warriors!'
  },

  // ---- Autumn ----
  {
    id: 'harvest_moon',
    season: SEASONS.AUTUMN,
    name: 'Harvest Moon Festival',
    description: 'Under the great harvest moon, bounty flows freely. Crafting yields double output.',
    seasonDayStart: 1,
    seasonDayEnd: 7,
    durationMs: 7 * 24 * 60 * 60 * 1000,
    effects: { xpMultiplier: 1.5, craftingYieldBonus: 2.0 },
    eventType: 'festival',
    announceMessage: 'The Harvest Moon Festival begins! Crafting yields double output this week!'
  },
  {
    id: 'day_of_the_fallen',
    season: SEASONS.AUTUMN,
    name: 'Day of the Fallen',
    description: 'A solemn day to honor those lost in battle. Undead enemies rise with greater strength but drop rare relics.',
    seasonDayStart: 45,
    seasonDayEnd: 46,
    durationMs: 2 * 24 * 60 * 60 * 1000,
    effects: { dropRateModifier: 2.0, undeadStrengthBonus: 1.5 },
    eventType: 'invasion',
    announceMessage: 'The Day of the Fallen is upon us! Undead walk the land stronger than ever, bearing rare relics!'
  }
];

// ==========================================
// Internal state
// ==========================================

/**
 * Track which seasonal event IDs have been triggered this cycle (day -> Set<eventId>)
 * @type {Map<number, Set<string>>}
 */
let triggeredToday = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let listeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emit(event, data) {
  const set = listeners.get(event);
  if (set) {
    for (const cb of set) {
      try { cb(data); } catch (_) { /* ignore */ }
    }
  }
}

/**
 * Normalize a day to a 1-360 cycle
 * @param {number} day
 * @returns {number} 1-360
 */
function normalizeDayToCycle(day) {
  if (typeof day !== 'number' || day < 1) return 1;
  const normalized = ((day - 1) % 360) + 1;
  return normalized;
}

// ==========================================
// Season queries
// ==========================================

/**
 * Get the current season for a given in-game day
 * @param {number} day - In-game day number (1+)
 * @returns {string} SEASONS constant
 */
function getCurrentSeason(day) {
  const cycleDay = normalizeDayToCycle(day);
  for (const range of SEASON_RANGES) {
    if (cycleDay >= range.start && cycleDay <= range.end) {
      return range.season;
    }
  }
  return SEASONS.WINTER; // fallback
}

/**
 * Get season info (name, description, icon, color)
 * @param {string} season - SEASONS constant
 * @returns {Object|null}
 */
function getSeasonInfo(season) {
  return SEASON_INFO[season] || null;
}

/**
 * Get the day within the current season (1 = first day of season)
 * @param {number} day - In-game day
 * @returns {number} 1-90
 */
function getDayWithinSeason(day) {
  const cycleDay = normalizeDayToCycle(day);
  for (const range of SEASON_RANGES) {
    if (cycleDay >= range.start && cycleDay <= range.end) {
      return cycleDay - range.start + 1;
    }
  }
  return 1;
}

/**
 * Get the absolute cycle day (1-360) for a seasonal day
 * @param {string} season
 * @param {number} seasonDay - Day within season (1-90)
 * @returns {number} absolute cycle day 1-360
 */
function getAbsoluteCycleDay(season, seasonDay) {
  const range = SEASON_RANGES.find(r => r.season === season);
  if (!range) return 1;
  return range.start + seasonDay - 1;
}

// ==========================================
// Seasonal event queries
// ==========================================

/**
 * Get all seasonal event definitions
 * @returns {Object[]}
 */
function getAllSeasonalEvents() {
  return [...SEASONAL_EVENTS];
}

/**
 * Get seasonal events that are active on a given in-game day
 * @param {number} day - In-game day
 * @returns {Object[]} Active event definitions
 */
function getActiveSeasonalEvents(day) {
  const cycleDay = normalizeDayToCycle(day);
  const currentSeason = getCurrentSeason(day);
  const seasonDay = getDayWithinSeason(day);

  return SEASONAL_EVENTS.filter(evt => {
    if (evt.season !== currentSeason) return false;
    return seasonDay >= evt.seasonDayStart && seasonDay <= evt.seasonDayEnd;
  });
}

/**
 * Get a single seasonal event definition by ID
 * @param {string} eventId
 * @returns {Object|null}
 */
function getSeasonalEvent(eventId) {
  return SEASONAL_EVENTS.find(e => e.id === eventId) || null;
}

/**
 * Check if a specific seasonal event is active on a given day
 * @param {string} eventId
 * @param {number} day
 * @returns {boolean}
 */
function isSeasonalEventActive(eventId, day) {
  return getActiveSeasonalEvents(day).some(e => e.id === eventId);
}

/**
 * Get upcoming seasonal events from a given day
 * @param {number} fromDay - Current in-game day
 * @param {number} [count] - Max results (default 5)
 * @returns {Array<{eventDef: Object, startsInDays: number, absoluteCycleDay: number}>}
 */
function getUpcomingSeasonalEvents(fromDay, count = 5) {
  const cycleDay = normalizeDayToCycle(fromDay);
  const seasonDay = getDayWithinSeason(fromDay);
  const currentSeason = getCurrentSeason(fromDay);

  // Build list of all events with their absolute cycle start days
  const withDays = SEASONAL_EVENTS.map(evt => {
    const absStart = getAbsoluteCycleDay(evt.season, evt.seasonDayStart);
    return { eventDef: evt, absStart };
  });

  // Sort by upcoming order relative to current cycle day
  const upcoming = withDays
    .map(({ eventDef, absStart }) => {
      let diff = absStart - cycleDay;
      if (diff < 0) diff += 360; // wrap to next cycle
      if (diff === 0) diff = 360; // started today but counts as "this cycle"
      return { eventDef, startsInDays: diff, absoluteCycleDay: absStart };
    })
    .filter(e => {
      // Exclude events already active today (seasonDayStart <= current seasonDay <= seasonDayEnd in same season)
      if (e.eventDef.season === currentSeason &&
          seasonDay >= e.eventDef.seasonDayStart && seasonDay <= e.eventDef.seasonDayEnd) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.startsInDays - b.startsInDays)
    .slice(0, count);

  return upcoming;
}

// ==========================================
// Event scheduling / triggering
// ==========================================

/**
 * Create a world event instance from a seasonal event definition.
 * Uses the injected worldEventService (default: require('./worldEventService')).
 * @param {Object} eventDef - Seasonal event definition
 * @param {Object} [options]
 * @param {Object} [options.worldEventService] - Override worldEventSvc for testing
 * @returns {{ success: boolean, event?: Object, error?: string }}
 */
function scheduleSeasonalEvent(eventDef, options = {}) {
  const weSvc = (options && options.worldEventService) || worldEventSvc;

  if (!eventDef || !eventDef.id) {
    return { success: false, error: 'Invalid event definition' };
  }

  const result = weSvc.createEvent({
    type: eventDef.eventType || 'festival',
    name: eventDef.name,
    description: eventDef.description,
    durationMs: eventDef.durationMs,
    effects: eventDef.effects || {},
    metadata: {
      seasonalEventId: eventDef.id,
      season: eventDef.season,
      isSeasonal: true
    }
  });

  if (result.success) {
    emit('seasonal_event_started', { eventDef, worldEvent: result.event });
  }

  return result;
}

/**
 * Check the current in-game day and trigger any seasonal events that should start today.
 * Prevents double-triggering on the same day via triggeredToday map.
 *
 * @param {number} day - Current in-game day
 * @param {Object} [options]
 * @param {Object} [options.worldEventService] - Override for testing
 * @returns {Array<{eventDef: Object, result: Object}>} Events that were triggered this call
 */
function checkAndTriggerSeasonalEvents(day, options = {}) {
  const active = getActiveSeasonalEvents(day);
  const triggered = [];

  if (!triggeredToday.has(day)) {
    triggeredToday.set(day, new Set());
  }
  const alreadyTriggered = triggeredToday.get(day);

  for (const eventDef of active) {
    // Only trigger on the first day of the event (seasonDayStart)
    const seasonDay = getDayWithinSeason(day);
    if (seasonDay !== eventDef.seasonDayStart) continue;

    if (alreadyTriggered.has(eventDef.id)) continue;

    const result = scheduleSeasonalEvent(eventDef, options);
    alreadyTriggered.add(eventDef.id);
    triggered.push({ eventDef, result });
  }

  return triggered;
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format a seasonal event definition for player display
 * @param {Object} eventDef
 * @returns {string}
 */
function formatSeasonalEvent(eventDef) {
  if (!eventDef) return 'Unknown seasonal event.';
  const seasonInfo = SEASON_INFO[eventDef.season] || { name: eventDef.season };
  const lines = [
    `=== ${eventDef.name} ===`,
    `[${seasonInfo.name} Season Event]`,
    eventDef.description
  ];

  if (eventDef.effects) {
    const effectLines = [];
    if (eventDef.effects.xpMultiplier && eventDef.effects.xpMultiplier !== 1) {
      effectLines.push(`  XP Multiplier: x${eventDef.effects.xpMultiplier}`);
    }
    if (eventDef.effects.dropRateModifier && eventDef.effects.dropRateModifier !== 1) {
      effectLines.push(`  Drop Rate: x${eventDef.effects.dropRateModifier}`);
    }
    if (eventDef.effects.goldModifier && eventDef.effects.goldModifier !== 1) {
      effectLines.push(`  Gold Modifier: x${eventDef.effects.goldModifier}`);
    }
    if (effectLines.length > 0) {
      lines.push('Effects:');
      lines.push(...effectLines);
    }
  }

  const durationDays = Math.round(eventDef.durationMs / (24 * 60 * 60 * 1000));
  lines.push(`Duration: ${durationDays} day${durationDays !== 1 ? 's' : ''}`);

  return lines.join('\n');
}

/**
 * Format current season and active events for player display
 * @param {number} day - In-game day
 * @returns {string}
 */
function formatCurrentSeasonStatus(day) {
  const season = getCurrentSeason(day);
  const info = SEASON_INFO[season];
  const seasonDay = getDayWithinSeason(day);
  const activeEvents = getActiveSeasonalEvents(day);

  const lines = [
    `Current Season: ${info.name} (Day ${seasonDay} of 90)`,
    info.description
  ];

  if (activeEvents.length > 0) {
    lines.push('');
    lines.push('Active Seasonal Events:');
    for (const evt of activeEvents) {
      const daysLeft = evt.seasonDayEnd - seasonDay + 1;
      lines.push(`  - ${evt.name} (${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining)`);
    }
  } else {
    lines.push('No seasonal events are currently active.');
  }

  return lines.join('\n');
}

// ==========================================
// Event system
// ==========================================

function on(event, cb) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(cb);
}

function off(event, cb) {
  const set = listeners.get(event);
  if (set) set.delete(cb);
}

// ==========================================
// Reset (for testing)
// ==========================================

function reset() {
  triggeredToday.clear();
  listeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  SEASONS,
  SEASON_RANGES,
  SEASON_INFO,
  SEASONAL_EVENTS,
  // Season queries
  getCurrentSeason,
  getSeasonInfo,
  getDayWithinSeason,
  getAbsoluteCycleDay,
  normalizeDayToCycle,
  // Event queries
  getAllSeasonalEvents,
  getActiveSeasonalEvents,
  getSeasonalEvent,
  isSeasonalEventActive,
  getUpcomingSeasonalEvents,
  // Scheduling
  scheduleSeasonalEvent,
  checkAndTriggerSeasonalEvents,
  // Formatting
  formatSeasonalEvent,
  formatCurrentSeasonStatus,
  // Events
  on,
  off,
  // Testing
  reset
};
