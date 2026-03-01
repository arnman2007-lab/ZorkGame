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
    _ops: []
  };
}

function makeCanvas() {
  var listeners = {};
  var canvas = {
    id: MinimapCanvas.CANVAS_ID,
    width: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    height: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    style: { cssText: '', cursor: '' },
    getContext: function () { return makeCtx(); },
    addEventListener: function (type, fn) { listeners[type] = fn; },
    removeEventListener: function (type, fn) {
      if (listeners[type] === fn) delete listeners[type];
    },
    _fire: function (type, event) {
      if (listeners[type]) listeners[type](event);
    },
    _listeners: listeners
  };
  return canvas;
}

// Helper: compute the center pixel of a tile at (col, row)
function tileCenterPixel(col, row) {
  var tw = MinimapCanvas.TILE_SIZE;
  return {
    x: col * tw + Math.floor(tw / 2),
    y: row * tw + Math.floor(tw / 2)
  };
}

// =========================================================

console.log('\n=== MinimapCanvas: _tileClickToDirection() ===');

var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
var tw = MinimapCanvas.TILE_SIZE;

// Center tile → null
(function () {
  var px = tileCenterPixel(center, center);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), null,
    '_tileClickToDirection: center tile returns null');
})();

// Direct north: col=center, row=center-1
(function () {
  var px = tileCenterPixel(center, center - 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'n',
    '_tileClickToDirection: (center, center-1) → n');
})();

// Direct south: col=center, row=center+1
(function () {
  var px = tileCenterPixel(center, center + 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 's',
    '_tileClickToDirection: (center, center+1) → s');
})();

// Direct west: col=center-1, row=center
(function () {
  var px = tileCenterPixel(center - 1, center);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'w',
    '_tileClickToDirection: (center-1, center) → w');
})();

// Direct east: col=center+1, row=center
(function () {
  var px = tileCenterPixel(center + 1, center);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'e',
    '_tileClickToDirection: (center+1, center) → e');
})();

// Northwest diagonal: col=center-1, row=center-1
(function () {
  var px = tileCenterPixel(center - 1, center - 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'nw',
    '_tileClickToDirection: (center-1, center-1) → nw');
})();

// Northeast diagonal: col=center+1, row=center-1
(function () {
  var px = tileCenterPixel(center + 1, center - 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'ne',
    '_tileClickToDirection: (center+1, center-1) → ne');
})();

// Southwest diagonal: col=center-1, row=center+1
(function () {
  var px = tileCenterPixel(center - 1, center + 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'sw',
    '_tileClickToDirection: (center-1, center+1) → sw');
})();

// Southeast diagonal: col=center+1, row=center+1
(function () {
  var px = tileCenterPixel(center + 1, center + 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'se',
    '_tileClickToDirection: (center+1, center+1) → se');
})();

// Far north tile (col=center, row=0): still returns 'n'
(function () {
  var px = tileCenterPixel(center, 0);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'n',
    '_tileClickToDirection: far north tile (row=0) still returns n');
})();

// Far east tile (col=GRID_SIZE-1, row=center): still returns 'e'
(function () {
  var px = tileCenterPixel(MinimapCanvas.GRID_SIZE - 1, center);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'e',
    '_tileClickToDirection: far east tile (col=GRID_SIZE-1) still returns e');
})();

// Far northwest corner: col=0, row=0
(function () {
  var px = tileCenterPixel(0, 0);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'nw',
    '_tileClickToDirection: corner tile (0,0) → nw');
})();

// Far southeast corner: col=GRID_SIZE-1, row=GRID_SIZE-1
(function () {
  var px = tileCenterPixel(MinimapCanvas.GRID_SIZE - 1, MinimapCanvas.GRID_SIZE - 1);
  assertEqual(MinimapCanvas._tileClickToDirection(px.x, px.y), 'se',
    '_tileClickToDirection: corner tile (GRID_SIZE-1,GRID_SIZE-1) → se');
})();

// Pixel at exact tile boundary (left edge of east tile)
(function () {
  var px = center * tw; // left edge of east adjacent tile
  var py = center * tw + Math.floor(tw / 2); // center row
  // col = center, but need col=center+1 for 'e'. Left edge of east tile = (center+1)*tw
  var pxEast = (center + 1) * tw;
  assertEqual(MinimapCanvas._tileClickToDirection(pxEast, py), 'e',
    '_tileClickToDirection: left edge of east tile returns e');
})();

// =========================================================
console.log('\n=== MinimapCanvas: attachClickHandler() ===');

// attachClickHandler returns false when canvas is null
(function () {
  var result = MinimapCanvas.attachClickHandler({ canvasEl: null });
  assert(result === false, 'attachClickHandler: returns false when canvasEl is null');
})();

