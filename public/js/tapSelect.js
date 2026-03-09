'use strict';

// TapSelect - Enables immediate tap-to-select on mobile for clickable elements.
// Elements marked with [data-tap-select] receive an immediate click on touchend
// when the touch has not moved (preventing the 300ms synthetic click delay).
//
// Usage:
//   TapSelect.init({ el: document.body });
//   // Mark clickable elements: <button data-tap-select="true">...</button>

var TapSelect = (function () {
  var TAP_MAX_DISTANCE = 10; // pixels; movement beyond this = swipe, not tap
  var ATTR = 'data-tap-select';

  // Keyed by touch identifier: { startX, startY, target }
  var _touches = {};

  // Walk up DOM tree to find nearest ancestor (inclusive) with data-tap-select
  function findTapTarget(el) {
    var node = el;
    while (node && node.tagName) {
      if (node.getAttribute && node.getAttribute(ATTR) !== null) return node;
      node = node.parentElement || null;
    }
    return null;
  }

  function handleTouchStart(e) {
    if (!e || !e.changedTouches) return;
    var target = e.target || null;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      _touches[t.identifier] = { startX: t.clientX, startY: t.clientY, target: target };
    }
  }

  function handleTouchEnd(e) {
    if (!e || !e.changedTouches) return;
    var prevented = false;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      var start = _touches[t.identifier];
      if (!start) continue;
      delete _touches[t.identifier];

      var dx = t.clientX - start.startX;
      var dy = t.clientY - start.startY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > TAP_MAX_DISTANCE) continue; // swipe, not a tap

      var tapTarget = findTapTarget(start.target);
      if (!tapTarget) continue;

      // Prevent the 300ms delayed synthetic click and fire immediately
      if (!prevented && e.preventDefault) {
        e.preventDefault();
        prevented = true;
      }
      tapTarget.click();
    }
  }

  function reset() {
    _touches = {};
  }

  function init(options) {
    var el = (options && options.el) || null;
    if (!el) {
      var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
      el = doc && doc.body;
    }
    if (!el) return null;

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchend', handleTouchEnd);
    return el;
  }

  return {
    TAP_MAX_DISTANCE: TAP_MAX_DISTANCE,
    ATTR: ATTR,
    findTapTarget: findTapTarget,
    handleTouchStart: handleTouchStart,
    handleTouchEnd: handleTouchEnd,
    reset: reset,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TapSelect;
}
