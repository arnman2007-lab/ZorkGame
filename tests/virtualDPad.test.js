'use strict';

const VirtualDPad = require('../public/js/virtualDPad');
const fs = require('fs');
const path = require('path');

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

// ─── DOM mock helpers ──────────────────────────────────────────────────────

function makeEl(tag, doc) {
  var listeners = {};
  var el = {
    tagName: (tag || 'div').toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    innerHTML: '',
    _children: [],
    _attrs: {},
    setAttribute: function (k, v) { el._attrs[k] = v; },
    getAttribute: function (k) { return el._attrs[k]; },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    click: function () {
      (listeners['click'] || []).forEach(function (fn) { fn({ target: el }); });
    },
    appendChild: function (child) {
      el._children.push(child);
    }
  };
  return el;
}

function makeDoc(containerEl) {
  var events = [];
  var doc = {
    _events: events,
    getElementById: function (id) {
      return (containerEl && containerEl.id === id) ? containerEl : null;
    },
    dispatchEvent: function (evt) { events.push(evt); },
    CustomEvent: function (type, init) {
      return { type: type, detail: (init && init.detail) || {} };
    },
    createElement: function (tag) { return makeEl(tag, doc); }
  };
  return doc;
}

function makeContainer(doc) {
  var el = makeEl('div', doc);
  el.id = 'virtual-dpad';
  return el;
}

// ─── Module shape ──────────────────────────────────────────────────────────

console.log('\n[module shape]');
assert(typeof VirtualDPad === 'object', 'VirtualDPad is defined');
assertEqual(VirtualDPad.CONTAINER_ID, 'virtual-dpad', 'CONTAINER_ID is virtual-dpad');
assert(Array.isArray(VirtualDPad.GRID), 'GRID is an array');
assertEqual(VirtualDPad.GRID.length, 3, 'GRID has 3 rows');
VirtualDPad.GRID.forEach(function (row, i) {
  assertEqual(row.length, 3, 'GRID row ' + i + ' has 3 cols');
});

console.log('\n[GRID content]');
assert(VirtualDPad.GRID[1][1] === null, 'center cell is null');

var allDirs = [];
VirtualDPad.GRID.forEach(function (row) {
  row.forEach(function (cell) { if (cell) allDirs.push(cell.dir); });
});
assertEqual(allDirs.length, 8, 'GRID has 8 non-null cells');
['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (d) {
  assert(allDirs.indexOf(d) !== -1, 'GRID contains direction: ' + d);
});

// ─── render() ─────────────────────────────────────────────────────────────

console.log('\n[render]');

var doc1 = makeDoc();
var container1 = makeContainer(doc1);
VirtualDPad.render(container1, { document: doc1 });
assertEqual(container1._children.length, 9, 'render appends 9 children (8 buttons + 1 center)');

var btnChildren = container1._children.filter(function (c) { return c._attrs && c._attrs['data-dir']; });
assertEqual(btnChildren.length, 8, 'render creates 8 direction buttons with data-dir');

var dpadBtns = container1._children.filter(function (c) { return c.className === 'dpad-btn'; });
assertEqual(dpadBtns.length, 8, 'direction buttons have dpad-btn class');

var centers = container1._children.filter(function (c) { return c.className === 'dpad-center'; });
assertEqual(centers.length, 1, 'render creates 1 center element with dpad-center class');

// re-render clears previous children
container1._children = [];
container1.innerHTML = '';
VirtualDPad.render(container1, { document: doc1 });
assertEqual(container1._children.length, 9, 'render after clear produces 9 children again');

// ─── dispatchCommand() ────────────────────────────────────────────────────

console.log('\n[dispatchCommand]');

var called = null;
VirtualDPad.dispatchCommand('n', { onCommand: function (d) { called = d; } });
assertEqual(called, 'n', 'dispatchCommand calls onCommand callback with direction');

var doc2 = makeDoc();
VirtualDPad.dispatchCommand('sw', { document: doc2 });
assertEqual(doc2._events.length, 1, 'dispatchCommand dispatches one event');
assertEqual(doc2._events[0].type, 'gameCommand', 'dispatched event type is gameCommand');
assertEqual(doc2._events[0].detail.command, 'sw', 'dispatched event detail.command matches direction');

// ─── button click dispatches direction ────────────────────────────────────

console.log('\n[button click]');

var dispatched = [];
var doc3 = makeDoc();
var container3 = makeContainer(doc3);
VirtualDPad.render(container3, { document: doc3, onCommand: function (d) { dispatched.push(d); } });

// Click first button (NW, top-left)
container3._children[0].click();
assert(dispatched.indexOf('nw') !== -1, 'clicking NW button dispatches nw');

// Click all buttons and verify all 8 directions
dispatched = [];
container3._children.forEach(function (child) {
  if (child._attrs && child._attrs['data-dir']) child.click();
});
['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (d) {
  assert(dispatched.indexOf(d) !== -1, 'button click dispatches direction: ' + d);
});

// ─── init() ───────────────────────────────────────────────────────────────

console.log('\n[init]');

var nullResult = VirtualDPad.init({ document: null });
assertEqual(nullResult, null, 'init returns null when document is null');

var doc4 = makeDoc(null);
var noContainerResult = VirtualDPad.init({ document: doc4 });
assertEqual(noContainerResult, null, 'init returns null when container not found');

var doc5 = makeDoc();
var container5 = makeContainer(doc5);
doc5.getElementById = function (id) { return id === 'virtual-dpad' ? container5 : null; };
var result5 = VirtualDPad.init({ document: doc5 });
assertEqual(result5, container5, 'init returns container element when found by getElementById');
assertEqual(container5._children.length, 9, 'init populates container with 9 children');

var doc6 = makeDoc();
var container6 = makeContainer(doc6);
var result6 = VirtualDPad.init({ document: doc6, containerEl: container6 });
assertEqual(result6, container6, 'init accepts containerEl option directly');
assertEqual(container6._children.length, 9, 'init with containerEl populates 9 children');

// ─── game.html integration ────────────────────────────────────────────────

console.log('\n[game.html integration]');

var html = fs.readFileSync(path.join(__dirname, '../public/game.html'), 'utf8');
assert(html.indexOf('id="virtual-dpad"') !== -1, 'game.html contains #virtual-dpad element');
assert(html.indexOf('/js/virtualDPad.js') !== -1, 'game.html includes virtualDPad.js script');
assert(html.indexOf('VirtualDPad.init()') !== -1, 'game.html calls VirtualDPad.init()');
assert(html.indexOf('#virtual-dpad') !== -1 && html.indexOf('display: grid') !== -1, 'game.html has d-pad CSS with display:grid');
assert(html.indexOf('.dpad-btn') !== -1, 'game.html CSS defines .dpad-btn');
assert(html.indexOf('.dpad-center') !== -1, 'game.html CSS defines .dpad-center');
assert(/id="virtual-dpad"[^>]*style="display:none/.test(html), 'game.html virtual-dpad is hidden by default (display:none)');

// ─── Summary ──────────────────────────────────────────────────────────────

console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
