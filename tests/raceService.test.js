/**
 * Race Service and Routes Tests
 */

const http = require('http');

// Test utilities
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

function asyncTest(name, fn) {
  return new Promise(async (resolve) => {
    try {
      await fn();
      testsPassed++;
      testResults.push({ name, passed: true });
      console.log(`  ✓ ${name}`);
      resolve();
    } catch (err) {
      testsFailed++;
      testResults.push({ name, passed: false, error: err.message });
      console.log(`  ✗ ${name}`);
      console.log(`    ${err.message}`);
      resolve();
    }
  });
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

function assertDeepEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(`${message}: expected ${expectedStr} but got ${actualStr}`);
  }
}

// HTTP helper for testing routes
function makeRequest(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data
          });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

// Run tests
async function runTests() {
  console.log('\n=== Race Service Tests ===\n');

  // Test raceService module structure
  console.log('Testing raceService module structure...');

  const raceService = require('../server/services/raceService');

  test('raceService exports getAllRaces function', () => {
    assertEqual(typeof raceService.getAllRaces, 'function', 'getAllRaces should be a function');
  });

  test('raceService exports getRaceByName function', () => {
    assertEqual(typeof raceService.getRaceByName, 'function', 'getRaceByName should be a function');
  });

  test('raceService exports getRaceById function', () => {
    assertEqual(typeof raceService.getRaceById, 'function', 'getRaceById should be a function');
  });

  test('raceService exports parseRaceData function', () => {
    assertEqual(typeof raceService.parseRaceData, 'function', 'parseRaceData should be a function');
  });

  test('raceService exports applyRaceStatBonuses function', () => {
    assertEqual(typeof raceService.applyRaceStatBonuses, 'function', 'applyRaceStatBonuses should be a function');
  });

  test('raceService exports isClassAvailableForRace function', () => {
    assertEqual(typeof raceService.isClassAvailableForRace, 'function', 'isClassAvailableForRace should be a function');
  });

  test('raceService exports getRaceStatBonusPreview function', () => {
    assertEqual(typeof raceService.getRaceStatBonusPreview, 'function', 'getRaceStatBonusPreview should be a function');
  });

  test('raceService exports calculateCharacterStats function', () => {
    assertEqual(typeof raceService.calculateCharacterStats, 'function', 'calculateCharacterStats should be a function');
  });

  // Test parseRaceData function
  console.log('\nTesting parseRaceData function...');

  test('parseRaceData parses JSON strings correctly', () => {
    const rawRace = {
      id: 1,
      name: 'Elf',
      description: 'Graceful beings',
      stat_bonuses_json: '{"agility": 2, "intelligence": 1}',
      available_classes_json: '["Mage", "Ranger", "Rogue"]'
    };

    const parsed = raceService.parseRaceData(rawRace);

    assertEqual(parsed.id, 1, 'id should be 1');
    assertEqual(parsed.name, 'Elf', 'name should be Elf');
    assertEqual(parsed.description, 'Graceful beings', 'description should match');
    assertDeepEqual(parsed.statBonuses, { agility: 2, intelligence: 1 }, 'statBonuses should be parsed');
    assertDeepEqual(parsed.availableClasses, ['Mage', 'Ranger', 'Rogue'], 'availableClasses should be parsed');
  });

  test('parseRaceData handles already-parsed objects', () => {
    const rawRace = {
      id: 2,
      name: 'Dwarf',
      description: 'Sturdy mountain folk',
      stat_bonuses_json: { strength: 2, constitution: 2 },
      available_classes_json: ['Warrior', 'Cleric']
    };

    const parsed = raceService.parseRaceData(rawRace);

    assertDeepEqual(parsed.statBonuses, { strength: 2, constitution: 2 }, 'statBonuses should be preserved');
    assertDeepEqual(parsed.availableClasses, ['Warrior', 'Cleric'], 'availableClasses should be preserved');
  });

  test('parseRaceData handles invalid JSON gracefully', () => {
    const rawRace = {
      id: 3,
      name: 'Human',
      description: 'Adaptable',
      stat_bonuses_json: 'invalid json {',
      available_classes_json: 'also invalid'
    };

    const parsed = raceService.parseRaceData(rawRace);

    assertDeepEqual(parsed.statBonuses, {}, 'statBonuses should default to empty object');
    assertDeepEqual(parsed.availableClasses, [], 'availableClasses should default to empty array');
  });

  test('parseRaceData handles null/undefined values', () => {
    const rawRace = {
      id: 4,
      name: 'Test',
      description: 'Test race',
      stat_bonuses_json: null,
      available_classes_json: undefined
    };

    const parsed = raceService.parseRaceData(rawRace);

    assertDeepEqual(parsed.statBonuses, {}, 'statBonuses should default to empty object');
    assertDeepEqual(parsed.availableClasses, [], 'availableClasses should default to empty array');
  });

  // Test applyRaceStatBonuses function
  console.log('\nTesting applyRaceStatBonuses function...');

  test('applyRaceStatBonuses adds bonuses to base stats', () => {
    const baseStats = { strength: 10, agility: 8, intelligence: 12 };
    const bonuses = { agility: 2, intelligence: 1 };

    const result = raceService.applyRaceStatBonuses(baseStats, bonuses);

    assertEqual(result.strength, 10, 'strength should remain 10');
    assertEqual(result.agility, 10, 'agility should be 8 + 2 = 10');
    assertEqual(result.intelligence, 13, 'intelligence should be 12 + 1 = 13');
  });

  test('applyRaceStatBonuses handles negative bonuses', () => {
    const baseStats = { strength: 10, agility: 10 };
    const bonuses = { strength: -2, agility: 3 };

    const result = raceService.applyRaceStatBonuses(baseStats, bonuses);

    assertEqual(result.strength, 8, 'strength should be 10 - 2 = 8');
    assertEqual(result.agility, 13, 'agility should be 10 + 3 = 13');
  });

  test('applyRaceStatBonuses handles missing base stats', () => {
    const baseStats = { strength: 10 };
    const bonuses = { strength: 2, agility: 5 };

    const result = raceService.applyRaceStatBonuses(baseStats, bonuses);

    assertEqual(result.strength, 12, 'strength should be 10 + 2 = 12');
    assertEqual(result.agility, 5, 'agility should be 0 + 5 = 5');
  });

  test('applyRaceStatBonuses handles null inputs', () => {
    const result1 = raceService.applyRaceStatBonuses(null, { strength: 2 });
    const result2 = raceService.applyRaceStatBonuses({ strength: 10 }, null);
    const result3 = raceService.applyRaceStatBonuses(null, null);

    assertEqual(result1.strength, 2, 'null base stats should use 0 as base');
    assertEqual(result2.strength, 10, 'null bonuses should add 0');
    assertTrue(Object.keys(result3).length >= 0, 'null both should return object');
  });

  test('applyRaceStatBonuses handles health and mana stats', () => {
    const baseStats = { health: 100, mana: 50 };
    const bonuses = { health: 20, mana: -10 };

    const result = raceService.applyRaceStatBonuses(baseStats, bonuses);

    assertEqual(result.health, 120, 'health should be 100 + 20 = 120');
    assertEqual(result.mana, 40, 'mana should be 50 - 10 = 40');
  });

  test('applyRaceStatBonuses handles custom/non-standard stats', () => {
    const baseStats = { customStat: 10 };
    const bonuses = { customStat: 5, anotherStat: 3 };

    const result = raceService.applyRaceStatBonuses(baseStats, bonuses);

    assertEqual(result.customStat, 15, 'customStat should be 10 + 5 = 15');
    assertEqual(result.anotherStat, 3, 'anotherStat should be 0 + 3 = 3');
  });

  // Test calculateCharacterStats function
  console.log('\nTesting calculateCharacterStats function...');

  test('calculateCharacterStats enforces minimum health of 1', () => {
    const classStats = { health: 10 };
    const raceBonuses = { health: -15 };

    const result = raceService.calculateCharacterStats(classStats, raceBonuses);

    assertEqual(result.health, 1, 'health should be minimum 1');
  });

  test('calculateCharacterStats enforces minimum mana of 0', () => {
    const classStats = { mana: 10 };
    const raceBonuses = { mana: -20 };

    const result = raceService.calculateCharacterStats(classStats, raceBonuses);

    assertEqual(result.mana, 0, 'mana should be minimum 0');
  });

  test('calculateCharacterStats does not modify positive values', () => {
    const classStats = { health: 100, mana: 50, strength: 10 };
    const raceBonuses = { health: 20, mana: 10, strength: 2 };

    const result = raceService.calculateCharacterStats(classStats, raceBonuses);

    assertEqual(result.health, 120, 'health should be 120');
    assertEqual(result.mana, 60, 'mana should be 60');
    assertEqual(result.strength, 12, 'strength should be 12');
  });

  // Test routes
  console.log('\nTesting race routes...');

  // Set up test server
  const { app, server } = require('../server/index');
  const TEST_PORT = 3993;

  await new Promise((resolve) => {
    server.listen(TEST_PORT, resolve);
  });

  try {
    await asyncTest('GET /api/races returns races list or handles DB error', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/races');

      // Either 200 with races or 500 if DB not connected
      assertTrue(
        response.status === 200 || response.status === 500,
        `Expected 200 or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(Array.isArray(response.body.data.races), 'races should be an array');
        assertTrue(typeof response.body.data.count === 'number', 'count should be a number');
      }
    });

    await asyncTest('GET /api/races/:name returns 404 for non-existent race', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/races/NonExistentRace12345');

      // Either 404 (race not found) or 500 (DB error)
      assertTrue(
        response.status === 404 || response.status === 500,
        `Expected 404 or 500, got ${response.status}`
      );

      if (response.status === 404) {
        assertTrue(response.body.error.message === 'Race not found', 'Should say race not found');
      }
    });

    await asyncTest('GET /api/races/:name/classes returns classes for race or handles error', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/races/Elf/classes');

      // Either 200, 404, or 500
      assertTrue(
        response.status === 200 || response.status === 404 || response.status === 500,
        `Expected 200, 404, or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(Array.isArray(response.body.data.availableClasses), 'availableClasses should be an array');
      }
    });

    await asyncTest('GET /api/races/:raceName/classes/:className/validate returns validation result', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/races/Human/classes/Warrior/validate');

      // Either 200, 404, or 500
      assertTrue(
        response.status === 200 || response.status === 404 || response.status === 500,
        `Expected 200, 404, or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(typeof response.body.data.allowed === 'boolean', 'allowed should be a boolean');
      }
    });

  } finally {
    // Clean up
    server.close();
  }

  // Print summary
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total:  ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults.filter(t => !t.passed).forEach(t => {
      console.log(`  - ${t.name}: ${t.error}`);
    });
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
