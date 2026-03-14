/**
 * Event Notification Broadcaster
 * Listens to worldEventService lifecycle events and broadcasts
 * notifications to all connected players via globalBroadcastService.
 *
 * Handles: event_started, event_ending, event_completed, event_cancelled
 */

const worldEventSvc = require('./worldEventService');
const globalBroadcastSvc = require('./globalBroadcastService');

// Notification message types
const NOTIFICATION_TYPES = {
  EVENT_STARTED:   'world_event_started',
  EVENT_ENDING:    'world_event_ending',
  EVENT_COMPLETED: 'world_event_completed',
  EVENT_CANCELLED: 'world_event_cancelled'
};

// Whether the broadcaster is currently listening
let active = false;

// Internal listeners (stored so they can be removed on stop)
let _handlers = {};

// Statistics
let stats = {
  notificationsSent: 0,
  byType: {}
};

// ==========================================
// Formatters
// ==========================================

/**
 * Build a notification message object for a world event lifecycle change.
 * @param {string} notificationType - One of NOTIFICATION_TYPES values
 * @param {Object} event - World event object from worldEventService
 * @returns {Object} Message payload suitable for broadcastToAll
 */
function buildNotification(notificationType, event) {
  const base = {
    type: notificationType,
    eventId: event.id,
    eventType: event.type,
    name: event.name,
    description: event.description,
    timestamp: Date.now()
  };

  if (notificationType === NOTIFICATION_TYPES.EVENT_STARTED) {
    base.durationMs = event.durationMs;
    base.affectedRegions = event.affectedRegions || null;
    base.effects = event.effects || {};
  }

  if (notificationType === NOTIFICATION_TYPES.EVENT_ENDING) {
    base.endsAt = event.endsAt || null;
  }

  return base;
}

/**
 * Send a notification and update stats.
 * @param {string} notificationType
 * @param {Object} event
 * @returns {Object} broadcast result
 */
function _notify(notificationType, event) {
  const message = buildNotification(notificationType, event);
  const result = globalBroadcastSvc.broadcastToAll(message);

  stats.notificationsSent++;
  stats.byType[notificationType] = (stats.byType[notificationType] || 0) + 1;

  return result;
}

// ==========================================
// Lifecycle event handlers
// ==========================================

function _onEventStarted(data) {
  if (data && data.event) {
    _notify(NOTIFICATION_TYPES.EVENT_STARTED, data.event);
  }
}

function _onEventEnding(data) {
  if (data && data.event) {
    _notify(NOTIFICATION_TYPES.EVENT_ENDING, data.event);
  }
}

function _onEventCompleted(data) {
  if (data && data.event) {
    _notify(NOTIFICATION_TYPES.EVENT_COMPLETED, data.event);
  }
}

function _onEventCancelled(data) {
  if (data && data.event) {
    _notify(NOTIFICATION_TYPES.EVENT_CANCELLED, data.event);
  }
}

// ==========================================
// Start / Stop
// ==========================================

/**
 * Start listening to worldEventService and broadcasting notifications.
 * Safe to call multiple times (idempotent).
 */
function start() {
  if (active) return;

  _handlers = {
    [worldEventSvc.WORLD_EVENT_EVENTS.EVENT_STARTED]:   _onEventStarted,
    [worldEventSvc.WORLD_EVENT_EVENTS.EVENT_ENDING]:    _onEventEnding,
    [worldEventSvc.WORLD_EVENT_EVENTS.EVENT_COMPLETED]: _onEventCompleted,
    [worldEventSvc.WORLD_EVENT_EVENTS.EVENT_CANCELLED]: _onEventCancelled
  };

  for (const [event, handler] of Object.entries(_handlers)) {
    worldEventSvc.on(event, handler);
  }

  active = true;
}

/**
 * Stop listening. Notifications will no longer be broadcast.
 * Safe to call when already stopped (idempotent).
 */
function stop() {
  if (!active) return;

  for (const [event, handler] of Object.entries(_handlers)) {
    worldEventSvc.off(event, handler);
  }

  _handlers = {};
  active = false;
}

/**
 * Whether the broadcaster is currently active.
 * @returns {boolean}
 */
function isActive() {
  return active;
}

/**
 * Get notification statistics.
 * @returns {Object}
 */
function getStats() {
  return {
    notificationsSent: stats.notificationsSent,
    byType: { ...stats.byType }
  };
}

/**
 * Reset statistics and stop the broadcaster.
 * Primarily for testing.
 */
function reset() {
  stop();
  stats = { notificationsSent: 0, byType: {} };
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  NOTIFICATION_TYPES,
  buildNotification,
  start,
  stop,
  isActive,
  getStats,
  reset
};
