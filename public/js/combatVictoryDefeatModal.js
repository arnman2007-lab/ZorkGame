'use strict';

var CombatVictoryDefeatModal = (function () {
  var MODAL_ID = 'combat-victory-defeat-modal';

  // _escapeHtml: XSS-safe string escaping
  function _escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // _buildLootHtml: returns HTML for a list of loot items (victory only)
  function _buildLootHtml(lootItems) {
    var items = Array.isArray(lootItems) ? lootItems : [];
    if (items.length === 0) return '';

    var rows = '';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var name = (item && typeof item.name === 'string') ? item.name : String(item || '');
      var qty  = (item && typeof item.quantity === 'number' && item.quantity > 1)
        ? ' x' + item.quantity : '';
      rows += '<div style="color:rgb(226 232 240);font-size:12px;padding:1px 0;">'
        + '&#x2022; ' + _escapeHtml(name) + _escapeHtml(qty)
        + '</div>';
    }

    return '<div style="margin-top:8px;">'
      + '<div style="color:rgb(148 163 184);font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:3px;">Loot</div>'
      + rows
      + '</div>';
  }

  // buildHtml: returns full HTML string for the modal content
  // result: { outcome, enemyName, expGained, lootItems, message }
  //   outcome:   'victory' | 'defeat'
  //   enemyName: string (optional)
  //   expGained: number (optional, victory only)
  //   lootItems: array of { name, quantity } (optional, victory only)
  //   message:   string (optional custom message)
  function buildHtml(result) {
    var r = result || {};
    var outcome   = (r.outcome === 'defeat') ? 'defeat' : 'victory';
    var enemyName = (typeof r.enemyName === 'string' && r.enemyName.trim().length > 0)
      ? r.enemyName : null;
    var expGained = (typeof r.expGained === 'number' && r.expGained > 0) ? r.expGained : null;
    var lootItems = Array.isArray(r.lootItems) ? r.lootItems : [];
    var message   = (typeof r.message === 'string' && r.message.trim().length > 0)
      ? r.message : null;

    var isVictory    = outcome === 'victory';
    var titleText    = isVictory ? 'Victory!' : 'Defeat!';
    var titleColor   = isVictory ? 'rgb(34 197 94)' : 'rgb(239 68 68)';
    var borderColor  = isVictory ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)';
    var glowColor    = isVictory ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.18)';

    // Enemy name row
    var enemyRow = enemyName
      ? '<div style="color:rgb(148 163 184);font-size:12px;margin-top:2px;">'
        + 'vs ' + _escapeHtml(enemyName)
        + '</div>'
      : '';

    // Custom message
    var messageRow = message
      ? '<div style="color:rgb(148 163 184);font-size:12px;margin-top:6px;font-style:italic;">'
        + _escapeHtml(message)
        + '</div>'
      : '';

    // EXP row (victory only)
    var expRow = (isVictory && expGained !== null)
      ? '<div style="margin-top:8px;display:flex;align-items:center;gap:6px;">'
        + '<span style="color:rgb(250 204 21);font-size:12px;font-weight:700;">+'
        + expGained + ' XP</span>'
        + '</div>'
      : '';

    // Loot section (victory only)
    var lootHtml = isVictory ? _buildLootHtml(lootItems) : '';

    // Action button
    var btnText   = isVictory ? 'Continue' : 'Respawn';
    var btnAction = isVictory ? 'close-combat-modal' : 'respawn';
    var btnBorder = isVictory ? 'rgb(34 197 94)' : 'rgb(239 68 68)';
    var btnColor  = isVictory ? 'rgb(34 197 94)' : 'rgb(239 68 68)';

    return '<div id="' + MODAL_ID + '-inner" style="'
      + 'pointer-events:auto;'
      + 'border:1px solid ' + borderColor + ';'
      + 'border-radius:8px;'
      + 'background:rgba(15,23,42,0.97);'
      + 'padding:18px 22px 16px;'
      + 'min-width:240px;max-width:320px;'
      + 'box-shadow:0 0 0 2px ' + glowColor + ',0 6px 32px rgba(0,0,0,0.75);'
      + 'text-align:center;'
      + '">'
      // Title
      + '<div style="color:' + titleColor + ';font-size:22px;font-weight:800;letter-spacing:0.06em;">'
      + titleText
      + '</div>'
      // Enemy name
      + enemyRow
      // Divider
      + '<div style="height:1px;background:rgb(51 65 85);margin:10px 0 6px;"></div>'
      // EXP
      + expRow
      // Loot
      + lootHtml
      // Custom message
      + messageRow
      // Button
      + '<div style="margin-top:14px;">'
      + '<button data-action="' + btnAction + '" style="'
      + 'padding:6px 24px;'
      + 'border:1px solid ' + btnBorder + ';'
      + 'border-radius:4px;'
      + 'background:rgba(15,23,42,0.9);'
      + 'color:' + btnColor + ';'
      + 'font-size:13px;font-weight:700;'
      + 'letter-spacing:0.06em;text-transform:uppercase;'
      + 'cursor:pointer;'
      + '">' + _escapeHtml(btnText) + '</button>'
      + '</div>'
      + '</div>';
  }

  // _getEl: returns modal DOM element
  function _getEl(options) {
    if (options && options.modalEl !== undefined) return options.modalEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(MODAL_ID);
  }

  // init: creates modal element and appends to body (hidden by default)
  // options: { document }
  // Returns the modal element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(MODAL_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = MODAL_ID;
    el.style.cssText = 'display:none;position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);'
      + 'z-index:110;'
      + 'pointer-events:none;';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders result data into modal and makes it visible
  // result: { outcome, enemyName, expGained, lootItems, message }
  // options: { document, modalEl }
  function show(result, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(result);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the modal and clears its contents
  // options: { document, modalEl }
  function hide(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.style.display = 'none';
    el.innerHTML = '';
    return true;
  }

  // update: re-renders result data without toggling visibility
  // options: { document, modalEl }
  function update(result, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(result);
    return true;
  }

  // isVisible: returns true when the modal is currently shown
  // options: { document, modalEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  return {
    MODAL_ID:     MODAL_ID,
    buildHtml:    buildHtml,
    _escapeHtml:  _escapeHtml,
    _buildLootHtml: _buildLootHtml,
    init:         init,
    show:         show,
    hide:         hide,
    update:       update,
    isVisible:    isVisible
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatVictoryDefeatModal;
}
