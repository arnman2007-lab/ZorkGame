/**
 * World Event Service
 * Manages server-wide events that affect all players:
 * invasions, weather changes, double XP periods, festivals, etc.
 * Pure in-memory service with event broadcasting.
 */

// World event types
const EVENT_TYPES = {
  INVASION:     'invasion',       // Monster invasion of a region
  WEATHER:      'weather',        // Weather change affecting gameplay
  DOUBLE_XP:    'double_xp',      // Double experience points period
  FESTIVAL:     'festival',       // Town festival with bonuses
  RAID_BOSS:    'raid_boss',      // Powerful boss appears
  MERCHANT:     'merchant',       // Traveling merchant arrives
  PLAGUE:       'plague',         // Disease debuff in region
  BLESSING:     'blessing',       // Divine blessing affecting combat
  CUSTOM:       'custom'          // Custom server event
};

// Event states
const EVENT_STATE = {
  SCHEDULED:  'scheduled',  // Not yet started
  ACTIVE:     'active',     // Currently running
  ENDING:     'ending',     // In final minutes
  COMPLETED:  'completed',  // Finished
  CANCELLED:  'cancelled'   // Cancelled before completion
};

// World event broadcast events
const WORLD_EVENT_EVENTS = {
  EVENT_SCHEDULED:  'world_event_scheduled',
  EVENT_STARTED:    'world_event_started',
  EVENT_UPDATED:    'world_event_updated',
  EVENT_ENDING:     'world_event_ending',
  EVENT_COMPLETED:  'world_event_completed',
  EVENT_CANCELLED:  'world_event_cancelled'
};

let nextEventId = 1;

/**
 * Active/scheduled world events: eventId -> WorldEvent
 * @type {Map<string, Object>}
 */
let worldEvents = new Map();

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

function generateEventId() {
  return `world_event_${nextEventId++}`;
}

/**
 * Get current timestamp
 */
function now() {
  return Date.now();
}

// ==========================================
// Event creation
// ==========================================

/**
 * Create a new world event
 * @param {Object} params
 * @param {string} params.type - EVENT_TYPES constant
 * @param {string} params.name - Display name
 * @param {string} params.description - Description for players
 * @param {number} params.durationMs - Duration in milliseconds
 * @param {number} [params.startTime] - Unix timestamp to start (default: now)
 * @param {Object} [params.effects] - Gameplay effects {xpMultiplier, dropRateModifier, etc.}
 * @param {string[]} [params.affectedRegions] - Region IDs affected (null = global)
 * @param {Object} [params.metadata] - Extra event-specific data
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function createEvent(params) {
  const { type, name, description, durationMs, startTime, effects = {}, affectedRegions = null, metadata = {} } = params || {};

  if (!type || !Object.values(EVENT_TYPES).includes(type)) {
    return { success: false, error: `Invalid event type: ${type}` };
  }
  if (!name || typeof name !== 'string' || !name.trim()) {
    return { success: false, error: 'name is required' };
  }
  if (!description || typeof description !== 'string') {
    return { success: false, error: 'description is required' };
  }
  if (typeof durationMs !== 'number' || durationMs <= 0) {
    return { success: false, error: 'durationMs must be a positive number' };
  }

  const eventStartTime = typeof startTime === 'number' ? startTime : now();
  const endTime = eventStartTime + durationMs;
  const state = eventStartTime <= now() ? EVENT_STATE.ACTIVE : EVENT_STATE.SCHEDULED;

  const event = {
    id: generateEventId(),
    type,
    name: name.trim(),
    description,
    state,
    startTime: eventStartTime,
    endTime,
    durationMs,
    effects,
    affectedRegions,
    metadata,
    createdAt: now()
  };

  worldEvents.set(event.id, event);

  const emitType = state === EVENT_STATE.ACTIVE
    ? WORLD_EVENT_EVENTS.EVENT_STARTED
    : WORLD_EVENT_EVENTS.EVENT_SCHEDULED;

  emitEvent(emitType, { event });

  return { success: true, event };
}

// ==========================================
// Event queries
// ==========================================

/**
 * Get a specific event by ID
 * @param {string} eventId
 * @returns {Object|null}
 */
function getEvent(eventId) {
  return worldEvents.get(eventId) || null;
}

/**
 * Get all active events
 * @returns {Object[]}
 */
function getActiveEvents() {
  const result = [];
  for (const event of worldEvents.values()) {
    if (event.state === EVENT_STATE.ACTIVE || event.state === EVENT_STATE.ENDING) {
      result.push(event);
    }
  }
  return result;
}

/**
 * Get all scheduled (future) events
 * @returns {Object[]}
 */
function getScheduledEvents() {
  const result = [];
  for (const event of worldEvents.values()) {
    if (event.state === EVENT_STATE.SCHEDULED) {
      result.push(event);
    }
  }
  return result;
}

/**
 * Get all events (all states)
 * @returns {Object[]}
 */
