'use strict';

/**
 * Tests for ImageLazyLoad (public/js/imageLazyLoad.js)
 *
 * Runs in Node.js without a browser by providing a minimal DOM mock.
 */

const ImageLazyLoad = require('../public/js/imageLazyLoad');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(value, msg) {
  if (!value) throw new Error(`${msg}: expected truthy, got ${value}`);
}

function assertFalse(value, msg) {
  if (value) throw new Error(`${msg}: expected falsy, got ${value}`);
}

/* ── Minimal DOM mock ──────────────────────────────────────────────────────── */

function makeImg(attrs) {
  const img = {
    nodeType: 1,
    src: '',
    srcset: '',
    _attrs: Object.assign({}, attrs),
    _classes: [],
    getAttribute(k) { return this._attrs[k] !== undefined ? this._attrs[k] : null; },
    setAttribute(k, v) { this._attrs[k] = v; },
    removeAttribute(k) { delete this._attrs[k]; },
    classList: null
  };
  img.classList = {
    _img: img,
    add(cls) { img._classes.push(cls); },
    contains(cls) { return img._classes.indexOf(cls) !== -1; }
  };
  return img;
}

function makeDoc(imgs) {
  return {
    querySelectorAll(sel) {
      // Simple filter: return all imgs that have data-src when selector contains 'data-src'.
      if (sel.indexOf('data-src') !== -1) {
        return imgs.filter(i => i.getAttribute('data-src') !== null);
      }
      return imgs;
    }
  };
}

/* ── Module structure ──────────────────────────────────────────────────────── */

console.log('\n=== ImageLazyLoad Tests ===\n');
console.log('Module Structure:');

test('exports init as function', () => {
  assertEqual(typeof ImageLazyLoad.init, 'function', 'init type');
});

test('exports observeOne as function', () => {
  assertEqual(typeof ImageLazyLoad.observeOne, 'function', 'observeOne type');
});

test('exports loadAll as function', () => {
  assertEqual(typeof ImageLazyLoad.loadAll, 'function', 'loadAll type');
});

test('exports destroy as function', () => {
  assertEqual(typeof ImageLazyLoad.destroy, 'function', 'destroy type');
});

test('exports getLoadedCount as function', () => {
  assertEqual(typeof ImageLazyLoad.getLoadedCount, 'function', 'getLoadedCount type');
});

test('exports DATA_SRC constant', () => {
  assertEqual(typeof ImageLazyLoad.DATA_SRC, 'string', 'DATA_SRC type');
  assertTrue(ImageLazyLoad.DATA_SRC.length > 0, 'DATA_SRC not empty');
});

test('exports DATA_SRCSET constant', () => {
  assertEqual(typeof ImageLazyLoad.DATA_SRCSET, 'string', 'DATA_SRCSET type');
});

test('exports LOADED_CLASS constant', () => {
  assertEqual(typeof ImageLazyLoad.LOADED_CLASS, 'string', 'LOADED_CLASS type');
  assertTrue(ImageLazyLoad.LOADED_CLASS.length > 0, 'LOADED_CLASS not empty');
});

/* ── init() ────────────────────────────────────────────────────────────────── */

console.log('\ninit() Tests:');

test('init() returns 0 when no document is available and no options given', () => {
  ImageLazyLoad.destroy();
  // Without a document option, init() may find the global document.
  // We pass a doc with no matching images.
  const count = ImageLazyLoad.init({ document: makeDoc([]) });
  assertEqual(count, 0, 'zero images initialised');
});

test('init() returns count of matched images', () => {
  ImageLazyLoad.destroy();
  const imgs = [
    makeImg({ 'data-src': '/a.png' }),
    makeImg({ 'data-src': '/b.png' }),
    makeImg({}) // no data-src, should be skipped
  ];
  const doc = makeDoc(imgs);
  const count = ImageLazyLoad.init({ document: doc });
  assertEqual(count, 2, 'two images matched');
});

test('init() immediately loads images when IntersectionObserver is unavailable', () => {
  ImageLazyLoad.destroy();
  const img = makeImg({ 'data-src': '/sprite.png' });
  const doc = makeDoc([img]);

  // IntersectionObserver is not defined in Node.js, so fallback applies.
  ImageLazyLoad.init({ document: doc });

  assertEqual(img.src, '/sprite.png', 'src applied from data-src');
  assertEqual(img.getAttribute('data-src'), null, 'data-src removed after load');
  assertTrue(img.classList.contains(ImageLazyLoad.LOADED_CLASS), 'LOADED_CLASS added');
});

