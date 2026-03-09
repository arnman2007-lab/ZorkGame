/**
 * Tests for Achievement Point Service
 */

const {
  POINT_TIERS,
  EVENTS,
  on,
  off,
  awardPoints,
  deductPoints,
  getTotalPoints,
  getPointTier,
  getRankAmong,
  handleAchievementUnlock,
  getLeaderboard,
  reset
} = require('../server/services/achievementPointService');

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
// Constants
// ============================================

function testConstants() {
  console.log('\n--- Constants ---');
  reset();

  assert(Array.isArray(POINT_TIERS), 'POINT_TIERS is an array');
  assert(POINT_TIERS.length > 0, 'POINT_TIERS has entries');
  assert(POINT_TIERS.every(t => typeof t.name === 'string' && typeof t.minPoints === 'number'), 'Each tier has name and minPoints');

  const tierNames = POINT_TIERS.map(t => t.name);
  assert(tierNames.includes('Bronze'),   'Bronze tier exists');
  assert(tierNames.includes('Silver'),   'Silver tier exists');
  assert(tierNames.includes('Gold'),     'Gold tier exists');
  assert(tierNames.includes('Platinum'), 'Platinum tier exists');
  assert(tierNames.includes('Diamond'),  'Diamond tier exists');
  assert(tierNames.includes('Unranked'), 'Unranked tier exists');

  assert(typeof EVENTS.POINTS_AWARDED === 'string',  'EVENTS.POINTS_AWARDED defined');
  assert(typeof EVENTS.POINTS_DEDUCTED === 'string', 'EVENTS.POINTS_DEDUCTED defined');
}

// ============================================
// awardPoints
// ============================================

function testAwardPoints() {
  console.log('\n--- awardPoints ---');
  reset();

  // Invalid character id
  let r = awardPoints(0, 10);
  assert(r.success === false, 'awardPoints: invalid characterId returns failure');
  assertEqual(r.error, 'invalid_character', 'awardPoints: invalid characterId error code');

  r = awardPoints(-1, 10);
  assert(r.success === false, 'awardPoints: negative characterId returns failure');

  r = awardPoints('abc', 10);
  assert(r.success === false, 'awardPoints: string characterId returns failure');

  // Invalid points
  r = awardPoints(1, 0);
  assert(r.success === false, 'awardPoints: zero points returns failure');
  assertEqual(r.error, 'invalid_points', 'awardPoints: zero points error code');

  r = awardPoints(1, -5);
  assert(r.success === false, 'awardPoints: negative points returns failure');

  r = awardPoints(1, 1.5);
  assert(r.success === false, 'awardPoints: float points returns failure');

  r = awardPoints(1, 'ten');
  assert(r.success === false, 'awardPoints: string points returns failure');

  // Valid awards
  r = awardPoints(1, 10);
  assert(r.success === true, 'awardPoints: valid award succeeds');
  assertEqual(r.totalPoints, 10, 'awardPoints: first award totalPoints = 10');

  r = awardPoints(1, 15);
  assertEqual(r.totalPoints, 25, 'awardPoints: second award accumulates (10+15=25)');

  // Different character
  r = awardPoints(2, 5);
  assert(r.success === true, 'awardPoints: different character has independent total');
  assertEqual(r.totalPoints, 5, 'awardPoints: character 2 totalPoints = 5');

  // Character 1 unchanged
  const check = getTotalPoints(1);
  assertEqual(check.totalPoints, 25, 'awardPoints: character 1 unaffected by character 2 award');
}

// ============================================
// deductPoints
// ============================================

