'use strict';

// AutoSaveNotification: brief toast shown when the game auto-saves.
// Follows the same IIFE/module.exports pattern as other frontend modules.
var AutoSaveNotification = (function () {
  var NOTIFICATION_ID = 'auto-save-notification';
  var DEFAULT_DURATION = 2000;
  var _visible = false;
  var _hideTimer = null;

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getSetTimeout(options) {
    return (options && options.setTimeout) || (typeof setTimeout !== 'undefined' ? setTimeout : null);
  }

  function getClearTimeout(options) {
    return (options && options.clearTimeout) || (typeof clearTimeout !== 'undefined' ? clearTimeout : null);
  }

  function getEl(options) {
    if (options && options.notificationEl) return options.notificationEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(NOTIFICATION_ID);
  }

  // Show the notification with an optional message.
  // Auto-hides after duration ms (default 2000).
  function show(message, options) {
    var el = getEl(options);
    if (!el) return false;

    var duration = (options && options.duration != null) ? options.duration : DEFAULT_DURATION;
    var st = getSetTimeout(options);
    var ct = getClearTimeout(options);

    // Cancel any pending auto-hide
    if (_hideTimer !== null && ct) {
      ct(_hideTimer);
      _hideTimer = null;
    }

    el.textContent = message || 'Game Saved';
    el.style.display = 'block';
    el.style.opacity = '1';
    _visible = true;

    if (duration > 0 && st) {
      _hideTimer = st(function () {
        _hideTimer = null;
        hide(options);
      }, duration);
    }

    return true;
  }

  // Immediately hide the notification.
  function hide(options) {
    var el = getEl(options);
    _visible = false;
    if (!el) return false;
    el.style.display = 'none';
    return true;
  }

  // Returns true if the notification is currently visible.
  function isVisible() {
    return _visible;
  }

  // Reset internal state (for tests).
  function _reset() {
    _visible = false;
    _hideTimer = null;
  }

  // Creates the notification DOM element and appends it to document.body.
  // Idempotent — returns existing element if already initialised.
  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(NOTIFICATION_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = NOTIFICATION_ID;
    el.style.cssText = 'position:fixed;z-index:9400;bottom:84px;left:50%;transform:translateX(-50%);'
      + 'background:rgba(15,23,42,0.92);border:1px solid rgb(34,197,94);border-radius:4px;'
      + 'padding:4px 12px;font-size:11px;color:rgb(134,239,172);display:none;'
      + 'pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,0.4);';

    doc.body.appendChild(el);
    return el;
  }

  return {
    NOTIFICATION_ID: NOTIFICATION_ID,
    DEFAULT_DURATION: DEFAULT_DURATION,
    init: init,
    show: show,
    hide: hide,
    isVisible: isVisible,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AutoSaveNotification;
}
