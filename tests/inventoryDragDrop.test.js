'use strict';

const InventoryDragDrop = require('../public/js/inventoryDragDrop');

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

function makeSlotEl() {
  var listeners = {};
  var attrs = {};
  var el = {
    style: {},
    _ddDragStartFn: undefined,
    _ddDragEndFn: undefined,
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    removeEventListener: function (event, fn) {
      if (listeners[event]) {
        listeners[event] = listeners[event].filter(function (f) { return f !== fn; });
      }
    },
    setAttribute: function (k, v) { attrs[k] = v; },
    removeAttribute: function (k) { delete attrs[k]; },
    getAttribute: function (k) { return attrs[k] !== undefined ? attrs[k] : null; },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners,
    _attrs: attrs
  };
  return el;
}

// --- API surface ---

console.log('\n[API]');
assert(typeof InventoryDragDrop.init === 'function', 'init is a function');
assert(typeof InventoryDragDrop.enableDrag === 'function', 'enableDrag is a function');
assert(typeof InventoryDragDrop.disableDrag === 'function', 'disableDrag is a function');
assert(typeof InventoryDragDrop.getDragSourceSlot === 'function', 'getDragSourceSlot is a function');
assert(typeof InventoryDragDrop.resetDragState === 'function', 'resetDragState is a function');

// --- init edge cases ---

console.log('\n[init edge cases]');

InventoryDragDrop.init(null);
assert(true, 'init with null does not throw');

InventoryDragDrop.init({});
assert(true, 'init with no slots does not throw');

InventoryDragDrop.init({ slots: [] });
assert(true, 'init with empty slots array does not throw');

// --- init sets up drop-zone listeners ---

console.log('\n[init drop-zone setup]');

InventoryDragDrop.resetDragState();
var slot0 = makeSlotEl();
var slot1 = makeSlotEl();
var moveLog = [];

InventoryDragDrop.init({
  slots: [slot0, slot1],
  onMove: function (from, to) { moveLog.push({ from: from, to: to }); }
});

assert('dragover' in slot0._listeners, 'dragover listener on slot 0');
assert('dragleave' in slot0._listeners, 'dragleave listener on slot 0');
assert('drop' in slot0._listeners, 'drop listener on slot 0');
assert('dragover' in slot1._listeners, 'dragover listener on slot 1');
assert('drop' in slot1._listeners, 'drop listener on slot 1');

// dragover calls preventDefault and adds outline
var preventCalled = false;
slot1._fire('dragover', { preventDefault: function () { preventCalled = true; } });
assert(preventCalled, 'dragover calls preventDefault');
assert(slot1.style.outline !== '', 'dragover adds outline to target slot');

// dragleave removes outline
slot1._fire('dragleave', {});
assertEqual(slot1.style.outline, '', 'dragleave removes outline');

// --- full drag-and-drop sequence ---

console.log('\n[drag-and-drop sequence]');

InventoryDragDrop.resetDragState();
var slotA = makeSlotEl();
var slotB = makeSlotEl();
var moveResult = null;

InventoryDragDrop.init({
  slots: [slotA, slotB],
  onMove: function (from, to) { moveResult = { from: from, to: to }; }
});

// Enable drag on slot 0 (has item)
InventoryDragDrop.enableDrag(slotA, 0);
assert(slotA._attrs['draggable'] === 'true', 'enableDrag sets draggable=true');
assert('dragstart' in slotA._listeners, 'dragstart listener added by enableDrag');
assert('dragend' in slotA._listeners, 'dragend listener added by enableDrag');

// Simulate dragstart on slot A (slot 0)
slotA._fire('dragstart', {});
assertEqual(InventoryDragDrop.getDragSourceSlot(), 0, 'getDragSourceSlot returns 0 after dragstart on slot 0');
assertEqual(slotA.style.opacity, '0.5', 'dragstart sets opacity to 0.5');

// Simulate drop on slot B (slot 1)
slotB._fire('drop', { preventDefault: function () {} });
assert(moveResult !== null, 'onMove is called on drop');
assertEqual(moveResult.from, 0, 'onMove from is 0');
assertEqual(moveResult.to, 1, 'onMove to is 1');

// Simulate dragend (resets opacity)
slotA._fire('dragend', {});
assertEqual(slotA.style.opacity, '', 'dragend restores opacity');
assertEqual(InventoryDragDrop.getDragSourceSlot(), -1, 'dragend resets _dragSourceSlot to -1');

// --- drop on same slot does nothing ---

console.log('\n[drop on same slot]');

InventoryDragDrop.resetDragState();
var slotC = makeSlotEl();
var sameMoveResult = null;

InventoryDragDrop.init({
  slots: [slotC],
  onMove: function (from, to) { sameMoveResult = { from: from, to: to }; }
});

InventoryDragDrop.enableDrag(slotC, 0);
slotC._fire('dragstart', {});
assertEqual(InventoryDragDrop.getDragSourceSlot(), 0, 'dragSourceSlot is 0 before self-drop');

slotC._fire('drop', { preventDefault: function () {} });
assertEqual(sameMoveResult, null, 'onMove NOT called when dropping on same slot');

// --- drop without prior dragstart does nothing ---

console.log('\n[drop without dragstart]');

InventoryDragDrop.resetDragState();
var slotD = makeSlotEl();
var orphanMoveResult = null;

InventoryDragDrop.init({
  slots: [slotD],
  onMove: function (from, to) { orphanMoveResult = { from: from, to: to }; }
});

slotD._fire('drop', { preventDefault: function () {} });
assertEqual(orphanMoveResult, null, 'onMove not called when _dragSourceSlot is -1');

// --- disableDrag ---

console.log('\n[disableDrag]');

InventoryDragDrop.resetDragState();
var slotE = makeSlotEl();
InventoryDragDrop.enableDrag(slotE, 3);
assert('draggable' in slotE._attrs, 'draggable attribute set before disableDrag');
assert(typeof slotE._ddDragStartFn === 'function', '_ddDragStartFn set before disableDrag');

InventoryDragDrop.disableDrag(slotE);
assert(!('draggable' in slotE._attrs), 'disableDrag removes draggable attribute');
assertEqual(slotE._ddDragStartFn, null, 'disableDrag clears _ddDragStartFn');
assertEqual(slotE._ddDragEndFn, null, 'disableDrag clears _ddDragEndFn');

// disableDrag on null does not throw
InventoryDragDrop.disableDrag(null);
assert(true, 'disableDrag(null) does not throw');

// enableDrag on null does not throw
InventoryDragDrop.enableDrag(null, 0);
assert(true, 'enableDrag(null) does not throw');

// --- enableDrag replaces existing listeners (no duplicates) ---

console.log('\n[enableDrag idempotent]');

InventoryDragDrop.resetDragState();
var slotF = makeSlotEl();
InventoryDragDrop.init({ slots: [slotF], onMove: function () {} });

InventoryDragDrop.enableDrag(slotF, 5);
InventoryDragDrop.enableDrag(slotF, 5); // call twice
slotF._fire('dragstart', {});
assertEqual(InventoryDragDrop.getDragSourceSlot(), 5, 'getDragSourceSlot is 5 after double enableDrag');
// Verify opacity set exactly once (not doubled)
assertEqual(slotF.style.opacity, '0.5', 'opacity is 0.5 after double enableDrag dragstart');

// --- getDragSourceSlot default ---

console.log('\n[getDragSourceSlot]');

InventoryDragDrop.resetDragState();
assertEqual(InventoryDragDrop.getDragSourceSlot(), -1, 'getDragSourceSlot returns -1 after resetDragState');

// Summary
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
