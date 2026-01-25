/**
 * Tests for Player Session Manager
 */

const playerSessionManager = require('../server/services/playerSessionManager');
const { SESSION_STATES, SESSION_EVENTS } = playerSessionManager;

// Test counters
let passed = 0;
let failed = 0;

// Test helper
function test(description, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test helper
async function asyncTest(description, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Assert helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Reset service before each test group
function resetService() {
  playerSessionManager.reset();
}

console.log('\n=== Player Session Manager Tests ===\n');

// ============================================
// Module Structure Tests
// ============================================
console.log('--- Module Structure Tests ---');

test('exports SESSION_STATES constant', () => {
  assert(typeof SESSION_STATES === 'object', 'SESSION_STATES should be an object');
  assert(SESSION_STATES.CONNECTING === 'connecting', 'Should have CONNECTING state');
  assert(SESSION_STATES.ONLINE === 'online', 'Should have ONLINE state');
  assert(SESSION_STATES.IDLE === 'idle', 'Should have IDLE state');
  assert(SESSION_STATES.AFK === 'afk', 'Should have AFK state');
  assert(SESSION_STATES.DISCONNECTING === 'disconnecting', 'Should have DISCONNECTING state');
  assert(SESSION_STATES.OFFLINE === 'offline', 'Should have OFFLINE state');
});

test('exports SESSION_EVENTS constant', () => {
  assert(typeof SESSION_EVENTS === 'object', 'SESSION_EVENTS should be an object');
  assert(SESSION_EVENTS.SESSION_STARTED === 'session_started', 'Should have SESSION_STARTED event');
  assert(SESSION_EVENTS.SESSION_ENDED === 'session_ended', 'Should have SESSION_ENDED event');
  assert(SESSION_EVENTS.STATE_CHANGED === 'state_changed', 'Should have STATE_CHANGED event');
  assert(SESSION_EVENTS.CHARACTER_SELECTED === 'character_selected', 'Should have CHARACTER_SELECTED event');
  assert(SESSION_EVENTS.CHARACTER_DESELECTED === 'character_deselected', 'Should have CHARACTER_DESELECTED event');
  assert(SESSION_EVENTS.ACTIVITY_UPDATED === 'activity_updated', 'Should have ACTIVITY_UPDATED event');
});

test('exports configure function', () => {
  assert(typeof playerSessionManager.configure === 'function', 'configure should be a function');
});

test('exports reset function', () => {
  assert(typeof playerSessionManager.reset === 'function', 'reset should be a function');
});

test('exports getConfig function', () => {
  assert(typeof playerSessionManager.getConfig === 'function', 'getConfig should be a function');
});

test('exports createSession function', () => {
  assert(typeof playerSessionManager.createSession === 'function', 'createSession should be a function');
});

test('exports endSession function', () => {
  assert(typeof playerSessionManager.endSession === 'function', 'endSession should be a function');
});

test('exports setSessionState function', () => {
  assert(typeof playerSessionManager.setSessionState === 'function', 'setSessionState should be a function');
});

test('exports setOnline function', () => {
  assert(typeof playerSessionManager.setOnline === 'function', 'setOnline should be a function');
});

test('exports setIdle function', () => {
  assert(typeof playerSessionManager.setIdle === 'function', 'setIdle should be a function');
});

test('exports setAFK function', () => {
  assert(typeof playerSessionManager.setAFK === 'function', 'setAFK should be a function');
});

test('exports selectCharacter function', () => {
  assert(typeof playerSessionManager.selectCharacter === 'function', 'selectCharacter should be a function');
});

test('exports deselectCharacter function', () => {
  assert(typeof playerSessionManager.deselectCharacter === 'function', 'deselectCharacter should be a function');
});

test('exports updateActivity function', () => {
  assert(typeof playerSessionManager.updateActivity === 'function', 'updateActivity should be a function');
});

test('exports updateClientId function', () => {
  assert(typeof playerSessionManager.updateClientId === 'function', 'updateClientId should be a function');
});

test('exports getSession function', () => {
  assert(typeof playerSessionManager.getSession === 'function', 'getSession should be a function');
});

test('exports getSessionByCharacter function', () => {
  assert(typeof playerSessionManager.getSessionByCharacter === 'function', 'getSessionByCharacter should be a function');
});

test('exports getSessionByClient function', () => {
  assert(typeof playerSessionManager.getSessionByClient === 'function', 'getSessionByClient should be a function');
});

test('exports getAllSessions function', () => {
  assert(typeof playerSessionManager.getAllSessions === 'function', 'getAllSessions should be a function');
});

test('exports isOnline function', () => {
  assert(typeof playerSessionManager.isOnline === 'function', 'isOnline should be a function');
});

test('exports isCharacterOnline function', () => {
  assert(typeof playerSessionManager.isCharacterOnline === 'function', 'isCharacterOnline should be a function');
});

test('exports getOnlineUserIds function', () => {
  assert(typeof playerSessionManager.getOnlineUserIds === 'function', 'getOnlineUserIds should be a function');
});

test('exports getOnlineCharacterIds function', () => {
  assert(typeof playerSessionManager.getOnlineCharacterIds === 'function', 'getOnlineCharacterIds should be a function');
});

test('exports getOnlineCount function', () => {
  assert(typeof playerSessionManager.getOnlineCount === 'function', 'getOnlineCount should be a function');
});

test('exports checkIdleSessions function', () => {
  assert(typeof playerSessionManager.checkIdleSessions === 'function', 'checkIdleSessions should be a function');
});

test('exports setMetadata function', () => {
  assert(typeof playerSessionManager.setMetadata === 'function', 'setMetadata should be a function');
});

test('exports getMetadata function', () => {
  assert(typeof playerSessionManager.getMetadata === 'function', 'getMetadata should be a function');
});

test('exports on function', () => {
  assert(typeof playerSessionManager.on === 'function', 'on should be a function');
});

test('exports off function', () => {
  assert(typeof playerSessionManager.off === 'function', 'off should be a function');
});

test('exports getStats function', () => {
  assert(typeof playerSessionManager.getStats === 'function', 'getStats should be a function');
});

// ============================================
// Configuration Tests
// ============================================
console.log('\n--- Configuration Tests ---');
resetService();

test('getConfig returns default configuration', () => {
  const config = playerSessionManager.getConfig();
  assert(config.idleTimeout === 5 * 60 * 1000, 'Default idleTimeout should be 5 minutes');
  assert(config.afkTimeout === 15 * 60 * 1000, 'Default afkTimeout should be 15 minutes');
  assert(config.sessionTimeout === 60 * 60 * 1000, 'Default sessionTimeout should be 1 hour');
  assert(config.trackActivity === true, 'Default trackActivity should be true');
  assert(config.logEvents === false, 'Default logEvents should be false');
});

test('configure updates configuration', () => {
  resetService();
  playerSessionManager.configure({ idleTimeout: 10000, logEvents: true });
  const config = playerSessionManager.getConfig();
  assert(config.idleTimeout === 10000, 'idleTimeout should be updated');
  assert(config.logEvents === true, 'logEvents should be updated');
  assert(config.afkTimeout === 15 * 60 * 1000, 'Unspecified options should remain default');
});

test('reset clears configuration to defaults', () => {
  playerSessionManager.configure({ idleTimeout: 999 });
  playerSessionManager.reset();
  const config = playerSessionManager.getConfig();
  assert(config.idleTimeout === 5 * 60 * 1000, 'idleTimeout should be reset to default');
});

// ============================================
// Session Lifecycle Tests
// ============================================
console.log('\n--- Session Lifecycle Tests ---');
resetService();

test('createSession creates a new session', () => {
  const session = playerSessionManager.createSession(1, { username: 'testuser' });
  assert(session !== null, 'Session should be created');
  assert(session.userId === 1, 'Session should have correct userId');
  assert(session.username === 'testuser', 'Session should have correct username');
  assert(session.state === SESSION_STATES.CONNECTING, 'Initial state should be connecting');
  assert(typeof session.loginTime === 'number', 'Should have loginTime');
  assert(typeof session.lastActivity === 'number', 'Should have lastActivity');
});

test('createSession returns null for invalid userId', () => {
  resetService();
  assert(playerSessionManager.createSession(null) === null, 'Should return null for null userId');
  assert(playerSessionManager.createSession(undefined) === null, 'Should return null for undefined userId');
  assert(playerSessionManager.createSession('abc') === null, 'Should return null for string userId');
});

test('createSession with clientId', () => {
  resetService();
  const session = playerSessionManager.createSession(1, { clientId: 'client_123' });
  assert(session.clientId === 'client_123', 'Should have clientId');
  const byClient = playerSessionManager.getSessionByClient('client_123');
  assert(byClient !== null, 'Should find session by clientId');
  assert(byClient.userId === 1, 'Found session should match');
});

test('createSession ends existing session for same user', () => {
  resetService();
  playerSessionManager.createSession(1, { username: 'first' });
  playerSessionManager.createSession(1, { username: 'second' });
  const sessions = playerSessionManager.getAllSessions();
  assert(sessions.length === 1, 'Should only have one session');
  assert(sessions[0].username === 'second', 'Should be the new session');
});

test('endSession removes session', () => {
  resetService();
  playerSessionManager.createSession(1);
  assert(playerSessionManager.isOnline(1) === true, 'Should be online before end');
  const result = playerSessionManager.endSession(1);
  assert(result === true, 'endSession should return true');
  assert(playerSessionManager.isOnline(1) === false, 'Should not be online after end');
});

test('endSession returns false for non-existent session', () => {
  resetService();
  assert(playerSessionManager.endSession(999) === false, 'Should return false for non-existent session');
});

test('endSession cleans up character mapping', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100, 'TestChar');
  assert(playerSessionManager.isCharacterOnline(100) === true, 'Character should be online');
  playerSessionManager.endSession(1);
  assert(playerSessionManager.isCharacterOnline(100) === false, 'Character should not be online after session ends');
});