test('init() applies data-srcset when present', () => {
  ImageLazyLoad.destroy();
  const img = makeImg({ 'data-src': '/img.png', 'data-srcset': '/img@2x.png 2x' });
  const doc = makeDoc([img]);

  ImageLazyLoad.init({ document: doc });

  assertEqual(img.srcset, '/img@2x.png 2x', 'srcset applied from data-srcset');
  assertEqual(img.getAttribute('data-srcset'), null, 'data-srcset removed after load');
});

/* ── getLoadedCount() ──────────────────────────────────────────────────────── */

console.log('\ngetLoadedCount() Tests:');

test('getLoadedCount starts at 0 after destroy()', () => {
  ImageLazyLoad.destroy();
  assertEqual(ImageLazyLoad.getLoadedCount(), 0, 'count is 0');
});

test('getLoadedCount increments when images load', () => {
  ImageLazyLoad.destroy();
  const imgs = [
    makeImg({ 'data-src': '/a.png' }),
    makeImg({ 'data-src': '/b.png' })
  ];
  ImageLazyLoad.init({ document: makeDoc(imgs) });
  assertEqual(ImageLazyLoad.getLoadedCount(), 2, 'count is 2');
});

/* ── loadAll() ─────────────────────────────────────────────────────────────── */

console.log('\nloadAll() Tests:');

test('loadAll() loads all pending data-src images', () => {
  ImageLazyLoad.destroy();
  const imgs = [
    makeImg({ 'data-src': '/c.png' }),
    makeImg({ 'data-src': '/d.png' })
  ];
  const doc = makeDoc(imgs);
  // Don't call init; go straight to loadAll.
  const n = ImageLazyLoad.loadAll({ document: doc });
  assertEqual(n, 2, 'loadAll loaded 2 images');
  assertEqual(imgs[0].src, '/c.png', 'first image src set');
  assertEqual(imgs[1].src, '/d.png', 'second image src set');
});

test('loadAll() returns 0 when no images need loading', () => {
  ImageLazyLoad.destroy();
  // All images already loaded (no data-src).
  const doc = makeDoc([makeImg({})]);
  const n = ImageLazyLoad.loadAll({ document: doc });
  assertEqual(n, 0, 'nothing to load');
});

/* ── observeOne() ──────────────────────────────────────────────────────────── */

console.log('\nobserveOne() Tests:');

test('observeOne() returns false for null input', () => {
  ImageLazyLoad.destroy();
  assertFalse(ImageLazyLoad.observeOne(null), 'null returns false');
});

test('observeOne() returns false for non-element input', () => {
  ImageLazyLoad.destroy();
  assertFalse(ImageLazyLoad.observeOne('notAnElement'), 'string returns false');
});

test('observeOne() returns true for a valid element and loads image (no observer)', () => {
  ImageLazyLoad.destroy();
  const img = makeImg({ 'data-src': '/item.png' });
  const result = ImageLazyLoad.observeOne(img);
  assertTrue(result, 'returns true for valid img');
  assertEqual(img.src, '/item.png', 'src set immediately (fallback path)');
});

/* ── destroy() ─────────────────────────────────────────────────────────────── */

console.log('\ndestroy() Tests:');

test('destroy() resets loadedCount to 0', () => {
  ImageLazyLoad.destroy();
  const img = makeImg({ 'data-src': '/e.png' });
  ImageLazyLoad.init({ document: makeDoc([img]) });
  assertTrue(ImageLazyLoad.getLoadedCount() > 0, 'count > 0 before destroy');
  ImageLazyLoad.destroy();
  assertEqual(ImageLazyLoad.getLoadedCount(), 0, 'count = 0 after destroy');
});

test('destroy() can be called multiple times without error', () => {
  ImageLazyLoad.destroy();
  ImageLazyLoad.destroy();
  assertEqual(ImageLazyLoad.getLoadedCount(), 0, 'still 0 after double destroy');
});

/* ── Summary ───────────────────────────────────────────────────────────────── */

console.log(`\n=== Test Results ===`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);

if (failed > 0) process.exit(1);
