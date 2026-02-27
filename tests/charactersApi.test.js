/**
 * Tests for the client-side character list retrieval API handler.
 * Tests the isomorphic CharactersApi module using mock fetch functions.
 */

const assert = require('assert');
const CharactersApi = require('../public/js/charactersApi');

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

// --- getCharacters: successful retrieval ---

async function testSuccessfulRetrieval() {
  const mockFetch = makeFetch({
    status: 200,
    body: {
      status: 'success',
      data: {
        characters: [
          { id: 1, name: 'Aragorn', race: 'Human', class: 'Warrior', level: 5 },
          { id: 2, name: 'Legolas', race: 'Elf', class: 'Ranger', level: 3 },
        ],
        count: 2,
      },
    },
  });

  const result = await CharactersApi.getCharacters('valid-token', { fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 200, 'status should be 200');
  assert.strictEqual(result.data.data.characters.length, 2, 'should have 2 characters');

  console.log('  successful retrieval: PASS');
}

// --- getCharacters: empty character list ---

async function testEmptyCharacterList() {
  const mockFetch = makeFetch({
    status: 200,
    body: { status: 'success', data: { characters: [], count: 0 } },
  });

  const result = await CharactersApi.getCharacters('valid-token', { fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.data.data.characters.length, 0, 'characters array should be empty');

  console.log('  empty character list: PASS');
}

// --- getCharacters: unauthorized (401) ---

async function testUnauthorized() {
  const mockFetch = makeFetch({
    status: 401,
    body: { message: 'Invalid or expired token' },
  });

  const result = await CharactersApi.getCharacters('bad-token', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 401, 'status should be 401');
  assert.strictEqual(result.message, 'Invalid or expired token');

  console.log('  unauthorized (401): PASS');
}

// --- getCharacters: server error uses fallback message ---

async function testServerErrorFallback() {
  const mockFetch = makeFetch({ status: 500, body: {} });

  const result = await CharactersApi.getCharacters('valid-token', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false);
  assert(result.message.length > 0, 'Should have a fallback message');
  assert.strictEqual(result.status, 500);

  console.log('  server error fallback message: PASS');
}

// --- getCharacters: network error (fetch throws) ---

async function testNetworkError() {
  const mockFetch = makeFetch({ throws: 'Failed to fetch' });

  const result = await CharactersApi.getCharacters('valid-token', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0 for network errors');
  assert(result.message.toLowerCase().includes('network'), `Expected network message, got: ${result.message}`);
  assert.strictEqual(result.data, null);

  console.log('  network error: PASS');
}

// --- getCharacters: no fetch available ---

async function testNoFetchAvailable() {
  const result = await CharactersApi.getCharacters('valid-token', { fetchFn: null });

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.networkError, true);
  assert.strictEqual(result.status, 0);
  assert(result.message.length > 0);

  console.log('  no fetch available: PASS');
}

// --- getCharacters: missing token returns error without fetch ---

async function testMissingToken() {
  let fetchCalled = false;
  const mockFetch = async () => { fetchCalled = true; return { ok: true, status: 200, json: async () => ({}) }; };

  const result = await CharactersApi.getCharacters('', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false with empty token');
  assert.strictEqual(result.networkError, false);
  assert.strictEqual(fetchCalled, false, 'fetch should not be called without token');
  assert(result.message.length > 0);

  console.log('  missing token skips fetch: PASS');
}

// --- getCharacters: null token returns error ---

async function testNullToken() {
  const mockFetch = makeFetch({ status: 200, body: {} });

  const result = await CharactersApi.getCharacters(null, { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false with null token');

  console.log('  null token: PASS');
}

// --- getCharacters: sends Authorization header with Bearer token ---

async function testAuthorizationHeader() {
  let capturedOptions;
  const mockFetch = async (url, options) => {
    capturedOptions = options;
    return { ok: true, status: 200, json: async () => ({ data: { characters: [] } }) };
  };

  await CharactersApi.getCharacters('my-jwt-token', { fetchFn: mockFetch });

  assert.strictEqual(capturedOptions.method, 'GET');
  assert.strictEqual(capturedOptions.headers['Authorization'], 'Bearer my-jwt-token');

  console.log('  Authorization header: PASS');
}

// --- getCharacters: uses custom API URL ---

async function testCustomApiUrl() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await CharactersApi.getCharacters('valid-token', { fetchFn: mockFetch, apiUrl: '/api/v2/characters' });

  assert.strictEqual(capturedUrl, '/api/v2/characters');
  console.log('  custom API URL: PASS');
}

// --- Run all async tests ---

async function runAllTests() {
  console.log('CharactersApi tests:');
  try {
    await testSuccessfulRetrieval();
    await testEmptyCharacterList();
    await testUnauthorized();
    await testServerErrorFallback();
    await testNetworkError();
    await testNoFetchAvailable();
    await testMissingToken();
    await testNullToken();
    await testAuthorizationHeader();
    await testCustomApiUrl();
    console.log('\nAll charactersApi tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
