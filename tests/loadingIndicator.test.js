'use strict';

const assert = require('assert');
const LoadingIndicator = require('../public/js/loadingIndicator.js');

// ---- DOM helpers ----

function makeEl(tag) {
  var listeners = {};
  var el = {
    tagName: (tag || 'DIV').toUpperCase(),
    _id: '',
    style: { display: '', cssText: '' },
    textContent: '',
    disabled: false,
    children: [],
    getAttribute: function (a) { return null; },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    appendChild: function (child) { this.children.push(child); }
  };
  Object.defineProperty(el, 'id', {
    get: function () { return el._id; },
    set: function (v) { el._id = v; },
    configurable: true
  });
  return el;
}

function makeDoc() {
  var elements = {};
  var body = makeEl('body');

  var doc = {
    body: body,
    getElementById: function (id) { return elements[id] || null; },
    createElement: function (tag) {
      var el = makeEl(tag);
      Object.defineProperty(el, 'id', {
        get: function () { return el._id; },
        set: function (v) {
          el._id = v;
          if (v) elements[v] = el;
        }
      });
      return el;
    }
  };
  return doc;
}

// ---- Test runner ----

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  PASS:', name);
    passed++;
  } catch (err) {
    console.error('  FAIL:', name);
    console.error('       ', err.message);
    failed++;
  }
}

// Reset module state before each section
function resetState() {
  LoadingIndicator.reset();
}

// ---- API surface ----
console.log('API surface');
test('exports INDICATOR_ID string', () => assert.strictEqual(typeof LoadingIndicator.INDICATOR_ID, 'string'));
test('exports show function', () => assert.strictEqual(typeof LoadingIndicator.show, 'function'));
test('exports hide function', () => assert.strictEqual(typeof LoadingIndicator.hide, 'function'));
test('exports isActive function', () => assert.strictEqual(typeof LoadingIndicator.isActive, 'function'));
test('exports reset function', () => assert.strictEqual(typeof LoadingIndicator.reset, 'function'));
test('exports wrapAction function', () => assert.strictEqual(typeof LoadingIndicator.wrapAction, 'function'));
test('exports init function', () => assert.strictEqual(typeof LoadingIndicator.init, 'function'));
test('INDICATOR_ID is non-empty', () => assert.ok(LoadingIndicator.INDICATOR_ID.length > 0));

// ---- show ----
console.log('\nshow');
resetState();
test('returns false when no indicatorEl', () => {
  resetState();
  assert.strictEqual(LoadingIndicator.show('Loading', { document: null }), false);
  resetState();
});
test('returns true when indicatorEl present', () => {
  resetState();
  var el = makeEl();
  var result = LoadingIndicator.show('Working', { indicatorEl: el });
  assert.strictEqual(result, true);
  resetState();
});
test('sets display:block on indicatorEl', () => {
  resetState();
  var el = makeEl();
  el.style.display = 'none';
  LoadingIndicator.show('Loading', { indicatorEl: el });
  assert.strictEqual(el.style.display, 'block');
  resetState();
});
test('sets textContent to provided message', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('Processing…', { indicatorEl: el });
  assert.strictEqual(el.textContent, 'Processing\u2026');
  resetState();
});
test('uses default message when none provided', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show(null, { indicatorEl: el });
  assert.ok(el.textContent.length > 0);
  resetState();
});
test('increments active count on each call', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('A', { indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), true);
  LoadingIndicator.show('B', { indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), true);
  resetState();
});
test('isActive is false before any show', () => {
  resetState();
  assert.strictEqual(LoadingIndicator.isActive(), false);
});

// ---- hide ----
console.log('\nhide');
test('returns false when no indicatorEl', () => {
  resetState();
  assert.strictEqual(LoadingIndicator.hide({ document: null }), false);
});
test('returns true when indicatorEl present', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('x', { indicatorEl: el });
  assert.strictEqual(LoadingIndicator.hide({ indicatorEl: el }), true);
  resetState();
});
test('sets display:none after matching show', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('x', { indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(el.style.display, 'none');
  resetState();
});
test('does not hide when stacked show calls remain', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('A', { indicatorEl: el });
  LoadingIndicator.show('B', { indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(el.style.display, 'block');
  resetState();
});
test('hides after all stacked shows are hidden', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('A', { indicatorEl: el });
  LoadingIndicator.show('B', { indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(el.style.display, 'none');
  resetState();
});
test('isActive becomes false after matching hides', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('x', { indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), false);
});
test('count does not go below zero', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), false);
});

// ---- isActive ----
console.log('\nisActive');
test('returns false initially', () => {
  resetState();
  assert.strictEqual(LoadingIndicator.isActive(), false);
});
test('returns true after show', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('x', { indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), true);
  resetState();
});
test('returns false after show then hide', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('x', { indicatorEl: el });
  LoadingIndicator.hide({ indicatorEl: el });
  assert.strictEqual(LoadingIndicator.isActive(), false);
});

