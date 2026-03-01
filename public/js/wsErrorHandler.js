'use strict';

var WsErrorHandler = (function () {
  var ERROR_TYPES = {
    NETWORK: 'network',
    TIMEOUT: 'timeout',
    SERVER_CLOSED: 'server_closed',
    AUTH_FAILED: 'auth_failed',
    SERVER_ERROR: 'server_error',
    RATE_LIMITED: 'rate_limited',
    UNKNOWN: 'unknown'
  };

  var CLOSE_CODES = {
    NORMAL: 1000,
    GOING_AWAY: 1001,
    PROTOCOL_ERROR: 1002,
    UNSUPPORTED_DATA: 1003,
    ABNORMAL: 1006,
    INVALID_DATA: 1007,
    POLICY_VIOLATION: 1008,
    MESSAGE_TOO_BIG: 1009,
    MISSING_EXTENSION: 1010,
    SERVER_ERROR: 1011,
    TLS_HANDSHAKE: 1015,
    AUTH_FAILED: 4001,
    FORBIDDEN: 4003,
    RATE_LIMITED: 4029
  };

  var DEFAULT_MAX_ERRORS = 10;
  var DEFAULT_ERROR_WINDOW = 60000;

  var _maxErrors = DEFAULT_MAX_ERRORS;
  var _errorWindow = DEFAULT_ERROR_WINDOW;
  var _errors = [];
  var _lastError = null;
  var _onRetryable = null;
  var _onNonRetryable = null;
  var _onThresholdReached = null;

  function classifyCloseCode(code) {
    if (code === CLOSE_CODES.NORMAL || code === CLOSE_CODES.GOING_AWAY) {
      return ERROR_TYPES.SERVER_CLOSED;
    }
    if (code === CLOSE_CODES.SERVER_ERROR) return ERROR_TYPES.SERVER_ERROR;
    if (code === CLOSE_CODES.AUTH_FAILED || code === CLOSE_CODES.FORBIDDEN) {
      return ERROR_TYPES.AUTH_FAILED;
    }
    if (code === CLOSE_CODES.RATE_LIMITED) return ERROR_TYPES.RATE_LIMITED;
    if (code === CLOSE_CODES.ABNORMAL || code === CLOSE_CODES.TLS_HANDSHAKE) {
      return ERROR_TYPES.NETWORK;
    }
    if (code >= 4000) return ERROR_TYPES.AUTH_FAILED;
    if (code >= 1001 && code <= 1015) return ERROR_TYPES.NETWORK;
    return ERROR_TYPES.UNKNOWN;
  }

  function isRetryable(errorType) {
    return errorType !== ERROR_TYPES.AUTH_FAILED && errorType !== ERROR_TYPES.RATE_LIMITED;
  }

  function pruneOldErrors(now) {
    var cutoff = now - _errorWindow;
    _errors = _errors.filter(function (e) { return e.timestamp > cutoff; });
  }

  function getErrorCount() {
    return _errors.length;
  }

  function getLastError() {
    return _lastError;
  }

  function reset() {
    _errors = [];
    _lastError = null;
  }

  function handleError(event, options) {
    var now = (options && options.now !== undefined) ? options.now : Date.now();
    var errorType = ERROR_TYPES.NETWORK;
    var entry = { type: errorType, timestamp: now };
    _errors.push(entry);
    _lastError = entry;

    pruneOldErrors(now);

    var thresholdReached = _maxErrors > 0 && _errors.length >= _maxErrors;

    if (thresholdReached) {
      if (_onThresholdReached) _onThresholdReached(_errors.length);
      return { type: errorType, retryable: false, errorCount: _errors.length, thresholdReached: true };
    }

    if (_onRetryable) _onRetryable(errorType, event);
    return { type: errorType, retryable: true, errorCount: _errors.length };
  }

  function handleClose(event, options) {
    var now = (options && options.now !== undefined) ? options.now : Date.now();
    var code = (event && event.code !== undefined) ? event.code : 0;
    var errorType = classifyCloseCode(code);
    var retryable = isRetryable(errorType);
    var entry = { type: errorType, code: code, timestamp: now };
    _errors.push(entry);
    _lastError = entry;

    pruneOldErrors(now);

    if (!retryable) {
      if (_onNonRetryable) _onNonRetryable(errorType, code, event);
      return { type: errorType, retryable: false, errorCount: _errors.length, code: code };
    }

    var thresholdReached = _maxErrors > 0 && _errors.length >= _maxErrors;

    if (thresholdReached) {
      if (_onThresholdReached) _onThresholdReached(_errors.length);
      return { type: errorType, retryable: false, errorCount: _errors.length, code: code, thresholdReached: true };
    }

    if (_onRetryable) _onRetryable(errorType, event);
    return { type: errorType, retryable: true, errorCount: _errors.length, code: code };
  }

  function init(options) {
    _maxErrors = (options && options.maxErrors !== undefined) ? options.maxErrors : DEFAULT_MAX_ERRORS;
    _errorWindow = (options && options.errorWindow !== undefined) ? options.errorWindow : DEFAULT_ERROR_WINDOW;
    _onRetryable = (options && options.onRetryable) || null;
    _onNonRetryable = (options && options.onNonRetryable) || null;
    _onThresholdReached = (options && options.onThresholdReached) || null;
    _errors = [];
    _lastError = null;
  }

  function _reset() {
    _maxErrors = DEFAULT_MAX_ERRORS;
    _errorWindow = DEFAULT_ERROR_WINDOW;
    _errors = [];
    _lastError = null;
    _onRetryable = null;
    _onNonRetryable = null;
    _onThresholdReached = null;
  }

  return {
    ERROR_TYPES: ERROR_TYPES,
    CLOSE_CODES: CLOSE_CODES,
    init: init,
    handleError: handleError,
    handleClose: handleClose,
    classifyCloseCode: classifyCloseCode,
    isRetryable: isRetryable,
    getErrorCount: getErrorCount,
    getLastError: getLastError,
    reset: reset,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsErrorHandler;
}
