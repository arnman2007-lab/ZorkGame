'use strict';

const ItemActions = require('../public/js/itemActions');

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

// --- DOM mock helpers ---

function makeEl(id) {
  var listeners = {};
  var el = {
    id: id || '',
    innerHTML: '',
    style: { display: '', cssText: '', left: '', top: '' },
    _item: null,
    _onCommand: null,
    _attrs: {},
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    getAttribute: function (k) {
      return el._attrs && el._attrs[k] !== undefined ? el._attrs[k] : null;
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners
  };
  return el;
}

function makeDoc(panelEl) {
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    documentElement: { clientWidth: 1024, clientHeight: 768 },
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === ItemActions.PANEL_ID && panelEl) return panelEl;
      return null;
    },
    createElement: function () {
      var el = makeEl();
      createdEls.push(el);
      return el;
    },
    _appendedEls: appendedEls,
    _createdEls: createdEls
  };
  return doc;
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof ItemActions.init === 'function', 'init is a function');
assert(typeof ItemActions.open === 'function', 'open is a function');
assert(typeof ItemActions.close === 'function', 'close is a function');
assert(typeof ItemActions.handleClick === 'function', 'handleClick is a function');
assert(typeof ItemActions.buildHtml === 'function', 'buildHtml is a function');
assert(typeof ItemActions.escapeHtml === 'function', 'escapeHtml is a function');
assert(typeof ItemActions.PANEL_ID === 'string', 'PANEL_ID is a string');

// --- escapeHtml ---

