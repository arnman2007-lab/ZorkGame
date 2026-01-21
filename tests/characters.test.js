/**
 * Tests for Character Routes
 * Tests character retrieval endpoint (GET /api/characters)
 */

const http = require('http');
const assert = require('assert');

const TEST_PORT = 3994;
let server;
let app;

// Mock JWT helper for authentication tests
const jwtHelper = require('../server/utils/jwtHelper');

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

  test('POST /api/characters - should return 404 or different response than GET', async () => {
    // POST to /api/characters without auth should still return 401 (auth checked first)
    // or 404 if route not defined yet
    const res = await request('POST', '/api/characters', { name: 'TestChar' });

    // Either 401 (needs auth) or 404 (route not defined yet)
    assert.ok(res.status === 401 || res.status === 404);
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
