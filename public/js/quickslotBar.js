/**
 * Quickslot Bar
 * Renders 10 quickslot buttons above the command input.
 * - Click a slot to use the assigned item (sends "use <item>" command)
 * - Right-click a slot to clear it
 * - Keyboard shortcuts: 1-9 map to slots 1-9, 0 maps to slot 10
 * - Items can be assigned by typing: /quickslot <slot> <item name>
 */
(function () {
  'use strict';

  var MAX_SLOTS = 10;

  /** @type {Object.<number, string>} slot (1-10) -> itemName */
  var slots = {};

  var STORAGE_KEY = 'qs_slots';

  // ─── Persistence ──────────────────────────────────────────────────────────

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(slots)); } catch (_) {}
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) slots = JSON.parse(raw) || {};
    } catch (_) { slots = {}; }
  }

  // ─── Dispatch game command ─────────────────────────────────────────────────

  function dispatchCommand(cmd) {
    document.dispatchEvent(new CustomEvent('gameCommand', { detail: { command: cmd } }));
  }

  // ─── Slot operations ──────────────────────────────────────────────────────

  function setSlot(slot, itemName) {
    if (slot < 1 || slot > MAX_SLOTS) return;
    var name = String(itemName || '').trim();
    if (!name) return;
    slots[slot] = name;
    save();
    renderSlot(slot);
  }

  function clearSlot(slot) {
    delete slots[slot];
    save();
    renderSlot(slot);
  }

  function useSlot(slot) {
    var item = slots[slot];
    if (!item) return;
    dispatchCommand('use ' + item);
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  function getSlotEl(slot) {
    return document.getElementById('qs-slot-' + slot);
  }

  function renderSlot(slot) {
    var el = getSlotEl(slot);
    if (!el) return;
    var item = slots[slot] || null;
    var keyLabel = slot === 10 ? '0' : String(slot);
    el.innerHTML =
      '<span class="qs-key">' + keyLabel + '</span>' +
      '<span class="qs-item">' + (item ? escapeHtml(item) : '') + '</span>';
    el.title = item ? item + '\nClick to use\nRight-click to clear' : 'Empty slot\nUse /quickslot ' + slot + ' <item>';
    el.classList.toggle('qs-empty', !item);
    el.classList.toggle('qs-assigned', !!item);
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function render(container) {
    container.innerHTML = '';
    for (var i = 1; i <= MAX_SLOTS; i++) {
      var btn = document.createElement('button');
      btn.id = 'qs-slot-' + i;
      btn.className = 'qs-slot qs-empty';
      btn.type = 'button';
      btn.setAttribute('data-slot', i);
      container.appendChild(btn);
      renderSlot(i);
    }
  }

  // ─── Init ─────────────────────────────────────────────────────────────────

  function init() {
    var bar = document.getElementById('quickslot-bar');
    if (!bar) return;

    load();
    render(bar);

    // Click: use slot
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('.qs-slot');
      if (!btn) return;
      useSlot(parseInt(btn.getAttribute('data-slot'), 10));
    });

    // Right-click: clear slot
    bar.addEventListener('contextmenu', function (e) {
      var btn = e.target.closest('.qs-slot');
      if (!btn) return;
      e.preventDefault();
      clearSlot(parseInt(btn.getAttribute('data-slot'), 10));
    });

    // Keyboard shortcuts (1-9 = slots 1-9, 0 = slot 10)
    document.addEventListener('keydown', function (e) {
      // Don't fire when typing in an input/textarea
      var tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      var key = e.key;
      var slot = key === '0' ? 10 : (key >= '1' && key <= '9' ? parseInt(key, 10) : null);
      if (slot) useSlot(slot);
    });

    // Listen for /quickslot command from the game input parser
    document.addEventListener('quickslotAssign', function (e) {
      if (e.detail && e.detail.slot && e.detail.itemName) {
        setSlot(e.detail.slot, e.detail.itemName);
      }
    });

    // Command interceptor: parse "/quickslot <slot> <item>" from game input
    document.addEventListener('gameCommandBeforeDispatch', function (e) {
      if (!e.detail || !e.detail.command) return;
      var cmd = e.detail.command.trim();
      var match = cmd.match(/^\/quickslot\s+(\d+)\s+(.+)$/i);
      if (match) {
        e.preventDefault && e.preventDefault();
        var slot = parseInt(match[1], 10);
        var item = match[2].trim();
        setSlot(slot, item);
        e.detail.handled = true;
      }
    });
  }

  // Expose minimal API for external use (e.g., commandInput.js integration)
  window.QuickslotBar = { init: init, setSlot: setSlot, clearSlot: clearSlot, useSlot: useSlot };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
