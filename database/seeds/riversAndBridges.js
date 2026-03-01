/**
 * Rivers and Bridges Seed
 * Defines specific named locations along the two river corridors of the Main Island.
 *
 * River layout (from mainIslandMap.js):
 *   - Western River: x: 150-470, y: 498-503
 *   - Eastern River: x: 530-750, y: 498-503
 *
 * Four bridges provide special north/south crossings over the river bands.
 * BRIDGE_CONNECTIONS lists each bridge coordinate and the south/north
 * grid coordinates it links together (for use with the special connection system).
 */

/**
 * Western river band boundary
 */
const WESTERN_RIVER_BOUNDS = {
  x1: 150,
  y1: 498,
  x2: 470,
  y2: 503
};

/**
 * Eastern river band boundary
 */
const EASTERN_RIVER_BOUNDS = {
  x1: 530,
  y1: 498,
  x2: 750,
  y2: 503
};

/**
 * Water-based encounter definitions found along the rivers
 */
const RIVER_ENCOUNTERS = {
  RIVER_SERPENT:    { name: 'River Serpent',    level: 7, difficulty: 'hard'   },
  GIANT_FROG:       { name: 'Giant Frog',        level: 2, difficulty: 'easy'   },
  WATER_ELEMENTAL:  { name: 'Water Elemental',   level: 8, difficulty: 'hard'   },
  RIVER_TROLL:      { name: 'River Troll',       level: 6, difficulty: 'hard'   },
  GIANT_PIKE:       { name: 'Giant Pike',         level: 3, difficulty: 'medium' },
  FRESHWATER_CRAB:  { name: 'Freshwater Crab',   level: 1, difficulty: 'easy'   },
  MUD_GOLEM:        { name: 'Mud Golem',          level: 5, difficulty: 'medium' },
  DROWNED_SPIRIT:   { name: 'Drowned Spirit',    level: 5, difficulty: 'medium' },
  MARSH_STRIDER:    { name: 'Marsh Strider',     level: 4, difficulty: 'medium' },
  SNAPPING_TURTLE:  { name: 'Snapping Turtle',   level: 3, difficulty: 'easy'   }
};

/**
 * Named river and bridge locations along the western and eastern rivers.
 * locationType: 'bridge' | 'ford' | 'headwaters' | 'ruins' | 'shallows' |
 *               'bend' | 'stream' | 'crossing' | 'narrows' | 'swamp' | 'estuary'
 * isSafeZone: always false (rivers and bridges are active encounter zones).
 * encounterTable: enemies that can appear at this location.
 */
