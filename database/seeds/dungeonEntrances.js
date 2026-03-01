/**
 * Dungeon Entrances Seed
 * Defines named dungeon entrance locations scattered across the Main Island.
 *
 * Entrances are placed in all terrain zones:
 *   - Western Forest  (x: 0-199,   y: 0-699)
 *   - Northern Mountains (y: 700-999)
 *   - Eastern Coast   (x: 750-999, y: 0-699)
 *   - Plains          (everything else)
 *
 * Each entrance leads to a named dungeon instance. The 'dungeonName' field
 * records the instanced map the entrance connects to (for use with the
 * portal/special connection system when dungeon instances are built).
 */

/**
 * Enemy encounter definitions found at dungeon entrances.
 */
const DUNGEON_ENCOUNTERS = {
  GIANT_RAT:        { name: 'Giant Rat',        level: 1,  difficulty: 'easy'   },
  GOBLIN_SCOUT:     { name: 'Goblin Scout',      level: 2,  difficulty: 'easy'   },
  SKELETON_WARRIOR: { name: 'Skeleton Warrior',  level: 2,  difficulty: 'easy'   },
  ZOMBIE:           { name: 'Zombie',             level: 3,  difficulty: 'easy'   },
  GIANT_CENTIPEDE:  { name: 'Giant Centipede',   level: 3,  difficulty: 'medium' },
  GIANT_SPIDER:     { name: 'Giant Spider',       level: 4,  difficulty: 'medium' },
  GOBLIN_SHAMAN:    { name: 'Goblin Shaman',      level: 5,  difficulty: 'medium' },
  GHOST:            { name: 'Ghost',              level: 5,  difficulty: 'medium' },
  PIRATE_CUTTHROAT: { name: 'Pirate Cutthroat',  level: 5,  difficulty: 'medium' },
  ORC_GUARD:        { name: 'Orc Guard',          level: 6,  difficulty: 'medium' },
  DARK_ELF_RAIDER:  { name: 'Dark Elf Raider',   level: 7,  difficulty: 'hard'   },
  CAVE_TROLL:       { name: 'Cave Troll',         level: 8,  difficulty: 'hard'   },
  ORC_WARCHIEF:     { name: 'Orc Warchief',       level: 9,  difficulty: 'hard'   },
  DUNGEON_DRAKE:    { name: 'Dungeon Drake',      level: 10, difficulty: 'hard'   },
  ELDER_LICH:       { name: 'Elder Lich',         level: 15, difficulty: 'hard'   }
};

/**
 * Named dungeon entrance locations across the Main Island.
 * locationType: 'cave_entrance' | 'crypt_entrance' | 'mine_entrance' |
 *               'ruins_entrance' | 'sewer_entrance' | 'fortress_entrance'
 * zone: 'forest' | 'mountain' | 'coastal' | 'plains'
 * dungeonName: the name of the dungeon instance this entrance leads to
 * isSafeZone: always false (dungeon entrances are encounter zones)
 * encounterTable: enemies that guard or patrol the entrance area
 */
