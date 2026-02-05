/**
 * Shop Stock Refresh Service
 * Handles automatic periodic restocking of shop inventories on daily/weekly schedules
 *
 * Uses the existing shopInventoryService.restockShop() for actual restocking logic.
 * This service adds scheduling, interval management, and currency refresh capabilities.
 */

const shopInventoryService = require('./shopInventoryService');

// ============================================================================
// Constants
// ============================================================================

/**
 * Predefined restock intervals in milliseconds
 */
const RESTOCK_INTERVALS = {
  HOURLY: 60 * 60 * 1000,                    // 1 hour
  DAILY: 24 * 60 * 60 * 1000,                // 24 hours
  TWICE_DAILY: 12 * 60 * 60 * 1000,          // 12 hours
  WEEKLY: 7 * 24 * 60 * 60 * 1000,           // 7 days
  BIWEEKLY: 14 * 24 * 60 * 60 * 1000,        // 14 days
  MONTHLY: 30 * 24 * 60 * 60 * 1000          // 30 days (approximate)
};

/**
 * Result codes for refresh operations
 */
const REFRESH_RESULTS = {
  SUCCESS: 'SUCCESS',
  NO_SHOPS: 'NO_SHOPS',
  NOT_RUNNING: 'NOT_RUNNING',
  ALREADY_RUNNING: 'ALREADY_RUNNING',
  INVALID_INTERVAL: 'INVALID_INTERVAL',
  SHOP_NOT_FOUND: 'SHOP_NOT_FOUND',
  NOT_DUE: 'NOT_DUE',
  INVALID_NPC_ID: 'INVALID_NPC_ID',
  REFRESH_DISABLED: 'REFRESH_DISABLED'
};

/**
 * Events emitted by this service
 */
const REFRESH_EVENTS = {
  CYCLE_STARTED: 'refresh_cycle_started',
  CYCLE_COMPLETED: 'refresh_cycle_completed',
  SHOP_REFRESHED: 'shop_refreshed',
  SHOP_SKIPPED: 'shop_skipped',
  CURRENCY_REFRESHED: 'currency_refreshed',
  SCHEDULER_STARTED: 'scheduler_started',
  SCHEDULER_STOPPED: 'scheduler_stopped',
  ERROR: 'refresh_error'
};

// ============================================================================
// State
// ============================================================================

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Scheduler state
 */
let schedulerState = {
  running: false,
  intervalId: null,
  checkInterval: 60 * 1000,    // How often to check for shops due for restock (default: 1 minute)
  cycleCount: 0,
  lastCycleTime: null,
  shopsRefreshedTotal: 0
};

/**
 * Per-shop override schedules (npcId -> schedule config)
 * Allows overriding the shop's built-in restockInterval
 * @type {Map<number, Object>}
 */
const shopSchedules = new Map();

/**
 * Configuration
 */
let config = {
  enabled: true,                              // Whether automatic refresh is enabled
  defaultRestockInterval: RESTOCK_INTERVALS.DAILY,  // Default interval for shops without one set
  checkInterval: 60 * 1000,                   // How often scheduler checks for due shops (ms)
  restockCurrency: true,                      // Whether to also refresh shop currency
  currencyRefreshPercent: 100,                // Percentage of maxCurrency to restore (100 = full)
  fullRestock: false,                         // Whether to fully restock to maxStock (vs incremental)
  logRefreshes: false,                        // Whether to log refresh operations
  maxShopsPerCycle: 0                         // Max shops to restock per cycle (0 = unlimited)
};

// ============================================================================
// Event System
// ============================================================================

/**
 * Emit an event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      // Don't let listener errors break the service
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

// ============================================================================
// Configuration
// ============================================================================

/**
 * Configure the refresh service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

// ============================================================================
// Schedule Management
// ============================================================================

/**
 * Set a custom restock schedule for a specific shop
 * @param {number} npcId - NPC ID
 * @param {Object} schedule - Schedule configuration
 * @param {number} [schedule.interval] - Restock interval in milliseconds
 * @param {boolean} [schedule.fullRestock] - Whether to fully restock
 * @param {boolean} [schedule.restockCurrency] - Whether to restock currency
 * @param {number} [schedule.currencyRefreshPercent] - Currency refresh percentage
 * @param {boolean} [schedule.enabled] - Whether this schedule is active
 * @returns {Object} Result
 */
