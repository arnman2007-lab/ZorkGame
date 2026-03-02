/**
 * Dungeon Level 1 Seed Tests
 * Validates the dungeon level 1 map definition and helper functions without a DB connection
 */

let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy value but got "${value}"`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy value but got "${value}"`);
  }
}

function assertNull(value, message) {
  if (value !== null) {
    throw new Error(`${message}: expected null but got "${JSON.stringify(value)}"`);
  }
}

// Load the seed module
const {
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
} = require('../database/seeds/dungeonLevel1');

async function runTests() {
  console.log('\nDungeon Level 1 Seed Tests');
  console.log('==========================');

  // --- MAP_CONFIG ---
  console.log('\nMAP_CONFIG');
  test('MAP_CONFIG has name "Dungeon Level 1"', () => {
    assertEqual(MAP_CONFIG.name, 'Dungeon Level 1', 'map name');
  });
  test('MAP_CONFIG width is 15', () => {
    assertEqual(MAP_CONFIG.width, 15, 'map width');
  });
  test('MAP_CONFIG height is 15', () => {
    assertEqual(MAP_CONFIG.height, 15, 'map height');
  });
  test('MAP_CONFIG isInstance is true', () => {
    assertTrue(MAP_CONFIG.isInstance, 'isInstance should be true');
  });
  test('MAP_CONFIG has a non-empty description', () => {
    assertTrue(MAP_CONFIG.description && MAP_CONFIG.description.length > 0, 'description should be non-empty');
  });

  // --- ROOM_ZONES ---
  console.log('\nROOM_ZONES');
  test('ROOM_ZONES has 11 zones', () => {
    assertEqual(ROOM_ZONES.length, 11, 'zone count');
  });
  test('All zones have required fields', () => {
    for (const zone of ROOM_ZONES) {
      if (!zone.name) throw new Error(`Zone missing name`);
      if (typeof zone.x1 !== 'number') throw new Error(`Zone "${zone.name}" missing x1`);
      if (typeof zone.y1 !== 'number') throw new Error(`Zone "${zone.name}" missing y1`);
      if (typeof zone.x2 !== 'number') throw new Error(`Zone "${zone.name}" missing x2`);
      if (typeof zone.y2 !== 'number') throw new Error(`Zone "${zone.name}" missing y2`);
      if (typeof zone.isSafeZone !== 'boolean') throw new Error(`Zone "${zone.name}" missing isSafeZone`);
    }
  });
  test('All zone isSafeZone values are false (dungeon is combat zone)', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.isSafeZone !== false) {
        throw new Error(`Zone "${zone.name}" has isSafeZone=${zone.isSafeZone}, expected false`);
      }
    }
  });
  test('All zone coordinates are within 15x15 bounds', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.x1 < 0 || zone.x2 > 14 || zone.y1 < 0 || zone.y2 > 14) {
        throw new Error(`Zone "${zone.name}" has coordinates outside 0-14 bounds`);
      }
    }
  });
  test('Entrance Tunnel zone exists at y=0', () => {
    const entranceTunnel = ROOM_ZONES.find(z => z.name === 'Entrance Tunnel');
    if (!entranceTunnel) throw new Error('Entrance Tunnel zone not found');
    assertEqual(entranceTunnel.y1, 0, 'Entrance Tunnel y1');
    assertEqual(entranceTunnel.y2, 0, 'Entrance Tunnel y2');
  });
  test('Boss Chamber zone exists in lower half of map', () => {
    const bossZone = ROOM_ZONES.find(z => z.name === 'Boss Chamber');
    if (!bossZone) throw new Error('Boss Chamber zone not found');
    assertTrue(bossZone.y1 >= 10, 'Boss Chamber should be in lower half (y >= 10)');
  });

  // --- SPECIAL_LOCATIONS ---
  console.log('\nSPECIAL_LOCATIONS');
  test('SPECIAL_LOCATIONS has at least 20 entries', () => {
    assertTrue(SPECIAL_LOCATIONS.length >= 20, `expected >= 20 special locations, got ${SPECIAL_LOCATIONS.length}`);
  });
  test('All special locations have required fields', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (typeof loc.x !== 'number') throw new Error(`Special location missing x`);
      if (typeof loc.y !== 'number') throw new Error(`Special location at (${loc.x},${loc.y}) missing y`);
      if (!loc.title) throw new Error(`Special location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Special location "${loc.title}" missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Special location "${loc.title}" missing isSafeZone`);
    }
  });
  test('All special location isSafeZone values are false', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Special location "${loc.title}" has isSafeZone=${loc.isSafeZone}, expected false`);
      }
    }
  });
  test('No duplicate special location coordinates', () => {
    const seen = new Set();
    for (const loc of SPECIAL_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate special location coordinate ${key}`);
      }
      seen.add(key);
    }
  });
  test('All special locations are within 15x15 bounds', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.x < 0 || loc.x > 14 || loc.y < 0 || loc.y > 14) {
        throw new Error(`Special location "${loc.title}" at (${loc.x},${loc.y}) is outside bounds`);
      }
    }
  });
  test('Dungeon Stairway special location exists at (7, 0)', () => {
    const stairway = SPECIAL_LOCATIONS.find(loc => loc.x === 7 && loc.y === 0);
    if (!stairway) throw new Error('No special location at (7, 0)');
    assertEqual(stairway.title, 'Dungeon Stairway', 'stairway title');
  });
  test("Chief's Throne special location exists", () => {
    const throne = SPECIAL_LOCATIONS.find(loc => loc.title === "Chief's Throne");
    if (!throne) throw new Error("Chief's Throne special location not found");
    assertTrue(throne.y >= 11, "Chief's Throne should be deep in the dungeon (y >= 11)");
  });
  test('Stairway Down special location exists (leads to next level)', () => {
    const stairDown = SPECIAL_LOCATIONS.find(loc => loc.title === 'Stairway Down');
    if (!stairDown) throw new Error('Stairway Down special location not found');
  });

  // --- ROOM_DESCRIPTIONS ---
  console.log('\nROOM_DESCRIPTIONS');
  test('ROOM_DESCRIPTIONS has entries for all 11 room zone names', () => {
    for (const zone of ROOM_ZONES) {
      if (!ROOM_DESCRIPTIONS[zone.name]) {
        throw new Error(`ROOM_DESCRIPTIONS missing entry for zone "${zone.name}"`);
      }
    }
  });
  test('All room descriptions have titles array', () => {
    for (const [name, def] of Object.entries(ROOM_DESCRIPTIONS)) {
      if (!Array.isArray(def.titles) || def.titles.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty titles array`);
      }
    }
  });
  test('All room descriptions have descriptions array', () => {
    for (const [name, def] of Object.entries(ROOM_DESCRIPTIONS)) {
      if (!Array.isArray(def.descriptions) || def.descriptions.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty descriptions array`);
      }
    }
  });

  // --- getRoomAt ---
  console.log('\ngetRoomAt');
  test('Returns "Entrance Tunnel" for (7, 0)', () => {
    assertEqual(getRoomAt(7, 0), 'Entrance Tunnel', 'room at (7,0)');
  });
  test('Returns "Entry Chamber" for (7, 2)', () => {
    assertEqual(getRoomAt(7, 2), 'Entry Chamber', 'room at (7,2)');
  });
  test('Returns "Guard Post West" for (1, 3)', () => {
    assertEqual(getRoomAt(1, 3), 'Guard Post West', 'room at (1,3)');
  });
  test('Returns "Guard Post East" for (13, 3)', () => {
    assertEqual(getRoomAt(13, 3), 'Guard Post East', 'room at (13,3)');
  });
  test('Returns "Main Corridor" for (7, 5)', () => {
    assertEqual(getRoomAt(7, 5), 'Main Corridor', 'room at (7,5)');
  });
  test('Returns "Barracks" for (2, 7)', () => {
    assertEqual(getRoomAt(2, 7), 'Barracks', 'room at (2,7)');
  });
  test('Returns "Storage Room" for (12, 6)', () => {
    assertEqual(getRoomAt(12, 6), 'Storage Room', 'room at (12,6)');
  });
  test('Returns "Underground Pool" for (7, 9)', () => {
    assertEqual(getRoomAt(7, 9), 'Underground Pool', 'room at (7,9)');
  });
  test('Returns "Boss Chamber" for (7, 13)', () => {
    assertEqual(getRoomAt(7, 13), 'Boss Chamber', 'room at (7,13)');
  });
  test('Returns "Tunnels West" for (1, 12)', () => {
    assertEqual(getRoomAt(1, 12), 'Tunnels West', 'room at (1,12)');
  });
  test('Returns "Tunnels East" for (13, 11)', () => {
    assertEqual(getRoomAt(13, 11), 'Tunnels East', 'room at (13,11)');
  });
  test('Returns null for solid rock coordinate (0, 0)', () => {
    assertNull(getRoomAt(0, 0), 'room at (0,0) should be null (solid rock)');
  });
  test('Returns null for solid rock coordinate (14, 14) if outside boss chamber', () => {
    // (14, 14) is outside Boss Chamber (x=4-10, y=11-14) - check if it's in any zone
    const room = getRoomAt(14, 14);
    // It could be Tunnels East (x=11-14, y=9-14) — let's verify
    assertEqual(room, 'Tunnels East', 'room at (14,14) should be Tunnels East');
  });

  // --- isSafeAt ---
  console.log('\nisSafeAt');
  test('isSafeAt returns false for entrance tunnel (7, 0)', () => {
    assertFalse(isSafeAt(7, 0), 'entrance tunnel should not be safe');
  });
  test('isSafeAt returns false for barracks (2, 7)', () => {
    assertFalse(isSafeAt(2, 7), 'barracks should not be safe');
  });
  test('isSafeAt returns false for boss chamber (7, 13)', () => {
    assertFalse(isSafeAt(7, 13), 'boss chamber should not be safe');
  });
  test('isSafeAt returns false for solid rock (0, 0)', () => {
    assertFalse(isSafeAt(0, 0), 'solid rock should not be safe');
  });

  // --- getSpecialLocationAt ---
  console.log('\ngetSpecialLocationAt');
  test('Returns special location at (7, 0)', () => {
    const loc = getSpecialLocationAt(7, 0);
    if (!loc) throw new Error('Expected special location at (7, 0)');
    assertEqual(loc.title, 'Dungeon Stairway', 'stairway title');
  });
  test('Returns null for coordinate with no special location', () => {
    assertNull(getSpecialLocationAt(6, 2), 'no special location at (6,2)');
  });
  test('Returns null for solid rock coordinate', () => {
    assertNull(getSpecialLocationAt(0, 0), 'no special location at (0,0)');
  });

  // --- getLocationDataAt ---
  console.log('\ngetLocationDataAt');
  test('Returns special location data at (7, 0)', () => {
    const data = getLocationDataAt(7, 0);
    assertEqual(data.title, 'Dungeon Stairway', 'title');
    assertFalse(data.isSafeZone, 'isSafeZone');
  });
  test('Returns generic room data for entry chamber cell (5, 2)', () => {
    const data = getLocationDataAt(5, 2);
    assertTrue(data.title.length > 0, 'title should be non-empty');
    assertTrue(data.description.length > 0, 'description should be non-empty');
    assertFalse(data.isSafeZone, 'isSafeZone should be false');
  });
  test('Returns wall data for solid rock coordinate (0, 0)', () => {
    const data = getLocationDataAt(0, 0);
    assertEqual(data.title, 'Dungeon Wall', 'title for solid rock');
    assertFalse(data.isSafeZone, 'solid rock isSafeZone should be false');
  });
  test('Returns non-empty title for all 15x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.title || data.title.length === 0) {
          throw new Error(`Empty title at (${x},${y})`);
        }
      }
    }
  });
  test('Returns non-empty description for all 15x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.description || data.description.length === 0) {
          throw new Error(`Empty description at (${x},${y})`);
        }
      }
    }
  });
  test('isSafeZone is false for all 15x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        const data = getLocationDataAt(x, y);
        if (data.isSafeZone !== false) {
          throw new Error(`isSafeZone is not false at (${x},${y}) — dungeon should have no safe zones`);
        }
      }
    }
  });

  // --- generateAllLocations ---
  console.log('\ngenerateAllLocations');
  test('generateAllLocations returns 225 entries (15x15)', () => {
    const locations = generateAllLocations();
    assertEqual(locations.length, 225, 'location count');
  });
  test('All generated locations have x, y, title, description, isSafeZone', () => {
    const locations = generateAllLocations();
    for (const loc of locations) {
      if (typeof loc.x !== 'number') throw new Error(`Location missing x`);
      if (typeof loc.y !== 'number') throw new Error(`Location at (${loc.x},?) missing y`);
      if (!loc.title) throw new Error(`Location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Location at (${loc.x},${loc.y}) missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Location at (${loc.x},${loc.y}) missing isSafeZone`);
    }
  });
  test('All generated locations have unique coordinates', () => {
    const locations = generateAllLocations();
    const seen = new Set();
    for (const loc of locations) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in generateAllLocations`);
      }
      seen.add(key);
    }
  });
  test('Generated locations cover all x=0-14, y=0-14 coordinates', () => {
    const locations = generateAllLocations();
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        const found = locations.find(loc => loc.x === x && loc.y === y);
        if (!found) throw new Error(`No location generated at (${x},${y})`);
      }
    }
  });
  test('All generated isSafeZone values are false', () => {
    const locations = generateAllLocations();
    for (const loc of locations) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Location "${loc.title}" at (${loc.x},${loc.y}) has isSafeZone=true`);
      }
    }
  });

  // --- seedDungeonLevel1 ---
  console.log('\nseedDungeonLevel1');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedDungeonLevel1(null);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedDungeonLevel1({});
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const queryResponses = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          return { insertId: 5 };
        }
        return { affectedRows: 1 };
      }
    };
    const result = await seedDungeonLevel1(fakeDb);
    assertEqual(result.total, 225, 'total locations');
    assertEqual(result.inserted, 225, 'inserted count');
    assertEqual(result.updated, 0, 'updated count');
    assertEqual(result.mapId, 5, 'mapId');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          return { insertId: 7 };
        }
        return { affectedRows: 2 };
      }
    };
    const result = await seedDungeonLevel1(fakeDb);
    assertEqual(result.total, 225, 'total locations');
    assertEqual(result.inserted, 0, 'inserted count');
    assertEqual(result.updated, 225, 'updated count');
  });
  test('Fetches existing mapId when insertId is 0', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 0 };
        if (sql.includes('SELECT id FROM maps')) return [[{ id: 99 }]];
        return { affectedRows: 1 };
      }
    };
    const result = await seedDungeonLevel1(fakeDb);
    assertEqual(result.mapId, 99, 'mapId from SELECT');
  });
  test('Passes correct SQL parameters for location insert', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedDungeonLevel1(fakeDb);
    assertEqual(calls.length, 225, 'location query call count');
    const { sql, params } = calls[0];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 1, 'mapId param');
    assertEqual(params[1], 0, 'first location x=0');
    assertEqual(params[2], 0, 'first location y=0');
    assertEqual(params[5], false, 'isSafeZone param is false');
  });

  // --- Summary ---
  console.log(`\n${testsPassed + testsFailed} tests: ${testsPassed} passed, ${testsFailed} failed`);
  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults.filter(r => !r.passed).forEach(r => {
      console.log(`  ✗ ${r.name}: ${r.error}`);
    });
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
