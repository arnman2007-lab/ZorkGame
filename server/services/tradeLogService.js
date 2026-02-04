/**
 * Trade Log Service
 * Persists trade records for dispute resolution and auditing
 * Stores completed, cancelled, and failed trades with full history
 */

const tradeInitiationService = require('./tradeInitiationService');
const tradeCompletionService = require('./tradeCompletionService');
const tradeCancellationService = require('./tradeCancellationService');

const { TRADE_STATES, TRADE_EVENTS } = tradeInitiationService;
const { COMPLETION_EVENTS } = tradeCompletionService;
const { CANCELLATION_EVENTS } = tradeCancellationService;

/**
 * Trade log result codes
 */
const LOG_RESULTS = {
  SUCCESS: 'success',
  LOG_NOT_FOUND: 'log_not_found',
  INVALID_TRADE_ID: 'invalid_trade_id',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  INVALID_DATE_RANGE: 'invalid_date_range',
  ALREADY_LOGGED: 'already_logged'
};

/**
 * Trade log events
 */
const LOG_EVENTS = {
  TRADE_LOGGED: 'trade_logged',
  LOG_ARCHIVED: 'log_archived',
  LOG_PURGED: 'log_purged'
};

/**
 * Log entry status (for filtering)
 */
const LOG_STATUS = {
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
  FAILED: 'failed'
};

/**
 * In-memory storage for trade logs
 * In production, this would be persisted to database
 * @type {Map<string, Object>}
 */
const tradeLogs = new Map();

/**
 * Index: characterId -> Set<tradeLogId>
 * @type {Map<number, Set<string>>}
 */
const characterLogsIndex = new Map();

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  autoLogCompletedTrades: true,
  autoLogCancelledTrades: true,
  autoLogRejectedTrades: true,
  autoLogExpiredTrades: true,
  autoLogFailedTrades: true,
  maxLogsPerCharacter: 1000,    // Max logs to keep per character
  logRetentionDays: 90,         // Days to retain logs (0 = forever)
  enableAutoIntegration: false  // Auto-listen to trade events
};

/**
 * Integration state
 */
let integrationInitialized = false;

/**
 * Configure the trade log service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a log event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[TradeLog] Event listener error:`, error);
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
 * Generate a unique log ID
 * @param {string} tradeId - Original trade ID
 * @returns {string} Log ID
 */
function generateLogId(tradeId) {
  return `log_${tradeId}_${Date.now()}`;
}

/**
 * Add a character to the character index
 * @param {number} characterId - Character ID
 * @param {string} logId - Log ID
 */
function addToCharacterIndex(characterId, logId) {
  if (!characterLogsIndex.has(characterId)) {
    characterLogsIndex.set(characterId, new Set());
  }
  characterLogsIndex.get(characterId).add(logId);
}

/**
 * Remove a log from character index
 * @param {number} characterId - Character ID
 * @param {string} logId - Log ID
 */
function removeFromCharacterIndex(characterId, logId) {
  const logs = characterLogsIndex.get(characterId);
  if (logs) {
    logs.delete(logId);
    if (logs.size === 0) {
      characterLogsIndex.delete(characterId);
    }
  }
}

/**
 * Determine log status from trade state
 * @param {Object} trade - Trade object
 * @param {string} [failReason] - Failure reason if applicable
 * @returns {string} Log status
 */
function determineLogStatus(trade, failReason) {
  if (failReason) {
    return LOG_STATUS.FAILED;
  }
  switch (trade.state) {
    case TRADE_STATES.COMPLETED:
      return LOG_STATUS.COMPLETED;
    case TRADE_STATES.CANCELLED:
      return LOG_STATUS.CANCELLED;
    case TRADE_STATES.REJECTED:
      return LOG_STATUS.REJECTED;
    case TRADE_STATES.EXPIRED:
      return LOG_STATUS.EXPIRED;
    default:
      return LOG_STATUS.CANCELLED;
  }
}

/**
 * Log a trade (create a persistent record)
 * @param {Object} trade - Trade object to log
 * @param {Object} options - Additional options
 * @param {Object} [options.transferResults] - Results from item/currency transfers
 * @param {string} [options.failReason] - Reason for failure if applicable
 * @param {Object} [options.summary] - Trade summary if available
 * @returns {Object} Log result
 */
