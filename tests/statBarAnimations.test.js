'use strict';

const StatBarAnimations = require('../public/js/statBarAnimations');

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

// ---- clamp ----
console.log('\n-- clamp --');
assertEqual(StatBarAnimations.clamp(50, 0, 100), 50, 'clamp: mid value unchanged');
assertEqual(StatBarAnimations.clamp(-10, 0, 100), 0, 'clamp: below min -> min');
assertEqual(StatBarAnimations.clamp(110, 0, 100), 100, 'clamp: above max -> max');
assertEqual(StatBarAnimations.clamp(0, 0, 100), 0, 'clamp: exactly min');
assertEqual(StatBarAnimations.clamp(100, 0, 100), 100, 'clamp: exactly max');
assertEqual(StatBarAnimations.clamp(NaN, 0, 100), 0, 'clamp: NaN -> min');

// ---- getHpColor ----
console.log('\n-- getHpColor --');
assertEqual(StatBarAnimations.getHpColor(100), '#22c55e', 'getHpColor: 100% -> green');
assertEqual(StatBarAnimations.getHpColor(75), '#22c55e', 'getHpColor: 75% -> green');
assertEqual(StatBarAnimations.getHpColor(50), '#22c55e', 'getHpColor: 50% -> green (boundary)');
assertEqual(StatBarAnimations.getHpColor(49), '#eab308', 'getHpColor: 49% -> yellow');
assertEqual(StatBarAnimations.getHpColor(25), '#eab308', 'getHpColor: 25% -> yellow (boundary)');
assertEqual(StatBarAnimations.getHpColor(24), '#ef4444', 'getHpColor: 24% -> red');
assertEqual(StatBarAnimations.getHpColor(0), '#ef4444', 'getHpColor: 0% -> red');
assertEqual(StatBarAnimations.getHpColor(-5), '#ef4444', 'getHpColor: negative -> red (clamped)');
assertEqual(StatBarAnimations.getHpColor(150), '#22c55e', 'getHpColor: over 100% -> green (clamped)');

// ---- isCritical ----
console.log('\n-- isCritical --');
assert(StatBarAnimations.isCritical(0) === true, 'isCritical: 0% is critical');
assert(StatBarAnimations.isCritical(10) === true, 'isCritical: 10% is critical');
assert(StatBarAnimations.isCritical(24) === true, 'isCritical: 24% is critical');
assert(StatBarAnimations.isCritical(25) === false, 'isCritical: 25% is NOT critical');
assert(StatBarAnimations.isCritical(50) === false, 'isCritical: 50% is NOT critical');
assert(StatBarAnimations.isCritical(100) === false, 'isCritical: 100% is NOT critical');

// ---- classifyChange ----
console.log('\n-- classifyChange --');
assertEqual(StatBarAnimations.classifyChange(80, 50), 'damage', 'classifyChange: 80->50 is damage');
assertEqual(StatBarAnimations.classifyChange(50, 80), 'heal', 'classifyChange: 50->80 is heal');
assertEqual(StatBarAnimations.classifyChange(50, 50), 'none', 'classifyChange: no change is none');
assertEqual(StatBarAnimations.classifyChange(100, 0), 'damage', 'classifyChange: 100->0 is damage');
assertEqual(StatBarAnimations.classifyChange(0, 100), 'heal', 'classifyChange: 0->100 is heal');
assertEqual(StatBarAnimations.classifyChange(-10, 110), 'heal', 'classifyChange: clamps out-of-range values');

// ---- buildCssString ----
console.log('\n-- buildCssString --');
var css = StatBarAnimations.buildCssString();
assert(typeof css === 'string', 'buildCssString returns a string');
assert(css.length > 0, 'buildCssString returns non-empty string');
assert(css.indexOf('@keyframes stat-flash-damage') !== -1, 'CSS includes damage keyframes');
assert(css.indexOf('@keyframes stat-flash-heal') !== -1, 'CSS includes heal keyframes');
assert(css.indexOf('@keyframes stat-pulse-critical') !== -1, 'CSS includes critical pulse keyframes');
assert(css.indexOf('.stat-bar-flash-damage') !== -1, 'CSS includes flash-damage class');
assert(css.indexOf('.stat-bar-flash-heal') !== -1, 'CSS includes flash-heal class');
assert(css.indexOf('.stat-bar-critical') !== -1, 'CSS includes critical pulse class');
assert(css.indexOf(String(StatBarAnimations.FLASH_DURATION_MS)) !== -1, 'CSS uses FLASH_DURATION_MS value');

// ---- constants ----
console.log('\n-- constants --');
assert(typeof StatBarAnimations.FLASH_DURATION_MS === 'number', 'FLASH_DURATION_MS is a number');
assert(StatBarAnimations.FLASH_DURATION_MS > 0, 'FLASH_DURATION_MS is positive');
assert(typeof StatBarAnimations.GHOST_DURATION_MS === 'number', 'GHOST_DURATION_MS is a number');
assert(StatBarAnimations.GHOST_DURATION_MS > 0, 'GHOST_DURATION_MS is positive');
assert(typeof StatBarAnimations.HP_COLORS === 'object', 'HP_COLORS is an object');
assert(typeof StatBarAnimations.HP_COLORS.HIGH === 'object', 'HP_COLORS.HIGH exists');
assert(typeof StatBarAnimations.HP_COLORS.MEDIUM === 'object', 'HP_COLORS.MEDIUM exists');
assert(typeof StatBarAnimations.HP_COLORS.LOW === 'object', 'HP_COLORS.LOW exists');

// ---- DOM functions are defined but no-op without document ----
console.log('\n-- DOM functions gracefully no-op without document --');
assert(typeof StatBarAnimations.init === 'function', 'init is a function');
assert(typeof StatBarAnimations.updateBar === 'function', 'updateBar is a function');
assert(typeof StatBarAnimations.flashBar === 'function', 'flashBar is a function');
// These should not throw in Node.js (no document):
var initThrew = false;
try { StatBarAnimations.init(); } catch(e) { initThrew = true; }
assert(!initThrew, 'init does not throw in Node.js');

var updateThrew = false;
try { StatBarAnimations.updateBar('hp-bar', 50, { isHp: true, oldPct: 100 }); } catch(e) { updateThrew = true; }
assert(!updateThrew, 'updateBar does not throw in Node.js');

var flashThrew = false;
try { StatBarAnimations.flashBar('hp-bar', 'damage'); } catch(e) { flashThrew = true; }
assert(!flashThrew, 'flashBar does not throw in Node.js');

// ---- Summary ----
console.log('\n-----------------------------------------');
console.log('Tests passed:', passed);
console.log('Tests failed:', failed);
if (failed > 0) process.exit(1);
