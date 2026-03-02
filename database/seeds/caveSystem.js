/**
 * Cave System - Instanced Map Seed
 * Creates a 20x15 grid instanced map representing a natural cave network.
 *
 * Room layout (x 0-19, y 0-14):
 *   Cave Entrance:     x 8-11,  y 0       (narrow passage from surface)
 *   Entry Grotto:      x 5-14,  y 1-3     (wider safe area near entrance, safe zone)
 *   West Tunnels:      x 0-4,   y 2-8     (dark winding passages, west side)
 *   East Tunnels:      x 15-19, y 2-8     (dark winding passages, east side)
 *   Crystal Cavern:    x 5-14,  y 4-9     (bioluminescent crystal formations)
 *   Mushroom Grove:    x 0-6,   y 9-14    (vast underground mushroom forest)
 *   Subterranean Lake: x 7-12,  y 10-14   (underground lake, dark and deep)
 *   Deep Fissures:     x 13-19, y 9-14    (cracked rock with deep chasms)
 *   Rock/Wall:         everything else
 *
 * Entry Grotto is a safe zone — the rest of the cave is combat-enabled.
 * is_instance: true — each cave run is a separate instance.
 */

const MAP_CONFIG = {
  name: 'Cave System',
  description: 'A vast natural cave network beneath the island, carved over millennia by underground rivers and geological upheaval. Bioluminescent crystals and phosphorescent fungi provide dim, alien light in the deeper chambers. The air is cold and damp, filled with the distant drip of water, the rustle of cave creatures, and occasional subterranean tremors that send small stones skittering from the walls.',
  width: 20,
  height: 15,
  isInstance: true
};

/**
 * Room zone definitions evaluated in priority order (first match wins).
 * type: 'rect' — checks x1 <= x <= x2 and y1 <= y <= y2.
 * Entry Grotto is a safe zone; all other areas are combat-enabled.
 */
const ROOM_ZONES = [
  {
    name: 'Cave Entrance',
    type: 'rect',
    x1: 8, y1: 0, x2: 11, y2: 0,
    isSafeZone: false
  },
  {
    name: 'Entry Grotto',
    type: 'rect',
    x1: 5, y1: 1, x2: 14, y2: 3,
    isSafeZone: true
  },
  {
    name: 'West Tunnels',
    type: 'rect',
    x1: 0, y1: 2, x2: 4, y2: 8,
    isSafeZone: false
  },
  {
    name: 'East Tunnels',
    type: 'rect',
    x1: 15, y1: 2, x2: 19, y2: 8,
    isSafeZone: false
  },
  {
    name: 'Crystal Cavern',
    type: 'rect',
    x1: 5, y1: 4, x2: 14, y2: 9,
    isSafeZone: false
  },
  {
    name: 'Mushroom Grove',
    type: 'rect',
    x1: 0, y1: 9, x2: 6, y2: 14,
    isSafeZone: false
  },
  {
    name: 'Subterranean Lake',
    type: 'rect',
    x1: 7, y1: 10, x2: 12, y2: 14,
    isSafeZone: false
  },
  {
    name: 'Deep Fissures',
    type: 'rect',
    x1: 13, y1: 9, x2: 19, y2: 14,
    isSafeZone: false
  }
];

