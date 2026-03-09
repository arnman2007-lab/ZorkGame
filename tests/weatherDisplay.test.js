'use strict';

const WeatherDisplay = require('../public/js/weatherDisplay');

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
WeatherDisplay.reset();

// ---- constants ----
console.log('\n-- constants --');
assert(typeof WeatherDisplay.CSS_ID_STYLE === 'string' && WeatherDisplay.CSS_ID_STYLE.length > 0,
  'CSS_ID_STYLE is a non-empty string');
assert(typeof WeatherDisplay.CSS_CLASS_DROP === 'string' && WeatherDisplay.CSS_CLASS_DROP.length > 0,
  'CSS_CLASS_DROP is a non-empty string');
assert(typeof WeatherDisplay.CSS_CLASS_OVERLAY === 'string' && WeatherDisplay.CSS_CLASS_OVERLAY.length > 0,
  'CSS_CLASS_OVERLAY is a non-empty string');
assert(typeof WeatherDisplay.SPAWN_INTERVAL_MS === 'number' && WeatherDisplay.SPAWN_INTERVAL_MS > 0,
  'SPAWN_INTERVAL_MS is a positive number');
assert(typeof WeatherDisplay.DROP_DURATION_MS === 'number' && WeatherDisplay.DROP_DURATION_MS > 0,
  'DROP_DURATION_MS is a positive number');
assert(typeof WeatherDisplay.MAX_PARTICLES === 'number' && WeatherDisplay.MAX_PARTICLES > 0,
  'MAX_PARTICLES is a positive number');
assert(typeof WeatherDisplay.DEFAULT_WEATHER === 'string',
  'DEFAULT_WEATHER is a string');

// ---- WEATHER_TYPES shape ----
console.log('\n-- WEATHER_TYPES --');
var expectedTypes = ['rain', 'snow', 'fog', 'clear'];
assert(typeof WeatherDisplay.WEATHER_TYPES === 'object' && WeatherDisplay.WEATHER_TYPES !== null,
  'WEATHER_TYPES is an object');
expectedTypes.forEach(function (type) {
  var cfg = WeatherDisplay.WEATHER_TYPES[type];
  assert(typeof cfg === 'object' && cfg !== null, type + ' entry exists');
  assert(Array.isArray(cfg.symbols), type + ' has symbols array');
  assert(typeof cfg.color === 'string', type + ' has color string');
  assert(typeof cfg.opacity === 'number', type + ' has opacity number');
  assert(typeof cfg.spawnRate === 'number' && cfg.spawnRate > 0, type + ' has positive spawnRate');
  assert(typeof cfg.fallDuration === 'number' && cfg.fallDuration > 0, type + ' has positive fallDuration');
  assert(typeof cfg.overlayText === 'string', type + ' has overlayText string');
});

// ---- DEFAULT_WEATHER is valid ----
assert(WeatherDisplay.WEATHER_TYPES[WeatherDisplay.DEFAULT_WEATHER] !== undefined,
  'DEFAULT_WEATHER is a key in WEATHER_TYPES');

// ---- isEnabled / setEnabled / toggle ----
console.log('\n-- enable/disable/toggle --');
WeatherDisplay.reset();
assert(WeatherDisplay.isEnabled() === true, 'isEnabled returns true after reset');

WeatherDisplay.setEnabled(false);
assert(WeatherDisplay.isEnabled() === false, 'isEnabled returns false after setEnabled(false)');

WeatherDisplay.setEnabled(true);
assert(WeatherDisplay.isEnabled() === true, 'isEnabled returns true after setEnabled(true)');

var toggled = WeatherDisplay.toggle();
assert(toggled === false, 'toggle returns false when disabling');
assert(WeatherDisplay.isEnabled() === false, 'isEnabled reflects toggle off');

var toggledOn = WeatherDisplay.toggle();
assert(toggledOn === true, 'toggle returns true when re-enabling');
assert(WeatherDisplay.isEnabled() === true, 'isEnabled reflects toggle on');

// ---- getCurrentWeather ----
console.log('\n-- getCurrentWeather --');
WeatherDisplay.reset();
assertEqual(WeatherDisplay.getCurrentWeather(), 'clear', 'getCurrentWeather returns clear after reset');

