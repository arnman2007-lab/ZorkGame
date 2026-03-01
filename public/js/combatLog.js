'use strict';

var CombatLog = (function () {
  var CONTAINER_ID = 'combat-log-display';
  var MAX_ENTRIES = 20;

  var _entries = [];

  var ENTRY_COLORS = {
    damage_dealt:    'rgb(34 197 94)',    // green-500  — player hits enemy
    damage_received: 'rgb(239 68 68)',    // red-500    — enemy hits player
    heal:            'rgb(59 130 246)',   // blue-500   — healing
    miss:            'rgb(234 179 8)',    // yellow-500 — missed attack
    xp:              'rgb(168 85 247)',   // purple-500 — experience gained
    system:          'rgb(148 163 184)',  // slate-400  — system messages
    info:            'rgb(148 163 184)'   // slate-400  — general info
  };

  // _escapeHtml: guards against XSS in user-supplied strings
  function _escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // _entryColor: returns color string for a given entry type
  function _entryColor(type) {
    return ENTRY_COLORS[type] || ENTRY_COLORS.info;
  }

  // buildEntryHtml: returns HTML string for a single log entry
  // entry: { type, message }
  function buildEntryHtml(entry) {
    var e = entry || {};
    var color = _entryColor(typeof e.type === 'string' ? e.type : 'info');
    var msg = _escapeHtml(typeof e.message === 'string' ? e.message : '');
    return '<div style="'
      + 'color:' + color + ';'
      + 'font-size:11px;'
      + 'line-height:1.5;'
      + 'padding:2px 0;'
      + 'border-bottom:1px solid rgba(51,65,85,0.4);'
      + '">'
      + msg
      + '</div>';
  }

  // buildHtml: returns full inner HTML string for the log container
  // entries: array of entry objects
  function buildHtml(entries) {
    var list = Array.isArray(entries) ? entries : [];
    var rows = '';
    for (var i = 0; i < list.length; i++) {
      rows += buildEntryHtml(list[i]);
    }
    return '<div style="'
        + 'color:rgb(100 116 139);'
        + 'font-size:9px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;'
        + 'margin-bottom:4px;'
        + '">Combat Log</div>'
      + '<div id="' + CONTAINER_ID + '-list" style="'
        + 'overflow-y:auto;max-height:130px;'
        + '">'
      + rows
      + '</div>';
  }

  // _getEl: returns the container DOM element
  function _getEl(options) {
    if (options && options.containerEl !== undefined) return options.containerEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // _getListEl: returns the scrollable list element inside the container
  function _getListEl(options) {
    if (options && options.listEl !== undefined) return options.listEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID + '-list');
  }

  // init: creates the log container and appends to body (hidden by default)
  // options: { document }
  // Returns the container element, or null if document is unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(CONTAINER_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = CONTAINER_ID;
    el.style.cssText = 'display:none;position:fixed;bottom:80px;left:10px;width:260px;'
      + 'background:rgba(15,23,42,0.93);'
      + 'border:1px solid rgb(51 65 85);'
      + 'border-radius:5px;'
      + 'padding:8px 10px;'
      + 'z-index:101;'
      + 'pointer-events:none;';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders current entries into the container and makes it visible
  // options: { document, containerEl }
  function show(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(_entries);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the container (entries are preserved in memory)
  // options: { document, containerEl }
  function hide(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.style.display = 'none';
    return true;
  }

  // addEntry: adds a new entry, enforces MAX_ENTRIES cap, updates DOM
  // entry: { type, message }
  // options: { document, containerEl, listEl }
  // Returns true if DOM was updated, false if container not found.
  function addEntry(entry, options) {
    var e = { type: 'info', message: '' };
    if (entry && typeof entry === 'object') {
      if (typeof entry.type    === 'string') e.type    = entry.type;
      if (typeof entry.message === 'string') e.message = entry.message;
    }
    _entries.push(e);
    if (_entries.length > MAX_ENTRIES) {
      _entries.splice(0, _entries.length - MAX_ENTRIES);
    }

    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(_entries);

    var listEl = _getListEl(options);
    if (listEl) {
      listEl.scrollTop = listEl.scrollHeight;
    }
    return true;
  }

  // clear: resets internal entry list and optionally clears DOM
  // Always resets _entries regardless of DOM availability.
  // options: { document, containerEl }
  function clear(options) {
    _entries = [];
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml([]);
    return true;
  }

  // isVisible: returns true when the container is currently shown
  // options: { document, containerEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  // getEntries: returns a shallow copy of the current entries array (for testing)
  function getEntries() {
    return _entries.slice();
  }

  return {
    CONTAINER_ID:   CONTAINER_ID,
    MAX_ENTRIES:    MAX_ENTRIES,
    ENTRY_COLORS:   ENTRY_COLORS,
    buildEntryHtml: buildEntryHtml,
    buildHtml:      buildHtml,
    _escapeHtml:    _escapeHtml,
    _entryColor:    _entryColor,
    _getEl:         _getEl,
    init:           init,
    show:           show,
    hide:           hide,
    addEntry:       addEntry,
    clear:          clear,
    isVisible:      isVisible,
    getEntries:     getEntries
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatLog;
}
