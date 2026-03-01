/**
 * Dungeon Entrances Seed Tests
 * Validates dungeon entrance location definitions and helper functions without a DB connection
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
  DUNGEON_ENCOUNTERS,
  DUNGEON_ENTRANCES,
  isDungeonEntranceLocation,
  getDungeonEntranceAt,
  getDungeonEntrancesByZone,
  getDungeonEntrancesByEncounter,
  seedDungeonEntrances
} = require('../database/seeds/dungeonEntrances');

async function runTests() {
  console.log('\nDungeon Entrances Seed Tests');
  console.log('============================');

  // --- DUNGEON_ENCOUNTERS ---
  console.log('\nDUNGEON_ENCOUNTERS');
  test('DUNGEON_ENCOUNTERS has 15 entries', () => {
    assertEqual(Object.keys(DUNGEON_ENCOUNTERS).length, 15, 'encounter count');
  });
  test('All encounters have name, level, difficulty', () => {
    for (const [key, enc] of Object.entries(DUNGEON_ENCOUNTERS)) {
      if (!enc.name || typeof enc.level !== 'number' || !enc.difficulty) {
        throw new Error(`Encounter ${key} missing required fields`);
      }
    }
  });
  test('GOBLIN_SCOUT has level 2', () => {
    assertEqual(DUNGEON_ENCOUNTERS.GOBLIN_SCOUT.level, 2, 'goblin scout level');
  });
  test('ELDER_LICH has hard difficulty', () => {
    assertEqual(DUNGEON_ENCOUNTERS.ELDER_LICH.difficulty, 'hard', 'elder lich difficulty');
  });
  test('GIANT_RAT has easy difficulty', () => {
    assertEqual(DUNGEON_ENCOUNTERS.GIANT_RAT.difficulty, 'easy', 'giant rat difficulty');
  });
  test('DUNGEON_DRAKE has level 10', () => {
    assertEqual(DUNGEON_ENCOUNTERS.DUNGEON_DRAKE.level, 10, 'dungeon drake level');
  });
  test('All difficulty values are easy, medium, or hard', () => {
    const valid = new Set(['easy', 'medium', 'hard']);
    for (const [key, enc] of Object.entries(DUNGEON_ENCOUNTERS)) {
      if (!valid.has(enc.difficulty)) {
        throw new Error(`Encounter ${key} has invalid difficulty "${enc.difficulty}"`);
      }
    }
  });

  // --- DUNGEON_ENTRANCES structure ---
  console.log('\nDUNGEON_ENTRANCES structure');
  test('DUNGEON_ENTRANCES has 15 entries', () => {
    assertEqual(DUNGEON_ENTRANCES.length, 15, 'entrance count');
  });
  test('All entrances have required fields', () => {
    for (const loc of DUNGEON_ENTRANCES) {
      if (typeof loc.x !== 'number') throw new Error(`Entrance "${loc.title}" missing x`);
      if (typeof loc.y !== 'number') throw new Error(`Entrance "${loc.title}" missing y`);
      if (!loc.title) throw new Error(`Entrance at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Entrance "${loc.title}" missing description`);
      if (loc.isSafeZone !== false) throw new Error(`Entrance "${loc.title}" must have isSafeZone=false`);
      if (!loc.locationType) throw new Error(`Entrance "${loc.title}" missing locationType`);
      if (!loc.zone) throw new Error(`Entrance "${loc.title}" missing zone`);
      if (!loc.dungeonName) throw new Error(`Entrance "${loc.title}" missing dungeonName`);
      if (!Array.isArray(loc.encounterTable)) throw new Error(`Entrance "${loc.title}" missing encounterTable`);
    }
  });
  test('All isSafeZone values are false', () => {
    for (const loc of DUNGEON_ENTRANCES) {
      if (loc.isSafeZone !== false) {
        throw new Error(`Entrance "${loc.title}" has isSafeZone=${loc.isSafeZone}, expected false`);
      }
    }
  });
  test('No duplicate coordinates', () => {
    const seen = new Set();
    for (const loc of DUNGEON_ENTRANCES) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in DUNGEON_ENTRANCES`);
      }
      seen.add(key);
    }
  });
  test('All encounterTables are non-empty', () => {
    for (const loc of DUNGEON_ENTRANCES) {
      if (loc.encounterTable.length === 0) {
        throw new Error(`Entrance "${loc.title}" has empty encounterTable`);
      }
    }
  });
  test('All zone values are valid', () => {
    const valid = new Set(['forest', 'mountain', 'coastal', 'plains']);
    for (const loc of DUNGEON_ENTRANCES) {
      if (!valid.has(loc.zone)) {
        throw new Error(`Entrance "${loc.title}" has invalid zone "${loc.zone}"`);
      }
    }
  });
  test('Has 2 forest zone entrances', () => {
    const forest = DUNGEON_ENTRANCES.filter(loc => loc.zone === 'forest');
    assertEqual(forest.length, 2, 'forest entrance count');
  });
  test('Has 4 mountain zone entrances', () => {
    const mountain = DUNGEON_ENTRANCES.filter(loc => loc.zone === 'mountain');
    assertEqual(mountain.length, 4, 'mountain entrance count');
  });
  test('Has 2 coastal zone entrances', () => {
    const coastal = DUNGEON_ENTRANCES.filter(loc => loc.zone === 'coastal');
    assertEqual(coastal.length, 2, 'coastal entrance count');
  });
  test('Has 7 plains zone entrances', () => {
    const plains = DUNGEON_ENTRANCES.filter(loc => loc.zone === 'plains');
    assertEqual(plains.length, 7, 'plains entrance count');
  });
  test('Forest entrances are within forest coordinates (x < 200, y < 700)', () => {
    const forest = DUNGEON_ENTRANCES.filter(loc => loc.zone === 'forest');
    for (const loc of forest) {
      if (loc.x >= 200 || loc.y >= 700) {
        throw new Error(`Forest entrance "${loc.title}" at (${loc.x},${loc.y}) is outside forest bounds`);
      }
    }
  });

  // --- Specific locations ---
  console.log('\nSpecific locations');
  test('Goblin Warren Entrance exists at (120, 350)', () => {
    const loc = getDungeonEntranceAt(120, 350);
    if (!loc) throw new Error('No entrance at (120, 350)');
    assertEqual(loc.title, 'Goblin Warren Entrance', 'title');
  });
  test("Dragon's Lair Approach exists at (500, 900)", () => {
    const loc = getDungeonEntranceAt(500, 900);
    if (!loc) throw new Error('No entrance at (500, 900)');
    assertEqual(loc.title, "Dragon's Lair Approach", 'title');
  });
  test('Ancient Sewers exists at (490, 580)', () => {
    const loc = getDungeonEntranceAt(490, 580);
    if (!loc) throw new Error('No entrance at (490, 580)');
    assertEqual(loc.title, 'Ancient Sewers', 'title');
  });
  test('Sunken Temple Entrance exists at (800, 300)', () => {
    const loc = getDungeonEntranceAt(800, 300);
    if (!loc) throw new Error('No entrance at (800, 300)');
    assertEqual(loc.title, 'Sunken Temple Entrance', 'title');
  });

  // --- isDungeonEntranceLocation ---
  console.log('\nisDungeonEntranceLocation');
  test('Returns true for known entrance coordinate (120, 350)', () => {
    assertTrue(isDungeonEntranceLocation(120, 350), '(120,350) should be a dungeon entrance');
  });
  test('Returns true for known entrance coordinate (500, 900)', () => {
    assertTrue(isDungeonEntranceLocation(500, 900), '(500,900) should be a dungeon entrance');
  });
  test('Returns false for coordinate with no entrance', () => {
    assertFalse(isDungeonEntranceLocation(100, 100), '(100,100) should not be a dungeon entrance');
  });
  test('Returns false for coordinate outside map', () => {
    assertFalse(isDungeonEntranceLocation(1500, 500), '(1500,500) out of map bounds');
  });

  // --- getDungeonEntranceAt ---
  console.log('\ngetDungeonEntranceAt');
  test('Returns location object at valid coord', () => {
    const loc = getDungeonEntranceAt(120, 350);
    if (!loc) throw new Error('Expected location at (120, 350)');
    assertEqual(loc.title, 'Goblin Warren Entrance', 'title');
  });
  test('Returns null for coord with no entrance', () => {
    assertNull(getDungeonEntranceAt(500, 500), 'no entrance at town center (500,500)');
  });
  test('Returns null for coord with no entrance (arbitrary plains)', () => {
    assertNull(getDungeonEntranceAt(600, 600), 'no entrance at (600,600)');
  });
  test('Returns correct dungeonName at known coordinate', () => {
    const loc = getDungeonEntranceAt(900, 150);
    if (!loc) throw new Error('Expected location at (900, 150)');
    assertEqual(loc.dungeonName, "Pirate's Hideout", 'dungeonName');
  });

  // --- getDungeonEntrancesByZone ---
  console.log('\ngetDungeonEntrancesByZone');
  test('Returns forest entrances (length 2)', () => {
    const result = getDungeonEntrancesByZone('forest');
    assertEqual(result.length, 2, 'forest entrance count');
  });
  test('Returns mountain entrances (length 4)', () => {
    const result = getDungeonEntrancesByZone('mountain');
    assertEqual(result.length, 4, 'mountain entrance count');
  });
  test('Returns coastal entrances (length 2)', () => {
    const result = getDungeonEntrancesByZone('coastal');
    assertEqual(result.length, 2, 'coastal entrance count');
  });
  test('Returns plains entrances (length 7)', () => {
    const result = getDungeonEntrancesByZone('plains');
    assertEqual(result.length, 7, 'plains entrance count');
  });
  test('Returns empty array for unknown zone', () => {
    const result = getDungeonEntrancesByZone('underwater');
    assertEqual(result.length, 0, 'unknown zone should return empty array');
  });
  test('All returned locations match the requested zone', () => {
    const result = getDungeonEntrancesByZone('mountain');
    for (const loc of result) {
      if (loc.zone !== 'mountain') {
        throw new Error(`getDungeonEntrancesByZone('mountain') returned a "${loc.zone}" entrance`);
      }
    }
  });

  // --- getDungeonEntrancesByEncounter ---
  console.log('\ngetDungeonEntrancesByEncounter');
  test('Returns locations with Giant Rat', () => {
    const result = getDungeonEntrancesByEncounter('Giant Rat');
    if (result.length < 1) throw new Error('Expected at least 1 location with Giant Rat');
  });
  test('Returns locations with Goblin Scout', () => {
    const result = getDungeonEntrancesByEncounter('Goblin Scout');
    if (result.length < 1) throw new Error('Expected at least 1 location with Goblin Scout');
  });
  test('Returns locations with Cave Troll', () => {
    const result = getDungeonEntrancesByEncounter('Cave Troll');
    if (result.length < 1) throw new Error('Expected at least 1 location with Cave Troll');
  });
  test('Returns empty array for unknown enemy', () => {
    const result = getDungeonEntrancesByEncounter('Fire Titan');
    assertEqual(result.length, 0, 'unknown enemy should return empty array');
  });
  test('All returned locations include the requested enemy', () => {
    const result = getDungeonEntrancesByEncounter('Ghost');
    for (const loc of result) {
      if (!loc.encounterTable.includes('Ghost')) {
        throw new Error(`getDungeonEntrancesByEncounter returned location without Ghost`);
      }
    }
  });

  // --- seedDungeonEntrances ---
  console.log('\nseedDungeonEntrances');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedDungeonEntrances(null, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedDungeonEntrances({}, 1);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects invalid mapId (zero)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedDungeonEntrances(fakeDb, 0);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Rejects invalid mapId (string)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    try {
      await seedDungeonEntrances(fakeDb, '1');
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('mapId must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 1 }) };
    const result = await seedDungeonEntrances(fakeDb, 1);
    assertEqual(result.total, 15, 'total');
    assertEqual(result.inserted, 15, 'inserted');
    assertEqual(result.updated, 0, 'updated');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = { query: async () => ({ affectedRows: 2 }) };
    const result = await seedDungeonEntrances(fakeDb, 1);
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
    await seedDungeonEntrances(fakeDb, 42);
    assertEqual(calls.length, 15, 'query call count');
    const [sql, params] = [calls[0].sql, calls[0].params];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 42, 'mapId param');
    assertEqual(params[1], DUNGEON_ENTRANCES[0].x, 'x coord param');
    assertEqual(params[2], DUNGEON_ENTRANCES[0].y, 'y coord param');
    assertEqual(params[3], DUNGEON_ENTRANCES[0].title, 'title param');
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
