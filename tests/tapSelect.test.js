'use strict';

const TapSelect = require('../public/js/tapSelect');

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

function makeEl(attrs, parentEl) {
  var attrMap = attrs || {};
  var clickCount = 0;
  var el = {
    tagName: 'BUTTON',
    getAttribute: function (name) {
      return (name in attrMap) ? attrMap[name] : null;
    },
    get parentElement() { return parentEl || null; },
    click: function () { clickCount++; },
    get clickCount() { return clickCount; }
  };
  return el;
}

function makeContainerEl() {
  var listeners = {};
  var el = {
    tagName: 'DIV',
    getAttribute: function () { return null; },
    get parentElement() { return null; },
    click: function () {},
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners
  };
  return el;
}

function makeTouchEvent(changedTouches, target, preventDefaultFn) {
  return {
    changedTouches: changedTouches || [],
    target: target || null,
    preventDefault: preventDefaultFn || function () {}
  };
}

function makeTouch(id, x, y) {
  return { identifier: id, clientX: x, clientY: y };
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof TapSelect.init === 'function', 'init is a function');
assert(typeof TapSelect.findTapTarget === 'function', 'findTapTarget is a function');
assert(typeof TapSelect.handleTouchStart === 'function', 'handleTouchStart is a function');
assert(typeof TapSelect.handleTouchEnd === 'function', 'handleTouchEnd is a function');
assert(typeof TapSelect.reset === 'function', 'reset is a function');
assert(typeof TapSelect.TAP_MAX_DISTANCE === 'number', 'TAP_MAX_DISTANCE is a number');
assert(typeof TapSelect.ATTR === 'string', 'ATTR is a string');
assertEqual(TapSelect.ATTR, 'data-tap-select', 'ATTR is data-tap-select');

// --- findTapTarget ---

console.log('\n[findTapTarget]');

var tapEl = makeEl({ 'data-tap-select': 'true' });
assert(TapSelect.findTapTarget(tapEl) === tapEl, 'returns element with data-tap-select attribute');

var noAttrEl = makeEl({});
assert(TapSelect.findTapTarget(noAttrEl) === null, 'returns null for element without data-tap-select');

var childEl = makeEl({}, tapEl);
assert(TapSelect.findTapTarget(childEl) === tapEl, 'walks up to parent with data-tap-select');

assert(TapSelect.findTapTarget(null) === null, 'returns null for null input');
assert(TapSelect.findTapTarget({}) === null, 'returns null for element without tagName');

// --- handleTouchStart / handleTouchEnd: tap triggers click ---

console.log('\n[tap triggers click]');

TapSelect.reset();
var btn = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 100, 200)], btn));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 100, 200)], btn));
assertEqual(btn.clickCount, 1, 'exact same position tap triggers click');

TapSelect.reset();
var btn2 = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 100, 200)], btn2));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 105, 203)], btn2)); // within 10px
assertEqual(btn2.clickCount, 1, 'small movement (within threshold) still triggers click');

// --- handleTouchEnd: swipe does not trigger click ---

console.log('\n[swipe does not trigger click]');

TapSelect.reset();
var btn3 = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], btn3));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 50, 0)], btn3)); // 50px movement
assertEqual(btn3.clickCount, 0, 'large horizontal movement (swipe) does not trigger click');

TapSelect.reset();
var btn4 = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], btn4));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 80)], btn4)); // 80px vertical movement
assertEqual(btn4.clickCount, 0, 'large vertical movement (swipe) does not trigger click');

TapSelect.reset();
var btn5 = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], btn5));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 11, 0)], btn5)); // just over threshold
assertEqual(btn5.clickCount, 0, 'movement just over threshold does not trigger click');

// --- handleTouchEnd: non-tap-select element does not trigger click ---

console.log('\n[non-tap-select element skipped]');

TapSelect.reset();
var plainEl = makeEl({});
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], plainEl));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 0)], plainEl));
assertEqual(plainEl.clickCount, 0, 'element without data-tap-select does not get clicked');

// --- handleTouchEnd: preventDefault called on tap ---

console.log('\n[preventDefault called on tap]');

TapSelect.reset();
var preventDefaultCalled = false;
var tapBtn = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], tapBtn));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 0)], tapBtn, function () {
  preventDefaultCalled = true;
}));
assert(preventDefaultCalled, 'preventDefault is called when tap triggers click');

TapSelect.reset();
var preventDefaultCalled2 = false;
var noTapBtn = makeEl({});
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], noTapBtn));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 0)], noTapBtn, function () {
  preventDefaultCalled2 = true;
}));
assert(!preventDefaultCalled2, 'preventDefault is not called when no tap-select target');

// --- multi-touch: only tap identifier triggers click ---

console.log('\n[multi-touch handling]');

TapSelect.reset();
var tapBtn2 = makeEl({ 'data-tap-select': 'true' });
var tapBtn3 = makeEl({ 'data-tap-select': 'true' });
// Two simultaneous touches, both taps
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], tapBtn2));
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(2, 50, 50)], tapBtn3));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 0)], tapBtn2));
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(2, 50, 50)], tapBtn3));
assertEqual(tapBtn2.clickCount, 1, 'first touch tap triggers click');
assertEqual(tapBtn3.clickCount, 1, 'second touch tap triggers click');

// --- unmatched touchend (no prior touchstart) is ignored ---

console.log('\n[unmatched touchend ignored]');

TapSelect.reset();
var orphanBtn = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(99, 0, 0)], orphanBtn));
assertEqual(orphanBtn.clickCount, 0, 'touchend without matching touchstart is ignored');

// --- reset clears state ---

console.log('\n[reset]');

TapSelect.reset();
var resetBtn = makeEl({ 'data-tap-select': 'true' });
TapSelect.handleTouchStart(makeTouchEvent([makeTouch(1, 0, 0)], resetBtn));
TapSelect.reset();
TapSelect.handleTouchEnd(makeTouchEvent([makeTouch(1, 0, 0)], resetBtn));
assertEqual(resetBtn.clickCount, 0, 'reset clears touch state; subsequent touchend does not trigger click');

// --- null safety ---

console.log('\n[null safety]');

TapSelect.reset();
TapSelect.handleTouchStart(null);
assert(true, 'handleTouchStart with null does not throw');

TapSelect.handleTouchEnd(null);
assert(true, 'handleTouchEnd with null does not throw');

TapSelect.handleTouchStart({ changedTouches: [] });
assert(true, 'handleTouchStart with empty changedTouches does not throw');

TapSelect.handleTouchEnd({ changedTouches: [] });
assert(true, 'handleTouchEnd with empty changedTouches does not throw');

// --- init ---

console.log('\n[init]');

var containerEl = makeContainerEl();
var returned = TapSelect.init({ el: containerEl });
assert(returned === containerEl, 'init returns the element');
assert(containerEl._listeners['touchstart'] && containerEl._listeners['touchstart'].length > 0, 'init attaches touchstart listener');
assert(containerEl._listeners['touchend'] && containerEl._listeners['touchend'].length > 0, 'init attaches touchend listener');

var nullResult = TapSelect.init({ el: null, document: null });
assertEqual(nullResult, null, 'init returns null when no element or document available');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