const RIVER_LOCATIONS = [
  // --- Western River (x: 150-470, y: 498-503) ---
  {
    x: 160,
    y: 500,
    title: 'River Headwaters',
    description: 'The river bubbles up from a series of mossy springs at the edge of the Western Forest. The water is cold and clear here, chattering over pale stones. Giant frogs sun themselves on the flat rocks, and freshwater crabs pick through the pebbles at the waterline.',
    isSafeZone: false,
    locationType: 'headwaters',
    encounterTable: ['Giant Frog', 'Freshwater Crab']
  },
  {
    x: 205,
    y: 500,
    title: 'Old Millstream',
    description: 'The rotted skeleton of a waterwheel leans against the ruins of a stone mill. The millstone lies cracked and half-submerged in the shallows. Drowned spirits drift through the ruins, re-enacting whatever catastrophe claimed them, drawn to the sound of rushing water.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Drowned Spirit', 'Giant Frog']
  },
  {
    x: 250,
    y: 500,
    title: 'Old Stone Bridge',
    description: 'A ancient hump-backed bridge of fitted stone spans the river at its narrowest point. Moss and lichen coat the parapet walls. River trolls lurk beneath the arches in the shadows, demanding toll of flesh or coin from those who dare to cross.',
    isSafeZone: false,
    locationType: 'bridge',
    encounterTable: ['River Troll', 'Giant Pike']
  },
  {
    x: 300,
    y: 500,
    title: 'Mossy River Bank',
    description: 'The river widens here into gentle shallows where the current barely moves. Thick green moss covers every submerged stone. Snapping turtles patrol the shallows, and a giant pike lurks beneath a undercut bank, waiting for something foolish enough to wade in.',
    isSafeZone: false,
    locationType: 'shallows',
    encounterTable: ['Snapping Turtle', 'Giant Pike']
  },
  {
    x: 345,
    y: 500,
    title: "Farmer's Ford",
    description: "A row of large stepping stones crosses the river at a shallow point used for generations by local farmers. The stones are slick with algae. Marsh striders — long-legged insects the size of dogs — skate across the surface and attack with venomous bites when disturbed.",
    isSafeZone: false,
    locationType: 'ford',
    encounterTable: ['Marsh Strider', 'Freshwater Crab']
  },
  {
    x: 390,
    y: 500,
    title: 'Willowbend',
    description: "Long curtains of willow branches trail in the slow current at a broad bend in the river. The water is dark and deep here. A mud golem lurks on the bottom, drawing sediment around itself for camouflage, rising suddenly when prey ventures near the bank.",
    isSafeZone: false,
    locationType: 'bend',
    encounterTable: ['Mud Golem', 'Drowned Spirit']
  },
  {
    x: 435,
    y: 500,
    title: "Merchant's Bridge",
    description: "A sturdy stone bridge on the main trade route connects the western plains to the Starting Town. The bridge is wide enough for two carts to pass, with low walls carved with merchant guild emblems. A river troll has claimed the western arch as its territory and charges a brutal toll.",
    isSafeZone: false,
    locationType: 'bridge',
    encounterTable: ['River Troll', 'Marsh Strider']
  },

  // --- Eastern River (x: 530-750, y: 498-503) ---
  {
    x: 545,
    y: 500,
    title: 'Gateside Stream',
    description: "A narrow channel of the eastern river runs alongside the road leading out of the Starting Town's east gate. The water runs fast and shallow. Freshwater crabs emerge onto the road at dusk to forage, and occasionally a giant frog leaps from the reeds to startle travellers.",
    isSafeZone: false,
    locationType: 'stream',
    encounterTable: ['Freshwater Crab', 'Giant Frog']
  },
  {
    x: 580,
    y: 500,
    title: 'Twin Rocks Crossing',
    description: 'Two massive boulders split the river current here, creating a precarious natural crossing. Agile travellers can leap from rock to rock, but a slip means a dunking in fast cold water. Snapping turtles lurk around the base of the rocks, and giant pike patrol the deep pool below.',
    isSafeZone: false,
    locationType: 'crossing',
    encounterTable: ['Snapping Turtle', 'Giant Pike']
  },
  {
    x: 615,
    y: 500,
    title: 'River Narrows',
    description: "The eastern river squeezes through a rocky channel here, the current churning white and powerful. A water elemental has formed in the turbulence — a churning pillar of river water that attacks anything that enters its stretch. The roaring makes it impossible to hear anything else.",
    isSafeZone: false,
    locationType: 'narrows',
    encounterTable: ['Water Elemental', 'River Serpent']
  },
  {
    x: 645,
    y: 500,
    title: 'Murkwater Shallows',
    description: "The river spreads wide and sluggish here, its banks dissolving into a marshy fringe of reeds and black mud. A river serpent nests in the deeper channels. Marsh striders hunt along the reed beds. The surface is choked with green algae and the smell of mud is strong.",
    isSafeZone: false,
    locationType: 'swamp',
    encounterTable: ['River Serpent', 'Marsh Strider']
  },
  {
    x: 670,
    y: 500,
    title: 'Drowned Village Ruins',
    description: 'Ancient stonework walls and foundations protrude from the river bed — the remains of a settlement swallowed when the river changed course centuries ago. Drowned spirits inhabit every submerged room, recreating the moments of their deaths. Mud golems form from the disturbed silt.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Drowned Spirit', 'Mud Golem']
  },
  {
    x: 703,
    y: 500,
    title: 'Eastern Trade Bridge',
    description: 'The main crossing on the eastern trade road is a broad, flat bridge of yellow limestone with wide arches. Merchant caravans heading for the coastal towns use it daily. A river troll and its mate have taken up residence beneath the largest arch, extracting a bloody toll.',
    isSafeZone: false,
    locationType: 'bridge',
    encounterTable: ['River Troll', 'River Troll']
  },
  {
    x: 730,
    y: 500,
    title: 'River Estuary',
    description: "The eastern river slows and widens dramatically as it nears the coast, its fresh water mingling with tidal saltwater. The banks become mudflats at low tide. A water elemental of unusual size inhabits the mixing zone, feeding on the energy where freshwater meets salt.",
    isSafeZone: false,
    locationType: 'estuary',
    encounterTable: ['Water Elemental', 'Giant Frog']
  },
  {
    x: 748,
    y: 500,
    title: 'Saltwater Confluence',
    description: 'At the very edge of the coastal zone the river loses itself entirely in the sea. The water here is brackish and murky. Freshwater and saltwater creatures compete for territory: freshwater crabs battle giant coastal crabs for the tideline, and river serpents hunt in the channels.',
    isSafeZone: false,
    locationType: 'estuary',
    encounterTable: ['Freshwater Crab', 'River Serpent']
  }
];

