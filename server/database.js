/**
 * Database connection pool utility with error handling
 * Uses mysql2 promise-based connection pool
 */

const mysql = require('mysql2/promise');
const queryPerformanceMonitor = require('./utils/queryPerformanceMonitor');

// Pool tuning parameters from environment variables
const poolTuning = {
  connectionLimit: parseInt(process.env.DB_POOL_CONNECTION_LIMIT || '10', 10),
  queueLimit: parseInt(process.env.DB_POOL_QUEUE_LIMIT || '0', 10),
  connectTimeout: parseInt(process.env.DB_POOL_CONNECT_TIMEOUT || '10000', 10),
  acquireTimeout: parseInt(process.env.DB_POOL_ACQUIRE_TIMEOUT || '10000', 10),
  idleTimeout: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '60000', 10),
  maxIdle: parseInt(process.env.DB_POOL_MAX_IDLE || '10', 10)
};

// Default configuration (can be overridden by environment variables)
const defaultConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'zork_mmorpg',
  waitForConnections: true,
  connectionLimit: poolTuning.connectionLimit,
  queueLimit: poolTuning.queueLimit,
  connectTimeout: poolTuning.connectTimeout,
  idleTimeout: poolTuning.idleTimeout,
  maxIdle: poolTuning.maxIdle,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
};

// Pool metrics tracking
const poolMetrics = {
  totalQueries: 0,
  failedQueries: 0,
  totalAcquireTime: 0,
  acquireCount: 0,
  peakConnections: 0
};

let pool = null;

/**
 * Creates and returns the database connection pool
 * @param {Object} config - Optional configuration to override defaults
 * @returns {Object} - MySQL connection pool
 */
function createPool(config = {}) {
  if (pool) {
    return pool;
  }

  const poolConfig = { ...defaultConfig, ...config };

  pool = mysql.createPool(poolConfig);

  // Add error handler for the pool
  pool.on('connection', (connection) => {
    connection.on('error', (err) => {
      console.error('Database connection error:', err.message);
    });
  });

  return pool;
}

/**
 * Gets the existing pool or creates a new one
 * @returns {Object} - MySQL connection pool
 */
function getPool() {
  if (!pool) {
    return createPool();
  }
  return pool;
}

/**
 * Executes a query with error handling
 * @param {string} sql - SQL query string
 * @param {Array} params - Query parameters
 * @returns {Promise<Array>} - Query results
 */
async function query(sql, params = []) {
  const db = getPool();
  const acquireStart = Date.now();
  poolMetrics.totalQueries++;
  let success = true;
  try {
    const [results] = await db.execute(sql, params);
    poolMetrics.totalAcquireTime += Date.now() - acquireStart;
    poolMetrics.acquireCount++;
    return results;
  } catch (err) {
    success = false;
    poolMetrics.failedQueries++;
    const error = new Error(`Database query failed: ${err.message}`);
    error.code = err.code;
    error.sqlState = err.sqlState;
    error.sqlMessage = err.sqlMessage;
    throw error;
  } finally {
    const durationMs = Date.now() - acquireStart;
    queryPerformanceMonitor.recordQuery(sql, durationMs, success);
  }
}

/**
 * Executes a query and returns a single row
 * @param {string} sql - SQL query string
 * @param {Array} params - Query parameters
 * @returns {Promise<Object|null>} - Single row or null
 */
async function queryOne(sql, params = []) {
  const results = await query(sql, params);
  return results.length > 0 ? results[0] : null;
}

/**
 * Begins a transaction and returns a connection
 * @returns {Promise<Object>} - Connection with active transaction
 */
async function beginTransaction() {
  const db = getPool();
  const connection = await db.getConnection();
  await connection.beginTransaction();
  return connection;
}

/**
 * Commits a transaction and releases the connection
 * @param {Object} connection - Connection with active transaction
 */
async function commitTransaction(connection) {
  try {
    await connection.commit();
  } finally {
    connection.release();
  }
}

/**
 * Rolls back a transaction and releases the connection
 * @param {Object} connection - Connection with active transaction
 */
async function rollbackTransaction(connection) {
  try {
    await connection.rollback();
  } finally {
    connection.release();
  }
}

/**
 * Executes multiple queries within a transaction
 * @param {Function} callback - Function that receives the connection and executes queries
 * @returns {Promise<*>} - Result of the callback
 */
async function transaction(callback) {
  const connection = await beginTransaction();
  try {
    const result = await callback(connection);
    await commitTransaction(connection);
    return result;
  } catch (err) {
    await rollbackTransaction(connection);
    throw err;
  }
}

/**
 * Tests the database connection
 * @returns {Promise<boolean>} - True if connection successful
 */
async function testConnection() {
  try {
    const db = getPool();
    const connection = await db.getConnection();
    await connection.ping();
    connection.release();
    return true;
  } catch (err) {
    throw new Error(`Database connection test failed: ${err.message}`);
  }
}

/**
 * Gets current pool tuning configuration
 * @returns {Object} - Pool tuning parameters
 */
function getPoolTuning() {
  return { ...poolTuning };
}

/**
 * Gets pool health metrics including utilization and query stats
 * @returns {Object} - Pool health report
 */
function getPoolHealth() {
  const stats = getPoolStats();
  const avgAcquireTime = poolMetrics.acquireCount > 0
    ? Math.round(poolMetrics.totalAcquireTime / poolMetrics.acquireCount)
    : 0;
  const utilizationPct = poolTuning.connectionLimit > 0
    ? Math.round((stats.totalConnections / poolTuning.connectionLimit) * 100)
    : 0;

  if (stats.totalConnections > poolMetrics.peakConnections) {
    poolMetrics.peakConnections = stats.totalConnections;
  }

  return {
    pool: stats,
    tuning: poolTuning,
    metrics: {
      totalQueries: poolMetrics.totalQueries,
      failedQueries: poolMetrics.failedQueries,
      avgAcquireTimeMs: avgAcquireTime,
      peakConnections: poolMetrics.peakConnections,
      utilizationPct
    }
  };
}

/**
 * Resets pool metrics counters
 */
function resetPoolMetrics() {
  poolMetrics.totalQueries = 0;
  poolMetrics.failedQueries = 0;
  poolMetrics.totalAcquireTime = 0;
  poolMetrics.acquireCount = 0;
  poolMetrics.peakConnections = 0;
}

/**
 * Gets database connection statistics
 * @returns {Object} - Pool statistics
 */
function getPoolStats() {
  if (!pool) {
    return {
      initialized: false,
      totalConnections: 0,
      freeConnections: 0,
      pendingRequests: 0
    };
  }

  const poolInstance = pool.pool;
  return {
    initialized: true,
    totalConnections: poolInstance._allConnections?.length || 0,
    freeConnections: poolInstance._freeConnections?.length || 0,
    pendingRequests: poolInstance._connectionQueue?.length || 0
  };
}

/**
 * Closes all connections in the pool
 * @returns {Promise<void>}
 */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Resets the pool (useful for testing)
 */
function resetPool() {
  pool = null;
}

module.exports = {
  createPool,
  getPool,
  query,
  queryOne,
  beginTransaction,
  commitTransaction,
  rollbackTransaction,
  transaction,
  testConnection,
  getPoolStats,
  getPoolTuning,
  getPoolHealth,
  resetPoolMetrics,
  closePool,
  resetPool,
  queryPerformanceMonitor
};
