'use strict';

const assert = require('assert');
const AfkStatus = require('../public/js/afkStatus.js');

// ─── Minimal DOM mocks ─────────────────────────────────────────────────────

function makeDoc() {
  var elements = {};
  var listeners = {};
  var bodyChildren = [];

  var body = {
    appendChild: function (el) { bodyChildren.push(el); return el; }
  };

  return {
    _elements: elements,
    _listeners: listeners,
    _bodyChildren: bodyChildren,
    body: body,
    createElement: function (tag) {
      return {
        _tag: tag,
        id: '',
        textContent: '',
        style: { cssText: '', display: '' },
        className: '',
        parentNode: null,
        nextSibling: null
      };
    },
    getElementById: function (id) {
      return elements[id] || null;
    },
    dispatchEvent: function (e) {
      var handlers = listeners[e.type] || [];
      handlers.forEach(function (h) { h(e); });
    },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    _addElement: function (id, el) {
      elements[id] = el;
    }
  };
}

function makeTimers() {
  var pending = [];
  var nextId = 1;

  return {
    pending: pending,
    setTimeout: function (fn, ms) {
      var id = nextId++;
      pending.push({ id: id, fn: fn, ms: ms });
      return id;
    },
    clearTimeout: function (id) {
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].id === id) { pending.splice(i, 1); return; }
      }
    },
    flush: function () {
      var copy = pending.slice();
      pending.length = 0;
      copy.forEach(function (t) { t.fn(); });
    }
  };
}

// ─── Test runner ───────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  AfkStatus._reset();
  try {
    fn();
    console.log('  PASS:', name);
    passed++;
  } catch (e) {
    console.log('  FAIL:', name);
    console.log('       ', e.message);
    failed++;
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────

console.log('\n=== AfkStatus Tests ===\n');

// Initial state
test('isAfk returns false by default', function () {
  assert.strictEqual(AfkStatus.isAfk(), false);
});

test('isManualAfk returns false by default', function () {
  assert.strictEqual(AfkStatus.isManualAfk(), false);
});

// setAfk
test('setAfk(true) makes isAfk() return true', function () {
  AfkStatus.setAfk(true, {});
  assert.strictEqual(AfkStatus.isAfk(), true);
});

test('setAfk(false) makes isAfk() return false after setting true', function () {
  AfkStatus.setAfk(true, {});
  AfkStatus.setAfk(false, {});
  assert.strictEqual(AfkStatus.isAfk(), false);
});

test('setAfk(true) sets isManualAfk to true', function () {
  AfkStatus.setAfk(true, {});
  assert.strictEqual(AfkStatus.isManualAfk(), true);
});

test('setAfk(false) sets isManualAfk to false', function () {
  AfkStatus.setAfk(true, {});
  AfkStatus.setAfk(false, {});
  assert.strictEqual(AfkStatus.isManualAfk(), false);
});

// toggle
test('toggle sets AFK from false to true', function () {
  AfkStatus.toggle({});
  assert.strictEqual(AfkStatus.isAfk(), true);
});

test('toggle sets manualAfk to true when toggling on', function () {
  AfkStatus.toggle({});
  assert.strictEqual(AfkStatus.isManualAfk(), true);
});

test('toggle clears AFK from true to false', function () {
  AfkStatus.toggle({});
  AfkStatus._reset();
  AfkStatus._reset(); // reset again - toggle called fresh
  AfkStatus.toggle({});
  AfkStatus.toggle({});
  assert.strictEqual(AfkStatus.isAfk(), false);
});

test('double toggle restores not-afk state', function () {
  AfkStatus.toggle({});
  AfkStatus.toggle({});
  assert.strictEqual(AfkStatus.isAfk(), false);
  assert.strictEqual(AfkStatus.isManualAfk(), false);
});

// _reset
test('_reset restores false AFK state', function () {
  AfkStatus.setAfk(true, {});
  AfkStatus._reset();
  assert.strictEqual(AfkStatus.isAfk(), false);
});

test('_reset restores false manualAfk state', function () {
  AfkStatus.toggle({});
  AfkStatus._reset();
  assert.strictEqual(AfkStatus.isManualAfk(), false);
});

// afkChanged event dispatch
test('setAfk(true) dispatches afkChanged event with afk=true', function () {
  var doc = makeDoc();
  var events = [];
  doc.addEventListener('afkChanged', function (e) { events.push(e.detail); });
  AfkStatus.setAfk(true, { document: doc });
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].afk, true);
});

