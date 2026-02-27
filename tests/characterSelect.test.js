'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'characters.html');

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

console.log('Character Select Page Tests');
console.log('===========================');

let html;
test('characters.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('has proper HTML structure', () => {
  assert(html.includes('<!DOCTYPE html>'), 'Missing DOCTYPE declaration');
  assert(html.includes('<html'), 'Missing <html> tag');
  assert(html.includes('<head>'), 'Missing <head> tag');
  assert(html.includes('<body'), 'Missing <body> tag');
});

test('has character list container', () => {
  assert(html.includes('id="character-list"'), 'Missing element with id="character-list"');
});

test('has create new character button or link', () => {
  assert(html.includes('id="create-character-btn"'), 'Missing element with id="create-character-btn"');
  assert(html.includes('/character-create.html'), 'Missing link to /character-create.html');
});

test('has error display element', () => {
  assert(html.includes('id="character-error"'), 'Missing element with id="character-error"');
});

test('has loading state element', () => {
  assert(html.includes('id="character-loading"'), 'Missing element with id="character-loading"');
});

test('has empty state element', () => {
  assert(html.includes('id="character-empty"'), 'Missing element with id="character-empty"');
});

test('has logout button', () => {
  assert(html.includes('id="logout-btn"'), 'Missing element with id="logout-btn"');
  assert(html.includes('handleLogout'), 'Missing handleLogout function reference');
});

test('has authentication guard using TokenStorage', () => {
  assert(html.includes('TokenStorage'), 'Missing TokenStorage reference');
  assert(html.includes('hasToken'), 'Missing hasToken() call for auth guard');
  assert(html.includes('/login.html'), 'Missing redirect to /login.html for unauthenticated users');
});

test('loads tokenStorage.js module', () => {
  assert(html.includes('/js/tokenStorage.js'), 'Missing tokenStorage.js script tag');
});

test('has handleCharacterSelect function', () => {
  assert(html.includes('handleCharacterSelect'), 'Missing handleCharacterSelect function');
});

test('has page title referencing character selection', () => {
  assert(html.includes('Select Character') || html.includes('Characters'), 'Missing character selection heading');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
