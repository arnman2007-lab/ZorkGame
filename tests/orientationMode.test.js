'use strict';

const OrientationMode = require('../public/js/orientationMode');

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
  const aStr = JSON.stringify(actual);
  const eStr = JSON.stringify(expected);
  if (aStr === eStr) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', eStr, '| got:', aStr);
    failed++;
  }
}

// ── helpers ──────────────────────────────────────────────────────────────────

function makeWin(w, h, matchMediaPortrait) {
  return {
    innerWidth:  w,
    innerHeight: h,
    matchMedia:  matchMediaPortrait !== undefined
      ? function () { return { matches: matchMediaPortrait }; }
      : null,
    screen: null,
    addEventListener: function () {}
  };
}

function makeDoc() {
  var attrs       = {};
  var bodyClasses = [];
  return {
    documentElement: {
      setAttribute:  function (k, v) { attrs[k] = v; },
      getAttribute:  function (k) { return attrs[k] !== undefined ? attrs[k] : null; },
      dispatchEvent: function () {}
    },
    body: {
      classList: {
        remove: function () {
          for (var i = 0; i < arguments.length; i++) {
            var c = arguments[i];
            var idx = bodyClasses.indexOf(c);
            while (idx !== -1) {
              bodyClasses.splice(idx, 1);
              idx = bodyClasses.indexOf(c);
            }
          }
        },
        add: function (c) { bodyClasses.push(c); }
      }
    },
    createEvent: function () {
      return { initEvent: function (n) { this.type = n; }, orientation: null };
    },
    _attrs:       attrs,
    _bodyClasses: bodyClasses
  };
}

// ── API surface ───────────────────────────────────────────────────────────────

console.log('\n[API surface]');
assert(typeof OrientationMode.init              === 'function', 'init is a function');
assert(typeof OrientationMode.detectOrientation === 'function', 'detectOrientation is a function');
assert(typeof OrientationMode.applyOrientation  === 'function', 'applyOrientation is a function');
assert(typeof OrientationMode.getOrientation    === 'function', 'getOrientation is a function');
assert(typeof OrientationMode.addListener       === 'function', 'addListener is a function');
assert(typeof OrientationMode.removeListener    === 'function', 'removeListener is a function');
assert(typeof OrientationMode.PORTRAIT          === 'string',   'PORTRAIT is a string');
assert(typeof OrientationMode.LANDSCAPE         === 'string',   'LANDSCAPE is a string');
assert(typeof OrientationMode.ATTR              === 'string',   'ATTR is a string');
assert(typeof OrientationMode.EVENT_NAME        === 'string',   'EVENT_NAME is a string');

// ── detectOrientation ─────────────────────────────────────────────────────────

console.log('\n[detectOrientation via matchMedia]');
assertEqual(
  OrientationMode.detectOrientation(makeWin(375, 812, true)),
  'portrait',
  'portrait when matchMedia returns true'
);
assertEqual(
  OrientationMode.detectOrientation(makeWin(812, 375, false)),
  'landscape',
  'landscape when matchMedia returns false'
);

console.log('\n[detectOrientation via dimension fallback]');
var wPortrait  = makeWin(375, 812); wPortrait.matchMedia  = null;
var wLandscape = makeWin(812, 375); wLandscape.matchMedia = null;
var wSquare    = makeWin(500, 500); wSquare.matchMedia    = null;

assertEqual(OrientationMode.detectOrientation(wPortrait),  'portrait',  'portrait when h > w (no matchMedia)');
assertEqual(OrientationMode.detectOrientation(wLandscape), 'landscape', 'landscape when w > h (no matchMedia)');
assertEqual(OrientationMode.detectOrientation(wSquare),    'portrait',  'square dimensions treated as portrait');

console.log('\n[detectOrientation edge cases]');
assertEqual(OrientationMode.detectOrientation(null),      'portrait', 'null window returns portrait');
assertEqual(OrientationMode.detectOrientation(undefined), 'portrait', 'undefined window returns portrait');

// ── applyOrientation ──────────────────────────────────────────────────────────

console.log('\n[applyOrientation — portrait]');
var doc1 = makeDoc();
OrientationMode.applyOrientation('portrait', doc1);
assertEqual(doc1._attrs['data-orientation'], 'portrait', 'sets data-orientation=portrait');
assert(doc1._bodyClasses.indexOf('orientation-portrait')  !== -1, 'adds orientation-portrait class');
assert(doc1._bodyClasses.indexOf('orientation-landscape') === -1, 'does not add orientation-landscape class');

console.log('\n[applyOrientation — landscape]');
var doc2 = makeDoc();
OrientationMode.applyOrientation('landscape', doc2);
assertEqual(doc2._attrs['data-orientation'], 'landscape', 'sets data-orientation=landscape');
assert(doc2._bodyClasses.indexOf('orientation-landscape') !== -1, 'adds orientation-landscape class');
assert(doc2._bodyClasses.indexOf('orientation-portrait')  === -1, 'does not add orientation-portrait class');

console.log('\n[applyOrientation — null doc is safe]');
OrientationMode.applyOrientation('portrait', null);
assert(true, 'applyOrientation with null doc does not throw');

// ── getOrientation ────────────────────────────────────────────────────────────

console.log('\n[getOrientation]');
assertEqual(
  OrientationMode.getOrientation({ window: makeWin(375, 812, true) }),
  'portrait',
  'getOrientation returns portrait for portrait window'
);
assertEqual(
  OrientationMode.getOrientation({ window: makeWin(812, 375, false) }),
  'landscape',
  'getOrientation returns landscape for landscape window'
);

// ── addListener / removeListener ──────────────────────────────────────────────

console.log('\n[addListener / removeListener]');

var calls = [];
function handler(o) { calls.push(o); }

OrientationMode.addListener(handler);

var eventListeners = {};
var mockWin = {
  innerWidth:   812,
  innerHeight:  375,
  matchMedia:   function () { return { matches: false }; },
  screen:       null,
  addEventListener: function (evt, fn) {
    eventListeners[evt] = fn;
    // Immediately fire orientationchange to exercise _update path
    if (evt === 'orientationchange') fn();
  }
};
var mockDoc = makeDoc();

OrientationMode.init({ window: mockWin, document: mockDoc });

assert(calls.length >= 1, 'listener is called during init');
assertEqual(calls[calls.length - 1], 'landscape', 'listener receives correct orientation (landscape)');

OrientationMode.removeListener(handler);
var lenBefore = calls.length;

// Fire resize (should NOT call handler after removal)
if (eventListeners['resize']) eventListeners['resize']();
assertEqual(calls.length, lenBefore, 'listener no longer called after removeListener');

// ── init applies orientation to doc ──────────────────────────────────────────

console.log('\n[init applies orientation to document]');
var doc3 = makeDoc();
var winP = {
  innerWidth:   375,
  innerHeight:  812,
  matchMedia:   function () { return { matches: true }; },
  screen:       null,
  addEventListener: function () {}
};
OrientationMode.init({ window: winP, document: doc3 });
assertEqual(doc3._attrs['data-orientation'], 'portrait', 'init sets data-orientation on document');
assert(doc3._bodyClasses.indexOf('orientation-portrait') !== -1, 'init adds orientation-portrait to body');

// ── Summary ───────────────────────────────────────────────────────────────────

console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
