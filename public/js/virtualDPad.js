'use strict';

// VirtualDPad - Renders an 8-direction movement pad on mobile and dispatches
// gameCommand events (n/s/e/w/ne/nw/se/sw) when buttons are tapped.

var VirtualDPad = (function () {
  // 3x3 grid layout: [row][col] = { dir, label } or null for center
  var GRID = [
    [{ dir: 'nw', label: '↖' }, { dir: 'n',  label: '↑' }, { dir: 'ne', label: '↗' }],
    [{ dir: 'w',  label: '←' }, null,                        { dir: 'e',  label: '→' }],
    [{ dir: 'sw', label: '↙' }, { dir: 's',  label: '↓' }, { dir: 'se', label: '↘' }]
  ];

  var CONTAINER_ID = 'virtual-dpad';

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function dispatchCommand(dir, options) {
    var onCommand = options && options.onCommand;
    if (typeof onCommand === 'function') {
      onCommand(dir);
      return;
    }
    var doc = getDoc(options);
    if (doc) {
      var evt = new (doc.CustomEvent || CustomEvent)('gameCommand', { detail: { command: dir } });
      doc.dispatchEvent(evt);
    }
  }

  function createButton(cell, options) {
    var doc = getDoc(options);
    var btn = doc.createElement('button');
    btn.setAttribute('type', 'button');
    btn.setAttribute('data-dir', cell.dir);
    btn.setAttribute('aria-label', 'Move ' + cell.dir.toUpperCase());
    btn.textContent = cell.label;
    btn.className = 'dpad-btn';
    btn.addEventListener('click', function () {
      dispatchCommand(cell.dir, options);
    });
    return btn;
  }

  function createCenterEl(doc) {
    var el = doc.createElement('div');
    el.className = 'dpad-center';
    return el;
  }

  function render(containerEl, options) {
    var doc = getDoc(options);
    containerEl.innerHTML = '';
    for (var r = 0; r < GRID.length; r++) {
      for (var c = 0; c < GRID[r].length; c++) {
        var cell = GRID[r][c];
        if (cell === null) {
          containerEl.appendChild(createCenterEl(doc));
        } else {
          containerEl.appendChild(createButton(cell, options));
        }
      }
    }
  }

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;

    var containerEl = (options && options.containerEl)
      ? options.containerEl
      : doc.getElementById(CONTAINER_ID);

    if (!containerEl) return null;

    render(containerEl, options);
    return containerEl;
  }

  return {
    CONTAINER_ID: CONTAINER_ID,
    GRID: GRID,
    dispatchCommand: dispatchCommand,
    render: render,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = VirtualDPad;
}
