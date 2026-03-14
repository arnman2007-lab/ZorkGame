/**
 * Tests for CSRF Protection Middleware
 */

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
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertExists(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected value to exist, got ${value}`);
  }
}

// ─── Load module ──────────────────────────────────────────────────────────────

const {
  csrfMiddleware,
  createCsrfMiddleware,
  generateToken,
  safeCompare,
  parseCookies,
  getTokenFromCookie,
  setTokenCookie,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  SAFE_METHODS,
} = require('../server/middleware/csrfProtection');

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function mockRequest(options = {}) {
  return {
    method: options.method || 'GET',
    path: options.path || '/',
    headers: options.headers || {},
    cookies: options.cookies || undefined,
  };
}

function mockResponse() {
  const setCookieCalls = [];
  const res = {
    _status: null,
    _body: null,
    _headers: {},
    setCookieCalls,
    status(code) {
      this._status = code;
      return this;
    },
    json(body) {
      this._body = body;
      return this;
    },
    setHeader(name, value) {
      const key = name.toLowerCase();
      this._headers[key] = value;
      if (key === 'set-cookie') setCookieCalls.push(value);
    },
    getHeader(name) {
      return this._headers[name.toLowerCase()];
    },
  };
  return res;
}

function createNext() {
  let called = false;
  const fn = () => { called = true; };
  fn.wasCalled = () => called;
  return fn;
}

// ─── Unit Tests ───────────────────────────────────────────────────────────────

async function runTests() {
  console.log('CSRF Protection Middleware Tests\n');
  console.log('=================================\n');

  // === Module exports ===
  console.log('--- Module Export Tests ---\n');

  test('exports csrfMiddleware function', () => {
    assertEqual(typeof csrfMiddleware, 'function');
  });

  test('exports createCsrfMiddleware function', () => {
    assertEqual(typeof createCsrfMiddleware, 'function');
  });

  test('exports generateToken function', () => {
    assertEqual(typeof generateToken, 'function');
  });

  test('exports safeCompare function', () => {
    assertEqual(typeof safeCompare, 'function');
  });

  test('exports CSRF_COOKIE_NAME constant', () => {
    assertEqual(typeof CSRF_COOKIE_NAME, 'string');
    assertTrue(CSRF_COOKIE_NAME.length > 0);
  });

  test('exports CSRF_HEADER_NAME constant', () => {
    assertEqual(typeof CSRF_HEADER_NAME, 'string');
    assertTrue(CSRF_HEADER_NAME.length > 0);
  });

  test('exports SAFE_METHODS Set', () => {
    assertTrue(SAFE_METHODS instanceof Set);
    assertTrue(SAFE_METHODS.has('GET'));
    assertTrue(SAFE_METHODS.has('HEAD'));
    assertTrue(SAFE_METHODS.has('OPTIONS'));
    assertFalse(SAFE_METHODS.has('POST'));
    assertFalse(SAFE_METHODS.has('PUT'));
  });

  // === generateToken ===
  console.log('\n--- generateToken Tests ---\n');

  test('generateToken returns a non-empty string', () => {
    const token = generateToken();
    assertEqual(typeof token, 'string');
    assertTrue(token.length > 0, 'Token should not be empty');
  });

  test('generateToken returns a hex string of expected length', () => {
    const token = generateToken();
    // 32 bytes = 64 hex chars
    assertEqual(token.length, 64, 'Token should be 64 hex characters');
    assertTrue(/^[0-9a-f]+$/i.test(token), 'Token should be hex-encoded');
  });

  test('generateToken produces different tokens each call', () => {
    const t1 = generateToken();
    const t2 = generateToken();
    assertTrue(t1 !== t2, 'Tokens should be unique');
  });

  // === safeCompare ===
  console.log('\n--- safeCompare Tests ---\n');

  test('safeCompare returns true for identical strings', () => {
    assertTrue(safeCompare('abcdef', 'abcdef'));
  });

  test('safeCompare returns false for different strings of same length', () => {
    assertFalse(safeCompare('aaaaaa', 'bbbbbb'));
  });

  test('safeCompare returns false for strings of different lengths', () => {
    assertFalse(safeCompare('abc', 'abcd'));
  });

  test('safeCompare returns false when first argument is not a string', () => {
    assertFalse(safeCompare(null, 'abc'));
    assertFalse(safeCompare(undefined, 'abc'));
    assertFalse(safeCompare(123, 'abc'));
  });

  test('safeCompare returns false when second argument is not a string', () => {
    assertFalse(safeCompare('abc', null));
    assertFalse(safeCompare('abc', undefined));
  });

  test('safeCompare returns false for empty vs non-empty string', () => {
    assertFalse(safeCompare('', 'token'));
    assertFalse(safeCompare('token', ''));
  });

  test('safeCompare returns true for two empty strings', () => {
    assertTrue(safeCompare('', ''));
  });

  // === parseCookies ===
  console.log('\n--- parseCookies Tests ---\n');

  test('parseCookies parses a single cookie', () => {
    const result = parseCookies('name=value');
    assertEqual(result['name'], 'value');
  });

  test('parseCookies parses multiple cookies', () => {
    const result = parseCookies('a=1; b=2; c=3');
    assertEqual(result['a'], '1');
    assertEqual(result['b'], '2');
    assertEqual(result['c'], '3');
  });

  test('parseCookies handles cookie values with equals signs', () => {
    const result = parseCookies('token=abc=def');
    assertEqual(result['token'], 'abc=def');
  });

  test('parseCookies returns empty object for empty header', () => {
    const result = parseCookies('');
    assertEqual(Object.keys(result).length, 0);
  });

  test('parseCookies returns empty object for null/undefined header', () => {
    assertEqual(Object.keys(parseCookies(null)).length, 0);
    assertEqual(Object.keys(parseCookies(undefined)).length, 0);
  });

  test('parseCookies trims whitespace around names', () => {
    const result = parseCookies('  foo  =bar');
    assertExists(result['foo'], 'should find trimmed key');
  });

  // === getTokenFromCookie ===
  console.log('\n--- getTokenFromCookie Tests ---\n');

  test('getTokenFromCookie reads from req.cookies if present', () => {
    const req = mockRequest({
      cookies: { [CSRF_COOKIE_NAME]: 'mytoken' },
    });
    const token = getTokenFromCookie(req);
    assertEqual(token, 'mytoken');
  });

  test('getTokenFromCookie reads from raw Cookie header when req.cookies absent', () => {
    const req = mockRequest({
      headers: { cookie: `${CSRF_COOKIE_NAME}=rawtoken` },
    });
    const token = getTokenFromCookie(req);
    assertEqual(token, 'rawtoken');
  });

  test('getTokenFromCookie returns undefined when cookie absent', () => {
    const req = mockRequest({});
    const token = getTokenFromCookie(req);
    assertEqual(token, undefined);
  });

  // === csrfMiddleware — token issuance ===
  console.log('\n--- csrfMiddleware Token Issuance Tests ---\n');

  test('GET with no cookie sets a CSRF cookie', () => {
    const req = mockRequest({ method: 'GET' });
    const res = mockResponse();
    const next = createNext();

    csrfMiddleware(req, res, next);

    assertTrue(next.wasCalled(), 'next should be called');
    assertEqual(res.setCookieCalls.length, 1, 'Should set one cookie');
    assertTrue(res.setCookieCalls[0].includes(CSRF_COOKIE_NAME), 'Cookie header should contain CSRF cookie name');
  });

  test('GET with no cookie attaches csrfToken to request', () => {
    const req = mockRequest({ method: 'GET' });
    const res = mockResponse();
    const next = createNext();

    csrfMiddleware(req, res, next);

    assertExists(req.csrfToken, 'csrfToken should be attached to req');
    assertTrue(req.csrfToken.length === 64, 'Token should be 64 chars');
  });

  test('GET with existing cookie does not overwrite cookie', () => {
    const token = generateToken();
    const req = mockRequest({
      method: 'GET',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
    });
    const res = mockResponse();
    const next = createNext();

    csrfMiddleware(req, res, next);

    assertTrue(next.wasCalled());
    assertEqual(res.setCookieCalls.length, 0, 'Should not reset existing cookie');
    assertEqual(req.csrfToken, token, 'Should use existing token');
  });

  // === csrfMiddleware — safe methods ===
  console.log('\n--- csrfMiddleware Safe Method Tests ---\n');

  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    test(`${method} request passes without CSRF header`, () => {
      const token = generateToken();
      const req = mockRequest({
        method,
        headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
      });
      const res = mockResponse();
      const next = createNext();

      csrfMiddleware(req, res, next);

      assertTrue(next.wasCalled(), `next should be called for ${method}`);
      assertEqual(res._status, null, 'Should not set an error status');
    });
  }

  // === csrfMiddleware — unsafe methods ===
  console.log('\n--- csrfMiddleware Unsafe Method Tests ---\n');

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    test(`${method} request rejected when CSRF header missing`, () => {
      const token = generateToken();
      const req = mockRequest({
        method,
        headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
      });
      const res = mockResponse();
      const next = createNext();

      csrfMiddleware(req, res, next);

      assertFalse(next.wasCalled(), `next should NOT be called for ${method} without CSRF header`);
      assertEqual(res._status, 403);
      assertEqual(res._body.code, 'CSRF_TOKEN_MISSING');
    });

    test(`${method} request rejected when CSRF header does not match cookie`, () => {
      const token = generateToken();
      const req = mockRequest({
        method,
        headers: {
          cookie: `${CSRF_COOKIE_NAME}=${token}`,
          [CSRF_HEADER_NAME]: generateToken(), // different token
        },
      });
      const res = mockResponse();
      const next = createNext();

      csrfMiddleware(req, res, next);

      assertFalse(next.wasCalled());
      assertEqual(res._status, 403);
      assertEqual(res._body.code, 'CSRF_TOKEN_INVALID');
    });

    test(`${method} request passes when CSRF header matches cookie`, () => {
      const token = generateToken();
      const req = mockRequest({
        method,
        headers: {
          cookie: `${CSRF_COOKIE_NAME}=${token}`,
          [CSRF_HEADER_NAME]: token,
        },
      });
      const res = mockResponse();
      const next = createNext();

      csrfMiddleware(req, res, next);

      assertTrue(next.wasCalled(), `next should be called for valid ${method}`);
      assertEqual(res._status, null, 'Should not set an error status');
    });
  }

  test('POST rejected when no cookie exists (cannot validate)', () => {
    const req = mockRequest({
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: generateToken(),
      },
    });
    const res = mockResponse();
    const next = createNext();

    csrfMiddleware(req, res, next);

    // A new cookie is set, but the header won't match it
    assertFalse(next.wasCalled(), 'Should reject POST with mismatched new token');
    assertEqual(res._status, 403);
  });

  test('POST rejected with empty CSRF header', () => {
    const token = generateToken();
    const req = mockRequest({
      method: 'POST',
      headers: {
        cookie: `${CSRF_COOKIE_NAME}=${token}`,
        [CSRF_HEADER_NAME]: '',
      },
    });
    const res = mockResponse();
    const next = createNext();

    csrfMiddleware(req, res, next);

    assertFalse(next.wasCalled());
    assertEqual(res._status, 403);
  });

  // === createCsrfMiddleware — path ignoring ===
  console.log('\n--- createCsrfMiddleware Path Ignore Tests ---\n');

  test('ignorePaths skips validation for excluded paths', () => {
    const middleware = createCsrfMiddleware({ ignorePaths: ['/webhooks'] });
    const token = generateToken();
    const req = mockRequest({
      method: 'POST',
      path: '/webhooks/github',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
      // No CSRF header — would normally be rejected
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled(), 'Ignored path should pass through without CSRF validation');
  });

  test('ignorePaths still validates non-excluded paths', () => {
    const middleware = createCsrfMiddleware({ ignorePaths: ['/webhooks'] });
    const token = generateToken();
    const req = mockRequest({
      method: 'POST',
      path: '/api/characters',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
      // No CSRF header
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertFalse(next.wasCalled(), 'Non-ignored path should still require CSRF token');
    assertEqual(res._status, 403);
  });

  test('createCsrfMiddleware with no options validates all paths', () => {
    const middleware = createCsrfMiddleware();
    const token = generateToken();
    const req = mockRequest({
      method: 'POST',
      path: '/api/auth/login',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
      // No CSRF header
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertFalse(next.wasCalled());
    assertEqual(res._status, 403);
  });

  test('createCsrfMiddleware valid request passes all paths', () => {
    const middleware = createCsrfMiddleware();
    const token = generateToken();
    const req = mockRequest({
      method: 'POST',
      path: '/api/auth/login',
      headers: {
        cookie: `${CSRF_COOKIE_NAME}=${token}`,
        [CSRF_HEADER_NAME]: token,
      },
    });
    const res = mockResponse();
    const next = createNext();

    middleware(req, res, next);

    assertTrue(next.wasCalled());
  });

  // === Integration with express via http ===
  console.log('\n--- Integration Tests ---\n');

  const http = require('http');
  const express = require('express');

  const TEST_PORT = 3996;

  function makeRequest(options, body = null) {
    return new Promise((resolve, reject) => {
      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          let json;
          try { json = JSON.parse(data); } catch { json = data; }
          resolve({ statusCode: res.statusCode, body: json, headers: res.headers });
        });
      });
      req.on('error', reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  }

  const app = express();
  app.use(express.json());
  app.use(csrfMiddleware);

  app.get('/data', (req, res) => res.json({ ok: true, csrfToken: req.csrfToken }));
  app.post('/data', (req, res) => res.json({ ok: true }));

  let srv;
  await new Promise(resolve => {
    srv = app.listen(TEST_PORT, resolve);
  });

  try {
    await asyncTest('GET /data returns CSRF cookie and token in response', async () => {
      const response = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'GET',
      });

      assertEqual(response.statusCode, 200);
      assertTrue(response.body.ok);
      assertExists(response.body.csrfToken, 'csrfToken should be set');

      const setCookie = response.headers['set-cookie'];
      assertExists(setCookie, 'Set-Cookie header should be present');
      const cookieStr = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
      assertTrue(cookieStr.includes(CSRF_COOKIE_NAME), 'Cookie header should contain CSRF token');
    });

    await asyncTest('POST /data rejected without CSRF header', async () => {
      // First get a CSRF token via GET
      const getResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'GET',
      });

      const setCookieHeader = getResp.headers['set-cookie'];
      const cookieStr = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
      const cookieKV = cookieStr.split(';')[0]; // e.g. csrf_token=abc123

      const postResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookieKV,
          // No X-CSRF-Token header
        },
      }, {});

      assertEqual(postResp.statusCode, 403);
      assertEqual(postResp.body.code, 'CSRF_TOKEN_MISSING');
    });

    await asyncTest('POST /data passes with matching CSRF header', async () => {
      // First get a CSRF token via GET
      const getResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'GET',
      });

      const csrfToken = getResp.body.csrfToken;
      const setCookieHeader = getResp.headers['set-cookie'];
      const cookieStr = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
      const cookieKV = cookieStr.split(';')[0];

      const postResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookieKV,
          [CSRF_HEADER_NAME]: csrfToken,
        },
      }, {});

      assertEqual(postResp.statusCode, 200);
      assertTrue(postResp.body.ok);
    });

    await asyncTest('POST /data rejected with wrong CSRF header value', async () => {
      const getResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'GET',
      });

      const setCookieHeader = getResp.headers['set-cookie'];
      const cookieStr = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
      const cookieKV = cookieStr.split(';')[0];

      const postResp = await makeRequest({
        hostname: 'localhost',
        port: TEST_PORT,
        path: '/data',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookieKV,
          [CSRF_HEADER_NAME]: generateToken(), // wrong token
        },
      }, {});

      assertEqual(postResp.statusCode, 403);
      assertEqual(postResp.body.code, 'CSRF_TOKEN_INVALID');
    });

  } finally {
    await new Promise(resolve => srv.close(resolve));
    console.log('Test server closed');
  }

  // Summary
  console.log('\n=================================');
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
