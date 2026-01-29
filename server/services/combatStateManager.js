/**
 * Combat State Manager
 * Manages combat state transitions, turn management, and combat lifecycle
 * Builds on top of combatInitiationService for comprehensive combat tracking
 */

const combatInitiationService = require('./combatInitiationService');

/**
 * Combat states - extended from initiation service
 */
const COMBAT_STATES = {
  ...combatInitiationService.COMBAT_STATES,
  WAITING_FOR_ACTION: 'waiting_for_action',
  PROCESSING_ACTION: 'processing_action',
  PAUSED: 'paused'
};

/**
 * Turn results
 */
const TURN_RESULTS = {
  SUCCESS: 'success',
  NOT_YOUR_TURN: 'not_your_turn',
  COMBAT_NOT_FOUND: 'combat_not_found',
  COMBAT_ENDED: 'combat_ended',
  INVALID_ACTION: 'invalid_action'
};

/**
 * Combat end reasons
 */
const END_REASONS = {
  PLAYER_VICTORY: 'player_victory',
  PLAYER_DEFEATED: 'player_defeated',
  PLAYER_FLED: 'player_fled',
  NPC_FLED: 'npc_fled',
  TIMEOUT: 'timeout',
  DISCONNECT: 'disconnect',
  ADMIN_END: 'admin_end'
};

/**
 * Combat state event types - extended
 */
const STATE_EVENTS = {
  STATE_CHANGED: 'state_changed',
  TURN_STARTED: 'turn_started',
  TURN_ENDED: 'turn_ended',
  ACTION_QUEUED: 'action_queued',
  ACTION_PROCESSED: 'action_processed',
  HEALTH_CHANGED: 'health_changed',
  MANA_CHANGED: 'mana_changed',
  COMBAT_TIMEOUT_WARNING: 'combat_timeout_warning'
};

/**
 * Default combat configuration
 */
const COMBAT_CONFIG = {
  turnTimeoutMs: 60000, // 60 seconds per turn
  maxTurns: 100, // Maximum turns before timeout
  timeoutWarningMs: 10000, // Warning 10 seconds before timeout
  autoEndOnDisconnect: true
};

/**
 * Action queue for each combat
 * @type {Map<string, Array<Object>>}
 */
const actionQueues = new Map();

/**
 * Turn timers for each combat
 * @type {Map<string, Object>}
 */
const turnTimers = new Map();

/**
 * State change history for each combat
 * @type {Map<string, Array<Object>>}
 */
const stateHistory = new Map();

/**
 * State event listeners
 * @type {Map<string, Array<Function>>}
 */
const stateEventListeners = new Map();

/**
 * Combat configuration overrides
 * @type {Map<string, Object>}
 */
const combatConfigs = new Map();

/**
 * Emit a state event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitStateEvent(event, data) {
  const listeners = stateEventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[CombatStateManager] Event listener error:`, error);
    }
  }
}

/**
 * Register a state event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function onStateEvent(event, callback) {
  if (!stateEventListeners.has(event)) {
    stateEventListeners.set(event, []);
  }
  stateEventListeners.get(event).push(callback);
}

/**
 * Remove a state event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function offStateEvent(event, callback) {
  const listeners = stateEventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Record a state change in history
 * @param {string} combatId - Combat ID
 * @param {string} fromState - Previous state
 * @param {string} toState - New state
 * @param {string} reason - Reason for change
 */
function recordStateChange(combatId, fromState, toState, reason = '') {
  if (!stateHistory.has(combatId)) {
    stateHistory.set(combatId, []);
  }

  const entry = {
    fromState,
    toState,
    reason,
    timestamp: Date.now()
  };

  stateHistory.get(combatId).push(entry);

  emitStateEvent(STATE_EVENTS.STATE_CHANGED, {
    combatId,
    ...entry
  });
}

/**
 * Get state history for a combat
 * @param {string} combatId - Combat ID
 * @returns {Array<Object>} State history
 */
function getStateHistory(combatId) {
  return stateHistory.get(combatId) || [];
}

/**
 * Set combat state
 * @param {string} combatId - Combat ID
 * @param {string} newState - New state
 * @param {string} reason - Reason for state change
 * @returns {Object} Result
 */
function setCombatState(combatId, newState, reason = '') {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  const previousState = combat.state;
  combat.state = newState;

  recordStateChange(combatId, previousState, newState, reason);

  return {
    success: true,
    combatId,
    previousState,
    newState,
    reason
  };
}

