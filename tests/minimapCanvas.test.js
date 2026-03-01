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
    clearRect: function (x, y, w, h) {
      ops.push({ op: 'clearRect', x: x, y: y, w: w, h: h });
    },
    _ops: ops
  };
  return ctx;
}

function makeCanvas(withCtx) {
  var ctx = withCtx !== false ? makeCtx() : null;
  var canvas = {
    id: '',
    width: 0,
    height: 0,
    style: { cssText: '' },
    getContext: function (type) {
      canvas._contextType = type;
      return ctx;
    },
    _ctx: ctx
  };
  return canvas;
}

function makeContainer() {
  var appended = [];
  return {
    id: '',
    innerHTML: '',
    appendChild: function (el) { appended.push(el); },
    _appended: appended
  };
}

function makeDoc(canvasEl, containerEl) {
  var createdEls = [];
  var doc = {
    body: { appendChild: function (el) {} },
    getElementById: function (id) {
      if (id === MinimapCanvas.CANVAS_ID    && canvasEl    !== undefined) return canvasEl;
      if (id === MinimapCanvas.CONTAINER_ID && containerEl !== undefined) return containerEl;
      return null;
    },
    createElement: function (tag) {
      var el = makeCanvas();
      el._tag = tag;
      createdEls.push(el);
      return el;
    },
    _createdEls: createdEls
  };
  return doc;
}

// =========================================================
// Test suite
// =========================================================

console.log('\n=== MinimapCanvas: module constants ===');

assertEqual(MinimapCanvas.CANVAS_ID,    'minimap-canvas',           'CANVAS_ID is minimap-canvas');
assertEqual(MinimapCanvas.CONTAINER_ID, 'minimap-canvas-container', 'CONTAINER_ID is minimap-canvas-container');
assertEqual(typeof MinimapCanvas.GRID_SIZE, 'number',               'GRID_SIZE is a number');
assert(MinimapCanvas.GRID_SIZE >= 5,                                 'GRID_SIZE >= 5 (enough to center player)');
assert(MinimapCanvas.GRID_SIZE % 2 === 1,                           'GRID_SIZE is odd (player centered)');
assertEqual(typeof MinimapCanvas.TILE_SIZE, 'number',               'TILE_SIZE is a number');
assert(MinimapCanvas.TILE_SIZE > 0,                                  'TILE_SIZE > 0');
assertEqual(typeof MinimapCanvas.COLOR_PLAYER, 'string',            'COLOR_PLAYER is a string');
assertEqual(typeof MinimapCanvas.COLOR_NEAR,   'string',            'COLOR_NEAR is a string');
assertEqual(typeof MinimapCanvas.COLOR_MEDIUM, 'string',            'COLOR_MEDIUM is a string');
assertEqual(typeof MinimapCanvas.COLOR_EXPLORED, 'string',          'COLOR_EXPLORED is a string');
assertEqual(typeof MinimapCanvas.COLOR_FOG,    'string',            'COLOR_FOG is a string');
assertEqual(typeof MinimapCanvas.COLOR_BG,     'string',            'COLOR_BG is a string');

console.log('\n=== MinimapCanvas: getSize() ===');

var size = MinimapCanvas.getSize();
assert(size && typeof size === 'object',                            'getSize() returns an object');
assertEqual(size.width,  MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE, 'getSize().width = GRID_SIZE * TILE_SIZE');
assertEqual(size.height, MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE, 'getSize().height = GRID_SIZE * TILE_SIZE');

console.log('\n=== MinimapCanvas: _getCanvas() ===');

var injectedCanvas = makeCanvas();
var result = MinimapCanvas._getCanvas({ canvasEl: injectedCanvas });
assert(result === injectedCanvas,                                   '_getCanvas returns injected canvasEl');

var docWithCanvas = makeDoc(injectedCanvas);
var result2 = MinimapCanvas._getCanvas({ document: docWithCanvas });
assert(result2 === injectedCanvas,                                  '_getCanvas finds canvas by id via document');

var result3 = MinimapCanvas._getCanvas({ document: makeDoc() });
assert(result3 === null,                                            '_getCanvas returns null when not found');