console.log('\n[escapeHtml]');
assertEqual(ItemActions.escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(ItemActions.escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(ItemActions.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(ItemActions.escapeHtml('&amp;'), '&amp;amp;', 'escapes ampersand');
assertEqual(ItemActions.escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');

// --- buildHtml ---

console.log('\n[buildHtml]');

var testItem = { name: 'Iron Sword' };
var html = ItemActions.buildHtml(testItem);
assert(html.indexOf('Iron Sword') !== -1, 'buildHtml includes item name');
assert(html.indexOf('data-item-action="examine"') !== -1, 'buildHtml includes examine button');
assert(html.indexOf('data-item-action="take"') !== -1, 'buildHtml includes take button');
assert(html.indexOf('data-action="close"') !== -1, 'buildHtml includes cancel button');
assert(html.indexOf('item-actions-header') !== -1, 'buildHtml includes item-actions-header class');
assert(html.indexOf('item-actions-inner') !== -1, 'buildHtml includes item-actions-inner class');

// null item falls back gracefully
var htmlNull = ItemActions.buildHtml(null);
assert(htmlNull.indexOf('Item') !== -1, 'buildHtml uses fallback name for null item');
assert(htmlNull.indexOf('data-action="close"') !== -1, 'buildHtml cancel button present for null item');

// XSS prevention
var xssItem = { name: '<script>alert(1)</script>' };
var htmlXss = ItemActions.buildHtml(xssItem);
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes item name to prevent XSS');

// --- init ---

console.log('\n[init]');

// init with null document does not throw
var initNull = ItemActions.init({ document: null });
assertEqual(initNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoPanel = makeDoc(null);
docNoPanel.getElementById = function () { return null; };
var initEl = ItemActions.init({ document: docNoPanel });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoPanel._appendedEls.length, 1, 'init appends element to body');
assert(docNoPanel._appendedEls[0] === initEl, 'init appends the created element');

// init returns existing element if already present
var existingPanel = makeEl(ItemActions.PANEL_ID);
var docWithPanel = makeDoc(existingPanel);
var returnedEl = ItemActions.init({ document: docWithPanel });
assert(returnedEl === existingPanel, 'init returns existing element if already present');
assertEqual(docWithPanel._appendedEls.length, 0, 'init does not append when element already exists');

// --- open ---

console.log('\n[open]');

var openPanel = makeEl(ItemActions.PANEL_ID);
var item = { name: 'Health Potion' };
var commandFired = null;

ItemActions.open(item, 100, 200, {
  panelEl: openPanel,
  onCommand: function (cmd) { commandFired = cmd; }
});

assertEqual(openPanel.style.display, 'block', 'open sets display to block');
assert(openPanel._item === item, 'open stores item reference');
assert(typeof openPanel._onCommand === 'function', 'open stores onCommand callback');
assert(openPanel.innerHTML.indexOf('Health Potion') !== -1, 'open renders item name in innerHTML');
assertEqual(openPanel.style.left, '100px', 'open positions panel at x coordinate');
assertEqual(openPanel.style.top, '200px', 'open positions panel at y coordinate');

// open with null panelEl does not throw
ItemActions.open(item, 0, 0, { panelEl: null });
assert(true, 'open with null panelEl does not throw');

// --- close ---

console.log('\n[close]');

var closePanel = makeEl(ItemActions.PANEL_ID);
closePanel.style.display = 'block';
closePanel._item = { name: 'Sword' };
closePanel._onCommand = function () {};

ItemActions.close({ panelEl: closePanel });
assertEqual(closePanel.style.display, 'none', 'close sets display to none');
assertEqual(closePanel._item, null, 'close clears _item');
assertEqual(closePanel._onCommand, null, 'close clears _onCommand');

// close with null panelEl does not throw
ItemActions.close({ panelEl: null });
assert(true, 'close with null panelEl does not throw');

// --- handleClick: examine ---

console.log('\n[handleClick - examine]');

var examinePanel = makeEl(ItemActions.PANEL_ID);
examinePanel.style.display = 'block';
examinePanel._item = { name: 'Ancient Scroll' };
var examineCmd = null;
examinePanel._onCommand = function (cmd) { examineCmd = cmd; };

var examineBtn = makeEl();
examineBtn._attrs['data-item-action'] = 'examine';

ItemActions.handleClick({ target: examineBtn }, { panelEl: examinePanel });
assertEqual(examineCmd, 'examine Ancient Scroll', 'handleClick fires "examine <name>" command');
assertEqual(examinePanel.style.display, 'none', 'handleClick closes panel after examine');

// --- handleClick: take ---

console.log('\n[handleClick - take]');

var takePanel = makeEl(ItemActions.PANEL_ID);
takePanel.style.display = 'block';
takePanel._item = { name: 'Gold Coin' };
var takeCmd = null;
takePanel._onCommand = function (cmd) { takeCmd = cmd; };

var takeBtn = makeEl();
takeBtn._attrs['data-item-action'] = 'take';

ItemActions.handleClick({ target: takeBtn }, { panelEl: takePanel });
assertEqual(takeCmd, 'take Gold Coin', 'handleClick fires "take <name>" command');
assertEqual(takePanel.style.display, 'none', 'handleClick closes panel after take');

// --- handleClick: cancel ---

console.log('\n[handleClick - cancel]');

var cancelPanel = makeEl(ItemActions.PANEL_ID);
cancelPanel.style.display = 'block';
cancelPanel._item = { name: 'Dagger' };
var cancelCmd = null;
cancelPanel._onCommand = function (cmd) { cancelCmd = cmd; };

var cancelBtn = makeEl();
cancelBtn._attrs['data-action'] = 'close';

ItemActions.handleClick({ target: cancelBtn }, { panelEl: cancelPanel });
assertEqual(cancelPanel.style.display, 'none', 'handleClick closes panel on cancel');
assertEqual(cancelCmd, null, 'handleClick does not fire command on cancel');

// --- handleClick: null safety ---

console.log('\n[handleClick - null safety]');

// null panelEl does not throw
ItemActions.handleClick({ target: makeEl() }, { panelEl: null });
assert(true, 'handleClick with null panelEl does not throw');

// null target does not throw
var safePanel = makeEl(ItemActions.PANEL_ID);
safePanel._item = { name: 'Test' };
ItemActions.handleClick({ target: null }, { panelEl: safePanel });
assert(true, 'handleClick with null target does not throw');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
