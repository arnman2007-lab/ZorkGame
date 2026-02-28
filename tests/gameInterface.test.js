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

console.log('Game Interface Page Tests');
console.log('=========================');

let html;
test('game.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('has proper HTML structure', () => {
  assert(html.includes('<!DOCTYPE html>'), 'Missing DOCTYPE declaration');
  assert(html.includes('<html'), 'Missing <html> tag');
  assert(html.includes('<head>'), 'Missing <head> tag');
  assert(html.includes('</html>'), 'Missing closing </html> tag');
});

test('has dark theme background class', () => {
  assert(html.includes('bg-slate-900'), 'Missing dark theme bg-slate-900 class');
});

test('loads Tailwind CSS', () => {
  assert(html.includes('tailwindcss'), 'Missing Tailwind CSS script tag');
});

test('loads tokenStorage.js', () => {
  assert(html.includes('/js/tokenStorage.js'), 'Missing tokenStorage.js script tag');
});

test('has authentication guard', () => {
  assert(html.includes('TokenStorage.hasToken()'), 'Missing auth guard TokenStorage.hasToken() check');
  assert(html.includes('/login.html'), 'Missing redirect to /login.html in auth guard');
});

test('has grid layout container', () => {
  assert(html.includes('id="game-layout"'), 'Missing id="game-layout" on grid container');
  assert(html.includes('grid'), 'Missing grid CSS class or style on layout container');
});

test('has game header section', () => {
  assert(html.includes('id="game-header"'), 'Missing id="game-header" element');
});

test('has main content area', () => {
  assert(html.includes('id="game-main"'), 'Missing id="game-main" main content area');
});

test('has inventory sidebar', () => {
  assert(html.includes('id="game-sidebar"'), 'Missing id="game-sidebar" inventory sidebar');
});

test('has chat messages area', () => {
  assert(html.includes('id="game-chat"'), 'Missing id="game-chat" chat messages section');
});

test('has command input field', () => {
  assert(html.includes('id="game-input"'), 'Missing id="game-input" command input element');
  assert(html.includes('id="game-input-area"'), 'Missing id="game-input-area" input wrapper');
});

test('has minimap placeholder', () => {
  assert(html.includes('id="game-minimap"'), 'Missing id="game-minimap" minimap placeholder');
});

test('has send button', () => {
  assert(html.includes('id="game-send-btn"'), 'Missing id="game-send-btn" send button');
});

test('has logout button', () => {
  assert(html.includes('id="logout-btn"'), 'Missing id="logout-btn" logout button');
  assert(html.includes('TokenStorage.clearTokens()'), 'Missing TokenStorage.clearTokens() in logout handler');
});

test('has inventory toggle button', () => {
  assert(html.includes('id="inventory-toggle"'), 'Missing id="inventory-toggle" collapsible sidebar button');
});

test('has command input placeholder text', () => {
  assert(html.includes('Type a command'), 'Missing command input placeholder text');
});

test('html element has dark class for Tailwind dark mode', () => {
  assert(html.includes('class="dark"'), 'Missing class="dark" on <html> element for Tailwind dark mode');
});

test('has tailwind.config block with darkMode class strategy', () => {
  assert(html.includes('tailwind.config'), 'Missing tailwind.config configuration block');
  assert(html.includes("darkMode: 'class'"), "Missing darkMode: 'class' in tailwind.config");
});

test('tailwind config defines custom slate-850 color', () => {
  assert(html.includes('slate-850'), 'Missing custom slate-850 color in tailwind.config');
});

test('has dark scrollbar CSS styles', () => {
  assert(html.includes('::-webkit-scrollbar'), 'Missing ::-webkit-scrollbar dark theme CSS');
});

test('game sidebar uses tailwind class bg-slate-850 instead of inline background-color', () => {
  assert(html.includes('bg-slate-850'), 'Missing bg-slate-850 Tailwind class on game-sidebar');
  assert(!html.includes('background-color: rgb(18 24 38)'), 'game-sidebar still uses inline background-color style instead of Tailwind class');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
