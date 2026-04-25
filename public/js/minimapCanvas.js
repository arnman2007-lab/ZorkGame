'use strict';

var MinimapCanvas = (function () {
  var CANVAS_ID    = 'minimap-canvas';
  var CONTAINER_ID = 'minimap-canvas-container';
  var COORDS_ID    = 'minimap-coords';
  var GRID_SIZE    = 11;  // default visible tiles per dimension (odd → player centered)
  var TILE_SIZE    = 32;  // default pixels per tile on the canvas

  // Tile colors
  var COLOR_BG            = '#0f172a'; // slate-900 background fill
  var COLOR_PLAYER        = '#f59e0b'; // amber-500
  var COLOR_PLAYER_MARKER = '#ffffff'; // white dot drawn over player tile
  var COLOR_NEAR          = '#3d5a80'; // bright blue  (Chebyshev dist = 1, explored)
  var COLOR_MEDIUM        = '#2a4060'; // mid blue     (Chebyshev dist 2-3, explored)
  var COLOR_EXPLORED      = '#1a2d48'; // dim blue     (Chebyshev dist >= 4, explored)
  var COLOR_FOG           = '#080e18'; // near-black   (unexplored)
  var COLOR_COORDS_TEXT   = '#94a3b8'; // slate-400 – coordinate label text

  // Location marker colors
  var COLOR_MARKER_NPC      = '#06b6d4'; // cyan-500    – neutral NPC (centered diamond)
  var COLOR_MARKER_MERCHANT = '#eab308'; // yellow-500  – merchant NPC (centered diamond)
  var COLOR_MARKER_MOB      = '#ef4444'; // red-500     – hostile mob (centered diamond)
  var COLOR_MARKER_ITEM     = '#22c55e'; // green-500   – item present (top-right corner dot)
  var COLOR_MARKER_EXIT     = '#3b82f6'; // blue-500    – exit present (bottom-left corner dot)
  var COLOR_MARKER_CRATE    = '#f59e0b'; // amber-400   – loot crate (bottom-right corner dot)

  // Valid marker types
  var MARKER_TYPES = ['npc', 'merchant', 'mob', 'item', 'exit', 'crate'];

  // Zoom level configuration: each entry has gridSize (must be odd) and tileSize.
  // Level 1 = most zoomed out (many tiles, small pixels).
  // Level 2 = default.
  // Level 3 = most zoomed in (few tiles, large pixels).
  var ZOOM_LEVELS = [
    { gridSize: 15, tileSize: 24 }, // level 1: zoomed out  (15×24 = 360px)
    { gridSize: 11, tileSize: 32 }, // level 2: default     (11×32 = 352px)
    { gridSize: 7,  tileSize: 52 }  // level 3: zoomed in   (7×52  = 364px)
  ];
  var MIN_ZOOM     = 1;
  var MAX_ZOOM     = 3;
  var DEFAULT_ZOOM = 2;

  // Fog-of-war reveal radius in tiles (Chebyshev — square area, not circle).
  // Radius 2 → 5×5 square, radius 1 → 3×3 square, radius 5 → 11×11 (full viewport).
  // Can be overridden at runtime via setFowRadius() when server sends game_settings.
  var FOW_REVEAL_RADIUS = 2;

  var _zoomLevel = DEFAULT_ZOOM;

  // _getGridSize: returns current effective grid size based on zoom level
  function _getGridSize() {
    return ZOOM_LEVELS[_zoomLevel - 1].gridSize;
  }

  // _getTileSize: returns current effective tile size based on zoom level
  function _getTileSize() {
    return ZOOM_LEVELS[_zoomLevel - 1].tileSize;
  }

  // getZoomLevel: returns current zoom level (1–MAX_ZOOM)
  function getZoomLevel() {
    return _zoomLevel;
  }

  // setZoomLevel: sets zoom level, clamped to [MIN_ZOOM, MAX_ZOOM].
  // Returns the new effective zoom level.
  function setZoomLevel(level) {
    var n = Number(level);
    if (!isFinite(n)) n = DEFAULT_ZOOM;
    _zoomLevel = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(n)));
    return _zoomLevel;
  }

  // Internal position state
  var _position = { x: 0, y: 0 };

  // Explored tiles: key "x,y" → true
  var _explored = {};

  // Location markers: key "x,y" → { npc: bool, merchant: bool, item: bool, exit: bool }
  var _markers = {};

  // Mob portrait images: key "x,y" → image URL string (first mob's image at that tile)
  var _mobImages = {};

  // Loot crate images: key "x,y" → preloaded Image object (or null)
  var _crateImages = {};

  // NPC pulse animation state
  var _npcPulsePhase = 0;   // 0 = normal, 1 = larger
  var _npcPulseTimer = null;

  // Tile exit data: key "x,y" → { exits: Set, doors: Set }
  var _tileExits = {};

  // Per-tile custom colors from admin paint tool: key "x,y" → hex string
  var _tileColors = {};

  // Per-tile icons: key "x,y" → emoji string (e.g. "🌲")
  var _tileIcons = {};

  // Impassable tiles: key "x,y" → true (auto-revealed, shown through fog)
  var _tileImpassable = {};

  // Per-tile sprite URLs: key "x,y" → url string
  var _tileSprites = {};

  // Preloaded sprite image cache: url → HTMLImageElement (or 'loading'/'error')
  var _spriteCache = {};

  var COLOR_WALL = '#94a3b8'; // slate-400 – wall border on sides with no exit
  var COLOR_DOOR = '#f59e0b'; // amber-400 – door border

  // _exploredKey: returns string key for a world coordinate pair
  function _exploredKey(x, y) {
    return x + ',' + y;
  }

  // _isExplored: returns true if the world coordinate has been explored
  function _isExplored(x, y) {
    return !!_explored[_exploredKey(x, y)];
  }

  // markExplored: mark a world coordinate as explored
  function markExplored(x, y) {
    _explored[_exploredKey(Number(x) || 0, Number(y) || 0)] = true;
  }

  // getExplored: returns a shallow copy of the explored state object
  function getExplored() {
    var copy = {};
    var keys = Object.keys(_explored);
    for (var i = 0; i < keys.length; i++) {
      copy[keys[i]] = true;
    }
    return copy;
  }

  // clearExplored: reset all explored state
  function clearExplored() {
    _explored = {};
  }

  // setMarkers: replace all location markers with a new list.
  // markerList: array of { x: number, y: number, type: 'npc'|'merchant'|'item'|'exit' }
  // Unknown types are silently ignored.
  function setMarkers(markerList) {
    _markers = {};
    if (!Array.isArray(markerList)) return;
    for (var i = 0; i < markerList.length; i++) {
      var m = markerList[i];
      if (!m || MARKER_TYPES.indexOf(m.type) === -1) continue;
      var key = _exploredKey(Number(m.x) || 0, Number(m.y) || 0);
      if (!_markers[key]) _markers[key] = {};
      _markers[key][m.type] = true;
    }
    if (_hasNpcMarkers()) _startNpcPulse(); else _stopNpcPulse();
  }

  // setCrateImage: preload and store a crate image for a tile (pass null to clear).
  function setCrateImage(x, y, imageUrl) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (!imageUrl) { delete _crateImages[key]; return; }
    var img = new Image();
    img.onload = function() { _crateImages[key] = img; _redraw(); };
    img.onerror = function() { delete _crateImages[key]; };
    img.src = imageUrl;
  }

  function _removeCrateImage(x, y) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    delete _crateImages[key];
  }

  // addTileMarkers: add marker types to a specific tile without clearing others.
  // x, y: world coordinates. types: array of marker type strings.
  function addTileMarkers(x, y, types) {
    if (!Array.isArray(types) || types.length === 0) return;
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (!_markers[key]) _markers[key] = {};
    for (var i = 0; i < types.length; i++) {
      if (MARKER_TYPES.indexOf(types[i]) !== -1) {
        _markers[key][types[i]] = true;
      }
    }
    if (_hasNpcMarkers()) _startNpcPulse();
  }

  // removeTileMarker: remove a single marker type from a specific tile.
  function removeTileMarker(x, y, type) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (_markers[key]) {
      delete _markers[key][type];
      if (Object.keys(_markers[key]).length === 0) delete _markers[key];
    }
  }

  // clearMarkerType: remove a specific marker type from every tile.
  function clearMarkerType(type) {
    var keys = Object.keys(_markers);
    for (var i = 0; i < keys.length; i++) {
      delete _markers[keys[i]][type];
      if (Object.keys(_markers[keys[i]]).length === 0) delete _markers[keys[i]];
    }
  }

  // clearMarkers: remove all location markers and stop pulse.
  function clearMarkers() {
    _markers = {};
    _stopNpcPulse();
  }

  // setTileMobImage: store a mob portrait URL for a tile and preload it into the sprite cache.
  function setTileMobImage(x, y, url) {
    if (!url) return;
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    _mobImages[key] = url;
    if (!_spriteCache[url]) {
      _spriteCache[url] = 'loading';
      var img = new Image();
      img.onload  = function () { _spriteCache[url] = img; _redraw(); };
      img.onerror = function () { _spriteCache[url] = 'error'; };
      img.src = url;
    }
  }

  // clearTileMobImage: remove the mob portrait for a single tile.
  function clearTileMobImage(x, y) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    delete _mobImages[key];
  }

  // clearAllMobImages: remove all mob portrait associations (call before rebuilding from mapMobMarkers).
  function clearAllMobImages() {
    _mobImages = {};
  }

  // setTileExits: store exit/door directions for a world coordinate.
  // exits: array of normal direction strings ('n','s','e','w')
  // doors: array of door direction strings ('n','s','e','w')
  function setTileExits(x, y, exits, doors) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    _tileExits[key] = { exits: {}, doors: {} };
    if (Array.isArray(exits)) {
      for (var i = 0; i < exits.length; i++) { _tileExits[key].exits[exits[i]] = true; }
    }
    if (Array.isArray(doors)) {
      for (var j = 0; j < doors.length; j++) { _tileExits[key].doors[doors[j]] = true; }
    }
  }

  // clearTileExits: remove all stored exit data.
  function clearTileExits() {
    _tileExits = {};
  }

  // clearTileColors: wipe all stored tile colors.
  function clearTileColors() {
    _tileColors = {};
  }

  // setTileColor: store a custom paint color for a world coordinate tile.
  // color: hex string like '#1e3a5f', or null/falsy to clear.
  function setTileColor(x, y, color) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (color) {
      _tileColors[key] = color;
    } else {
      delete _tileColors[key];
    }
  }

  // getTileExits: returns a shallow copy of all stored tile exit data.
  // Each key is "x,y" and the value is { exits: {dir: true, ...}, doors: {dir: true, ...} }
  function getTileExits() {
    var copy = {};
    var keys = Object.keys(_tileExits);
    for (var i = 0; i < keys.length; i++) {
      var e = _tileExits[keys[i]];
      copy[keys[i]] = { exits: {}, doors: {} };
      var ek = Object.keys(e.exits || {});
      for (var j = 0; j < ek.length; j++) copy[keys[i]].exits[ek[j]] = true;
      var dk = Object.keys(e.doors || {});
      for (var k = 0; k < dk.length; k++) copy[keys[i]].doors[dk[k]] = true;
    }
    return copy;
  }

  // getTileColors: returns a shallow copy of the _tileColors map.
  function getTileColors() {
    var copy = {};
    var keys = Object.keys(_tileColors);
    for (var i = 0; i < keys.length; i++) copy[keys[i]] = _tileColors[keys[i]];
    return copy;
  }

  // setTileIcon: store an emoji icon and impassable flag for a tile.
  function setTileIcon(x, y, icon, impassable) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (icon) {
      _tileIcons[key] = icon;
    } else {
      delete _tileIcons[key];
    }
    if (impassable) {
      _tileImpassable[key] = true;
    } else {
      delete _tileImpassable[key];
    }
  }

  // getTileIcons: returns a shallow copy of the _tileIcons map.
  function getTileIcons() {
    var copy = {};
    var keys = Object.keys(_tileIcons);
    for (var i = 0; i < keys.length; i++) copy[keys[i]] = _tileIcons[keys[i]];
    return copy;
  }

  // getTileData: returns a unified snapshot of all per-tile visual data (icon, impassable, sprite).
  // Used for persistence — replaces the old separate icons + sprites saves.
  function getTileData() {
    var result = {};
    var allKeys = {};
    var k, i;
    // Collect all keys that have any tile data
    for (k in _tileIcons)     allKeys[k] = true;
    for (k in _tileImpassable) allKeys[k] = true;
    for (k in _tileSprites)    allKeys[k] = true;
    var keys = Object.keys(allKeys);
    for (i = 0; i < keys.length; i++) {
      var entry = {};
      if (_tileIcons[keys[i]])      entry.icon       = _tileIcons[keys[i]];
      if (_tileImpassable[keys[i]]) entry.impassable  = true;
      if (_tileSprites[keys[i]])    entry.spriteUrl   = _tileSprites[keys[i]];
      result[keys[i]] = entry;
    }
    return result;
  }

  // clearTileIcons: wipe all stored tile icons and impassable flags.
  function clearTileIcons() {
    _tileIcons = {};
    _tileImpassable = {};
    _tileSprites = {};
  }

  // preloadSprites: pre-fetch an array of {id, url} sprite objects into _spriteCache.
  function preloadSprites(sprites) {
    if (!Array.isArray(sprites)) return;
    for (var i = 0; i < sprites.length; i++) {
      var url = sprites[i].url;
      if (!url || _spriteCache[url]) continue;
      _spriteCache[url] = 'loading';
      (function(u) {
        var img = new Image();
        img.onload  = function() { _spriteCache[u] = img; _redraw(); };
        img.onerror = function() { _spriteCache[u] = 'error'; };
        img.src = u;
      })(url);
    }
  }

  // _redraw: trigger a fresh canvas render (called after async image loads).
  function _redraw() {
    draw();
  }

  // setTileSprite: assign a sprite URL to a tile coordinate.
  function setTileSprite(x, y, url) {
    var key = _exploredKey(Number(x) || 0, Number(y) || 0);
    if (url) {
      _tileSprites[key] = url;
      // Ensure it's preloaded
      if (!_spriteCache[url]) preloadSprites([{ url: url }]);
    } else {
      delete _tileSprites[key];
    }
  }

  // getMarkers: returns a shallow copy of the markers state object.
  // Each key is "x,y" and the value is an object like { npc: true, item: true }.
  function getMarkers() {
    var copy = {};
    var keys = Object.keys(_markers);
    for (var i = 0; i < keys.length; i++) {
      copy[keys[i]] = {};
      var types = Object.keys(_markers[keys[i]]);
      for (var j = 0; j < types.length; j++) {
        copy[keys[i]][types[j]] = true;
      }
    }
    return copy;
  }

  // _getMarkerDotSize: returns the pixel size of a small corner dot.
  function _getMarkerDotSize() {
    return Math.max(2, Math.floor(_getTileSize() / 6));
  }

  // _drawDiamond: draws a filled diamond (rotated square) centered at (cx, cy).
  function _drawDiamond(ctx, cx, cy, halfSize, color) {
    if (!ctx.beginPath || !ctx.moveTo || !ctx.fill) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx,            cy - halfSize);
    ctx.lineTo(cx + halfSize, cy           );
    ctx.lineTo(cx,            cy + halfSize);
    ctx.lineTo(cx - halfSize, cy           );
    ctx.closePath();
    ctx.fill();
  }

  // _drawMarkers: draws NPC diamonds + item/exit corner dots for a given tile.
  // col, row: grid position. worldX, worldY: world coordinates.
  function _drawMarkers(ctx, col, row, worldX, worldY) {
    var key = _exploredKey(worldX, worldY);
    var tileMarkers = _markers[key];
    if (!tileMarkers) return;
    var tz = _getTileSize();
    var dotSize = _getMarkerDotSize();
    var tilePixelX = col * tz;
    var tilePixelY = row * tz;
    // Center of the tile
    var cx = tilePixelX + Math.floor((tz - 1) / 2);
    var cy = tilePixelY + Math.floor((tz - 1) / 2);
    // Diamond half-size pulses between two sizes to signal "alive"
    var baseHalf  = Math.max(2, Math.floor(tz * 0.26));
    var pulseHalf = Math.max(3, Math.floor(tz * 0.34));
    var half = _npcPulsePhase ? pulseHalf : baseHalf;
    // Neutral NPC — cyan diamond
    if (tileMarkers.npc) {
      _drawDiamond(ctx, cx, cy, half, COLOR_MARKER_NPC);
    }
    // Merchant NPC — gold diamond (slightly offset right if both present)
    if (tileMarkers.merchant) {
      var mx = tileMarkers.npc ? cx + half + 1 : cx;
      _drawDiamond(ctx, mx, cy, half, COLOR_MARKER_MERCHANT);
    }
    // Mob — portrait image if available, else red diamond
    if (tileMarkers.mob) {
      var mobImgUrl = _mobImages[key];
      var mobImgEl  = mobImgUrl ? _spriteCache[mobImgUrl] : null;
      if (mobImgEl && mobImgEl !== 'loading' && mobImgEl !== 'error') {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(mobImgEl, tilePixelX + 1, tilePixelY + 1, tz - 2, tz - 2);
      } else {
        var mobX = (tileMarkers.npc || tileMarkers.merchant) ? cx - half - 1 : cx;
        _drawDiamond(ctx, mobX, cy, half, COLOR_MARKER_MOB);
      }
    }
    // Item — small green dot, top-right corner
    if (tileMarkers.item) {
      ctx.fillStyle = COLOR_MARKER_ITEM;
      ctx.fillRect(tilePixelX + tz - 1 - dotSize, tilePixelY + 1, dotSize, dotSize);
    }
    // Exit — small blue dot, bottom-left corner
    if (tileMarkers.exit) {
      ctx.fillStyle = COLOR_MARKER_EXIT;
      ctx.fillRect(tilePixelX + 1, tilePixelY + tz - 1 - dotSize, dotSize, dotSize);
    }
    // Loot crate — image if assigned, else amber dot (bottom-right corner)
    if (tileMarkers.crate) {
      var crateImg = _crateImages[key];
      if (crateImg && crateImg.complete && crateImg.naturalWidth > 0) {
        ctx.drawImage(crateImg, tilePixelX, tilePixelY, tz, tz);
      } else {
        ctx.fillStyle = COLOR_MARKER_CRATE;
        ctx.fillRect(tilePixelX + tz - 1 - dotSize, tilePixelY + tz - 1 - dotSize, dotSize, dotSize);
      }
    }
  }

  // _hasNpcMarkers: returns true if any tile has an npc, merchant, or mob marker.
  function _hasNpcMarkers() {
    var keys = Object.keys(_markers);
    for (var i = 0; i < keys.length; i++) {
      if (_markers[keys[i]].npc || _markers[keys[i]].merchant || _markers[keys[i]].mob) return true;
    }
    return false;
  }

  // _startNpcPulse / _stopNpcPulse: manage the pulse animation interval.
  function _startNpcPulse() {
    if (_npcPulseTimer) return;
    _npcPulseTimer = setInterval(function () {
      _npcPulsePhase = 1 - _npcPulsePhase;
      draw();
    }, 700);
  }

  function _stopNpcPulse() {
    if (_npcPulseTimer) { clearInterval(_npcPulseTimer); _npcPulseTimer = null; }
    _npcPulsePhase = 0;
  }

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
    var gz = _getGridSize();
    var tz = _getTileSize();
    var px = gz * tz;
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

  // _getCoordsEl: returns the coords label element (e.g. #minimap-coords)
  // options: { coordsEl, document }
  function _getCoordsEl(options) {
    if (options && options.coordsEl !== undefined) return options.coordsEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(COORDS_ID);
  }

  // draw: renders the minimap grid onto the canvas using fog-of-war state.
  // Explored tiles are colored by proximity; unexplored tiles show as fog.
  // options: {
  //   canvasEl,           – inject canvas directly (for tests)
  //   document,           – inject document (for tests)
  //   coordsEl,           – inject coords element directly (for tests)
  //   playerX: number,    – world X coordinate of the player
  //   playerY: number,    – world Y coordinate of the player
  // }
  // Returns true on success, false if canvas or context unavailable.
  function draw(options) {
    var canvas = _getCanvas(options);
    if (!canvas) return false;
    var ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return false;

    var gz = _getGridSize();
    var tz = _getTileSize();
    var canvasSize = gz * tz;

    // Resize canvas if dimensions changed (e.g. after a zoom level change)
    if (canvas.width  !== canvasSize) canvas.width  = canvasSize;
    if (canvas.height !== canvasSize) canvas.height = canvasSize;

    var px = (options && options.playerX != null) ? Number(options.playerX) : _position.x;
    var py = (options && options.playerY != null) ? Number(options.playerY) : _position.y;
    var center = Math.floor(gz / 2);
    var tw = tz;
    var th = tz;

    // Background fill
    ctx.fillStyle = COLOR_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (var row = 0; row < gz; row++) {
      for (var col = 0; col < gz; col++) {
        var isCenter = col === center && row === center;
        var worldX = px + (col - center);
        // Flip Y so north (y+1) is at top of minimap, matching DB convention
        var worldY = py - (row - center);
        var color;

        var tileKey = _exploredKey(worldX, worldY);
        var isImpassableTile = !isCenter && !!_tileImpassable[tileKey];
        var isVisible = _isExplored(worldX, worldY) || isImpassableTile;

        if (isCenter) {
          color = COLOR_PLAYER;
        } else if (!isVisible) {
          color = COLOR_FOG;
        } else if (_tileColors[tileKey]) {
          color = _tileColors[tileKey];
        } else {
          // Proximity-based shade for explored tiles with no custom color —
          // makes explored area visually distinct from fog
          var cheb = Math.max(Math.abs(worldX - px), Math.abs(worldY - py));
          if (cheb <= 1)      color = COLOR_NEAR;
          else if (cheb <= 3) color = COLOR_MEDIUM;
          else                color = COLOR_EXPLORED;
        }

        ctx.fillStyle = color;
        // 1px gap between tiles for grid feel
        ctx.fillRect(col * tw, row * th, tw - 1, th - 1);

        // Draw player dot first on the center tile so markers render on top of it
        if (isCenter && ctx.beginPath && ctx.arc && ctx.fill) {
          var pdotX = col * tw + Math.floor((tw - 1) / 2);
          var pdotY = row * th + Math.floor((th - 1) / 2);
          var pdotR = Math.max(2, Math.floor((tw - 1) / 4));
          ctx.fillStyle = COLOR_PLAYER_MARKER;
          ctx.beginPath();
          ctx.arc(pdotX, pdotY, pdotR, 0, 2 * Math.PI);
          ctx.fill();
        }

        // Draw sprite image or emoji icon on icon/impassable tiles
        var tileIcon = _tileIcons[tileKey];
        var tileSpriteUrl = _tileSprites[tileKey];
        var hasIcon = !isCenter && isVisible && (tileSpriteUrl || tileIcon);
        if (hasIcon) {
          var spriteImg = tileSpriteUrl ? _spriteCache[tileSpriteUrl] : null;
          if (spriteImg && spriteImg !== 'loading' && spriteImg !== 'error') {
            // Draw pixel-art sprite scaled to tile
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(spriteImg, col * tw, row * th, tw - 1, th - 1);
          } else if (tileIcon) {
            var iconSize = Math.max(8, Math.floor(tz * 0.72));
            ctx.font = iconSize + 'px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tileIcon, col * tw + Math.floor((tw - 1) / 2), row * th + Math.floor((th - 1) / 2));
          }
        }

        // Draw location markers (NPCs, items, exits) on explored tiles (including center/player tile)
        if (_isExplored(worldX, worldY) && !hasIcon) {
          _drawMarkers(ctx, col, row, worldX, worldY);
        } else if (!isCenter && !_isExplored(worldX, worldY)) {
          // Draw mob markers even through fog — server broadcasts all mob positions,
          // so players can use the minimap as a mob radar regardless of exploration state
          var fogMarkers = _markers[tileKey];
          if (fogMarkers && fogMarkers.mob) {
            var ftz = _getTileSize();
            var fogMobUrl = _mobImages[tileKey];
            var fogMobEl  = fogMobUrl ? _spriteCache[fogMobUrl] : null;
            if (fogMobEl && fogMobEl !== 'loading' && fogMobEl !== 'error') {
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(fogMobEl, col * ftz + 1, row * ftz + 1, ftz - 2, ftz - 2);
            } else {
              var ftx = col * ftz + Math.floor((ftz - 1) / 2);
              var fty = row * ftz + Math.floor((ftz - 1) / 2);
              var fbase  = Math.max(2, Math.floor(ftz * 0.26));
              var fpulse = Math.max(3, Math.floor(ftz * 0.34));
              _drawDiamond(ctx, ftx, fty, _npcPulsePhase ? fpulse : fbase, COLOR_MARKER_MOB);
            }
          }
        }

        // Draw wall/door borders on explored non-impassable tiles
        if (!isImpassableTile && _tileExits[tileKey] && _isExplored(worldX, worldY)) {
          var tileData = _tileExits[tileKey];
          var txe = tileData.exits || {}, txd = tileData.doors || {};
          var tx = col * tw, ty = row * th;
          var dirs2 = ['n', 's', 'e', 'w'];
          for (var di = 0; di < dirs2.length; di++) {
            var d = dirs2[di];
            if (txe[d]) continue; // normal exit — open, no border
            ctx.fillStyle = txd[d] ? COLOR_DOOR : COLOR_WALL;
            if (d === 'n') ctx.fillRect(tx, ty, tw - 1, 1);
            else if (d === 's') ctx.fillRect(tx, ty + th - 2, tw - 1, 1);
            else if (d === 'e') ctx.fillRect(tx + tw - 2, ty, 1, th - 1);
            else if (d === 'w') ctx.fillRect(tx, ty, 1, th - 1);
          }
        }
      }
    }

    return true;
  }

  // zoomIn: increase zoom level by 1 and redraw canvas.
  // options: same as draw()
  // Returns true if redraw succeeded, false if already at MAX_ZOOM or canvas unavailable.
  function zoomIn(options) {
    if (_zoomLevel >= MAX_ZOOM) return false;
    _zoomLevel++;
    return draw(options);
  }

  // zoomOut: decrease zoom level by 1 and redraw canvas.
  // options: same as draw()
  // Returns true if redraw succeeded, false if already at MIN_ZOOM or canvas unavailable.
  function zoomOut(options) {
    if (_zoomLevel <= MIN_ZOOM) return false;
    _zoomLevel--;
    return draw(options);
  }

  // updatePosition: store player world coordinates, mark viewport as explored,
  // redraw canvas, update coords label element.
  // options: { canvasEl, coordsEl, document }
  // Returns true on success, false if canvas unavailable.
  function updatePosition(x, y, options) {
    _position.x = Number(x) || 0;
    _position.y = Number(y) || 0;

    // Mark tiles within FOW_REVEAL_RADIUS as explored — square (Chebyshev) reveal.
    // Radius 2 gives a 5×5 area, radius 1 gives 3×3, radius 5 fills the full viewport.
    var r = FOW_REVEAL_RADIUS;
    for (var dy = -r; dy <= r; dy++) {
      for (var dx = -r; dx <= r; dx++) {
        markExplored(_position.x + dx, _position.y + dy);
      }
    }

    // Update the text label element if present
    var coordsEl = _getCoordsEl(options);
    if (coordsEl) {
      coordsEl.textContent = _position.x + ', ' + _position.y;
    }

    return draw(options);
  }

  // setFowRadius: update the fog-of-war reveal radius at runtime (called when server sends game_settings).
  function setFowRadius(n) {
    var v = Math.round(Number(n));
    if (v > 0) FOW_REVEAL_RADIUS = v;
  }

  // getCurrentPosition: returns the stored player position {x, y}.
  function getCurrentPosition() {
    return { x: _position.x, y: _position.y };
  }

  // getSize: returns the canvas pixel dimensions at the current zoom level.
  function getSize() {
    return { width: _getGridSize() * _getTileSize(), height: _getGridSize() * _getTileSize() };
  }

  // Minimap visibility state
  var CONTENT_ID = 'minimap-content';
  var _visible = true;

  // _getContent: returns the minimap content wrapper element (holds canvas, hides on toggle)
  // options: { contentEl, document }
  function _getContent(options) {
    if (options && options.contentEl !== undefined) return options.contentEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTENT_ID);
  }

  // isVisible: returns true if the minimap content is currently shown
  function isVisible() {
    return _visible;
  }

  // show: display the minimap content area.
  // options: { contentEl, document }
  // Returns true (the new visible state).
  function show(options) {
    _visible = true;
    var content = _getContent(options);
    if (content) content.style.display = '';
    return _visible;
  }

  // hide: conceal the minimap content area.
  // options: { contentEl, document }
  // Returns false (the new visible state).
  function hide(options) {
    _visible = false;
    var content = _getContent(options);
    if (content) content.style.display = 'none';
    return _visible;
  }

  // toggle: flip minimap visibility.
  // options: { contentEl, document }
  // Returns the new visible state (true = now shown, false = now hidden).
  function toggle(options) {
    if (_visible) {
      return hide(options);
    } else {
      return show(options);
    }
  }

  // Mobile optimization constants
  // Screens at or below MOBILE_BREAKPOINT px wide are considered small screens.
  // On small screens, getResponsiveZoomLevel() recommends MIN_ZOOM to show more
  // tiles at smaller pixel size, giving better spatial awareness on narrow displays.
  var MOBILE_BREAKPOINT = 480;
  var MOBILE_ZOOM_LEVEL = MIN_ZOOM; // zoomed out: more tiles, smaller pixels

  // getResponsiveZoomLevel: returns recommended zoom level for a given screen width.
  // Returns MOBILE_ZOOM_LEVEL for small screens, DEFAULT_ZOOM otherwise.
  function getResponsiveZoomLevel(screenWidth) {
    var w = Number(screenWidth);
    if (!isFinite(w) || w <= 0) return DEFAULT_ZOOM;
    return w <= MOBILE_BREAKPOINT ? MOBILE_ZOOM_LEVEL : DEFAULT_ZOOM;
  }

  // applyMobileOptimization: sets zoom based on screen width and applies responsive
  // CSS to the canvas so it never overflows its container on small screens.
  // options: { canvasEl, document, screenWidth }
  //   screenWidth defaults to window.innerWidth when window is available.
  // Returns the zoom level that was applied.
  function applyMobileOptimization(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    var screenWidth = (options && options.screenWidth != null)
      ? Number(options.screenWidth)
      : (typeof window !== 'undefined' ? window.innerWidth : Infinity);

    var level = getResponsiveZoomLevel(screenWidth);
    setZoomLevel(level);

    var canvas = _getCanvas(options);
    if (canvas && canvas.style) {
      canvas.style.maxWidth = '100%';
      canvas.style.boxSizing = 'border-box';
    }

    return level;
  }

  // Pinch-to-zoom state
  var PINCH_THRESHOLD = 20; // minimum px distance change before triggering a zoom step
  var _pinchStartDist = null;
  var _pinchHandlers  = null;

  // _touchDistance: returns Euclidean distance between first two touches in a TouchList
  function _touchDistance(touches) {
    var dx = touches[0].clientX - touches[1].clientX;
    var dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // attachPinchZoom: attaches touchstart/touchmove/touchend listeners to the canvas
  // so that a two-finger pinch gesture zooms the minimap in or out.
  // options: { canvasEl, document, playerX, playerY, canvasEl, coordsEl }
  //   (draw options are forwarded to zoomIn/zoomOut after each zoom step)
  // Returns true if listeners were attached, false if canvas unavailable.
  function attachPinchZoom(options) {
    var canvas = _getCanvas(options);
    if (!canvas || typeof canvas.addEventListener !== 'function') return false;

    // Detach any existing pinch handlers first
    detachPinchZoom(options);

    var onTouchStart = function (event) {
      if (event.touches && event.touches.length === 2) {
        _pinchStartDist = _touchDistance(event.touches);
      } else {
        _pinchStartDist = null;
      }
    };

    var onTouchMove = function (event) {
      if (!event.touches || event.touches.length !== 2 || _pinchStartDist === null) return;
      var currentDist = _touchDistance(event.touches);
      var delta = currentDist - _pinchStartDist;
      if (Math.abs(delta) >= PINCH_THRESHOLD) {
        if (delta > 0) {
          zoomIn(options);
        } else {
          zoomOut(options);
        }
        _pinchStartDist = currentDist;
        // Prevent page scroll/zoom while pinching the minimap
        if (event.preventDefault) event.preventDefault();
      }
    };

    var onTouchEnd = function (event) {
      if (!event.touches || event.touches.length < 2) {
        _pinchStartDist = null;
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove',  onTouchMove,  { passive: false });
    canvas.addEventListener('touchend',   onTouchEnd,   { passive: true });

    _pinchHandlers = {
      touchstart: onTouchStart,
      touchmove:  onTouchMove,
      touchend:   onTouchEnd
    };
    return true;
  }

  // detachPinchZoom: removes pinch-to-zoom listeners previously attached by attachPinchZoom.
  // options: { canvasEl, document }
  // Returns true if listeners were removed, false if none were attached or canvas unavailable.
  function detachPinchZoom(options) {
    if (!_pinchHandlers) return false;
    var canvas = _getCanvas(options);
    if (!canvas || typeof canvas.removeEventListener !== 'function') return false;
    canvas.removeEventListener('touchstart', _pinchHandlers.touchstart);
    canvas.removeEventListener('touchmove',  _pinchHandlers.touchmove);
    canvas.removeEventListener('touchend',   _pinchHandlers.touchend);
    _pinchHandlers  = null;
    _pinchStartDist = null;
    return true;
  }

  // Internal reference to the attached click listener (for cleanup)
  var _clickHandler = null;

  // _tileClickToDirection: converts canvas pixel coordinates to a movement direction.
  // Returns one of 'n','s','e','w','ne','nw','se','sw', or null for the center tile.
  function _tileClickToDirection(pixelX, pixelY) {
    var tz = _getTileSize();
    var gz = _getGridSize();
    var col = Math.floor(pixelX / tz);
    var row = Math.floor(pixelY / tz);
    // Clamp to valid grid range
    col = Math.max(0, Math.min(gz - 1, col));
    row = Math.max(0, Math.min(gz - 1, row));
    var center = Math.floor(gz / 2);
    var dx = col - center;
    var dy = row - center;
    if (dx === 0 && dy === 0) return null;
    var sdx = dx < 0 ? -1 : (dx > 0 ? 1 : 0);
    var sdy = dy < 0 ? -1 : (dy > 0 ? 1 : 0);
    if (sdx === 0  && sdy === -1) return 'n';
    if (sdx === 0  && sdy === 1)  return 's';
    if (sdx === -1 && sdy === 0)  return 'w';
    if (sdx === 1  && sdy === 0)  return 'e';
    if (sdx === -1 && sdy === -1) return 'nw';
    if (sdx === 1  && sdy === -1) return 'ne';
    if (sdx === -1 && sdy === 1)  return 'sw';
    if (sdx === 1  && sdy === 1)  return 'se';
    return null;
  }

  // attachClickHandler: attaches a click listener to the minimap canvas.
  // When a non-center tile is clicked, calls options.onMove(direction).
  // options: { canvasEl, document, onMove: function(direction) }
  // direction: one of 'n','s','e','w','ne','nw','se','sw'
  // Returns true if handler attached, false if canvas unavailable.
  function attachClickHandler(options) {
    var canvas = _getCanvas(options);
    if (!canvas || typeof canvas.addEventListener !== 'function') return false;
    // Remove any previously attached handler first
    if (_clickHandler) {
      canvas.removeEventListener('click', _clickHandler);
    }
    var onMove = options && typeof options.onMove === 'function' ? options.onMove : null;
    _clickHandler = function (event) {
      var ox = event && (event.offsetX != null ? event.offsetX : 0);
      var oy = event && (event.offsetY != null ? event.offsetY : 0);
      var dir = _tileClickToDirection(ox, oy);
      if (dir && onMove) {
        onMove(dir);
      }
    };
    canvas.addEventListener('click', _clickHandler);
    if (canvas.style) canvas.style.cursor = 'pointer';
    return true;
  }

  // detachClickHandler: removes the previously attached click listener.
  // options: { canvasEl, document }
  // Returns true if listener was removed, false if none was attached or canvas unavailable.
  function detachClickHandler(options) {
    if (!_clickHandler) return false;
    var canvas = _getCanvas(options);
    if (!canvas || typeof canvas.removeEventListener !== 'function') return false;
    canvas.removeEventListener('click', _clickHandler);
    _clickHandler = null;
    if (canvas.style) canvas.style.cursor = '';
    return true;
  }

  return {
    CANVAS_ID:            CANVAS_ID,
    CONTAINER_ID:         CONTAINER_ID,
    COORDS_ID:            COORDS_ID,
    GRID_SIZE:            GRID_SIZE,
    TILE_SIZE:            TILE_SIZE,
    ZOOM_LEVELS:          ZOOM_LEVELS,
    MIN_ZOOM:             MIN_ZOOM,
    MAX_ZOOM:             MAX_ZOOM,
    DEFAULT_ZOOM:         DEFAULT_ZOOM,
    COLOR_PLAYER:         COLOR_PLAYER,
    COLOR_PLAYER_MARKER:  COLOR_PLAYER_MARKER,
    COLOR_NEAR:           COLOR_NEAR,
    COLOR_MEDIUM:         COLOR_MEDIUM,
    COLOR_EXPLORED:       COLOR_EXPLORED,
    COLOR_FOG:            COLOR_FOG,
    COLOR_BG:             COLOR_BG,
    COLOR_COORDS_TEXT:    COLOR_COORDS_TEXT,
    COLOR_MARKER_NPC:     COLOR_MARKER_NPC,
    COLOR_MARKER_MOB:     COLOR_MARKER_MOB,
    COLOR_MARKER_ITEM:    COLOR_MARKER_ITEM,
    COLOR_MARKER_EXIT:    COLOR_MARKER_EXIT,
    COLOR_MARKER_CRATE:   COLOR_MARKER_CRATE,
    MARKER_TYPES:         MARKER_TYPES,
    _getCanvas:           _getCanvas,
    _getContainer:        _getContainer,
    _getCoordsEl:         _getCoordsEl,
    init:                 init,
    draw:                 draw,
    markExplored:         markExplored,
    getExplored:          getExplored,
    clearExplored:        clearExplored,
    setMarkers:           setMarkers,
    addTileMarkers:       addTileMarkers,
    removeTileMarker:     removeTileMarker,
    clearMarkerType:      clearMarkerType,
    clearMarkers:         clearMarkers,
    getMarkers:           getMarkers,
    setTileMobImage:      setTileMobImage,
    clearTileMobImage:    clearTileMobImage,
    clearAllMobImages:    clearAllMobImages,
    setCrateImage:        setCrateImage,
    removeCrateImage:     _removeCrateImage,
    setTileExits:         setTileExits,
    clearTileExits:       clearTileExits,
    getTileExits:         getTileExits,
    setTileColor:         setTileColor,
    getTileColors:        getTileColors,
    clearTileColors:      clearTileColors,
    setTileIcon:          setTileIcon,
    getTileIcons:         getTileIcons,
    getTileData:          getTileData,
    clearTileIcons:       clearTileIcons,
    preloadSprites:       preloadSprites,
    setTileSprite:        setTileSprite,
    COLOR_WALL:           COLOR_WALL,
    COLOR_DOOR:           COLOR_DOOR,
    _getMarkerDotSize:    _getMarkerDotSize,
    _drawMarkers:         _drawMarkers,
    updatePosition:           updatePosition,
    setFowRadius:             setFowRadius,
    getCurrentPosition:       getCurrentPosition,
    getSize:                  getSize,
    getZoomLevel:             getZoomLevel,
    setZoomLevel:             setZoomLevel,
    zoomIn:                   zoomIn,
    zoomOut:                  zoomOut,
    _tileClickToDirection:    _tileClickToDirection,
    attachClickHandler:       attachClickHandler,
    detachClickHandler:       detachClickHandler,
    CONTENT_ID:               CONTENT_ID,
    _getContent:              _getContent,
    isVisible:                isVisible,
    show:                     show,
    hide:                     hide,
    toggle:                   toggle,
    MOBILE_BREAKPOINT:        MOBILE_BREAKPOINT,
    MOBILE_ZOOM_LEVEL:        MOBILE_ZOOM_LEVEL,
    getResponsiveZoomLevel:   getResponsiveZoomLevel,
    applyMobileOptimization:  applyMobileOptimization,
    PINCH_THRESHOLD:          PINCH_THRESHOLD,
    _touchDistance:           _touchDistance,
    attachPinchZoom:          attachPinchZoom,
    detachPinchZoom:          detachPinchZoom
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MinimapCanvas;
}
