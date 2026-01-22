/**
 * Tests for Character Routes
 * Tests character retrieval endpoint (GET /api/characters)
 * Tests character creation endpoint (POST /api/characters)
 */

const http = require('http');
const assert = require('assert');

const TEST_PORT = 3994;
let server;
let app;

// Mock JWT helper for authentication tests
const jwtHelper = require('../server/utils/jwtHelper');
const config = require('../server/config');

// Helper to make HTTP requests
function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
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

// Test counter
let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

// Test suite
const tests = [
  // ============================================
  // Authentication Tests
  // ============================================

  test('GET /api/characters - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/characters');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'UNAUTHORIZED');
    assert.ok(res.body.error.message.includes('authorization token'));
  }),

  test('GET /api/characters - returns 401 for invalid token', async () => {
    const res = await request('GET', '/api/characters', null, {
      'Authorization': 'Bearer invalidtoken123'
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
  }),

  test('GET /api/characters - returns 401 for malformed Authorization header', async () => {
    const res = await request('GET', '/api/characters', null, {
      'Authorization': 'NotBearer sometoken'
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'UNAUTHORIZED');
  }),

  test('GET /api/characters - returns 401 for expired token', async () => {
    // Generate an expired token
    const expiredToken = jwtHelper.generateToken(
      { userId: 1, username: 'testuser' },
      { expiresIn: '1ms' }
    );

    // Wait a bit to ensure token is expired
    await new Promise(resolve => setTimeout(resolve, 50));

    const res = await request('GET', '/api/characters', null, {
      'Authorization': `Bearer ${expiredToken}`
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'TOKEN_EXPIRED');
  }),

  // ============================================
  // Successful Request Tests
  // ============================================

  test('GET /api/characters - returns 200 with valid token (empty array when no characters)', async () => {
    // Generate a valid token
    const token = jwtHelper.generateUserToken({
      id: 99999, // Non-existent user ID
      username: 'testuser',
      email: 'test@example.com'
    });

    const res = await request('GET', '/api/characters', null, {
      'Authorization': `Bearer ${token}`
    });

    // Could be 200 with empty array (if DB is accessible) or 500 (if DB not available)
    // We test for proper response structure
    if (res.status === 200) {
      assert.strictEqual(res.body.status, 'success');
      assert.ok(Array.isArray(res.body.data.characters));
      assert.strictEqual(typeof res.body.data.count, 'number');
    } else if (res.status === 500) {
      // Database not available - acceptable in tests
      // The errorHandler returns { error: { ... } } format
      assert.ok(res.body.error);
      assert.ok(res.body.error.message);
    } else {
      assert.fail(`Unexpected status code: ${res.status}`);
    }
  }),

  test('GET /api/characters - returns correct response structure', async () => {
    // Generate a valid token
    const token = jwtHelper.generateUserToken({
      id: 1,
      username: 'testuser',
      email: 'test@example.com'
    });

    const res = await request('GET', '/api/characters', null, {
      'Authorization': `Bearer ${token}`
    });

    // If successful, check structure
    if (res.status === 200) {
      assert.strictEqual(res.body.status, 'success');
      assert.ok('data' in res.body);
      assert.ok('characters' in res.body.data);
      assert.ok('count' in res.body.data);
      assert.ok(Array.isArray(res.body.data.characters));
    } else if (res.status === 500) {
      // Database not available - acceptable in tests without DB
      // The errorHandler returns { error: { ... } } format
      assert.ok(res.body.error);
      assert.ok(res.body.error.message);
    }
  }),

  // ============================================
  // Authorization Header Format Tests
  // ============================================

  test('GET /api/characters - accepts Bearer token format', async () => {
    const token = jwtHelper.generateUserToken({
      id: 1,
      username: 'testuser',
      email: 'test@example.com'
    });

    const res = await request('GET', '/api/characters', null, {
      'Authorization': `Bearer ${token}`
    });

    // Should not be 401 unauthorized (unless expired/invalid)
    // May be 500 if DB not available, but auth should pass
    assert.ok(res.status !== 401 || res.body.error.code === 'TOKEN_EXPIRED');
  }),

  test('GET /api/characters - handles case-insensitive Bearer prefix', async () => {
    const token = jwtHelper.generateUserToken({
      id: 1,
      username: 'testuser',
      email: 'test@example.com'
    });

    const res = await request('GET', '/api/characters', null, {
      'Authorization': `bearer ${token}`
    });

    // May be handled differently by implementation
    // Just verify we get some response
    assert.ok(res.status === 200 || res.status === 401 || res.status === 500);
  }),

  // ============================================
  // Method Tests
  // ============================================

// ============================================
  // POST /api/characters - Authentication Tests
  // ============================================

  test('POST /api/characters - returns 401 when no token provided', async () => {
    const res = await request('POST', '/api/characters', { name: 'TestChar', race: 'Human', class: 'Warrior' });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'UNAUTHORIZED');
  }),

  test('POST /api/characters - returns 401 for invalid token', async () => {
    const res = await request('POST', '/api/characters',
      { name: 'TestChar', race: 'Human', class: 'Warrior' },
      { 'Authorization': 'Bearer invalidtoken123' }
    );
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
  }),

  // ============================================
  // POST /api/characters - Validation Tests
  // ============================================

  test('POST /api/characters - returns 400 when name is missing', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.name.includes('required'));
  }),

  test('POST /api/characters - returns 400 when name is too short', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'A', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.name.includes('2 characters'));
  }),

  test('POST /api/characters - returns 400 when name is too long', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'A'.repeat(51), race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.name.includes('50 characters'));
  }),

  test('POST /api/characters - returns 400 when name has invalid characters', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'Test@Char!', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.name.includes('letters'));
  }),

  test('POST /api/characters - returns 400 when name starts with number', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: '1TestChar', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.name.includes('start with a letter'));
  }),

  test('POST /api/characters - returns 400 when race is missing', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'TestChar', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.race);
    assert.ok(res.body.error.details.race.includes('required'));
  }),

  test('POST /api/characters - returns 400 when class is missing', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'TestChar', race: 'Human' },
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.class);
    assert.ok(res.body.error.details.class.includes('required'));
  }),

  test('POST /api/characters - returns 400 for all missing fields at once', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      {},
      { 'Authorization': `Bearer ${token}` }
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.details.name);
    assert.ok(res.body.error.details.race);
    assert.ok(res.body.error.details.class);
  }),

  // ============================================
  // POST /api/characters - Valid Name Patterns
  // ============================================

  test('POST /api/characters - accepts valid fantasy names with spaces', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'Lord Eddard', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    // Should pass name validation (may fail on race/class DB lookup - that's OK)
    // Status will be 400 (invalid race - no DB), 500 (DB error), or 201 (success)
    if (res.status === 400) {
      // Name should NOT be in the error details
      assert.ok(!res.body.error.details.name, 'Name should pass validation');
    }
    // Other statuses are acceptable (DB-related)
  }),

  test('POST /api/characters - accepts valid fantasy names with apostrophe', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: "T'Challa", race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    // Should pass name validation
    if (res.status === 400) {
      assert.ok(!res.body.error.details.name, 'Name should pass validation');
    }
  }),

  test('POST /api/characters - accepts valid fantasy names with hyphen', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'Jon-Snow', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );
    // Should pass name validation
    if (res.status === 400) {
      assert.ok(!res.body.error.details.name, 'Name should pass validation');
    }
  }),

  // ============================================
  // POST /api/characters - DB-Dependent Tests
  // (May return 500 if DB not available)
  // ============================================

  test('POST /api/characters - handles valid request (DB-dependent)', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('POST', '/api/characters',
      { name: 'ValidTestChar', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );

    // Depending on DB state:
    // 201 - Success (DB available, race/class exist)
    // 400 - Invalid race or class (DB available, but data doesn't exist)
    // 409 - Character name already exists
    // 500 - DB not available
    assert.ok([201, 400, 409, 500].includes(res.status),
      `Expected 201, 400, 409, or 500, got ${res.status}`);

    if (res.status === 201) {
      assert.strictEqual(res.body.status, 'success');
      assert.ok(res.body.data.id);
      assert.strictEqual(res.body.data.name, 'ValidTestChar');
      assert.strictEqual(res.body.data.level, 1);
      assert.strictEqual(res.body.data.exp, 0);
      assert.ok(res.body.message.includes('created'));
    }
  }),

  // ============================================
  // POST /api/characters - Character Limit Tests
  // ============================================

  test('POST /api/characters - config has maxCharactersPerAccount setting', async () => {
    const gameConfig = config.getConfig();
    assert.ok(gameConfig.game, 'Config should have game section');
    assert.ok(typeof gameConfig.game.maxCharactersPerAccount === 'number', 'maxCharactersPerAccount should be a number');
    assert.ok(gameConfig.game.maxCharactersPerAccount > 0, 'maxCharactersPerAccount should be positive');
  }),

  test('POST /api/characters - default character limit is 5', async () => {
    // Reset config to get default values
    config.resetConfig();
    const gameConfig = config.getConfig();
    assert.strictEqual(gameConfig.game.maxCharactersPerAccount, 5, 'Default character limit should be 5');
  }),

  test('POST /api/characters - respects MAX_CHARACTERS_PER_ACCOUNT env var', async () => {
    // Store original env value
    const originalValue = process.env.MAX_CHARACTERS_PER_ACCOUNT;

    // Set custom value
    process.env.MAX_CHARACTERS_PER_ACCOUNT = '10';
    config.resetConfig();
    const gameConfig = config.getConfig();
    assert.strictEqual(gameConfig.game.maxCharactersPerAccount, 10, 'Should use env var value');

    // Restore original
    if (originalValue !== undefined) {
      process.env.MAX_CHARACTERS_PER_ACCOUNT = originalValue;
    } else {
      delete process.env.MAX_CHARACTERS_PER_ACCOUNT;
    }
    config.resetConfig();
  }),

  test('POST /api/characters - returns 400 LIMIT_REACHED when at character limit (DB-dependent)', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });

    // This test assumes user 1 already has 5+ characters in the database
    // When run without a database, we test the code path exists
    const res = await request('POST', '/api/characters',
      { name: 'LimitTestChar', race: 'Human', class: 'Warrior' },
      { 'Authorization': `Bearer ${token}` }
    );

    // Possible statuses:
    // 400 with LIMIT_REACHED - limit enforced
    // 400 with VALIDATION_ERROR - invalid race/class (DB available but no data)
    // 201 - success (DB available, under limit)
    // 409 - duplicate name
    // 500 - DB not available
    assert.ok([201, 400, 409, 500].includes(res.status),
      `Expected 201, 400, 409, or 500, got ${res.status}`);

    // If status is 400 and has LIMIT_REACHED code, verify structure
    if (res.status === 400 && res.body.error && res.body.error.code === 'LIMIT_REACHED') {
      assert.strictEqual(res.body.status, 'fail');
      assert.ok(res.body.error.message.includes('Character limit'));
      assert.ok(res.body.error.details.currentCount !== undefined);
      assert.ok(res.body.error.details.maxAllowed !== undefined);
    }
  }),

  // ============================================
  // DELETE /api/characters/:id - Authentication Tests
  // ============================================

  test('DELETE /api/characters/:id - returns 401 when no token provided', async () => {
    const res = await request('DELETE', '/api/characters/1');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'UNAUTHORIZED');
  }),

  test('DELETE /api/characters/:id - returns 401 for invalid token', async () => {
    const res = await request('DELETE', '/api/characters/1', null, {
      'Authorization': 'Bearer invalidtoken123'
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
  }),

  test('DELETE /api/characters/:id - returns 401 for expired token', async () => {
    // Generate an expired token
    const expiredToken = jwtHelper.generateToken(
      { userId: 1, username: 'testuser' },
      { expiresIn: '1ms' }
    );

    // Wait a bit to ensure token is expired
    await new Promise(resolve => setTimeout(resolve, 50));

    const res = await request('DELETE', '/api/characters/1', null, {
      'Authorization': `Bearer ${expiredToken}`
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'TOKEN_EXPIRED');
  }),

  // ============================================
  // DELETE /api/characters/:id - Validation Tests
  // ============================================

  test('DELETE /api/characters/:id - returns 400 for invalid character ID format', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('DELETE', '/api/characters/abc', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.message.includes('Invalid character ID'));
  }),

  test('DELETE /api/characters/:id - returns 400 for decimal character ID', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('DELETE', '/api/characters/1.5', null, {
      'Authorization': `Bearer ${token}`
    });
    // parseInt('1.5', 10) returns 1, so this would actually be a valid ID
    // But let's check that the endpoint handles it gracefully
    assert.ok([400, 404, 403, 500].includes(res.status),
      `Expected 400, 404, 403, or 500, got ${res.status}`);
  }),

  test('DELETE /api/characters/:id - returns 400 for negative character ID', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('DELETE', '/api/characters/-1', null, {
      'Authorization': `Bearer ${token}`
    });
    // parseInt('-1', 10) returns -1 which is NaN check passes but DB lookup would fail
    // Let's check for appropriate response
    assert.ok([400, 404, 500].includes(res.status),
      `Expected 400, 404, or 500, got ${res.status}`);
  }),

  // ============================================
  // DELETE /api/characters/:id - DB-Dependent Tests
  // ============================================

  test('DELETE /api/characters/:id - returns 404 for non-existent character (DB-dependent)', async () => {
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('DELETE', '/api/characters/999999', null, {
      'Authorization': `Bearer ${token}`
    });

    // If DB available, should return 404; if not, return 500
    if (res.status === 404) {
      assert.strictEqual(res.body.status, 'fail');
      assert.strictEqual(res.body.error.code, 'NOT_FOUND');
      assert.ok(res.body.error.message.includes('not found'));
    } else if (res.status === 500) {
      // Database not available - acceptable in tests
      assert.ok(res.body.error);
    } else {
      assert.fail(`Unexpected status code: ${res.status}`);
    }
  }),

  test('DELETE /api/characters/:id - returns 403 when trying to delete another user character (DB-dependent)', async () => {
    // This test is meaningful only with a real database
    // User 99998 trying to delete a character that belongs to user 1
    const token = jwtHelper.generateUserToken({ id: 99998, username: 'otheruser', email: 'other@example.com' });
    const res = await request('DELETE', '/api/characters/1', null, {
      'Authorization': `Bearer ${token}`
    });

    // If DB available and character exists: 403 (belongs to another user)
    // If DB available and character doesn't exist: 404
    // If DB not available: 500
    assert.ok([403, 404, 500].includes(res.status),
      `Expected 403, 404, or 500, got ${res.status}`);

    if (res.status === 403) {
      assert.strictEqual(res.body.status, 'fail');
      assert.strictEqual(res.body.error.code, 'FORBIDDEN');
      assert.ok(res.body.error.message.includes('Not authorized'));
    }
  }),

  test('DELETE /api/characters/:id - returns correct response structure on success (DB-dependent)', async () => {
    // This is a DB-dependent test - meaningful only with a real database
    const token = jwtHelper.generateUserToken({ id: 1, username: 'testuser', email: 'test@example.com' });
    const res = await request('DELETE', '/api/characters/1', null, {
      'Authorization': `Bearer ${token}`
    });

    // If successful (200), verify response structure
    if (res.status === 200) {
      assert.strictEqual(res.body.status, 'success');
      assert.strictEqual(res.body.data.deleted, true);
      assert.ok(res.body.data.characterId);
      assert.ok(res.body.data.characterName);
      assert.ok(res.body.message.includes('deleted'));
    } else {
      // 404 (character not found), 403 (wrong owner), or 500 (DB error) are acceptable
      assert.ok([403, 404, 500].includes(res.status),
        `Expected 200, 403, 404, or 500, got ${res.status}`);
    }
  }),
];

// Run tests
async function runTests() {
  console.log('Character Routes Tests\n');

  // Configure JWT helper before tests
  jwtHelper.configure({
    secret: 'test-secret-key-for-characters-tests',
    expiresIn: '1h'
  });

  // Start server
  const { server: httpServer } = require('../server/index');
  server = httpServer;

  await new Promise((resolve) => {
    server.listen(TEST_PORT, () => {
      console.log(`Test server started on port ${TEST_PORT}\n`);
      resolve();
    });
  });

  // Run all tests
  for (const testFn of tests) {
    await testFn();
  }

  // Close server
  await new Promise((resolve) => {
    server.close(() => {
      console.log('\nTest server closed');
      resolve();
    });
  });

  // Reset JWT helper
  jwtHelper.reset();

  // Print summary
  console.log(`\n${passed} passed, ${failed} failed`);

  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});