/**
 * Get current combat state
 * @param {string} combatId - Combat ID
 * @returns {string|null} Current state or null
 */
function getCombatState(combatId) {
  const combat = combatInitiationService.getCombatById(combatId);
  return combat ? combat.state : null;
}

/**
 * Check if it's a specific participant's turn
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {boolean} True if it's their turn
 */
function isParticipantTurn(combatId, participantType) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return false;
  return combat.currentTurn === participantType;
}

/**
 * Check if it's player's turn
 * @param {string} combatId - Combat ID
 * @param {number} characterId - Character ID
 * @returns {boolean} True if it's the player's turn
 */
function isPlayerTurn(combatId, characterId) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return false;
  if (combat.player.characterId !== characterId) return false;
  return combat.currentTurn === combatInitiationService.PARTICIPANT_TYPES.PLAYER;
}

/**
 * Advance to next turn
 * @param {string} combatId - Combat ID
 * @returns {Object} Result with new turn info
 */
function advanceTurn(combatId) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  if (combat.state === COMBAT_STATES.COMPLETED) {
    return {
      success: false,
      error: 'Combat has ended',
      errorCode: TURN_RESULTS.COMBAT_ENDED
    };
  }

  const previousTurn = combat.currentTurn;
  const previousTurnNumber = combat.turn;

  // Toggle between player and NPC
  if (combat.currentTurn === combatInitiationService.PARTICIPANT_TYPES.PLAYER) {
    combat.currentTurn = combatInitiationService.PARTICIPANT_TYPES.NPC;
  } else {
    combat.currentTurn = combatInitiationService.PARTICIPANT_TYPES.PLAYER;
    combat.turn++; // Increment turn counter when returning to player
  }

  // Emit turn ended event
  emitStateEvent(STATE_EVENTS.TURN_ENDED, {
    combatId,
    turnNumber: previousTurnNumber,
    participant: previousTurn
  });

  // Emit turn started event
  emitStateEvent(STATE_EVENTS.TURN_STARTED, {
    combatId,
    turnNumber: combat.turn,
    participant: combat.currentTurn
  });

  // Check max turns
  const config = getCombatConfig(combatId);
  if (combat.turn > config.maxTurns) {
    endCombatWithReason(combatId, END_REASONS.TIMEOUT, {
      message: 'Combat timed out due to maximum turns reached'
    });
    return {
      success: true,
      combatEnded: true,
      reason: END_REASONS.TIMEOUT
    };
  }

  // Reset turn timer
  resetTurnTimer(combatId);

  return {
    success: true,
    combatId,
    previousTurn,
    currentTurn: combat.currentTurn,
    turnNumber: combat.turn
  };
}

/**
 * Get current turn information
 * @param {string} combatId - Combat ID
 * @returns {Object|null} Turn info or null
 */
function getTurnInfo(combatId) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return null;

  return {
    turnNumber: combat.turn,
    currentTurn: combat.currentTurn,
    isPlayerTurn: combat.currentTurn === combatInitiationService.PARTICIPANT_TYPES.PLAYER,
    playerName: combat.player.characterName,
    npcName: combat.npc.npcName
  };
}

/**
 * Queue an action for processing
 * @param {string} combatId - Combat ID
 * @param {Object} action - Action to queue
 * @returns {Object} Result
 */
function queueAction(combatId, action) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  if (!actionQueues.has(combatId)) {
    actionQueues.set(combatId, []);
  }

  const queuedAction = {
    ...action,
    queuedAt: Date.now(),
    processed: false
  };

  actionQueues.get(combatId).push(queuedAction);

  emitStateEvent(STATE_EVENTS.ACTION_QUEUED, {
    combatId,
    action: queuedAction
  });

  return {
    success: true,
    combatId,
    action: queuedAction,
    queuePosition: actionQueues.get(combatId).length
  };
}

/**
 * Get pending actions for a combat
 * @param {string} combatId - Combat ID
 * @returns {Array<Object>} Pending actions
 */
function getPendingActions(combatId) {
  const queue = actionQueues.get(combatId) || [];
  return queue.filter(a => !a.processed);
}

/**
 * Mark an action as processed
 * @param {string} combatId - Combat ID
 * @param {number} actionIndex - Index of action in queue
 * @param {Object} result - Processing result
 */
