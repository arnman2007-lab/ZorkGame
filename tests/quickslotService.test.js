'use strict';

const assert = require('assert');
const svc = require('../server/services/quickslotService');

function pass(msg) { console.log('  PASS:', msg); }
function fail(msg, err) { console.error('  FAIL:', msg, err ? err.message || err : ''); process.exitCode = 1; }

function run(name, fn) {
  svc.reset();
  try { fn(); pass(name); }
  catch (err) { fail(name, err); }
  finally { svc.reset(); }
}

console.log('\n=== quickslotService tests ===\n');

// ─── setSlot ──────────────────────────────────────────────────────────────────

run('setSlot() assigns item to valid slot', () => {
  const r = svc.setSlot(1, 1, 'Health Potion');
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.characterId, 1);
  assert.strictEqual(r.slot, 1);
  assert.strictEqual(r.itemName, 'Health Potion');
});

run('setSlot() trims whitespace from itemName', () => {
  const r = svc.setSlot(1, 2, '  sword  ');
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.itemName, 'sword');
});

run('setSlot() fails for invalid characterId (null)', () => {
  const r = svc.setSlot(null, 1, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('setSlot() fails for invalid characterId (0)', () => {
  const r = svc.setSlot(0, 1, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('setSlot() fails for invalid characterId (string)', () => {
  const r = svc.setSlot('1', 1, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('setSlot() fails for invalid characterId (float)', () => {
  const r = svc.setSlot(1.5, 1, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('setSlot() fails for slot 0 (below range)', () => {
  const r = svc.setSlot(1, 0, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

run('setSlot() fails for slot 11 (above range)', () => {
  const r = svc.setSlot(1, 11, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

run('setSlot() fails for float slot', () => {
  const r = svc.setSlot(1, 1.5, 'potion');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

run('setSlot() accepts slot 10 (max valid)', () => {
  const r = svc.setSlot(1, 10, 'potion');
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.slot, 10);
});

run('setSlot() fails for empty itemName', () => {
  const r = svc.setSlot(1, 1, '');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_ITEM);
});

run('setSlot() fails for whitespace-only itemName', () => {
  const r = svc.setSlot(1, 1, '   ');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_ITEM);
});

run('setSlot() fails for non-string itemName', () => {
  const r = svc.setSlot(1, 1, 42);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_ITEM);
});

run('setSlot() overwrites existing slot', () => {
  svc.setSlot(1, 3, 'sword');
  const r = svc.setSlot(1, 3, 'shield');
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.itemName, 'shield');
});

// ─── clearSlot ────────────────────────────────────────────────────────────────

run('clearSlot() removes assigned item', () => {
  svc.setSlot(1, 4, 'dagger');
  const r = svc.clearSlot(1, 4);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.slot, 4);
  const g = svc.getSlot(1, 4);
  assert.strictEqual(g.itemName, null);
});

run('clearSlot() succeeds even on empty slot (idempotent)', () => {
  const r = svc.clearSlot(1, 5);
  assert.strictEqual(r.success, true);
});

run('clearSlot() fails for invalid characterId', () => {
  const r = svc.clearSlot(null, 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('clearSlot() fails for invalid slot', () => {
  const r = svc.clearSlot(1, 0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

// ─── getSlot ──────────────────────────────────────────────────────────────────

run('getSlot() returns null for empty slot', () => {
  const r = svc.getSlot(1, 1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.itemName, null);
});

run('getSlot() returns assigned item name', () => {
  svc.setSlot(1, 2, 'Mana Potion');
  const r = svc.getSlot(1, 2);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.itemName, 'Mana Potion');
});

run('getSlot() fails for invalid characterId', () => {
  const r = svc.getSlot('abc', 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('getSlot() fails for invalid slot', () => {
  const r = svc.getSlot(1, 99);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

// ─── getSlots ─────────────────────────────────────────────────────────────────

run('getSlots() returns empty object for new character', () => {
  const r = svc.getSlots(1);
  assert.strictEqual(r.success, true);
  assert.deepStrictEqual(r.slots, {});
});

run('getSlots() returns all assigned slots', () => {
  svc.setSlot(1, 1, 'sword');
  svc.setSlot(1, 5, 'potion');
  const r = svc.getSlots(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.slots[1], 'sword');
  assert.strictEqual(r.slots[5], 'potion');
  assert.strictEqual(Object.keys(r.slots).length, 2);
});

run('getSlots() is independent per character', () => {
  svc.setSlot(1, 1, 'sword');
  svc.setSlot(2, 1, 'axe');
  const r1 = svc.getSlots(1);
  const r2 = svc.getSlots(2);
  assert.strictEqual(r1.slots[1], 'sword');
  assert.strictEqual(r2.slots[1], 'axe');
});

run('getSlots() fails for invalid characterId', () => {
  const r = svc.getSlots(0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

// ─── useSlot ──────────────────────────────────────────────────────────────────

run('useSlot() returns use command for assigned item', () => {
  svc.setSlot(1, 3, 'Health Potion');
  const r = svc.useSlot(1, 3);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.itemName, 'Health Potion');
  assert.strictEqual(r.command, 'use Health Potion');
});

run('useSlot() fails for empty slot', () => {
  const r = svc.useSlot(1, 7);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.SLOT_EMPTY);
});

run('useSlot() fails for invalid characterId', () => {
  const r = svc.useSlot(null, 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('useSlot() fails for invalid slot', () => {
  const r = svc.useSlot(1, 0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_SLOT);
});

// ─── Events ───────────────────────────────────────────────────────────────────

run('SLOT_SET event fires on setSlot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.SLOT_SET, (d) => { fired = d; });
  svc.setSlot(1, 1, 'sword');
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 1);
  assert.strictEqual(fired.slot, 1);
  assert.strictEqual(fired.itemName, 'sword');
});

run('SLOT_CLEARED event fires on clearSlot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.SLOT_CLEARED, (d) => { fired = d; });
  svc.setSlot(1, 2, 'shield');
  svc.clearSlot(1, 2);
  assert.ok(fired !== null);
  assert.strictEqual(fired.slot, 2);
});

run('SLOT_USED event fires on useSlot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.SLOT_USED, (d) => { fired = d; });
  svc.setSlot(1, 4, 'potion');
  svc.useSlot(1, 4);
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 1);
  assert.strictEqual(fired.slot, 4);
  assert.strictEqual(fired.itemName, 'potion');
  assert.strictEqual(fired.command, 'use potion');
});

run('off() removes event listener', () => {
  let count = 0;
  const handler = () => { count++; };
  svc.on(svc.EVENTS.SLOT_SET, handler);
  svc.setSlot(1, 1, 'sword');
  svc.off(svc.EVENTS.SLOT_SET, handler);
  svc.setSlot(1, 2, 'axe');
  assert.strictEqual(count, 1);
});

// ─── Constants ────────────────────────────────────────────────────────────────

run('MAX_SLOTS is 10', () => {
  assert.strictEqual(svc.MAX_SLOTS, 10);
});

run('ERRORS exports required codes', () => {
  assert.ok(svc.ERRORS.INVALID_CHARACTER);
  assert.ok(svc.ERRORS.INVALID_SLOT);
  assert.ok(svc.ERRORS.SLOT_EMPTY);
  assert.ok(svc.ERRORS.INVALID_ITEM);
});

run('EVENTS exports required names', () => {
  assert.ok(svc.EVENTS.SLOT_SET);
  assert.ok(svc.EVENTS.SLOT_CLEARED);
  assert.ok(svc.EVENTS.SLOT_USED);
});

console.log('\n=== Done ===\n');
