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

  // Compass order and full names for exit directions
  var DIR_ORDER = ['n', 'e', 's', 'w'];
  var DIR_NAMES = { n: 'North', e: 'East', s: 'South', w: 'West' };

  // Builds inner HTML for the exits list
  function buildHtml(exits) {
    if (!exits || exits.length === 0) return '';

    // Sort exits in compass order: N, E, S, W
    var sorted = exits.slice().sort(function (a, b) {
      var ai = DIR_ORDER.indexOf(a);
      var bi = DIR_ORDER.indexOf(b);
      if (ai === -1) ai = 99;
      if (bi === -1) bi = 99;
      return ai - bi;
    });

    var html = '<span class="text-slate-500 text-xs uppercase tracking-wide mr-1">Exits:</span>';

    sorted.forEach(function (exit, idx) {
      var dir = escapeHtml(String(exit));
      var label = escapeHtml(DIR_NAMES[exit] || exit);
      html += '<button ' + EXIT_ATTR + '="' + dir + '" '
        + 'class="text-cyan-400 hover:text-cyan-300 text-xs underline decoration-dotted transition-colors" '
        + 'style="background:none;border:none;padding:0;font-family:inherit;cursor:pointer;">'
        + label + '</button>';
      if (idx < sorted.length - 1) {
        html += '<span class="text-slate-600">, </span>';
      }
    });

    return html;
  }

  // buildDoorsHtml: renders door exits as amber-colored clickable links
  function buildDoorsHtml(doors) {
    if (!doors || doors.length === 0) return '';
    var html = '';
    doors.forEach(function (door) {
      var dir = escapeHtml(String(door.dir || door));
      var name = escapeHtml(door.doorName || 'Building');
      html += ' <button ' + EXIT_ATTR + '="' + dir + '" '
        + 'class="text-amber-400 hover:text-amber-300 text-xs underline decoration-dotted transition-colors" '
        + 'style="background:none;border:none;padding:0;font-family:inherit;cursor:pointer;" '
        + 'title="Enter ' + name + '">'
        + '&#x1F6AA; ' + name + '</button>';
    });
    return html;
  }

  function render(exitsOrData, options) {
    var containerEl = getContainerEl(options);
    if (!containerEl) return;
    containerEl._onCommand = (options && options.onCommand) || null;
    // Accept either plain array (backward compat) or { exits, doors } object
    var exits = Array.isArray(exitsOrData) ? exitsOrData : (exitsOrData && exitsOrData.exits) || [];
    var doors  = (!Array.isArray(exitsOrData) && exitsOrData && exitsOrData.doors) || [];
    var html = buildHtml(exits);
    if (doors.length) {
      if (html) html += '<span class="text-slate-600">, </span>';
      else html = '<span class="text-slate-500 text-xs uppercase tracking-wide mr-1">Exits:</span>';
      html += buildDoorsHtml(doors);
    }
    containerEl.innerHTML = html;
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
