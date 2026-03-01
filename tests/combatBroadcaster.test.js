'use strict';

const CombatBroadcaster = require('../public/js/combatBroadcaster');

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

console.log('\nCombatBroadcaster Tests\n');

console.log('Module structure:');

test('exports MESSAGE_TYPES object', () => {
  assertTrue(CombatBroadcaster.MESSAGE_TYPES && typeof CombatBroadcaster.MESSAGE_TYPES === 'object');
});

test('MESSAGE_TYPES.COMBAT_STARTED equals combat_started', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.COMBAT_STARTED, 'combat_started');
});

test('MESSAGE_TYPES.COMBAT_ENDED equals combat_ended', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.COMBAT_ENDED, 'combat_ended');
});

test('MESSAGE_TYPES.ATTACK_RESULT equals attack_result', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.ATTACK_RESULT, 'attack_result');
});

test('MESSAGE_TYPES.DEFEND_ACTION equals defend_action', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.DEFEND_ACTION, 'defend_action');
});

test('MESSAGE_TYPES.FLEE_ATTEMPT equals flee_attempt', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.FLEE_ATTEMPT, 'flee_attempt');
});

test('MESSAGE_TYPES.DAMAGE_DEALT equals damage_dealt', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.DAMAGE_DEALT, 'damage_dealt');
});

test('MESSAGE_TYPES.HEALTH_CHANGED equals health_changed', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.HEALTH_CHANGED, 'health_changed');
});

test('MESSAGE_TYPES.TURN_CHANGED equals turn_changed', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.TURN_CHANGED, 'turn_changed');
});

test('MESSAGE_TYPES.SKILL_USED equals skill_used', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.SKILL_USED, 'skill_used');
});

test('MESSAGE_TYPES.ITEM_USED equals item_used', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.ITEM_USED, 'item_used');
});

test('MESSAGE_TYPES.COMBAT_LOG_ENTRY equals combat_log_entry', () => {
  assertEqual(CombatBroadcaster.MESSAGE_TYPES.COMBAT_LOG_ENTRY, 'combat_log_entry');
});

test('exports COMBAT_COLORS object', () => {
  assertTrue(typeof CombatBroadcaster.COMBAT_COLORS === 'object');
});

test('exports CHAT_CONTAINER_ID as chat-messages', () => {
  assertEqual(CombatBroadcaster.CHAT_CONTAINER_ID, 'chat-messages');
});

test('exports init function', () => {
  assertEqual(typeof CombatBroadcaster.init, 'function');
});

test('exports handleMessage function', () => {
  assertEqual(typeof CombatBroadcaster.handleMessage, 'function');
});

test('exports appendEvent function', () => {
  assertEqual(typeof CombatBroadcaster.appendEvent, 'function');
});

test('exports _colorForMessage function', () => {
  assertEqual(typeof CombatBroadcaster._colorForMessage, 'function');
});

test('exports _reset function', () => {
  assertEqual(typeof CombatBroadcaster._reset, 'function');
});

// ─── _colorForMessage ─────────────────────────────────────────────────────────

console.log('\n_colorForMessage:');

test('combat_started returns red-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'combat_started' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.combat_started);
});

test('combat_ended returns orange-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'combat_ended' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.combat_ended);
});

test('attack_result hit returns red-300', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'hit' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_hit);
});

test('attack_result critical returns red-500', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'critical' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_critical);
});

test('attack_result miss returns slate-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'miss' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_miss);
});

test('attack_result dodged returns slate-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'dodged' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_miss);
});

test('attack_result blocked returns slate-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'blocked' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_miss);
});

test('attack_result glancing returns red-300 (hit color)', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'attack_result', hitResult: 'glancing' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.attack_hit);
});

test('defend_action returns sky-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'defend_action' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.defend_action);
});

test('flee_attempt success returns green-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'flee_attempt', success: true });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.flee_success);
});

test('flee_attempt failure returns orange-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'flee_attempt', success: false });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.flee_fail);
});

test('damage_dealt returns red-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'damage_dealt' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.health_damage);
});

test('health_changed with negative healthChange returns red-400 (damage)', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'health_changed', healthChange: -10 });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.health_damage);
});

test('health_changed with positive healthChange returns green-400 (heal)', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'health_changed', healthChange: 5 });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.health_heal);
});

test('health_changed with zero healthChange returns slate-400 (unchanged)', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'health_changed', healthChange: 0 });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.health_unchanged);
});

test('turn_changed returns yellow-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'turn_changed' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.turn_changed);
});

