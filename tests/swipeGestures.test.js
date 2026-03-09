'use strict';

const SwipeGestures = require('../public/js/swipeGestures');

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

function makeEl(id) {
  var listeners = {};
  var el = {
    id: id || '',
    tagName: 'DIV',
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

function makeDoc(containerEl) {
  var dispatched = [];
  return {
    getElementById: function (id) {
      if (id === SwipeGestures.CONTAINER_ID && containerEl) return containerEl;
      return null;
    },
    dispatchEvent: function (evt) { dispatched.push(evt); },
    _dispatched: dispatched,
    CustomEvent: function (type, opts) { return { type: type, detail: opts && opts.detail }; }
  };
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof SwipeGestures.init === 'function', 'init is a function');
assert(typeof SwipeGestures.calculateSwipe === 'function', 'calculateSwipe is a function');
assert(typeof SwipeGestures.handleTouchStart === 'function', 'handleTouchStart is a function');
assert(typeof SwipeGestures.handleTouchEnd === 'function', 'handleTouchEnd is a function');
assert(typeof SwipeGestures.reset === 'function', 'reset is a function');
assert(typeof SwipeGestures.CONTAINER_ID === 'string', 'CONTAINER_ID is a string');
assert(typeof SwipeGestures.MIN_DISTANCE === 'number', 'MIN_DISTANCE is a number');
assertEqual(SwipeGestures.CONTAINER_ID, 'game-main', 'CONTAINER_ID is game-main');

// --- calculateSwipe: cardinal directions ---

console.log('\n[calculateSwipe - cardinal directions]');

// Right → e
assertEqual(SwipeGestures.calculateSwipe(0, 0, 100, 0), 'e', 'swipe right → e');
// Left → w
assertEqual(SwipeGestures.calculateSwipe(100, 0, 0, 0), 'w', 'swipe left → w');
// Up → n
assertEqual(SwipeGestures.calculateSwipe(0, 100, 0, 0), 'n', 'swipe up → n');
// Down → s
assertEqual(SwipeGestures.calculateSwipe(0, 0, 0, 100), 's', 'swipe down → s');

// --- calculateSwipe: diagonal directions ---

console.log('\n[calculateSwipe - diagonal directions]');

assertEqual(SwipeGestures.calculateSwipe(0, 100, 100, 0), 'ne', 'swipe up-right → ne');
assertEqual(SwipeGestures.calculateSwipe(100, 100, 0, 0), 'nw', 'swipe up-left → nw');
assertEqual(SwipeGestures.calculateSwipe(0, 0, 100, 100), 'se', 'swipe down-right → se');
assertEqual(SwipeGestures.calculateSwipe(100, 0, 0, 100), 'sw', 'swipe down-left → sw');

// --- calculateSwipe: below threshold ---

console.log('\n[calculateSwipe - threshold]');

assertEqual(SwipeGestures.calculateSwipe(0, 0, 10, 0), null, 'short swipe returns null (below default threshold)');
assertEqual(SwipeGestures.calculateSwipe(0, 0, 5, 0, 40), null, 'short swipe returns null with explicit threshold');
assertEqual(SwipeGestures.calculateSwipe(0, 0, 50, 0, 40), 'e', 'swipe exactly above threshold returns direction');
assertEqual(SwipeGestures.calculateSwipe(0, 0, 0, 0), null, 'zero swipe returns null');

// --- calculateSwipe: custom threshold ---

console.log('\n[calculateSwipe - custom threshold]');

assertEqual(SwipeGestures.calculateSwipe(0, 0, 20, 0, 10), 'e', 'swipe with small threshold returns direction');
assertEqual(SwipeGestures.calculateSwipe(0, 0, 20, 0, 100), null, 'swipe below large threshold returns null');

// --- handleTouchStart / handleTouchEnd with onCommand ---

console.log('\n[handleTouchStart / handleTouchEnd integration]');

SwipeGestures.reset();

var captured = null;
var opts = {
  onCommand: function (dir) { captured = dir; },
  document: null
};

// Simulate swipe right (e)
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 0 }],
  target: makeEl()
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 80, clientY: 0 }]
}, opts);
assertEqual(captured, 'e', 'swipe right fires e command');

// Simulate swipe up (n)
SwipeGestures.reset();
captured = null;
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 100 }],
  target: makeEl()
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 0, clientY: 0 }]
}, opts);
assertEqual(captured, 'n', 'swipe up fires n command');

// Simulate swipe down (s)
SwipeGestures.reset();
captured = null;
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 0 }],
  target: makeEl()
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 0, clientY: 80 }]
}, opts);
assertEqual(captured, 's', 'swipe down fires s command');

// Simulate swipe left (w)
SwipeGestures.reset();
captured = null;
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 80, clientY: 0 }],
  target: makeEl()
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 0, clientY: 0 }]
}, opts);
assertEqual(captured, 'w', 'swipe left fires w command');

// Short swipe does not fire
SwipeGestures.reset();
captured = null;
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 0 }],
  target: makeEl()
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 5, clientY: 0 }]
}, opts);
assertEqual(captured, null, 'short swipe does not fire command');

// --- ignore input elements ---

console.log('\n[handleTouchStart - ignores input elements]');

SwipeGestures.reset();
captured = null;
var inputEl = makeEl();
inputEl.tagName = 'INPUT';
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 0 }],
  target: inputEl
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 80, clientY: 0 }]
}, opts);
assertEqual(captured, null, 'swipe starting on input element does not fire command');

var textareaEl = makeEl();
textareaEl.tagName = 'TEXTAREA';
SwipeGestures.reset();
captured = null;
SwipeGestures.handleTouchStart({
  touches: [{ clientX: 0, clientY: 0 }],
  target: textareaEl
});
SwipeGestures.handleTouchEnd({
  changedTouches: [{ clientX: 80, clientY: 0 }]
}, opts);
assertEqual(captured, null, 'swipe starting on textarea element does not fire command');

// --- null safety ---

console.log('\n[null safety]');

SwipeGestures.reset();
SwipeGestures.handleTouchStart(null);
assert(true, 'handleTouchStart with null does not throw');

SwipeGestures.handleTouchEnd(null, opts);
assert(true, 'handleTouchEnd with null does not throw');

SwipeGestures.handleTouchStart({ touches: [], target: makeEl() });
assert(true, 'handleTouchStart with empty touches does not throw');

SwipeGestures.handleTouchEnd({ changedTouches: [] }, opts);
assert(true, 'handleTouchEnd with empty changedTouches does not throw');

// --- init ---

console.log('\n[init]');

var initEl = makeEl(SwipeGestures.CONTAINER_ID);
var docMock = makeDoc(initEl);
var returned = SwipeGestures.init({ containerEl: initEl, document: docMock });
assert(returned === initEl, 'init returns container element');
assert(initEl._listeners['touchstart'] && initEl._listeners['touchstart'].length > 0, 'init attaches touchstart listener');
assert(initEl._listeners['touchend'] && initEl._listeners['touchend'].length > 0, 'init attaches touchend listener');

// init with no container returns null
var nullResult = SwipeGestures.init({ containerEl: null });
assertEqual(nullResult, null, 'init returns null when containerEl is null');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
