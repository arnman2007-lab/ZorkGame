/**
 * Tests for Level-Up Notification Service
 */

const levelUpNotificationService = require('../server/services/levelUpNotificationService');

const {
  NOTIFICATION_TYPES,
  ASCII_ART,
  CELEBRATION_MESSAGES,
  CELEBRATION_CONFIG,
  configure,
  getConfig,
  resetConfig,
  setWebSocketServer,
  getWebSocketServer,
  setRoomTracker,
  getRoomTracker,
  registerCharacter,
  unregisterCharacter,
  isCharacterOnline,
  getClientIdForCharacter,
  sendNotification,
  queueNotification,
  deliverPendingNotifications,
  getPendingNotifications,
  clearPendingNotifications,
  getRandomMessage,
  getCelebrationTier,
  isMilestoneLevel,
  getAsciiArt,
  getCelebrationMessage,
  createLevelUpNotification,
  createMilestoneNotification,
  createCelebrationBroadcast,
  formatLevelUpDisplay,
  formatExpProgressBar,
  formatCompactLevelUp,
  notifyLevelUp,
  notifyMilestones,
  broadcastLevelUp,
  celebrateLevelUp,
  getStats,
  reset
} = levelUpNotificationService;

// Test counters
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertDeepEqual(actual, expected, message = '') {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(`${message} Expected ${expectedStr}, got ${actualStr}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected truthy value, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected falsy value, got ${value}`);
  }
}

function assertNotNull(value, message = '') {
  if (value === null || value === undefined) {
    throw new Error(`${message} Expected non-null value`);
  }
}

function assertNull(value, message = '') {
  if (value !== null && value !== undefined) {
    throw new Error(`${message} Expected null value, got ${value}`);
  }
}

function assertIncludes(str, substr, message = '') {
  if (!str.includes(substr)) {
    throw new Error(`${message} Expected "${str}" to include "${substr}"`);
  }
}

function assertContains(arr, value, message = '') {
  if (!arr.includes(value)) {
    throw new Error(`${message} Expected array to contain ${value}`);
  }
}

function assertGreaterThan(a, b, message = '') {
  if (!(a > b)) {
    throw new Error(`${message} Expected ${a} > ${b}`);
  }
}

function assertGreaterThanOrEqual(a, b, message = '') {
  if (!(a >= b)) {
    throw new Error(`${message} Expected ${a} >= ${b}`);
  }
}

function assertLessThanOrEqual(a, b, message = '') {
  if (!(a <= b)) {
    throw new Error(`${message} Expected ${a} <= ${b}`);
  }
}

function assertArray(value, message = '') {
  if (!Array.isArray(value)) {
    throw new Error(`${message} Expected array, got ${typeof value}`);
  }
}

// Mock WebSocket server
function createMockWss() {
  const sentMessages = [];
  return {
    sendToClient: (clientId, message) => {
      sentMessages.push({ clientId, message });
    },
    getSentMessages: () => sentMessages,
    clearSentMessages: () => sentMessages.length = 0
  };
}

// Mock room tracker
function createMockRoomTracker() {
  const rooms = new Map();
  return {
    getPlayersInLocation: (locationId) => rooms.get(locationId) || [],
    setPlayersInLocation: (locationId, players) => rooms.set(locationId, players)
  };
}

// Reset before each test
function beforeEach() {
  reset();
}

// Run tests
console.log('Running Level-Up Notification Service Tests');
console.log('='.repeat(50));

// ============================================
// Configuration Tests
// ============================================

console.log('\nConfiguration Tests:');

beforeEach();
test('should have default configuration', () => {
  const config = getConfig();
  assertTrue(config.enabled, 'enabled should be true');
  assertTrue(config.broadcastToRoom, 'broadcastToRoom should be true');
  assertDeepEqual(config.milestoneLevels, [10, 25, 50, 75, 100]);
  assertDeepEqual(config.majorMilestones, [50, 100]);
});