function setShopSchedule(npcId, schedule = {}) {
  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REFRESH_RESULTS.INVALID_NPC_ID
    };
  }

  if (schedule.interval !== undefined && schedule.interval !== null) {
    if (typeof schedule.interval !== 'number' || schedule.interval <= 0) {
      return {
        success: false,
        error: 'Invalid interval - must be a positive number of milliseconds',
        errorCode: REFRESH_RESULTS.INVALID_INTERVAL
      };
    }
  }

  const existingSchedule = shopSchedules.get(npcId) || {};
  const newSchedule = {
    ...existingSchedule,
    ...schedule,
    npcId,
    updatedAt: Date.now()
  };

  // Default enabled to true if not specified
  if (newSchedule.enabled === undefined) {
    newSchedule.enabled = true;
  }

  shopSchedules.set(npcId, newSchedule);

  return {
    success: true,
    npcId,
    schedule: { ...newSchedule }
  };
}

/**
 * Get the restock schedule for a specific shop
 * @param {number} npcId - NPC ID
 * @returns {Object|null} Schedule or null if none set
 */
function getShopSchedule(npcId) {
  const schedule = shopSchedules.get(npcId);
  return schedule ? { ...schedule } : null;
}

/**
 * Remove a custom schedule for a shop (falls back to shop's built-in or default interval)
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if a schedule was removed
 */
function removeShopSchedule(npcId) {
  return shopSchedules.delete(npcId);
}

/**
 * Get all custom shop schedules
 * @returns {Array<Object>} Array of schedule objects
 */
function getAllSchedules() {
  const schedules = [];
  for (const [npcId, schedule] of shopSchedules) {
    schedules.push({ ...schedule, npcId });
  }
  return schedules;
}

// ============================================================================
// Restock Logic
// ============================================================================

/**
 * Get the effective restock interval for a shop
 * Priority: custom schedule > shop's restockInterval > global default
 * @param {number} npcId - NPC ID
 * @returns {number|null} Interval in milliseconds, or null if no interval set
 */
function getEffectiveInterval(npcId) {
  // 1. Check custom schedule
  const schedule = shopSchedules.get(npcId);
  if (schedule && schedule.enabled !== false && schedule.interval) {
    return schedule.interval;
  }

  // 2. Check shop's built-in restockInterval
  const inventory = shopInventoryService.getShopInventory(npcId);
  if (inventory && inventory.restockInterval) {
    return inventory.restockInterval;
  }

  // 3. Fall back to global default
  return config.defaultRestockInterval;
}

/**
 * Check if a shop is due for restocking
 * @param {number} npcId - NPC ID
 * @param {number} [now] - Current timestamp (for testing)
 * @returns {Object} { isDue, lastRestocked, interval, nextRestockAt, timeUntilRestock }
 */
function isShopDueForRestock(npcId, now = Date.now()) {
  const inventory = shopInventoryService.getShopInventory(npcId);
  if (!inventory) {
    return {
      isDue: false,
      error: 'Shop not found',
      errorCode: REFRESH_RESULTS.SHOP_NOT_FOUND
    };
  }

  // Check if custom schedule is disabled
  const schedule = shopSchedules.get(npcId);
  if (schedule && schedule.enabled === false) {
    return {
      isDue: false,
      reason: 'Schedule disabled for this shop',
      npcId
    };
  }

  const interval = getEffectiveInterval(npcId);
  if (!interval) {
    return {
      isDue: false,
      reason: 'No restock interval configured',
      npcId
    };
  }

  const lastRestocked = inventory.lastRestocked || 0;
  const nextRestockAt = lastRestocked + interval;
  const timeUntilRestock = nextRestockAt - now;
  const isDue = now >= nextRestockAt;

  return {
    isDue,
    npcId,
    lastRestocked: lastRestocked || null,
    interval,
    nextRestockAt,
    timeUntilRestock: isDue ? 0 : timeUntilRestock
  };
}

