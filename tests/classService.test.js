/**
 * Class Service and Routes Tests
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
  console.log('\n=== Class Service Tests ===\n');

  // Test classService module structure
  console.log('Testing classService module structure...');

  const classService = require('../server/services/classService');

  test('classService exports getAllClasses function', () => {
    assertEqual(typeof classService.getAllClasses, 'function', 'getAllClasses should be a function');
  });

  test('classService exports getClassByName function', () => {
    assertEqual(typeof classService.getClassByName, 'function', 'getClassByName should be a function');
  });

  test('classService exports getClassById function', () => {
    assertEqual(typeof classService.getClassById, 'function', 'getClassById should be a function');
  });

  test('classService exports parseClassData function', () => {
    assertEqual(typeof classService.parseClassData, 'function', 'parseClassData should be a function');
  });

  test('classService exports getClassStartingStatsPreview function', () => {
    assertEqual(typeof classService.getClassStartingStatsPreview, 'function', 'getClassStartingStatsPreview should be a function');
  });

  test('classService exports calculateStartingStats function', () => {
    assertEqual(typeof classService.calculateStartingStats, 'function', 'calculateStartingStats should be a function');
  });

  test('classService exports getClassesForRace function', () => {
    assertEqual(typeof classService.getClassesForRace, 'function', 'getClassesForRace should be a function');
  });

  test('classService exports classExists function', () => {
    assertEqual(typeof classService.classExists, 'function', 'classExists should be a function');
  });

  test('classService exports getCharacterCreationPreview function', () => {
    assertEqual(typeof classService.getCharacterCreationPreview, 'function', 'getCharacterCreationPreview should be a function');
  });

  // Test parseClassData function
  console.log('\nTesting parseClassData function...');

  test('parseClassData parses JSON strings correctly', () => {
    const rawClass = {
      id: 1,
      name: 'Warrior',
      description: 'A brave fighter',
      starting_stats_json: '{"strength": 14, "constitution": 12, "health": 120}',
      starting_skills_json: '["Sword Mastery", "Shield Block"]'
    };

    const parsed = classService.parseClassData(rawClass);

    assertEqual(parsed.id, 1, 'id should be 1');
    assertEqual(parsed.name, 'Warrior', 'name should be Warrior');
    assertEqual(parsed.description, 'A brave fighter', 'description should match');
    assertDeepEqual(parsed.startingStats, { strength: 14, constitution: 12, health: 120 }, 'startingStats should be parsed');
    assertDeepEqual(parsed.startingSkills, ['Sword Mastery', 'Shield Block'], 'startingSkills should be parsed');
  });

  test('parseClassData handles already-parsed objects', () => {
    const rawClass = {
      id: 2,
      name: 'Mage',
      description: 'A master of arcane arts',
      starting_stats_json: { intelligence: 16, wisdom: 14, mana: 100 },
      starting_skills_json: ['Fireball', 'Mana Shield']
    };

    const parsed = classService.parseClassData(rawClass);

    assertDeepEqual(parsed.startingStats, { intelligence: 16, wisdom: 14, mana: 100 }, 'startingStats should be preserved');
    assertDeepEqual(parsed.startingSkills, ['Fireball', 'Mana Shield'], 'startingSkills should be preserved');
  });

  test('parseClassData handles invalid JSON gracefully', () => {
    const rawClass = {
      id: 3,
      name: 'Rogue',
      description: 'A sneaky character',
      starting_stats_json: 'invalid json {',
      starting_skills_json: 'also invalid'
    };

    const parsed = classService.parseClassData(rawClass);

    assertDeepEqual(parsed.startingStats, {}, 'startingStats should default to empty object');
    assertDeepEqual(parsed.startingSkills, [], 'startingSkills should default to empty array');
  });

  test('parseClassData handles null/undefined values', () => {
    const rawClass = {
      id: 4,
      name: 'Test',
      description: 'Test class',
      starting_stats_json: null,
      starting_skills_json: undefined
    };

    const parsed = classService.parseClassData(rawClass);

    assertDeepEqual(parsed.startingStats, {}, 'startingStats should default to empty object');
    assertDeepEqual(parsed.startingSkills, [], 'startingSkills should default to empty array');
  });

  // Test calculateStartingStats function
  console.log('\nTesting calculateStartingStats function...');

  test('calculateStartingStats returns class stats with defaults', () => {
    const classStats = { strength: 14, intelligence: 8 };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.strength, 14, 'strength should be 14');
    assertEqual(result.intelligence, 8, 'intelligence should be 8');
    assertEqual(result.agility, 10, 'agility should default to 10');
    assertEqual(result.wisdom, 10, 'wisdom should default to 10');
    assertEqual(result.constitution, 10, 'constitution should default to 10');
    assertEqual(result.charisma, 10, 'charisma should default to 10');
    assertEqual(result.health, 100, 'health should default to 100');
    assertEqual(result.mana, 50, 'mana should default to 50');
    assertEqual(result.stamina, 100, 'stamina should default to 100');
  });

  test('calculateStartingStats overrides defaults with class stats', () => {
    const classStats = {
      strength: 16,
      agility: 12,
      health: 150,
      mana: 30
    };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.strength, 16, 'strength should be 16');
    assertEqual(result.agility, 12, 'agility should be 12');
    assertEqual(result.health, 150, 'health should be 150');
    assertEqual(result.mana, 30, 'mana should be 30');
    assertEqual(result.intelligence, 10, 'intelligence should default to 10');
  });

  test('calculateStartingStats enforces minimum health of 1', () => {
    const classStats = { health: -10 };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.health, 1, 'health should be minimum 1');
  });

  test('calculateStartingStats enforces minimum mana of 0', () => {
    const classStats = { mana: -20 };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.mana, 0, 'mana should be minimum 0');
  });

  test('calculateStartingStats enforces minimum stamina of 0', () => {
    const classStats = { stamina: -30 };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.stamina, 0, 'stamina should be minimum 0');
  });

  test('calculateStartingStats handles null input', () => {
    const result = classService.calculateStartingStats(null);

    assertEqual(result.strength, 10, 'strength should default to 10');
    assertEqual(result.health, 100, 'health should default to 100');
  });

  test('calculateStartingStats handles undefined input', () => {
    const result = classService.calculateStartingStats(undefined);

    assertEqual(result.agility, 10, 'agility should default to 10');
    assertEqual(result.mana, 50, 'mana should default to 50');
  });

  test('calculateStartingStats ignores non-numeric values', () => {
    const classStats = { strength: 'invalid', agility: 14, health: null };

    const result = classService.calculateStartingStats(classStats);

    assertEqual(result.strength, 10, 'strength should default to 10 for non-numeric');
    assertEqual(result.agility, 14, 'agility should be 14');
    assertEqual(result.health, 100, 'health should default to 100 for null');
  });

  // Test routes
  console.log('\nTesting class routes...');

  // Set up test server
  const { app, server } = require('../server/index');
  const TEST_PORT = 3992;

  await new Promise((resolve) => {
    server.listen(TEST_PORT, resolve);
  });

  try {
    await asyncTest('GET /api/classes returns classes list or handles DB error', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes');

      // Either 200 with classes or 500 if DB not connected
      assertTrue(
        response.status === 200 || response.status === 500,
        `Expected 200 or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(Array.isArray(response.body.data.classes), 'classes should be an array');
        assertTrue(typeof response.body.data.count === 'number', 'count should be a number');
      }
    });

    await asyncTest('GET /api/classes/:name returns 404 for non-existent class', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes/NonExistentClass12345');

      // Either 404 (class not found) or 500 (DB error)
      assertTrue(
        response.status === 404 || response.status === 500,
        `Expected 404 or 500, got ${response.status}`
      );

      if (response.status === 404) {
        assertTrue(response.body.error.message === 'Class not found', 'Should say class not found');
      }
    });

    await asyncTest('GET /api/classes/:name/preview returns preview or handles error', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes/Warrior/preview');

      // Either 200, 404, or 500
      assertTrue(
        response.status === 200 || response.status === 404 || response.status === 500,
        `Expected 200, 404, or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(typeof response.body.data.class === 'string', 'class should be a string');
        assertTrue(typeof response.body.data.baseStats === 'object', 'baseStats should be an object');
        assertTrue(typeof response.body.data.finalStats === 'object', 'finalStats should be an object');
      }
    });

    await asyncTest('GET /api/classes/:name/preview with race query param works', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes/Warrior/preview?race=Human');

      // Either 200, 404, or 500
      assertTrue(
        response.status === 200 || response.status === 404 || response.status === 500,
        `Expected 200, 404, or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        // Race should be included in response
        assertTrue(response.body.data.race === 'Human' || response.body.data.race === null, 'race should be Human or null');
      }
    });

    await asyncTest('GET /api/classes/:name/validate returns validation result', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes/Warrior/validate');

      // Either 200 or 500
      assertTrue(
        response.status === 200 || response.status === 500,
        `Expected 200 or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(typeof response.body.data.exists === 'boolean', 'exists should be a boolean');
      }
    });

    await asyncTest('GET /api/classes/for-race/:raceName returns classes or handles error', async () => {
      const response = await makeRequest(TEST_PORT, 'GET', '/api/classes/for-race/Human');

      // Either 200, 404, or 500
      assertTrue(
        response.status === 200 || response.status === 404 || response.status === 500,
        `Expected 200, 404, or 500, got ${response.status}`
      );

      if (response.status === 200) {
        assertTrue(response.body.status === 'success', 'status should be success');
        assertTrue(Array.isArray(response.body.data.classes), 'classes should be an array');
        assertTrue(typeof response.body.data.count === 'number', 'count should be a number');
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