beforeEach();
test('should update configuration', () => {
  configure({ enabled: false });
  const config = getConfig();
  assertFalse(config.enabled);
});

beforeEach();
test('should reset configuration to defaults', () => {
  configure({ enabled: false, broadcastToRoom: false });
  resetConfig();
  const config = getConfig();
  assertTrue(config.enabled);
  assertTrue(config.broadcastToRoom);
});

// ============================================
// Celebration Tier Tests
// ============================================

console.log('\nCelebration Tier Tests:');

beforeEach();
test('should return maxLevel for max level reached', () => {
  assertEqual(getCelebrationTier(100, true), 'maxLevel');
});

beforeEach();
test('should return major for major milestones (50)', () => {
  assertEqual(getCelebrationTier(50), 'major');
});

beforeEach();
test('should return major for major milestones (100)', () => {
  assertEqual(getCelebrationTier(100), 'major');
});

beforeEach();
test('should return milestone for regular milestones (10)', () => {
  assertEqual(getCelebrationTier(10), 'milestone');
});

beforeEach();
test('should return milestone for regular milestones (25)', () => {
  assertEqual(getCelebrationTier(25), 'milestone');
});

beforeEach();
test('should return milestone for regular milestones (75)', () => {
  assertEqual(getCelebrationTier(75), 'milestone');
});

beforeEach();
test('should return standard for non-milestone levels', () => {
  assertEqual(getCelebrationTier(2), 'standard');
  assertEqual(getCelebrationTier(15), 'standard');
  assertEqual(getCelebrationTier(99), 'standard');
});

// ============================================
// Milestone Detection Tests
// ============================================

console.log('\nMilestone Detection Tests:');

beforeEach();
test('should return true for milestone level 10', () => {
  assertTrue(isMilestoneLevel(10));
});

beforeEach();
test('should return true for milestone level 25', () => {
  assertTrue(isMilestoneLevel(25));
});

beforeEach();
test('should return true for milestone level 50', () => {
  assertTrue(isMilestoneLevel(50));
});

beforeEach();
test('should return true for milestone level 75', () => {
  assertTrue(isMilestoneLevel(75));
});

beforeEach();
test('should return true for milestone level 100', () => {
  assertTrue(isMilestoneLevel(100));
});

beforeEach();
test('should return false for non-milestone levels', () => {
  assertFalse(isMilestoneLevel(1));
  assertFalse(isMilestoneLevel(5));
  assertFalse(isMilestoneLevel(99));
});

// ============================================
// ASCII Art Tests
// ============================================

console.log('\nASCII Art Tests:');

beforeEach();
test('should return standard ASCII art', () => {
  const art = getAsciiArt('standard');
  assertArray(art);
  assertGreaterThan(art.length, 0);
});

beforeEach();
test('should return milestone ASCII art', () => {
  const art = getAsciiArt('milestone');
  assertArray(art);
  assertGreaterThan(art.length, 0);
});

beforeEach();
test('should return major ASCII art', () => {
  const art = getAsciiArt('major');
  assertArray(art);
  assertGreaterThan(art.length, 0);
});

beforeEach();
test('should return maxLevel ASCII art', () => {
  const art = getAsciiArt('maxLevel');
  assertArray(art);
  assertGreaterThan(art.length, 0);
});

beforeEach();
test('should return standard for unknown tier', () => {
  const art = getAsciiArt('unknown');
  const standardArt = getAsciiArt('standard');
  assertDeepEqual(art, standardArt);
});

// ============================================
// Random Message Tests
// ============================================

console.log('\nRandom Message Tests:');

beforeEach();
test('should return a message from the array', () => {
  const messages = ['message1', 'message2', 'message3'];
  const result = getRandomMessage(messages);
  assertContains(messages, result);
});

beforeEach();
test('should work with single element array', () => {
  const messages = ['only message'];
  const result = getRandomMessage(messages);
  assertEqual(result, 'only message');
});