function testDeductPoints() {
  console.log('\n--- deductPoints ---');
  reset();

  // Invalid inputs
  let r = deductPoints(0, 10);
  assert(r.success === false, 'deductPoints: invalid characterId fails');

  r = deductPoints(1, 0);
  assert(r.success === false, 'deductPoints: zero points fails');

  r = deductPoints(1, -10);
  assert(r.success === false, 'deductPoints: negative points fails');

  // Award then deduct
  awardPoints(1, 50);

  r = deductPoints(1, 20);
  assert(r.success === true, 'deductPoints: valid deduct succeeds');
  assertEqual(r.totalPoints, 30, 'deductPoints: 50 - 20 = 30');

  // Deduct more than available (floors at 0)
  r = deductPoints(1, 100);
  assert(r.success === true, 'deductPoints: over-deduct succeeds (floors at 0)');
  assertEqual(r.totalPoints, 0, 'deductPoints: floors at 0');

  // Deduct from zero
  r = deductPoints(1, 5);
  assert(r.success === true, 'deductPoints: deducting from 0 succeeds');
  assertEqual(r.totalPoints, 0, 'deductPoints: stays at 0');
}

// ============================================
// getTotalPoints
// ============================================

function testGetTotalPoints() {
  console.log('\n--- getTotalPoints ---');
  reset();

  // Invalid character
  let r = getTotalPoints(0);
  assert(r.success === false, 'getTotalPoints: invalid characterId fails');

  // Character with no points returns 0
  r = getTotalPoints(99);
  assert(r.success === true, 'getTotalPoints: character with no points succeeds');
  assertEqual(r.totalPoints, 0, 'getTotalPoints: no points = 0');

  // Award then check
  awardPoints(5, 100);
  r = getTotalPoints(5);
  assert(r.success === true, 'getTotalPoints: after award succeeds');
  assertEqual(r.totalPoints, 100, 'getTotalPoints: returns 100');
}

// ============================================
// getPointTier
// ============================================

function testGetPointTier() {
  console.log('\n--- getPointTier ---');
  reset();

  // Invalid character
  let r = getPointTier(0);
  assert(r.success === false, 'getPointTier: invalid characterId fails');

  // 0 points = Unranked
  r = getPointTier(1);
  assert(r.success === true, 'getPointTier: 0 points succeeds');
  assertEqual(r.tier, 'Unranked', 'getPointTier: 0 points = Unranked');

  // Bronze: >= 25
  awardPoints(1, 25);
  r = getPointTier(1);
  assertEqual(r.tier, 'Bronze', 'getPointTier: 25 points = Bronze');

  // Silver: >= 100
  awardPoints(1, 75); // total = 100
  r = getPointTier(1);
  assertEqual(r.tier, 'Silver', 'getPointTier: 100 points = Silver');

  // Gold: >= 250
  awardPoints(1, 150); // total = 250
  r = getPointTier(1);
  assertEqual(r.tier, 'Gold', 'getPointTier: 250 points = Gold');

  // Platinum: >= 500
  awardPoints(1, 250); // total = 500
  r = getPointTier(1);
  assertEqual(r.tier, 'Platinum', 'getPointTier: 500 points = Platinum');

  // Diamond: >= 1000
  awardPoints(1, 500); // total = 1000
  r = getPointTier(1);
  assertEqual(r.tier, 'Diamond', 'getPointTier: 1000 points = Diamond');

  // totalPoints included in result
  assert(typeof r.totalPoints === 'number', 'getPointTier: includes totalPoints');
}

// ============================================
// getRankAmong
// ============================================