// ---- getWeatherConfig ----
console.log('\n-- getWeatherConfig --');
expectedTypes.forEach(function (type) {
  var cfg = WeatherDisplay.getWeatherConfig(type);
  assert(typeof cfg === 'object' && cfg !== null, type + ' getWeatherConfig returns object');
  assert(Array.isArray(cfg.symbols), type + ' config has symbols array');
  assert(typeof cfg.color === 'string', type + ' config has color');
  assert(typeof cfg.fallDuration === 'number', type + ' config has fallDuration');
  assert(typeof cfg.overlayText === 'string', type + ' config has overlayText');
});

// Unknown type falls back to default
var fallbackCfg = WeatherDisplay.getWeatherConfig('blizzard');
assertEqual(fallbackCfg.overlayText, WeatherDisplay.WEATHER_TYPES[WeatherDisplay.DEFAULT_WEATHER].overlayText,
  'unknown type falls back to DEFAULT_WEATHER');

// No argument falls back to default
var noArgCfg = WeatherDisplay.getWeatherConfig();
assertEqual(noArgCfg.overlayText, WeatherDisplay.WEATHER_TYPES[WeatherDisplay.DEFAULT_WEATHER].overlayText,
  'no-arg getWeatherConfig falls back to default');

// Returned config is a copy (mutations do not affect original)
var rainCfg = WeatherDisplay.getWeatherConfig('rain');
rainCfg.symbols.push('X');
assert(WeatherDisplay.WEATHER_TYPES.rain.symbols.indexOf('X') === -1,
  'getWeatherConfig returns a copy of symbols array');

// ---- generateParticle ----
console.log('\n-- generateParticle --');
var rainParticle = WeatherDisplay.generateParticle('rain');
assert(rainParticle !== null, 'rain generateParticle returns non-null');
assert(typeof rainParticle.symbol === 'string' && rainParticle.symbol.length > 0, 'rain particle has symbol');
assert(typeof rainParticle.startX === 'number', 'rain particle has startX number');
assert(typeof rainParticle.driftX === 'number', 'rain particle has driftX number');
assert(typeof rainParticle.size === 'number' && rainParticle.size > 0, 'rain particle has positive size');
assert(typeof rainParticle.color === 'string', 'rain particle has color string');
assert(typeof rainParticle.opacity === 'number', 'rain particle has opacity number');
assert(typeof rainParticle.duration === 'number' && rainParticle.duration > 0, 'rain particle has positive duration');

// Rain symbol is in the rain symbols list
var rainSymbols = WeatherDisplay.WEATHER_TYPES.rain.symbols;
assert(rainSymbols.indexOf(rainParticle.symbol) !== -1, 'rain particle symbol is from rain symbol list');

var snowParticle = WeatherDisplay.generateParticle('snow');
assert(snowParticle !== null, 'snow generateParticle returns non-null');
var snowSymbols = WeatherDisplay.WEATHER_TYPES.snow.symbols;
assert(snowSymbols.indexOf(snowParticle.symbol) !== -1, 'snow particle symbol is from snow symbol list');

var fogParticle = WeatherDisplay.generateParticle('fog');
assert(fogParticle !== null, 'fog generateParticle returns non-null');

var clearParticle = WeatherDisplay.generateParticle('clear');
assert(clearParticle === null, 'clear generateParticle returns null');

// Unknown type returns null (falls back to clear)
var unknownParticle = WeatherDisplay.generateParticle('hurricane');
assert(unknownParticle === null, 'unknown type generateParticle returns null');

// ---- buildCssString ----
console.log('\n-- buildCssString --');
var css = WeatherDisplay.buildCssString();
assert(typeof css === 'string', 'buildCssString returns a string');
assert(css.length > 0, 'buildCssString returns non-empty string');
assert(css.indexOf('@keyframes weather-fall') !== -1, 'CSS includes weather-fall keyframes');
assert(css.indexOf('@keyframes weather-fog-drift') !== -1, 'CSS includes weather-fog-drift keyframes');
assert(css.indexOf('.' + WeatherDisplay.CSS_CLASS_DROP) !== -1, 'CSS includes drop class');
assert(css.indexOf('.' + WeatherDisplay.CSS_CLASS_OVERLAY) !== -1, 'CSS includes overlay class');
assert(css.indexOf('position: fixed') !== -1, 'CSS has position fixed');
assert(css.indexOf('pointer-events: none') !== -1, 'CSS has pointer-events: none');