test('setAfk(false) dispatches afkChanged event with afk=false', function () {
  var doc = makeDoc();
  var events = [];
  AfkStatus.setAfk(true, { document: doc });
  doc.addEventListener('afkChanged', function (e) { events.push(e.detail); });
  AfkStatus.setAfk(false, { document: doc });
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].afk, false);
});

test('setAfk with same state does not dispatch event again', function () {
  var doc = makeDoc();
  AfkStatus.setAfk(true, { document: doc });
  var events = [];
  doc.addEventListener('afkChanged', function (e) { events.push(e.detail); });
  AfkStatus.setAfk(true, { document: doc }); // same state
  assert.strictEqual(events.length, 0);
});

// Activity clears AFK
test('_onActivity clears non-manual AFK', function () {
  var doc = makeDoc();
  var timers = makeTimers();
  var opts = { document: doc, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, timeoutMs: 100 };
  // Use inactivity timer to set AFK
  AfkStatus.init(opts);
  timers.flush(); // trigger timeout → AFK
  assert.strictEqual(AfkStatus.isAfk(), true);
  AfkStatus._onActivity(opts);
  assert.strictEqual(AfkStatus.isAfk(), false);
});

test('_onActivity does not clear manual AFK', function () {
  var doc = makeDoc();
  var timers = makeTimers();
  var opts = { document: doc, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, timeoutMs: 100 };
  AfkStatus.toggle(opts); // manual AFK
  assert.strictEqual(AfkStatus.isAfk(), true);
  AfkStatus._onActivity(opts);
  assert.strictEqual(AfkStatus.isAfk(), true); // still AFK
});

// Inactivity timer
test('inactivity timer triggers AFK after timeout', function () {
  var doc = makeDoc();
  var timers = makeTimers();
  var opts = { document: doc, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, timeoutMs: 100 };
  AfkStatus.init(opts);
  assert.strictEqual(AfkStatus.isAfk(), false);
  timers.flush();
  assert.strictEqual(AfkStatus.isAfk(), true);
});

test('AFK_TIMEOUT_MS is 5 minutes', function () {
  assert.strictEqual(AfkStatus.AFK_TIMEOUT_MS, 5 * 60 * 1000);
});

// initIndicator
test('initIndicator creates element with correct id', function () {
  var doc = makeDoc();
  var el = AfkStatus.initIndicator({ document: doc });
  assert.ok(el);
  assert.strictEqual(el.id, AfkStatus.AFK_INDICATOR_ID);
});

test('initIndicator is idempotent (returns existing element on second call)', function () {
  var doc = makeDoc();
  var el1 = AfkStatus.initIndicator({ document: doc });
  doc._addElement(AfkStatus.AFK_INDICATOR_ID, el1);
  var el2 = AfkStatus.initIndicator({ document: doc });
  assert.strictEqual(el1, el2);
});

test('initIndicator returns null when no document', function () {
  var el = AfkStatus.initIndicator({ document: null });
  assert.strictEqual(el, null);
});

// AFK_INDICATOR_ID constant
test('AFK_INDICATOR_ID is a non-empty string', function () {
  assert.strictEqual(typeof AfkStatus.AFK_INDICATOR_ID, 'string');
  assert.ok(AfkStatus.AFK_INDICATOR_ID.length > 0);
});

// /afk command via gameCommandBeforeDispatch
test('/afk command toggles AFK on via gameCommandBeforeDispatch', function () {
  var doc = makeDoc();
  var timers = makeTimers();
  var opts = { document: doc, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, timeoutMs: 999999 };
  AfkStatus.init(opts);

  var e = { type: 'gameCommandBeforeDispatch', detail: { command: '/afk' }, _prevented: false };
  e.preventDefault = function () { e._prevented = true; };
  doc.dispatchEvent(e);

  assert.strictEqual(AfkStatus.isAfk(), true);
  assert.strictEqual(e.detail.handled, true);
});

test('/afk command is case-insensitive', function () {
  var doc = makeDoc();
  var timers = makeTimers();
  var opts = { document: doc, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, timeoutMs: 999999 };
  AfkStatus.init(opts);

  var e = { type: 'gameCommandBeforeDispatch', detail: { command: '/AFK' }, _prevented: false };
  e.preventDefault = function () { e._prevented = true; };
  doc.dispatchEvent(e);

  assert.strictEqual(AfkStatus.isAfk(), true);
});

// Summary
console.log('\n--- Results ---');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) process.exit(1);
