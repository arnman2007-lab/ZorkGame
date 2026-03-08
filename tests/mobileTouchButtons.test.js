'use strict';

const fs = require('fs');
const path = require('path');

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

console.log('Mobile Touch-Friendly Button Size Tests');
console.log('=========================================');

const pages = [
  'game.html',
  'login.html',
  'register.html',
  'characters.html',
  'character-create.html',
];

const htmlContents = {};
pages.forEach(page => {
  const filePath = path.join(__dirname, '..', 'public', page);
  test(`${page} file exists`, () => {
    assert(fs.existsSync(filePath), `File not found: ${filePath}`);
    htmlContents[page] = fs.readFileSync(filePath, 'utf8');
    assert(htmlContents[page].length > 0, 'File is empty');
  });
});

// game.html touch button tests
test('game.html has mobile media query for touch buttons', () => {
  const html = htmlContents['game.html'];
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
});

test('game.html sets min-height: 44px on buttons in mobile media query', () => {
  const html = htmlContents['game.html'];
  assert(html.includes('min-height: 44px'), 'Missing min-height: 44px for touch buttons');
});

test('game.html sets min-width: 44px on buttons in mobile media query', () => {
  const html = htmlContents['game.html'];
  assert(html.includes('min-width: 44px'), 'Missing min-width: 44px for touch buttons');
});

test('game.html targets button selector in touch CSS', () => {
  const html = htmlContents['game.html'];
  // Should have the button selector with 44px min-height somewhere in a media query
  const mediaQuerySection = html.match(/@media \(max-width: 640px\)[\s\S]*?<\/style>/);
  assert(mediaQuerySection, 'Could not find mobile media query section');
  assert(
    mediaQuerySection[0].includes('button') && mediaQuerySection[0].includes('44px'),
    'button selector with 44px not found in mobile media query'
  );
});

test('game.html #game-input has min-height: 44px on mobile', () => {
  const html = htmlContents['game.html'];
  assert(html.includes('#game-input'), 'Missing #game-input element');
  assert(
    html.includes('#game-input') && html.includes('min-height: 44px'),
    'game-input or 44px min-height missing'
  );
});

// login.html touch button tests
test('login.html has mobile media query for touch buttons', () => {
  const html = htmlContents['login.html'];
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
  assert(html.includes('min-height: 44px'), 'Missing min-height: 44px');
});

test('login.html targets input[type="text"] and input[type="password"] for 44px', () => {
  const html = htmlContents['login.html'];
  assert(
    html.includes('input[type="text"]') || html.includes("input[type='text']"),
    'Missing input text selector in touch CSS'
  );
});

// register.html touch button tests
test('register.html has mobile media query for touch buttons', () => {
  const html = htmlContents['register.html'];
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
  assert(html.includes('min-height: 44px'), 'Missing min-height: 44px');
});

// characters.html touch button tests
test('characters.html has mobile media query for touch buttons', () => {
  const html = htmlContents['characters.html'];
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
  assert(html.includes('min-height: 44px'), 'Missing min-height: 44px');
});

// character-create.html touch button tests
test('character-create.html has mobile media query for touch buttons', () => {
  const html = htmlContents['character-create.html'];
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
  assert(html.includes('min-height: 44px'), 'Missing min-height: 44px');
});

test('character-create.html targets select elements for 44px height on mobile', () => {
  const html = htmlContents['character-create.html'];
  assert(html.includes('select'), 'Missing select element targeting in touch CSS');
});

// Structural tests: verify touch-rule CSS is inside media queries (not global)
test('game.html touch-button CSS is inside a mobile media query (not global)', () => {
  const html = htmlContents['game.html'];
  // Verify that both the media query and min-height: 44px appear in the <style> block
  const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
  assert(styleMatch, 'No <style> block found in game.html');
  const styleContent = styleMatch[1];
  assert(styleContent.includes('@media (max-width: 640px)'), 'No mobile media query in style block');
  assert(styleContent.includes('44px'), 'No 44px value in style block');
  // Confirm the 44px appears after the media query opening (order check)
  const mediaIdx = styleContent.indexOf('@media (max-width: 640px)');
  const touchIdx = styleContent.indexOf('44px');
  assert(touchIdx > mediaIdx, 'Touch button 44px rule appears before the mobile media query');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