function markActionProcessed(combatId, actionIndex, result = {}) {
  const queue = actionQueues.get(combatId);
  if (!queue || !queue[actionIndex]) return;

  queue[actionIndex].processed = true;
  queue[actionIndex].processedAt = Date.now();
  queue[actionIndex].result = result;

  emitStateEvent(STATE_EVENTS.ACTION_PROCESSED, {
    combatId,
    action: queue[actionIndex],
    result
  });
}

/**
 * Clear action queue for a combat
 * @param {string} combatId - Combat ID
 */
function clearActionQueue(combatId) {
  actionQueues.delete(combatId);
}

/**
 * Update participant health
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @param {number} newHealth - New health value
 * @returns {Object} Result
 */
function updateHealth(combatId, participantType, newHealth) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  const participant = participantType === 'player' ? combat.player : combat.npc;
  const previousHealth = participant.currentHealth;
  participant.currentHealth = Math.max(0, Math.min(newHealth, participant.maxHealth));

  emitStateEvent(STATE_EVENTS.HEALTH_CHANGED, {
    combatId,
    participantType,
    previousHealth,
    newHealth: participant.currentHealth,
    maxHealth: participant.maxHealth,
    damage: previousHealth - participant.currentHealth
  });

  // Check for death
  if (participant.currentHealth <= 0) {
    const endReason = participantType === 'player'
      ? END_REASONS.PLAYER_DEFEATED
      : END_REASONS.PLAYER_VICTORY;

    return {
      success: true,
      combatEnded: true,
      reason: endReason,
      previousHealth,
      newHealth: participant.currentHealth
    };
  }

  return {
    success: true,
    combatId,
    participantType,
    previousHealth,
    newHealth: participant.currentHealth
  };
}

/**
 * Update participant mana
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @param {number} newMana - New mana value
 * @returns {Object} Result
 */
function updateMana(combatId, participantType, newMana) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  const participant = participantType === 'player' ? combat.player : combat.npc;
  if (participant.currentMana === undefined) {
    // NPC may not have mana
    return { success: true, combatId, message: 'Participant has no mana' };
  }

  const previousMana = participant.currentMana;
  participant.currentMana = Math.max(0, Math.min(newMana, participant.maxMana));

  emitStateEvent(STATE_EVENTS.MANA_CHANGED, {
    combatId,
    participantType,
    previousMana,
    newMana: participant.currentMana,
    maxMana: participant.maxMana
  });

  return {
    success: true,
    combatId,
    participantType,
    previousMana,
    newMana: participant.currentMana
  };
}

/**
 * Get participant stats
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {Object|null} Participant stats or null
 */
function getParticipantStats(combatId, participantType) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return null;

  const participant = participantType === 'player' ? combat.player : combat.npc;

  return {
    currentHealth: participant.currentHealth,
    maxHealth: participant.maxHealth,
    currentMana: participant.currentMana,
    maxMana: participant.maxMana,
    stats: { ...participant.stats },
    healthPercent: Math.round((participant.currentHealth / participant.maxHealth) * 100),
    manaPercent: participant.maxMana
      ? Math.round((participant.currentMana / participant.maxMana) * 100)
      : null
  };
}

/**
 * Add entry to combat log
 * @param {string} combatId - Combat ID
 * @param {Object} entry - Log entry
 * @returns {Object} Result
 */
function addLogEntry(combatId, entry) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: TURN_RESULTS.COMBAT_NOT_FOUND
    };
  }

  const logEntry = {
    turn: combat.turn,
    timestamp: Date.now(),
    ...entry
  };

  combat.log.push(logEntry);

  return {
    success: true,
    combatId,
    entry: logEntry,
    logLength: combat.log.length
  };
}

/**
 * Get combat log
 * @param {string} combatId - Combat ID
 * @param {number} limit - Max entries to return (0 for all)
 * @returns {Array<Object>} Log entries
 */
function getCombatLog(combatId, limit = 0) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return [];

  if (limit > 0) {
    return combat.log.slice(-limit);
  }
  return [...combat.log];
}

/**
 * Get combat configuration
 * @param {string} combatId - Combat ID
 * @returns {Object} Combat config
 */
function getCombatConfig(combatId) {
  return {
    ...COMBAT_CONFIG,
    ...(combatConfigs.get(combatId) || {})
  };
}

/**
 * Set combat configuration override
 * @param {string} combatId - Combat ID
 * @param {Object} config - Config overrides
 */
