'use strict';

const assert = require('assert');
const GameTooltip = require('../public/js/gameTooltip.js');

// ---- DOM helpers ----

function makeEl(tag, attrs) {
  var listeners = {};
  var el = {
    tagName: (tag || 'DIV').toUpperCase(),
    _id: '',
    style: { display: '', left: '', top: '', cssText: '' },
    innerHTML: '',
    offsetWidth: 0,
    offsetHeight: 0,
    children: [],
    _attrs: {},
    getAttribute: function (a) { return (this._attrs[a] != null) ? this._attrs[a] : null; },
    setAttribute: function (a, v) { this._attrs[a] = v; },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    _fire: function (type, evt) {
      (listeners[type] || []).forEach(function (fn) { fn(evt || {}); });
    },
    appendChild: function (child) { this.children.push(child); },
    contains: function (other) { return this.children.indexOf(other) >= 0; },
    parentElement: null
  };
  Object.defineProperty(el, 'id', {
    get: function () { return el._id; },
    set: function (v) { el._id = v; },
    configurable: true
  });
  if (attrs) {
    Object.keys(attrs).forEach(function (k) { el._attrs[k] = attrs[k]; });
  }
  return el;
}

function makeDoc() {
  var elements = {};
  var docListeners = {};
  var body = makeEl('body');
  var documentElement = makeEl('html');

  var doc = {
    documentElement: documentElement,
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
    },
    addEventListener: function (type, fn) {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    },
    _fire: function (type, evt) {
      (docListeners[type] || []).forEach(function (fn) { fn(evt || {}); });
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

// ---- API surface ----
console.log('API surface');
test('exports TOOLTIP_ID string', () => assert.strictEqual(typeof GameTooltip.TOOLTIP_ID, 'string'));
test('exports escapeHtml function', () => assert.strictEqual(typeof GameTooltip.escapeHtml, 'function'));
test('exports buildHtml function', () => assert.strictEqual(typeof GameTooltip.buildHtml, 'function'));
test('exports positionTooltip function', () => assert.strictEqual(typeof GameTooltip.positionTooltip, 'function'));
test('exports init function', () => assert.strictEqual(typeof GameTooltip.init, 'function'));
test('exports show function', () => assert.strictEqual(typeof GameTooltip.show, 'function'));
test('exports hide function', () => assert.strictEqual(typeof GameTooltip.hide, 'function'));
test('exports attachTooltip function', () => assert.strictEqual(typeof GameTooltip.attachTooltip, 'function'));
test('TOOLTIP_ID is non-empty', () => assert.ok(GameTooltip.TOOLTIP_ID.length > 0));

// ---- escapeHtml ----
console.log('\nescapeHtml');
test('escapes ampersand', () => assert.ok(GameTooltip.escapeHtml('a & b').indexOf('&amp;') >= 0));
test('escapes less-than', () => assert.ok(GameTooltip.escapeHtml('<tag>').indexOf('&lt;') >= 0));
test('escapes greater-than', () => assert.ok(GameTooltip.escapeHtml('<tag>').indexOf('&gt;') >= 0));
test('escapes double-quote', () => assert.ok(GameTooltip.escapeHtml('"hi"').indexOf('&quot;') >= 0));
test('escapes single-quote', () => assert.ok(GameTooltip.escapeHtml("it's").indexOf('&#39;') >= 0));
test('leaves clean text unchanged', () => assert.strictEqual(GameTooltip.escapeHtml('hello world'), 'hello world'));
test('handles number input', () => assert.strictEqual(GameTooltip.escapeHtml(42), '42'));
test('handles null input as string', () => assert.ok(GameTooltip.escapeHtml(null).indexOf('null') >= 0));
test('escapes full XSS string', () => {
  var result = GameTooltip.escapeHtml('<script>alert("xss")</script>');
  assert.ok(result.indexOf('<script>') === -1);
  assert.ok(result.indexOf('&lt;script&gt;') >= 0);
});

// ---- buildHtml ----
console.log('\nbuildHtml');
test('returns empty string for null', () => assert.strictEqual(GameTooltip.buildHtml(null), ''));
test('returns empty string for undefined', () => assert.strictEqual(GameTooltip.buildHtml(undefined), ''));
test('returns empty string for empty string', () => assert.strictEqual(GameTooltip.buildHtml(''), ''));
test('returns content for plain text', () => {
  var html = GameTooltip.buildHtml('Move north');
  assert.ok(html.indexOf('Move north') >= 0);
});
test('escapes HTML in content', () => {
  var html = GameTooltip.buildHtml('<b>bold</b>');
  assert.ok(html.indexOf('<b>') === -1);
  assert.ok(html.indexOf('&lt;b&gt;') >= 0);
});
test('handles numeric content', () => {
  var html = GameTooltip.buildHtml(42);
  assert.ok(html.indexOf('42') >= 0);
});
test('handles zero as non-empty', () => assert.strictEqual(GameTooltip.buildHtml(0), '0'));

// ---- positionTooltip ----
console.log('\npositionTooltip');
test('positions 14px right and down from cursor by default', () => {
  var el = makeEl();
  el.offsetWidth = 100;
  el.offsetHeight = 30;
  GameTooltip.positionTooltip(el, 100, 200, 1920, 1080);
  assert.strictEqual(el.style.left, '114px');
  assert.strictEqual(el.style.top, '214px');
});
test('flips left when near right edge', () => {
  var el = makeEl();
  el.offsetWidth = 200;
  el.offsetHeight = 30;
  GameTooltip.positionTooltip(el, 1900, 100, 1920, 1080);
  var x = parseInt(el.style.left);
  assert.ok(x < 1900, 'should flip left near right edge');
});
test('flips up when near bottom edge', () => {
  var el = makeEl();
  el.offsetWidth = 100;
  el.offsetHeight = 50;
  GameTooltip.positionTooltip(el, 100, 1060, 1920, 1080);
  var y = parseInt(el.style.top);
  assert.ok(y < 1060, 'should flip up near bottom edge');
});
test('returns position object with x and y', () => {
  var el = makeEl();
  el.offsetWidth = 100;
  el.offsetHeight = 30;
  var result = GameTooltip.positionTooltip(el, 50, 50, 1920, 1080);
  assert.ok(result && typeof result.x === 'number');
  assert.ok(result && typeof result.y === 'number');
});
test('handles null tooltipEl without throwing', () => {
  assert.doesNotThrow(() => GameTooltip.positionTooltip(null, 100, 100, 1920, 1080));
});
test('uses offsetWidth/Height for edge detection', () => {
  var el = makeEl();
  el.offsetWidth = 300;
  el.offsetHeight = 100;
  // Place at 1700 with window 1920 — 1714+300 > 1920 so should flip
  GameTooltip.positionTooltip(el, 1700, 100, 1920, 1080);
  var x = parseInt(el.style.left);
  assert.ok(x < 1700);
});
test('returns correct position values', () => {
  var el = makeEl();
  el.offsetWidth = 100;
  el.offsetHeight = 30;
  var result = GameTooltip.positionTooltip(el, 50, 80, 1920, 1080);
  assert.strictEqual(result.x, 64);
  assert.strictEqual(result.y, 94);
});

// ---- show ----
console.log('\nshow');
test('returns false with no tooltipEl', () => {
  assert.strictEqual(GameTooltip.show('text', 10, 10, { document: null }), false);
});
test('returns false for empty content', () => {
  var el = makeEl();
  assert.strictEqual(GameTooltip.show('', 0, 0, { tooltipEl: el }), false);
  assert.strictEqual(GameTooltip.show(null, 0, 0, { tooltipEl: el }), false);
});
test('sets innerHTML on tooltipEl', () => {
  var el = makeEl();
  GameTooltip.show('hello world', 10, 20, { tooltipEl: el });
  assert.ok(el.innerHTML.indexOf('hello world') >= 0);
});
test('sets display:block', () => {
  var el = makeEl();
  GameTooltip.show('tip', 10, 20, { tooltipEl: el });
  assert.strictEqual(el.style.display, 'block');
});
test('escapes content to prevent XSS', () => {
  var el = makeEl();
  GameTooltip.show('<script>bad()</script>', 0, 0, { tooltipEl: el });
  assert.ok(el.innerHTML.indexOf('<script>') === -1);
});
test('positions the tooltip element', () => {
  var el = makeEl();
  GameTooltip.show('text', 100, 200, { tooltipEl: el, winW: 1920, winH: 1080 });
  assert.ok(el.style.left !== '');
  assert.ok(el.style.top !== '');
});
test('returns true on success', () => {
  var el = makeEl();
  assert.strictEqual(GameTooltip.show('tip', 0, 0, { tooltipEl: el }), true);
});
test('uses provided winW/winH for positioning', () => {
  var el = makeEl();
  el.offsetWidth = 200;
  // With winW=300 and clientX=250, should flip (250+14+200 > 300)
  GameTooltip.show('text', 250, 100, { tooltipEl: el, winW: 300, winH: 1080 });
  var x = parseInt(el.style.left);
  assert.ok(x < 250);
});

// ---- hide ----
console.log('\nhide');
test('sets display:none on tooltipEl', () => {
  var el = makeEl();
  el.style.display = 'block';
  GameTooltip.hide({ tooltipEl: el });
  assert.strictEqual(el.style.display, 'none');
});
test('returns true when tooltipEl found', () => {
  var el = makeEl();
  assert.strictEqual(GameTooltip.hide({ tooltipEl: el }), true);
});
test('returns false when no tooltipEl', () => {
  assert.strictEqual(GameTooltip.hide({ document: null }), false);
});
test('does not throw if already hidden', () => {
  var el = makeEl();
  el.style.display = 'none';
  assert.doesNotThrow(() => GameTooltip.hide({ tooltipEl: el }));
});

// ---- attachTooltip ----
console.log('\nattachTooltip');
test('does nothing if el is null', () => {
  assert.doesNotThrow(() => GameTooltip.attachTooltip(null, 'text', {}));
});
test('shows tooltip on mouseenter', () => {
  var el = makeEl();
  var tooltipEl = makeEl();
  GameTooltip.attachTooltip(el, 'hover tip', { tooltipEl: tooltipEl });
  el._fire('mouseenter', { clientX: 10, clientY: 20 });
  assert.ok(tooltipEl.innerHTML.indexOf('hover tip') >= 0);
  assert.strictEqual(tooltipEl.style.display, 'block');
});
test('hides tooltip on mouseleave', () => {
  var el = makeEl();
  var tooltipEl = makeEl();
  GameTooltip.attachTooltip(el, 'tip', { tooltipEl: tooltipEl });
  el._fire('mouseenter', { clientX: 10, clientY: 20 });
  el._fire('mouseleave', {});
  assert.strictEqual(tooltipEl.style.display, 'none');
});
test('supports function content that receives element', () => {
  var el = makeEl();
  el._attrs['data-name'] = 'Sword';
  var tooltipEl = makeEl();
  GameTooltip.attachTooltip(el, function (elem) {
    return 'Examine: ' + (elem._attrs['data-name'] || '');
  }, { tooltipEl: tooltipEl });
  el._fire('mouseenter', { clientX: 5, clientY: 5 });
  assert.ok(tooltipEl.innerHTML.indexOf('Examine: Sword') >= 0);
});
test('mousemove repositions when visible', () => {
  var el = makeEl();
  var tooltipEl = makeEl();
  tooltipEl.style.display = 'block';
  GameTooltip.attachTooltip(el, 'tip', { tooltipEl: tooltipEl, winW: 1920, winH: 1080 });
  el._fire('mousemove', { clientX: 200, clientY: 300 });
  assert.strictEqual(tooltipEl.style.left, '214px');
  assert.strictEqual(tooltipEl.style.top, '314px');
});
test('mousemove does not reposition when hidden', () => {
  var el = makeEl();
  var tooltipEl = makeEl();
  tooltipEl.style.display = 'none';
  tooltipEl.style.left = 'original';
  GameTooltip.attachTooltip(el, 'tip', { tooltipEl: tooltipEl, winW: 1920, winH: 1080 });
  el._fire('mousemove', { clientX: 200, clientY: 300 });
  assert.strictEqual(tooltipEl.style.left, 'original');
});
test('escapes function-returned content', () => {
  var el = makeEl();
  var tooltipEl = makeEl();
  GameTooltip.attachTooltip(el, function () { return '<script>xss</script>'; }, { tooltipEl: tooltipEl });
  el._fire('mouseenter', { clientX: 0, clientY: 0 });
  assert.ok(tooltipEl.innerHTML.indexOf('<script>') === -1);
});

// ---- init ----
console.log('\ninit');
test('returns null if no document', () => {
  assert.strictEqual(GameTooltip.init({ document: null }), null);
});
test('creates and returns tooltip element', () => {
  var doc = makeDoc();
  var el = GameTooltip.init({ document: doc });
  assert.ok(el != null);
  assert.strictEqual(el.id, GameTooltip.TOOLTIP_ID);
});
test('tooltip has position:fixed style', () => {
  var doc = makeDoc();
  var el = GameTooltip.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('position:fixed') >= 0);
});
test('tooltip has display:none initially', () => {
  var doc = makeDoc();
  var el = GameTooltip.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('display:none') >= 0);
});
test('tooltip has pointer-events:none', () => {
  var doc = makeDoc();
  var el = GameTooltip.init({ document: doc });
  assert.ok(el.style.cssText.indexOf('pointer-events:none') >= 0);
});
test('appends tooltip to document body', () => {
  var doc = makeDoc();
  GameTooltip.init({ document: doc });
  assert.ok(doc.body.children.length > 0);
});
test('returns existing element on double init', () => {
  var doc = makeDoc();
  var el1 = GameTooltip.init({ document: doc });
  var el2 = GameTooltip.init({ document: doc });
  assert.strictEqual(el1, el2);
});
test('getElementById returns tooltip after init', () => {
  var doc = makeDoc();
  GameTooltip.init({ document: doc });
  var found = doc.getElementById(GameTooltip.TOOLTIP_ID);
  assert.ok(found != null);
});

