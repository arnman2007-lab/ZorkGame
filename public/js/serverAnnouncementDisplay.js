'use strict';

var ServerAnnouncementDisplay = (function () {
  var CHAT_CONTAINER_ID    = 'chat-messages';
  var BANNER_ID            = 'server-announcement-banner';
  var BANNER_HIDE_DELAY_MS = 8000; // auto-hide after 8 s

  // WebSocket message types handled by this module
  var MESSAGE_TYPES = {
    SERVER_ANNOUNCEMENT: 'server_announcement',
    SERVER_SHUTDOWN:     'server_shutdown'
  };

  // Color per message type (rgb strings for easy test assertions)
  var ANNOUNCEMENT_COLORS = {
    server_announcement: 'rgb(251 191 36)',   // amber-400  — general announcement
    server_shutdown:     'rgb(248 113 113)',  // red-400    — shutdown warning
    default:             'rgb(251 191 36)'    // amber-400  — fallback
  };

  var _onAnnouncement = null;
  var _hideTimer      = null;

  // ─── DOM helpers ──────────────────────────────────────────────────────────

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

  function _getBanner(options) {
    if (options && options.bannerEl) return options.bannerEl;
    var doc = _getDoc(options);
    if (!doc) return null;
    return doc.getElementById(BANNER_ID);
  }

  function _colorForType(msgType) {
    return ANNOUNCEMENT_COLORS[msgType] || ANNOUNCEMENT_COLORS.default;
  }

  // ─── Chat output ──────────────────────────────────────────────────────────

  /**
   * Append an announcement line to the chat area.
   * @param {string} text     - Display text
   * @param {string} msgType  - One of MESSAGE_TYPES values (used for color)
   * @param {Object} [options]
   */
  function appendToChat(text, msgType, options) {
    var container = _getChatContainer(options);
    if (!container) return;

    var doc = _getDoc(options);
    if (!doc) return;

    var div = doc.createElement('div');
    div.style.color      = _colorForType(msgType);
    div.style.fontSize   = '13px';
    div.style.fontWeight = 'bold';
    div.style.padding    = '2px 0';
    div.textContent = '[SERVER] ' + (text || '');
    container.appendChild(div);

    // Auto-scroll to latest
    if (typeof container.scrollTop !== 'undefined' && typeof container.scrollHeight !== 'undefined') {
      container.scrollTop = container.scrollHeight;
    }
  }

  // ─── Banner output ────────────────────────────────────────────────────────

  /**
   * Show (or update) the floating announcement banner.
   * The banner auto-hides after BANNER_HIDE_DELAY_MS milliseconds.
   * @param {string} text     - Display text
   * @param {string} msgType  - One of MESSAGE_TYPES values (used for color)
   * @param {Object} [options]
   */
  function showBanner(text, msgType, options) {
    var banner = _getBanner(options);
    if (!banner) return;

    banner.textContent     = text || '';
    banner.style.color     = _colorForType(msgType);
    banner.style.display   = 'block';
    banner.style.opacity   = '1';

    // Clear any existing auto-hide timer
    var setTimeout = (options && options.setTimeout) ||
                     (typeof window !== 'undefined' && window.setTimeout) ||
                     global.setTimeout;
    var clearTimeout = (options && options.clearTimeout) ||
                       (typeof window !== 'undefined' && window.clearTimeout) ||
                       global.clearTimeout;

    if (_hideTimer !== null && clearTimeout) {
      clearTimeout(_hideTimer);
      _hideTimer = null;
    }

    if (setTimeout) {
      _hideTimer = setTimeout(function () {
        banner.style.display = 'none';
        banner.style.opacity = '0';
        _hideTimer = null;
      }, BANNER_HIDE_DELAY_MS);
    }
  }

  /**
   * Immediately hide the banner.
   * @param {Object} [options]
   */
  function hideBanner(options) {
    var banner = _getBanner(options);
    if (!banner) return;
    banner.style.display = 'none';
    banner.style.opacity = '0';
  }

  // ─── Main handler ─────────────────────────────────────────────────────────

  /**
   * Handle an incoming WebSocket message.
   * Displays announcements only for recognised types.
   * @param {Object} msg        - Parsed message { type, displayText, ... }
   * @param {Object} [options]  - Injectable { document, containerEl, bannerEl, setTimeout, clearTimeout }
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

    var text = msg.displayText || 'Server announcement.';
    appendToChat(text, msg.type, options);
    showBanner(text, msg.type, options);

    if (_onAnnouncement) {
      _onAnnouncement({ type: msg.type, text: text, msg: msg });
    }

    return true;
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Initialise the module.
   * @param {Object} [options]
   * @param {Function} [options.onAnnouncement] - Called with { type, text, msg } on each announcement
   */
  function init(options) {
    _onAnnouncement = (options && options.onAnnouncement) || null;
  }

  /** Reset module state (for testing) */
  function _reset() {
    _onAnnouncement = null;
    _hideTimer      = null;
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  return {
    MESSAGE_TYPES:        MESSAGE_TYPES,
    ANNOUNCEMENT_COLORS:  ANNOUNCEMENT_COLORS,
    CHAT_CONTAINER_ID:    CHAT_CONTAINER_ID,
    BANNER_ID:            BANNER_ID,
    BANNER_HIDE_DELAY_MS: BANNER_HIDE_DELAY_MS,
    init:                 init,
    handleMessage:        handleMessage,
    appendToChat:         appendToChat,
    showBanner:           showBanner,
    hideBanner:           hideBanner,
    _colorForType:        _colorForType,
    _reset:               _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ServerAnnouncementDisplay;
}
