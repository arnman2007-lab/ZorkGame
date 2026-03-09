/**
 * Tutorial Completion Reward Service Tests
 */

const tutorialCompletionRewardService = require('../server/services/tutorialCompletionRewardService');
const questService = require('../server/services/questService');
const tutorialQuestService = require('../server/services/tutorialQuestService');

let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy but got "${value}"`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy but got "${value}"`);
  }
}

function assertDeepEqual(actual, expected, message) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`${message}:\n  expected: ${b}\n  got:      ${a}`);
  }
}

// Reset before all tests
tutorialCompletionRewardService.reset();
questService.reset();
tutorialQuestService.reset();

console.log('\nTutorial Completion Reward Service Tests');
console.log('=========================================');

// ---- Constants ----
console.log('\n  Constants');

test('REWARD_EVENTS has REWARD_GRANTED', () => {
  assertTrue(tutorialCompletionRewardService.REWARD_EVENTS.REWARD_GRANTED, 'REWARD_GRANTED event exists');
});

test('REWARD_EVENTS has REWARD_RESET', () => {
  assertTrue(tutorialCompletionRewardService.REWARD_EVENTS.REWARD_RESET, 'REWARD_RESET event exists');
});

test('REWARD_RESULTS has SUCCESS', () => {
  assertEqual(tutorialCompletionRewardService.REWARD_RESULTS.SUCCESS, 'success', 'SUCCESS result code');
});

test('REWARD_RESULTS has ALREADY_CLAIMED', () => {
  assertTrue(tutorialCompletionRewardService.REWARD_RESULTS.ALREADY_CLAIMED, 'ALREADY_CLAIMED result code');
});

test('REWARD_RESULTS has TUTORIAL_NOT_COMPLETE', () => {
  assertTrue(tutorialCompletionRewardService.REWARD_RESULTS.TUTORIAL_NOT_COMPLETE, 'TUTORIAL_NOT_COMPLETE result code');
});

test('REWARD_RESULTS has INVALID_CHARACTER', () => {
  assertTrue(tutorialCompletionRewardService.REWARD_RESULTS.INVALID_CHARACTER, 'INVALID_CHARACTER result code');
});

// ---- Default reward config ----
console.log('\n  Default Reward Config');

test('DEFAULT_REWARD_CONFIG has experience > 0', () => {
  assertTrue(tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.experience > 0, 'experience is positive');
});

test('DEFAULT_REWARD_CONFIG has currency with silver', () => {
  assertTrue(tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.currency.silver > 0, 'silver reward exists');
});

test('DEFAULT_REWARD_CONFIG has items array', () => {
  assertTrue(Array.isArray(tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.items), 'items is array');
});

test('DEFAULT_REWARD_CONFIG has a title', () => {
  assertTrue(typeof tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.title === 'string' &&
    tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.title.length > 0, 'title is non-empty string');
});

test('getRewardConfig returns copy of default config', () => {
  const config = tutorialCompletionRewardService.getRewardConfig();
  assertEqual(config.experience, tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.experience, 'experience matches');
  assertEqual(config.title, tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.title, 'title matches');
});

test('getRewardConfig returns a copy, not the same reference', () => {
  const c1 = tutorialCompletionRewardService.getRewardConfig();
  const c2 = tutorialCompletionRewardService.getRewardConfig();
  assertTrue(c1 !== c2, 'returns different objects each call');
});

// ---- hasClaimedReward ----
console.log('\n  hasClaimedReward');

test('returns false for unclaimed character', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(1), 'unclaimed returns false');
});

test('returns false for invalid characterId (0)', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(0), 'zero returns false');
});

test('returns false for invalid characterId (negative)', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(-5), 'negative returns false');
});

test('returns false for invalid characterId (string)', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward('1'), 'string returns false');
});

test('returns false for invalid characterId (float)', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(1.5), 'float returns false');
});

test('returns false for null/undefined', () => {
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(null), 'null returns false');
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(undefined), 'undefined returns false');
});

// ---- grantCompletionReward - validation ----
console.log('\n  grantCompletionReward - validation');

test('returns INVALID_CHARACTER for non-integer characterId', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward('abc');
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.INVALID_CHARACTER, 'result code');
});

