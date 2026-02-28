'use strict';

const EquipmentSlots = require('../public/js/equipmentSlots');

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

// --- getSlots ---

console.log('\n[getSlots]');

const slots = EquipmentSlots.getSlots();
assert(Array.isArray(slots), 'getSlots returns an array');
assert(slots.length > 0, 'getSlots returns at least one slot');

const slotIds = slots.map(function (s) { return s.id; });
assert(slotIds.includes('weapon'), 'weapon slot exists');
assert(slotIds.includes('off_hand'), 'off_hand slot exists');
assert(slotIds.includes('head'), 'head slot exists');
assert(slotIds.includes('chest'), 'chest slot exists');
assert(slotIds.includes('hands'), 'hands slot exists');
assert(slotIds.includes('legs'), 'legs slot exists');
assert(slotIds.includes('feet'), 'feet slot exists');
assert(slotIds.includes('neck'), 'neck slot exists');
assert(slotIds.includes('ring'), 'ring slot exists');

slots.forEach(function (slot) {
  assert(typeof slot.id === 'string' && slot.id.length > 0, 'slot has non-empty id: ' + slot.id);
  assert(typeof slot.label === 'string' && slot.label.length > 0, 'slot has non-empty label: ' + slot.id);
});

// Verify getSlots returns a copy (not the internal array)
const slots2 = EquipmentSlots.getSlots();
assert(slots !== slots2, 'getSlots returns a new array each time');

// --- escapeHtml ---

console.log('\n[escapeHtml]');

