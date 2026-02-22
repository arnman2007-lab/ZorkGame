/**
 * Tests for Dialogue Tree Parser
 * Covers: parseFromString, parseFromObject, serializeToString, getTreeStats
 */

const dialogueTreeParser = require('../server/services/dialogueTreeParser');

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

function makeTreeObj(overrides = {}) {
  return {
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [
      {
        id: 'n1',
        text: 'Hello adventurer!',
        choices: [
          { id: 'c1', text: 'Who are you?', nextNodeId: 'n2' },
          { id: 'c2', text: 'Goodbye.', nextNodeId: null }
        ]
      },
      {
        id: 'n2',
        text: 'I am a wise sage.',
        choices: []
      }
    ],
    ...overrides
  };
}

console.log('\n=== Dialogue Tree Parser Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports PARSER_RESULTS', () => {
  const r = dialogueTreeParser.PARSER_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_JSON === 'invalid_json');
  assert(r.INVALID_STRUCTURE === 'invalid_structure');
  assert(r.MISSING_FIELD === 'missing_field');
  assert(r.INVALID_NODE === 'invalid_node');
  assert(r.ORPHAN_NODE === 'orphan_node');
  assert(r.CIRCULAR_REFERENCE === 'circular_reference');
  assert(r.DANGLING_REFERENCE === 'dangling_reference');
});

test('exports all required functions', () => {
  const fns = ['parseFromString', 'parseFromObject', 'serializeToString', 'getTreeStats'];
  for (const fn of fns) assert(typeof dialogueTreeParser[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// parseFromString
// ==========================================
console.log('\n--- parseFromString Tests ---');

test('fails for empty string', () => {
  const r = dialogueTreeParser.parseFromString('');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_JSON);
});

test('fails for invalid JSON', () => {
  const r = dialogueTreeParser.parseFromString('{not valid json}');
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_JSON);
});

test('fails for non-string input', () => {
  const r = dialogueTreeParser.parseFromString(null);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_JSON);
});

test('parses valid JSON string', () => {
  const obj = makeTreeObj();
  const json = JSON.stringify(obj);
  const r = dialogueTreeParser.parseFromString(json);
  assert(r.success, r.reason);
  assertEqual(r.tree.npcId, 1);
  assertEqual(r.tree.rootNodeId, 'n1');
  assertEqual(r.tree.nodes.length, 2);
});

// ==========================================
// parseFromObject
// ==========================================
console.log('\n--- parseFromObject Tests ---');

test('fails for null', () => {
  const r = dialogueTreeParser.parseFromObject(null);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_STRUCTURE);
});

test('fails for missing npcId', () => {
  const r = dialogueTreeParser.parseFromObject({ rootNodeId: 'n1', nodes: [{ id: 'n1', text: 'Hi', choices: [] }] });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.MISSING_FIELD);
});

test('fails for invalid npcId (zero)', () => {
  const r = dialogueTreeParser.parseFromObject({ npcId: 0, rootNodeId: 'n1', nodes: [] });
  assert(!r.success);
});

test('fails for missing rootNodeId', () => {
  const r = dialogueTreeParser.parseFromObject({ npcId: 1, nodes: [{ id: 'n1', text: 'Hi', choices: [] }] });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.MISSING_FIELD);
});

test('fails for empty nodes array', () => {
  const r = dialogueTreeParser.parseFromObject({ npcId: 1, rootNodeId: 'n1', nodes: [] });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.MISSING_FIELD);
});

test('fails when rootNodeId not in nodes', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'ghost',
    nodes: [{ id: 'n1', text: 'Hi', choices: [] }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.DANGLING_REFERENCE);
});

test('fails for node without id', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{ text: 'No id', choices: [] }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.MISSING_FIELD);
});

test('fails for node without text', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{ id: 'n1', choices: [] }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_NODE);
});

test('fails for duplicate node ids', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [
      { id: 'n1', text: 'A', choices: [] },
      { id: 'n1', text: 'B', choices: [] }
    ]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_NODE);
});

test('fails for choice referencing unknown node', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{
      id: 'n1',
      text: 'Hi',
      choices: [{ id: 'c1', text: 'Go', nextNodeId: 'phantom' }]
    }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.DANGLING_REFERENCE);
});

test('fails for duplicate choice ids within a node', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{
      id: 'n1',
      text: 'Hi',
      choices: [
        { id: 'c1', text: 'Option A', nextNodeId: null },
        { id: 'c1', text: 'Option B', nextNodeId: null }
      ]
    }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_NODE);
});

test('fails for circular reference', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [
      { id: 'n1', text: 'A', choices: [{ id: 'c1', text: 'Go', nextNodeId: 'n2' }] },
      { id: 'n2', text: 'B', choices: [{ id: 'c2', text: 'Back', nextNodeId: 'n1' }] }
    ]
  });
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.CIRCULAR_REFERENCE);
});