function setCombatConfig(combatId, config) {
  const current = combatConfigs.get(combatId) || {};
  combatConfigs.set(combatId, { ...current, ...config });
}

/**
 * Start turn timer for a combat
 * @param {string} combatId - Combat ID
 */
function startTurnTimer(combatId) {
  const config = getCombatConfig(combatId);

  // Clear existing timer
  clearTurnTimer(combatId);

  // Set warning timer
  const warningTimer = setTimeout(() => {
    emitStateEvent(STATE_EVENTS.COMBAT_TIMEOUT_WARNING, {
      combatId,
      timeRemaining: config.timeoutWarningMs
    });
  }, config.turnTimeoutMs - config.timeoutWarningMs);

  // Set timeout timer
  const timeoutTimer = setTimeout(() => {
    const combat = combatInitiationService.getCombatById(combatId);
    if (combat && combat.state !== COMBAT_STATES.COMPLETED) {
      // Auto-advance turn on timeout
      advanceTurn(combatId);
    }
  }, config.turnTimeoutMs);

  turnTimers.set(combatId, {
    warningTimer,
    timeoutTimer,
    startedAt: Date.now()
  });
}

/**
 * Clear turn timer for a combat
 * @param {string} combatId - Combat ID
 */
function clearTurnTimer(combatId) {
  const timers = turnTimers.get(combatId);
  if (timers) {
    clearTimeout(timers.warningTimer);
    clearTimeout(timers.timeoutTimer);
    turnTimers.delete(combatId);
  }
}

/**
 * Reset turn timer (restart for current turn)
 * @param {string} combatId - Combat ID
 */
function resetTurnTimer(combatId) {
  startTurnTimer(combatId);
}

/**
 * Get remaining turn time
 * @param {string} combatId - Combat ID
 * @returns {number} Milliseconds remaining, or -1 if no timer
 */
function getTurnTimeRemaining(combatId) {
  const timers = turnTimers.get(combatId);
  if (!timers) return -1;

  const config = getCombatConfig(combatId);
  const elapsed = Date.now() - timers.startedAt;
  return Math.max(0, config.turnTimeoutMs - elapsed);
}

/**
 * End combat with a specific reason
 * @param {string} combatId - Combat ID
 * @param {string} reason - End reason
 * @param {Object} result - Result data
 * @returns {Object} End result
 */
function endCombatWithReason(combatId, reason, result = {}) {
  // Clear timers
  clearTurnTimer(combatId);

  // Clear action queue
  clearActionQueue(combatId);

  // Use initiation service to end combat
  return combatInitiationService.endCombat(combatId, reason, result);
}

/**
 * Handle player disconnect
 * @param {number} characterId - Character ID
 * @returns {Object|null} Result if character was in combat
 */
function handlePlayerDisconnect(characterId) {
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) return null;

  const config = getCombatConfig(combat.id);
  if (config.autoEndOnDisconnect) {
    return endCombatWithReason(combat.id, END_REASONS.DISCONNECT, {
      message: `${combat.player.characterName} disconnected from combat`
    });
  }

  return {
    success: true,
    combatId: combat.id,
    message: 'Player disconnected but combat continues'
  };
}

/**
 * Get full combat status summary
 * @param {string} combatId - Combat ID
 * @returns {Object|null} Full status or null
 */
function getCombatStatus(combatId) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) return null;

  return {
    id: combat.id,
    state: combat.state,
    locationId: combat.locationId,
    turn: getTurnInfo(combatId),
    player: getParticipantStats(combatId, 'player'),
    npc: getParticipantStats(combatId, 'npc'),
    pendingActions: getPendingActions(combatId).length,
    timeRemaining: getTurnTimeRemaining(combatId),
    logEntries: combat.log.length,
    startedAt: combat.startedAt,
    duration: Date.now() - combat.startedAt
  };
}

/**
 * Get all active combat statuses
 * @returns {Array<Object>} Array of combat statuses
 */
function getAllCombatStatuses() {
  const combats = combatInitiationService.getActiveCombats();
  return combats.map(c => getCombatStatus(c.id)).filter(Boolean);
}

/**
 * Format combat status for display
 * @param {string} combatId - Combat ID
 * @returns {string} Formatted status string
 */
