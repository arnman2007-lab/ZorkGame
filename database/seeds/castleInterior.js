/**
 * Castle Interior - Instanced Map Seed
 * Creates a 10x10 grid instanced map representing the interior of a medieval castle.
 *
 * Room layout (x 0-9, y 0-9):
 *   Gatehouse:      x 3-6, y 0       (main castle entrance)
 *   West Tower:     x 0-1, y 1-5     (guard tower — checked before Great Hall)
 *   East Tower:     x 8-9, y 1-5     (guard tower — checked before Great Hall)
 *   Throne Room:    x 3-6, y 3-5     (royal seat — checked before Great Hall)
 *   Great Hall:     x 0-9, y 1-5     (main hall — catch-all for ground floor)
 *   Corridor:       x 1-8, y 6       (upper corridor connecting north wing)
 *   Lord's Chamber: x 0-2, y 7-9     (private quarters of the castle lord)
 *   Chapel:         x 3-5, y 7-9     (castle chapel)
 *   Barracks:       x 6-9, y 7-9     (guards' sleeping and training area)
 *   Walls/Corners:  everything else  (y=0 x=0-2,7-9; y=6 x=0,9)
 *
 * All interior locations are safe zones (combat is triggered by choice, not zone).
 * is_instance: true — each castle instance is separate from others.
 */

const MAP_CONFIG = {
  name: 'Castle Interior',
  description: 'The interior of a great stone castle. Cold draught moves through the corridors and banners bearing the lord\'s sigil hang from iron rings on the walls. The smell of torch smoke, damp stone, and old rushes mingles in the air. The weight of centuries presses down from the vaulted ceilings above.',
  width: 10,
  height: 10,
  isInstance: true
};

/**
 * Room zone definitions evaluated in priority order (first match wins).
 * type: 'rect' — checks x1 <= x <= x2 and y1 <= y <= y2.
 */
const ROOM_ZONES = [
  {
    name: 'Gatehouse',
    type: 'rect',
    x1: 3, y1: 0, x2: 6, y2: 0,
    isSafeZone: true
  },
  {
    name: 'West Tower',
    type: 'rect',
    x1: 0, y1: 1, x2: 1, y2: 5,
    isSafeZone: true
  },
  {
    name: 'East Tower',
    type: 'rect',
    x1: 8, y1: 1, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Throne Room',
    type: 'rect',
    x1: 3, y1: 3, x2: 6, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Great Hall',
    type: 'rect',
    x1: 0, y1: 1, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Corridor',
    type: 'rect',
    x1: 1, y1: 6, x2: 8, y2: 6,
    isSafeZone: true
  },
  {
    name: "Lord's Chamber",
    type: 'rect',
    x1: 0, y1: 7, x2: 2, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Chapel',
    type: 'rect',
    x1: 3, y1: 7, x2: 5, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Barracks',
    type: 'rect',
    x1: 6, y1: 7, x2: 9, y2: 9,
    isSafeZone: true
  }
];

