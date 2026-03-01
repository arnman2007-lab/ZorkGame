'use strict';

var WsMessageQueue = (function () {
  var DEFAULT_MAX_SIZE = 100;

  var _queue = [];
  var _maxSize = DEFAULT_MAX_SIZE;
  var _onFlush = null;

  function init(options) {
    _maxSize = (options && options.maxSize !== undefined) ? options.maxSize : DEFAULT_MAX_SIZE;
    _onFlush = (options && options.onFlush) || null;
    _queue = [];
  }

  function enqueue(type, data) {
    if (_maxSize > 0 && _queue.length >= _maxSize) {
      return false;
    }
    _queue.push({ type: type, data: data !== undefined ? data : null });
    return true;
  }

  function flush(options) {
    var sendFn = (options && options.send) || null;
    if (!sendFn || _queue.length === 0) {
      return { sent: 0, failed: 0 };
    }

    var toSend = _queue.slice();
    var sent = 0;
    var failed = 0;
    var remaining = [];

    for (var i = 0; i < toSend.length; i++) {
      var msg = toSend[i];
      var ok = sendFn(msg.type, msg.data);
      if (ok) {
        sent++;
      } else {
        failed++;
        remaining.push(msg);
      }
    }

    _queue = remaining;

    if (_onFlush) {
      _onFlush(sent, failed);
    }

    return { sent: sent, failed: failed };
  }

  function getQueue() {
    return _queue.slice();
  }

  function getLength() {
    return _queue.length;
  }

  function clear() {
    _queue = [];
  }

  function _reset() {
    _queue = [];
    _maxSize = DEFAULT_MAX_SIZE;
    _onFlush = null;
  }

  return {
    init: init,
    enqueue: enqueue,
    flush: flush,
    getQueue: getQueue,
    getLength: getLength,
    clear: clear,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsMessageQueue;
}
