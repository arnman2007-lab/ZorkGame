/**
 * Tests for the client-side races API handler.
 * Tests the isomorphic RacesApi module using mock fetch functions.
 */

'use strict';

const assert = require('assert');
const RacesApi = require('../public/js/racesApi');

// --- Helper: create a mock fetch function ---

function makeFetch({ status, body, throws }) {
  return async function mockFetch(url, options) {
    if (throws) throw new Error(throws);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    };
  };
}

// --- getRaces: successful retrieval ---

async function testSuccessfulRetrieval() {
  const mockFetch = makeFetch({
    status: 200,
    body: {
      status: 'success',
      data: {
        races: [
          { id: 1, name: 'Elf', description: 'Graceful beings', statBonuses: { agility: 2, intelligence: 1 }, availableClasses: ['Mage', 'Ranger'] },
          { id: 2, name: 'Dwarf', description: 'Sturdy mountain folk', statBonuses: { strength: 2, constitution: 2 }, availableClasses: ['Warrior', 'Cleric'] },
        ],
        count: 2,
      },
    },
  });

  const result = await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 200, 'status should be 200');
  assert.strictEqual(result.data.data.races.length, 2, 'should have 2 races');
  assert.strictEqual(result.data.data.races[0].name, 'Elf', 'first race should be Elf');

  console.log('  successful retrieval: PASS');
}

// --- getRaces: empty races list ---

async function testEmptyRacesList() {
  const mockFetch = makeFetch({
    status: 200,
    body: { status: 'success', data: { races: [], count: 0 } },
  });

  const result = await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.data.data.races.length, 0, 'races array should be empty');

  console.log('  empty races list: PASS');
}

// --- getRaces: server error uses fallback message ---

async function testServerErrorFallback() {
  const mockFetch = makeFetch({ status: 500, body: {} });

  const result = await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert(result.message.length > 0, 'Should have a fallback message');
  assert.strictEqual(result.status, 500, 'status should be 500');

  console.log('  server error fallback message: PASS');
}

// --- getRaces: network error (fetch throws) ---

async function testNetworkError() {
  const mockFetch = makeFetch({ throws: 'Failed to fetch' });

  const result = await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0 for network errors');
  assert(result.message.toLowerCase().includes('network'), `Expected network message, got: ${result.message}`);
  assert.strictEqual(result.data, null, 'data should be null');

  console.log('  network error: PASS');
}

// --- getRaces: no fetch available ---

async function testNoFetchAvailable() {
  const result = await RacesApi.getRaces({ fetchFn: null });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0');
  assert(result.message.length > 0, 'Should have a message');

  console.log('  no fetch available: PASS');
}

// --- getRaces: uses correct HTTP method ---

async function testHttpMethod() {
  let capturedOptions;
  const mockFetch = async (url, options) => {
    capturedOptions = options;
    return { ok: true, status: 200, json: async () => ({ data: { races: [] } }) };
  };

  await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(capturedOptions.method, 'GET', 'Should use GET method');

  console.log('  uses GET method: PASS');
}

// --- getRaces: uses custom API URL ---

async function testCustomApiUrl() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await RacesApi.getRaces({ fetchFn: mockFetch, apiUrl: '/api/v2/races' });

  assert.strictEqual(capturedUrl, '/api/v2/races', 'Should use custom API URL');
  console.log('  custom API URL: PASS');
}

// --- getRaces: returns server error message if present ---

async function testServerErrorMessage() {
  const mockFetch = makeFetch({
    status: 503,
    body: { message: 'Service temporarily unavailable' },
  });

  const result = await RacesApi.getRaces({ fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.message, 'Service temporarily unavailable', 'Should return server error message');

  console.log('  server error message propagated: PASS');
}

// --- Run all async tests ---

async function runAllTests() {
  console.log('RacesApi tests:');
  try {
    await testSuccessfulRetrieval();
    await testEmptyRacesList();
    await testServerErrorFallback();
    await testNetworkError();
    await testNoFetchAvailable();
    await testHttpMethod();
    await testCustomApiUrl();
    await testServerErrorMessage();
    console.log('\nAll racesApi tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
