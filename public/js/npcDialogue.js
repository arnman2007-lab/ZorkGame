'use strict';

var NpcDialogue = (function () {
  var MODAL_ID = 'npc-dialogue-modal';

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

  function getModalEl(options) {
    if (options && options.modalEl) return options.modalEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(MODAL_ID);
  }

  // Builds inner HTML for the dialogue panel (rendered inside the overlay element)
  function buildHtml(npc) {
    var name = (npc && npc.name) ? escapeHtml(npc.name) : 'NPC';
    var dialogue = (npc && npc.dialogue) ? escapeHtml(npc.dialogue) : 'The ' + name + ' looks at you.';
    var choices = (npc && Array.isArray(npc.choices)) ? npc.choices : [];

    var html = '<div class="npc-dlg-panel" style="background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:6px;min-width:280px;max-width:420px;box-shadow:0 8px 24px rgba(0,0,0,0.6);">';

    // Header
    html += '<div class="npc-dlg-header" style="padding:8px 12px 6px;border-bottom:1px solid rgb(51 65 85);'
      + 'font-weight:bold;color:rgb(34 197 94);font-size:13px;">' + name + '</div>';

    // Dialogue text
    html += '<div class="npc-dlg-text" style="padding:10px 12px;color:rgb(203 213 225);font-size:12px;line-height:1.5;">'
      + dialogue + '</div>';

    // Action buttons
    html += '<div style="padding:6px 12px 10px;display:flex;flex-direction:column;gap:4px;">';

    if (choices.length === 0) {
      // Default: show a single "Talk to NPC" button
      html += '<button data-choice-idx="-1" '
        + 'style="text-align:left;padding:4px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
        + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">'
        + 'Talk to ' + name + '</button>';
    } else {
      choices.forEach(function (choice, idx) {
        var label = escapeHtml(choice.text || ('Option ' + (idx + 1)));
        html += '<button data-choice-idx="' + idx + '" '
          + 'style="text-align:left;padding:4px 8px;background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
          + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">'
          + label + '</button>';
      });
    }

    html += '<button data-action="close" '
      + 'style="margin-top:2px;text-align:center;padding:4px 8px;background:rgb(51 65 85);border:none;'
      + 'border-radius:3px;color:rgb(100 116 139);font-size:11px;cursor:pointer;">Close</button>';
    html += '</div></div>';

    return html;
  }

  function close(options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    modalEl.style.display = 'none';
    modalEl._npc = null;
    modalEl._onCommand = null;
  }

  function open(npc, options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    modalEl._npc = npc;
    modalEl._onCommand = (options && options.onCommand) || null;
    modalEl.innerHTML = buildHtml(npc);
    modalEl.style.display = 'flex';
  }

  function handleClick(e, options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    var target = e && e.target;
    if (!target) return;

    // Click on the overlay background itself (not a child element)
    if (target === modalEl) {
      close(options);
      return;
    }

    var action = target.getAttribute && target.getAttribute('data-action');
    if (action === 'close') {
      close(options);
      return;
    }

    var choiceIdxStr = target.getAttribute && target.getAttribute('data-choice-idx');
    if (choiceIdxStr != null) {
      var idx = parseInt(choiceIdxStr, 10);
      var npc = modalEl._npc;
      var choices = (npc && Array.isArray(npc.choices)) ? npc.choices : [];
      var command;
      if (idx < 0 || choices.length === 0) {
        command = 'talk ' + ((npc && npc.name) || '');
      } else if (idx < choices.length) {
        command = choices[idx].command || ('talk ' + ((npc && npc.name) || ''));
      }
      var onCommand = modalEl._onCommand;
      if (command && onCommand) {
        onCommand(command);
      }
      close(options);
    }
  }

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(MODAL_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = MODAL_ID;
    el.style.cssText = 'position:fixed;z-index:9000;inset:0;background:rgba(0,0,0,0.6);'
      + 'display:none;align-items:center;justify-content:center;';

    el.addEventListener('click', function (e) {
      handleClick(e, { modalEl: el, document: doc });
    });

    doc.body.appendChild(el);
    return el;
  }

  return {
    MODAL_ID: MODAL_ID,
    escapeHtml: escapeHtml,
    buildHtml: buildHtml,
    init: init,
    open: open,
    close: close,
    handleClick: handleClick
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NpcDialogue;
}
