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
  var ctx = {
    fillStyle: '',
    fillRect: function () {},
    _ops: []
  };
  return ctx;
}

function makeCanvas() {
  var ctx = makeCtx();
  return {
    id: MinimapCanvas.CANVAS_ID,
    width:  MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    height: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    style: {},
    getContext: function () { return ctx; },
    _ctx: ctx
  };
}

function makeDoc(canvasEl) {
  return {
    getElementById: function (id) {
      return id === MinimapCanvas.CANVAS_ID ? (canvasEl || null) : null;
    },
    createElement: function () {
      return makeCanvas();
    }
  };
}

// Reset zoom before each section
function resetZoom() {
  MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
}

// =========================================================
console.log('\n=== MinimapMobileOptimization: exported constants ===');

assert('MOBILE_BREAKPOINT'      in MinimapCanvas, 'exports MOBILE_BREAKPOINT');
assert('MOBILE_ZOOM_LEVEL'      in MinimapCanvas, 'exports MOBILE_ZOOM_LEVEL');
assert('getResponsiveZoomLevel' in MinimapCanvas, 'exports getResponsiveZoomLevel');
assert('applyMobileOptimization' in MinimapCanvas, 'exports applyMobileOptimization');

assertEqual(typeof MinimapCanvas.MOBILE_BREAKPOINT, 'number', 'MOBILE_BREAKPOINT is a number');
assert(MinimapCanvas.MOBILE_BREAKPOINT > 0,                   'MOBILE_BREAKPOINT is positive');

assertEqual(typeof MinimapCanvas.MOBILE_ZOOM_LEVEL, 'number', 'MOBILE_ZOOM_LEVEL is a number');
assert(MinimapCanvas.MOBILE_ZOOM_LEVEL >= MinimapCanvas.MIN_ZOOM, 'MOBILE_ZOOM_LEVEL >= MIN_ZOOM');
assert(MinimapCanvas.MOBILE_ZOOM_LEVEL <= MinimapCanvas.MAX_ZOOM, 'MOBILE_ZOOM_LEVEL <= MAX_ZOOM');

// =========================================================
console.log('\n=== MinimapMobileOptimization: getResponsiveZoomLevel() ===');

// Small screen returns MOBILE_ZOOM_LEVEL
(function () {
  resetZoom();
  var level = MinimapCanvas.getResponsiveZoomLevel(320);
  assertEqual(level, MinimapCanvas.MOBILE_ZOOM_LEVEL,
    'getResponsiveZoomLevel(320) returns MOBILE_ZOOM_LEVEL');
})();

// Exactly at breakpoint returns MOBILE_ZOOM_LEVEL
(function () {
  var level = MinimapCanvas.getResponsiveZoomLevel(MinimapCanvas.MOBILE_BREAKPOINT);
  assertEqual(level, MinimapCanvas.MOBILE_ZOOM_LEVEL,
    'getResponsiveZoomLevel(MOBILE_BREAKPOINT) returns MOBILE_ZOOM_LEVEL');
})();

// Large screen returns DEFAULT_ZOOM
(function () {
  var level = MinimapCanvas.getResponsiveZoomLevel(1024);
  assertEqual(level, MinimapCanvas.DEFAULT_ZOOM,
    'getResponsiveZoomLevel(1024) returns DEFAULT_ZOOM');
})();

// Just above breakpoint returns DEFAULT_ZOOM
(function () {
  var level = MinimapCanvas.getResponsiveZoomLevel(MinimapCanvas.MOBILE_BREAKPOINT + 1);
  assertEqual(level, MinimapCanvas.DEFAULT_ZOOM,
    'getResponsiveZoomLevel(MOBILE_BREAKPOINT + 1) returns DEFAULT_ZOOM');
})();

// Zero or negative screenWidth returns DEFAULT_ZOOM (safe fallback)
(function () {
  var level = MinimapCanvas.getResponsiveZoomLevel(0);
  assertEqual(level, MinimapCanvas.DEFAULT_ZOOM,
    'getResponsiveZoomLevel(0) returns DEFAULT_ZOOM (fallback)');
})();

// Non-numeric input returns DEFAULT_ZOOM
(function () {
  var level = MinimapCanvas.getResponsiveZoomLevel('mobile');
  assertEqual(level, MinimapCanvas.DEFAULT_ZOOM,
    'getResponsiveZoomLevel("mobile") returns DEFAULT_ZOOM (fallback)');
})();

// =========================================================
console.log('\n=== MinimapMobileOptimization: applyMobileOptimization() ===');

// Small screen sets zoom to MOBILE_ZOOM_LEVEL
(function () {
  resetZoom();
  var c = makeCanvas();
  var level = MinimapCanvas.applyMobileOptimization({ canvasEl: c, screenWidth: 375 });
  assertEqual(level, MinimapCanvas.MOBILE_ZOOM_LEVEL,
    'applyMobileOptimization(375) returns MOBILE_ZOOM_LEVEL');
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.MOBILE_ZOOM_LEVEL,
    'applyMobileOptimization(375) sets zoom to MOBILE_ZOOM_LEVEL');
  resetZoom();
})();

// Large screen sets zoom to DEFAULT_ZOOM
(function () {
  resetZoom();
  var c = makeCanvas();
  var level = MinimapCanvas.applyMobileOptimization({ canvasEl: c, screenWidth: 1280 });
  assertEqual(level, MinimapCanvas.DEFAULT_ZOOM,
    'applyMobileOptimization(1280) returns DEFAULT_ZOOM');
  assertEqual(MinimapCanvas.getZoomLevel(), MinimapCanvas.DEFAULT_ZOOM,
    'applyMobileOptimization(1280) sets zoom to DEFAULT_ZOOM');
  resetZoom();
})();

// Sets max-width: 100% on canvas style
(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.applyMobileOptimization({ canvasEl: c, screenWidth: 375 });
  assertEqual(c.style.maxWidth, '100%',
    'applyMobileOptimization() sets canvas.style.maxWidth to "100%"');
  resetZoom();
})();

// Sets box-sizing: border-box on canvas style
(function () {
  resetZoom();
  var c = makeCanvas();
  MinimapCanvas.applyMobileOptimization({ canvasEl: c, screenWidth: 375 });
  assertEqual(c.style.boxSizing, 'border-box',
    'applyMobileOptimization() sets canvas.style.boxSizing to "border-box"');
  resetZoom();
})();

// Works when no canvas element found (graceful - still returns zoom level)
(function () {
  resetZoom();
  var level = MinimapCanvas.applyMobileOptimization({ document: makeDoc(null), screenWidth: 375 });
  assertEqual(level, MinimapCanvas.MOBILE_ZOOM_LEVEL,
    'applyMobileOptimization() returns zoom level even when canvas not found');
  resetZoom();
})();

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
