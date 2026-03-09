'use strict';

// WsReconnectHandler - wires WsReconnect + WsErrorHandler together.
// Call init() to arm auto-reconnect; then route onClose/onError/onOpen events here.
var WsReconnectHandler = (function () {
  var _url = null;
  var _reconnect = null;       // WsReconnect instance (injectable)
  var _errorHandler = null;    // WsErrorHandler instance (injectable)
  var _connectFn = null;       // function(url) called to open a new socket
  var _onReconnecting = null;  // function(attempt, delay)
  var _onReconnected = null;   // function()
  var _onGaveUp = null;        // function(attempts)
  var _onNonRetryable = null;  // function(type, code)
  var _armed = false;

  function getReconnect(options) {
    return (options && options.wsReconnect) || _reconnect ||
      (typeof WsReconnect !== 'undefined' ? WsReconnect : null);
  }

  function getErrorHandler(options) {
    return (options && options.wsErrorHandler) || _errorHandler ||
      (typeof WsErrorHandler !== 'undefined' ? WsErrorHandler : null);
  }

  // Called when the WebSocket close event fires.
  function onClose(event, options) {
    if (!_armed) return;
    var eh = getErrorHandler(options);
    var rc = getReconnect(options);
    if (eh) {
      var result = eh.handleClose(event, options);
      if (!result.retryable) {
        if (_onNonRetryable) _onNonRetryable(result.type, result.code);
        return;
      }
    }
    if (rc) rc.onConnectionClose();
  }

  // Called when the WebSocket error event fires.
  function onError(event, options) {
    if (!_armed) return;
    var eh = getErrorHandler(options);
    var rc = getReconnect(options);
    if (eh) {
      var result = eh.handleError(event, options);
      if (!result.retryable) {
        if (_onNonRetryable) _onNonRetryable(result.type, null);
        return;
      }
    }
    if (rc) rc.onConnectionClose();
  }

  // Called when a WebSocket open event fires (reconnect succeeded).
  function onOpen(options) {
    if (!_armed) return;
    var rc = getReconnect(options);
    if (rc) rc.onConnectionSuccess();
    if (_onReconnected) _onReconnected();
  }

  // Stop auto-reconnect.
  function stop(options) {
    _armed = false;
    var rc = getReconnect(options);
    if (rc) rc.stop();
  }

  // Returns true while the handler is armed and retrying.
  function isReconnecting(options) {
    var rc = getReconnect(options);
    return _armed && !!rc && rc.isActive();
  }

  // Initialize (or re-initialize) the handler.
  // options:
  //   url           - WebSocket URL to reconnect to (required)
  //   connect       - function(url) that opens a new WebSocket (required)
  //   maxAttempts   - max reconnect attempts (default 10; 0 = unlimited)
  //   baseDelay     - initial backoff delay ms (default 1000)
  //   maxDelay      - max backoff delay ms (default 30000)
  //   factor        - backoff multiplier (default 2)
  //   onReconnecting  - function(attempt, delay)
  //   onReconnected   - function()
  //   onGaveUp        - function(attempts)
  //   onNonRetryable  - function(type, code)
  //   wsReconnect   - injectable WsReconnect (for tests)
  //   wsErrorHandler  - injectable WsErrorHandler (for tests)
  //   setTimeout / clearTimeout - injectable (for tests)
  function init(options) {
    _url = (options && options.url) || null;
    _connectFn = (options && options.connect) || null;
    _onReconnecting = (options && options.onReconnecting) || null;
    _onReconnected = (options && options.onReconnected) || null;
    _onGaveUp = (options && options.onGaveUp) || null;
    _onNonRetryable = (options && options.onNonRetryable) || null;

    var rc = getReconnect(options);
    _reconnect = rc;
    var eh = getErrorHandler(options);
    _errorHandler = eh;

    if (eh) {
      eh.init({
        onNonRetryable: function (type, code) {
          if (_onNonRetryable) _onNonRetryable(type, code);
        }
      });
    }

    if (rc) {
      rc.init({
        url: _url,
        maxAttempts: (options && options.maxAttempts !== undefined) ? options.maxAttempts : 10,
        baseDelay: (options && options.baseDelay !== undefined) ? options.baseDelay : 1000,
        maxDelay: (options && options.maxDelay !== undefined) ? options.maxDelay : 30000,
        factor: (options && options.factor !== undefined) ? options.factor : 2,
        connect: _connectFn,
        setTimeout: (options && options.setTimeout) || undefined,
        clearTimeout: (options && options.clearTimeout) || undefined,
        onReconnect: function (attempt, delay) {
          if (_onReconnecting) _onReconnecting(attempt, delay);
        },
        onSuccess: function () {
          // onOpen() already calls _onReconnected; avoid double-fire
        },
        onFailed: function (attempts) {
          _armed = false;
          if (_onGaveUp) _onGaveUp(attempts);
        }
      });
    }

    _armed = true;
  }

  function _reset() {
    _url = null;
    _reconnect = null;
    _errorHandler = null;
    _connectFn = null;
    _onReconnecting = null;
    _onReconnected = null;
    _onGaveUp = null;
    _onNonRetryable = null;
    _armed = false;
  }

  return {
    init: init,
    onClose: onClose,
    onError: onError,
    onOpen: onOpen,
    stop: stop,
    isReconnecting: isReconnecting,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsReconnectHandler;
}
