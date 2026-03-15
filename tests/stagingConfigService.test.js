/**
 * Tests for stagingConfigService
 */

const assert = require('assert');

// Snapshot original env so we can restore it after each test
function withEnv(overrides, fn) {
  const originals = {};
  for (const key of Object.keys(overrides)) {
    originals[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  // Also clear the config cache so getEnv() re-reads process.env
  try {
    const configModule = require('../server/config');
    if (configModule.resetConfig) configModule.resetConfig();
  } catch (_) {}

  try {
    fn();
  } finally {
    for (const key of Object.keys(originals)) {
      if (originals[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originals[key];
      }
    }
    try {
      const configModule = require('../server/config');
      if (configModule.resetConfig) configModule.resetConfig();
    } catch (_) {}
  }
}

const {
  isStaging,
  validateStagingEnv,
  getStagingWarnings,
  loadStagingConfig,
  shouldSeedDatabase,
  shouldResetOnDeploy,
  STAGING_REQUIRED
} = require('../server/services/stagingConfigService');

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

console.log('stagingConfigService');

// --- isStaging ---
test('isStaging() returns false when NODE_ENV is development', () => {
  withEnv({ NODE_ENV: 'development' }, () => {
    assert.strictEqual(isStaging(), false);
  });
});

test('isStaging() returns false when NODE_ENV is production', () => {
  withEnv({ NODE_ENV: 'production' }, () => {
    assert.strictEqual(isStaging(), false);
  });
});

test('isStaging() returns true when NODE_ENV is staging', () => {
  withEnv({ NODE_ENV: 'staging' }, () => {
    assert.strictEqual(isStaging(), true);
  });
});

// --- validateStagingEnv ---
test('validateStagingEnv() reports missing required vars', () => {
  withEnv({ DB_HOST: undefined, DB_USER: undefined, DB_NAME: undefined, JWT_SECRET: undefined }, () => {
    const result = validateStagingEnv();
    assert.strictEqual(result.valid, false);
    assert.ok(result.missing.length > 0);
  });
});

test('validateStagingEnv() returns valid when all required vars are set', () => {
  withEnv({ DB_HOST: 'localhost', DB_USER: 'user', DB_NAME: 'zork_staging', JWT_SECRET: 'supersecret' }, () => {
    const result = validateStagingEnv();
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.missing, []);
  });
});

test('STAGING_REQUIRED exports expected variables', () => {
  assert.ok(Array.isArray(STAGING_REQUIRED));
  assert.ok(STAGING_REQUIRED.includes('DB_HOST'));
  assert.ok(STAGING_REQUIRED.includes('JWT_SECRET'));
});

// --- getStagingWarnings ---
test('getStagingWarnings() warns when JWT_SECRET uses insecure default', () => {
  withEnv({ JWT_SECRET: 'secret', STAGING_SEED_DB: 'true' }, () => {
    const warnings = getStagingWarnings();
    assert.ok(warnings.some(w => w.includes('JWT_SECRET')));
  });
});

test('getStagingWarnings() warns when STAGING_SEED_DB is not set', () => {
  withEnv({ STAGING_SEED_DB: undefined }, () => {
    const warnings = getStagingWarnings();
    assert.ok(warnings.some(w => w.includes('STAGING_SEED_DB')));
  });
});

test('getStagingWarnings() returns empty array when config is clean', () => {
  withEnv({
    JWT_SECRET: 'a_very_long_and_secure_secret_value_xyz',
    DB_PASSWORD: 'strongpassword123',
    STAGING_SEED_DB: 'true'
  }, () => {
    const warnings = getStagingWarnings();
    assert.strictEqual(warnings.length, 0);
  });
});

// --- loadStagingConfig ---
test('loadStagingConfig() returns staging env string', () => {
  const config = loadStagingConfig();
  assert.strictEqual(config.env, 'staging');
});

test('loadStagingConfig() defaults port to 3001', () => {
  withEnv({ PORT: undefined }, () => {
    const config = loadStagingConfig();
    assert.strictEqual(config.server.port, 3001);
  });
});

test('loadStagingConfig() uses PORT env var when set', () => {
  withEnv({ PORT: '4000' }, () => {
    const config = loadStagingConfig();
    assert.strictEqual(config.server.port, 4000);
  });
});

test('loadStagingConfig() has staging-specific section', () => {
  const config = loadStagingConfig();
  assert.ok(typeof config.staging === 'object');
  assert.ok('seedDb' in config.staging);
  assert.ok('resetOnDeploy' in config.staging);
  assert.ok('verboseLogging' in config.staging);
  assert.ok('disableRateLimiting' in config.staging);
});

test('loadStagingConfig() STAGING_VERBOSE_LOGGING defaults to true', () => {
  withEnv({ STAGING_VERBOSE_LOGGING: undefined }, () => {
    const config = loadStagingConfig();
    assert.strictEqual(config.staging.verboseLogging, true);
  });
});

test('loadStagingConfig() has db section with expected keys', () => {
  const config = loadStagingConfig();
  assert.ok('host' in config.db);
  assert.ok('user' in config.db);
  assert.ok('password' in config.db);
  assert.ok('name' in config.db);
});

test('loadStagingConfig() jwtExpiresIn defaults to 1h in staging', () => {
  withEnv({ JWT_EXPIRES_IN: undefined }, () => {
    const config = loadStagingConfig();
    assert.strictEqual(config.auth.jwtExpiresIn, '1h');
  });
});

// --- shouldSeedDatabase / shouldResetOnDeploy ---
test('shouldSeedDatabase() returns false by default', () => {
  withEnv({ STAGING_SEED_DB: undefined }, () => {
    assert.strictEqual(shouldSeedDatabase(), false);
  });
});

test('shouldSeedDatabase() returns true when STAGING_SEED_DB=true', () => {
  withEnv({ STAGING_SEED_DB: 'true' }, () => {
    assert.strictEqual(shouldSeedDatabase(), true);
  });
});

test('shouldResetOnDeploy() returns false by default', () => {
  withEnv({ STAGING_RESET_ON_DEPLOY: undefined }, () => {
    assert.strictEqual(shouldResetOnDeploy(), false);
  });
});

test('shouldResetOnDeploy() returns true when STAGING_RESET_ON_DEPLOY=true', () => {
  withEnv({ STAGING_RESET_ON_DEPLOY: 'true' }, () => {
    assert.strictEqual(shouldResetOnDeploy(), true);
  });
});

// --- Summary ---
console.log(`\n${passed} passing, ${failed} failing`);
if (failed > 0) {
  process.exit(1);
}
