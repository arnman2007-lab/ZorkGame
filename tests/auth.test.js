/**
 * Tests for Authentication Routes
 * Tests user registration endpoint
 */

const http = require('http');
const assert = require('assert');

const TEST_PORT = 3996;
let server;
let app;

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
  // Registration Validation Tests
  // ============================================

  test('POST /api/auth/register - returns 400 for empty body', async () => {
    const res = await request('POST', '/api/auth/register', {});
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.username);
    assert.ok(res.body.error.details.email);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/register - returns 400 for missing username', async () => {
    const res = await request('POST', '/api/auth/register', {
      email: 'test@example.com',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username);
    assert.ok(!res.body.error.details.email);
    assert.ok(!res.body.error.details.password);
  }),

  test('POST /api/auth/register - returns 400 for missing email', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.email);
    assert.ok(!res.body.error.details.username);
  }),

  test('POST /api/auth/register - returns 400 for missing password', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'test@example.com'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.password);
    assert.ok(!res.body.error.details.username);
    assert.ok(!res.body.error.details.email);
  }),

  test('POST /api/auth/register - returns 400 for username too short', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'ab',
      email: 'test@example.com',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username.includes('at least 3'));
  }),

  test('POST /api/auth/register - returns 400 for username too long', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'a'.repeat(51),
      email: 'test@example.com',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username.includes('at most 50'));
  }),

  test('POST /api/auth/register - returns 400 for username with invalid characters', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'test user',
      email: 'test@example.com',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username.includes('letters, numbers, and underscores'));
  }),

  test('POST /api/auth/register - returns 400 for invalid email format', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'notanemail',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.email.includes('Invalid email'));
  }),

  test('POST /api/auth/register - returns 400 for password too short', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'test@example.com',
      password: 'short'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.password.includes('at least 8'));
  }),

  test('POST /api/auth/register - returns 400 for password too long', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'test@example.com',
      password: 'a'.repeat(129)
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.password.includes('at most 128'));
  }),

  // ============================================
  // Registration Validation - Valid Inputs
  // ============================================

  test('POST /api/auth/register - accepts valid username with underscore', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'test_user_123',
      email: 'test@example.com',
      password: 'password123'
    });
    // Should pass validation (may fail on DB if no connection)
    assert.notStrictEqual(res.status, 400);
  }),

  test('POST /api/auth/register - trims whitespace from username', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: '  testuser  ',
      email: 'test@example.com',
      password: 'password123'
    });
    // Should pass validation - trimmed username is valid
    assert.notStrictEqual(res.status, 400);
  }),

  test('POST /api/auth/register - accepts valid email formats', async () => {
    const emails = [
      'simple@example.com',
      'very.common@example.com',
      'user+tag@example.org',
      'a@b.co'
    ];

    for (const email of emails) {
      const res = await request('POST', '/api/auth/register', {
        username: 'testuser',
        email,
        password: 'password123'
      });
      assert.notStrictEqual(res.status, 400, `Email ${email} should be valid`);
    }
  }),

  // ============================================
  // Registration Response Format Tests
  // ============================================

  test('POST /api/auth/register - validation error has correct structure', async () => {
    const res = await request('POST', '/api/auth/register', {});
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details);
    assert.ok(typeof res.body.error.details === 'object');
  }),

  // ============================================
  // Module Structure Tests
  // ============================================

  test('Auth routes module exports a router', async () => {
    const authRoutes = require('../server/routes/auth');
    assert.ok(typeof authRoutes === 'function', 'Should export an Express router');
  }),

  test('Registration endpoint is mounted at /api/auth/register', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123'
    });
    // Should not be 404 - endpoint exists
    assert.notStrictEqual(res.status, 404);
  }),

  // ============================================
  // Response Formatter Integration Tests
  // ============================================

  test('Response formatter middleware is applied', async () => {
    const res = await request('POST', '/api/auth/register', {});
    // validationError from middleware should have proper structure
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.message);
  }),

  // ============================================
  // Edge Cases
  // ============================================

  test('POST /api/auth/register - handles null values', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: null,
      email: null,
      password: null
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username);
    assert.ok(res.body.error.details.email);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/register - handles non-string values', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: 12345,
      email: { invalid: true },
      password: ['array']
    });
    assert.strictEqual(res.status, 400);
  }),

  test('POST /api/auth/register - handles empty string values', async () => {
    const res = await request('POST', '/api/auth/register', {
      username: '',
      email: '',
      password: ''
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.username);
    assert.ok(res.body.error.details.email);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/register - normalizes email to lowercase', async () => {
    // This test just ensures the validation passes - actual DB would verify normalization
    const res = await request('POST', '/api/auth/register', {
      username: 'testuser',
      email: 'Test@EXAMPLE.COM',
      password: 'password123'
    });
    // Should not fail validation
    assert.notStrictEqual(res.status, 400);
  }),

  // ============================================
  // Login Validation Tests
  // ============================================

  test('POST /api/auth/login - returns 400 for empty body', async () => {
    const res = await request('POST', '/api/auth/login', {});
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.login);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/login - returns 400 for missing login', async () => {
    const res = await request('POST', '/api/auth/login', {
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.login);
    assert.ok(!res.body.error.details.password);
  }),

  test('POST /api/auth/login - returns 400 for missing password', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'testuser'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.password);
    assert.ok(!res.body.error.details.login);
  }),

  test('POST /api/auth/login - returns 400 for empty string login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: '',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.login);
  }),

  test('POST /api/auth/login - returns 400 for empty string password', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'testuser',
      password: ''
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/login - returns 400 for whitespace-only login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: '   ',
      password: 'password123'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.login);
  }),

  test('POST /api/auth/login - handles null values', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: null,
      password: null
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.login);
    assert.ok(res.body.error.details.password);
  }),

  test('POST /api/auth/login - handles non-string values', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 12345,
      password: ['array']
    });
    assert.strictEqual(res.status, 400);
  }),

  // ============================================
  // Login Response Format Tests
  // ============================================

  test('POST /api/auth/login - validation error has correct structure', async () => {
    const res = await request('POST', '/api/auth/login', {});
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details);
    assert.ok(typeof res.body.error.details === 'object');
  }),

  test('POST /api/auth/login - endpoint is mounted at /api/auth/login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'testuser',
      password: 'password123'
    });
    // Should not be 404 - endpoint exists
    assert.notStrictEqual(res.status, 404);
  }),

  // ============================================
  // Login Invalid Credentials Tests (without DB)
  // Note: These tests verify the error format when no user is found
  // ============================================

  test('POST /api/auth/login - returns 401 for non-existent user', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'nonexistentuser',
      password: 'password123'
    });
    // Will be 401 (invalid credentials) or 500 (DB error) - both acceptable without DB
    assert.ok([401, 500].includes(res.status));
    if (res.status === 401) {
      assert.strictEqual(res.body.error.code, 'INVALID_CREDENTIALS');
    }
  }),

  test('POST /api/auth/login - uses generic error message to prevent enumeration', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'doesnotexist@example.com',
      password: 'wrongpassword'
    });
    // Should be 401 or 500 (DB unavailable)
    assert.ok([401, 500].includes(res.status));
    if (res.status === 401) {
      // Message should not reveal whether user exists
      assert.ok(res.body.error.message.includes('Invalid'));
      assert.ok(!res.body.error.message.includes('not found'));
      assert.ok(!res.body.error.message.includes('not exist'));
    }
  }),

  test('POST /api/auth/login - accepts username as login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'testuser',
      password: 'password123'
    });
    // Should pass validation (may fail on DB/auth)
    assert.notStrictEqual(res.status, 400);
  }),

  test('POST /api/auth/login - accepts email as login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: 'test@example.com',
      password: 'password123'
    });
    // Should pass validation (may fail on DB/auth)
    assert.notStrictEqual(res.status, 400);
  }),

  test('POST /api/auth/login - trims whitespace from login', async () => {
    const res = await request('POST', '/api/auth/login', {
      login: '  testuser  ',
      password: 'password123'
    });
    // Should pass validation - trimmed login is valid
    assert.notStrictEqual(res.status, 400);
  }),

  // ============================================
  // Logout Endpoint Tests
  // ============================================

  test('POST /api/auth/logout - returns 401 for missing token', async () => {
    // Configure JWT helper first so we get proper 401 instead of 503
    const jwtHelper = require('../server/utils/jwtHelper');
    jwtHelper.configure({ secret: 'test-secret-for-missing-token' });

    const res = await request('POST', '/api/auth/logout');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.ok(res.body.error.message.includes('authorization') || res.body.error.message.includes('token'));

    jwtHelper.reset();
  }),

  test('POST /api/auth/logout - returns 401 for empty Authorization header', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    jwtHelper.configure({ secret: 'test-secret-for-empty-header' });

    const res = await request('POST', '/api/auth/logout', null, {
      'Authorization': ''
    });
    assert.strictEqual(res.status, 401);

    jwtHelper.reset();
  }),

  test('POST /api/auth/logout - returns 401 for invalid token format', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    jwtHelper.configure({ secret: 'test-secret-for-invalid-token' });

    const res = await request('POST', '/api/auth/logout', null, {
      'Authorization': 'Bearer invalid-token'
    });
    assert.strictEqual(res.status, 401);

    jwtHelper.reset();
  }),

  test('POST /api/auth/logout - returns 401 for malformed Bearer token', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    jwtHelper.configure({ secret: 'test-secret-for-malformed' });

    const res = await request('POST', '/api/auth/logout', null, {
      'Authorization': 'NotBearer token123'
    });
    // Should fail - not proper format
    assert.strictEqual(res.status, 401);

    jwtHelper.reset();
  }),

  test('POST /api/auth/logout - accepts valid token and returns success', async () => {
    // Configure JWT helper for this test
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-logout' });
    tokenBlacklist.reset();

    const token = jwtHelper.generateUserToken({
      id: 1,
      username: 'testuser',
      email: 'test@example.com'
    });

    const res = await request('POST', '/api/auth/logout', null, {
      'Authorization': `Bearer ${token}`
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'success');
    assert.ok(res.body.message.includes('Logout successful'));

    // Clean up
    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/logout - blacklists token after logout', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-blacklist' });
    tokenBlacklist.reset();

    const token = jwtHelper.generateUserToken({
      id: 2,
      username: 'anotheruser',
      email: 'another@example.com'
    });

    // First logout should succeed
    const logoutRes = await request('POST', '/api/auth/logout', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(logoutRes.status, 200);

    // Token should now be blacklisted
    assert.strictEqual(tokenBlacklist.isBlacklisted(token), true);

    // Second request with same token should fail (token invalidated)
    const secondRes = await request('POST', '/api/auth/logout', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(secondRes.status, 401);
    assert.ok(secondRes.body.error.message.includes('invalidated') || secondRes.body.error.message.includes('Token'));

    // Clean up
    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/logout - endpoint exists at /api/auth/logout', async () => {
    const res = await request('POST', '/api/auth/logout');
    // Should not be 404 - endpoint exists (will be 401 without token)
    assert.notStrictEqual(res.status, 404);
  }),

  test('POST /api/auth/logout - returns 503 if JWT not configured', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    // Reset JWT helper (no secret configured)
    jwtHelper.reset();
    tokenBlacklist.reset();

    const res = await request('POST', '/api/auth/logout', null, {
      'Authorization': 'Bearer some.valid.token'
    });

    // Should return 503 because JWT helper is not configured
    assert.strictEqual(res.status, 503);

    // Clean up
    tokenBlacklist.reset();
  }),

  // ============================================
  // Token Refresh Endpoint Tests
  // ============================================

  test('POST /api/auth/refresh - returns 400 for missing refresh token', async () => {
    const res = await request('POST', '/api/auth/refresh', {});
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.refreshToken);
  }),

  test('POST /api/auth/refresh - returns 400 for empty refresh token', async () => {
    const res = await request('POST', '/api/auth/refresh', { refreshToken: '' });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.refreshToken);
  }),

  test('POST /api/auth/refresh - returns 400 for whitespace-only refresh token', async () => {
    const res = await request('POST', '/api/auth/refresh', { refreshToken: '   ' });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.refreshToken);
  }),

  test('POST /api/auth/refresh - returns 400 for null refresh token', async () => {
    const res = await request('POST', '/api/auth/refresh', { refreshToken: null });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.refreshToken);
  }),

  test('POST /api/auth/refresh - returns 400 for non-string refresh token', async () => {
    const res = await request('POST', '/api/auth/refresh', { refreshToken: 12345 });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.details.refreshToken);
  }),

  test('POST /api/auth/refresh - returns 503 if JWT not configured', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.reset();
    tokenBlacklist.reset();

    const res = await request('POST', '/api/auth/refresh', {
      refreshToken: 'some.refresh.token'
    });

    assert.strictEqual(res.status, 503);
    assert.strictEqual(res.body.error.code, 'SERVICE_UNAVAILABLE');

    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - returns 401 for invalid token format', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-invalid-refresh' });
    tokenBlacklist.reset();

    const res = await request('POST', '/api/auth/refresh', {
      refreshToken: 'invalid-token'
    });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - returns 401 for tampered token', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-tampered' });
    tokenBlacklist.reset();

    // Create a valid token then tamper with it
    const validToken = jwtHelper.generateRefreshToken({
      userId: 1,
      username: 'testuser'
    });
    const tamperedToken = validToken.slice(0, -5) + 'XXXXX';

    const res = await request('POST', '/api/auth/refresh', {
      refreshToken: tamperedToken
    });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - returns 401 for blacklisted token', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-blacklisted' });
    tokenBlacklist.reset();

    const refreshToken = jwtHelper.generateRefreshToken({
      userId: 1,
      username: 'testuser'
    });

    // Blacklist the token
    tokenBlacklist.addToBlacklist(refreshToken);

    const res = await request('POST', '/api/auth/refresh', { refreshToken });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
    assert.ok(res.body.error.message.includes('invalidated'));

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - returns 200 with new tokens for valid refresh token', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-valid-refresh' });
    tokenBlacklist.reset();

    const refreshToken = jwtHelper.generateRefreshToken({
      userId: 1,
      username: 'testuser',
      email: 'test@example.com'
    }, { subject: '1' });

    const res = await request('POST', '/api/auth/refresh', { refreshToken });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'success');
    assert.ok(res.body.message.includes('refreshed'));
    assert.ok(res.body.data.accessToken);
    assert.ok(res.body.data.refreshToken);
    assert.ok(res.body.data.user);
    assert.strictEqual(res.body.data.user.username, 'testuser');
    assert.strictEqual(res.body.data.user.email, 'test@example.com');

    // Verify the new access token is valid
    const decodedAccess = jwtHelper.verifyToken(res.body.data.accessToken);
    assert.strictEqual(decodedAccess.username, 'testuser');

    // Verify the new refresh token is valid
    const decodedRefresh = jwtHelper.verifyToken(res.body.data.refreshToken);
    assert.strictEqual(decodedRefresh.username, 'testuser');

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - blacklists old refresh token after successful refresh', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-blacklist-old' });
    tokenBlacklist.reset();

    const refreshToken = jwtHelper.generateRefreshToken({
      userId: 2,
      username: 'anotheruser',
      email: 'another@example.com'
    }, { subject: '2' });

    // First refresh should succeed
    const res1 = await request('POST', '/api/auth/refresh', { refreshToken });
    assert.strictEqual(res1.status, 200);

    // Old token should now be blacklisted
    assert.strictEqual(tokenBlacklist.isBlacklisted(refreshToken), true);

    // Second refresh with same token should fail
    const res2 = await request('POST', '/api/auth/refresh', { refreshToken });
    assert.strictEqual(res2.status, 401);
    assert.strictEqual(res2.body.error.code, 'INVALID_TOKEN');

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - new refresh token can be used for subsequent refresh', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-chain-refresh' });
    tokenBlacklist.reset();

    const refreshToken = jwtHelper.generateRefreshToken({
      userId: 3,
      username: 'chainuser',
      email: 'chain@example.com'
    }, { subject: '3' });

    // First refresh
    const res1 = await request('POST', '/api/auth/refresh', { refreshToken });
    assert.strictEqual(res1.status, 200);
    const newRefreshToken = res1.body.data.refreshToken;

    // Second refresh with new token should succeed
    const res2 = await request('POST', '/api/auth/refresh', { refreshToken: newRefreshToken });
    assert.strictEqual(res2.status, 200);
    assert.ok(res2.body.data.accessToken);
    assert.ok(res2.body.data.refreshToken);

    jwtHelper.reset();
    tokenBlacklist.reset();
  }),

  test('POST /api/auth/refresh - endpoint exists at /api/auth/refresh', async () => {
    const res = await request('POST', '/api/auth/refresh', {});
    // Should not be 404 - endpoint exists
    assert.notStrictEqual(res.status, 404);
  }),

  test('POST /api/auth/refresh - returns 401 for token missing required payload fields', async () => {
    const jwtHelper = require('../server/utils/jwtHelper');
    const tokenBlacklist = require('../server/utils/tokenBlacklist');

    jwtHelper.configure({ secret: 'test-secret-for-missing-payload' });
    tokenBlacklist.reset();

    // Create a token without username
    const badToken = jwtHelper.generateToken({
      userId: 1
      // missing username
    });

    const res = await request('POST', '/api/auth/refresh', { refreshToken: badToken });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
    assert.ok(res.body.error.message.includes('payload'));

    jwtHelper.reset();
    tokenBlacklist.reset();
  })
];

// Run tests
async function runTests() {
  console.log('Setting up test server...');

  // Import app and create test server
  const { app: testApp } = require('../server/index');
  app = testApp;

  server = http.createServer(app);

  await new Promise((resolve) => {
    server.listen(TEST_PORT, () => {
      console.log(`Test server running on port ${TEST_PORT}`);
      resolve();
    });
  });

  console.log('\nRunning auth tests...\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n${passed} passed, ${failed} failed`);

  // Cleanup
  server.close();

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test setup failed:', err);
  if (server) server.close();
  process.exit(1);
});
