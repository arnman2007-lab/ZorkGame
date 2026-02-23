/**
 * Tests for NPC Greeting Randomizer Service
 * Tests: GREETING_CONTEXT, registerGreetings, addGreeting, getGreetingTemplates,
 *        removeNpcGreetings, recordVisit, getVisitCount, resetVisitCount,
 *        getGreeting, previewGreeting, formatGreeting, substituteVariables,
 *        weightedRandom, determineContext
 */

const svc = require('../server/services/npcGreetingService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function assertIncludes(arr, val, message) {
  if (!arr.includes(val)) throw new Error(message || `Expected array to include ${JSON.stringify(val)}`);
}

// Helper: reset state between test groups
function reset() { svc.reset(); }

console.log('\n=== NPC Greeting Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports GREETING_CONTEXT', () => {
  const c = svc.GREETING_CONTEXT;
  assertEqual(c.FIRST_VISIT, 'first_visit');
  assertEqual(c.RETURNING, 'returning');
  assertEqual(c.AFTER_QUEST, 'after_quest');
  assertEqual(c.HOSTILE, 'hostile');
  assertEqual(c.FRIENDLY, 'friendly');
  assertEqual(c.DEFAULT, 'default');
});

test('exports required functions', () => {
  const fns = [
    'registerGreetings', 'addGreeting', 'getGreetingTemplates', 'removeNpcGreetings',
    'recordVisit', 'getVisitCount', 'resetVisitCount',
    'getGreeting', 'previewGreeting', 'formatGreeting',
    'substituteVariables', 'weightedRandom', 'determineContext',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// substituteVariables
// ==========================================
console.log('\n--- substituteVariables Tests ---');

test('substitutes single variable', () => {
  const result = svc.substituteVariables('Hello, {playerName}!', { playerName: 'Aldric' });
  assertEqual(result, 'Hello, Aldric!');
});

test('substitutes multiple variables', () => {
  const result = svc.substituteVariables('I am {npcName}, welcome to {town}!', { npcName: 'Bob', town: 'Ironforge' });
  assertEqual(result, 'I am Bob, welcome to Ironforge!');
});

test('leaves unknown variables unchanged', () => {
  const result = svc.substituteVariables('Hello {unknown}!', {});
  assertEqual(result, 'Hello {unknown}!');
});

test('handles text with no variables', () => {
  const result = svc.substituteVariables('Hello adventurer!', { name: 'test' });
  assertEqual(result, 'Hello adventurer!');
});

test('handles empty string', () => {
  const result = svc.substituteVariables('', { name: 'test' });
  assertEqual(result, '');
});

test('handles null gracefully', () => {
  const result = svc.substituteVariables(null, {});
  assertEqual(result, '');
});

test('converts non-string values to string', () => {
  const result = svc.substituteVariables('Level {level}', { level: 42 });
  assertEqual(result, 'Level 42');
});

// ==========================================
// weightedRandom
// ==========================================
console.log('\n--- weightedRandom Tests ---');

test('returns null for empty array', () => {
  const result = svc.weightedRandom([]);
  assertEqual(result, null);
});

test('returns null for null input', () => {
  const result = svc.weightedRandom(null);
  assertEqual(result, null);
});

test('returns single item when only one exists', () => {
  const templates = [{ text: 'Hello', weight: 1 }];
  const result = svc.weightedRandom(templates);
  assertEqual(result.text, 'Hello');
});

test('always returns one of the provided items', () => {
  const templates = [
    { text: 'A', weight: 1 },
    { text: 'B', weight: 2 },
    { text: 'C', weight: 3 }
  ];
  const texts = new Set(['A', 'B', 'C']);
  for (let i = 0; i < 50; i++) {
    const result = svc.weightedRandom(templates);
    assert(texts.has(result.text), `Unexpected result: ${result.text}`);
  }
});

test('heavily weighted item gets selected more often', () => {
  const templates = [
    { text: 'rare', weight: 1 },
    { text: 'common', weight: 100 }
  ];
  let commonCount = 0;
  for (let i = 0; i < 100; i++) {
    if (svc.weightedRandom(templates).text === 'common') commonCount++;
  }
  assert(commonCount > 70, `Expected common to be selected often, got ${commonCount}/100`);
});

test('uses weight 1 as default when not specified', () => {
  const templates = [{ text: 'A' }, { text: 'B' }];
  const result = svc.weightedRandom(templates);
  assert(result.text === 'A' || result.text === 'B');
});

// ==========================================
// determineContext
// ==========================================
console.log('\n--- determineContext Tests ---');

test('returns first_visit for count 0', () => {
  assertEqual(svc.determineContext(0), 'first_visit');
});

test('returns returning for count > 0', () => {
  assertEqual(svc.determineContext(1), 'returning');
  assertEqual(svc.determineContext(5), 'returning');
});

test('uses override context when provided', () => {
  assertEqual(svc.determineContext(0, { context: 'hostile' }), 'hostile');
  assertEqual(svc.determineContext(1, { context: 'after_quest' }), 'after_quest');
});

// ==========================================
// registerGreetings
// ==========================================
console.log('\n--- registerGreetings Tests ---');

test('registers greeting templates', () => {
  reset();
  const result = svc.registerGreetings('npc1', 'default', [
    { text: 'Hello!', weight: 1 },
    { text: 'Greetings!', weight: 2 }
  ]);
  assert(result.success);
  assertEqual(result.registered, 2);
});

test('rejects missing npcId', () => {
  reset();
  const result = svc.registerGreetings(null, 'default', [{ text: 'Hi' }]);
  assert(!result.success);
  assert(result.error.includes('npcId'));
});

test('rejects missing context', () => {
  reset();
  const result = svc.registerGreetings('npc1', null, [{ text: 'Hi' }]);
  assert(!result.success);
  assert(result.error.includes('context'));
});

test('rejects empty templates array', () => {
  reset();
  const result = svc.registerGreetings('npc1', 'default', []);
  assert(!result.success);
});

test('rejects non-array templates', () => {
  reset();
  const result = svc.registerGreetings('npc1', 'default', 'not-an-array');
  assert(!result.success);
});

test('filters out templates with no text', () => {
  reset();
  const result = svc.registerGreetings('npc1', 'default', [
    { text: 'Valid' },
    { weight: 2 }, // no text
    null
  ]);
  assert(result.success);
  assertEqual(result.registered, 1);
});

test('overwrites existing context templates', () => {
  reset();
  svc.registerGreetings('npc1', 'default', [{ text: 'Old' }]);
  svc.registerGreetings('npc1', 'default', [{ text: 'New1' }, { text: 'New2' }]);
  const templates = svc.getGreetingTemplates('npc1');
  assertEqual(templates.default.length, 2);
  assert(templates.default[0].text === 'New1' || templates.default[1].text === 'New2');
});

// ==========================================
// addGreeting
// ==========================================
console.log('\n--- addGreeting Tests ---');

test('adds single greeting', () => {
  reset();
  const result = svc.addGreeting('npc2', 'default', 'Hello there!', 1);
  assert(result.success);
});

test('creates context if missing', () => {
  reset();
  svc.addGreeting('npc2', 'first_visit', 'Welcome, stranger!');
  const templates = svc.getGreetingTemplates('npc2');
  assertEqual(templates.first_visit.length, 1);
  assertEqual(templates.first_visit[0].text, 'Welcome, stranger!');
});

test('appends to existing context', () => {
  reset();
  svc.addGreeting('npc2', 'default', 'Hello!');
  svc.addGreeting('npc2', 'default', 'Hi there!');
  const templates = svc.getGreetingTemplates('npc2');
  assertEqual(templates.default.length, 2);
});

test('rejects empty text', () => {
  reset();
  const result = svc.addGreeting('npc2', 'default', '');
  assert(!result.success);
});

test('rejects null text', () => {
  reset();
  const result = svc.addGreeting('npc2', 'default', null);
  assert(!result.success);
});

test('uses default weight of 1', () => {
  reset();
  svc.addGreeting('npc2', 'default', 'Hello');
  const templates = svc.getGreetingTemplates('npc2');
  assertEqual(templates.default[0].weight, 1);
});

// ==========================================
// getGreetingTemplates
// ==========================================
console.log('\n--- getGreetingTemplates Tests ---');

test('returns empty object for unknown NPC', () => {
  reset();
  const result = svc.getGreetingTemplates('unknown_npc');
  assertEqual(Object.keys(result).length, 0);
});

test('returns all contexts for NPC', () => {
  reset();
  svc.registerGreetings('npc3', 'default', [{ text: 'Hi' }]);
  svc.registerGreetings('npc3', 'first_visit', [{ text: 'Welcome' }]);
  const templates = svc.getGreetingTemplates('npc3');
  assert(templates.default !== undefined);
  assert(templates.first_visit !== undefined);
});

// ==========================================
// removeNpcGreetings
// ==========================================
console.log('\n--- removeNpcGreetings Tests ---');

test('removes NPC greetings', () => {
  reset();
  svc.registerGreetings('npc4', 'default', [{ text: 'Hi' }]);
  const removed = svc.removeNpcGreetings('npc4');
  assert(removed);
  const templates = svc.getGreetingTemplates('npc4');
  assertEqual(Object.keys(templates).length, 0);
});

test('returns false for non-existent NPC', () => {
  reset();
  const removed = svc.removeNpcGreetings('nonexistent');
  assert(!removed);
});

// ==========================================
// Visit tracking
// ==========================================
console.log('\n--- Visit Tracking Tests ---');

test('getVisitCount returns 0 for new character-NPC pair', () => {
  reset();
  assertEqual(svc.getVisitCount('char1', 'npc1'), 0);
});

test('recordVisit increments count', () => {
  reset();
  svc.recordVisit('char1', 'npc1');
  assertEqual(svc.getVisitCount('char1', 'npc1'), 1);
  svc.recordVisit('char1', 'npc1');
  assertEqual(svc.getVisitCount('char1', 'npc1'), 2);
});

test('recordVisit returns new count', () => {
  reset();
  const count = svc.recordVisit('char1', 'npc1');
  assertEqual(count, 1);
});

test('visit counts are separate per character', () => {
  reset();
  svc.recordVisit('char1', 'npc1');
  svc.recordVisit('char1', 'npc1');
  svc.recordVisit('char2', 'npc1');
  assertEqual(svc.getVisitCount('char1', 'npc1'), 2);
  assertEqual(svc.getVisitCount('char2', 'npc1'), 1);
});

test('visit counts are separate per NPC', () => {
  reset();
  svc.recordVisit('char1', 'npc1');
  svc.recordVisit('char1', 'npc2');
  svc.recordVisit('char1', 'npc2');
  assertEqual(svc.getVisitCount('char1', 'npc1'), 1);
  assertEqual(svc.getVisitCount('char1', 'npc2'), 2);
});

test('resetVisitCount clears count', () => {
  reset();
  svc.recordVisit('char1', 'npc1');
  svc.recordVisit('char1', 'npc1');
  svc.resetVisitCount('char1', 'npc1');
  assertEqual(svc.getVisitCount('char1', 'npc1'), 0);
});

// ==========================================
// getGreeting
// ==========================================
console.log('\n--- getGreeting Tests ---');

test('returns greeting for registered NPC', () => {
  reset();
  svc.registerGreetings('npc5', 'default', [{ text: 'Hello!' }]);
  const result = svc.getGreeting('npc5', 'char1');
  assert(result.success);
  assertEqual(result.text, 'Hello!');
});

test('returns first_visit greeting on first encounter', () => {
  reset();
  svc.registerGreetings('npc5', 'first_visit', [{ text: 'Welcome, stranger!' }]);
  svc.registerGreetings('npc5', 'returning', [{ text: 'Good to see you again!' }]);
  const result = svc.getGreeting('npc5', 'char1');
  assert(result.success);
  assertEqual(result.text, 'Welcome, stranger!');
  assertEqual(result.context, 'first_visit');
});

test('returns returning greeting on second visit', () => {
  reset();
  svc.registerGreetings('npc5', 'first_visit', [{ text: 'Welcome, stranger!' }]);
  svc.registerGreetings('npc5', 'returning', [{ text: 'Good to see you again!' }]);
  svc.getGreeting('npc5', 'char1'); // first visit (count was 0, becomes 1)
  const result = svc.getGreeting('npc5', 'char1'); // second visit (count was 1)
  assert(result.success);
  assertEqual(result.context, 'returning');
  assertEqual(result.text, 'Good to see you again!');
});

test('records visit by default', () => {
  reset();
  svc.registerGreetings('npc5', 'default', [{ text: 'Hi!' }]);
  svc.getGreeting('npc5', 'char1');
  svc.getGreeting('npc5', 'char1');
  assertEqual(svc.getVisitCount('char1', 'npc5'), 2);
});

test('does not record visit when recordVisit=false', () => {
  reset();
  svc.registerGreetings('npc5', 'default', [{ text: 'Hi!' }]);
  svc.getGreeting('npc5', 'char1', { recordVisit: false });
  assertEqual(svc.getVisitCount('char1', 'npc5'), 0);
});

test('falls back to default context when specific context missing', () => {
  reset();
  svc.registerGreetings('npc6', 'default', [{ text: 'Default greeting!' }]);
  const result = svc.getGreeting('npc6', 'char1', { context: 'hostile' });
  assert(result.success);
  assertEqual(result.text, 'Default greeting!');
  assertEqual(result.context, 'default');
});

test('falls back to any available context when default missing', () => {
  reset();
  svc.registerGreetings('npc6', 'first_visit', [{ text: 'First visit only!' }]);
  // request returning context, no default, should fall back to first_visit
  const result = svc.getGreeting('npc6', 'char1', { context: 'returning' });
  assert(result.success);
  assertEqual(result.text, 'First visit only!');
});

test('substitutes variables in greeting text', () => {
  reset();
  svc.registerGreetings('npc7', 'default', [{ text: 'Greetings, {playerName}!' }]);
  const result = svc.getGreeting('npc7', 'char1', { variables: { playerName: 'Aldric' } });
  assert(result.success);
  assertEqual(result.text, 'Greetings, Aldric!');
});

test('returns error for missing npcId', () => {
  reset();
  const result = svc.getGreeting(null, 'char1');
  assert(!result.success);
  assert(result.error.includes('npcId'));
});

test('returns error for missing characterId', () => {
  reset();
  const result = svc.getGreeting('npc5', null);
  assert(!result.success);
  assert(result.error.includes('characterId'));
});

test('returns error for unregistered NPC', () => {
  reset();
  const result = svc.getGreeting('unknown_npc', 'char1');
  assert(!result.success);
  assert(result.error !== undefined);
});

test('returns visitCount in result', () => {
  reset();
  svc.registerGreetings('npc8', 'default', [{ text: 'Hi!' }]);
  const result = svc.getGreeting('npc8', 'char1');
  assert(result.success);
  assertEqual(result.visitCount, 1);
});

test('supports custom context override', () => {
  reset();
  svc.registerGreetings('npc8', 'hostile', [{ text: 'Back off!' }]);
  const result = svc.getGreeting('npc8', 'char1', { context: 'hostile' });
  assert(result.success);
  assertEqual(result.context, 'hostile');
  assertEqual(result.text, 'Back off!');
});

// ==========================================
// previewGreeting
// ==========================================
console.log('\n--- previewGreeting Tests ---');

test('returns greeting without NPC registration error for missing npcId', () => {
  reset();
  const result = svc.previewGreeting(null);
  assert(!result.success);
});

test('previews greeting without recording visit', () => {
  reset();
  svc.registerGreetings('npc9', 'default', [{ text: 'Preview!' }]);
  svc.previewGreeting('npc9');
  assertEqual(svc.getVisitCount('char1', 'npc9'), 0);
});

test('previews with variable substitution', () => {
  reset();
  svc.registerGreetings('npc9', 'default', [{ text: 'Hello {name}!' }]);
  const result = svc.previewGreeting('npc9', { variables: { name: 'World' } });
  assert(result.success);
  assertEqual(result.text, 'Hello World!');
});

test('previews specific context', () => {
  reset();
  svc.registerGreetings('npc9', 'first_visit', [{ text: 'Welcome!' }]);
  svc.registerGreetings('npc9', 'default', [{ text: 'Hi!' }]);
  const result = svc.previewGreeting('npc9', { context: 'first_visit' });
  assert(result.success);
  assertEqual(result.text, 'Welcome!');
  assertEqual(result.context, 'first_visit');
});

// ==========================================
// formatGreeting
// ==========================================
console.log('\n--- formatGreeting Tests ---');

test('formats successful greeting', () => {
  const result = { success: true, text: 'Hello traveler!' };
  const formatted = svc.formatGreeting(result, 'Inn Keeper');
  assertEqual(formatted, 'Inn Keeper says: "Hello traveler!"');
});

test('uses default NPC name when not provided', () => {
  const result = { success: true, text: 'Hello!' };
  const formatted = svc.formatGreeting(result);
  assert(formatted.includes('NPC says:'));
});

test('returns error message for failed result', () => {
  const result = { success: false, error: 'No greeting available.' };
  const formatted = svc.formatGreeting(result, 'Guard');
  assertEqual(formatted, 'No greeting available.');
});

test('handles null result', () => {
  const formatted = svc.formatGreeting(null);
  assertEqual(formatted, 'No greeting available.');
});

// ==========================================
// Event system
// ==========================================
console.log('\n--- Event Tests ---');

test('emits GREETING_SELECTED event on getGreeting', () => {
  reset();
  svc.registerGreetings('npc10', 'default', [{ text: 'Hi!' }]);
  let eventFired = false;
  svc.on(svc.GREETING_EVENTS.GREETING_SELECTED, (data) => {
    eventFired = true;
    assertEqual(data.npcId, 'npc10');
  });
  svc.getGreeting('npc10', 'char1');
  assert(eventFired, 'GREETING_SELECTED event not fired');
});

test('emits TEMPLATE_REGISTERED event on registerGreetings', () => {
  reset();
  let eventFired = false;
  svc.on(svc.GREETING_EVENTS.TEMPLATE_REGISTERED, (data) => {
    eventFired = true;
    assertEqual(data.npcId, 'npc11');
  });
  svc.registerGreetings('npc11', 'default', [{ text: 'Hi!' }]);
  assert(eventFired, 'TEMPLATE_REGISTERED event not fired');
});

test('emits VISIT_RECORDED event on recordVisit', () => {
  reset();
  let visitCount = null;
  svc.on(svc.GREETING_EVENTS.VISIT_RECORDED, (data) => {
    visitCount = data.visitCount;
  });
  svc.recordVisit('char1', 'npc12');
  assertEqual(visitCount, 1);
});

test('off removes event listener', () => {
  reset();
  let count = 0;
  const handler = () => count++;
  svc.on(svc.GREETING_EVENTS.VISIT_RECORDED, handler);
  svc.recordVisit('char1', 'npc12');
  svc.off(svc.GREETING_EVENTS.VISIT_RECORDED, handler);
  svc.recordVisit('char1', 'npc12');
  assertEqual(count, 1);
});

// ==========================================
// Integration scenarios
// ==========================================
console.log('\n--- Integration Tests ---');

test('complete greeting flow: register, visit, greet with variables', () => {
  reset();
  const npcId = 'innkeeper1';
  const charId = 'player1';

  svc.registerGreetings(npcId, 'first_visit', [
    { text: 'Welcome to my inn, {playerName}! First time here?', weight: 1 }
  ]);
  svc.registerGreetings(npcId, 'returning', [
    { text: 'Back again, {playerName}? Need a room?', weight: 2 },
    { text: 'Ah, {playerName}! Your usual room?', weight: 1 }
  ]);
  svc.registerGreetings(npcId, 'default', [
    { text: 'Hello, traveler!', weight: 1 }
  ]);

  // First visit
  const first = svc.getGreeting(npcId, charId, { variables: { playerName: 'Aldric' } });
  assert(first.success);
  assertEqual(first.context, 'first_visit');
  assert(first.text.includes('Aldric'));
  assert(first.text.includes('First time here?'));
  assertEqual(first.visitCount, 1);

  // Second visit
  const second = svc.getGreeting(npcId, charId, { variables: { playerName: 'Aldric' } });
  assert(second.success);
  assertEqual(second.context, 'returning');
  assert(second.text.includes('Aldric'));

  // Format for display
  const formatted = svc.formatGreeting(second, 'Inn Keeper');
  assert(formatted.startsWith('Inn Keeper says:'));
});

test('multiple NPCs maintain separate greeting registries', () => {
  reset();
  svc.registerGreetings('guard1', 'default', [{ text: 'Halt! Who goes there?' }]);
  svc.registerGreetings('merchant1', 'default', [{ text: 'Welcome! What are you buying?' }]);

  const guardGreeting = svc.getGreeting('guard1', 'char1');
  const merchantGreeting = svc.getGreeting('merchant1', 'char1');

  assertEqual(guardGreeting.text, 'Halt! Who goes there?');
  assertEqual(merchantGreeting.text, 'Welcome! What are you buying?');
});

test('reset clears all state', () => {
  svc.registerGreetings('npcX', 'default', [{ text: 'Hi' }]);
  svc.recordVisit('charX', 'npcX');
  svc.reset();
  const templates = svc.getGreetingTemplates('npcX');
  assertEqual(Object.keys(templates).length, 0);
  assertEqual(svc.getVisitCount('charX', 'npcX'), 0);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
