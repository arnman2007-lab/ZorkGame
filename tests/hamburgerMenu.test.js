'use strict';

const HamburgerMenu = require('../public/js/hamburgerMenu');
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

// ─── DOM mock helpers ────────────────────────────────────────────────────────

function makeEl(tag) {
  var listeners = {};
  var el = {
    tagName: (tag || 'div').toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    innerHTML: '',
    style: {},
    _children: [],
    _attrs: {},
    setAttribute: function (k, v) { el._attrs[k] = v; },
    getAttribute: function (k) { return el._attrs[k] !== undefined ? el._attrs[k] : null; },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    click: function () {
      (listeners['click'] || []).forEach(function (fn) { fn({ target: el }); });
    },
    appendChild: function (child) { el._children.push(child); },
    classList: (function () {
      var classes = [];
      return {
        add:      function (c) { if (classes.indexOf(c) === -1) classes.push(c); },
        remove:   function (c) { classes = classes.filter(function (x) { return x !== c; }); },
        contains: function (c) { return classes.indexOf(c) !== -1; }
      };
    })()
  };
  return el;
}

function makeStorage() {
  var store = {};
  return {
    getItem: function (k) { return store[k] !== undefined ? store[k] : null; },
    setItem: function (k, v) { store[k] = v; },
    _store: store
  };
}

function makeDoc(elements) {
  var doc = {
    _body: { style: {} },
    getElementById: function (id) {
      return (elements && elements[id]) || null;
    },
    createElement: function (tag) { return makeEl(tag); },
    dispatchEvent: function () {}
  };
  doc.body = doc._body;
  return doc;
}

function makeWin(width, doc) {
  var listeners = {};
  var win = {
    innerWidth: width || 375,
    document: doc || { body: { style: {} } },
    localStorage: makeStorage(),
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    _trigger: function (type) {
      (listeners[type] || []).forEach(function (fn) { fn(); });
    }
  };
  return win;
}

function makeElements() {
  var burger   = makeEl('button'); burger.id   = HamburgerMenu.BURGER_BTN_ID;
  var panel    = makeEl('div');    panel.id    = HamburgerMenu.PANEL_ID;
  var backdrop = makeEl('div');    backdrop.id = HamburgerMenu.BACKDROP_ID;
  return { [HamburgerMenu.BURGER_BTN_ID]: burger, [HamburgerMenu.PANEL_ID]: panel, [HamburgerMenu.BACKDROP_ID]: backdrop };
}

// ─── Module shape ────────────────────────────────────────────────────────────

console.log('\n[module shape]');
assert(typeof HamburgerMenu === 'object', 'HamburgerMenu is an object');
assert(typeof HamburgerMenu.init       === 'function', 'init is a function');
assert(typeof HamburgerMenu.openPanel  === 'function', 'openPanel is a function');
assert(typeof HamburgerMenu.closePanel === 'function', 'closePanel is a function');
assert(typeof HamburgerMenu.togglePanel=== 'function', 'togglePanel is a function');
assert(typeof HamburgerMenu.isOpen     === 'function', 'isOpen is a function');
assert(typeof HamburgerMenu.buildPanel === 'function', 'buildPanel is a function');
assertEqual(HamburgerMenu.BURGER_BTN_ID, 'hamburger-btn', 'BURGER_BTN_ID is hamburger-btn');
assertEqual(HamburgerMenu.PANEL_ID, 'settings-panel', 'PANEL_ID is settings-panel');
assertEqual(HamburgerMenu.BACKDROP_ID, 'settings-backdrop', 'BACKDROP_ID is settings-backdrop');
assertEqual(HamburgerMenu.MOBILE_BP, 640, 'MOBILE_BP is 640');
assert(Array.isArray(HamburgerMenu.SETTINGS_ITEMS), 'SETTINGS_ITEMS is an array');
assert(HamburgerMenu.SETTINGS_ITEMS.length > 0, 'SETTINGS_ITEMS has at least one item');

// ─── SETTINGS_ITEMS shape ────────────────────────────────────────────────────

