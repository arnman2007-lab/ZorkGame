/**
 * Server Statistics Service
 * Aggregates runtime statistics from various subsystems for the admin dashboard.
 *
 * Providers are registered at startup (or lazily) by other modules so the stats
 * service stays decoupled from the rest of the codebase.
 */

/** Timestamp when this module was first loaded (proxy for server start) */
let serverStartTime = Date.now();

/**
 * Named stat providers.
 * Each provider is a function that returns an object with stats.
 * @type {Map<string, Function>}
 */
const providers = new Map();

/**
 * Register (or replace) a named stat provider.
 * @param {string}   name - Provider key (e.g. 'players', 'websocket')
 * @param {Function} fn   - Zero-arg function that returns a plain object
 */
function registerProvider(name, fn) {
  if (typeof name !== 'string' || !name.trim()) throw new Error('Provider name must be a non-empty string');
  if (typeof fn !== 'function') throw new Error('Provider must be a function');
  providers.set(name, fn);
}

/**
 * Remove a provider.
 * @param {string} name
 */
function removeProvider(name) {
  providers.delete(name);
}

/**
 * Get server uptime in seconds.
 * @returns {number}
 */
function getUptimeSeconds() {
  return Math.floor((Date.now() - serverStartTime) / 1000);
}

/**
 * Format seconds into a human-readable string (e.g. "2d 3h 14m 5s").
 * Once a larger unit is non-zero, all smaller units are always shown (including zeros).
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatUptime(totalSeconds) {
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const parts = [];
  if (d > 0) { parts.push(`${d}d`); parts.push(`${h}h`); parts.push(`${m}m`); parts.push(`${s}s`); }
  else if (h > 0) { parts.push(`${h}h`); parts.push(`${m}m`); parts.push(`${s}s`); }
  else if (m > 0) { parts.push(`${m}m`); parts.push(`${s}s`); }
  else { parts.push(`${s}s`); }
  return parts.join(' ');
}

/**
 * Get current Node.js memory usage stats.
 * @returns {Object}
 */
function getMemoryUsage() {
  const mem = process.memoryUsage();
  return {
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024 * 10) / 10,
    heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024 * 10) / 10,
    rssMb: Math.round(mem.rss / 1024 / 1024 * 10) / 10,
    externalMb: Math.round(mem.external / 1024 / 1024 * 10) / 10,
    heapUsedPercent: mem.heapTotal > 0
      ? Math.round(mem.heapUsed / mem.heapTotal * 1000) / 10
      : 0
  };
}

/**
 * Collect all statistics.
 * @returns {Object} Full stats snapshot
 */
function getStats() {
  const uptimeSecs = getUptimeSeconds();

  const stats = {
    collectedAt: new Date().toISOString(),
    server: {
      uptime: uptimeSecs,
      uptimeFormatted: formatUptime(uptimeSecs),
      startedAt: new Date(serverStartTime).toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
      pid: process.pid
    },
    memory: getMemoryUsage()
  };

  // Collect from all registered providers
  for (const [name, fn] of providers.entries()) {
    try {
      stats[name] = fn();
    } catch (err) {
      stats[name] = { error: err.message };
    }
  }

  return stats;
}

/**
 * Reset the service to its initial state (for testing).
 * Also resets the start time so uptime begins from 0.
 */
function reset() {
  providers.clear();
  serverStartTime = Date.now();
}

/**
 * Override the server start time (useful for testing).
 * @param {number} timestamp - Unix ms timestamp
 */
function setStartTime(timestamp) {
  serverStartTime = timestamp;
}

/**
 * Get start timestamp.
 * @returns {number}
 */
function getStartTime() {
  return serverStartTime;
}

module.exports = {
  registerProvider,
  removeProvider,
  getUptimeSeconds,
  formatUptime,
  getMemoryUsage,
  getStats,
  reset,
  setStartTime,
  getStartTime
};
