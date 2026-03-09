'use strict';

// ScreenShake: CSS-based screen shake effect for combat hits.
// Pure logic functions work without DOM (testable in Node.js).
// DOM functions (init, trigger, stop) require a browser environment.
var ScreenShake = (function () {

  // CSS identifiers
  var CSS_ID_STYLE      = 'screen-shake-css';
  var CSS_CLASS_SHAKE   = 'screen-shake-active';
  var CONTAINER_ID      = 'game-container';

  // Animation duration in ms (matches the keyframe length)
  var SHAKE_DURATION_MS = 400;

  // Predefined intensity levels: name -> { magnitude (px), duration (ms) }
  var INTENSITIES = {
    light:    { magnitude: 3,  duration: 200 },
    medium:   { magnitude: 6,  duration: 300 },
    heavy:    { magnitude: 10, duration: 400 }
  };

  // Default intensity name
  var DEFAULT_INTENSITY = 'medium';

  var _shakeTimer   = null;
  var _cssInjected  = false;
  var _enabled      = true;

  // ---- Pure / testable functions ----

  /**
   * Return whether screen shake is enabled.
   * @returns {boolean}
   */
  function isEnabled() {
    return _enabled;
  }

  /**
   * Enable or disable screen shake.
   * @param {boolean} value
   */
  function setEnabled(value) {
    _enabled = !!value;
  }

  /**
   * Toggle screen shake on/off.
   * @returns {boolean} New enabled state
   */
  function toggle() {
    _enabled = !_enabled;
    return _enabled;
  }

  /**
   * Return the shake config for a given intensity name (or the default).
   * Pure function — no DOM required.
   *
   * @param {string} [intensityName] - 'light', 'medium', or 'heavy'
   * @returns {{ magnitude: number, duration: number }}
   */
  function getIntensity(intensityName) {
    var name = (typeof intensityName === 'string' && INTENSITIES[intensityName])
      ? intensityName
      : DEFAULT_INTENSITY;
    var def = INTENSITIES[name];
    return { magnitude: def.magnitude, duration: def.duration };
  }

  /**
   * Build the CSS keyframes and shake class string.
   * @param {number} [magnitude=6] - Max translate distance in pixels
   * @returns {string}
   */
  function buildCssString(magnitude) {
    var m = (typeof magnitude === 'number' && magnitude > 0) ? magnitude : 6;
    var h = m;
    var q = Math.round(m * 0.6);
    return [
      '@keyframes screen-shake-anim {',
      '  0%   { transform: translate(0, 0); }',
      '  10%  { transform: translate(-' + h + 'px, ' + q + 'px); }',
      '  20%  { transform: translate(' + h + 'px, -' + q + 'px); }',
      '  30%  { transform: translate(-' + q + 'px, ' + h + 'px); }',
      '  40%  { transform: translate(' + q + 'px, -' + h + 'px); }',
      '  50%  { transform: translate(-' + h + 'px, ' + q + 'px); }',
      '  60%  { transform: translate(' + h + 'px, ' + q + 'px); }',
      '  70%  { transform: translate(-' + q + 'px, -' + h + 'px); }',
      '  80%  { transform: translate(' + q + 'px, ' + h + 'px); }',
      '  90%  { transform: translate(-' + h + 'px, ' + q + 'px); }',
      '  100% { transform: translate(0, 0); }',
      '}',
      '.' + CSS_CLASS_SHAKE + ' {',
      '  animation: screen-shake-anim var(--shake-dur, ' + SHAKE_DURATION_MS + 'ms) ease-out;',
      '}'
    ].join('\n');
  }

  // ---- DOM-dependent functions (guarded so tests can still require the module) ----

  /**
   * Inject the shake CSS into the document once.
   * No-op in Node.js.
   * @param {number} [magnitude] - Passed to buildCssString
   */
  function init(magnitude) {
    if (typeof document === 'undefined') return;
    if (_cssInjected) return;
    var style = document.createElement('style');
    style.id = CSS_ID_STYLE;
    style.textContent = buildCssString(magnitude);
    document.head.appendChild(style);
    _cssInjected = true;
  }

  /**
   * Trigger a screen shake on the game container (or document.body as fallback).
   * No-op in Node.js or when disabled.
   *
   * @param {Object} [opts]
   *   intensity {string} - 'light', 'medium', or 'heavy' (default: 'medium')
   *   target    {Element} - Custom element to shake (optional)
   */
  function trigger(opts) {
    if (typeof document === 'undefined') return;
    if (!_enabled) return;

    var options  = opts || {};
    var config   = getIntensity(options.intensity);

    init(config.magnitude);

    var target = options.target
      || document.getElementById(CONTAINER_ID)
      || document.body;

    if (!target) return;

    // Cancel any in-progress shake
    if (_shakeTimer !== null) {
      clearTimeout(_shakeTimer);
      _shakeTimer = null;
      target.classList.remove(CSS_CLASS_SHAKE);
      // Force reflow so the class removal takes effect before re-adding
      void target.offsetWidth; // eslint-disable-line no-void
    }

    target.style.setProperty('--shake-dur', config.duration + 'ms');
    target.classList.add(CSS_CLASS_SHAKE);

    _shakeTimer = setTimeout(function () {
      target.classList.remove(CSS_CLASS_SHAKE);
      _shakeTimer = null;
    }, config.duration + 50);
  }

  /**
   * Stop any active shake and remove the class.
   * No-op in Node.js.
   *
   * @param {Element} [targetEl] - Same element passed to trigger (optional)
   */
  function stop(targetEl) {
    if (typeof document === 'undefined') return;
    if (_shakeTimer !== null) {
      clearTimeout(_shakeTimer);
      _shakeTimer = null;
    }
    var target = targetEl
      || document.getElementById(CONTAINER_ID)
      || document.body;
    if (target) {
      target.classList.remove(CSS_CLASS_SHAKE);
    }
  }

  /**
   * Reset module state (useful for testing).
   */
  function reset() {
    _cssInjected = false;
    _enabled     = true;
    if (_shakeTimer !== null) {
      clearTimeout(_shakeTimer);
      _shakeTimer = null;
    }
  }

  return {
    CSS_ID_STYLE:      CSS_ID_STYLE,
    CSS_CLASS_SHAKE:   CSS_CLASS_SHAKE,
    CONTAINER_ID:      CONTAINER_ID,
    SHAKE_DURATION_MS: SHAKE_DURATION_MS,
    INTENSITIES:       INTENSITIES,
    DEFAULT_INTENSITY: DEFAULT_INTENSITY,
    isEnabled:         isEnabled,
    setEnabled:        setEnabled,
    toggle:            toggle,
    getIntensity:      getIntensity,
    buildCssString:    buildCssString,
    init:              init,
    trigger:           trigger,
    stop:              stop,
    reset:             reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ScreenShake;
}
