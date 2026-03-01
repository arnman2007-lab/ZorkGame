'use strict';

var CombatOverlay = (function () {
  var OVERLAY_ID = 'combat-overlay';

  // _clamp: restrict number to [min, max]
  function _clamp(val, min, max) {
    if (typeof val !== 'number' || isNaN(val)) return min;
    return Math.min(max, Math.max(min, val));
  }

  // _hpPercent: 0-100 given current/max hp
  function _hpPercent(current, max) {
    if (typeof max !== 'number' || max <= 0) return 0;
    return _clamp(Math.round((current / max) * 100), 0, 100);
  }

  // _hpBarColor: red <30%, yellow 30-60%, green >60%
  function _hpBarColor(pct) {
    if (pct <= 30) return 'rgb(239 68 68)';   // red-500
    if (pct <= 60) return 'rgb(234 179 8)';   // yellow-500
    return 'rgb(34 197 94)';                   // green-500
  }

  // _hpBar: returns inline-styled HP bar HTML string
  function _hpBar(current, max) {
    var pct = _hpPercent(current, max);
    var color = _hpBarColor(pct);
    return '<div style="height:6px;background:rgb(51 65 85);border-radius:3px;overflow:hidden;margin-top:3px;">'
      + '<div style="height:100%;width:' + pct + '%;background:' + color + ';border-radius:3px;transition:width 0.3s,background 0.3s;"></div>'
      + '</div>';
  }

  // buildHtml: returns full HTML string for the overlay content
  // combat: { enemyName, enemyHp, enemyMaxHp, playerHp, playerMaxHp, isPlayerTurn }
  function buildHtml(combat) {
    var c = combat || {};
    var enemyName = (typeof c.enemyName === 'string' && c.enemyName.trim().length > 0)
      ? c.enemyName : 'Unknown Enemy';
    var enemyHp    = typeof c.enemyHp    === 'number' ? c.enemyHp    : 0;
    var enemyMaxHp = typeof c.enemyMaxHp === 'number' ? c.enemyMaxHp : enemyHp;
    var playerHp    = typeof c.playerHp    === 'number' ? c.playerHp    : 0;
    var playerMaxHp = typeof c.playerMaxHp === 'number' ? c.playerMaxHp : playerHp;
    var isPlayerTurn = c.isPlayerTurn !== false; // default true

    var turnLabel = isPlayerTurn ? 'Your Turn' : 'Enemy Turn';
    var turnColor = isPlayerTurn ? 'rgb(34 197 94)' : 'rgb(239 68 68)';

    var enemyPct  = _hpPercent(enemyHp,  enemyMaxHp);
    var playerPct = _hpPercent(playerHp, playerMaxHp);

    return '<div id="' + OVERLAY_ID + '-inner" style="'
      + 'pointer-events:none;'
      + 'border:1px solid rgb(127 29 29);'
      + 'border-radius:6px;'
      + 'background:rgba(15,23,42,0.97);'
      + 'padding:10px 14px 12px;'
      + 'min-width:220px;'
      + 'box-shadow:0 0 0 2px rgba(239,68,68,0.25),0 4px 24px rgba(0,0,0,0.7);'
      + '">'
      // Header
      + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'
      + '<span style="color:rgb(239 68 68);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">Combat</span>'
      + '<span id="' + OVERLAY_ID + '-turn" style="'
        + 'font-size:10px;font-weight:600;'
        + 'padding:1px 7px;border-radius:9999px;'
        + 'background:rgba(0,0,0,0.5);'
        + 'color:' + turnColor + ';'
        + 'border:1px solid ' + turnColor + ';'
        + '">' + turnLabel + '</span>'
      + '</div>'
      // Enemy row
      + '<div style="margin-bottom:6px;">'
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;">'
      + '<span id="' + OVERLAY_ID + '-enemy-name" style="color:rgb(248 113 113);font-size:12px;font-weight:600;">'
        + _escapeHtml(enemyName) + '</span>'
      + '<span id="' + OVERLAY_ID + '-enemy-hp" style="color:rgb(148 163 184);font-size:10px;">'
        + enemyHp + ' / ' + enemyMaxHp + '</span>'
      + '</div>'
      + _hpBar(enemyHp, enemyMaxHp)
      + '</div>'
      // Divider
      + '<div style="height:1px;background:rgb(51 65 85);margin:6px 0;"></div>'
      // Player row
      + '<div>'
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;">'
      + '<span style="color:rgb(148 163 184);font-size:10px;">Your HP</span>'
      + '<span id="' + OVERLAY_ID + '-player-hp" style="color:rgb(148 163 184);font-size:10px;">'
        + playerHp + ' / ' + playerMaxHp + '</span>'
      + '</div>'
      + _hpBar(playerHp, playerMaxHp)
      + '</div>'
      + '</div>';
  }

  // _escapeHtml: escapes characters that could cause XSS
  function _escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // _getOverlayEl: returns overlay element (direct or via document lookup)
  function _getOverlayEl(options) {
    if (options && options.overlayEl !== undefined) return options.overlayEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(OVERLAY_ID);
  }

  // init: creates the overlay element and appends to body (hidden by default)
  // options: { document }
  // Returns the overlay element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(OVERLAY_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = OVERLAY_ID;
    el.style.display = 'none';
    el.style.cssText = 'display:none;position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:100;pointer-events:none;';
    el.style.display = 'none';
    el.innerHTML = '';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders combat data into overlay and makes it visible
  // combat: { enemyName, enemyHp, enemyMaxHp, playerHp, playerMaxHp, isPlayerTurn }
  // options: { document, overlayEl }
  function show(combat, options) {
    var el = _getOverlayEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(combat);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the overlay and clears its contents
  // options: { document, overlayEl }
  function hide(options) {
    var el = _getOverlayEl(options);
    if (!el) return false;
    el.style.display = 'none';
    el.innerHTML = '';
    return true;
  }

  // update: re-renders combat data in the overlay without toggling visibility
  // options: { document, overlayEl }
  function update(combat, options) {
    var el = _getOverlayEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(combat);
    return true;
  }

  // isVisible: returns true when the overlay is currently shown
  // options: { document, overlayEl }
  function isVisible(options) {
    var el = _getOverlayEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  return {
    OVERLAY_ID:   OVERLAY_ID,
    buildHtml:    buildHtml,
    _escapeHtml:  _escapeHtml,
    _hpPercent:   _hpPercent,
    _hpBarColor:  _hpBarColor,
    init:         init,
    show:         show,
    hide:         hide,
    update:       update,
    isVisible:    isVisible
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatOverlay;
}