console.log('\n[SETTINGS_ITEMS shape]');
HamburgerMenu.SETTINGS_ITEMS.forEach(function (item, i) {
  assert(typeof item.id         === 'string', 'item[' + i + '].id is a string');
  assert(typeof item.label      === 'string', 'item[' + i + '].label is a string');
  assert(typeof item.type       === 'string', 'item[' + i + '].type is a string');
  assert(typeof item.storageKey === 'string', 'item[' + i + '].storageKey is a string');
  assert(typeof item.defaultOn  === 'boolean','item[' + i + '].defaultOn is a boolean');
});

// ─── openPanel / closePanel / isOpen ─────────────────────────────────────────

console.log('\n[openPanel / closePanel / isOpen]');

var els1  = makeElements();
var doc1  = makeDoc(els1);
var win1  = makeWin(375, doc1);
var opts1 = { document: doc1, window: win1, storage: win1.localStorage };

assert(!HamburgerMenu.isOpen(opts1), 'panel starts closed');
HamburgerMenu.openPanel(opts1);
assert(els1[HamburgerMenu.PANEL_ID].classList.contains('hm-open'), 'panel has hm-open after openPanel');
assert(els1[HamburgerMenu.BACKDROP_ID].classList.contains('hm-visible'), 'backdrop has hm-visible after openPanel');
assert(HamburgerMenu.isOpen(opts1), 'isOpen returns true after openPanel');
assertEqual(win1.document.body.style.overflow, 'hidden', 'body overflow set to hidden when panel open');

HamburgerMenu.closePanel(opts1);
assert(!els1[HamburgerMenu.PANEL_ID].classList.contains('hm-open'), 'panel loses hm-open after closePanel');
assert(!els1[HamburgerMenu.BACKDROP_ID].classList.contains('hm-visible'), 'backdrop loses hm-visible after closePanel');
assert(!HamburgerMenu.isOpen(opts1), 'isOpen returns false after closePanel');
assertEqual(win1.document.body.style.overflow, '', 'body overflow cleared when panel closed');

// ─── togglePanel ─────────────────────────────────────────────────────────────

console.log('\n[togglePanel]');

var els2  = makeElements();
var doc2  = makeDoc(els2);
var win2  = makeWin(375, doc2);
var opts2 = { document: doc2, window: win2, storage: win2.localStorage };

HamburgerMenu.togglePanel(opts2);
assert(HamburgerMenu.isOpen(opts2), 'togglePanel opens closed panel');
HamburgerMenu.togglePanel(opts2);
assert(!HamburgerMenu.isOpen(opts2), 'togglePanel closes open panel');

// ─── buildPanel ──────────────────────────────────────────────────────────────

console.log('\n[buildPanel]');

var els3  = makeElements();
var doc3  = makeDoc(els3);
var win3  = makeWin(375, doc3);
var stor3 = makeStorage();
var opts3 = { document: doc3, window: win3, storage: stor3 };

HamburgerMenu.buildPanel(els3[HamburgerMenu.PANEL_ID], opts3);
var panelEl3 = els3[HamburgerMenu.PANEL_ID];
assert(panelEl3._children.length >= 2, 'buildPanel appends header and body to panel');

// header is first child
var header3 = panelEl3._children[0];
assert(header3.className === 'hm-panel-header', 'first child is hm-panel-header');
assert(header3._children.length === 2, 'header has title and close button');

var title3 = header3._children[0];
assertEqual(title3.textContent, 'Settings', 'header title text is "Settings"');
assert(title3.className === 'hm-panel-title', 'title has hm-panel-title class');

var closeBtn3 = header3._children[1];
assertEqual(closeBtn3.getAttribute('id'), 'settings-close-btn', 'close button id is settings-close-btn');
assert(closeBtn3.className === 'hm-close-btn', 'close button has hm-close-btn class');
assertEqual(closeBtn3.getAttribute('aria-label'), 'Close settings', 'close button has aria-label');

// body is second child
var body3 = panelEl3._children[1];
assert(body3.className === 'hm-panel-body', 'second child is hm-panel-body');
assertEqual(body3._children.length, HamburgerMenu.SETTINGS_ITEMS.length, 'body has one row per setting item');

// ─── close button closes panel ───────────────────────────────────────────────

console.log('\n[close button interaction]');