beforeEach();
test('should return celebration message for each tier', () => {
  const standardMsg = getCelebrationMessage('standard');
  const milestoneMsg = getCelebrationMessage('milestone');
  const majorMsg = getCelebrationMessage('major');
  const maxMsg = getCelebrationMessage('maxLevel');

  assertGreaterThan(standardMsg.length, 0);
  assertGreaterThan(milestoneMsg.length, 0);
  assertGreaterThan(majorMsg.length, 0);
  assertGreaterThan(maxMsg.length, 0);
});

// ============================================
// Character Registration Tests
// ============================================

console.log('\nCharacter Registration Tests:');

beforeEach();
test('should register a character', () => {
  registerCharacter(1, 'client_123');
  assertTrue(isCharacterOnline(1));
  assertEqual(getClientIdForCharacter(1), 'client_123');
});

beforeEach();
test('should unregister a character', () => {
  registerCharacter(1, 'client_123');
  unregisterCharacter(1);
  assertFalse(isCharacterOnline(1));
  assertNull(getClientIdForCharacter(1));
});

beforeEach();
test('should overwrite previous registration', () => {
  registerCharacter(1, 'client_123');
  registerCharacter(1, 'client_456');
  assertEqual(getClientIdForCharacter(1), 'client_456');
});

beforeEach();
test('should handle null registration', () => {
  registerCharacter(null, 'client_123');
  registerCharacter(1, null);
  assertFalse(isCharacterOnline(null));
  assertFalse(isCharacterOnline(1));
});

// ============================================
// Notification Queue Tests
// ============================================

console.log('\nNotification Queue Tests:');

beforeEach();
test('should queue notification for offline player', () => {
  const notification = { type: 'test', message: 'Hello' };
  queueNotification(1, notification);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 1);
  assertEqual(pending[0].type, 'test');
  assertNotNull(pending[0].timestamp);
});

beforeEach();
test('should add timestamp to notification', () => {
  const notification = { type: 'test' };
  const before = Date.now();
  queueNotification(1, notification);
  const after = Date.now();

  const pending = getPendingNotifications(1);
  assertGreaterThanOrEqual(pending[0].timestamp, before);
  assertLessThanOrEqual(pending[0].timestamp, after);
});

beforeEach();
test('should preserve existing timestamp', () => {
  const notification = { type: 'test', timestamp: 12345 };
  queueNotification(1, notification);

  const pending = getPendingNotifications(1);
  assertEqual(pending[0].timestamp, 12345);
});

beforeEach();
test('should limit queue size', () => {
  configure({ maxPendingNotifications: 3 });

  for (let i = 0; i < 5; i++) {
    queueNotification(1, { type: 'test', index: i });
  }

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 3);
  assertEqual(pending[0].index, 2); // Oldest ones removed
  assertEqual(pending[2].index, 4);
});

beforeEach();
test('should clear pending notifications', () => {
  queueNotification(1, { type: 'test' });
  clearPendingNotifications(1);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 0);
});

beforeEach();
test('should return empty array for no pending notifications', () => {
  const pending = getPendingNotifications(999);
  assertDeepEqual(pending, []);
});

// ============================================
// Send Notification Tests
// ============================================

console.log('\nSend Notification Tests:');

beforeEach();
test('should fail with invalid character ID', () => {
  const result = sendNotification(null, { type: 'test' });
  assertFalse(result.success);
  assertIncludes(result.error, 'Invalid');
});

beforeEach();
test('should fail with invalid notification', () => {
  const result = sendNotification(1, null);
  assertFalse(result.success);
  assertIncludes(result.error, 'Invalid');
});

beforeEach();
test('should fail when disabled', () => {
  configure({ enabled: false });
  const result = sendNotification(1, { type: 'test' });
  assertFalse(result.success);
  assertIncludes(result.error, 'disabled');
});