// attachClickHandler returns false when canvas has no addEventListener
(function () {
  var noListenerCanvas = { id: MinimapCanvas.CANVAS_ID, style: {} };
  var result = MinimapCanvas.attachClickHandler({ canvasEl: noListenerCanvas });
  assert(result === false, 'attachClickHandler: returns false when canvas lacks addEventListener');
})();

// attachClickHandler returns true with valid canvas
(function () {
  var c = makeCanvas();
  var result = MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function () {} });
  assert(result === true, 'attachClickHandler: returns true with valid canvas');
})();

// attachClickHandler attaches 'click' event listener
(function () {
  var c = makeCanvas();
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function () {} });
  assert('click' in c._listeners, 'attachClickHandler: attaches a click listener to canvas');
})();

// attachClickHandler sets cursor:pointer on canvas style
(function () {
  var c = makeCanvas();
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function () {} });
  assertEqual(c.style.cursor, 'pointer', 'attachClickHandler: sets canvas cursor to pointer');
})();

// Clicking north tile calls onMove('n')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center, center - 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved.length, 1, 'click north tile: onMove called once');
  assertEqual(moved[0], 'n', 'click north tile: direction is n');
})();

// Clicking south tile calls onMove('s')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center, center + 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 's', 'click south tile: direction is s');
})();

// Clicking west tile calls onMove('w')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center - 1, center);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'w', 'click west tile: direction is w');
})();

// Clicking east tile calls onMove('e')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center + 1, center);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'e', 'click east tile: direction is e');
})();

// Clicking northeast tile calls onMove('ne')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center + 1, center - 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'ne', 'click northeast tile: direction is ne');
})();

// Clicking northwest tile calls onMove('nw')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center - 1, center - 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'nw', 'click northwest tile: direction is nw');
})();

// Clicking southeast tile calls onMove('se')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center + 1, center + 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'se', 'click southeast tile: direction is se');
})();

// Clicking southwest tile calls onMove('sw')
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center - 1, center + 1);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'sw', 'click southwest tile: direction is sw');
})();

// Clicking center tile does NOT call onMove
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center, center);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved.length, 0, 'click center tile: onMove is NOT called');
})();

// Clicking without onMove does not throw
(function () {
  var c = makeCanvas();
  MinimapCanvas.attachClickHandler({ canvasEl: c }); // no onMove
  var px = tileCenterPixel(center + 1, center);
  var threw = false;
  try { c._fire('click', { offsetX: px.x, offsetY: px.y }); }
  catch (e) { threw = true; }
  assert(!threw, 'attachClickHandler: clicking without onMove does not throw');
})();

// Clicking far tile (dist=4) still returns correct direction
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  var px = tileCenterPixel(center, 0); // far north
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved[0], 'n', 'click far north tile (row=0): direction is n');
})();

// Event with offsetX=0, offsetY=0 maps correctly (top-left corner → nw)
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  c._fire('click', { offsetX: 0, offsetY: 0 });
  assertEqual(moved[0], 'nw', 'click at (0,0) pixel → nw');
})();

// =========================================================
console.log('\n=== MinimapCanvas: detachClickHandler() ===');

// detachClickHandler returns false when no handler attached
(function () {
  // First detach any existing handler
  var c = makeCanvas();
  MinimapCanvas.detachClickHandler({ canvasEl: c });
  // Now call again – no handler registered
  var result = MinimapCanvas.detachClickHandler({ canvasEl: c });
  assert(result === false, 'detachClickHandler: returns false when no handler is attached');
})();

// detachClickHandler returns true when handler was attached
(function () {
  var c = makeCanvas();
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function () {} });
  var result = MinimapCanvas.detachClickHandler({ canvasEl: c });
  assert(result === true, 'detachClickHandler: returns true after removing attached handler');
})();

// detachClickHandler removes the listener (click no longer fires onMove)
(function () {
  var c = makeCanvas();
  var moved = [];
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function (d) { moved.push(d); } });
  MinimapCanvas.detachClickHandler({ canvasEl: c });
  var px = tileCenterPixel(center + 1, center);
  c._fire('click', { offsetX: px.x, offsetY: px.y });
  assertEqual(moved.length, 0, 'detachClickHandler: after detach, click no longer calls onMove');
})();

// detachClickHandler clears cursor style
(function () {
  var c = makeCanvas();
  MinimapCanvas.attachClickHandler({ canvasEl: c, onMove: function () {} });
  MinimapCanvas.detachClickHandler({ canvasEl: c });
  assertEqual(c.style.cursor, '', 'detachClickHandler: resets canvas cursor style to empty string');
})();

// =========================================================
console.log('\n=== MinimapCanvas: API surface includes new methods ===');

['_tileClickToDirection', 'attachClickHandler', 'detachClickHandler'].forEach(function (key) {
  assert(key in MinimapCanvas, 'exports ' + key);
});

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
