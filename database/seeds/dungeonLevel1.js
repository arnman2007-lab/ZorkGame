/**
 * Dungeon Level 1 - Instanced Map Seed
 * Creates a 15x15 grid instanced map representing the first level of a goblin dungeon.
 *
 * Room layout (x 0-14, y 0-14):
 *   Entrance Tunnel:  x 6-8,   y 0       (descending stairway from surface)
 *   Entry Chamber:    x 4-10,  y 1-3     (initial open area players enter)
 *   Guard Post West:  x 0-3,   y 2-4     (goblin guard station, west side)
 *   Guard Post East:  x 11-14, y 2-4     (goblin guard station, east side)
 *   Main Corridor:    x 4-10,  y 4-6     (central passage connecting areas)
 *   Barracks:         x 0-4,   y 5-8     (goblin sleeping quarters)
 *   Storage Room:     x 10-14, y 5-8     (stolen goods and supplies)
 *   Underground Pool: x 5-9,   y 7-10    (subterranean water feature)
 *   Boss Chamber:     x 4-10,  y 11-14   (goblin chief's throne room)
 *   Tunnels West:     x 0-3,   y 9-14    (collapsed side passages)
 *   Tunnels East:     x 11-14, y 9-14    (collapsed side passages)
 *   Rock/Wall:        everything else
 *
 * All dungeon locations are NOT safe zones — combat is active throughout.
 * is_instance: true — each dungeon run is a separate instance.
 */

const MAP_CONFIG = {
  name: 'Dungeon Level 1',
  description: 'The first level of the goblin warrens beneath the island. Rough-hewn tunnels of dark stone wind between crudely built chambers reeking of torch smoke, refuse, and unwashed bodies. The walls glisten with moisture and the distant sound of drums echoes from deep below. Every shadow could hide a goblin scout.',
  width: 15,
  height: 15,
  isInstance: true
};

/**
 * Room zone definitions evaluated in priority order (first match wins).
 * type: 'rect' — checks x1 <= x <= x2 and y1 <= y <= y2.
 * isSafeZone: false for all dungeon areas — combat is always active.
 */
const ROOM_ZONES = [
  {
    name: 'Entrance Tunnel',
    type: 'rect',
    x1: 6, y1: 0, x2: 8, y2: 0,
    isSafeZone: false
  },
  {
    name: 'Entry Chamber',
    type: 'rect',
    x1: 4, y1: 1, x2: 10, y2: 3,
    isSafeZone: false
  },
  {
    name: 'Guard Post West',
    type: 'rect',
    x1: 0, y1: 2, x2: 3, y2: 4,
    isSafeZone: false
  },
  {
    name: 'Guard Post East',
    type: 'rect',
    x1: 11, y1: 2, x2: 14, y2: 4,
    isSafeZone: false
  },
  {
    name: 'Main Corridor',
    type: 'rect',
    x1: 4, y1: 4, x2: 10, y2: 6,
    isSafeZone: false
  },
  {
    name: 'Barracks',
    type: 'rect',
    x1: 0, y1: 5, x2: 4, y2: 8,
    isSafeZone: false
  },
  {
    name: 'Storage Room',
    type: 'rect',
    x1: 10, y1: 5, x2: 14, y2: 8,
    isSafeZone: false
  },
  {
    name: 'Underground Pool',
    type: 'rect',
    x1: 5, y1: 7, x2: 9, y2: 10,
    isSafeZone: false
  },
  {
    name: 'Boss Chamber',
    type: 'rect',
    x1: 4, y1: 11, x2: 10, y2: 14,
    isSafeZone: false
  },
  {
    name: 'Tunnels West',
    type: 'rect',
    x1: 0, y1: 9, x2: 3, y2: 14,
    isSafeZone: false
  },
  {
    name: 'Tunnels East',
    type: 'rect',
    x1: 11, y1: 9, x2: 14, y2: 14,
    isSafeZone: false
  }
];

