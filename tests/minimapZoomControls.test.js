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
  var ops = [];
  var ctx = {
    fillStyle: '',
    fillRect: function (x, y, w, h) {
      ops.push({ op: 'fillRect', x: x, y: y, w: w, h: h, color: ctx.fillStyle });
    },
    _ops: ops
  };
  return ctx;
}

function makeCanvas() {
  var ctx = makeCtx();
  var canvas = {
    id: MinimapCanvas.CANVAS_ID,
    width: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    height: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    style: { cssText: '' },
    getContext: function () { return ctx; },
    _ctx: ctx
  };
  return canvas;
}

// =========================================================
// Reset zoom to default before tests to ensure clean state
MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);

// =========================================================
console.log('\n=== MinimapZoomControls: exported constants ===');

assert('ZOOM_LEVELS' in MinimapCanvas,    'exports ZOOM_LEVELS');
assert('MIN_ZOOM'    in MinimapCanvas,    'exports MIN_ZOOM');
assert('MAX_ZOOM'    in MinimapCanvas,    'exports MAX_ZOOM');
assert('DEFAULT_ZOOM' in MinimapCanvas,   'exports DEFAULT_ZOOM');
assert('getZoomLevel' in MinimapCanvas,   'exports getZoomLevel');
assert('setZoomLevel' in MinimapCanvas,   'exports setZoomLevel');
assert('zoomIn'      in MinimapCanvas,    'exports zoomIn');
assert('zoomOut'     in MinimapCanvas,    'exports zoomOut');

assertEqual(typeof MinimapCanvas.ZOOM_LEVELS, 'object', 'ZOOM_LEVELS is an array/object');
assert(Array.isArray(MinimapCanvas.ZOOM_LEVELS),         'ZOOM_LEVELS is an Array');
assert(MinimapCanvas.ZOOM_LEVELS.length >= 2,            'ZOOM_LEVELS has at least 2 entries');

assertEqual(typeof MinimapCanvas.MIN_ZOOM,  'number',    'MIN_ZOOM is a number');
assertEqual(typeof MinimapCanvas.MAX_ZOOM,  'number',    'MAX_ZOOM is a number');
assertEqual(typeof MinimapCanvas.DEFAULT_ZOOM, 'number', 'DEFAULT_ZOOM is a number');

assert(MinimapCanvas.MIN_ZOOM >= 1,                      'MIN_ZOOM >= 1');
assert(MinimapCanvas.MAX_ZOOM > MinimapCanvas.MIN_ZOOM,  'MAX_ZOOM > MIN_ZOOM');
assert(MinimapCanvas.DEFAULT_ZOOM >= MinimapCanvas.MIN_ZOOM, 'DEFAULT_ZOOM >= MIN_ZOOM');
assert(MinimapCanvas.DEFAULT_ZOOM <= MinimapCanvas.MAX_ZOOM, 'DEFAULT_ZOOM <= MAX_ZOOM');

// Each zoom level entry must have gridSize (odd) and tileSize (positive)
(function () {
  var allValid = MinimapCanvas.ZOOM_LEVELS.every(function (lvl) {
    return typeof lvl.gridSize === 'number' && lvl.gridSize > 0 && lvl.gridSize % 2 === 1
        && typeof lvl.tileSize === 'number' && lvl.tileSize > 0;
  });
  assert(allValid, 'all ZOOM_LEVELS entries have valid odd gridSize and positive tileSize');
})();

// =========================================================
console.log('\n=== MinimapZoomControls: getZoomLevel / setZoomLevel ===');

// Default zoom level
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.DEFAULT_ZOOM,
    'getZoomLevel() returns DEFAULT_ZOOM after reset');
})();