test('endSession cleans up client mapping', () => {
  resetService();
  playerSessionManager.createSession(1, { clientId: 'client_abc' });
  assert(playerSessionManager.getSessionByClient('client_abc') !== null, 'Should find by client');
  playerSessionManager.endSession(1);
  assert(playerSessionManager.getSessionByClient('client_abc') === null, 'Should not find by client after end');
});

// ============================================
// Session State Tests
// ============================================
console.log('\n--- Session State Tests ---');
resetService();

test('setSessionState changes session state', () => {
  playerSessionManager.createSession(1);
  const result = playerSessionManager.setSessionState(1, SESSION_STATES.ONLINE);
  assert(result === true, 'Should return true');
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.ONLINE, 'State should be updated');
});

test('setSessionState returns false for invalid state', () => {
  resetService();
  playerSessionManager.createSession(1);
  assert(playerSessionManager.setSessionState(1, 'invalid_state') === false, 'Should return false for invalid state');
});

test('setSessionState returns false for non-existent session', () => {
  resetService();
  assert(playerSessionManager.setSessionState(999, SESSION_STATES.ONLINE) === false, 'Should return false for non-existent session');
});

test('setOnline sets state to online', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setOnline(1);
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.ONLINE, 'State should be online');
});

test('setIdle sets state to idle', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setIdle(1);
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.IDLE, 'State should be idle');
});

