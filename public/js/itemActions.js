'use strict';

var ItemActions = (function () {
  var PANEL_ID = 'item-actions-panel';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getPanelEl(options) {
    if (options && options.panelEl) return options.panelEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(PANEL_ID);
  }

  // Builds inner HTML for the item action panel
  function buildHtml(item) {
    var name = (item && item.name) ? escapeHtml(item.name) : 'Item';

    var html = '<div class="item-actions-inner" style="background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:6px;min-width:160px;box-shadow:0 4px 12px rgba(0,0,0,0.6);">';

    // Header
    html += '<div class="item-actions-header" style="padding:6px 10px 4px;border-bottom:1px solid rgb(51 65 85);'
      + 'font-weight:bold;color:rgb(251 191 36);font-size:12px;">' + name + '</div>';

    // Action buttons
    html += '<div style="padding:6px 8px;display:flex;flex-direction:column;gap:3px;">';

    html += '<button data-item-action="examine" '
      + 'style="text-align:left;padding:3px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">Examine</button>';

    html += '<button data-item-action="take" '
      + 'style="text-align:left;padding:3px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">Take</button>';

    html += '<button data-action="close" '
      + 'style="margin-top:1px;text-align:center;padding:3px 8px;background:rgb(51 65 85);border:none;'
      + 'border-radius:3px;color:rgb(100 116 139);font-size:11px;cursor:pointer;">Cancel</button>';

    html += '</div></div>';

    return html;
  }

  function close(options) {
    var panelEl = getPanelEl(options);
    if (!panelEl) return;
    panelEl.style.display = 'none';
    panelEl._item = null;
    panelEl._onCommand = null;
  }

  function open(item, x, y, options) {
    var panelEl = getPanelEl(options);
    if (!panelEl) return;
    panelEl._item = item;
    panelEl._onCommand = (options && options.onCommand) || null;
    panelEl.innerHTML = buildHtml(item);
    panelEl.style.left = (x || 0) + 'px';
    panelEl.style.top = (y || 0) + 'px';
    panelEl.style.display = 'block';
  }

  function handleClick(e, options) {
    var panelEl = getPanelEl(options);
    if (!panelEl) return;
    var target = e && e.target;
    if (!target) return;

    var action = target.getAttribute && target.getAttribute('data-action');
    if (action === 'close') {
      close(options);
      return;
    }

    var itemAction = target.getAttribute && target.getAttribute('data-item-action');
    if (itemAction) {
      var item = panelEl._item;
      var name = (item && item.name) || '';
      var command;
      if (itemAction === 'examine') {
        command = 'examine ' + name;
      } else if (itemAction === 'take') {
        command = 'take ' + name;
      }
      var onCommand = panelEl._onCommand;
      if (command && onCommand) {
        onCommand(command);
      }
      close(options);
    }
  }

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(PANEL_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = PANEL_ID;
    el.style.cssText = 'position:fixed;z-index:8500;display:none;';

    el.addEventListener('click', function (e) {
      handleClick(e, { panelEl: el, document: doc });
    });

    doc.body.appendChild(el);
    return el;
  }

  return {
    PANEL_ID: PANEL_ID,
    escapeHtml: escapeHtml,
    buildHtml: buildHtml,
    init: init,
    open: open,
    close: close,
    handleClick: handleClick
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ItemActions;
}
