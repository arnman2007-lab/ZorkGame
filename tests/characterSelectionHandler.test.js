'use strict';

const CharacterSelectionHandler = require('../public/js/characterSelectionHandler');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${description}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

/** Minimal in-memory storage mock */
function makeStorage() {
  const store = {};
  return {
    setItem(key, val) { store[key] = String(val); },
    getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    removeItem(key) { delete store[key]; },
    _store: store,
  };
}

console.log('CharacterSelectionHandler Tests');
console.log('================================');

// --- Module structure ---
test('module exports select, getSelectedCharacterId, clearSelection', () => {
  assert(typeof CharacterSelectionHandler.select === 'function', 'select is not a function');
  assert(typeof CharacterSelectionHandler.getSelectedCharacterId === 'function', 'getSelectedCharacterId is not a function');
  assert(typeof CharacterSelectionHandler.clearSelection === 'function', 'clearSelection is not a function');
});

test('SESSION_KEY is "selected_character_id"', () => {
  assert(CharacterSelectionHandler.SESSION_KEY === 'selected_character_id', `SESSION_KEY should be "selected_character_id", got "${CharacterSelectionHandler.SESSION_KEY}"`);
});

test('GAME_URL is "/game.html"', () => {
  assert(CharacterSelectionHandler.GAME_URL === '/game.html', `GAME_URL should be "/game.html", got "${CharacterSelectionHandler.GAME_URL}"`);
});

// --- select() ---
test('select() stores character ID as string in sessionStorage', () => {
  const storage = makeStorage();
  const navUrls = [];
  CharacterSelectionHandler.select(42, { storage, navigate: (url) => navUrls.push(url) });
  assert(storage.getItem('selected_character_id') === '42', `Expected "42", got "${storage.getItem('selected_character_id')}"`);
});

test('select() works with string character ID', () => {
  const storage = makeStorage();
  CharacterSelectionHandler.select('99', { storage, navigate: () => {} });
  assert(storage.getItem('selected_character_id') === '99', 'Expected "99"');
});

test('select() navigates to /game.html', () => {
  const storage = makeStorage();
  const navUrls = [];
  CharacterSelectionHandler.select(7, { storage, navigate: (url) => navUrls.push(url) });
  assert(navUrls.length === 1, 'Expected one navigation call');
  assert(navUrls[0] === '/game.html', `Expected "/game.html", got "${navUrls[0]}"`);
});

test('select() returns { success: true } on valid input', () => {
  const storage = makeStorage();
  const result = CharacterSelectionHandler.select(1, { storage, navigate: () => {} });
  assert(result.success === true, 'Expected success: true');
  assert(result.error === null, `Expected error: null, got "${result.error}"`);
});

test('select() returns { success: false } when characterId is null', () => {
  const storage = makeStorage();
  const result = CharacterSelectionHandler.select(null, { storage });
  assert(result.success === false, 'Expected success: false for null ID');
  assert(typeof result.error === 'string' && result.error.length > 0, 'Expected error message');
});

test('select() returns { success: false } when characterId is undefined', () => {
  const result = CharacterSelectionHandler.select(undefined, { storage: makeStorage() });
  assert(result.success === false, 'Expected success: false for undefined ID');
});

test('select() returns { success: false } when characterId is empty string', () => {
  const result = CharacterSelectionHandler.select('', { storage: makeStorage() });
  assert(result.success === false, 'Expected success: false for empty string ID');
});

test('select() returns { success: false } when storage is unavailable', () => {
  const result = CharacterSelectionHandler.select(5, { storage: null });
  assert(result.success === false, 'Expected success: false when storage unavailable');
  assert(result.error === 'Storage is not available', `Unexpected error: "${result.error}"`);
});

test('select() does not navigate when storage is unavailable', () => {
  const navUrls = [];
  CharacterSelectionHandler.select(5, { storage: null, navigate: (url) => navUrls.push(url) });
  assert(navUrls.length === 0, 'Should not navigate when storage unavailable');
});

// --- getSelectedCharacterId() ---
test('getSelectedCharacterId() returns null when nothing stored', () => {
  const storage = makeStorage();
  const result = CharacterSelectionHandler.getSelectedCharacterId({ storage });
  assert(result === null, `Expected null, got "${result}"`);
});

test('getSelectedCharacterId() returns the stored character ID', () => {
  const storage = makeStorage();
  CharacterSelectionHandler.select(123, { storage, navigate: () => {} });
  const result = CharacterSelectionHandler.getSelectedCharacterId({ storage });
  assert(result === '123', `Expected "123", got "${result}"`);
});

test('getSelectedCharacterId() returns null when storage unavailable', () => {
  const result = CharacterSelectionHandler.getSelectedCharacterId({ storage: null });
  assert(result === null, 'Expected null when storage unavailable');
});

// --- clearSelection() ---
test('clearSelection() removes the stored character ID', () => {
  const storage = makeStorage();
  CharacterSelectionHandler.select(55, { storage, navigate: () => {} });
  CharacterSelectionHandler.clearSelection({ storage });
  assert(storage.getItem('selected_character_id') === null, 'Expected null after clear');
});

test('clearSelection() returns { success: true }', () => {
  const storage = makeStorage();
  const result = CharacterSelectionHandler.clearSelection({ storage });
  assert(result.success === true, 'Expected success: true');
});

test('clearSelection() returns { success: false } when storage unavailable', () => {
  const result = CharacterSelectionHandler.clearSelection({ storage: null });
  assert(result.success === false, 'Expected success: false when storage unavailable');
  assert(result.error === 'Storage is not available', `Unexpected error: "${result.error}"`);
});

// --- characters.html integration ---
test('characters.html loads characterSelectionHandler.js', () => {
  const fs = require('fs');
  const path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'characters.html'), 'utf8');
  assert(html.includes('/js/characterSelectionHandler.js'), 'Missing characterSelectionHandler.js script tag');
});

test('characters.html handleCharacterSelect delegates to CharacterSelectionHandler.select', () => {
  const fs = require('fs');
  const path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'characters.html'), 'utf8');
  assert(html.includes('CharacterSelectionHandler.select'), 'handleCharacterSelect should delegate to CharacterSelectionHandler.select');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
