'use strict';

const MovementBroadcaster = require('../public/js/movementBroadcaster');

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

console.log('\nMovementBroadcaster Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPES', () => {
  assertTrue(MovementBroadcaster.MESSAGE_TYPES && typeof MovementBroadcaster.MESSAGE_TYPES === 'object');
});

test('MESSAGE_TYPES.PLAYER_ARRIVED equals player_arrived', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_ARRIVED, 'player_arrived');
});

test('MESSAGE_TYPES.PLAYER_DEPARTED equals player_departed', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_DEPARTED, 'player_departed');
});

test('MESSAGE_TYPES.PLAYER_TELEPORTED_IN equals player_teleported_in', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_TELEPORTED_IN, 'player_teleported_in');
});

test('MESSAGE_TYPES.PLAYER_TELEPORTED_OUT equals player_teleported_out', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_TELEPORTED_OUT, 'player_teleported_out');
});

test('MESSAGE_TYPES.PLAYER_USED_PORTAL equals player_used_portal', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_USED_PORTAL, 'player_used_portal');
});

test('MESSAGE_TYPES.PLAYER_USED_CONNECTION equals player_used_connection', () => {
  assertEqual(MovementBroadcaster.MESSAGE_TYPES.PLAYER_USED_CONNECTION, 'player_used_connection');
});

test('exports NOTIFICATION_COLORS object', () => {
  assertTrue(typeof MovementBroadcaster.NOTIFICATION_COLORS === 'object');
});

test('exports CHAT_CONTAINER_ID string', () => {
  assertEqual(typeof MovementBroadcaster.CHAT_CONTAINER_ID, 'string');
  assertEqual(MovementBroadcaster.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports init function', () => {
  assertEqual(typeof MovementBroadcaster.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof MovementBroadcaster.handleMessage, 'function');
});

test('exports appendNotification function', () => {
  assertEqual(typeof MovementBroadcaster.appendNotification, 'function');
});

test('exports _colorForType function', () => {
  assertEqual(typeof MovementBroadcaster._colorForType, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof MovementBroadcaster._reset, 'function');
});

// ─── _colorForType ────────────────────────────────────────────────────────────

console.log('\n_colorForType:');

test('player_arrived returns cyan color', () => {
  var color = MovementBroadcaster._colorForType('player_arrived');
  assertTrue(color.includes('238'), 'cyan color should contain 238');
});

test('player_departed returns slate color', () => {
  var color = MovementBroadcaster._colorForType('player_departed');
  assertTrue(color.includes('148'), 'slate color should contain 148');
});

test('player_teleported_in returns purple color', () => {
  var color = MovementBroadcaster._colorForType('player_teleported_in');
  assertTrue(color.includes('168'), 'purple color should contain 168');
});

test('player_teleported_out returns purple color', () => {
  var color = MovementBroadcaster._colorForType('player_teleported_out');
  assertTrue(color.includes('168'));
});

test('player_used_portal returns amber color', () => {
  var color = MovementBroadcaster._colorForType('player_used_portal');
  assertTrue(color.includes('251'), 'amber color should contain 251');
});

test('player_used_connection returns amber color', () => {
  var color = MovementBroadcaster._colorForType('player_used_connection');
  assertTrue(color.includes('251'));
});

test('unknown type returns default slate color', () => {
  var color = MovementBroadcaster._colorForType('unknown_type');
  assertTrue(color.includes('148'));
});

test('null type returns default color', () => {
  var color = MovementBroadcaster._colorForType(null);
  assertTrue(typeof color === 'string' && color.length > 0);
});

// ─── appendNotification ───────────────────────────────────────────────────────

console.log('\nappendNotification:');

test('appends a div element to the container', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('Alice arrived.', 'player_arrived', { document: doc });
  assertEqual(container._children.length, 1, 'should append one child');
});

test('created element is a div', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('Test', 'player_arrived', { document: doc });
  assertEqual(doc._created[0]._tag, 'div');
});

test('element textContent starts with asterisk prefix', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('Bob left.', 'player_departed', { document: doc });
  var el = container._children[0];
  assertTrue(el.textContent.startsWith('* '));
});

test('element textContent includes the notification text', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('Charlie arrived from the north.', 'player_arrived', { document: doc });
  assertTrue(container._children[0].textContent.includes('Charlie arrived from the north.'));
});

test('element has italic fontStyle', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('test', 'player_arrived', { document: doc });
  assertEqual(container._children[0].style.fontStyle, 'italic');
});

test('arrived notification uses cyan color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('arrived', 'player_arrived', { document: doc });
  assertTrue(container._children[0].style.color.includes('238'));
});

test('departed notification uses slate color', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('departed', 'player_departed', { document: doc });
  assertTrue(container._children[0].style.color.includes('148'));
});

