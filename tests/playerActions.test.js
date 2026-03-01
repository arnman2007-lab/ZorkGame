'use strict';

const PlayerActions = require('../public/js/playerActions');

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
    _player: null,
    _onCommand: null,
    _attrs: {},
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    removeEventListener: function (event, fn) {
      if (listeners[event]) {
        listeners[event] = listeners[event].filter(function (f) { return f !== fn; });
      }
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
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === PlayerActions.PANEL_ID && panelEl) return panelEl;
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
assert(typeof PlayerActions.init === 'function', 'init is a function');
assert(typeof PlayerActions.open === 'function', 'open is a function');
assert(typeof PlayerActions.close === 'function', 'close is a function');
assert(typeof PlayerActions.handleClick === 'function', 'handleClick is a function');
assert(typeof PlayerActions.buildHtml === 'function', 'buildHtml is a function');
assert(typeof PlayerActions.escapeHtml === 'function', 'escapeHtml is a function');
assert(typeof PlayerActions.PANEL_ID === 'string', 'PANEL_ID is a string');

// --- escapeHtml ---

console.log('\n[escapeHtml]');
assertEqual(PlayerActions.escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(PlayerActions.escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(PlayerActions.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(PlayerActions.escapeHtml('&amp;'), '&amp;amp;', 'escapes ampersand');
assertEqual(PlayerActions.escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');

// --- buildHtml ---

console.log('\n[buildHtml]');

var player = { name: 'Arethas' };
var html = PlayerActions.buildHtml(player);

assert(html.indexOf('Arethas') !== -1, 'buildHtml includes player name in header');
assert(html.indexOf('player-actions-header') !== -1, 'buildHtml includes player-actions-header class');
assert(html.indexOf('player-actions-inner') !== -1, 'buildHtml includes player-actions-inner class');
assert(html.indexOf('data-player-action="profile"') !== -1, 'buildHtml includes profile button');
assert(html.indexOf('data-player-action="trade"') !== -1, 'buildHtml includes trade button');
assert(html.indexOf('data-player-action="whisper"') !== -1, 'buildHtml includes whisper button');
assert(html.indexOf('data-action="close"') !== -1, 'buildHtml includes close button');
assert(html.indexOf('View Profile') !== -1, 'buildHtml includes View Profile label');
assert(html.indexOf('Trade') !== -1, 'buildHtml includes Trade label');
assert(html.indexOf('Whisper') !== -1, 'buildHtml includes Whisper label');

// null player falls back gracefully
var htmlNull = PlayerActions.buildHtml(null);
assert(htmlNull.indexOf('Player') !== -1, 'buildHtml uses fallback name for null player');
assert(htmlNull.indexOf('data-action="close"') !== -1, 'buildHtml close button present for null player');

// XSS prevention
var xssPlayer = { name: '<script>alert(1)</script>' };
var htmlXss = PlayerActions.buildHtml(xssPlayer);
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes player name to prevent XSS');

// --- init ---

console.log('\n[init]');

// init with null document does not throw
var initNull = PlayerActions.init({ document: null });
assertEqual(initNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoPanel = makeDoc(null);
docNoPanel.getElementById = function () { return null; };
var initEl = PlayerActions.init({ document: docNoPanel });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoPanel._appendedEls.length, 1, 'init appends element to body');
assertEqual(docNoPanel._createdEls.length, 1, 'init creates one element');
assert(docNoPanel._appendedEls[0] === initEl, 'init appends the created element');

// init returns existing element if already present
var existingPanel = makeEl(PlayerActions.PANEL_ID);
var docWithPanel = makeDoc(existingPanel);
var returnedEl = PlayerActions.init({ document: docWithPanel });
assert(returnedEl === existingPanel, 'init returns existing element if already present');
assertEqual(docWithPanel._appendedEls.length, 0, 'init does not append when element already exists');

// --- open ---

console.log('\n[open]');

var openPanel = makeEl(PlayerActions.PANEL_ID);
var testPlayer = { name: 'Thorin' };
var commandFired = null;

PlayerActions.open(testPlayer, 100, 200, {
  panelEl: openPanel,
  onCommand: function (cmd) { commandFired = cmd; }
});

assertEqual(openPanel.style.display, 'block', 'open sets display to block');
assertEqual(openPanel.style.left, '100px', 'open sets left position');
assertEqual(openPanel.style.top, '200px', 'open sets top position');
assert(openPanel._player === testPlayer, 'open stores player reference');
assert(typeof openPanel._onCommand === 'function', 'open stores onCommand callback');
assert(openPanel.innerHTML.indexOf('Thorin') !== -1, 'open renders player name in innerHTML');

// open with null panelEl does not throw
PlayerActions.open(testPlayer, 0, 0, { panelEl: null });
assert(true, 'open with null panelEl does not throw');

// --- close ---

console.log('\n[close]');

var closePanel = makeEl(PlayerActions.PANEL_ID);
closePanel.style.display = 'block';
closePanel._player = { name: 'Gimli' };
closePanel._onCommand = function () {};

PlayerActions.close({ panelEl: closePanel });
assertEqual(closePanel.style.display, 'none', 'close sets display to none');
assertEqual(closePanel._player, null, 'close clears _player');
assertEqual(closePanel._onCommand, null, 'close clears _onCommand');

// close with null panelEl does not throw
PlayerActions.close({ panelEl: null });
assert(true, 'close with null panelEl does not throw');

// --- handleClick ---

console.log('\n[handleClick]');

// Click close button
var closePanel2 = makeEl(PlayerActions.PANEL_ID);
closePanel2.style.display = 'block';
closePanel2._player = { name: 'Legolas' };
closePanel2._onCommand = null;

var closeBtn = makeEl();
closeBtn._attrs['data-action'] = 'close';
PlayerActions.handleClick({ target: closeBtn }, { panelEl: closePanel2 });
assertEqual(closePanel2.style.display, 'none', 'handleClick closes panel when clicking close button');

// Click profile fires "profile PlayerName"
var profilePanel = makeEl(PlayerActions.PANEL_ID);
profilePanel.style.display = 'block';
profilePanel._player = { name: 'Aragorn' };
var profileCmd = null;
profilePanel._onCommand = function (cmd) { profileCmd = cmd; };

var profileBtn = makeEl();
profileBtn._attrs['data-player-action'] = 'profile';
PlayerActions.handleClick({ target: profileBtn }, { panelEl: profilePanel });
assertEqual(profileCmd, 'profile Aragorn', 'handleClick fires "profile PlayerName" for profile button');
assertEqual(profilePanel.style.display, 'none', 'handleClick closes panel after profile action');

// Click trade fires "trade PlayerName"
var tradePanel = makeEl(PlayerActions.PANEL_ID);
tradePanel.style.display = 'block';
tradePanel._player = { name: 'Boromir' };
var tradeCmd = null;
tradePanel._onCommand = function (cmd) { tradeCmd = cmd; };

var tradeBtn = makeEl();
tradeBtn._attrs['data-player-action'] = 'trade';
PlayerActions.handleClick({ target: tradeBtn }, { panelEl: tradePanel });
assertEqual(tradeCmd, 'trade Boromir', 'handleClick fires "trade PlayerName" for trade button');
assertEqual(tradePanel.style.display, 'none', 'handleClick closes panel after trade action');

// Click whisper fires "whisper PlayerName"
var whisperPanel = makeEl(PlayerActions.PANEL_ID);
whisperPanel.style.display = 'block';
whisperPanel._player = { name: 'Gandalf' };
var whisperCmd = null;
whisperPanel._onCommand = function (cmd) { whisperCmd = cmd; };

var whisperBtn = makeEl();
whisperBtn._attrs['data-player-action'] = 'whisper';
PlayerActions.handleClick({ target: whisperBtn }, { panelEl: whisperPanel });
assertEqual(whisperCmd, 'whisper Gandalf', 'handleClick fires "whisper PlayerName" for whisper button');
assertEqual(whisperPanel.style.display, 'none', 'handleClick closes panel after whisper action');

// handleClick with null panelEl does not throw
PlayerActions.handleClick({ target: makeEl() }, { panelEl: null });
assert(true, 'handleClick with null panelEl does not throw');

// handleClick with null target does not throw
var safePanel = makeEl(PlayerActions.PANEL_ID);
safePanel._player = { name: 'Test' };
PlayerActions.handleClick({ target: null }, { panelEl: safePanel });
assert(true, 'handleClick with null target does not throw');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
