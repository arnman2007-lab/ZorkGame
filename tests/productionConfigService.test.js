/**
 * Tests for productionConfigService
 */

const assert = require('assert');

// Helper: run a test function in a controlled env, then restore
function withEnv(overrides, fn) {
  const saved = {};
  const keys = Object.keys(overrides);

  for (const key of keys) {
    saved[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }

  try {
    return fn();
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
    // Bust require cache so the module re-reads process.env on next require
    delete require.cache[require.resolve('../server/services/productionConfigService')];
    delete require.cache[require.resolve('../server/config')];
  }
}

function requireService() {
  delete require.cache[require.resolve('../server/services/productionConfigService')];
  return require('../server/services/productionConfigService');
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ---- isProduction ----
console.log('\nisProduction()');

test('returns true when NODE_ENV=production', () => {
  withEnv({ NODE_ENV: 'production' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isProduction(), true);
  });
});

test('returns false when NODE_ENV=development', () => {
  withEnv({ NODE_ENV: 'development' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isProduction(), false);
  });
});

test('returns false when NODE_ENV=test', () => {
  withEnv({ NODE_ENV: 'test' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isProduction(), false);
  });
});

// ---- validateProductionEnv ----
console.log('\nvalidateProductionEnv()');

test('returns valid=true in non-production environment', () => {
  withEnv({ NODE_ENV: 'development' }, () => {
    const svc = requireService();
    const result = svc.validateProductionEnv();
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.missing, []);
  });
});

test('returns valid=false when production required vars are missing', () => {
  // Use empty string (falsy) instead of undefined so dotenv cannot re-inject from .env
  withEnv({
    NODE_ENV: 'production',
    DB_PASSWORD: '',
    REDIS_PASSWORD: '',
    CORS_ORIGIN: ''
  }, () => {
    const svc = requireService();
    const result = svc.validateProductionEnv();
    assert.strictEqual(result.valid, false);
    assert.ok(result.missing.includes('DB_PASSWORD'));
    assert.ok(result.missing.includes('REDIS_PASSWORD'));
    assert.ok(result.missing.includes('CORS_ORIGIN'));
  });
});

test('returns valid=true when all production required vars are set', () => {
  withEnv({
    NODE_ENV: 'production',
    DB_HOST: 'db.prod',
    DB_USER: 'zork',
    DB_NAME: 'zork_prod',
    DB_PASSWORD: 'securepass',
    JWT_SECRET: 'a'.repeat(64),
    REDIS_PASSWORD: 'redispass',
    CORS_ORIGIN: 'https://example.com'
  }, () => {
    const svc = requireService();
    const result = svc.validateProductionEnv();
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.missing, []);
  });
});

test('missing array only contains actually missing vars', () => {
  withEnv({
    NODE_ENV: 'production',
    DB_PASSWORD: 'securepass',
    REDIS_PASSWORD: undefined,
    CORS_ORIGIN: 'https://example.com'
  }, () => {
    const svc = requireService();
    const result = svc.validateProductionEnv();
    assert.strictEqual(result.valid, false);
    assert.ok(result.missing.includes('REDIS_PASSWORD'));
    assert.ok(!result.missing.includes('DB_PASSWORD'));
    assert.ok(!result.missing.includes('CORS_ORIGIN'));
  });
});

// ---- getSecurityWarnings ----
console.log('\ngetSecurityWarnings()');

test('returns empty array in non-production environment', () => {
  withEnv({ NODE_ENV: 'development' }, () => {
    const svc = requireService();
    assert.deepStrictEqual(svc.getSecurityWarnings(), []);
  });
});

test('warns when JWT_SECRET is too short', () => {
  withEnv({
    NODE_ENV: 'production',
    JWT_SECRET: 'short',
    DB_PASSWORD: 'securepass',
    REDIS_PASSWORD: 'redispass',
    CORS_ORIGIN: 'https://example.com',
    HTTPS_ENABLED: 'true'
  }, () => {
    const svc = requireService();
    const warnings = svc.getSecurityWarnings();
    assert.ok(warnings.some(w => w.includes('JWT_SECRET') && w.includes('too short')));
  });
});

test('warns when HTTPS is disabled in production', () => {
  withEnv({
    NODE_ENV: 'production',
    JWT_SECRET: 'a'.repeat(64),
    DB_PASSWORD: 'securepass',
    REDIS_PASSWORD: 'redispass',
    CORS_ORIGIN: 'https://example.com',
    HTTPS_ENABLED: 'false'
  }, () => {
    const svc = requireService();
    const warnings = svc.getSecurityWarnings();
    assert.ok(warnings.some(w => w.includes('HTTPS_ENABLED')));
  });
});