function logTrade(trade, options = {}) {
  if (!trade || !trade.id) {
    return {
      success: false,
      error: 'Invalid trade object',
      errorCode: LOG_RESULTS.INVALID_TRADE_ID
    };
  }

  // Check if already logged
  if (tradeLogs.has(trade.id)) {
    return {
      success: false,
      error: 'Trade has already been logged',
      errorCode: LOG_RESULTS.ALREADY_LOGGED
    };
  }

  const logId = generateLogId(trade.id);
  const status = determineLogStatus(trade, options.failReason);

  const logEntry = {
    id: logId,
    tradeId: trade.id,
    status,
    locationId: trade.locationId,

    // Timestamps
    startedAt: trade.startedAt,
    acceptedAt: trade.acceptedAt || null,
    endedAt: trade.endedAt || Date.now(),
    loggedAt: Date.now(),

    // End reason
    endReason: trade.endReason || options.failReason || status,

    // Participants
    initiator: {
      characterId: trade.initiator.characterId,
      characterName: trade.initiator.characterName,
      accepted: trade.initiator.accepted,
      offer: {
        items: [...(trade.initiator.offer?.items || [])],
        currency: trade.initiator.offer?.currency || 0
      }
    },
    target: {
      characterId: trade.target.characterId,
      characterName: trade.target.characterName,
      accepted: trade.target.accepted,
      offer: {
        items: [...(trade.target.offer?.items || [])],
        currency: trade.target.offer?.currency || 0
      }
    },

    // Additional context
    cancelledBy: trade.cancelledBy || null,
    transferResults: options.transferResults || null,
    summary: options.summary || null,
    failReason: options.failReason || null,

    // Trade activity log (actions taken during trade)
    activityLog: [...(trade.log || [])]
  };

  // Store log
  tradeLogs.set(trade.id, logEntry);

  // Update character indexes
  addToCharacterIndex(trade.initiator.characterId, trade.id);
  addToCharacterIndex(trade.target.characterId, trade.id);

  // Enforce max logs per character
  enforceMaxLogsPerCharacter(trade.initiator.characterId);
  enforceMaxLogsPerCharacter(trade.target.characterId);

  // Emit logged event
  emitEvent(LOG_EVENTS.TRADE_LOGGED, {
    logId,
    tradeId: trade.id,
    status,
    initiatorId: trade.initiator.characterId,
    targetId: trade.target.characterId,
    logEntry
  });

  return {
    success: true,
    logId,
    tradeId: trade.id,
    status,
    message: `Trade ${trade.id} logged successfully with status: ${status}`
  };
}

/**
 * Get a trade log by trade ID
 * @param {string} tradeId - Trade ID
 * @returns {Object|null} Log entry or null
 */
function getLogByTradeId(tradeId) {
  return tradeLogs.get(tradeId) || null;
}

/**
 * Get a trade log by log ID
 * @param {string} logId - Log ID
 * @returns {Object|null} Log entry or null
 */
function getLogById(logId) {
  for (const log of tradeLogs.values()) {
    if (log.id === logId) {
      return log;
    }
  }
  return null;
}

/**
 * Get all trade logs for a character
 * @param {number} characterId - Character ID
 * @param {Object} options - Filter options
 * @param {string} [options.status] - Filter by status
 * @param {number} [options.limit] - Max results
 * @param {number} [options.offset] - Skip results
 * @param {string} [options.sortBy] - Sort field (default: endedAt)
 * @param {string} [options.sortOrder] - 'asc' or 'desc' (default: desc)
 * @returns {Object} { logs, total, hasMore }
 */
function getLogsForCharacter(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: LOG_RESULTS.INVALID_CHARACTER_ID,
      logs: [],
      total: 0,
      hasMore: false
    };
  }

  const logIds = characterLogsIndex.get(characterId);
  if (!logIds || logIds.size === 0) {
    return {
      success: true,
      logs: [],
      total: 0,
      hasMore: false
    };
  }

  // Collect logs
  let logs = [];
  for (const tradeId of logIds) {
    const log = tradeLogs.get(tradeId);
    if (log) {
      logs.push(log);
    }
  }

  // Filter by status
  if (options.status) {
    logs = logs.filter(l => l.status === options.status);
  }

  // Sort
  const sortBy = options.sortBy || 'endedAt';
  const sortOrder = options.sortOrder || 'desc';
  logs.sort((a, b) => {
    const aVal = a[sortBy] || 0;
    const bVal = b[sortBy] || 0;
    return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
  });

  const total = logs.length;

  // Apply pagination
  const offset = options.offset || 0;
  const limit = options.limit || logs.length;
  logs = logs.slice(offset, offset + limit);

  return {
    success: true,
    logs,
    total,
    hasMore: offset + logs.length < total
  };
}

