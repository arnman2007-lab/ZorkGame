'use strict';

var ItemNotificationBroadcaster = (function () {
  var CHAT_CONTAINER_ID = 'chat-messages';

  // Message types sent by the server when items are picked up or dropped in a room
  var MESSAGE_TYPES = {
    ITEM_PICKED_UP: 'item_picked_up',
    ITEM_DROPPED:   'item_dropped'
  };

  // Color scheme per notification type
  var NOTIFICATION_COLORS = {
    item_picked_up: 'rgb(74 222 128)',   // green-400  — pickup (positive)
    item_dropped:   'rgb(251 191 36)',   // amber-400  — drop   (neutral)
    default:        'rgb(148 163 184)'   // slate-400  — fallback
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
    return NOTIFICATION_COLORS[msgType] || NOTIFICATION_COLORS.default;
  }

  /**
   * Append an item notification line to the chat area.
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
   * Displays a notification only for recognised item message types.
   * @param {Object} msg        - Parsed message { type, characterName, itemName, displayText, ... }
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

    var text = msg.displayText || 'An item event occurred.';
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
  module.exports = ItemNotificationBroadcaster;
}
