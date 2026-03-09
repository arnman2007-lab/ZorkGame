'use strict';

const SoundEffects = require('../public/js/soundEffects');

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
assert(typeof SoundEffects.STORAGE_KEY === 'string', 'STORAGE_KEY is a string');
assert(SoundEffects.STORAGE_KEY.length > 0, 'STORAGE_KEY is non-empty');
assert(typeof SoundEffects.DEFAULT_ENABLED === 'boolean', 'DEFAULT_ENABLED is a boolean');
assert(typeof SoundEffects.DEFAULT_VOLUME === 'number', 'DEFAULT_VOLUME is a number');
assert(SoundEffects.DEFAULT_VOLUME >= 0 && SoundEffects.DEFAULT_VOLUME <= 1, 'DEFAULT_VOLUME in [0,1]');
assert(typeof SoundEffects.SOUNDS === 'object' && SoundEffects.SOUNDS !== null, 'SOUNDS is an object');

// ---- SOUNDS definitions ----
console.log('\n-- SOUNDS definitions --');
var expectedSounds = ['attack', 'hit', 'levelUp', 'pickup', 'chat', 'error', 'move'];
expectedSounds.forEach(function (name) {
  var def = SoundEffects.SOUNDS[name];
  assert(def !== undefined, 'SOUNDS has ' + name);
  assert(typeof def.freq === 'number' && def.freq > 0, name + '.freq is positive number');
  assert(typeof def.dur === 'number' && def.dur > 0, name + '.dur is positive number');
  assert(typeof def.type === 'string' && def.type.length > 0, name + '.type is a non-empty string');
  assert(typeof def.vol === 'number' && def.vol > 0 && def.vol <= 1, name + '.vol in (0,1]');
});

// ---- getSoundNames ----
console.log('\n-- getSoundNames --');
var names = SoundEffects.getSoundNames();
assert(Array.isArray(names), 'getSoundNames returns an array');
assert(names.length === expectedSounds.length, 'getSoundNames returns correct count');
expectedSounds.forEach(function (n) {
  assert(names.indexOf(n) !== -1, 'getSoundNames includes ' + n);
});

// ---- getSoundDef ----
console.log('\n-- getSoundDef --');
var def = SoundEffects.getSoundDef('attack');
assert(def !== null, 'getSoundDef("attack") returns non-null');
assertEqual(def.type, 'sawtooth', 'attack type is sawtooth');
assert(SoundEffects.getSoundDef('nonexistent') === null, 'getSoundDef returns null for unknown name');
assert(SoundEffects.getSoundDef('') === null, 'getSoundDef returns null for empty string');

// ---- isEnabled / setEnabled ----
console.log('\n-- isEnabled / setEnabled --');
SoundEffects.reset();
assertEqual(SoundEffects.isEnabled(), SoundEffects.DEFAULT_ENABLED, 'isEnabled returns default after reset');
SoundEffects.setEnabled(false);
assertEqual(SoundEffects.isEnabled(), false, 'setEnabled(false) disables sound');
SoundEffects.setEnabled(true);
assertEqual(SoundEffects.isEnabled(), true, 'setEnabled(true) enables sound');
SoundEffects.setEnabled(0);
assertEqual(SoundEffects.isEnabled(), false, 'setEnabled(0) treated as false');
SoundEffects.setEnabled(1);
assertEqual(SoundEffects.isEnabled(), true, 'setEnabled(1) treated as true');

// ---- toggle ----
console.log('\n-- toggle --');
SoundEffects.reset();
var initial = SoundEffects.isEnabled();
var after = SoundEffects.toggle();
assertEqual(after, !initial, 'toggle returns opposite of initial state');
assertEqual(SoundEffects.isEnabled(), !initial, 'isEnabled reflects toggled state');
var afterAgain = SoundEffects.toggle();
assertEqual(afterAgain, initial, 'toggle again returns original state');
assertEqual(SoundEffects.isEnabled(), initial, 'isEnabled back to initial after two toggles');

// ---- getVolume / setVolume ----
console.log('\n-- getVolume / setVolume --');
SoundEffects.reset();
assertEqual(SoundEffects.getVolume(), SoundEffects.DEFAULT_VOLUME, 'getVolume returns default after reset');
SoundEffects.setVolume(0.8);
assertEqual(SoundEffects.getVolume(), 0.8, 'setVolume(0.8) stores value');
SoundEffects.setVolume(0);
assertEqual(SoundEffects.getVolume(), 0, 'setVolume(0) stores 0');
SoundEffects.setVolume(1);
assertEqual(SoundEffects.getVolume(), 1, 'setVolume(1) stores 1');
// Clamping
SoundEffects.setVolume(2);
assertEqual(SoundEffects.getVolume(), 1, 'setVolume(2) clamped to 1');
SoundEffects.setVolume(-0.5);
assertEqual(SoundEffects.getVolume(), 0, 'setVolume(-0.5) clamped to 0');
// Invalid values
SoundEffects.setVolume(0.5);
SoundEffects.setVolume('loud');
assertEqual(SoundEffects.getVolume(), 0.5, 'setVolume("loud") ignores non-number');
SoundEffects.setVolume(NaN);
assertEqual(SoundEffects.getVolume(), 0.5, 'setVolume(NaN) ignores NaN');

// ---- play (no-op in Node.js — should not throw) ----
console.log('\n-- play (no-op in Node.js) --');
SoundEffects.reset();
try {
  SoundEffects.play('attack');
  assert(true, 'play("attack") does not throw in Node.js');
} catch (e) {
  assert(false, 'play("attack") threw: ' + e.message);
}
SoundEffects.setEnabled(false);
try {
  SoundEffects.play('levelUp');
  assert(true, 'play when disabled does not throw');
} catch (e) {
  assert(false, 'play when disabled threw: ' + e.message);
}
try {
  SoundEffects.play('nonexistent');
  assert(true, 'play("nonexistent") does not throw');
} catch (e) {
  assert(false, 'play("nonexistent") threw: ' + e.message);
}

// ---- init (no-op in Node.js) ----
console.log('\n-- init (no-op in Node.js) --');
try {
  SoundEffects.init();
  assert(true, 'init() does not throw in Node.js');
} catch (e) {
  assert(false, 'init() threw: ' + e.message);
}

// ---- reset ----
console.log('\n-- reset --');
SoundEffects.setEnabled(false);
SoundEffects.setVolume(0.1);
SoundEffects.reset();
assertEqual(SoundEffects.isEnabled(), SoundEffects.DEFAULT_ENABLED, 'reset restores isEnabled');
assertEqual(SoundEffects.getVolume(), SoundEffects.DEFAULT_VOLUME, 'reset restores volume');

// ---- summary ----
console.log('\n================================');
console.log('Sound Effects Tests:', passed, 'passed,', failed, 'failed');
if (failed > 0) {
  process.exit(1);
}