beforeEach();
test('should queue for offline player', () => {
  const result = sendNotification(1, { type: 'test' });
  assertTrue(result.success);
  assertFalse(result.delivered);
  assertTrue(result.queued);
});

beforeEach();
test('should attempt delivery for online player with mock wss', () => {
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'client_123');

  const notification = { type: 'test' };
  const result = sendNotification(1, notification);

  assertTrue(result.success);
  assertTrue(result.delivered);
  assertEqual(mockWss.getSentMessages().length, 1);
  assertEqual(mockWss.getSentMessages()[0].clientId, 'client_123');
});

beforeEach();
test('should queue on send error', () => {
  const mockWss = {
    sendToClient: () => { throw new Error('Send failed'); }
  };
  setWebSocketServer(mockWss);
  registerCharacter(1, 'client_123');

  const result = sendNotification(1, { type: 'test' });

  assertTrue(result.success);
  assertFalse(result.delivered);
  assertTrue(result.queued);
});

// ============================================
// Notification Creator Tests
// ============================================

console.log('\nNotification Creator Tests:');

beforeEach();
test('should create standard level-up notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 4,
    newLevel: 5,
    statPointsEarned: 5,
    totalStatPoints: 10
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.LEVEL_UP);
  assertEqual(notification.characterId, 1);
  assertEqual(notification.characterName, 'TestHero');
  assertEqual(notification.oldLevel, 4);
  assertEqual(notification.newLevel, 5);
  assertEqual(notification.levelsGained, 1);
  assertEqual(notification.statPointsEarned, 5);
  assertEqual(notification.totalStatPoints, 10);
  assertEqual(notification.tier, 'standard');
  assertFalse(notification.isMilestone);
  assertFalse(notification.isMaxLevel);
  assertIncludes(notification.displayText, 'level 5');
  assertNotNull(notification.timestamp);
});

beforeEach();
test('should create multi-level notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 1,
    newLevel: 5,
    statPointsEarned: 20,
    totalStatPoints: 20
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.MULTI_LEVEL_UP);
  assertEqual(notification.levelsGained, 4);
  assertIncludes(notification.displayText, 'gained 4 levels');
});

beforeEach();
test('should create milestone level notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 9,
    newLevel: 10,
    statPointsEarned: 7,
    totalStatPoints: 42
  });

  assertEqual(notification.tier, 'milestone');
  assertTrue(notification.isMilestone);
});

beforeEach();
test('should create major milestone notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 49,
    newLevel: 50,
    statPointsEarned: 10,
    totalStatPoints: 250
  });

  assertEqual(notification.tier, 'major');
  assertTrue(notification.isMilestone);
});

beforeEach();
test('should create max level notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 99,
    newLevel: 100,
    statPointsEarned: 15,
    totalStatPoints: 500,
    isMaxLevel: true
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.MAX_LEVEL_REACHED);
  assertEqual(notification.tier, 'maxLevel');
  assertTrue(notification.isMaxLevel);
});

beforeEach();
test('should include ASCII art in notification', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 4,
    newLevel: 5,
    statPointsEarned: 5,
    totalStatPoints: 10
  });

  assertArray(notification.asciiArt);
  assertGreaterThan(notification.asciiArt.length, 0);
});

beforeEach();
test('should include celebration message', () => {
  const notification = createLevelUpNotification({
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 4,
    newLevel: 5,
    statPointsEarned: 5,
    totalStatPoints: 10
  });

  assertGreaterThan(notification.celebrationMessage.length, 0);
});

// ============================================
// Milestone Notification Tests
// ============================================

console.log('\nMilestone Notification Tests:');