var result4 = MinimapCanvas._getCanvas({});
assert(result4 === null || typeof result4 !== 'undefined',          '_getCanvas with empty options does not throw');

console.log('\n=== MinimapCanvas: _getContainer() ===');

var injectedContainer = makeContainer();
var cResult = MinimapCanvas._getContainer({ containerEl: injectedContainer });
assert(cResult === injectedContainer,                               '_getContainer returns injected containerEl');

var docWithContainer = makeDoc(undefined, injectedContainer);
var cResult2 = MinimapCanvas._getContainer({ document: docWithContainer });
assert(cResult2 === injectedContainer,                              '_getContainer finds container by id via document');

var cResult3 = MinimapCanvas._getContainer({ document: makeDoc() });
assert(cResult3 === null,                                           '_getContainer returns null when not found');

console.log('\n=== MinimapCanvas: init() ===');

// init with no document → returns null
var r = MinimapCanvas.init({ document: null });
assert(r === null,                                                   'init() returns null when document is null');

// init creates canvas, sets id, size, style
var container1 = makeContainer();
var doc1 = makeDoc(undefined, container1);
var canvas1 = MinimapCanvas.init({ document: doc1, containerEl: container1 });
assert(canvas1 !== null,                                            'init() returns non-null canvas');
assert(doc1._createdEls.length >= 1,                               'init() called createElement');
assertEqual(canvas1.id, MinimapCanvas.CANVAS_ID,                   'canvas id set to CANVAS_ID');
assertEqual(canvas1.width,  MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE, 'canvas.width = GRID_SIZE * TILE_SIZE');
assertEqual(canvas1.height, MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE, 'canvas.height = GRID_SIZE * TILE_SIZE');
assert(canvas1.style.cssText.indexOf('display:block') !== -1,      'canvas style includes display:block');
assert(canvas1.style.cssText.indexOf('image-rendering:pixelated') !== -1, 'canvas style includes image-rendering:pixelated');

// init appends canvas to container
assert(container1._appended.length >= 1,                           'init() appended canvas to container');
assert(container1._appended[container1._appended.length - 1] === canvas1, 'init() appended the created canvas element');

// init clears container innerHTML before appending
assertEqual(container1.innerHTML, '',                               'init() cleared container innerHTML');

// init returns existing canvas if already present
var existingCanvas = makeCanvas();
existingCanvas.id = MinimapCanvas.CANVAS_ID;
var doc2 = makeDoc(existingCanvas);
var r2 = MinimapCanvas.init({ document: doc2 });
assert(r2 === existingCanvas,                                       'init() returns existing canvas without re-creating');
assertEqual(doc2._createdEls.length, 0,                             'init() does not call createElement if canvas exists');

// init without container: canvas created but not appended anywhere
var doc3 = makeDoc();
var r3 = MinimapCanvas.init({ document: doc3 });
assert(r3 !== null,                                                  'init() succeeds without container');
assertEqual(r3.id, MinimapCanvas.CANVAS_ID,                         'canvas id set when no container');

console.log('\n=== MinimapCanvas: draw() ===');

// draw returns false with no canvas
var drawResult = MinimapCanvas.draw({ document: makeDoc() });
assert(drawResult === false,                                         'draw() returns false when canvas not found');

// draw with canvas that has no getContext → returns false
var noCtxCanvas = { id: MinimapCanvas.CANVAS_ID, width: 144, height: 144, style: {} };
var drawResult2 = MinimapCanvas.draw({ canvasEl: noCtxCanvas });
assert(drawResult2 === false,                                        'draw() returns false when getContext unavailable');

// draw with canvas that has getContext returning null → returns false
var nullCtxCanvas = makeCanvas();
nullCtxCanvas.getContext = function() { return null; };
var drawResult3 = MinimapCanvas.draw({ canvasEl: nullCtxCanvas });
assert(drawResult3 === false,                                        'draw() returns false when ctx is null');

// draw with valid canvas and context → returns true
var validCanvas = makeCanvas();
var drawResult4 = MinimapCanvas.draw({ canvasEl: validCanvas });
assert(drawResult4 === true,                                         'draw() returns true with valid canvas');

// draw calls getContext('2d')
assertEqual(validCanvas._contextType, '2d',                         "draw() calls getContext('2d')");

