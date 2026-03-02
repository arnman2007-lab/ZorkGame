/**
 * Teleport Hub Seed Tests
 * Validates the teleport hub map definition and helper functions without a DB connection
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
  seedTeleportHub
} = require('../database/seeds/teleportHub');

async function runTests() {
  console.log('\nTeleport Hub Seed Tests');
  console.log('=======================');

  // --- MAP_CONFIG ---
  console.log('\nMAP_CONFIG');
  test('MAP_CONFIG has name "Teleport Hub"', () => {
    assertEqual(MAP_CONFIG.name, 'Teleport Hub', 'map name');
  });
  test('MAP_CONFIG width is 20', () => {
    assertEqual(MAP_CONFIG.width, 20, 'map width');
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
  test('ROOM_ZONES has 7 zones', () => {
    assertEqual(ROOM_ZONES.length, 7, 'zone count');
  });
  test('All zones have required fields', () => {
    for (const zone of ROOM_ZONES) {
      if (!zone.name) throw new Error('Zone missing name');
      if (typeof zone.x1 !== 'number') throw new Error(`Zone "${zone.name}" missing x1`);
      if (typeof zone.y1 !== 'number') throw new Error(`Zone "${zone.name}" missing y1`);
      if (typeof zone.x2 !== 'number') throw new Error(`Zone "${zone.name}" missing x2`);
      if (typeof zone.y2 !== 'number') throw new Error(`Zone "${zone.name}" missing y2`);
      if (typeof zone.isSafeZone !== 'boolean') throw new Error(`Zone "${zone.name}" missing isSafeZone`);
    }
  });
  test('All zone coordinates are within 20x15 bounds', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.x1 < 0 || zone.x2 > 19 || zone.y1 < 0 || zone.y2 > 14) {
        throw new Error(`Zone "${zone.name}" has coordinates outside 0-19/0-14 bounds`);
      }
    }
  });
  test('All zones are safe zones (hub is combat-free)', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.isSafeZone !== true) {
        throw new Error(`Zone "${zone.name}" should be a safe zone`);
      }
    }
  });
  test('Arrival Gate zone exists at y=0', () => {
    const gate = ROOM_ZONES.find(z => z.name === 'Arrival Gate');
    if (!gate) throw new Error('Arrival Gate zone not found');
    assertEqual(gate.y1, 0, 'Arrival Gate y1');
    assertEqual(gate.y2, 0, 'Arrival Gate y2');
  });
  test('Central Nexus zone exists', () => {
    const nexus = ROOM_ZONES.find(z => z.name === 'Central Nexus');
    if (!nexus) throw new Error('Central Nexus zone not found');
  });
  test('West Portal Wing zone exists', () => {
    const wing = ROOM_ZONES.find(z => z.name === 'West Portal Wing');
    if (!wing) throw new Error('West Portal Wing zone not found');
  });
  test('East Portal Wing zone exists', () => {
    const wing = ROOM_ZONES.find(z => z.name === 'East Portal Wing');
    if (!wing) throw new Error('East Portal Wing zone not found');
  });
  test('Exit Gate zone exists at y=14', () => {
    const exit = ROOM_ZONES.find(z => z.name === 'Exit Gate');
    if (!exit) throw new Error('Exit Gate zone not found');
    assertEqual(exit.y1, 14, 'Exit Gate y1');
    assertEqual(exit.y2, 14, 'Exit Gate y2');
  });

  // --- SPECIAL_LOCATIONS ---
  console.log('\nSPECIAL_LOCATIONS');
  test('SPECIAL_LOCATIONS has at least 20 entries', () => {
    assertTrue(SPECIAL_LOCATIONS.length >= 20, `expected >= 20 special locations, got ${SPECIAL_LOCATIONS.length}`);
  });
  test('All special locations have required fields', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (typeof loc.x !== 'number') throw new Error('Special location missing x');
      if (typeof loc.y !== 'number') throw new Error(`Special location at (${loc.x},?) missing y`);
      if (!loc.title) throw new Error(`Special location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Special location "${loc.title}" missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Special location "${loc.title}" missing isSafeZone`);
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
  test('All special locations are within 20x15 bounds', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.x < 0 || loc.x > 19 || loc.y < 0 || loc.y > 14) {
        throw new Error(`Special location "${loc.title}" at (${loc.x},${loc.y}) is outside bounds`);
      }
    }
  });
  test('All special locations have isSafeZone=true (hub is combat-free)', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.isSafeZone !== true) {
        throw new Error(`Special location "${loc.title}" should have isSafeZone=true`);
      }
    }
  });
  test('World Gate special location exists at (9, 0)', () => {
    const gate = SPECIAL_LOCATIONS.find(loc => loc.x === 9 && loc.y === 0);
    if (!gate) throw new Error('No special location at (9, 0)');
    assertEqual(gate.title, 'World Gate', 'world gate title');
  });
  test('Nexus Stone special location exists', () => {
    const nexus = SPECIAL_LOCATIONS.find(loc => loc.title === 'Nexus Stone');
    if (!nexus) throw new Error('Nexus Stone special location not found');
  });
  test('World Exit special location exists', () => {
    const exit = SPECIAL_LOCATIONS.find(loc => loc.title === 'World Exit');
    if (!exit) throw new Error('World Exit special location not found');
    assertEqual(exit.y, 14, 'World Exit should be at y=14');
  });
  test('At least one portal special location exists', () => {
    const portals = SPECIAL_LOCATIONS.filter(loc => loc.title.includes('Portal'));
    assertTrue(portals.length > 0, 'At least one portal special location expected');
  });

  // --- ROOM_DESCRIPTIONS ---
  console.log('\nROOM_DESCRIPTIONS');
  test('ROOM_DESCRIPTIONS has entries for all 7 room zone names', () => {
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
  test('Returns "Arrival Gate" for (9, 0)', () => {
    assertEqual(getRoomAt(9, 0), 'Arrival Gate', 'room at (9,0)');
  });
  test('Returns "Welcome Hall" for (9, 2)', () => {
    assertEqual(getRoomAt(9, 2), 'Welcome Hall', 'room at (9,2)');
  });
  test('Returns "West Portal Wing" for (2, 7)', () => {
    assertEqual(getRoomAt(2, 7), 'West Portal Wing', 'room at (2,7)');
  });
  test('Returns "East Portal Wing" for (17, 7)', () => {
    assertEqual(getRoomAt(17, 7), 'East Portal Wing', 'room at (17,7)');
  });
  test('Returns "Central Nexus" for (9, 7)', () => {
    assertEqual(getRoomAt(9, 7), 'Central Nexus', 'room at (9,7)');
  });
  test('Returns "South Hall" for (9, 11)', () => {
    assertEqual(getRoomAt(9, 11), 'South Hall', 'room at (9,11)');
  });
  test('Returns "Exit Gate" for (9, 14)', () => {
    assertEqual(getRoomAt(9, 14), 'Exit Gate', 'room at (9,14)');
  });
  test('Returns null for arcane void coordinate (0, 0)', () => {
    assertNull(getRoomAt(0, 0), 'room at (0,0) should be null (arcane void)');
  });
  test('Returns null for arcane void coordinate (19, 14)', () => {
    assertNull(getRoomAt(19, 14), 'room at (19,14) should be null (arcane void)');
  });
  test('Returns null for arcane void coordinate (0, 14)', () => {
    assertNull(getRoomAt(0, 14), 'room at (0,14) should be null (arcane void)');
  });

  // --- isSafeAt ---
  console.log('\nisSafeAt');
  test('isSafeAt returns true for arrival gate (9, 0)', () => {
    assertTrue(isSafeAt(9, 0), 'arrival gate should be safe');
  });
  test('isSafeAt returns true for welcome hall (9, 2)', () => {
    assertTrue(isSafeAt(9, 2), 'welcome hall should be safe');
  });
  test('isSafeAt returns true for central nexus (9, 7)', () => {
    assertTrue(isSafeAt(9, 7), 'central nexus should be safe');
  });
  test('isSafeAt returns true for west portal wing (2, 7)', () => {
    assertTrue(isSafeAt(2, 7), 'west portal wing should be safe');
  });
  test('isSafeAt returns true for east portal wing (17, 7)', () => {
    assertTrue(isSafeAt(17, 7), 'east portal wing should be safe');
  });
  test('isSafeAt returns true for south hall (9, 11)', () => {
    assertTrue(isSafeAt(9, 11), 'south hall should be safe');
  });
  test('isSafeAt returns true for exit gate (9, 14)', () => {
    assertTrue(isSafeAt(9, 14), 'exit gate should be safe');
  });
  test('isSafeAt returns false for arcane void (0, 0)', () => {
    assertFalse(isSafeAt(0, 0), 'arcane void should not be safe');
  });
  test('isSafeAt returns false for arcane void corner (19, 0)', () => {
    assertFalse(isSafeAt(19, 0), 'arcane void corner should not be safe');
  });
  test('isSafeAt returns true for all Central Nexus coordinates', () => {
    for (let x = 5; x <= 14; x++) {
      for (let y = 5; y <= 9; y++) {
        if (!isSafeAt(x, y)) {
          throw new Error(`Central Nexus coordinate (${x},${y}) should be safe`);
        }
      }
    }
  });

  // --- getSpecialLocationAt ---
  console.log('\ngetSpecialLocationAt');
  test('Returns special location at (9, 0)', () => {
    const loc = getSpecialLocationAt(9, 0);
    if (!loc) throw new Error('Expected special location at (9, 0)');
    assertEqual(loc.title, 'World Gate', 'world gate title');
  });
  test('Returns special location at (9, 7) for Nexus Stone', () => {
    const loc = getSpecialLocationAt(9, 7);
    if (!loc) throw new Error('Expected special location at (9, 7)');
    assertEqual(loc.title, 'Nexus Stone', 'nexus stone title');
  });
  test('Returns null for coordinate with no special location', () => {
    assertNull(getSpecialLocationAt(6, 6), 'no special location at (6,6)');
  });
  test('Returns null for arcane void coordinate', () => {
    assertNull(getSpecialLocationAt(0, 0), 'no special location at (0,0)');
  });

  // --- getLocationDataAt ---
  console.log('\ngetLocationDataAt');
  test('Returns special location data at (9, 0)', () => {
    const data = getLocationDataAt(9, 0);
    assertEqual(data.title, 'World Gate', 'title');
    assertTrue(data.isSafeZone, 'world gate isSafeZone should be true');
  });
  test('Returns nexus stone data at (9, 7)', () => {
    const data = getLocationDataAt(9, 7);
    assertEqual(data.title, 'Nexus Stone', 'nexus stone title');
    assertTrue(data.isSafeZone, 'nexus stone isSafeZone should be true');
  });
  test('Returns welcome hall data with isSafeZone=true at (7, 2)', () => {
    const data = getLocationDataAt(7, 2);
    assertTrue(data.title.length > 0, 'title should be non-empty');
    assertTrue(data.description.length > 0, 'description should be non-empty');
    assertTrue(data.isSafeZone, 'welcome hall isSafeZone should be true');
  });
  test('Returns arcane void data for impassable coordinate (0, 0)', () => {
    const data = getLocationDataAt(0, 0);
    assertEqual(data.title, 'Arcane Void', 'title for arcane void');
    assertFalse(data.isSafeZone, 'arcane void isSafeZone should be false');
  });
  test('Returns non-empty title for all 20x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.title || data.title.length === 0) {
          throw new Error(`Empty title at (${x},${y})`);
        }
      }
    }
  });
  test('Returns non-empty description for all 20x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.description || data.description.length === 0) {
          throw new Error(`Empty description at (${x},${y})`);
        }
      }
    }
  });
  test('All defined room coordinates have isSafeZone=true', () => {
    for (const zone of ROOM_ZONES) {
      for (let x = zone.x1; x <= zone.x2; x++) {
        for (let y = zone.y1; y <= zone.y2; y++) {
          const data = getLocationDataAt(x, y);
          if (data.isSafeZone !== true) {
            throw new Error(`Room coordinate (${x},${y}) in zone "${zone.name}" should have isSafeZone=true`);
          }
        }
      }
    }
  });
  test('Arcane void coordinates have isSafeZone=false', () => {
    const voidCoords = [
      [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0],
      [12, 0], [13, 0], [14, 0], [15, 0], [16, 0], [17, 0], [18, 0], [19, 0],
      [0, 1], [1, 1], [19, 1]
    ];
    for (const [x, y] of voidCoords) {
      const data = getLocationDataAt(x, y);
      if (data.isSafeZone !== false) {
        throw new Error(`Arcane void coordinate (${x},${y}) should have isSafeZone=false`);
      }
    }
  });

  // --- generateAllLocations ---
  console.log('\ngenerateAllLocations');
  test('generateAllLocations returns 300 entries (20x15)', () => {
    const locations = generateAllLocations();
    assertEqual(locations.length, 300, 'location count');
  });
  test('All generated locations have x, y, title, description, isSafeZone', () => {
    const locations = generateAllLocations();
    for (const loc of locations) {
      if (typeof loc.x !== 'number') throw new Error('Location missing x');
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
  test('Generated locations cover all x=0-19, y=0-14 coordinates', () => {
    const locations = generateAllLocations();
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const found = locations.find(loc => loc.x === x && loc.y === y);
        if (!found) throw new Error(`No location generated at (${x},${y})`);
      }
    }
  });
  test('Central Nexus generated locations have isSafeZone=true', () => {
    const locations = generateAllLocations();
    for (let x = 5; x <= 14; x++) {
      for (let y = 5; y <= 9; y++) {
        const loc = locations.find(l => l.x === x && l.y === y);
        if (!loc) throw new Error(`No location at (${x},${y})`);
        if (loc.isSafeZone !== true) {
          throw new Error(`Central Nexus location at (${x},${y}) should have isSafeZone=true`);
        }
      }
    }
  });
  test('World Gate location in generated list has correct title', () => {
    const locations = generateAllLocations();
    const gate = locations.find(l => l.x === 9 && l.y === 0);
    if (!gate) throw new Error('No location at (9, 0)');
    assertEqual(gate.title, 'World Gate', 'world gate title in generated list');
  });

  // --- seedTeleportHub ---
  console.log('\nseedTeleportHub');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedTeleportHub(null);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedTeleportHub({});
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          return { insertId: 5 };
        }
        return { affectedRows: 1 };
      }
    };
    const result = await seedTeleportHub(fakeDb);
    assertEqual(result.total, 300, 'total locations');
    assertEqual(result.inserted, 300, 'inserted count');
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
    const result = await seedTeleportHub(fakeDb);
    assertEqual(result.total, 300, 'total locations');
    assertEqual(result.inserted, 0, 'inserted count');
    assertEqual(result.updated, 300, 'updated count');
  });
  test('Fetches existing mapId when insertId is 0', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 0 };
        if (sql.includes('SELECT id FROM maps')) return [[{ id: 42 }]];
        return { affectedRows: 1 };
      }
    };
    const result = await seedTeleportHub(fakeDb);
    assertEqual(result.mapId, 42, 'mapId from SELECT');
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
    await seedTeleportHub(fakeDb);
    assertEqual(calls.length, 300, 'location query call count');
    const { sql, params } = calls[0];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 1, 'mapId param');
    assertEqual(params[1], 0, 'first location x=0');
    assertEqual(params[2], 0, 'first location y=0');
    assertEqual(params[5], false, 'isSafeZone param is false for arcane void');
  });
  test('World Gate location is seeded with isSafeZone=true', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedTeleportHub(fakeDb);
    // World Gate is at (9, 0) — index (y*20 + x) = 9
    const gateCall = calls.find(c => c.params[1] === 9 && c.params[2] === 0);
    if (!gateCall) throw new Error('No location call found for world gate (9,0)');
    assertEqual(gateCall.params[5], true, 'World Gate isSafeZone param should be true');
  });
  test('Nexus Stone location is seeded with isSafeZone=true', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedTeleportHub(fakeDb);
    const nexusCall = calls.find(c => c.params[1] === 9 && c.params[2] === 7);
    if (!nexusCall) throw new Error('No location call found for nexus stone (9,7)');
    assertEqual(nexusCall.params[5], true, 'Nexus Stone isSafeZone param should be true');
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
