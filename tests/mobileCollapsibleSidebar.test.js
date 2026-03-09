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

console.log('Mobile Collapsible Sidebar Tests');
console.log('=================================');

let html;
test('game.html file exists', () => {
  assert(fs.existsSync(HTML_PATH), `File not found: ${HTML_PATH}`);
  html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(html.length > 0, 'File is empty');
});

test('sidebar slides in from right on mobile (position:fixed + transform)', () => {
  assert(html.includes('#game-sidebar'), 'Missing #game-sidebar element');
  assert(html.includes('position: fixed'), 'Sidebar must be position:fixed on mobile');
  assert(html.includes('translateX(100%)'), 'Sidebar must start off-screen with translateX(100%)');
});

test('sidebar has smooth transition animation', () => {
  assert(html.includes('transition: transform 0.25s ease-in-out'), 'Missing transition on sidebar');
});

test('sidebar slides in when mobile-visible class applied', () => {
  assert(html.includes('#game-sidebar.mobile-visible'), 'Missing .mobile-visible CSS rule');
  assert(html.includes('translateX(0)'), 'mobile-visible should set translateX(0) to show sidebar');
});

test('backdrop overlay element exists', () => {
  assert(html.includes('id="mobile-sidebar-backdrop"'), 'Missing #mobile-sidebar-backdrop element');
});

test('backdrop hidden by default', () => {
  assert(
    html.includes('#mobile-sidebar-backdrop') && html.includes('display: none'),
    'Backdrop must be hidden by default'
  );
});

test('backdrop shown when visible class applied', () => {
  assert(html.includes('#mobile-sidebar-backdrop.visible'), 'Missing .visible CSS rule for backdrop');
  assert(
    html.includes('display: block'),
    'Backdrop .visible class must set display:block'
  );
});

test('backdrop has semi-transparent dark background', () => {
  assert(
    html.includes('rgba(0,0,0,0.55)') || html.includes('rgba(0, 0, 0, 0.55)'),
    'Backdrop should have semi-transparent dark background'
  );
});

test('close button exists inside sidebar', () => {
  assert(html.includes('id="mobile-sidebar-close"'), 'Missing #mobile-sidebar-close button');
  assert(html.includes('Close inventory') || html.includes('close inventory'), 'Close button needs accessible label');
});

test('openMobileSidebar() adds mobile-visible to sidebar', () => {
  assert(html.includes('openMobileSidebar'), 'Missing openMobileSidebar function');
  assert(
    html.includes("sidebar.classList.add('mobile-visible')"),
    'openMobileSidebar must add mobile-visible class'
  );
});

test('closeMobileSidebar() removes mobile-visible from sidebar', () => {
  assert(html.includes('closeMobileSidebar'), 'Missing closeMobileSidebar function');
  assert(
    html.includes("sidebar.classList.remove('mobile-visible')"),
    'closeMobileSidebar must remove mobile-visible class'
  );
});

test('openMobileSidebar() shows backdrop and locks body scroll', () => {
  assert(
    html.includes("backdrop.classList.add('visible')"),
    'openMobileSidebar must show backdrop'
  );
  assert(
    html.includes("document.body.style.overflow = 'hidden'"),
    'openMobileSidebar must lock body scroll'
  );
});

test('closeMobileSidebar() hides backdrop and restores body scroll', () => {
  assert(
    html.includes("backdrop.classList.remove('visible')"),
    'closeMobileSidebar must hide backdrop'
  );
  assert(
    html.includes("document.body.style.overflow = ''"),
    'closeMobileSidebar must restore body scroll'
  );
});

test('backdrop click closes sidebar', () => {
  assert(
    html.includes("backdrop.addEventListener('click', closeMobileSidebar)"),
    'Backdrop must have click listener to close sidebar'
  );
});

test('close button click closes sidebar', () => {
  assert(
    html.includes("mobileCloseBtn.addEventListener('click', closeMobileSidebar)"),
    'Close button must call closeMobileSidebar on click'
  );
});

test('mobile-inv-btn click opens sidebar on mobile', () => {
  assert(html.includes('id="mobile-inv-btn"'), 'Missing mobile-inv-btn');
  assert(
    html.includes('openMobileSidebar()') || html.includes('openMobileSidebar'),
    'mobile-inv-btn should call openMobileSidebar'
  );
});

test('sidebar z-index is above backdrop', () => {
  const sidebarZMatch = html.match(/z-index:\s*(\d+).*?#game-sidebar|#game-sidebar[^}]*z-index:\s*(\d+)/s);
  // backdrop is 199, sidebar should be 200
  assert(
    html.includes('z-index: 200') && html.includes('z-index: 199'),
    'Sidebar (z-index:200) must be above backdrop (z-index:199)'
  );
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