// draw calls fillRect at least GRID_SIZE*GRID_SIZE + 1 times (background + tiles)
var totalExpected = MinimapCanvas.GRID_SIZE * MinimapCanvas.GRID_SIZE + 1; // +1 for background
assert(validCanvas._ctx._ops.length >= totalExpected,              'draw() calls fillRect for background + all tiles');

// draw uses COLOR_PLAYER for center tile
(function () {
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  // Center tile fillRect: col=center, row=center → x=center*tw, y=center*tw
  var playerOp = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === center * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_PLAYER;
  });
  assert(playerOp.length >= 1,                                      'draw() fills center tile with COLOR_PLAYER');
})();

// draw uses COLOR_NEAR for dist=1 tiles (requires tile to be explored)
(function () {
  MinimapCanvas.clearExplored();
  // Mark the world coord that maps to dist=1 when player is at (5,5)
  // col=center+1, row=center → worldX=5+1=6, worldY=5+0=5
  MinimapCanvas.markExplored(6, 5);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 5, playerY: 5 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  // Adjacent tile (col=center+1, row=center) has Chebyshev dist=1
  var adjOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 1) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_NEAR;
  });
  assert(adjOps.length >= 1,                                        'draw() fills dist=1 explored tiles with COLOR_NEAR');
})();

// draw uses COLOR_MEDIUM for dist=2 tiles (requires tile to be explored)
(function () {
  MinimapCanvas.clearExplored();
  // col=center+2, row=center → worldX=5+2=7, worldY=5+0=5
  MinimapCanvas.markExplored(7, 5);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 5, playerY: 5 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  // Tile at (col=center+2, row=center) has Chebyshev dist=2
  var medOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 2) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_MEDIUM;
  });
  assert(medOps.length >= 1,                                        'draw() fills dist=2 explored tiles with COLOR_MEDIUM');
})();

// draw background fill (first fillRect is background)
(function () {
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c });
  var bgOp = c._ctx._ops.find(function (op) { return op.op === 'fillRect' && op.color === MinimapCanvas.COLOR_BG; });
  assert(bgOp !== undefined,                                         'draw() fills background with COLOR_BG');
  assert(bgOp && bgOp.x === 0 && bgOp.y === 0,                     'background fillRect starts at (0,0)');
})();

// draw with playerX/playerY defaults to 0 when omitted
(function () {
  var c = makeCanvas();
  var res = MinimapCanvas.draw({ canvasEl: c });
  assert(res === true,                                               'draw() works with no playerX/playerY (defaults to 0)');
})();

// draw tile fill uses 1px gap (tw-1 wide, th-1 tall)
(function () {
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var tw = MinimapCanvas.TILE_SIZE;
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  // Any non-background tile should have w = tw-1, h = tw-1
  var tileOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect' && !(op.x === 0 && op.y === 0 && op.w === c.width);
  });
  var allHaveGap = tileOps.every(function (op) { return op.w === tw - 1 && op.h === tw - 1; });
  assert(allHaveGap,                                                 'draw() renders tiles with 1px gap (w=TILE_SIZE-1, h=TILE_SIZE-1)');
})();

// draw renders coordinate label using fillText when supported
(function () {
  var fillTexts = [];
  var c = makeCanvas();
  c._ctx.font = '';
  c._ctx.textAlign = '';
  c._ctx.textBaseline = '';
  c._ctx.fillText = function (text, x, y) {
    fillTexts.push({ text: text, x: x, y: y, color: c._ctx.fillStyle });
  };
  MinimapCanvas.draw({ canvasEl: c, playerX: 7, playerY: 13 });
  assert(fillTexts.length >= 1,                                     'draw() calls fillText for coordinate label');
  assert(fillTexts.some(function (ft) { return ft.text === '7, 13'; }), 'draw() fillText renders "playerX, playerY"');
})();

// draw falls back gracefully when fillText is absent (minimal ctx stub)
(function () {
  var c = makeCanvas(); // makeCtx() has no fillText
  var res = MinimapCanvas.draw({ canvasEl: c, playerX: 3, playerY: 9 });
  assert(res === true,                                               'draw() returns true even when ctx has no fillText');
})();

