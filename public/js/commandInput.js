'use strict';

// Command Input Handler
// Handles chat/command input: Enter key, Send button click,
// echo to chat area, and command history (up/down arrows).

(function () {
  var commandHistory = [];
  var historyIndex = -1;

  function appendChatMessage(text) {
    var chatMessages = document.getElementById('chat-messages');
    if (!chatMessages) return;
    var line = document.createElement('div');
    line.className = 'text-slate-300 text-sm font-mono py-0.5';
    line.textContent = '> ' + text;
    chatMessages.appendChild(line);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // Parse / prefix: '/say hello' → command 'say hello'; no prefix → dispatch as-is
  function parseCommand(text) {
    if (text.charAt(0) === '/') {
      return text.slice(1).trim();
    }
    return text;
  }

  function submitCommand() {
    var input = document.getElementById('game-input');
    if (!input) return;
    var text = input.value.trim();
    if (!text) return;

    appendChatMessage(text);

    // Add to history (avoid duplicate consecutive entries)
    if (commandHistory[commandHistory.length - 1] !== text) {
      commandHistory.push(text);
    }
    historyIndex = -1;

    input.value = '';

    // Parse / prefix then dispatch
    var command = parseCommand(text);
    var event = new CustomEvent('gameCommand', { detail: { command: command } });
    document.dispatchEvent(event);
  }

  function handleKeyDown(e) {
    var input = document.getElementById('game-input');
    if (!input) return;

    if (e.key === 'Enter') {
      submitCommand();
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length === 0) return;
      if (historyIndex === -1) {
        historyIndex = commandHistory.length - 1;
      } else if (historyIndex > 0) {
        historyIndex--;
      }
      input.value = commandHistory[historyIndex];
      // Move cursor to end
      var len = input.value.length;
      input.setSelectionRange(len, len);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      if (historyIndex < commandHistory.length - 1) {
        historyIndex++;
        input.value = commandHistory[historyIndex];
      } else {
        historyIndex = -1;
        input.value = '';
      }
      var len2 = input.value.length;
      input.setSelectionRange(len2, len2);
      return;
    }
  }

  function init() {
    var input = document.getElementById('game-input');
    var sendBtn = document.getElementById('game-send-btn');

    if (input) {
      input.addEventListener('keydown', handleKeyDown);
    }

    if (sendBtn) {
      sendBtn.addEventListener('click', submitCommand);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose for testing
  window.CommandInput = {
    submitCommand: submitCommand,
    parseCommand: parseCommand,
    getHistory: function () { return commandHistory.slice(); },
    clearHistory: function () { commandHistory = []; historyIndex = -1; }
  };
})();