test('returns INVALID_CHARACTER for zero', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward(0);
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.INVALID_CHARACTER, 'result code');
});

test('returns INVALID_CHARACTER for negative', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward(-1);
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.INVALID_CHARACTER, 'result code');
});

test('returns INVALID_CHARACTER for float', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward(1.5);
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.INVALID_CHARACTER, 'result code');
});

// ---- grantCompletionReward - tutorial not complete ----
console.log('\n  grantCompletionReward - tutorial not complete');

test('returns TUTORIAL_NOT_COMPLETE when completedQuestIds is empty and tutorial chain is registered', () => {
  tutorialCompletionRewardService.reset();
  questService.reset();
  tutorialQuestService.reset();
  tutorialQuestService.initializeTutorialChain();

  const r = tutorialCompletionRewardService.grantCompletionReward(10, { completedQuestIds: [] });
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.TUTORIAL_NOT_COMPLETE, 'result code');
});

test('returns TUTORIAL_NOT_COMPLETE when only some steps complete', () => {
  const stepIds = tutorialQuestService.getTutorialStepIds();
  const partial = [stepIds[0], stepIds[1]]; // only first 2 of 5 steps

  const r = tutorialCompletionRewardService.grantCompletionReward(11, { completedQuestIds: partial });
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.TUTORIAL_NOT_COMPLETE, 'result code');
});

// ---- grantCompletionReward - success ----
console.log('\n  grantCompletionReward - success');

test('grants reward when all tutorial steps are complete', () => {
  const stepIds = tutorialQuestService.getTutorialStepIds();
  const r = tutorialCompletionRewardService.grantCompletionReward(20, { completedQuestIds: stepIds });
  assertTrue(r.success, 'success is true');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.SUCCESS, 'result code');
  assertEqual(r.characterId, 20, 'characterId returned');
});

test('granted reward includes expected fields', () => {
  const stepIds = tutorialQuestService.getTutorialStepIds();
  const r = tutorialCompletionRewardService.grantCompletionReward(21, { completedQuestIds: stepIds });
  assertTrue(r.success, 'success is true');
  assertTrue(typeof r.reward === 'object', 'reward is object');
  assertTrue(r.reward.experience > 0, 'reward has experience');
  assertTrue(typeof r.reward.currency === 'object', 'reward has currency');
  assertTrue(Array.isArray(r.reward.items), 'reward has items array');
  assertTrue(typeof r.reward.title === 'string', 'reward has title');
});

test('character marked as claimed after successful grant', () => {
  assertTrue(tutorialCompletionRewardService.hasClaimedReward(20), 'character 20 is claimed');
  assertTrue(tutorialCompletionRewardService.hasClaimedReward(21), 'character 21 is claimed');
});

test('skipCompletionCheck grants reward without checking tutorial status', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward(30, {
    completedQuestIds: [],
    skipCompletionCheck: true
  });
  assertTrue(r.success, 'success is true');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.SUCCESS, 'result code');
});

test('grants reward with no completedQuestIds (check skipped by omission)', () => {
  // No completedQuestIds provided and not skipCompletionCheck -> check is skipped silently
  const r = tutorialCompletionRewardService.grantCompletionReward(40);
  assertTrue(r.success, 'success when no completedQuestIds provided');
});

// ---- grantCompletionReward - already claimed ----
console.log('\n  grantCompletionReward - already claimed');

test('returns ALREADY_CLAIMED on second grant attempt', () => {
  const stepIds = tutorialQuestService.getTutorialStepIds();
  // character 20 was already granted above
  const r = tutorialCompletionRewardService.grantCompletionReward(20, { completedQuestIds: stepIds });
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.ALREADY_CLAIMED, 'result code');
  assertEqual(r.characterId, 20, 'characterId returned');
});

test('returns ALREADY_CLAIMED even with skipCompletionCheck', () => {
  const r = tutorialCompletionRewardService.grantCompletionReward(20, { skipCompletionCheck: true });
  assertFalse(r.success, 'success is false');
  assertEqual(r.result, tutorialCompletionRewardService.REWARD_RESULTS.ALREADY_CLAIMED, 'result code');
});

