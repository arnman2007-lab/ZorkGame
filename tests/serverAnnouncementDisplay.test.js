'use strict';

const ServerAnnouncementDisplay = require('../public/js/serverAnnouncementDisplay');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  PASS:', name);
    passed++;
  } catch (err) {
    console.error('  FAIL:', name, '|', err.message);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error((label ? label + ' — ' : '') + 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
}

function assertTrue(val, label) {
  if (!val) throw new Error((label || '') + ' expected truthy, got ' + val);
}

function assertFalse(val, label) {
  if (val) throw new Error((label || '') + ' expected falsy, got ' + val);
}

// ─── Mock DOM helpers ─────────────────────────────────────────────────────────

function makeMockElement(id) {
  return {
    id: id || '',
    style: { display: '', color: '', opacity: '', fontWeight: '', fontSize: '', padding: '' },
    textContent: '',
    scrollTop: 0,
    scrollHeight: 100,
    _children: [],
    appendChild: function (child) { this._children.push(child); }
  };
}

function makeMockDocument(registeredIds) {
  var elements = Object.assign({}, registeredIds || {});
  var doc = {
    _created: [],
    createElement: function (tag) {
      var el = makeMockElement('');
      el._tag = tag;
      doc._created.push(el);
      return el;
    },
    getElementById: function (id) {
      return elements[id] || null;
    },
    _register: function (id, el) { elements[id] = el; }
  };
  return doc;
}

function makeSetup() {
  var container = makeMockElement('chat-messages');
  var banner    = makeMockElement('server-announcement-banner');
  var doc = makeMockDocument({
    'chat-messages':               container,
    'server-announcement-banner':  banner
  });
  return { container, banner, doc };
}

// ─── Module structure ─────────────────────────────────────────────────────────

console.log('\nServerAnnouncementDisplay Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPES object', () => {
  assertTrue(typeof ServerAnnouncementDisplay.MESSAGE_TYPES === 'object');
});

test('MESSAGE_TYPES.SERVER_ANNOUNCEMENT equals server_announcement', () => {
  assertEqual(ServerAnnouncementDisplay.MESSAGE_TYPES.SERVER_ANNOUNCEMENT, 'server_announcement');
});

test('MESSAGE_TYPES.SERVER_SHUTDOWN equals server_shutdown', () => {
  assertEqual(ServerAnnouncementDisplay.MESSAGE_TYPES.SERVER_SHUTDOWN, 'server_shutdown');
});

test('exports ANNOUNCEMENT_COLORS object', () => {
  assertTrue(typeof ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS === 'object');
});

test('ANNOUNCEMENT_COLORS has server_announcement color', () => {
  assertTrue(typeof ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_announcement === 'string');
});

test('ANNOUNCEMENT_COLORS has server_shutdown color', () => {
  assertTrue(typeof ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_shutdown === 'string');
});

test('ANNOUNCEMENT_COLORS has default color', () => {
  assertTrue(typeof ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.default === 'string');
});

test('exports CHAT_CONTAINER_ID as chat-messages', () => {
  assertEqual(ServerAnnouncementDisplay.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports BANNER_ID as server-announcement-banner', () => {
  assertEqual(ServerAnnouncementDisplay.BANNER_ID, 'server-announcement-banner');
});

test('exports BANNER_HIDE_DELAY_MS as a positive number', () => {
  assertTrue(typeof ServerAnnouncementDisplay.BANNER_HIDE_DELAY_MS === 'number' && ServerAnnouncementDisplay.BANNER_HIDE_DELAY_MS > 0);
});

test('exports init function', () => {
  assertEqual(typeof ServerAnnouncementDisplay.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof ServerAnnouncementDisplay.handleMessage, 'function');
});

test('exports appendToChat function', () => {
  assertEqual(typeof ServerAnnouncementDisplay.appendToChat, 'function');
});

test('exports showBanner function', () => {
  assertEqual(typeof ServerAnnouncementDisplay.showBanner, 'function');
});

test('exports hideBanner function', () => {
  assertEqual(typeof ServerAnnouncementDisplay.hideBanner, 'function');
});

test('exports _colorForType function', () => {
  assertEqual(typeof ServerAnnouncementDisplay._colorForType, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof ServerAnnouncementDisplay._reset, 'function');
});

// ─── _colorForType ────────────────────────────────────────────────────────────

console.log('\n_colorForType:');

test('server_announcement returns amber color', () => {
  const color = ServerAnnouncementDisplay._colorForType('server_announcement');
  assertEqual(color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_announcement);
});

test('server_shutdown returns red color', () => {
  const color = ServerAnnouncementDisplay._colorForType('server_shutdown');
  assertEqual(color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_shutdown);
});

test('unknown type returns default color', () => {
  const color = ServerAnnouncementDisplay._colorForType('unknown_type');
  assertEqual(color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.default);
});

test('undefined type returns default color', () => {
  const color = ServerAnnouncementDisplay._colorForType(undefined);
  assertEqual(color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.default);
});

test('shutdown color differs from announcement color', () => {
  const announcementColor = ServerAnnouncementDisplay._colorForType('server_announcement');
  const shutdownColor     = ServerAnnouncementDisplay._colorForType('server_shutdown');
  assertTrue(announcementColor !== shutdownColor);
});

// ─── handleMessage — rejection ────────────────────────────────────────────────

console.log('\nhandleMessage — rejection:');

test('returns false for null', () => {
  ServerAnnouncementDisplay._reset();
  assertFalse(ServerAnnouncementDisplay.handleMessage(null));
});

test('returns false for undefined', () => {
  assertFalse(ServerAnnouncementDisplay.handleMessage(undefined));
});

test('returns false for msg with no type', () => {
  assertFalse(ServerAnnouncementDisplay.handleMessage({ displayText: 'hello' }));
});

test('returns false for unrelated type chat_message', () => {
  assertFalse(ServerAnnouncementDisplay.handleMessage({ type: 'chat_message' }));
});

test('returns false for player_arrived type', () => {
  assertFalse(ServerAnnouncementDisplay.handleMessage({ type: 'player_arrived' }));
});

test('returns false for npc_spawned type', () => {
  assertFalse(ServerAnnouncementDisplay.handleMessage({ type: 'npc_spawned' }));
});

// ─── handleMessage — accepted types ──────────────────────────────────────────

console.log('\nhandleMessage — accepted types:');

test('returns true for server_announcement', () => {
  var { container, banner, doc } = makeSetup();
  var result = ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Server restart in 10 minutes.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertTrue(result);
});

test('returns true for server_shutdown', () => {
  var { container, banner, doc } = makeSetup();
  var result = ServerAnnouncementDisplay.handleMessage(
    { type: 'server_shutdown', displayText: 'Server is shutting down now.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertTrue(result);
});

// ─── appendToChat ─────────────────────────────────────────────────────────────

console.log('\nappendToChat:');

test('appends a div to chat container', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Test message', 'server_announcement', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('div textContent starts with "[SERVER] "', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Maintenance tonight.', 'server_announcement', { document: doc, containerEl: container });
  assertTrue(container._children[0].textContent.indexOf('[SERVER]') === 0);
});

test('div textContent includes the message text', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Maintenance tonight.', 'server_announcement', { document: doc, containerEl: container });
  assertTrue(container._children[0].textContent.indexOf('Maintenance tonight.') !== -1);
});

test('div has fontWeight bold', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Bold test', 'server_announcement', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.fontWeight, 'bold');
});

