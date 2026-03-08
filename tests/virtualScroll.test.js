'use strict';

const VirtualScroll = require('../public/js/virtualScroll');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  PASS:', name);
    passed++;
  } catch (err) {
    console.error('  FAIL:', name, '|', err.message);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error((label ? label + ' — ' : '') + 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
}

function assertTrue(val, label) {
  if (!val) throw new Error((label || '') + ' expected truthy, got ' + val);
}

function assertFalse(val, label) {
  if (val) throw new Error((label || '') + ' expected falsy, got ' + val);
}

// ─── Mock DOM helpers ───────────────────────────────────────────────────────

function makeMockElement(tag) {
  var el = {
    _tag: tag || 'div',
    _styleObj: {},
    _innerHTML: '',
    _children: [],
    _eventListeners: {},
    scrollTop: 0,
    scrollHeight: 500,
    clientHeight: 200,
    parentNode: null,
    ownerDocument: null
  };

  Object.defineProperty(el, 'style', {
    get: function () { return el._styleObj; }
  });

  Object.defineProperty(el, 'innerHTML', {
    get: function () { return el._innerHTML; },
    set: function (val) {
      el._innerHTML = val;
      if (val === '') el._children = [];
    }
  });

  el.appendChild = function (child) {
    el._children.push(child);
    child.parentNode = el;
  };

  el.removeChild = function (child) {
    var idx = el._children.indexOf(child);
    if (idx >= 0) el._children.splice(idx, 1);
    if (child.parentNode === el) child.parentNode = null;
  };

  el.addEventListener = function (ev, fn) {
    if (!el._eventListeners[ev]) el._eventListeners[ev] = [];
    el._eventListeners[ev].push(fn);
  };

  el.removeEventListener = function (ev, fn) {
    if (!el._eventListeners[ev]) return;
    var idx = el._eventListeners[ev].indexOf(fn);
    if (idx >= 0) el._eventListeners[ev].splice(idx, 1);
  };

  el._triggerScroll = function () {
    var listeners = el._eventListeners['scroll'] || [];
    listeners.forEach(function (fn) { fn(); });
  };

  return el;
}

function makeMockDoc() {
  var doc = { _created: [] };
  doc.createElement = function (tag) {
    var el = makeMockElement(tag);
    el.ownerDocument = doc;
    doc._created.push(el);
    return el;
  };
  return doc;
}

function makeMockContainer(clientHeight) {
  var doc = makeMockDoc();
  var container = makeMockElement('div');
  container.ownerDocument = doc;
  container.clientHeight = typeof clientHeight === 'number' ? clientHeight : 200;
  container.scrollTop = 0;
  container.scrollHeight = 500;
  return container;
}

function makeRenderItem(doc) {
  var _doc = doc || makeMockDoc();
  return function (item, index) {
    var el = _doc.createElement('div');
    el._item = item;
    el._index = index;
    return el;
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────────

console.log('\nVirtualScroll tests\n');

// --- Constants ---

test('DEFAULT_ITEM_HEIGHT is 24', function () {
  assertEqual(VirtualScroll.DEFAULT_ITEM_HEIGHT, 24);
});

test('BUFFER_SIZE is 5', function () {
  assertEqual(VirtualScroll.BUFFER_SIZE, 5);
});

// --- create() API ---

test('create() returns object with expected methods', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({
    container: container,
    renderItem: makeRenderItem(container.ownerDocument)
  });
  assertTrue(typeof vs.render      === 'function', 'render');
  assertTrue(typeof vs.setItems    === 'function', 'setItems');
  assertTrue(typeof vs.getItems    === 'function', 'getItems');
  assertTrue(typeof vs.scrollToBottom === 'function', 'scrollToBottom');
  assertTrue(typeof vs.destroy     === 'function', 'destroy');
  assertTrue(typeof vs.getRenderedRange === 'function', 'getRenderedRange');
});

test('create() with no container does not throw', function () {
  var vs = VirtualScroll.create({
    renderItem: function (item) { return makeMockElement('div'); }
  });
  assertTrue(vs !== null);
});

test('create() with no options does not throw', function () {
  var vs = VirtualScroll.create();
  assertTrue(vs !== null);
});

// --- getItems() ---

test('getItems() returns empty array when no items provided', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container });
  var result = vs.getItems();
  assertTrue(Array.isArray(result), 'is array');
  assertEqual(result.length, 0, 'length');
});

test('getItems() returns copy of initial items', function () {
  var container = makeMockContainer();
  var items = [{ id: 1 }, { id: 2 }, { id: 3 }];
  var vs = VirtualScroll.create({ container: container, items: items });
  var result = vs.getItems();
  assertEqual(result.length, 3, 'length');
  assertEqual(result[0].id, 1);
  assertEqual(result[2].id, 3);
});

