'use strict';

// AfkStatus: tracks AFK (away from keyboard) state for the current player.
// - Activates automatically after AFK_TIMEOUT_MS of inactivity.
// - Can be toggled manually via /afk command.
// - Dispatches 'afkChanged' CustomEvent on state change so other modules
//   (e.g., player list, WebSocket broadcaster) can react.
// - Clears AFK on any user activity (keydown, mousemove, click).
var AfkStatus = (function () {
  var AFK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
  var AFK_INDICATOR_ID = 'afk-indicator';

  var _afk = false;
  var _manualAfk = false; // true when user explicitly typed /afk
  var _timer = null;
  var _initialized = false;

  // ─── Dependency helpers (allow injection for tests) ───────────────────────

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getST(options) {
    return (options && options.setTimeout) || (typeof setTimeout !== 'undefined' ? setTimeout : null);
  }

  function getCT(options) {
    return (options && options.clearTimeout) || (typeof clearTimeout !== 'undefined' ? clearTimeout : null);
  }

  function getTimeoutMs(options) {
    return (options && options.timeoutMs != null) ? options.timeoutMs : AFK_TIMEOUT_MS;
  }

  // ─── Internal ─────────────────────────────────────────────────────────────

  function _setState(isAfk, doc) {
    if (_afk === isAfk) return;
    _afk = isAfk;
    _updateIndicator(doc);
    _dispatch(doc);
  }

  function _dispatch(doc) {
    if (!doc) return;
    try {
      doc.dispatchEvent(new CustomEvent('afkChanged', { detail: { afk: _afk } }));
    } catch (_) {}
  }

  function _updateIndicator(doc) {
    if (!doc) return;
    var el = doc.getElementById(AFK_INDICATOR_ID);
    if (!el) return;
    el.style.display = _afk ? 'inline-block' : 'none';
    el.textContent = '[AFK]';
  }

  function _clearTimer(ct) {
    if (_timer !== null && ct) {
      ct(_timer);
      _timer = null;
    }
  }

  function _scheduleTimer(options) {
    var st = getST(options);
    var ct = getCT(options);
    var ms = getTimeoutMs(options);
    var doc = getDoc(options);

    _clearTimer(ct);

    if (!st || ms <= 0) return;
    _timer = st(function () {
      _timer = null;
      if (!_manualAfk) {
        _setState(true, doc);
      }
    }, ms);
  }

  // Called on any user activity to reset the inactivity timer.
  function _onActivity(options) {
    if (_manualAfk) return; // manual AFK ignores activity
    var doc = getDoc(options);
    _setState(false, doc);
    _scheduleTimer(options);
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  // Returns true if the player is currently AFK.
  function isAfk() {
    return _afk;
  }

  // Returns true if AFK was set manually (via /afk command).
  function isManualAfk() {
    return _manualAfk;
  }

  // Toggle AFK manually (called by /afk command).
  // When toggled on, inactivity timer is suspended.
  // When toggled off, inactivity timer restarts.
  function toggle(options) {
    var ct = getCT(options);
    var doc = getDoc(options);

    if (_manualAfk) {
      // Clear manual AFK
      _manualAfk = false;
      _setState(false, doc);
      _scheduleTimer(options);
    } else {
      // Set manual AFK
      _clearTimer(ct);
      _manualAfk = true;
      _setState(true, doc);
    }
  }

  // Explicitly set AFK state (useful for server-driven updates).
  function setAfk(state, options) {
    var doc = getDoc(options);
    var ct = getCT(options);
    _manualAfk = !!state;
    if (!state) {
      _scheduleTimer(options);
    } else {
      _clearTimer(ct);
    }
    _setState(!!state, doc);
  }

  // Create the AFK indicator element and inject it into the DOM.
  // Idempotent — returns existing element if already created.
  function initIndicator(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(AFK_INDICATOR_ID);
    if (existing) return existing;

    var el = doc.createElement('span');
    el.id = AFK_INDICATOR_ID;
    el.textContent = '[AFK]';
    el.style.cssText = 'display:none;margin-left:6px;color:rgb(250,204,21);font-size:11px;'
      + 'font-weight:600;letter-spacing:0.05em;vertical-align:middle;';

    // Try to insert after the player name element, otherwise append to body.
    var nameEl = doc.getElementById('player-name');
    if (nameEl && nameEl.parentNode) {
      nameEl.parentNode.insertBefore(el, nameEl.nextSibling);
    } else {
      doc.body.appendChild(el);
    }
    return el;
  }

  // Initialise activity listeners and start the inactivity timer.
  // Call once on game load. Safe to call multiple times (idempotent).
  function init(options) {
    if (_initialized) return;
    _initialized = true;

    var doc = getDoc(options);
    initIndicator(options);
    _scheduleTimer(options);

    if (!doc) return;

    var handler = function () { _onActivity(options); };

    doc.addEventListener('keydown', handler);
    doc.addEventListener('mousemove', handler);
    doc.addEventListener('click', handler);
    doc.addEventListener('touchstart', handler);

    // Listen for /afk command from game input
    doc.addEventListener('gameCommandBeforeDispatch', function (e) {
      if (!e.detail || !e.detail.command) return;
      var cmd = e.detail.command.trim();
      if (/^\/afk$/i.test(cmd)) {
        e.preventDefault && e.preventDefault();
        e.detail.handled = true;
        toggle(options);
      }
    });
  }

  // Reset internal state (for tests).
  function _reset() {
    _afk = false;
    _manualAfk = false;
    _timer = null;
    _initialized = false;
  }

  return {
    AFK_TIMEOUT_MS: AFK_TIMEOUT_MS,
    AFK_INDICATOR_ID: AFK_INDICATOR_ID,
    isAfk: isAfk,
    isManualAfk: isManualAfk,
    toggle: toggle,
    setAfk: setAfk,
    init: init,
    initIndicator: initIndicator,
    _onActivity: _onActivity,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AfkStatus;
}
