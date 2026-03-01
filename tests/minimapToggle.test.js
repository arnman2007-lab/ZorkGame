'use strict';

const MinimapCanvas = require('../public/js/minimapCanvas');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', JSON.stringify(expected), '| got:', JSON.stringify(actual));
    failed++;
  }
}

// --- DOM mock helpers ---

function makeContent() {
  return {
    id: MinimapCanvas.CONTENT_ID,
    style: { display: '' }
  };
}

// =========================================================
// Reset visible state to true before each group via show()
// =========================================================

// =========================================================
console.log('\n=== MinimapToggle: exported API ===');

assert('CONTENT_ID'   in MinimapCanvas, 'exports CONTENT_ID');
assert('_getContent'  in MinimapCanvas, 'exports _getContent');
assert('isVisible'    in MinimapCanvas, 'exports isVisible');
assert('show'         in MinimapCanvas, 'exports show');
assert('hide'         in MinimapCanvas, 'exports hide');
assert('toggle'       in MinimapCanvas, 'exports toggle');

assertEqual(typeof MinimapCanvas.CONTENT_ID,  'string',   'CONTENT_ID is a string');
assertEqual(MinimapCanvas.CONTENT_ID,          'minimap-content', 'CONTENT_ID value is minimap-content');
assertEqual(typeof MinimapCanvas.isVisible,    'function', 'isVisible is a function');
assertEqual(typeof MinimapCanvas.show,         'function', 'show is a function');
assertEqual(typeof MinimapCanvas.hide,         'function', 'hide is a function');
assertEqual(typeof MinimapCanvas.toggle,       'function', 'toggle is a function');

// =========================================================
console.log('\n=== MinimapToggle: initial state ===');

// Ensure visible state is reset to true for a clean baseline
MinimapCanvas.show();
assert(MinimapCanvas.isVisible() === true, 'isVisible() returns true initially after show()');

// =========================================================
console.log('\n=== MinimapToggle: hide() ===');

(function () {
  var content = makeContent();
  MinimapCanvas.show();

  var result = MinimapCanvas.hide({ contentEl: content });
  assertEqual(result, false, 'hide() returns false');
  assert(MinimapCanvas.isVisible() === false, 'isVisible() is false after hide()');
  assertEqual(content.style.display, 'none', 'content.style.display is "none" after hide()');
})();

// =========================================================
console.log('\n=== MinimapToggle: show() ===');

(function () {
  var content = makeContent();
  // Start hidden
  MinimapCanvas.hide({ contentEl: content });

  var result = MinimapCanvas.show({ contentEl: content });
  assertEqual(result, true, 'show() returns true');
  assert(MinimapCanvas.isVisible() === true, 'isVisible() is true after show()');
  assertEqual(content.style.display, '', 'content.style.display is "" after show()');
})();

// =========================================================
console.log('\n=== MinimapToggle: toggle() ===');

(function () {
  var content = makeContent();
  MinimapCanvas.show();

  // First toggle: visible → hidden
  var r1 = MinimapCanvas.toggle({ contentEl: content });
  assertEqual(r1, false, 'first toggle() returns false (now hidden)');
  assert(MinimapCanvas.isVisible() === false, 'isVisible() false after first toggle');
  assertEqual(content.style.display, 'none', 'content hidden after first toggle');

  // Second toggle: hidden → visible
  var r2 = MinimapCanvas.toggle({ contentEl: content });
  assertEqual(r2, true, 'second toggle() returns true (now visible)');
  assert(MinimapCanvas.isVisible() === true, 'isVisible() true after second toggle');
  assertEqual(content.style.display, '', 'content visible after second toggle');
})();

// =========================================================
console.log('\n=== MinimapToggle: multiple hide() calls are idempotent ===');

(function () {
  var content = makeContent();
  MinimapCanvas.show();
  MinimapCanvas.hide({ contentEl: content });
  var r = MinimapCanvas.hide({ contentEl: content });
  assertEqual(r, false, 'second hide() still returns false');
  assert(MinimapCanvas.isVisible() === false, 'isVisible() still false after double hide');
  assertEqual(content.style.display, 'none', 'content.style.display still none after double hide');
})();

// =========================================================
console.log('\n=== MinimapToggle: multiple show() calls are idempotent ===');

(function () {
  var content = makeContent();
  MinimapCanvas.show({ contentEl: content });
  var r = MinimapCanvas.show({ contentEl: content });
  assertEqual(r, true, 'second show() still returns true');
  assert(MinimapCanvas.isVisible() === true, 'isVisible() still true after double show');
  assertEqual(content.style.display, '', 'content.style.display still "" after double show');
})();

// =========================================================
console.log('\n=== MinimapToggle: _getContent with injected contentEl ===');

(function () {
  var content = makeContent();
  var got = MinimapCanvas._getContent({ contentEl: content });
  assert(got === content, '_getContent returns injected contentEl');
})();

(function () {
  var got = MinimapCanvas._getContent({ contentEl: null });
  assert(got === null, '_getContent returns null when contentEl is null');
})();

// =========================================================
console.log('\n=== MinimapToggle: hide/show without contentEl (no-op on DOM) ===');

(function () {
  MinimapCanvas.show();
  var r = MinimapCanvas.hide({});
  assertEqual(r, false, 'hide() returns false even without contentEl');
  assert(MinimapCanvas.isVisible() === false, 'isVisible() false after hide without contentEl');

  var r2 = MinimapCanvas.show({});
  assertEqual(r2, true, 'show() returns true even without contentEl');
  assert(MinimapCanvas.isVisible() === true, 'isVisible() true after show without contentEl');
})();

// =========================================================
console.log('\n=== MinimapToggle: toggle() sequence without contentEl ===');

(function () {
  MinimapCanvas.show();
  var r1 = MinimapCanvas.toggle({});
  assertEqual(r1, false, 'toggle without contentEl: first call returns false');
  var r2 = MinimapCanvas.toggle({});
  assertEqual(r2, true, 'toggle without contentEl: second call returns true');
})();

// =========================================================
// Final cleanup: leave visible = true
MinimapCanvas.show();

// =========================================================
console.log('\n=== MinimapToggle: summary ===');
console.log('Passed:', passed);
console.log('Failed:', failed);

if (failed > 0) {
  process.exit(1);
}
