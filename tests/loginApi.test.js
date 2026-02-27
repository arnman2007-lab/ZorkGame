/**
 * Tests for the client-side login API call handler.
 * Tests the isomorphic LoginApi module using mock fetch functions.
 */

const assert = require('assert');
const LoginApi = require('../public/js/loginApi');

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

// --- loginUser: successful login ---

async function testSuccessfulLogin() {
  const mockFetch = makeFetch({
    status: 200,
    body: { message: 'Login successful', data: { id: 1, username: 'Alice', email: 'alice@example.com' } },
  });
  const result = await LoginApi.loginUser(
    { login: 'Alice', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 200, 'status should be 200');
  assert.strictEqual(result.message, 'Login successful', 'message should match response');

  console.log('  successful login: PASS');
}

// --- loginUser: invalid credentials (401) ---

async function testInvalidCredentials() {
  const mockFetch = makeFetch({
    status: 401,
    body: { message: 'Invalid username/email or password' },
  });
  const result = await LoginApi.loginUser(
    { login: 'Alice', password: 'wrongpassword' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 401, 'status should be 401');
  assert.strictEqual(result.message, 'Invalid username/email or password');

  console.log('  invalid credentials (401): PASS');
}

// --- loginUser: server error with no message uses fallback ---

async function testServerErrorFallbackMessage() {
  const mockFetch = makeFetch({ status: 500, body: {} });
  const result = await LoginApi.loginUser(
    { login: 'Alice', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false);
  assert(result.message.length > 0, 'Should have a fallback message');
  assert.strictEqual(result.status, 500);

  console.log('  server error fallback message: PASS');
}

// --- loginUser: network error (fetch throws) ---

async function testNetworkError() {
  const mockFetch = makeFetch({ throws: 'Failed to fetch' });
  const result = await LoginApi.loginUser(
    { login: 'Alice', password: 'Password1' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0 for network errors');
  assert(result.message.toLowerCase().includes('network'), `Expected network message, got: ${result.message}`);
  assert.strictEqual(result.data, null);

  console.log('  network error: PASS');
}

// --- loginUser: no fetch available (SSR/test env without fetch) ---

async function testNoFetchAvailable() {
  const result = await LoginApi.loginUser(
    { login: 'Alice', password: 'Password1' },
    { fetchFn: null }
  );

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.networkError, true);
  assert.strictEqual(result.status, 0);
  assert(result.message.length > 0);

  console.log('  no fetch available: PASS');
}

// --- loginUser: success with no message uses default ---

async function testSuccessNoMessage() {
  const mockFetch = makeFetch({ status: 200, body: {} });
  const result = await LoginApi.loginUser(
    { login: 'Bob', password: 'Secret99' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(result.success, true);
  assert(result.message.length > 0, 'Should have a default success message');

  console.log('  success default message: PASS');
}

// --- loginUser: sends correct request body ---

async function testRequestBody() {
  let capturedOptions;
  const mockFetch = async (url, options) => {
    capturedOptions = options;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await LoginApi.loginUser(
    { login: 'Charlie', password: 'Pass123!' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(capturedOptions.method, 'POST');
  assert.strictEqual(capturedOptions.headers['Content-Type'], 'application/json');

  const body = JSON.parse(capturedOptions.body);
  assert.strictEqual(body.login, 'Charlie');
  assert.strictEqual(body.password, 'Pass123!');

  console.log('  request body structure: PASS');
}

// --- loginUser: sends correct URL ---

async function testCustomApiUrl() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await LoginApi.loginUser(
    { login: 'Dave', password: 'Pass123!' },
    { fetchFn: mockFetch, apiUrl: '/api/v2/auth/login' }
  );

  assert.strictEqual(capturedUrl, '/api/v2/auth/login');
  console.log('  custom API URL: PASS');
}

// --- loginUser: accepts email as login field ---

async function testEmailAsLogin() {
  let capturedBody;
  const mockFetch = async (url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await LoginApi.loginUser(
    { login: 'alice@example.com', password: 'Pass123!' },
    { fetchFn: mockFetch }
  );

  assert.strictEqual(capturedBody.login, 'alice@example.com');
  console.log('  email as login field: PASS');
}

// --- Run all async tests ---

async function runAllTests() {
  console.log('LoginApi tests:');
  try {
    await testSuccessfulLogin();
    await testInvalidCredentials();
    await testServerErrorFallbackMessage();
    await testNetworkError();
    await testNoFetchAvailable();
    await testSuccessNoMessage();
    await testRequestBody();
    await testCustomApiUrl();
    await testEmailAsLogin();
    console.log('\nAll loginApi tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
