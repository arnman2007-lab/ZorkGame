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
    beginPath: function () {},
    arc: function () {},
    fill: function () {},
    fillText: function () {},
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

// Reset state before tests
MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
MinimapCanvas.clearExplored();
MinimapCanvas.clearMarkers();

// =========================================================
console.log('\n=== MinimapLocationMarkers: exported constants ===');

assert(typeof MinimapCanvas.COLOR_MARKER_NPC === 'string', 'COLOR_MARKER_NPC is a string');
assert(MinimapCanvas.COLOR_MARKER_NPC.startsWith('#'), 'COLOR_MARKER_NPC starts with #');
assert(typeof MinimapCanvas.COLOR_MARKER_ITEM === 'string', 'COLOR_MARKER_ITEM is a string');
assert(MinimapCanvas.COLOR_MARKER_ITEM.startsWith('#'), 'COLOR_MARKER_ITEM starts with #');
assert(typeof MinimapCanvas.COLOR_MARKER_EXIT === 'string', 'COLOR_MARKER_EXIT is a string');
assert(MinimapCanvas.COLOR_MARKER_EXIT.startsWith('#'), 'COLOR_MARKER_EXIT starts with #');
assert(Array.isArray(MinimapCanvas.MARKER_TYPES), 'MARKER_TYPES is an array');
assert(MinimapCanvas.MARKER_TYPES.indexOf('npc') !== -1, 'MARKER_TYPES includes npc');
assert(MinimapCanvas.MARKER_TYPES.indexOf('item') !== -1, 'MARKER_TYPES includes item');
assert(MinimapCanvas.MARKER_TYPES.indexOf('exit') !== -1, 'MARKER_TYPES includes exit');

// =========================================================
console.log('\n=== MinimapLocationMarkers: API surface ===');

assert(typeof MinimapCanvas.setMarkers === 'function', 'setMarkers is a function');
assert(typeof MinimapCanvas.clearMarkers === 'function', 'clearMarkers is a function');
assert(typeof MinimapCanvas.getMarkers === 'function', 'getMarkers is a function');
assert(typeof MinimapCanvas._getMarkerDotSize === 'function', '_getMarkerDotSize is a function');
assert(typeof MinimapCanvas._drawMarkers === 'function', '_drawMarkers is a function');

// =========================================================
console.log('\n=== MinimapLocationMarkers: setMarkers and getMarkers ===');

MinimapCanvas.clearMarkers();
assertEqual(Object.keys(MinimapCanvas.getMarkers()).length, 0, 'getMarkers returns empty object initially');

MinimapCanvas.setMarkers([{ x: 5, y: 3, type: 'npc' }]);
var m = MinimapCanvas.getMarkers();
assert(m['5,3'] && m['5,3'].npc === true, 'setMarkers stores npc marker at 5,3');
assert(!m['5,3'].item, 'no item marker at 5,3');
assert(!m['5,3'].exit, 'no exit marker at 5,3');

MinimapCanvas.setMarkers([{ x: 2, y: 7, type: 'item' }, { x: 2, y: 7, type: 'exit' }]);
m = MinimapCanvas.getMarkers();
assert(m['2,7'] && m['2,7'].item === true, 'setMarkers stores item marker at 2,7');
assert(m['2,7'] && m['2,7'].exit === true, 'setMarkers stores exit marker at 2,7');
assert(!m['2,7'].npc, 'no npc marker at 2,7 when not set');

MinimapCanvas.setMarkers([{ x: 1, y: 1, type: 'npc' }, { x: 1, y: 1, type: 'item' }, { x: 1, y: 1, type: 'exit' }]);
m = MinimapCanvas.getMarkers();
assert(m['1,1'].npc && m['1,1'].item && m['1,1'].exit, 'all three types on same tile');

// setMarkers replaces previous state
MinimapCanvas.setMarkers([{ x: 9, y: 9, type: 'exit' }]);
m = MinimapCanvas.getMarkers();
assert(!m['1,1'], 'setMarkers replaces old markers (1,1 gone)');
assert(m['9,9'] && m['9,9'].exit, 'new exit marker at 9,9 after replace');

// Unknown type is ignored
MinimapCanvas.setMarkers([{ x: 3, y: 3, type: 'unknown' }, { x: 3, y: 3, type: 'npc' }]);
m = MinimapCanvas.getMarkers();
assert(m['3,3'] && m['3,3'].npc, 'known type npc stored');
assert(!m['3,3'].unknown, 'unknown type silently ignored');

// Non-array input
MinimapCanvas.setMarkers(null);
m = MinimapCanvas.getMarkers();
assertEqual(Object.keys(m).length, 0, 'setMarkers(null) clears all markers');

MinimapCanvas.setMarkers('not an array');
m = MinimapCanvas.getMarkers();
assertEqual(Object.keys(m).length, 0, 'setMarkers with non-array clears all markers');

// =========================================================
console.log('\n=== MinimapLocationMarkers: clearMarkers ===');

MinimapCanvas.setMarkers([{ x: 0, y: 0, type: 'npc' }, { x: 1, y: 1, type: 'item' }]);
MinimapCanvas.clearMarkers();
assertEqual(Object.keys(MinimapCanvas.getMarkers()).length, 0, 'clearMarkers removes all markers');

// =========================================================
console.log('\n=== MinimapLocationMarkers: getMarkers returns a copy ===');

