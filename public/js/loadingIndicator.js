'use strict';

var LoadingIndicator = (function () {
  var INDICATOR_ID = 'game-loading-indicator';
  var _count = 0;

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getIndicatorEl(options) {
    if (options && options.indicatorEl) return options.indicatorEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(INDICATOR_ID);
  }

  // Shows loading indicator with optional message.
  // Stacking-safe: each show() must be paired with a hide().
  function show(message, options) {
    _count++;
    var el = getIndicatorEl(options);
    if (!el) return false;
    el.textContent = message || 'Loading\u2026';
    el.style.display = 'block';
    return true;
  }

  // Hides loading indicator. Only hides when all paired show() calls have been hidden.
  function hide(options) {
    if (_count > 0) _count--;
    var el = getIndicatorEl(options);
    if (!el) return false;
    if (_count === 0) {
      el.style.display = 'none';
    }
    return true;
  }

  // Returns true if one or more loading operations are in progress.
  function isActive() {
    return _count > 0;
  }

  // Resets the internal counter (useful in tests).
  function reset() {
    _count = 0;
  }

  // Disables el, shows loading indicator, calls asyncFn(done).
  // Caller must invoke done() when the action completes to restore el and hide indicator.
  function wrapAction(el, asyncFn, message, options) {
    if (!el || !asyncFn) return;
    if (el.disabled) return;
    el.disabled = true;
    var originalText = el.textContent;
    show(message || 'Loading\u2026', options);
    var finished = false;
    var done = function () {
      if (finished) return;
      finished = true;
      hide(options);
      el.disabled = false;
      el.textContent = originalText;
    };
    asyncFn(done);
  }

  // Creates the loading indicator DOM element and appends it to document.body.
  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(INDICATOR_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = INDICATOR_ID;
    el.style.cssText = 'position:fixed;z-index:9500;bottom:52px;left:50%;transform:translateX(-50%);'
      + 'background:rgba(15,23,42,0.95);border:1px solid rgb(71,85,105);border-radius:4px;'
      + 'padding:5px 14px;font-size:12px;color:rgb(203,213,225);display:none;'
      + 'pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.5);';

    doc.body.appendChild(el);
    return el;
  }

  return {
    INDICATOR_ID: INDICATOR_ID,
    show: show,
    hide: hide,
    isActive: isActive,
    reset: reset,
    wrapAction: wrapAction,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = LoadingIndicator;
}
