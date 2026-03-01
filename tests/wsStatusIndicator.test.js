'use strict';

const WsStatusIndicator = require('../public/js/wsStatusIndicator');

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

// --- Mock DOM factory ---

function makeMockElement(id) {
  return {
    id: id || '',
    style: {},
    textContent: '',
    children: [],
    _appendedChildren: [],
    appendChild: function (child) { this._appendedChildren.push(child); },
    getElementById: null // not a document
  };
}

function makeMockDocument() {
  var elements = {};
  var doc = {
    _createdElements: [],
    createElement: function (tag) {
      var el = makeMockElement('');
      el._tag = tag;
      doc._createdElements.push(el);
      return el;
    },
    getElementById: function (id) {
      return elements[id] || null;
    },
    body: makeMockElement('body'),
    _registerElement: function (id, el) {
      elements[id] = el;
    }
  };
  return doc;
}

// Reset module state between tests
function reset() {
  WsStatusIndicator._reset();
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof WsStatusIndicator.init === 'function', 'init is a function');
assert(typeof WsStatusIndicator.update === 'function', 'update is a function');
assert(typeof WsStatusIndicator.getStatus === 'function', 'getStatus is a function');
assert(typeof WsStatusIndicator._reset === 'function', '_reset is a function');
assert(typeof WsStatusIndicator.STATUS_CONFIG === 'object', 'STATUS_CONFIG is an object');
assert(typeof WsStatusIndicator.INDICATOR_ID === 'string', 'INDICATOR_ID is a string');
assert(typeof WsStatusIndicator.DOT_ID === 'string', 'DOT_ID is a string');
assert(typeof WsStatusIndicator.LABEL_ID === 'string', 'LABEL_ID is a string');

// --- STATUS_CONFIG ---

console.log('\n[STATUS_CONFIG]');
assert('open' in WsStatusIndicator.STATUS_CONFIG, 'STATUS_CONFIG has open state');
assert('connecting' in WsStatusIndicator.STATUS_CONFIG, 'STATUS_CONFIG has connecting state');
assert('closing' in WsStatusIndicator.STATUS_CONFIG, 'STATUS_CONFIG has closing state');
assert('closed' in WsStatusIndicator.STATUS_CONFIG, 'STATUS_CONFIG has closed state');
assert('disconnected' in WsStatusIndicator.STATUS_CONFIG, 'STATUS_CONFIG has disconnected state');

var openCfg = WsStatusIndicator.STATUS_CONFIG.open;
assert(typeof openCfg.label === 'string' && openCfg.label.length > 0, 'open config has a label');
assert(typeof openCfg.dotColor === 'string', 'open config has a dotColor');
assert(typeof openCfg.labelColor === 'string', 'open config has a labelColor');

var offlineCfg = WsStatusIndicator.STATUS_CONFIG.disconnected;
assert(typeof offlineCfg.label === 'string' && offlineCfg.label.length > 0, 'disconnected config has a label');

// --- getStatus (initial state) ---

console.log('\n[getStatus]');
reset();
assertEqual(WsStatusIndicator.getStatus(), 'disconnected', 'getStatus returns disconnected after reset');

// --- update ---

console.log('\n[update]');

reset();
var dotEl = makeMockElement('ws-status-dot');
var labelEl = makeMockElement('ws-status-label');

WsStatusIndicator.update('open', { dotEl: dotEl, labelEl: labelEl });
assertEqual(WsStatusIndicator.getStatus(), 'open', 'update sets status to open');
assertEqual(dotEl.style.backgroundColor, WsStatusIndicator.STATUS_CONFIG.open.dotColor, 'update sets dot color for open');
assertEqual(labelEl.textContent, WsStatusIndicator.STATUS_CONFIG.open.label, 'update sets label text for open');
assertEqual(labelEl.style.color, WsStatusIndicator.STATUS_CONFIG.open.labelColor, 'update sets label color for open');

reset();
var dotEl2 = makeMockElement('ws-status-dot');
var labelEl2 = makeMockElement('ws-status-label');
WsStatusIndicator.update('connecting', { dotEl: dotEl2, labelEl: labelEl2 });
assertEqual(WsStatusIndicator.getStatus(), 'connecting', 'update sets status to connecting');
assertEqual(dotEl2.style.backgroundColor, WsStatusIndicator.STATUS_CONFIG.connecting.dotColor, 'update sets dot color for connecting');
assertEqual(labelEl2.textContent, WsStatusIndicator.STATUS_CONFIG.connecting.label, 'update sets label text for connecting');

