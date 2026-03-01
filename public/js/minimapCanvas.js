'use strict';

var MinimapCanvas = (function () {
  var CANVAS_ID    = 'minimap-canvas';
  var CONTAINER_ID = 'minimap-canvas-container';
  var GRID_SIZE    = 9;   // visible tiles per dimension (odd → player centered)
  var TILE_SIZE    = 16;  // pixels per tile on the canvas

  // Tile colors (proximity-based defaults; fog-of-war state added in next task)
  var COLOR_BG     = '#0f172a'; // slate-900 background fill
  var COLOR_PLAYER = '#f59e0b'; // amber-500
  var COLOR_NEAR   = '#334155'; // slate-700  (Chebyshev dist = 1)
  var COLOR_MEDIUM = '#1e293b'; // slate-800  (Chebyshev dist 2-3)
  var COLOR_FOG    = '#0f172a'; // slate-900  (dist >= 4, invisible against bg)

  // _getCanvas: returns canvas DOM element
  // options: { canvasEl, document }
  function _getCanvas(options) {
    if (options && options.canvasEl !== undefined) return options.canvasEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CANVAS_ID);
  }

  // _getContainer: returns the container element that canvas lives in
  // options: { containerEl, document }
  function _getContainer(options) {
    if (options && options.containerEl !== undefined) return options.containerEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // init: creates <canvas> element, injects into container, returns canvas.
  // If canvas already exists, returns existing without re-creating.
  // options: { document, containerEl }
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;

    var existing = doc.getElementById(CANVAS_ID);
    if (existing) return existing;

    var canvas = doc.createElement('canvas');
    canvas.id = CANVAS_ID;
    var px = GRID_SIZE * TILE_SIZE;
    canvas.width  = px;
    canvas.height = px;
    canvas.style.cssText = 'display:block;image-rendering:pixelated;border-radius:2px;';

    var container = _getContainer(options);
    if (container) {
      container.innerHTML = '';
      container.appendChild(canvas);
    }

    return canvas;
  }

  // draw: renders the minimap grid onto the canvas.
  // options: {
  //   canvasEl,           – inject canvas directly (for tests)
  //   document,           – inject document (for tests)
  //   playerX: number,    – world X coordinate of the player
  //   playerY: number,    – world Y coordinate of the player
  // }
  // Returns true on success, false if canvas or context unavailable.
  function draw(options) {
    var canvas = _getCanvas(options);
    if (!canvas) return false;
    var ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return false;

    var px = (options && options.playerX != null) ? Number(options.playerX) : 0;
    var py = (options && options.playerY != null) ? Number(options.playerY) : 0;
    var center = Math.floor(GRID_SIZE / 2);
    var tw = TILE_SIZE;
    var th = TILE_SIZE;

    // Background fill
    ctx.fillStyle = COLOR_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (var row = 0; row < GRID_SIZE; row++) {
      for (var col = 0; col < GRID_SIZE; col++) {
        var isCenter = col === center && row === center;
        var color;

        if (isCenter) {
          color = COLOR_PLAYER;
        } else {
          var dist = Math.max(Math.abs(col - center), Math.abs(row - center));
          if (dist <= 1) {
            color = COLOR_NEAR;
          } else if (dist <= 3) {
            color = COLOR_MEDIUM;
          } else {
            color = COLOR_FOG;
          }
        }

        ctx.fillStyle = color;
        // 1px gap between tiles for grid feel
        ctx.fillRect(col * tw, row * th, tw - 1, th - 1);
      }
    }

    return true;
  }

  // getSize: returns the canvas pixel dimensions.
  function getSize() {
    return { width: GRID_SIZE * TILE_SIZE, height: GRID_SIZE * TILE_SIZE };
  }

  return {
    CANVAS_ID:    CANVAS_ID,
    CONTAINER_ID: CONTAINER_ID,
    GRID_SIZE:    GRID_SIZE,
    TILE_SIZE:    TILE_SIZE,
    COLOR_PLAYER: COLOR_PLAYER,
    COLOR_NEAR:   COLOR_NEAR,
    COLOR_MEDIUM: COLOR_MEDIUM,
    COLOR_FOG:    COLOR_FOG,
    COLOR_BG:     COLOR_BG,
    _getCanvas:   _getCanvas,
    _getContainer: _getContainer,
    init:         init,
    draw:         draw,
    getSize:      getSize
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MinimapCanvas;
}