/**
 * Refresh a single shop's stock (and optionally currency)
 * @param {number} npcId - NPC ID
 * @param {Object} [options] - Refresh options
 * @param {boolean} [options.force] - Force refresh even if not due
 * @param {boolean} [options.fullRestock] - Override full restock setting
 * @param {boolean} [options.restockCurrency] - Override currency restock setting
 * @param {number} [options.currencyRefreshPercent] - Override currency refresh percentage
 * @returns {Object} Refresh result
 */
function refreshShop(npcId, options = {}) {
  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REFRESH_RESULTS.INVALID_NPC_ID
    };
  }

  if (!config.enabled && !options.force) {
    return {
      success: false,
      error: 'Refresh service is disabled',
      errorCode: REFRESH_RESULTS.REFRESH_DISABLED
    };
  }

  const inventory = shopInventoryService.getShopInventory(npcId);
  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: REFRESH_RESULTS.SHOP_NOT_FOUND
    };
  }

  // Check if due (unless forced)
  if (!options.force) {
    const dueCheck = isShopDueForRestock(npcId);
    if (!dueCheck.isDue) {
      emitEvent(REFRESH_EVENTS.SHOP_SKIPPED, {
        npcId,
        reason: 'Not due for restock',
        nextRestockAt: dueCheck.nextRestockAt,
        timeUntilRestock: dueCheck.timeUntilRestock
      });
      return {
        success: true,
        refreshed: false,
        reason: 'Not due for restock',
        errorCode: REFRESH_RESULTS.NOT_DUE,
        npcId,
        nextRestockAt: dueCheck.nextRestockAt,
        timeUntilRestock: dueCheck.timeUntilRestock
      };
    }
  }

  // Determine restock options from schedule override, options, or global config
  const schedule = shopSchedules.get(npcId) || {};
  const useFullRestock = options.fullRestock !== undefined
    ? options.fullRestock
    : (schedule.fullRestock !== undefined ? schedule.fullRestock : config.fullRestock);
  const useRestockCurrency = options.restockCurrency !== undefined
    ? options.restockCurrency
    : (schedule.restockCurrency !== undefined ? schedule.restockCurrency : config.restockCurrency);
  const useCurrencyPercent = options.currencyRefreshPercent !== undefined
    ? options.currencyRefreshPercent
    : (schedule.currencyRefreshPercent !== undefined ? schedule.currencyRefreshPercent : config.currencyRefreshPercent);

  // Restock items using existing shopInventoryService function
  const restockResult = shopInventoryService.restockShop(npcId, {
    fullRestock: useFullRestock
  });

  if (!restockResult.success) {
    emitEvent(REFRESH_EVENTS.ERROR, {
      npcId,
      error: restockResult.error,
      errorCode: restockResult.errorCode
    });
    return {
      success: false,
      error: restockResult.error,
      errorCode: restockResult.errorCode,
      npcId
    };
  }

  // Currency refresh
  let currencyRefreshed = false;
  let previousCurrency = null;
  let newCurrency = null;

  if (useRestockCurrency && inventory.maxCurrency !== null && inventory.maxCurrency !== undefined) {
    const currencyResult = shopInventoryService.getShopCurrency(npcId);
    previousCurrency = currencyResult.success ? currencyResult.currency : 0;
    const targetCurrency = Math.floor(inventory.maxCurrency * (useCurrencyPercent / 100));

    if (previousCurrency < targetCurrency) {
      shopInventoryService.setShopCurrency(npcId, targetCurrency);
      newCurrency = targetCurrency;
      currencyRefreshed = true;

      emitEvent(REFRESH_EVENTS.CURRENCY_REFRESHED, {
        npcId,
        previousCurrency,
        newCurrency,
        maxCurrency: inventory.maxCurrency,
        refreshPercent: useCurrencyPercent
      });
    }
  }

  if (config.logRefreshes) {
    console.log(`[ShopRefresh] Shop ${npcId}: ${restockResult.itemsRestocked} items restocked${currencyRefreshed ? ', currency refreshed' : ''}`);
  }

  const result = {
    success: true,
    refreshed: true,
    npcId,
    itemsRestocked: restockResult.itemsRestocked,
    restockedItems: restockResult.restockedItems,
    lastRestocked: restockResult.lastRestocked,
    currencyRefreshed,
    previousCurrency,
    newCurrency,
    fullRestock: useFullRestock
  };

  emitEvent(REFRESH_EVENTS.SHOP_REFRESHED, result);

  return result;
}

