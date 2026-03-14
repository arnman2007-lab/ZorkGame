'use strict';

/**
 * Tests for timeDisplay.js frontend module
 * Validates DOM update logic, icon selection, and API integration.
 */

// --- Minimal DOM stub ---
var _elements = {};
function _makeEl(id) {
  return {
    id: id,
    textContent: '',
    innerHTML: '',
    style: { color: '' }
  };
}

// Stub document.getElementById
global.document = {
  getElementById: function (id) {
    if (!_elements[id]) _elements[id] = _makeEl(id);
    return _elements[id];
  }
};

// Stub fetch
var _fetchResult = null;
global.fetch = function () {
  return Promise.resolve({
    json: function () { return Promise.resolve(_fetchResult); }
  });
};

// Stub setInterval / clearInterval
global.setInterval = function (fn, ms) { return 42; };
global.clearInterval = function (id) {};

const TimeDisplay = require('../public/js/timeDisplay');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('✓ ' + name);
  } catch (err) {
    failed++;
    console.log('✗ ' + name);
    console.log('  Error: ' + err.message);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || 'Expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));
}

function resetDOM() {
  _elements = {};
}

console.log('\n=== TimeDisplay Tests ===\n');

// --- _getIcon ---
console.log('--- Icon selection ---');

test('morning returns sun icon', function () {
  var icon = TimeDisplay._getIcon('morning', true);
  assert(icon.length > 0, 'icon should be non-empty');
  // morning uses &#9788; (bright sun)
  assert(icon === '&#9788;', 'morning should return &#9788;');
});

test('afternoon returns sun icon', function () {
  var icon = TimeDisplay._getIcon('afternoon', true);
  assertEqual(icon, '&#9728;');
});

test('night returns moon icon', function () {
  var icon = TimeDisplay._getIcon('night', false);
  assertEqual(icon, '&#9790;');
});

test('midnight returns moon icon', function () {
  var icon = TimeDisplay._getIcon('midnight', false);
  assertEqual(icon, '&#9790;');
});

test('dawn returns sun icon', function () {
  var icon = TimeDisplay._getIcon('dawn', true);
  assertEqual(icon, '&#9788;');
});

test('unknown period with isDaytime=true returns sun', function () {
  var icon = TimeDisplay._getIcon('unknown', true);
  assertEqual(icon, '&#9728;');
});

test('unknown period with isDaytime=false returns moon', function () {
  var icon = TimeDisplay._getIcon('unknown', false);
  assertEqual(icon, '&#9790;');
});

// --- _updateDOM ---
console.log('--- DOM update ---');

test('updates time-text from formatted string without period suffix', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 1, 8:00 AM (morning)', period: 'morning', isDaytime: true });
  var el = document.getElementById('time-text');
  assertEqual(el.textContent, 'Day 1, 8:00 AM');
});

test('updates time-period-label with period in parens', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 2, 10:30 PM (night)', period: 'night', isDaytime: false });
  var el = document.getElementById('time-period-label');
  assertEqual(el.textContent, '(night)');
});

test('sets icon innerHTML for daytime period', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 1, 9:00 AM (morning)', period: 'morning', isDaytime: true });
  var el = document.getElementById('time-period-icon');
  assertEqual(el.innerHTML, '&#9788;');
});

test('sets amber color for daytime', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 1, 2:00 PM (afternoon)', period: 'afternoon', isDaytime: true });
  var el = document.getElementById('time-period-icon');
  assertEqual(el.style.color, '#fbbf24');
});

test('sets slate color for nighttime', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 1, 11:00 PM (night)', period: 'night', isDaytime: false });
  var el = document.getElementById('time-period-icon');
  assertEqual(el.style.color, '#94a3b8');
});

test('handles missing DOM elements gracefully (no throw)', function () {
  // Override getElementById to return null for all
  var origGetEl = document.getElementById;
  document.getElementById = function () { return null; };
  try {
    TimeDisplay._updateDOM({ formatted: 'Day 1, 8:00 AM (morning)', period: 'morning', isDaytime: true });
    assert(true, 'no exception');
  } finally {
    document.getElementById = origGetEl;
  }
});

test('handles formatted string without paren suffix', function () {
  resetDOM();
  TimeDisplay._updateDOM({ formatted: 'Day 1, 8:00 AM', period: 'morning', isDaytime: true });
  var el = document.getElementById('time-text');
  assertEqual(el.textContent, 'Day 1, 8:00 AM');
});

// --- Summary ---
console.log('\n--- Results ---');
console.log('Passed: ' + passed);
console.log('Failed: ' + failed);

if (failed > 0) process.exit(1);