test('setAFK sets state to afk', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setAFK(1);
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.AFK, 'State should be afk');
});

test('setSessionState updates lastStateChange', () => {
  resetService();
  playerSessionManager.createSession(1);
  const before = playerSessionManager.getSession(1).lastStateChange;
  // Small delay to ensure different timestamp
  const start = Date.now();
  while (Date.now() - start < 5) { /* wait */ }
  playerSessionManager.setOnline(1);
  const after = playerSessionManager.getSession(1).lastStateChange;
  assert(after >= before, 'lastStateChange should be updated');
});

// ============================================
// Character Management Tests
// ============================================
console.log('\n--- Character Management Tests ---');
resetService();

test('selectCharacter associates character with session', () => {
  playerSessionManager.createSession(1);
  const result = playerSessionManager.selectCharacter(1, 100, 'TestHero');
  assert(result === true, 'Should return true');
  const session = playerSessionManager.getSession(1);
  assert(session.characterId === 100, 'characterId should be set');
  assert(session.characterName === 'TestHero', 'characterName should be set');
});

test('selectCharacter returns false for invalid inputs', () => {
  resetService();
  playerSessionManager.createSession(1);
  assert(playerSessionManager.selectCharacter(1, null) === false, 'Should return false for null characterId');
  assert(playerSessionManager.selectCharacter(1, 'abc') === false, 'Should return false for string characterId');
  assert(playerSessionManager.selectCharacter(999, 100) === false, 'Should return false for non-existent session');
});