function getAllEvents() {
  return Array.from(worldEvents.values());
}

/**
 * Get active events of a specific type
 * @param {string} type
 * @returns {Object[]}
 */
function getActiveEventsByType(type) {
  return getActiveEvents().filter(e => e.type === type);
}

/**
 * Get active events affecting a specific region
 * @param {string} regionId
 * @returns {Object[]}
 */
function getActiveEventsForRegion(regionId) {
  return getActiveEvents().filter(e =>
    e.affectedRegions === null || // global event
    (Array.isArray(e.affectedRegions) && e.affectedRegions.includes(regionId))
  );
}

/**
 * Check if a specific event type is currently active
 * @param {string} type
 * @returns {boolean}
 */
function isEventTypeActive(type) {
  return getActiveEventsByType(type).length > 0;
}

// ==========================================
// Effect aggregation
// ==========================================

/**
 * Get combined effects from all active events (and optionally region-specific)
 * @param {string} [regionId] - Region to check (null = global only)
 * @returns {{xpMultiplier: number, dropRateModifier: number, [key: string]: any}}
 */
function getActiveEffects(regionId = null) {
  const events = regionId
    ? getActiveEventsForRegion(regionId)
    : getActiveEvents();

  const combined = {
    xpMultiplier: 1.0,
    dropRateModifier: 1.0,
    goldModifier: 1.0
  };

  for (const event of events) {
    if (event.effects.xpMultiplier) {
      combined.xpMultiplier *= event.effects.xpMultiplier;
    }
    if (event.effects.dropRateModifier) {
      combined.dropRateModifier *= event.effects.dropRateModifier;
    }
    if (event.effects.goldModifier) {
      combined.goldModifier *= event.effects.goldModifier;
    }
    // Merge any other effects
    for (const [key, value] of Object.entries(event.effects)) {
      if (!['xpMultiplier', 'dropRateModifier', 'goldModifier'].includes(key)) {
        combined[key] = value;
      }
    }
  }

  return combined;
}

// ==========================================
// Event lifecycle
// ==========================================

/**
 * Start a scheduled event immediately
 * @param {string} eventId
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function startEvent(eventId) {
  const event = worldEvents.get(eventId);
  if (!event) return { success: false, error: `Event ${eventId} not found` };
  if (event.state !== EVENT_STATE.SCHEDULED) {
    return { success: false, error: `Event ${eventId} is not in scheduled state (current: ${event.state})` };
  }

  event.state = EVENT_STATE.ACTIVE;
  event.startTime = now();
  event.endTime = event.startTime + event.durationMs;

  emitEvent(WORLD_EVENT_EVENTS.EVENT_STARTED, { event });
  return { success: true, event };
}

/**
 * Mark an event as ending (final minutes warning)
 * @param {string} eventId
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function markEventEnding(eventId) {
  const event = worldEvents.get(eventId);
  if (!event) return { success: false, error: `Event ${eventId} not found` };
  if (event.state !== EVENT_STATE.ACTIVE) {
    return { success: false, error: `Event ${eventId} is not active` };
  }

  event.state = EVENT_STATE.ENDING;
  emitEvent(WORLD_EVENT_EVENTS.EVENT_ENDING, { event });
  return { success: true, event };
}

/**
 * Complete a world event
 * @param {string} eventId
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function completeEvent(eventId) {
  const event = worldEvents.get(eventId);
  if (!event) return { success: false, error: `Event ${eventId} not found` };
  if (event.state === EVENT_STATE.COMPLETED || event.state === EVENT_STATE.CANCELLED) {
    return { success: false, error: `Event ${eventId} is already ${event.state}` };
  }

  event.state = EVENT_STATE.COMPLETED;
  event.completedAt = now();

  emitEvent(WORLD_EVENT_EVENTS.EVENT_COMPLETED, { event });
  return { success: true, event };
}

/**
 * Cancel a world event
 * @param {string} eventId
 * @param {string} [reason]
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function cancelEvent(eventId, reason = '') {
  const event = worldEvents.get(eventId);
  if (!event) return { success: false, error: `Event ${eventId} not found` };
  if (event.state === EVENT_STATE.COMPLETED || event.state === EVENT_STATE.CANCELLED) {
    return { success: false, error: `Event ${eventId} is already ${event.state}` };
  }

  event.state = EVENT_STATE.CANCELLED;
  event.cancelledAt = now();
  event.cancelReason = reason;

  emitEvent(WORLD_EVENT_EVENTS.EVENT_CANCELLED, { event, reason });
  return { success: true, event };
}

/**
 * Update event properties
 * @param {string} eventId
 * @param {Object} updates - Fields to update: {name, description, effects, metadata}
 * @returns {{success: boolean, error?: string, event?: Object}}
 */
