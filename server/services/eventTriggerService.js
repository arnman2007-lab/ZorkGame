/**
 * Event Trigger Service
 * Manages time-based and player-count-based triggers for world events.
 * Integrates with timeOfDayService (time triggers) and playerSessionManager
 * (player-count triggers) to automatically fire world events.
 */

const timeSvc = require('./timeOfDayService');
const worldEventSvc = require('./worldEventService');

// Trigger types
const TRIGGER_TYPES = {
  TIME_BASED:   'time_based',    // Fires when game hour or period matches
  PLAYER_COUNT: 'player_count'   // Fires when online player count crosses a threshold
};

// Direction for player-count triggers
const COUNT_DIRECTION = {
  ABOVE: 'above',  // Fires when count goes from below threshold to at/above
  BELOW: 'below'   // Fires when count goes from at/above threshold to below
};

// Trigger events emitted by this service
const TRIGGER_EVENTS = {
  TRIGGER_FIRED:    'trigger_fired',
  TRIGGER_SKIPPED:  'trigger_skipped'   // Fired when conditions not met (cooldown, etc.)
};

let nextTriggerId = 1;

/**
 * Registered triggers: triggerId -> Trigger
 * @type {Map<string, Object>}
 */
let triggers = new Map();

/**
 * Internal event listeners
 * @type {Map<string, Set<Function>>}
 */
let listeners = new Map();

/**
 * Last known player count (for detecting player-count threshold crossings)
 * @type {number}
 */
let previousPlayerCount = 0;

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

function generateTriggerId() {
  return `trigger_${nextTriggerId++}`;
}

function now() {
  return Date.now();
}

// ==========================================
// Trigger registration
// ==========================================

/**
 * Register a time-based trigger.
 * Fires when the game clock reaches a specific hour or when a period begins.
 *
 * @param {Object} params
 * @param {string}   params.type          - TRIGGER_TYPES.TIME_BASED
 * @param {number|null} [params.hour]     - Game hour 0-23 to match (or null)
 * @param {string|null} [params.period]   - Time period to match on transition (or null)
 * @param {Object}   params.eventTemplate - Event fields: { type, name, description, durationMs, effects, affectedRegions, metadata }
 * @param {number}   [params.cooldownMs]  - Min ms between firings (default: 86400000 = 24h)
 * @param {number}   [params.minPlayerCount] - Min online players required (default: 0)
 * @param {number}   [params.maxConcurrent] - Max simultaneous active events of same type (default: 1)
 * @param {boolean}  [params.enabled]     - Whether trigger is active (default: true)
 * @param {string}   [params.id]          - Optional custom ID
 * @returns {{ success: boolean, trigger?: Object, error?: string }}
 */
function registerTimeTrigger(params) {
  const {
    hour = null,
    period = null,
    eventTemplate,
    cooldownMs = 86400000,
    minPlayerCount = 0,
    maxConcurrent = 1,
    enabled = true,
    id
  } = params || {};

  if (hour === null && !period) {
    return { success: false, error: 'At least one of hour or period must be specified' };
  }
  if (hour !== null && (typeof hour !== 'number' || hour < 0 || hour > 23)) {
    return { success: false, error: 'hour must be a number between 0 and 23' };
  }
  if (!eventTemplate || !eventTemplate.type || !eventTemplate.name || !eventTemplate.description) {
    return { success: false, error: 'eventTemplate must have type, name, and description' };
  }
  if (typeof eventTemplate.durationMs !== 'number' || eventTemplate.durationMs <= 0) {
    return { success: false, error: 'eventTemplate.durationMs must be a positive number' };
  }

  const triggerId = id || generateTriggerId();
  if (triggers.has(triggerId)) {
    return { success: false, error: `Trigger ID '${triggerId}' already registered` };
  }

  const trigger = {
    id: triggerId,
    type: TRIGGER_TYPES.TIME_BASED,
    hour: hour !== null ? Math.floor(hour) : null,
    period: period || null,
    eventTemplate: { ...eventTemplate },
    cooldownMs,
    minPlayerCount,
    maxConcurrent,
    enabled,
    lastFiredAt: null,
    createdAt: now()
  };

  triggers.set(triggerId, trigger);
  return { success: true, trigger };
}

/**
 * Register a player-count-based trigger.
 * Fires when online player count crosses the given threshold in the given direction.
 *
 * @param {Object} params
 * @param {string}   params.type          - TRIGGER_TYPES.PLAYER_COUNT
 * @param {number}   params.threshold     - Player count threshold
 * @param {string}   params.direction     - COUNT_DIRECTION.ABOVE or COUNT_DIRECTION.BELOW
 * @param {Object}   params.eventTemplate - Event fields: { type, name, description, durationMs, effects, affectedRegions, metadata }
 * @param {number}   [params.cooldownMs]  - Min ms between firings (default: 3600000 = 1h)
 * @param {number}   [params.maxConcurrent] - Max simultaneous active events of same type (default: 1)
 * @param {boolean}  [params.enabled]     - Whether trigger is active (default: true)
 * @param {string}   [params.id]          - Optional custom ID
 * @returns {{ success: boolean, trigger?: Object, error?: string }}
 */