test('selectCharacter allows lookup by character', () => {
  resetService();
  playerSessionManager.createSession(1, { username: 'player1' });
  playerSessionManager.selectCharacter(1, 100);
  const session = playerSessionManager.getSessionByCharacter(100);
  assert(session !== null, 'Should find session by character');
  assert(session.userId === 1, 'Should be correct session');
});

test('selectCharacter cleans up previous character', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100, 'First');
  playerSessionManager.selectCharacter(1, 200, 'Second');
  assert(playerSessionManager.isCharacterOnline(100) === false, 'First character should not be online');
  assert(playerSessionManager.isCharacterOnline(200) === true, 'Second character should be online');
});

test('deselectCharacter removes character from session', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100, 'Hero');
  const result = playerSessionManager.deselectCharacter(1);
  assert(result === true, 'Should return true');
  const session = playerSessionManager.getSession(1);
  assert(session.characterId === null, 'characterId should be null');
  assert(session.characterName === null, 'characterName should be null');
  assert(playerSessionManager.isCharacterOnline(100) === false, 'Character should not be online');
});

test('deselectCharacter returns false when no character selected', () => {
  resetService();
  playerSessionManager.createSession(1);
  assert(playerSessionManager.deselectCharacter(1) === false, 'Should return false when no character');
});

// ============================================
// Activity Tracking Tests
// ============================================
console.log('\n--- Activity Tracking Tests ---');
resetService();

test('updateActivity updates lastActivity', () => {
  playerSessionManager.createSession(1);
  const before = playerSessionManager.getSession(1).lastActivity;
  // Small delay
  const start = Date.now();
  while (Date.now() - start < 5) { /* wait */ }
  playerSessionManager.updateActivity(1);
  const after = playerSessionManager.getSession(1).lastActivity;
  assert(after >= before, 'lastActivity should be updated');
});

test('updateActivity returns false for non-existent session', () => {
  resetService();
  assert(playerSessionManager.updateActivity(999) === false, 'Should return false for non-existent session');
});

test('updateActivity transitions from idle to online', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setIdle(1);
  playerSessionManager.updateActivity(1);
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.ONLINE, 'Should transition to online');
});

test('updateActivity transitions from afk to online', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setAFK(1);
  playerSessionManager.updateActivity(1);
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.ONLINE, 'Should transition to online');
});

test('updateActivity respects trackActivity config', () => {
  resetService();
  playerSessionManager.configure({ trackActivity: false });
  playerSessionManager.createSession(1);
  assert(playerSessionManager.updateActivity(1) === false, 'Should return false when tracking disabled');
});

test('updateClientId changes client ID', () => {
  resetService();
  playerSessionManager.createSession(1, { clientId: 'old_client' });
  playerSessionManager.updateClientId(1, 'new_client');
  assert(playerSessionManager.getSessionByClient('old_client') === null, 'Old client should not find session');
  assert(playerSessionManager.getSessionByClient('new_client') !== null, 'New client should find session');
});

// ============================================
// Session Query Tests
// ============================================
console.log('\n--- Session Query Tests ---');
resetService();

test('getSession returns session data', () => {
  playerSessionManager.createSession(1, { username: 'test' });
  const session = playerSessionManager.getSession(1);
  assert(session !== null, 'Should return session');
  assert(session.userId === 1, 'Should have userId');
  assert(session.username === 'test', 'Should have username');
  assert(typeof session.sessionDuration === 'number', 'Should calculate sessionDuration');
  assert(typeof session.timeSinceActivity === 'number', 'Should calculate timeSinceActivity');
});

test('getSession returns null for non-existent session', () => {
  resetService();
  assert(playerSessionManager.getSession(999) === null, 'Should return null for non-existent session');
});

test('getSessionByCharacter returns correct session', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  const session = playerSessionManager.getSessionByCharacter(100);
  assert(session !== null, 'Should find session');
  assert(session.userId === 1, 'Should be correct user');
});

test('getSessionByClient returns correct session', () => {
  resetService();
  playerSessionManager.createSession(1, { clientId: 'test_client' });
  const session = playerSessionManager.getSessionByClient('test_client');
  assert(session !== null, 'Should find session');
  assert(session.userId === 1, 'Should be correct user');
});

test('getAllSessions returns all sessions', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.createSession(2);
  playerSessionManager.createSession(3);
  const sessions = playerSessionManager.getAllSessions();
  assert(sessions.length === 3, 'Should return all sessions');
});

