'use strict';

// SwipeGestures - Detects touch swipe directions on mobile and dispatches
// gameCommand events (n/s/e/w/ne/nw/se/sw) for navigation.

var SwipeGestures = (function () {
  var MIN_DISTANCE = 40; // pixels required to register a swipe
  var CONTAINER_ID = 'game-main';

  // Maps swipe angle (degrees, 0 = right, CCW positive) to compass direction.
  // Sectors are 45 degrees wide centered on each direction.
  var ANGLE_MAP = [
    { min: -22.5,  max: 22.5,   dir: 'e'  },
    { min: 22.5,   max: 67.5,   dir: 'ne' },
    { min: 67.5,   max: 112.5,  dir: 'n'  },
    { min: 112.5,  max: 157.5,  dir: 'nw' },
    { min: -67.5,  max: -22.5,  dir: 'se' },
    { min: -112.5, max: -67.5,  dir: 's'  },
    { min: -157.5, max: -112.5, dir: 'sw' }
    // w covers the remaining range: abs(angle) >= 157.5
  ];

  var _touchStartX = null;
  var _touchStartY = null;

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getContainerEl(options) {
    if (options && options.containerEl) return options.containerEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // Returns direction string for a swipe, or null if below threshold.
  function calculateSwipe(startX, startY, endX, endY, minDist) {
    var threshold = (minDist !== undefined) ? minDist : MIN_DISTANCE;
    var dx = endX - startX;
    var dy = startY - endY; // invert Y: swipe up = positive
    var dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < threshold) return null;

    var angle = Math.atan2(dy, dx) * 180 / Math.PI;

    for (var i = 0; i < ANGLE_MAP.length; i++) {
      var sector = ANGLE_MAP[i];
      if (angle >= sector.min && angle < sector.max) {
        return sector.dir;
      }
    }
    return 'w'; // everything else (abs(angle) >= 157.5)
  }

  function isInputElement(el) {
    if (!el) return false;
    var tag = el.tagName && el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  function handleTouchStart(e) {
    if (!e || !e.touches || e.touches.length !== 1) return;
    // Ignore swipes that start on input elements
    if (isInputElement(e.target)) {
      _touchStartX = null;
      _touchStartY = null;
      return;
    }
    _touchStartX = e.touches[0].clientX;
    _touchStartY = e.touches[0].clientY;
  }

  function handleTouchEnd(e, options) {
    if (_touchStartX === null || _touchStartY === null) return;
    if (!e || !e.changedTouches || e.changedTouches.length === 0) return;

    var endX = e.changedTouches[0].clientX;
    var endY = e.changedTouches[0].clientY;
    var dir = calculateSwipe(_touchStartX, _touchStartY, endX, endY);

    _touchStartX = null;
    _touchStartY = null;

    if (!dir) return;

    var onCommand = options && options.onCommand;
    if (typeof onCommand === 'function') {
      onCommand(dir);
      return;
    }

    // Default: dispatch gameCommand event on document
    var doc = getDoc(options);
    if (doc) {
      var evt = new (doc.CustomEvent || CustomEvent)('gameCommand', { detail: { command: dir } });
      doc.dispatchEvent(evt);
    }
  }

  // Reset internal touch state (useful for testing)
  function reset() {
    _touchStartX = null;
    _touchStartY = null;
  }

  function init(options) {
    var containerEl = getContainerEl(options);
    if (!containerEl) return null;

    containerEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    containerEl.addEventListener('touchend', function (e) {
      handleTouchEnd(e, options);
    }, { passive: true });

    return containerEl;
  }

  return {
    CONTAINER_ID: CONTAINER_ID,
    MIN_DISTANCE: MIN_DISTANCE,
    calculateSwipe: calculateSwipe,
    handleTouchStart: handleTouchStart,
    handleTouchEnd: handleTouchEnd,
    reset: reset,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SwipeGestures;
}