function registerPlayerCountTrigger(params) {
  const {
    threshold,
    direction = COUNT_DIRECTION.ABOVE,
    eventTemplate,
    cooldownMs = 3600000,
    maxConcurrent = 1,
    enabled = true,
    id
  } = params || {};

  if (typeof threshold !== 'number' || threshold < 0) {
    return { success: false, error: 'threshold must be a non-negative number' };
  }
  if (!Object.values(COUNT_DIRECTION).includes(direction)) {
    return { success: false, error: `direction must be '${COUNT_DIRECTION.ABOVE}' or '${COUNT_DIRECTION.BELOW}'` };
  }
  if (!eventTemplate || !eventTemplate.type || !eventTemplate.name || !eventTemplate.description) {
    return { success: false, error: 'eventTemplate must have type, name, and description' };
  }
  if (typeof eventTemplate.durationMs !== 'number' || eventTemplate.durationMs <= 0) {
    return { success: false, error: 'eventTemplate.durationMs must be a positive number' };
  }

  const triggerId = id || generateTriggerId();
  if (triggers.has(triggerId)) {
    return { success: false, error: `Trigger ID '${triggerId}' already registered` };
  }

  const trigger = {
    id: triggerId,
    type: TRIGGER_TYPES.PLAYER_COUNT,
    threshold,
    direction,
    eventTemplate: { ...eventTemplate },
    cooldownMs,
    minPlayerCount: 0,
    maxConcurrent,
    enabled,
    lastFiredAt: null,
    createdAt: now()
  };

  triggers.set(triggerId, trigger);
  return { success: true, trigger };
}

/**
 * Unregister a trigger by ID
 * @param {string} triggerId
 * @returns {boolean} true if removed
 */
function unregisterTrigger(triggerId) {
  return triggers.delete(triggerId);
}

// ==========================================
// Trigger queries
// ==========================================

/**
 * Get a trigger by ID
 * @param {string} triggerId
 * @returns {Object|null}
 */
function getTrigger(triggerId) {
  return triggers.get(triggerId) || null;
}

/**
 * Get all registered triggers
 * @returns {Object[]}
 */
function getAllTriggers() {
  return Array.from(triggers.values());
}

/**
 * Get only enabled triggers
 * @returns {Object[]}
 */
function getEnabledTriggers() {
  return getAllTriggers().filter(t => t.enabled);
}

/**
 * Get enabled triggers of a specific type
 * @param {string} type - TRIGGER_TYPES constant
 * @returns {Object[]}
 */
function getTriggersByType(type) {
  return getEnabledTriggers().filter(t => t.type === type);
}

// ==========================================
// Trigger enable/disable
// ==========================================

/**
 * Enable a trigger
 * @param {string} triggerId
 * @returns {boolean}
 */
function enableTrigger(triggerId) {
  const t = triggers.get(triggerId);
  if (!t) return false;
  t.enabled = true;
  return true;
}

/**
 * Disable a trigger
 * @param {string} triggerId
 * @returns {boolean}
 */
function disableTrigger(triggerId) {
  const t = triggers.get(triggerId);
  if (!t) return false;
  t.enabled = false;
  return true;
}

// ==========================================
// Trigger firing
// ==========================================

/**
 * Check whether a trigger is eligible to fire (cooldown + concurrent event check)
 * @param {Object} trigger
 * @param {number} [currentPlayerCount] - used for minPlayerCount check on time triggers
 * @returns {{ eligible: boolean, reason?: string }}
 */
function checkEligibility(trigger, currentPlayerCount = 0) {
  // Cooldown check
  if (trigger.lastFiredAt !== null) {
    const elapsed = now() - trigger.lastFiredAt;
    if (elapsed < trigger.cooldownMs) {
      const remaining = Math.ceil((trigger.cooldownMs - elapsed) / 1000);
      return { eligible: false, reason: `cooldown: ${remaining}s remaining` };
    }
  }

  // Min player count check (for time triggers)
  if (trigger.minPlayerCount > 0 && currentPlayerCount < trigger.minPlayerCount) {
    return { eligible: false, reason: `insufficient players: ${currentPlayerCount}/${trigger.minPlayerCount}` };
  }

  // Max concurrent active events check
  if (trigger.maxConcurrent > 0) {
    const active = worldEventSvc.getActiveEventsByType(trigger.eventTemplate.type);
    if (active.length >= trigger.maxConcurrent) {
      return { eligible: false, reason: `max concurrent events reached (${active.length}/${trigger.maxConcurrent})` };
    }
  }

  return { eligible: true };
}

