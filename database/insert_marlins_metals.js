require('dotenv').config({ path: '/home/bouray/projects/ZorkStyleGame/.env' });
const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // ─────────────────────────────────────────────
  // 1. Create the map
  // ─────────────────────────────────────────────
  const [mapResult] = await conn.query(
    'INSERT INTO maps (name, description, width, height, is_instance) VALUES (?, ?, ?, ?, 0)',
    [
      "Marlin's Metals",
      "A working blacksmith shop run by the gruff but skilled smith Marlin. The air is thick with coal smoke and the ring of hammer on iron. Weapons, tools, and armour are forged here and sold to travellers and adventurers alike.",
      5,
      4
    ]
  );
  const mapId = mapResult.insertId;
  console.log(`Map created: ID ${mapId}`);

  // ─────────────────────────────────────────────
  // 2. Insert all locations
  // ─────────────────────────────────────────────
  const locId = {};

  const locations = [
    {
      x: 0, y: 0,
      title: 'Alley Corner',
      description: "A cramped corner where the southwest wall of the smithy meets the back alley. The flagstones here are perpetually grimy — coal dust and iron filings ground into the cracks over decades of use. A heavy iron-banded door is set into the west wall, its hinges dark with rust-stain but well-oiled; it opens onto the alley behind the shop where deliveries are made and waste is hauled out. The distant sound of the forge reaches you even here, a low rhythmic thunder felt as much as heard.",
      safe: 1,
      color: '#1a3a2a',
      label: 'Alley'
    },
    {
      x: 1, y: 0,
      title: 'Display Corner',
      description: "A broad alcove near the shop's entrance given over entirely to displaying Marlin's finished work. Iron hooks bolted into the stone walls hold short swords, hand axes, and hunting knives arranged by size. A low wooden rack along the floor displays a row of polished shield bosses and a pair of spear heads awaiting hafts. Everything here has been cleaned and oiled to a mirror shine — this is the face the smithy puts to the world, and Marlin takes pride in it. A price slate nailed to the wall lists goods in chalk, the numbers revised and crossed through many times.",
      safe: 1,
      color: '#1e3a5f',
      label: 'Display'
    },
    {
      x: 0, y: 1,
      title: 'Side Passage',
      description: "A narrow stone-floored corridor that runs along the western interior wall of the smithy, linking the front of the shop to the forge at the back. The plaster here has been scorched away in patches by years of heat bleed from the forge above, leaving bare stone darkened by soot. A few spare tools hang from pegs — tongs, a spare hammer, a leather apron stiff with age. The air grows noticeably hotter as you move north toward the forge, and the rhythmic clang of metalwork grows louder with every step.",
      safe: 1,
      color: '#3a2a1a',
      label: 'Passage'
    },
    {
      x: 1, y: 1,
      title: 'Front Showroom',
      description: "The main sales floor of Marlin's Metals, a broad open room with a low-beamed ceiling and thick stone walls that muffle the worst of the forge noise to a tolerable rumble. Rough wooden shelving lines the east wall, stacked with smaller finished goods — buckles, hinges, bolt heads, and horseshoe sets bundled with twine. A pair of narrow windows set into the south wall let in columns of pale morning light, and through the wavy glass you can see the cobblestone lane outside and the movement of the town market beyond. The smell of iron, coal smoke, and linseed oil is constant and pervasive. A worn footpath in the stone floor marks the route customers have taken for years, from the display corner to the counter.",
      safe: 1,
      color: '#1e3a5f',
      label: 'Showroom'
    },
    {
      x: 2, y: 1,
      title: 'Counter & Till',
      description: "A long oak counter, battered and burn-scarred from years of hot metal being set down without thought, runs the width of this space. Behind it, a heavy iron strongbox sits padlocked to a bracket bolted into the floor — Marlin's till. A ledger book lies open on the counter beside a pot of dried-out ink and a quill that has seen better days. Above the counter, a hand-lettered sign on a wooden plank reads: COIN ONLY. NO CREDIT. NO EXCEPTIONS. The counter separates the customer area from the working parts of the shop, and a low gate in its centre swings open for those permitted through. The acrid bite of metal filings hangs in the air.",
      safe: 1,
      color: '#1e3a5f',
      label: 'Counter'
    },
    {
      x: 3, y: 1,
      title: 'Office Entry',
      description: "A short stub of corridor separating the public areas of the shop from the private office beyond. The walls here are hung with hand-drawn sketches — designs for blades, armour pieces, and custom commissions annotated in a cramped, impatient hand. A few are crossed out with deep frustrated strokes. A single oil lamp on a wall bracket provides a warm, steady light. The door to the private office stands to the east, its dark wood thick enough that voices from within are swallowed completely. The air here is quieter and cooler than the rest of the smithy, insulated from the forge's heat by distance.",
      safe: 1,
      color: '#3a2a1a',
      label: 'Ofc Entry'
    },
    {
      x: 4, y: 1,
      title: "Marlin's Office",
      description: "A small but surprisingly tidy room that serves as Marlin's private workspace for design, accounting, and the rare moment of quiet thought. A heavy desk of dark wood dominates the room, its surface covered in careful order: stacked commission sheets on the left, a pair of calipers and a protractor on the right, and a half-finished blade schematic spread in the centre weighted by an empty mug. Bookshelves cover the north and east walls, packed with technical manuals on metallurgy, pattern books for armour design, and a few dog-eared journals. A single narrow window in the east wall looks out onto a strip of open ground behind the building, the sky beyond visible above a low wall. The room smells faintly of tallow candles and old paper.",
      safe: 1,
      color: '#3a2a1a',
      label: 'Office'
    },
    {
      x: 0, y: 2,
      title: 'The Forge',
      description: "The beating heart of Marlin's Metals. An enormous stone forge dominates the entire north wall, its firebox roaring with a bed of coke that glows white-hot at the centre and dims to deep orange at the edges. The bellows — a massive double-action contraption of wood and cracked leather — hangs from a ceiling bracket above the fire and is operated by a foot treadle worn smooth by years of use. The heat here is ferocious; the stone floor radiates warmth through boot leather and the air shimmers near the firebox. The walls are blackened with decades of smoke, and the ceiling above is thick with soot. Every sound is swallowed by the roar of the fire and the intermittent crash of hammer on anvil from the forge floor beside you.",
      safe: 0,
      color: '#5a1a00',
      label: 'Forge'
    },
    {
      x: 1, y: 2,
      title: 'Forge Floor',
      description: "The main working area of the smithy, where raw metal becomes finished goods. A great iron anvil — centuries old by its worn face — sits on a thick oak stump bolted to the stone floor at the centre of the room. The floor around it is scarred with hammer strikes and littered with scale knocked from heated iron. Tool racks cover the south and east walls: hammers of every weight, chisels, fullers, swages, hardies, and punches all organised with a craftsman's particular precision. Two pairs of heavy leather gauntlets hang near the forge entrance. The air is impossibly hot and smells of burning metal and leather; every breath carries a faint metallic tang that coats the back of the throat.",
      safe: 0,
      color: '#5a1a00',
      label: 'Frg Floor'
    },
    {
      x: 2, y: 2,
      title: 'Quench & Finish',
      description: "A long stone trough filled with murky water runs the length of the north wall — the quench tank, used to harden blades and tools by plunging them from the forge fire. The water is perpetually warm and carries a faint smell of rust and iron. Along the south wall, a finishing bench holds files, whetstones of various grits, and polishing leathers stiff with dried compound. Finished pieces that have been quenched but not yet polished rest on iron racks above the trough, dripping quietly. A small window set high in the east wall admits a thin shaft of daylight and a brief suggestion of fresh air — a rare mercy in the heat-soaked back of the shop.",
      safe: 0,
      color: '#3a2a1a',
      label: 'Quench'
    },
    {
      x: 3, y: 2,
      title: 'Material Storage',
      description: "A stout-walled storeroom at the northeast end of the smithy, separated from the working areas by a low stone arch. Iron ingots of various grades are stacked in wooden crates along the north wall, sorted by weight and marked with chalk. Sacks of coal and coke lean against the east wall, several already half-emptied and tied off against moisture. A cluster of iron rods and steel billets stands bundled upright in the corner like a sheaf of metal wheat. The room is cool compared to the rest of the smithy — there are no windows and the thick stone walls hold the chill. The smell is mineral and heavy, iron and coal dust mingling with the faint damp of stone.",
      safe: 1,
      color: '#3a2a1a',
      label: 'Storage'
    },
  ];

  for (const loc of locations) {
    const [r] = await conn.query(
      'INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone, color, label) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [mapId, loc.x, loc.y, loc.title, loc.description, loc.safe ?? 0, loc.color || null, loc.label || null]
    );
    locId[`${loc.x},${loc.y}`] = r.insertId;
    console.log(`  Room (${loc.x},${loc.y}) "${loc.title}" → ID ${r.insertId}`);
  }

  // ─────────────────────────────────────────────
  // 3. Insert exits (bidirectional)
  // ─────────────────────────────────────────────

  // Helper to insert a door exit
  async function exit(from, dir, to, isDoor = 0, doorName = null) {
    await conn.query(
      'INSERT INTO location_exits (location_id, direction, target_location_id, is_door, door_name) VALUES (?, ?, ?, ?, ?)',
      [locId[from], dir, locId[to], isDoor, doorName]
    );
  }

  const exitPairs = [
    // Alley Corner (0,0) ↔ Display Corner (1,0)
    ['0,0', 'e', '1,0'],
    ['1,0', 'w', '0,0'],

    // Alley Corner (0,0) ↔ Side Passage (0,1)
    ['0,0', 'n', '0,1'],
    ['0,1', 's', '0,0'],

    // Display Corner (1,0) ↔ Front Showroom (1,1)
    ['1,0', 'n', '1,1'],
    ['1,1', 's', '1,0'],

    // Side Passage (0,1) ↔ Front Showroom (1,1)
    ['0,1', 'e', '1,1'],
    ['1,1', 'w', '0,1'],

    // Side Passage (0,1) ↔ The Forge (0,2)
    ['0,1', 'n', '0,2'],
    ['0,2', 's', '0,1'],

    // Front Showroom (1,1) ↔ Counter & Till (2,1)
    ['1,1', 'e', '2,1'],
    ['2,1', 'w', '1,1'],

    // Front Showroom (1,1) ↔ Forge Floor (1,2)
    ['1,1', 'n', '1,2'],
    ['1,2', 's', '1,1'],

    // Counter & Till (2,1) ↔ Office Entry (3,1)
    ['2,1', 'e', '3,1'],
    ['3,1', 'w', '2,1'],

    // Office Entry (3,1) ↔ Marlin's Office (4,1) — DOOR
    // handled separately below

    // Office Entry (3,1) ↔ Material Storage (3,2)
    ['3,1', 'n', '3,2'],
    ['3,2', 's', '3,1'],

    // The Forge (0,2) ↔ Forge Floor (1,2)
    ['0,2', 'e', '1,2'],
    ['1,2', 'w', '0,2'],

    // Forge Floor (1,2) ↔ Quench & Finish (2,2)
    ['1,2', 'e', '2,2'],
    ['2,2', 'w', '1,2'],

    // Quench & Finish (2,2) ↔ Material Storage (3,2)
    ['2,2', 'e', '3,2'],
    ['3,2', 'w', '2,2'],
  ];

  for (const [from, dir, to] of exitPairs) {
    await exit(from, dir, to);
  }

  // Private Office — door (east from Office Entry, west back)
  await conn.query(
    'INSERT INTO location_exits (location_id, direction, target_location_id, is_door, door_name) VALUES (?, ?, ?, ?, ?)',
    [locId['3,1'], 'e', locId['4,1'], 1, "Marlin's Private Door"]
  );
  await conn.query(
    'INSERT INTO location_exits (location_id, direction, target_location_id, is_door, door_name) VALUES (?, ?, ?, ?, ?)',
    [locId['4,1'], 'w', locId['3,1'], 1, "Marlin's Private Door"]
  );

  // Alley Corner — west exit (door to alley, unwired — no target_location_id set yet)
  // We insert it pointing to a placeholder; user will wire manually via admin editor.
  // Per brief: "just leave the exit unconnected for now"
  // We'll insert the door but skip it — the admin will wire it manually.
  // Actually we'll note it but not insert a broken FK.
  console.log(`\n  NOTE: West exit on room (0,0) "Alley Corner" NOT inserted — user will wire manually to world map 508,481 via admin editor.`);

  const totalExits = exitPairs.length + 2; // +2 for the office door pair
  console.log(`\nExits inserted: ${totalExits} (plus 1 unwired alley door noted, not inserted)`);

  // ─────────────────────────────────────────────
  // 4. Building shell on Main Island (map_id=1)
  //    World anchor: 509,481
  //    Footprint mirrors the used room columns:
  //    X=0→1 wide, Y=0→2 tall = 3 rows x 2 cols used most densely
  //    But brief says place shell at 509,481 for the building.
  //    We'll stamp the actual footprint: 5 wide x 3 tall (the rows we used)
  //    anchored at world 509,481 as the southwest corner.
  //    X: 509–513, Y: 481–483
  // ─────────────────────────────────────────────

  const shellColor = '#2a1a0a';
  const shellLabel = "Marlin's";

  // Rooms actually used:
  //   (0,0),(1,0) → world (509,481),(510,481)
  //   (0,1),(1,1),(2,1),(3,1),(4,1) → world (509,482),(510,482),(511,482),(512,482),(513,482)
  //   (0,2),(1,2),(2,2),(3,2) → world (509,483),(510,483),(511,483),(512,483)
  const shellCells = [
    { x: 509, y: 481 }, { x: 510, y: 481 },
    { x: 509, y: 482 }, { x: 510, y: 482 }, { x: 511, y: 482 }, { x: 512, y: 482 }, { x: 513, y: 482 },
    { x: 509, y: 483 }, { x: 510, y: 483 }, { x: 511, y: 483 }, { x: 512, y: 483 },
  ];

  console.log(`\nPlacing building shell on Main Island (map_id=1)...`);
  for (const s of shellCells) {
    await conn.query(
      'INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone, color, label) VALUES (1, ?, ?, ?, ?, 0, ?, ?)',
      [s.x, s.y, "Marlin's Metals", '', shellColor, shellLabel]
    );
    console.log(`  Shell cell placed at world (${s.x},${s.y})`);
  }

  console.log(`\n═══════════════════════════════════════════════`);
  console.log(`  Marlin's Metals complete!`);
  console.log(`  Map ID:    ${mapId}`);
  console.log(`  Rooms:     ${locations.length}`);
  console.log(`  Exits:     ${totalExits} bidirectional`);
  console.log(`  Shell:     ${shellCells.length} cells on Main Island`);
  console.log(`  Doors:     1 (Marlin's Private Door, Office Entry → Office)`);
  console.log(`  Unwired:   West exit at (0,0) — wire to 508,481 manually`);
  console.log(`═══════════════════════════════════════════════`);

  await conn.end();
})();