test('skill_used returns purple-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'skill_used' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.skill_used);
});

test('item_used returns amber-400', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'item_used' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.item_used);
});

test('combat_log_entry returns slate-300', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'combat_log_entry' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.combat_log);
});

test('unknown type returns default color', () => {
  const color = CombatBroadcaster._colorForMessage({ type: 'unknown_type' });
  assertEqual(color, CombatBroadcaster.COMBAT_COLORS.default);
});

// ─── handleMessage — rejection ────────────────────────────────────────────────

console.log('\nhandleMessage — rejection:');

test('returns false for null', () => {
  CombatBroadcaster._reset();
  assertFalse(CombatBroadcaster.handleMessage(null));
});

test('returns false for undefined', () => {
  assertFalse(CombatBroadcaster.handleMessage(undefined));
});

test('returns false for msg with no type', () => {
  assertFalse(CombatBroadcaster.handleMessage({ displayText: 'hello' }));
});

test('returns false for non-combat message type', () => {
  assertFalse(CombatBroadcaster.handleMessage({ type: 'chat_message', displayText: 'hello' }));
});

test('returns false for player_arrived type', () => {
  assertFalse(CombatBroadcaster.handleMessage({ type: 'player_arrived' }));
});

// ─── handleMessage — accepted types ──────────────────────────────────────────

console.log('\nhandleMessage — accepted types:');

function makeContainer() {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  return { container, doc };
}

test('returns true for combat_started', () => {
  var { container, doc } = makeContainer();
  var result = CombatBroadcaster.handleMessage(
    { type: 'combat_started', displayText: 'Hero engages Goblin!' },
    { document: doc, containerEl: container }
  );
  assertTrue(result);
});

test('returns true for combat_ended', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'combat_ended', displayText: 'Hero defeats Goblin!' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for attack_result', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'attack_result', hitResult: 'hit', displayText: 'Hero hits Goblin for 5 damage.' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for defend_action', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'defend_action', displayText: 'Hero takes a defensive stance.' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for flee_attempt', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'flee_attempt', success: true, displayText: 'Hero flees to the north!' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for damage_dealt', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'damage_dealt', displayText: 'Goblin deals 3 damage.' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for health_changed', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'health_changed', healthChange: -8, displayText: 'Hero takes 8 damage!' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for turn_changed', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'turn_changed', displayText: 'Turn 2: Hero\'s turn.' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for skill_used', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'skill_used', displayText: 'Hero uses Fireball on Goblin!' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for item_used', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'item_used', displayText: 'Hero uses Health Potion!' },
    { document: doc, containerEl: container }
  ));
});

test('returns true for combat_log_entry', () => {
  var { container, doc } = makeContainer();
  assertTrue(CombatBroadcaster.handleMessage(
    { type: 'combat_log_entry', displayText: 'Combat log: round 1.' },
    { document: doc, containerEl: container }
  ));
});

// ─── appendEvent — DOM output ─────────────────────────────────────────────────

console.log('\nappendEvent — DOM output:');

test('appends div to container', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('Hero hits Goblin!', { type: 'attack_result', hitResult: 'hit' }, { document: doc, containerEl: container });
  assertEqual(container._children.length, 1);
});

test('div textContent starts with "* "', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('Hero hits Goblin!', { type: 'attack_result', hitResult: 'hit' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* Hero hits Goblin!');
});

test('div has italic fontStyle', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('Test', { type: 'attack_result', hitResult: 'hit' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.fontStyle, 'italic');
});

test('div gets correct color for combat_started', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('Combat!', { type: 'combat_started' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, CombatBroadcaster.COMBAT_COLORS.combat_started);
});

test('div gets correct color for critical hit', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('CRIT!', { type: 'attack_result', hitResult: 'critical' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, CombatBroadcaster.COMBAT_COLORS.attack_critical);
});

test('div gets correct color for miss', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.appendEvent('Miss!', { type: 'attack_result', hitResult: 'miss' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].style.color, CombatBroadcaster.COMBAT_COLORS.attack_miss);
});

test('auto-scrolls container to bottom', () => {
  var { container, doc } = makeContainer();
  container.scrollTop = 0;
  container.scrollHeight = 500;
  CombatBroadcaster.appendEvent('Test', { type: 'turn_changed' }, { document: doc, containerEl: container });
  assertEqual(container.scrollTop, 500);
});