// =========================================================
console.log('\n=== MinimapCanvas: getCurrentPosition() / updatePosition() ===');

// getCurrentPosition returns {x, y}
(function () {
  var pos = MinimapCanvas.getCurrentPosition();
  assert(pos && typeof pos === 'object',                            'getCurrentPosition() returns an object');
  assert('x' in pos && 'y' in pos,                                 'getCurrentPosition() has x and y properties');
})();

// updatePosition stores and retrieves position
(function () {
  var c = makeCanvas();
  MinimapCanvas.updatePosition(42, 99, { canvasEl: c });
  var pos = MinimapCanvas.getCurrentPosition();
  assertEqual(pos.x, 42,                                            'updatePosition() stores x');
  assertEqual(pos.y, 99,                                            'updatePosition() stores y');
})();

// updatePosition redraws the canvas
(function () {
  var c = makeCanvas();
  var opsBefore = c._ctx._ops.length;
  MinimapCanvas.updatePosition(1, 2, { canvasEl: c });
  assert(c._ctx._ops.length > opsBefore,                           'updatePosition() triggers canvas redraw');
})();

// updatePosition updates coordsEl.textContent
(function () {
  var c = makeCanvas();
  var coordsEl = { textContent: '' };
  MinimapCanvas.updatePosition(5, 10, { canvasEl: c, coordsEl: coordsEl });
  assertEqual(coordsEl.textContent, '5, 10',                        'updatePosition() sets coordsEl.textContent to "x, y"');
})();

// updatePosition handles missing coordsEl gracefully
(function () {
  var c = makeCanvas();
  var res = MinimapCanvas.updatePosition(3, 7, { canvasEl: c, coordsEl: null });
  assert(res === true,                                               'updatePosition() returns true when coordsEl is null');
})();

// updatePosition coerces non-numeric input to 0
(function () {
  var c = makeCanvas();
  MinimapCanvas.updatePosition('abc', undefined, { canvasEl: c });
  var pos = MinimapCanvas.getCurrentPosition();
  assertEqual(pos.x, 0,                                             'updatePosition() coerces non-numeric x to 0');
  assertEqual(pos.y, 0,                                             'updatePosition() coerces non-numeric y to 0');
})();

// _getCoordsEl tests
console.log('\n=== MinimapCanvas: _getCoordsEl() ===');

(function () {
  var injected = { id: MinimapCanvas.COORDS_ID, textContent: '' };
  var r = MinimapCanvas._getCoordsEl({ coordsEl: injected });
  assert(r === injected,                                             '_getCoordsEl returns injected coordsEl');
})();

(function () {
  var el = { textContent: '' };
  var doc = {
    getElementById: function (id) {
      return id === MinimapCanvas.COORDS_ID ? el : null;
    }
  };
  var r = MinimapCanvas._getCoordsEl({ document: doc });
  assert(r === el,                                                   '_getCoordsEl finds element by id via document');
})();

(function () {
  var r = MinimapCanvas._getCoordsEl({ document: makeDoc() });
  assert(r === null,                                                 '_getCoordsEl returns null when not found');
})();

// COORDS_ID constant
assertEqual(MinimapCanvas.COORDS_ID, 'minimap-coords',              'COORDS_ID is minimap-coords');

// COLOR_COORDS_TEXT constant
assertEqual(typeof MinimapCanvas.COLOR_COORDS_TEXT, 'string',       'COLOR_COORDS_TEXT is a string');

// API surface completeness
console.log('\n=== MinimapCanvas: API surface ===');
['CANVAS_ID', 'CONTAINER_ID', 'COORDS_ID', 'GRID_SIZE', 'TILE_SIZE',
 'COLOR_PLAYER', 'COLOR_NEAR', 'COLOR_MEDIUM', 'COLOR_EXPLORED', 'COLOR_FOG', 'COLOR_BG', 'COLOR_COORDS_TEXT',
 '_getCanvas', '_getContainer', '_getCoordsEl', 'init', 'draw',
 'markExplored', 'getExplored', 'clearExplored',
 'updatePosition', 'getCurrentPosition', 'getSize'
].forEach(function (key) {
  assert(key in MinimapCanvas, 'exports ' + key);
});

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
