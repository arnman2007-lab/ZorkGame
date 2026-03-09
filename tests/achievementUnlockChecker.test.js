/**
 * Tests for Achievement Unlock Checker
 */

const {
  UNLOCK_RESULT,
  REQUIREMENT_TYPES,
  UNLOCK_EVENTS,
  on,
  off,
  registerAchievement,
  getAchievement,
  checkAchievementRequirements,
  checkRequirements,
  evaluateRequirement,
  isAchievementUnlocked,
  unlockAchievement,
  checkAndUnlockAll,
  updateAchievementProgress,
  getAchievementProgress,
  getUnlockedAchievements,
  reset
} = require('../server/services/achievementUnlockChecker');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ============================================
// Setup helpers
// ============================================

function makeAchievement(id, requirements = null) {
  return {
    id,
    name: `Achievement ${id}`,
    category: 'combat',
    points: 10,
    requirements_json: requirements
  };
}

// ============================================
// Tests
// ============================================

// --- Constants ---
console.log('\n--- Constants ---');
assert(typeof UNLOCK_RESULT === 'object', 'UNLOCK_RESULT is exported');
assert(typeof REQUIREMENT_TYPES === 'object', 'REQUIREMENT_TYPES is exported');
assert(typeof UNLOCK_EVENTS === 'object', 'UNLOCK_EVENTS is exported');
assert(UNLOCK_RESULT.UNLOCKED === 'unlocked', 'UNLOCKED constant correct');
assert(UNLOCK_RESULT.ALREADY_UNLOCKED === 'already_unlocked', 'ALREADY_UNLOCKED constant correct');
assert(UNLOCK_RESULT.NOT_MET === 'not_met', 'NOT_MET constant correct');
assert(REQUIREMENT_TYPES.LEVEL === 'level', 'LEVEL requirement type correct');
assert(REQUIREMENT_TYPES.KILLS === 'kills', 'KILLS requirement type correct');

// --- evaluateRequirement ---
console.log('\n--- evaluateRequirement ---');
reset();

const levelReq = evaluateRequirement({ type: 'level', value: 10 }, { level: 15 });
assert(levelReq.met === true, 'Level requirement met when above threshold');
assertEqual(levelReq.current, 15, 'Level current is 15');
assertEqual(levelReq.required, 10, 'Level required is 10');

const levelReqFail = evaluateRequirement({ type: 'level', value: 20 }, { level: 10 });
assert(levelReqFail.met === false, 'Level requirement not met when below threshold');

const killsReq = evaluateRequirement({ type: 'kills', value: 100 }, { kills: 50 });
assert(killsReq.met === false, 'Kills requirement not met');

const killsReqMet = evaluateRequirement({ type: 'kills', value: 50 }, { kills: 50 });
assert(killsReqMet.met === true, 'Kills requirement met at exact threshold');

const unknownReq = evaluateRequirement({ type: 'unknown_type', value: 5 }, { level: 99 });
assert(unknownReq.met === false, 'Unknown requirement type returns not met');

const questsReq = evaluateRequirement({ type: 'quests_completed', value: 5 }, { questsCompleted: 7 });
assert(questsReq.met === true, 'quests_completed requirement met');

const craftsReq = evaluateRequirement({ type: 'items_crafted', value: 20 }, { itemsCrafted: 10 });
assert(craftsReq.met === false, 'items_crafted requirement not met');

const goldReq = evaluateRequirement({ type: 'gold_earned', value: 1000 }, { goldEarned: 1500 });
assert(goldReq.met === true, 'gold_earned requirement met');

const deathsReq = evaluateRequirement({ type: 'deaths', value: 0 }, { deaths: 0 });
assert(deathsReq.met === true, 'deaths requirement met at 0');

// --- checkRequirements ---
console.log('\n--- checkRequirements ---');

const noReqs = checkRequirements(null, { level: 1 });
assert(noReqs.allMet === true, 'Null requirements always met');
assertEqual(noReqs.results, [], 'Empty results for null requirements');

const emptyReqs = checkRequirements([], { level: 1 });
assert(emptyReqs.allMet === true, 'Empty requirements array always met');

const multiReqs = checkRequirements(
  [{ type: 'level', value: 5 }, { type: 'kills', value: 10 }],
  { level: 10, kills: 15 }
);
assert(multiReqs.allMet === true, 'All requirements met with qualifying stats');
assertEqual(multiReqs.results.length, 2, 'Two requirement results returned');

const partialReqs = checkRequirements(
  [{ type: 'level', value: 5 }, { type: 'kills', value: 100 }],
  { level: 10, kills: 5 }
);
assert(partialReqs.allMet === false, 'Not all met when one requirement fails');

// --- registerAchievement / getAchievement ---
console.log('\n--- registerAchievement / getAchievement ---');
reset();

