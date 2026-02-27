/**
 * Tests for the client-side registration API call handler.
 * Tests the isomorphic RegisterApi module using mock fetch functions.
 */

const assert = require('assert');
const RegisterApi = require('../public/js/registerApi');

// --- Helper: create a mock fetch function ---

function makeFetch({ status, body, throws }) {
  return async function mockFetch(url, options) {
    if (throws) throw new Error(throws);
    const response = {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    };
    return response;
  };
}

// --- registerUser: successful registration ---

async function testSuccessfulRegistration() {
  const mockFetch = makeFetch({ status: 201, body: { message: 'User created' } });
  const result = await RegisterApi.registerUser(
    { username: 'Alice', email: 'alice@example.com', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 201, 'status should be 201');
  assert.strictEqual(result.message, 'User created', 'message should match response');
  assert.deepStrictEqual(result.data, { message: 'User created' });

  console.log('  successful registration: PASS');
}

// --- registerUser: server-side error (e.g. duplicate username) ---

async function testServerError() {
  const mockFetch = makeFetch({ status: 400, body: { message: 'Username already taken' } });
  const result = await RegisterApi.registerUser(
    { username: 'Alice', email: 'alice@example.com', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 400, 'status should be 400');
  assert.strictEqual(result.message, 'Username already taken');

  console.log('  server error (400): PASS');
}

// --- registerUser: server error with no message uses fallback ---

async function testServerErrorFallbackMessage() {
  const mockFetch = makeFetch({ status: 500, body: {} });
  const result = await RegisterApi.registerUser(
    { username: 'Alice', email: 'alice@example.com', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false);
  assert(result.message.length > 0, 'Should have a fallback message');
  assert.strictEqual(result.status, 500);

  console.log('  server error fallback message: PASS');
}

// --- registerUser: network error (fetch throws) ---

async function testNetworkError() {
  const mockFetch = makeFetch({ throws: 'Failed to fetch' });
  const result = await RegisterApi.registerUser(
    { username: 'Alice', email: 'alice@example.com', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0 for network errors');
  assert(result.message.toLowerCase().includes('network'), `Expected network message, got: ${result.message}`);
  assert.strictEqual(result.data, null);

  console.log('  network error: PASS');
}

// --- registerUser: no fetch available (SSR/test env without fetch) ---

async function testNoFetchAvailable() {
  const result = await RegisterApi.registerUser(
    { username: 'Alice', email: 'alice@example.com', password: 'Password1' },
    { fetchFn: null }
  );

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.networkError, true);
  assert.strictEqual(result.status, 0);
  assert(result.message.length > 0);

  console.log('  no fetch available: PASS');
}

// --- registerUser: 200 OK with custom message ---

async function testSuccessCustomMessage() {
  const mockFetch = makeFetch({ status: 200, body: { message: 'Welcome!' } });
  const result = await RegisterApi.registerUser(
    { username: 'Bob', email: 'bob@example.com', password: 'Secret99' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.message, 'Welcome!');

  console.log('  success with custom message: PASS');
}

// --- registerUser: 200 OK with no message uses default ---

async function testSuccessNoMessage() {
  const mockFetch = makeFetch({ status: 200, body: {} });
  const result = await RegisterApi.registerUser(
    { username: 'Bob', email: 'bob@example.com', password: 'Secret99' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, true);
  assert(result.message.length > 0, 'Should have a default success message');

  console.log('  success default message: PASS');
}

// --- registerUser: sends correct request body ---

async function testRequestBody() {
  let capturedOptions;
  const mockFetch = async (url, options) => {
    capturedOptions = options;
    return { ok: true, status: 201, json: async () => ({}) };
  };

  await RegisterApi.registerUser(
    { username: 'Charlie', email: 'charlie@example.com', password: 'Pass123!' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(capturedOptions.method, 'POST');
  assert.strictEqual(capturedOptions.headers['Content-Type'], 'application/json');

  const body = JSON.parse(capturedOptions.body);
  assert.strictEqual(body.username, 'Charlie');
  assert.strictEqual(body.email, 'charlie@example.com');
  assert.strictEqual(body.password, 'Pass123!');

  console.log('  request body structure: PASS');
}

// --- registerUser: sends correct URL ---

async function testCustomApiUrl() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 201, json: async () => ({}) };
  };

  await RegisterApi.registerUser(
    { username: 'Dave', email: 'dave@example.com', password: 'Pass123!' },
    { fetchFn: mockFetch, apiUrl: '/api/v2/auth/register' }
  );

  assert.strictEqual(capturedUrl, '/api/v2/auth/register');
  console.log('  custom API URL: PASS');
}

// --- Run all async tests ---

async function runAllTests() {
  console.log('RegisterApi tests:');
  try {
    await testSuccessfulRegistration();
    await testServerError();
    await testServerErrorFallbackMessage();
    await testNetworkError();
    await testNoFetchAvailable();
    await testSuccessCustomMessage();
    await testSuccessNoMessage();
    await testRequestBody();
    await testCustomApiUrl();
    console.log('\nAll registerApi tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