/**
 * Run a refresh cycle - check all loaded shops and restock those that are due
 * @param {Object} [options] - Cycle options
 * @param {boolean} [options.force] - Force all shops to restock
 * @param {number} [options.now] - Current timestamp (for testing)
 * @returns {Object} Cycle result summary
 */
function runRefreshCycle(options = {}) {
  const now = options.now || Date.now();
  const loadedShops = shopInventoryService.getLoadedShops();

  if (loadedShops.length === 0) {
    return {
      success: true,
      shopsChecked: 0,
      shopsRefreshed: 0,
      shopsSkipped: 0,
      errorCode: REFRESH_RESULTS.NO_SHOPS,
      results: []
    };
  }

  emitEvent(REFRESH_EVENTS.CYCLE_STARTED, {
    shopCount: loadedShops.length,
    timestamp: now
  });

  const results = [];
  let shopsRefreshed = 0;
  let shopsSkipped = 0;
  let shopsErrored = 0;
  let shopsChecked = 0;

  for (const npcId of loadedShops) {
    // Respect max shops per cycle limit
    if (config.maxShopsPerCycle > 0 && shopsRefreshed >= config.maxShopsPerCycle) {
      break;
    }

    shopsChecked++;
    const result = refreshShop(npcId, { force: options.force });

    if (result.success && result.refreshed) {
      shopsRefreshed++;
    } else if (result.success && !result.refreshed) {
      shopsSkipped++;
    } else {
      shopsErrored++;
    }

    results.push(result);
  }

  schedulerState.cycleCount++;
  schedulerState.lastCycleTime = now;
  schedulerState.shopsRefreshedTotal += shopsRefreshed;

  const cycleResult = {
    success: true,
    shopsChecked,
    shopsRefreshed,
    shopsSkipped,
    shopsErrored,
    cycleNumber: schedulerState.cycleCount,
    timestamp: now,
    results
  };

  emitEvent(REFRESH_EVENTS.CYCLE_COMPLETED, cycleResult);

  return cycleResult;
}

// ============================================================================
// Scheduler (Timer-based automatic restocking)
// ============================================================================

/**
 * Start the automatic refresh scheduler
 * @param {Object} [options] - Scheduler options
 * @param {number} [options.checkInterval] - How often to run refresh cycles (ms)
 * @returns {Object} Start result
 */
function startScheduler(options = {}) {
  if (schedulerState.running) {
    return {
      success: false,
      error: 'Scheduler is already running',
      errorCode: REFRESH_RESULTS.ALREADY_RUNNING
    };
  }

  if (!config.enabled) {
    return {
      success: false,
      error: 'Refresh service is disabled',
      errorCode: REFRESH_RESULTS.REFRESH_DISABLED
    };
  }

  const checkInterval = options.checkInterval || config.checkInterval;

  schedulerState.running = true;
  schedulerState.checkInterval = checkInterval;
  schedulerState.intervalId = setInterval(() => {
    runRefreshCycle();
  }, checkInterval);

  emitEvent(REFRESH_EVENTS.SCHEDULER_STARTED, {
    checkInterval,
    timestamp: Date.now()
  });

  if (config.logRefreshes) {
    console.log(`[ShopRefresh] Scheduler started (check every ${checkInterval}ms)`);
  }

  return {
    success: true,
    running: true,
    checkInterval
  };
}

