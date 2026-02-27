'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'characters.html');
const CharacterCard = require('../public/js/characterCard');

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

console.log('Character Deletion Tests');
console.log('========================');

let html;
test('characters.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('characters.html has delete confirmation modal', () => {
  assert(html.includes('id="delete-confirm-modal"'), 'Missing element with id="delete-confirm-modal"');
});

test('characters.html has delete character name display', () => {
  assert(html.includes('id="delete-character-name"'), 'Missing element with id="delete-character-name"');
});

test('characters.html has delete confirm button', () => {
  assert(html.includes('id="delete-confirm-btn"'), 'Missing element with id="delete-confirm-btn"');
});

test('characters.html has delete cancel button', () => {
  assert(html.includes('id="delete-cancel-btn"'), 'Missing element with id="delete-cancel-btn"');
});

test('characters.html has handleDeleteCharacter function', () => {
  assert(html.includes('function handleDeleteCharacter'), 'Missing handleDeleteCharacter function');
});

test('characters.html has confirmDeleteCharacter function', () => {
  assert(html.includes('function confirmDeleteCharacter'), 'Missing confirmDeleteCharacter function');
});

test('characters.html has cancelDeleteCharacter function', () => {
  assert(html.includes('function cancelDeleteCharacter'), 'Missing cancelDeleteCharacter function');
});

test('characters.html confirmation modal is hidden by default', () => {
  assert(
    html.includes('id="delete-confirm-modal" class="hidden') ||
    html.includes('delete-confirm-modal" class="hidden'),
    'Delete modal should have "hidden" class by default'
  );
});

test('characters.html DELETE API call uses correct endpoint pattern', () => {
  assert(html.includes('/api/characters/'), 'Missing DELETE /api/characters/ endpoint call');
  assert(html.includes("method: 'DELETE'"), 'Missing DELETE method in fetch call');
});

// CharacterCard module tests
const sampleCharacter = { id: 7, name: 'Legolas', level: 15, race: 'Elf', class: 'Ranger' };

test('CharacterCard renders a delete button', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('character-delete-btn'), 'Card should have an element with class "character-delete-btn"');
});

test('CharacterCard delete button contains "Delete" text', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('Delete'), 'Card should have a Delete button');
});

test('CharacterCard delete button has data-character-id attribute', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('data-character-id="7"'), 'Delete button should have data-character-id with correct id');
});

test('CharacterCard delete button calls handleDeleteCharacter', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('handleDeleteCharacter'), 'Delete button should call handleDeleteCharacter');
});

test('CharacterCard delete button has data-character-name with escaped name', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('data-character-name="Legolas"'), 'Delete button should have data-character-name attribute');
});

test('CharacterCard delete button data-character-name escapes XSS in name', () => {
  const evilChar = { id: 1, name: '<script>xss</script>', level: 1, race: 'Orc', class: 'Warrior' };
  const cardHtml = CharacterCard.render(evilChar);
  assert(!cardHtml.includes('data-character-name="<script>'), 'data-character-name should not contain raw script tag');
  assert(cardHtml.includes('&lt;script&gt;'), 'data-character-name should escape HTML in name');
});

test('CharacterCard still renders Play button alongside Delete button', () => {
  const cardHtml = CharacterCard.render(sampleCharacter);
  assert(cardHtml.includes('character-play-btn'), 'Card should still have character-play-btn');
  assert(cardHtml.includes('character-delete-btn'), 'Card should have character-delete-btn');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
