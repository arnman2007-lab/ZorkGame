const express = require('express');
const http = require('http');
const { generalLimiter, authLimiter, adminLimiter } = require('../server/middleware/rateLimiter');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    const result = fn();
    if (result && typeof result.then === 'function') {
      return result.then(() => {
        console.log(`  ✓ ${name}`);
        passed++;
      }).catch(err => {
        console.log(`  ✗ ${name}: ${err.message}`);
        failed++;
      });
    }
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}: ${err.message}`);
    failed++;
  }
  return Promise.resolve();
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function makeApp(limiter) {
  const app = express();
  app.use(limiter);
  app.get('/test', (req, res) => res.json({ ok: true }));
  return app;
}

function request(app, path) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      const req = http.request({ hostname: '127.0.0.1', port, path, method: 'GET' }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          server.close();
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        });
      });
      req.end();
    });
  });
}

console.log('Rate Limiter Middleware Tests');
console.log('=============================');

async function runTests() {
  await test('generalLimiter is a function (middleware)', () => {
    assert(typeof generalLimiter === 'function', 'generalLimiter should be a middleware function');
  });

  await test('authLimiter is a function (middleware)', () => {
    assert(typeof authLimiter === 'function', 'authLimiter should be a middleware function');
  });

  await test('adminLimiter is a function (middleware)', () => {
    assert(typeof adminLimiter === 'function', 'adminLimiter should be a middleware function');
  });

  await test('rateLimiter module exports exactly 3 limiters', () => {
    const mod = require('../server/middleware/rateLimiter');
    const keys = Object.keys(mod);
    assert(keys.length === 3, `Expected 3 exports, got ${keys.length}`);
    assert(keys.includes('generalLimiter'), 'Missing generalLimiter');
    assert(keys.includes('authLimiter'), 'Missing authLimiter');
    assert(keys.includes('adminLimiter'), 'Missing adminLimiter');
  });

  await test('generalLimiter allows normal request (returns 200)', async () => {
    const app = makeApp(generalLimiter);
    const res = await request(app, '/test');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await test('authLimiter allows normal request (returns 200)', async () => {
    const app = makeApp(authLimiter);
    const res = await request(app, '/test');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await test('adminLimiter allows normal request (returns 200)', async () => {
    const app = makeApp(adminLimiter);
    const res = await request(app, '/test');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await test('generalLimiter sets RateLimit headers', async () => {
    const app = makeApp(generalLimiter);
    const res = await request(app, '/test');
    const hasHeader = res.headers['ratelimit-limit'] || res.headers['x-ratelimit-limit'];
    assert(hasHeader, 'Expected rate limit header to be present');
  });

  console.log('');
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
