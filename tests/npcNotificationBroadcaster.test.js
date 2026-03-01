'use strict';

const NpcNotificationBroadcaster = require('../public/js/npcNotificationBroadcaster');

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

console.log('\nNpcNotificationBroadcaster Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPES object', () => {
  assertTrue(NpcNotificationBroadcaster.MESSAGE_TYPES && typeof NpcNotificationBroadcaster.MESSAGE_TYPES === 'object');
});

test('MESSAGE_TYPES.NPC_SPAWNED equals npc_spawned', () => {
  assertEqual(NpcNotificationBroadcaster.MESSAGE_TYPES.NPC_SPAWNED, 'npc_spawned');
});

test('MESSAGE_TYPES.NPC_DESPAWNED equals npc_despawned', () => {
  assertEqual(NpcNotificationBroadcaster.MESSAGE_TYPES.NPC_DESPAWNED, 'npc_despawned');
});

test('exports NOTIFICATION_COLORS object', () => {
  assertTrue(typeof NpcNotificationBroadcaster.NOTIFICATION_COLORS === 'object');
});

test('NOTIFICATION_COLORS has npc_spawned color', () => {
  assertTrue(typeof NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_spawned === 'string');
});

test('NOTIFICATION_COLORS has npc_despawned color', () => {
  assertTrue(typeof NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_despawned === 'string');
});

test('NOTIFICATION_COLORS has default color', () => {
  assertTrue(typeof NpcNotificationBroadcaster.NOTIFICATION_COLORS.default === 'string');
});

test('exports CHAT_CONTAINER_ID as chat-messages', () => {
  assertEqual(NpcNotificationBroadcaster.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports init function', () => {
  assertEqual(typeof NpcNotificationBroadcaster.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof NpcNotificationBroadcaster.handleMessage, 'function');
});

test('exports appendNotification function', () => {
  assertEqual(typeof NpcNotificationBroadcaster.appendNotification, 'function');
});

test('exports _colorForType function', () => {
  assertEqual(typeof NpcNotificationBroadcaster._colorForType, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof NpcNotificationBroadcaster._reset, 'function');
});

// ─── _colorForType ────────────────────────────────────────────────────────────

console.log('\n_colorForType:');

test('npc_spawned returns green-400', () => {
  const color = NpcNotificationBroadcaster._colorForType('npc_spawned');
  assertEqual(color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_spawned);
});

test('npc_despawned returns slate-400', () => {
  const color = NpcNotificationBroadcaster._colorForType('npc_despawned');
  assertEqual(color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_despawned);
});

test('unknown type returns default color', () => {
  const color = NpcNotificationBroadcaster._colorForType('something_unknown');
  assertEqual(color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.default);
});

test('undefined type returns default color', () => {
  const color = NpcNotificationBroadcaster._colorForType(undefined);
  assertEqual(color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.default);
});

test('spawn color is different from despawn color', () => {
  const spawnColor = NpcNotificationBroadcaster._colorForType('npc_spawned');
  const despawnColor = NpcNotificationBroadcaster._colorForType('npc_despawned');
  assertTrue(spawnColor !== despawnColor);
});

// ─── handleMessage — rejection ────────────────────────────────────────────────

console.log('\nhandleMessage — rejection:');

test('returns false for null', () => {
  NpcNotificationBroadcaster._reset();
  assertFalse(NpcNotificationBroadcaster.handleMessage(null));
});

test('returns false for undefined', () => {
  assertFalse(NpcNotificationBroadcaster.handleMessage(undefined));
});

test('returns false for msg with no type', () => {
  assertFalse(NpcNotificationBroadcaster.handleMessage({ displayText: 'hello' }));
});

test('returns false for non-NPC message type', () => {
  assertFalse(NpcNotificationBroadcaster.handleMessage({ type: 'chat_message', displayText: 'hello' }));
});

test('returns false for player_arrived type', () => {
  assertFalse(NpcNotificationBroadcaster.handleMessage({ type: 'player_arrived' }));
});

test('returns false for item_picked_up type', () => {
  assertFalse(NpcNotificationBroadcaster.handleMessage({ type: 'item_picked_up' }));
});

// ─── handleMessage — accepted types ──────────────────────────────────────────

console.log('\nhandleMessage — accepted types:');

test('returns true for npc_spawned', () => {
  var { container, doc } = makeContainer();
  var result = NpcNotificationBroadcaster.handleMessage(
    { type: 'npc_spawned', displayText: 'A Goblin Warrior appears!' },
    { document: doc, containerEl: container }
  );
  assertTrue(result);
});

test('returns true for npc_despawned', () => {
  var { container, doc } = makeContainer();
  var result = NpcNotificationBroadcaster.handleMessage(
    { type: 'npc_despawned', displayText: 'The Goblin Warrior fades away.' },
    { document: doc, containerEl: container }
  );
  assertTrue(result);
});

// ─── appendNotification — DOM output ─────────────────────────────────────────

console.log('\nappendNotification — DOM output:');

test('appends div to container for npc_spawned', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('A Goblin appears!', 'npc_spawned', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('appends div to container for npc_despawned', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('The Goblin vanishes.', 'npc_despawned', { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('div textContent starts with "* "', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('A Goblin appears!', 'npc_spawned', { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* A Goblin appears!');
});

test('div has italic fontStyle', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('Test', 'npc_spawned', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.fontStyle, 'italic');
});

test('div gets correct color for npc_spawned', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('Spawn!', 'npc_spawned', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_spawned);
});

test('div gets correct color for npc_despawned', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.appendNotification('Despawn!', 'npc_despawned', { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_despawned);
});

test('auto-scrolls container to bottom', () => {
  var { container, doc } = makeContainer();
  container.scrollTop = 0;
  container.scrollHeight = 400;
  NpcNotificationBroadcaster.appendNotification('Test', 'npc_spawned', { document: doc, containerEl: container });
  assertEqual(container.scrollTop, 400);
});

test('does nothing when container is null', () => {
  var doc = makeMockDocument({});
  NpcNotificationBroadcaster.appendNotification('Test', 'npc_spawned', { document: doc });
  assertTrue(true);
});

test('uses fallback text "* An NPC event occurred." when displayText missing', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* An NPC event occurred.');
});

test('uses displayText from message when provided', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage(
    { type: 'npc_despawned', displayText: 'The Forest Troll disappears into the shadows.' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children[0].textContent, '* The Forest Troll disappears into the shadows.');
});

// ─── handleMessage — multiple messages ───────────────────────────────────────

console.log('\nhandleMessage — multiple messages:');

test('appends multiple messages in order', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'A Goblin appears!' }, { document: doc, containerEl: container });
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_despawned', displayText: 'The Goblin vanishes.' }, { document: doc, containerEl: container });
  assertEqual(container._children.length, 2);
  assertEqual(container._children[0].textContent, '* A Goblin appears!');
  assertEqual(container._children[1].textContent, '* The Goblin vanishes.');
});

test('mixes NPC notifications with no cross-contamination', () => {
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'Guard spawns.' }, { document: doc, containerEl: container });
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_despawned', displayText: 'Guard despawns.' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_spawned);
  assertEqual(container._children[1].style.color, NpcNotificationBroadcaster.NOTIFICATION_COLORS.npc_despawned);
});

