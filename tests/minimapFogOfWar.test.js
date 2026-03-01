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
    id: '',
    width: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    height: MinimapCanvas.GRID_SIZE * MinimapCanvas.TILE_SIZE,
    style: { cssText: '' },
    getContext: function () { return ctx; },
    _ctx: ctx
  };
  return canvas;
}

// =========================================================
// Tests
// =========================================================

console.log('\n=== MinimapFogOfWar: markExplored / getExplored / clearExplored ===');

// clearExplored resets state
(function () {
  MinimapCanvas.markExplored(1, 2);
  MinimapCanvas.clearExplored();
  var explored = MinimapCanvas.getExplored();
  assert(Object.keys(explored).length === 0, 'clearExplored() removes all explored tiles');
})();

// markExplored records a tile
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(10, 20);
  var explored = MinimapCanvas.getExplored();
  assert('10,20' in explored, 'markExplored(10, 20) records key "10,20"');
})();

// markExplored multiple tiles
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(0, 0);
  MinimapCanvas.markExplored(5, 3);
  MinimapCanvas.markExplored(-1, -2);
  var explored = MinimapCanvas.getExplored();
  assert('0,0' in explored,    'markExplored records (0,0)');
  assert('5,3' in explored,    'markExplored records (5,3)');
  assert('-1,-2' in explored,  'markExplored records negative coords (-1,-2)');
  assertEqual(Object.keys(explored).length, 3, 'three distinct tiles recorded');
})();

// getExplored returns a copy (mutation does not affect internal state)
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(7, 8);
  var copy = MinimapCanvas.getExplored();
  copy['99,99'] = true; // mutate copy
  var explored2 = MinimapCanvas.getExplored();
  assert(!('99,99' in explored2), 'getExplored() returns a copy – mutations do not affect internal state');
})();

// markExplored with same coord twice - no duplicate
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(3, 3);
  MinimapCanvas.markExplored(3, 3);
  assertEqual(Object.keys(MinimapCanvas.getExplored()).length, 1, 'markExplored(3,3) twice still records one entry');
})();

// markExplored coerces non-numeric to 0
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored('abc', undefined);
  var explored = MinimapCanvas.getExplored();
  assert('0,0' in explored, 'markExplored coerces non-numeric x/y to 0 → key "0,0"');
})();

// =========================================================
console.log('\n=== MinimapFogOfWar: draw() fog rendering ===');

// Unexplored tiles render as COLOR_FOG
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  // playerX=0, playerY=0, no tiles explored
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  // tile at (col=center+1, row=center) → worldX=1, worldY=0 – not explored → COLOR_FOG
  var fogOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 1) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_FOG;
  });
  assert(fogOps.length >= 1, 'draw() renders unexplored dist=1 tile as COLOR_FOG');
})();

// Unexplored dist=2 tiles render as COLOR_FOG
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var fogOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 2) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_FOG;
  });
  assert(fogOps.length >= 1, 'draw() renders unexplored dist=2 tile as COLOR_FOG');
})();

// Explored dist=1 tile renders as COLOR_NEAR
(function () {
  MinimapCanvas.clearExplored();
  // playerX=0, playerY=0; dist=1 tile at col=center+1, row=center → worldX=1, worldY=0
  MinimapCanvas.markExplored(1, 0);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var nearOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 1) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_NEAR;
  });
  assert(nearOps.length >= 1, 'draw() renders explored dist=1 tile as COLOR_NEAR');
})();

// Explored dist=2 tile renders as COLOR_MEDIUM
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(2, 0);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var medOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 2) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_MEDIUM;
  });
  assert(medOps.length >= 1, 'draw() renders explored dist=2 tile as COLOR_MEDIUM');
})();

// Explored dist=3 tile renders as COLOR_MEDIUM
(function () {
  MinimapCanvas.clearExplored();
  MinimapCanvas.markExplored(3, 0);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var medOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 3) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_MEDIUM;
  });
  assert(medOps.length >= 1, 'draw() renders explored dist=3 tile as COLOR_MEDIUM');
})();

// Explored dist=4 tile renders as COLOR_EXPLORED (outer edge)
(function () {
  MinimapCanvas.clearExplored();
  // GRID_SIZE=9, center=4; dist=4 → col=center+4=8, row=center → worldX=4
  MinimapCanvas.markExplored(4, 0);
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var expOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 4) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_EXPLORED;
  });
  assert(expOps.length >= 1, 'draw() renders explored dist=4 tile as COLOR_EXPLORED');
})();