/**
 * Named special locations within the cave system.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 9,
    y: 0,
    title: 'Cave Mouth',
    description: 'The cave mouth is a jagged tear in the hillside, wide enough for two people to enter abreast if they stoop. Cool air flows outward from the darkness within, carrying the smell of minerals and damp earth. The rock around the opening is worn smooth by the passage of many hands — this cave has been entered many times before. Strange symbols scratched above the lintel are old enough to predate anyone who might know their meaning.',
    isSafeZone: false
  },
  {
    x: 10,
    y: 0,
    title: 'Entrance Ledge',
    description: 'A natural stone ledge inside the cave entrance provides a vantage point over the passage below. Water drips steadily from a crack in the ceiling overhead, forming a shallow puddle that reflects what little light enters from outside. Stalactites the width of a finger hang in clusters from the low ceiling, some broken off by past visitors. The passage slopes downward into darkness.',
    isSafeZone: false
  },
  {
    x: 8,
    y: 0,
    title: 'Narrow Squeeze',
    description: 'The western side of the cave entrance narrows to a tight squeeze where a bulge of ancient limestone juts from the wall. Someone with broader shoulders than average would need to turn sideways to pass. The rock surface here is polished by countless bodies pressing through over the years. A discarded torch stub and a torn strip of cloth suggest recent passage.',
    isSafeZone: false
  },
  {
    x: 11,
    y: 0,
    title: 'Drop Point',
    description: 'The eastern edge of the cave entrance opens to a short drop of about three feet where the floor level changes abruptly. The descent is easy enough, but the return climb without a rope can be awkward. Someone has jammed an iron piton into the rock wall here as an aid — the rope that presumably hung from it is long gone, but the piton holds firm.',
    isSafeZone: false
  },
  {
    x: 9,
    y: 2,
    title: 'Grotto Clearing',
    description: 'The entry grotto opens into a broader natural chamber where adventurers have clearly rested for generations. Blackened circles on the floor show old fire pits, and crude messages have been scratched into the more accessible wall surfaces. A hand-lettered sign nailed to a wooden stake reads: "SAFE GROUND — respects expected." Someone has left a small cairn of stones in one corner, the meaning of which is unknown.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 1,
    title: 'Grotto Spring',
    description: 'A natural spring seeps from a crack in the grotto wall, trickling down moss-covered rock into a small hollow that serves as a natural drinking basin. The water is cold and clean, filtered through centuries of limestone. Adventurers who know the cave make a point of refilling their waterskins here before descending further. The moss around the spring is bright green, a vivid contrast to the grey stone.',
    isSafeZone: true
  },
  {
    x: 14,
    y: 3,
    title: 'Symbol Wall',
    description: 'The eastern wall of the entry grotto bears a remarkable display of carved symbols in at least four distinct styles spanning different eras. The oldest carvings are deep-cut geometric patterns worn smooth by age. Newer marks include a map fragment (partially obscured by later carvings), a record of names and dates, and what appears to be a warning in an archaic dialect that most would struggle to read. An adventurer with the right skills might learn much here.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 2,
    title: 'Rest Alcove',
    description: 'A natural alcove in the grotto wall has been improved over time into a serviceable rest spot: flat stones have been laid for a floor, a natural shelf holds the stubs of old candles, and a crude wooden board has been wedged into a crack as a bench. The alcove has seen recent use — a scrap of blanket, a handful of coin wrappers, and an empty vial attest to the last occupants.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 4,
    title: 'West Tunnel Crossing',
    description: 'The western tunnel network branches sharply here, one passage continuing west and another curling south toward the lower caves. The walls narrow to barely shoulder-width, and the floor is slick with mineral seepage. Crude chalk arrows in two different colours on the walls point in conflicting directions — different expedition members marking different routes. The sound of dripping water echoes from both passages.',
    isSafeZone: false
  },
  {
    x: 0,
    y: 5,
    title: 'Cave Paintings',
    description: 'An entire section of the tunnel wall has been covered in ochre and charcoal pigment paintings, startlingly well-preserved by the cave\'s constant temperature and humidity. The images depict cave beasts of species no longer common on the surface: massive bears, blind lizards the size of horses, and something serpentine whose body winds across three panels. The painter\'s skill is evident despite the primitive materials. These are old — how old, it\'s impossible to say.',
    isSafeZone: false
  },
  {
    x: 4,
    y: 7,
    title: 'West Tunnel Dead End',
    description: 'The western tunnel ends abruptly where a past cave-in has sealed the passage with a wall of broken rock. The collapse was not recent — the rubble has been compressed and settled for years. A narrow gap near the ceiling, barely wide enough for a climbing rope, suggests the passage continues on the other side of the blockage. The smell of something damp and organic drifts through from the far side.',
    isSafeZone: false
  },
  {
    x: 17,
    y: 4,
    title: 'East Tunnel Overlook',
    description: 'The east tunnel rises slightly here before opening to a natural balcony of stone overlooking a deeper cavern below — the Crystal Cavern, its faint glow visible from this vantage. A natural handrail of flowstone curves along the edge. The drop to the cavern floor below is significant. Someone has tied a fraying rope to an iron spike driven into the balcony floor and let it drop into the darkness below.',
    isSafeZone: false
  },
  {
    x: 19,
    y: 6,
    title: 'Hidden Cache',
    description: 'A section of the east tunnel wall conceals a natural hollow behind a loose slab of limestone. The cache has been used by many parties over the years: scratched tallies inside count to numbers suggesting dozens of visits. Current contents are sparse — a few copper coins, a folded scrap of vellum bearing half a map, and a sealed clay pot whose contents slosh when moved. The slab fits back into place almost perfectly.',
    isSafeZone: false
  },
  {
    x: 7,
    y: 5,
    title: 'Crystal Threshold',
    description: 'The passage opens to reveal the first true crystals of the deeper cavern: a cluster of pale blue formations the size of a forearm, jutting from the wall at chest height. Their faint internal luminescence requires no torchlight — they glow with cold, steady light that pulses imperceptibly slowly, like a sleeping heartbeat. The floor around them is carpeted with crystal chips shed over centuries. Something about the light makes wounds ache less and tired muscles feel briefly rested.',
    isSafeZone: false
  },
  {
    x: 10,
    y: 7,
    title: 'Crystal Heart',
    description: 'The centre of the crystal cavern is dominated by a formation of extraordinary scale: a cluster of six-sided columns the height of a house, each facet perfect and each edge razor-sharp, rising from a dias of secondary crystal growth. The light they produce in aggregate is sufficient to read by — cool, white, unwavering. Cave creatures that dwell nearby seem to absorb some of the crystals\' energy; their eyes glow faintly in the dark passages beyond.',
    isSafeZone: false
  },
  {
    x: 12,
    y: 4,
    title: 'Crystal Reflecting Pool',
    description: 'A shallow pool of perfectly still mineral water fills a natural basin in the crystal cavern floor, its surface so calm it reflects the crystal formations above as perfectly as a mirror. The reflection produces an uncanny doubling effect — looking down is disorienting, as if the cave extends indefinitely in both directions. The water is cold and faintly mineral-tasting. Something small and pale moves just below the surface near the far edge.',
    isSafeZone: false
  },
  {
    x: 5,
    y: 6,
    title: 'Glowing Passage',
    description: 'This narrow connecting passage between the crystal cavern and the western tunnels is lined on both walls with bioluminescent fungi — flat, shelf-like growths that pulse with cool blue-green light in response to footsteps. The effect is disorienting but beautiful: each step triggers a ripple of light that races ahead down the corridor. The fungi are not harmful to touch but release spores if disturbed that cause vivid and prophetic dreams.',
    isSafeZone: false
  },
  {
    x: 3,
    y: 10,
    title: 'Mushroom Patriarch',
    description: 'At the heart of the mushroom grove stands a single mushroom of exceptional age and size: its cap spans fifteen feet across, its stem is broader than two people can encircle with linked hands, and its cap glows with a steady amber bioluminescence that illuminates a wide area. The creature is technically not alive in the conventional sense — it is a fruiting body of a network of mycelium that permeates the cave floor for acres in every direction. Disturbing the Patriarch has consequences the local cave dwellers do not forgive.',
    isSafeZone: false
  },
  {
    x: 1,
    y: 12,
    title: 'Grove Depths',
    description: 'The deepest part of the mushroom grove is a tangle of overlapping mycelium networks, the fruiting bodies so dense that passage requires careful weaving between stalks. The air is thick with spores that make torchlight hazy and breathing slightly laboured for those unaccustomed to it. Strange, soft sounds issue from the deeper growth — not animal noises, but low harmonic resonances, as if the fungal network is processing information in some fashion incomprehensible to surface creatures.',
    isSafeZone: false
  },
  {
    x: 5,
    y: 14,
    title: 'Spore Chamber',
    description: 'The southernmost chamber of the mushroom grove is a dead-end pocket cave where spore release reaches dangerous concentrations. The floor is coated in a thick layer of fine white powder and the air is visibly hazy. Creatures that dwell in the grove seem immune; visitors without proper protection risk disorientation, hallucinatory visions, and in extreme cases temporary paralysis. The chamber also contains the densest concentration of rare alchemical mushroom species in the cave system.',
    isSafeZone: false
  },
  {
    x: 9,
    y: 10,
    title: 'Lake Shore',
    description: 'The edge of the subterranean lake is a narrow shelf of polished limestone above the dark waterline. The lake extends further than torchlight reveals — its far shore, if it has one, is invisible from here. The water is absolutely still and absolutely black, reflecting no light at all. Pale, eyeless fish drift near the surface in the shallows. The silence here is profound: no echo, no drip, just the occasional soft lap of water against stone.',
    isSafeZone: false
  },
  {
    x: 10,
    y: 12,
    title: 'The Flooded Ruin',
    description: 'Partially submerged stonework breaks the lake surface near the centre — the remains of a structure built long before the cave flooded, now colonised by cave moss and blind crustaceans. The visible stonework shows carving quality far exceeding anything else in the cave system: geometric precision and decorative detail that suggests a civilisation with both skill and patience. What lies beneath the waterline is unknown. The depth here is significant.',
    isSafeZone: false
  },
  {
    x: 7,
    y: 11,
    title: 'Sunken Steps',
    description: 'A set of carved stone steps descends into the lake, disappearing into black water at a depth of about five feet. The steps continue further down — to what destination is unknown without diving. The stone is covered in a fine, slippery growth of cave algae. Crude iron hooks driven into the wall above the waterline suggest that something was regularly pulled out of the lake here, though no chains or ropes remain attached.',
    isSafeZone: false
  },
  {
    x: 14,
    y: 10,
    title: 'Fissure Edge',
    description: 'The floor opens here at the boundary of the deep fissure region: a crack in the stone wide enough to fall into runs in a roughly diagonal line, its edges sharp and unweathered, suggesting the crack is geologically recent. Strange air currents rise from the fissure, carrying the smell of hot rock and something sulphurous. The depth is unknown — dropped stones make no sound that comes back. Cave creatures avoid the edge with evident instinct.',
    isSafeZone: false
  },
  {
    x: 16,
    y: 12,
    title: 'Deep Fissure',
    description: 'The widest point of the fissure region is a chasm stretching nearly ten feet across, its walls rough with fractured stone and mineral outcroppings. A natural bridge of compacted rock spans the gap at knee height — narrow, uneven, and exposed. Far below, something glows with dim orange light: either volcanic activity or the den of something that produces its own heat. The bridge has held so far, but its underlying integrity is unclear.',
    isSafeZone: false
  },
  {
    x: 13,
    y: 9,
    title: 'Fissure Threshold',
    description: 'The transition from the crystal cavern to the fissure region is marked by a distinct change in the rock: the smooth, crystal-bearing limestone gives way abruptly to fractured basalt, dark and rough, hot to the touch near the deeper cracks. The fissure creatures have established a loose boundary here — several crude territorial markers made of bones and heated stone sit at the passage entrance, a warning to other cave inhabitants to respect their domain.',
    isSafeZone: false
  },
  {
    x: 18,
    y: 14,
    title: 'Cave System Exit',
    description: 'A narrow passage at the far end of the fissure region descends steeply into rock that has been partially worked — pick marks and wedge scars show the passage was deliberately widened at some point in the past. The passage leads deeper underground, beyond the known extent of the cave system. Cold air flows up from below, carrying the smell of deep earth and something metallic. Whatever lies beyond, it has not been thoroughly explored by any who have written about it.',
    isSafeZone: false
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Cave Entrance': {
    titles: ['Cave Entrance', 'Entry Passage', 'Cave Opening'],
    descriptions: [
      'The entrance passage is a natural tube of limestone barely wide enough for a person with a pack. The floor is uneven and the ceiling drips. Pale light from outside fades quickly, leaving the deeper sections in near-total darkness within a dozen paces.',
      'A tight passage of rough stone descends from the surface into darkness. The walls are slick with moisture and the floor slopes unevenly downward. The smell shifts from fresh air to cave — mineral, cool, and slightly organic — within the first few steps.'
    ]
  },
  'Entry Grotto': {
    titles: ['Entry Grotto', 'Safe Grotto', 'Cave Shelter'],
    descriptions: [
      'The entry grotto is a natural widening of the cave system where adventurers traditionally pause before descending further. The ceiling rises enough to stand comfortably upright. Faint light filters in from the entrance above, and the walls have been marked by countless expeditions over the years.',
      'A sheltered chamber just inside the cave entrance where the passages briefly widen and the ceiling rises. The floor has been swept clear of loose stone by long use. Signs of past camps — fire-blackened patches, carved initials, a forgotten iron spike — cover every surface.',
      'The grotto is calmer than the deeper cave: no sounds of combat or dangerous creatures intrude here, only the distant drip of water and the faint movement of air from the passages beyond. It is, by common consent and long habit, neutral ground.'
    ]
  },
  'West Tunnels': {
    titles: ['West Tunnel', 'Dark Passage West', 'Side Tunnel'],
    descriptions: [
      'The western tunnels are a labyrinthine system of natural passages worn through softer limestone by ancient water flow. The walls curve and undulate, occasionally narrowing to a tight squeeze before opening again. Strange striations in the rock mark where the water level once stood for centuries.',
      'A winding passage through the western cave system. The floor is uneven and occasionally drops without warning. Sounds carry strangely in the twisted corridors — a creature two tunnels away can sound closer than one around the nearest corner.',
      'The tunnel is dark and damp, its walls studded with small crystal formations that catch torchlight and throw it in unexpected directions. The passage twists through the rock without obvious destination, the product of natural processes rather than any directing intelligence.'
    ]
  },
  'East Tunnels': {
    titles: ['East Tunnel', 'Dark Passage East', 'Side Tunnel'],
    descriptions: [
      'The eastern tunnels run through harder rock than the western side, the passages narrower and less meandering. The walls show exposed strata of different mineral deposits — dark basalt layered between pale limestone, each layer representing thousands of years of geological time.',
      'A tight tunnel through the eastern cave system. The rock here is streaked with mineral veins in rust, ochre, and pale green. Water seeps through cracks at irregular intervals and has deposited mineral formations on the floor — small stalagmites that crunch underfoot if not avoided.',
      'The passage winds through the eastern cave system, occasionally opening to small chambers before narrowing again. The ceiling varies unpredictably between head height and floor level, requiring constant ducking and crouch-walking in the lower sections.'
    ]
  },
  'Crystal Cavern': {
    titles: ['Crystal Cavern', 'Crystal Chamber', 'Glowing Cavern'],
    descriptions: [
      'The crystal cavern glows with cold, steady light from the formations that cover its walls, floor, and ceiling. Crystals range from needle-thin to column-sized, each facet perfect, each edge precise. The light they produce is sufficient to see clearly without any other source, though it casts no shadows and gives all colours an otherworldly quality.',
      'Crystals of various sizes protrude from every surface, their internal light pulsing slowly like a sleeping creature\'s breath. The floor is carpeted in crystal debris, each piece catching the ambient glow and throwing it in new directions. Moving through the cavern is like walking through frozen light.',
      'The luminescent crystal formations fill the cavern with cold light that has a strange quality: it illuminates without warming, and distances are harder to judge than usual. The crystals make sounds — a barely audible harmonics, as if the formation is vibrating at the edge of human hearing. Cave predators here have adapted to the light, and some have developed crystal-like coloration as camouflage.'
    ]
  },
  'Mushroom Grove': {
    titles: ['Mushroom Grove', 'Fungal Forest', 'Mushroom Field'],
    descriptions: [
      'The mushroom grove fills a vast natural chamber with towering fungal growth, the larger specimens reaching shoulder height, the smaller ones forming a dense carpet underfoot. Bioluminescent species provide amber and blue-green light in shifting patterns. The air is thick with spores that catch the light like dust motes.',
      'A forest of underground fungi stretches in every direction, the taller mushrooms making visibility beyond a few yards difficult. The ground is soft with decayed matter and mycelium. Sounds are muffled by the dense growth. Something moves in the deeper parts of the grove — the mushrooms shift without wind, and occasionally a fruiting body that was not there before appears in a previously clear space.',
      'The mushroom forest is alive in ways that go beyond simple biology. The fruiting bodies react to movement, to sound, to light — shifting slightly, changing colour, releasing carefully timed spore bursts. The mycelium network connecting them beneath the floor transmits information across the entire grove. Being in the grove is, on some level, being observed.'
    ]
  },
  'Subterranean Lake': {
    titles: ['Subterranean Lake', 'Underground Lake', 'Dark Water'],
    descriptions: [
      'The subterranean lake is a vast dark body of still water, its surface like black glass. No current disturbs it. No wind crosses it. Pale, eyeless creatures move in the shallows — fish adapted over generations to permanent darkness, navigating by pressure sense and chemical trace rather than sight. The far shore, if it exists, is invisible.',
      'Still, cold water fills the natural depression, its depth unknown and its extent unclear. The lake produces a subtle effect on sound — voices carry further over its surface than they should, and distant sounds sometimes arrive as crisp as if the speaker were nearby. The water is very cold and faintly mineralized. Nothing hostile appears to live near the surface.',
      'The underground lake reflects nothing — its surface absorbs what little light reaches it. Moving along its shore requires care; the narrow rock shelf is uneven, and the water is deep enough near the edge to be immediately hazardous to the unequipped. The lake is old: the rock at the waterline has been smoothed by millennia of gentle lapping.'
    ]
  },
  'Deep Fissures': {
    titles: ['Deep Fissure Zone', 'Fractured Rock', 'Chasm Area'],
    descriptions: [
      'The fissure region is a landscape of fractured basalt, split by cracks that range from hairline to wide enough to fall into. Warm air rises from the deeper openings, carrying the smell of hot rock and minerals. The stone here is dark and rough, quite different from the limestone of the upper cave. Whatever geological event caused the fissures left the rock unstable — small fragments occasionally fall from the ceiling.',
      'Cracks in the cave floor range from trivial to dangerous in this region, and the difference is not always obvious from a distance. The rock is dark basalt, fractured into irregular blocks that provide uneven footing. Heat from below warms the air noticeably compared to the rest of the cave system. Creatures that dwell here have adapted to the heat and the unstable terrain.',
      'The deep fissure zone is the most geologically active part of the cave system. Small tremors occasionally shift the rock underfoot. Cracks open and close with changes in the underlying pressure. The larger fissures have no visible bottom, and strange sounds — rhythmic grinding, distant splashing of something vast — drift up from the deepest openings. The region smells of hot stone and sulphur.'
    ]
  }
};

/**
 * Determine which room a coordinate falls in.
 * @param {number} x - X coordinate (0-19)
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
 * Only the Entry Grotto is a safe zone; all other areas are combat-enabled.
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
 * Build the title and description for any coordinate in the 20x15 grid.
 * Special locations take precedence over generic room descriptions.
 * Coordinates outside all defined rooms get a generic "Cave Wall" description.
 * @param {number} x - X coordinate (0-19)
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

  // Solid rock — impassable cave wall
  return {
    title: 'Cave Wall',
    description: 'Solid rock presses in on all sides here, damp and cold to the touch. Mineral veins catch whatever light is present and throw back faint glimmers. The faint sounds of the cave system carry through the stone from indeterminate directions — water, movement, the low resonance of the crystal formations. There is no passage here.',
    isSafeZone: false
  };
}

/**
 * Generate all 300 location entries for the 20x15 grid.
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
 * Seed the cave system instanced map into the database.
 * Creates the map record, then inserts (or updates) all 300 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedCaveSystem(db) {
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

  // Insert all 300 grid locations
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
  seedCaveSystem
};