beforeEach();
test('should create milestone notification', () => {
  const notification = createMilestoneNotification({
    characterId: 1,
    characterName: 'TestHero',
    level: 25,
    bonusPoints: 3
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.MILESTONE_REACHED);
  assertEqual(notification.characterId, 1);
  assertEqual(notification.level, 25);
  assertEqual(notification.bonusPoints, 3);
  assertIncludes(notification.displayText, 'Level 25');
  assertIncludes(notification.displayText, '+3 bonus');
});

beforeEach();
test('should mark major milestones', () => {
  const notification = createMilestoneNotification({
    characterId: 1,
    characterName: 'TestHero',
    level: 50,
    bonusPoints: 5
  });

  assertTrue(notification.isMajor);
});

beforeEach();
test('should mark regular milestones as not major', () => {
  const notification = createMilestoneNotification({
    characterId: 1,
    characterName: 'TestHero',
    level: 10,
    bonusPoints: 2
  });

  assertFalse(notification.isMajor);
});

// ============================================
// Celebration Broadcast Tests
// ============================================

console.log('\nCelebration Broadcast Tests:');

beforeEach();
test('should create standard broadcast', () => {
  const broadcast = createCelebrationBroadcast({
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 5
  });

  assertEqual(broadcast.type, NOTIFICATION_TYPES.CELEBRATION_BROADCAST);
  assertEqual(broadcast.effect, 'standard');
  assertIncludes(broadcast.displayText, 'TestHero');
  assertIncludes(broadcast.displayText, 'level 5');
});

beforeEach();
test('should create milestone broadcast', () => {
  const broadcast = createCelebrationBroadcast({
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 10,
    isMilestone: true
  });

  assertEqual(broadcast.effect, 'milestone');
  assertIncludes(broadcast.displayText, '★');
});

beforeEach();
test('should create major milestone broadcast', () => {
  const broadcast = createCelebrationBroadcast({
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 50,
    isMilestone: true
  });

  assertEqual(broadcast.effect, 'major');
  assertIncludes(broadcast.displayText, 'legendary');
});

beforeEach();
test('should create max level broadcast', () => {
  const broadcast = createCelebrationBroadcast({
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 100,
    isMaxLevel: true
  });

  assertEqual(broadcast.effect, 'legendary');
  assertIncludes(broadcast.displayText, 'MAXIMUM LEVEL');
  assertIncludes(broadcast.displayText, '★★★');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\nFormatting Tests:');

beforeEach();
test('should format progress bar', () => {
  const progress = {
    currentLevel: 5,
    percentage: 50,
    expRemainingForNext: 100
  };

  const result = formatExpProgressBar(progress);

  assertIncludes(result, 'Level 5');
  assertIncludes(result, '50%');
  assertIncludes(result, '100 XP to next');
  assertIncludes(result, '█');
  assertIncludes(result, '░');
});

beforeEach();
test('should format max level progress', () => {
  const progress = {
    currentLevel: 100,
    currentExp: 999999,
    isMaxLevel: true
  };

  const result = formatExpProgressBar(progress);

  assertIncludes(result, 'Level 100');
  assertIncludes(result, 'MAX');
  assertIncludes(result, '★');
});

beforeEach();
test('should handle null progress', () => {
  const result = formatExpProgressBar(null);
  assertEqual(result, '');
});

beforeEach();
test('should format single level gain compact', () => {
  const result = formatCompactLevelUp('TestHero', 4, 5);
  assertEqual(result, 'TestHero is now level 5!');
});

beforeEach();
test('should format multi level gain compact', () => {
  const result = formatCompactLevelUp('TestHero', 1, 5);
  assertIncludes(result, 'gained 4 levels');
  assertIncludes(result, 'level 5');
});

// ============================================
// High-Level Notification Tests
// ============================================

console.log('\nHigh-Level Notification Tests:');

beforeEach();
test('notifyLevelUp should fail with invalid result', () => {
  const result = notifyLevelUp(null);
  assertFalse(result.success);
});

beforeEach();
test('notifyLevelUp should fail if not leveled up', () => {
  const result = notifyLevelUp({ success: true, leveledUp: false });
  assertFalse(result.success);
});

beforeEach();
test('notifyLevelUp should create and queue notification', () => {
  const levelUpResult = {
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 4,
    newLevel: 5,
    statPointsEarned: 5,
    totalStatPoints: 10,
    milestonesReached: [],
    expProgress: { currentLevel: 5, percentage: 0, expRemainingForNext: 115 }
  };

  const result = notifyLevelUp(levelUpResult);

  assertTrue(result.success);
  assertTrue(result.queued);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 1);
  assertEqual(pending[0].type, NOTIFICATION_TYPES.LEVEL_UP);
});

beforeEach();
test('notifyMilestones should return empty array with no milestones', () => {
  const result = notifyMilestones({
    milestonesReached: []
  });
  assertDeepEqual(result, []);
});

beforeEach();
test('notifyMilestones should return empty array with null result', () => {
  const result = notifyMilestones(null);
  assertDeepEqual(result, []);
});

beforeEach();
test('notifyMilestones should notify for each milestone', () => {
  const levelUpResult = {
    characterId: 1,
    characterName: 'TestHero',
    milestonesReached: [
      { level: 10, bonusPoints: 2 },
      { level: 25, bonusPoints: 3 }
    ]
  };

  const results = notifyMilestones(levelUpResult);

  assertEqual(results.length, 2);
  assertTrue(results[0].success);
  assertTrue(results[1].success);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 2);
});

beforeEach();
test('broadcastLevelUp should fail with invalid result', () => {
  const result = broadcastLevelUp(null, 1);
  assertFalse(result.success);
});

beforeEach();
test('broadcastLevelUp should fail when broadcasts disabled', () => {
  configure({ broadcastToRoom: false });

  const result = broadcastLevelUp({
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 5
  }, 1);

  assertFalse(result.success);
  assertIncludes(result.error, 'disabled');
});

beforeEach();
test('broadcastLevelUp should skip non-milestone when configured', () => {
  configure({ onlyBroadcastMilestones: true });

  const result = broadcastLevelUp({
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 5
  }, 1);

  assertTrue(result.success);
  assertTrue(result.skipped);
});

beforeEach();
test('broadcastLevelUp should create broadcast for manual handling', () => {
  const result = broadcastLevelUp({
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    newLevel: 10
  }, 1);

  assertTrue(result.success);
  assertTrue(result.manualBroadcastRequired);
  assertNotNull(result.broadcast);
});

beforeEach();
test('celebrateLevelUp should send all celebration notifications', () => {
  const levelUpResult = {
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 9,
    newLevel: 10,
    statPointsEarned: 7,
    totalStatPoints: 35,
    milestonesReached: [{ level: 10, bonusPoints: 2 }],
    expProgress: { currentLevel: 10, percentage: 0, expRemainingForNext: 200 }
  };

  const result = celebrateLevelUp(levelUpResult, 1);

  assertNotNull(result.playerNotification);
  assertTrue(result.playerNotification.success);
  assertEqual(result.milestoneNotifications.length, 1);
  assertNotNull(result.roomBroadcast);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 2); // level-up + milestone
});

