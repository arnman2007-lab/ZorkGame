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

console.log('Mobile Responsive Layout Tests');
console.log('================================');

let html;
test('game.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('has viewport meta tag for mobile', () => {
  assert(html.includes('name="viewport"'), 'Missing viewport meta tag');
  assert(html.includes('width=device-width'), 'Viewport meta missing width=device-width');
});

test('has mobile media query style block', () => {
  assert(html.includes('@media (max-width: 640px)'), 'Missing mobile media query @media (max-width: 640px)');
});

test('mobile layout: game-layout grid overrides to single column', () => {
  assert(
    html.includes('grid-template-columns: 1fr !important'),
    'Missing single-column grid override for mobile'
  );
});

test('mobile layout: game-layout grid-template-rows set for mobile', () => {
  assert(
    html.includes('grid-template-rows: 1fr auto auto !important'),
    'Missing grid-template-rows override for mobile'
  );
});

test('mobile layout: sidebar hidden by default on mobile', () => {
  const mediaBlock = html.match(/@media \(max-width: 640px\)[^<]*/s);
  assert(mediaBlock, 'No mobile media query block found');
  assert(
    html.includes('#game-sidebar') && html.includes('display: none'),
    'Missing sidebar display:none rule for mobile'
  );
});

test('mobile layout: sidebar visible when mobile-visible class added', () => {
  assert(
    html.includes('#game-sidebar.mobile-visible'),
    'Missing .mobile-visible class rule for mobile sidebar'
  );
});

test('mobile layout: minimap hidden on mobile', () => {
  assert(
    html.includes('#game-minimap') && html.includes('display: none !important'),
    'Missing minimap display:none rule for mobile'
  );
});

test('mobile layout: game-main border removed on mobile', () => {
  assert(
    html.includes('border-right: none !important'),
    'Missing border-right:none override for mobile main panel'
  );
});

test('mobile layout: chat max-height set for mobile', () => {
  assert(
    html.includes('#game-chat') && html.includes('max-height: 140px'),
    'Missing max-height for chat on mobile'
  );
});

test('mobile layout: input area full width on mobile', () => {
  assert(
    html.includes('#game-input-area') && html.includes('grid-column: 1 !important'),
    'Missing full-width grid-column override for input area on mobile'
  );
});

test('has mobile inventory toggle button', () => {
  assert(html.includes('id="mobile-inv-btn"'), 'Missing mobile-inv-btn element');
  assert(
    html.includes('mobile-inv-btn') && html.includes('display:none'),
    'Mobile inv button should be hidden by default (shown via CSS on mobile)'
  );
});

test('mobile-inv-btn shown via CSS on mobile', () => {
  assert(
    html.includes('#mobile-inv-btn') && html.includes('display: inline-flex !important'),
    'Missing CSS rule to show mobile-inv-btn on mobile screens'
  );
});

test('inventory toggle JS handles mobile layout separately', () => {
  assert(html.includes('isMobile()'), 'Missing isMobile() helper in toggle JS');
  assert(html.includes('mobile-visible'), 'Inventory toggle JS should use mobile-visible class');
});

test('inventory toggle JS listens on mobile-inv-btn', () => {
  assert(
    html.includes("mobileInvBtn.addEventListener('click', toggleSidebar)") ||
    html.includes('mobileInvBtn.addEventListener(\'click\''),
    'Missing click listener on mobileInvBtn'
  );
});

test('header stats use flex-wrap on mobile', () => {
  assert(
    html.includes('#header-stats') && html.includes('flex-wrap: wrap'),
    'Missing flex-wrap for header stats on mobile'
  );
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
