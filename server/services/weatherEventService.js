/**
 * Weather Event Service
 * Manages weather-based world events such as storms and droughts.
 * Events trigger when severe weather persists and have gameplay consequences.
 */

const {
  WEATHER_TYPES,
  WEATHER_SEVERITY,
  getCurrentWeather,
  getCurrentWeatherType,
  getWeatherEffects,
  GLOBAL_REGION
} = require('./weatherService');

// ==========================================
// Event type definitions
// ==========================================

const WEATHER_EVENT_TYPES = {
  STORM_SURGE:      'storm_surge',      // Prolonged storm, increased lightning strikes
  GREAT_DROUGHT:    'great_drought',    // Prolonged heatwave, crops wither, water scarce
  BLIZZARD_SIEGE:   'blizzard_siege',   // Prolonged blizzard, paths blocked
  FLOOD_WARNING:    'flood_warning',    // Heavy rain accumulation, rivers overflow
  FOG_CURSE:        'fog_curse',        // Dense fog lingers unnaturally long
  WINDSTORM:        'windstorm'         // Sustained fierce winds
};

// Minimum consecutive weather ticks before an event can trigger
const EVENT_TRIGGER_THRESHOLDS = {
  [WEATHER_EVENT_TYPES.STORM_SURGE]:    3,
  [WEATHER_EVENT_TYPES.GREAT_DROUGHT]:  4,
  [WEATHER_EVENT_TYPES.BLIZZARD_SIEGE]: 3,
  [WEATHER_EVENT_TYPES.FLOOD_WARNING]:  3,
  [WEATHER_EVENT_TYPES.FOG_CURSE]:      4,
  [WEATHER_EVENT_TYPES.WINDSTORM]:      3
};

// Weather types that can contribute to each event
const EVENT_TRIGGER_WEATHERS = {
  [WEATHER_EVENT_TYPES.STORM_SURGE]:    [WEATHER_TYPES.STORM],
  [WEATHER_EVENT_TYPES.GREAT_DROUGHT]:  [WEATHER_TYPES.HEATWAVE],
  [WEATHER_EVENT_TYPES.BLIZZARD_SIEGE]: [WEATHER_TYPES.BLIZZARD],
  [WEATHER_EVENT_TYPES.FLOOD_WARNING]:  [WEATHER_TYPES.HEAVY_RAIN, WEATHER_TYPES.STORM],
  [WEATHER_EVENT_TYPES.FOG_CURSE]:      [WEATHER_TYPES.FOG],
  [WEATHER_EVENT_TYPES.WINDSTORM]:      [WEATHER_TYPES.WINDY, WEATHER_TYPES.STORM]
};

// Event metadata
const WEATHER_EVENT_INFO = {
  [WEATHER_EVENT_TYPES.STORM_SURGE]: {
    name: 'Storm Surge',
    description: 'A violent storm rages across the land. Lightning strikes randomly and movement is treacherous.',
    announcement: 'The skies erupt! A terrible Storm Surge descends upon the realm!',
    endAnnouncement: 'The storm surge has finally passed. The land breathes again.',
    effects: {
      lightningStrikeChance: 0.15,
      movementModifier: 0.5,
      combatPenalty: 0.1
    },
    severity: WEATHER_SEVERITY.EXTREME
  },
  [WEATHER_EVENT_TYPES.GREAT_DROUGHT]: {
    name: 'Great Drought',
    description: 'A merciless drought grips the realm. Water sources are drying up and crops are failing.',
    announcement: 'A Great Drought has descended! Water grows scarce across the realm.',
    endAnnouncement: 'The drought has broken. Life-giving rains return to the parched land.',
    effects: {
      healingReduction: 0.3,
      staminaDrainBonus: 0.3,
      waterCostMultiplier: 2.0
    },
    severity: WEATHER_SEVERITY.SEVERE
  },
  [WEATHER_EVENT_TYPES.BLIZZARD_SIEGE]: {
    name: 'Blizzard Siege',
    description: 'An unrelenting blizzard has trapped travellers. Paths are buried and cold bites deep.',
    announcement: 'A Blizzard Siege grips the land! Travel is nearly impossible.',
    endAnnouncement: 'The blizzard siege has lifted. Roads may now be cleared.',
    effects: {
      movementBlocked: 0.2,
      coldDamageBonus: 0.5,
      visibilityModifier: 0.1
    },
    severity: WEATHER_SEVERITY.EXTREME
  },
  [WEATHER_EVENT_TYPES.FLOOD_WARNING]: {
    name: 'Flood Warning',
    description: 'Rivers overflow their banks. Low-lying areas are submerged and movement through water is dangerous.',
    announcement: 'Flood waters rise! A Flood Warning is in effect across the realm.',
    endAnnouncement: 'The floods are receding. Passage through affected areas is returning.',
    effects: {
      movementModifier: 0.7,
      fireSpellModifier: 0.4,
      drowningRisk: true
    },
    severity: WEATHER_SEVERITY.SEVERE
  },
  [WEATHER_EVENT_TYPES.FOG_CURSE]: {
    name: 'Fog Curse',
    description: 'An unnatural fog blankets the world. Enemies are harder to see and can appear without warning.',
    announcement: 'An eerie Fog Curse descends! Visibility is near zero across the realm.',
    endAnnouncement: 'The cursed fog slowly dissipates. Sight is restored.',
    effects: {
      visibilityModifier: 0.1,
      ambushChanceBonus: 0.2,
      rangedAttackModifier: 0.3
    },
    severity: WEATHER_SEVERITY.SEVERE
  },
  [WEATHER_EVENT_TYPES.WINDSTORM]: {
    name: 'Windstorm',
    description: 'Howling winds tear across the realm. Ranged attacks are nearly useless and structures suffer damage.',
    announcement: 'A mighty Windstorm sweeps the land! Take cover!',
    endAnnouncement: 'The windstorm has died down. Calm returns to the realm.',
    effects: {
      rangedAttackModifier: 0.2,
      fireSpellModifier: 1.3,
      movementModifier: 0.75
    },
    severity: WEATHER_SEVERITY.SEVERE
  }
};

