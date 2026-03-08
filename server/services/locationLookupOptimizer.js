/**
 * Location Lookup Optimizer
 *
 * Provides optimized and cached versions of the most frequently called
 * location queries:
 *
 *  1. getLocationByCoords  - cached coordinate lookup (hot path: every movement)
 *  2. getLocationById      - cached primary-key lookup
 *  3. getLocationWithExits - single JOIN that fetches location + all exits,
 *                            avoiding the two-query pattern used by the base service
 *  4. batchGetLocationsByIds - single IN-list query to load many locations at once,
 *                              eliminating N+1 patterns in room/movement code
 *  5. invalidateLocationCache - write-through cache busting after mutations
 */

'use strict';

const db = require('../database');
const { QueryCache } = require('../utils/queryCache');

// ── Module-level cache (shared across all callers in this process) ────────────

const locationCache = new QueryCache({ ttl: 30 * 1000, maxSize: 2000 }); // 30-second TTL

// ── SQL fragments ─────────────────────────────────────────────────────────────

const LOCATION_COLUMNS = `
  l.id,
  l.map_id,
  l.x_coord,
  l.y_coord,
  l.title,
  l.description,
  l.is_safe_zone,
  l.created_at`;

const EXIT_COLUMNS = `
  le.id        AS exit_id,
  le.direction,
  le.target_location_id,
  le.requires_key,
  tl.title     AS target_title,
  tl.map_id    AS target_map_id,
  tl.x_coord   AS target_x,
  tl.y_coord   AS target_y`;

// ── Internal helpers ──────────────────────────────────────────────────────────

function parseLocation(row) {
  return {
    id: row.id,
    mapId: row.map_id,
    x: row.x_coord,
    y: row.y_coord,
    title: row.title,
    description: row.description,
    isSafeZone: Boolean(row.is_safe_zone),
    createdAt: row.created_at
  };
}

function parseExit(row) {
  return {
    id: row.exit_id,
    direction: row.direction,
    targetLocationId: row.target_location_id,
    requiresKey: row.requires_key || null,
    target: {
      id: row.target_location_id,
      title: row.target_title,
      mapId: row.target_map_id,
      x: row.target_x,
      y: row.target_y
    }
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Look up a location by map + coordinates.
 * Result is cached for 30 seconds to avoid hitting the DB on every movement step.
 *
 * @param {number} mapId
 * @param {number} x
 * @param {number} y
 * @returns {Promise<Object|null>} Parsed location object or null
 */
async function getLocationByCoords(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') return null;
  if (typeof x !== 'number' || typeof y !== 'number') return null;

  const sql = `SELECT ${LOCATION_COLUMNS} FROM locations l WHERE l.map_id = ? AND l.x_coord = ? AND l.y_coord = ?`;
  const params = [mapId, x, y];

  const cached = locationCache.get(sql, params);
  if (cached !== undefined) return cached;

  const row = await db.queryOne(sql, params);
  const result = row ? parseLocation(row) : null;
  locationCache.set(sql, params, result);
  return result;
}

/**
 * Look up a location by primary key.
 * Result is cached for 30 seconds.
 *
 * @param {number} locationId
 * @returns {Promise<Object|null>} Parsed location object or null
 */
async function getLocationById(locationId) {
  if (!locationId || typeof locationId !== 'number') return null;

  const sql = `SELECT ${LOCATION_COLUMNS} FROM locations l WHERE l.id = ?`;
  const params = [locationId];

  const cached = locationCache.get(sql, params);
  if (cached !== undefined) return cached;

  const row = await db.queryOne(sql, params);
  const result = row ? parseLocation(row) : null;
  locationCache.set(sql, params, result);
  return result;
}

/**
 * Fetch a location AND all its exits in a single LEFT JOIN query.
 * Eliminates the two-query pattern (one for location, one for exits) used by
 * the base location service.
 *
 * @param {number} locationId
 * @returns {Promise<Object|null>} Location object with .exits array, or null
 */
async function getLocationWithExits(locationId) {
  if (!locationId || typeof locationId !== 'number') return null;

  const sql = `
    SELECT
      ${LOCATION_COLUMNS},
      ${EXIT_COLUMNS}
    FROM locations l
    LEFT JOIN location_exits le ON le.location_id = l.id
    LEFT JOIN locations tl     ON tl.id = le.target_location_id
    WHERE l.id = ?
    ORDER BY le.direction ASC`;
  const params = [locationId];

  const cached = locationCache.get(sql, params);
  if (cached !== undefined) return cached;

  const rows = await db.query(sql, params);
  if (!rows || rows.length === 0) {
    locationCache.set(sql, params, null);
    return null;
  }

  const location = parseLocation(rows[0]);
  location.exits = rows
    .filter(r => r.exit_id !== null)
    .map(parseExit);

  locationCache.set(sql, params, location);
  return location;
}

/**
 * Load multiple locations by ID in a single IN-list query.
 * Useful for rendering a room's visible neighbour list without N+1 queries.
 *
 * @param {number[]} locationIds
 * @returns {Promise<Object[]>} Array of parsed location objects (order not guaranteed)
 */
async function batchGetLocationsByIds(locationIds) {
  if (!Array.isArray(locationIds) || locationIds.length === 0) return [];

  // Deduplicate and validate
  const ids = [...new Set(locationIds)].filter(id => typeof id === 'number' && id > 0);
  if (ids.length === 0) return [];

  const placeholders = ids.map(() => '?').join(', ');
  const sql = `SELECT ${LOCATION_COLUMNS} FROM locations l WHERE l.id IN (${placeholders})`;
  const params = ids;

  const cached = locationCache.get(sql, params);
  if (cached !== undefined) return cached;

  const rows = await db.query(sql, params);
  const result = rows.map(parseLocation);
  locationCache.set(sql, params, result);
  return result;
}

/**
 * Invalidate cached entries that reference the given location.
 * Call this after any INSERT/UPDATE/DELETE on the locations table.
 *
 * @param {number} [locationId] - If provided, also invalidates locationId-specific entries
 */
function invalidateLocationCache(locationId) {
  // Broad invalidation: clear anything touching the locations table
  locationCache.invalidateByPattern('FROM locations');
  if (locationId) {
    locationCache.invalidateByPattern(`[${locationId}]`);
  }
}

/**
 * Expose the raw cache instance for monitoring / testing.
 */
function getCacheStats() {
  return locationCache.getStats();
}

/**
 * Flush the entire location cache (useful in tests).
 */
function flushCache() {
  return locationCache.flush();
}

module.exports = {
  getLocationByCoords,
  getLocationById,
  getLocationWithExits,
  batchGetLocationsByIds,
  invalidateLocationCache,
  getCacheStats,
  flushCache
};