/**
 * Search trade logs
 * @param {Object} criteria - Search criteria
 * @param {number} [criteria.characterId] - Filter by participant
 * @param {string} [criteria.status] - Filter by status
 * @param {number} [criteria.startDate] - Filter by start date (timestamp)
 * @param {number} [criteria.endDate] - Filter by end date (timestamp)
 * @param {number} [criteria.minCurrency] - Min total currency traded
 * @param {number} [criteria.locationId] - Filter by location
 * @param {number} [criteria.limit] - Max results
 * @param {number} [criteria.offset] - Skip results
 * @param {string} [criteria.sortBy] - Sort field
 * @param {string} [criteria.sortOrder] - 'asc' or 'desc'
 * @returns {Object} { logs, total, hasMore }
 */
function searchLogs(criteria = {}) {
  let logs = Array.from(tradeLogs.values());

  // Filter by character ID (as participant)
  if (criteria.characterId) {
    logs = logs.filter(l =>
      l.initiator.characterId === criteria.characterId ||
      l.target.characterId === criteria.characterId
    );
  }

  // Filter by status
  if (criteria.status) {
    logs = logs.filter(l => l.status === criteria.status);
  }

  // Filter by date range
  if (criteria.startDate) {
    logs = logs.filter(l => l.endedAt >= criteria.startDate);
  }
  if (criteria.endDate) {
    logs = logs.filter(l => l.endedAt <= criteria.endDate);
  }

  // Filter by minimum currency
  if (criteria.minCurrency) {
    logs = logs.filter(l => {
      const totalCurrency = (l.initiator.offer?.currency || 0) + (l.target.offer?.currency || 0);
      return totalCurrency >= criteria.minCurrency;
    });
  }

  // Filter by location
  if (criteria.locationId) {
    logs = logs.filter(l => l.locationId === criteria.locationId);
  }

  // Sort
  const sortBy = criteria.sortBy || 'endedAt';
  const sortOrder = criteria.sortOrder || 'desc';
  logs.sort((a, b) => {
    const aVal = a[sortBy] || 0;
    const bVal = b[sortBy] || 0;
    return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
  });

  const total = logs.length;

  // Apply pagination
  const offset = criteria.offset || 0;
  const limit = criteria.limit || logs.length;
  logs = logs.slice(offset, offset + limit);

  return {
    success: true,
    logs,
    total,
    hasMore: offset + logs.length < total
  };
}

/**
 * Get trade logs between two specific characters
 * @param {number} characterId1 - First character ID
 * @param {number} characterId2 - Second character ID
 * @param {Object} options - Filter options
 * @returns {Object} { logs, total }
 */
function getLogsBetweenCharacters(characterId1, characterId2, options = {}) {
  if (!characterId1 || !characterId2) {
    return {
      success: false,
      error: 'Both character IDs required',
      errorCode: LOG_RESULTS.INVALID_CHARACTER_ID,
      logs: [],
      total: 0
    };
  }

  const logsForChar1 = characterLogsIndex.get(characterId1);
  if (!logsForChar1 || logsForChar1.size === 0) {
    return {
      success: true,
      logs: [],
      total: 0
    };
  }

  // Find trades where both characters are participants
  let logs = [];
  for (const tradeId of logsForChar1) {
    const log = tradeLogs.get(tradeId);
    if (log) {
      const participants = [log.initiator.characterId, log.target.characterId];
      if (participants.includes(characterId1) && participants.includes(characterId2)) {
        logs.push(log);
      }
    }
  }

  // Filter by status
  if (options.status) {
    logs = logs.filter(l => l.status === options.status);
  }

  // Sort by date (most recent first)
  logs.sort((a, b) => b.endedAt - a.endedAt);

  const total = logs.length;

  // Apply pagination
  const offset = options.offset || 0;
  const limit = options.limit || logs.length;
  logs = logs.slice(offset, offset + limit);

  return {
    success: true,
    logs,
    total,
    hasMore: offset + logs.length < total
  };
}

/**
 * Format a trade log for display (dispute resolution report)
 * @param {string} tradeId - Trade ID
 * @returns {string} Formatted report
 */
