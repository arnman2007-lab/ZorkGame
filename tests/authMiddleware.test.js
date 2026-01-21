/**
 * Tests for Authentication Middleware
 */

const http = require('http');

// Test utilities
let testCount = 0;
let passCount = 0;
let failCount = 0;

function test(name, fn) {
  testCount++;
  try {
    fn();
    passCount++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failCount++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

async function asyncTest(name, fn) {
  testCount++;
  try {
    await fn();
    passCount++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failCount++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertExists(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected value to exist, got ${value}`);
  }
}

function assertNotExists(value, message = '') {
  if (value !== undefined && value !== null) {
    throw new Error(`${message} Expected value to not exist, got ${value}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

// HTTP request helper
function makeRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ statusCode: res.statusCode, body: json, headers: res.headers });
        } catch (e) {
          resolve({ statusCode: res.statusCode, body: data, headers: res.headers });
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

async function runTests() {
  console.log('Authentication Middleware Tests\n');
  console.log('================================\n');

  // Clear require cache for fresh imports
  delete require.cache[require.resolve('../server/middleware/authMiddleware')];
  delete require.cache[require.resolve('../server/utils/jwtHelper')];

  const {
    authenticate,
    authenticateOptional,
    requireAuthorization,
    requireOwnership
  } = require('../server/middleware/authMiddleware');

  const jwtHelper = require('../server/utils/jwtHelper');
  const { responseFormatterMiddleware } = require('../server/utils/responseFormatter');

  // Configure JWT helper for testing
  const TEST_SECRET = 'test-secret-for-middleware-tests';
  jwtHelper.configure({ secret: TEST_SECRET });

  // === Module Export Tests ===
  console.log('\n--- Module Export Tests ---\n');

  test('exports authenticate function', () => {
    assertEqual(typeof authenticate, 'function');
  });

  test('exports authenticateOptional function', () => {
    assertEqual(typeof authenticateOptional, 'function');
  });

  test('exports requireAuthorization function', () => {
    assertEqual(typeof requireAuthorization, 'function');
  });

  test('exports requireOwnership function', () => {
    assertEqual(typeof requireOwnership, 'function');
  });

  // === Unit Tests with Mock Request/Response ===
  console.log('\n--- Unit Tests (Mock Request/Response) ---\n');

  // Helper to create mock request
  function mockRequest(options = {}) {
    return {
      headers: options.headers || {},
      params: options.params || {},
      user: options.user || undefined,
      token: options.token || undefined
    };
  }

  // Helper to create mock response
  function mockResponse() {
    const res = {
      statusCode: null,
      body: null,
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(body) {
        this.body = body;
        return this;
      },
      error: function(message, options = {}, statusCode = 500) {
        this.statusCode = statusCode;
        this.body = {
          status: statusCode >= 500 ? 'error' : 'fail',
          error: {
            message,
            code: options.code || 'ERROR',
            ...(options.details ? { details: options.details } : {})
          }
        };
        return this;
      }
    };
    return res;
  }

  // Helper to track if next was called
  function createNext() {
    let called = false;
    const next = () => { called = true; };
    next.wasCalled = () => called;
    return next;
  }

  test('authenticate rejects request without Authorization header', () => {
    const req = mockRequest({});
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'UNAUTHORIZED');
    assertTrue(!next.wasCalled(), 'next should not be called');
  });

  test('authenticate rejects request with empty Authorization header', () => {
    const req = mockRequest({ headers: { authorization: '' } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'UNAUTHORIZED');
    assertTrue(!next.wasCalled());
  });

  test('authenticate rejects request with invalid Authorization format', () => {
    const req = mockRequest({ headers: { authorization: 'InvalidFormat' } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'UNAUTHORIZED');
    assertTrue(!next.wasCalled());
  });

  test('authenticate rejects request with invalid token', () => {
    const req = mockRequest({ headers: { authorization: 'Bearer invalid.token.here' } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'INVALID_TOKEN');
    assertTrue(!next.wasCalled());
  });

  test('authenticate accepts valid token and attaches user to request', () => {
    const user = { id: 123, username: 'testuser', email: 'test@example.com' };
    const token = jwtHelper.generateUserToken(user);
    const req = mockRequest({ headers: { authorization: `Bearer ${token}` } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertTrue(next.wasCalled(), 'next should be called');
    assertExists(req.user, 'user should be attached to request');
    assertEqual(req.user.userId, 123);
    assertEqual(req.user.username, 'testuser');
    assertEqual(req.user.email, 'test@example.com');
    assertExists(req.token, 'token should be attached to request');
  });

  test('authenticate accepts valid token without Bearer prefix', () => {
    const user = { id: 456, username: 'anotheruser', email: 'another@example.com' };
    const token = jwtHelper.generateUserToken(user);
    const req = mockRequest({ headers: { authorization: token } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertTrue(next.wasCalled());
    assertEqual(req.user.userId, 456);
    assertEqual(req.user.username, 'anotheruser');
  });

  await asyncTest('authenticate rejects expired token', async () => {
    const user = { id: 789, username: 'expireduser', email: 'expired@example.com' };
    // Generate token that expires in 1ms
    const token = jwtHelper.generateUserToken(user, { expiresIn: '1ms' });

    // Wait for token to expire
    await new Promise(resolve => setTimeout(resolve, 10));

    const req = mockRequest({ headers: { authorization: `Bearer ${token}` } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'TOKEN_EXPIRED');
    assertExists(res.body.error.details, 'should include details');
    assertExists(res.body.error.details.expiredAt, 'should include expiredAt');
    assertTrue(!next.wasCalled());
  });

  // === Optional Authentication Tests ===
  console.log('\n--- Optional Authentication Tests ---\n');

  test('authenticateOptional proceeds without header', () => {
    const req = mockRequest({});
    const res = mockResponse();
    const next = createNext();

    authenticateOptional(req, res, next);

    assertTrue(next.wasCalled(), 'next should be called');
    assertEqual(req.user, null, 'user should be null');
    assertEqual(req.token, null, 'token should be null');
  });

  test('authenticateOptional proceeds with invalid token', () => {
    const req = mockRequest({ headers: { authorization: 'Bearer invalid.token' } });
    const res = mockResponse();
    const next = createNext();

    authenticateOptional(req, res, next);

    assertTrue(next.wasCalled(), 'next should be called even with invalid token');
    assertEqual(req.user, null);
    assertEqual(req.token, null);
  });

  test('authenticateOptional attaches user with valid token', () => {
    const user = { id: 999, username: 'optionaluser', email: 'optional@example.com' };
    const token = jwtHelper.generateUserToken(user);
    const req = mockRequest({ headers: { authorization: `Bearer ${token}` } });
    const res = mockResponse();
    const next = createNext();

    authenticateOptional(req, res, next);

    assertTrue(next.wasCalled());
    assertExists(req.user);
    assertEqual(req.user.userId, 999);
    assertEqual(req.user.username, 'optionaluser');
  });

  await asyncTest('authenticateOptional proceeds without user on expired token', async () => {
    const user = { id: 111, username: 'expuser', email: 'exp@example.com' };
    const token = jwtHelper.generateUserToken(user, { expiresIn: '1ms' });

    await new Promise(resolve => setTimeout(resolve, 10));

    const req = mockRequest({ headers: { authorization: `Bearer ${token}` } });
    const res = mockResponse();
    const next = createNext();

    authenticateOptional(req, res, next);

    assertTrue(next.wasCalled(), 'next should still be called');
    assertEqual(req.user, null, 'user should be null for expired token');
    assertEqual(req.token, null);
  });

  // === Authorization Tests ===
  console.log('\n--- Authorization Tests ---\n');

  test('requireAuthorization rejects unauthenticated request', () => {
    const middleware = requireAuthorization(() => true);
    const req = mockRequest({});
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertEqual(res.statusCode, 401);
    assertEqual(res.body.error.code, 'UNAUTHORIZED');
    assertTrue(!next.wasCalled());
  });

  test('requireAuthorization allows when check returns true', () => {
    const middleware = requireAuthorization(() => true);
    const req = mockRequest({ user: { id: 1, username: 'test' } });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled());
  });

  test('requireAuthorization denies when check returns false', () => {
    const middleware = requireAuthorization(() => false, 'Custom denied message');
    const req = mockRequest({ user: { id: 1, username: 'test' } });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertEqual(res.statusCode, 403);
    assertEqual(res.body.error.code, 'FORBIDDEN');
    assertEqual(res.body.error.message, 'Custom denied message');
    assertTrue(!next.wasCalled());
  });

  test('requireAuthorization passes request to check function', () => {
    let receivedReq = null;
    const middleware = requireAuthorization((req) => {
      receivedReq = req;
      return req.user.role === 'admin';
    });

    const req = mockRequest({ user: { id: 1, username: 'admin', role: 'admin' } });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertExists(receivedReq);
    assertEqual(receivedReq.user.role, 'admin');
    assertTrue(next.wasCalled());
  });

  test('requireAuthorization handles check function throwing error', () => {
    const middleware = requireAuthorization(() => {
      throw new Error('Check failed');
    });

    const req = mockRequest({ user: { id: 1, username: 'test' } });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertEqual(res.statusCode, 500);
    assertEqual(res.body.error.code, 'INTERNAL_ERROR');
    assertTrue(!next.wasCalled());
  });

  // === Ownership Tests ===
  console.log('\n--- Ownership Tests ---\n');

  test('requireOwnership allows when user owns resource', () => {
    const middleware = requireOwnership('userId');
    const req = mockRequest({
      user: { id: 123, username: 'owner' },
      params: { userId: '123' }
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled());
  });

  test('requireOwnership denies when user does not own resource', () => {
    const middleware = requireOwnership('userId');
    const req = mockRequest({
      user: { id: 123, username: 'notowner' },
      params: { userId: '456' }
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertEqual(res.statusCode, 403);
    assertEqual(res.body.error.code, 'FORBIDDEN');
    assertTrue(!next.wasCalled());
  });

  test('requireOwnership works with custom param name', () => {
    const middleware = requireOwnership('ownerId');
    const req = mockRequest({
      user: { id: 789, username: 'owner' },
      params: { ownerId: '789' }
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled());
  });

  test('requireOwnership handles numeric vs string comparison', () => {
    const middleware = requireOwnership('userId');
    const req = mockRequest({
      user: { id: 42, username: 'user' },
      params: { userId: 42 } // Numeric param
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled(), 'Should handle numeric comparison');
  });

  // === Integration Tests with Express Server ===
  console.log('\n--- Integration Tests (Express Server) ---\n');

  const express = require('express');
  const TEST_PORT = 3995;

  let server;
  let app;

  // Create test server
  app = express();
  app.use(express.json());
  app.use(responseFormatterMiddleware);

  // Test routes
  app.get('/protected', authenticate, (req, res) => {
    res.success({ userId: req.user.userId, username: req.user.username });
  });

  app.get('/optional', authenticateOptional, (req, res) => {
    if (req.user) {
      res.success({ authenticated: true, userId: req.user.userId });
    } else {
      res.success({ authenticated: false });
    }
  });

  app.get('/admin-only', authenticate, requireAuthorization((req) => req.user.role === 'admin'), (req, res) => {
    res.success({ message: 'Admin access granted' });
  });

  app.get('/users/:userId/profile', authenticate, requireOwnership('userId'), (req, res) => {
    res.success({ message: 'Your profile', userId: req.params.userId });
  });

  // Start server
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`Test server started on port ${TEST_PORT}`);
      resolve();
    });
  });

  try {
    await asyncTest('protected route rejects request without token', async () => {
      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/protected',
        method: 'GET'
      });

      assertEqual(response.statusCode, 401);
      assertEqual(response.body.error.code, 'UNAUTHORIZED');
    });

    await asyncTest('protected route accepts valid token', async () => {
      const user = { id: 100, username: 'protecteduser', email: 'protected@example.com' };
      const token = jwtHelper.generateUserToken(user);

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/protected',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 200);
      assertEqual(response.body.data.userId, 100);
      assertEqual(response.body.data.username, 'protecteduser');
    });

    await asyncTest('optional route works without token', async () => {
      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/optional',
        method: 'GET'
      });

      assertEqual(response.statusCode, 200);
      assertEqual(response.body.data.authenticated, false);
    });

    await asyncTest('optional route includes user with valid token', async () => {
      const user = { id: 200, username: 'optuser', email: 'opt@example.com' };
      const token = jwtHelper.generateUserToken(user);

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/optional',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 200);
      assertEqual(response.body.data.authenticated, true);
      assertEqual(response.body.data.userId, 200);
    });

    await asyncTest('admin route denies non-admin user', async () => {
      const user = { id: 300, username: 'regularuser', email: 'regular@example.com' };
      const token = jwtHelper.generateUserToken(user);

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/admin-only',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 403);
      assertEqual(response.body.error.code, 'FORBIDDEN');
    });

    await asyncTest('admin route allows admin user', async () => {
      const user = { id: 400, username: 'adminuser', email: 'admin@example.com' };
      const token = jwtHelper.generateUserToken(user, { additionalClaims: { role: 'admin' } });

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/admin-only',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 200);
      assertEqual(response.body.data.message, 'Admin access granted');
    });

    await asyncTest('ownership route allows owner', async () => {
      const user = { id: 500, username: 'owner', email: 'owner@example.com' };
      const token = jwtHelper.generateUserToken(user);

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/users/500/profile',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 200);
      assertEqual(response.body.data.message, 'Your profile');
    });

    await asyncTest('ownership route denies non-owner', async () => {
      const user = { id: 500, username: 'notowner', email: 'notowner@example.com' };
      const token = jwtHelper.generateUserToken(user);

      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/users/600/profile',
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      assertEqual(response.statusCode, 403);
      assertEqual(response.body.error.code, 'FORBIDDEN');
    });

    await asyncTest('protected route handles malformed token', async () => {
      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/protected',
        method: 'GET',
        headers: { 'Authorization': 'Bearer not.a.valid.jwt.token' }
      });

      assertEqual(response.statusCode, 401);
      assertTrue(
        response.body.error.code === 'INVALID_TOKEN' || response.body.error.code === 'UNAUTHORIZED',
        'Should return INVALID_TOKEN or UNAUTHORIZED'
      );
    });

  } finally {
    // Close server
    await new Promise((resolve) => server.close(resolve));
    console.log('Test server closed');
  }

  // Reset JWT helper
  jwtHelper.reset();

  // === JWT Not Configured Tests ===
  console.log('\n--- JWT Not Configured Tests ---\n');

  test('authenticate returns 503 when JWT not configured', () => {
    // JWT helper is now reset (not configured)
    const req = mockRequest({ headers: { authorization: 'Bearer sometoken' } });
    const res = mockResponse();
    const next = createNext();

    authenticate(req, res, next);

    assertEqual(res.statusCode, 503);
    assertEqual(res.body.error.code, 'SERVICE_UNAVAILABLE');
    assertTrue(!next.wasCalled());
  });

  test('authenticateOptional proceeds without user when JWT not configured', () => {
    const req = mockRequest({ headers: { authorization: 'Bearer sometoken' } });
    const res = mockResponse();
    const next = createNext();

    authenticateOptional(req, res, next);

    assertTrue(next.wasCalled());
    assertEqual(req.user, null);
    assertEqual(req.token, null);
  });

  // Summary
  console.log('\n================================');
  console.log(`\nTests: ${testCount} | Passed: ${passCount} | Failed: ${failCount}`);

  if (failCount > 0) {
    console.log('\n❌ Some tests failed');
    process.exit(1);
  } else {
    console.log('\n✅ All tests passed');
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