MinimapCanvas.setMarkers([{ x: 5, y: 5, type: 'npc' }]);
var copy1 = MinimapCanvas.getMarkers();
copy1['5,5'].npc = false; // mutate the copy
var copy2 = MinimapCanvas.getMarkers();
assert(copy2['5,5'].npc === true, 'mutating getMarkers() copy does not affect internal state');
MinimapCanvas.clearMarkers();

// =========================================================
console.log('\n=== MinimapLocationMarkers: _getMarkerDotSize ===');

MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
var dotSize = MinimapCanvas._getMarkerDotSize();
assert(dotSize >= 2, '_getMarkerDotSize returns at least 2');
assert(dotSize === Math.max(2, Math.floor(MinimapCanvas.TILE_SIZE / 6)), '_getMarkerDotSize matches tile size / 6');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() renders markers on explored tiles ===');

MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
MinimapCanvas.clearExplored();
MinimapCanvas.clearMarkers();

// Player at 0,0; mark nearby tile as explored; add NPC marker
MinimapCanvas.updatePosition(0, 0, { canvasEl: makeCanvas() }); // marks viewport explored
MinimapCanvas.setMarkers([{ x: 1, y: 0, type: 'npc' }]);

var canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
var ops = canvas._ctx._ops;
var npcColorOps = ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_NPC; });
assert(npcColorOps.length > 0, 'draw() paints NPC marker color on explored tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() renders item marker ===');

MinimapCanvas.clearMarkers();
MinimapCanvas.setMarkers([{ x: 0, y: 1, type: 'item' }]);
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
ops = canvas._ctx._ops;
var itemColorOps = ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_ITEM; });
assert(itemColorOps.length > 0, 'draw() paints item marker color on explored tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() renders exit marker ===');

MinimapCanvas.clearMarkers();
MinimapCanvas.setMarkers([{ x: -1, y: 0, type: 'exit' }]);
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
ops = canvas._ctx._ops;
var exitColorOps = ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_EXIT; });
assert(exitColorOps.length > 0, 'draw() paints exit marker color on explored tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() does NOT render markers on unexplored tiles ===');

MinimapCanvas.clearExplored(); // now all tiles unexplored
MinimapCanvas.clearMarkers();
MinimapCanvas.setMarkers([{ x: 50, y: 50, type: 'npc' }]); // far tile, not explored
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
ops = canvas._ctx._ops;
var unexploredNpcOps = ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_NPC; });
assertEqual(unexploredNpcOps.length, 0, 'draw() does not paint NPC marker on unexplored tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() does NOT render markers on center (player) tile ===');

MinimapCanvas.clearExplored();
MinimapCanvas.clearMarkers();
MinimapCanvas.updatePosition(10, 10, { canvasEl: makeCanvas() });
// Set marker at player position
MinimapCanvas.setMarkers([{ x: 10, y: 10, type: 'npc' }]);
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas, playerX: 10, playerY: 10 });
ops = canvas._ctx._ops;
// Center tile should be COLOR_PLAYER, not have NPC marker drawn on top
// We verify no NPC marker rect overlaps the center tile position
var gz = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.DEFAULT_ZOOM - 1].gridSize;
var tz = MinimapCanvas.ZOOM_LEVELS[MinimapCanvas.DEFAULT_ZOOM - 1].tileSize;
var center = Math.floor(gz / 2);
var centerTileX = center * tz;
var centerTileY = center * tz;
var centerNpcMarker = ops.filter(function (op) {
  return op.color === MinimapCanvas.COLOR_MARKER_NPC &&
    op.x === centerTileX + 1 && op.y === centerTileY + 1;
});
assertEqual(centerNpcMarker.length, 0, 'draw() skips NPC marker dot on center (player) tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: draw() renders multiple marker types on same tile ===');

MinimapCanvas.clearExplored();
MinimapCanvas.clearMarkers();
MinimapCanvas.updatePosition(0, 0, { canvasEl: makeCanvas() });
MinimapCanvas.setMarkers([
  { x: 1, y: 0, type: 'npc' },
  { x: 1, y: 0, type: 'item' },
  { x: 1, y: 0, type: 'exit' }
]);
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
ops = canvas._ctx._ops;
var allThree = [
  ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_NPC; }).length > 0,
  ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_ITEM; }).length > 0,
  ops.filter(function (op) { return op.color === MinimapCanvas.COLOR_MARKER_EXIT; }).length > 0
];
assert(allThree[0] && allThree[1] && allThree[2], 'draw() renders all three marker types on same tile');

// =========================================================
console.log('\n=== MinimapLocationMarkers: markers cleared by clearMarkers() before draw ===');

MinimapCanvas.clearMarkers();
canvas = makeCanvas();
MinimapCanvas.draw({ canvasEl: canvas });
ops = canvas._ctx._ops;
var markerOps = ops.filter(function (op) {
  return op.color === MinimapCanvas.COLOR_MARKER_NPC ||
    op.color === MinimapCanvas.COLOR_MARKER_ITEM ||
    op.color === MinimapCanvas.COLOR_MARKER_EXIT;
});
assertEqual(markerOps.length, 0, 'no marker ops drawn after clearMarkers()');

// =========================================================
// Cleanup
MinimapCanvas.setZoomLevel(MinimapCanvas.DEFAULT_ZOOM);
MinimapCanvas.clearExplored();
MinimapCanvas.clearMarkers();

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) {
  process.exit(1);
}