test('getAllSessions filters by withCharacter', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.createSession(2);
  const sessions = playerSessionManager.getAllSessions({ withCharacter: true });
  assert(sessions.length === 1, 'Should return only sessions with characters');
  assert(sessions[0].characterId === 100, 'Should have the correct character');
});

test('getAllSessions filters by state', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setOnline(1);
  playerSessionManager.createSession(2);
  playerSessionManager.setIdle(2);
  const sessions = playerSessionManager.getAllSessions({ state: SESSION_STATES.ONLINE });
  assert(sessions.length === 1, 'Should return only online sessions');
  assert(sessions[0].userId === 1, 'Should be correct user');
});

// ============================================
// Online Status Tests
// ============================================
console.log('\n--- Online Status Tests ---');
resetService();

test('isOnline returns true for active session', () => {
  playerSessionManager.createSession(1);
  assert(playerSessionManager.isOnline(1) === true, 'Should be online');
});

test('isOnline returns false for non-existent session', () => {
  resetService();
  assert(playerSessionManager.isOnline(999) === false, 'Should not be online');
});

test('isOnline returns false for offline state', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setSessionState(1, SESSION_STATES.OFFLINE);
  assert(playerSessionManager.isOnline(1) === false, 'Should not be online when state is offline');
});

test('isOnline returns false for disconnecting state', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setSessionState(1, SESSION_STATES.DISCONNECTING);
  assert(playerSessionManager.isOnline(1) === false, 'Should not be online when disconnecting');
});

test('isCharacterOnline returns true for selected character', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  assert(playerSessionManager.isCharacterOnline(100) === true, 'Character should be online');
});

test('isCharacterOnline returns false for non-selected character', () => {
  resetService();
  assert(playerSessionManager.isCharacterOnline(999) === false, 'Unknown character should not be online');
});

test('getOnlineUserIds returns all online user IDs', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.createSession(2);
  playerSessionManager.createSession(3);
  playerSessionManager.setSessionState(3, SESSION_STATES.OFFLINE);
  const ids = playerSessionManager.getOnlineUserIds();
  assert(ids.length === 2, 'Should return 2 online users');
  assert(ids.includes(1), 'Should include user 1');
  assert(ids.includes(2), 'Should include user 2');
  assert(!ids.includes(3), 'Should not include offline user 3');
});

test('getOnlineCharacterIds returns all selected character IDs', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.createSession(2);
  playerSessionManager.selectCharacter(2, 200);
  playerSessionManager.createSession(3); // No character selected
  const ids = playerSessionManager.getOnlineCharacterIds();
  assert(ids.length === 2, 'Should return 2 characters');
  assert(ids.includes(100), 'Should include character 100');
  assert(ids.includes(200), 'Should include character 200');
});

test('getOnlineCount returns total count', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.createSession(2);
  playerSessionManager.createSession(3);
  assert(playerSessionManager.getOnlineCount() === 3, 'Should return 3');
});

test('getOnlineCount with withCharacter option', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.createSession(2);
  assert(playerSessionManager.getOnlineCount({ withCharacter: true }) === 1, 'Should return 1');
});

// ============================================
// Idle Session Check Tests
// ============================================
console.log('\n--- Idle Session Check Tests ---');
resetService();

test('checkIdleSessions returns check results', () => {
  playerSessionManager.createSession(1);
  const results = playerSessionManager.checkIdleSessions();
  assert(typeof results.checked === 'number', 'Should have checked count');
  assert(typeof results.becameIdle === 'number', 'Should have becameIdle count');
  assert(typeof results.becameAFK === 'number', 'Should have becameAFK count');
  assert(typeof results.timedOut === 'number', 'Should have timedOut count');
});

test('checkIdleSessions transitions online to idle after timeout', () => {
  resetService();
  playerSessionManager.configure({ idleTimeout: 1 }); // 1ms timeout for testing
  playerSessionManager.createSession(1);
  playerSessionManager.setOnline(1);
  // Small delay
  const start = Date.now();
  while (Date.now() - start < 5) { /* wait */ }
  const results = playerSessionManager.checkIdleSessions();
  assert(results.becameIdle > 0 || results.becameAFK > 0, 'Should transition at least one session');
});

