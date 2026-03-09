'use strict';

const assert = require('assert');
const AutoSaveNotification = require('../public/js/autoSaveNotification.js');

// ---- DOM helpers ----

function makeEl(tag) {
  var el = {
    tagName: (tag || 'DIV').toUpperCase(),
    _id: '',
    style: { display: '', opacity: '', cssText: '' },
    textContent: '',
    children: [],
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

// Fake setTimeout that records calls and allows manual firing
function makeFakeSetTimeout() {
  var calls = [];
  var fn = function (cb, delay) {
    var id = calls.length;
    calls.push({ cb: cb, delay: delay, cancelled: false, id: id });
    return id;
  };
  fn.calls = calls;
  fn.fire = function (id) {
    if (calls[id] && !calls[id].cancelled) calls[id].cb();
  };
  fn.fireAll = function () {
    calls.forEach(function (c) { if (!c.cancelled) c.cb(); });
  };
  return fn;
}

function makeFakeClearTimeout(fakeSetTimeout) {
  return function (id) {
    if (fakeSetTimeout.calls[id]) fakeSetTimeout.calls[id].cancelled = true;
  };
}

// ---- Test runner ----

let passed = 0;
let failed = 0;

function test(name, fn) {
  AutoSaveNotification._reset();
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

// ---- API surface ----
console.log('API surface');
test('exports NOTIFICATION_ID string', () =>
  assert.strictEqual(typeof AutoSaveNotification.NOTIFICATION_ID, 'string'));
test('exports DEFAULT_DURATION number', () =>
  assert.strictEqual(typeof AutoSaveNotification.DEFAULT_DURATION, 'number'));
test('exports init function', () =>
  assert.strictEqual(typeof AutoSaveNotification.init, 'function'));
test('exports show function', () =>
  assert.strictEqual(typeof AutoSaveNotification.show, 'function'));
test('exports hide function', () =>
  assert.strictEqual(typeof AutoSaveNotification.hide, 'function'));
test('exports isVisible function', () =>
  assert.strictEqual(typeof AutoSaveNotification.isVisible, 'function'));
test('exports _reset function', () =>
  assert.strictEqual(typeof AutoSaveNotification._reset, 'function'));

// ---- init ----
console.log('\ninit');
test('init returns null when no document', () => {
  assert.strictEqual(AutoSaveNotification.init({ document: null }), null);
});

test('init creates element and appends to body', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  assert.ok(el, 'should return element');
  assert.strictEqual(el.id, AutoSaveNotification.NOTIFICATION_ID);
  assert.ok(doc.body.children.includes(el));
});

test('init is idempotent — returns same element on second call', () => {
  var doc = makeDoc();
  var el1 = AutoSaveNotification.init({ document: doc });
  var el2 = AutoSaveNotification.init({ document: doc });
  assert.strictEqual(el1, el2);
  assert.strictEqual(doc.body.children.length, 1);
});

test('init sets display:none in cssText', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  assert.ok(el.style.cssText.includes('display:none'));
});

test('init element has cssText with position:fixed', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  assert.ok(el.style.cssText.includes('position:fixed'));
});

// ---- show ----
console.log('\nshow');
test('show returns false when no element', () => {
  var doc = makeDoc();
  var result = AutoSaveNotification.show('Saved', { document: doc });
  assert.strictEqual(result, false);
});

test('show sets display:block', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  AutoSaveNotification.show('Saved', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(el.style.display, 'block');
});

test('show sets default message "Game Saved"', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  AutoSaveNotification.show(null, { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(el.textContent, 'Game Saved');
});

test('show sets custom message', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  AutoSaveNotification.show('Progress saved!', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(el.textContent, 'Progress saved!');
});

test('show sets opacity:1', () => {
  var doc = makeDoc();
  var el = AutoSaveNotification.init({ document: doc });
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(el.style.opacity, '1');
});

test('show marks isVisible() as true', () => {
  var el = makeEl('div');
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(AutoSaveNotification.isVisible(), true);
});

test('show schedules auto-hide with default duration', () => {
  var el = makeEl('div');
  var fakeSt = makeFakeSetTimeout();
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: fakeSt });
  assert.strictEqual(fakeSt.calls.length, 1);
  assert.strictEqual(fakeSt.calls[0].delay, AutoSaveNotification.DEFAULT_DURATION);
});

test('show schedules auto-hide with custom duration', () => {
  var el = makeEl('div');
  var fakeSt = makeFakeSetTimeout();
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: fakeSt, duration: 500 });
  assert.strictEqual(fakeSt.calls[0].delay, 500);
});

test('show with duration:0 does not schedule auto-hide', () => {
  var el = makeEl('div');
  var fakeSt = makeFakeSetTimeout();
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: fakeSt, duration: 0 });
  assert.strictEqual(fakeSt.calls.length, 0);
});

test('auto-hide timer calls hide after duration fires', () => {
  var el = makeEl('div');
  var fakeSt = makeFakeSetTimeout();
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: fakeSt });
  fakeSt.fire(0);
  assert.strictEqual(el.style.display, 'none');
  assert.strictEqual(AutoSaveNotification.isVisible(), false);
});

test('show cancels previous auto-hide timer before scheduling new one', () => {
  var el = makeEl('div');
  var fakeSt = makeFakeSetTimeout();
  var fakeCt = makeFakeClearTimeout(fakeSt);
  AutoSaveNotification.show('first', { notificationEl: el, setTimeout: fakeSt, clearTimeout: fakeCt });
  AutoSaveNotification.show('second', { notificationEl: el, setTimeout: fakeSt, clearTimeout: fakeCt });
  // First timer should be cancelled
  assert.strictEqual(fakeSt.calls[0].cancelled, true);
  // Second timer scheduled
  assert.strictEqual(fakeSt.calls.length, 2);
});

test('show returns true when element exists', () => {
  var el = makeEl('div');
  var result = AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(result, true);
});

// ---- hide ----
console.log('\nhide');
test('hide returns false when no element', () => {
  var doc = makeDoc();
  var result = AutoSaveNotification.hide({ document: doc });
  assert.strictEqual(result, false);
});

test('hide sets display:none', () => {
  var el = makeEl('div');
  el.style.display = 'block';
  AutoSaveNotification.hide({ notificationEl: el });
  assert.strictEqual(el.style.display, 'none');
});

test('hide marks isVisible() as false', () => {
  var el = makeEl('div');
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  AutoSaveNotification.hide({ notificationEl: el });
  assert.strictEqual(AutoSaveNotification.isVisible(), false);
});

test('hide returns true when element exists', () => {
  var el = makeEl('div');
  var result = AutoSaveNotification.hide({ notificationEl: el });
  assert.strictEqual(result, true);
});

// ---- isVisible ----
console.log('\nisVisible');
test('isVisible returns false initially', () => {
  assert.strictEqual(AutoSaveNotification.isVisible(), false);
});

test('isVisible returns true after show', () => {
  var el = makeEl('div');
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  assert.strictEqual(AutoSaveNotification.isVisible(), true);
});

test('isVisible returns false after hide', () => {
  var el = makeEl('div');
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  AutoSaveNotification.hide({ notificationEl: el });
  assert.strictEqual(AutoSaveNotification.isVisible(), false);
});

// ---- _reset ----
console.log('\n_reset');
test('_reset sets isVisible() to false', () => {
  var el = makeEl('div');
  AutoSaveNotification.show('x', { notificationEl: el, setTimeout: function () { return 1; } });
  AutoSaveNotification._reset();
  assert.strictEqual(AutoSaveNotification.isVisible(), false);
});

// ---- summary ----
console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