test('scrollTop is updated to scrollHeight', () => {
  var container = makeMockElement('chat-messages');
  container.scrollHeight = 999;
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('test', 'player_arrived', { document: doc });
  assertEqual(container.scrollTop, 999);
});

test('does nothing if no container found', () => {
  var doc = makeMockDocument({}); // no chat-messages registered
  // Should not throw
  MovementBroadcaster.appendNotification('test', 'player_arrived', { document: doc });
  assertEqual(doc._created.length, 0, 'should not create elements if container missing');
});

test('accepts containerEl override directly', () => {
  var container = makeMockElement('custom');
  var doc = makeMockDocument({});
  MovementBroadcaster.appendNotification('Direct', 'player_arrived', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('empty text shows prefix only', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.appendNotification('', 'player_arrived', { document: doc });
  assertEqual(container._children[0].textContent, '* ');
});

// ─── handleMessage ────────────────────────────────────────────────────────────

console.log('\nhandleMessage:');

test('returns false for null message', () => {
  assertFalse(MovementBroadcaster.handleMessage(null));
});

test('returns false for message without type', () => {
  assertFalse(MovementBroadcaster.handleMessage({ displayText: 'hi' }));
});

test('returns false for unrecognised message type', () => {
  assertFalse(MovementBroadcaster.handleMessage({ type: 'chat_message' }));
});

test('returns true for player_arrived', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  var result = MovementBroadcaster.handleMessage(
    { type: 'player_arrived', displayText: 'Alice arrived.' },
    { document: doc }
  );
  assertTrue(result);
});

test('returns true for player_departed', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  assertTrue(MovementBroadcaster.handleMessage({ type: 'player_departed', displayText: 'Bob left.' }, { document: doc }));
});

test('returns true for player_teleported_in', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  assertTrue(MovementBroadcaster.handleMessage({ type: 'player_teleported_in', displayText: 'Poof.' }, { document: doc }));
});

test('returns true for player_teleported_out', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  assertTrue(MovementBroadcaster.handleMessage({ type: 'player_teleported_out', displayText: 'Gone.' }, { document: doc }));
});

test('returns true for player_used_portal', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  assertTrue(MovementBroadcaster.handleMessage({ type: 'player_used_portal', displayText: 'Portal.' }, { document: doc }));
});

test('returns true for player_used_connection', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  assertTrue(MovementBroadcaster.handleMessage({ type: 'player_used_connection', displayText: 'Passage.' }, { document: doc }));
});

test('uses displayText from message', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'Dana arrived from the east.' }, { document: doc });
  assertTrue(container._children[0].textContent.includes('Dana arrived from the east.'));
});

test('falls back to characterName if no displayText', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', characterName: 'Eve' }, { document: doc });
  assertTrue(container._children[0].textContent.includes('Eve'));
});

test('falls back to generic text if no displayText and no characterName', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived' }, { document: doc });
  assertTrue(container._children[0].textContent.includes('moved'));
});

test('appends exactly one element per message', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'Test' }, { document: doc });
  assertEqual(container._children.length, 1);
});

test('multiple messages each append one element', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'A' }, { document: doc });
  MovementBroadcaster.handleMessage({ type: 'player_departed', displayText: 'B' }, { document: doc });
  assertEqual(container._children.length, 2);
});

// ─── init / onNotification callback ──────────────────────────────────────────

console.log('\ninit / onNotification:');

test('init returns without error', () => {
  MovementBroadcaster._reset();
  MovementBroadcaster.init({});
  assertTrue(true); // just ensure no throw
});

test('onNotification callback is called with correct type', () => {
  MovementBroadcaster._reset();
  var received = null;
  MovementBroadcaster.init({ onNotification: function (n) { received = n; } });

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'Alice.' }, { document: doc });

  assertTrue(received !== null, 'callback should have been called');
  assertEqual(received.type, 'player_arrived');
});

test('onNotification callback receives text', () => {
  MovementBroadcaster._reset();
  var received = null;
  MovementBroadcaster.init({ onNotification: function (n) { received = n; } });

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_departed', displayText: 'Bob left.' }, { document: doc });

  assertTrue(received.text.includes('Bob left.'));
});

test('onNotification not called for unrecognised message', () => {
  MovementBroadcaster._reset();
  var called = false;
  MovementBroadcaster.init({ onNotification: function () { called = true; } });

  MovementBroadcaster.handleMessage({ type: 'some_other_type', displayText: 'X' });
  assertFalse(called, 'callback should not be called for unrecognised types');
});

test('_reset clears onNotification callback', () => {
  var called = false;
  MovementBroadcaster.init({ onNotification: function () { called = true; } });
  MovementBroadcaster._reset();

  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  MovementBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'test' }, { document: doc });
  assertFalse(called, 'callback should not fire after _reset');
});

test('init without options does not throw', () => {
  MovementBroadcaster._reset();
  MovementBroadcaster.init();
  assertTrue(true);
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