/**
 * Bridge special connections.
 * Each entry describes a bridge location and the coordinates it links north/south.
 * southCoord is the tile just south of the river band (y: 497).
 * northCoord is the tile just north of the river band (y: 504).
 * These connections allow players to cross the river via the bridge locations
 * using the special connection system.
 */
const BRIDGE_CONNECTIONS = [
  {
    name: 'Old Stone Bridge',
    bridgeCoord: { x: 250, y: 500 },
    southCoord: { x: 250, y: 497 },
    northCoord: { x: 250, y: 504 }
  },
  {
    name: "Farmer's Ford",
    bridgeCoord: { x: 345, y: 500 },
    southCoord: { x: 345, y: 497 },
    northCoord: { x: 345, y: 504 }
  },
  {
    name: "Merchant's Bridge",
    bridgeCoord: { x: 435, y: 500 },
    southCoord: { x: 435, y: 497 },
    northCoord: { x: 435, y: 504 }
  },
  {
    name: 'Eastern Trade Bridge',
    bridgeCoord: { x: 703, y: 500 },
    southCoord: { x: 703, y: 497 },
    northCoord: { x: 703, y: 504 }
  }
];

/**
 * Check whether a coordinate falls within either river band
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if within western or eastern river bounds
 */
function isInRiverBounds(x, y) {
  const inWest = x >= WESTERN_RIVER_BOUNDS.x1 && x <= WESTERN_RIVER_BOUNDS.x2 &&
                 y >= WESTERN_RIVER_BOUNDS.y1 && y <= WESTERN_RIVER_BOUNDS.y2;
  const inEast = x >= EASTERN_RIVER_BOUNDS.x1 && x <= EASTERN_RIVER_BOUNDS.x2 &&
                 y >= EASTERN_RIVER_BOUNDS.y1 && y <= EASTERN_RIVER_BOUNDS.y2;
  return inWest || inEast;
}

/**
 * Get the named river/bridge location at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Location definition or null
 */
function getRiverLocationAt(x, y) {
  return RIVER_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all river locations of a specific type
 * @param {string} locationType - Type such as 'bridge', 'ford', 'ruins', etc.
 * @returns {Array} Array of matching location definitions
 */
function getRiverLocationsByType(locationType) {
  return RIVER_LOCATIONS.filter(loc => loc.locationType === locationType);
}

/**
 * Get all river locations that include a specific enemy in their encounter table
 * @param {string} enemyName - Name of the enemy to search for
 * @returns {Array} Array of locations where this enemy can be encountered
 */
function getRiverLocationsByEncounter(enemyName) {
  return RIVER_LOCATIONS.filter(loc => loc.encounterTable.includes(enemyName));
}

/**
 * Get all bridge connection definitions (for use with the special connection system)
 * @returns {Array} Array of bridge connection objects
 */
function getBridgeConnections() {
  return BRIDGE_CONNECTIONS;
}

/**
 * Seed the river and bridge named locations into the database.
 * Inserts (or updates) each named location by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and updated locations
 */
async function seedRiversAndBridges(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of RIVER_LOCATIONS) {
    const result = await db.query(
      `INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         is_safe_zone = VALUES(is_safe_zone)`,
      [mapId, loc.x, loc.y, loc.title, loc.description, loc.isSafeZone]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      updated++;
    }
  }

  return {
    total: RIVER_LOCATIONS.length,
    inserted,
    updated,
    bridgeConnections: BRIDGE_CONNECTIONS.length
  };
}

module.exports = {
  WESTERN_RIVER_BOUNDS,
  EASTERN_RIVER_BOUNDS,
  RIVER_ENCOUNTERS,
  RIVER_LOCATIONS,
  BRIDGE_CONNECTIONS,
  isInRiverBounds,
  getRiverLocationAt,
  getRiverLocationsByType,
  getRiverLocationsByEncounter,
  getBridgeConnections,
  seedRiversAndBridges
};
