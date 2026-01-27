/**
 * Player Action Queue System
 * Manages queued player actions, rate limiting, and sequential action processing
 */

/**
 * Action types for categorization
 */
const ACTION_TYPES = {
  MOVEMENT: 'movement',
  COMBAT: 'combat',
  ITEM: 'item',
  CHAT: 'chat',
  SKILL: 'skill',
  INTERACTION: 'interaction',
  TRADE: 'trade',
  CRAFT: 'craft',
  QUEST: 'quest',
  SYSTEM: 'system'
};

/**
 * Action priorities (higher = more urgent)
 */
const ACTION_PRIORITIES = {
  CRITICAL: 100,  // System actions, disconnects
  HIGH: 75,       // Combat actions
  NORMAL: 50,     // Most actions
  LOW: 25,        // Non-urgent actions
  BACKGROUND: 0   // Can be delayed
};

/**
 * Action states
 */
const ACTION_STATES = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired'
};

/**
 * Queue events for logging/callbacks
 */
const QUEUE_EVENTS = {
  ACTION_QUEUED: 'action_queued',
  ACTION_STARTED: 'action_started',
  ACTION_COMPLETED: 'action_completed',
  ACTION_FAILED: 'action_failed',
  ACTION_CANCELLED: 'action_cancelled',
  ACTION_EXPIRED: 'action_expired',
  QUEUE_CLEARED: 'queue_cleared',
  RATE_LIMITED: 'rate_limited',
  QUEUE_PAUSED: 'queue_paused',
  QUEUE_RESUMED: 'queue_resumed'
};

/**
 * Per-character action queues
 * Maps characterId to queue data
 * @type {Map<number, Object>}
 */
const characterQueues = new Map();

/**
 * Global action counter for unique IDs
 */
let actionIdCounter = 0;

/**
 * Configuration
 */
let config = {
  maxQueueSize: 50,            // Maximum actions per character queue
  defaultTimeout: 30000,       // 30 seconds default action timeout
  rateLimitWindow: 1000,       // 1 second rate limit window
  rateLimitActions: 10,        // Max 10 actions per window
  enableRateLimit: true,       // Enable/disable rate limiting
  autoProcessQueue: true,      // Automatically process queued actions
  processDelay: 0,             // Delay between processing actions (ms)
  expireOldActions: true,      // Automatically expire timed-out actions
  logEvents: false             // Log queue events
};

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configure the action queue system
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Reset configuration and clear all queues
 */
