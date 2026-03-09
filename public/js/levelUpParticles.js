'use strict';

// LevelUpParticles: CSS particle effects displayed when a character levels up.
// Pure logic functions work without DOM (testable in Node.js).
// DOM functions (init, trigger, cleanup) require a browser environment.
var LevelUpParticles = (function () {

  // Symbols used as floating particles
  var SYMBOLS = ['★', '✦', '✧', '✨', '*', '◆', '·', '+'];

  // Default particle count
  var DEFAULT_PARTICLE_COUNT = 20;

  // Animation duration in ms
  var PARTICLE_DURATION_MS = 1200;

  // CSS class names
  var CSS_CLASS_PARTICLE = 'lvlup-particle';
  var CSS_ID_STYLE = 'level-up-particles-css';

  /**
   * Pick a random element from an array.
   * @param {Array} arr
   * @returns {*}
   */
  function randomElement(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * Return a random particle symbol.
   * @returns {string}
   */
  function getRandomSymbol() {
    return randomElement(SYMBOLS);
  }

  /**
   * Clamp a number between min and max.
   * @param {number} n
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(n, min, max) {
    if (typeof n !== 'number' || isNaN(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * Generate an array of particle config objects.
   * Each config contains position, symbol, colour, delay and duration info.
   * Pure function — no DOM required.
   *
   * @param {number} [count=DEFAULT_PARTICLE_COUNT] - How many particles to create
   * @param {Object} [opts]
   *   originX {number} - Horizontal origin, 0-100 (percentage of viewport width). Default 50.
   *   originY {number} - Vertical origin, 0-100 (percentage of viewport height). Default 60.
   * @returns {Array<Object>} Array of particle config objects
   */
  function generateParticles(count, opts) {
    var n = (typeof count === 'number' && count > 0) ? Math.floor(count) : DEFAULT_PARTICLE_COUNT;
    n = clamp(n, 1, 200);
    var options = opts || {};
    var ox = (typeof options.originX === 'number') ? clamp(options.originX, 0, 100) : 50;
    var oy = (typeof options.originY === 'number') ? clamp(options.originY, 0, 100) : 60;

    var particles = [];
    for (var i = 0; i < n; i++) {
      // Spread particles within ±25% horizontally around origin
      var startX = ox + (Math.random() * 50 - 25);
      var startY = oy + (Math.random() * 10 - 5);
      // Each particle drifts upward by 15-35 percentage points
      var driftY = -(15 + Math.random() * 20);
      // Horizontal drift ±10%
      var driftX = (Math.random() * 20 - 10);
      // Stagger delay across particles
      var delay = Math.floor(Math.random() * (PARTICLE_DURATION_MS / 2));
      // Each particle gets a random warm colour (gold/yellow/white range)
      var hue = Math.floor(40 + Math.random() * 30); // 40-70 deg (yellow-gold)
      var color = 'hsl(' + hue + ', 100%, 75%)';

      particles.push({
        symbol: getRandomSymbol(),
        startX: startX,
        startY: startY,
        driftX: driftX,
        driftY: driftY,
        delay: delay,
        color: color,
        duration: PARTICLE_DURATION_MS
      });
    }
    return particles;
  }

  /**
   * Build the CSS keyframes and helper class string.
   * @returns {string}
   */
  function buildCssString() {
    return [
      '@keyframes lvlup-float {',
      '  0%   { opacity: 1; transform: translate(0, 0) scale(1); }',
      '  80%  { opacity: 0.8; }',
      '  100% { opacity: 0; transform: translate(var(--lvlup-dx), var(--lvlup-dy)) scale(0.5); }',
      '}',
      '@keyframes lvlup-banner {',
      '  0%   { opacity: 0; transform: translateY(10px) scale(0.8); }',
      '  20%  { opacity: 1; transform: translateY(0) scale(1.15); }',
      '  80%  { opacity: 1; transform: translateY(0) scale(1); }',
      '  100% { opacity: 0; transform: translateY(-10px) scale(1); }',
      '}',
      '.' + CSS_CLASS_PARTICLE + ' {',
      '  position: fixed;',
      '  pointer-events: none;',
      '  z-index: 9999;',
      '  font-size: 1.2rem;',
      '  line-height: 1;',
      '  user-select: none;',
      '  animation: lvlup-float var(--lvlup-dur, ' + PARTICLE_DURATION_MS + 'ms) ease-out forwards;',
      '}',
      '.lvlup-banner {',
      '  position: fixed;',
      '  top: 30%;',
      '  left: 50%;',
      '  transform: translateX(-50%);',
      '  z-index: 10000;',
      '  pointer-events: none;',
      '  font-size: 2rem;',
      '  font-weight: bold;',
      '  color: #fde047;',
      '  text-shadow: 0 0 8px #facc15, 0 0 20px #eab308;',
      '  white-space: nowrap;',
      '  animation: lvlup-banner 2000ms ease-in-out forwards;',
      '}'
    ].join('\n');
  }

  // ---- DOM-dependent functions (guarded so tests can still require the module) ----

  var _cssInjected = false;

  /**
   * Inject animation CSS into the document once.
   * No-op in Node.js.
   */
  function init() {
    if (typeof document === 'undefined') return;
    if (_cssInjected) return;
    var style = document.createElement('style');
    style.id = CSS_ID_STYLE;
    style.textContent = buildCssString();
    document.head.appendChild(style);
    _cssInjected = true;
  }

  /**
   * Trigger the level-up particle effect.
   * Spawns floating particle symbols and a "LEVEL UP!" banner.
   * No-op in Node.js.
   *
   * @param {Object} [opts]
   *   count    {number}  - Number of particles (default 20)
   *   level    {number}  - New level number shown in banner (optional)
   *   originX  {number}  - Horizontal origin 0-100% (default 50)
   *   originY  {number}  - Vertical origin 0-100% (default 60)
   */
  function trigger(opts) {
    if (typeof document === 'undefined') return;
    init();

    var options = opts || {};
    var count = options.count || DEFAULT_PARTICLE_COUNT;
    var level = options.level;
    var originX = options.originX;
    var originY = options.originY;

    // Spawn particles
    var particles = generateParticles(count, { originX: originX, originY: originY });
    var fragment = document.createDocumentFragment();

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var el = document.createElement('span');
      el.className = CSS_CLASS_PARTICLE;
      el.textContent = p.symbol;
      el.style.left = p.startX + 'vw';
      el.style.top = p.startY + 'vh';
      el.style.color = p.color;
      el.style.animationDelay = p.delay + 'ms';
      el.style.setProperty('--lvlup-dx', p.driftX + 'vw');
      el.style.setProperty('--lvlup-dy', p.driftY + 'vh');
      el.style.setProperty('--lvlup-dur', p.duration + 'ms');
      fragment.appendChild(el);
    }

    document.body.appendChild(fragment);

    // Show "LEVEL UP!" banner
    var banner = document.createElement('div');
    banner.className = 'lvlup-banner';
    banner.textContent = level ? ('LEVEL ' + level + '!') : 'LEVEL UP!';
    document.body.appendChild(banner);

    // Clean up after animations complete
    var totalDuration = PARTICLE_DURATION_MS + (PARTICLE_DURATION_MS / 2) + 100;
    setTimeout(function () {
      cleanup();
    }, Math.max(totalDuration, 2100));
  }

  /**
   * Remove all level-up particle and banner elements from the DOM.
   * No-op in Node.js.
   */
  function cleanup() {
    if (typeof document === 'undefined') return;
    var particles = document.querySelectorAll('.' + CSS_CLASS_PARTICLE);
    for (var i = 0; i < particles.length; i++) {
      if (particles[i].parentNode) {
        particles[i].parentNode.removeChild(particles[i]);
      }
    }
    var banners = document.querySelectorAll('.lvlup-banner');
    for (var j = 0; j < banners.length; j++) {
      if (banners[j].parentNode) {
        banners[j].parentNode.removeChild(banners[j]);
      }
    }
  }

  /**
   * Reset CSS injection state (useful for testing).
   */
  function reset() {
    _cssInjected = false;
  }

  return {
    SYMBOLS: SYMBOLS,
    DEFAULT_PARTICLE_COUNT: DEFAULT_PARTICLE_COUNT,
    PARTICLE_DURATION_MS: PARTICLE_DURATION_MS,
    CSS_CLASS_PARTICLE: CSS_CLASS_PARTICLE,
    getRandomSymbol: getRandomSymbol,
    generateParticles: generateParticles,
    buildCssString: buildCssString,
    init: init,
    trigger: trigger,
    cleanup: cleanup,
    reset: reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = LevelUpParticles;
}
