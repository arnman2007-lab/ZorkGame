/**
 * Server Monitor Service
 *
 * Tracks server uptime, CPU usage, and memory usage.
 * Collects snapshots on a configurable interval and exposes
 * getMetrics() for on-demand inspection or dashboard polling.
 *
 * Usage:
 *   const monitor = require('./services/serverMonitorService');
 *   monitor.start({ intervalMs: 30000 });
 *   const metrics = monitor.getMetrics();
 *   monitor.stop();
 */

const os = require('os');

const DEFAULT_INTERVAL_MS = 30 * 1000; // 30 seconds
const DEFAULT_HISTORY_LIMIT = 60;       // keep last 60 snapshots

let _timer = null;
let _running = false;
let _startTime = null;
let _config = null;
let _history = [];
let _latestSnapshot = null;

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/**
 * Return uptime in seconds since monitor.start() was called.
 * @param {Date} startTime
 * @param {Date} [now]
 * @returns {number}
 */
function getUptimeSeconds(startTime, now) {
  now = now || new Date();
  return Math.floor((now.getTime() - startTime.getTime()) / 1000);
}

/**
 * Return process uptime in seconds (Node.js process.uptime()).
 * Allows injection for testing.
 * @param {Function} [uptimeFn]
 * @returns {number}
 */
function getProcessUptime(uptimeFn) {
  return Math.floor((uptimeFn || process.uptime)());
}

/**
 * Sample CPU usage as a percentage across all cores.
 * Returns average across all cpus over a brief poll period.
 * For a synchronous snapshot, we use os.loadavg()[0] expressed as a
 * percentage of total logical CPUs (1-minute load average / numCPUs * 100).
 * @param {Function} [cpusFn]   injectable os.cpus replacement
 * @param {Function} [loadavgFn] injectable os.loadavg replacement
 * @returns {number} 0–100 (may exceed 100 under extreme load)
 */
function getCpuPercent(cpusFn, loadavgFn) {
  const cpus = (cpusFn || os.cpus)();
  const loadAvg1m = (loadavgFn || os.loadavg)()[0];
  const numCpus = cpus.length || 1;
  const percent = (loadAvg1m / numCpus) * 100;
  return Math.round(percent * 100) / 100;
}

/**
 * Return memory snapshot in bytes.
 * @param {Function} [totalMemFn]
 * @param {Function} [freeMemFn]
 * @returns {{ totalBytes: number, freeBytes: number, usedBytes: number, usedPercent: number }}
 */
function getMemoryMetrics(totalMemFn, freeMemFn) {
  const totalBytes = (totalMemFn || os.totalmem)();
  const freeBytes = (freeMemFn || os.freemem)();
  const usedBytes = totalBytes - freeBytes;
  const usedPercent = totalBytes > 0
    ? Math.round((usedBytes / totalBytes) * 10000) / 100
    : 0;
  return { totalBytes, freeBytes, usedBytes, usedPercent };
}

/**
 * Return process heap memory (from process.memoryUsage()).
 * @param {Function} [memUsageFn]
 * @returns {{ heapUsedBytes: number, heapTotalBytes: number, rssBytes: number }}
 */
function getProcessMemory(memUsageFn) {
  const usage = (memUsageFn || process.memoryUsage)();
  return {
    heapUsedBytes: usage.heapUsed,
    heapTotalBytes: usage.heapTotal,
    rssBytes: usage.rss
  };
}

/**
 * Build one snapshot object.
 * @param {Object} opts - injectable functions for testing
 * @returns {Object}
 */
function buildSnapshot(opts) {
  opts = opts || {};
  const now = opts.now || new Date();
  return {
    timestamp: now.toISOString(),
    uptimeSeconds: _startTime ? getUptimeSeconds(_startTime, now) : 0,
    processUptimeSeconds: getProcessUptime(opts.uptimeFn),
    cpu: {
      loadAvgPercent: getCpuPercent(opts.cpusFn, opts.loadavgFn),
      numCpus: ((opts.cpusFn || os.cpus)()).length
    },
    memory: getMemoryMetrics(opts.totalMemFn, opts.freeMemFn),
    processMemory: getProcessMemory(opts.memUsageFn)
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Start the monitoring loop.
 * @param {Object} [cfg]
 * @param {number} [cfg.intervalMs=30000]
 * @param {number} [cfg.historyLimit=60]
 */
function start(cfg) {
  cfg = cfg || {};
  _config = {
    intervalMs: cfg.intervalMs !== undefined ? cfg.intervalMs : DEFAULT_INTERVAL_MS,
    historyLimit: cfg.historyLimit !== undefined ? cfg.historyLimit : DEFAULT_HISTORY_LIMIT
  };
  _startTime = new Date();
  _history = [];
  _latestSnapshot = null;
  _running = true;

  _collectSnapshot();
  _scheduleNext();
}

/**
 * Stop the monitoring loop.
 */
function stop() {
  if (_timer) {
    clearTimeout(_timer);
    _timer = null;
  }
  _running = false;
}

/**
 * @returns {boolean}
 */
function isRunning() {
  return _running;
}

/**
 * Return the most recent snapshot plus history.
 * @returns {{ latest: Object|null, history: Object[], config: Object|null }}
 */
function getMetrics() {
  return {
    latest: _latestSnapshot,
    history: _history.slice(),
    config: _config ? Object.assign({}, _config) : null
  };
}

/**
 * Reset all state (for testing).
 */
function reset() {
  stop();
  _startTime = null;
  _config = null;
  _history = [];
  _latestSnapshot = null;
}

// ---------------------------------------------------------------------------
// Internal
// ---------------------------------------------------------------------------

function _collectSnapshot(opts) {
  const snap = buildSnapshot(opts);
  _latestSnapshot = snap;
  _history.push(snap);
  if (_config && _history.length > _config.historyLimit) {
    _history.shift();
  }
  return snap;
}

function _scheduleNext() {
  if (!_running || !_config) return;
  _timer = setTimeout(() => {
    if (_running) {
      _collectSnapshot();
      _scheduleNext();
    }
  }, _config.intervalMs);
}

module.exports = {
  start,
  stop,
  isRunning,
  getMetrics,
  reset,
  // exported for testing
  buildSnapshot,
  getUptimeSeconds,
  getProcessUptime,
  getCpuPercent,
  getMemoryMetrics,
  getProcessMemory,
  _collectSnapshot
};