beforeEach();
test('celebrateLevelUp should skip room broadcast without locationId', () => {
  const levelUpResult = {
    success: true,
    leveledUp: true,
    characterId: 1,
    characterName: 'TestHero',
    oldLevel: 4,
    newLevel: 5,
    statPointsEarned: 5,
    totalStatPoints: 10,
    milestonesReached: []
  };

  const result = celebrateLevelUp(levelUpResult);

  assertNotNull(result.playerNotification);
  assertNull(result.roomBroadcast);
});

// ============================================
// Statistics Tests
// ============================================

console.log('\nStatistics Tests:');

beforeEach();
test('should return empty stats initially', () => {
  const stats = getStats();
  assertEqual(stats.registeredCharacters, 0);
  assertEqual(stats.playersWithPendingNotifications, 0);
  assertEqual(stats.totalPendingNotifications, 0);
  assertTrue(stats.enabled);
});

beforeEach();
test('should count registered characters', () => {
  registerCharacter(1, 'client_1');
  registerCharacter(2, 'client_2');

  const stats = getStats();
  assertEqual(stats.registeredCharacters, 2);
});

beforeEach();
test('should count pending notifications', () => {
  queueNotification(1, { type: 'test' });
  queueNotification(1, { type: 'test' });
  queueNotification(2, { type: 'test' });

  const stats = getStats();
  assertEqual(stats.playersWithPendingNotifications, 2);
  assertEqual(stats.totalPendingNotifications, 3);
});