registerAchievement(makeAchievement(1));
const fetched = getAchievement(1);
assert(fetched !== null, 'Registered achievement can be retrieved');
assertEqual(fetched.name, 'Achievement 1', 'Achievement name correct');

assert(getAchievement(999) === null, 'Unknown achievement returns null');

registerAchievement(null); // should not throw
registerAchievement({ name: 'no id' }); // should not throw

// --- isAchievementUnlocked ---
console.log('\n--- isAchievementUnlocked ---');
reset();

assert(isAchievementUnlocked(1, 1) === false, 'Not unlocked by default');
assert(isAchievementUnlocked(-1, 1) === false, 'Invalid character id returns false');

// --- checkAchievementRequirements ---
console.log('\n--- checkAchievementRequirements ---');
reset();

registerAchievement(makeAchievement(10, [{ type: 'level', value: 5 }]));

const invalidChar = checkAchievementRequirements(-1, 10, { level: 10 });
assert(invalidChar.errorCode === UNLOCK_RESULT.INVALID_CHARACTER, 'Invalid character id rejected');

const invalidAch = checkAchievementRequirements(1, null, { level: 10 });
assert(invalidAch.errorCode === UNLOCK_RESULT.INVALID_ACHIEVEMENT, 'Null achievement id rejected');

const canUnlock = checkAchievementRequirements(1, 10, { level: 10 });
assert(canUnlock.canUnlock === true, 'Can unlock when level met');
assert(canUnlock.alreadyUnlocked === false, 'Not already unlocked');

const cantUnlock = checkAchievementRequirements(1, 10, { level: 3 });
assert(cantUnlock.canUnlock === false, 'Cannot unlock when level not met');

// Achievement with no definition (still works, no requirements = always met)
registerAchievement(makeAchievement(11, null));
const noReqAch = checkAchievementRequirements(1, 11, {});
assert(noReqAch.canUnlock === true, 'Achievement with null requirements is always unlockable');

// --- unlockAchievement ---
console.log('\n--- unlockAchievement ---');
reset();

registerAchievement(makeAchievement(20, [{ type: 'level', value: 5 }]));

const badCharUnlock = unlockAchievement(0, 20, { level: 10 });
assert(badCharUnlock.success === false, 'Invalid character cannot unlock');
assert(badCharUnlock.result === UNLOCK_RESULT.INVALID_CHARACTER, 'Correct error code');

const notMetUnlock = unlockAchievement(1, 20, { level: 2 });
assert(notMetUnlock.success === false, 'Cannot unlock if requirements not met');
assert(notMetUnlock.result === UNLOCK_RESULT.NOT_MET, 'NOT_MET result code');

const successUnlock = unlockAchievement(1, 20, { level: 10 });
assert(successUnlock.success === true, 'Achievement unlocked successfully');
assert(successUnlock.result === UNLOCK_RESULT.UNLOCKED, 'UNLOCKED result code');
assertEqual(successUnlock.achievementId, 20, 'Achievement id correct');
assert(typeof successUnlock.message === 'string', 'Unlock message provided');

assert(isAchievementUnlocked(1, 20) === true, 'Achievement now marked as unlocked');

const doubleUnlock = unlockAchievement(1, 20, { level: 10 });
assert(doubleUnlock.success === false, 'Cannot unlock again');
assert(doubleUnlock.result === UNLOCK_RESULT.ALREADY_UNLOCKED, 'ALREADY_UNLOCKED result code');

// --- checkAchievementRequirements after unlock ---
console.log('\n--- checkAchievementRequirements after unlock ---');
const alreadyUnlocked = checkAchievementRequirements(1, 20, { level: 10 });
assert(alreadyUnlocked.alreadyUnlocked === true, 'Returns alreadyUnlocked=true after unlock');
assert(alreadyUnlocked.canUnlock === false, 'canUnlock=false when already unlocked');

// --- updateAchievementProgress ---
console.log('\n--- updateAchievementProgress ---');
reset();

const progressResult = updateAchievementProgress(1, 30, { kills: 5 });
assert(progressResult.success === true, 'Progress update succeeds');
assert(progressResult.result === UNLOCK_RESULT.PROGRESS_UPDATED, 'PROGRESS_UPDATED result code');
assertEqual(progressResult.progress.kills, 5, 'Progress kills stored');

const progressResult2 = updateAchievementProgress(1, 30, { kills: 10, deaths: 2 });
assert(progressResult2.success === true, 'Progress update merge succeeds');
assertEqual(progressResult2.progress.kills, 10, 'Kills updated to 10');
assertEqual(progressResult2.progress.deaths, 2, 'Deaths added');

const invalidProgress = updateAchievementProgress(-1, 30, { kills: 5 });
assert(invalidProgress.success === false, 'Invalid character rejects progress update');

