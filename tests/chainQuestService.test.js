/**
 * Tests for Chain Quest Service
 * Covers: createChain, getChain, startChain, advanceChain,
 *         getChainProgress, hasCompletedChain, events
 */

const chainQuestService = require('../server/services/chainQuestService');
const questService = require('../server/services/questService');
const questAcceptanceService = require('../server/services/questAcceptanceService');
const questProgressService = require('../server/services/questProgressService');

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

function resetAll() {
  questService.reset();
  questAcceptanceService.reset();
  questProgressService.reset();
  chainQuestService.reset();
}

function makeQuest(overrides = {}) {
  return {
    title: 'Test Quest',
    description: 'A test quest',
    type: 'kill',
    objectives: [{ type: 'kill', target: 'goblin', required: 1, description: 'Kill a goblin' }],
    rewards: { experience: 100, currency: {}, items: [] },
    requirements: { minLevel: 1, maxLevel: null, prerequisiteQuests: [] },
    giverNpcId: null, completionNpcId: null,
    repeatable: false, cooldownHours: 0, isActive: true, sortOrder: 0,
    ...overrides
  };
}

function addQuest(overrides = {}) {
  return questService.addQuest(makeQuest(overrides)).quest;
}

console.log('\n=== Chain Quest Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports CHAIN_QUEST_RESULTS', () => {
  const r = chainQuestService.CHAIN_QUEST_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_CHARACTER === 'invalid_character');
  assert(r.INVALID_DATA === 'invalid_data');
  assert(r.CHAIN_NOT_FOUND === 'chain_not_found');
  assert(r.QUEST_NOT_FOUND === 'quest_not_found');
  assert(r.NOT_IN_CHAIN === 'not_in_chain');
  assert(r.CHAIN_ALREADY_COMPLETE === 'chain_already_complete');
});

test('exports CHAIN_QUEST_EVENTS', () => {
  const e = chainQuestService.CHAIN_QUEST_EVENTS;
  assert(e.CHAIN_STEP_COMPLETED === 'chain_step_completed');
  assert(e.CHAIN_STEP_UNLOCKED === 'chain_step_unlocked');
  assert(e.CHAIN_COMPLETED === 'chain_completed');
});

test('exports all required functions', () => {
  const fns = ['createChain', 'getChain', 'getAllChains', 'startChain', 'advanceChain',
    'getChainProgress', 'hasCompletedChain', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof chainQuestService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// createChain
// ==========================================
console.log('\n--- createChain Tests ---');

test('fails for missing title', () => {
  resetAll();
  const q1 = addQuest({ title: 'Q1' }); const q2 = addQuest({ title: 'Q2' });
  const r = chainQuestService.createChain({ title: '', description: 'A chain', questIds: [q1.id, q2.id] });
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.INVALID_DATA);
});

test('fails for fewer than 2 quests', () => {
  resetAll();
  const q1 = addQuest();
  const r = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id] });
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.INVALID_DATA);
});

test('fails for non-existent quest in chain', () => {
  resetAll();
  const q1 = addQuest();
  const r = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, 'nonexistent_quest'] });
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.QUEST_NOT_FOUND);
});

test('fails for null data', () => {
  assert(!chainQuestService.createChain(null).success);
});

test('creates chain successfully', () => {
  resetAll();
  const q1 = addQuest({ title: 'Step 1' }); const q2 = addQuest({ title: 'Step 2' });
  const r = chainQuestService.createChain({ title: 'My Chain', description: 'A chain', questIds: [q1.id, q2.id] });
  assert(r.success, r.reason);
  assert(r.chain.id.startsWith('chain_'));
  assertEqual(r.chain.title, 'My Chain');
  assertEqual(r.chain.questIds.length, 2);
});

test('chain has autoUnlock=true by default', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const r = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  assert(r.success);
  assertEqual(r.chain.autoUnlock, true);
});

test('chain can set autoUnlock=false', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const r = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id], autoUnlock: false });
  assert(r.success);
  assertEqual(r.chain.autoUnlock, false);
});

test('chain supports 3+ quests', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest(); const q3 = addQuest();
  const r = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id, q3.id] });
  assert(r.success);
  assertEqual(r.chain.questIds.length, 3);
});

// ==========================================
// getChain & getAllChains
// ==========================================
console.log('\n--- getChain & getAllChains Tests ---');

test('getChain fails for unknown chain', () => {
  const r = chainQuestService.getChain('nonexistent');
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND);
});

test('getChain returns chain definition', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const created = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.getChain(created.chain.id);
  assert(r.success);
  assertEqual(r.chain.title, 'Chain');
});

test('getAllChains returns all registered chains', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest(); const q3 = addQuest(); const q4 = addQuest();
  chainQuestService.createChain({ title: 'Chain A', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.createChain({ title: 'Chain B', description: '', questIds: [q3.id, q4.id] });
  const chains = chainQuestService.getAllChains();
  assertEqual(chains.length, 2);
});

// ==========================================
// startChain
// ==========================================
console.log('\n--- startChain Tests ---');

test('fails for invalid character', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.startChain(0, chain.chain.id);
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails for unknown chain', () => {
  const r = chainQuestService.startChain(1, 'nonexistent_chain');
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND);
});

test('starts chain and accepts first quest', () => {
  resetAll();
  const q1 = addQuest({ title: 'Q1' }); const q2 = addQuest({ title: 'Q2' });
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.startChain(1, chain.chain.id);
  assert(r.success, r.reason);
  assertEqual(r.questId, q1.id);
  assertEqual(r.step, 0);
  assertEqual(r.totalSteps, 2);
  assert(questAcceptanceService.hasActiveQuest(1, q1.id));
});

