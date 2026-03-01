/**
 * Coastal Area Seed Tests
 * Validates the coastal location definitions and helper functions without a DB connection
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
  COASTAL_BOUNDS,
  COASTAL_ENCOUNTERS,
  COASTAL_LOCATIONS,
  isInCoastalBounds,
  getCoastalLocationAt,
  getCoastalLocationsByType,
  getCoastalLocationsByEncounter,
  seedCoastalArea
} = require('../database/seeds/coastalArea');

async function runTests() {
  console.log('\nCoastal Area Seed Tests');
  console.log('=======================');

  // --- COASTAL_BOUNDS ---
  console.log('\nCOASTAL_BOUNDS');
  test('COASTAL_BOUNDS has correct x1', () => assertEqual(COASTAL_BOUNDS.x1, 750, 'x1'));
  test('COASTAL_BOUNDS has correct y1', () => assertEqual(COASTAL_BOUNDS.y1, 0, 'y1'));
  test('COASTAL_BOUNDS has correct x2', () => assertEqual(COASTAL_BOUNDS.x2, 999, 'x2'));
  test('COASTAL_BOUNDS has correct y2', () => assertEqual(COASTAL_BOUNDS.y2, 699, 'y2'));

  // --- COASTAL_ENCOUNTERS ---
  console.log('\nCOASTAL_ENCOUNTERS');
  test('COASTAL_ENCOUNTERS has 10 entries', () => {
    assertEqual(Object.keys(COASTAL_ENCOUNTERS).length, 10, 'encounter count');
  });
  test('SEA_SERPENT has correct level', () => {
    assertEqual(COASTAL_ENCOUNTERS.SEA_SERPENT.level, 10, 'serpent level');
  });
  test('PIRATE_CAPTAIN has correct level', () => {
    assertEqual(COASTAL_ENCOUNTERS.PIRATE_CAPTAIN.level, 8, 'captain level');
  });
  test('SEAGULL_SWARM has easy difficulty', () => {
    assertEqual(COASTAL_ENCOUNTERS.SEAGULL_SWARM.difficulty, 'easy', 'seagull difficulty');
  });
  test('TIDE_ELEMENTAL has hard difficulty', () => {
    assertEqual(COASTAL_ENCOUNTERS.TIDE_ELEMENTAL.difficulty, 'hard', 'elemental difficulty');
  });
  test('All encounters have name, level, difficulty', () => {
    for (const [key, enc] of Object.entries(COASTAL_ENCOUNTERS)) {
      if (!enc.name || typeof enc.level !== 'number' || !enc.difficulty) {
        throw new Error(`Encounter ${key} missing required fields`);
      }
    }
  });

  // --- COASTAL_LOCATIONS structure ---
  console.log('\nCOASTAL_LOCATIONS structure');
  test('COASTAL_LOCATIONS has 15 entries', () => {
    assertEqual(COASTAL_LOCATIONS.length, 15, 'location count');
  });
  test('All locations have required fields', () => {
    for (const loc of COASTAL_LOCATIONS) {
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
    for (const loc of COASTAL_LOCATIONS) {
      if (loc.encounterTable.length === 0) {
        throw new Error(`Location "${loc.title}" has empty encounterTable`);
      }
    }
  });
  test('All locations are within coastal bounds', () => {
    for (const loc of COASTAL_LOCATIONS) {
      if (!isInCoastalBounds(loc.x, loc.y)) {
        throw new Error(`Location "${loc.title}" at (${loc.x},${loc.y}) is outside coastal bounds`);
      }
    }
  });
  test('No duplicate coordinates', () => {
    const seen = new Set();
    for (const loc of COASTAL_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in COASTAL_LOCATIONS`);
      }
      seen.add(key);
    }
  });
  test('All isSafeZone values are false', () => {
    for (const loc of COASTAL_LOCATIONS) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Location "${loc.title}" has isSafeZone=${loc.isSafeZone}, expected false`);
      }
    }
  });

  // --- Specific locations ---
  console.log('\nSpecific locations');
  test('Southern Sandy Beach exists at (800, 50)', () => {
    const loc = getCoastalLocationAt(800, 50);
    if (!loc) throw new Error('No location at (800, 50)');
    assertEqual(loc.title, 'Southern Sandy Beach', 'title');
  });
  test('Pirate Anchorage exists at (880, 370)', () => {
    const loc = getCoastalLocationAt(880, 370);
    if (!loc) throw new Error('No location at (880, 370)');
    assertEqual(loc.title, 'Pirate Anchorage', 'title');
  });
  test('Northern Coastal Cliffs exists at (800, 670)', () => {
    const loc = getCoastalLocationAt(800, 670);
    if (!loc) throw new Error('No location at (800, 670)');
    assertEqual(loc.title, 'Northern Coastal Cliffs', 'title');
  });

  // --- isInCoastalBounds ---
  console.log('\nisInCoastalBounds');
  test('(750, 0) is in coastal bounds', () => assertTrue(isInCoastalBounds(750, 0), 'corner'));
  test('(999, 699) is in coastal bounds', () => assertTrue(isInCoastalBounds(999, 699), 'corner'));
  test('(875, 350) is in coastal bounds', () => assertTrue(isInCoastalBounds(875, 350), 'center'));
  test('(749, 350) is NOT in coastal bounds', () => assertFalse(isInCoastalBounds(749, 350), 'below x1'));
  test('(1000, 350) is NOT in coastal bounds', () => assertFalse(isInCoastalBounds(1000, 350), 'above x2'));
  test('(875, -1) is NOT in coastal bounds', () => assertFalse(isInCoastalBounds(875, -1), 'below y1'));
  test('(875, 700) is NOT in coastal bounds', () => assertFalse(isInCoastalBounds(875, 700), 'above y2'));

  // --- getCoastalLocationAt ---
  console.log('\ngetCoastalLocationAt');
  test('Returns location at valid coord', () => {
    const loc = getCoastalLocationAt(950, 80);
    if (!loc) throw new Error('Expected location at (950, 80)');
    assertEqual(loc.title, "Wrecker's Point", 'title');
  });
  test('Returns null for coord with no location', () => {
    assertNull(getCoastalLocationAt(760, 100), 'no location at (760,100)');
  });
  test('Returns null for coord outside bounds', () => {
    assertNull(getCoastalLocationAt(500, 300), 'outside bounds');
  });

  // --- getCoastalLocationsByType ---
  console.log('\ngetCoastalLocationsByType');
  test('Returns cove locations', () => {
    const coves = getCoastalLocationsByType('cove');
    if (coves.length < 2) throw new Error(`Expected at least 2 coves, got ${coves.length}`);
  });
  test('Returns cliff locations', () => {
    const cliffs = getCoastalLocationsByType('cliff');
    if (cliffs.length < 2) throw new Error(`Expected at least 2 cliffs, got ${cliffs.length}`);
  });
  test('Returns empty array for unknown type', () => {
    const result = getCoastalLocationsByType('volcano');
    assertEqual(result.length, 0, 'unknown type should return empty array');
  });
  test('All returned locations match the requested type', () => {
    const beaches = getCoastalLocationsByType('beach');
    for (const loc of beaches) {
      if (loc.locationType !== 'beach') {
        throw new Error(`getCoastalLocationsByType('beach') returned a "${loc.locationType}"`);
      }
    }
  });

  // --- getCoastalLocationsByEncounter ---
  console.log('\ngetCoastalLocationsByEncounter');
  test('Returns locations with Pirate Raider', () => {
    const result = getCoastalLocationsByEncounter('Pirate Raider');
    if (result.length < 1) throw new Error('Expected at least 1 location with Pirate Raider');
  });
  test('Returns locations with Sea Serpent', () => {
    const result = getCoastalLocationsByEncounter('Sea Serpent');
    if (result.length < 1) throw new Error('Expected at least 1 location with Sea Serpent');
  });
  test('Returns empty array for unknown enemy', () => {
    const result = getCoastalLocationsByEncounter('Invisible Dragon');
    assertEqual(result.length, 0, 'unknown enemy should return empty array');
  });
  test('All returned locations include the requested enemy', () => {
    const result = getCoastalLocationsByEncounter('Ghost Sailor');
    for (const loc of result) {
      if (!loc.encounterTable.includes('Ghost Sailor')) {
        throw new Error(`getCoastalLocationsByEncounter returned location without Ghost Sailor`);
      }
    }
  });

  // --- seedCoastalArea ---
  console.log('\nseedCoastalArea');
  test('Rejects invalid db argument', async () => {
    try {
      await seedCoastalArea(null, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedCoastalArea({}, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects invalid mapId (zero)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedCoastalArea(fakeDb, 0);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Rejects invalid mapId (string)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedCoastalArea(fakeDb, '1');
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    const result = await seedCoastalArea(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 15, 'inserted');
    assertEqual(result.updated, 0, 'updated');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 2 }) };
    const result = await seedCoastalArea(fakeDb, 1);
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
    await seedCoastalArea(fakeDb, 42);
    assertEqual(calls.length, 15, 'query call count');
    const [sql, params] = [calls[0].sql, calls[0].params];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 42, 'mapId param');
    assertEqual(params[1], COASTAL_LOCATIONS[0].x, 'x coord param');
    assertEqual(params[2], COASTAL_LOCATIONS[0].y, 'y coord param');
    assertEqual(params[3], COASTAL_LOCATIONS[0].title, 'title param');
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
