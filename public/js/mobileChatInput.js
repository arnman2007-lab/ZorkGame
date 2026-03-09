'use strict';

// MobileChatInput - Mobile-optimized chat input enhancements.
// Features:
//   1. Quick command bar: common command buttons (look, n, s, e, w, inv) shown only on mobile.
//   2. Viewport resize handler: auto-scrolls chat messages when keyboard opens/closes on mobile.
//   3. Input focus scroll: scrolls chat area to bottom when input is focused on mobile.

var MobileChatInput = (function () {
  var QUICK_COMMANDS = ['look', 'n', 's', 'e', 'w', 'inv'];
  var MOBILE_BREAKPOINT = 640;
  var BAR_ID = 'mobile-quick-commands';

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getWin(options) {
    return (options && options.window) || (typeof window !== 'undefined' ? window : null);
  }

  function isMobile(options) {
    var win = getWin(options);
    if (!win) return false;
    return win.innerWidth <= MOBILE_BREAKPOINT;
  }

  function scrollChatToBottom(options) {
    var doc = getDoc(options);
    if (!doc) return;
    var chatMessages = doc.getElementById('chat-messages');
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  function dispatchCommand(cmd, options) {
    var doc = getDoc(options);
    if (!doc) return;
    var event = new (doc.CustomEvent || CustomEvent)('gameCommand', { detail: { command: cmd } });
    doc.dispatchEvent(event);
  }

  function createQuickCommandBar(options) {
    var doc = getDoc(options);
    if (!doc) return null;

    // Don't create a duplicate
    if (doc.getElementById(BAR_ID)) return doc.getElementById(BAR_ID);

    var inputArea = doc.getElementById('game-input-area');
    if (!inputArea) return null;

    var bar = doc.createElement('div');
    bar.id = BAR_ID;
    bar.setAttribute('aria-label', 'Quick commands');

    QUICK_COMMANDS.forEach(function (cmd) {
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.textContent = cmd;
      btn.setAttribute('data-command', cmd);
      btn.addEventListener('click', function () {
        dispatchCommand(cmd, options);
      });
      bar.appendChild(btn);
    });

    // Insert bar immediately before the input area
    inputArea.parentNode.insertBefore(bar, inputArea);
    return bar;
  }

  function showBar(options) {
    var doc = getDoc(options);
    if (!doc) return;
    var bar = doc.getElementById(BAR_ID);
    if (bar) bar.style.display = 'flex';
  }

  function hideBar(options) {
    var doc = getDoc(options);
    if (!doc) return;
    var bar = doc.getElementById(BAR_ID);
    if (bar) bar.style.display = 'none';
  }

  function onResize(options) {
    scrollChatToBottom(options);
    if (isMobile(options)) {
      showBar(options);
    } else {
      hideBar(options);
    }
  }

  function onInputFocus(options) {
    if (isMobile(options)) {
      // Small delay lets the virtual keyboard finish opening before scrolling
      var win = getWin(options);
      if (win) {
        win.setTimeout(function () { scrollChatToBottom(options); }, 100);
      }
    }
  }

  function init(options) {
    var doc = getDoc(options);
    var win = getWin(options);
    if (!doc || !win) return;

    // Create the quick command bar (visible only on mobile via CSS)
    createQuickCommandBar(options);

    // Scroll chat to bottom on viewport resize (virtual keyboard open/close)
    win.addEventListener('resize', function () { onResize(options); });

    // Scroll chat to bottom when input is focused on mobile
    var input = doc.getElementById('game-input');
    if (input) {
      input.addEventListener('focus', function () { onInputFocus(options); });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { init(); });
    } else {
      init();
    }
  }

  return {
    init: init,
    isMobile: isMobile,
    createQuickCommandBar: createQuickCommandBar,
    scrollChatToBottom: scrollChatToBottom,
    showBar: showBar,
    hideBar: hideBar,
    onResize: onResize,
    onInputFocus: onInputFocus,
    BAR_ID: BAR_ID,
    QUICK_COMMANDS: QUICK_COMMANDS,
    MOBILE_BREAKPOINT: MOBILE_BREAKPOINT
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MobileChatInput;
}
