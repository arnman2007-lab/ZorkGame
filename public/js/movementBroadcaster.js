'use strict';

var MovementBroadcaster = (function () {
  var CHAT_CONTAINER_ID = 'chat-messages';

  // Message types that come from the server's movementBroadcastService
  var MESSAGE_TYPES = {
    PLAYER_ARRIVED: 'player_arrived',
    PLAYER_DEPARTED: 'player_departed',
    PLAYER_TELEPORTED_IN: 'player_teleported_in',
    PLAYER_TELEPORTED_OUT: 'player_teleported_out',
    PLAYER_USED_PORTAL: 'player_used_portal',
    PLAYER_USED_CONNECTION: 'player_used_connection'
  };

  // Color scheme per notification type
  var NOTIFICATION_COLORS = {
    arrived:    'rgb(34 211 238)',  // cyan-400  — arrivals
    departed:   'rgb(148 163 184)', // slate-400 — departures
    teleport:   'rgb(168 85 247)',  // purple-500 — teleports
    portal:     'rgb(251 191 36)',  // amber-400 — portals / special connections
    default:    'rgb(148 163 184)'  // slate-400
  };

  var _onNotification = null;

  function _getDoc(options) {
    if (options && options.document) return options.document;
    if (typeof document !== 'undefined') return document;
    return null;
  }

  function _getChatContainer(options) {
    if (options && options.containerEl) return options.containerEl;
    var doc = _getDoc(options);
    if (!doc) return null;
    return doc.getElementById(CHAT_CONTAINER_ID);
  }

  function _colorForType(msgType) {
    switch (msgType) {
      case MESSAGE_TYPES.PLAYER_ARRIVED:
        return NOTIFICATION_COLORS.arrived;
      case MESSAGE_TYPES.PLAYER_DEPARTED:
        return NOTIFICATION_COLORS.departed;
      case MESSAGE_TYPES.PLAYER_TELEPORTED_IN:
      case MESSAGE_TYPES.PLAYER_TELEPORTED_OUT:
        return NOTIFICATION_COLORS.teleport;
      case MESSAGE_TYPES.PLAYER_USED_PORTAL:
      case MESSAGE_TYPES.PLAYER_USED_CONNECTION:
        return NOTIFICATION_COLORS.portal;
      default:
        return NOTIFICATION_COLORS.default;
    }
  }

  /**
   * Append a movement notification line to the chat area.
   * @param {string} text       - Display text (already formatted by server)
   * @param {string} msgType    - One of MESSAGE_TYPES values (used for color)
   * @param {Object} [options]  - Injectable { document, containerEl }
   */
  function appendNotification(text, msgType, options) {
    var container = _getChatContainer(options);
    if (!container) return;

    var doc = _getDoc(options);
    if (!doc) return;

    var div = doc.createElement('div');
    div.style.color = _colorForType(msgType);
    div.style.fontSize = '12px';
    div.style.fontStyle = 'italic';
    div.style.padding = '1px 0';
    div.textContent = '* ' + (text || '');
    container.appendChild(div);

    // Auto-scroll to latest
    if (typeof container.scrollTop !== 'undefined' && typeof container.scrollHeight !== 'undefined') {
      container.scrollTop = container.scrollHeight;
    }
  }

  /**
   * Handle an incoming WebSocket message.
   * Displays a notification only for recognised movement message types.
   * @param {Object} msg        - Parsed message { type, characterId, characterName, displayText, ... }
   * @param {Object} [options]  - Injectable { document, containerEl }
   * @returns {boolean} true if the message was handled, false otherwise
   */
  function handleMessage(msg, options) {
    if (!msg || !msg.type) return false;

    var known = false;
    for (var key in MESSAGE_TYPES) {
      if (MESSAGE_TYPES[key] === msg.type) {
        known = true;
        break;
      }
    }
    if (!known) return false;

    var text = msg.displayText || (msg.characterName ? msg.characterName + ' moved.' : 'A player moved.');
    appendNotification(text, msg.type, options);

    if (_onNotification) {
      _onNotification({ type: msg.type, text: text, msg: msg });
    }

    return true;
  }

  /**
   * Initialise the module.
   * @param {Object} [options]
   * @param {Function} [options.onNotification] - Called with { type, text, msg } on each notification
   */
  function init(options) {
    _onNotification = (options && options.onNotification) || null;
  }

  /** Reset module state (for testing) */
  function _reset() {
    _onNotification = null;
  }

  return {
    MESSAGE_TYPES: MESSAGE_TYPES,
    NOTIFICATION_COLORS: NOTIFICATION_COLORS,
    CHAT_CONTAINER_ID: CHAT_CONTAINER_ID,
    init: init,
    handleMessage: handleMessage,
    appendNotification: appendNotification,
    _colorForType: _colorForType,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MovementBroadcaster;
}
