/**
 * Tests for the client-side JWT token storage utility.
 * Uses a mock storage backend to simulate localStorage in Node.js.
 */

const assert = require('assert');
const TokenStorage = require('../public/js/tokenStorage');

// --- Helper: create a simple in-memory storage mock ---

function makeStorage() {
  const store = {};
  return {
    setItem(key, value) { store[key] = String(value); },
    getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    removeItem(key) { delete store[key]; },
    _store: store,
  };
}

// --- saveTokens: stores access token ---

function testSaveAccessToken() {
  const storage = makeStorage();
  const result = TokenStorage.saveTokens('access.token.here', null, { storage });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.error, null);
  assert.strictEqual(storage.getItem('zork_access_token'), 'access.token.here');

  console.log('  saveTokens: stores access token: PASS');
}

// --- saveTokens: stores both tokens when refreshToken provided ---

function testSaveBothTokens() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', 'refresh.token', { storage });

  assert.strictEqual(storage.getItem('zork_access_token'), 'access.token');
  assert.strictEqual(storage.getItem('zork_refresh_token'), 'refresh.token');

  console.log('  saveTokens: stores both access and refresh tokens: PASS');
}

// --- saveTokens: does not store refresh key when refreshToken is null ---

function testSaveNoRefreshToken() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', null, { storage });

  assert.strictEqual(storage.getItem('zork_access_token'), 'access.token');
  assert.strictEqual(storage.getItem('zork_refresh_token'), null);

  console.log('  saveTokens: skips refresh token when not provided: PASS');
}

// --- saveTokens: fails with empty access token ---

function testSaveEmptyAccessToken() {
  const storage = makeStorage();
  const result = TokenStorage.saveTokens('', null, { storage });

  assert.strictEqual(result.success, false);
  assert(result.error && result.error.length > 0, 'Should have error message');

  console.log('  saveTokens: fails with empty access token: PASS');
}

// --- saveTokens: fails when access token is not a string ---

function testSaveInvalidAccessToken() {
  const storage = makeStorage();
  const result = TokenStorage.saveTokens(null, null, { storage });

  assert.strictEqual(result.success, false);
  assert(result.error && result.error.length > 0);

  console.log('  saveTokens: fails with null access token: PASS');
}

// --- saveTokens: fails when storage is not available ---

function testSaveNoStorage() {
  const result = TokenStorage.saveTokens('access.token', null, { storage: null });

  assert.strictEqual(result.success, false);
  assert(result.error && result.error.length > 0);

  console.log('  saveTokens: fails when storage unavailable: PASS');
}

// --- getToken: retrieves stored access token ---

function testGetToken() {
  const storage = makeStorage();
  TokenStorage.saveTokens('my.access.token', null, { storage });

  const token = TokenStorage.getToken({ storage });
  assert.strictEqual(token, 'my.access.token');

  console.log('  getToken: retrieves stored access token: PASS');
}

// --- getToken: returns null when no token stored ---

function testGetTokenEmpty() {
  const storage = makeStorage();
  const token = TokenStorage.getToken({ storage });
  assert.strictEqual(token, null);

  console.log('  getToken: returns null when no token stored: PASS');
}

// --- getToken: returns null when storage unavailable ---

function testGetTokenNoStorage() {
  const token = TokenStorage.getToken({ storage: null });
  assert.strictEqual(token, null);

  console.log('  getToken: returns null when storage unavailable: PASS');
}

// --- getRefreshToken: retrieves stored refresh token ---

function testGetRefreshToken() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', 'my.refresh.token', { storage });

  const refreshToken = TokenStorage.getRefreshToken({ storage });
  assert.strictEqual(refreshToken, 'my.refresh.token');

  console.log('  getRefreshToken: retrieves stored refresh token: PASS');
}

// --- getRefreshToken: returns null when no refresh token stored ---

function testGetRefreshTokenEmpty() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', null, { storage });

  const refreshToken = TokenStorage.getRefreshToken({ storage });
  assert.strictEqual(refreshToken, null);

  console.log('  getRefreshToken: returns null when no refresh token stored: PASS');
}

// --- hasToken: returns true when access token exists ---

function testHasTokenTrue() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', null, { storage });

  assert.strictEqual(TokenStorage.hasToken({ storage }), true);

  console.log('  hasToken: returns true when token exists: PASS');
}

// --- hasToken: returns false when no access token ---

function testHasTokenFalse() {
  const storage = makeStorage();
  assert.strictEqual(TokenStorage.hasToken({ storage }), false);

  console.log('  hasToken: returns false when no token: PASS');
}

// --- clearTokens: removes both tokens ---

function testClearTokens() {
  const storage = makeStorage();
  TokenStorage.saveTokens('access.token', 'refresh.token', { storage });
  const result = TokenStorage.clearTokens({ storage });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.error, null);
  assert.strictEqual(storage.getItem('zork_access_token'), null);
  assert.strictEqual(storage.getItem('zork_refresh_token'), null);

  console.log('  clearTokens: removes both tokens: PASS');
}

// --- clearTokens: fails when storage is unavailable ---

function testClearTokensNoStorage() {
  const result = TokenStorage.clearTokens({ storage: null });

  assert.strictEqual(result.success, false);
  assert(result.error && result.error.length > 0);

  console.log('  clearTokens: fails when storage unavailable: PASS');
}

// --- clearTokens: succeeds even when tokens were not set ---

function testClearTokensEmpty() {
  const storage = makeStorage();
  const result = TokenStorage.clearTokens({ storage });

  assert.strictEqual(result.success, true);

  console.log('  clearTokens: succeeds when no tokens exist: PASS');
}

// --- Run all tests ---

async function runAllTests() {
  console.log('TokenStorage tests:');
  try {
    testSaveAccessToken();
    testSaveBothTokens();
    testSaveNoRefreshToken();
    testSaveEmptyAccessToken();
    testSaveInvalidAccessToken();
    testSaveNoStorage();
    testGetToken();
    testGetTokenEmpty();
    testGetTokenNoStorage();
    testGetRefreshToken();
    testGetRefreshTokenEmpty();
    testHasTokenTrue();
    testHasTokenFalse();
    testClearTokens();
    testClearTokensNoStorage();
    testClearTokensEmpty();
    console.log('\nAll tokenStorage tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
