'use strict';

const AchievementNotification = require('../public/js/achievementNotification');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeFakeEl() {
  return {
    textContent: '',
    style: { display: 'none', opacity: '0' }
  };
}

function makeFakeDoc(el) {
  return {
    getElementById: function (id) {
      if (id === AchievementNotification.NOTIFICATION_ID) return el || null;
      return null;
    },
    createElement: function () {
      return { style: {}, textContent: '' };
    },
    body: { appendChild: function () {} }
  };
}

function makeFakeChatContainer() {
  const msgs = [];
  return {
    el: {
      appendChild: function (child) { msgs.push(child); },
      scrollTop: 0,
      scrollHeight: 100,
      get _messages() { return msgs; }
    },
    messages: msgs
  };
}

// ─── Constants ────────────────────────────────────────────────────────────────

console.log('\nAchievementNotification — constants');

assert(AchievementNotification.NOTIFICATION_ID === 'achievement-notification',
  'NOTIFICATION_ID is achievement-notification');
assert(AchievementNotification.CHAT_CONTAINER_ID === 'chat-messages',
  'CHAT_CONTAINER_ID is chat-messages');
assert(typeof AchievementNotification.DEFAULT_DURATION === 'number' && AchievementNotification.DEFAULT_DURATION > 0,
  'DEFAULT_DURATION is a positive number');
assert(AchievementNotification.MESSAGE_TYPE === 'achievement_unlocked',
  'MESSAGE_TYPE is achievement_unlocked');

// ─── show() ───────────────────────────────────────────────────────────────────

console.log('\nAchievementNotification — show()');

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  const timers = [];
  const options = {
    notificationEl: el,
    setTimeout: function (fn, ms) { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: function () {}
  };

  const result = AchievementNotification.show('First Kill', options);
  assert(result === true, 'show() returns true when element exists');
  assert(el.style.display === 'block', 'show() sets display to block');
  assert(el.style.opacity === '1', 'show() sets opacity to 1');
  assert(el.textContent.indexOf('First Kill') !== -1, 'show() includes achievement name in textContent');
  assert(el.textContent.indexOf('Achievement Unlocked') !== -1, 'show() includes "Achievement Unlocked" label');
  assert(AchievementNotification.isVisible() === true, 'isVisible() returns true after show()');
  assert(timers.length === 1, 'show() schedules auto-hide timer');
  assert(timers[0].ms === AchievementNotification.DEFAULT_DURATION, 'auto-hide uses DEFAULT_DURATION');
})();

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  const options = {
    notificationEl: el,
    setTimeout: function (fn, ms) { return 1; },
    clearTimeout: function () {}
  };

  AchievementNotification.show('Test', { ...options, duration: 0 });
  // duration 0 = no auto-hide timer; but element should still show
  assert(el.style.display === 'block', 'show() with duration=0 still shows element');
})();

(function () {
  AchievementNotification._reset();
  const result = AchievementNotification.show('Test', { notificationEl: null });
  assert(result === false, 'show() returns false when element is null');
})();

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  let clearedId = null;
  let timerCount = 0;
  const options = {
    notificationEl: el,
    setTimeout: function (fn, ms) { timerCount++; return timerCount; },
    clearTimeout: function (id) { clearedId = id; }
  };

  AchievementNotification.show('First', options);
  AchievementNotification.show('Second', options);
  assert(clearedId === 1, 'show() clears previous auto-hide timer before setting a new one');
  assert(el.textContent.indexOf('Second') !== -1, 'show() updates textContent on second call');
})();

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  const options = {
    notificationEl: el,
    setTimeout: function (fn, ms) { return 1; },
    clearTimeout: function () {}
  };

  AchievementNotification.show(null, options);
  assert(el.textContent.length > 0, 'show() with null name still sets non-empty textContent');
})();

// ─── hide() ───────────────────────────────────────────────────────────────────

