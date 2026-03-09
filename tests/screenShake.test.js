'use strict';

const ScreenShake = require('../public/js/screenShake');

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

// Reset before tests
ScreenShake.reset();

// ---- constants ----
console.log('\n-- constants --');
assert(typeof ScreenShake.CSS_ID_STYLE === 'string' && ScreenShake.CSS_ID_STYLE.length > 0,
  'CSS_ID_STYLE is a non-empty string');
assert(typeof ScreenShake.CSS_CLASS_SHAKE === 'string' && ScreenShake.CSS_CLASS_SHAKE.length > 0,
  'CSS_CLASS_SHAKE is a non-empty string');
assert(typeof ScreenShake.CONTAINER_ID === 'string' && ScreenShake.CONTAINER_ID.length > 0,
  'CONTAINER_ID is a non-empty string');
assert(typeof ScreenShake.SHAKE_DURATION_MS === 'number' && ScreenShake.SHAKE_DURATION_MS > 0,
  'SHAKE_DURATION_MS is a positive number');
assert(typeof ScreenShake.INTENSITIES === 'object' && ScreenShake.INTENSITIES !== null,
  'INTENSITIES is an object');
assert(typeof ScreenShake.DEFAULT_INTENSITY === 'string', 'DEFAULT_INTENSITY is a string');
assert(ScreenShake.INTENSITIES[ScreenShake.DEFAULT_INTENSITY] !== undefined,
  'DEFAULT_INTENSITY is a key in INTENSITIES');

// ---- INTENSITIES shape ----
console.log('\n-- INTENSITIES --');
var intensityNames = ['light', 'medium', 'heavy'];
intensityNames.forEach(function (name) {
  var def = ScreenShake.INTENSITIES[name];
  assert(typeof def === 'object' && def !== null, name + ' intensity entry exists');
  assert(typeof def.magnitude === 'number' && def.magnitude > 0, name + ' has positive magnitude');
  assert(typeof def.duration === 'number' && def.duration > 0, name + ' has positive duration');
});

// ---- isEnabled / setEnabled / toggle ----
console.log('\n-- enable/disable/toggle --');
ScreenShake.reset();
assert(ScreenShake.isEnabled() === true, 'isEnabled returns true after reset');

ScreenShake.setEnabled(false);
assert(ScreenShake.isEnabled() === false, 'isEnabled returns false after setEnabled(false)');

ScreenShake.setEnabled(true);
assert(ScreenShake.isEnabled() === true, 'isEnabled returns true after setEnabled(true)');

var toggled = ScreenShake.toggle();
assert(toggled === false, 'toggle returns false when disabling');
assert(ScreenShake.isEnabled() === false, 'isEnabled reflects toggle off');

var toggledOn = ScreenShake.toggle();
assert(toggledOn === true, 'toggle returns true when re-enabling');
assert(ScreenShake.isEnabled() === true, 'isEnabled reflects toggle on');

// ---- getIntensity ----
console.log('\n-- getIntensity --');
var medium = ScreenShake.getIntensity('medium');
assert(typeof medium === 'object', 'getIntensity returns object');
assertEqual(medium.magnitude, ScreenShake.INTENSITIES.medium.magnitude, 'medium magnitude correct');
assertEqual(medium.duration,  ScreenShake.INTENSITIES.medium.duration,  'medium duration correct');

var light = ScreenShake.getIntensity('light');
assertEqual(light.magnitude, ScreenShake.INTENSITIES.light.magnitude, 'light magnitude correct');

var heavy = ScreenShake.getIntensity('heavy');
assertEqual(heavy.magnitude, ScreenShake.INTENSITIES.heavy.magnitude, 'heavy magnitude correct');

// Unknown intensity falls back to default
var fallback = ScreenShake.getIntensity('unknown');
assertEqual(fallback.magnitude, ScreenShake.INTENSITIES[ScreenShake.DEFAULT_INTENSITY].magnitude,
  'unknown intensity falls back to default magnitude');

// No argument falls back to default
var noArg = ScreenShake.getIntensity();
assertEqual(noArg.magnitude, ScreenShake.INTENSITIES[ScreenShake.DEFAULT_INTENSITY].magnitude,
  'no-arg getIntensity falls back to default');