function formatLogReport(tradeId) {
  const log = tradeLogs.get(tradeId);
  if (!log) {
    return 'Trade log not found.';
  }

  const lines = [
    '╔══════════════════════════════════════════════════════════════╗',
    '║                    TRADE LOG REPORT                          ║',
    '╚══════════════════════════════════════════════════════════════╝',
    '',
    `Trade ID: ${log.tradeId}`,
    `Log ID: ${log.id}`,
    `Status: ${log.status.toUpperCase()}`,
    `Location ID: ${log.locationId || 'N/A'}`,
    '',
    '── TIMELINE ──────────────────────────────────────────────────',
    `Started: ${new Date(log.startedAt).toISOString()}`,
    log.acceptedAt ? `Accepted: ${new Date(log.acceptedAt).toISOString()}` : 'Accepted: N/A',
    `Ended: ${new Date(log.endedAt).toISOString()}`,
    `Logged: ${new Date(log.loggedAt).toISOString()}`,
    `End Reason: ${log.endReason}`,
    log.cancelledBy ? `Cancelled By: Character #${log.cancelledBy}` : '',
    log.failReason ? `Failure Reason: ${log.failReason}` : '',
    '',
    '── INITIATOR ─────────────────────────────────────────────────',
    `Character: ${log.initiator.characterName} (ID: ${log.initiator.characterId})`,
    `Accepted Offer: ${log.initiator.accepted ? 'Yes' : 'No'}`,
    `Offered Currency: ${log.initiator.offer.currency} copper`,
    `Offered Items:`,
  ];

  if (log.initiator.offer.items.length === 0) {
    lines.push('  (none)');
  } else {
    for (const item of log.initiator.offer.items) {
      lines.push(`  - ${item.name || `Item #${item.itemId}`} x${item.quantity || 1}`);
    }
  }

  lines.push('');
  lines.push('── TARGET ────────────────────────────────────────────────────');
  lines.push(`Character: ${log.target.characterName} (ID: ${log.target.characterId})`);
  lines.push(`Accepted Offer: ${log.target.accepted ? 'Yes' : 'No'}`);
  lines.push(`Offered Currency: ${log.target.offer.currency} copper`);
  lines.push(`Offered Items:`);

  if (log.target.offer.items.length === 0) {
    lines.push('  (none)');
  } else {
    for (const item of log.target.offer.items) {
      lines.push(`  - ${item.name || `Item #${item.itemId}`} x${item.quantity || 1}`);
    }
  }

  if (log.summary) {
    lines.push('');
    lines.push('── SUMMARY ───────────────────────────────────────────────────');
    lines.push(`Total Items Exchanged: ${log.summary.totalItemsExchanged || 0}`);
    lines.push(`Total Currency Exchanged: ${log.summary.totalCurrencyExchanged || 0} copper`);
  }

  if (log.activityLog && log.activityLog.length > 0) {
    lines.push('');
    lines.push('── ACTIVITY LOG ──────────────────────────────────────────────');
    for (const entry of log.activityLog) {
      const time = new Date(entry.timestamp).toISOString().substring(11, 19);
      lines.push(`[${time}] ${entry.action}: ${entry.message}`);
    }
  }

  lines.push('');
  lines.push('══════════════════════════════════════════════════════════════');

  return lines.filter(l => l !== '').join('\n');
}

/**
 * Format a brief log summary (for list display)
 * @param {Object} log - Log entry
 * @returns {string} Brief summary
 */
function formatLogSummary(log) {
  if (!log) {
    return 'Invalid log entry.';
  }

  const date = new Date(log.endedAt).toISOString().substring(0, 10);
  const totalCurrency = (log.initiator.offer?.currency || 0) + (log.target.offer?.currency || 0);
  const totalItems = (log.initiator.offer?.items?.length || 0) + (log.target.offer?.items?.length || 0);

  return `[${date}] ${log.initiator.characterName} ↔ ${log.target.characterName} | ${log.status.toUpperCase()} | ${totalItems} items, ${totalCurrency} copper`;
}

/**
 * Enforce max logs per character (remove oldest if over limit)
 * @param {number} characterId - Character ID
 */
function enforceMaxLogsPerCharacter(characterId) {
  if (config.maxLogsPerCharacter <= 0) return;

  const logIds = characterLogsIndex.get(characterId);
  if (!logIds || logIds.size <= config.maxLogsPerCharacter) return;

  // Get logs and sort by date (oldest first)
  const logs = [];
  for (const tradeId of logIds) {
    const log = tradeLogs.get(tradeId);
    if (log) {
      logs.push(log);
    }
  }
  logs.sort((a, b) => a.endedAt - b.endedAt);

  // Remove oldest logs until under limit
  while (logs.length > config.maxLogsPerCharacter) {
    const oldest = logs.shift();
    deleteLog(oldest.tradeId);
  }
}

/**
 * Purge old logs based on retention policy
 * @returns {Object} { purged, remaining }
 */
function purgeOldLogs() {
  if (config.logRetentionDays <= 0) {
    return { purged: 0, remaining: tradeLogs.size };
  }

  const cutoffDate = Date.now() - (config.logRetentionDays * 24 * 60 * 60 * 1000);
  const toPurge = [];

  for (const [tradeId, log] of tradeLogs) {
    if (log.loggedAt < cutoffDate) {
      toPurge.push(tradeId);
    }
  }

  for (const tradeId of toPurge) {
    deleteLog(tradeId);
  }

  emitEvent(LOG_EVENTS.LOG_PURGED, {
    purged: toPurge.length,
    remaining: tradeLogs.size,
    cutoffDate
  });

  return {
    purged: toPurge.length,
    remaining: tradeLogs.size
  };
}

/**
 * Delete a specific log
 * @param {string} tradeId - Trade ID
 * @returns {boolean} True if deleted
 */
function deleteLog(tradeId) {
  const log = tradeLogs.get(tradeId);
  if (!log) return false;

  // Remove from character indexes
  removeFromCharacterIndex(log.initiator.characterId, tradeId);
  removeFromCharacterIndex(log.target.characterId, tradeId);

  // Remove log
  tradeLogs.delete(tradeId);

  return true;
}

/**
 * Get stats about the trade log
 * @returns {Object} Stats
 */
function getStats() {
  let byStatus = {};
  for (const status of Object.values(LOG_STATUS)) {
    byStatus[status] = 0;
  }

  for (const log of tradeLogs.values()) {
    if (byStatus[log.status] !== undefined) {
      byStatus[log.status]++;
    }
  }

  return {
    totalLogs: tradeLogs.size,
    uniqueCharacters: characterLogsIndex.size,
    byStatus
  };
}

/**
 * Initialize integration with trade services (auto-logging)
 */
function initIntegration() {
  if (integrationInitialized) return;

  // Listen for completed trades
  if (config.autoLogCompletedTrades) {
    tradeCompletionService.on(COMPLETION_EVENTS.TRADE_COMPLETED, (data) => {
      logTrade(data.trade, {
        transferResults: data.transferResults,
        summary: data.summary
      });
    });
  }

  // Listen for failed completions
  if (config.autoLogFailedTrades) {
    tradeCompletionService.on(COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, (data) => {
      logTrade(data.trade, {
        failReason: data.reason,
        transferResults: data.transferResults
      });
    });
  }

  // Listen for cancellations
  if (config.autoLogCancelledTrades) {
    tradeCancellationService.on(CANCELLATION_EVENTS.TRADE_CANCELLED, (data) => {
      logTrade(data.trade);
    });
  }

  // Listen for rejections
  if (config.autoLogRejectedTrades) {
    tradeInitiationService.on(TRADE_EVENTS.TRADE_REJECTED, (data) => {
      logTrade(data.trade);
    });
  }

  // Listen for expirations
  if (config.autoLogExpiredTrades) {
    tradeInitiationService.on(TRADE_EVENTS.TRADE_EXPIRED, (data) => {
      logTrade(data.trade);
    });
  }

  integrationInitialized = true;
}

/**
 * Reset the trade log service (for testing)
 */
function reset() {
  tradeLogs.clear();
  characterLogsIndex.clear();
  eventListeners.clear();
  integrationInitialized = false;

  config = {
    autoLogCompletedTrades: true,
    autoLogCancelledTrades: true,
    autoLogRejectedTrades: true,
    autoLogExpiredTrades: true,
    autoLogFailedTrades: true,
    maxLogsPerCharacter: 1000,
    logRetentionDays: 90,
    enableAutoIntegration: false
  };
}

module.exports = {
  // Constants
  LOG_RESULTS,
  LOG_EVENTS,
  LOG_STATUS,

  // Configuration
  configure,
  getConfig,

  // Core functions
  logTrade,
  deleteLog,

  // Query functions
  getLogByTradeId,
  getLogById,
  getLogsForCharacter,
  searchLogs,
  getLogsBetweenCharacters,

  // Formatting
  formatLogReport,
  formatLogSummary,

  // Maintenance
  purgeOldLogs,

  // Events
  on,
  off,

  // Integration
  initIntegration,

  // Stats
  getStats,
  reset
};