test('parses valid tree successfully', () => {
  const r = dialogueTreeParser.parseFromObject(makeTreeObj());
  assert(r.success, r.reason);
  assertEqual(r.tree.npcId, 1);
  assertEqual(r.tree.rootNodeId, 'n1');
  assertEqual(r.tree.nodes.length, 2);
  assertEqual(r.tree.nodes[0].id, 'n1');
  assertEqual(r.tree.nodes[0].choices.length, 2);
});

test('normalizes isEnd for nodes with no choices', () => {
  const r = dialogueTreeParser.parseFromObject(makeTreeObj());
  assert(r.success);
  const n2 = r.tree.nodes.find(n => n.id === 'n2');
  assertEqual(n2.isEnd, true);
});

test('null nextNodeId preserved in choices', () => {
  const r = dialogueTreeParser.parseFromObject(makeTreeObj());
  assert(r.success);
  const c2 = r.tree.nodes[0].choices.find(c => c.id === 'c2');
  assertEqual(c2.nextNodeId, null);
});

test('warns about orphan nodes', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [
      { id: 'n1', text: 'Hello', choices: [] },
      { id: 'orphan', text: 'Never reached', choices: [] }
    ]
  });
  assert(r.success); // Not an error, just a warning
  assert(Array.isArray(r.warnings));
  assert(r.warnings.length > 0);
  assert(r.warnings.some(w => w.reason.includes('orphan')));
});

test('returns nodeCount', () => {
  const r = dialogueTreeParser.parseFromObject(makeTreeObj());
  assert(r.success);
  assertEqual(r.nodeCount, 2);
});

test('preserves condition field on choices', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{
      id: 'n1',
      text: 'Hi',
      choices: [{ id: 'c1', text: 'Quest option', nextNodeId: null, condition: { questCompleted: 'quest_1' } }]
    }]
  });
  assert(r.success);
  assert(r.tree.nodes[0].choices[0].condition !== undefined);
});

test('preserves metadata on nodes', () => {
  const r = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{
      id: 'n1',
      text: 'Hi',
      choices: [],
      metadata: { triggerQuest: 'quest_2' }
    }]
  });
  assert(r.success);
  assert(r.tree.nodes[0].metadata !== null);
});

// ==========================================
// serializeToString
// ==========================================
console.log('\n--- serializeToString Tests ---');

test('fails for null tree', () => {
  const r = dialogueTreeParser.serializeToString(null);
  assert(!r.success);
  assertEqual(r.errorCode, dialogueTreeParser.PARSER_RESULTS.INVALID_STRUCTURE);
});

test('serializes tree to JSON string', () => {
  const parsed = dialogueTreeParser.parseFromObject(makeTreeObj());
  const r = dialogueTreeParser.serializeToString(parsed.tree);
  assert(r.success);
  assert(typeof r.json === 'string');
  const reparsed = JSON.parse(r.json);
  assertEqual(reparsed.npcId, 1);
});

test('round-trip parse -> serialize -> parse', () => {
  const original = makeTreeObj();
  const parsed = dialogueTreeParser.parseFromObject(original);
  const serialized = dialogueTreeParser.serializeToString(parsed.tree);
  const reparsed = dialogueTreeParser.parseFromString(serialized.json);
  assert(reparsed.success);
  assertEqual(reparsed.tree.npcId, original.npcId);
  assertEqual(reparsed.tree.nodes.length, original.nodes.length);
});

// ==========================================
// getTreeStats
// ==========================================
console.log('\n--- getTreeStats Tests ---');

test('returns zeros for null tree', () => {
  const s = dialogueTreeParser.getTreeStats(null);
  assertEqual(s.nodeCount, 0);
  assertEqual(s.choiceCount, 0);
});

test('returns correct nodeCount', () => {
  const parsed = dialogueTreeParser.parseFromObject(makeTreeObj());
  const s = dialogueTreeParser.getTreeStats(parsed.tree);
  assertEqual(s.nodeCount, 2);
});

test('returns correct choiceCount', () => {
  const parsed = dialogueTreeParser.parseFromObject(makeTreeObj());
  const s = dialogueTreeParser.getTreeStats(parsed.tree);
  assertEqual(s.choiceCount, 2); // n1 has 2 choices, n2 has 0
});

test('returns correct endNodeCount', () => {
  const parsed = dialogueTreeParser.parseFromObject(makeTreeObj());
  const s = dialogueTreeParser.getTreeStats(parsed.tree);
  assertEqual(s.endNodeCount, 1); // only n2 is end node
});

test('returns maxDepth', () => {
  const parsed = dialogueTreeParser.parseFromObject(makeTreeObj());
  const s = dialogueTreeParser.getTreeStats(parsed.tree);
  assertEqual(s.maxDepth, 1); // root=0, n2=1
});

test('maxDepth for single root node', () => {
  const parsed = dialogueTreeParser.parseFromObject({
    npcId: 1,
    rootNodeId: 'n1',
    nodes: [{ id: 'n1', text: 'Hi', choices: [] }]
  });
  const s = dialogueTreeParser.getTreeStats(parsed.tree);
  assertEqual(s.maxDepth, 0);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