// ─── init / onNotification callback ──────────────────────────────────────────

console.log('\ninit / onNotification callback:');

test('init sets onNotification callback', () => {
  NpcNotificationBroadcaster._reset();
  var called = false;
  NpcNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'Spawn!' }, { document: doc, containerEl: container });
  assertTrue(called);
});

test('onNotification receives correct type', () => {
  NpcNotificationBroadcaster._reset();
  var received = null;
  NpcNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_despawned', displayText: 'Despawn!' }, { document: doc, containerEl: container });
  assertEqual(received.type, 'npc_despawned');
});

test('onNotification receives correct text', () => {
  NpcNotificationBroadcaster._reset();
  var received = null;
  NpcNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'The Dark Knight arrives.' }, { document: doc, containerEl: container });
  assertEqual(received.text, 'The Dark Knight arrives.');
});

test('onNotification receives original msg', () => {
  NpcNotificationBroadcaster._reset();
  var received = null;
  NpcNotificationBroadcaster.init({ onNotification: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  var msg = { type: 'npc_spawned', displayText: 'An Orc appears.' };
  NpcNotificationBroadcaster.handleMessage(msg, { document: doc, containerEl: container });
  assertEqual(received.msg, msg);
});

test('onNotification not called for unknown type', () => {
  NpcNotificationBroadcaster._reset();
  var called = false;
  NpcNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  NpcNotificationBroadcaster.handleMessage({ type: 'player_arrived', displayText: 'hello' }, {});
  assertFalse(called);
});

test('_reset clears onNotification', () => {
  NpcNotificationBroadcaster._reset();
  var called = false;
  NpcNotificationBroadcaster.init({ onNotification: function () { called = true; } });
  NpcNotificationBroadcaster._reset();
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'Test.' }, { document: doc, containerEl: container });
  assertFalse(called);
});

test('init with no options sets no callback', () => {
  NpcNotificationBroadcaster._reset();
  NpcNotificationBroadcaster.init();
  var { container, doc } = makeContainer();
  NpcNotificationBroadcaster.handleMessage({ type: 'npc_spawned', displayText: 'Test.' }, { document: doc, containerEl: container });
  assertTrue(true);
});

// ─── containerEl injection ────────────────────────────────────────────────────

console.log('\ncontainerEl injection:');

test('uses provided containerEl directly', () => {
  var container = makeMockElement('custom-container');
  var doc = makeMockDocument({});
  NpcNotificationBroadcaster.handleMessage(
    { type: 'npc_spawned', displayText: 'Spawn!' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children.length, 1);
});

test('falls back to getElementById when no containerEl', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  NpcNotificationBroadcaster.handleMessage(
    { type: 'npc_despawned', displayText: 'Despawn!' },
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
