'use strict';

const LevelUpParticles = require('../public/js/levelUpParticles');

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

// ---- constants ----
console.log('\n-- constants --');
assert(Array.isArray(LevelUpParticles.SYMBOLS), 'SYMBOLS is an array');
assert(LevelUpParticles.SYMBOLS.length > 0, 'SYMBOLS is non-empty');
assert(typeof LevelUpParticles.DEFAULT_PARTICLE_COUNT === 'number', 'DEFAULT_PARTICLE_COUNT is a number');
assert(LevelUpParticles.DEFAULT_PARTICLE_COUNT > 0, 'DEFAULT_PARTICLE_COUNT is positive');
assert(typeof LevelUpParticles.PARTICLE_DURATION_MS === 'number', 'PARTICLE_DURATION_MS is a number');
assert(LevelUpParticles.PARTICLE_DURATION_MS > 0, 'PARTICLE_DURATION_MS is positive');
assert(typeof LevelUpParticles.CSS_CLASS_PARTICLE === 'string', 'CSS_CLASS_PARTICLE is a string');
assert(LevelUpParticles.CSS_CLASS_PARTICLE.length > 0, 'CSS_CLASS_PARTICLE is non-empty');

// ---- getRandomSymbol ----
console.log('\n-- getRandomSymbol --');
var sym = LevelUpParticles.getRandomSymbol();
assert(typeof sym === 'string', 'getRandomSymbol returns a string');
assert(LevelUpParticles.SYMBOLS.indexOf(sym) !== -1, 'returned symbol is in SYMBOLS list');
// Call multiple times to check it doesn't always return the same symbol (probabilistic)
var seen = {};
for (var i = 0; i < 100; i++) {
  seen[LevelUpParticles.getRandomSymbol()] = true;
}
assert(Object.keys(seen).length > 1, 'getRandomSymbol returns varied symbols');

// ---- generateParticles ----
console.log('\n-- generateParticles --');
var particles = LevelUpParticles.generateParticles(10);
assert(Array.isArray(particles), 'generateParticles returns an array');
assertEqual(particles.length, 10, 'generateParticles returns correct count');

var p = particles[0];
assert(typeof p.symbol === 'string', 'particle has symbol string');
assert(LevelUpParticles.SYMBOLS.indexOf(p.symbol) !== -1, 'particle symbol is valid');
assert(typeof p.startX === 'number', 'particle has startX');
assert(typeof p.startY === 'number', 'particle has startY');
assert(typeof p.driftX === 'number', 'particle has driftX');
assert(typeof p.driftY === 'number', 'particle has driftY (vertical drift)');
assert(p.driftY < 0, 'driftY is negative (floats upward)');
assert(typeof p.delay === 'number', 'particle has delay');
assert(p.delay >= 0, 'delay is non-negative');
assert(typeof p.color === 'string', 'particle has color');
assert(p.color.length > 0, 'particle color is non-empty');
assert(typeof p.duration === 'number', 'particle has duration');
assertEqual(p.duration, LevelUpParticles.PARTICLE_DURATION_MS, 'particle duration matches PARTICLE_DURATION_MS');

// Default count
var defaultParticles = LevelUpParticles.generateParticles();
assertEqual(defaultParticles.length, LevelUpParticles.DEFAULT_PARTICLE_COUNT, 'generateParticles uses DEFAULT_PARTICLE_COUNT when no count given');

// Count clamping
var maxParticles = LevelUpParticles.generateParticles(9999);
assertEqual(maxParticles.length, 200, 'generateParticles clamps count to 200');

var minParticles = LevelUpParticles.generateParticles(0);
assertEqual(minParticles.length, LevelUpParticles.DEFAULT_PARTICLE_COUNT, 'generateParticles uses default for count=0');

var negativeParticles = LevelUpParticles.generateParticles(-5);
assertEqual(negativeParticles.length, LevelUpParticles.DEFAULT_PARTICLE_COUNT, 'generateParticles uses default for negative count');

