/**
 * Tests for NPC Dialogue Service
 * Covers: registerDialogue, getDialogue, getDialoguesForNpc,
 *         startConversation, makeChoice, getConversation,
 *         endConversation, hasActiveConversation, getAllDialogues
 */

const npcDialogueService = require('../server/services/npcDialogueService');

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

// Minimal dialogue tree: root -> choice -> end
function makeDialogueData(overrides = {}) {
  return {
    npcId: 1,
    rootNodeId: 'node_1',
    nodes: [
      {
        id: 'node_1',
        text: 'Hello adventurer! What do you need?',
        choices: [
          { id: 'choice_1', text: 'Nothing, farewell.', nextNodeId: null },
          { id: 'choice_2', text: 'Tell me about the dungeon.', nextNodeId: 'node_2' }
        ]
      },
      {
        id: 'node_2',
        text: 'The dungeon is dangerous. Good luck!',
        choices: []
      }
    ],
    ...overrides
  };
}

console.log('\n=== NPC Dialogue Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports DIALOGUE_RESULTS', () => {
  const r = npcDialogueService.DIALOGUE_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.DIALOGUE_NOT_FOUND === 'dialogue_not_found');
  assert(r.NODE_NOT_FOUND === 'node_not_found');
  assert(r.INVALID_DATA === 'invalid_data');
  assert(r.INVALID_CHOICE === 'invalid_choice');
  assert(r.NO_ACTIVE_CONVERSATION === 'no_active_conversation');
});

test('exports DIALOGUE_EVENTS', () => {
  const e = npcDialogueService.DIALOGUE_EVENTS;
  assert(e.DIALOGUE_STARTED === 'dialogue_started');
  assert(e.DIALOGUE_ADVANCED === 'dialogue_advanced');
  assert(e.DIALOGUE_ENDED === 'dialogue_ended');
  assert(e.CHOICE_MADE === 'choice_made');
});

test('exports all required functions', () => {
  const fns = ['registerDialogue', 'getDialogue', 'getDialoguesForNpc', 'getAllDialogues',
    'startConversation', 'makeChoice', 'getConversation', 'endConversation',
    'hasActiveConversation', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcDialogueService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// registerDialogue
// ==========================================
console.log('\n--- registerDialogue Tests ---');

test('fails for null data', () => {
  const r = npcDialogueService.registerDialogue(null);
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_DATA);
});

test('fails for invalid npcId', () => {
  const r = npcDialogueService.registerDialogue({ npcId: 0, nodes: [], rootNodeId: 'x' });
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_DATA);
});

test('fails for empty nodes', () => {
  const r = npcDialogueService.registerDialogue({ npcId: 1, nodes: [], rootNodeId: 'x' });
  assert(!r.success);
});

test('fails for missing rootNodeId', () => {
  const r = npcDialogueService.registerDialogue({ npcId: 1, nodes: [{ id: 'n1', text: 'Hi', choices: [] }] });
  assert(!r.success);
});

test('fails when rootNodeId not in nodes', () => {
  const r = npcDialogueService.registerDialogue({
    npcId: 1,
    rootNodeId: 'nonexistent',
    nodes: [{ id: 'n1', text: 'Hi', choices: [] }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_DATA);
});

test('fails when choice references unknown nextNodeId', () => {
  const r = npcDialogueService.registerDialogue({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{
      id: 'n1',
      text: 'Hi',
      choices: [{ id: 'c1', text: 'Go', nextNodeId: 'ghost_node' }]
    }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_DATA);
});

test('fails for node missing id', () => {
  const r = npcDialogueService.registerDialogue({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{ text: 'Hi', choices: [] }]
  });
  assert(!r.success);
});

test('fails for node missing text', () => {
  const r = npcDialogueService.registerDialogue({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{ id: 'n1', choices: [] }]
  });
  assert(!r.success);
});

test('registers valid dialogue tree', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.registerDialogue(makeDialogueData());
  assert(r.success, r.reason);
  assert(typeof r.dialogue.id === 'string');
  assertEqual(r.dialogue.npcId, 1);
  assertEqual(r.dialogue.rootNodeId, 'node_1');
  assert(typeof r.dialogue.nodes === 'object');
});

test('isEnd auto-set for nodes with no choices', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.registerDialogue(makeDialogueData());
  assert(r.success);
  assertEqual(r.dialogue.nodes['node_2'].isEnd, true);
});

