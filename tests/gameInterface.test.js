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

test('has character name element in header', () => {
  assert(html.includes('id="char-name"'), 'Missing id="char-name" element in header');
  assert(html.includes('Loading...'), 'Missing default "Loading..." text in char-name');
});

test('has health bar elements in header', () => {
  assert(html.includes('id="hp-bar"'), 'Missing id="hp-bar" health bar fill element');
  assert(html.includes('id="hp-text"'), 'Missing id="hp-text" health bar label element');
  assert(html.includes('bg-red-500'), 'Missing bg-red-500 class on health bar fill');
});

test('has mana bar elements in header', () => {
  assert(html.includes('id="mp-bar"'), 'Missing id="mp-bar" mana bar fill element');
  assert(html.includes('id="mp-text"'), 'Missing id="mp-text" mana bar label element');
  assert(html.includes('bg-blue-500'), 'Missing bg-blue-500 class on mana bar fill');
});

test('has exp bar elements in header', () => {
  assert(html.includes('id="exp-bar"'), 'Missing id="exp-bar" exp bar fill element');
  assert(html.includes('id="exp-text"'), 'Missing id="exp-text" exp bar label element');
  assert(html.includes('bg-amber-500'), 'Missing bg-amber-500 class on exp bar fill');
});

test('has updateHeaderStats function', () => {
  assert(html.includes('function updateHeaderStats'), 'Missing updateHeaderStats function in script');
  assert(html.includes('hp-bar'), 'updateHeaderStats should reference hp-bar');
  assert(html.includes('mp-bar'), 'updateHeaderStats should reference mp-bar');
  assert(html.includes('exp-bar'), 'updateHeaderStats should reference exp-bar');
});

test('header bars have dark background container', () => {
  assert(html.includes('bg-slate-700'), 'Missing bg-slate-700 on bar background containers');
});

test('has location-display container inside game-main', () => {
  assert(html.includes('id="location-display"'), 'Missing id="location-display" wrapper in game-main');
});

test('has location-title element with default text', () => {
  assert(html.includes('id="location-title"'), 'Missing id="location-title" element');
  assert(html.includes('Loading location...'), 'Missing default "Loading location..." text in location-title');
});

test('has location-description element with default text', () => {
  assert(html.includes('id="location-description"'), 'Missing id="location-description" element');
  assert(html.includes('Exploring the world...'), 'Missing default "Exploring the world..." text in location-description');
});

test('has location-exits placeholder div', () => {
  assert(html.includes('id="location-exits"'), 'Missing id="location-exits" placeholder element');
});

test('has location-items placeholder div', () => {
  assert(html.includes('id="location-items"'), 'Missing id="location-items" placeholder element');
});

test('has location-npcs placeholder div', () => {
  assert(html.includes('id="location-npcs"'), 'Missing id="location-npcs" placeholder element');
});

test('has location-players placeholder div', () => {
  assert(html.includes('id="location-players"'), 'Missing id="location-players" placeholder element');
});

test('has updateLocationDisplay function', () => {
  assert(html.includes('function updateLocationDisplay'), 'Missing updateLocationDisplay function in script');
  assert(html.includes('location-title'), 'updateLocationDisplay should reference location-title');
  assert(html.includes('location-description'), 'updateLocationDisplay should reference location-description');
});

// --- Command Input JS module tests ---
const COMMAND_INPUT_JS_PATH = path.join(__dirname, '..', 'public', 'js', 'commandInput.js');
let commandInputJs;

test('commandInput.js file exists', () => {
  assert(fs.existsSync(COMMAND_INPUT_JS_PATH), `File not found: ${COMMAND_INPUT_JS_PATH}`);
  commandInputJs = fs.readFileSync(COMMAND_INPUT_JS_PATH, 'utf8');
  assert(commandInputJs.length > 0, 'commandInput.js is empty');
});

test('commandInput.js references game-input element', () => {
  assert(commandInputJs.includes('game-input'), 'commandInput.js must reference game-input element');
});

test('commandInput.js references game-send-btn element', () => {
  assert(commandInputJs.includes('game-send-btn'), 'commandInput.js must reference game-send-btn element');
});

test('commandInput.js references chat-messages element', () => {
  assert(commandInputJs.includes('chat-messages'), 'commandInput.js must reference chat-messages element');
});

test('commandInput.js handles Enter key', () => {
  assert(commandInputJs.includes("'Enter'") || commandInputJs.includes('"Enter"'), 'commandInput.js must handle Enter key press');
});

test('commandInput.js handles ArrowUp for command history', () => {
  assert(commandInputJs.includes("'ArrowUp'") || commandInputJs.includes('"ArrowUp"'), 'commandInput.js must handle ArrowUp for history navigation');
});

test('commandInput.js handles ArrowDown for command history', () => {
  assert(commandInputJs.includes("'ArrowDown'") || commandInputJs.includes('"ArrowDown"'), 'commandInput.js must handle ArrowDown for history navigation');
});

test('commandInput.js maintains command history array', () => {
  assert(commandInputJs.includes('commandHistory'), 'commandInput.js must maintain a commandHistory array');
});

test('commandInput.js clears input after submit', () => {
  assert(commandInputJs.includes("input.value = ''") || commandInputJs.includes('input.value=""'), 'commandInput.js must clear input after submission');
});

test('commandInput.js dispatches gameCommand custom event', () => {
  assert(commandInputJs.includes('gameCommand'), 'commandInput.js must dispatch a gameCommand custom event');
  assert(commandInputJs.includes('CustomEvent'), 'commandInput.js must use CustomEvent for gameCommand');
});

test('commandInput.js scrolls chat to bottom after message', () => {
  assert(commandInputJs.includes('scrollTop'), 'commandInput.js must scroll chat area to bottom after appending a message');
});

test('game.html loads commandInput.js', () => {
  assert(html.includes('commandInput.js'), 'game.html must load commandInput.js script');
});

// --- Inventory sidebar collapsible tests ---
test('has inventory-content div inside sidebar', () => {
  assert(html.includes('id="inventory-content"'), 'Missing id="inventory-content" div in inventory sidebar');
});

test('inventory toggle button has default [hide] text', () => {
  assert(html.includes('[hide]'), 'inventory-toggle button must default to [hide] text');
});

test('inventory toggle logic changes button text to [show]', () => {
  assert(html.includes('[show]'), 'inventory toggle must set button text to [show] when collapsed');
});

test('inventory toggle handler uses inventoryVisible flag', () => {
  assert(html.includes('inventoryVisible'), 'inventory toggle must track visibility state with inventoryVisible flag');
});

test('inventory toggle hides inventory-content via display none', () => {
  assert(html.includes("display = 'none'") || html.includes("display='none'") || html.includes('display = ""') || html.includes("style.display = 'none'") || html.includes('style.display = ""') || html.includes("style.display='none'"), 'inventory toggle must set inventory-content display to none when hiding');
});

test('inventory toggle updates grid column width when collapsing', () => {
  assert(html.includes('gridTemplateColumns'), 'inventory toggle must update gridTemplateColumns on the game-layout');
  assert(html.includes('32px'), 'inventory toggle must set collapsed sidebar width to 32px');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
