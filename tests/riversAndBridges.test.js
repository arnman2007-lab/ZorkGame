/**
 * Rivers and Bridges Seed Tests
 * Validates river/bridge location definitions and helper functions without a DB connection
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
} = require('../database/seeds/riversAndBridges');

async function runTests() {
  console.log('\nRivers and Bridges Seed Tests');
  console.log('=============================');

  // --- WESTERN_RIVER_BOUNDS ---
  console.log('\nWESTERN_RIVER_BOUNDS');
  test('WESTERN_RIVER_BOUNDS has correct x1', () => assertEqual(WESTERN_RIVER_BOUNDS.x1, 150, 'x1'));
  test('WESTERN_RIVER_BOUNDS has correct y1', () => assertEqual(WESTERN_RIVER_BOUNDS.y1, 498, 'y1'));
  test('WESTERN_RIVER_BOUNDS has correct x2', () => assertEqual(WESTERN_RIVER_BOUNDS.x2, 470, 'x2'));
  test('WESTERN_RIVER_BOUNDS has correct y2', () => assertEqual(WESTERN_RIVER_BOUNDS.y2, 503, 'y2'));

  // --- EASTERN_RIVER_BOUNDS ---
  console.log('\nEASTERN_RIVER_BOUNDS');
  test('EASTERN_RIVER_BOUNDS has correct x1', () => assertEqual(EASTERN_RIVER_BOUNDS.x1, 530, 'x1'));
  test('EASTERN_RIVER_BOUNDS has correct y1', () => assertEqual(EASTERN_RIVER_BOUNDS.y1, 498, 'y1'));
  test('EASTERN_RIVER_BOUNDS has correct x2', () => assertEqual(EASTERN_RIVER_BOUNDS.x2, 750, 'x2'));
  test('EASTERN_RIVER_BOUNDS has correct y2', () => assertEqual(EASTERN_RIVER_BOUNDS.y2, 503, 'y2'));

  // --- RIVER_ENCOUNTERS ---
  console.log('\nRIVER_ENCOUNTERS');
  test('RIVER_ENCOUNTERS has 10 entries', () => {
    assertEqual(Object.keys(RIVER_ENCOUNTERS).length, 10, 'encounter count');
  });
  test('RIVER_SERPENT has level 7', () => {
    assertEqual(RIVER_ENCOUNTERS.RIVER_SERPENT.level, 7, 'serpent level');
  });
  test('GIANT_FROG has easy difficulty', () => {
    assertEqual(RIVER_ENCOUNTERS.GIANT_FROG.difficulty, 'easy', 'frog difficulty');
  });
  test('WATER_ELEMENTAL has hard difficulty', () => {
    assertEqual(RIVER_ENCOUNTERS.WATER_ELEMENTAL.difficulty, 'hard', 'elemental difficulty');
  });
  test('RIVER_TROLL has hard difficulty', () => {
    assertEqual(RIVER_ENCOUNTERS.RIVER_TROLL.difficulty, 'hard', 'troll difficulty');
  });
  test('FRESHWATER_CRAB has level 1', () => {
    assertEqual(RIVER_ENCOUNTERS.FRESHWATER_CRAB.level, 1, 'crab level');
  });
  test('All encounters have name, level, difficulty', () => {
    for (const [key, enc] of Object.entries(RIVER_ENCOUNTERS)) {
      if (!enc.name || typeof enc.level !== 'number' || !enc.difficulty) {
        throw new Error(`Encounter ${key} missing required fields`);
      }
    }
  });

  // --- RIVER_LOCATIONS structure ---
  console.log('\nRIVER_LOCATIONS structure');
  test('RIVER_LOCATIONS has 15 entries', () => {
    assertEqual(RIVER_LOCATIONS.length, 15, 'location count');
  });
  test('All locations have required fields', () => {
    for (const loc of RIVER_LOCATIONS) {
      if (typeof loc.x !== 'number') throw new Error(`Location "${loc.title}" missing x`);
      if (typeof loc.y !== 'number') throw new Error(`Location "${loc.title}" missing y`);
      if (!loc.title) throw new Error(`Location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Location "${loc.title}" missing description`);
      if (loc.isSafeZone !== false) throw new Error(`Location "${loc.title}" must have isSafeZone=false`);
      if (!loc.locationType) throw new Error(`Location "${loc.title}" missing locationType`);
      if (!Array.isArray(loc.encounterTable)) throw new Error(`Location "${loc.title}" missing encounterTable`);
    }
  });
  test('All locations have non-empty encounter tables', () => {
    for (const loc of RIVER_LOCATIONS) {
      if (loc.encounterTable.length === 0) {
        throw new Error(`Location "${loc.title}" has empty encounterTable`);
      }
    }
  });
  test('All locations are within river bounds', () => {
    for (const loc of RIVER_LOCATIONS) {
      if (!isInRiverBounds(loc.x, loc.y)) {
        throw new Error(`Location "${loc.title}" at (${loc.x},${loc.y}) is outside river bounds`);
      }
    }
  });
  test('No duplicate coordinates', () => {
    const seen = new Set();
    for (const loc of RIVER_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in RIVER_LOCATIONS`);
      }
      seen.add(key);
    }
  });
  test('All isSafeZone values are false', () => {
    for (const loc of RIVER_LOCATIONS) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Location "${loc.title}" has isSafeZone=${loc.isSafeZone}, expected false`);
      }
    }
  });
  test('At least 3 bridge locations exist', () => {
    const bridges = RIVER_LOCATIONS.filter(loc => loc.locationType === 'bridge');
    if (bridges.length < 3) {
      throw new Error(`Expected at least 3 bridges, got ${bridges.length}`);
    }
  });
  test('Western river has at least 7 locations', () => {
    const western = RIVER_LOCATIONS.filter(loc =>
      loc.x >= WESTERN_RIVER_BOUNDS.x1 && loc.x <= WESTERN_RIVER_BOUNDS.x2
    );
    if (western.length < 7) {
      throw new Error(`Expected at least 7 western river locations, got ${western.length}`);
    }
  });
  test('Eastern river has at least 7 locations', () => {
    const eastern = RIVER_LOCATIONS.filter(loc =>
      loc.x >= EASTERN_RIVER_BOUNDS.x1 && loc.x <= EASTERN_RIVER_BOUNDS.x2
    );
    if (eastern.length < 7) {
      throw new Error(`Expected at least 7 eastern river locations, got ${eastern.length}`);
    }
  });

  // --- BRIDGE_CONNECTIONS ---
  console.log('\nBRIDGE_CONNECTIONS');
  test('BRIDGE_CONNECTIONS has 4 entries', () => {
    assertEqual(BRIDGE_CONNECTIONS.length, 4, 'bridge connection count');
  });
  test('All bridge connections have required fields', () => {
    for (const conn of BRIDGE_CONNECTIONS) {
      if (!conn.name) throw new Error(`Bridge connection missing name`);
      if (!conn.bridgeCoord || typeof conn.bridgeCoord.x !== 'number') {
        throw new Error(`Bridge "${conn.name}" missing bridgeCoord.x`);
      }
      if (!conn.bridgeCoord || typeof conn.bridgeCoord.y !== 'number') {
        throw new Error(`Bridge "${conn.name}" missing bridgeCoord.y`);
      }
      if (!conn.southCoord || typeof conn.southCoord.x !== 'number') {
        throw new Error(`Bridge "${conn.name}" missing southCoord.x`);
      }
      if (!conn.northCoord || typeof conn.northCoord.x !== 'number') {
        throw new Error(`Bridge "${conn.name}" missing northCoord.x`);
      }
    }
  });
  test('Bridge south coords are at y=497 (just south of river band)', () => {
    for (const conn of BRIDGE_CONNECTIONS) {
      if (conn.southCoord.y !== 497) {
        throw new Error(`Bridge "${conn.name}" southCoord.y is ${conn.southCoord.y}, expected 497`);
      }
    }
  });
  test('Bridge north coords are at y=504 (just north of river band)', () => {
    for (const conn of BRIDGE_CONNECTIONS) {
      if (conn.northCoord.y !== 504) {
        throw new Error(`Bridge "${conn.name}" northCoord.y is ${conn.northCoord.y}, expected 504`);
      }
    }
  });
  test('Bridge x-coords match southCoord and northCoord x-coords', () => {
    for (const conn of BRIDGE_CONNECTIONS) {
      if (conn.bridgeCoord.x !== conn.southCoord.x) {
        throw new Error(`Bridge "${conn.name}" bridgeCoord.x (${conn.bridgeCoord.x}) != southCoord.x (${conn.southCoord.x})`);
      }
      if (conn.bridgeCoord.x !== conn.northCoord.x) {
        throw new Error(`Bridge "${conn.name}" bridgeCoord.x (${conn.bridgeCoord.x}) != northCoord.x (${conn.northCoord.x})`);
      }
    }
  });
  test("Old Stone Bridge connection exists at x=250", () => {
    const bridge = BRIDGE_CONNECTIONS.find(c => c.name === 'Old Stone Bridge');
    if (!bridge) throw new Error('Old Stone Bridge not found in BRIDGE_CONNECTIONS');
    assertEqual(bridge.bridgeCoord.x, 250, 'bridge x');
  });
  test("Eastern Trade Bridge connection exists", () => {
    const bridge = BRIDGE_CONNECTIONS.find(c => c.name === 'Eastern Trade Bridge');
    if (!bridge) throw new Error('Eastern Trade Bridge not found in BRIDGE_CONNECTIONS');
  });
  test("All bridge coords are within river bounds", () => {
    for (const conn of BRIDGE_CONNECTIONS) {
      if (!isInRiverBounds(conn.bridgeCoord.x, conn.bridgeCoord.y)) {
        throw new Error(`Bridge "${conn.name}" bridgeCoord is outside river bounds`);
      }
    }
  });

  // --- Specific locations ---
  console.log('\nSpecific locations');
  test('River Headwaters exists at (160, 500)', () => {
    const loc = getRiverLocationAt(160, 500);
    if (!loc) throw new Error('No location at (160, 500)');
    assertEqual(loc.title, 'River Headwaters', 'title');
  });
  test("Merchant's Bridge exists at (435, 500)", () => {
    const loc = getRiverLocationAt(435, 500);
    if (!loc) throw new Error('No location at (435, 500)');
    assertEqual(loc.title, "Merchant's Bridge", 'title');
  });
  test('River Narrows exists at (615, 500)', () => {
    const loc = getRiverLocationAt(615, 500);
    if (!loc) throw new Error('No location at (615, 500)');
    assertEqual(loc.title, 'River Narrows', 'title');
  });

  // --- isInRiverBounds ---
  console.log('\nisInRiverBounds');
  test('(150, 498) is in western river bounds', () => assertTrue(isInRiverBounds(150, 498), 'west corner'));
  test('(470, 503) is in western river bounds', () => assertTrue(isInRiverBounds(470, 503), 'west corner'));
  test('(300, 500) is in western river bounds', () => assertTrue(isInRiverBounds(300, 500), 'west center'));
  test('(530, 498) is in eastern river bounds', () => assertTrue(isInRiverBounds(530, 498), 'east corner'));
  test('(750, 503) is in eastern river bounds', () => assertTrue(isInRiverBounds(750, 503), 'east corner'));
  test('(640, 500) is in eastern river bounds', () => assertTrue(isInRiverBounds(640, 500), 'east center'));
  test('(471, 500) is NOT in river bounds (gap between rivers)', () => assertFalse(isInRiverBounds(471, 500), 'between rivers'));
  test('(529, 500) is NOT in river bounds (gap between rivers)', () => assertFalse(isInRiverBounds(529, 500), 'between rivers'));
  test('(149, 500) is NOT in river bounds (west of western river)', () => assertFalse(isInRiverBounds(149, 500), 'west of west river'));
  test('(751, 500) is NOT in river bounds (east of eastern river)', () => assertFalse(isInRiverBounds(751, 500), 'east of east river'));
  test('(300, 497) is NOT in river bounds (south of river)', () => assertFalse(isInRiverBounds(300, 497), 'south of river'));
  test('(300, 504) is NOT in river bounds (north of river)', () => assertFalse(isInRiverBounds(300, 504), 'north of river'));

  // --- getRiverLocationAt ---
  console.log('\ngetRiverLocationAt');
  test('Returns location at valid coord', () => {
    const loc = getRiverLocationAt(250, 500);
    if (!loc) throw new Error('Expected location at (250, 500)');
    assertEqual(loc.title, 'Old Stone Bridge', 'title');
  });
  test('Returns null for coord with no location', () => {
    assertNull(getRiverLocationAt(200, 500), 'no named location at (200, 500)');
  });
  test('Returns null for coord outside bounds', () => {
    assertNull(getRiverLocationAt(100, 300), 'outside bounds');
  });

  // --- getRiverLocationsByType ---
  console.log('\ngetRiverLocationsByType');
  test('Returns bridge locations', () => {
    const bridges = getRiverLocationsByType('bridge');
    if (bridges.length < 3) throw new Error(`Expected at least 3 bridges, got ${bridges.length}`);
  });
  test('Returns ruins locations', () => {
    const ruins = getRiverLocationsByType('ruins');
    if (ruins.length < 2) throw new Error(`Expected at least 2 ruins, got ${ruins.length}`);
  });
  test('Returns empty array for unknown type', () => {
    const result = getRiverLocationsByType('volcano');
    assertEqual(result.length, 0, 'unknown type should return empty array');
  });
  test('All returned locations match the requested type', () => {
    const fords = getRiverLocationsByType('ford');
    for (const loc of fords) {
      if (loc.locationType !== 'ford') {
        throw new Error(`getRiverLocationsByType('ford') returned a "${loc.locationType}"`);
      }
    }
  });

  // --- getRiverLocationsByEncounter ---
  console.log('\ngetRiverLocationsByEncounter');
  test('Returns locations with River Troll', () => {
    const result = getRiverLocationsByEncounter('River Troll');
    if (result.length < 1) throw new Error('Expected at least 1 location with River Troll');
  });
  test('Returns locations with River Serpent', () => {
    const result = getRiverLocationsByEncounter('River Serpent');
    if (result.length < 1) throw new Error('Expected at least 1 location with River Serpent');
  });
  test('Returns empty array for unknown enemy', () => {
    const result = getRiverLocationsByEncounter('Dragon Queen');
    assertEqual(result.length, 0, 'unknown enemy should return empty array');
  });
  test('All returned locations include the requested enemy', () => {
    const result = getRiverLocationsByEncounter('Drowned Spirit');
    for (const loc of result) {
      if (!loc.encounterTable.includes('Drowned Spirit')) {
        throw new Error(`getRiverLocationsByEncounter returned location without Drowned Spirit`);
      }
    }
  });

  // --- getBridgeConnections ---
  console.log('\ngetBridgeConnections');
  test('getBridgeConnections returns array', () => {
    const result = getBridgeConnections();
    assertTrue(Array.isArray(result), 'result should be array');
  });
  test('getBridgeConnections returns same data as BRIDGE_CONNECTIONS', () => {
    const result = getBridgeConnections();
    assertEqual(result.length, BRIDGE_CONNECTIONS.length, 'same length');
    assertEqual(result[0].name, BRIDGE_CONNECTIONS[0].name, 'same first entry');
  });

  // --- seedRiversAndBridges ---
  console.log('\nseedRiversAndBridges');
  test('Rejects invalid db argument', async () => {
    try {
      await seedRiversAndBridges(null, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedRiversAndBridges({}, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects invalid mapId (zero)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedRiversAndBridges(fakeDb, 0);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Rejects invalid mapId (string)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedRiversAndBridges(fakeDb, '1');
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    const result = await seedRiversAndBridges(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 15, 'inserted');
    assertEqual(result.updated, 0, 'updated');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 2 }) };
    const result = await seedRiversAndBridges(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 0, 'inserted');
    assertEqual(result.updated, 15, 'updated');
  });
  test('Returns bridgeConnections count in result', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    const result = await seedRiversAndBridges(fakeDb, 1);
    assertEqual(result.bridgeConnections, 4, 'bridgeConnections count');
  });
  test('Passes correct SQL parameters', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedRiversAndBridges(fakeDb, 42);
    assertEqual(calls.length, 15, 'query call count');
    const [sql, params] = [calls[0].sql, calls[0].params];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 42, 'mapId param');
    assertEqual(params[1], RIVER_LOCATIONS[0].x, 'x coord param');
    assertEqual(params[2], RIVER_LOCATIONS[0].y, 'y coord param');
    assertEqual(params[3], RIVER_LOCATIONS[0].title, 'title param');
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
