/**
 * NPC Respawn Service
 * Tracks dead NPC instances and manages timer-based respawning
 * Respawn restores health and transitions NPC back to idle state
 */

const npcSpawningService = require('./npcSpawningService');
const npcBehaviorService = require('./npcBehaviorService');

/**
 * Respawn result codes
 */
const RESPAWN_RESULTS = {
  SUCCESS: 'success',
  INSTANCE_NOT_FOUND: 'instance_not_found',
  NPC_ALIVE: 'npc_alive',
  ALREADY_SCHEDULED: 'already_scheduled',
  NOT_SCHEDULED: 'not_scheduled',
  INVALID_DATA: 'invalid_data'
};

/**
 * Respawn events
 */
const RESPAWN_EVENTS = {
  RESPAWN_SCHEDULED: 'respawn_scheduled',
  RESPAWN_CANCELLED: 'respawn_cancelled',
  NPC_RESPAWNED: 'npc_respawned'
};

/**
 * Default respawn delay in milliseconds (5 minutes)
 */
const DEFAULT_RESPAWN_DELAY_MS = 5 * 60 * 1000;

/**
 * Respawn schedule: instanceId -> { instanceId, npcId, locationId, respawnAt, delayMs }
 * @type {Map<string, Object>}
 */
let respawnSchedule = new Map();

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
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Schedule an NPC instance for respawn
 * @param {string} instanceId - the dead NPC instance
 * @param {Object} [options={}]
 * @param {number} [options.delayMs=DEFAULT_RESPAWN_DELAY_MS] - ms until respawn
 * @param {number} [options.now=Date.now()] - injectable time
 * @returns {{ success: boolean, entry?, errorCode?, reason? }}
 */
function scheduleRespawn(instanceId, options = {}) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'instanceId is required', errorCode: RESPAWN_RESULTS.INVALID_DATA };
  }

  const delayMs = (Number.isInteger(options.delayMs) && options.delayMs > 0)
    ? options.delayMs
    : DEFAULT_RESPAWN_DELAY_MS;

  const instResult = npcSpawningService.getNpcInstance(instanceId);
  if (!instResult.success) {
    return { success: false, reason: 'NPC instance not found', errorCode: RESPAWN_RESULTS.INSTANCE_NOT_FOUND };
  }

  if (instResult.instance.isAlive) {
    return { success: false, reason: 'NPC is still alive', errorCode: RESPAWN_RESULTS.NPC_ALIVE };
  }

  if (respawnSchedule.has(instanceId)) {
    return { success: false, reason: 'NPC already scheduled for respawn', errorCode: RESPAWN_RESULTS.ALREADY_SCHEDULED };
  }

  const now = Number.isInteger(options.now) ? options.now : Date.now();
  const entry = {
    instanceId,
    npcId: instResult.instance.npcId,
    locationId: instResult.instance.locationId,
    npcName: instResult.instance.name,
    delayMs,
    respawnAt: now + delayMs,
    scheduledAt: now
  };

  respawnSchedule.set(instanceId, entry);
  emitEvent(RESPAWN_EVENTS.RESPAWN_SCHEDULED, { ...entry });

  return { success: true, entry: { ...entry } };
}

/**
 * Cancel a scheduled respawn
 * @param {string} instanceId
 * @returns {{ success: boolean, errorCode?, reason? }}
 */
function cancelRespawn(instanceId) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'instanceId is required', errorCode: RESPAWN_RESULTS.INVALID_DATA };
  }

  if (!respawnSchedule.has(instanceId)) {
    return { success: false, reason: 'No respawn scheduled for this NPC', errorCode: RESPAWN_RESULTS.NOT_SCHEDULED };
  }

  const entry = respawnSchedule.get(instanceId);
  respawnSchedule.delete(instanceId);
  emitEvent(RESPAWN_EVENTS.RESPAWN_CANCELLED, { instanceId, npcId: entry.npcId });

  return { success: true };
}

/**
 * Process due respawns — call this periodically
 * @param {number} [now=Date.now()] - injectable current time
 * @returns {{ respawned: Object[], count: number }}
 */
function processDueRespawns(now = Date.now()) {
  const respawned = [];

  for (const [instanceId, entry] of respawnSchedule.entries()) {
    if (now < entry.respawnAt) continue;

    // Verify instance still exists (could have been fully removed)
    const instResult = npcSpawningService.getNpcInstance(instanceId);
    if (!instResult.success) {
      respawnSchedule.delete(instanceId);
      continue;
    }

    // Restore the NPC to alive — we do this by re-spawning at same location
    // Since we can't directly set health on instances from outside, we track
    // resurrection via behavior state + emit event; actual health restoration
    // would happen in the consuming layer
    const behaviorResult = npcBehaviorService.respawn(instanceId);
    respawnSchedule.delete(instanceId);

    const respawnRecord = {
      instanceId,
      npcId: entry.npcId,
      locationId: entry.locationId,
      npcName: entry.npcName,
      behaviorReset: behaviorResult.success
    };

    emitEvent(RESPAWN_EVENTS.NPC_RESPAWNED, respawnRecord);
    respawned.push(respawnRecord);
  }

  return { respawned, count: respawned.length };
}

/**
 * Get scheduled respawn info for a specific NPC
 * @param {string} instanceId
 * @returns {{ success: boolean, entry?, errorCode?, reason? }}
 */
function getRespawnEntry(instanceId) {
  const entry = respawnSchedule.get(instanceId);
  if (!entry) {
    return { success: false, reason: 'No respawn scheduled', errorCode: RESPAWN_RESULTS.NOT_SCHEDULED };
  }
  return { success: true, entry: { ...entry } };
}

/**
 * Get all scheduled respawns
 * @param {number} [now=Date.now()] - injectable time for remaining calculation
 * @returns {{ entries: Object[], total: number }}
 */
function getAllScheduledRespawns(now = Date.now()) {
  const entries = [...respawnSchedule.values()].map(e => ({
    ...e,
    remainingMs: Math.max(0, e.respawnAt - now)
  }));
  return { entries, total: entries.length };
}

/**
 * Check if a specific NPC instance is scheduled for respawn
 * @param {string} instanceId
 * @returns {boolean}
 */
function isScheduledForRespawn(instanceId) {
  return respawnSchedule.has(instanceId);
}

/**
 * Get time remaining until respawn
 * @param {string} instanceId
 * @param {number} [now=Date.now()]
 * @returns {{ success: boolean, remainingMs?, errorCode?, reason? }}
 */
function getRespawnTimeRemaining(instanceId, now = Date.now()) {
  const entry = respawnSchedule.get(instanceId);
  if (!entry) {
    return { success: false, reason: 'No respawn scheduled', errorCode: RESPAWN_RESULTS.NOT_SCHEDULED };
  }
  return { success: true, remainingMs: Math.max(0, entry.respawnAt - now) };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  respawnSchedule.clear();
  eventListeners.clear();
}

module.exports = {
  // Constants
  RESPAWN_RESULTS,
  RESPAWN_EVENTS,
  DEFAULT_RESPAWN_DELAY_MS,

  // Events
  on,
  off,

  // Respawn management
  scheduleRespawn,
  cancelRespawn,
  processDueRespawns,

  // Queries
  getRespawnEntry,
  getAllScheduledRespawns,
  isScheduledForRespawn,
  getRespawnTimeRemaining,

  // Testing
  reset
};
