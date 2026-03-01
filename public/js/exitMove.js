'use strict';

var ExitMove = (function () {
  var CONTAINER_ID = 'location-exits';
  var EXIT_ATTR = 'data-exit-dir';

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

  function getContainerEl(options) {
    if (options && options.containerEl) return options.containerEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // Builds inner HTML for the exits list
  function buildHtml(exits) {
    if (!exits || exits.length === 0) return '';

    var html = '<span class="text-slate-500 text-xs uppercase tracking-wide mr-1">Exits:</span>';

    exits.forEach(function (exit, idx) {
      var dir = escapeHtml(String(exit));
      html += '<button ' + EXIT_ATTR + '="' + dir + '" '
        + 'class="text-cyan-400 hover:text-cyan-300 text-xs underline decoration-dotted transition-colors" '
        + 'style="background:none;border:none;padding:0;font-family:inherit;cursor:pointer;">'
        + dir + '</button>';
      if (idx < exits.length - 1) {
        html += '<span class="text-slate-600">, </span>';
      }
    });

    return html;
  }

  function render(exits, options) {
    var containerEl = getContainerEl(options);
    if (!containerEl) return;
    containerEl._onCommand = (options && options.onCommand) || null;
    containerEl.innerHTML = buildHtml(exits);
  }

  function handleClick(e, options) {
    var containerEl = getContainerEl(options);
    if (!containerEl) return;
    var target = e && e.target;
    if (!target) return;

    var dir = target.getAttribute && target.getAttribute(EXIT_ATTR);
    if (!dir) return;

    var onCommand = containerEl._onCommand;
    if (onCommand) {
      onCommand(dir);
    }
  }

  function init(options) {
    var containerEl = getContainerEl(options);
    if (!containerEl) return null;

    containerEl.addEventListener('click', function (e) {
      handleClick(e, { containerEl: containerEl, document: getDoc(options) });
    });

    return containerEl;
  }

  return {
    CONTAINER_ID: CONTAINER_ID,
    EXIT_ATTR: EXIT_ATTR,
    escapeHtml: escapeHtml,
    buildHtml: buildHtml,
    render: render,
    handleClick: handleClick,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ExitMove;
}