// ---- reset ----
console.log('\nreset');
test('reset clears active count', () => {
  resetState();
  var el = makeEl();
  LoadingIndicator.show('a', { indicatorEl: el });
  LoadingIndicator.show('b', { indicatorEl: el });
  LoadingIndicator.reset();
  assert.strictEqual(LoadingIndicator.isActive(), false);
});

// ---- wrapAction ----
console.log('\nwrapAction');
test('does nothing if el is null', () => {
  resetState();
  assert.doesNotThrow(() => LoadingIndicator.wrapAction(null, function(done) { done(); }, '', {}));
  resetState();
});
test('does nothing if asyncFn is null', () => {
  resetState();
  var el = makeEl();
  assert.doesNotThrow(() => LoadingIndicator.wrapAction(el, null, '', {}));
  resetState();
});
test('disables element during action', () => {
  resetState();
  var el = makeEl();
  var indicatorEl = makeEl();
  var capturedDisabled;
  LoadingIndicator.wrapAction(el, function (done) {
    capturedDisabled = el.disabled;
    done();
  }, 'Loading', { indicatorEl: indicatorEl });
  assert.strictEqual(capturedDisabled, true);
  resetState();
});
test('re-enables element after done()', () => {
  resetState();
  var el = makeEl();
  var indicatorEl = makeEl();
  LoadingIndicator.wrapAction(el, function (done) {
    done();
  }, 'Loading', { indicatorEl: indicatorEl });
  assert.strictEqual(el.disabled, false);
  resetState();
});
test('restores original textContent after done()', () => {
  resetState();
  var el = makeEl();
  el.textContent = 'Attack';
  var indicatorEl = makeEl();
  LoadingIndicator.wrapAction(el, function (done) {
    done();
  }, 'Attacking\u2026', { indicatorEl: indicatorEl });
  assert.strictEqual(el.textContent, 'Attack');
  resetState();
});
test('shows indicator during action', () => {
  resetState();
  var el = makeEl();
  var indicatorEl = makeEl();
  var visibleDuring;
  LoadingIndicator.wrapAction(el, function (done) {
    visibleDuring = indicatorEl.style.display;
    done();
  }, 'Working', { indicatorEl: indicatorEl });
  assert.strictEqual(visibleDuring, 'block');
  resetState();
});
test('hides indicator after done()', () => {
  resetState();
  var el = makeEl();
  var indicatorEl = makeEl();
  LoadingIndicator.wrapAction(el, function (done) {
    done();
  }, 'Working', { indicatorEl: indicatorEl });
  assert.strictEqual(indicatorEl.style.display, 'none');
  resetState();
});
test('prevents double invocation of done()', () => {
  resetState();
  var el = makeEl();
  var indicatorEl = makeEl();
  var doneRef;
  LoadingIndicator.wrapAction(el, function (done) {
    doneRef = done;
  }, 'x', { indicatorEl: indicatorEl });
  doneRef();
  assert.doesNotThrow(() => doneRef());
  resetState();
});
test('does not start if element is already disabled', () => {
  resetState();
  var el = makeEl();
  el.disabled = true;
  var called = false;
  LoadingIndicator.wrapAction(el, function (done) {
    called = true;
    done();
  }, '', {});
  assert.strictEqual(called, false);
  resetState();
});

// ---- init ----
console.log('\ninit');
test('returns null if no document', () => {
  assert.strictEqual(LoadingIndicator.init({ document: null }), null);
});
test('creates and returns indicator element', () => {
  var doc = makeDoc();
  var el = LoadingIndicator.init({ document: doc });
  assert.ok(el != null);
  assert.strictEqual(el.id, LoadingIndicator.INDICATOR_ID);
});
test('indicator has position:fixed in style', () => {
  var doc = makeDoc();
  var el = LoadingIndicator.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('position:fixed') >= 0);
});
test('indicator has display:none initially', () => {
  var doc = makeDoc();
  var el = LoadingIndicator.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('display:none') >= 0);
});
test('indicator has pointer-events:none', () => {
  var doc = makeDoc();
  var el = LoadingIndicator.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('pointer-events:none') >= 0);
});
test('appends indicator to document body', () => {
  var doc = makeDoc();
  LoadingIndicator.init({ document: doc });
  assert.ok(doc.body.children.length > 0);
});
test('returns existing element on double init', () => {
  var doc = makeDoc();
  var el1 = LoadingIndicator.init({ document: doc });
  var el2 = LoadingIndicator.init({ document: doc });
  assert.strictEqual(el1, el2);
});
test('getElementById returns indicator after init', () => {
  var doc = makeDoc();
  LoadingIndicator.init({ document: doc });
  var found = doc.getElementById(LoadingIndicator.INDICATOR_ID);
  assert.ok(found != null);
});

// ---- Summary ----
console.log('\n--- Results ---');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) process.exit(1);