/**
 * Named special locations within the castle.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 4,
    y: 0,
    title: 'Castle Gate',
    description: 'The main gate of the castle stands at your back, its heavy iron portcullis raised just enough to admit a person on foot. The gatehouse arch is carved with the lord\'s crest — a tower beneath a rising sun. Two torch brackets flank the passage, their flames bending in the draught from outside.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 0,
    title: 'Portcullis Mechanism',
    description: 'A large iron winch and chain mechanism controls the portcullis. The chain links are thick as a man\'s fist and glazed with old grease. A castle guardsman is supposed to be posted here at all times; today the post is empty, though the mechanism is locked in its raised position.',
    isSafeZone: true
  },
  {
    x: 3,
    y: 0,
    title: 'Gatehouse Guard Post',
    description: 'A narrow alcove beside the gate arch serves as the outer guard post. A three-legged stool, a hook for a lantern, and a faded duty roster scratched into the stone are its only furnishings. Sword marks in the doorframe suggest bored guards passing time on long watches.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 2,
    title: 'Great Hall Fireplace',
    description: 'An enormous fireplace fills the wall of the great hall, large enough to roast an ox. The hearth is built of dressed sandstone, blackened with centuries of use. Iron fire dogs support a massive log that burns with a steady, crackling roar. The warmth radiates across half the hall.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 1,
    title: 'Great Hall Banquet Table',
    description: 'A long trestle table of heavy oak runs the length of the hall\'s centre, flanked by high-backed benches. The surface is scarred with knife cuts and ring marks from countless feasts. A candelabra of black iron stands at the table\'s midpoint, its candles burnt to stubs since the last gathering.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 2,
    title: 'Trophy Wall',
    description: 'One wall of the great hall is devoted to trophies of past battles and hunts: mounted antler racks, captured enemy banners hanging from iron rods, and crossed weapons taken from defeated foes. A painted wooden shield bearing a faded coat of arms occupies the central position of honour.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 2,
    title: 'Castle Armoury Alcove',
    description: 'A deep alcove in the great hall wall serves as a secondary armoury. Racks of spears and halberds stand at attention, their blades polished to a functional shine. Shields of various sizes hang from the stone wall above, and a locked iron chest at the base presumably holds spare sword belts and gauntlets.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 3,
    title: 'West Tower Base',
    description: 'The ground floor of the west tower is a circular room with walls of unplastered stone. A spiral staircase of worn steps winds upward into shadow. Arrow loops at regular intervals provide thin slivers of daylight. The floor is gritty with plaster dust and old boot prints.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 4,
    title: 'West Tower Staircase',
    description: 'The staircase winds upward in a tight spiral, each step worn smooth in the centre from generations of boots. Defenders could fire arrows down through the narrow gaps in the wall. The stairwell smells of damp and old torch smoke. The walls are close enough to touch on either side.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 3,
    title: 'East Tower Base',
    description: 'The east tower\'s ground floor mirrors the west — circular, stone-walled, with a spiral stair ascending into the upper floors. A rusted iron door in the far wall leads to a passage beneath the castle walls, now sealed with a padlock. A garrison clock scratched into the stone tracks the guard rotation.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 4,
    title: 'East Tower Staircase',
    description: 'Stone steps wind clockwise up the east tower, their edges worn and chipped. A rope threaded through iron rings serves as a handrail on the outer curve. Faint light filters down from an arrow loop above. The sound of wind echoes strangely in the shaft.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 4,
    title: 'Royal Throne',
    description: 'The throne stands on a raised dais of polished granite, carved from a single block of dark oak and fitted with cushions of deep crimson velvet now faded to rose. The armrests are worked into the shape of snarling wolves. A canopy of embroidered silk hangs above it from an iron frame, casting the seat in shadow.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 5,
    title: 'Royal Dais',
    description: 'The raised platform before the throne is two steps above the main floor. Supplicants would kneel here when addressing the lord. The granite is polished smooth, and the edge of each step is inlaid with a strip of bronze. The dais is large enough to hold a small ceremony.',
    isSafeZone: true
  },
  {
    x: 3,
    y: 3,
    title: 'Throne Room Approach',
    description: 'A wide central aisle in the throne room floor is marked by a strip of red carpet, its pile worn flat by the passage of many boots. Banners in the lord\'s colours — midnight blue and silver — hang at intervals from iron rods fixed to the vaulted ceiling, stirring faintly in the draught.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 6,
    title: 'Corridor Alcove',
    description: 'A shallow alcove in the upper corridor holds a small stone bench and a single oil lamp on a wall bracket. Someone has left a bundle of old parchment letters tied with twine on the bench — they appear to be routine garrison reports, years out of date. The alcove offers a moment of shelter from the corridor draughts.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 8,
    title: "Lord's Bed",
    description: "The lord's bed is a substantial piece of furniture with a carved oak frame and heavy curtains of faded brocade drawn around three sides. The feather mattress sags slightly in the centre with long use. A sword belt hangs from the bedpost within arm's reach — old habits of a soldier-lord.",
    isSafeZone: true
  },
  {
    x: 0,
    y: 7,
    title: "Lord's Desk",
    description: "A broad writing desk of dark walnut stands against the chamber wall, its surface covered with correspondence, maps rolled and sealed, and a standish holding several quill pens. A stick of red sealing wax and the lord's personal signet ring rest beside the ink pot. The chair is high-backed with worn arms.",
    isSafeZone: true
  },
  {
    x: 4,
    y: 8,
    title: 'Chapel Altar',
    description: "The castle chapel's altar is a simple slab of dressed limestone draped with linen cloth embroidered in gold thread. A small triptych icon stands at the back, its painted faces dimmed with age. Two iron candlesticks flank it, each holding a fat white candle. The altar smells of incense and beeswax.",
    isSafeZone: true
  },
  {
    x: 3,
    y: 7,
    title: 'Chapel Pews',
    description: 'Two rows of low wooden pews face the altar, each worn smooth by years of use. Prayer cushions stuffed with horsehair rest on the kneeling rails. Carved into the end of the nearest pew is a small cross, the work of some long-past castle chaplain or bored guardsman.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 8,
    title: 'Barracks Bunks',
    description: 'A row of wooden bunk frames lines the barracks wall, each with a straw pallet and a folded blanket of rough wool. Each bunk has a small hook for hanging armour and a wooden box beneath for personal gear. The snoring from the occupied bunks suggests the night watch has only recently returned.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 7,
    title: 'Barracks Weapon Rack',
    description: 'A heavy wooden rack spans the barracks wall, holding the off-duty weapons of the castle garrison: short swords, spears, and a row of round shields painted in the lord\'s colours. Each weapon is numbered and signed out in a duty ledger chained to the wall beside the rack.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 9,
    title: 'Barracks Training Post',
    description: 'A thick wooden post wrapped in roped straw stands in the corner of the barracks, its surface gouged and scored by thousands of sword and spear strikes. A bucket of sand on the floor and a rack of blunted practice weapons beside it serve the garrison\'s daily combat drills.',
    isSafeZone: true
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Gatehouse': {
    titles: ['Gatehouse', 'Castle Gatehouse'],
    descriptions: [
      'The gatehouse passage is arched and low, its stones fitted tightly without mortar by skilled builders. The iron portcullis hangs above like a suspended threat. Arrow loops in the walls on either side are dark and empty. The passage connects the outside world to the castle\'s interior.',
      'The vaulted gatehouse channel smells of rain and cold iron. Grooves in the floor mark where the portcullis descends when the castle is locked down. Chains rattle faintly in the wall mechanisms overhead. The sound of the outside world is muffled here, caught in the stone.'
    ]
  },
  'West Tower': {
    titles: ['West Tower', 'Guard Tower'],
    descriptions: [
      'The interior of the west tower is circular and austere. Stone walls are thick enough to muffle the wind outside. Arrow loops provide pale slivers of light and a restricted view across the castle approaches.',
      'The guard tower\'s curved walls are scored with tallies and initials left by generations of bored garrison soldiers. Equipment is stacked with military efficiency in the available space. The floor is bare stone, swept clean.'
    ]
  },
  'East Tower': {
    titles: ['East Tower', 'Guard Tower'],
    descriptions: [
      'The east tower\'s circular interior is a match for its western counterpart — thick walls, arrow loops, and the faint smell of torch smoke. From the upper levels, the whole eastern approach to the castle is visible.',
      'Cold air moves through the arrow loops of the east tower, carrying the smell of the surrounding countryside. The stonework here is solid and undecorated, built for function not beauty. The garrison keeps it clean but cheerless.'
    ]
  },
  'Throne Room': {
    titles: ['Throne Room', 'Royal Hall', 'Audience Chamber'],
    descriptions: [
      'The throne room is formal and deliberately imposing. The ceiling soars above, hung with captured battle standards. The stone floor between the entrance and the dais is worn smooth by the feet of those who have come seeking audience with the lord.',
      'The audience chamber smells of beeswax and cold stone. Tall narrow windows let in light that falls in pale columns across the floor. Every detail of the room\'s design is intended to remind visitors of the lord\'s authority: the height of the ceiling, the distance to the throne, the weight of the heraldic display.',
      'Banners and shields crowd the walls of the throne room. The carved stonework around the windows and fireplace speaks of the wealth and ambition of whoever built this place. The throne itself sits in shadow even at midday, lit only by the candles flanking the dais.'
    ]
  },
  'Great Hall': {
    titles: ['Great Hall', 'Castle Hall', 'Main Hall'],
    descriptions: [
      'The great hall is the castle\'s public heart — a vast stone room where meals are served, petitions heard, and orders given. Smoke-blackened beams cross the high ceiling. Rushes cover the flagstone floor, imperfectly masking the cold.',
      'Long tables and benches crowd the great hall, smelling of old candle tallow and spilled ale. The walls are hung with tapestries too faded to make out their subjects clearly, their lower edges curled with damp. Servants move through the space with the ease of long familiarity.',
      'The hall echoes even when empty — footsteps and voices carry far in the stone space. Torch brackets are spaced at regular intervals along the walls, most of them holding fresh torches. A faint smell of old food and woodsmoke seems permanently absorbed into the stones.'
    ]
  },
  'Corridor': {
    titles: ['Upper Corridor', 'Castle Corridor', 'North Passage'],
    descriptions: [
      'A wide corridor connects the upper north wing of the castle, its floor of bare flagstone worn smooth by constant traffic. Torch brackets at intervals cast pools of orange light with patches of shadow between them.',
      'The castle\'s upper corridor runs the width of the north wing. The walls are plaster over stone, painted in a faded ochre wash that is chipping away at the lower edges. Doors at either end lead to the stairways to the towers and the main hall below.'
    ]
  },
  "Lord's Chamber": {
    titles: ["Lord's Chamber", "Lord's Quarters", 'Private Quarters'],
    descriptions: [
      "The lord's private chamber is furnished with more comfort than the public rooms below: a plastered and painted ceiling, woven rugs over the flagstones, and a fireplace scaled to warm the space rather than impress visitors.",
      "The private quarters of the castle's lord are guarded and rarely entered uninvited. The furnishings speak of a practical person of rank — good quality, well maintained, with no unnecessary ornament. A faint smell of leather and wood polish fills the room."
    ]
  },
  'Chapel': {
    titles: ['Chapel', 'Castle Chapel', 'Place of Worship'],
    descriptions: [
      'The castle chapel is small and quietly kept, separate from the noise and activity of the public rooms. Whitewashed walls reflect the candlelight. The air is cool and carries a persistent smell of old incense and stone dust.',
      'A modest space of worship fitted with plain wooden pews and simple stone furnishings. The chapel is used daily by the household and regularly by the garrison. Fresh candles in the iron holders suggest recent attendance.'
    ]
  },
  'Barracks': {
    titles: ['Barracks', 'Guard Barracks', 'Garrison Room'],
    descriptions: [
      'The garrison barracks is a no-nonsense space of bunks, weapon racks, and gear stacked with military order. The smell of leather polish, sweat, and oiled steel is constant. Off-duty soldiers sleep, play dice, or sharpen their weapons.',
      'The barracks is crowded and lived-in. Armour hangs from pegs beside each bunk, and boots are lined up below with regimented precision. A notice board of duty rosters and garrison orders is nailed to the wall near the door.'
    ]
  }
};

/**
 * Determine which room a coordinate falls in.
 * @param {number} x - X coordinate (0-9)
 * @param {number} y - Y coordinate (0-9)
 * @returns {string|null} Room name or null if outside defined rooms
 */
