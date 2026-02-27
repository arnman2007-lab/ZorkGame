/**
 * Tests for the client-side classes API handler.
 * Tests the isomorphic ClassesApi module using mock fetch functions.
 */

'use strict';

const assert = require('assert');
const ClassesApi = require('../public/js/classesApi');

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

// --- getClasses: successful retrieval ---

async function testGetClassesSuccess() {
  const mockFetch = makeFetch({
    status: 200,
    body: {
      status: 'success',
      data: {
        classes: [
          { id: 1, name: 'Warrior', description: 'Skilled fighter', startingStats: { strength: 15 }, startingSkills: ['Swordsmanship'] },
          { id: 2, name: 'Mage', description: 'Arcane scholar', startingStats: { intelligence: 15 }, startingSkills: ['Fireball'] },
        ],
        count: 2,
      },
    },
  });

  const result = await ClassesApi.getClasses({ fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 200, 'status should be 200');
  assert.strictEqual(result.data.data.classes.length, 2, 'should have 2 classes');
  assert.strictEqual(result.data.data.classes[0].name, 'Warrior', 'first class should be Warrior');

  console.log('  getClasses successful retrieval: PASS');
}

// --- getClasses: network error ---

async function testGetClassesNetworkError() {
  const mockFetch = makeFetch({ throws: 'Failed to fetch' });

  const result = await ClassesApi.getClasses({ fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0');
  assert(result.message.toLowerCase().includes('network'), `Expected network message, got: ${result.message}`);
  assert.strictEqual(result.data, null, 'data should be null');

  console.log('  getClasses network error: PASS');
}

// --- getClasses: server error ---

async function testGetClassesServerError() {
  const mockFetch = makeFetch({ status: 500, body: { message: 'Internal server error' } });

  const result = await ClassesApi.getClasses({ fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, false, 'networkError should be false');
  assert.strictEqual(result.status, 500, 'status should be 500');
  assert.strictEqual(result.message, 'Internal server error', 'should use server error message');

  console.log('  getClasses server error: PASS');
}

// --- getClasses: no fetch available ---

async function testGetClassesNoFetch() {
  const result = await ClassesApi.getClasses({ fetchFn: null });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0');
  assert(result.data === null, 'data should be null');

  console.log('  getClasses no fetch available: PASS');
}

// --- getClasses: uses GET method ---

async function testGetClassesUsesGetMethod() {
  let capturedOptions;
  const mockFetch = async (url, options) => {
    capturedOptions = options;
    return { ok: true, status: 200, json: async () => ({ data: { classes: [] } }) };
  };

  await ClassesApi.getClasses({ fetchFn: mockFetch });

  assert.strictEqual(capturedOptions.method, 'GET', 'Should use GET method');

  console.log('  getClasses uses GET method: PASS');
}

// --- getClassesForRace: successful retrieval ---

async function testGetClassesForRaceSuccess() {
  const mockFetch = makeFetch({
    status: 200,
    body: {
      status: 'success',
      data: {
        race: 'Elf',
        classes: [
          { id: 2, name: 'Mage', description: 'Arcane scholar', startingStats: { intelligence: 15 }, startingSkills: ['Fireball'] },
          { id: 3, name: 'Ranger', description: 'Forest hunter', startingStats: { agility: 14 }, startingSkills: ['Archery'] },
        ],
        count: 2,
        noRestrictions: false,
      },
    },
  });

  const result = await ClassesApi.getClassesForRace('Elf', { fetchFn: mockFetch });

  assert.strictEqual(result.success, true, 'success should be true');
  assert.strictEqual(result.status, 200, 'status should be 200');
  assert.strictEqual(result.data.data.classes.length, 2, 'should have 2 classes');
  assert.strictEqual(result.data.data.race, 'Elf', 'race should be Elf');

  console.log('  getClassesForRace successful retrieval: PASS');
}

// --- getClassesForRace: builds correct URL ---

async function testGetClassesForRaceUrl() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await ClassesApi.getClassesForRace('Human', { fetchFn: mockFetch, apiUrlBase: '/api/classes' });

  assert.strictEqual(capturedUrl, '/api/classes/for-race/Human', 'Should build correct URL');

  console.log('  getClassesForRace builds correct URL: PASS');
}

// --- getClassesForRace: encodes race name in URL ---

async function testGetClassesForRaceUrlEncoding() {
  let capturedUrl;
  const mockFetch = async (url, options) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  await ClassesApi.getClassesForRace('Dark Elf', { fetchFn: mockFetch, apiUrlBase: '/api/classes' });

  assert.strictEqual(capturedUrl, '/api/classes/for-race/Dark%20Elf', 'Should URL-encode race name');

  console.log('  getClassesForRace URL-encodes race name: PASS');
}

// --- getClassesForRace: race not found ---

async function testGetClassesForRaceNotFound() {
  const mockFetch = makeFetch({
    status: 404,
    body: { message: 'Race not found' },
  });

  const result = await ClassesApi.getClassesForRace('UnknownRace', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.status, 404, 'status should be 404');
  assert.strictEqual(result.message, 'Race not found', 'should use server message');

  console.log('  getClassesForRace race not found: PASS');
}

// --- getClassesForRace: network error ---

async function testGetClassesForRaceNetworkError() {
  const mockFetch = makeFetch({ throws: 'Connection refused' });

  const result = await ClassesApi.getClassesForRace('Elf', { fetchFn: mockFetch });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');
  assert.strictEqual(result.status, 0, 'status should be 0');
  assert.strictEqual(result.data, null, 'data should be null');

  console.log('  getClassesForRace network error: PASS');
}

// --- getClassesForRace: no fetch available ---

async function testGetClassesForRaceNoFetch() {
  const result = await ClassesApi.getClassesForRace('Elf', { fetchFn: null });

  assert.strictEqual(result.success, false, 'success should be false');
  assert.strictEqual(result.networkError, true, 'networkError should be true');

  console.log('  getClassesForRace no fetch available: PASS');
}

// --- Run all async tests ---

async function runAllTests() {
  console.log('ClassesApi tests:');
  try {
    await testGetClassesSuccess();
    await testGetClassesNetworkError();
    await testGetClassesServerError();
    await testGetClassesNoFetch();
    await testGetClassesUsesGetMethod();
    await testGetClassesForRaceSuccess();
    await testGetClassesForRaceUrl();
    await testGetClassesForRaceUrlEncoding();
    await testGetClassesForRaceNotFound();
    await testGetClassesForRaceNetworkError();
    await testGetClassesForRaceNoFetch();
    console.log('\nAll classesApi tests passed.');
  } catch (err) {
    console.error('\nTest FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();
