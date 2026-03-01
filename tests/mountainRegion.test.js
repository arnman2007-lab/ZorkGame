/**
 * Mountain Region Seed Tests
 * Validates the mountain location definitions and helper functions without a DB connection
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
  MOUNTAIN_BOUNDS,
  MOUNTAIN_ENCOUNTERS,
  MOUNTAIN_LOCATIONS,
  isInMountainBounds,
  getMountainLocationAt,
  getMountainLocationsByType,
  getMountainLocationsByEncounter,
  seedMountainRegion
} = require('../database/seeds/mountainRegion');

async function runTests() {
  console.log('\nMountain Region Seed Tests');
  console.log('==========================');

  // --- MOUNTAIN_BOUNDS ---
  console.log('\nMOUNTAIN_BOUNDS');
  test('MOUNTAIN_BOUNDS has correct x1', () => assertEqual(MOUNTAIN_BOUNDS.x1, 0, 'x1'));
  test('MOUNTAIN_BOUNDS has correct y1', () => assertEqual(MOUNTAIN_BOUNDS.y1, 700, 'y1'));
  test('MOUNTAIN_BOUNDS has correct x2', () => assertEqual(MOUNTAIN_BOUNDS.x2, 999, 'x2'));
  test('MOUNTAIN_BOUNDS has correct y2', () => assertEqual(MOUNTAIN_BOUNDS.y2, 999, 'y2'));

  // --- MOUNTAIN_ENCOUNTERS ---
  console.log('\nMOUNTAIN_ENCOUNTERS');
  test('MOUNTAIN_ENCOUNTERS has 10 entries', () => {
    assertEqual(Object.keys(MOUNTAIN_ENCOUNTERS).length, 10, 'encounter count');
  });
  test('MOUNTAIN_TROLL has correct level', () => {
    assertEqual(MOUNTAIN_ENCOUNTERS.MOUNTAIN_TROLL.level, 8, 'troll level');
  });
  test('STONE_GIANT has correct level', () => {
    assertEqual(MOUNTAIN_ENCOUNTERS.STONE_GIANT.level, 12, 'giant level');
  });
  test('MOUNTAIN_GOAT has easy difficulty', () => {
    assertEqual(MOUNTAIN_ENCOUNTERS.MOUNTAIN_GOAT.difficulty, 'easy', 'goat difficulty');
  });
  test('ICE_WRAITH has hard difficulty', () => {
    assertEqual(MOUNTAIN_ENCOUNTERS.ICE_WRAITH.difficulty, 'hard', 'wraith difficulty');
  });
  test('All encounters have name, level, difficulty', () => {
    for (const [key, enc] of Object.entries(MOUNTAIN_ENCOUNTERS)) {
      if (!enc.name || typeof enc.level !== 'number' || !enc.difficulty) {
        throw new Error(`Encounter ${key} missing required fields`);
      }
    }
  });

  // --- MOUNTAIN_LOCATIONS structure ---
  console.log('\nMOUNTAIN_LOCATIONS structure');
  test('MOUNTAIN_LOCATIONS has 15 entries', () => {
    assertEqual(MOUNTAIN_LOCATIONS.length, 15, 'location count');
  });
  test('All locations have required fields', () => {
    for (const loc of MOUNTAIN_LOCATIONS) {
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
    for (const loc of MOUNTAIN_LOCATIONS) {
      if (loc.encounterTable.length === 0) {
        throw new Error(`Location "${loc.title}" has empty encounterTable`);
      }
    }
  });
  test('All locations are within mountain bounds', () => {
    for (const loc of MOUNTAIN_LOCATIONS) {
      if (!isInMountainBounds(loc.x, loc.y)) {
        throw new Error(`Location "${loc.title}" at (${loc.x},${loc.y}) is outside mountain bounds`);
      }
    }
  });
  test('No duplicate coordinates', () => {
    const seen = new Set();
    for (const loc of MOUNTAIN_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in MOUNTAIN_LOCATIONS`);
      }
      seen.add(key);
    }
  });
  test('All isSafeZone values are false', () => {
    for (const loc of MOUNTAIN_LOCATIONS) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Location "${loc.title}" has isSafeZone=${loc.isSafeZone}, expected false`);
      }
    }
  });

  // --- Specific locations ---
  console.log('\nSpecific locations');
  test('Mountain Foothills exists at (200, 710)', () => {
    const loc = getMountainLocationAt(200, 710);
    if (!loc) throw new Error('No location at (200, 710)');
    assertEqual(loc.title, 'Mountain Foothills', 'title');
  });
  test('The Frozen Peak exists at (800, 970)', () => {
    const loc = getMountainLocationAt(800, 970);
    if (!loc) throw new Error('No location at (800, 970)');
    assertEqual(loc.title, 'The Frozen Peak', 'title');
  });
  test('Troll Bridge exists at (300, 790)', () => {
    const loc = getMountainLocationAt(300, 790);
    if (!loc) throw new Error('No location at (300, 790)');
    assertEqual(loc.title, 'Troll Bridge', 'title');
  });

  // --- isInMountainBounds ---
  console.log('\nisInMountainBounds');
  test('(0, 700) is in mountain bounds', () => assertTrue(isInMountainBounds(0, 700), 'corner'));
  test('(999, 999) is in mountain bounds', () => assertTrue(isInMountainBounds(999, 999), 'corner'));
  test('(500, 850) is in mountain bounds', () => assertTrue(isInMountainBounds(500, 850), 'center'));
  test('(500, 699) is NOT in mountain bounds', () => assertFalse(isInMountainBounds(500, 699), 'below y1'));
  test('(500, 1000) is NOT in mountain bounds', () => assertFalse(isInMountainBounds(500, 1000), 'above y2'));
  test('(-1, 800) is NOT in mountain bounds', () => assertFalse(isInMountainBounds(-1, 800), 'below x1'));
  test('(1000, 800) is NOT in mountain bounds', () => assertFalse(isInMountainBounds(1000, 800), 'above x2'));

  // --- getMountainLocationAt ---
  console.log('\ngetMountainLocationAt');
  test('Returns location at valid coord', () => {
    const loc = getMountainLocationAt(500, 715);
    if (!loc) throw new Error('Expected location at (500, 715)');
    assertEqual(loc.title, 'Bandit Lookout', 'title');
  });
  test('Returns null for coord with no location', () => {
    assertNull(getMountainLocationAt(1, 701), 'no location at (1,701)');
  });
  test('Returns null for coord outside bounds', () => {
    assertNull(getMountainLocationAt(500, 500), 'outside bounds');
  });

  // --- getMountainLocationsByType ---
  console.log('\ngetMountainLocationsByType');
  test('Returns pass locations', () => {
    const passes = getMountainLocationsByType('pass');
    if (passes.length < 2) throw new Error(`Expected at least 2 passes, got ${passes.length}`);
  });
  test('Returns ruins locations', () => {
    const ruins = getMountainLocationsByType('ruins');
    if (ruins.length < 2) throw new Error(`Expected at least 2 ruins, got ${ruins.length}`);
  });
  test('Returns empty array for unknown type', () => {
    const result = getMountainLocationsByType('swamp');
    assertEqual(result.length, 0, 'unknown type should return empty array');
  });
  test('All returned locations match the requested type', () => {
    const caves = getMountainLocationsByType('cave');
    for (const loc of caves) {
      if (loc.locationType !== 'cave') {
        throw new Error(`getMountainLocationsByType('cave') returned a "${loc.locationType}"`);
      }
    }
  });

  // --- getMountainLocationsByEncounter ---
  console.log('\ngetMountainLocationsByEncounter');
  test('Returns locations with Mountain Troll', () => {
    const result = getMountainLocationsByEncounter('Mountain Troll');
    if (result.length < 1) throw new Error('Expected at least 1 location with Mountain Troll');
  });
  test('Returns locations with Stone Giant', () => {
    const result = getMountainLocationsByEncounter('Stone Giant');
    if (result.length < 1) throw new Error('Expected at least 1 location with Stone Giant');
  });
  test('Returns empty array for unknown enemy', () => {
    const result = getMountainLocationsByEncounter('Invisible Dragon');
    assertEqual(result.length, 0, 'unknown enemy should return empty array');
  });
  test('All returned locations include the requested enemy', () => {
    const result = getMountainLocationsByEncounter('Ice Wraith');
    for (const loc of result) {
      if (!loc.encounterTable.includes('Ice Wraith')) {
        throw new Error(`getMountainLocationsByEncounter returned location without Ice Wraith`);
      }
    }
  });

  // --- seedMountainRegion ---
  console.log('\nseedMountainRegion');
  test('Rejects invalid db argument', async () => {
    try {
      await seedMountainRegion(null, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedMountainRegion({}, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects invalid mapId (zero)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedMountainRegion(fakeDb, 0);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Rejects invalid mapId (string)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedMountainRegion(fakeDb, '1');
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    const result = await seedMountainRegion(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 15, 'inserted');
    assertEqual(result.updated, 0, 'updated');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 2 }) };
    const result = await seedMountainRegion(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 0, 'inserted');
    assertEqual(result.updated, 15, 'updated');
  });
  test('Passes correct SQL parameters', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedMountainRegion(fakeDb, 42);
    assertEqual(calls.length, 15, 'query call count');
    const [sql, params] = [calls[0].sql, calls[0].params];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 42, 'mapId param');
    assertEqual(params[1], MOUNTAIN_LOCATIONS[0].x, 'x coord param');
    assertEqual(params[2], MOUNTAIN_LOCATIONS[0].y, 'y coord param');
    assertEqual(params[3], MOUNTAIN_LOCATIONS[0].title, 'title param');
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
