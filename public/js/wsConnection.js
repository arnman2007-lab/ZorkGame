'use strict';

var WsConnection = (function () {
  var STATES = {
    CONNECTING: 'connecting',
    OPEN: 'open',
    CLOSING: 'closing',
    CLOSED: 'closed',
    DISCONNECTED: 'disconnected'
  };

  // Module-level WebSocket instance (injectable for tests)
  var _ws = null;
  var _onMessage = null;
  var _onOpen = null;
  var _onClose = null;
  var _onError = null;

  function getWs(options) {
    if (options && options.ws !== undefined) return options.ws;
    return _ws;
  }

  function getWebSocketClass(options) {
    if (options && options.WebSocket) return options.WebSocket;
    if (typeof WebSocket !== 'undefined') return WebSocket;
    return null;
  }

  function getState(options) {
    var ws = getWs(options);
    if (!ws) return STATES.DISCONNECTED;
    switch (ws.readyState) {
      case 0: return STATES.CONNECTING;
      case 1: return STATES.OPEN;
      case 2: return STATES.CLOSING;
      case 3: return STATES.CLOSED;
      default: return STATES.DISCONNECTED;
    }
  }

  function send(type, data, options) {
    var ws = getWs(options);
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify({ type: type, data: data !== undefined ? data : null }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function disconnect(options) {
    var ws = getWs(options);
    if (!ws) return;
    if (ws.readyState === 0 || ws.readyState === 1) {
      ws.close();
    }
    if (!options || options.ws === undefined) {
      _ws = null;
    }
  }

  function connect(url, options) {
    var WS = getWebSocketClass(options);
    if (!WS) return null;

    var ws = new WS(url);

    if (!options || options.ws === undefined) {
      _ws = ws;
    }

    var onOpen = (options && options.onOpen) || _onOpen || null;
    var onClose = (options && options.onClose) || _onClose || null;
    var onMsg = (options && options.onMessage) || _onMessage || null;
    var onErr = (options && options.onError) || _onError || null;

    ws.onopen = function (event) {
      if (onOpen) onOpen(event);
    };

    ws.onclose = function (event) {
      if (!options || options.ws === undefined) {
        _ws = null;
      }
      if (onClose) onClose(event);
    };

    ws.onmessage = function (event) {
      var parsed = null;
      try {
        parsed = JSON.parse(event.data);
      } catch (e) {
        parsed = { type: 'raw', data: event.data };
      }
      if (onMsg) onMsg(parsed, event);
    };

    ws.onerror = function (event) {
      if (onErr) onErr(event);
    };

    return ws;
  }

  function init(options) {
    _onMessage = (options && options.onMessage) || null;
    _onOpen = (options && options.onOpen) || null;
    _onClose = (options && options.onClose) || null;
    _onError = (options && options.onError) || null;

    if (options && options.url) {
      return connect(options.url, options);
    }
    return null;
  }

  // For testing: reset module state
  function _reset() {
    _ws = null;
    _onMessage = null;
    _onOpen = null;
    _onClose = null;
    _onError = null;
  }

  return {
    STATES: STATES,
    init: init,
    connect: connect,
    disconnect: disconnect,
    send: send,
    getState: getState,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsConnection;
}
