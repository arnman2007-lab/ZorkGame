'use strict';

// AchievementNotification: displays a styled toast when an achievement is unlocked.
// Handles WebSocket messages of type 'achievement_unlocked'.
// Follows the IIFE/module.exports pattern used throughout the frontend.
var AchievementNotification = (function () {
  var NOTIFICATION_ID = 'achievement-notification';
  var CHAT_CONTAINER_ID = 'chat-messages';
  var DEFAULT_DURATION = 5000;
  var MESSAGE_TYPE = 'achievement_unlocked';

  var _visible = false;
  var _hideTimer = null;
  var _onUnlock = null;

  // ─── DOM helpers ──────────────────────────────────────────────────────────

  function _getDoc(options) {
    if (options && options.document) return options.document;
    if (typeof document !== 'undefined') return document;
    return null;
  }

  function _getSetTimeout(options) {
    if (options && options.setTimeout) return options.setTimeout;
    if (typeof setTimeout !== 'undefined') return setTimeout;
    return null;
  }

  function _getClearTimeout(options) {
    if (options && options.clearTimeout) return options.clearTimeout;
    if (typeof clearTimeout !== 'undefined') return clearTimeout;
    return null;
  }

  function _getEl(options) {
    if (options && options.notificationEl) return options.notificationEl;
    var doc = _getDoc(options);
    if (!doc) return null;
    return doc.getElementById(NOTIFICATION_ID);
  }

  function _getChatContainer(options) {
    if (options && options.containerEl) return options.containerEl;
    var doc = _getDoc(options);
    if (!doc) return null;
    return doc.getElementById(CHAT_CONTAINER_ID);
  }

  // ─── Chat output ──────────────────────────────────────────────────────────

  /**
   * Append an achievement unlock line to the chat area.
   * @param {string} achievementName
   * @param {Object} [options]
   */
  function appendToChat(achievementName, options) {
    var container = _getChatContainer(options);
    if (!container) return;

    var doc = _getDoc(options);
    if (!doc) return;

    var div = doc.createElement('div');
    div.style.color = 'rgb(250 204 21)'; // yellow-400
    div.style.fontSize = '13px';
    div.style.fontWeight = 'bold';
    div.style.padding = '2px 0';
    div.textContent = '[ACHIEVEMENT] ' + (achievementName || 'Achievement unlocked!');
    container.appendChild(div);

    if (typeof container.scrollTop !== 'undefined' && typeof container.scrollHeight !== 'undefined') {
      container.scrollTop = container.scrollHeight;
    }
  }

  // ─── Toast display ────────────────────────────────────────────────────────

  /**
   * Show the achievement toast notification.
   * Auto-hides after duration ms (default 5000).
   * @param {string} achievementName
   * @param {Object} [options]
   * @returns {boolean} true if shown
   */
  function show(achievementName, options) {
    var el = _getEl(options);
    if (!el) return false;

    var duration = (options && options.duration != null) ? options.duration : DEFAULT_DURATION;
    var st = _getSetTimeout(options);
    var ct = _getClearTimeout(options);

    if (_hideTimer !== null && ct) {
      ct(_hideTimer);
      _hideTimer = null;
    }

    var name = achievementName || 'Achievement Unlocked!';
    el.textContent = '\u2605 Achievement Unlocked: ' + name;
    el.style.display = 'block';
    el.style.opacity = '1';
    _visible = true;

    if (duration > 0 && st) {
      _hideTimer = st(function () {
        _hideTimer = null;
        hide(options);
      }, duration);
    }

    return true;
  }

  /**
   * Immediately hide the toast.
   * @param {Object} [options]
   * @returns {boolean}
   */
  function hide(options) {
    var el = _getEl(options);
    _visible = false;
    if (!el) return false;
    el.style.display = 'none';
    return true;
  }

  // ─── WebSocket handler ────────────────────────────────────────────────────

  /**
   * Handle an incoming WebSocket message.
   * Processes messages of type 'achievement_unlocked'.
   * @param {Object} msg - { type, achievementName, ... }
   * @param {Object} [options]
   * @returns {boolean} true if handled
   */
  function handleMessage(msg, options) {
    if (!msg || msg.type !== MESSAGE_TYPE) return false;

    var name = msg.achievementName || msg.achievementId || 'Achievement Unlocked!';
    appendToChat(name, options);
    show(name, options);

    if (_onUnlock) {
      _onUnlock({ achievementName: name, msg: msg });
    }

    return true;
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Initialise the module.
   * Creates the toast element and appends it to document.body if not present.
   * @param {Object} [options]
   * @param {Function} [options.onUnlock] - Called with { achievementName, msg } on each unlock
   * @returns {Element|null} the notification element
   */
  function init(options) {
    _onUnlock = (options && options.onUnlock) || null;

    var doc = _getDoc(options);
    if (!doc) return null;

    var existing = doc.getElementById(NOTIFICATION_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = NOTIFICATION_ID;
    el.style.cssText = 'position:fixed;z-index:9500;top:72px;left:50%;transform:translateX(-50%);'
      + 'background:rgba(15,23,42,0.95);border:1px solid rgb(250,204,21);border-radius:6px;'
      + 'padding:8px 20px;font-size:13px;color:rgb(250,204,21);display:none;'
      + 'pointer-events:none;box-shadow:0 2px 12px rgba(250,204,21,0.3);'
      + 'white-space:nowrap;';

    doc.body.appendChild(el);
    return el;
  }

  /** Reset internal state (for testing). */
  function _reset() {
    _visible = false;
    _hideTimer = null;
    _onUnlock = null;
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  return {
    NOTIFICATION_ID: NOTIFICATION_ID,
    CHAT_CONTAINER_ID: CHAT_CONTAINER_ID,
    DEFAULT_DURATION: DEFAULT_DURATION,
    MESSAGE_TYPE: MESSAGE_TYPE,
    init: init,
    show: show,
    hide: hide,
    appendToChat: appendToChat,
    handleMessage: handleMessage,
    isVisible: function () { return _visible; },
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AchievementNotification;
}
