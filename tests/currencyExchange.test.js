/**
 * Tests for Currency Exchange Endpoint
 * Tests the /api/currency routes (exchange, rates, convert)
 */

const http = require('http');
const assert = require('assert');

const TEST_PORT = 3997;
let server;
let app;

// Mock JWT token and user data
const TEST_USER_ID = 1;
const TEST_CHARACTER_ID = 10;
const TEST_CHARACTER = {
  id: TEST_CHARACTER_ID,
  user_id: TEST_USER_ID,
  name: 'TestHero',
  currency_copper: 25000 // 2g 50s 0c
};

// Mock database
const mockDb = {
  query: async (sql, params) => {
    if (sql.includes('SELECT') && sql.includes('characters') && sql.includes('WHERE id')) {
      const charId = params[0];
      if (charId === TEST_CHARACTER_ID) {
        return [{ ...TEST_CHARACTER }];
      }
      if (charId === 999) {
        return []; // Not found
      }
      if (charId === 20) {
        // Character belonging to another user
        return [{ id: 20, user_id: 999, name: 'OtherPlayer', currency_copper: 5000 }];
      }
      return [];
    }
    return [];
  }
};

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

// Mock the auth middleware for testing
function setupMockAuth() {
  // Override authenticate middleware by injecting user into app
  const originalAuthenticate = require('../server/middleware/authMiddleware').authenticate;

  // Monkey-patch for testing: bypass JWT verification
  const authMiddleware = require('../server/middleware/authMiddleware');
  authMiddleware._originalAuthenticate = authMiddleware.authenticate;
  authMiddleware.authenticate = (req, res, next) => {
    if (req.headers['x-test-user-id']) {
      req.user = {
        id: parseInt(req.headers['x-test-user-id'], 10),
        userId: parseInt(req.headers['x-test-user-id'], 10),
        username: 'testuser',
        email: 'test@example.com',
        role: 'user'
      };
      req.token = { sub: parseInt(req.headers['x-test-user-id'], 10) };
      return next();
    }
    // Fall through to real auth if no test header
    return originalAuthenticate(req, res, next);
  };
}

function restoreAuth() {
  const authMiddleware = require('../server/middleware/authMiddleware');
  if (authMiddleware._originalAuthenticate) {
    authMiddleware.authenticate = authMiddleware._originalAuthenticate;
    delete authMiddleware._originalAuthenticate;
  }
}

// Auth header helper
function authHeaders(userId) {
  return { 'x-test-user-id': String(userId || TEST_USER_ID) };
}