// ---- buildCssString ----
console.log('\n-- buildCssString --');
var css = ScreenShake.buildCssString(6);
assert(typeof css === 'string', 'buildCssString returns a string');
assert(css.length > 0, 'buildCssString returns non-empty string');
assert(css.indexOf('@keyframes screen-shake-anim') !== -1, 'CSS includes screen-shake-anim keyframes');
assert(css.indexOf('.' + ScreenShake.CSS_CLASS_SHAKE) !== -1, 'CSS includes shake class');
assert(css.indexOf('transform: translate(0, 0)') !== -1, 'CSS keyframes start and end at 0');
assert(css.indexOf('animation:') !== -1, 'CSS shake class has animation property');

// Default magnitude used when no argument provided
var cssDefault = ScreenShake.buildCssString();
assert(typeof cssDefault === 'string' && cssDefault.length > 0, 'buildCssString() with no args works');

// Different magnitude produces different CSS
var cssLight = ScreenShake.buildCssString(3);
var cssHeavy = ScreenShake.buildCssString(10);
assert(cssLight !== cssHeavy, 'different magnitudes produce different CSS');

// ---- DOM functions gracefully no-op without document ----
console.log('\n-- DOM functions gracefully no-op without document --');
assert(typeof ScreenShake.init === 'function', 'init is a function');
assert(typeof ScreenShake.trigger === 'function', 'trigger is a function');
assert(typeof ScreenShake.stop === 'function', 'stop is a function');

ScreenShake.reset();

var initThrew = false;
try { ScreenShake.init(); } catch (e) { initThrew = true; }
assert(!initThrew, 'init does not throw in Node.js');

var triggerThrew = false;
try { ScreenShake.trigger({ intensity: 'heavy' }); } catch (e) { triggerThrew = true; }
assert(!triggerThrew, 'trigger does not throw in Node.js');

var stopThrew = false;
try { ScreenShake.stop(); } catch (e) { stopThrew = true; }
assert(!stopThrew, 'stop does not throw in Node.js');

var triggerNoOptsThrew = false;
try { ScreenShake.trigger(); } catch (e) { triggerNoOptsThrew = true; }
assert(!triggerNoOptsThrew, 'trigger() with no args does not throw in Node.js');

// trigger when disabled should also not throw
ScreenShake.setEnabled(false);
var triggerDisabledThrew = false;
try { ScreenShake.trigger({ intensity: 'light' }); } catch (e) { triggerDisabledThrew = true; }
assert(!triggerDisabledThrew, 'trigger when disabled does not throw in Node.js');
ScreenShake.reset();

// ---- module exports ----
console.log('\n-- module exports --');
assert(typeof ScreenShake.CSS_ID_STYLE !== 'undefined', 'exports CSS_ID_STYLE');
assert(typeof ScreenShake.CSS_CLASS_SHAKE !== 'undefined', 'exports CSS_CLASS_SHAKE');
assert(typeof ScreenShake.CONTAINER_ID !== 'undefined', 'exports CONTAINER_ID');
assert(typeof ScreenShake.SHAKE_DURATION_MS !== 'undefined', 'exports SHAKE_DURATION_MS');
assert(typeof ScreenShake.INTENSITIES !== 'undefined', 'exports INTENSITIES');
assert(typeof ScreenShake.DEFAULT_INTENSITY !== 'undefined', 'exports DEFAULT_INTENSITY');
assert(typeof ScreenShake.isEnabled === 'function', 'exports isEnabled');
assert(typeof ScreenShake.setEnabled === 'function', 'exports setEnabled');
assert(typeof ScreenShake.toggle === 'function', 'exports toggle');
assert(typeof ScreenShake.getIntensity === 'function', 'exports getIntensity');
assert(typeof ScreenShake.buildCssString === 'function', 'exports buildCssString');
assert(typeof ScreenShake.init === 'function', 'exports init');
assert(typeof ScreenShake.trigger === 'function', 'exports trigger');
assert(typeof ScreenShake.stop === 'function', 'exports stop');
assert(typeof ScreenShake.reset === 'function', 'exports reset');

// ---- Summary ----
console.log('\n-----------------------------------------');
console.log('Tests passed:', passed);
console.log('Tests failed:', failed);
if (failed > 0) process.exit(1);