assert(typeof EquipmentSlots.escapeHtml === 'function', 'escapeHtml is a function');
assertEqual(EquipmentSlots.escapeHtml('plain'), 'plain', 'plain text unchanged');
assertEqual(EquipmentSlots.escapeHtml('<Evil>'), '&lt;Evil&gt;', 'escapes < and >');
assertEqual(EquipmentSlots.escapeHtml('a & b'), 'a &amp; b', 'escapes &');
assertEqual(EquipmentSlots.escapeHtml('"quote"'), '&quot;quote&quot;', 'escapes double quotes');
assertEqual(EquipmentSlots.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(EquipmentSlots.escapeHtml(42), '42', 'coerces number to string');

// --- buildEquippedMap ---

console.log('\n[buildEquippedMap]');

assert(typeof EquipmentSlots.buildEquippedMap === 'function', 'buildEquippedMap is a function');

const emptyMap = EquipmentSlots.buildEquippedMap(null);
assertEqual(typeof emptyMap, 'object', 'null input returns empty object');
assertEqual(Object.keys(emptyMap).length, 0, 'empty map has no keys for null input');

const emptyMap2 = EquipmentSlots.buildEquippedMap([]);
assertEqual(Object.keys(emptyMap2).length, 0, 'empty map has no keys for empty array');

const items = [
  { slot: 'weapon', name: 'Iron Sword' },
  { slot: 'chest', name: 'Leather Vest' }
];
const map = EquipmentSlots.buildEquippedMap(items);
assertEqual(map.weapon.name, 'Iron Sword', 'weapon slot mapped correctly');
assertEqual(map.chest.name, 'Leather Vest', 'chest slot mapped correctly');
assert(!map.head, 'unequipped slot is absent from map');

// Items without slot are ignored
const itemsNoSlot = [{ name: 'Mystery Item' }];
const mapNoSlot = EquipmentSlots.buildEquippedMap(itemsNoSlot);
assertEqual(Object.keys(mapNoSlot).length, 0, 'items without slot key are ignored');

// --- buildSlotHtml ---

console.log('\n[buildSlotHtml]');

assert(typeof EquipmentSlots.buildSlotHtml === 'function', 'buildSlotHtml is a function');

// Empty slot
const htmlEmpty = EquipmentSlots.buildSlotHtml({ id: 'head', label: 'Head' }, null);
assert(htmlEmpty.includes('Head'), 'empty slot shows label');
assert(htmlEmpty.includes('data-slot="head"'), 'empty slot has data-slot attribute');
assert(htmlEmpty.includes('eq-slot-item'), 'empty slot has eq-slot-item class');
assert(!htmlEmpty.includes('text-amber-300'), 'empty slot does not use item color');
assert(htmlEmpty.includes('text-slate-600') || htmlEmpty.includes('italic'), 'empty slot uses muted style');

// Occupied slot
const htmlOccupied = EquipmentSlots.buildSlotHtml({ id: 'weapon', label: 'Weapon' }, { name: 'Iron Sword' });
assert(htmlOccupied.includes('Weapon'), 'occupied slot shows label');
assert(htmlOccupied.includes('Iron Sword'), 'occupied slot shows item name');
assert(htmlOccupied.includes('data-slot="weapon"'), 'occupied slot has data-slot attribute');
assert(htmlOccupied.includes('text-amber-300'), 'occupied slot uses amber item color');

// XSS: item name is escaped
const htmlXss = EquipmentSlots.buildSlotHtml({ id: 'neck', label: 'Neck' }, { name: '<script>alert(1)</script>' });
assert(!htmlXss.includes('<script>'), 'XSS in item name is escaped');
assert(htmlXss.includes('&lt;script&gt;'), 'item name is HTML-encoded');

// Null slotDef returns empty string
const htmlNullDef = EquipmentSlots.buildSlotHtml(null, null);
assertEqual(htmlNullDef, '', 'null slotDef returns empty string');

// --- render ---

console.log('\n[render]');

assert(typeof EquipmentSlots.render === 'function', 'render is a function');

// Null container does not throw
EquipmentSlots.render(null, []);
assert(true, 'render with null container does not throw');

// Mock container
function makeContainer() {
  return { innerHTML: '' };
}

const container1 = makeContainer();
EquipmentSlots.render(container1, null);
assert(container1.innerHTML.includes('Weapon'), 'render with no items shows Weapon slot');
assert(container1.innerHTML.includes('Head'), 'render with no items shows Head slot');
assert(container1.innerHTML.includes('data-slot="weapon"'), 'render includes weapon data-slot');
assert(!container1.innerHTML.includes('Iron Sword'), 'render with no items has no item names');

const container2 = makeContainer();
EquipmentSlots.render(container2, [{ slot: 'chest', name: 'Plate Mail' }]);
assert(container2.innerHTML.includes('Plate Mail'), 'render shows equipped chest item');
assert(container2.innerHTML.includes('Chest'), 'render shows Chest label');

// Re-render overwrites previous content
const container3 = makeContainer();
EquipmentSlots.render(container3, [{ slot: 'weapon', name: 'Short Bow' }]);
EquipmentSlots.render(container3, [{ slot: 'weapon', name: 'Long Bow' }]);
assert(container3.innerHTML.includes('Long Bow'), 'second render overwrites first');
assert(!container3.innerHTML.includes('Short Bow'), 'old item name gone after re-render');

// All slots rendered
const slots3 = EquipmentSlots.getSlots();
const container4 = makeContainer();
EquipmentSlots.render(container4, []);
slots3.forEach(function (slot) {
  assert(container4.innerHTML.includes('data-slot="' + slot.id + '"'), 'all slots rendered: ' + slot.id);
});

// --- update ---

console.log('\n[update]');

assert(typeof EquipmentSlots.update === 'function', 'update is a function');

// No document → no throw
EquipmentSlots.update([], { document: null });
assert(true, 'update with null document does not throw');

// Mock document with querySelector
function makeDoc(slotId, itemName) {
  var itemEl = { textContent: itemName || '\u2014', className: '' };
  var slotEl = {
    querySelector: function (selector) {
      if (selector === '.eq-slot-item') return itemEl;
      return null;
    }
  };
  return {
    querySelector: function (selector) {
      if (selector === '[data-slot="' + slotId + '"]') return slotEl;
      return null;
    },
    _itemEl: itemEl,
    _slotEl: slotEl
  };
}

// Update a known slot with an item
const doc1 = makeDoc('weapon', '\u2014');
EquipmentSlots.update([{ slot: 'weapon', name: 'Battle Axe' }], { document: doc1 });
assertEqual(doc1._itemEl.textContent, 'Battle Axe', 'update sets textContent for equipped weapon');
assert(doc1._itemEl.className.includes('text-amber-300'), 'update applies amber class for equipped item');

// Update with no items (empty slot)
const doc2 = makeDoc('weapon', 'Battle Axe');
EquipmentSlots.update([], { document: doc2 });
assertEqual(doc2._itemEl.textContent, '\u2014', 'update clears slot when not in equipped list');
assert(doc2._itemEl.className.includes('text-slate-600') || doc2._itemEl.className.includes('italic'),
  'update applies muted class for empty slot');

// Summary
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