test('does nothing when container is null', () => {
  var doc = makeMockDocument({});
  // No container registered, getElementById returns null
  CombatBroadcaster.appendEvent('Test', { type: 'attack_result', hitResult: 'hit' }, { document: doc });
  // Should not throw
  assertTrue(true);
});

test('uses fallback text "* A combat event occurred." when displayText missing', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'combat_started' }, { document: doc, containerEl: container });
  assertEqual(container._children[0].textContent, '* A combat event occurred.');
});

test('uses displayText from message when provided', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage(
    { type: 'combat_started', displayText: 'Hero engages Goblin in combat!' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children[0].textContent, '* Hero engages Goblin in combat!');
});

// ─── handleMessage — multiple messages ───────────────────────────────────────

console.log('\nhandleMessage — multiple messages:');

test('appends multiple messages in order', () => {
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'combat_started', displayText: 'Start!' }, { document: doc, containerEl: container });
  CombatBroadcaster.handleMessage({ type: 'attack_result', hitResult: 'hit', displayText: 'Hit!' }, { document: doc, containerEl: container });
  CombatBroadcaster.handleMessage({ type: 'combat_ended', displayText: 'End!' }, { document: doc, containerEl: container });
  assertEqual(container._children.length, 3);
  assertEqual(container._children[0].textContent, '* Start!');
  assertEqual(container._children[1].textContent, '* Hit!');
  assertEqual(container._children[2].textContent, '* End!');
});

// ─── init / onAction callback ─────────────────────────────────────────────────

console.log('\ninit / onAction callback:');

test('init sets onAction callback', () => {
  CombatBroadcaster._reset();
  var called = false;
  CombatBroadcaster.init({ onAction: function () { called = true; } });
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'combat_started', displayText: 'Start!' }, { document: doc, containerEl: container });
  assertTrue(called);
});

test('onAction receives correct type', () => {
  CombatBroadcaster._reset();
  var received = null;
  CombatBroadcaster.init({ onAction: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'attack_result', hitResult: 'hit', displayText: 'Hit!' }, { document: doc, containerEl: container });
  assertEqual(received.type, 'attack_result');
});

test('onAction receives correct text', () => {
  CombatBroadcaster._reset();
  var received = null;
  CombatBroadcaster.init({ onAction: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'skill_used', displayText: 'Hero uses Fireball!' }, { document: doc, containerEl: container });
  assertEqual(received.text, 'Hero uses Fireball!');
});

test('onAction receives original msg', () => {
  CombatBroadcaster._reset();
  var received = null;
  CombatBroadcaster.init({ onAction: function (evt) { received = evt; } });
  var { container, doc } = makeContainer();
  var msg = { type: 'flee_attempt', success: true, displayText: 'Hero flees!' };
  CombatBroadcaster.handleMessage(msg, { document: doc, containerEl: container });
  assertEqual(received.msg, msg);
});

test('onAction not called for unknown type', () => {
  CombatBroadcaster._reset();
  var called = false;
  CombatBroadcaster.init({ onAction: function () { called = true; } });
  CombatBroadcaster.handleMessage({ type: 'chat_message', displayText: 'hello' }, {});
  assertFalse(called);
});

test('_reset clears onAction', () => {
  CombatBroadcaster._reset();
  var called = false;
  CombatBroadcaster.init({ onAction: function () { called = true; } });
  CombatBroadcaster._reset();
  var { container, doc } = makeContainer();
  CombatBroadcaster.handleMessage({ type: 'combat_started', displayText: 'Start!' }, { document: doc, containerEl: container });
  assertFalse(called);
});

test('init with no options sets no callback', () => {
  CombatBroadcaster._reset();
  CombatBroadcaster.init();
  var { container, doc } = makeContainer();
  // Should not throw
  CombatBroadcaster.handleMessage({ type: 'combat_started', displayText: 'Start!' }, { document: doc, containerEl: container });
  assertTrue(true);
});

// ─── containerEl injection ────────────────────────────────────────────────────

console.log('\ncontainerEl injection:');

test('uses provided containerEl directly', () => {
  var container = makeMockElement('custom-container');
  var doc = makeMockDocument({});
  CombatBroadcaster.handleMessage(
    { type: 'turn_changed', displayText: 'Turn 1!' },
    { document: doc, containerEl: container }
  );
  assertEqual(container._children.length, 1);
});

test('falls back to getElementById when no containerEl', () => {
  var container = makeMockElement('chat-messages');
  var doc = makeMockDocument({ 'chat-messages': container });
  CombatBroadcaster.handleMessage(
    { type: 'item_used', displayText: 'Potion used!' },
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
