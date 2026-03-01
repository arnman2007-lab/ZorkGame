'use strict';

const ChatBroadcaster = require('../public/js/chatBroadcaster');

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

// ─── Mock DOM helpers ──────────────────────────────────────────────────────────

function makeMockElement(id) {
  return {
    id: id || '',
    style: {},
    textContent: '',
    scrollTop: 0,
    scrollHeight: 100,
    _children: [],
    appendChild: function (child) { this._children.push(child); },
    lastChild: null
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

// ─── Module structure ─────────────────────────────────────────────────────────

console.log('\nChatBroadcaster Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPE string', () => {
  assertEqual(typeof ChatBroadcaster.MESSAGE_TYPE, 'string');
  assertEqual(ChatBroadcaster.MESSAGE_TYPE, 'chat_message');
});

test('exports CHAT_TYPES object', () => {
  assertTrue(ChatBroadcaster.CHAT_TYPES && typeof ChatBroadcaster.CHAT_TYPES === 'object');
});

test('CHAT_TYPES.SAY equals say', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.SAY, 'say');
});

test('CHAT_TYPES.SHOUT equals shout', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.SHOUT, 'shout');
});

test('CHAT_TYPES.WHISPER equals whisper', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.WHISPER, 'whisper');
});

test('CHAT_TYPES.EMOTE equals emote', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.EMOTE, 'emote');
});

test('CHAT_TYPES.GLOBAL equals global', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.GLOBAL, 'global');
});

test('CHAT_TYPES.PARTY equals party', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.PARTY, 'party');
});

test('CHAT_TYPES.GUILD equals guild', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.GUILD, 'guild');
});

test('CHAT_TYPES.SYSTEM equals system', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.SYSTEM, 'system');
});

test('CHAT_TYPES.OOC equals ooc', () => {
  assertEqual(ChatBroadcaster.CHAT_TYPES.OOC, 'ooc');
});

test('exports CHAT_COLORS object', () => {
  assertTrue(typeof ChatBroadcaster.CHAT_COLORS === 'object');
});

test('exports CHAT_CONTAINER_ID string', () => {
  assertEqual(typeof ChatBroadcaster.CHAT_CONTAINER_ID, 'string');
  assertEqual(ChatBroadcaster.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports init function', () => {
  assertEqual(typeof ChatBroadcaster.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof ChatBroadcaster.handleMessage, 'function');
});

test('exports appendMessage function', () => {
  assertEqual(typeof ChatBroadcaster.appendMessage, 'function');
});

test('exports _colorForChatType function', () => {
  assertEqual(typeof ChatBroadcaster._colorForChatType, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof ChatBroadcaster._reset, 'function');
});

// ─── _colorForChatType ────────────────────────────────────────────────────────

console.log('\n_colorForChatType:');

test('say returns slate-100 white color', () => {
  var color = ChatBroadcaster._colorForChatType('say');
  assertTrue(color.includes('241'), 'say color should contain 241 (slate-100)');
});

test('shout returns orange color', () => {
  var color = ChatBroadcaster._colorForChatType('shout');
  assertTrue(color.includes('251'), 'shout color should contain 251 (orange-400)');
});

test('whisper returns purple color', () => {
  var color = ChatBroadcaster._colorForChatType('whisper');
  assertTrue(color.includes('192'), 'whisper color should contain 192 (purple-400)');
});

test('emote returns amber color', () => {
  var color = ChatBroadcaster._colorForChatType('emote');
  assertTrue(color.includes('252'), 'emote color should contain 252 (amber-300)');
});

test('global returns green color', () => {
  var color = ChatBroadcaster._colorForChatType('global');
  assertTrue(color.includes('74'), 'global color should contain 74 (green-400)');
});

test('party returns cyan color', () => {
  var color = ChatBroadcaster._colorForChatType('party');
  assertTrue(color.includes('211'), 'party color should contain 211 (cyan-400)');
});

test('guild returns lime color', () => {
  var color = ChatBroadcaster._colorForChatType('guild');
  assertTrue(color.includes('163'), 'guild color should contain 163 (lime-400)');
});

test('system returns red color', () => {
  var color = ChatBroadcaster._colorForChatType('system');
  assertTrue(color.includes('248'), 'system color should contain 248 (red-400)');
});

test('ooc returns slate-400 color', () => {
  var color = ChatBroadcaster._colorForChatType('ooc');
  assertTrue(color.includes('148'), 'ooc color should contain 148 (slate-400)');
});

test('unknown type returns default slate color', () => {
  var color = ChatBroadcaster._colorForChatType('unknown_type');
  assertTrue(color.includes('148'), 'default color should contain 148 (slate-400)');
});

test('null type returns default color', () => {
  var color = ChatBroadcaster._colorForChatType(null);
  assertTrue(typeof color === 'string' && color.length > 0);
});

// ─── appendMessage ─────────────────────────────────────────────────────────────

console.log('\nappendMessage:');

test('appends a div element to the container', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('Alice says, "Hello!"', 'say', { document: doc });
  assertEqual(container._children.length, 1, 'should append one child');
});