// Test suite
const tests = [
  // ============================================
  // GET /api/currency/rates - Exchange Rates
  // ============================================

  test('GET /api/currency/rates - returns exchange rates', async () => {
    const res = await request('GET', '/api/currency/rates');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'success');
    assert.ok(res.body.data.rates);
    assert.strictEqual(res.body.data.rates.copperPerSilver, 100);
    assert.strictEqual(res.body.data.rates.copperPerGold, 10000);
    assert.strictEqual(res.body.data.rates.silverPerGold, 100);
  }),

  test('GET /api/currency/rates - includes conversion examples', async () => {
    const res = await request('GET', '/api/currency/rates');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.conversions);
    assert.ok(res.body.data.conversions['1 gold']);
    assert.ok(res.body.data.conversions['1 silver']);
    assert.ok(res.body.data.conversions['1 copper']);
  }),

  // ============================================
  // GET /api/currency/convert - Currency Conversion
  // ============================================

  test('GET /api/currency/convert - converts gold to copper', async () => {
    const res = await request('GET', '/api/currency/convert?amount=2&from=gold&to=copper');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'success');
    assert.strictEqual(res.body.data.from.amount, 2);
    assert.strictEqual(res.body.data.from.currency, 'gold');
    assert.strictEqual(res.body.data.to.amount, 20000);
    assert.strictEqual(res.body.data.to.currency, 'copper');
    assert.strictEqual(res.body.data.to.remainder, 0);
  }),

  test('GET /api/currency/convert - converts copper to gold with remainder', async () => {
    const res = await request('GET', '/api/currency/convert?amount=15000&from=copper&to=gold');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.to.amount, 1);
    assert.strictEqual(res.body.data.to.remainder, 5000);
  }),

  test('GET /api/currency/convert - converts silver to gold', async () => {
    const res = await request('GET', '/api/currency/convert?amount=250&from=silver&to=gold');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.to.amount, 2);
    assert.strictEqual(res.body.data.to.remainder, 5000); // 50 silver remainder in copper
  }),

  test('GET /api/currency/convert - converts gold to silver', async () => {
    const res = await request('GET', '/api/currency/convert?amount=3&from=gold&to=silver');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.to.amount, 300);
    assert.strictEqual(res.body.data.to.remainder, 0);
  }),

  test('GET /api/currency/convert - returns 400 for missing params', async () => {
    const res = await request('GET', '/api/currency/convert?amount=10&from=gold');
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'MISSING_FIELD');
  }),

  test('GET /api/currency/convert - returns 400 for invalid amount', async () => {
    const res = await request('GET', '/api/currency/convert?amount=abc&from=gold&to=copper');
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/currency/convert - returns 400 for negative amount', async () => {
    const res = await request('GET', '/api/currency/convert?amount=-5&from=gold&to=copper');
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/currency/convert - returns 400 for invalid currency type', async () => {
    const res = await request('GET', '/api/currency/convert?amount=10&from=platinum&to=copper');
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  // ============================================
  // POST /api/currency/exchange - Exchange Endpoint
  // ============================================

  test('POST /api/currency/exchange - rejects request without auth', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    });
    // Without auth, expect either 401 (no token) or 503 (JWT not configured in test env)
    assert.ok(res.status === 401 || res.status === 503,
      `Expected 401 or 503, got ${res.status}`);
    // 4xx uses 'fail', 5xx uses 'error'
    assert.ok(res.body.status === 'fail' || res.body.status === 'error',
      `Expected fail or error status, got ${res.body.status}`);
    assert.ok(res.status !== 200, 'Should not return 200 without authentication');
  }),

  test('POST /api/currency/exchange - returns 400 for missing characterId', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'MISSING_FIELD');
  }),

  test('POST /api/currency/exchange - returns 400 for missing amount', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'MISSING_FIELD');
  }),

  test('POST /api/currency/exchange - returns 400 for missing fromCurrency', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'MISSING_FIELD');
  }),

  test('POST /api/currency/exchange - returns 400 for missing toCurrency', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'MISSING_FIELD');
  }),

  test('POST /api/currency/exchange - returns 400 for invalid characterId', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: 'abc',
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for non-integer amount', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 1.5,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for zero amount', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 0,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for negative amount', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: -10,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for invalid fromCurrency', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'platinum',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for invalid toCurrency', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'diamond'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 400 for same currency', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'gold',
      toCurrency: 'gold'
    }, authHeaders());
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/currency/exchange - returns 404 for unknown character', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: 999,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 404);
  }),

  test('POST /api/currency/exchange - returns 403 for other users character', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: 20,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 403);
  }),

  test('POST /api/currency/exchange - successfully converts copper to silver', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 500,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'success');
    assert.strictEqual(res.body.data.exchange.from.amount, 500);
    assert.strictEqual(res.body.data.exchange.from.currency, 'copper');
    assert.strictEqual(res.body.data.exchange.to.amount, 5);
    assert.strictEqual(res.body.data.exchange.to.currency, 'silver');
    assert.strictEqual(res.body.data.exchange.to.remainder, 0);
    assert.strictEqual(res.body.data.exchange.totalCopper, 500);
  }),

  test('POST /api/currency/exchange - successfully converts gold to copper', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 2,
      fromCurrency: 'gold',
      toCurrency: 'copper'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.exchange.to.amount, 20000);
    assert.strictEqual(res.body.data.exchange.to.currency, 'copper');
    assert.strictEqual(res.body.data.exchange.totalCopper, 20000);
  }),

  test('POST /api/currency/exchange - handles remainder in conversion', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 150,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.exchange.to.amount, 1);
    assert.strictEqual(res.body.data.exchange.to.remainder, 50);
    assert.ok(res.body.data.exchange.to.remainderFormatted);
  }),

  test('POST /api/currency/exchange - returns balance info', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.balance);
    assert.strictEqual(res.body.data.balance.current, 25000);
    assert.ok(res.body.data.balance.formatted);
  }),

  test('POST /api/currency/exchange - returns rates info', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.rates);
    assert.strictEqual(res.body.data.rates.copperPerSilver, 100);
  }),

  test('POST /api/currency/exchange - returns character info', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'copper',
      toCurrency: 'silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.characterId, TEST_CHARACTER_ID);
    assert.strictEqual(res.body.data.characterName, 'TestHero');
  }),

  test('POST /api/currency/exchange - returns 422 for insufficient funds', async () => {
    // Character has 25000 copper (2.5 gold). Try to exchange 3 gold.
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 3,
      fromCurrency: 'gold',
      toCurrency: 'copper'
    }, authHeaders());
    assert.strictEqual(res.status, 422);
    assert.strictEqual(res.body.error.code, 'INSUFFICIENT_FUNDS');
    assert.ok(res.body.error.details);
    assert.ok(res.body.error.details.shortfall > 0);
  }),

  test('POST /api/currency/exchange - silver to gold conversion', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 50,
      fromCurrency: 'silver',
      toCurrency: 'gold'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.exchange.from.amount, 50);
    assert.strictEqual(res.body.data.exchange.from.currency, 'silver');
    // 50 silver = 5000 copper = 0 gold with 5000 copper remainder
    assert.strictEqual(res.body.data.exchange.to.amount, 0);
    assert.strictEqual(res.body.data.exchange.to.remainder, 5000);
  }),

  test('POST /api/currency/exchange - exact gold conversion from silver', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'silver',
      toCurrency: 'gold'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.exchange.to.amount, 1);
    assert.strictEqual(res.body.data.exchange.to.remainder, 0);
    assert.strictEqual(res.body.data.exchange.to.remainderFormatted, null);
  }),

  test('POST /api/currency/exchange - case insensitive currency types', async () => {
    const res = await request('POST', '/api/currency/exchange', {
      characterId: TEST_CHARACTER_ID,
      amount: 100,
      fromCurrency: 'COPPER',
      toCurrency: 'Silver'
    }, authHeaders());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.exchange.from.currency, 'copper');
    assert.strictEqual(res.body.data.exchange.to.currency, 'silver');
  }),
];

// Run tests
console.log('\n=== Currency Exchange Endpoint Tests ===\n');

if (require.main === module) {
  // Set up mock auth before loading the app
  setupMockAuth();

  const { app: appModule } = require('../server/index');
  app = appModule;

  // Inject mock database
  app.locals.db = mockDb;

  server = app.listen(TEST_PORT, async () => {
    try {
      for (const t of tests) {
        await t();
      }
    } finally {
      restoreAuth();
      delete app.locals.db;
      server.close();
      console.log(`\nTests: ${passed} passed, ${failed} failed`);
      process.exit(failed > 0 ? 1 : 0);
    }
  });
}
