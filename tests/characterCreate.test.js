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

test('has onNameInput function defined', () => {
  assert(html.includes('function onNameInput()'), 'Missing onNameInput function definition');
});

test('has validateNameClient function for client-side name validation', () => {
  assert(html.includes('function validateNameClient('), 'Missing validateNameClient function');
});

test('name validation enforces minimum length of 2', () => {
  assert(html.includes('length < 2'), 'Missing minimum length check (< 2)');
  assert(html.includes('at least 2 characters'), 'Missing minimum length error message');
});

test('name validation enforces maximum length of 50', () => {
  assert(html.includes('length > 50'), 'Missing maximum length check (> 50)');
  assert(html.includes('at most 50 characters'), 'Missing maximum length error message');
});

test('name validation enforces character format via regex', () => {
  assert(html.includes('/^[a-zA-Z][a-zA-Z0-9'), 'Missing name format regex validation');
});

test('onNameInput shows error for invalid name', () => {
  assert(html.includes("classList.remove('hidden')"), 'Missing classList.remove hidden for error display');
  assert(html.includes("classList.add('hidden')"), 'Missing classList.add hidden for error clear');
});

test('onNameInput adds border-red-500 on invalid name', () => {
  assert(html.includes("classList.add('border-red-500')"), 'Missing red border class for invalid name');
});

test('onNameInput adds border-green-500 on valid name', () => {
  assert(html.includes("classList.add('border-green-500')"), 'Missing green border class for valid name');
});

test('onNameInput clears error for empty input', () => {
  assert(html.includes('name.length === 0'), 'Missing empty input check in onNameInput');
});

test('has updateCharacterPreview function defined', () => {
  assert(html.includes('function updateCharacterPreview()'), 'Missing updateCharacterPreview function definition');
});

test('updateCharacterPreview shows preview when name, race, and class are set', () => {
  assert(html.includes("previewEl.classList.remove('hidden')"), 'Missing classList.remove hidden to show preview');
  assert(html.includes("previewEl.classList.add('hidden')"), 'Missing classList.add hidden to hide preview when fields missing');
});

test('updateCharacterPreview displays character name, race, class, and level', () => {
  assert(html.includes('>Name:</span>'), 'Missing Name field in preview');
  assert(html.includes('>Race:</span>'), 'Missing Race field in preview');
  assert(html.includes('>Class:</span>'), 'Missing Class field in preview');
  assert(html.includes('>Level:</span>'), 'Missing Level field in preview');
});

test('updateCharacterPreview is called from onNameInput, onRaceChange, and onClassChange', () => {
  // Count occurrences to verify it's called from multiple places
  const callCount = (html.match(/updateCharacterPreview\(\)/g) || []).length;
  assert(callCount >= 3, `updateCharacterPreview() should be called at least 3 times, found ${callCount}`);
});

test('handleCreateCharacter is an async function', () => {
  assert(html.includes('async function handleCreateCharacter('), 'handleCreateCharacter must be an async function');
});

test('handleCreateCharacter calls TokenStorage.getToken()', () => {
  assert(html.includes('TokenStorage.getToken()'), 'Missing TokenStorage.getToken() call in submit handler');
});

test('handleCreateCharacter calls CharactersApi.createCharacter', () => {
  assert(html.includes('CharactersApi.createCharacter('), 'Missing CharactersApi.createCharacter() call in submit handler');
});

test('handleCreateCharacter shows loading state on button', () => {
  assert(html.includes("'Creating...'"), 'Missing loading state text "Creating..." on submit button');
});

test('handleCreateCharacter re-enables button on error', () => {
  assert(html.includes("'Create Character'"), 'Missing button text reset to "Create Character" on error');
});

test('handleCreateCharacter validates missing race before submitting', () => {
  assert(html.includes("'Please select a race'"), 'Missing client-side race validation message');
});

test('handleCreateCharacter validates missing class before submitting', () => {
  assert(html.includes("'Please select a class'"), 'Missing client-side class validation message');
});

test('handleCreateCharacter shows success message on creation', () => {
  assert(html.includes('Character created!'), 'Missing success message text after character creation');
});

test('handleCreateCharacter redirects to characters.html on success', () => {
  const charHtmlCount = (html.match(/\/characters\.html/g) || []).length;
  assert(charHtmlCount >= 2, 'handleCreateCharacter should redirect to /characters.html on success (in addition to back button link)');
});

test('handleCreateCharacter handles field-level errors from API response', () => {
  assert(html.includes('error.details'), 'Missing error.details parsing for field-level API validation errors');
});

test('handleCreateCharacter handles 401 unauthorized by redirecting to login', () => {
  assert(html.includes('result.status === 401'), 'Missing 401 check for redirect to login');
});

test('loads charactersApi.js module', () => {
  assert(html.includes('/js/charactersApi.js'), 'Missing charactersApi.js script tag');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