// setZoomLevel returns the clamped level
(function () {
  var lvl = MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  assertEqual(lvl, MinimapCanvas.MAX_ZOOM, 'setZoomLevel(MAX_ZOOM) returns MAX_ZOOM');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// setZoomLevel clamps to MIN_ZOOM
(function () {
  var lvl = MinimapCanvas.setZoomLevel(0);
  assertEqual(lvl, MinimapCanvas.MIN_ZOOM, 'setZoomLevel(0) clamps to MIN_ZOOM');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// setZoomLevel clamps to MAX_ZOOM
(function () {
  var lvl = MinimapCanvas.setZoomLevel(999);
  assertEqual(lvl, MinimapCanvas.MAX_ZOOM, 'setZoomLevel(999) clamps to MAX_ZOOM');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// setZoomLevel handles non-numeric input by using DEFAULT_ZOOM
(function () {
  var lvl = MinimapCanvas.setZoomLevel('bad');
  assertEqual(lvl, MinimapCanvas.DEFAULT_ZOOM, 'setZoomLevel("bad") falls back to DEFAULT_ZOOM');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// getZoomLevel reflects the last setZoomLevel call
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MIN_ZOOM,
    'getZoomLevel() reflects setZoomLevel(MIN_ZOOM)');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// =========================================================
console.log('\n=== MinimapZoomControls: zoomIn() ===');

// zoomIn from default increases zoom level
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
  var c = makeCanvas();
  MinimapCanvas.zoomIn({ canvasEl: c });
  var expected = Math.min(MinimapCanvas.DEFAULT_ZOOM + 1, MinimapCanvas.MAX_ZOOM);
  assertEqual(MinimapCanvas.getZoomLevel(), expected,
    'zoomIn() from DEFAULT_ZOOM increments zoom level');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomIn returns true when draw succeeds
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  var c = makeCanvas();
  var result = MinimapCanvas.zoomIn({ canvasEl: c });
  assert(result === true, 'zoomIn() returns true when canvas draw succeeds');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomIn returns false when already at MAX_ZOOM
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  var c = makeCanvas();
  var result = MinimapCanvas.zoomIn({ canvasEl: c });
  assert(result === false, 'zoomIn() returns false when already at MAX_ZOOM');
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MAX_ZOOM,
    'zoomIn() at MAX_ZOOM does not change zoom level');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomIn redraws the canvas (ops recorded)
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  var c = makeCanvas();
  var opsBefore = c._ctx._ops.length;
  MinimapCanvas.zoomIn({ canvasEl: c });
  assert(c._ctx._ops.length > opsBefore, 'zoomIn() triggers canvas redraw');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// =========================================================
console.log('\n=== MinimapZoomControls: zoomOut() ===');

// zoomOut from default decreases zoom level
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
  var c = makeCanvas();
  MinimapCanvas.zoomOut({ canvasEl: c });
  var expected = Math.max(MinimapCanvas.DEFAULT_ZOOM - 1, MinimapCanvas.MIN_ZOOM);
  assertEqual(MinimapCanvas.getZoomLevel(), expected,
    'zoomOut() from DEFAULT_ZOOM decrements zoom level');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomOut returns true when draw succeeds
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  var c = makeCanvas();
  var result = MinimapCanvas.zoomOut({ canvasEl: c });
  assert(result === true, 'zoomOut() returns true when canvas draw succeeds');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomOut returns false when already at MIN_ZOOM
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  var c = makeCanvas();
  var result = MinimapCanvas.zoomOut({ canvasEl: c });
  assert(result === false, 'zoomOut() returns false when already at MIN_ZOOM');
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MIN_ZOOM,
    'zoomOut() at MIN_ZOOM does not change zoom level');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// zoomOut redraws the canvas (ops recorded)
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  var c = makeCanvas();
  var opsBefore = c._ctx._ops.length;
  MinimapCanvas.zoomOut({ canvasEl: c });
  assert(c._ctx._ops.length > opsBefore, 'zoomOut() triggers canvas redraw');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// =========================================================
console.log('\n=== MinimapZoomControls: zoom affects canvas size ===');

// draw() resizes canvas to match zoom level grid and tile sizes
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  var lvl = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.MIN_ZOOM - 1];
  var expectedSize = lvl.gridSize * lvl.tileSize;
  var c = makeCanvas(); // starts at default size
  MinimapCanvas.draw({ canvasEl: c });
  assertEqual(c.width,  expectedSize, 'draw() resizes canvas.width to match MIN_ZOOM grid*tile');
  assertEqual(c.height, expectedSize, 'draw() resizes canvas.height to match MIN_ZOOM grid*tile');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// draw() at MAX_ZOOM resizes canvas
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  var lvl = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.MAX_ZOOM - 1];
  var expectedSize = lvl.gridSize * lvl.tileSize;
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c });
  assertEqual(c.width,  expectedSize, 'draw() resizes canvas.width to match MAX_ZOOM grid*tile');
  assertEqual(c.height, expectedSize, 'draw() resizes canvas.height to match MAX_ZOOM grid*tile');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// getSize() returns current zoom-aware dimensions
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  var lvl = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.MIN_ZOOM - 1];
  var size = MinimapCanvas.getSize();
  assertEqual(size.width,  lvl.gridSize * lvl.tileSize, 'getSize().width matches MIN_ZOOM at zoom level 1');
  assertEqual(size.height, lvl.gridSize * lvl.tileSize, 'getSize().height matches MIN_ZOOM at zoom level 1');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// getSize() at DEFAULT_ZOOM matches original GRID_SIZE * TILE_SIZE
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
  var size = MinimapCanvas.getSize();
  assertEqual(size.width,  MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    'getSize().width at DEFAULT_ZOOM equals GRID_SIZE * TILE_SIZE');
  assertEqual(size.height, MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    'getSize().height at DEFAULT_ZOOM equals GRID_SIZE * TILE_SIZE');
})();