function formatCombatStatusDisplay(combatId) {
  const status = getCombatStatus(combatId);
  if (!status) return 'No active combat.';

  const turnIndicator = status.turn.isPlayerTurn ? 'YOUR TURN' : `${status.turn.npcName}'s turn`;
  const healthBar = (current, max) => {
    const percent = Math.round((current / max) * 100);
    const bars = Math.round(percent / 10);
    return `[${'█'.repeat(bars)}${'░'.repeat(10 - bars)}] ${current}/${max}`;
  };

  const lines = [
    `╔════════════════════════════════════════╗`,
    `║            COMBAT - Turn ${status.turn.turnNumber.toString().padStart(3, ' ')}          ║`,
    `╠════════════════════════════════════════╣`,
    `║  ${turnIndicator.padEnd(36)} ║`,
    `╠════════════════════════════════════════╣`,
    `║  ${status.turn.playerName.substring(0, 20).padEnd(20)}                   ║`,
    `║  HP: ${healthBar(status.player.currentHealth, status.player.maxHealth).padEnd(32)} ║`,
    status.player.manaPercent !== null
      ? `║  MP: ${healthBar(status.player.currentMana, status.player.maxMana).padEnd(32)} ║`
      : null,
    `╠════════════════════════════════════════╣`,
    `║  ${status.turn.npcName.substring(0, 20).padEnd(20)}                   ║`,
    `║  HP: ${healthBar(status.npc.currentHealth, status.npc.maxHealth).padEnd(32)} ║`,
    `╠════════════════════════════════════════╣`,
    `║  Commands: attack, defend, flee, use   ║`,
    `╚════════════════════════════════════════╝`
  ].filter(Boolean);

  return lines.join('\n');
}

/**
 * Get manager statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    ...combatInitiationService.getStats(),
    actionQueues: actionQueues.size,
    turnTimers: turnTimers.size,
    stateHistories: stateHistory.size,
    configOverrides: combatConfigs.size
  };
}

/**
 * Reset all state manager data
 * Used for testing
 */
function reset() {
  // Clear all timers
  for (const [combatId] of turnTimers) {
    clearTurnTimer(combatId);
  }

  actionQueues.clear();
  turnTimers.clear();
  stateHistory.clear();
  stateEventListeners.clear();
  combatConfigs.clear();

  // Also reset initiation service
  combatInitiationService.reset();
}

/**
 * Initialize combat state manager
 * Sets up listeners on initiation service events
 */
function initialize() {
  // Listen for combat initiated events to set up state tracking
  combatInitiationService.on(combatInitiationService.COMBAT_EVENTS.COMBAT_INITIATED, (data) => {
    // Initialize action queue
    actionQueues.set(data.combatId, []);

    // Initialize state history
    stateHistory.set(data.combatId, [{
      fromState: null,
      toState: COMBAT_STATES.ACTIVE,
      reason: 'combat_initiated',
      timestamp: Date.now()
    }]);

    // Start turn timer
    startTurnTimer(data.combatId);
  });

  // Listen for combat ended events to clean up
  combatInitiationService.on(combatInitiationService.COMBAT_EVENTS.COMBAT_ENDED, (data) => {
    clearTurnTimer(data.combatId);
    // Keep state history for a short period for debugging
    // In production, would clean up after delay
  });
}

// Initialize on module load
initialize();

module.exports = {
  // Constants
  COMBAT_STATES,
  TURN_RESULTS,
  END_REASONS,
  STATE_EVENTS,
  COMBAT_CONFIG,

  // State management
  setCombatState,
  getCombatState,
  getStateHistory,

  // Turn management
  isParticipantTurn,
  isPlayerTurn,
  advanceTurn,
  getTurnInfo,

  // Action queue
  queueAction,
  getPendingActions,
  markActionProcessed,
  clearActionQueue,

  // Participant updates
  updateHealth,
  updateMana,
  getParticipantStats,

  // Combat log
  addLogEntry,
  getCombatLog,

  // Configuration
  getCombatConfig,
  setCombatConfig,

  // Turn timers
  startTurnTimer,
  clearTurnTimer,
  resetTurnTimer,
  getTurnTimeRemaining,

  // Combat lifecycle
  endCombatWithReason,
  handlePlayerDisconnect,

  // Status
  getCombatStatus,
  getAllCombatStatuses,
  formatCombatStatusDisplay,

  // Events
  onStateEvent,
  offStateEvent,

  // Utilities
  getStats,
  reset,
  initialize
};
