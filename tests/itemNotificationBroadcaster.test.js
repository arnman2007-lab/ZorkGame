'use strict';

const ItemNotificationBroadcaster = require('../public/js/itemNotificationBroadcaster');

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

function makeContainer() {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  return { container, doc };
}

// ─── Module structure ─────────────────────────────────────────────────────────

console.log('\nItemNotificationBroadcaster Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPES object', () => {
  assertTrue(ItemNotificationBroadcaster.MESSAGE_TYPES && typeof ItemNotificationBroadcaster.MESSAGE_TYPES === 'object');
});

test('MESSAGE_TYPES.ITEM_PICKED_UP equals item_picked_up', () => {
  assertEqual(ItemNotificationBroadcaster.MESSAGE_TYPES.ITEM_PICKED_UP, 'item_picked_up');
});

test('MESSAGE_TYPES.ITEM_DROPPED equals item_dropped', () => {
  assertEqual(ItemNotificationBroadcaster.MESSAGE_TYPES.ITEM_DROPPED, 'item_dropped');
});

test('exports NOTIFICATION_COLORS object', () => {
  assertTrue(typeof ItemNotificationBroadcaster.NOTIFICATION_COLORS === 'object');
});

test('NOTIFICATION_COLORS has item_picked_up color', () => {
  assertTrue(typeof ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_picked_up === 'string');
});

test('NOTIFICATION_COLORS has item_dropped color', () => {
  assertTrue(typeof ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_dropped === 'string');
});

test('NOTIFICATION_COLORS has default color', () => {
  assertTrue(typeof ItemNotificationBroadcaster.NOTIFICATION_COLORS.default === 'string');
});

test('exports CHAT_CONTAINER_ID as chat-messages', () => {
  assertEqual(ItemNotificationBroadcaster.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports init function', () => {
  assertEqual(typeof ItemNotificationBroadcaster.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof ItemNotificationBroadcaster.handleMessage, 'function');
});

test('exports appendNotification function', () => {
  assertEqual(typeof ItemNotificationBroadcaster.appendNotification, 'function');
});

test('exports _colorForType function', () => {
  assertEqual(typeof ItemNotificationBroadcaster._colorForType, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof ItemNotificationBroadcaster._reset, 'function');
});

// ─── _colorForType ────────────────────────────────────────────────────────────

console.log('\n_colorForType:');

test('item_picked_up returns green-400', () => {
  const color = ItemNotificationBroadcaster._colorForType('item_picked_up');
  assertEqual(color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_picked_up);
});

test('item_dropped returns amber-400', () => {
  const color = ItemNotificationBroadcaster._colorForType('item_dropped');
  assertEqual(color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_dropped);
});

test('unknown type returns default color', () => {
  const color = ItemNotificationBroadcaster._colorForType('something_unknown');
  assertEqual(color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.default);
});

test('undefined type returns default color', () => {
  const color = ItemNotificationBroadcaster._colorForType(undefined);
  assertEqual(color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.default);
});

test('pickup color is different from drop color', () => {
  const pickupColor = ItemNotificationBroadcaster._colorForType('item_picked_up');
  const dropColor = ItemNotificationBroadcaster._colorForType('item_dropped');
  assertTrue(pickupColor !== dropColor);
});

// ─── handleMessage — rejection ────────────────────────────────────────────────

console.log('\nhandleMessage — rejection:');

test('returns false for null', () => {
  ItemNotificationBroadcaster._reset();
  assertFalse(ItemNotificationBroadcaster.handleMessage(null));
});

test('returns false for undefined', () => {
  assertFalse(ItemNotificationBroadcaster.handleMessage(undefined));
});

test('returns false for msg with no type', () => {
  assertFalse(ItemNotificationBroadcaster.handleMessage({ displayText: 'hello' }));
});

test('returns false for non-item message type', () => {
  assertFalse(ItemNotificationBroadcaster.handleMessage({ type: 'chat_message', displayText: 'hello' }));
});

test('returns false for player_arrived type', () => {
  assertFalse(ItemNotificationBroadcaster.handleMessage({ type: 'player_arrived' }));
});

test('returns false for combat_started type', () => {
  assertFalse(ItemNotificationBroadcaster.handleMessage({ type: 'combat_started' }));
});

// ─── handleMessage — accepted types ──────────────────────────────────────────

console.log('\nhandleMessage — accepted types:');

test('returns true for item_picked_up', () => {
  var { container, doc } = makeContainer();
  var result = ItemNotificationBroadcaster.handleMessage(
    { type: 'item_picked_up', displayText: 'Hero picks up Rusty Sword.' },
    { document: doc, containerEl: container }
  );
  assertTrue(result);
});

test('returns true for item_dropped', () => {
  var { container, doc } = makeContainer();
  var result = ItemNotificationBroadcaster.handleMessage(
    { type: 'item_dropped', displayText: 'Hero drops Health Potion.' },
    { document: doc, containerEl: container }
  );
  assertTrue(result);
});

// ─── appendNotification — DOM output ─────────────────────────────────────────

console.log('\nappendNotification — DOM output:');

test('appends div to container for pickup', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Hero picks up Sword.', 'item_picked_up', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('appends div to container for drop', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Hero drops Potion.', 'item_dropped', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('div textContent starts with "* "', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Hero picks up Sword.', 'item_picked_up', { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* Hero picks up Sword.');
});

