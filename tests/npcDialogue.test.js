'use strict';

const NpcDialogue = require('../public/js/npcDialogue');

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
    _npc: null,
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

function makeDoc(modalEl) {
  var listeners = {};
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    documentElement: { clientWidth: 1024, clientHeight: 768 },
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === NpcDialogue.MODAL_ID && modalEl) return modalEl;
      return null;
    },
    createElement: function () {
      var el = makeEl();
      createdEls.push(el);
      return el;
    },
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners,
    _appendedEls: appendedEls,
    _createdEls: createdEls
  };
  return doc;
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof NpcDialogue.init === 'function', 'init is a function');
assert(typeof NpcDialogue.open === 'function', 'open is a function');
assert(typeof NpcDialogue.close === 'function', 'close is a function');
assert(typeof NpcDialogue.handleClick === 'function', 'handleClick is a function');
assert(typeof NpcDialogue.buildHtml === 'function', 'buildHtml is a function');
assert(typeof NpcDialogue.escapeHtml === 'function', 'escapeHtml is a function');
assert(typeof NpcDialogue.MODAL_ID === 'string', 'MODAL_ID is a string');

// --- escapeHtml ---

console.log('\n[escapeHtml]');
assertEqual(NpcDialogue.escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(NpcDialogue.escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(NpcDialogue.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(NpcDialogue.escapeHtml('&amp;'), '&amp;amp;', 'escapes ampersand');
assertEqual(NpcDialogue.escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');

// --- buildHtml ---

console.log('\n[buildHtml]');

var npcWithChoices = {
  name: 'Old Merchant',
  dialogue: 'Welcome, traveler! What do you seek?',
  choices: [
    { text: 'Buy items', command: 'buy' },
    { text: 'Ask about quests', command: 'quest_info' }
  ]
};

var html = NpcDialogue.buildHtml(npcWithChoices);
assert(html.indexOf('Old Merchant') !== -1, 'buildHtml includes NPC name');
assert(html.indexOf('Welcome, traveler!') !== -1, 'buildHtml includes dialogue text');
assert(html.indexOf('Buy items') !== -1, 'buildHtml includes first choice text');
assert(html.indexOf('Ask about quests') !== -1, 'buildHtml includes second choice text');
assert(html.indexOf('data-choice-idx="0"') !== -1, 'buildHtml includes first choice index');
assert(html.indexOf('data-choice-idx="1"') !== -1, 'buildHtml includes second choice index');
assert(html.indexOf('data-action="close"') !== -1, 'buildHtml includes close button');
assert(html.indexOf('npc-dlg-header') !== -1, 'buildHtml includes npc-dlg-header class');
assert(html.indexOf('npc-dlg-text') !== -1, 'buildHtml includes npc-dlg-text class');
assert(html.indexOf('npc-dlg-panel') !== -1, 'buildHtml includes npc-dlg-panel class');

// NPC with no choices gets default "Talk to" button
var npcNoChoices = { name: 'Guard', dialogue: 'Halt, stranger.' };
var htmlNoChoices = NpcDialogue.buildHtml(npcNoChoices);
assert(htmlNoChoices.indexOf('data-choice-idx="-1"') !== -1, 'buildHtml adds default talk button when no choices');
assert(htmlNoChoices.indexOf('Talk to Guard') !== -1, 'buildHtml default button uses NPC name');

// null NPC falls back gracefully
var htmlNull = NpcDialogue.buildHtml(null);
assert(htmlNull.indexOf('NPC') !== -1, 'buildHtml uses fallback name for null npc');
assert(htmlNull.indexOf('data-action="close"') !== -1, 'buildHtml close button present for null npc');

// XSS prevention
var xssNpc = { name: '<script>alert(1)</script>', dialogue: '<img onerror="hack()">' };
var htmlXss = NpcDialogue.buildHtml(xssNpc);
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes NPC name to prevent XSS');
assert(htmlXss.indexOf('<img') === -1, 'buildHtml escapes dialogue text to prevent XSS');

// --- init ---

console.log('\n[init]');

// init with null document does not throw
var initNull = NpcDialogue.init({ document: null });
assertEqual(initNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoModal = makeDoc(null);
docNoModal.getElementById = function () { return null; };
var initEl = NpcDialogue.init({ document: docNoModal });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoModal._appendedEls.length, 1, 'init appends element to body');
assertEqual(docNoModal._createdEls.length, 1, 'init creates one element');
assert(docNoModal._appendedEls[0] === initEl, 'init appends the created element');

// init returns existing element if already present
var existingModal = makeEl(NpcDialogue.MODAL_ID);
var docWithModal = makeDoc(existingModal);
var returnedEl = NpcDialogue.init({ document: docWithModal });
assert(returnedEl === existingModal, 'init returns existing element if already present');
assertEqual(docWithModal._appendedEls.length, 0, 'init does not append when element already exists');

// --- open ---

console.log('\n[open]');

var openModal = makeEl(NpcDialogue.MODAL_ID);
var testNpc = { name: 'Innkeeper', dialogue: 'Need a room?' };
var commandFired = null;

NpcDialogue.open(testNpc, {
  modalEl: openModal,
  onCommand: function (cmd) { commandFired = cmd; }
});

assertEqual(openModal.style.display, 'flex', 'open sets display to flex');
assert(openModal._npc === testNpc, 'open stores npc reference');
assert(typeof openModal._onCommand === 'function', 'open stores onCommand callback');
assert(openModal.innerHTML.indexOf('Innkeeper') !== -1, 'open renders NPC name in innerHTML');
assert(openModal.innerHTML.indexOf('Need a room?') !== -1, 'open renders dialogue in innerHTML');

// open with null modalEl does not throw
NpcDialogue.open(testNpc, { modalEl: null });
assert(true, 'open with null modalEl does not throw');

// --- close ---

console.log('\n[close]');

var closeModal = makeEl(NpcDialogue.MODAL_ID);
closeModal.style.display = 'flex';
closeModal._npc = { name: 'Wizard' };
closeModal._onCommand = function () {};

NpcDialogue.close({ modalEl: closeModal });
assertEqual(closeModal.style.display, 'none', 'close sets display to none');
assertEqual(closeModal._npc, null, 'close clears _npc');
assertEqual(closeModal._onCommand, null, 'close clears _onCommand');

// close with null modalEl does not throw
NpcDialogue.close({ modalEl: null });
assert(true, 'close with null modalEl does not throw');

// --- handleClick ---

console.log('\n[handleClick]');

// Click on overlay background (target === modalEl) closes modal
var bgModal = makeEl(NpcDialogue.MODAL_ID);
bgModal.style.display = 'flex';
bgModal._npc = { name: 'Druid' };
bgModal._onCommand = null;

NpcDialogue.handleClick({ target: bgModal }, { modalEl: bgModal });
assertEqual(bgModal.style.display, 'none', 'handleClick closes modal when clicking overlay background');

// Click on close button (data-action="close") closes modal
var closeModal2 = makeEl(NpcDialogue.MODAL_ID);
closeModal2.style.display = 'flex';
closeModal2._npc = { name: 'Bard' };
closeModal2._onCommand = null;

var closeBtn = makeEl();
closeBtn._attrs['data-action'] = 'close';

NpcDialogue.handleClick({ target: closeBtn }, { modalEl: closeModal2 });
assertEqual(closeModal2.style.display, 'none', 'handleClick closes modal when clicking close button');

// Click on choice fires onCommand and closes modal
var choiceModal = makeEl(NpcDialogue.MODAL_ID);
choiceModal.style.display = 'flex';
choiceModal._npc = {
  name: 'Blacksmith',
  dialogue: 'Looking for weapons?',
  choices: [
    { text: 'Show me your wares', command: 'list_wares' }
  ]
};
var choiceCommandFired = null;
choiceModal._onCommand = function (cmd) { choiceCommandFired = cmd; };

var choiceBtn = makeEl();
choiceBtn._attrs['data-choice-idx'] = '0';

NpcDialogue.handleClick({ target: choiceBtn }, { modalEl: choiceModal });
assertEqual(choiceCommandFired, 'list_wares', 'handleClick fires onCommand with choice command');
assertEqual(choiceModal.style.display, 'none', 'handleClick closes modal after choice');

// Click on default talk button (choice-idx=-1) fires "talk NpcName"
var talkModal = makeEl(NpcDialogue.MODAL_ID);
talkModal.style.display = 'flex';
talkModal._npc = { name: 'Farmer', dialogue: 'Good harvest this year.' };
var talkCommandFired = null;
talkModal._onCommand = function (cmd) { talkCommandFired = cmd; };

var talkBtn = makeEl();
talkBtn._attrs['data-choice-idx'] = '-1';

NpcDialogue.handleClick({ target: talkBtn }, { modalEl: talkModal });
assertEqual(talkCommandFired, 'talk Farmer', 'handleClick fires "talk NpcName" for default button');
assertEqual(talkModal.style.display, 'none', 'handleClick closes modal after default talk');

// Click on choice with no command falls back to "talk NpcName"
var fallbackModal = makeEl(NpcDialogue.MODAL_ID);
fallbackModal.style.display = 'flex';
fallbackModal._npc = {
  name: 'Elder',
  dialogue: 'What do you need?',
  choices: [{ text: 'Ask something', command: '' }]
};
var fallbackCmd = null;
fallbackModal._onCommand = function (cmd) { fallbackCmd = cmd; };

var fallbackBtn = makeEl();
fallbackBtn._attrs['data-choice-idx'] = '0';

NpcDialogue.handleClick({ target: fallbackBtn }, { modalEl: fallbackModal });
assertEqual(fallbackCmd, 'talk Elder', 'handleClick falls back to "talk NpcName" when choice has no command');

// handleClick with null modalEl does not throw
NpcDialogue.handleClick({ target: makeEl() }, { modalEl: null });
assert(true, 'handleClick with null modalEl does not throw');

// handleClick with null target does not throw
var safeModal = makeEl(NpcDialogue.MODAL_ID);
safeModal._npc = { name: 'Test' };
NpcDialogue.handleClick({ target: null }, { modalEl: safeModal });
assert(true, 'handleClick with null target does not throw');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