function getRoomAt(x, y) {
  for (const zone of ROOM_ZONES) {
    if (x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
      return zone.name;
    }
  }
  return null;
}

/**
 * Determine whether a coordinate is a safe zone.
 * All interior locations are safe; coordinates outside defined rooms default to safe.
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean}
 */
function isSafeAt(x, y) {
  for (const zone of ROOM_ZONES) {
    if (x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
      return zone.isSafeZone;
    }
  }
  return true;
}

/**
 * Get the special location definition at a coordinate, if any.
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Special location or null
 */
function getSpecialLocationAt(x, y) {
  return SPECIAL_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Build the title and description for any coordinate in the 10x10 grid.
 * Special locations take precedence over generic room descriptions.
 * Coordinates outside all defined rooms get a generic "Castle Wall" description.
 * @param {number} x - X coordinate (0-9)
 * @param {number} y - Y coordinate (0-9)
 * @returns {{ title: string, description: string, isSafeZone: boolean }}
 */
function getLocationDataAt(x, y) {
  const special = getSpecialLocationAt(x, y);
  if (special) {
    return { title: special.title, description: special.description, isSafeZone: special.isSafeZone };
  }

  const room = getRoomAt(x, y);
  if (room && ROOM_DESCRIPTIONS[room]) {
    const roomDef = ROOM_DESCRIPTIONS[room];
    const idx = (x + y * 3) % roomDef.descriptions.length;
    const titleIdx = (x + y) % roomDef.titles.length;
    return {
      title: roomDef.titles[titleIdx],
      description: roomDef.descriptions[idx],
      isSafeZone: isSafeAt(x, y)
    };
  }

  // Wall or undefined corner space
  return {
    title: 'Castle Wall',
    description: 'The thick stone walls of the castle frame this area. The dressed blocks fit together without gap, their surfaces cold to the touch. A persistent draught moves through unseen cracks in the mortar. Torch soot blackens the stone above every bracket.',
    isSafeZone: true
  };
}

/**
 * Generate all 100 location entries for the 10x10 grid.
 * @returns {Array<{ x: number, y: number, title: string, description: string, isSafeZone: boolean }>}
 */
function generateAllLocations() {
  const locations = [];
  for (let y = 0; y < MAP_CONFIG.height; y++) {
    for (let x = 0; x < MAP_CONFIG.width; x++) {
      const data = getLocationDataAt(x, y);
      locations.push({ x, y, ...data });
    }
  }
  return locations;
}

/**
 * Seed the castle interior instanced map into the database.
 * Creates the map record, then inserts (or updates) all 100 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedCastleInterior(db) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }

  // Insert (or update) the map record
  const mapResult = await db.query(
    `INSERT INTO maps (name, description, width, height, is_instance)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       description = VALUES(description),
       width = VALUES(width),
       height = VALUES(height),
       is_instance = VALUES(is_instance)`,
    [MAP_CONFIG.name, MAP_CONFIG.description, MAP_CONFIG.width, MAP_CONFIG.height, MAP_CONFIG.isInstance]
  );

  let mapId;
  if (mapResult.insertId) {
    mapId = mapResult.insertId;
  } else {
    // Map already existed — retrieve its id
    const [rows] = await db.query('SELECT id FROM maps WHERE name = ?', [MAP_CONFIG.name]);
    mapId = rows[0].id;
  }

  // Insert all 100 grid locations
  const locations = generateAllLocations();
  let inserted = 0;
  let updated = 0;

  for (const loc of locations) {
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
    mapId,
    total: locations.length,
    inserted,
    updated
  };
}

module.exports = {
  MAP_CONFIG,
  ROOM_ZONES,
  SPECIAL_LOCATIONS,
  ROOM_DESCRIPTIONS,
  getRoomAt,
  isSafeAt,
  getSpecialLocationAt,
  getLocationDataAt,
  generateAllLocations,
  seedCastleInterior
};
