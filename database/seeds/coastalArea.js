/**
 * Coastal Area Seed
 * Defines specific named locations within the Eastern Coast area.
 *
 * The Eastern Coast spans x: 750-999, y: 0-699 in the Main Island map.
 * All coastal locations are NOT safe zones and have encounter tables listing
 * the enemies that can be found at each location.
 *
 * Locations range from sandy southern beaches up through rocky northern coves
 * and sea cliffs that meet the mountain foothills.
 */

/**
 * Coastal region boundary definition (matches mainIslandMap Eastern Coast zone)
 */
const COASTAL_BOUNDS = {
  x1: 750,
  y1: 0,
  x2: 999,
  y2: 699
};

/**
 * Basic encounter definitions available along the coast
 */
const COASTAL_ENCOUNTERS = {
  SEA_SERPENT:     { name: 'Sea Serpent',     level: 10, difficulty: 'hard'   },
  PIRATE_RAIDER:   { name: 'Pirate Raider',   level: 5,  difficulty: 'medium' },
  PIRATE_CAPTAIN:  { name: 'Pirate Captain',  level: 8,  difficulty: 'hard'   },
  GIANT_CRAB:      { name: 'Giant Crab',      level: 4,  difficulty: 'medium' },
  SAND_SHARK:      { name: 'Sand Shark',      level: 6,  difficulty: 'hard'   },
  SEAGULL_SWARM:   { name: 'Seagull Swarm',   level: 2,  difficulty: 'easy'   },
  SALTWATER_CROC:  { name: 'Saltwater Croc',  level: 7,  difficulty: 'hard'   },
  SMUGGLER:        { name: 'Smuggler',         level: 4,  difficulty: 'medium' },
  GHOST_SAILOR:    { name: 'Ghost Sailor',    level: 6,  difficulty: 'medium' },
  TIDE_ELEMENTAL:  { name: 'Tide Elemental',  level: 9,  difficulty: 'hard'   }
};

/**
 * Named coastal locations with encounter tables.
 * encounterTable: array of enemy names that can appear at this location.
 * isSafeZone: always false for coastal locations (active combat zone).
 * locationType: sub-classification of the coastal tile.
 */