// ==========================================
// State
// ==========================================

/** Active events per region: regionId -> Map<eventType, eventState> */
let activeEvents = new Map();

/** Weather tick counters per region: regionId -> Map<weatherType, count> */
let weatherTickCounters = new Map();

/** Event listeners: eventName -> Set<fn> */
let eventListeners = new Map();

const EVENT_NAMES = {
  EVENT_STARTED: 'weather_event_started',
  EVENT_ENDED: 'weather_event_ended'
};

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(name, data) {
  const listeners = eventListeners.get(name);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (e) { /* ignore listener errors */ }
    }
  }
}

function getRegionEvents(regionId) {
  if (!activeEvents.has(regionId)) activeEvents.set(regionId, new Map());
  return activeEvents.get(regionId);
}

function getRegionTicks(regionId) {
  if (!weatherTickCounters.has(regionId)) weatherTickCounters.set(regionId, new Map());
  return weatherTickCounters.get(regionId);
}

// ==========================================
// Event management
// ==========================================

/**
 * Start a weather event for a region.
 * @param {string} eventType - WEATHER_EVENT_TYPES constant
 * @param {string} [regionId]
 * @returns {{ success: boolean, error?: string, event?: Object }}
 */
function startEvent(eventType, regionId = GLOBAL_REGION) {
  if (!WEATHER_EVENT_INFO[eventType]) {
    return { success: false, error: `Unknown event type: ${eventType}` };
  }

  const events = getRegionEvents(regionId);
  if (events.has(eventType)) {
    return { success: false, error: `Event ${eventType} already active in region ${regionId}` };
  }

  const eventState = {
    type: eventType,
    regionId,
    startedAt: Date.now(),
    info: WEATHER_EVENT_INFO[eventType]
  };

  events.set(eventType, eventState);

  emitEvent(EVENT_NAMES.EVENT_STARTED, { regionId, eventType, eventState });

  return { success: true, event: eventState };
}

/**
 * End a weather event for a region.
 * @param {string} eventType
 * @param {string} [regionId]
 * @returns {{ success: boolean, error?: string }}
 */
function endEvent(eventType, regionId = GLOBAL_REGION) {
  const events = getRegionEvents(regionId);
  if (!events.has(eventType)) {
    return { success: false, error: `Event ${eventType} not active in region ${regionId}` };
  }

  const eventState = events.get(eventType);
  events.delete(eventType);

  emitEvent(EVENT_NAMES.EVENT_ENDED, { regionId, eventType, eventState });

  return { success: true };
}

/**
 * Get all active events for a region.
 * @param {string} [regionId]
 * @returns {Object[]}
 */
function getActiveEvents(regionId = GLOBAL_REGION) {
  const events = activeEvents.get(regionId);
  if (!events) return [];
  return Array.from(events.values());
}

