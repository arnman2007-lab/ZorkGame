'use strict';

// HapticFeedback - Provides haptic vibration feedback for mobile actions.
// Uses the Web Vibration API (navigator.vibrate) where supported.
//
// Usage:
//   HapticFeedback.tap();        // short tap for button presses
//   HapticFeedback.move();       // light pulse for movement
//   HapticFeedback.combat();     // double pulse for combat actions
//   HapticFeedback.success();    // success pattern
//   HapticFeedback.error();      // error/fail pattern
//   HapticFeedback.levelUp();    // celebratory pattern for level up
//
//   // Override navigator for testing:
//   HapticFeedback.vibrate([50], { vibrate: fn });

var HapticFeedback = (function () {
  // Vibration patterns in milliseconds [on, off, on, ...]
  var PATTERNS = {
    tap:     [10],
    move:    [20],
    combat:  [30, 60, 30],
    success: [30, 50, 60],
    error:   [80, 40, 80],
    levelUp: [50, 30, 50, 30, 100]
  };

  function getNav(options) {
    if (options && options.vibrate) return options;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') return navigator;
    return null;
  }

  function vibrate(pattern, options) {
    var nav = getNav(options);
    if (!nav) return false;
    try {
      nav.vibrate(pattern);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tap(options)     { return vibrate(PATTERNS.tap, options); }
  function move(options)    { return vibrate(PATTERNS.move, options); }
  function combat(options)  { return vibrate(PATTERNS.combat, options); }
  function success(options) { return vibrate(PATTERNS.success, options); }
  function error(options)   { return vibrate(PATTERNS.error, options); }
  function levelUp(options) { return vibrate(PATTERNS.levelUp, options); }

  return {
    PATTERNS: PATTERNS,
    vibrate: vibrate,
    tap: tap,
    move: move,
    combat: combat,
    success: success,
    error: error,
    levelUp: levelUp
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HapticFeedback;
}