// =========================================================
console.log('\n=== MinimapZoomControls: zoom affects tile count rendered ===');

// At MAX_ZOOM (gridSize=5), draw renders 5*5 tiles + 1 background = 26 fillRects minimum
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MAX_ZOOM);
  MinimapCanvas.clearExplored();
  var lvl = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.MAX_ZOOM - 1];
  var expectedMin = lvl.gridSize * lvl.gridSize + 1;
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c });
  assert(c._ctx._ops.length >= expectedMin,
    'draw() at MAX_ZOOM renders gridSize*gridSize + 1 fillRects minimum');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// At MIN_ZOOM (gridSize=13), draw renders 13*13 tiles + 1 background = 170 fillRects minimum
(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.MIN_ZOOM);
  MinimapCanvas.clearExplored();
  var lvl = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.MIN_ZOOM - 1];
  var expectedMin = lvl.gridSize * lvl.gridSize + 1;
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c });
  assert(c._ctx._ops.length >= expectedMin,
    'draw() at MIN_ZOOM renders gridSize*gridSize + 1 fillRects minimum');
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// =========================================================
console.log('\n=== MinimapZoomControls: zoom sequence (in then out) ===');

(function () {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
  var c = makeCanvas();
  var startLevel = MinimapCanvas.getZoomLevel();

  // Zoom in once (if possible)
  if (startLevel < MinimapCanvas.MAX_ZOOM) {
    MinimapCanvas.zoomIn({ canvasEl: c });
    assertEqual(MinimapCanvas.getZoomLevel(), startLevel + 1,
      'zoom sequence: zoomIn increments level');

    // Zoom back out
    MinimapCanvas.zoomOut({ canvasEl: c });
    assertEqual(MinimapCanvas.getZoomLevel(), startLevel,
      'zoom sequence: zoomOut returns to original level');
  } else {
    // If already at max, zoom out then back in
    MinimapCanvas.zoomOut({ canvasEl: c });
    assertEqual(MinimapCanvas.getZoomLevel(), startLevel - 1,
      'zoom sequence: zoomOut decrements level');
    MinimapCanvas.zoomIn({ canvasEl: c });
    assertEqual(MinimapCanvas.getZoomLevel(), startLevel,
      'zoom sequence: zoomIn returns to original level');
  }

  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
})();

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
