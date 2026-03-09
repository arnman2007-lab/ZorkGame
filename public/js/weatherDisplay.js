'use strict';

// WeatherDisplay: Text-based weather effects (rain, snow, fog) for the game UI.
// Pure logic functions work without DOM (testable in Node.js).
// DOM functions (init, start, stop, clear) require a browser environment.
var WeatherDisplay = (function () {

  // CSS identifiers
  var CSS_ID_STYLE      = 'weather-display-css';
  var CSS_CLASS_DROP    = 'weather-drop';
  var CSS_CLASS_OVERLAY = 'weather-overlay';

  // Spawn interval in ms (how often a new particle is created while active)
  var SPAWN_INTERVAL_MS = 150;

  // How long each particle falls before being removed
  var DROP_DURATION_MS  = 2000;

  // Max particles alive at once (cap to avoid DOM bloat)
  var MAX_PARTICLES     = 60;

  // Weather type configs
  var WEATHER_TYPES = {
    rain: {
      symbols:       ['|', '|', '.', ',', '|'],
      color:         '#7ec8e3',
      opacity:       0.6,
      spawnRate:     120,   // ms between spawns (lower = heavier rain)
      fallDuration:  1400,  // ms each drop takes to fall
      angle:         15,    // degrees of slant (positive = right slant)
      overlayText:   'Rain',
      overlayColor:  '#7ec8e3'
    },
    snow: {
      symbols:       ['*', '\u2744', '\u00b7', '\u2726', '\u2022', 'o'],
      color:         '#e8f4f8',
      opacity:       0.85,
      spawnRate:     200,
      fallDuration:  3200,
      angle:         5,
      overlayText:   'Snow',
      overlayColor:  '#d6eaf8'
    },
    fog: {
      symbols:       ['\u2588', '\u2593', '\u2592', '\u2591'],
      color:         '#b0b0b0',
      opacity:       0.15,
      spawnRate:     400,
      fallDuration:  6000,
      angle:         0,
      overlayText:   'Fog',
      overlayColor:  '#b0b0b0'
    },
    clear: {
      symbols:       [],
      color:         'transparent',
      opacity:       0,
      spawnRate:     9999,
      fallDuration:  1,
      angle:         0,
      overlayText:   'Clear',
      overlayColor:  '#fde047'
    }
  };

  var DEFAULT_WEATHER = 'clear';

  // Module state
  var _enabled        = true;
  var _currentWeather = 'clear';
  var _spawnTimer     = null;
  var _cssInjected    = false;
  var _particleCount  = 0;

  // ---- Pure / testable functions ----

  /**
   * Return whether the weather display is enabled.
   * @returns {boolean}
   */
  function isEnabled() {
    return _enabled;
  }

  /**
   * Enable or disable weather display.
   * @param {boolean} value
   */
  function setEnabled(value) {
    _enabled = !!value;
    if (!_enabled) {
      stop();
    }
  }

  /**
   * Toggle weather display on/off.
   * @returns {boolean} New enabled state
   */
  function toggle() {
    _enabled = !_enabled;
    if (!_enabled) stop();
    return _enabled;
  }

  /**
   * Return the name of the current weather type.
   * @returns {string}
   */
  function getCurrentWeather() {
    return _currentWeather;
  }

  /**
   * Return the config for a given weather type (or clear as fallback).
   * Pure function — no DOM required.
   *
   * @param {string} [weatherType] - 'rain', 'snow', 'fog', or 'clear'
   * @returns {Object}
   */
  function getWeatherConfig(weatherType) {
    var type = (typeof weatherType === 'string' && WEATHER_TYPES[weatherType])
      ? weatherType
      : DEFAULT_WEATHER;
    var cfg = WEATHER_TYPES[type];
    return {
      symbols:      cfg.symbols.slice(),
      color:        cfg.color,
      opacity:      cfg.opacity,
      spawnRate:    cfg.spawnRate,
      fallDuration: cfg.fallDuration,
      angle:        cfg.angle,
      overlayText:  cfg.overlayText,
      overlayColor: cfg.overlayColor
    };
  }

  /**
   * Generate a single weather particle config.
   * Pure function — no DOM required.
   *
   * @param {string} weatherType - 'rain', 'snow', or 'fog'
   * @returns {Object|null} Particle config, or null for 'clear'
   */
  function generateParticle(weatherType) {
    var cfg = getWeatherConfig(weatherType);
    if (!cfg.symbols || cfg.symbols.length === 0) return null;

    var symbol   = cfg.symbols[Math.floor(Math.random() * cfg.symbols.length)];
    var startX   = Math.random() * 105 - 5;   // -5 to 100 vw
    var size     = (weatherType === 'snow')
      ? (0.8 + Math.random() * 0.8)           // 0.8–1.6 rem for snow
      : (0.6 + Math.random() * 0.4);          // 0.6–1.0 rem for rain/fog
    // Horizontal drift from slant angle + small random wobble
    var driftX   = (cfg.angle / 90) * 10 + (Math.random() * 4 - 2);

    return {
      symbol:       symbol,
      startX:       startX,
      driftX:       driftX,
      size:         size,
      color:        cfg.color,
      opacity:      cfg.opacity,
      duration:     cfg.fallDuration
    };
  }

  /**
   * Build the CSS keyframes and particle class string.
   * @returns {string}
   */
  function buildCssString() {
    return [
      '@keyframes weather-fall {',
      '  0%   { opacity: 0; transform: translate(0, -5vh); }',
      '  10%  { opacity: var(--weather-opacity, 0.6); }',
      '  90%  { opacity: var(--weather-opacity, 0.6); }',
      '  100% { opacity: 0; transform: translate(var(--weather-dx, 0vw), 105vh); }',
      '}',
      '@keyframes weather-fog-drift {',
      '  0%   { opacity: 0; transform: translateX(-20%); }',
      '  30%  { opacity: var(--weather-opacity, 0.15); }',
      '  70%  { opacity: var(--weather-opacity, 0.15); }',
      '  100% { opacity: 0; transform: translateX(120%); }',
      '}',
      '.' + CSS_CLASS_DROP + ' {',
      '  position: fixed;',
      '  top: 0;',
      '  pointer-events: none;',
      '  z-index: 9998;',
      '  line-height: 1;',
      '  user-select: none;',
      '  white-space: nowrap;',
      '  animation-fill-mode: forwards;',
      '  animation-timing-function: linear;',
      '}',
      '.' + CSS_CLASS_DROP + '.weather-type-fog {',
      '  top: 20%;',
      '  animation-name: weather-fog-drift;',
      '}',
      '.' + CSS_CLASS_DROP + ':not(.weather-type-fog) {',
      '  animation-name: weather-fall;',
      '}',
      '.' + CSS_CLASS_OVERLAY + ' {',
      '  position: fixed;',
      '  bottom: 1rem;',
      '  right: 1rem;',
      '  z-index: 9997;',
      '  font-size: 0.75rem;',
      '  opacity: 0.5;',
      '  pointer-events: none;',
      '  user-select: none;',
      '  font-family: monospace;',
      '  letter-spacing: 0.05em;',
      '}'
    ].join('\n');
  }

  // ---- DOM-dependent functions (guarded so tests can still require the module) ----

  /**
   * Inject weather CSS into the document once.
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
   * Spawn a single weather particle into the document body.
   * No-op in Node.js.
   * @param {string} weatherType
   */
  function _spawnParticle(weatherType) {
    if (typeof document === 'undefined') return;
    if (_particleCount >= MAX_PARTICLES) return;

    var p = generateParticle(weatherType);
    if (!p) return;

    var el = document.createElement('span');
    el.className = CSS_CLASS_DROP;
    if (weatherType === 'fog') {
      el.classList.add('weather-type-fog');
    }
    el.textContent = p.symbol;
    el.style.left = p.startX + 'vw';
    el.style.fontSize = p.size + 'rem';
    el.style.color = p.color;
    el.style.setProperty('--weather-opacity', String(p.opacity));
    el.style.setProperty('--weather-dx', p.driftX + 'vw');
    el.style.animationDuration = p.duration + 'ms';
    document.body.appendChild(el);
    _particleCount++;

    setTimeout(function () {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
        _particleCount--;
      }
    }, p.duration + 50);
  }

  /**
   * Start the weather particle loop for a given weather type.
   * Stops any existing weather first.
   * No-op in Node.js or when disabled.
   *
   * @param {string} [weatherType] - 'rain', 'snow', 'fog', or 'clear'
   */
  function start(weatherType) {
    if (typeof document === 'undefined') return;
    stop();
    if (!_enabled) return;

    var type = (typeof weatherType === 'string' && WEATHER_TYPES[weatherType])
      ? weatherType
      : DEFAULT_WEATHER;

    _currentWeather = type;
    _updateOverlay(type);

    if (type === 'clear') return;

    var cfg = getWeatherConfig(type);
    init();

    // Spawn a burst of particles immediately so it doesn't look empty at first
    var burstCount = Math.min(6, MAX_PARTICLES);
    for (var i = 0; i < burstCount; i++) {
      setTimeout(function () {
        if (_currentWeather === type) _spawnParticle(type);
      }, i * (cfg.spawnRate / burstCount));
    }

    _spawnTimer = setInterval(function () {
      if (_currentWeather === type) _spawnParticle(type);
    }, cfg.spawnRate);
  }

  /**
   * Set the active weather without needing to call start() separately.
   * Alias for start() with explicit semantics.
   *
   * @param {string} weatherType
   */
  function setWeather(weatherType) {
    start(weatherType);
  }

  /**
   * Stop weather particle spawning and clear all particles.
   * No-op in Node.js.
   */
  function stop() {
    if (_spawnTimer !== null) {
      if (typeof clearInterval !== 'undefined') clearInterval(_spawnTimer);
      _spawnTimer = null;
    }
    _currentWeather = 'clear';
    clear();
    _updateOverlay('clear');
  }

  /**
   * Remove all weather particle elements from the DOM.
   * No-op in Node.js.
   */
  function clear() {
    if (typeof document === 'undefined') return;
    var drops = document.querySelectorAll('.' + CSS_CLASS_DROP);
    for (var i = 0; i < drops.length; i++) {
      if (drops[i].parentNode) {
        drops[i].parentNode.removeChild(drops[i]);
      }
    }
    _particleCount = 0;
  }

  /**
   * Update or create the weather overlay label.
   * @param {string} weatherType
   */
  function _updateOverlay(weatherType) {
    if (typeof document === 'undefined') return;
    var existing = document.querySelector('.' + CSS_CLASS_OVERLAY);
    if (weatherType === 'clear') {
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
      return;
    }
    var cfg = getWeatherConfig(weatherType);
    if (!existing) {
      existing = document.createElement('div');
      existing.className = CSS_CLASS_OVERLAY;
      document.body.appendChild(existing);
    }
    existing.textContent = '\u2022 ' + cfg.overlayText;
    existing.style.color = cfg.overlayColor;
  }

  /**
   * Reset module state (useful for testing).
   */
  function reset() {
    if (_spawnTimer !== null) {
      if (typeof clearInterval !== 'undefined') clearInterval(_spawnTimer);
      _spawnTimer = null;
    }
    _enabled        = true;
    _currentWeather = 'clear';
    _cssInjected    = false;
    _particleCount  = 0;
  }

  return {
    CSS_ID_STYLE:      CSS_ID_STYLE,
    CSS_CLASS_DROP:    CSS_CLASS_DROP,
    CSS_CLASS_OVERLAY: CSS_CLASS_OVERLAY,
    SPAWN_INTERVAL_MS: SPAWN_INTERVAL_MS,
    DROP_DURATION_MS:  DROP_DURATION_MS,
    MAX_PARTICLES:     MAX_PARTICLES,
    WEATHER_TYPES:     WEATHER_TYPES,
    DEFAULT_WEATHER:   DEFAULT_WEATHER,
    isEnabled:         isEnabled,
    setEnabled:        setEnabled,
    toggle:            toggle,
    getCurrentWeather: getCurrentWeather,
    getWeatherConfig:  getWeatherConfig,
    generateParticle:  generateParticle,
    buildCssString:    buildCssString,
    init:              init,
    start:             start,
    setWeather:        setWeather,
    stop:              stop,
    clear:             clear,
    reset:             reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WeatherDisplay;
}
