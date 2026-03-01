'use strict';

var CombatActionButtons = (function () {
  var CONTAINER_ID = 'combat-action-buttons';
  var ACTIONS = ['attack', 'defend', 'flee', 'skill'];

  var ACTION_COLORS = {
    attack: 'rgb(239 68 68)',
    defend: 'rgb(59 130 246)',
    flee:   'rgb(234 179 8)',
    skill:  'rgb(168 85 247)'
  };

  var ACTION_LABELS = {
    attack: 'Attack',
    defend: 'Defend',
    flee:   'Flee',
    skill:  'Skill'
  };

  // _buttonHtml: returns HTML string for a single action button
  // action: string, enabled: boolean
  function _buttonHtml(action, enabled) {
    var color   = enabled ? (ACTION_COLORS[action] || 'rgb(148 163 184)') : 'rgb(71 85 105)';
    var cursor  = enabled ? 'pointer' : 'not-allowed';
    var opacity = enabled ? '1' : '0.45';
    var label   = ACTION_LABELS[action] || action;
    return '<button data-action="' + action + '"'
      + (enabled ? '' : ' disabled')
      + ' style="'
      + 'padding:6px 14px;'
      + 'border:1px solid ' + color + ';'
      + 'border-radius:4px;'
      + 'background:rgba(15,23,42,0.9);'
      + 'color:' + color + ';'
      + 'font-size:12px;font-weight:700;'
      + 'letter-spacing:0.06em;text-transform:uppercase;'
      + 'cursor:' + cursor + ';'
      + 'opacity:' + opacity + ';'
      + '">'
      + label
      + '</button>';
  }

  // buildHtml: returns full HTML string for the action buttons container
  // combat: { isPlayerTurn }
  function buildHtml(combat) {
    var c = combat || {};
    var isPlayerTurn = c.isPlayerTurn !== false; // default true

    var html = '<div id="' + CONTAINER_ID + '-inner" style="'
      + 'display:flex;gap:8px;align-items:center;justify-content:center;'
      + '">';
    for (var i = 0; i < ACTIONS.length; i++) {
      html += _buttonHtml(ACTIONS[i], isPlayerTurn);
    }
    html += '</div>';
    return html;
  }

  // _getEl: returns container DOM element
  function _getEl(options) {
    if (options && options.containerEl !== undefined) return options.containerEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // init: creates container element and appends to body (hidden by default)
  // options: { document }
  // Returns the container element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(CONTAINER_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = CONTAINER_ID;
    el.style.cssText = 'display:none;position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:102;';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders action buttons and makes container visible
  // combat: { isPlayerTurn }
  // options: { document, containerEl }
  function show(combat, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(combat);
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

  // update: re-renders action buttons without toggling visibility
  // combat: { isPlayerTurn }
  // options: { document, containerEl }
  function update(combat, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(combat);
    return true;
  }

  // isVisible: returns true when container is currently shown
  // options: { document, containerEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  return {
    CONTAINER_ID:  CONTAINER_ID,
    ACTIONS:       ACTIONS,
    ACTION_COLORS: ACTION_COLORS,
    ACTION_LABELS: ACTION_LABELS,
    buildHtml:     buildHtml,
    _buttonHtml:   _buttonHtml,
    init:          init,
    show:          show,
    hide:          hide,
    update:        update,
    isVisible:     isVisible
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatActionButtons;
}
