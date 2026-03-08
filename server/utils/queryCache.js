/**
 * Database query caching layer
 * In-memory LRU-style cache with TTL support for frequently repeated queries
 */

const DEFAULT_TTL_MS = 60 * 1000; // 1 minute
const DEFAULT_MAX_SIZE = 500;      // max cached entries

class QueryCache {
  constructor({ ttl = DEFAULT_TTL_MS, maxSize = DEFAULT_MAX_SIZE } = {}) {
    this.ttl = ttl;
    this.maxSize = maxSize;
    this._cache = new Map();
    this._stats = { hits: 0, misses: 0, evictions: 0 };
  }

  /**
   * Build a deterministic cache key from SQL and params.
   */
  _buildKey(sql, params) {
    return sql + '|' + JSON.stringify(params);
  }

  /**
   * Get a cached result. Returns undefined on miss or expiry.
   */
  get(sql, params) {
    const key = this._buildKey(sql, params);
    const entry = this._cache.get(key);

    if (!entry) {
      this._stats.misses++;
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this._cache.delete(key);
      this._stats.misses++;
      return undefined;
    }

    // Refresh position for LRU ordering
    this._cache.delete(key);
    this._cache.set(key, entry);
    this._stats.hits++;
    return entry.value;
  }

  /**
   * Store a query result.
   * @param {string} sql
   * @param {Array} params
   * @param {*} value  - the query result to cache
   * @param {number} [ttl]  - optional per-entry TTL override in ms
   */
  set(sql, params, value, ttl) {
    const key = this._buildKey(sql, params);
    const expiresAt = Date.now() + (ttl !== undefined ? ttl : this.ttl);

    // Evict oldest entry if at capacity
    if (this._cache.size >= this.maxSize && !this._cache.has(key)) {
      const oldestKey = this._cache.keys().next().value;
      this._cache.delete(oldestKey);
      this._stats.evictions++;
    }

    this._cache.set(key, { value, expiresAt });
  }

  /**
   * Invalidate a specific cached query.
   */
  invalidate(sql, params) {
    const key = this._buildKey(sql, params);
    return this._cache.delete(key);
  }

  /**
   * Invalidate all entries whose key contains the given substring (e.g., a table name).
   * Useful for write-through invalidation: pass the table name after an UPDATE/INSERT.
   */
  invalidateByPattern(pattern) {
    let count = 0;
    for (const key of this._cache.keys()) {
      if (key.includes(pattern)) {
        this._cache.delete(key);
        count++;
      }
    }
    return count;
  }

  /**
   * Remove all expired entries.  Call periodically to reclaim memory.
   */
  prune() {
    const now = Date.now();
    let count = 0;
    for (const [key, entry] of this._cache.entries()) {
      if (now > entry.expiresAt) {
        this._cache.delete(key);
        count++;
      }
    }
    return count;
  }

  /**
   * Clear the entire cache.
   */
  flush() {
    const size = this._cache.size;
    this._cache.clear();
    return size;
  }

  /**
   * Cache statistics.
   */
  getStats() {
    return {
      size: this._cache.size,
      hits: this._stats.hits,
      misses: this._stats.misses,
      evictions: this._stats.evictions,
      hitRate: this._stats.hits + this._stats.misses === 0
        ? 0
        : this._stats.hits / (this._stats.hits + this._stats.misses)
    };
  }

  /**
   * Reset statistics counters.
   */
  resetStats() {
    this._stats = { hits: 0, misses: 0, evictions: 0 };
  }
}

// ── Singleton default cache instance ────────────────────────────────────────

const defaultCache = new QueryCache();

/**
 * Wrap a db.query call with caching.
 *
 * @param {Function} queryFn  - the underlying query function (sql, params) => Promise
 * @param {string}   sql
 * @param {Array}    [params=[]]
 * @param {Object}   [options]
 * @param {number}   [options.ttl]     - TTL override in ms
 * @param {QueryCache} [options.cache] - cache instance (defaults to singleton)
 * @returns {Promise<*>} cached or fresh query result
 */
async function cachedQuery(queryFn, sql, params = [], options = {}) {
  const cache = options.cache || defaultCache;
  const cached = cache.get(sql, params);
  if (cached !== undefined) {
    return cached;
  }

  const result = await queryFn(sql, params);
  cache.set(sql, params, result, options.ttl);
  return result;
}

module.exports = {
  QueryCache,
  defaultCache,
  cachedQuery
};
