'use strict';

var WsHeartbeat = (function () {
  var DEFAULT_INTERVAL = 30000;
  var DEFAULT_TIMEOUT = 10000;

  var _interval = DEFAULT_INTERVAL;
  var _timeout = DEFAULT_TIMEOUT;
  var _active = false;
  var _intervalId = null;
  var _timeoutId = null;
  var _lastPong = null;
  var _sendFn = null;
  var _onTimeout = null;
  var _setIntervalFn = null;
  var _clearIntervalFn = null;
  var _setTimeoutFn = null;
  var _clearTimeoutFn = null;

  function sendPing() {
    if (!_active || !_sendFn) return;
    _sendFn('ping', { timestamp: Date.now() });
    if (_timeout > 0 && _setTimeoutFn) {
      _timeoutId = _setTimeoutFn(function () {
        _timeoutId = null;
        if (_active && _onTimeout) _onTimeout();
      }, _timeout);
    }
  }

  function onPong() {
    _lastPong = Date.now();
    if (_timeoutId !== null && _clearTimeoutFn) {
      _clearTimeoutFn(_timeoutId);
      _timeoutId = null;
    }
  }

  function start(options) {
    _interval = (options && options.interval !== undefined) ? options.interval : DEFAULT_INTERVAL;
    _timeout = (options && options.timeout !== undefined) ? options.timeout : DEFAULT_TIMEOUT;
    _sendFn = (options && options.send) || null;
    _onTimeout = (options && options.onTimeout) || null;
    _setIntervalFn = (options && options.setInterval) || (typeof setInterval !== 'undefined' ? setInterval : null);
    _clearIntervalFn = (options && options.clearInterval) || (typeof clearInterval !== 'undefined' ? clearInterval : null);
    _setTimeoutFn = (options && options.setTimeout) || (typeof setTimeout !== 'undefined' ? setTimeout : null);
    _clearTimeoutFn = (options && options.clearTimeout) || (typeof clearTimeout !== 'undefined' ? clearTimeout : null);
    _active = true;
    _lastPong = null;
    _intervalId = null;
    _timeoutId = null;
    if (_setIntervalFn && _interval > 0) {
      _intervalId = _setIntervalFn(sendPing, _interval);
    }
  }

  function stop() {
    _active = false;
    if (_intervalId !== null && _clearIntervalFn) {
      _clearIntervalFn(_intervalId);
      _intervalId = null;
    }
    if (_timeoutId !== null && _clearTimeoutFn) {
      _clearTimeoutFn(_timeoutId);
      _timeoutId = null;
    }
  }

  function getLastPong() {
    return _lastPong;
  }

  function isActive() {
    return _active;
  }

  function _reset() {
    _active = false;
    _interval = DEFAULT_INTERVAL;
    _timeout = DEFAULT_TIMEOUT;
    _intervalId = null;
    _timeoutId = null;
    _lastPong = null;
    _sendFn = null;
    _onTimeout = null;
    _setIntervalFn = null;
    _clearIntervalFn = null;
    _setTimeoutFn = null;
    _clearTimeoutFn = null;
  }

  return {
    start: start,
    stop: stop,
    onPong: onPong,
    sendPing: sendPing,
    getLastPong: getLastPong,
    isActive: isActive,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsHeartbeat;
}