test('isEnd false for nodes with choices', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.registerDialogue(makeDialogueData());
  assert(r.success);
  assertEqual(r.dialogue.nodes['node_1'].isEnd, false);
});

test('null nextNodeId in choice is valid (ends conversation)', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.registerDialogue(makeDialogueData());
  assert(r.success);
});

// ==========================================
// getDialogue
// ==========================================
console.log('\n--- getDialogue Tests ---');

test('fails for unknown dialogueId', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.getDialogue('dialogue_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.DIALOGUE_NOT_FOUND);
});

test('returns registered dialogue', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  const r = npcDialogueService.getDialogue(reg.dialogue.id);
  assert(r.success);
  assertEqual(r.dialogue.id, reg.dialogue.id);
});

// ==========================================
// getDialoguesForNpc
// ==========================================
console.log('\n--- getDialoguesForNpc Tests ---');

test('fails for invalid npcId', () => {
  const r = npcDialogueService.getDialoguesForNpc(0);
  assert(!r.success);
});

test('returns empty for NPC with no dialogues', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.getDialoguesForNpc(99);
  assert(r.success);
  assertEqual(r.dialogues.length, 0);
});

test('returns all dialogues for NPC', () => {
  npcDialogueService.reset();
  npcDialogueService.registerDialogue(makeDialogueData({ npcId: 1 }));
  npcDialogueService.registerDialogue(makeDialogueData({ npcId: 1 }));
  npcDialogueService.registerDialogue(makeDialogueData({ npcId: 2 }));
  const r = npcDialogueService.getDialoguesForNpc(1);
  assert(r.success);
  assertEqual(r.dialogues.length, 2);
});

// ==========================================
// startConversation
// ==========================================
console.log('\n--- startConversation Tests ---');

test('fails for invalid characterId', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.startConversation(0, 'inst_1', 'dialogue_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_DATA);
});

test('fails for missing npcInstanceId', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.startConversation(1, '', 'dialogue_1');
  assert(!r.success);
});

test('fails for unknown dialogueId', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.startConversation(1, 'inst_1', 'dialogue_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.DIALOGUE_NOT_FOUND);
});

test('starts conversation and returns root node', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  const r = npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  assert(r.success, r.reason);
  assertEqual(r.node.id, 'node_1');
  assert(r.node.text.length > 0);
  assertEqual(r.node.choices.length, 2);
  assertEqual(r.conversation.currentNodeId, 'node_1');
});

// ==========================================
// makeChoice
// ==========================================
console.log('\n--- makeChoice Tests ---');

test('fails for invalid characterId', () => {
  const r = npcDialogueService.makeChoice(0, 'inst_1', 'choice_1');
  assert(!r.success);
});

test('fails when no active conversation', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.makeChoice(1, 'inst_none', 'choice_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION);
});

test('fails for invalid choice', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.makeChoice(1, 'inst_1', 'bad_choice');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.INVALID_CHOICE);
});

test('null nextNodeId ends conversation', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.makeChoice(1, 'inst_1', 'choice_1'); // nextNodeId: null
  assert(r.success);
  assertEqual(r.ended, true);
  assertEqual(r.node, null);
});

test('valid choice advances to next node', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.makeChoice(1, 'inst_1', 'choice_2'); // -> node_2
  assert(r.success);
  assertEqual(r.node.id, 'node_2');
});

test('end node auto-ends conversation', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.makeChoice(1, 'inst_1', 'choice_2'); // -> node_2 (isEnd)
  assert(r.success);
  assertEqual(r.ended, true);
  assert(!npcDialogueService.hasActiveConversation(1, 'inst_1'));
});

test('no active conversation after null-nextNodeId choice', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  npcDialogueService.makeChoice(1, 'inst_1', 'choice_1');
  assert(!npcDialogueService.hasActiveConversation(1, 'inst_1'));
});

// ==========================================
// getConversation
// ==========================================
console.log('\n--- getConversation Tests ---');

test('fails when no active conversation', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.getConversation(1, 'inst_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION);
});