// ---- getClaimedCount / getClaimedCharacterIds ----
console.log('\n  getClaimedCount and getClaimedCharacterIds');

test('getClaimedCount returns correct count', () => {
  // characters 20, 21, 30, 40 have been claimed
  const count = tutorialCompletionRewardService.getClaimedCount();
  assertEqual(count, 4, 'count is 4');
});

test('getClaimedCharacterIds includes claimed characters', () => {
  const ids = tutorialCompletionRewardService.getClaimedCharacterIds();
  assertTrue(ids.includes(20), 'includes 20');
  assertTrue(ids.includes(21), 'includes 21');
  assertTrue(ids.includes(30), 'includes 30');
  assertTrue(ids.includes(40), 'includes 40');
});

test('getClaimedCharacterIds does not include unclaimed characters', () => {
  const ids = tutorialCompletionRewardService.getClaimedCharacterIds();
  assertFalse(ids.includes(99), 'does not include 99');
});

// ---- resetClaim ----
console.log('\n  resetClaim');

test('resetClaim removes character from claimed set', () => {
  tutorialCompletionRewardService.resetClaim(20);
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(20), 'no longer claimed');
});

test('resetClaim allows re-granting reward', () => {
  const stepIds = tutorialQuestService.getTutorialStepIds();
  const r = tutorialCompletionRewardService.grantCompletionReward(20, { completedQuestIds: stepIds });
  assertTrue(r.success, 'can grant again after reset');
});

test('resetClaim returns error for invalid characterId', () => {
  const r = tutorialCompletionRewardService.resetClaim(0);
  assertFalse(r.success, 'failure for invalid id');
});

test('resetClaim returns success for unclaimed character (idempotent)', () => {
  const r = tutorialCompletionRewardService.resetClaim(999);
  assertTrue(r.success, 'succeeds even if not claimed');
});

// ---- configure ----
console.log('\n  configure');

test('configure updates experience', () => {
  const r = tutorialCompletionRewardService.configure({ experience: 1000 });
  assertTrue(r.success, 'success');
  assertEqual(r.config.experience, 1000, 'experience updated');
});

test('configure updates title', () => {
  const r = tutorialCompletionRewardService.configure({ title: 'Master Graduate' });
  assertTrue(r.success, 'success');
  assertEqual(r.config.title, 'Master Graduate', 'title updated');
});

test('configure updates items', () => {
  const newItems = [{ itemId: 'special_pack', name: 'Special Pack', quantity: 2 }];
  const r = tutorialCompletionRewardService.configure({ items: newItems });
  assertTrue(r.success, 'success');
  assertEqual(r.config.items.length, 1, 'items updated');
  assertEqual(r.config.items[0].itemId, 'special_pack', 'item itemId updated');
});

test('configure rejects invalid experience (negative)', () => {
  const r = tutorialCompletionRewardService.configure({ experience: -100 });
  assertFalse(r.success, 'failure');
  assertTrue(typeof r.error === 'string', 'error message provided');
});

test('configure rejects non-array items', () => {
  const r = tutorialCompletionRewardService.configure({ items: 'not-array' });
  assertFalse(r.success, 'failure');
});

test('configure rejects non-string title', () => {
  const r = tutorialCompletionRewardService.configure({ title: 42 });
  assertFalse(r.success, 'failure');
});

test('configure rejects non-object currency', () => {
  const r = tutorialCompletionRewardService.configure({ currency: 'invalid' });
  assertFalse(r.success, 'failure');
});

test('configure rejects null/non-object config', () => {
  const r = tutorialCompletionRewardService.configure(null);
  assertFalse(r.success, 'failure for null');
});

// ---- Events ----
console.log('\n  Events');

test('emits REWARD_GRANTED event on successful grant', () => {
  tutorialCompletionRewardService.reset();
  questService.reset();
  tutorialQuestService.reset();
  tutorialQuestService.initializeTutorialChain();

  let eventFired = false;
  let eventData = null;
  tutorialCompletionRewardService.on(tutorialCompletionRewardService.REWARD_EVENTS.REWARD_GRANTED, (data) => {
    eventFired = true;
    eventData = data;
  });

  const stepIds = tutorialQuestService.getTutorialStepIds();
  tutorialCompletionRewardService.grantCompletionReward(50, { completedQuestIds: stepIds });

  assertTrue(eventFired, 'REWARD_GRANTED event fired');
  assertEqual(eventData.characterId, 50, 'event has correct characterId');
  assertTrue(typeof eventData.reward === 'object', 'event has reward object');
});