// --- getAchievementProgress ---
console.log('\n--- getAchievementProgress ---');
const progFetch = getAchievementProgress(1, 30);
assert(progFetch.found === true, 'Progress found');
assertEqual(progFetch.progress.kills, 10, 'Progress kills correct');
assert(progFetch.unlockedAt === null, 'Not yet unlocked');

const notFoundProg = getAchievementProgress(1, 99);
assert(notFoundProg.found === false, 'Progress not found for unknown achievement');

const invalidCharProg = getAchievementProgress(-1, 30);
assert(invalidCharProg.found === false, 'Invalid character returns not found');

// --- checkAndUnlockAll ---
console.log('\n--- checkAndUnlockAll ---');
reset();

registerAchievement(makeAchievement(40, [{ type: 'level', value: 5 }]));
registerAchievement(makeAchievement(41, [{ type: 'kills', value: 100 }]));
registerAchievement(makeAchievement(42, null)); // no requirements

const unlockAllResult = checkAndUnlockAll(1, { level: 10, kills: 50 });
assert(unlockAllResult.success === true, 'checkAndUnlockAll succeeds');
assert(Array.isArray(unlockAllResult.newlyUnlocked), 'newlyUnlocked is array');

// Achievement 40 (level 10 >= 5) and 42 (no requirements) should unlock
// Achievement 41 (kills 50 < 100) should not
assert(unlockAllResult.newlyUnlocked.length === 2, 'Two achievements unlocked');
assert(isAchievementUnlocked(1, 40) === true, 'Achievement 40 unlocked');
assert(isAchievementUnlocked(1, 41) === false, 'Achievement 41 not unlocked');
assert(isAchievementUnlocked(1, 42) === true, 'Achievement 42 unlocked');

// Run again - none should unlock again
const unlockAllResult2 = checkAndUnlockAll(1, { level: 10, kills: 200 });
assert(unlockAllResult2.newlyUnlocked.length === 1, 'Only achievement 41 now unlocked');

const invalidCharAll = checkAndUnlockAll(0, { level: 10 });
assert(invalidCharAll.success === false, 'Invalid character rejected in checkAndUnlockAll');

// --- getUnlockedAchievements ---
console.log('\n--- getUnlockedAchievements ---');
reset();

registerAchievement(makeAchievement(50, [{ type: 'level', value: 1 }]));
registerAchievement(makeAchievement(51, [{ type: 'level', value: 1 }]));

unlockAchievement(1, 50, { level: 1 });
unlockAchievement(1, 51, { level: 1 });

const unlocked = getUnlockedAchievements(1);
assert(unlocked.success === true, 'getUnlockedAchievements succeeds');
assertEqual(unlocked.achievements.length, 2, 'Two unlocked achievements returned');
assert(unlocked.achievements[0].unlockedAt instanceof Date, 'unlockedAt is a Date');

const emptyUnlocked = getUnlockedAchievements(99);
assert(emptyUnlocked.success === true, 'getUnlockedAchievements for unknown character succeeds');
assertEqual(emptyUnlocked.achievements.length, 0, 'Empty array for unknown character');

const invalidCharUnlocked = getUnlockedAchievements(-1);
assert(invalidCharUnlocked.success === false, 'Invalid character rejected');

// --- Events ---
console.log('\n--- Events ---');
reset();

registerAchievement(makeAchievement(60, null));

let unlockEventFired = false;
let progressEventFired = false;

const unlockListener = (data) => {
  unlockEventFired = true;
  assert(data.characterId === 1, 'Unlock event has characterId');
  assert(data.achievementId === 60, 'Unlock event has achievementId');
};
const progressListener = () => { progressEventFired = true; };

on(UNLOCK_EVENTS.ACHIEVEMENT_UNLOCKED, unlockListener);
on(UNLOCK_EVENTS.PROGRESS_UPDATED, progressListener);

unlockAchievement(1, 60, {});
assert(unlockEventFired === true, 'ACHIEVEMENT_UNLOCKED event fired');

updateAchievementProgress(1, 61, { kills: 5 });
assert(progressEventFired === true, 'PROGRESS_UPDATED event fired');

off(UNLOCK_EVENTS.ACHIEVEMENT_UNLOCKED, unlockListener);
off(UNLOCK_EVENTS.PROGRESS_UPDATED, progressListener);

// --- Different characters are independent ---
console.log('\n--- Character independence ---');
reset();

registerAchievement(makeAchievement(70, [{ type: 'level', value: 1 }]));
unlockAchievement(1, 70, { level: 1 });

assert(isAchievementUnlocked(1, 70) === true, 'Character 1 has unlocked');
assert(isAchievementUnlocked(2, 70) === false, 'Character 2 has not unlocked');

// ============================================
// Summary
// ============================================

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
