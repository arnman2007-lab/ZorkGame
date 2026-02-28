'use strict';

var InventoryDragDrop = (function () {
  var _dragSourceSlot = -1;

  function _setupDropZone(slotEl, slotIndex, onMove) {
    slotEl.addEventListener('dragover', function (e) {
      e.preventDefault();
      slotEl.style.outline = '2px solid rgb(245 158 11)';
    });

    slotEl.addEventListener('dragleave', function () {
      slotEl.style.outline = '';
    });

    slotEl.addEventListener('drop', function (e) {
      e.preventDefault();
      slotEl.style.outline = '';
      if (_dragSourceSlot !== -1 && _dragSourceSlot !== slotIndex) {
        onMove(_dragSourceSlot, slotIndex);
      }
    });
  }

  // init: attach drop-zone listeners to all provided slot elements
  // options: { slots: Array<Element>, onMove: function(fromSlot, toSlot) }
  function init(options) {
    if (!options || !options.slots || !options.slots.length) return;
    var onMove = options.onMove || function () {};
    for (var i = 0; i < options.slots.length; i++) {
      _setupDropZone(options.slots[i], i, onMove);
    }
  }

  // enableDrag: mark a slot as draggable (has an item)
  function enableDrag(slotEl, slotIndex) {
    if (!slotEl) return;
    slotEl.setAttribute('draggable', 'true');

    if (slotEl._ddDragStartFn) {
      slotEl.removeEventListener('dragstart', slotEl._ddDragStartFn);
    }
    if (slotEl._ddDragEndFn) {
      slotEl.removeEventListener('dragend', slotEl._ddDragEndFn);
    }

    slotEl._ddDragStartFn = function () {
      _dragSourceSlot = slotIndex;
      slotEl.style.opacity = '0.5';
    };

    slotEl._ddDragEndFn = function () {
      slotEl.style.opacity = '';
      _dragSourceSlot = -1;
    };

    slotEl.addEventListener('dragstart', slotEl._ddDragStartFn);
    slotEl.addEventListener('dragend', slotEl._ddDragEndFn);
  }

  // disableDrag: remove draggable from a slot (slot is empty)
  function disableDrag(slotEl) {
    if (!slotEl) return;
    slotEl.removeAttribute('draggable');
    if (slotEl._ddDragStartFn) {
      slotEl.removeEventListener('dragstart', slotEl._ddDragStartFn);
      slotEl._ddDragStartFn = null;
    }
    if (slotEl._ddDragEndFn) {
      slotEl.removeEventListener('dragend', slotEl._ddDragEndFn);
      slotEl._ddDragEndFn = null;
    }
  }

  function getDragSourceSlot() {
    return _dragSourceSlot;
  }

  function resetDragState() {
    _dragSourceSlot = -1;
  }

  return {
    init: init,
    enableDrag: enableDrag,
    disableDrag: disableDrag,
    getDragSourceSlot: getDragSourceSlot,
    resetDragState: resetDragState
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InventoryDragDrop;
}
