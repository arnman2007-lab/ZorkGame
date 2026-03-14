'use strict';

/**
 * timeDisplay - Fetches and displays in-game time in the UI header.
 *
 * Polls GET /api/time every 30 seconds and updates:
 *   #time-text        - formatted time string (e.g. "Day 1, 8:00 AM")
 *   #time-period-label - period name (e.g. "(morning)")
 *   #time-period-icon  - sun/moon icon based on daytime flag
 *
 * Also handles WebSocket messages of type "time_update" with payload:
 *   { formatted, period, isDaytime }
 */
var TimeDisplay = (function () {
  var _pollInterval = 30000; // 30 seconds
  var _timerId = null;

  // Period icons: day periods get sun, night periods get moon
  var _PERIOD_ICONS = {
    morning:   '&#9788;',   // ☼ bright sun
    afternoon: '&#9728;',   // ☀ sun
    evening:   '&#9790;',   // ☾ crescent moon
    night:     '&#9790;',
    midnight:  '&#9790;',
    dawn:      '&#9788;'
  };

  function _getIcon(period, isDaytime) {
    if (_PERIOD_ICONS[period]) return _PERIOD_ICONS[period];
    return isDaytime ? '&#9728;' : '&#9790;';
  }

  function _updateDOM(data) {
    var textEl    = document.getElementById('time-text');
    var labelEl   = document.getElementById('time-period-label');
    var iconEl    = document.getElementById('time-period-icon');
    if (!textEl || !labelEl || !iconEl) return;

    if (data.formatted) {
      // Strip the period portion from formatted string (it's shown in label)
      var formatted = data.formatted;
      // formatted is "Day N, H:MM AM (period)" - display as-is minus the (period) suffix
      var parenIdx = formatted.lastIndexOf(' (');
      textEl.textContent = parenIdx !== -1 ? formatted.slice(0, parenIdx) : formatted;
    }
    if (data.period) {
      labelEl.textContent = '(' + data.period + ')';
    }
    iconEl.innerHTML = _getIcon(data.period, data.isDaytime);

    // Adjust icon color for day vs night
    if (data.isDaytime) {
      iconEl.style.color = '#fbbf24'; // amber-400
    } else {
      iconEl.style.color = '#94a3b8'; // slate-400
    }
  }

  function _fetch() {
    if (typeof fetch === 'undefined') return;
    fetch('/api/time')
      .then(function (res) { return res.json(); })
      .then(function (json) {
        if (json && json.success && json.data) {
          _updateDOM(json.data);
        }
      })
      .catch(function () { /* silently ignore network errors */ });
  }

  function init() {
    _fetch();
    if (_timerId !== null) clearInterval(_timerId);
    _timerId = setInterval(_fetch, _pollInterval);

    // Register WebSocket handler if WsMessageHandler is available
    if (typeof WsMessageHandler !== 'undefined') {
      WsMessageHandler.register('time_update', function (msg) {
        if (msg && msg.data) _updateDOM(msg.data);
      });
    }
  }

  function destroy() {
    if (_timerId !== null) {
      clearInterval(_timerId);
      _timerId = null;
    }
    if (typeof WsMessageHandler !== 'undefined') {
      WsMessageHandler.unregister('time_update', function () {});
    }
  }

  // Exposed for testing
  function _updateDOMPublic(data) {
    _updateDOM(data);
  }

  function _getIconPublic(period, isDaytime) {
    return _getIcon(period, isDaytime);
  }

  return {
    init: init,
    destroy: destroy,
    _updateDOM: _updateDOMPublic,
    _getIcon: _getIconPublic
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TimeDisplay;
}
