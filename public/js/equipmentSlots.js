'use strict';

var EquipmentSlots = (function () {
  var SLOTS = [
    { id: 'weapon',   label: 'Weapon' },
    { id: 'off_hand', label: 'Off-Hand' },
    { id: 'head',     label: 'Head' },
    { id: 'chest',    label: 'Chest' },
    { id: 'hands',    label: 'Hands' },
    { id: 'legs',     label: 'Legs' },
    { id: 'feet',     label: 'Feet' },
    { id: 'neck',     label: 'Neck' },
    { id: 'ring',     label: 'Ring' }
  ];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSlots() {
    return SLOTS.slice();
  }

  function buildEquippedMap(equippedItems) {
    var map = {};
    if (equippedItems) {
      equippedItems.forEach(function (item) {
        if (item && item.slot) map[item.slot] = item;
      });
    }
    return map;
  }

  // Pure function: returns an HTML string for a single equipment slot row
  function buildSlotHtml(slotDef, item) {
    if (!slotDef) return '';
    var hasItem = item && item.name;
    var itemText = hasItem ? escapeHtml(item.name) : '&mdash;';
    var itemClass = hasItem
      ? 'eq-slot-item text-amber-300 text-xs truncate'
      : 'eq-slot-item text-slate-600 text-xs italic';
    return '<div class="flex justify-between items-center py-0.5" data-slot="' + escapeHtml(slotDef.id) + '">'
      + '<span class="text-slate-500 text-xs">' + escapeHtml(slotDef.label) + '</span>'
      + '<span class="' + itemClass + '">' + itemText + '</span>'
      + '</div>';
  }

  // Render all slots into a container element (sets innerHTML)
  function render(container, equippedItems) {
    if (!container) return;
    var equippedMap = buildEquippedMap(equippedItems);
    var html = '';
    SLOTS.forEach(function (slotDef) {
      html += buildSlotHtml(slotDef, equippedMap[slotDef.id] || null);
    });
    container.innerHTML = html;
  }

  // Update slot item display without full re-render
  // options: { document } — override document for testability
  function update(equippedItems, options) {
    var doc = (options && options.document) ? options.document
      : (typeof document !== 'undefined' ? document : null);
    if (!doc) return;
    var equippedMap = buildEquippedMap(equippedItems);
    SLOTS.forEach(function (slotDef) {
      var slotEl = doc.querySelector('[data-slot="' + slotDef.id + '"]');
      if (!slotEl) return;
      var itemEl = slotEl.querySelector('.eq-slot-item');
      if (!itemEl) return;
      var item = equippedMap[slotDef.id] || null;
      itemEl.textContent = item ? item.name : '\u2014';
      itemEl.className = item
        ? 'eq-slot-item text-amber-300 text-xs truncate'
        : 'eq-slot-item text-slate-600 text-xs italic';
    });
  }

  return {
    getSlots: getSlots,
    buildSlotHtml: buildSlotHtml,
    buildEquippedMap: buildEquippedMap,
    escapeHtml: escapeHtml,
    render: render,
    update: update
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = EquipmentSlots;
}