test('div has italic fontStyle', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Test', 'item_picked_up', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.fontStyle, 'italic');
});

test('div gets correct color for item_picked_up', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Pickup!', 'item_picked_up', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_picked_up);
});

test('div gets correct color for item_dropped', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.appendNotification('Drop!', 'item_dropped', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_dropped);
});

test('auto-scrolls container to bottom', () => {
  var { container, doc } = makeContainer();
  container.scrollTop = 0;
  container.scrollHeight = 400;
  ItemNotificationBroadcaster.appendNotification('Test', 'item_picked_up', { document: doc, containerEl: container });
  assertEqual(container.scrollTop, 400);
});

test('does nothing when container is null', () => {
  var doc = makeMockDocument({});
  // No container registered, getElementById returns null
  ItemNotificationBroadcaster.appendNotification('Test', 'item_picked_up', { document: doc });
  // Should not throw
  assertTrue(true);
});

test('uses fallback text "* An item event occurred." when displayText missing', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* An item event occurred.');
});

test('uses displayText from message when provided', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage(
    { type: 'item_dropped', displayText: 'Hero drops a Health Potion on the ground.' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children[0].textContent, '* Hero drops a Health Potion on the ground.');
});

// ─── handleMessage — multiple messages ───────────────────────────────────────

console.log('\nhandleMessage — multiple messages:');

test('appends multiple messages in order', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'Hero picks up Sword.' }, { document: doc, containerEl: container });
  ItemNotificationBroadcaster.handleMessage({ type: 'item_dropped', displayText: 'Hero drops Potion.' }, { document: doc, containerEl: container });
  assertEqual(container._children.length, 2);
  assertEqual(container._children[0].textContent, '* Hero picks up Sword.');
  assertEqual(container._children[1].textContent, '* Hero drops Potion.');
});

test('mixes item notifications with no cross-contamination', () => {
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'A picks up Axe.' }, { document: doc, containerEl: container });
  ItemNotificationBroadcaster.handleMessage({ type: 'item_dropped', displayText: 'B drops Shield.' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_picked_up);
  assertEqual(container._children[1].style.color, ItemNotificationBroadcaster.NOTIFICATION_COLORS.item_dropped);
});

// ─── init / onNotification callback ──────────────────────────────────────────

console.log('\ninit / onNotification callback:');

test('init sets onNotification callback', () => {
  ItemNotificationBroadcaster._reset();
  var called = false;
  ItemNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'Pickup!' }, { document: doc, containerEl: container });
  assertTrue(called);
});

test('onNotification receives correct type', () => {
  ItemNotificationBroadcaster._reset();
  var received = null;
  ItemNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_dropped', displayText: 'Drop!' }, { document: doc, containerEl: container });
  assertEqual(received.type, 'item_dropped');
});

test('onNotification receives correct text', () => {
  ItemNotificationBroadcaster._reset();
  var received = null;
  ItemNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'Hero grabs the Gem.' }, { document: doc, containerEl: container });
  assertEqual(received.text, 'Hero grabs the Gem.');
});

test('onNotification receives original msg', () => {
  ItemNotificationBroadcaster._reset();
  var received = null;
  ItemNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  var msg = { type: 'item_dropped', displayText: 'Hero drops Sword.' };
  ItemNotificationBroadcaster.handleMessage(msg, { document: doc, containerEl: container });
  assertEqual(received.msg, msg);
});

test('onNotification not called for unknown type', () => {
  ItemNotificationBroadcaster._reset();
  var called = false;
  ItemNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  ItemNotificationBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'hello' }, {});
  assertFalse(called);
});

test('_reset clears onNotification', () => {
  ItemNotificationBroadcaster._reset();
  var called = false;
  ItemNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  ItemNotificationBroadcaster._reset();
  var { container, doc } = makeContainer();
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'Test.' }, { document: doc, containerEl: container });
  assertFalse(called);
});

test('init with no options sets no callback', () => {
  ItemNotificationBroadcaster._reset();
  ItemNotificationBroadcaster.init();
  var { container, doc } = makeContainer();
  // Should not throw
  ItemNotificationBroadcaster.handleMessage({ type: 'item_picked_up', displayText: 'Test.' }, { document: doc, containerEl: container });
  assertTrue(true);
});

// ─── containerEl injection ────────────────────────────────────────────────────

console.log('\ncontainerEl injection:');

test('uses provided containerEl directly', () => {
  var container = makeMockElement('custom-container');
  var doc = makeMockDocument({});
  ItemNotificationBroadcaster.handleMessage(
    { type: 'item_picked_up', displayText: 'Pickup!' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children.length, 1);
});

test('falls back to getElementById when no containerEl', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  ItemNotificationBroadcaster.handleMessage(
    { type: 'item_dropped', displayText: 'Drop!' },
    { document: doc }
  );
  assertEqual(container._children.length, 1);
});

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) {
  process.exit(1);
}