test('checkIdleSessions transitions idle to afk after timeout', () => {
  resetService();
  playerSessionManager.configure({ idleTimeout: 1, afkTimeout: 1 }); // 1ms timeouts
  playerSessionManager.createSession(1);
  playerSessionManager.setIdle(1);
  // Small delay
  const start = Date.now();
  while (Date.now() - start < 5) { /* wait */ }
  const results = playerSessionManager.checkIdleSessions();
  const session = playerSessionManager.getSession(1);
  assert(session.state === SESSION_STATES.AFK, 'Should be AFK');
});

// ============================================
// Metadata Tests
// ============================================
console.log('\n--- Metadata Tests ---');
resetService();

test('setMetadata sets metadata value', () => {
  playerSessionManager.createSession(1);
  const result = playerSessionManager.setMetadata(1, 'customField', 'customValue');
  assert(result === true, 'Should return true');
});

test('getMetadata retrieves metadata value', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setMetadata(1, 'key', 'value');
  assert(playerSessionManager.getMetadata(1, 'key') === 'value', 'Should return set value');
});

test('getMetadata returns undefined for non-existent key', () => {
  resetService();
  playerSessionManager.createSession(1);
  assert(playerSessionManager.getMetadata(1, 'nonexistent') === undefined, 'Should return undefined');
});

test('setMetadata returns false for non-existent session', () => {
  resetService();
  assert(playerSessionManager.setMetadata(999, 'key', 'value') === false, 'Should return false');
});

test('getMetadata returns undefined for non-existent session', () => {
  resetService();
  assert(playerSessionManager.getMetadata(999, 'key') === undefined, 'Should return undefined');
});

test('metadata is included in session data', () => {
  resetService();
  playerSessionManager.createSession(1, { metadata: { initial: 'data' } });
  playerSessionManager.setMetadata(1, 'added', 'later');
  const session = playerSessionManager.getSession(1);
  assert(session.metadata.initial === 'data', 'Should have initial metadata');
  assert(session.metadata.added === 'later', 'Should have added metadata');
});

// ============================================
// Event System Tests
// ============================================
console.log('\n--- Event System Tests ---');
resetService();

test('on registers event listener', () => {
  let called = false;
  const callback = () => { called = true; };
  playerSessionManager.on(SESSION_EVENTS.SESSION_STARTED, callback);
  playerSessionManager.createSession(1);
  assert(called === true, 'Callback should be called');
});

test('off removes event listener', () => {
  resetService();
  let callCount = 0;
  const callback = () => { callCount++; };
  playerSessionManager.on(SESSION_EVENTS.SESSION_STARTED, callback);
  playerSessionManager.createSession(1);
  assert(callCount === 1, 'Should be called once');
  playerSessionManager.off(SESSION_EVENTS.SESSION_STARTED, callback);
  playerSessionManager.createSession(2);
  assert(callCount === 1, 'Should still be 1 after removing listener');
});

test('SESSION_ENDED event includes duration', () => {
  resetService();
  let eventData = null;
  playerSessionManager.on(SESSION_EVENTS.SESSION_ENDED, (data) => { eventData = data; });
  playerSessionManager.createSession(1);
  playerSessionManager.endSession(1);
  assert(eventData !== null, 'Event should be emitted');
  assert(typeof eventData.duration === 'number', 'Should include duration');
});

test('CHARACTER_SELECTED event includes character info', () => {
  resetService();
  let eventData = null;
  playerSessionManager.on(SESSION_EVENTS.CHARACTER_SELECTED, (data) => { eventData = data; });
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100, 'Hero');
  assert(eventData !== null, 'Event should be emitted');
  assert(eventData.characterId === 100, 'Should include characterId');
  assert(eventData.characterName === 'Hero', 'Should include characterName');
});

// ============================================
// Statistics Tests
// ============================================
console.log('\n--- Statistics Tests ---');
resetService();

test('getStats returns statistics object', () => {
  const stats = playerSessionManager.getStats();
  assert(typeof stats.totalSessions === 'number', 'Should have totalSessions');
  assert(typeof stats.activeCharacters === 'number', 'Should have activeCharacters');
  assert(typeof stats.connectedClients === 'number', 'Should have connectedClients');
  assert(typeof stats.byState === 'object', 'Should have byState');
  assert(typeof stats.config === 'object', 'Should have config');
});

