'use strict';

// SoundEffects: synthesised game sound effects with an enable/disable toggle.
// Pure logic functions work without DOM/Web Audio (testable in Node.js).
// Audio playback (play, init) requires a browser environment with Web Audio API.
var SoundEffects = (function () {

  var STORAGE_KEY = 'zork_sound_enabled';
  var DEFAULT_ENABLED = true;
  var DEFAULT_VOLUME = 0.5;

  // Sound definitions: freq (Hz), dur (seconds), wave type, relative volume
  var SOUNDS = {
    attack:  { freq: 220,  dur: 0.15, type: 'sawtooth',  vol: 0.4 },
    hit:     { freq: 160,  dur: 0.25, type: 'sawtooth',  vol: 0.5 },
    levelUp: { freq: 523,  dur: 0.6,  type: 'sine',      vol: 0.6 },
    pickup:  { freq: 660,  dur: 0.12, type: 'sine',      vol: 0.3 },
    chat:    { freq: 880,  dur: 0.08, type: 'sine',      vol: 0.2 },
    error:   { freq: 110,  dur: 0.3,  type: 'square',    vol: 0.3 },
    move:    { freq: 320,  dur: 0.06, type: 'triangle',  vol: 0.2 }
  };

  var _enabled = DEFAULT_ENABLED;
  var _volume  = DEFAULT_VOLUME;

  // ---- Pure / testable functions ----

  /**
   * Return whether sound effects are currently enabled.
   * @returns {boolean}
   */
  function isEnabled() {
    return _enabled;
  }

  /**
   * Return the current master volume (0.0 – 1.0).
   * @returns {number}
   */
  function getVolume() {
    return _volume;
  }

  /**
   * Enable or disable sound effects.
   * @param {boolean} value
   */
  function setEnabled(value) {
    _enabled = !!value;
  }

  /**
   * Set the master volume.
   * @param {number} value - Clamped to [0, 1]
   */
  function setVolume(value) {
    if (typeof value !== 'number' || isNaN(value)) return;
    _volume = Math.min(1, Math.max(0, value));
  }

  /**
   * Toggle sound effects on/off.
   * @returns {boolean} New enabled state
   */
  function toggle() {
    _enabled = !_enabled;
    _savePreference();
    return _enabled;
  }

  /**
   * Return the sound definition for a given action name, or null if unknown.
   * @param {string} name
   * @returns {Object|null}
   */
  function getSoundDef(name) {
    return Object.prototype.hasOwnProperty.call(SOUNDS, name) ? SOUNDS[name] : null;
  }

  /**
   * Return an array of all registered sound names.
   * @returns {string[]}
   */
  function getSoundNames() {
    return Object.keys(SOUNDS);
  }

  /**
   * Reset state to defaults (useful for testing).
   */
  function reset() {
    _enabled = DEFAULT_ENABLED;
    _volume  = DEFAULT_VOLUME;
  }

  // ---- DOM / Web Audio dependent functions ----

  var _audioCtx = null;

  /**
   * Persist the enabled preference to localStorage.
   * No-op in Node.js.
   */
  function _savePreference() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, _enabled ? '1' : '0');
    } catch (e) { /* storage may be unavailable */ }
  }

  /**
   * Load the enabled preference from localStorage.
   * No-op in Node.js.
   */
  function _loadPreference() {
    if (typeof localStorage === 'undefined') return;
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        _enabled = stored !== '0';
      }
    } catch (e) { /* ignore */ }
  }

  /**
   * Lazily create (or resume) an AudioContext.
   * Returns null if Web Audio API is unavailable.
   * @returns {AudioContext|null}
   */
  function _getAudioContext() {
    if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') {
      return null;
    }
    if (!_audioCtx) {
      var Ctor = (typeof AudioContext !== 'undefined') ? AudioContext : webkitAudioContext;
      _audioCtx = new Ctor();
    }
    if (_audioCtx.state === 'suspended') {
      _audioCtx.resume();
    }
    return _audioCtx;
  }

  /**
   * Initialise sound effects: load persisted preference.
   * Call once when the page loads.
   * No-op in Node.js.
   */
  function init() {
    if (typeof document === 'undefined') return;
    _loadPreference();
  }

  /**
   * Play a named game sound effect.
   * Silently skipped if sound is disabled or Web Audio is unavailable.
   *
   * @param {string} name - One of: attack, hit, levelUp, pickup, chat, error, move
   */
  function play(name) {
    if (!_enabled) return;
    if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return;

    var def = getSoundDef(name);
    if (!def) return;

    var ctx = _getAudioContext();
    if (!ctx) return;

    var now = ctx.currentTime;

    // Master gain
    var gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(_volume * def.vol, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + def.dur);
    gainNode.connect(ctx.destination);

    // Oscillator
    var osc = ctx.createOscillator();
    osc.type = def.type;
    osc.frequency.setValueAtTime(def.freq, now);

    // Brief pitch slide for level-up (celebratory sweep)
    if (name === 'levelUp') {
      osc.frequency.linearRampToValueAtTime(def.freq * 2, now + def.dur * 0.5);
    }

    osc.connect(gainNode);
    osc.start(now);
    osc.stop(now + def.dur);
  }

  return {
    STORAGE_KEY:    STORAGE_KEY,
    DEFAULT_ENABLED: DEFAULT_ENABLED,
    DEFAULT_VOLUME:  DEFAULT_VOLUME,
    SOUNDS:         SOUNDS,
    isEnabled:      isEnabled,
    getVolume:      getVolume,
    setEnabled:     setEnabled,
    setVolume:      setVolume,
    toggle:         toggle,
    getSoundDef:    getSoundDef,
    getSoundNames:  getSoundNames,
    reset:          reset,
    init:           init,
    play:           play
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SoundEffects;
}
