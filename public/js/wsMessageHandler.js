'use strict';

/**
 * wsMessageHandler - Optimized WebSocket message dispatcher
 *
 * Uses a dispatch table (object map) for O(1) message type lookup instead of
 * if/else chains. Supports multiple handlers per type, batching of
 * high-frequency messages via requestAnimationFrame or flush intervals,
 * and message deduplication by sequence ID.
 */
var WsMessageHandler = (function () {
  // dispatch table: { [type]: [handler, handler, ...] }
  var _handlers = {};

  // batch queues: { [type]: [message, message, ...] }
  var _batchQueues = {};
  // set of types that should be batched
  var _batchedTypes = {};

  // dedup tracking: last seen seqId per type
  var _lastSeqId = {};

  // flush timer handle
  var _flushTimer = null;
  var _flushInterval = 16; // ~60fps default
  var _useRaf = false;
  var _rafHandle = null;

  // stats
  var _stats = { dispatched: 0, batched: 0, deduplicated: 0, dropped: 0 };

  function _scheduleBatchFlush() {
    if (_useRaf) {
      if (_rafHandle === null && typeof requestAnimationFrame !== 'undefined') {
        _rafHandle = requestAnimationFrame(function () {
          _rafHandle = null;
          flushBatches();
        });
      }
    } else {
      if (_flushTimer === null && typeof setTimeout !== 'undefined') {
        _flushTimer = setTimeout(function () {
          _flushTimer = null;
          flushBatches();
        }, _flushInterval);
      }
    }
  }

  /**
   * init - configure the handler
   * @param {Object} options
   * @param {number} [options.flushInterval=16] - ms between batch flushes
   * @param {boolean} [options.useRaf=false] - use requestAnimationFrame for batching
   */
  function init(options) {
    _handlers = {};
    _batchQueues = {};
    _batchedTypes = {};
    _lastSeqId = {};
    _stats = { dispatched: 0, batched: 0, deduplicated: 0, dropped: 0 };

    if (_flushTimer !== null) {
      if (typeof clearTimeout !== 'undefined') clearTimeout(_flushTimer);
      _flushTimer = null;
    }
    if (_rafHandle !== null) {
      if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(_rafHandle);
      _rafHandle = null;
    }

    _flushInterval = (options && options.flushInterval !== undefined) ? options.flushInterval : 16;
    _useRaf = (options && options.useRaf === true);
  }

  /**
   * register - add a handler function for a message type
   * @param {string} type
   * @param {Function} handler - called with (message)
   */
  function register(type, handler) {
    if (typeof type !== 'string' || !type) return false;
    if (typeof handler !== 'function') return false;
    if (!_handlers[type]) _handlers[type] = [];
    // avoid duplicate registration
    for (var i = 0; i < _handlers[type].length; i++) {
      if (_handlers[type][i] === handler) return false;
    }
    _handlers[type].push(handler);
    return true;
  }

  /**
   * unregister - remove a handler for a message type
   * @param {string} type
   * @param {Function} handler
   */
  function unregister(type, handler) {
    if (!_handlers[type]) return false;
    var idx = -1;
    for (var i = 0; i < _handlers[type].length; i++) {
      if (_handlers[type][i] === handler) { idx = i; break; }
    }
    if (idx === -1) return false;
    _handlers[type].splice(idx, 1);
    if (_handlers[type].length === 0) delete _handlers[type];
    return true;
  }

  /**
   * registerBatch - register the same handler for multiple types at once
   * @param {string[]} types
   * @param {Function} handler
   */
  function registerBatch(types, handler) {
    if (!Array.isArray(types)) return false;
    var ok = true;
    for (var i = 0; i < types.length; i++) {
      if (!register(types[i], handler)) ok = false;
    }
    return ok;
  }

  /**
   * setBatched - mark a type as batched (coalesce rapid-fire messages)
   * Only the latest message of a batched type is kept until flush.
   * @param {string} type
   * @param {boolean} [batched=true]
   */
  function setBatched(type, batched) {
    if (batched === false) {
      delete _batchedTypes[type];
      delete _batchQueues[type];
    } else {
      _batchedTypes[type] = true;
      if (!_batchQueues[type]) _batchQueues[type] = [];
    }
  }

  /**
   * flushBatches - dispatch all pending batched messages
   */
  function flushBatches() {
    var types = Object.keys(_batchQueues);
    for (var i = 0; i < types.length; i++) {
      var type = types[i];
      var queue = _batchQueues[type];
      if (!queue || queue.length === 0) continue;
      // Only dispatch the last (most recent) message for each batched type
      var msg = queue[queue.length - 1];
      _batchQueues[type] = [];
      _dispatchToHandlers(type, msg);
    }
  }

  /**
   * _dispatchToHandlers - internal dispatch to registered handlers
   */
  function _dispatchToHandlers(type, message) {
    var handlers = _handlers[type];
    if (!handlers || handlers.length === 0) {
      _stats.dropped++;
      return;
    }
    _stats.dispatched++;
    for (var i = 0; i < handlers.length; i++) {
      try {
        handlers[i](message);
      } catch (e) {
        // swallow handler errors to avoid breaking other handlers
      }
    }
  }

  /**
   * handle - dispatch an incoming parsed WebSocket message
   * Supports deduplication via message.seqId and batching for configured types.
   * @param {Object} message - { type, data, [seqId] }
   */
  function handle(message) {
    if (!message || typeof message.type !== 'string') return false;
    var type = message.type;

    // deduplication: skip if seqId already seen for this type
    if (message.seqId !== undefined && message.seqId !== null) {
      if (_lastSeqId[type] !== undefined && _lastSeqId[type] >= message.seqId) {
        _stats.deduplicated++;
        return false;
      }
      _lastSeqId[type] = message.seqId;
    }

    // batched handling: queue and schedule flush
    if (_batchedTypes[type]) {
      if (!_batchQueues[type]) _batchQueues[type] = [];
      _batchQueues[type].push(message);
      _stats.batched++;
      _scheduleBatchFlush();
      return true;
    }

    // immediate dispatch
    _dispatchToHandlers(type, message);
    return true;
  }

  /**
   * getRegisteredTypes - returns array of types with registered handlers
   */
  function getRegisteredTypes() {
    return Object.keys(_handlers);
  }

  /**
   * getStats - returns dispatch statistics
   */
  function getStats() {
    return {
      dispatched: _stats.dispatched,
      batched: _stats.batched,
      deduplicated: _stats.deduplicated,
      dropped: _stats.dropped
    };
  }

  function _reset() {
    init({});
  }

  return {
    init: init,
    register: register,
    unregister: unregister,
    registerBatch: registerBatch,
    setBatched: setBatched,
    flushBatches: flushBatches,
    handle: handle,
    getRegisteredTypes: getRegisteredTypes,
    getStats: getStats,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsMessageHandler;
}