/**
 * Named special locations within the dungeon.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 7,
    y: 0,
    title: 'Dungeon Stairway',
    description: 'A rough-cut stone stairway descends steeply from the surface into darkness. The steps are uneven and slick with moisture. Crude iron sconces hold guttering torches that stain the stone above with soot. The smell of the dungeon rises from below — rot, smoke, and something fouler. This is the point of no return.',
    isSafeZone: false
  },
  {
    x: 6,
    y: 0,
    title: 'Stairway Landing',
    description: 'The landing at the base of the stairway is a cramped space of rough stone. A goblin skull has been placed on a stake at the entrance as a warning to intruders — or a trophy. Scratch marks in the stone beside the stairs track goblin tallies in some unknown counting system.',
    isSafeZone: false
  },
  {
    x: 8,
    y: 0,
    title: 'Guard Niche',
    description: 'A shallow alcove cut into the tunnel wall beside the stairway entrance serves as a watch niche. A goblin with a crude crossbow can command the entire stairway from here. The niche smells of rancid fat and old leather. Scratch marks and a few copper coins trodden into the floor suggest long hours of bored waiting.',
    isSafeZone: false
  },
  {
    x: 7,
    y: 2,
    title: 'Entry Chamber Hub',
    description: 'The centre of the entry chamber opens into a wider space where several rough passages meet. Iron rings hammered into the ceiling hold chains from which oil lanterns sway, casting shifting light across the uneven floor. The remains of a crude toll barrier — a rope and two posts — block one of the side passages. Goblin graffiti covers every surface.',
    isSafeZone: false
  },
  {
    x: 5,
    y: 1,
    title: 'Torch Alcove',
    description: "A wall alcove holds a bundle of pitch-soaked torches and a clay pot of rendered fat for refuelling the dungeon's lights. Several torches are missing — recently taken. The alcove is built into the stone with more care than most of the dungeon's construction, suggesting this maintenance station was planned from the start.",
    isSafeZone: false
  },
  {
    x: 9,
    y: 3,
    title: 'Bone Pile',
    description: 'A heap of gnawed bones fills the corner of the entry chamber — the accumulated remains of creatures caught, eaten, or sacrificed in this space over years. Humanoid bones are mixed in with those of animals. A cracked iron pot lies overturned nearby, still stained with dried stew. Something in the pile still moves occasionally.',
    isSafeZone: false
  },
  {
    x: 1,
    y: 3,
    title: 'West Guard Station',
    description: "A crude guardroom hacked from the rock houses two goblin sentinels. A battered table with a deck of greasy playing cards, an empty bottle, and a dented lantern suggests the guards' vigil is less than professional. A rack of javelins is mounted on the wall beside a hand-drawn map of the dungeon level, crudely accurate.",
    isSafeZone: false
  },
  {
    x: 13,
    y: 3,
    title: 'East Guard Station',
    description: 'The eastern guard post mirrors the western one in function if not in detail. Here the goblins have decorated their station more enthusiastically: crude drawings of battles, a string of dried ears, and a lucky charm made of bent iron wire hang from the low ceiling. A trapdoor in the floor leads to a refuse pit below.',
    isSafeZone: false
  },
  {
    x: 7,
    y: 5,
    title: 'T-Junction',
    description: 'The main corridor splits at a rough T-junction, branches heading west toward the barracks and east toward the storage rooms. A crude signpost made from a human femur and a bark slab has been jammed into a crack in the floor; the symbols scratched into it presumably mean something to the goblins who made it. The floor here is worn smooth by constant foot traffic.',
    isSafeZone: false
  },
  {
    x: 4,
    y: 5,
    title: 'Corridor Trap',
    description: 'A barely concealed pit trap in the corridor floor has been covered with a lattice of rotten sticks and a scattering of dirt. The hole beneath is only two feet deep, but the iron spikes driven into its base make it considerably more dangerous. A bent copper wire strung across the passage at ankle height triggers a clattering alarm bell nearby.',
    isSafeZone: false
  },
  {
    x: 2,
    y: 7,
    title: 'Goblin Bunk Corner',
    description: 'A corner of the barracks has been claimed by a particularly large goblin — the straw pallet is thicker, the blanket less tattered, and a small hoard of trinkets is hidden (badly) under the sleeping mat. A sharpened iron short sword leans against the wall within reach. The surrounding area is strewn with crumbs, small bones, and pieces of broken crockery.',
    isSafeZone: false
  },
  {
    x: 0,
    y: 6,
    title: 'Barracks Entrance',
    description: "A low archway cut through the stone leads into the goblin sleeping quarters. The threshold is marked with dried paint in a pattern that repeats throughout the dungeon — likely a clan symbol. Noise from within: snoring, muttered arguments, and the clank of someone adjusting armour. The smell is formidable.",
    isSafeZone: false
  },
  {
    x: 3,
    y: 8,
    title: 'Weapon Rack',
    description: 'A crude wooden rack holds the off-duty weapons of the goblin garrison: short bows with cracked limbs, bundles of stone-tipped arrows, rusted daggers, and a collection of clubs ranging from a simple stick to an iron-studded knobkerrie. Everything is of poor quality but serviceable. Several racks are empty — the current watch has already drawn their arms.',
    isSafeZone: false
  },
  {
    x: 12,
    y: 6,
    title: 'Stolen Goods Cache',
    description: 'Crates, sacks, and bundles taken from caravans and raided settlements are piled floor-to-ceiling in the storage room. Most has been picked over, damaged, or simply spoiled. A sack of grain has burst, attracting giant rats. In one corner, a locked iron chest sits incongruously well-maintained among the general disorder, suggesting something worth protecting.',
    isSafeZone: false
  },
  {
    x: 11,
    y: 8,
    title: 'Storage Entrance',
    description: "A pair of rusty iron doors, one hanging off its hinges, marks the entrance to the goblin storage complex. A goblin quartermaster with a clay tablet and a suspicious expression guards the threshold. The sound of something heavy being dragged across stone echoes from inside. The smell of old food, mildew, and rust pervades the air.",
    isSafeZone: false
  },
  {
    x: 7,
    y: 8,
    title: 'Underground Spring',
    description: 'A natural spring wells up from a crack in the dungeon floor, filling a stone basin before draining through a grate in the far wall. The water is cold and surprisingly clear despite its surroundings. The goblins have built a crude stone lip around the pool and consider it a sacred site — small offerings of bent wire and coloured stones ring the basin edge.',
    isSafeZone: false
  },
  {
    x: 6,
    y: 9,
    title: "Pool's Edge",
    description: "The underground pool broadens here, its dark surface perfectly still and faintly luminescent from phosphorescent algae clinging to the submerged walls. The pool's depth is unknown. The goblins avoid this edge after dark — they mutter about something that lives in the deeper water. Wet tracks in the slime suggest the something occasionally comes up.",
    isSafeZone: false
  },
  {
    x: 8,
    y: 10,
    title: 'Far Shore',
    description: 'The far side of the underground pool is a narrow shelf of rock above the waterline. The passage leading south from here is larger and better-finished than the rest of the dungeon — older construction, perhaps pre-dating the goblin occupation. The air is colder here, and the sound of distant drumming is clearer. Something important lies further south.',
    isSafeZone: false
  },
  {
    x: 7,
    y: 11,
    title: 'Boss Chamber Entrance',
    description: "A wide stone archway carved with crude reliefs of a goblin warchief defeating various enemies marks the entrance to the chief's domain. The reliefs are painted in red ochre and animal blood. Two goblin guards in better armour than the rest stand at attention here — these are hand-picked warriors, noticeably larger and more alert than the rank and file.",
    isSafeZone: false
  },
  {
    x: 7,
    y: 13,
    title: "Chief's Throne",
    description: "The goblin chief's throne is a human chair draped with wolf pelts and elevated on a crude dais of stacked stone. The chief — a scarred, one-eyed specimen considerably larger than its kin — sits with a massive cleaver across its knees, watching the chamber entrance with cunning intelligence. Tribute from the clan's raids is heaped around the dais: coins, weapons, jewellery.",
    isSafeZone: false
  },
  {
    x: 5,
    y: 12,
    title: 'Trophy Wall',
    description: "A section of the boss chamber wall has been given over to the chief's trophies: mounted heads of defeated enemies, captured standards and banners, and weapons taken from worthy opponents. A human paladin's shield bearing a holy symbol has been defaced with goblin paint but still gleams in the torchlight. The newest trophy — still fresh — is a ranger's longbow.",
    isSafeZone: false
  },
  {
    x: 9,
    y: 14,
    title: 'Stairway Down',
    description: 'A heavy iron door set into the south wall of the boss chamber leads to a stairway descending to the next dungeon level. The door is locked with a mechanism too complex for the goblins — this is older work, built by whoever originally constructed these tunnels. The chief carries the key. Strange sounds drift up from below: rhythmic chanting and something wet.',
    isSafeZone: false
  },
  {
    x: 1,
    y: 11,
    title: 'Hidden Side Passage',
    description: "A section of the west tunnel wall that appears to be solid rock is actually a concealed door — a slab of stone balanced on a central pivot. Behind it, a narrow passage leads to a small natural cave used as a secret cache by one of the goblin scouts. The floor is covered in small scratched maps and notes in goblin script. A leather sack half-full of copper coins and a vial of unknown liquid sit in a niche.",
    isSafeZone: false
  },
  {
    x: 13,
    y: 12,
    title: 'Collapsed Tunnel',
    description: "A cave-in has partially blocked the eastern side passage. The collapse is recent — the stone is still sharp-edged, not yet worn by traffic. A gap near the ceiling is just large enough for a small creature to squeeze through, and goblin-sized boot prints in the dust suggest regular use of this gap. Whatever is on the other side, the goblins clearly consider it worth the effort.",
    isSafeZone: false
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Entrance Tunnel': {
    titles: ['Dungeon Tunnel', 'Entry Passage', 'Descending Tunnel'],
    descriptions: [
      'The tunnel is cut from raw rock with minimal finishing — the marks of crude iron tools are still visible in the walls. Moisture beads on every surface. The torchlight barely reaches the shadows ahead. The slope angles downward, deeper into the earth.',
      'The narrow passage smells of damp stone and torch smoke. Goblin graffiti covers the lower portions of the walls in a smear of ochre and charcoal. The ceiling is low enough to force most humans into a crouch. Sounds echo strangely in the confined space.'
    ]
  },
  'Entry Chamber': {
    titles: ['Entry Chamber', 'Dungeon Entrance Hall', 'Goblin Foyer'],
    descriptions: [
      'The entry chamber is a rough-walled space hacked from the living rock. Oil lanterns hung from iron spikes in the ceiling cast unsteady orange light. The floor is packed earth, worn smooth by years of goblin feet. Several passages branch off in different directions, each disappearing into darkness.',
      'This wider section of the dungeon serves as a gathering and checkpoint area. Crude wooden barriers and gating mechanisms control movement between sections. The walls are covered in goblin clan marks, warnings to outsiders, and crude drawings of victorious raids. The air tastes of smoke and old sweat.',
      'The chamber opens unexpectedly from the narrow entrance tunnel. Piles of broken equipment and discarded gear fill the corners. A dead fire pit in the centre shows recent use. The sound of goblins moving through distant passages is a constant background noise.'
    ]
  },
  'Guard Post West': {
    titles: ['West Guard Post', 'Western Guardroom', 'Guard Station'],
    descriptions: [
      'The western guardroom is a low-ceilinged space cut from the rock, smelling of goblin bodies and cheap tallow. Crude wooden furniture — a table, two benches — fills the space. Weapons are racked on the wall, and a bell-pull connected to an alarm wire hangs by the door.',
      'A goblin guard station carved into the western wall of the dungeon level. The smell of stale food and sweat is intense. A crude map of the dungeon\'s upper level is scratched into the stone wall, and the positions of guards and traps are marked in chalk that has been smudged and redrawn many times.'
    ]
  },
  'Guard Post East': {
    titles: ['East Guard Post', 'Eastern Guardroom', 'Guard Station'],
    descriptions: [
      'The eastern guard post is more defensible than its western counterpart — the single entrance can be covered from a protected firing position, and a heavy stone can be rolled across the door from inside. The goblins stationed here are visibly more alert.',
      'This guardroom commands a view of the eastern approaches to the entry chamber. Crude arrow slits cut through the rock allow crossbow fire into the passage outside. The floor is gritty with crossbow bolt fragments and old blood stains.'
    ]
  },
  'Main Corridor': {
    titles: ['Main Corridor', 'Central Passage', 'Goblin Highway'],
    descriptions: [
      'The main corridor is the broadest passage on this dungeon level, wide enough for three goblins to walk abreast. Torch brackets are spaced at regular intervals, creating overlapping pools of light with few shadows. This is the primary artery connecting the dungeon\'s various sections.',
      'The central corridor is well-trafficked, its floor worn smooth by constant movement. Goblins move through it regularly, and the sound of activity echoes from all directions. The walls are scratched with directional indicators pointing to the various areas of the dungeon level.',
      'A wide stone passage running through the heart of the dungeon level. Cracks in the ceiling drip moisture at irregular intervals. The passage smells of torch smoke, and the distant sound of drums and guttural voices drifts from the southern passages.'
    ]
  },
  'Barracks': {
    titles: ['Goblin Barracks', 'Sleeping Quarters', 'Garrison Room'],
    descriptions: [
      'The goblin barracks is a foul-smelling dormitory of straw pallets, hide blankets, and personal gear piled without order. Off-duty goblins sleep, gamble with carved bone dice, or sharpen their weapons. The noise and smell are both considerable.',
      'The sleeping area for the dungeon garrison is divided informally by rank: the better pallets and more space belong to the experienced fighters; new recruits crowd the far corners. Clan symbols daubed on the walls indicate territorial claims even within the barracks. The floor is thick with old straw, crumbs, and worse.',
      'Stone-cut bunks have been supplemented with piles of rags and stolen bedding to accommodate the full goblin garrison. Personal weapons are kept within reach of sleeping goblins — even at rest, these creatures are paranoid. An argument about dice results has been quietly escalating in one corner.'
    ]
  },
  'Storage Room': {
    titles: ['Goblin Stores', 'Supply Room', 'Storage Chamber'],
    descriptions: [
      'Stolen goods from raids across the region fill this irregular chamber — sacks of grain (some burst and spoiled), barrels of salted meat, bundles of cloth, and crates of tools and goods. Most has been looted through once already. Giant rats have made inroads on the foodstuffs.',
      'The goblin storage complex is a maze of stacked crates and barrels with narrow paths between them. The smell is a complex blend of mould, old food, and rust. Some items look freshly stolen — still tagged with merchant labels. Others appear to have been here for years, gradually decaying.',
      'Irregular cavern spaces have been pressed into service as storerooms. The organisation — or lack of it — reflects goblin management: things are piled where there was space, not where they were easy to find. A harassed-looking goblin quartermaster moves between the stacks, consulting a clay tablet covered in incomprehensible marks.'
    ]
  },
  'Underground Pool': {
    titles: ['Underground Pool', 'Subterranean Lake', 'Dark Water'],
    descriptions: [
      'The underground pool fills a natural cavern, its still dark surface reflecting the few light sources like a dark mirror. Pale fish drift through the shallower edges, long-adapted to lightlessness. The goblins harvest them occasionally but approach the deeper sections with superstitious caution.',
      'The subterranean lake is fed by natural springs seeping through the bedrock. Its surface is perfectly still and cold. Phosphorescent algae on the deeper walls produces a faint, unearthly glow visible just beneath the surface. The silence here is different from the rest of the dungeon — heavier, older.',
      'Dark water fills the natural depression in the dungeon floor, cold and deep and still. The goblins have built a crude stone quay on the near shore, and a flat-bottomed raft is moored with a rope to an iron ring. Whatever they use it to transport, they do not discuss it with outsiders.'
    ]
  },
  'Boss Chamber': {
    titles: ["Chief's Chamber", 'Warchief Hall', 'Throne Room'],
    descriptions: [
      "The goblin chief's chamber is the most finished space in the dungeon — the floor has been levelled, the walls partially smoothed, and the ceiling raised by additional excavation. This is the centre of power for the dungeon's goblin clan, and every detail is calculated to demonstrate that fact.",
      "The warchief's hall smells of old blood, weapon oil, and the distinctive musk of a large and powerful goblin. Trophies from successful raids crowd every wall. The noise of the dungeon above is muffled here. Warriors attending the chief maintain a careful distance from the throne, alert to sudden changes in the chief's mood.",
      "The largest chamber on this dungeon level serves as both throne room and council hall. The chief receives tribute here, issues orders, and settles disputes — usually with the flat of a blade. The chamber's single entrance ensures that visitors approach on the chief's terms. The air is thick with tension and the smell of burning fat."
    ]
  },
  'Tunnels West': {
    titles: ['West Side Tunnel', 'Collapsed Passage', 'Dark Side Tunnel'],
    descriptions: [
      'The side passages in this section of the dungeon have been partially collapsed, either by deliberate blocking or natural settling of the rock. Narrow gaps and unstable footing make progress treacherous. Old tool marks on the walls suggest these tunnels were excavated for a purpose that was later abandoned.',
      'A series of irregular passages branches off the main dungeon level here, several of them choked with rubble from old cave-ins. Something lives in the deeper sections — the sounds suggest a creature too large for goblins but too small for anything truly catastrophic. The goblins avoid the area.'
    ]
  },
  'Tunnels East': {
    titles: ['East Side Tunnel', 'Collapsed Passage', 'Dark Side Tunnel'],
    descriptions: [
      'The eastern side passages are partially collapsed and smelling of mineral water and old stone. Damp streaks on the walls show where water seeps through cracks. The tunnels here are older than the rest of the dungeon level, suggesting an earlier phase of construction or a different builder.',
      'Narrow passages leading east branch into a confusing tangle of dead ends and partial cave-ins. The goblins use these passages for storage of items they want to forget — old failures, spoiled goods, inconvenient bodies. The darkness here is nearly absolute between torch brackets.'
    ]
  }
};

/**
 * Determine which room a coordinate falls in.
 * @param {number} x - X coordinate (0-14)
 * @param {number} y - Y coordinate (0-14)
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
 * All dungeon areas are combat zones — no safe zones on dungeon level 1.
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
  return false; // Solid rock / undefined areas are also not safe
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
 * Build the title and description for any coordinate in the 15x15 grid.
 * Special locations take precedence over generic room descriptions.
 * Coordinates outside all defined rooms get a generic "Dungeon Wall" description.
 * @param {number} x - X coordinate (0-14)
 * @param {number} y - Y coordinate (0-14)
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

  // Solid rock — impassable dungeon wall
  return {
    title: 'Dungeon Wall',
    description: 'Solid rock presses in on all sides here, unbroken by passage or alcove. The stone is cold and damp, crossed by mineral veins that catch the light. The faint sound of the dungeon — dripping water, distant movement, muffled voices — carries through the rock from some direction that is impossible to determine.',
    isSafeZone: false
  };
}

/**
 * Generate all 225 location entries for the 15x15 grid.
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
 * Seed the dungeon level 1 instanced map into the database.
 * Creates the map record, then inserts (or updates) all 225 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedDungeonLevel1(db) {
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

  // Insert all 225 grid locations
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
  seedDungeonLevel1
};