function reset() {
  characterQueues.clear();
  eventListeners.clear();
  actionIdCounter = 0;
  config = {
    maxQueueSize: 50,
    defaultTimeout: 30000,
    rateLimitWindow: 1000,
    rateLimitActions: 10,
    enableRateLimit: true,
    autoProcessQueue: true,
    processDelay: 0,
    expireOldActions: true,
    logEvents: false
  };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a queue event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  if (config.logEvents) {
    console.log(`[ActionQueue] ${event}:`, data);
  }

  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[ActionQueue] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Generate a unique action ID
 * @returns {string} Unique action ID
 */
function generateActionId() {
  actionIdCounter++;
  return `action_${Date.now()}_${actionIdCounter}`;
}

/**
 * Get or create a character's queue
 * @param {number} characterId - Character ID
 * @returns {Object} Character queue data
 */
function getOrCreateQueue(characterId) {
  if (!characterQueues.has(characterId)) {
    characterQueues.set(characterId, {
      characterId,
      actions: [],
      processing: false,
      paused: false,
      rateLimitHistory: [],
      currentAction: null,
      createdAt: Date.now(),
      lastActionAt: null
    });
  }
  return characterQueues.get(characterId);
}

/**
 * Check if character is rate limited
 * @param {number} characterId - Character ID
 * @returns {Object} Rate limit status { limited, remaining, resetIn }
 */
function checkRateLimit(characterId) {
  if (!config.enableRateLimit) {
    return { limited: false, remaining: config.rateLimitActions, resetIn: 0 };
  }

  const queue = getOrCreateQueue(characterId);
  const now = Date.now();
  const windowStart = now - config.rateLimitWindow;

  // Clean up old entries
  queue.rateLimitHistory = queue.rateLimitHistory.filter(time => time > windowStart);

  const actionsInWindow = queue.rateLimitHistory.length;
  const remaining = Math.max(0, config.rateLimitActions - actionsInWindow);
  const limited = remaining === 0;

  let resetIn = 0;
  if (limited && queue.rateLimitHistory.length > 0) {
    const oldestAction = Math.min(...queue.rateLimitHistory);
    resetIn = Math.max(0, oldestAction + config.rateLimitWindow - now);
  }

  return { limited, remaining, resetIn };
}

/**
 * Record an action for rate limiting
 * @param {number} characterId - Character ID
 */
function recordActionForRateLimit(characterId) {
  if (!config.enableRateLimit) return;

  const queue = getOrCreateQueue(characterId);
  queue.rateLimitHistory.push(Date.now());
}

/**
 * Create an action object
 * @param {number} characterId - Character ID
 * @param {string} type - Action type from ACTION_TYPES
 * @param {Object} data - Action data
 * @param {Object} options - Action options
 * @returns {Object} Action object
 */
function createAction(characterId, type, data, options = {}) {
  const now = Date.now();
  return {
    id: generateActionId(),
    characterId,
    type: type || ACTION_TYPES.SYSTEM,
    data: data || {},
    priority: options.priority ?? ACTION_PRIORITIES.NORMAL,
    timeout: options.timeout ?? config.defaultTimeout,
    state: ACTION_STATES.PENDING,
    createdAt: now,
    startedAt: null,
    completedAt: null,
    expiresAt: options.timeout ? now + (options.timeout ?? config.defaultTimeout) : null,
    result: null,
    error: null,
    metadata: options.metadata || {}
  };
}

/**
 * Queue an action for a character
 * @param {number} characterId - Character ID
 * @param {string} type - Action type from ACTION_TYPES
 * @param {Object} data - Action data
 * @param {Object} options - Action options { priority, timeout, metadata }
 * @returns {Object} Result { success, action, error, rateLimitInfo }
 */
function queueAction(characterId, type, data, options = {}) {
  // Validate character ID
  if (typeof characterId !== 'number' || isNaN(characterId) || characterId < 1) {
    return {
      success: false,
      action: null,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Validate action type
  const validTypes = Object.values(ACTION_TYPES);
  if (type && !validTypes.includes(type)) {
    return {
      success: false,
      action: null,
      error: `Invalid action type: ${type}`,
      errorCode: 'INVALID_ACTION_TYPE'
    };
  }

  // Check rate limit
  const rateLimitInfo = checkRateLimit(characterId);
  if (rateLimitInfo.limited) {
    emitEvent(QUEUE_EVENTS.RATE_LIMITED, { characterId, rateLimitInfo });
    return {
      success: false,
      action: null,
      error: `Rate limited. Try again in ${Math.ceil(rateLimitInfo.resetIn / 1000)} seconds`,
      errorCode: 'RATE_LIMITED',
      rateLimitInfo
    };
  }

  const queue = getOrCreateQueue(characterId);

  // Check queue size
  if (queue.actions.length >= config.maxQueueSize) {
    return {
      success: false,
      action: null,
      error: `Queue full. Maximum ${config.maxQueueSize} actions allowed`,
      errorCode: 'QUEUE_FULL'
    };
  }

  // Check if queue is paused
  if (queue.paused) {
    return {
      success: false,
      action: null,
      error: 'Queue is paused',
      errorCode: 'QUEUE_PAUSED'
    };
  }

  // Create and add action
  const action = createAction(characterId, type, data, options);
  queue.actions.push(action);
  queue.lastActionAt = Date.now();

  // Sort by priority (higher first)
  queue.actions.sort((a, b) => b.priority - a.priority);

  // Record for rate limiting
  recordActionForRateLimit(characterId);

  emitEvent(QUEUE_EVENTS.ACTION_QUEUED, { characterId, action });

  // Auto-process if enabled and not already processing
  if (config.autoProcessQueue && !queue.processing) {
    processQueue(characterId);
  }

  return {
    success: true,
    action,
    queuePosition: queue.actions.indexOf(action) + 1,
    queueLength: queue.actions.length,
    rateLimitInfo: checkRateLimit(characterId)
  };
}

/**
 * Get the next action from queue
 * @param {number} characterId - Character ID
 * @returns {Object|null} Next action or null if queue empty
 */
function getNextAction(characterId) {
  const queue = characterQueues.get(characterId);
  if (!queue || queue.actions.length === 0) {
    return null;
  }

  // Expire old actions first
  if (config.expireOldActions) {
    expireOldActions(characterId);
  }

  // Find first pending action
  return queue.actions.find(a => a.state === ACTION_STATES.PENDING) || null;
}

/**
 * Start processing an action
 * @param {number} characterId - Character ID
 * @param {string} actionId - Action ID
 * @returns {Object|null} The action being processed or null
 */
function startAction(characterId, actionId) {
  const queue = characterQueues.get(characterId);
  if (!queue) return null;

  const action = queue.actions.find(a => a.id === actionId);
  if (!action || action.state !== ACTION_STATES.PENDING) {
    return null;
  }

  action.state = ACTION_STATES.PROCESSING;
  action.startedAt = Date.now();
  queue.currentAction = action;
  queue.processing = true;

  emitEvent(QUEUE_EVENTS.ACTION_STARTED, { characterId, action });

  return action;
}

/**
 * Complete an action
 * @param {number} characterId - Character ID
 * @param {string} actionId - Action ID
 * @param {Object} result - Action result
 * @returns {boolean} Success
 */
function completeAction(characterId, actionId, result = {}) {
  const queue = characterQueues.get(characterId);
  if (!queue) return false;

  const actionIndex = queue.actions.findIndex(a => a.id === actionId);
  if (actionIndex === -1) return false;

  const action = queue.actions[actionIndex];
  if (action.state !== ACTION_STATES.PROCESSING) return false;

  action.state = ACTION_STATES.COMPLETED;
  action.completedAt = Date.now();
  action.result = result;

  // Remove from queue
  queue.actions.splice(actionIndex, 1);
  queue.currentAction = null;
  queue.processing = false;

  emitEvent(QUEUE_EVENTS.ACTION_COMPLETED, { characterId, action });

  // Process next action if auto-process enabled
  if (config.autoProcessQueue && queue.actions.length > 0) {
    if (config.processDelay > 0) {
      setTimeout(() => processQueue(characterId), config.processDelay);
    } else {
      processQueue(characterId);
    }
  }

  return true;
}

/**
 * Fail an action
 * @param {number} characterId - Character ID
 * @param {string} actionId - Action ID
 * @param {string} error - Error message
 * @returns {boolean} Success
 */
function failAction(characterId, actionId, error = 'Action failed') {
  const queue = characterQueues.get(characterId);
  if (!queue) return false;

  const actionIndex = queue.actions.findIndex(a => a.id === actionId);
  if (actionIndex === -1) return false;

  const action = queue.actions[actionIndex];

  action.state = ACTION_STATES.FAILED;
  action.completedAt = Date.now();
  action.error = error;

  // Remove from queue
  queue.actions.splice(actionIndex, 1);
  if (queue.currentAction?.id === actionId) {
    queue.currentAction = null;
    queue.processing = false;
  }

  emitEvent(QUEUE_EVENTS.ACTION_FAILED, { characterId, action, error });

  // Process next action if auto-process enabled
  if (config.autoProcessQueue && queue.actions.length > 0) {
    processQueue(characterId);
  }

  return true;
}

/**
 * Cancel an action
 * @param {number} characterId - Character ID
 * @param {string} actionId - Action ID
 * @param {string} reason - Cancellation reason
 * @returns {boolean} Success
 */
function cancelAction(characterId, actionId, reason = 'Cancelled by user') {
  const queue = characterQueues.get(characterId);
  if (!queue) return false;

  const actionIndex = queue.actions.findIndex(a => a.id === actionId);
  if (actionIndex === -1) return false;

  const action = queue.actions[actionIndex];

  // Can't cancel completed/failed actions
  if (action.state === ACTION_STATES.COMPLETED || action.state === ACTION_STATES.FAILED) {
    return false;
  }

  const wasProcessing = action.state === ACTION_STATES.PROCESSING;

  action.state = ACTION_STATES.CANCELLED;
  action.completedAt = Date.now();
  action.error = reason;

  // Remove from queue
  queue.actions.splice(actionIndex, 1);
  if (wasProcessing) {
    queue.currentAction = null;
    queue.processing = false;
  }

  emitEvent(QUEUE_EVENTS.ACTION_CANCELLED, { characterId, action, reason });

  // Process next action if auto-process enabled
  if (config.autoProcessQueue && wasProcessing && queue.actions.length > 0) {
    processQueue(characterId);
  }

  return true;
}

/**
 * Expire old actions that have timed out
 * @param {number} characterId - Character ID
 * @returns {number} Number of expired actions
 */
function expireOldActions(characterId) {
  const queue = characterQueues.get(characterId);
  if (!queue) return 0;

  const now = Date.now();
  let expiredCount = 0;

  // Work backwards to safely remove items
  for (let i = queue.actions.length - 1; i >= 0; i--) {
    const action = queue.actions[i];

    // Only expire pending actions with expiresAt set
    if (action.state === ACTION_STATES.PENDING && action.expiresAt && action.expiresAt < now) {
      action.state = ACTION_STATES.EXPIRED;
      action.completedAt = now;
      action.error = 'Action expired';

      queue.actions.splice(i, 1);
      expiredCount++;

      emitEvent(QUEUE_EVENTS.ACTION_EXPIRED, { characterId, action });
    }
  }

  return expiredCount;
}

/**
 * Process the next action in a character's queue
 * @param {number} characterId - Character ID
 * @returns {Object|null} The action being processed or null
 */
function processQueue(characterId) {
  const queue = characterQueues.get(characterId);
  if (!queue || queue.paused || queue.processing) {
    return null;
  }

  const nextAction = getNextAction(characterId);
  if (!nextAction) {
    return null;
  }

  return startAction(characterId, nextAction.id);
}

/**
 * Get queue info for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Queue info or null
 */
function getQueueInfo(characterId) {
  const queue = characterQueues.get(characterId);
  if (!queue) {
    return null;
  }

  return {
    characterId,
    queueLength: queue.actions.length,
    pendingCount: queue.actions.filter(a => a.state === ACTION_STATES.PENDING).length,
    processing: queue.processing,
    paused: queue.paused,
    currentAction: queue.currentAction ? {
      id: queue.currentAction.id,
      type: queue.currentAction.type,
      startedAt: queue.currentAction.startedAt
    } : null,
    lastActionAt: queue.lastActionAt,
    rateLimitInfo: checkRateLimit(characterId)
  };
}

/**
 * Get all actions in a character's queue
 * @param {number} characterId - Character ID
 * @param {Object} options - Filter options { state, type }
 * @returns {Array} Array of actions
 */
function getQueuedActions(characterId, options = {}) {
  const queue = characterQueues.get(characterId);
  if (!queue) {
    return [];
  }

  let actions = [...queue.actions];

  if (options.state) {
    actions = actions.filter(a => a.state === options.state);
  }

  if (options.type) {
    actions = actions.filter(a => a.type === options.type);
  }

  return actions;
}

/**
 * Get a specific action by ID
 * @param {number} characterId - Character ID
 * @param {string} actionId - Action ID
 * @returns {Object|null} Action or null
 */
function getAction(characterId, actionId) {
  const queue = characterQueues.get(characterId);
  if (!queue) return null;

  return queue.actions.find(a => a.id === actionId) || null;
}

/**
 * Clear all pending actions for a character
 * @param {number} characterId - Character ID
 * @param {Object} options - Options { type, cancelProcessing }
 * @returns {number} Number of cleared actions
 */
function clearQueue(characterId, options = {}) {
  const queue = characterQueues.get(characterId);
  if (!queue) return 0;

  let clearedCount = 0;
  const now = Date.now();

  for (let i = queue.actions.length - 1; i >= 0; i--) {
    const action = queue.actions[i];

    // Filter by type if specified
    if (options.type && action.type !== options.type) {
      continue;
    }

    // Skip processing action unless explicitly requested
    if (action.state === ACTION_STATES.PROCESSING && !options.cancelProcessing) {
      continue;
    }

    // Only clear pending and optionally processing actions
    const wasProcessing = action.state === ACTION_STATES.PROCESSING;
    if (action.state === ACTION_STATES.PENDING ||
        (wasProcessing && options.cancelProcessing)) {
      action.state = ACTION_STATES.CANCELLED;
      action.completedAt = now;
      action.error = 'Queue cleared';

      queue.actions.splice(i, 1);
      clearedCount++;

      if (wasProcessing) {
        queue.currentAction = null;
        queue.processing = false;
      }
    }
  }

  if (clearedCount > 0) {
    emitEvent(QUEUE_EVENTS.QUEUE_CLEARED, { characterId, clearedCount });
  }

  return clearedCount;
}

/**
 * Pause queue processing for a character
 * @param {number} characterId - Character ID
 * @returns {boolean} Success
 */
function pauseQueue(characterId) {
  const queue = getOrCreateQueue(characterId);
  if (queue.paused) return false;

  queue.paused = true;
  emitEvent(QUEUE_EVENTS.QUEUE_PAUSED, { characterId });
  return true;
}

/**
 * Resume queue processing for a character
 * @param {number} characterId - Character ID
 * @returns {boolean} Success
 */
function resumeQueue(characterId) {
  const queue = characterQueues.get(characterId);
  if (!queue || !queue.paused) return false;

  queue.paused = false;
  emitEvent(QUEUE_EVENTS.QUEUE_RESUMED, { characterId });

  // Resume processing if auto-process enabled
  if (config.autoProcessQueue && !queue.processing && queue.actions.length > 0) {
    processQueue(characterId);
  }

  return true;
}

/**
 * Check if queue is paused
 * @param {number} characterId - Character ID
 * @returns {boolean} Paused status
 */
function isQueuePaused(characterId) {
  const queue = characterQueues.get(characterId);
  return queue ? queue.paused : false;
}

/**
 * Check if a character has a queue
 * @param {number} characterId - Character ID
 * @returns {boolean} Has queue
 */
function hasQueue(characterId) {
  return characterQueues.has(characterId);
}

/**
 * Remove a character's queue entirely
 * @param {number} characterId - Character ID
 * @returns {boolean} Success
 */
function removeQueue(characterId) {
  return characterQueues.delete(characterId);
}

/**
 * Get all active character queues
 * @returns {Array<number>} Array of character IDs with queues
 */
function getAllQueuedCharacters() {
  return Array.from(characterQueues.keys());
}

/**
 * Get statistics about the action queue system
 * @returns {Object} Statistics
 */
function getStats() {
  let totalActions = 0;
  let pendingActions = 0;
  let processingActions = 0;
  let activeQueues = 0;
  let pausedQueues = 0;

  for (const [, queue] of characterQueues) {
    totalActions += queue.actions.length;
    pendingActions += queue.actions.filter(a => a.state === ACTION_STATES.PENDING).length;
    processingActions += queue.processing ? 1 : 0;
    activeQueues++;
    if (queue.paused) pausedQueues++;
  }

  return {
    totalQueues: characterQueues.size,
    activeQueues,
    pausedQueues,
    totalActions,
    pendingActions,
    processingActions,
    config: getConfig()
  };
}

module.exports = {
  // Constants
  ACTION_TYPES,
  ACTION_PRIORITIES,
  ACTION_STATES,
  QUEUE_EVENTS,

  // Configuration
  configure,
  reset,
  getConfig,

  // Event handling
  on,
  off,

  // Queue operations
  queueAction,
  getNextAction,
  startAction,
  completeAction,
  failAction,
  cancelAction,
  expireOldActions,
  processQueue,

  // Queue info
  getQueueInfo,
  getQueuedActions,
  getAction,
  hasQueue,
  removeQueue,
  getAllQueuedCharacters,

  // Queue control
  clearQueue,
  pauseQueue,
  resumeQueue,
  isQueuePaused,

  // Rate limiting
  checkRateLimit,

  // Statistics
  getStats,

  // Helper for testing
  generateActionId
};
