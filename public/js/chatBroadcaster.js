'use strict';

var ChatBroadcaster = (function () {
  var CHAT_CONTAINER_ID = 'chat-messages';

  // The WebSocket message type this module handles
  var MESSAGE_TYPE = 'chat_message';

  // Sub-type values carried in msg.messageType
  var CHAT_TYPES = {
    SAY:     'say',
    SHOUT:   'shout',
    WHISPER: 'whisper',
    EMOTE:   'emote',
    GLOBAL:  'global',
    PARTY:   'party',
    GUILD:   'guild',
    SYSTEM:  'system',
    OOC:     'ooc'
  };

  // Color per chat sub-type (rgb strings for easy test assertions)
  var CHAT_COLORS = {
    say:     'rgb(241 245 249)', // slate-100  — normal local chat
    shout:   'rgb(251 146 60)',  // orange-400 — loud
    whisper: 'rgb(192 132 252)', // purple-400 — private
    emote:   'rgb(252 211 77)',  // amber-300  — roleplay action
    global:  'rgb(74 222 128)',  // green-400  — server-wide
    party:   'rgb(34 211 238)',  // cyan-400   — party channel
    guild:   'rgb(163 230 53)',  // lime-400   — guild channel
    system:  'rgb(248 113 113)', // red-400    — system announcements
    ooc:     'rgb(148 163 184)', // slate-400  — out-of-character
    default: 'rgb(148 163 184)'  // slate-400
  };

  var _onMessage = null;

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

  function _colorForChatType(chatType) {
    return CHAT_COLORS[chatType] || CHAT_COLORS.default;
  }

  /**
   * Append a chat message line to the chat area.
   * @param {string} text       - Display text (pre-formatted by server)
   * @param {string} chatType   - One of CHAT_TYPES values (used for color)
   * @param {Object} [options]  - Injectable { document, containerEl }
   */
  function appendMessage(text, chatType, options) {
    var container = _getChatContainer(options);
    if (!container) return;

    var doc = _getDoc(options);
    if (!doc) return;

    var div = doc.createElement('div');
    div.style.color = _colorForChatType(chatType);
    div.style.fontSize = '13px';
    div.style.padding = '1px 0';
    div.textContent = text || '';
    container.appendChild(div);

    // Auto-scroll to latest message
    if (typeof container.scrollTop !== 'undefined' && typeof container.scrollHeight !== 'undefined') {
      container.scrollTop = container.scrollHeight;
    }
  }

  /**
   * Handle an incoming WebSocket message.
   * Displays the message only when msg.type === 'chat_message'.
   * @param {Object} msg        - Parsed message { type, messageType, characterName, displayText, ... }
   * @param {Object} [options]  - Injectable { document, containerEl }
   * @returns {boolean} true if the message was handled, false otherwise
   */
  function handleMessage(msg, options) {
    if (!msg || msg.type !== MESSAGE_TYPE) return false;

    var chatType = msg.messageType || 'say';
    var text = msg.displayText ||
               (msg.characterName ? msg.characterName + ': ' + (msg.message || '') : msg.message || '');

    appendMessage(text, chatType, options);

    if (_onMessage) {
      _onMessage({ type: chatType, text: text, msg: msg });
    }

    return true;
  }

  /**
   * Initialise the module.
   * @param {Object} [options]
   * @param {Function} [options.onMessage] - Called with { type, text, msg } on each chat message
   */
  function init(options) {
    _onMessage = (options && options.onMessage) || null;
  }

  /** Reset module state (for testing) */
  function _reset() {
    _onMessage = null;
  }

  return {
    MESSAGE_TYPE: MESSAGE_TYPE,
    CHAT_TYPES: CHAT_TYPES,
    CHAT_COLORS: CHAT_COLORS,
    CHAT_CONTAINER_ID: CHAT_CONTAINER_ID,
    init: init,
    handleMessage: handleMessage,
    appendMessage: appendMessage,
    _colorForChatType: _colorForChatType,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChatBroadcaster;
}