test('returns current conversation state', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.getConversation(1, 'inst_1');
  assert(r.success);
  assertEqual(r.conversation.currentNodeId, 'node_1');
  assertEqual(r.node.id, 'node_1');
});

// ==========================================
// endConversation
// ==========================================
console.log('\n--- endConversation Tests ---');

test('fails when no active conversation', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.endConversation(1, 'inst_1');
  assert(!r.success);
  assertEqual(r.errorCode, npcDialogueService.DIALOGUE_RESULTS.NO_ACTIVE_CONVERSATION);
});

test('ends active conversation', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  const r = npcDialogueService.endConversation(1, 'inst_1');
  assert(r.success);
  assert(!npcDialogueService.hasActiveConversation(1, 'inst_1'));
});

// ==========================================
// hasActiveConversation
// ==========================================
console.log('\n--- hasActiveConversation Tests ---');

test('returns false when no conversation', () => {
  npcDialogueService.reset();
  assertEqual(npcDialogueService.hasActiveConversation(1, 'inst_1'), false);
});

test('returns true during active conversation', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  assertEqual(npcDialogueService.hasActiveConversation(1, 'inst_1'), true);
});

test('conversations are per character+npc pair', () => {
  npcDialogueService.reset();
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  // Character 2 talking to same NPC is separate
  assertEqual(npcDialogueService.hasActiveConversation(2, 'inst_1'), false);
  // Character 1 talking to different NPC instance is separate
  assertEqual(npcDialogueService.hasActiveConversation(1, 'inst_2'), false);
});

// ==========================================
// getAllDialogues
// ==========================================
console.log('\n--- getAllDialogues Tests ---');

test('returns empty initially', () => {
  npcDialogueService.reset();
  const r = npcDialogueService.getAllDialogues();
  assertEqual(r.total, 0);
  assertEqual(r.dialogues.length, 0);
});

test('returns all registered dialogues', () => {
  npcDialogueService.reset();
  npcDialogueService.registerDialogue(makeDialogueData({ npcId: 1 }));
  npcDialogueService.registerDialogue(makeDialogueData({ npcId: 2 }));
  const r = npcDialogueService.getAllDialogues();
  assertEqual(r.total, 2);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits DIALOGUE_STARTED on startConversation', () => {
  npcDialogueService.reset();
  let fired = null;
  npcDialogueService.on(npcDialogueService.DIALOGUE_EVENTS.DIALOGUE_STARTED, (d) => { fired = d; });
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
});

test('emits CHOICE_MADE on makeChoice', () => {
  npcDialogueService.reset();
  let fired = null;
  npcDialogueService.on(npcDialogueService.DIALOGUE_EVENTS.CHOICE_MADE, (d) => { fired = d; });
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  npcDialogueService.makeChoice(1, 'inst_1', 'choice_2');
  assert(fired !== null);
  assertEqual(fired.choiceId, 'choice_2');
});

test('emits DIALOGUE_ENDED when conversation ends', () => {
  npcDialogueService.reset();
  let fired = false;
  npcDialogueService.on(npcDialogueService.DIALOGUE_EVENTS.DIALOGUE_ENDED, () => { fired = true; });
  const reg = npcDialogueService.registerDialogue(makeDialogueData());
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  npcDialogueService.makeChoice(1, 'inst_1', 'choice_1');
  assert(fired);
});

test('emits DIALOGUE_ADVANCED when moving to non-end node', () => {
  npcDialogueService.reset();
  // Need a 3-node tree where node_2 is not an end node
  const data = {
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [
      { id: 'n1', text: 'Hello', choices: [{ id: 'c1', text: 'Next', nextNodeId: 'n2' }] },
      { id: 'n2', text: 'Middle', choices: [{ id: 'c2', text: 'End', nextNodeId: null }] }
    ]
  };
  let fired = false;
  npcDialogueService.on(npcDialogueService.DIALOGUE_EVENTS.DIALOGUE_ADVANCED, () => { fired = true; });
  const reg = npcDialogueService.registerDialogue(data);
  npcDialogueService.startConversation(1, 'inst_1', reg.dialogue.id);
  npcDialogueService.makeChoice(1, 'inst_1', 'c1');
  assert(fired);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
