/**
 * Query performance monitoring utility
 * Tracks individual query execution times, detects slow queries,
 * and provides performance reports.
 */

const DEFAULT_SLOW_QUERY_THRESHOLD_MS = 100;
const DEFAULT_MAX_HISTORY = 1000;

// Module-level config and state
let config = {
  slowQueryThreshold: DEFAULT_SLOW_QUERY_THRESHOLD_MS,
  maxHistory: DEFAULT_MAX_HISTORY,
  enabled: true
};

// Overall stats
const stats = {
  totalQueries: 0,
  totalDurationMs: 0,
  slowQueryCount: 0,
  failedQueryCount: 0,
  minDurationMs: Infinity,
  maxDurationMs: 0
};

// Circular history of recent query records
const history = [];

// Per-pattern aggregates: key = normalized SQL, value = { count, totalMs, slowCount, failedCount }
const patternStats = new Map();

/**
 * Normalizes an SQL string into a pattern by replacing literal values
 * with placeholders. This groups similar queries together.
 * @param {string} sql
 * @returns {string}
 */
function normalizeSql(sql) {
  return sql
    .replace(/\s+/g, ' ')
    .trim()
    // Replace numeric literals
    .replace(/\b\d+(\.\d+)?\b/g, '?')
    // Replace single-quoted strings
    .replace(/'[^']*'/g, '?')
    // Replace double-quoted strings
    .replace(/"[^"]*"/g, '?')
    .toUpperCase();
}

/**
 * Records a query execution for performance tracking.
 * @param {string} sql - The SQL query string
 * @param {number} durationMs - Execution duration in milliseconds
 * @param {boolean} success - Whether the query succeeded
 */
function recordQuery(sql, durationMs, success = true) {
  if (!config.enabled) return;

  stats.totalQueries++;
  stats.totalDurationMs += durationMs;

  if (!success) {
    stats.failedQueryCount++;
  }

  const isSlow = durationMs >= config.slowQueryThreshold;
  if (isSlow) {
    stats.slowQueryCount++;
  }

  if (durationMs < stats.minDurationMs) {
    stats.minDurationMs = durationMs;
  }
  if (durationMs > stats.maxDurationMs) {
    stats.maxDurationMs = durationMs;
  }

  // Add to history (bounded)
  const record = {
    sql,
    durationMs,
    success,
    isSlow,
    timestamp: new Date().toISOString()
  };

  history.push(record);
  if (history.length > config.maxHistory) {
    history.shift();
  }

  // Update per-pattern stats
  const pattern = normalizeSql(sql);
  const existing = patternStats.get(pattern) || {
    pattern,
    count: 0,
    totalMs: 0,
    slowCount: 0,
    failedCount: 0,
    maxMs: 0
  };
  existing.count++;
  existing.totalMs += durationMs;
  if (isSlow) existing.slowCount++;
  if (!success) existing.failedCount++;
  if (durationMs > existing.maxMs) existing.maxMs = durationMs;
  patternStats.set(pattern, existing);
}

/**
 * Returns overall performance statistics.
 * @returns {Object}
 */
function getStats() {
  const totalQueries = stats.totalQueries;
  return {
    totalQueries,
    totalDurationMs: stats.totalDurationMs,
    avgDurationMs: totalQueries > 0
      ? Math.round(stats.totalDurationMs / totalQueries)
      : 0,
    minDurationMs: totalQueries > 0 ? stats.minDurationMs : 0,
    maxDurationMs: stats.maxDurationMs,
    slowQueryCount: stats.slowQueryCount,
    slowQueryPct: totalQueries > 0
      ? Math.round((stats.slowQueryCount / totalQueries) * 100)
      : 0,
    failedQueryCount: stats.failedQueryCount,
    slowQueryThreshold: config.slowQueryThreshold
  };
}

/**
 * Returns all slow queries from the history buffer.
 * @param {number} [threshold] - Override threshold in ms (optional)
 * @returns {Array}
 */
function getSlowQueries(threshold) {
  const limit = threshold !== undefined ? threshold : config.slowQueryThreshold;
  return history.filter(r => r.durationMs >= limit);
}

/**
 * Returns the top N slowest unique query patterns by average duration.
 * @param {number} [n=10]
 * @returns {Array}
 */
function getTopSlowPatterns(n = 10) {
  return Array.from(patternStats.values())
    .map(p => ({
      ...p,
      avgMs: p.count > 0 ? Math.round(p.totalMs / p.count) : 0
    }))
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, n);
}

/**
 * Returns the most frequently executed query patterns.
 * @param {number} [n=10]
 * @returns {Array}
 */
function getTopPatternsByCount(n = 10) {
  return Array.from(patternStats.values())
    .map(p => ({
      ...p,
      avgMs: p.count > 0 ? Math.round(p.totalMs / p.count) : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/**
 * Returns recent query history (most recent entries last).
 * @param {number} [limit=50]
 * @returns {Array}
 */
function getRecentHistory(limit = 50) {
  return history.slice(-limit);
}

/**
 * Wraps an async query function with performance monitoring.
 * @param {Function} queryFn - async function to wrap
 * @param {string} sql - The SQL being executed
 * @returns {Function}
 */
function wrapQuery(queryFn, sql) {
  return async function (...args) {
    const start = Date.now();
    let success = true;
    try {
      const result = await queryFn(...args);
      return result;
    } catch (err) {
      success = false;
      throw err;
    } finally {
      const durationMs = Date.now() - start;
      recordQuery(sql, durationMs, success);
    }
  };
}

/**
 * Configures the performance monitor.
 * @param {Object} options
 * @param {number} [options.slowQueryThreshold] - ms threshold for slow queries
 * @param {number} [options.maxHistory] - max number of queries to keep in history
 * @param {boolean} [options.enabled] - enable/disable monitoring
 */
function configure(options = {}) {
  if (options.slowQueryThreshold !== undefined) {
    config.slowQueryThreshold = options.slowQueryThreshold;
  }
  if (options.maxHistory !== undefined) {
    config.maxHistory = options.maxHistory;
  }
  if (options.enabled !== undefined) {
    config.enabled = options.enabled;
  }
}

/**
 * Resets all stats and history. Useful for testing.
 */
function reset() {
  stats.totalQueries = 0;
  stats.totalDurationMs = 0;
  stats.slowQueryCount = 0;
  stats.failedQueryCount = 0;
  stats.minDurationMs = Infinity;
  stats.maxDurationMs = 0;
  history.length = 0;
  patternStats.clear();
  config = {
    slowQueryThreshold: DEFAULT_SLOW_QUERY_THRESHOLD_MS,
    maxHistory: DEFAULT_MAX_HISTORY,
    enabled: true
  };
}

module.exports = {
  recordQuery,
  getStats,
  getSlowQueries,
  getTopSlowPatterns,
  getTopPatternsByCount,
  getRecentHistory,
  wrapQuery,
  configure,
  reset,
  normalizeSql
};