console.log('\nAchievementNotification — hide()');

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  el.style.display = 'block';

  const result = AchievementNotification.hide({ notificationEl: el });
  assert(result === true, 'hide() returns true when element exists');
  assert(el.style.display === 'none', 'hide() sets display to none');
  assert(AchievementNotification.isVisible() === false, 'isVisible() returns false after hide()');
})();

(function () {
  AchievementNotification._reset();
  const result = AchievementNotification.hide({ notificationEl: null });
  assert(result === false, 'hide() returns false when element is null');
  assert(AchievementNotification.isVisible() === false, 'isVisible() still false after hide() with no element');
})();

// ─── appendToChat() ───────────────────────────────────────────────────────────

console.log('\nAchievementNotification — appendToChat()');

(function () {
  AchievementNotification._reset();
  const chat = makeFakeChatContainer();
  const doc = {
    createElement: function () { return { style: {}, textContent: '' }; },
    getElementById: function (id) {
      if (id === AchievementNotification.CHAT_CONTAINER_ID) return chat.el;
      return null;
    },
    body: { appendChild: function () {} }
  };

  AchievementNotification.appendToChat('Brave Warrior', { document: doc });
  assert(chat.messages.length === 1, 'appendToChat() appends one element to chat container');
  assert(chat.messages[0].textContent.indexOf('Brave Warrior') !== -1,
    'appended element contains achievement name');
  assert(chat.messages[0].textContent.indexOf('[ACHIEVEMENT]') !== -1,
    'appended element includes [ACHIEVEMENT] prefix');
})();

(function () {
  AchievementNotification._reset();
  const chat = makeFakeChatContainer();
  const doc = {
    createElement: function () { return { style: {}, textContent: '' }; },
    getElementById: function (id) {
      if (id === AchievementNotification.CHAT_CONTAINER_ID) return chat.el;
      return null;
    },
    body: { appendChild: function () {} }
  };

  AchievementNotification.appendToChat(null, { document: doc });
  assert(chat.messages[0].textContent.indexOf('[ACHIEVEMENT]') !== -1,
    'appendToChat() with null name still appends with prefix');
})();

(function () {
  AchievementNotification._reset();
  // No container available — should not throw
  const doc = {
    createElement: function () { return { style: {}, textContent: '' }; },
    getElementById: function () { return null; },
    body: { appendChild: function () {} }
  };
  let threw = false;
  try {
    AchievementNotification.appendToChat('Test', { document: doc });
  } catch (e) {
    threw = true;
  }
  assert(!threw, 'appendToChat() does not throw when chat container is missing');
})();

// ─── handleMessage() ──────────────────────────────────────────────────────────

console.log('\nAchievementNotification — handleMessage()');

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  const chat = makeFakeChatContainer();
  const doc = {
    createElement: function () { return { style: {}, textContent: '' }; },
    getElementById: function (id) {
      if (id === AchievementNotification.NOTIFICATION_ID) return el;
      if (id === AchievementNotification.CHAT_CONTAINER_ID) return chat.el;
      return null;
    },
    body: { appendChild: function () {} }
  };
  const options = {
    document: doc,
    notificationEl: el,
    containerEl: chat.el,
    setTimeout: function (fn, ms) { return 1; },
    clearTimeout: function () {}
  };

  const handled = AchievementNotification.handleMessage(
    { type: 'achievement_unlocked', achievementName: 'Dragon Slayer' },
    options
  );
  assert(handled === true, 'handleMessage() returns true for achievement_unlocked type');
  assert(el.style.display === 'block', 'handleMessage() shows the toast');
  assert(el.textContent.indexOf('Dragon Slayer') !== -1, 'handleMessage() displays achievement name in toast');
  assert(chat.messages.length === 1, 'handleMessage() appends to chat');
  assert(chat.messages[0].textContent.indexOf('Dragon Slayer') !== -1,
    'handleMessage() chat entry contains achievement name');
})();