test('created element is a div', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('Test', 'say', { document: doc });
  assertEqual(doc._created[0]._tag, 'div');
});

test('element textContent matches the message text', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('Bob shouts, "Watch out!"', 'shout', { document: doc });
  assertEqual(container._children[0].textContent, 'Bob shouts, "Watch out!"');
});

test('say message uses slate-100 color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('Hello.', 'say', { document: doc });
  assertTrue(container._children[0].style.color.includes('241'));
});

test('shout message uses orange color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('HEY!', 'shout', { document: doc });
  assertTrue(container._children[0].style.color.includes('251'));
});

test('whisper message uses purple color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('pssst', 'whisper', { document: doc });
  assertTrue(container._children[0].style.color.includes('192'));
});

test('system message uses red color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('[System] Server restart soon.', 'system', { document: doc });
  assertTrue(container._children[0].style.color.includes('248'));
});

test('global message uses green color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('[Global] Warrior: Anyone for the dungeon?', 'global', { document: doc });
  assertTrue(container._children[0].style.color.includes('74'));
});

test('scrollTop is updated to scrollHeight', () => {
  var container = makeMockElement('chat-messages');
  container.scrollHeight = 888;
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('test', 'say', { document: doc });
  assertEqual(container.scrollTop, 888);
});

test('does nothing if no container found', () => {
  var doc = makeMockDocument({}); // no chat-messages registered
  ChatBroadcaster.appendMessage('test', 'say', { document: doc });
  assertEqual(doc._created.length, 0, 'should not create elements if container missing');
});

test('accepts containerEl override directly', () => {
  var container = makeMockElement('custom');
  var doc = makeMockDocument({});
  ChatBroadcaster.appendMessage('Direct', 'say', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('empty text sets empty textContent', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('', 'say', { document: doc });
  assertEqual(container._children[0].textContent, '');
});

test('multiple messages each append one element', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.appendMessage('A', 'say', { document: doc });
  ChatBroadcaster.appendMessage('B', 'shout', { document: doc });
  ChatBroadcaster.appendMessage('C', 'global', { document: doc });
  assertEqual(container._children.length, 3);
});

// ─── handleMessage ────────────────────────────────────────────────────────────

console.log('\nhandleMessage:');

test('returns false for null message', () => {
  assertFalse(ChatBroadcaster.handleMessage(null));
});

test('returns false for message without type', () => {
  assertFalse(ChatBroadcaster.handleMessage({ displayText: 'hi' }));
});

test('returns false for unrecognised message type', () => {
  assertFalse(ChatBroadcaster.handleMessage({ type: 'player_arrived' }));
});

test('returns false for wrong type string', () => {
  assertFalse(ChatBroadcaster.handleMessage({ type: 'chat' }));
});

test('returns true for chat_message type', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  var result = ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', displayText: 'Alice says, "Hi!"' },
    { document: doc }
  );
  assertTrue(result);
});