test('emits REWARD_RESET event on resetClaim', () => {
  let eventFired = false;
  let eventData = null;
  tutorialCompletionRewardService.on(tutorialCompletionRewardService.REWARD_EVENTS.REWARD_RESET, (data) => {
    eventFired = true;
    eventData = data;
  });

  tutorialCompletionRewardService.resetClaim(50);
  assertTrue(eventFired, 'REWARD_RESET event fired');
  assertEqual(eventData.characterId, 50, 'event has correct characterId');
});

test('REWARD_GRANTED not emitted when grant fails', () => {
  tutorialCompletionRewardService.reset();
  questService.reset();
  tutorialQuestService.reset();
  tutorialQuestService.initializeTutorialChain();

  let eventFired = false;
  tutorialCompletionRewardService.on(tutorialCompletionRewardService.REWARD_EVENTS.REWARD_GRANTED, () => {
    eventFired = true;
  });

  // Invalid character
  tutorialCompletionRewardService.grantCompletionReward(0);
  assertFalse(eventFired, 'event not fired for invalid character');

  // Tutorial not complete
  tutorialCompletionRewardService.grantCompletionReward(60, { completedQuestIds: [] });
  assertFalse(eventFired, 'event not fired when tutorial not complete');
});

// ---- formatCompletionReward ----
console.log('\n  formatCompletionReward');

test('formatCompletionReward returns non-empty string', () => {
  const config = tutorialCompletionRewardService.getRewardConfig();
  const text = tutorialCompletionRewardService.formatCompletionReward(config);
  assertTrue(typeof text === 'string' && text.length > 0, 'returns non-empty string');
});

test('formatCompletionReward includes title in output', () => {
  const config = tutorialCompletionRewardService.getRewardConfig();
  const text = tutorialCompletionRewardService.formatCompletionReward(config);
  assertTrue(text.includes(config.title), 'output includes title');
});

test('formatCompletionReward includes experience in output', () => {
  const config = tutorialCompletionRewardService.getRewardConfig();
  const text = tutorialCompletionRewardService.formatCompletionReward(config);
  assertTrue(text.includes(String(config.experience)), 'output includes experience value');
});

test('formatCompletionReward handles null gracefully', () => {
  const text = tutorialCompletionRewardService.formatCompletionReward(null);
  assertEqual(text, '', 'returns empty string for null');
});

// ---- reset ----
console.log('\n  reset');

test('reset clears all claimed rewards', () => {
  tutorialCompletionRewardService.reset();
  questService.reset();
  tutorialQuestService.reset();
  tutorialQuestService.initializeTutorialChain();

  const stepIds = tutorialQuestService.getTutorialStepIds();
  tutorialCompletionRewardService.grantCompletionReward(100, { completedQuestIds: stepIds });
  assertTrue(tutorialCompletionRewardService.hasClaimedReward(100), 'claimed before reset');

  tutorialCompletionRewardService.reset();
  assertFalse(tutorialCompletionRewardService.hasClaimedReward(100), 'not claimed after reset');
  assertEqual(tutorialCompletionRewardService.getClaimedCount(), 0, 'count is 0 after reset');
});

test('reset restores default reward config', () => {
  tutorialCompletionRewardService.configure({ experience: 9999, title: 'Changed Title' });
  tutorialCompletionRewardService.reset();
  const config = tutorialCompletionRewardService.getRewardConfig();
  assertEqual(config.experience, tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.experience, 'experience restored');
  assertEqual(config.title, tutorialCompletionRewardService.DEFAULT_REWARD_CONFIG.title, 'title restored');
});

// ---- Summary ----
console.log(`\n  Results: ${testsPassed} passed, ${testsFailed} failed`);
if (testsFailed > 0) {
  process.exit(1);
}