(function () {
  AchievementNotification._reset();
  const handled = AchievementNotification.handleMessage({ type: 'chat_message' });
  assert(handled === false, 'handleMessage() returns false for unrelated message types');
})();

(function () {
  AchievementNotification._reset();
  const handled = AchievementNotification.handleMessage(null);
  assert(handled === false, 'handleMessage() returns false for null message');
})();

(function () {
  AchievementNotification._reset();
  const handled = AchievementNotification.handleMessage({});
  assert(handled === false, 'handleMessage() returns false for message with no type');
})();

(function () {
  AchievementNotification._reset();
  const el = makeFakeEl();
  const chat = makeFakeChatContainer();
  const options = {
    notificationEl: el,
    containerEl: chat.el,
    setTimeout: function () { return 1; },
    clearTimeout: function () {}
  };

  // Message with achievementId instead of achievementName
  AchievementNotification.handleMessage(
    { type: 'achievement_unlocked', achievementId: 42 },
    options
  );
  assert(el.textContent.indexOf('42') !== -1,
    'handleMessage() falls back to achievementId when achievementName is absent');
})();

(function () {
  AchievementNotification._reset();
  let callbackData = null;
  const el = makeFakeEl();
  const chat = makeFakeChatContainer();
  const options = {
    notificationEl: el,
    containerEl: chat.el,
    setTimeout: function () { return 1; },
    clearTimeout: function () {}
  };

  AchievementNotification.init({
    onUnlock: function (data) { callbackData = data; }
  });

  AchievementNotification.handleMessage(
    { type: 'achievement_unlocked', achievementName: 'Explorer' },
    options
  );

  assert(callbackData !== null, 'handleMessage() invokes onUnlock callback');
  assert(callbackData.achievementName === 'Explorer', 'onUnlock callback receives achievementName');
})();

// ─── init() ───────────────────────────────────────────────────────────────────

console.log('\nAchievementNotification — init()');

(function () {
  AchievementNotification._reset();
  const created = [];
  const appended = [];
  const doc = {
    getElementById: function () { return null; },
    createElement: function (tag) {
      const el = { id: '', style: { cssText: '' }, textContent: '' };
      created.push(el);
      return el;
    },
    body: {
      appendChild: function (el) { appended.push(el); }
    }
  };

  const el = AchievementNotification.init({ document: doc });
  assert(el !== null, 'init() returns created element');
  assert(appended.length === 1, 'init() appends element to document.body');
  assert(created[0].id === AchievementNotification.NOTIFICATION_ID,
    'init() sets correct id on notification element');
})();

(function () {
  AchievementNotification._reset();
  const existingEl = makeFakeEl();
  const doc = {
    getElementById: function (id) {
      if (id === AchievementNotification.NOTIFICATION_ID) return existingEl;
      return null;
    },
    createElement: function () { return { id: '', style: {} }; },
    body: { appendChild: function () {} }
  };

  const el = AchievementNotification.init({ document: doc });
  assert(el === existingEl, 'init() returns existing element without creating a new one (idempotent)');
})();

(function () {
  AchievementNotification._reset();
  const result = AchievementNotification.init({ document: null });
  assert(result === null, 'init() returns null when document is unavailable');
})();

// ─── isVisible() ──────────────────────────────────────────────────────────────

console.log('\nAchievementNotification — isVisible()');

(function () {
  AchievementNotification._reset();
  assert(AchievementNotification.isVisible() === false, 'isVisible() starts false');

  const el = makeFakeEl();
  const opts = {
    notificationEl: el,
    setTimeout: function () { return 1; },
    clearTimeout: function () {}
  };
  AchievementNotification.show('Test', opts);
  assert(AchievementNotification.isVisible() === true, 'isVisible() true after show()');

  AchievementNotification.hide({ notificationEl: el });
  assert(AchievementNotification.isVisible() === false, 'isVisible() false after hide()');
})();

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
