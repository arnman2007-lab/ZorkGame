'use strict';

var CombatEnemyHealthBars = (function () {
  var CONTAINER_ID = 'combat-enemy-health-bars';

  // _clamp: restrict a value to [min, max]
  function _clamp(val, min, max) {
    if (typeof val !== 'number' || isNaN(val)) return min;
    return Math.min(max, Math.max(min, val));
  }

  // _hpPercent: returns 0-100 given current/max hp
  function _hpPercent(current, max) {
    if (typeof max !== 'number' || max <= 0) return 0;
    return _clamp(Math.round((current / max) * 100), 0, 100);
  }

  // _hpBarColor: red <=30%, yellow 31-60%, green >60%
  function _hpBarColor(pct) {
    if (pct <= 30) return 'rgb(239 68 68)';   // red-500
    if (pct <= 60) return 'rgb(234 179 8)';   // yellow-500
    return 'rgb(34 197 94)';                   // green-500
  }

  // _escapeHtml: guards against XSS in enemy names
  function _escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // buildBarHtml: returns HTML string for a single enemy health bar row
  // enemy: { name, hp, maxHp, id }
  function buildBarHtml(enemy) {
    var e = enemy || {};
    var name   = (typeof e.name === 'string' && e.name.trim().length > 0) ? e.name : 'Unknown Enemy';
    var hp     = typeof e.hp    === 'number' ? e.hp    : 0;
    var maxHp  = typeof e.maxHp === 'number' ? e.maxHp : hp;
    var pct    = _hpPercent(hp, maxHp);
    var color  = _hpBarColor(pct);
    var idAttr = (typeof e.id === 'string' || typeof e.id === 'number') ? ' data-enemy-id="' + _escapeHtml(String(e.id)) + '"' : '';

    return '<div class="enemy-hp-row"' + idAttr + ' style="'
      + 'margin-bottom:5px;'
      + 'padding:4px 6px;'
      + 'background:rgba(30,41,59,0.85);'
      + 'border:1px solid rgb(71 85 105);'
      + 'border-radius:4px;'
      + '">'
      // Name + HP numbers
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px;">'
      + '<span style="color:rgb(248 113 113);font-size:12px;font-weight:600;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'
        + _escapeHtml(name)
      + '</span>'
      + '<span style="color:rgb(148 163 184);font-size:10px;white-space:nowrap;margin-left:6px;">'
        + hp + ' / ' + maxHp
      + '</span>'
      + '</div>'
      // HP bar track
      + '<div style="height:5px;background:rgb(51 65 85);border-radius:3px;overflow:hidden;">'
      + '<div style="'
        + 'height:100%;'
        + 'width:' + pct + '%;'
        + 'background:' + color + ';'
        + 'border-radius:3px;'
        + 'transition:width 0.3s,background 0.3s;'
        + '"></div>'
      + '</div>'
      + '</div>';
  }

  // buildHtml: returns full inner HTML for the container given an enemies array
  // enemies: array of { name, hp, maxHp, id } objects
  function buildHtml(enemies) {
    var list = Array.isArray(enemies) ? enemies : [];
    if (list.length === 0) return '';
    var header = '<div style="'
      + 'color:rgb(100 116 139);'
      + 'font-size:9px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;'
      + 'margin-bottom:5px;'
      + '">Enemies</div>';
    var rows = '';
    for (var i = 0; i < list.length; i++) {
      rows += buildBarHtml(list[i]);
    }
    return header + rows;
  }

  // _getEl: returns the container DOM element
  function _getEl(options) {
    if (options && options.containerEl !== undefined) return options.containerEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // init: creates the container and appends to body (hidden by default)
  // options: { document }
  // Returns the container element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(CONTAINER_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = CONTAINER_ID;
    el.style.cssText = 'display:none;position:fixed;top:8px;right:10px;'
      + 'min-width:200px;max-width:240px;'
      + 'z-index:100;'
      + 'pointer-events:none;';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders enemies array into container and makes it visible
  // enemies: array of { name, hp, maxHp, id } objects
  // options: { document, containerEl }
  function show(enemies, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(enemies);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the container and clears its contents
  // options: { document, containerEl }
  function hide(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.style.display = 'none';
    el.innerHTML = '';
    return true;
  }

  // update: re-renders enemies array without toggling visibility
  // options: { document, containerEl }
  function update(enemies, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(enemies);
    return true;
  }

  // isVisible: returns true when the container is currently shown
  // options: { document, containerEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  return {
    CONTAINER_ID:  CONTAINER_ID,
    buildBarHtml:  buildBarHtml,
    buildHtml:     buildHtml,
    _escapeHtml:   _escapeHtml,
    _hpPercent:    _hpPercent,
    _hpBarColor:   _hpBarColor,
    _getEl:        _getEl,
    init:          init,
    show:          show,
    hide:          hide,
    update:        update,
    isVisible:     isVisible
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatEnemyHealthBars;
}
