'use strict';

const MinimapCanvas = require('../public/js/minimapCanvas');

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

function makeCtx() {
  return {
    fillStyle: '',
    fillRect: function () {},
    beginPath: function () {},
    arc: function () {},
    fill: function () {},
    fillText: function () {},
    textAlign: '',
    textBaseline: '',
    font: ''
  };
}

function makeCanvas() {
  var handlers = {};
  var ctx = makeCtx();
  return {
    id: MinimapCanvas.CANVAS_ID,
    width:  MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    height: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    style: {},
    getContext: function () { return ctx; },
    addEventListener: function (type, fn, opts) {
      handlers[type] = fn;
    },
    removeEventListener: function (type, fn) {
      if (handlers[type] === fn) delete handlers[type];
    },
    _trigger: function (type, event) {
      if (handlers[type]) handlers[type](event || {});
    },
    _handlers: handlers
  };
}

function makeTouches(pairs) {
  // pairs: array of [x, y]
  return pairs.map(function (p) { return { clientX: p[0], clientY: p[1] }; });
}

function resetZoom() {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
}

// =========================================================
console.log('\n=== MinimapPinchZoom: exported API ===');

assert('PINCH_THRESHOLD'  in MinimapCanvas, 'exports PINCH_THRESHOLD');
assert('_touchDistance'   in MinimapCanvas, 'exports _touchDistance');
assert('attachPinchZoom'  in MinimapCanvas, 'exports attachPinchZoom');
assert('detachPinchZoom'  in MinimapCanvas, 'exports detachPinchZoom');

assertEqual(typeof MinimapCanvas.PINCH_THRESHOLD, 'number', 'PINCH_THRESHOLD is a number');
assert(MinimapCanvas.PINCH_THRESHOLD > 0, 'PINCH_THRESHOLD is positive');

// =========================================================
console.log('\n=== MinimapPinchZoom: _touchDistance() ===');

(function () {
  var touches = makeTouches([[0, 0], [30, 40]]);
  var dist = MinimapCanvas._touchDistance(touches);
  assertEqual(dist, 50, '_touchDistance([[0,0],[30,40]]) = 50 (3-4-5 right triangle)');
})();

(function () {
  var touches = makeTouches([[0, 0], [0, 0]]);
  var dist = MinimapCanvas._touchDistance(touches);
  assertEqual(dist, 0, '_touchDistance of same point = 0');
})();

(function () {
  var touches = makeTouches([[10, 0], [10, 10]]);
  var dist = MinimapCanvas._touchDistance(touches);
  assertEqual(dist, 10, '_touchDistance vertical 10px apart = 10');
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: attachPinchZoom() / detachPinchZoom() ===');

// Returns false when no canvas available
(function () {
  var result = MinimapCanvas.attachPinchZoom({ canvasEl: null });
  assertEqual(result, false, 'attachPinchZoom returns false when canvasEl is null');
})();

// Returns true when canvas available
(function () {
  resetZoom();
  var c = makeCanvas();
  var result = MinimapCanvas.attachPinchZoom({ canvasEl: c });
  assertEqual(result, true, 'attachPinchZoom returns true with valid canvas');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// Attaches touchstart, touchmove, touchend listeners
(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.attachPinchZoom({ canvasEl: c });
  assert('touchstart' in c._handlers, 'attachPinchZoom attaches touchstart listener');
  assert('touchmove'  in c._handlers, 'attachPinchZoom attaches touchmove listener');
  assert('touchend'   in c._handlers, 'attachPinchZoom attaches touchend listener');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: pinch-out zooms in ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(2);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Start pinch at distance 50
  c._trigger('touchstart', { touches: makeTouches([[0, 0], [30, 40]]) }); // dist=50

  // Move fingers apart beyond threshold (dist=100, delta=+50)
  c._trigger('touchmove', {
    touches: makeTouches([[0, 0], [60, 80]]), // dist=100
    preventDefault: function () {}
  });

  assertEqual(MinimapCanvas.getZoomLevel(), 3, 'pinch-out (spread fingers) zooms in from 2 to 3');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: pinch-in zooms out ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(2);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Start pinch at distance 100
  c._trigger('touchstart', { touches: makeTouches([[0, 0], [60, 80]]) }); // dist=100

  // Move fingers closer beyond threshold (dist=50, delta=-50)
  c._trigger('touchmove', {
    touches: makeTouches([[0, 0], [30, 40]]), // dist=50
    preventDefault: function () {}
  });

  assertEqual(MinimapCanvas.getZoomLevel(), 1, 'pinch-in (close fingers) zooms out from 2 to 1');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: small movement below threshold does not zoom ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(2);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Start at dist=50
  c._trigger('touchstart', { touches: makeTouches([[0, 0], [30, 40]]) });

  // Move only a tiny bit (dist=55, delta=+5) — below PINCH_THRESHOLD
  c._trigger('touchmove', {
    touches: makeTouches([[0, 0], [33, 44]]), // dist ~55
    preventDefault: function () {}
  });

  assertEqual(MinimapCanvas.getZoomLevel(), 2, 'tiny pinch below threshold does not change zoom');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: single touch does not trigger zoom ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(2);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Single touch start
  c._trigger('touchstart', { touches: makeTouches([[0, 0]]) });
  // Single touch move
  c._trigger('touchmove', {
    touches: makeTouches([[0, 100]]),
    preventDefault: function () {}
  });

  assertEqual(MinimapCanvas.getZoomLevel(), 2, 'single touch move does not zoom');
  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: detachPinchZoom removes listeners ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.attachPinchZoom({ canvasEl: c });
  var result = MinimapCanvas.detachPinchZoom({ canvasEl: c });
  assertEqual(result, true, 'detachPinchZoom returns true when listeners were attached');
  assert(!('touchstart' in c._handlers), 'detachPinchZoom removes touchstart listener');
  assert(!('touchmove'  in c._handlers), 'detachPinchZoom removes touchmove listener');
  assert(!('touchend'   in c._handlers), 'detachPinchZoom removes touchend listener');
  resetZoom();
})();

// detachPinchZoom without prior attach returns false
(function () {
  MinimapCanvas.detachPinchZoom({ canvasEl: makeCanvas() }); // ensure clean state
  var result = MinimapCanvas.detachPinchZoom({ canvasEl: makeCanvas() });
  assertEqual(result, false, 'detachPinchZoom returns false when no handlers attached');
})();

// =========================================================
console.log('\n=== MinimapPinchZoom: zoom clamped at boundaries ===');

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Pinch out at max zoom should not exceed MAX_ZOOM
  c._trigger('touchstart', { touches: makeTouches([[0, 0], [30, 40]]) });
  c._trigger('touchmove', {
    touches: makeTouches([[0, 0], [60, 80]]),
    preventDefault: function () {}
  });
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MAX_ZOOM,
    'zoom clamped at MAX_ZOOM when pinching out at max');

  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  MinimapCanvas.attachPinchZoom({ canvasEl: c });

  // Pinch in at min zoom should not go below MIN_ZOOM
  c._trigger('touchstart', { touches: makeTouches([[0, 0], [60, 80]]) });
  c._trigger('touchmove', {
    touches: makeTouches([[0, 0], [30, 40]]),
    preventDefault: function () {}
  });
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MIN_ZOOM,
    'zoom clamped at MIN_ZOOM when pinching in at min');

  MinimapCanvas.detachPinchZoom({ canvasEl: c });
  resetZoom();
})();

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