function testGetRankAmong() {
  console.log('\n--- getRankAmong ---');
  reset();

  // Invalid character
  let r = getRankAmong(0, [1, 2]);
  assert(r.success === false, 'getRankAmong: invalid characterId fails');

  // Invalid allCharacterIds
  r = getRankAmong(1, null);
  assert(r.success === false, 'getRankAmong: null allCharacterIds fails');

  // Rank 1 when alone
  awardPoints(1, 50);
  r = getRankAmong(1, [1]);
  assert(r.success === true, 'getRankAmong: solo character succeeds');
  assertEqual(r.rank, 1, 'getRankAmong: rank 1 when alone');

  // Rank among others
  awardPoints(2, 100); // 2nd place
  awardPoints(3, 200); // 1st place

  r = getRankAmong(1, [1, 2, 3]); // char 1 has 50 pts → rank 3
  assertEqual(r.rank, 3, 'getRankAmong: 50 pts among [50,100,200] = rank 3');

  r = getRankAmong(2, [1, 2, 3]); // 100 pts → rank 2
  assertEqual(r.rank, 2, 'getRankAmong: 100 pts among [50,100,200] = rank 2');

  r = getRankAmong(3, [1, 2, 3]); // 200 pts → rank 1
  assertEqual(r.rank, 1, 'getRankAmong: 200 pts among [50,100,200] = rank 1');

  // totalCharacters
  assertEqual(r.totalCharacters, 3, 'getRankAmong: totalCharacters = 3');

  // Unknown characters treated as 0
  r = getRankAmong(1, [1, 999]); // 999 has 0 pts, char 1 has 50
  assertEqual(r.rank, 1, 'getRankAmong: unknown character has 0 pts');
}

// ============================================
// handleAchievementUnlock
// ============================================

function testHandleAchievementUnlock() {
  console.log('\n--- handleAchievementUnlock ---');
  reset();

  // Invalid event
  let r = handleAchievementUnlock(null, () => null);
  assert(r.success === false, 'handleAchievementUnlock: null event fails');

  r = handleAchievementUnlock({ characterId: 0, achievementId: 'ach1' }, () => null);
  assert(r.success === false, 'handleAchievementUnlock: invalid characterId fails');

  // Achievement not found (null from getter) — awards 0
  r = handleAchievementUnlock({ characterId: 1, achievementId: 'ach1' }, () => null);
  assert(r.success === true, 'handleAchievementUnlock: missing achievement succeeds');
  assertEqual(r.pointsAwarded, 0, 'handleAchievementUnlock: missing achievement awards 0');

  // Achievement with no points field
  r = handleAchievementUnlock({ characterId: 1, achievementId: 'ach1' }, () => ({ id: 'ach1', name: 'Test' }));
  assertEqual(r.pointsAwarded, 0, 'handleAchievementUnlock: achievement with no points awards 0');

  // Achievement with 0 points
  r = handleAchievementUnlock({ characterId: 1, achievementId: 'ach1' }, () => ({ id: 'ach1', points: 0 }));
  assertEqual(r.pointsAwarded, 0, 'handleAchievementUnlock: achievement with 0 points awards 0');

  // Achievement with valid points
  r = handleAchievementUnlock({ characterId: 1, achievementId: 'ach1' }, () => ({ id: 'ach1', name: 'First Kill', points: 25 }));
  assert(r.success === true, 'handleAchievementUnlock: awards points on valid achievement');
  assertEqual(r.pointsAwarded, 25, 'handleAchievementUnlock: pointsAwarded = 25');
  assertEqual(r.totalPoints, 25, 'handleAchievementUnlock: totalPoints = 25');

  // Second achievement for same character
  r = handleAchievementUnlock({ characterId: 1, achievementId: 'ach2' }, () => ({ id: 'ach2', name: 'Explorer', points: 50 }));
  assertEqual(r.totalPoints, 75, 'handleAchievementUnlock: accumulates points (25+50=75)');

  // No getter function provided
  r = handleAchievementUnlock({ characterId: 2, achievementId: 'ach1' }, null);
  assert(r.success === true, 'handleAchievementUnlock: null getter succeeds');
  assertEqual(r.pointsAwarded, 0, 'handleAchievementUnlock: null getter awards 0');
}

// ============================================
// getLeaderboard
// ============================================

