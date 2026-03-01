'use strict';

var PlayerActions = (function () {
  var PANEL_ID = 'player-actions-panel';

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

  // Builds inner HTML for the player action panel
  function buildHtml(player) {
    var name = (player && player.name) ? escapeHtml(player.name) : 'Player';

    var html = '<div class="player-actions-inner" style="background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:6px;min-width:160px;box-shadow:0 4px 12px rgba(0,0,0,0.6);">';

    // Header
    html += '<div class="player-actions-header" style="padding:6px 10px 4px;border-bottom:1px solid rgb(51 65 85);'
      + 'font-weight:bold;color:rgb(96 165 250);font-size:12px;">' + name + '</div>';

    // Action buttons
    html += '<div style="padding:6px 8px;display:flex;flex-direction:column;gap:3px;">';

    html += '<button data-player-action="profile" '
      + 'style="text-align:left;padding:3px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">View Profile</button>';

    html += '<button data-player-action="trade" '
      + 'style="text-align:left;padding:3px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">Trade</button>';

    html += '<button data-player-action="whisper" '
      + 'style="text-align:left;padding:3px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">Whisper</button>';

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
    panelEl._player = null;
    panelEl._onCommand = null;
  }

  function open(player, x, y, options) {
    var panelEl = getPanelEl(options);
    if (!panelEl) return;
    panelEl._player = player;
    panelEl._onCommand = (options && options.onCommand) || null;
    panelEl.innerHTML = buildHtml(player);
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

    var playerAction = target.getAttribute && target.getAttribute('data-player-action');
    if (playerAction) {
      var player = panelEl._player;
      var name = (player && player.name) || '';
      var command;
      if (playerAction === 'profile') {
        command = 'profile ' + name;
      } else if (playerAction === 'trade') {
        command = 'trade ' + name;
      } else if (playerAction === 'whisper') {
        command = 'whisper ' + name;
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
  module.exports = PlayerActions;
}
