/**
 * Tests for adminSettingsService.js
 */

const svc = require('../server/services/adminSettingsService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── getSettings defaults ──────────────────────────────────────────────────────

section('getSettings - defaults');
svc.reset();

let s = svc.getSettings();
assertEqual(s.character_limit, 5, 'default character_limit is 5');
assertEqual(s.exp_rate_combat, 1.0, 'default exp_rate_combat is 1.0');
assertEqual(s.exp_rate_quest, 1.0, 'default exp_rate_quest is 1.0');
assertEqual(s.exp_rate_crafting, 1.0, 'default exp_rate_crafting is 1.0');
assert(typeof s === 'object', 'returns object');

// Verify getSettings returns a copy (not the live object)
s.character_limit = 999;
assertEqual(svc.getSettings().character_limit, 5, 'getSettings returns a copy');

// ─── updateSettings - valid ────────────────────────────────────────────────────

section('updateSettings - valid');
svc.reset();

let r = svc.updateSettings('admin1', { character_limit: 10 });
assert(r.success, 'updates character_limit');
assertEqual(r.settings.character_limit, 10, 'settings reflect new character_limit');
assertEqual(svc.getSettings().character_limit, 10, 'getSettings reflects update');

r = svc.updateSettings('admin1', { exp_rate_combat: 2.5 });
assert(r.success, 'updates exp_rate_combat');
assertEqual(r.settings.exp_rate_combat, 2.5, 'settings reflect new exp_rate_combat');

r = svc.updateSettings('admin1', { exp_rate_quest: 0.5 });
assert(r.success, 'updates exp_rate_quest');
assertEqual(r.settings.exp_rate_quest, 0.5, 'settings reflect new exp_rate_quest');

r = svc.updateSettings('admin1', { exp_rate_crafting: 3.0 });
assert(r.success, 'updates exp_rate_crafting');
assertEqual(r.settings.exp_rate_crafting, 3.0, 'settings reflect new exp_rate_crafting');

// Multiple settings at once
svc.reset();
r = svc.updateSettings('admin1', { character_limit: 8, exp_rate_combat: 1.5, exp_rate_quest: 2.0 });
assert(r.success, 'updates multiple settings at once');
assertEqual(r.settings.character_limit, 8, 'character_limit updated in batch');
assertEqual(r.settings.exp_rate_combat, 1.5, 'exp_rate_combat updated in batch');
assertEqual(r.settings.exp_rate_quest, 2.0, 'exp_rate_quest updated in batch');
assertEqual(r.settings.exp_rate_crafting, 1.0, 'exp_rate_crafting unchanged in batch');

// Boundary: min character_limit
svc.reset();
r = svc.updateSettings('admin1', { character_limit: 1 });
assert(r.success, 'accepts character_limit of 1');

// Boundary: max character_limit
r = svc.updateSettings('admin1', { character_limit: 20 });
assert(r.success, 'accepts character_limit of 20');

// Small positive exp rate
r = svc.updateSettings('admin1', { exp_rate_combat: 0.1 });
assert(r.success, 'accepts small positive exp rate');

// ─── updateSettings - validation ──────────────────────────────────────────────

section('updateSettings - validation');
svc.reset();

// Unknown setting
r = svc.updateSettings('admin1', { unknown_key: 5 });
assert(!r.success, 'rejects unknown setting key');
assertEqual(r.error, svc.SETTINGS_ERRORS.UNKNOWN_SETTING, 'error is unknown_setting');

// character_limit: not integer
r = svc.updateSettings('admin1', { character_limit: 5.5 });
assert(!r.success, 'rejects float character_limit');
assertEqual(r.error, svc.SETTINGS_ERRORS.INVALID_CHARACTER_LIMIT, 'error is invalid_character_limit');

r = svc.updateSettings('admin1', { character_limit: '5' });
assert(!r.success, 'rejects string character_limit');

r = svc.updateSettings('admin1', { character_limit: 0 });
assert(!r.success, 'rejects character_limit of 0');

r = svc.updateSettings('admin1', { character_limit: 21 });
assert(!r.success, 'rejects character_limit above max');

r = svc.updateSettings('admin1', { character_limit: -1 });
assert(!r.success, 'rejects negative character_limit');

// exp_rate: zero not allowed
r = svc.updateSettings('admin1', { exp_rate_combat: 0 });
assert(!r.success, 'rejects exp_rate_combat of 0');
assertEqual(r.error, svc.SETTINGS_ERRORS.INVALID_EXP_RATE, 'error is invalid_exp_rate');

r = svc.updateSettings('admin1', { exp_rate_quest: -1 });
assert(!r.success, 'rejects negative exp_rate_quest');

r = svc.updateSettings('admin1', { exp_rate_crafting: 'fast' });
assert(!r.success, 'rejects string exp_rate_crafting');

r = svc.updateSettings('admin1', { exp_rate_combat: Infinity });
assert(!r.success, 'rejects Infinity exp rate');

r = svc.updateSettings('admin1', { exp_rate_combat: NaN });
assert(!r.success, 'rejects NaN exp rate');

// Settings should not have changed after failed updates
svc.reset();
svc.updateSettings('admin1', { character_limit: 5 });
r = svc.updateSettings('admin1', { character_limit: 0 });
assert(!r.success, 'rejects invalid update');
assertEqual(svc.getSettings().character_limit, 5, 'settings unchanged after failed update');

// ─── reset ────────────────────────────────────────────────────────────────────

section('reset');
svc.reset();

svc.updateSettings('admin1', { character_limit: 15, exp_rate_combat: 5.0 });
svc.reset();

s = svc.getSettings();
assertEqual(s.character_limit, svc.DEFAULTS.character_limit, 'character_limit reset to default');
assertEqual(s.exp_rate_combat, svc.DEFAULTS.exp_rate_combat, 'exp_rate_combat reset to default');
assertEqual(s.exp_rate_quest, svc.DEFAULTS.exp_rate_quest, 'exp_rate_quest reset to default');
assertEqual(s.exp_rate_crafting, svc.DEFAULTS.exp_rate_crafting, 'exp_rate_crafting reset to default');

// ─── events ───────────────────────────────────────────────────────────────────

section('events');
svc.reset();

let updatedEvent = null;
svc.on(svc.EVENTS.SETTINGS_UPDATED, e => { updatedEvent = e; });

svc.updateSettings('admin2', { character_limit: 7 });
assert(updatedEvent !== null, 'SETTINGS_UPDATED event fired');
assertEqual(updatedEvent.actorAdminId, 'admin2', 'event includes actorAdminId');
assertEqual(updatedEvent.changes.character_limit, 7, 'event includes changes');

// No event on failed update
updatedEvent = null;
svc.updateSettings('admin2', { character_limit: 999 });
assert(updatedEvent === null, 'no event fired on failed update');

// ─── module exports ───────────────────────────────────────────────────────────

section('module exports');
assert(typeof svc.getSettings === 'function', 'exports getSettings');
assert(typeof svc.updateSettings === 'function', 'exports updateSettings');
assert(typeof svc.reset === 'function', 'exports reset');
assert(typeof svc.on === 'function', 'exports on');
assert(typeof svc.off === 'function', 'exports off');
assert(typeof svc.SETTINGS_ERRORS === 'object', 'exports SETTINGS_ERRORS');
assert(typeof svc.EVENTS === 'object', 'exports EVENTS');
assert(typeof svc.DEFAULTS === 'object', 'exports DEFAULTS');
assert(Array.isArray(svc.EXP_RATE_KEYS), 'exports EXP_RATE_KEYS array');
assertEqual(typeof svc.CHARACTER_LIMIT_MIN, 'number', 'exports CHARACTER_LIMIT_MIN');
assertEqual(typeof svc.CHARACTER_LIMIT_MAX, 'number', 'exports CHARACTER_LIMIT_MAX');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
