'use strict';

// StatBarAnimations: animated transitions for health, mana, and exp bars.
// Pure logic functions work without DOM (testable in Node.js).
// DOM functions (init, updateBar, flashBar) require a browser environment.
var StatBarAnimations = (function () {

  // HP color thresholds (percentage breakpoints)
  var HP_COLORS = {
    HIGH:   { min: 50,  color: '#22c55e' },  // green-500
    MEDIUM: { min: 25,  color: '#eab308' },  // yellow-500
    LOW:    { min: 0,   color: '#ef4444' }   // red-500
  };

  // Flash durations (ms)
  var FLASH_DURATION_MS = 400;

  // Ghost bar lag duration (ms) — how long ghost lingers before catching up
  var GHOST_DURATION_MS = 600;

  /**
   * Clamp a value between min and max.
   * @param {number} value
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(value, min, max) {
    if (typeof value !== 'number' || isNaN(value)) return min;
    return Math.min(max, Math.max(min, value));
  }

  /**
   * Determine HP bar fill color based on percentage.
   * @param {number} pct - Percentage 0-100
   * @returns {string} CSS color string
   */
  function getHpColor(pct) {
    var p = clamp(pct, 0, 100);
    if (p >= HP_COLORS.HIGH.min) return HP_COLORS.HIGH.color;
    if (p >= HP_COLORS.MEDIUM.min) return HP_COLORS.MEDIUM.color;
    return HP_COLORS.LOW.color;
  }

  /**
   * Determine if the percentage qualifies as critically low HP.
   * @param {number} pct - Percentage 0-100
   * @returns {boolean}
   */
  function isCritical(pct) {
    return clamp(pct, 0, 100) < 25;
  }

  /**
   * Classify a change in percentage as damage, heal, or none.
   * @param {number} oldPct - Previous percentage 0-100
   * @param {number} newPct - New percentage 0-100
   * @returns {string} 'damage' | 'heal' | 'none'
   */
  function classifyChange(oldPct, newPct) {
    var o = clamp(oldPct, 0, 100);
    var n = clamp(newPct, 0, 100);
    if (n < o) return 'damage';
    if (n > o) return 'heal';
    return 'none';
  }

  /**
   * Build the inline CSS string for the animated @keyframes and helper classes.
   * @returns {string}
   */
  function buildCssString() {
    return [
      '@keyframes stat-flash-damage {',
      '  0%   { opacity: 1; }',
      '  30%  { opacity: 0.3; background-color: #ef4444; }',
      '  100% { opacity: 1; }',
      '}',
      '@keyframes stat-flash-heal {',
      '  0%   { opacity: 1; }',
      '  30%  { opacity: 0.5; background-color: #22c55e; }',
      '  100% { opacity: 1; }',
      '}',
      '@keyframes stat-pulse-critical {',
      '  0%, 100% { opacity: 1; }',
      '  50%       { opacity: 0.5; }',
      '}',
      '.stat-bar-flash-damage {',
      '  animation: stat-flash-damage ' + FLASH_DURATION_MS + 'ms ease-out;',
      '}',
      '.stat-bar-flash-heal {',
      '  animation: stat-flash-heal ' + FLASH_DURATION_MS + 'ms ease-out;',
      '}',
      '.stat-bar-critical {',
      '  animation: stat-pulse-critical 1s ease-in-out infinite;',
      '}'
    ].join('\n');
  }

  // ---- DOM-dependent functions (guarded so tests can still require the module) ----

  var _cssInjected = false;

  /**
   * Inject animation CSS into the document once.
   * No-op in Node.js.
   */
  function injectCss() {
    if (typeof document === 'undefined') return;
    if (_cssInjected) return;
    var style = document.createElement('style');
    style.id = 'stat-bar-animations-css';
    style.textContent = buildCssString();
    document.head.appendChild(style);
    _cssInjected = true;
  }

  /**
   * Update a stat bar element with an animated transition.
   * Adds ghost bar on damage, color changes for HP, and critical pulse.
   *
   * @param {string} barId    - The fill bar element id (e.g. 'hp-bar')
   * @param {number} newPct   - New percentage 0-100
   * @param {Object} [opts]   - Options: { isHp, oldPct }
   *   isHp   {boolean} - Whether to apply HP color thresholds (default false)
   *   oldPct {number}  - Previous percentage for ghost bar / flash effect
   */
  function updateBar(barId, newPct, opts) {
    if (typeof document === 'undefined') return;
    var bar = document.getElementById(barId);
    if (!bar) return;

    var options = opts || {};
    var pct = clamp(newPct, 0, 100);
    var oldPct = (options.oldPct !== undefined) ? clamp(options.oldPct, 0, 100) : null;
    var change = (oldPct !== null) ? classifyChange(oldPct, pct) : 'none';

    // --- Ghost bar for damage ---
    if (change === 'damage') {
      var container = bar.parentNode;
      if (container) {
        var ghost = document.createElement('div');
        ghost.className = 'stat-bar-ghost';
        ghost.style.cssText = [
          'position: absolute;',
          'top: 0; left: 0; height: 100%;',
          'width: ' + oldPct + '%;',
          'background-color: rgba(255,255,255,0.25);',
          'border-radius: inherit;',
          'pointer-events: none;',
          'transition: width ' + GHOST_DURATION_MS + 'ms ease-out, opacity ' + GHOST_DURATION_MS + 'ms ease-out;'
        ].join(' ');
        // Ensure container is relatively positioned for absolute ghost
        var containerPos = window.getComputedStyle(container).position;
        if (containerPos === 'static') {
          container.style.position = 'relative';
        }
        container.appendChild(ghost);
        // Trigger reflow, then animate ghost to new width and fade out
        void ghost.offsetWidth;
        ghost.style.width = pct + '%';
        ghost.style.opacity = '0';
        setTimeout(function () {
          if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }, GHOST_DURATION_MS + 50);
      }
    }

    // --- Update bar width ---
    bar.style.width = pct + '%';

    // --- HP color ---
    if (options.isHp) {
      bar.style.backgroundColor = getHpColor(pct);
      if (isCritical(pct)) {
        bar.classList.add('stat-bar-critical');
      } else {
        bar.classList.remove('stat-bar-critical');
      }
    }

    // --- Flash effect ---
    if (change !== 'none') {
      flashBar(barId, change);
    }
  }

  /**
   * Flash a bar with a damage or heal animation.
   * @param {string} barId  - The fill bar element id
   * @param {string} type   - 'damage' | 'heal'
   */
  function flashBar(barId, type) {
    if (typeof document === 'undefined') return;
    var bar = document.getElementById(barId);
    if (!bar) return;
    var cls = type === 'heal' ? 'stat-bar-flash-heal' : 'stat-bar-flash-damage';
    // Remove then re-add to restart animation
    bar.classList.remove('stat-bar-flash-damage', 'stat-bar-flash-heal');
    void bar.offsetWidth; // reflow
    bar.classList.add(cls);
    setTimeout(function () {
      bar.classList.remove(cls);
    }, FLASH_DURATION_MS + 50);
  }

  /**
   * Initialise animated stat bars. Injects CSS and marks bars for animation.
   * Call once after the DOM is ready.
   */
  function init() {
    injectCss();
  }

  return {
    HP_COLORS: HP_COLORS,
    FLASH_DURATION_MS: FLASH_DURATION_MS,
    GHOST_DURATION_MS: GHOST_DURATION_MS,
    clamp: clamp,
    getHpColor: getHpColor,
    isCritical: isCritical,
    classifyChange: classifyChange,
    buildCssString: buildCssString,
    init: init,
    updateBar: updateBar,
    flashBar: flashBar
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StatBarAnimations;
}