const DUNGEON_ENTRANCES = [
  // --- Western Forest (x: 0-199, y: 0-699) ---
  {
    x: 120,
    y: 350,
    title: 'Goblin Warren Entrance',
    description: "A low, stinking hole has been dug into the hillside at the roots of an ancient oak. Crude wooden stakes form a rough palisade around the entrance, strung with the bones of small animals. The reek of goblin warrens drifts up from below. Goblin scouts dart between the trees outside, keeping watch.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'forest',
    dungeonName: 'Goblin Warren',
    encounterTable: ['Goblin Scout', 'Giant Rat']
  },
  {
    x: 80,
    y: 600,
    title: "Spider Queen's Den",
    description: "Thick webs choke the entrance to a cave half-hidden behind a curtain of hanging moss. The remains of various creatures hang cocooned in the webs like morbid decorations. The clicking of enormous mandibles echoes from the dark interior. Giant centipedes pick at the web-wrapped remains near the entrance.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'forest',
    dungeonName: "Spider Queen's Den",
    encounterTable: ['Giant Spider', 'Giant Centipede']
  },

  // --- Northern Mountains (y: 700-999) ---
  {
    x: 200,
    y: 780,
    title: 'Mountain Cavern Mouth',
    description: "A broad crack in the cliff face opens into a series of natural caves. The walls inside are carved with crude orcish runes and stained with torch smoke. Firelight flickers from somewhere deep within. An orc guard slouches at the entrance with a rusted halberd, picking its teeth with a human rib.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'mountain',
    dungeonName: 'Mountain Caverns',
    encounterTable: ['Orc Guard', 'Cave Troll']
  },
  {
    x: 500,
    y: 900,
    title: "Dragon's Lair Approach",
    description: "The peak of the mountain has been hollowed by something immense. The tunnel entrance is ringed with scorched stone and the bones of creatures far larger than any normal prey. The air shimmers with residual heat. A dungeon drake — too young to hold the lair but too proud to flee — coils near the entrance.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'mountain',
    dungeonName: "Dragon's Lair",
    encounterTable: ['Dungeon Drake', 'Cave Troll']
  },
  {
    x: 450,
    y: 750,
    title: 'Iron Mine Depths',
    description: "Rotted mine timbers frame a shaft sunk into the mountainside decades ago by dwarven prospectors who never returned. A rusted iron cart sits half-emerged from the entrance. The sounds of something large moving in the dark drift up from below, accompanied by the clink of iron and a dim, phosphorescent glow.",
    isSafeZone: false,
    locationType: 'mine_entrance',
    zone: 'mountain',
    dungeonName: 'Iron Mine',
    encounterTable: ['Giant Rat', 'Orc Guard']
  },
  {
    x: 700,
    y: 800,
    title: 'Cave of Echoes',
    description: "The entrance to this cave is framed by crystals that ring softly in the mountain wind, producing eerie harmonics. Locals claim the cave goes on forever and that dark elves built a city in its depths. A cold draft carries the smell of incense and the distant sound of chanting. The elder dead are said to serve as guardians.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'mountain',
    dungeonName: 'Cave of Echoes',
    encounterTable: ['Elder Lich', 'Dark Elf Raider']
  },

  // --- Eastern Coast (x: 750-999, y: 0-699) ---
  {
    x: 800,
    y: 300,
    title: 'Sunken Temple Entrance',
    description: "Worn stone steps descend from the cliff top into what appears to be a partially submerged temple complex. Sea water floods the lower levels when the tide is high. Dark elf carvings line the stairway, depicting rituals to a drowned god. The ghosts of drowned worshippers move among the flooded corridors.",
    isSafeZone: false,
    locationType: 'ruins_entrance',
    zone: 'coastal',
    dungeonName: 'Sunken Temple',
    encounterTable: ['Dark Elf Raider', 'Ghost']
  },
  {
    x: 900,
    y: 150,
    title: "Pirate's Cove Cave",
    description: "A sea cave accessible only at low tide, its entrance hidden by an overhang of rock. Inside, wooden planks and stolen crates suggest active use. The flash of torchlight and the sound of rough voices echo from inside. A zombie watchman, reanimated by some pirate mage, slumps against the cave wall with glazed eyes.",
    isSafeZone: false,
    locationType: 'cave_entrance',
    zone: 'coastal',
    dungeonName: "Pirate's Hideout",
    encounterTable: ['Pirate Cutthroat', 'Zombie']
  },

  // --- Plains (central island) ---
  {
    x: 400,
    y: 200,
    title: 'Ancient Barrows',
    description: "A series of earth mounds stretching across a low hill mark the graves of warriors from a forgotten age. One central barrow has been breached, its stone door lying shattered. A cold wind pours from the opening. Skeletons in corroded bronze armour guard the passages inside, animated by the barrow's ancient wards.",
    isSafeZone: false,
    locationType: 'crypt_entrance',
    zone: 'plains',
    dungeonName: 'Ancient Barrows',
    encounterTable: ['Skeleton Warrior', 'Zombie']
  },
  {
    x: 650,
    y: 300,
    title: 'Ruined Tower Cellar',
    description: "The collapsed stub of a stone tower rises from the plains, its upper floors long since fallen. A trapdoor in the floor of the ruined ground level leads to extensive cellars below. A ghost lingers at the trapdoor, repeating warnings in an archaic tongue. Dark elf looters have made camp in the lower vaults.",
    isSafeZone: false,
    locationType: 'ruins_entrance',
    zone: 'plains',
    dungeonName: 'Ruined Tower',
    encounterTable: ['Ghost', 'Dark Elf Raider']
  },
  {
    x: 350,
    y: 250,
    title: 'Haunted Crypt',
    description: "An iron gate set into a hillside marks the entrance to a noble family's burial crypt. The gate hangs open, its lock melted. Inside, skeletal servants still attend their long-dead masters, carrying out rituals that lost their meaning centuries ago. The smell of old death and rotting cloth hangs in the cold air.",
    isSafeZone: false,
    locationType: 'crypt_entrance',
    zone: 'plains',
    dungeonName: 'Haunted Crypt',
    encounterTable: ['Skeleton Warrior', 'Ghost']
  },
  {
    x: 300,
    y: 600,
    title: 'Forgotten Tomb',
    description: "A flat stone in the middle of a field has been pushed aside to reveal carved stairs descending into darkness. The tomb below is older than anyone can remember, built by a civilisation whose name has been lost. Zombies shuffle through the corridors in ragged ceremonial robes. Ghosts whisper from the walls.",
    isSafeZone: false,
    locationType: 'crypt_entrance',
    zone: 'plains',
    dungeonName: 'Forgotten Tomb',
    encounterTable: ['Zombie', 'Ghost']
  },
  {
    x: 490,
    y: 580,
    title: 'Ancient Sewers',
    description: "An iron grate in the earth near the old town wall covers a shaft leading into a network of ancient sewers predating the current settlement. The brickwork is old and mossy, dripping with foul water. Giant rats have colonised the upper tunnels, while goblin scouts venture up from deeper levels to raid the town's waste.",
    isSafeZone: false,
    locationType: 'sewer_entrance',
    zone: 'plains',
    dungeonName: 'Ancient Sewers',
    encounterTable: ['Giant Rat', 'Goblin Scout']
  },
  {
    x: 280,
    y: 680,
    title: 'Orc Fortress Gate',
    description: "The remains of a stone fortress half-buried in the earth of the plains mark the entrance to a subterranean orc stronghold. The gate is battered iron, dented from the inside. An orc guard patrols the ruined courtyard with a massive club. The warchief's drums can be heard through the stone, a low rhythmic thunder.",
    isSafeZone: false,
    locationType: 'fortress_entrance',
    zone: 'plains',
    dungeonName: 'Orc Fortress',
    encounterTable: ['Orc Guard', 'Orc Warchief']
  },
  {
    x: 540,
    y: 430,
    title: "Thieves' Guild Cellar",
    description: "A nondescript cellar door set into the back wall of a ruined building leads into the underground headquarters of a criminal network. The entrance is unmarked but the smell of pipe smoke and the sound of muffled conversation betray it. Pirate-affiliated cutthroats guard the outer rooms. Dark elves handle business deeper inside.",
    isSafeZone: false,
    locationType: 'sewer_entrance',
    zone: 'plains',
    dungeonName: "Thieves' Guild",
    encounterTable: ['Pirate Cutthroat', 'Dark Elf Raider']
  }
];