function updateEvent(eventId, updates) {
  const event = worldEvents.get(eventId);
  if (!event) return { success: false, error: `Event ${eventId} not found` };
  if (event.state === EVENT_STATE.COMPLETED || event.state === EVENT_STATE.CANCELLED) {
    return { success: false, error: `Cannot update ${event.state} event` };
  }

  const allowed = ['name', 'description', 'effects', 'metadata'];
  for (const key of allowed) {
    if (updates[key] !== undefined) {
      event[key] = updates[key];
    }
  }

  emitEvent(WORLD_EVENT_EVENTS.EVENT_UPDATED, { event, updates });
  return { success: true, event };
}

/**
 * Check and auto-complete events that have passed their end time
 * @returns {Object[]} List of events that were auto-completed
 */
function processExpiredEvents() {
  const currentTime = now();
  const expired = [];

  for (const event of worldEvents.values()) {
    if (
      (event.state === EVENT_STATE.ACTIVE || event.state === EVENT_STATE.ENDING) &&
      currentTime >= event.endTime
    ) {
      event.state = EVENT_STATE.COMPLETED;
      event.completedAt = currentTime;
      emitEvent(WORLD_EVENT_EVENTS.EVENT_COMPLETED, { event });
      expired.push(event);
    }
  }

  return expired;
}

// ==========================================
// Time utilities
// ==========================================

/**
 * Get remaining time for an event in milliseconds
 * @param {string} eventId
 * @returns {number} Remaining ms, or 0 if expired/not found
 */
function getTimeRemaining(eventId) {
  const event = worldEvents.get(eventId);
  if (!event || event.state === EVENT_STATE.COMPLETED || event.state === EVENT_STATE.CANCELLED) {
    return 0;
  }
  return Math.max(0, event.endTime - now());
}

/**
 * Format milliseconds as human-readable duration
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
  if (ms <= 0) return '0 seconds';
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);

  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(' ');
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format an event for player announcement
 * @param {Object} event
 * @returns {string}
 */
function formatEventAnnouncement(event) {
  if (!event) return 'No event information available.';
  const lines = [
    `*** ${event.name.toUpperCase()} ***`,
    event.description
  ];

  if (event.state === EVENT_STATE.ACTIVE || event.state === EVENT_STATE.ENDING) {
    const remaining = getTimeRemaining(event.id);
    lines.push(`Time remaining: ${formatDuration(remaining)}`);
  } else if (event.state === EVENT_STATE.SCHEDULED) {
    const timeUntil = Math.max(0, event.startTime - now());
    lines.push(`Starts in: ${formatDuration(timeUntil)}`);
  }

  if (event.effects) {
    const effectLines = [];
    if (event.effects.xpMultiplier && event.effects.xpMultiplier !== 1) {
      effectLines.push(`  XP: x${event.effects.xpMultiplier}`);
    }
    if (event.effects.dropRateModifier && event.effects.dropRateModifier !== 1) {
      effectLines.push(`  Drop Rate: x${event.effects.dropRateModifier}`);
    }
    if (event.effects.goldModifier && event.effects.goldModifier !== 1) {
      effectLines.push(`  Gold: x${event.effects.goldModifier}`);
    }
    if (effectLines.length > 0) {
      lines.push('Effects:');
      lines.push(...effectLines);
    }
  }

  if (event.affectedRegions) {
    lines.push(`Regions: ${event.affectedRegions.join(', ')}`);
  }

  return lines.join('\n');
}

/**
 * Format list of active events for player display
 * @param {Object[]} events
 * @returns {string}
 */
function formatActiveEventsList(events) {
  if (!events || events.length === 0) {
    return 'No world events are currently active.';
  }

  const lines = ['=== Active World Events ==='];
  for (const event of events) {
    const remaining = getTimeRemaining(event.id);
    const state = event.state === EVENT_STATE.ENDING ? ' [ENDING SOON]' : '';
    lines.push(`\n[${event.type.toUpperCase()}] ${event.name}${state}`);
    lines.push(`  ${event.description}`);
    lines.push(`  Time remaining: ${formatDuration(remaining)}`);
    if (event.affectedRegions) {
      lines.push(`  Regions: ${event.affectedRegions.join(', ')}`);
    }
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
  worldEvents.clear();
  eventListeners.clear();
  nextEventId = 1;
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  EVENT_TYPES,
  EVENT_STATE,
  WORLD_EVENT_EVENTS,
  // Creation
  createEvent,
  // Queries
  getEvent,
  getActiveEvents,
  getScheduledEvents,
  getAllEvents,
  getActiveEventsByType,
  getActiveEventsForRegion,
  isEventTypeActive,
  // Effects
  getActiveEffects,
  // Lifecycle
  startEvent,
  markEventEnding,
  completeEvent,
  cancelEvent,
  updateEvent,
  processExpiredEvents,
  // Time
  getTimeRemaining,
  formatDuration,
  // Formatting
  formatEventAnnouncement,
  formatActiveEventsList,
  // Events
  on,
  off,
  // Testing
  reset
};