function testGetLeaderboard() {
  console.log('\n--- getLeaderboard ---');
  reset();

  // Empty leaderboard
  let r = getLeaderboard();
  assert(r.success === true, 'getLeaderboard: empty state succeeds');
  assertEqual(r.leaderboard, [], 'getLeaderboard: empty returns []');

  // Add some characters
  awardPoints(1, 100);
  awardPoints(2, 300);
  awardPoints(3, 50);

  r = getLeaderboard();
  assert(r.success === true, 'getLeaderboard: with data succeeds');
  assert(Array.isArray(r.leaderboard), 'getLeaderboard: returns array');
  assertEqual(r.leaderboard[0].characterId, 2, 'getLeaderboard: highest points first (char 2)');
  assertEqual(r.leaderboard[1].characterId, 1, 'getLeaderboard: second (char 1)');
  assertEqual(r.leaderboard[2].characterId, 3, 'getLeaderboard: third (char 3)');

  // Each entry has tier
  assert(typeof r.leaderboard[0].tier === 'string', 'getLeaderboard: entry has tier');
  assert(typeof r.leaderboard[0].totalPoints === 'number', 'getLeaderboard: entry has totalPoints');

  // Limit
  r = getLeaderboard(2);
  assertEqual(r.leaderboard.length, 2, 'getLeaderboard: respects limit');
  assertEqual(r.leaderboard[0].characterId, 2, 'getLeaderboard: limit still shows top entry');

  // More entries than limit
  for (let i = 4; i <= 15; i++) awardPoints(i, i * 10);
  r = getLeaderboard(10);
  assertEqual(r.leaderboard.length, 10, 'getLeaderboard: default limit 10');
}

// ============================================
// Event System
// ============================================

function testEvents() {
  console.log('\n--- Events ---');
  reset();

  const awarded = [];
  const deducted = [];

  on(EVENTS.POINTS_AWARDED, (d) => awarded.push(d));
  on(EVENTS.POINTS_DEDUCTED, (d) => deducted.push(d));

  awardPoints(1, 20);
  assert(awarded.length === 1, 'Events: POINTS_AWARDED fires on awardPoints');
  assertEqual(awarded[0].characterId, 1, 'Events: POINTS_AWARDED has characterId');
  assertEqual(awarded[0].points, 20, 'Events: POINTS_AWARDED has points');
  assertEqual(awarded[0].totalPoints, 20, 'Events: POINTS_AWARDED has totalPoints');

  deductPoints(1, 5);
  assert(deducted.length === 1, 'Events: POINTS_DEDUCTED fires on deductPoints');
  assertEqual(deducted[0].characterId, 1, 'Events: POINTS_DEDUCTED has characterId');
  assertEqual(deducted[0].points, 5, 'Events: POINTS_DEDUCTED has points');
  assertEqual(deducted[0].totalPoints, 15, 'Events: POINTS_DEDUCTED has totalPoints');

  // off() removes listener
  const listener = (d) => awarded.push(d);
  on(EVENTS.POINTS_AWARDED, listener);
  off(EVENTS.POINTS_AWARDED, listener);
  awardPoints(1, 1);
  assert(awarded.length === 2, 'Events: off() removes listener (only main listener fires)');

  // Throwing listener does not break other listeners
  reset();
  const safe = [];
  on(EVENTS.POINTS_AWARDED, () => { throw new Error('boom'); });
  on(EVENTS.POINTS_AWARDED, (d) => safe.push(d));
  awardPoints(1, 10);
  assert(safe.length === 1, 'Events: throwing listener does not break others');
}

// ============================================
// reset()
// ============================================

function testReset() {
  console.log('\n--- reset ---');
  awardPoints(1, 999);
  reset();

  const r = getTotalPoints(1);
  assertEqual(r.totalPoints, 0, 'reset: clears point totals');

  const lb = getLeaderboard();
  assertEqual(lb.leaderboard, [], 'reset: clears leaderboard data');
}

// ============================================
// Run all tests
// ============================================

testConstants();
testAwardPoints();
testDeductPoints();
testGetTotalPoints();
testGetPointTier();
testGetRankAmong();
testHandleAchievementUnlock();
testGetLeaderboard();
testEvents();
testReset();

console.log(`\n================================`);
console.log(`Achievement Point Service Tests`);
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log(`================================`);

if (failed > 0) process.exit(1);
