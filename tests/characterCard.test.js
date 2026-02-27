'use strict';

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

console.log('CharacterCard Tests');
console.log('===================');

const sampleCharacter = {
  id: 42,
  name: 'Aragorn',
  level: 10,
  race: 'Human',
  class: 'Warrior',
};

test('render returns a non-empty HTML string', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(typeof html === 'string', 'render() should return a string');
  assert(html.length > 0, 'render() should return non-empty string');
});

test('rendered card contains character name', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('Aragorn'), 'Card should include character name');
});

test('rendered card shows level', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('Lv 10') || html.includes('Lv&nbsp;10'), 'Card should display level');
});

test('rendered card shows race', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('Human'), 'Card should include character race');
});

test('rendered card shows class', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('Warrior'), 'Card should include character class');
});

test('rendered card has a Play button', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('Play'), 'Card should have a Play button');
});

test('rendered card contains handleCharacterSelect with character id', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('handleCharacterSelect(42)'), 'Play button should call handleCharacterSelect with the correct id');
});

test('rendered card has character-card CSS class', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('character-card'), 'Card wrapper should have class "character-card"');
});

test('rendered card has character-name element', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('character-name'), 'Card should have a character-name element');
});

test('rendered card has character-level element', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('character-level'), 'Card should have a character-level element');
});

test('rendered card has character-race-class element', () => {
  const html = CharacterCard.render(sampleCharacter);
  assert(html.includes('character-race-class'), 'Card should have a character-race-class element');
});

test('escapeHtml escapes & < > " and single quote', () => {
  assert(CharacterCard.escapeHtml('&') === '&amp;', 'Should escape &');
  assert(CharacterCard.escapeHtml('<') === '&lt;', 'Should escape <');
  assert(CharacterCard.escapeHtml('>') === '&gt;', 'Should escape >');
  assert(CharacterCard.escapeHtml('"') === '&quot;', 'Should escape "');
  assert(CharacterCard.escapeHtml("'") === '&#39;', "Should escape '");
});

test('render escapes malicious name to prevent XSS', () => {
  const evilChar = { id: 1, name: '<script>alert(1)</script>', level: 1, race: 'Elf', class: 'Mage' };
  const html = CharacterCard.render(evilChar);
  assert(!html.includes('<script>'), 'Rendered card should not contain raw <script> tag');
  assert(html.includes('&lt;script&gt;'), 'XSS attempt should be escaped in output');
});

test('render escapes malicious race/class values', () => {
  const evilChar = { id: 2, name: 'Hero', level: 5, race: '<b>orc</b>', class: '"Thief"' };
  const html = CharacterCard.render(evilChar);
  assert(!html.includes('<b>'), 'Race should not contain raw HTML tags');
  assert(html.includes('&lt;b&gt;'), 'Race HTML should be escaped');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