test('fails if chain already completed', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  questAcceptanceService.markQuestCompleted(1, q2.id);
  chainQuestService.advanceChain(1, chain.chain.id, q2.id);
  const r = chainQuestService.startChain(1, chain.chain.id);
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.CHAIN_ALREADY_COMPLETE);
});

// ==========================================
// advanceChain
// ==========================================
console.log('\n--- advanceChain Tests ---');

test('fails for invalid character', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.advanceChain(0, chain.chain.id, q1.id);
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.INVALID_CHARACTER);
});

test('fails when character has not started chain', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.NOT_IN_CHAIN);
});

test('fails when quest not part of chain', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  const r = chainQuestService.advanceChain(1, chain.chain.id, 'not_in_chain_quest');
  assert(!r.success);
  assertEqual(r.errorCode, chainQuestService.CHAIN_QUEST_RESULTS.NOT_IN_CHAIN);
});

test('advances to next quest in chain', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  const r = chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(r.success, r.reason);
  assert(!r.chainCompleted);
  assertEqual(r.nextQuestId, q2.id);
  assertEqual(r.currentStep, 1);
});

test('auto-accepts next quest when autoUnlock=true', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(questAcceptanceService.hasActiveQuest(1, q2.id));
});

test('does NOT auto-accept when autoUnlock=false', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id], autoUnlock: false });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(!questAcceptanceService.hasActiveQuest(1, q2.id));
});

test('marks chainCompleted=true when last quest done', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  questAcceptanceService.markQuestCompleted(1, q2.id);
  const r = chainQuestService.advanceChain(1, chain.chain.id, q2.id);
  assert(r.success);
  assert(r.chainCompleted);
  assertEqual(r.nextQuestId, null);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits CHAIN_STEP_COMPLETED on advance', () => {
  resetAll();
  let fired = null;
  chainQuestService.on(chainQuestService.CHAIN_QUEST_EVENTS.CHAIN_STEP_COMPLETED, data => { fired = data; });
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(fired !== null);
  assertEqual(fired.characterId, 1);
  assertEqual(fired.completedStep, 0);
});

test('emits CHAIN_STEP_UNLOCKED when next step available', () => {
  resetAll();
  let fired = null;
  chainQuestService.on(chainQuestService.CHAIN_QUEST_EVENTS.CHAIN_STEP_UNLOCKED, data => { fired = data; });
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assert(fired !== null);
  assertEqual(fired.nextQuestId, q2.id);
});

test('emits CHAIN_COMPLETED when all steps done', () => {
  resetAll();
  let fired = null;
  chainQuestService.on(chainQuestService.CHAIN_QUEST_EVENTS.CHAIN_COMPLETED, data => { fired = data; });
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  questAcceptanceService.markQuestCompleted(1, q2.id);
  chainQuestService.advanceChain(1, chain.chain.id, q2.id);
  assert(fired !== null);
  assertEqual(fired.chainId, chain.chain.id);
});

test('on/off removes listener', () => {
  resetAll();
  let count = 0;
  const fn = () => count++;
  chainQuestService.on(chainQuestService.CHAIN_QUEST_EVENTS.CHAIN_STEP_COMPLETED, fn);
  chainQuestService.off(chainQuestService.CHAIN_QUEST_EVENTS.CHAIN_STEP_COMPLETED, fn);
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  assertEqual(count, 0);
});

// ==========================================
// getChainProgress
// ==========================================
console.log('\n--- getChainProgress Tests ---');

test('fails for invalid character', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  assert(!chainQuestService.getChainProgress(0, chain.chain.id).success);
});

test('fails for unknown chain', () => {
  assert(!chainQuestService.getChainProgress(1, 'nonexistent').success);
});

test('returns not-started status when chain not begun', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  const r = chainQuestService.getChainProgress(1, chain.chain.id);
  assert(r.success);
  assertEqual(r.progress.started, false);
  assertEqual(r.progress.isComplete, false);
});

test('returns current step after starting', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  const r = chainQuestService.getChainProgress(1, chain.chain.id);
  assert(r.success);
  assertEqual(r.progress.started, true);
  assertEqual(r.progress.currentStep, 0);
  assertEqual(r.progress.currentQuestId, q1.id);
});

test('returns isComplete=true after finishing', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  questAcceptanceService.markQuestCompleted(1, q2.id);
  chainQuestService.advanceChain(1, chain.chain.id, q2.id);
  const r = chainQuestService.getChainProgress(1, chain.chain.id);
  assert(r.success);
  assertEqual(r.progress.isComplete, true);
  assertEqual(r.progress.currentQuestId, null);
});

// ==========================================
// hasCompletedChain
// ==========================================
console.log('\n--- hasCompletedChain Tests ---');

test('returns false for invalid character', () => {
  assert(!chainQuestService.hasCompletedChain(0, 'chain_1'));
});

test('returns false before chain completed', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  assert(!chainQuestService.hasCompletedChain(1, chain.chain.id));
});

test('returns true after all steps completed', () => {
  resetAll();
  const q1 = addQuest(); const q2 = addQuest();
  const chain = chainQuestService.createChain({ title: 'Chain', description: '', questIds: [q1.id, q2.id] });
  chainQuestService.startChain(1, chain.chain.id);
  questAcceptanceService.markQuestCompleted(1, q1.id);
  chainQuestService.advanceChain(1, chain.chain.id, q1.id);
  questAcceptanceService.markQuestCompleted(1, q2.id);
  chainQuestService.advanceChain(1, chain.chain.id, q2.id);
  assert(chainQuestService.hasCompletedChain(1, chain.chain.id));
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
