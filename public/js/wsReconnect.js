'use strict';

var WsReconnect = (function () {
  var DEFAULT_MAX_ATTEMPTS = 10;
  var DEFAULT_BASE_DELAY = 1000;
  var DEFAULT_MAX_DELAY = 30000;
  var DEFAULT_FACTOR = 2;

  var _url = null;
  var _maxAttempts = DEFAULT_MAX_ATTEMPTS;
  var _baseDelay = DEFAULT_BASE_DELAY;
  var _maxDelay = DEFAULT_MAX_DELAY;
  var _factor = DEFAULT_FACTOR;
  var _attempts = 0;
  var _active = false;
  var _timerId = null;
  var _onReconnect = null;
  var _onSuccess = null;
  var _onFailed = null;
  var _connectFn = null;
  var _setTimeoutFn = null;
  var _clearTimeoutFn = null;

  function computeDelay(attempt) {
    var d = _baseDelay * Math.pow(_factor, attempt);
    return Math.min(d, _maxDelay);
  }

  function cancel() {
    if (_timerId !== null && _clearTimeoutFn) {
      _clearTimeoutFn(_timerId);
      _timerId = null;
    }
  }

  function stop() {
    _active = false;
    cancel();
  }

  function scheduleReconnect() {
    if (!_active) return;
    if (_maxAttempts > 0 && _attempts >= _maxAttempts) {
      _active = false;
      if (_onFailed) _onFailed(_attempts);
      return;
    }

    var delay = computeDelay(_attempts);
    if (!_setTimeoutFn) return;

    _timerId = _setTimeoutFn(function () {
      _timerId = null;
      if (!_active) return;
      var currentAttempt = _attempts + 1;
      _attempts++;
      if (_onReconnect) _onReconnect(currentAttempt, delay);
      if (_connectFn) _connectFn(_url);
    }, delay);
  }

  function onConnectionClose() {
    if (!_active) return;
    scheduleReconnect();
  }

  function onConnectionSuccess() {
    _attempts = 0;
    if (_onSuccess) _onSuccess();
  }

  function getAttempts() {
    return _attempts;
  }

  function isActive() {
    return _active;
  }

  function init(options) {
    _url = (options && options.url) || null;
    _maxAttempts = (options && options.maxAttempts !== undefined) ? options.maxAttempts : DEFAULT_MAX_ATTEMPTS;
    _baseDelay = (options && options.baseDelay !== undefined) ? options.baseDelay : DEFAULT_BASE_DELAY;
    _maxDelay = (options && options.maxDelay !== undefined) ? options.maxDelay : DEFAULT_MAX_DELAY;
    _factor = (options && options.factor !== undefined) ? options.factor : DEFAULT_FACTOR;
    _onReconnect = (options && options.onReconnect) || null;
    _onSuccess = (options && options.onSuccess) || null;
    _onFailed = (options && options.onFailed) || null;
    _connectFn = (options && options.connect) || null;
    _setTimeoutFn = (options && options.setTimeout) || (typeof setTimeout !== 'undefined' ? setTimeout : null);
    _clearTimeoutFn = (options && options.clearTimeout) || (typeof clearTimeout !== 'undefined' ? clearTimeout : null);
    _attempts = 0;
    _active = true;
    _timerId = null;
  }

  function _reset() {
    _url = null;
    _maxAttempts = DEFAULT_MAX_ATTEMPTS;
    _baseDelay = DEFAULT_BASE_DELAY;
    _maxDelay = DEFAULT_MAX_DELAY;
    _factor = DEFAULT_FACTOR;
    _attempts = 0;
    _active = false;
    _timerId = null;
    _onReconnect = null;
    _onSuccess = null;
    _onFailed = null;
    _connectFn = null;
    _setTimeoutFn = null;
    _clearTimeoutFn = null;
  }

  return {
    init: init,
    stop: stop,
    cancel: cancel,
    scheduleReconnect: scheduleReconnect,
    onConnectionClose: onConnectionClose,
    onConnectionSuccess: onConnectionSuccess,
    getAttempts: getAttempts,
    isActive: isActive,
    computeDelay: computeDelay,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsReconnect;
}
