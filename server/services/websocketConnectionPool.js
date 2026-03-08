/**
 * WebSocket Connection Pool
 * Manages WebSocket connections with capacity limits and per-IP throttling
 */

const WebSocket = require('ws');

const DEFAULT_OPTIONS = {
  maxConnections: 1000,
  maxConnectionsPerIp: 10,
  connectionTimeoutMs: 30000
};

/**
 * Create a WebSocket connection pool manager
 * @param {object} options - Pool configuration
 * @param {number} options.maxConnections - Global max simultaneous connections
 * @param {number} options.maxConnectionsPerIp - Max connections per IP address
 * @param {number} options.connectionTimeoutMs - Idle connection timeout in ms (0 = disabled)
 * @returns {object} Pool manager instance
 */
function createConnectionPool(options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options };

  // Map of clientId -> { ws, ip, connectedAt, lastActivity }
  const pool = new Map();

  // Map of ip -> Set of clientIds
  const ipIndex = new Map();

  /**
   * Try to add a connection to the pool
   * @param {string} clientId - Unique client identifier
   * @param {WebSocket} ws - WebSocket connection
   * @param {string} ip - Client IP address
   * @returns {{ accepted: boolean, reason?: string }}
   */
  function acquire(clientId, ws, ip) {
    if (pool.size >= config.maxConnections) {
      return { accepted: false, reason: 'Server connection limit reached' };
    }

    const ipConnections = ipIndex.get(ip) || new Set();
    if (ipConnections.size >= config.maxConnectionsPerIp) {
      return { accepted: false, reason: 'Connection limit per IP reached' };
    }

    pool.set(clientId, { ws, ip, connectedAt: Date.now(), lastActivity: Date.now() });

    ipConnections.add(clientId);
    ipIndex.set(ip, ipConnections);

    return { accepted: true };
  }

  /**
   * Remove a connection from the pool
   * @param {string} clientId - Client to remove
   */
  function release(clientId) {
    const entry = pool.get(clientId);
    if (!entry) return;

    pool.delete(clientId);

    const ipConnections = ipIndex.get(entry.ip);
    if (ipConnections) {
      ipConnections.delete(clientId);
      if (ipConnections.size === 0) {
        ipIndex.delete(entry.ip);
      }
    }
  }

  /**
   * Update last activity timestamp for a client
   * @param {string} clientId
   */
  function touch(clientId) {
    const entry = pool.get(clientId);
    if (entry) {
      entry.lastActivity = Date.now();
    }
  }

  /**
   * Evict connections that have been idle beyond the timeout
   * @returns {number} Number of connections evicted
   */
  function evictIdle() {
    if (!config.connectionTimeoutMs) return 0;

    const now = Date.now();
    let evicted = 0;

    for (const [clientId, entry] of pool) {
      if (now - entry.lastActivity >= config.connectionTimeoutMs) {
        if (entry.ws.readyState === WebSocket.OPEN) {
          entry.ws.terminate();
        }
        release(clientId);
        evicted++;
      }
    }

    return evicted;
  }

  /**
   * Get pool statistics
   * @returns {{ total: number, byIp: object, maxConnections: number, maxConnectionsPerIp: number }}
   */
  function getStats() {
    const byIp = {};
    for (const [ip, ids] of ipIndex) {
      byIp[ip] = ids.size;
    }
    return {
      total: pool.size,
      byIp,
      maxConnections: config.maxConnections,
      maxConnectionsPerIp: config.maxConnectionsPerIp
    };
  }

  /**
   * Check if a client is in the pool
   * @param {string} clientId
   * @returns {boolean}
   */
  function has(clientId) {
    return pool.has(clientId);
  }

  /**
   * Get all client IDs in the pool
   * @returns {string[]}
   */
  function getClientIds() {
    return [...pool.keys()];
  }

  return { acquire, release, touch, evictIdle, getStats, has, getClientIds };
}

module.exports = { createConnectionPool };
