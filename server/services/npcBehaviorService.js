/**
 * NPC Behavior State Machine Service
 * Manages NPC states: idle, patrol, combat
 * Handles state transitions with validation and event emission
 */

/**
 * NPC behavior states
 */
const NPC_STATES = {
  IDLE: 'idle',
  PATROL: 'patrol',
  COMBAT: 'combat',
  FLEEING: 'fleeing',
  DEAD: 'dead'
};

const VALID_NPC_STATES = Object.values(NPC_STATES);

/**
 * Valid state transitions
 * Key: current state, Value: Set of states that can be transitioned to
 */
const VALID_TRANSITIONS = {
  [NPC_STATES.IDLE]: new Set([NPC_STATES.PATROL, NPC_STATES.COMBAT, NPC_STATES.DEAD]),
  [NPC_STATES.PATROL]: new Set([NPC_STATES.IDLE, NPC_STATES.COMBAT, NPC_STATES.DEAD]),
  [NPC_STATES.COMBAT]: new Set([NPC_STATES.IDLE, NPC_STATES.FLEEING, NPC_STATES.DEAD]),
  [NPC_STATES.FLEEING]: new Set([NPC_STATES.IDLE, NPC_STATES.COMBAT, NPC_STATES.DEAD]),
  [NPC_STATES.DEAD]: new Set([NPC_STATES.IDLE]) // respawn only
};

/**
 * Behavior result codes
 */
const BEHAVIOR_RESULTS = {
  SUCCESS: 'success',
  INSTANCE_NOT_FOUND: 'instance_not_found',
  INVALID_STATE: 'invalid_state',
  INVALID_TRANSITION: 'invalid_transition',
  INVALID_DATA: 'invalid_data'
};

/**
 * Behavior events
 */
const BEHAVIOR_EVENTS = {
  STATE_CHANGED: 'state_changed',
  PATROL_STARTED: 'patrol_started',
  PATROL_STOPPED: 'patrol_stopped',
  COMBAT_ENTERED: 'combat_entered',
  COMBAT_EXITED: 'combat_exited',
  NPC_DIED: 'npc_died',
  NPC_FLED: 'npc_fled'
};

/**
 * NPC behavior state storage: instanceId -> behaviorState
 * @type {Map<string, Object>}
 */
let behaviorStates = new Map();

/**
 * Patrol route storage: instanceId -> locationId[]
 * @type {Map<string, string[]>}
 */
let patrolRoutes = new Map();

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

function getOrCreateState(instanceId) {
  if (!behaviorStates.has(instanceId)) {
    behaviorStates.set(instanceId, {
      instanceId,
      state: NPC_STATES.IDLE,
      previousState: null,
      combatTargetId: null,
      patrolIndex: 0,
      stateChangedAt: Date.now()
    });
  }
  return behaviorStates.get(instanceId);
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
 * Get the current behavior state for an NPC instance
 * @param {string} instanceId
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function getState(instanceId) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'Invalid instanceId', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }
  const s = getOrCreateState(instanceId);
  return { success: true, state: { ...s } };
}

/**
 * Transition an NPC to a new state
 * @param {string} instanceId
 * @param {string} newState - target state
 * @param {Object} [options={}]
 * @param {number} [options.now=Date.now()]
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function transitionState(instanceId, newState, options = {}) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'Invalid instanceId', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }
  if (!VALID_NPC_STATES.includes(newState)) {
    return { success: false, reason: `Invalid state: ${newState}`, errorCode: BEHAVIOR_RESULTS.INVALID_STATE };
  }

  const s = getOrCreateState(instanceId);
  const allowed = VALID_TRANSITIONS[s.state];
  if (!allowed || !allowed.has(newState)) {
    return {
      success: false,
      reason: `Cannot transition from ${s.state} to ${newState}`,
      errorCode: BEHAVIOR_RESULTS.INVALID_TRANSITION
    };
  }

  const now = Number.isInteger(options.now) ? options.now : Date.now();
  const previousState = s.state;
  s.previousState = previousState;
  s.state = newState;
  s.stateChangedAt = now;

  // Clear combat target when leaving combat
  if (previousState === NPC_STATES.COMBAT && newState !== NPC_STATES.COMBAT) {
    s.combatTargetId = null;
  }

  emitEvent(BEHAVIOR_EVENTS.STATE_CHANGED, {
    instanceId,
    from: previousState,
    to: newState,
    state: { ...s }
  });

  // Emit specific events
  if (newState === NPC_STATES.COMBAT) {
    emitEvent(BEHAVIOR_EVENTS.COMBAT_ENTERED, { instanceId, state: { ...s } });
  } else if (previousState === NPC_STATES.COMBAT) {
    emitEvent(BEHAVIOR_EVENTS.COMBAT_EXITED, { instanceId, state: { ...s } });
  }
  if (newState === NPC_STATES.DEAD) {
    emitEvent(BEHAVIOR_EVENTS.NPC_DIED, { instanceId, state: { ...s } });
  }
  if (newState === NPC_STATES.FLEEING) {
    emitEvent(BEHAVIOR_EVENTS.NPC_FLED, { instanceId, state: { ...s } });
  }
  if (newState === NPC_STATES.PATROL) {
    emitEvent(BEHAVIOR_EVENTS.PATROL_STARTED, { instanceId, state: { ...s } });
  }
  if (previousState === NPC_STATES.PATROL && newState !== NPC_STATES.PATROL) {
    emitEvent(BEHAVIOR_EVENTS.PATROL_STOPPED, { instanceId, state: { ...s } });
  }

  return { success: true, state: { ...s } };
}

/**
 * Set NPC to idle state (valid from patrol, combat only)
 * @param {string} instanceId
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function setIdle(instanceId) {
  return transitionState(instanceId, NPC_STATES.IDLE);
}

/**
 * Start patrolling — assign patrol route and transition to patrol state
 * @param {string} instanceId
 * @param {string[]} route - ordered list of locationIds to patrol
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function startPatrol(instanceId, route) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'Invalid instanceId', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }
  if (!Array.isArray(route) || route.length < 2) {
    return { success: false, reason: 'Patrol route must have at least 2 locations', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }
  if (!route.every(loc => typeof loc === 'string' && loc.trim())) {
    return { success: false, reason: 'All patrol locations must be non-empty strings', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }

  const result = transitionState(instanceId, NPC_STATES.PATROL);
  if (!result.success) return result;

  patrolRoutes.set(instanceId, route.map(l => l.trim()));
  const s = behaviorStates.get(instanceId);
  if (s) s.patrolIndex = 0;

  return { success: true, state: { ...behaviorStates.get(instanceId) } };
}

/**
 * Advance NPC to next patrol location
 * @param {string} instanceId
 * @returns {{ success: boolean, nextLocation?, errorCode?, reason? }}
 */
