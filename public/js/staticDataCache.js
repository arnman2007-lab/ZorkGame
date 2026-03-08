/**
 * Client-side cache for static game data (races, classes, items, skills).
 *
 * Stores data in memory with optional TTL (time-to-live).
 * In browsers, can also persist to sessionStorage so refreshes within a
 * session don't re-fetch unchanged data.
 *
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const StaticDataCache = (() => {
  // In-memory store: Map<key, { data, expiresAt }>
  const memCache = new Map();

  // Default TTL: 10 minutes
  const DEFAULT_TTL_MS = 10 * 60 * 1000;

  // sessionStorage prefix to avoid key collisions
  const STORAGE_PREFIX = 'sdc_';

  // ── Helpers ─────────────────────────────────────────────────────────────────

  function now() {
    return Date.now();
  }

  function storageKey(key) {
    return STORAGE_PREFIX + key;
  }

  function getSessionStorage() {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
    return null;
  }

  // ── Core API ─────────────────────────────────────────────────────────────────

  /**
   * Store data under key with an optional TTL.
   * @param {string} key
   * @param {*} data
   * @param {number} [ttlMs=DEFAULT_TTL_MS]  0 = never expires
   */
  function set(key, data, ttlMs) {
    const ttl = ttlMs === undefined ? DEFAULT_TTL_MS : ttlMs;
    const expiresAt = ttl > 0 ? now() + ttl : 0;
    const entry = { data, expiresAt };

    memCache.set(key, entry);

    const ss = getSessionStorage();
    if (ss) {
      try {
        ss.setItem(storageKey(key), JSON.stringify(entry));
      } catch (_) {
        // Ignore storage quota errors
      }
    }
  }

  /**
   * Retrieve data for key. Returns null if missing or expired.
   * @param {string} key
   * @returns {*|null}
   */
  function get(key) {
    // Check memory first
    if (memCache.has(key)) {
      const entry = memCache.get(key);
      if (entry.expiresAt === 0 || entry.expiresAt > now()) {
        return entry.data;
      }
      memCache.delete(key);
    }

    // Fall back to sessionStorage (e.g. after JS module re-evaluated on soft nav)
    const ss = getSessionStorage();
    if (ss) {
      try {
        const raw = ss.getItem(storageKey(key));
        if (raw) {
          const entry = JSON.parse(raw);
          if (entry.expiresAt === 0 || entry.expiresAt > now()) {
            // Warm memory cache
            memCache.set(key, entry);
            return entry.data;
          }
          ss.removeItem(storageKey(key));
        }
      } catch (_) {
        // Ignore parse errors
      }
    }

    return null;
  }

  /**
   * Check if key is present and not expired.
   * @param {string} key
   * @returns {boolean}
   */
  function has(key) {
    return get(key) !== null;
  }

  /**
   * Remove a single entry from memory and sessionStorage.
   * @param {string} key
   */
  function invalidate(key) {
    memCache.delete(key);
    const ss = getSessionStorage();
    if (ss) {
      try { ss.removeItem(storageKey(key)); } catch (_) {}
    }
  }

  /**
   * Clear all entries from memory and sessionStorage.
   */
  function clear() {
    memCache.clear();
    const ss = getSessionStorage();
    if (ss) {
      try {
        const toRemove = [];
        for (let i = 0; i < ss.length; i++) {
          const k = ss.key(i);
          if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
        }
        toRemove.forEach(k => ss.removeItem(k));
      } catch (_) {}
    }
  }

  /**
   * Get data from cache, or call fetchFn to populate it.
   * @param {string} key
   * @param {Function} fetchFn  – async () => data
   * @param {number} [ttlMs]
   * @returns {Promise<*>}
   */
  async function getOrFetch(key, fetchFn, ttlMs) {
    const cached = get(key);
    if (cached !== null) return cached;

    const data = await fetchFn();
    set(key, data, ttlMs);
    return data;
  }

  /**
   * Return a snapshot of cached keys and their expiry info.
   * @returns {{ key: string, expiresAt: number, expired: boolean }[]}
   */
  function getEntries() {
    const result = [];
    for (const [key, entry] of memCache.entries()) {
      const expired = entry.expiresAt > 0 && entry.expiresAt <= now();
      result.push({ key, expiresAt: entry.expiresAt, expired });
    }
    return result;
  }

  return {
    set,
    get,
    has,
    invalidate,
    clear,
    getOrFetch,
    getEntries,
    DEFAULT_TTL_MS
  };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = StaticDataCache;
}
