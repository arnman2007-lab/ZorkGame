'use strict';

var CombatTurnIndicator = (function () {
  var INDICATOR_ID = 'combat-turn-indicator';

  // _playerStyles: CSS for "Your Turn" state
  function _playerStyles() {
    return 'color:rgb(34 197 94);border-color:rgb(34 197 94);box-shadow:0 0 8px rgba(34,197,94,0.4);';
  }

  // _opponentStyles: CSS for "Opponent's Turn" state
  function _opponentStyles() {
    return 'color:rgb(239 68 68);border-color:rgb(239 68 68);box-shadow:0 0 8px rgba(239,68,68,0.4);';
  }

  // _label: returns display label for turn state
  function _label(isPlayerTurn) {
    return isPlayerTurn ? 'Your Turn' : "Opponent's Turn";
  }

  // buildHtml: returns full HTML string for the turn indicator
  // isPlayerTurn: boolean
  function buildHtml(isPlayerTurn) {
    var player = isPlayerTurn !== false;
    var label = _label(player);
    var varStyles = player ? _playerStyles() : _opponentStyles();

    return '<div id="' + INDICATOR_ID + '-inner" style="'
      + 'display:inline-flex;align-items:center;gap:6px;'
      + 'padding:4px 14px;'
      + 'border:1px solid;'
      + 'border-radius:9999px;'
      + 'background:rgba(15,23,42,0.95);'
      + 'font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;'
      + varStyles
      + '">'
      + '<span style="'
        + 'display:inline-block;width:7px;height:7px;border-radius:50%;'
        + 'background:currentColor;'
        + 'animation:' + (player ? 'combat-turn-pulse 1s ease-in-out infinite' : 'none') + ';'
        + '"></span>'
      + '<span>' + label + '</span>'
      + '</div>'
      + '<style>'
      + '@keyframes combat-turn-pulse{'
      + '0%,100%{opacity:1;}50%{opacity:0.35;}'
      + '}'
      + '</style>';
  }

  // _getEl: returns indicator DOM element
  function _getEl(options) {
    if (options && options.indicatorEl !== undefined) return options.indicatorEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(INDICATOR_ID);
  }

  // init: creates indicator element and appends to body (hidden by default)
  // options: { document }
  // Returns the element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(INDICATOR_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = INDICATOR_ID;
    el.style.cssText = 'display:none;position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:101;pointer-events:none;text-align:center;';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders turn state and makes indicator visible
  // isPlayerTurn: boolean
  // options: { document, indicatorEl }
  function show(isPlayerTurn, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(isPlayerTurn);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the indicator and clears its contents
  // options: { document, indicatorEl }
  function hide(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.style.display = 'none';
    el.innerHTML = '';
    return true;
  }

  // update: re-renders turn state without toggling visibility
  // isPlayerTurn: boolean
  // options: { document, indicatorEl }
  function update(isPlayerTurn, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(isPlayerTurn);
    return true;
  }

  // isVisible: returns true when indicator is currently shown
  // options: { document, indicatorEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  // isPlayerTurn: reads current state from rendered HTML
  // Returns true for player turn, false for opponent turn, null if not shown
  // options: { document, indicatorEl }
  function isPlayerTurn(options) {
    var el = _getEl(options);
    if (!el || el.style.display === 'none' || el.style.display === '') return null;
    return el.innerHTML.indexOf('Your Turn') !== -1;
  }

  return {
    INDICATOR_ID:  INDICATOR_ID,
    buildHtml:     buildHtml,
    _label:        _label,
    init:          init,
    show:          show,
    hide:          hide,
    update:        update,
    isVisible:     isVisible,
    isPlayerTurn:  isPlayerTurn
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatTurnIndicator;
}