function advancePatrol(instanceId) {
  if (!instanceId || typeof instanceId !== 'string') {
    return { success: false, reason: 'Invalid instanceId', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }

  const s = behaviorStates.get(instanceId);
  if (!s || s.state !== NPC_STATES.PATROL) {
    return { success: false, reason: 'NPC is not patrolling', errorCode: BEHAVIOR_RESULTS.INVALID_TRANSITION };
  }

  const route = patrolRoutes.get(instanceId);
  if (!route || route.length === 0) {
    return { success: false, reason: 'No patrol route set', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }

  s.patrolIndex = (s.patrolIndex + 1) % route.length;
  const nextLocation = route[s.patrolIndex];
  return { success: true, nextLocation, patrolIndex: s.patrolIndex };
}

/**
 * Get the current patrol location for an NPC
 * @param {string} instanceId
 * @returns {{ success: boolean, currentLocation?, errorCode?, reason? }}
 */
function getCurrentPatrolLocation(instanceId) {
  const s = behaviorStates.get(instanceId);
  if (!s || s.state !== NPC_STATES.PATROL) {
    return { success: false, reason: 'NPC is not patrolling', errorCode: BEHAVIOR_RESULTS.INVALID_TRANSITION };
  }
  const route = patrolRoutes.get(instanceId);
  if (!route) return { success: false, reason: 'No patrol route', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  return { success: true, currentLocation: route[s.patrolIndex], patrolIndex: s.patrolIndex };
}

/**
 * Enter combat with a target
 * @param {string} instanceId
 * @param {number|string} targetId - character or NPC instance being targeted
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function enterCombat(instanceId, targetId) {
  if (targetId === undefined || targetId === null) {
    return { success: false, reason: 'targetId is required', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }

  const result = transitionState(instanceId, NPC_STATES.COMBAT);
  if (!result.success) return result;

  const s = behaviorStates.get(instanceId);
  if (s) s.combatTargetId = targetId;

  return { success: true, state: { ...s } };
}

/**
 * Exit combat (returns to idle)
 * @param {string} instanceId
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function exitCombat(instanceId) {
  return transitionState(instanceId, NPC_STATES.IDLE);
}

/**
 * Mark NPC as dead
 * @param {string} instanceId
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function markDead(instanceId) {
  return transitionState(instanceId, NPC_STATES.DEAD);
}

/**
 * Respawn NPC — transition from dead to idle
 * @param {string} instanceId
 * @returns {{ success: boolean, state?, errorCode?, reason? }}
 */
function respawn(instanceId) {
  return transitionState(instanceId, NPC_STATES.IDLE);
}

/**
 * Get patrol route for an NPC
 * @param {string} instanceId
 * @returns {{ success: boolean, route?, errorCode?, reason? }}
 */
function getPatrolRoute(instanceId) {
  const route = patrolRoutes.get(instanceId);
  if (!route) {
    return { success: false, reason: 'No patrol route set', errorCode: BEHAVIOR_RESULTS.INVALID_DATA };
  }
  return { success: true, route: [...route] };
}

/**
 * Get all NPC states
 * @returns {{ states: Object[], total: number }}
 */
function getAllStates() {
  const states = [...behaviorStates.values()].map(s => ({ ...s }));
  return { states, total: states.length };
}

/**
 * Get all NPCs in a given state
 * @param {string} state
 * @returns {{ success: boolean, instances?, errorCode?, reason? }}
 */
function getNpcsInState(state) {
  if (!VALID_NPC_STATES.includes(state)) {
    return { success: false, reason: `Invalid state: ${state}`, errorCode: BEHAVIOR_RESULTS.INVALID_STATE };
  }
  const instances = [...behaviorStates.values()]
    .filter(s => s.state === state)
    .map(s => ({ ...s }));
  return { success: true, instances };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  behaviorStates.clear();
  patrolRoutes.clear();
  eventListeners.clear();
}

module.exports = {
  // Constants
  NPC_STATES,
  BEHAVIOR_RESULTS,
  BEHAVIOR_EVENTS,
  VALID_TRANSITIONS,

  // Events
  on,
  off,

  // State management
  getState,
  transitionState,
  setIdle,
  markDead,
  respawn,

  // Patrol
  startPatrol,
  advancePatrol,
  getCurrentPatrolLocation,
  getPatrolRoute,

  // Combat
  enterCombat,
  exitCombat,

  // Queries
  getAllStates,
  getNpcsInState,

  // Testing
  reset
};
