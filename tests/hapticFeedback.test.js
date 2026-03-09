'use strict';

const HapticFeedback = require('../public/js/hapticFeedback');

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

// Mock navigator with vibrate tracking
function makeNav() {
  var calls = [];
  return {
    calls: calls,
    vibrate: function (pattern) { calls.push(pattern); }
  };
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof HapticFeedback.vibrate === 'function', 'vibrate is a function');
assert(typeof HapticFeedback.tap === 'function', 'tap is a function');
assert(typeof HapticFeedback.move === 'function', 'move is a function');
assert(typeof HapticFeedback.combat === 'function', 'combat is a function');
assert(typeof HapticFeedback.success === 'function', 'success is a function');
assert(typeof HapticFeedback.error === 'function', 'error is a function');
assert(typeof HapticFeedback.levelUp === 'function', 'levelUp is a function');
assert(typeof HapticFeedback.PATTERNS === 'object', 'PATTERNS is an object');

// --- PATTERNS ---

console.log('\n[PATTERNS]');
assert(Array.isArray(HapticFeedback.PATTERNS.tap), 'PATTERNS.tap is an array');
assert(Array.isArray(HapticFeedback.PATTERNS.move), 'PATTERNS.move is an array');
assert(Array.isArray(HapticFeedback.PATTERNS.combat), 'PATTERNS.combat is an array');
assert(Array.isArray(HapticFeedback.PATTERNS.success), 'PATTERNS.success is an array');
assert(Array.isArray(HapticFeedback.PATTERNS.error), 'PATTERNS.error is an array');
assert(Array.isArray(HapticFeedback.PATTERNS.levelUp), 'PATTERNS.levelUp is an array');
assert(HapticFeedback.PATTERNS.tap.length > 0, 'tap pattern is non-empty');
assert(HapticFeedback.PATTERNS.combat.length > 1, 'combat pattern has multiple segments');
assert(HapticFeedback.PATTERNS.levelUp.length > HapticFeedback.PATTERNS.tap.length, 'levelUp pattern is longer than tap');

// --- vibrate calls navigator.vibrate with correct pattern ---

console.log('\n[vibrate dispatches correctly]');

var nav = makeNav();
var result = HapticFeedback.vibrate([50], nav);
assert(result === true, 'vibrate returns true when navigator available');
assertEqual(nav.calls.length, 1, 'vibrate called navigator.vibrate once');
assertEqual(nav.calls[0], [50], 'vibrate passed correct pattern');

// --- named actions dispatch correct patterns ---

console.log('\n[named actions]');

var nav2 = makeNav();
HapticFeedback.tap(nav2);
assertEqual(nav2.calls[0], HapticFeedback.PATTERNS.tap, 'tap uses PATTERNS.tap');

var nav3 = makeNav();
HapticFeedback.move(nav3);
assertEqual(nav3.calls[0], HapticFeedback.PATTERNS.move, 'move uses PATTERNS.move');

var nav4 = makeNav();
HapticFeedback.combat(nav4);
assertEqual(nav4.calls[0], HapticFeedback.PATTERNS.combat, 'combat uses PATTERNS.combat');

var nav5 = makeNav();
HapticFeedback.success(nav5);
assertEqual(nav5.calls[0], HapticFeedback.PATTERNS.success, 'success uses PATTERNS.success');

var nav6 = makeNav();
HapticFeedback.error(nav6);
assertEqual(nav6.calls[0], HapticFeedback.PATTERNS.error, 'error uses PATTERNS.error');

var nav7 = makeNav();
HapticFeedback.levelUp(nav7);
assertEqual(nav7.calls[0], HapticFeedback.PATTERNS.levelUp, 'levelUp uses PATTERNS.levelUp');

// --- no navigator: returns false gracefully ---

console.log('\n[no navigator]');

var result2 = HapticFeedback.vibrate([10], null);
assert(result2 === false, 'vibrate returns false when no navigator');

var result3 = HapticFeedback.tap(null);
assert(result3 === false, 'tap returns false when no navigator');

// --- navigator.vibrate throws: returns false ---

console.log('\n[navigator.vibrate throws]');

var throwingNav = { vibrate: function () { throw new Error('not allowed'); } };
var result4 = HapticFeedback.vibrate([10], throwingNav);
assert(result4 === false, 'vibrate returns false when navigator.vibrate throws');

// --- navigator without vibrate function is ignored ---

console.log('\n[object without vibrate function]');

var noVibrateNav = { vibrate: 'not-a-function' };
var result5 = HapticFeedback.vibrate([10], noVibrateNav);
assert(result5 === false, 'vibrate returns false when vibrate is not a function');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