test('uses displayText from message', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', displayText: 'Alice says, "Hello!"' },
    { document: doc }
  );
  assertEqual(container._children[0].textContent, 'Alice says, "Hello!"');
});

test('falls back to characterName + message if no displayText', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', characterName: 'Bob', message: 'Hey there' },
    { document: doc }
  );
  assertTrue(container._children[0].textContent.includes('Bob'));
  assertTrue(container._children[0].textContent.includes('Hey there'));
});

test('falls back to message only if no characterName and no displayText', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'system', message: 'Server restarting.' },
    { document: doc }
  );
  assertEqual(container._children[0].textContent, 'Server restarting.');
});

test('defaults messageType to say if missing', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', displayText: 'Unnamed says something.' },
    { document: doc }
  );
  // say color contains 241
  assertTrue(container._children[0].style.color.includes('241'));
});

test('shout messageType uses orange color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'shout', displayText: 'Someone shouts!' },
    { document: doc }
  );
  assertTrue(container._children[0].style.color.includes('251'));
});

test('party messageType uses cyan color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'party', displayText: '[Party] Elf: Ready?' },
    { document: doc }
  );
  assertTrue(container._children[0].style.color.includes('211'));
});

test('appends exactly one element per message', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', displayText: 'Test' },
    { document: doc }
  );
  assertEqual(container._children.length, 1);
});

test('multiple chat messages each append one element', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage({ type: 'chat_message', messageType: 'say', displayText: 'A' }, { document: doc });
  ChatBroadcaster.handleMessage({ type: 'chat_message', messageType: 'shout', displayText: 'B' }, { document: doc });
  assertEqual(container._children.length, 2);
});

// ─── init / onMessage callback ────────────────────────────────────────────────

console.log('\ninit / onMessage:');

test('init returns without error', () => {
  ChatBroadcaster._reset();
  ChatBroadcaster.init({});
  assertTrue(true);
});

test('onMessage callback is called with correct chat type', () => {
  ChatBroadcaster._reset();
  var received = null;
  ChatBroadcaster.init({ onMessage: function (n) { received = n; } });

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', displayText: 'Alice says, "Hi!"' },
    { document: doc }
  );

  assertTrue(received !== null, 'callback should have been called');
  assertEqual(received.type, 'say');
});

test('onMessage callback receives text', () => {
  ChatBroadcaster._reset();
  var received = null;
  ChatBroadcaster.init({ onMessage: function (n) { received = n; } });

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'shout', displayText: 'Bob shouts!' },
    { document: doc }
  );

  assertTrue(received.text.includes('Bob shouts!'));
});

test('onMessage callback receives the original msg', () => {
  ChatBroadcaster._reset();
  var received = null;
  ChatBroadcaster.init({ onMessage: function (n) { received = n; } });

  var msg = { type: 'chat_message', messageType: 'global', displayText: '[Global] Test' };
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(msg, { document: doc });

  assertEqual(received.msg, msg);
});

test('onMessage not called for unrecognised message type', () => {
  ChatBroadcaster._reset();
  var called = false;
  ChatBroadcaster.init({ onMessage: function () { called = true; } });

  ChatBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'X' });
  assertFalse(called, 'callback should not be called for non-chat messages');
});

test('_reset clears onMessage callback', () => {
  var called = false;
  ChatBroadcaster.init({ onMessage: function () { called = true; } });
  ChatBroadcaster._reset();

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ChatBroadcaster.handleMessage(
    { type: 'chat_message', messageType: 'say', displayText: 'test' },
    { document: doc }
  );
  assertFalse(called, 'callback should not fire after _reset');
});

test('init without options does not throw', () => {
  ChatBroadcaster._reset();
  ChatBroadcaster.init();
  assertTrue(true);
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
