'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'character-create.html');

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

console.log('Character Create Page Tests');
console.log('===========================');

let html;
test('character-create.html file exists', () => {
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

test('has page title referencing character creation', () => {
  assert(html.includes('Create Character'), 'Missing "Create Character" heading or title');
});

test('has character name input', () => {
  assert(html.includes('id="character-name"'), 'Missing element with id="character-name"');
});

test('has name error element', () => {
  assert(html.includes('id="name-error"'), 'Missing element with id="name-error"');
});

test('has race select element', () => {
  assert(html.includes('id="race-select"'), 'Missing element with id="race-select"');
});

test('has race description element', () => {
  assert(html.includes('id="race-description"'), 'Missing element with id="race-description"');
});

test('has class select element', () => {
  assert(html.includes('id="class-select"'), 'Missing element with id="class-select"');
});

test('has class description element', () => {
  assert(html.includes('id="class-description"'), 'Missing element with id="class-description"');
});

test('has stats display element', () => {
  assert(html.includes('id="stats-display"'), 'Missing element with id="stats-display"');
});

test('has reroll button', () => {
  assert(html.includes('id="reroll-btn"'), 'Missing element with id="reroll-btn"');
  assert(html.includes('handleReroll'), 'Missing handleReroll function reference');
});

test('has reroll count display', () => {
  assert(html.includes('id="reroll-count"'), 'Missing element with id="reroll-count"');
});

test('has character preview element', () => {
  assert(html.includes('id="character-preview"'), 'Missing element with id="character-preview"');
});

test('has create character form', () => {
  assert(html.includes('id="create-character-form"'), 'Missing element with id="create-character-form"');
  assert(html.includes('handleCreateCharacter'), 'Missing handleCreateCharacter function reference');
});

test('has create submit button', () => {
  assert(html.includes('id="create-btn"'), 'Missing element with id="create-btn"');
});

test('has error display element', () => {
  assert(html.includes('id="create-error"'), 'Missing element with id="create-error"');
});

test('has success display element', () => {
  assert(html.includes('id="create-success"'), 'Missing element with id="create-success"');
});

test('has back link to characters page', () => {
  assert(html.includes('id="back-btn"'), 'Missing element with id="back-btn"');
  assert(html.includes('/characters.html'), 'Missing link to /characters.html');
});

test('has authentication guard using TokenStorage', () => {
  assert(html.includes('TokenStorage'), 'Missing TokenStorage reference');
  assert(html.includes('hasToken'), 'Missing hasToken() call for auth guard');
  assert(html.includes('/login.html'), 'Missing redirect to /login.html for unauthenticated users');
});

test('loads tokenStorage.js module', () => {
  assert(html.includes('/js/tokenStorage.js'), 'Missing tokenStorage.js script tag');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