// Non-numeric count
var nanParticles = LevelUpParticles.generateParticles('bad');
assertEqual(nanParticles.length, LevelUpParticles.DEFAULT_PARTICLE_COUNT, 'generateParticles uses default for non-numeric count');

// Custom origin
var customOriginParticles = LevelUpParticles.generateParticles(5, { originX: 75, originY: 40 });
assertEqual(customOriginParticles.length, 5, 'generateParticles with custom origin returns correct count');
// All particles should start near originX=75 (within ±25)
var allNearOrigin = customOriginParticles.every(function (cp) {
  return cp.startX >= 50 && cp.startX <= 100;
});
assert(allNearOrigin, 'particles with originX=75 start within ±25 of origin');

// ---- buildCssString ----
console.log('\n-- buildCssString --');
var css = LevelUpParticles.buildCssString();
assert(typeof css === 'string', 'buildCssString returns a string');
assert(css.length > 0, 'buildCssString returns non-empty string');
assert(css.indexOf('@keyframes lvlup-float') !== -1, 'CSS includes lvlup-float keyframes');
assert(css.indexOf('@keyframes lvlup-banner') !== -1, 'CSS includes lvlup-banner keyframes');
assert(css.indexOf('.' + LevelUpParticles.CSS_CLASS_PARTICLE) !== -1, 'CSS includes particle class');
assert(css.indexOf('.lvlup-banner') !== -1, 'CSS includes banner class');
assert(css.indexOf('position: fixed') !== -1, 'CSS positions particles as fixed');
assert(css.indexOf('pointer-events: none') !== -1, 'CSS disables pointer events on particles');

// ---- DOM functions gracefully no-op without document ----
console.log('\n-- DOM functions gracefully no-op without document --');
assert(typeof LevelUpParticles.init === 'function', 'init is a function');
assert(typeof LevelUpParticles.trigger === 'function', 'trigger is a function');
assert(typeof LevelUpParticles.cleanup === 'function', 'cleanup is a function');

var initThrew = false;
try { LevelUpParticles.init(); } catch (e) { initThrew = true; }
assert(!initThrew, 'init does not throw in Node.js');

var triggerThrew = false;
try { LevelUpParticles.trigger({ count: 10, level: 5 }); } catch (e) { triggerThrew = true; }
assert(!triggerThrew, 'trigger does not throw in Node.js');

var cleanupThrew = false;
try { LevelUpParticles.cleanup(); } catch (e) { cleanupThrew = true; }
assert(!cleanupThrew, 'cleanup does not throw in Node.js');

// Trigger with no options should also not throw
var triggerNoOptsThrew = false;
try { LevelUpParticles.trigger(); } catch (e) { triggerNoOptsThrew = true; }
assert(!triggerNoOptsThrew, 'trigger() with no args does not throw in Node.js');

// ---- module exports ----
console.log('\n-- module exports --');
assert(typeof LevelUpParticles.SYMBOLS !== 'undefined', 'exports SYMBOLS');
assert(typeof LevelUpParticles.DEFAULT_PARTICLE_COUNT !== 'undefined', 'exports DEFAULT_PARTICLE_COUNT');
assert(typeof LevelUpParticles.PARTICLE_DURATION_MS !== 'undefined', 'exports PARTICLE_DURATION_MS');
assert(typeof LevelUpParticles.getRandomSymbol === 'function', 'exports getRandomSymbol');
assert(typeof LevelUpParticles.generateParticles === 'function', 'exports generateParticles');
assert(typeof LevelUpParticles.buildCssString === 'function', 'exports buildCssString');
assert(typeof LevelUpParticles.init === 'function', 'exports init');
assert(typeof LevelUpParticles.trigger === 'function', 'exports trigger');
assert(typeof LevelUpParticles.cleanup === 'function', 'exports cleanup');
assert(typeof LevelUpParticles.reset === 'function', 'exports reset');

// ---- Summary ----
console.log('\n-----------------------------------------');
console.log('Tests passed:', passed);
console.log('Tests failed:', failed);
if (failed > 0) process.exit(1);