/**
 * Fire a trigger: validate eligibility, create world event, emit trigger_fired
 * @param {Object} trigger
 * @param {number} [currentPlayerCount]
 * @returns {{ success: boolean, event?: Object, reason?: string }}
 */
function _fireTrigger(trigger, currentPlayerCount = 0) {
  const { eligible, reason } = checkEligibility(trigger, currentPlayerCount);

  if (!eligible) {
    emit(TRIGGER_EVENTS.TRIGGER_SKIPPED, { trigger, reason });
    return { success: false, reason };
  }

  const tmpl = trigger.eventTemplate;
  const result = worldEventSvc.createEvent({
    type:            tmpl.type,
    name:            tmpl.name,
    description:     tmpl.description,
    durationMs:      tmpl.durationMs,
    effects:         tmpl.effects || {},
    affectedRegions: tmpl.affectedRegions || null,
    metadata:        tmpl.metadata || {}
  });

  if (!result.success) {
    return { success: false, reason: result.error };
  }

  trigger.lastFiredAt = now();
  emit(TRIGGER_EVENTS.TRIGGER_FIRED, { trigger, event: result.event });
  return { success: true, event: result.event };
}

/**
 * Manually fire a trigger by ID (bypasses time/player-count conditions, respects eligibility checks)
 * @param {string} triggerId
 * @param {number} [currentPlayerCount]
 * @returns {{ success: boolean, event?: Object, reason?: string, error?: string }}
 */
function fireTrigger(triggerId, currentPlayerCount = 0) {
  const trigger = triggers.get(triggerId);
  if (!trigger) return { success: false, error: `Trigger '${triggerId}' not found` };
  if (!trigger.enabled) return { success: false, error: `Trigger '${triggerId}' is disabled` };
  return _fireTrigger(trigger, currentPlayerCount);
}

// ==========================================
// Time-based trigger integration
// ==========================================

/**
 * Called when the game clock advances an hour.
 * Checks all time-based triggers and fires matching ones.
 * @param {{ hour: number, period: string, oldPeriod: string }} timeData
 * @param {number} [currentPlayerCount]
 */
function processTimeTriggers(timeData, currentPlayerCount = 0) {
  const { hour, period, oldPeriod } = timeData;
  const timeTriggers = getTriggersByType(TRIGGER_TYPES.TIME_BASED);

  for (const trigger of timeTriggers) {
    const matchesHour   = trigger.hour !== null && trigger.hour === hour;
    const matchesPeriod = trigger.period && period !== oldPeriod && trigger.period === period;

    if (matchesHour || matchesPeriod) {
      _fireTrigger(trigger, currentPlayerCount);
    }
  }
}

// Listen to time-of-day service hour changes
function _handleHourChanged(data) {
  processTimeTriggers(data);
}

timeSvc.on('hour_changed', _handleHourChanged);

// ==========================================
// Player-count trigger integration
// ==========================================

/**
 * Check player-count triggers against a new player count.
 * Should be called whenever the online player count changes
 * (e.g., on player login/logout).
 *
 * @param {number} currentCount - Current number of online players
 */
function checkPlayerCountTriggers(currentCount) {
  if (typeof currentCount !== 'number' || currentCount < 0) {
    previousPlayerCount = 0;
    return;
  }

  const countTriggers = getTriggersByType(TRIGGER_TYPES.PLAYER_COUNT);

  for (const trigger of countTriggers) {
    const crossedAbove =
      trigger.direction === COUNT_DIRECTION.ABOVE &&
      previousPlayerCount < trigger.threshold &&
      currentCount >= trigger.threshold;

    const crossedBelow =
      trigger.direction === COUNT_DIRECTION.BELOW &&
      previousPlayerCount >= trigger.threshold &&
      currentCount < trigger.threshold;

    if (crossedAbove || crossedBelow) {
      _fireTrigger(trigger, currentCount);
    }
  }

  previousPlayerCount = currentCount;
}

/**
 * Get the last known player count tracked by this service
 * @returns {number}
 */
function getPreviousPlayerCount() {
  return previousPlayerCount;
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
  triggers.clear();
  listeners.clear();
  nextTriggerId = 1;
  previousPlayerCount = 0;
  timeSvc.off('hour_changed', _handleHourChanged);
  timeSvc.on('hour_changed', _handleHourChanged);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  TRIGGER_TYPES,
  COUNT_DIRECTION,
  TRIGGER_EVENTS,
  // Registration
  registerTimeTrigger,
  registerPlayerCountTrigger,
  unregisterTrigger,
  // Queries
  getTrigger,
  getAllTriggers,
  getEnabledTriggers,
  getTriggersByType,
  // Enable/disable
  enableTrigger,
  disableTrigger,
  // Firing
  fireTrigger,
  checkEligibility,
  // Time triggers
  processTimeTriggers,
  // Player-count triggers
  checkPlayerCountTriggers,
  getPreviousPlayerCount,
  // Events
  on,
  off,
  // Testing
  reset
};