/**
 * Check whether a given coordinate is a named dungeon entrance location
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if a dungeon entrance exists at these coordinates
 */
function isDungeonEntranceLocation(x, y) {
  return DUNGEON_ENTRANCES.some(loc => loc.x === x && loc.y === y);
}

/**
 * Get the named dungeon entrance at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Entrance definition or null
 */
function getDungeonEntranceAt(x, y) {
  return DUNGEON_ENTRANCES.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all dungeon entrances in a specific terrain zone
 * @param {string} zone - Zone name: 'forest', 'mountain', 'coastal', or 'plains'
 * @returns {Array} Array of matching entrance definitions
 */
function getDungeonEntrancesByZone(zone) {
  return DUNGEON_ENTRANCES.filter(loc => loc.zone === zone);
}

/**
 * Get all dungeon entrances that include a specific enemy in their encounter table
 * @param {string} enemyName - Name of the enemy to search for
 * @returns {Array} Array of entrances where this enemy can be encountered
 */
function getDungeonEntrancesByEncounter(enemyName) {
  return DUNGEON_ENTRANCES.filter(loc => loc.encounterTable.includes(enemyName));
}

/**
 * Seed the dungeon entrance locations into the database.
 * Inserts (or updates) each named location by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and updated locations
 */
async function seedDungeonEntrances(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of DUNGEON_ENTRANCES) {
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
    total: DUNGEON_ENTRANCES.length,
    inserted,
    updated
  };
}

module.exports = {
  DUNGEON_ENCOUNTERS,
  DUNGEON_ENTRANCES,
  isDungeonEntranceLocation,
  getDungeonEntranceAt,
  getDungeonEntrancesByZone,
  getDungeonEntrancesByEncounter,
  seedDungeonEntrances
};
