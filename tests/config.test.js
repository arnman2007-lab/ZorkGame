/**
 * Tests for environment configuration loader
 */

const assert = require('assert');

// Store original env values
const originalEnv = { ...process.env };

// Helper to restore original env
function restoreEnv() {
  // Clear all env vars that were added
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }
  // Restore original values
  for (const [key, value] of Object.entries(originalEnv)) {
    process.env[key] = value;
  }
}

// Set up test environment before requiring config
process.env.DB_HOST = 'localhost';
process.env.DB_USER = 'testuser';
process.env.DB_PASSWORD = 'testpass';
process.env.DB_NAME = 'testdb';
process.env.JWT_SECRET = 'test-secret-key';
process.env.PORT = '4000';
process.env.NODE_ENV = 'test';

const config = require('../server/config');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(`  ${err.message}`);
    failed++;
  }
}

console.log('Running config tests...\n');

// Test: requiredVariables is an array
test('requiredVariables should be an array of strings', () => {
  assert(Array.isArray(config.requiredVariables), 'requiredVariables should be an array');
  assert(config.requiredVariables.length > 0, 'requiredVariables should not be empty');
  assert(config.requiredVariables.every(v => typeof v === 'string'), 'all items should be strings');
});

// Test: requiredVariables includes expected keys
test('requiredVariables should include DB_HOST, DB_USER, DB_NAME, JWT_SECRET', () => {
  assert(config.requiredVariables.includes('DB_HOST'), 'should include DB_HOST');
  assert(config.requiredVariables.includes('DB_USER'), 'should include DB_USER');
  assert(config.requiredVariables.includes('DB_NAME'), 'should include DB_NAME');
  assert(config.requiredVariables.includes('JWT_SECRET'), 'should include JWT_SECRET');
});

// Test: optionalVariables is an object
test('optionalVariables should be an object with defaults', () => {
  assert(typeof config.optionalVariables === 'object', 'optionalVariables should be an object');
  assert('DB_PASSWORD' in config.optionalVariables, 'should have DB_PASSWORD default');
  assert('PORT' in config.optionalVariables, 'should have PORT default');
  assert('NODE_ENV' in config.optionalVariables, 'should have NODE_ENV default');
});

// Test: validateEnv returns correct structure
test('validateEnv should return { valid, missing } structure', () => {
  const result = config.validateEnv();
  assert(typeof result === 'object', 'should return an object');
  assert(typeof result.valid === 'boolean', 'should have valid boolean');
  assert(Array.isArray(result.missing), 'should have missing array');
});

// Test: validateEnv returns valid when all required vars are set
test('validateEnv should return valid=true when all required vars are set', () => {
  const result = config.validateEnv();
  assert(result.valid === true, 'should be valid');
  assert(result.missing.length === 0, 'should have no missing vars');
});

// Test: validateEnv detects missing required vars
test('validateEnv should detect missing required variables', () => {
  const originalHost = process.env.DB_HOST;
  delete process.env.DB_HOST;

  config.resetConfig();
  const result = config.validateEnv();

  assert(result.valid === false, 'should not be valid');
  assert(result.missing.includes('DB_HOST'), 'should report DB_HOST as missing');

  process.env.DB_HOST = originalHost;
});

// Test: getEnv returns environment variable value
test('getEnv should return environment variable value', () => {
  const value = config.getEnv('DB_HOST');
  assert(value === 'localhost', 'should return the env value');
});

// Test: getEnv returns default value when var is not set
test('getEnv should return default value when variable is not set', () => {
  const value = config.getEnv('NONEXISTENT_VAR', 'default-value');
  assert(value === 'default-value', 'should return default value');
});

// Test: getEnv returns optional default when no default provided
test('getEnv should return optional default for known optional vars', () => {
  const originalPassword = process.env.DB_PASSWORD;
  delete process.env.DB_PASSWORD;

  const value = config.getEnv('DB_PASSWORD');
  assert(value === '', 'should return empty string default');

  process.env.DB_PASSWORD = originalPassword;
});

// Test: getEnvInt parses integer correctly
test('getEnvInt should parse integer values correctly', () => {
  const port = config.getEnvInt('PORT');
  assert(port === 4000, 'should parse PORT as 4000');
  assert(typeof port === 'number', 'should be a number');
});

// Test: getEnvInt returns default for invalid values
test('getEnvInt should return default for invalid values', () => {
  process.env.INVALID_INT = 'not-a-number';
  const value = config.getEnvInt('INVALID_INT', 999);
  assert(value === 999, 'should return default for invalid int');
  delete process.env.INVALID_INT;
});

// Test: getEnvInt returns default for missing values
test('getEnvInt should return default for missing values', () => {
  const value = config.getEnvInt('NONEXISTENT_INT', 42);
  assert(value === 42, 'should return default');
});