/**
 * Check if a specific event is active in a region.
 * @param {string} eventType
 * @param {string} [regionId]
 * @returns {boolean}
 */
function isEventActive(eventType, regionId = GLOBAL_REGION) {
  const events = activeEvents.get(regionId);
  return events ? events.has(eventType) : false;
}

// ==========================================
// Tick-based event triggering
// ==========================================

/**
 * Record a weather tick for a region and evaluate event triggers.
 * Call this each time the weather "ticks" (advances).
 * @param {string} weatherType - current weather after tick
 * @param {string} [regionId]
 * @returns {{ started: string[], ended: string[] }}
 */
function processTick(weatherType, regionId = GLOBAL_REGION) {
  const ticks = getRegionTicks(regionId);

  // Increment counter for current weather, reset others
  for (const [wType] of ticks) {
    if (wType !== weatherType) ticks.delete(wType);
  }
  ticks.set(weatherType, (ticks.get(weatherType) || 0) + 1);

  const currentTick = ticks.get(weatherType);
  const started = [];
  const ended = [];

  // Check each event type for trigger/end conditions
  for (const [evType, triggerWeathers] of Object.entries(EVENT_TRIGGER_WEATHERS)) {
    const isTriggering = triggerWeathers.includes(weatherType);
    const threshold = EVENT_TRIGGER_THRESHOLDS[evType];

    if (isTriggering && currentTick >= threshold && !isEventActive(evType, regionId)) {
      const result = startEvent(evType, regionId);
      if (result.success) started.push(evType);
    } else if (!isTriggering && isEventActive(evType, regionId)) {
      const result = endEvent(evType, regionId);
      if (result.success) ended.push(evType);
    }
  }

  return { started, ended };
}

/**
 * Reset tick counters for a region (e.g. when weather changes drastically).
 * @param {string} [regionId]
 */
function resetTicks(regionId = GLOBAL_REGION) {
  weatherTickCounters.delete(regionId);
}

// ==========================================
// Combined effects
// ==========================================

/**
 * Get combined effects from all active events in a region.
 * @param {string} [regionId]
 * @returns {Object} merged effects object
 */
function getActiveEventEffects(regionId = GLOBAL_REGION) {
  const events = getActiveEvents(regionId);
  const combined = {};

  for (const ev of events) {
    const effects = ev.info.effects;
    for (const [key, val] of Object.entries(effects)) {
      if (typeof val === 'number') {
        // Multiplicative modifiers: keep the most restrictive (lowest for <1, highest for >1)
        if (combined[key] === undefined) {
          combined[key] = val;
        } else if (key.endsWith('Modifier') || key.endsWith('Reduction')) {
          combined[key] = Math.min(combined[key], val);
        } else {
          combined[key] = Math.max(combined[key], val);
        }
      } else {
        combined[key] = val;
      }
    }
  }

  return combined;
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format a list of active events for player display.
 * @param {string} [regionId]
 * @returns {string}
 */
function formatActiveEvents(regionId = GLOBAL_REGION) {
  const events = getActiveEvents(regionId);
  if (events.length === 0) return 'No active weather events.';

  const lines = ['Active Weather Events:'];
  for (const ev of events) {
    lines.push(`  [${ev.info.name}] ${ev.info.description}`);
  }
  return lines.join('\n');
}

/**
 * Format the start announcement for an event.
 * @param {string} eventType
 * @returns {string}
 */
function formatEventStart(eventType) {
  const info = WEATHER_EVENT_INFO[eventType];
  if (!info) return `A weather event has begun: ${eventType}`;
  return info.announcement;
}

/**
 * Format the end announcement for an event.
 * @param {string} eventType
 * @returns {string}
 */
function formatEventEnd(eventType) {
  const info = WEATHER_EVENT_INFO[eventType];
  if (!info) return `A weather event has ended: ${eventType}`;
  return info.endAnnouncement;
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
  activeEvents.clear();
  weatherTickCounters.clear();
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  WEATHER_EVENT_TYPES,
  EVENT_TRIGGER_THRESHOLDS,
  EVENT_TRIGGER_WEATHERS,
  WEATHER_EVENT_INFO,
  EVENT_NAMES,
  GLOBAL_REGION,
  // Event management
  startEvent,
  endEvent,
  getActiveEvents,
  isEventActive,
  // Tick processing
  processTick,
  resetTicks,
  // Effects
  getActiveEventEffects,
  // Formatting
  formatActiveEvents,
  formatEventStart,
  formatEventEnd,
  // Event system
  on,
  off,
  // Testing
  reset
};