// ---- DOM functions gracefully no-op without document ----
console.log('\n-- DOM functions gracefully no-op in Node.js --');
assert(typeof WeatherDisplay.init === 'function', 'init is a function');
assert(typeof WeatherDisplay.start === 'function', 'start is a function');
assert(typeof WeatherDisplay.setWeather === 'function', 'setWeather is a function');
assert(typeof WeatherDisplay.stop === 'function', 'stop is a function');
assert(typeof WeatherDisplay.clear === 'function', 'clear is a function');

WeatherDisplay.reset();

var initThrew = false;
try { WeatherDisplay.init(); } catch (e) { initThrew = true; }
assert(!initThrew, 'init does not throw in Node.js');

var startThrew = false;
try { WeatherDisplay.start('rain'); } catch (e) { startThrew = true; }
assert(!startThrew, 'start("rain") does not throw in Node.js');

var stopThrew = false;
try { WeatherDisplay.stop(); } catch (e) { stopThrew = true; }
assert(!stopThrew, 'stop() does not throw in Node.js');

var clearThrew = false;
try { WeatherDisplay.clear(); } catch (e) { clearThrew = true; }
assert(!clearThrew, 'clear() does not throw in Node.js');

var setWeatherThrew = false;
try { WeatherDisplay.setWeather('snow'); } catch (e) { setWeatherThrew = true; }
assert(!setWeatherThrew, 'setWeather("snow") does not throw in Node.js');

// With no args
var startNoArgsThrew = false;
try { WeatherDisplay.start(); } catch (e) { startNoArgsThrew = true; }
assert(!startNoArgsThrew, 'start() with no args does not throw in Node.js');

// When disabled
WeatherDisplay.setEnabled(false);
var startDisabledThrew = false;
try { WeatherDisplay.start('snow'); } catch (e) { startDisabledThrew = true; }
assert(!startDisabledThrew, 'start() when disabled does not throw in Node.js');
WeatherDisplay.reset();

// All weather types
['rain', 'snow', 'fog', 'clear'].forEach(function (type) {
  var threw = false;
  try { WeatherDisplay.start(type); WeatherDisplay.stop(); } catch (e) { threw = true; }
  assert(!threw, 'start("' + type + '") then stop() does not throw in Node.js');
});
WeatherDisplay.reset();

// ---- module exports ----
console.log('\n-- module exports --');
assert(typeof WeatherDisplay.CSS_ID_STYLE !== 'undefined', 'exports CSS_ID_STYLE');
assert(typeof WeatherDisplay.CSS_CLASS_DROP !== 'undefined', 'exports CSS_CLASS_DROP');
assert(typeof WeatherDisplay.CSS_CLASS_OVERLAY !== 'undefined', 'exports CSS_CLASS_OVERLAY');
assert(typeof WeatherDisplay.SPAWN_INTERVAL_MS !== 'undefined', 'exports SPAWN_INTERVAL_MS');
assert(typeof WeatherDisplay.DROP_DURATION_MS !== 'undefined', 'exports DROP_DURATION_MS');
assert(typeof WeatherDisplay.MAX_PARTICLES !== 'undefined', 'exports MAX_PARTICLES');
assert(typeof WeatherDisplay.WEATHER_TYPES !== 'undefined', 'exports WEATHER_TYPES');
assert(typeof WeatherDisplay.DEFAULT_WEATHER !== 'undefined', 'exports DEFAULT_WEATHER');
assert(typeof WeatherDisplay.isEnabled === 'function', 'exports isEnabled');
assert(typeof WeatherDisplay.setEnabled === 'function', 'exports setEnabled');
assert(typeof WeatherDisplay.toggle === 'function', 'exports toggle');
assert(typeof WeatherDisplay.getCurrentWeather === 'function', 'exports getCurrentWeather');
assert(typeof WeatherDisplay.getWeatherConfig === 'function', 'exports getWeatherConfig');
assert(typeof WeatherDisplay.generateParticle === 'function', 'exports generateParticle');
assert(typeof WeatherDisplay.buildCssString === 'function', 'exports buildCssString');
assert(typeof WeatherDisplay.init === 'function', 'exports init');
assert(typeof WeatherDisplay.start === 'function', 'exports start');
assert(typeof WeatherDisplay.setWeather === 'function', 'exports setWeather');
assert(typeof WeatherDisplay.stop === 'function', 'exports stop');
assert(typeof WeatherDisplay.clear === 'function', 'exports clear');
assert(typeof WeatherDisplay.reset === 'function', 'exports reset');

// ---- Summary ----
console.log('\n-----------------------------------------');
console.log('Tests passed:', passed);
console.log('Tests failed:', failed);
if (failed > 0) process.exit(1);
