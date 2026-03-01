'use strict';

var CombatBroadcaster = (function () {
  var CHAT_CONTAINER_ID = 'chat-messages';

  // Message types that come from the server's combatResultBroadcaster
  var MESSAGE_TYPES = {
    COMBAT_STARTED:    'combat_started',
    COMBAT_ENDED:      'combat_ended',
    ATTACK_RESULT:     'attack_result',
    DEFEND_ACTION:     'defend_action',
    FLEE_ATTEMPT:      'flee_attempt',
    DAMAGE_DEALT:      'damage_dealt',
    HEALTH_CHANGED:    'health_changed',
    TURN_CHANGED:      'turn_changed',
    SKILL_USED:        'skill_used',
    ITEM_USED:         'item_used',
    COMBAT_LOG_ENTRY:  'combat_log_entry'
  };

  // Color scheme per message type (rgb strings for easy test assertions)
  var COMBAT_COLORS = {
    combat_started:   'rgb(248 113 113)',  // red-400    — combat beginning
    combat_ended:     'rgb(251 146 60)',   // orange-400 — combat outcome
    attack_hit:       'rgb(252 165 165)',  // red-300    — normal hit
    attack_critical:  'rgb(239 68 68)',    // red-500    — critical hit
    attack_miss:      'rgb(148 163 184)',  // slate-400  — miss/dodge/block
    defend_action:    'rgb(56 189 248)',   // sky-400    — defensive stance
    flee_success:     'rgb(74 222 128)',   // green-400  — successful flee
    flee_fail:        'rgb(251 146 60)',   // orange-400 — failed flee
    health_damage:    'rgb(248 113 113)',  // red-400    — damage taken
    health_heal:      'rgb(74 222 128)',   // green-400  — health recovery
    health_unchanged: 'rgb(148 163 184)', // slate-400  — no change
    turn_changed:     'rgb(250 204 21)',   // yellow-400 — turn indicator
    skill_used:       'rgb(192 132 252)',  // purple-400 — skill usage
    item_used:        'rgb(251 191 36)',   // amber-400  — item usage
    combat_log:       'rgb(203 213 225)', // slate-300  — generic log
    default:          'rgb(203 213 225)'  // slate-300
  };

  var _onAction = null;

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

  function _colorForMessage(msg) {
    switch (msg.type) {
      case MESSAGE_TYPES.COMBAT_STARTED:
        return COMBAT_COLORS.combat_started;
      case MESSAGE_TYPES.COMBAT_ENDED:
        return COMBAT_COLORS.combat_ended;
      case MESSAGE_TYPES.ATTACK_RESULT:
        if (msg.hitResult === 'critical') return COMBAT_COLORS.attack_critical;
        if (msg.hitResult === 'miss' || msg.hitResult === 'dodged' || msg.hitResult === 'blocked') {
          return COMBAT_COLORS.attack_miss;
        }
        return COMBAT_COLORS.attack_hit;
      case MESSAGE_TYPES.DEFEND_ACTION:
        return COMBAT_COLORS.defend_action;
      case MESSAGE_TYPES.FLEE_ATTEMPT:
        return msg.success ? COMBAT_COLORS.flee_success : COMBAT_COLORS.flee_fail;
      case MESSAGE_TYPES.DAMAGE_DEALT:
        return COMBAT_COLORS.health_damage;
      case MESSAGE_TYPES.HEALTH_CHANGED:
        if (msg.healthChange < 0) return COMBAT_COLORS.health_damage;
        if (msg.healthChange > 0) return COMBAT_COLORS.health_heal;
        return COMBAT_COLORS.health_unchanged;
      case MESSAGE_TYPES.TURN_CHANGED:
        return COMBAT_COLORS.turn_changed;
      case MESSAGE_TYPES.SKILL_USED:
        return COMBAT_COLORS.skill_used;
      case MESSAGE_TYPES.ITEM_USED:
        return COMBAT_COLORS.item_used;
      case MESSAGE_TYPES.COMBAT_LOG_ENTRY:
        return COMBAT_COLORS.combat_log;
      default:
        return COMBAT_COLORS.default;
    }
  }

  /**
   * Append a combat event line to the chat area.
   * @param {string} text      - Display text (pre-formatted by server)
   * @param {Object} msg       - Original message (for color selection)
   * @param {Object} [options] - Injectable { document, containerEl }
   */
  function appendEvent(text, msg, options) {
    var container = _getChatContainer(options);
    if (!container) return;

    var doc = _getDoc(options);
    if (!doc) return;

    var div = doc.createElement('div');
    div.style.color = _colorForMessage(msg);
    div.style.fontSize = '13px';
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
   * Displays a combat event only for recognised combat message types.
   * @param {Object} msg       - Parsed message { type, displayText, ... }
   * @param {Object} [options] - Injectable { document, containerEl }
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

    var text = msg.displayText || 'A combat event occurred.';
    appendEvent(text, msg, options);

    if (_onAction) {
      _onAction({ type: msg.type, text: text, msg: msg });
    }

    return true;
  }

  /**
   * Initialise the module.
   * @param {Object} [options]
   * @param {Function} [options.onAction] - Called with { type, text, msg } on each combat event
   */
  function init(options) {
    _onAction = (options && options.onAction) || null;
  }

  /** Reset module state (for testing) */
  function _reset() {
    _onAction = null;
  }

  return {
    MESSAGE_TYPES: MESSAGE_TYPES,
    COMBAT_COLORS: COMBAT_COLORS,
    CHAT_CONTAINER_ID: CHAT_CONTAINER_ID,
    init: init,
    handleMessage: handleMessage,
    appendEvent: appendEvent,
    _colorForMessage: _colorForMessage,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatBroadcaster;
}