const COASTAL_LOCATIONS = [
  {
    x: 800,
    y: 50,
    title: 'Southern Sandy Beach',
    description: 'A broad sweep of pale sand stretches along the southern coast. Warm waves lap at the shore and leave lines of foam and debris. Giant crabs emerge from the surf at low tide, their claws clicking as they scuttle across the exposed flats.',
    isSafeZone: false,
    locationType: 'beach',
    encounterTable: ['Giant Crab', 'Seagull Swarm']
  },
  {
    x: 950,
    y: 80,
    title: 'Wrecker\'s Point',
    description: 'A jagged finger of rock juts into the sea at the southern tip of the island. The bones of a dozen wrecked ships lie scattered across the reef. Salvagers and smugglers work these waters, and they do not welcome uninvited company.',
    isSafeZone: false,
    locationType: 'reef',
    encounterTable: ['Smuggler', 'Pirate Raider']
  },
  {
    x: 770,
    y: 150,
    title: 'Saltmarsh Flats',
    description: 'A wide expanse of brackish marsh separates the coast from drier inland ground. Reed beds rise above the murky water, and the air smells of brine and rot. Saltwater crocodiles lurk motionless among the reeds, nearly invisible until they strike.',
    isSafeZone: false,
    locationType: 'marsh',
    encounterTable: ['Saltwater Croc', 'Giant Crab']
  },
  {
    x: 900,
    y: 180,
    title: 'Smuggler\'s Cove',
    description: 'A hidden inlet screened by overhanging cliffs and dense scrub provides perfect cover for illicit trade. Crates of contraband are stacked beneath oilskin tarps. Armed smugglers keep watch from the cliff tops and attack anyone who threatens their operation.',
    isSafeZone: false,
    locationType: 'cove',
    encounterTable: ['Smuggler', 'Smuggler', 'Pirate Raider']
  },
  {
    x: 820,
    y: 250,
    title: 'Fisherman\'s Ruin',
    description: 'The charred remains of a small fishing village cling to the coast here. Pirates raided and burned it some years past. Only the stone chimney stacks still stand. Ghost sailors drift through the ruins at night, re-enacting their final moments in an endless loop.',
    isSafeZone: false,
    locationType: 'wreck',
    encounterTable: ['Ghost Sailor', 'Ghost Sailor']
  },
  {
    x: 960,
    y: 280,
    title: 'The Coral Shallows',
    description: 'Vivid coral formations rise just beneath the crystal-clear surface of the water here. The beauty is deceptive — sand sharks patrol these shallows hunting for prey. Their dorsal fins cut silently through the water before they surge upward to attack.',
    isSafeZone: false,
    locationType: 'reef',
    encounterTable: ['Sand Shark', 'Giant Crab']
  },
  {
    x: 780,
    y: 340,
    title: 'Abandoned Lighthouse',
    description: 'A tall stone lighthouse rises from a rocky promontory, its lamp long since dark. The interior stairs have partially collapsed. Ghost sailors haunt the structure, still dutifully climbing to tend a light that no longer burns, warning ships that no longer come.',
    isSafeZone: false,
    locationType: 'lighthouse',
    encounterTable: ['Ghost Sailor', 'Pirate Raider']
  },
  {
    x: 880,
    y: 370,
    title: 'Pirate Anchorage',
    description: 'Three pirate vessels rock at anchor in a natural deep-water bay. Longboats ferry pirates to and from the shore, where a rough camp of tents and fire pits has been established. A scarred pirate captain directs operations with bellowed commands.',
    isSafeZone: false,
    locationType: 'harbor',
    encounterTable: ['Pirate Raider', 'Pirate Raider', 'Pirate Captain']
  },
  {
    x: 990,
    y: 400,
    title: 'Sea Serpent\'s Channel',
    description: 'A narrow channel between two rocky islands churns with dangerous currents. The passage is known to sailors as the Gullet for good reason — a massive sea serpent lairs in the deep water here and has sunk many vessels. Its scaled coils surface without warning.',
    isSafeZone: false,
    locationType: 'channel',
    encounterTable: ['Sea Serpent', 'Tide Elemental']
  },
  {
    x: 810,
    y: 440,
    title: 'Driftwood Docks',
    description: 'Ramshackle wooden docks jut into a sheltered bay, built from salvaged timber and ship planking. The structure looks ready to collapse at any moment. Pirates use it as a staging point for raids on merchant shipping, and the docks are never truly deserted.',
    isSafeZone: false,
    locationType: 'dock',
    encounterTable: ['Pirate Raider', 'Smuggler']
  },
  {
    x: 940,
    y: 490,
    title: 'Tide Pool Caves',
    description: 'A labyrinth of sea caves carved by centuries of wave action opens at low tide. The walls glisten with bioluminescent algae. Tide elementals form in the larger pools — churning pillars of saltwater and sea foam with surprising strength.',
    isSafeZone: false,
    locationType: 'cave',
    encounterTable: ['Tide Elemental', 'Giant Crab']
  },
  {
    x: 760,
    y: 540,
    title: 'Eastern Cliff Path',
    description: 'A narrow trail cut into the face of the coastal cliffs winds along the shoreline far above the surf. The path is barely wide enough for one person and the footing is treacherous on wet stone. Seagull swarms nest in the crevices and attack anything that disturbs them.',
    isSafeZone: false,
    locationType: 'cliff',
    encounterTable: ['Seagull Swarm', 'Pirate Raider']
  },
  {
    x: 870,
    y: 580,
    title: 'Sunken Ship Graveyard',
    description: 'The masts of dozens of sunken ships protrude from the shallow water here like a forest of rotting timbers. Ghost sailors crew these vessels in death as they did in life, trapped between the mortal world and whatever lies beyond. The area carries an unnatural chill.',
    isSafeZone: false,
    locationType: 'wreck',
    encounterTable: ['Ghost Sailor', 'Ghost Sailor', 'Ghost Sailor']
  },
  {
    x: 980,
    y: 620,
    title: 'Serpent\'s Skull Cove',
    description: 'A sea stack carved by erosion into the rough shape of a serpent\'s skull looms at the entrance to this secluded cove. The formation gives the place its name. The waters here run unusually deep and cold, and the sea serpent is known to feed in this area at dusk.',
    isSafeZone: false,
    locationType: 'cove',
    encounterTable: ['Sea Serpent', 'Sand Shark']
  },
  {
    x: 800,
    y: 670,
    title: 'Northern Coastal Cliffs',
    description: 'The coast grows dramatic and rugged as it approaches the northern mountains. Sheer cliffs drop straight into churning surf. Tide elementals surge up the cliff faces during storms, and the spray carries an electric charge. The mountains are visible through the mist to the north.',
    isSafeZone: false,
    locationType: 'cliff',
    encounterTable: ['Tide Elemental', 'Seagull Swarm']
  }
];

/**
 * Check whether a coordinate is within the eastern coastal bounds
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if within coastal bounds
 */
function isInCoastalBounds(x, y) {
  return x >= COASTAL_BOUNDS.x1 && x <= COASTAL_BOUNDS.x2 &&
         y >= COASTAL_BOUNDS.y1 && y <= COASTAL_BOUNDS.y2;
}

/**
 * Get the named coastal location at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Location definition or null if no named location at that coord
 */
function getCoastalLocationAt(x, y) {
  return COASTAL_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all coastal locations of a specific type
 * @param {string} locationType - Type such as 'beach', 'cove', 'cliff', etc.
 * @returns {Array} Array of matching location definitions
 */
function getCoastalLocationsByType(locationType) {
  return COASTAL_LOCATIONS.filter(loc => loc.locationType === locationType);
}

/**
 * Get all coastal locations that include a specific enemy in their encounter table
 * @param {string} enemyName - Name of the enemy to search for
 * @returns {Array} Array of locations where this enemy can be encountered
 */
function getCoastalLocationsByEncounter(enemyName) {
  return COASTAL_LOCATIONS.filter(loc => loc.encounterTable.includes(enemyName));
}

/**
 * Seed the coastal area named locations into the database.
 * Inserts (or updates) each named location by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and updated locations
 */
async function seedCoastalArea(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of COASTAL_LOCATIONS) {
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
      // ON DUPLICATE KEY UPDATE affects 2 rows when updating
      updated++;
    }
  }

  return {
    total: COASTAL_LOCATIONS.length,
    inserted,
    updated
  };
}

module.exports = {
  COASTAL_BOUNDS,
  COASTAL_ENCOUNTERS,
  COASTAL_LOCATIONS,
  isInCoastalBounds,
  getCoastalLocationAt,
  getCoastalLocationsByType,
  getCoastalLocationsByEncounter,
  seedCoastalArea
};
