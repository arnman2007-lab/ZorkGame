'use strict';

// OrientationMode - Detects and manages portrait/landscape orientation on
// mobile devices. Applies a data-orientation attribute to <html> and body
// CSS classes so CSS rules and other JS modules can respond to changes.
//
// Usage:
//   OrientationMode.init({ window: window, document: document });
//   OrientationMode.getOrientation() // => 'portrait' | 'landscape'
//   OrientationMode.addListener(function (orientation) { ... });

var OrientationMode = (function () {
  var PORTRAIT   = 'portrait';
  var LANDSCAPE  = 'landscape';
  var ATTR       = 'data-orientation';
  var EVENT_NAME = 'orientationmodechange';

  var _listeners = [];

  // ── helpers ────────────────────────────────────────────────────────────────

  function getWin(options) {
    return (options && options.window) || (typeof window !== 'undefined' ? window : null);
  }

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  // ── orientation detection ──────────────────────────────────────────────────

  // Determine current orientation from window object.
  function detectOrientation(win) {
    if (!win) return PORTRAIT;

    // Prefer matchMedia — most reliable across browsers.
    if (win.matchMedia) {
      try {
        var mq = win.matchMedia('(orientation: portrait)');
        return mq.matches ? PORTRAIT : LANDSCAPE;
      } catch (e) { /* fall through */ }
    }

    // Fallback: compare inner dimensions.
    var w = win.innerWidth  || 0;
    var h = win.innerHeight || 0;
    return h >= w ? PORTRAIT : LANDSCAPE;
  }

  // ── DOM application ────────────────────────────────────────────────────────

  // Set data-orientation on <html> and body orientation class.
  function applyOrientation(orientation, doc) {
    if (!doc || !doc.documentElement) return;
    doc.documentElement.setAttribute(ATTR, orientation);
    if (doc.body) {
      doc.body.classList.remove('orientation-portrait', 'orientation-landscape');
      doc.body.classList.add('orientation-' + orientation);
    }
  }

  // ── event dispatch ─────────────────────────────────────────────────────────

  function dispatchChange(orientation, doc) {
    // Notify registered JS listeners.
    for (var i = 0; i < _listeners.length; i++) {
      try { _listeners[i](orientation); } catch (e) { /* ignore */ }
    }
    // Dispatch a DOM event on <html> for any external subscribers.
    if (!doc || !doc.documentElement) return;
    try {
      var evt;
      if (typeof CustomEvent === 'function') {
        evt = new CustomEvent(EVENT_NAME, { detail: { orientation: orientation }, bubbles: true });
      } else {
        evt = doc.createEvent('Event');
        evt.initEvent(EVENT_NAME, true, false);
        evt.orientation = orientation;
      }
      doc.documentElement.dispatchEvent(evt);
    } catch (e) { /* ignore */ }
  }

  // ── internal update ────────────────────────────────────────────────────────

  function _update(options) {
    var win         = getWin(options);
    var doc         = getDoc(options);
    var orientation = detectOrientation(win);
    applyOrientation(orientation, doc);
    dispatchChange(orientation, doc);
  }

  // ── public API ─────────────────────────────────────────────────────────────

  function getOrientation(options) {
    return detectOrientation(getWin(options));
  }

  function addListener(fn) {
    if (typeof fn === 'function') _listeners.push(fn);
  }

  function removeListener(fn) {
    _listeners = _listeners.filter(function (l) { return l !== fn; });
  }

  function init(options) {
    var win = getWin(options);

    // Apply orientation immediately on init.
    _update(options);

    if (!win) return;

    // orientationchange fires on most mobile browsers.
    win.addEventListener('orientationchange', function () { _update(options); });

    // resize catches desktop windows and some Android browsers that skip
    // orientationchange.
    win.addEventListener('resize', function () { _update(options); });

    // Modern Screen Orientation API (Chrome, Firefox).
    if (win.screen && win.screen.orientation) {
      try {
        win.screen.orientation.addEventListener('change', function () { _update(options); });
      } catch (e) { /* ignore — not all browsers support this */ }
    }
  }

  return {
    PORTRAIT:          PORTRAIT,
    LANDSCAPE:         LANDSCAPE,
    ATTR:              ATTR,
    EVENT_NAME:        EVENT_NAME,
    detectOrientation: detectOrientation,
    applyOrientation:  applyOrientation,
    getOrientation:    getOrientation,
    addListener:       addListener,
    removeListener:    removeListener,
    init:              init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OrientationMode;
}
