/**
 * Starting Town Locations Seed
 * Defines specific named locations within the Starting Town safe zone.
 *
 * The Starting Town is a circle of radius 30 centered at (500, 500).
 * All locations here are marked is_safe_zone: true.
 *
 * Locations include:
 *   - Town Square (center hub)
 *   - Key buildings: inn, blacksmith, general store, chapel, barracks, market
 *   - Town gates (north, south, east, west) at the town perimeter
 *   - Town well (community landmark)
 */

const { STARTING_COORDS } = require('./mainIslandMap');

/**
 * Named locations within the Starting Town safe zone.
 * All coordinates are within radius 30 of STARTING_COORDS (500, 500).
 */
const TOWN_LOCATIONS = [
  {
    x: 500,
    y: 500,
    title: 'Town Square',
    description: 'The heart of Starting Town. A broad cobblestone plaza stretches before you, ringed by shops and civic buildings. A weathered signpost at the center points toward the town gates. New arrivals often find their footing here.',
    isSafeZone: true,
    locationType: 'plaza'
  },
  {
    x: 498,
    y: 505,
    title: 'The Rusty Flagon Inn',
    description: 'A warm and welcoming inn that smells of hearth smoke and roasting meat. Weary travelers rest at long wooden tables while the innkeeper bustles about. You can rent a room here and set this as your respawn point.',
    isSafeZone: true,
    locationType: 'inn'
  },
  {
    x: 504,
    y: 497,
    title: 'Ironforge Blacksmith',
    description: 'The rhythmic clang of hammer on anvil fills the air. The blacksmith\'s forge glows orange in the dim interior. Weapons, armor, and tools of all kinds are displayed on wooden racks.',
    isSafeZone: true,
    locationType: 'shop'
  },
  {
    x: 496,
    y: 497,
    title: 'General Goods Store',
    description: 'Shelves packed floor to ceiling with provisions, rope, torches, and miscellaneous supplies. The shopkeeper eyes you with a merchant\'s practiced smile. Whatever you need for adventuring, you\'ll likely find it here.',
    isSafeZone: true,
    locationType: 'shop'
  },
  {
    x: 500,
    y: 497,
    title: 'Town Well',
    description: 'A stone well stands in a small courtyard north of the town square. The bucket descends into cool depths below. Townsfolk gather here to fill their jugs and exchange gossip.',
    isSafeZone: true,
    locationType: 'landmark'
  },
  {
    x: 500,
    y: 503,
    title: 'Chapel of the Light',
    description: 'A modest stone chapel with stained glass windows that cast colored light across the pews. Candles flicker on the altar. Clerics here offer blessings and tend to the wounded.',
    isSafeZone: true,
    locationType: 'chapel'
  },
  {
    x: 503,
    y: 503,
    title: 'Town Market',
    description: 'A lively open-air market where vendors sell fresh produce, handmade goods, and curiosities from distant lands. The noise and bustle make it easy to lose yourself — or find a bargain.',
    isSafeZone: true,
    locationType: 'market'
  },
  {
    x: 497,
    y: 503,
    title: 'Guard Barracks',
    description: 'The headquarters of the town guard. Armored soldiers train in the yard while others keep watch at the entrance. The town guard keeps the peace and can point you toward adventure.',
    isSafeZone: true,
    locationType: 'barracks'
  },
  {
    x: 500,
    y: 527,
    title: 'North Town Gate',
    description: 'Two tall wooden gates stand open, flanked by stone towers where guards keep watch. Beyond the gate, a road winds northward toward the mountains. The safe warmth of the town ends here.',
    isSafeZone: true,
    locationType: 'gate'
  },
  {
    x: 500,
    y: 473,
    title: 'South Town Gate',
    description: 'The south gate opens onto a road that stretches into the open plains. Merchants occasionally arrive from this direction with carts of goods. Guards check travelers passing through.',
    isSafeZone: true,
    locationType: 'gate'
  },
  {
    x: 527,
    y: 500,
    title: 'East Town Gate',
    description: 'The east gate faces a road leading toward the river and the eastern coast beyond. The sound of flowing water is faintly audible in the distance. Fishermen and traders use this route often.',
    isSafeZone: true,
    locationType: 'gate'
  },
  {
    x: 473,
    y: 500,
    title: 'West Town Gate',
    description: 'The west gate opens onto a road that disappears into dense forest. Hunters and rangers enter and exit here. The forest can be seen in the near distance, dark and full of mystery.',
    isSafeZone: true,
    locationType: 'gate'
  }
];

/**
 * Center coordinates of the Starting Town safe zone
 */
const TOWN_CENTER = {
  x: STARTING_COORDS.x,
  y: STARTING_COORDS.y
};

/**
 * Radius of the Starting Town safe zone (must match mainIslandMap TERRAIN_ZONES town zone)
 */
const TOWN_RADIUS = 30;

/**
 * Check whether a coordinate is within the Starting Town safe zone
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if within the town safe zone
 */
function isInTownSafeZone(x, y) {
  const dist = Math.sqrt(
    Math.pow(x - TOWN_CENTER.x, 2) + Math.pow(y - TOWN_CENTER.y, 2)
  );
  return dist <= TOWN_RADIUS;
}

/**
 * Get the named town location definition at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Location definition or null if no named location at that coord
 */
function getTownLocationAt(x, y) {
  return TOWN_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all town locations of a specific type
 * @param {string} locationType - Type such as 'gate', 'shop', 'inn', etc.
 * @returns {Array} Array of matching location definitions
 */
function getTownLocationsByType(locationType) {
  return TOWN_LOCATIONS.filter(loc => loc.locationType === locationType);
}

/**
 * Seed the starting town named locations into the database.
 * Inserts (or updates) each named location record by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and skipped locations
 */
async function seedStartingTownLocations(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of TOWN_LOCATIONS) {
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
      // ON DUPLICATE KEY UPDATE affects 2 rows when it updates
      updated++;
    }
  }

  return {
    total: TOWN_LOCATIONS.length,
    inserted,
    updated
  };
}

module.exports = {
  TOWN_LOCATIONS,
  TOWN_CENTER,
  TOWN_RADIUS,
  isInTownSafeZone,
  getTownLocationAt,
  getTownLocationsByType,
  seedStartingTownLocations
};
