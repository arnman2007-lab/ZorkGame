'use strict';

const InventoryTooltip = require('../public/js/inventoryTooltip');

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

// --- escapeHtml ---

console.log('\n[escapeHtml]');

assert(typeof InventoryTooltip.escapeHtml === 'function', 'escapeHtml is a function');
assertEqual(InventoryTooltip.escapeHtml('Hello'), 'Hello', 'plain text unchanged');
assertEqual(InventoryTooltip.escapeHtml('<script>'), '&lt;script&gt;', 'escapes < and >');
assertEqual(InventoryTooltip.escapeHtml('a & b'), 'a &amp; b', 'escapes &');
assertEqual(InventoryTooltip.escapeHtml('"quoted"'), '&quot;quoted&quot;', 'escapes double quotes');
assertEqual(InventoryTooltip.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(InventoryTooltip.escapeHtml(42), '42', 'coerces numbers to string');

// --- buildTooltipHtml ---

console.log('\n[buildTooltipHtml]');

assert(typeof InventoryTooltip.buildTooltipHtml === 'function', 'buildTooltipHtml is a function');

const htmlNoItem = InventoryTooltip.buildTooltipHtml(null);
assertEqual(htmlNoItem, '', 'returns empty string for null item');

const htmlNoName = InventoryTooltip.buildTooltipHtml({ slot: 0 });
assertEqual(htmlNoName, '', 'returns empty string for item with no name');

const htmlName = InventoryTooltip.buildTooltipHtml({ name: 'Iron Sword' });
assert(htmlName.includes('Iron Sword'), 'includes item name');
assert(!htmlName.includes('Qty:'), 'no qty when quantity is 1 or undefined');

const htmlWithDesc = InventoryTooltip.buildTooltipHtml({ name: 'Potion', description: 'Restores 50 HP' });
assert(htmlWithDesc.includes('Potion'), 'includes item name with description');
assert(htmlWithDesc.includes('Restores 50 HP'), 'includes description text');

const htmlWithStats = InventoryTooltip.buildTooltipHtml({
  name: 'Shield',
  stats: { defense: 5, agility: -1 }
});
assert(htmlWithStats.includes('defense'), 'includes stat key defense');
assert(htmlWithStats.includes('+5') || htmlWithStats.includes('5'), 'includes positive stat value');
assert(htmlWithStats.includes('agility'), 'includes stat key agility');
assert(htmlWithStats.includes('-1'), 'includes negative stat value');

const htmlPositiveSign = InventoryTooltip.buildTooltipHtml({ name: 'Ring', stats: { strength: 3 } });
assert(htmlPositiveSign.includes('+3'), 'positive stats get a + prefix');

const htmlWithQty = InventoryTooltip.buildTooltipHtml({ name: 'Arrow', quantity: 50 });
assert(htmlWithQty.includes('Qty: 50'), 'shows quantity when > 1');

const htmlQtyOne = InventoryTooltip.buildTooltipHtml({ name: 'Arrow', quantity: 1 });
assert(!htmlQtyOne.includes('Qty:'), 'does not show qty when quantity is 1');

const htmlXss = InventoryTooltip.buildTooltipHtml({ name: '<b>Evil</b>', description: '<script>alert(1)</script>' });
assert(!htmlXss.includes('<b>'), 'escapes HTML in name');
assert(!htmlXss.includes('<script>'), 'escapes HTML in description');
assert(htmlXss.includes('&lt;b&gt;'), 'name is HTML-encoded');

const htmlNoStats = InventoryTooltip.buildTooltipHtml({ name: 'Bread', stats: {} });
assert(htmlNoStats.includes('Bread'), 'handles empty stats object');
assert(!htmlNoStats.includes('border-top'), 'no stats section for empty stats');

// --- init ---

console.log('\n[init]');

assert(typeof InventoryTooltip.init === 'function', 'init is a function');

// Mock document for init
function makeDoc() {
  var created = null;
  var appended = null;
  return {
    getElementById: function (id) { return created && created.id === id ? created : null; },
    createElement: function (tag) {
      created = { id: null, style: { cssText: '' }, _tag: tag };
      return created;
    },
    body: {
      appendChild: function (el) { appended = el; }
    },
    _getCreated: function () { return created; },
    _getAppended: function () { return appended; }
  };
}

const doc1 = makeDoc();
const tooltipEl = InventoryTooltip.init({ document: doc1 });
assert(tooltipEl !== null, 'init returns an element');
assertEqual(tooltipEl.id, 'inv-tooltip', 'created element has id inv-tooltip');
assert(tooltipEl.style.cssText.length > 0, 'tooltip element has styles');

// Calling init again on same doc returns existing element (no duplicate)
const doc2 = makeDoc();
InventoryTooltip.init({ document: doc2 }); // creates it
// Simulate getElementById returning the existing one
const existingEl = doc2._getCreated();
const doc2b = {
  getElementById: function (id) { return id === 'inv-tooltip' ? existingEl : null; },
  createElement: function () { throw new Error('Should not create a new element'); },
  body: { appendChild: function () {} }
};
const returned = InventoryTooltip.init({ document: doc2b });
assert(returned === existingEl, 'init returns existing element if already present');

// Returns null if no document
const nullResult = InventoryTooltip.init({ document: null });
assertEqual(nullResult, null, 'init returns null when no document');

// --- attachTooltip ---

console.log('\n[attachTooltip]');

assert(typeof InventoryTooltip.attachTooltip === 'function', 'attachTooltip is a function');

function makeSlotEl() {
  var listeners = {};
  return {
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    _fire: function (event, eventObj) {
      if (listeners[event]) listeners[event].forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners
  };
}

function makeTooltipEl() {
  return { innerHTML: '', style: { display: 'none', left: '', top: '' }, offsetWidth: 220, offsetHeight: 80 };
}

// attachTooltip with no name does nothing
const slotNoName = makeSlotEl();
InventoryTooltip.attachTooltip(slotNoName, { slot: 0 }, {});
assert(Object.keys(slotNoName._listeners).length === 0, 'attachTooltip does nothing for item without name');

// attachTooltip with null item does nothing
const slotNull = makeSlotEl();
InventoryTooltip.attachTooltip(slotNull, null, {});
assert(Object.keys(slotNull._listeners).length === 0, 'attachTooltip does nothing for null item');

// Full attach flow
const ttEl = makeTooltipEl();
const mockDoc = {
  getElementById: function () { return null; },
  documentElement: { clientWidth: 1280, clientHeight: 800 }
};
const slotFull = makeSlotEl();
const item = { name: 'Iron Sword', description: 'A basic sword', stats: { attack: 8 }, quantity: 1 };
InventoryTooltip.attachTooltip(slotFull, item, { document: mockDoc, tooltipEl: ttEl });

assert('mouseenter' in slotFull._listeners, 'mouseenter listener attached');
assert('mousemove' in slotFull._listeners, 'mousemove listener attached');
assert('mouseleave' in slotFull._listeners, 'mouseleave listener attached');

// Fire mouseenter
slotFull._fire('mouseenter', { clientX: 100, clientY: 200 });
assertEqual(ttEl.style.display, 'block', 'mouseenter shows tooltip');
assert(ttEl.innerHTML.includes('Iron Sword'), 'mouseenter sets tooltip content');
assert(ttEl.innerHTML.includes('A basic sword'), 'description shown in tooltip');

// Fire mouseleave
slotFull._fire('mouseleave', {});
assertEqual(ttEl.style.display, 'none', 'mouseleave hides tooltip');

// mousemove while hidden does not break
slotFull._fire('mouseenter', { clientX: 50, clientY: 50 });
ttEl.style.display = 'none'; // hide manually
slotFull._fire('mousemove', { clientX: 60, clientY: 60 });
// Should not throw

// Summary
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