// ============================================
// Reset Tests
// ============================================

console.log('\nReset Tests:');

beforeEach();
test('should clear all state on reset', () => {
  registerCharacter(1, 'client_1');
  queueNotification(1, { type: 'test' });
  configure({ enabled: false });
  setWebSocketServer({ dummy: true });
  setRoomTracker({ dummy: true });

  reset();

  const stats = getStats();
  assertEqual(stats.registeredCharacters, 0);
  assertEqual(stats.totalPendingNotifications, 0);
  assertTrue(stats.enabled);
  assertNull(getWebSocketServer());
  assertNull(getRoomTracker());
});

// ============================================
// WebSocket & Room Tracker Setup Tests
// ============================================

console.log('\nWebSocket & Room Tracker Tests:');

beforeEach();
test('should set and get WebSocket server', () => {
  const mockWss = { broadcast: () => {} };
  setWebSocketServer(mockWss);
  assertEqual(getWebSocketServer(), mockWss);
});

beforeEach();
test('should set and get room tracker', () => {
  const mockTracker = { getPlayersInLocation: () => [] };
  setRoomTracker(mockTracker);
  assertEqual(getRoomTracker(), mockTracker);
});

// ============================================
// Deliver Pending Notifications Tests
// ============================================

console.log('\nDeliver Pending Notifications Tests:');

beforeEach();
test('should return 0 for player with no pending', () => {
  const delivered = deliverPendingNotifications(999);
  assertEqual(delivered, 0);
});

beforeEach();
test('should return 0 for offline player', () => {
  queueNotification(1, { type: 'test' });
  const delivered = deliverPendingNotifications(1);
  assertEqual(delivered, 0);
});

beforeEach();
test('should deliver pending notifications on registration', () => {
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);

  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });

  registerCharacter(1, 'client_123');

  assertEqual(mockWss.getSentMessages().length, 2);

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 0);
});

beforeEach();
test('should stop delivery on error and keep remaining', () => {
  let callCount = 0;
  const mockWss = {
    sendToClient: () => {
      callCount++;
      if (callCount === 2) throw new Error('Send failed');
    }
  };
  setWebSocketServer(mockWss);

  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });
  queueNotification(1, { type: 'test3' });

  registerCharacter(1, 'client_123');

  // Should have delivered 1, failed on 2, so 2 and 3 remain
  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 2);
  assertEqual(pending[0].type, 'test2');
  assertEqual(pending[1].type, 'test3');
});

// ============================================
// Constants Export Tests
// ============================================

console.log('\nConstants Export Tests:');

beforeEach();
test('should export NOTIFICATION_TYPES', () => {
  assertNotNull(NOTIFICATION_TYPES);
  assertEqual(NOTIFICATION_TYPES.LEVEL_UP, 'level_up');
});

beforeEach();
test('should export ASCII_ART', () => {
  assertNotNull(ASCII_ART);
  assertNotNull(ASCII_ART.standard);
});

beforeEach();
test('should export CELEBRATION_MESSAGES', () => {
  assertNotNull(CELEBRATION_MESSAGES);
  assertNotNull(CELEBRATION_MESSAGES.levelUp);
});

beforeEach();
test('should export CELEBRATION_CONFIG', () => {
  assertNotNull(CELEBRATION_CONFIG);
  assertTrue(CELEBRATION_CONFIG.enabled);
});

// ============================================
// Summary
// ============================================

console.log('\n' + '='.repeat(50));
console.log(`\nResults: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