/**
 * Stop the automatic refresh scheduler
 * @returns {Object} Stop result
 */
function stopScheduler() {
  if (!schedulerState.running) {
    return {
      success: false,
      error: 'Scheduler is not running',
      errorCode: REFRESH_RESULTS.NOT_RUNNING
    };
  }

  clearInterval(schedulerState.intervalId);
  schedulerState.running = false;
  schedulerState.intervalId = null;

  emitEvent(REFRESH_EVENTS.SCHEDULER_STOPPED, {
    cycleCount: schedulerState.cycleCount,
    shopsRefreshedTotal: schedulerState.shopsRefreshedTotal,
    timestamp: Date.now()
  });

  if (config.logRefreshes) {
    console.log(`[ShopRefresh] Scheduler stopped after ${schedulerState.cycleCount} cycles`);
  }

  return {
    success: true,
    running: false,
    cycleCount: schedulerState.cycleCount,
    shopsRefreshedTotal: schedulerState.shopsRefreshedTotal
  };
}

/**
 * Check if the scheduler is running
 * @returns {boolean}
 */
function isSchedulerRunning() {
  return schedulerState.running;
}

// ============================================================================
// Query Helpers
// ============================================================================

/**
 * Get shops that are currently due for restocking
 * @param {number} [now] - Current timestamp (for testing)
 * @returns {Array<Object>} Array of due shop info objects
 */
function getShopsDueForRestock(now = Date.now()) {
  const loadedShops = shopInventoryService.getLoadedShops();
  const dueShops = [];

  for (const npcId of loadedShops) {
    const check = isShopDueForRestock(npcId, now);
    if (check.isDue) {
      dueShops.push(check);
    }
  }

  return dueShops;
}

/**
 * Get the next restock time across all loaded shops
 * @param {number} [now] - Current timestamp (for testing)
 * @returns {Object|null} Info about the next shop to restock, or null
 */
function getNextRestockTime(now = Date.now()) {
  const loadedShops = shopInventoryService.getLoadedShops();
  let earliest = null;

  for (const npcId of loadedShops) {
    const check = isShopDueForRestock(npcId, now);

    // Skip shops that are already due or have no interval
    if (check.isDue || !check.nextRestockAt) continue;

    if (!earliest || check.nextRestockAt < earliest.nextRestockAt) {
      earliest = check;
    }
  }

  return earliest;
}

/**
 * Get service statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    enabled: config.enabled,
    schedulerRunning: schedulerState.running,
    checkInterval: schedulerState.checkInterval,
    cycleCount: schedulerState.cycleCount,
    lastCycleTime: schedulerState.lastCycleTime,
    shopsRefreshedTotal: schedulerState.shopsRefreshedTotal,
    customSchedules: shopSchedules.size,
    defaultRestockInterval: config.defaultRestockInterval
  };
}

// ============================================================================
// Utility
// ============================================================================

/**
 * Parse a human-readable interval string to milliseconds
 * @param {string} intervalStr - Interval string (e.g., "daily", "weekly", "12h", "30m")
 * @returns {number|null} Interval in milliseconds, or null if invalid
 */
function parseInterval(intervalStr) {
  if (typeof intervalStr !== 'string') return null;

  const normalized = intervalStr.trim().toLowerCase();

  // Named intervals
  const namedIntervals = {
    'hourly': RESTOCK_INTERVALS.HOURLY,
    'daily': RESTOCK_INTERVALS.DAILY,
    'twice-daily': RESTOCK_INTERVALS.TWICE_DAILY,
    'twice_daily': RESTOCK_INTERVALS.TWICE_DAILY,
    'twicedaily': RESTOCK_INTERVALS.TWICE_DAILY,
    'weekly': RESTOCK_INTERVALS.WEEKLY,
    'biweekly': RESTOCK_INTERVALS.BIWEEKLY,
    'bi-weekly': RESTOCK_INTERVALS.BIWEEKLY,
    'monthly': RESTOCK_INTERVALS.MONTHLY
  };

  if (namedIntervals[normalized]) {
    return namedIntervals[normalized];
  }

  // Numeric intervals with units: "12h", "30m", "7d"
  const match = normalized.match(/^(\d+)\s*(ms|s|m|h|d|w)$/);
  if (match) {
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers = {
      'ms': 1,
      's': 1000,
      'm': 60 * 1000,
      'h': 60 * 60 * 1000,
      'd': 24 * 60 * 60 * 1000,
      'w': 7 * 24 * 60 * 60 * 1000
    };
    return value * multipliers[unit];
  }

  // Plain number (treated as milliseconds)
  const num = parseInt(normalized, 10);
  if (!isNaN(num) && num > 0) {
    return num;
  }

  return null;
}