test('div gets correct color for server_announcement', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Announcement!', 'server_announcement', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_announcement);
});

test('div gets correct color for server_shutdown', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.appendToChat('Shutdown warning!', 'server_shutdown', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_shutdown);
});

test('auto-scrolls container to bottom', () => {
  var { container, doc } = makeSetup();
  container.scrollTop    = 0;
  container.scrollHeight = 500;
  ServerAnnouncementDisplay.appendToChat('Scroll test', 'server_announcement', { document: doc, containerEl: container });
  assertEqual(container.scrollTop, 500);
});

test('does nothing when container is null', () => {
  var doc = makeMockDocument({});
  ServerAnnouncementDisplay.appendToChat('Test', 'server_announcement', { document: doc });
  assertTrue(true); // no throw
});

test('uses fallback text "[SERVER] Server announcement." when displayText missing', () => {
  var { container, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement' },
    { document: doc, containerEl: container, bannerEl: makeMockElement(), setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertTrue(container._children[0].textContent.indexOf('[SERVER]') === 0);
});

// ─── showBanner ───────────────────────────────────────────────────────────────

console.log('\nshowBanner:');

test('sets banner display to block', () => {
  var { banner, doc } = makeSetup();
  banner.style.display = 'none';
  ServerAnnouncementDisplay.showBanner('Test', 'server_announcement', {
    bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {}
  });
  assertEqual(banner.style.display, 'block');
});

test('sets banner textContent to the announcement text', () => {
  var { banner, doc } = makeSetup();
  ServerAnnouncementDisplay.showBanner('Server going down!', 'server_shutdown', {
    bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {}
  });
  assertEqual(banner.textContent, 'Server going down!');
});

test('sets banner color for server_shutdown', () => {
  var { banner } = makeSetup();
  ServerAnnouncementDisplay.showBanner('Shutdown!', 'server_shutdown', {
    bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {}
  });
  assertEqual(banner.style.color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_shutdown);
});

test('sets banner color for server_announcement', () => {
  var { banner } = makeSetup();
  ServerAnnouncementDisplay.showBanner('Announcement!', 'server_announcement', {
    bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {}
  });
  assertEqual(banner.style.color, ServerAnnouncementDisplay.ANNOUNCEMENT_COLORS.server_announcement);
});

test('schedules auto-hide via setTimeout', () => {
  var { banner } = makeSetup();
  var timerCalled = false;
  ServerAnnouncementDisplay.showBanner('Test', 'server_announcement', {
    bannerEl: banner,
    setTimeout: function (fn, ms) { timerCalled = true; return 1; },
    clearTimeout: function () {}
  });
  assertTrue(timerCalled);
});

test('does nothing when bannerEl is null', () => {
  ServerAnnouncementDisplay.showBanner('Test', 'server_announcement', { bannerEl: null });
  assertTrue(true); // no throw
});

// ─── hideBanner ───────────────────────────────────────────────────────────────

console.log('\nhideBanner:');

test('sets banner display to none', () => {
  var { banner } = makeSetup();
  banner.style.display = 'block';
  ServerAnnouncementDisplay.hideBanner({ bannerEl: banner });
  assertEqual(banner.style.display, 'none');
});

test('sets banner opacity to "0"', () => {
  var { banner } = makeSetup();
  banner.style.opacity = '1';
  ServerAnnouncementDisplay.hideBanner({ bannerEl: banner });
  assertEqual(banner.style.opacity, '0');
});

test('does nothing when bannerEl is null', () => {
  ServerAnnouncementDisplay.hideBanner({ bannerEl: null });
  assertTrue(true); // no throw
});

// ─── handleMessage — chat + banner side effects ───────────────────────────────

console.log('\nhandleMessage — chat + banner side effects:');

test('appends to chat on server_announcement', () => {
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Event starts soon!' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(container._children.length, 1);
});

test('shows banner on server_announcement', () => {
  var { container, banner, doc } = makeSetup();
  banner.style.display = 'none';
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Event!' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(banner.style.display, 'block');
});

test('appends to chat on server_shutdown', () => {
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_shutdown', displayText: 'Shutting down in 5 seconds.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(container._children.length, 1);
});

test('banner textContent matches displayText', () => {
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Happy New Year!' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(banner.textContent, 'Happy New Year!');
});

test('multiple announcements all appear in chat', () => {
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'First message.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Second message.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(container._children.length, 2);
});

// ─── init / onAnnouncement callback ──────────────────────────────────────────

console.log('\ninit / onAnnouncement callback:');

test('init sets onAnnouncement callback', () => {
  ServerAnnouncementDisplay._reset();
  var called = false;
  ServerAnnouncementDisplay.init({ onAnnouncement: function () { called = true; } });
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Test.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertTrue(called);
});

test('onAnnouncement receives correct type', () => {
  ServerAnnouncementDisplay._reset();
  var received = null;
  ServerAnnouncementDisplay.init({ onAnnouncement: function (evt) { received = evt; } });
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_shutdown', displayText: 'Shutdown!' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(received.type, 'server_shutdown');
});

test('onAnnouncement receives correct text', () => {
  ServerAnnouncementDisplay._reset();
  var received = null;
  ServerAnnouncementDisplay.init({ onAnnouncement: function (evt) { received = evt; } });
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'The realm is under attack!' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(received.text, 'The realm is under attack!');
});

test('onAnnouncement receives original msg object', () => {
  ServerAnnouncementDisplay._reset();
  var received = null;
  ServerAnnouncementDisplay.init({ onAnnouncement: function (evt) { received = evt; } });
  var { container, banner, doc } = makeSetup();
  var msg = { type: 'server_announcement', displayText: 'Original msg.' };
  ServerAnnouncementDisplay.handleMessage(
    msg,
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(received.msg, msg);
});

test('onAnnouncement not called for unrecognised type', () => {
  ServerAnnouncementDisplay._reset();
  var called = false;
  ServerAnnouncementDisplay.init({ onAnnouncement: function () { called = true; } });
  ServerAnnouncementDisplay.handleMessage({ type: 'chat_message', displayText: 'hello' }, {});
  assertFalse(called);
});

test('_reset clears onAnnouncement', () => {
  ServerAnnouncementDisplay._reset();
  var called = false;
  ServerAnnouncementDisplay.init({ onAnnouncement: function () { called = true; } });
  ServerAnnouncementDisplay._reset();
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Test.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertFalse(called);
});

test('init with no options sets no callback', () => {
  ServerAnnouncementDisplay._reset();
  ServerAnnouncementDisplay.init();
  var { container, banner, doc } = makeSetup();
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Test.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertTrue(true); // no throw
});

// ─── containerEl injection ────────────────────────────────────────────────────

console.log('\ncontainerEl injection:');

test('uses provided containerEl directly', () => {
  var container = makeMockElement('custom-container');
  var banner    = makeMockElement();
  var doc = makeMockDocument({});
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Injection test.' },
    { document: doc, containerEl: container, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(container._children.length, 1);
});

test('falls back to getElementById for chat container', () => {
  var container = makeMockElement('chat-messages');
  var banner    = makeMockElement();
  var doc = makeMockDocument({ 'chat-messages': container });
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Fallback test.' },
    { document: doc, bannerEl: banner, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(container._children.length, 1);
});

test('falls back to getElementById for banner', () => {
  var container = makeMockElement('chat-messages');
  var banner    = makeMockElement('server-announcement-banner');
  banner.style.display = 'none';
  var doc = makeMockDocument({
    'chat-messages':              container,
    'server-announcement-banner': banner
  });
  ServerAnnouncementDisplay.handleMessage(
    { type: 'server_announcement', displayText: 'Banner fallback.' },
    { document: doc, containerEl: container, setTimeout: function () {}, clearTimeout: function () {} }
  );
  assertEqual(banner.style.display, 'block');
});

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) {
  process.exit(1);
}