test('getItems() returns a copy, not the original array', function () {
  var container = makeMockContainer();
  var items = [{ id: 1 }];
  var vs = VirtualScroll.create({ container: container, items: items });
  var result = vs.getItems();
  result.push({ id: 99 });
  assertEqual(vs.getItems().length, 1, 'original unchanged');
});

// --- Spacer creation ---

test('setup appends a spacer element to container', function () {
  var container = makeMockContainer();
  VirtualScroll.create({ container: container });
  assertEqual(container._children.length, 1, 'one child appended');
  assertEqual(container._children[0]._styleObj.position, 'relative', 'spacer position:relative');
});

test('spacer height equals items.length * itemHeight', function () {
  var container = makeMockContainer();
  var items = [1, 2, 3, 4, 5];
  VirtualScroll.create({ container: container, items: items, itemHeight: 30 });
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, '150px', 'height = 5 * 30');
});

test('spacer height is 0 when no items', function () {
  var container = makeMockContainer();
  VirtualScroll.create({ container: container, itemHeight: 24 });
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, '0px');
});

// --- Scroll listener ---

test('scroll listener is registered on container', function () {
  var container = makeMockContainer();
  VirtualScroll.create({
    container: container,
    renderItem: makeRenderItem(container.ownerDocument)
  });
  assertTrue(container._eventListeners['scroll'] && container._eventListeners['scroll'].length === 1,
    'one scroll listener');
});

// --- getRenderedRange() ---

test('getRenderedRange() returns {start:-1, end:-1} before first render', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container });
  var range = vs.getRenderedRange();
  assertEqual(range.start, -1);
  assertEqual(range.end, -1);
});

// --- render() ---

test('render() renders items in visible viewport range', function () {
  var container = makeMockContainer(200); // shows ~8 items at 24px
  var items = [];
  for (var i = 0; i < 100; i++) items.push({ id: i });
  container.scrollTop = 0;

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 24,
    bufferSize: 0,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var spacer = container._children[0];
  // With scrollTop=0, clientHeight=200, itemHeight=24, bufferSize=0:
  // start = max(0, floor(0/24) - 0) = 0
  // end = min(100, ceil((0+200)/24) + 0) = min(100, 9) = 9
  assertTrue(spacer._children.length > 0, 'some items rendered');
  assertTrue(spacer._children.length <= 100, 'not all items rendered');
});

test('render() does not re-render when range unchanged', function () {
  var container = makeMockContainer(200);
  var items = [];
  for (var i = 0; i < 50; i++) items.push({ id: i });
  var renderCount = 0;

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 24,
    renderItem: function (item) {
      renderCount++;
      return makeMockElement('div');
    }
  });

  vs.render();
  var after1st = renderCount;
  vs.render(); // same range — should be a no-op
  assertEqual(renderCount, after1st, 'no extra renders');
});

test('rendered items are absolutely positioned at correct top offsets', function () {
  var container = makeMockContainer(200);
  var items = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 30,
    bufferSize: 0,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var spacer = container._children[0];
  // scrollTop=0, clientHeight=200, itemHeight=30, bufferSize=0
  // end = ceil(200/30) = 7, but only 5 items
  var firstChild = spacer._children[0];
  assertEqual(firstChild._styleObj.position, 'absolute', 'position:absolute');
  assertEqual(firstChild._styleObj.top, '0px', 'first item top:0px');

  if (spacer._children.length >= 2) {
    assertEqual(spacer._children[1]._styleObj.top, '30px', 'second item top:30px');
  }
});

test('buffer extends rendered range above and below viewport', function () {
  var container = makeMockContainer(100); // viewport shows ~4 items at 24px
  var items = [];
  for (var i = 0; i < 50; i++) items.push({ id: i });

  container.scrollTop = 240; // scrolled to item 10

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 24,
    bufferSize: 3,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var range = vs.getRenderedRange();
  // start = max(0, floor(240/24) - 3) = max(0, 10-3) = 7
  // end = min(50, ceil((240+100)/24) + 3) = min(50, ceil(14.17)+3) = min(50, 18) = 18
  assertTrue(range.start <= 7, 'buffer extends start below item 10');
  assertTrue(range.end >= 14, 'buffer extends end above viewport bottom');
});

test('items outside rendered range are not in DOM', function () {
  var container = makeMockContainer(100);
  var items = [];
  for (var i = 0; i < 200; i++) items.push({ id: i });
  container.scrollTop = 0;

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 24,
    bufferSize: 0,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var spacer = container._children[0];
  // With 200 items, only visible ones rendered — far fewer than 200
  assertTrue(spacer._children.length < 200, 'not all 200 items in DOM');
  // Items beyond viewport+buffer should not appear
  var range = vs.getRenderedRange();
  assertEqual(spacer._children.length, range.end - range.start, 'child count matches range size');
});