/**
 * Format an interval in milliseconds to a human-readable string
 * @param {number} ms - Interval in milliseconds
 * @returns {string} Human-readable string
 */
function formatInterval(ms) {
  if (typeof ms !== 'number' || ms <= 0) return 'never';

  if (ms >= RESTOCK_INTERVALS.WEEKLY) {
    const weeks = Math.floor(ms / RESTOCK_INTERVALS.WEEKLY);
    const days = Math.floor((ms % RESTOCK_INTERVALS.WEEKLY) / RESTOCK_INTERVALS.DAILY);
    if (days === 0) return weeks === 1 ? '1 week' : `${weeks} weeks`;
    return `${weeks}w ${days}d`;
  }

  if (ms >= RESTOCK_INTERVALS.DAILY) {
    const days = Math.floor(ms / RESTOCK_INTERVALS.DAILY);
    const hours = Math.floor((ms % RESTOCK_INTERVALS.DAILY) / RESTOCK_INTERVALS.HOURLY);
    if (hours === 0) return days === 1 ? '1 day' : `${days} days`;
    return `${days}d ${hours}h`;
  }

  if (ms >= RESTOCK_INTERVALS.HOURLY) {
    const hours = Math.floor(ms / RESTOCK_INTERVALS.HOURLY);
    const minutes = Math.floor((ms % RESTOCK_INTERVALS.HOURLY) / (60 * 1000));
    if (minutes === 0) return hours === 1 ? '1 hour' : `${hours} hours`;
    return `${hours}h ${minutes}m`;
  }

  if (ms >= 60 * 1000) {
    const minutes = Math.floor(ms / (60 * 1000));
    return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  }

  if (ms >= 1000) {
    const seconds = Math.floor(ms / 1000);
    return seconds === 1 ? '1 second' : `${seconds} seconds`;
  }

  return `${ms}ms`;
}

/**
 * Reset the service (for testing)
 */
function reset() {
  // Stop scheduler if running
  if (schedulerState.running) {
    clearInterval(schedulerState.intervalId);
  }

  schedulerState = {
    running: false,
    intervalId: null,
    checkInterval: 60 * 1000,
    cycleCount: 0,
    lastCycleTime: null,
    shopsRefreshedTotal: 0
  };

  shopSchedules.clear();
  eventListeners.clear();

  config = {
    enabled: true,
    defaultRestockInterval: RESTOCK_INTERVALS.DAILY,
    checkInterval: 60 * 1000,
    restockCurrency: true,
    currencyRefreshPercent: 100,
    fullRestock: false,
    logRefreshes: false,
    maxShopsPerCycle: 0
  };
}

// ============================================================================
// Exports
// ============================================================================

module.exports = {
  // Constants
  RESTOCK_INTERVALS,
  REFRESH_RESULTS,
  REFRESH_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Schedule management
  setShopSchedule,
  getShopSchedule,
  removeShopSchedule,
  getAllSchedules,

  // Restock logic
  getEffectiveInterval,
  isShopDueForRestock,
  refreshShop,
  runRefreshCycle,

  // Scheduler
  startScheduler,
  stopScheduler,
  isSchedulerRunning,

  // Query helpers
  getShopsDueForRestock,
  getNextRestockTime,
  getStats,

  // Utilities
  parseInterval,
  formatInterval,

  // Events
  on,
  off,

  // Testing
  reset
};