// Test: getEnvBool parses boolean correctly
test('getEnvBool should parse boolean values correctly', () => {
  process.env.TEST_BOOL_TRUE = 'true';
  process.env.TEST_BOOL_ONE = '1';
  process.env.TEST_BOOL_FALSE = 'false';

  assert(config.getEnvBool('TEST_BOOL_TRUE') === true, 'should parse "true" as true');
  assert(config.getEnvBool('TEST_BOOL_ONE') === true, 'should parse "1" as true');
  assert(config.getEnvBool('TEST_BOOL_FALSE') === false, 'should parse "false" as false');

  delete process.env.TEST_BOOL_TRUE;
  delete process.env.TEST_BOOL_ONE;
  delete process.env.TEST_BOOL_FALSE;
});

// Test: getEnvBool returns default for missing values
test('getEnvBool should return default for missing values', () => {
  const value = config.getEnvBool('NONEXISTENT_BOOL', true);
  assert(value === true, 'should return default');
});

// Test: loadConfig returns correct structure
test('loadConfig should return configuration object with correct structure', () => {
  config.resetConfig();
  const cfg = config.loadConfig();

  assert(typeof cfg === 'object', 'should return an object');
  assert(typeof cfg.db === 'object', 'should have db section');
  assert(typeof cfg.server === 'object', 'should have server section');
  assert(typeof cfg.auth === 'object', 'should have auth section');
  assert(typeof cfg.features === 'object', 'should have features section');
});

// Test: loadConfig db configuration
test('loadConfig should populate db configuration correctly', () => {
  config.resetConfig();
  const cfg = config.loadConfig();

  assert(cfg.db.host === 'localhost', 'db.host should be localhost');
  assert(cfg.db.user === 'testuser', 'db.user should be testuser');
  assert(cfg.db.password === 'testpass', 'db.password should be testpass');
  assert(cfg.db.name === 'testdb', 'db.name should be testdb');
});

// Test: loadConfig server configuration
test('loadConfig should populate server configuration correctly', () => {
  config.resetConfig();
  const cfg = config.loadConfig();

  assert(cfg.server.port === 4000, 'server.port should be 4000');
  assert(cfg.server.env === 'test', 'server.env should be test');
});

// Test: loadConfig auth configuration
test('loadConfig should populate auth configuration correctly', () => {
  config.resetConfig();
  const cfg = config.loadConfig();

  assert(cfg.auth.jwtSecret === 'test-secret-key', 'auth.jwtSecret should be set');
  assert(cfg.auth.jwtExpiresIn === '24h', 'auth.jwtExpiresIn should default to 24h');
});

// Test: loadConfig throws when required vars missing
test('loadConfig should throw when required variables are missing', () => {
  const originalHost = process.env.DB_HOST;
  delete process.env.DB_HOST;
  config.resetConfig();

  let threw = false;
  try {
    config.loadConfig();
  } catch (err) {
    threw = true;
    assert(err.message.includes('Missing required environment variables'), 'should mention missing vars');
    assert(err.message.includes('DB_HOST'), 'should mention DB_HOST');
  }

  process.env.DB_HOST = originalHost;
  config.resetConfig();

  assert(threw, 'should have thrown an error');
});

// Test: getConfig returns cached config
test('getConfig should return cached configuration', () => {
  config.resetConfig();
  const cfg1 = config.getConfig();
  const cfg2 = config.getConfig();

  assert(cfg1 === cfg2, 'should return same object reference');
});

// Test: resetConfig clears cache
test('resetConfig should clear the cached configuration', () => {
  const cfg1 = config.getConfig();
  config.resetConfig();
  const cfg2 = config.getConfig();

  assert(cfg1 !== cfg2, 'should return different object after reset');
});

// Test: isProduction
test('isProduction should return false in test environment', () => {
  assert(config.isProduction() === false, 'should be false');
});

// Test: isDevelopment
test('isDevelopment should return false in test environment', () => {
  assert(config.isDevelopment() === false, 'should be false in test env');
});

// Test: isTest
test('isTest should return true in test environment', () => {
  assert(config.isTest() === true, 'should be true');
});

// Test: environment helpers with different NODE_ENV values
test('environment helpers should work correctly for different environments', () => {
  process.env.NODE_ENV = 'production';
  assert(config.isProduction() === true, 'isProduction should be true');
  assert(config.isDevelopment() === false, 'isDevelopment should be false');
  assert(config.isTest() === false, 'isTest should be false');

  process.env.NODE_ENV = 'development';
  assert(config.isProduction() === false, 'isProduction should be false');
  assert(config.isDevelopment() === true, 'isDevelopment should be true');
  assert(config.isTest() === false, 'isTest should be false');

  process.env.NODE_ENV = 'test';
});

// Restore original environment
restoreEnv();

// Summary
console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}

console.log('\nConfig tests completed successfully!');