test('warns when DB_PASSWORD uses placeholder value', () => {
  withEnv({
    NODE_ENV: 'production',
    JWT_SECRET: 'a'.repeat(64),
    DB_PASSWORD: 'CHANGE_ME_strong_password',
    REDIS_PASSWORD: 'redispass',
    CORS_ORIGIN: 'https://example.com',
    HTTPS_ENABLED: 'true'
  }, () => {
    const svc = requireService();
    const warnings = svc.getSecurityWarnings();
    assert.ok(warnings.some(w => w.includes('DB_PASSWORD')));
  });
});

test('no warnings when all security requirements met', () => {
  withEnv({
    NODE_ENV: 'production',
    JWT_SECRET: 'a'.repeat(64),
    DB_PASSWORD: 'v3ryStr0ngPassw0rd!',
    REDIS_PASSWORD: 'r3d1sP@ss!',
    CORS_ORIGIN: 'https://example.com',
    HTTPS_ENABLED: 'true'
  }, () => {
    const svc = requireService();
    const warnings = svc.getSecurityWarnings();
    assert.deepStrictEqual(warnings, []);
  });
});

// ---- getProductionConfig ----
console.log('\ngetProductionConfig()');

test('returns all expected top-level keys', () => {
  withEnv({
    NODE_ENV: 'production',
    DB_HOST: 'db.prod',
    DB_USER: 'zork',
    DB_NAME: 'zork_prod',
    DB_PASSWORD: 'pass',
    JWT_SECRET: 'a'.repeat(64),
    REDIS_PASSWORD: 'redispass',
    CORS_ORIGIN: 'https://example.com'
  }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    for (const key of ['server', 'database', 'auth', 'redis', 'ssl', 'cors', 'rateLimit', 'logging', 'game']) {
      assert.ok(key in config, `missing key: ${key}`);
    }
  });
});

test('server.port defaults to 3000', () => {
  withEnv({ NODE_ENV: 'production', PORT: undefined }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.server.port, 3000);
  });
});

test('server.port reads from PORT env var', () => {
  withEnv({ NODE_ENV: 'production', PORT: '8080' }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.server.port, 8080);
  });
});

test('database.connectionLimit defaults to 10', () => {
  withEnv({ NODE_ENV: 'production', DB_CONNECTION_LIMIT: undefined }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.database.connectionLimit, 10);
  });
});

test('database.connectionLimit reads from DB_CONNECTION_LIMIT', () => {
  withEnv({ NODE_ENV: 'production', DB_CONNECTION_LIMIT: '25' }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.database.connectionLimit, 25);
  });
});

test('cors.origins splits CORS_ORIGIN on comma', () => {
  withEnv({
    NODE_ENV: 'production',
    CORS_ORIGIN: 'https://example.com, https://app.example.com'
  }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.deepStrictEqual(config.cors.origins, ['https://example.com', 'https://app.example.com']);
  });
});

test('cors.origins returns empty array when CORS_ORIGIN not set', () => {
  withEnv({ NODE_ENV: 'production', CORS_ORIGIN: undefined }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.deepStrictEqual(config.cors.origins, []);
  });
});

test('rateLimit defaults', () => {
  withEnv({
    NODE_ENV: 'production',
    RATE_LIMIT_WINDOW_MS: undefined,
    RATE_LIMIT_MAX_REQUESTS: undefined
  }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.rateLimit.windowMs, 60000);
    assert.strictEqual(config.rateLimit.maxRequests, 100);
  });
});

test('auth.sessionSecure defaults to true', () => {
  withEnv({ NODE_ENV: 'production', SESSION_SECURE: undefined }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.auth.sessionSecure, true);
  });
});

test('ssl.enabled reads from HTTPS_ENABLED', () => {
  withEnv({ NODE_ENV: 'production', HTTPS_ENABLED: 'true' }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.ssl.enabled, true);
  });
});

test('logging.level defaults to warn', () => {
  withEnv({ NODE_ENV: 'production', LOG_LEVEL: undefined }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.logging.level, 'warn');
  });
});

test('logging.level reads from LOG_LEVEL', () => {
  withEnv({ NODE_ENV: 'production', LOG_LEVEL: 'error' }, () => {
    const svc = requireService();
    const config = svc.getProductionConfig();
    assert.strictEqual(config.logging.level, 'error');
  });
});

test('PRODUCTION_REQUIRED is an array of strings', () => {
  const svc = requireService();
  assert.ok(Array.isArray(svc.PRODUCTION_REQUIRED));
  assert.ok(svc.PRODUCTION_REQUIRED.every(v => typeof v === 'string'));
});

test('INSECURE_DEFAULTS is an object with array values', () => {
  const svc = requireService();
  assert.ok(typeof svc.INSECURE_DEFAULTS === 'object');
  for (const val of Object.values(svc.INSECURE_DEFAULTS)) {
    assert.ok(Array.isArray(val));
  }
});

// ---- Summary ----
console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