reset();
var dotEl3 = makeMockElement('ws-status-dot');
var labelEl3 = makeMockElement('ws-status-label');
WsStatusIndicator.update('disconnected', { dotEl: dotEl3, labelEl: labelEl3 });
assertEqual(WsStatusIndicator.getStatus(), 'disconnected', 'update sets status to disconnected');
assertEqual(dotEl3.style.backgroundColor, WsStatusIndicator.STATUS_CONFIG.disconnected.dotColor, 'update sets dot color for disconnected');
assertEqual(labelEl3.textContent, WsStatusIndicator.STATUS_CONFIG.disconnected.label, 'update sets label text for disconnected');

reset();
var dotEl4 = makeMockElement('ws-status-dot');
var labelEl4 = makeMockElement('ws-status-label');
WsStatusIndicator.update('closed', { dotEl: dotEl4, labelEl: labelEl4 });
assertEqual(WsStatusIndicator.getStatus(), 'closed', 'update sets status to closed');
assertEqual(dotEl4.style.backgroundColor, WsStatusIndicator.STATUS_CONFIG.closed.dotColor, 'update sets dot color for closed');

reset();
var dotEl5 = makeMockElement('ws-status-dot');
var labelEl5 = makeMockElement('ws-status-label');
WsStatusIndicator.update('closing', { dotEl: dotEl5, labelEl: labelEl5 });
assertEqual(WsStatusIndicator.getStatus(), 'closing', 'update sets status to closing');

reset();
// update with unknown state falls back to disconnected config
var dotEl6 = makeMockElement('ws-status-dot');
var labelEl6 = makeMockElement('ws-status-label');
WsStatusIndicator.update('unknown_state', { dotEl: dotEl6, labelEl: labelEl6 });
assertEqual(dotEl6.style.backgroundColor, WsStatusIndicator.STATUS_CONFIG.disconnected.dotColor, 'update falls back to disconnected config for unknown state');

reset();
// update with no elements does not throw
WsStatusIndicator.update('open', { dotEl: null, labelEl: null });
assertEqual(WsStatusIndicator.getStatus(), 'open', 'update with null elements still sets status');

// --- init ---

console.log('\n[init]');

reset();
// init returns null when no document
var result = WsStatusIndicator.init({ document: null });
assertEqual(result, null, 'init returns null when no document available');

reset();
// init creates and returns a wrapper element
var doc = makeMockDocument();
var wrapper = WsStatusIndicator.init({ document: doc });
assert(wrapper !== null, 'init returns a non-null element');
assert(doc._createdElements.length >= 3, 'init creates at least 3 DOM elements (wrapper, dot, label)');

reset();
// init appends to body when no container
var doc2 = makeMockDocument();
WsStatusIndicator.init({ document: doc2 });
assert(doc2.body._appendedChildren.length === 1, 'init appends indicator to body when no container given');

reset();
// init appends to containerEl when provided
var doc3 = makeMockDocument();
var container = makeMockElement('game-header');
WsStatusIndicator.init({ document: doc3, containerEl: container });
assert(container._appendedChildren.length === 1, 'init appends indicator to provided containerEl');

reset();
// init uses containerId to find container
var doc4 = makeMockDocument();
var headerEl = makeMockElement('game-header');
doc4._registerElement('game-header', headerEl);
WsStatusIndicator.init({ document: doc4, containerId: 'game-header' });
assert(headerEl._appendedChildren.length === 1, 'init finds container by containerId');

reset();
// init returns existing element if already initialized
var doc5 = makeMockDocument();
var existingEl = makeMockElement(WsStatusIndicator.INDICATOR_ID);
doc5._registerElement(WsStatusIndicator.INDICATOR_ID, existingEl);
var returned = WsStatusIndicator.init({ document: doc5 });
assert(returned === existingEl, 'init returns existing element if already in DOM');
assertEqual(doc5._createdElements.length, 0, 'init does not create new elements if indicator already exists');

// --- _reset ---

console.log('\n[_reset]');

WsStatusIndicator.update('open', { dotEl: makeMockElement(), labelEl: makeMockElement() });
assertEqual(WsStatusIndicator.getStatus(), 'open', 'status is open before reset');
WsStatusIndicator._reset();
assertEqual(WsStatusIndicator.getStatus(), 'disconnected', '_reset restores status to disconnected');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
