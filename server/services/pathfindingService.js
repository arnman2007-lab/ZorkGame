/**
 * Pathfinding Service
 * BFS-based shortest path finding using the location_exits graph.
 *
 * Exits are treated as bidirectional for pathfinding purposes (if you can walk
 * north from A to B, the graph edge A→B exists; B→A only exists if there is a
 * return exit row).  All edges have weight 1 (one room = one step).
 *
 * Door exits are included — they represent valid travel paths even if a player
 * would normally see a confirmation prompt.
 */

const db = require('../database');

// ── Graph cache ────────────────────────────────────────────────────────────────
// We cache the adjacency list for GRAPH_TTL_MS milliseconds to avoid hammering
// the DB on every supplier-distance request.

const GRAPH_TTL_MS = 60_000; // 1 minute

let _graph     = null;   // Map<locationId, Set<locationId>>
let _graphTime = 0;

async function getGraph() {
  const now = Date.now();
  if (_graph && now - _graphTime < GRAPH_TTL_MS) return _graph;

  const rows = await db.query(
    'SELECT location_id, target_location_id FROM location_exits',
    []
  );

  const graph = new Map();

  function addEdge(from, to) {
    if (!graph.has(from)) graph.set(from, new Set());
    graph.get(from).add(to);
  }

  for (const row of rows) {
    addEdge(row.location_id, row.target_location_id);
    // Exits are one-directional in the DB; a return exit row handles the other
    // direction.  Do NOT add synthetic reverse edges here — that would make
    // one-way passages traversable backwards.
  }

  _graph     = graph;
  _graphTime = now;
  return graph;
}

/**
 * Invalidate the cached graph (call after map edits).
 */
function invalidateGraphCache() {
  _graph = null;
}

// ── BFS ───────────────────────────────────────────────────────────────────────

/**
 * Run BFS from `startLocationId` and return a Map<locationId, distance>.
 * Only locations reachable through valid exits are included.
 *
 * @param {number} startLocationId
 * @returns {Promise<Map<number, number>>}
 */
async function bfsDistances(startLocationId) {
  const graph    = await getGraph();
  const dist     = new Map();
  const queue    = [startLocationId];
  dist.set(startLocationId, 0);

  while (queue.length > 0) {
    const current = queue.shift();
    const d       = dist.get(current);
    const neighbors = graph.get(current) || new Set();

    for (const next of neighbors) {
      if (!dist.has(next)) {
        dist.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  return dist;
}

/**
 * Shortest path distance between two locations.
 * Returns Infinity if unreachable.
 *
 * @param {number} fromLocationId
 * @param {number} toLocationId
 * @returns {Promise<number>}
 */
async function distance(fromLocationId, toLocationId) {
  if (fromLocationId === toLocationId) return 0;
  const dist = await bfsDistances(fromLocationId);
  return dist.has(toLocationId) ? dist.get(toLocationId) : Infinity;
}

/**
 * Sort a list of candidate NPC rows by their true path distance from a given
 * location.  Each row must have a `location_id` field.
 *
 * Unreachable NPCs are placed at the end.
 *
 * @param {number}   fromLocationId  - The shop's location
 * @param {Object[]} npcRows         - Array of NPC objects with location_id
 * @returns {Promise<Object[]>}      - Same array, sorted by distance ascending
 */
async function sortNpcsByDistance(fromLocationId, npcRows) {
  if (!fromLocationId || npcRows.length === 0) return npcRows;

  const dist = await bfsDistances(fromLocationId);

  return [...npcRows].sort((a, b) => {
    const da = dist.has(a.location_id) ? dist.get(a.location_id) : Infinity;
    const db_ = dist.has(b.location_id) ? dist.get(b.location_id) : Infinity;
    return da - db_;
  });
}

module.exports = {
  bfsDistances,
  distance,
  sortNpcsByDistance,
  invalidateGraphCache
};