// ---- data-tooltip delegation ----
console.log('\ndata-tooltip delegation');
test('shows tooltip on mouseover for data-tooltip element', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  var btn = makeEl('button', { 'data-tooltip': 'Move north' });
  doc._fire('mouseover', { target: btn, clientX: 100, clientY: 200 });
  assert.strictEqual(tooltipEl.style.display, 'block');
  assert.ok(tooltipEl.innerHTML.indexOf('Move north') >= 0);
});
test('hides on mouseout when relatedTarget has no data-tooltip', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  var btn = makeEl('button', { 'data-tooltip': 'tip' });
  var other = makeEl('div'); // no data-tooltip
  doc._fire('mouseover', { target: btn, clientX: 10, clientY: 20 });
  doc._fire('mouseout', { target: btn, relatedTarget: other });
  assert.strictEqual(tooltipEl.style.display, 'none');
});
test('does NOT hide when moving to another data-tooltip element', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  var btn1 = makeEl('button', { 'data-tooltip': 'First tip' });
  var btn2 = makeEl('button', { 'data-tooltip': 'Second tip' });
  doc._fire('mouseover', { target: btn1, clientX: 10, clientY: 20 });
  doc._fire('mouseout', { target: btn1, relatedTarget: btn2 });
  // Tooltip stays visible because relatedTarget has data-tooltip
  assert.ok(tooltipEl.style.display !== 'none');
});
test('does not show when element has no data-tooltip', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  tooltipEl.style.display = 'none';
  var div = makeEl('div'); // no data-tooltip
  doc._fire('mouseover', { target: div, clientX: 10, clientY: 20 });
  assert.strictEqual(tooltipEl.style.display, 'none');
});
test('does not hide on mouseout if source had no data-tooltip', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  tooltipEl.style.display = 'block'; // manually set visible
  var div = makeEl('div'); // no data-tooltip
  doc._fire('mouseout', { target: div, relatedTarget: null });
  // Should NOT hide — source had no data-tooltip
  assert.strictEqual(tooltipEl.style.display, 'block');
});
test('escapes data-tooltip value to prevent XSS', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  var btn = makeEl('button', { 'data-tooltip': '<b>bold</b>' });
  doc._fire('mouseover', { target: btn, clientX: 10, clientY: 20 });
  assert.ok(tooltipEl.innerHTML.indexOf('<b>') === -1);
  assert.ok(tooltipEl.innerHTML.indexOf('&lt;b&gt;') >= 0);
});
test('handles null relatedTarget in mouseout', () => {
  var doc = makeDoc();
  var tooltipEl = GameTooltip.init({ document: doc });
  var btn = makeEl('button', { 'data-tooltip': 'tip' });
  doc._fire('mouseover', { target: btn, clientX: 10, clientY: 20 });
  assert.doesNotThrow(() => {
    doc._fire('mouseout', { target: btn, relatedTarget: null });
  });
});

// ---- Summary ----
console.log('\n--- Results ---');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) process.exit(1);
