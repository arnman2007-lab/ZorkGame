'use strict';

const MobileChatInput = require('../public/js/mobileChatInput');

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

function makeElement(id, tagName) {
  var listeners = {};
  var children = [];
  var el = {
    id: id || '',
    tagName: tagName || 'DIV',
    type: '',
    textContent: '',
    style: { display: '' },
    parentNode: null,
    scrollTop: 0,
    scrollHeight: 300,
    children: children,
    getAttribute: function (attr) { return el._attrs && el._attrs[attr]; },
    setAttribute: function (attr, val) { el._attrs = el._attrs || {}; el._attrs[attr] = val; },
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    appendChild: function (child) {
      child.parentNode = el;
      children.push(child);
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners,
    _attrs: {}
  };
  return el;
}

function makeDoc(els) {
  var byId = els || {};
  var created = [];
  var inserted = [];
  var dispatched = [];

  var doc = {
    getElementById: function (id) { return byId[id] || null; },
    createElement: function (tag) {
      var el = makeElement('', tag.toUpperCase());
      created.push(el);
      return el;
    },
    dispatchEvent: function (evt) { dispatched.push(evt); },
    CustomEvent: function (type, opts) { return { type: type, detail: opts && opts.detail }; },
    _created: created,
    _inserted: inserted,
    _dispatched: dispatched,
    _byId: byId
  };

  // Track insertBefore on a mock parent
  var container = makeElement('container', 'DIV');
  container.insertBefore = function (newEl, refEl) {
    newEl.parentNode = container;
    inserted.push({ newEl: newEl, before: refEl });
    doc._byId[newEl.id] = newEl;
  };
  container.parentNode = null;

  // Set parentNode for game-input-area
  if (byId['game-input-area']) {
    byId['game-input-area'].parentNode = container;
  }

  return doc;
}

function makeWin(width, timeouts) {
  var listeners = {};
  var _timeouts = timeouts || [];
  return {
    innerWidth: width || 375,
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners,
    setTimeout: function (fn, delay) { _timeouts.push({ fn: fn, delay: delay }); },
    _timeouts: _timeouts
  };
}

// ===== Tests =====

console.log('\n--- MobileChatInput Module ---');

// 1. Module exports
console.log('\n[Exports]');
assert(typeof MobileChatInput === 'object', 'module exports an object');
assert(typeof MobileChatInput.init === 'function', 'exports init()');
assert(typeof MobileChatInput.isMobile === 'function', 'exports isMobile()');
assert(typeof MobileChatInput.createQuickCommandBar === 'function', 'exports createQuickCommandBar()');
assert(typeof MobileChatInput.scrollChatToBottom === 'function', 'exports scrollChatToBottom()');
assert(typeof MobileChatInput.showBar === 'function', 'exports showBar()');
assert(typeof MobileChatInput.hideBar === 'function', 'exports hideBar()');
assert(typeof MobileChatInput.onResize === 'function', 'exports onResize()');
assert(typeof MobileChatInput.onInputFocus === 'function', 'exports onInputFocus()');
assert(typeof MobileChatInput.BAR_ID === 'string', 'exports BAR_ID string');
assert(Array.isArray(MobileChatInput.QUICK_COMMANDS), 'exports QUICK_COMMANDS array');
assert(typeof MobileChatInput.MOBILE_BREAKPOINT === 'number', 'exports MOBILE_BREAKPOINT number');

// 2. Constants
console.log('\n[Constants]');
assertEqual(MobileChatInput.BAR_ID, 'mobile-quick-commands', 'BAR_ID is mobile-quick-commands');
assertEqual(MobileChatInput.MOBILE_BREAKPOINT, 640, 'MOBILE_BREAKPOINT is 640');
assert(MobileChatInput.QUICK_COMMANDS.includes('n'), 'QUICK_COMMANDS includes n');
assert(MobileChatInput.QUICK_COMMANDS.includes('s'), 'QUICK_COMMANDS includes s');
assert(MobileChatInput.QUICK_COMMANDS.includes('e'), 'QUICK_COMMANDS includes e');
assert(MobileChatInput.QUICK_COMMANDS.includes('w'), 'QUICK_COMMANDS includes w');
assert(MobileChatInput.QUICK_COMMANDS.includes('look'), 'QUICK_COMMANDS includes look');
assert(MobileChatInput.QUICK_COMMANDS.includes('inv'), 'QUICK_COMMANDS includes inv');

// 3. isMobile()
console.log('\n[isMobile]');
assert(MobileChatInput.isMobile({ window: makeWin(375) }), 'returns true for 375px width');
assert(MobileChatInput.isMobile({ window: makeWin(640) }), 'returns true for 640px (at boundary)');
assert(!MobileChatInput.isMobile({ window: makeWin(641) }), 'returns false for 641px width');
assert(!MobileChatInput.isMobile({ window: makeWin(1024) }), 'returns false for 1024px width');
assert(!MobileChatInput.isMobile({ window: null }), 'returns false when no window');

// 4. scrollChatToBottom()
console.log('\n[scrollChatToBottom]');
(function () {
  var chatEl = makeElement('chat-messages');
  chatEl.scrollTop = 0;
  chatEl.scrollHeight = 500;
  var doc = makeDoc({ 'chat-messages': chatEl });
  MobileChatInput.scrollChatToBottom({ document: doc });
  assertEqual(chatEl.scrollTop, chatEl.scrollHeight, 'scrollTop set to scrollHeight');
})();

(function () {
  var doc = makeDoc({});
  // Should not throw when chat-messages is absent
  MobileChatInput.scrollChatToBottom({ document: doc });
  assert(true, 'no error when chat-messages missing');
})();

// 5. createQuickCommandBar()
console.log('\n[createQuickCommandBar]');
(function () {
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  var bar = MobileChatInput.createQuickCommandBar({ document: doc });
  assert(bar !== null, 'returns bar element');
  assertEqual(bar.id, 'mobile-quick-commands', 'bar has correct id');
})();

(function () {
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  var bar = MobileChatInput.createQuickCommandBar({ document: doc });
  assert(doc._created.some(function (el) {
    return el.tagName === 'BUTTON' && el.getAttribute('data-command') === 'look';
  }), 'creates a look button');
  assert(doc._created.some(function (el) {
    return el.tagName === 'BUTTON' && el.getAttribute('data-command') === 'inv';
  }), 'creates an inv button');
})();

(function () {
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  MobileChatInput.createQuickCommandBar({ document: doc });
  var buttonCount = doc._created.filter(function (el) { return el.tagName === 'BUTTON'; }).length;
  assertEqual(buttonCount, MobileChatInput.QUICK_COMMANDS.length, 'creates one button per quick command');
})();

(function () {
  // Should not create duplicate bar
  var inputArea = makeElement('game-input-area');
  var existingBar = makeElement('mobile-quick-commands');
  var doc = makeDoc({ 'game-input-area': inputArea, 'mobile-quick-commands': existingBar });
  var bar = MobileChatInput.createQuickCommandBar({ document: doc });
  assert(bar === existingBar, 'returns existing bar without creating duplicate');
})();

(function () {
  // Should return null if game-input-area missing
  var doc = makeDoc({});
  var bar = MobileChatInput.createQuickCommandBar({ document: doc });
  assert(bar === null, 'returns null when game-input-area missing');
})();

// 6. Button click dispatches gameCommand event
console.log('\n[Button command dispatch]');
(function () {
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  MobileChatInput.createQuickCommandBar({ document: doc });
  // Find the 'look' button
  var lookBtn = doc._created.find(function (el) {
    return el.tagName === 'BUTTON' && el.getAttribute('data-command') === 'look';
  });
  assert(lookBtn !== undefined, 'found look button for click test');
  lookBtn._fire('click');
  assert(doc._dispatched.length > 0, 'dispatched an event on button click');
  assert(doc._dispatched[0].detail && doc._dispatched[0].detail.command === 'look',
    'dispatched gameCommand with command=look');
})();

(function () {
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  MobileChatInput.createQuickCommandBar({ document: doc });
  var wBtn = doc._created.find(function (el) {
    return el.tagName === 'BUTTON' && el.getAttribute('data-command') === 'w';
  });
  wBtn._fire('click');
  assertEqual(doc._dispatched[0].type, 'gameCommand', 'event type is gameCommand');
  assertEqual(doc._dispatched[0].detail.command, 'w', 'dispatched w command');
})();

// 7. showBar / hideBar
console.log('\n[showBar / hideBar]');
(function () {
  var bar = makeElement('mobile-quick-commands');
  bar.style.display = 'none';
  var doc = makeDoc({ 'mobile-quick-commands': bar });
  MobileChatInput.showBar({ document: doc });
  assertEqual(bar.style.display, 'flex', 'showBar sets display to flex');
})();

(function () {
  var bar = makeElement('mobile-quick-commands');
  bar.style.display = 'flex';
  var doc = makeDoc({ 'mobile-quick-commands': bar });
  MobileChatInput.hideBar({ document: doc });
  assertEqual(bar.style.display, 'none', 'hideBar sets display to none');
})();

(function () {
  // showBar/hideBar should not throw when bar is absent
  var doc = makeDoc({});
  MobileChatInput.showBar({ document: doc });
  MobileChatInput.hideBar({ document: doc });
  assert(true, 'no error when bar absent');
})();

// 8. onResize()
console.log('\n[onResize]');
(function () {
  var chatEl = makeElement('chat-messages');
  chatEl.scrollTop = 0;
  chatEl.scrollHeight = 400;
  var bar = makeElement('mobile-quick-commands');
  bar.style.display = 'none';
  var doc = makeDoc({ 'chat-messages': chatEl, 'mobile-quick-commands': bar });
  var win = makeWin(375); // mobile width
  MobileChatInput.onResize({ document: doc, window: win });
  assertEqual(chatEl.scrollTop, 400, 'onResize scrolls chat to bottom');
  assertEqual(bar.style.display, 'flex', 'onResize shows bar on mobile');
})();

(function () {
  var chatEl = makeElement('chat-messages');
  chatEl.scrollTop = 0;
  chatEl.scrollHeight = 400;
  var bar = makeElement('mobile-quick-commands');
  bar.style.display = 'flex';
  var doc = makeDoc({ 'chat-messages': chatEl, 'mobile-quick-commands': bar });
  var win = makeWin(1024); // desktop width
  MobileChatInput.onResize({ document: doc, window: win });
  assertEqual(bar.style.display, 'none', 'onResize hides bar on desktop');
})();

// 9. onInputFocus()
console.log('\n[onInputFocus]');
(function () {
  var timeouts = [];
  var win = makeWin(375, timeouts);
  var chatEl = makeElement('chat-messages');
  chatEl.scrollTop = 0;
  chatEl.scrollHeight = 500;
  var doc = makeDoc({ 'chat-messages': chatEl });
  MobileChatInput.onInputFocus({ document: doc, window: win });
  assert(timeouts.length > 0, 'onInputFocus schedules a timeout on mobile');
  assertEqual(timeouts[0].delay, 100, 'timeout delay is 100ms');
  // Execute the scheduled scroll
  timeouts[0].fn();
  assertEqual(chatEl.scrollTop, 500, 'scheduled callback scrolls chat to bottom');
})();

(function () {
  // No timeout on desktop
  var timeouts = [];
  var win = makeWin(1024, timeouts);
  var doc = makeDoc({});
  MobileChatInput.onInputFocus({ document: doc, window: win });
  assertEqual(timeouts.length, 0, 'no timeout scheduled on desktop');
})();

// 10. init() wires up resize and focus listeners
console.log('\n[init]');
(function () {
  var inputArea = makeElement('game-input-area');
  var inputEl = makeElement('game-input', 'INPUT');
  var chatEl = makeElement('chat-messages');
  var doc = makeDoc({ 'game-input-area': inputArea, 'game-input': inputEl, 'chat-messages': chatEl });
  var win = makeWin(375);
  MobileChatInput.init({ document: doc, window: win });
  assert(win._listeners['resize'] && win._listeners['resize'].length > 0, 'init registers resize listener');
  assert(inputEl._listeners['focus'] && inputEl._listeners['focus'].length > 0, 'init registers focus listener on game-input');
})();

(function () {
  // init creates quick command bar when game-input-area present
  var inputArea = makeElement('game-input-area');
  var doc = makeDoc({ 'game-input-area': inputArea });
  var win = makeWin(375);
  MobileChatInput.init({ document: doc, window: win });
  assert(doc._inserted.length > 0, 'init inserts quick command bar');
})();

// ===== Summary =====
console.log('\n--- Results ---');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) {
  process.exit(1);
}