test('getStats counts sessions by state', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.setOnline(1);
  playerSessionManager.createSession(2);
  playerSessionManager.setIdle(2);
  playerSessionManager.createSession(3);
  playerSessionManager.setAFK(3);
  const stats = playerSessionManager.getStats();
  assert(stats.totalSessions === 3, 'Should have 3 total sessions');
  assert(stats.byState[SESSION_STATES.ONLINE] === 1, 'Should have 1 online');
  assert(stats.byState[SESSION_STATES.IDLE] === 1, 'Should have 1 idle');
  assert(stats.byState[SESSION_STATES.AFK] === 1, 'Should have 1 afk');
});

test('getStats tracks active characters', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.createSession(2);
  playerSessionManager.selectCharacter(2, 200);
  const stats = playerSessionManager.getStats();
  assert(stats.activeCharacters === 2, 'Should have 2 active characters');
});

test('getStats tracks connected clients', () => {
  resetService();
  playerSessionManager.createSession(1, { clientId: 'client1' });
  playerSessionManager.createSession(2, { clientId: 'client2' });
  const stats = playerSessionManager.getStats();
  assert(stats.connectedClients === 2, 'Should have 2 connected clients');
});

// ============================================
// Reset Tests
// ============================================
console.log('\n--- Reset Tests ---');

test('reset clears all sessions', () => {
  playerSessionManager.createSession(1);
  playerSessionManager.createSession(2);
  playerSessionManager.reset();
  assert(playerSessionManager.getAllSessions().length === 0, 'Should have no sessions');
});

test('reset clears character mappings', () => {
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.reset();
  assert(playerSessionManager.isCharacterOnline(100) === false, 'Character should not be online');
});

test('reset clears client mappings', () => {
  playerSessionManager.createSession(1, { clientId: 'test_client' });
  playerSessionManager.reset();
  assert(playerSessionManager.getSessionByClient('test_client') === null, 'Should not find by client');
});

test('reset clears event listeners', () => {
  let called = false;
  playerSessionManager.on(SESSION_EVENTS.SESSION_STARTED, () => { called = true; });
  playerSessionManager.reset();
  playerSessionManager.createSession(1);
  // Note: After reset, listener is cleared so called should remain false
  // Actually, reset clears eventListeners, so this should NOT be called
  // But we need to verify this behavior
  assert(called === false, 'Listeners should be cleared after reset');
});

// ============================================
// Edge Cases
// ============================================
console.log('\n--- Edge Cases ---');
resetService();

test('handles multiple characters per user correctly', () => {
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  playerSessionManager.selectCharacter(1, 200);
  const session = playerSessionManager.getSession(1);
  assert(session.characterId === 200, 'Should have latest character');
  assert(playerSessionManager.isCharacterOnline(100) === false, 'Old character should not be online');
  assert(playerSessionManager.isCharacterOnline(200) === true, 'New character should be online');
});

test('handles same character ID for different users', () => {
  resetService();
  playerSessionManager.createSession(1);
  playerSessionManager.selectCharacter(1, 100);
  // In real scenario, same character should not be selected by two users
  // But the system should handle it gracefully
  playerSessionManager.createSession(2);
  playerSessionManager.selectCharacter(2, 100);
  // Character 100 should now be associated with user 2
  const byChar = playerSessionManager.getSessionByCharacter(100);
  assert(byChar.userId === 2, 'Character should be associated with latest user');
});

test('handles ipAddress in session', () => {
  resetService();
  const session = playerSessionManager.createSession(1, { ipAddress: '192.168.1.1' });
  assert(session.ipAddress === '192.168.1.1', 'Should store ipAddress');
});

test('sessionDuration is calculated correctly', () => {
  resetService();
  playerSessionManager.createSession(1);
  // Small delay
  const start = Date.now();
  while (Date.now() - start < 10) { /* wait */ }
  const session = playerSessionManager.getSession(1);
  assert(session.sessionDuration >= 10, 'sessionDuration should be at least 10ms');
});

test('timeSinceActivity is calculated correctly', () => {
  resetService();
  playerSessionManager.createSession(1);
  // Small delay
  const start = Date.now();
  while (Date.now() - start < 10) { /* wait */ }
  const session = playerSessionManager.getSession(1);
  assert(session.timeSinceActivity >= 10, 'timeSinceActivity should be at least 10ms');
});

// ============================================
// Print Results
// ============================================
console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);

// Exit with appropriate code
process.exit(failed > 0 ? 1 : 0);