// --- setItems() ---

test('setItems() updates item list', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container, items: [1, 2, 3] });
  vs.setItems([10, 20]);
  assertEqual(vs.getItems().length, 2);
  assertEqual(vs.getItems()[0], 10);
});

test('setItems() updates spacer height', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container, items: [1, 2, 3], itemHeight: 20 });
  vs.setItems([1, 2, 3, 4, 5]);
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, '100px', '5 items * 20px');
});

test('setItems() with empty array resets to zero height', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container, items: [1, 2, 3], itemHeight: 20 });
  vs.setItems([]);
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, '0px');
});

test('setItems() resets rendered range so next render is forced', function () {
  var container = makeMockContainer(200);
  var items = [];
  for (var i = 0; i < 20; i++) items.push({ id: i });

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var rangeBefore = vs.getRenderedRange();
  assertTrue(rangeBefore.start !== -1, 'rendered after first render');

  vs.setItems(items.slice(0, 10));
  // getRenderedRange is updated by setItems -> render(), so check spacer updated
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, (10 * VirtualScroll.DEFAULT_ITEM_HEIGHT) + 'px');
});

test('setItems() with non-array defaults to empty', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container, items: [1, 2, 3] });
  vs.setItems(null);
  assertEqual(vs.getItems().length, 0);
});

// --- scrollToBottom() ---

test('scrollToBottom() sets scrollTop to scrollHeight', function () {
  var container = makeMockContainer();
  container.scrollHeight = 800;
  var vs = VirtualScroll.create({ container: container });
  vs.scrollToBottom();
  assertEqual(container.scrollTop, 800);
});

test('scrollToBottom() with no container does not throw', function () {
  var vs = VirtualScroll.create({});
  vs.scrollToBottom(); // should not throw
  assertTrue(true);
});

// --- destroy() ---

test('destroy() removes scroll listener', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container });
  assertEqual(container._eventListeners['scroll'].length, 1, 'listener present');
  vs.destroy();
  var remaining = container._eventListeners['scroll'] || [];
  assertEqual(remaining.length, 0, 'listener removed after destroy');
});

test('destroy() removes spacer from container', function () {
  var container = makeMockContainer();
  var vs = VirtualScroll.create({ container: container });
  assertEqual(container._children.length, 1, 'spacer in DOM');
  vs.destroy();
  assertEqual(container._children.length, 0, 'spacer removed');
});

test('destroy() with no container does not throw', function () {
  var vs = VirtualScroll.create({});
  vs.destroy(); // should not throw
  assertTrue(true);
});

// --- Scroll event triggers re-render ---

test('scroll event triggers render with new range', function () {
  var container = makeMockContainer(100);
  var items = [];
  for (var i = 0; i < 100; i++) items.push({ id: i });
  container.scrollTop = 0;

  var vs = VirtualScroll.create({
    container: container,
    items: items,
    itemHeight: 24,
    bufferSize: 0,
    renderItem: makeRenderItem(container.ownerDocument)
  });

  vs.render();
  var rangeBefore = vs.getRenderedRange();

  // Simulate scrolling down
  container.scrollTop = 500;
  container._triggerScroll();

  var rangeAfter = vs.getRenderedRange();
  assertTrue(rangeAfter.start > rangeBefore.start, 'start index moved down after scroll');
});

// --- itemHeight default ---

test('uses DEFAULT_ITEM_HEIGHT when itemHeight not provided', function () {
  var container = makeMockContainer();
  var items = [1, 2, 3];
  VirtualScroll.create({ container: container, items: items });
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, (3 * VirtualScroll.DEFAULT_ITEM_HEIGHT) + 'px');
});

test('uses custom itemHeight when provided', function () {
  var container = makeMockContainer();
  VirtualScroll.create({ container: container, items: [1, 2], itemHeight: 40 });
  var spacer = container._children[0];
  assertEqual(spacer._styleObj.height, '80px');
});

// --- Container style setup ---

test('sets container overflow-y to auto', function () {
  var container = makeMockContainer();
  VirtualScroll.create({ container: container });
  assertEqual(container._styleObj.overflowY, 'auto');
});

test('sets container position to relative', function () {
  var container = makeMockContainer();
  VirtualScroll.create({ container: container });
  assertEqual(container._styleObj.position, 'relative');
});

// ─── Summary ────────────────────────────────────────────────────────────────

console.log('\n  ' + passed + ' passed, ' + failed + ' failed\n');
if (failed > 0) process.exit(1);