var els4  = makeElements();
var doc4  = makeDoc(els4);
var win4  = makeWin(375, doc4);
var opts4 = { document: doc4, window: win4, storage: makeStorage() };
HamburgerMenu.buildPanel(els4[HamburgerMenu.PANEL_ID], opts4);
HamburgerMenu.openPanel(opts4);
assert(HamburgerMenu.isOpen(opts4), 'panel open before close btn click');
var header4 = els4[HamburgerMenu.PANEL_ID]._children[0];
var closeBtn4 = header4._children[1];
closeBtn4.click();
assert(!HamburgerMenu.isOpen(opts4), 'panel closed after close btn click');

// ─── hamburger button opens panel ────────────────────────────────────────────

console.log('\n[hamburger button]');

var els5  = makeElements();
var doc5  = makeDoc(els5);
var win5  = makeWin(375, doc5);
var opts5 = { document: doc5, window: win5, storage: makeStorage() };
HamburgerMenu.init(opts5);
var burgerEl5 = els5[HamburgerMenu.BURGER_BTN_ID];
burgerEl5.click();
assert(HamburgerMenu.isOpen(opts5), 'hamburger button click opens panel');
burgerEl5.click();
assert(!HamburgerMenu.isOpen(opts5), 'second hamburger button click closes panel');

// ─── backdrop click closes panel ─────────────────────────────────────────────

console.log('\n[backdrop click]');

var els6  = makeElements();
var doc6  = makeDoc(els6);
var win6  = makeWin(375, doc6);
var opts6 = { document: doc6, window: win6, storage: makeStorage() };
HamburgerMenu.init(opts6);
HamburgerMenu.openPanel(opts6);
assert(HamburgerMenu.isOpen(opts6), 'panel open before backdrop click');
els6[HamburgerMenu.BACKDROP_ID].click();
assert(!HamburgerMenu.isOpen(opts6), 'backdrop click closes panel');

// ─── toggle setting state ─────────────────────────────────────────────────────

console.log('\n[toggle setting]');

var els7  = makeElements();
var doc7  = makeDoc(els7);
var win7  = makeWin(375, doc7);
var stor7 = makeStorage();
var opts7 = { document: doc7, window: win7, storage: stor7 };
HamburgerMenu.buildPanel(els7[HamburgerMenu.PANEL_ID], opts7);
var body7 = els7[HamburgerMenu.PANEL_ID]._children[1];
var firstRow7 = body7._children[0];
var toggleBtn7 = firstRow7._children[1];
assert(toggleBtn7.className.indexOf('hm-toggle') !== -1, 'toggle button has hm-toggle class');
var initialState7 = toggleBtn7.getAttribute('aria-checked');
toggleBtn7.click();
var newState7 = toggleBtn7.getAttribute('aria-checked');
assert(initialState7 !== newState7, 'toggle button flips aria-checked on click');
var firstItem = HamburgerMenu.SETTINGS_ITEMS[0];
assert(stor7.getItem(firstItem.storageKey) !== null, 'toggle persists state to storage');
var row7Label = firstRow7._children[0];
assertEqual(row7Label.textContent, firstItem.label, 'setting row has correct label');

// ─── HTML structure checks ───────────────────────────────────────────────────

console.log('\n[game.html structure]');

var htmlPath = path.join(__dirname, '..', 'public', 'game.html');
var html = fs.readFileSync(htmlPath, 'utf8');

assert(html.indexOf('id="hamburger-btn"') !== -1, 'game.html has hamburger-btn element');
assert(html.indexOf('id="settings-panel"') !== -1, 'game.html has settings-panel element');
assert(html.indexOf('id="settings-backdrop"') !== -1, 'game.html has settings-backdrop element');
assert(html.indexOf('hamburgerMenu.js') !== -1, 'game.html includes hamburgerMenu.js script');
assert(html.indexOf('HamburgerMenu.init') !== -1, 'game.html calls HamburgerMenu.init');
assert(html.indexOf('#hamburger-btn') !== -1, 'game.html has CSS for #hamburger-btn');
assert(html.indexOf('#settings-panel') !== -1, 'game.html has CSS for #settings-panel');
assert(html.indexOf('#settings-backdrop') !== -1, 'game.html has CSS for #settings-backdrop');
assert(html.indexOf('hm-open') !== -1, 'game.html CSS defines hm-open class');
assert(html.indexOf('hm-visible') !== -1, 'game.html CSS defines hm-visible class');
assert(html.indexOf('aria-label="Open settings"') !== -1, 'hamburger-btn has aria-label');

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