// Center tile always renders as COLOR_PLAYER regardless of explored state
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 5, playerY: 5 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var playerOps = c._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === center * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_PLAYER;
  });
  assert(playerOps.length >= 1, 'draw() center tile is always COLOR_PLAYER even when explored is empty');
})();

// All tiles in viewport still get fillRect (fog counts as a tile render)
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c, playerX: 0, playerY: 0 });
  var totalExpected = MinimapCanvas.GRID_SIZE * MinimapCanvas.GRID_SIZE + 1; // +1 background
  assert(c._ctx._ops.length >= totalExpected,
    'draw() still calls fillRect for all tiles even when unexplored (fog tiles still painted)');
})();

// =========================================================
console.log('\n=== MinimapFogOfWar: updatePosition() auto-explores viewport ===');

// updatePosition marks all 9x9 viewport tiles as explored
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.updatePosition(10, 20, { canvasEl: c });
  var explored = MinimapCanvas.getExplored();
  var half = Math.floor(MinimapCanvas.GRID_SIZE / 2); // 4

  var allMarked = true;
  for (var dy = -half; dy <= half; dy++) {
    for (var dx = -half; dx <= half; dx++) {
      var key = (10 + dx) + ',' + (20 + dy);
      if (!(key in explored)) {
        allMarked = false;
      }
    }
  }
  assert(allMarked, 'updatePosition() marks all ' + (MinimapCanvas.GRID_SIZE * MinimapCanvas.GRID_SIZE) + ' viewport tiles as explored');
})();

// Viewport tile count equals GRID_SIZE * GRID_SIZE
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.updatePosition(0, 0, { canvasEl: c });
  var explored = MinimapCanvas.getExplored();
  var expected = MinimapCanvas.GRID_SIZE * MinimapCanvas.GRID_SIZE;
  assertEqual(Object.keys(explored).length, expected,
    'updatePosition() at (0,0) marks exactly ' + expected + ' unique tiles');
})();

// Multiple updatePosition calls accumulate explored state
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.updatePosition(0, 0, { canvasEl: c });
  var countAfterFirst = Object.keys(MinimapCanvas.getExplored()).length;
  // Move far enough that there is no overlap with previous viewport
  var halfG = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  MinimapCanvas.updatePosition(halfG * 3, 0, { canvasEl: c });
  var countAfterSecond = Object.keys(MinimapCanvas.getExplored()).length;
  assert(countAfterSecond > countAfterFirst,
    'multiple updatePosition() calls accumulate explored tiles (no overlap scenario)');
})();

// After updatePosition, explored tiles in the viewport render with proximity colors
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  MinimapCanvas.updatePosition(50, 50, { canvasEl: c });
  // Now all viewport tiles are explored; redraw and verify dist=1 tile shows COLOR_NEAR
  var c2 = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c2, playerX: 50, playerY: 50 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  var nearOps = c2._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 1) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_NEAR;
  });
  assert(nearOps.length >= 1,
    'after updatePosition(), viewport dist=1 tile renders as COLOR_NEAR');
})();

// Tiles outside explored area remain COLOR_FOG after partial exploration
(function () {
  MinimapCanvas.clearExplored();
  var c = makeCanvas();
  // Explore around (0, 0)
  MinimapCanvas.updatePosition(0, 0, { canvasEl: c });
  // Move to far-away position; viewport is now centered at (100, 100)
  // Tiles around (100,100) have NOT been explored
  var c2 = makeCanvas();
  MinimapCanvas.draw({ canvasEl: c2, playerX: 100, playerY: 100 });
  var center = Math.floor(MinimapCanvas.GRID_SIZE / 2);
  var tw = MinimapCanvas.TILE_SIZE;
  // tile at dist=1 from (100,100): worldX=101, worldY=100 – not explored → COLOR_FOG
  var fogOps = c2._ctx._ops.filter(function (op) {
    return op.op === 'fillRect'
      && op.x === (center + 1) * tw
      && op.y === center * tw
      && op.color === MinimapCanvas.COLOR_FOG;
  });
  assert(fogOps.length >= 1,
    'draw() shows COLOR_FOG for tiles outside previously explored area');
})();

// =========================================================
console.log('\n=== Results ===');
console.log('Passed:', passed, '/ Total:', passed + failed);
if (failed > 0) {
  console.error('FAILED:', failed);
  process.exit(1);
}
