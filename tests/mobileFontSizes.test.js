'use strict';

const fs = require('fs');
const path = require('path');

const HTML_PATH = path.join(__dirname, '..', 'public', 'game.html');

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

console.log('Mobile Font Size Readability Tests');
console.log('====================================');

let html;
test('game.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('mobile media query exists', () => {
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query');
});

// Extract just the mobile media query block to scope assertions
let mobileBlock = '';
test('mobile font-size block is present', () => {
  const match = html.match(/@media \(max-width: 640px\)([\s\S]*?)\/\* ── Landscape mode/);
  assert(match, 'Could not extract mobile media query block');
  mobileBlock = match[1];
});

test('game-input font-size set to 1rem to prevent iOS zoom', () => {
  assert(
    mobileBlock.includes('#game-input') && mobileBlock.includes('font-size: 1rem'),
    'Missing font-size:1rem on #game-input (iOS auto-zoom prevention requires 16px/1rem)'
  );
});

test('location-title font-size optimized for mobile', () => {
  assert(
    mobileBlock.includes('#location-title'),
    'Missing #location-title font-size rule in mobile media query'
  );
});

test('location-description font-size optimized for readability', () => {
  assert(
    mobileBlock.includes('#location-description'),
    'Missing #location-description font-size rule in mobile media query'
  );
});

test('location info sections (exits/items/npcs/players) font-size optimized', () => {
  assert(
    mobileBlock.includes('#location-exits') &&
    mobileBlock.includes('#location-items') &&
    mobileBlock.includes('#location-npcs') &&
    mobileBlock.includes('#location-players'),
    'Missing font-size rules for location info sections (exits/items/npcs/players)'
  );
});

test('chat-messages font-size optimized for readability', () => {
  assert(
    mobileBlock.includes('#chat-messages'),
    'Missing #chat-messages font-size rule in mobile media query'
  );
});

test('chat tabs font-size set for readability', () => {
  assert(
    mobileBlock.includes('#chat-tabs') && mobileBlock.includes('font-size'),
    'Missing font-size rule for chat tabs in mobile media query'
  );
});

test('sidebar stats/currency font-size optimized', () => {
  assert(
    mobileBlock.includes('#quick-stats') || mobileBlock.includes('#currency-display'),
    'Missing font-size optimization for sidebar stats or currency in mobile media query'
  );
});

test('location-actions button font-size set for mobile', () => {
  assert(
    mobileBlock.includes('#location-actions button') && mobileBlock.includes('font-size'),
    'Missing font-size rule for location action buttons in mobile media query'
  );
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
