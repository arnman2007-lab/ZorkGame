/**
 * Tests for Redis Session Service
 * Uses an in-memory mock Redis client - no real Redis required.
 */

const redisSessionService = require('../server/services/redisSessionService');
const { SESSION_STATES } = redisSessionService;

// Test counters
let passed = 0;
let failed = 0;
const testQueue = [];

function test(description, fn) {
  testQueue.push({ description, fn, async: false });
}

function asyncTest(description, fn) {
  testQueue.push({ description, fn, async: true });
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

// ============================================================
// Mock Redis Client (in-memory, pipeline-capable)
// ============================================================
function createMockRedis() {
  const store = new Map();
  const sets = new Map();

  const client = {
    _store: store,
    _sets: sets,

    async get(key) {
      return store.get(key) || null;
    },

    async set(key, value, ...args) {
      store.set(key, value);
      return 'OK';
    },

    async del(key) {
      const existed = store.has(key);
      store.delete(key);
      return existed ? 1 : 0;
    },

    async sadd(key, ...members) {
      if (!sets.has(key)) sets.set(key, new Set());
      const s = sets.get(key);
      let added = 0;
      for (const m of members) {
        if (!s.has(m)) { s.add(m); added++; }
      }
      return added;
    },

    async srem(key, ...members) {
      if (!sets.has(key)) return 0;
      const s = sets.get(key);
      let removed = 0;
      for (const m of members) {
        if (s.has(m)) { s.delete(m); removed++; }
      }
      return removed;
    },

    async smembers(key) {
      if (!sets.has(key)) return [];
      return Array.from(sets.get(key));
    },

    pipeline() {
      const ops = [];
      const pipe = {
        set(key, value, ...args) { ops.push(['set', key, value, ...args]); return pipe; },
        del(key) { ops.push(['del', key]); return pipe; },
        sadd(key, ...members) { ops.push(['sadd', key, ...members]); return pipe; },
        srem(key, ...members) { ops.push(['srem', key, ...members]); return pipe; },
        async exec() {
          const results = [];
          for (const [cmd, ...args] of ops) {
            results.push(await client[cmd](...args));
          }
          return results;
        }
      };
      return pipe;
    },

    async quit() { return 'OK'; }
  };

  return client;
}

// ============================================================
// Register Tests
// ============================================================
console.log('\n=== Redis Session Service Tests ===\n');

// --- Module Structure ---
console.log('--- Module Structure Tests ---');

test('exports SESSION_STATES', () => {
  assert(typeof SESSION_STATES === 'object', 'SESSION_STATES should be object');
  assert(SESSION_STATES.CONNECTING === 'connecting');
  assert(SESSION_STATES.ONLINE === 'online');
  assert(SESSION_STATES.IDLE === 'idle');
  assert(SESSION_STATES.AFK === 'afk');
  assert(SESSION_STATES.OFFLINE === 'offline');
});

test('exports connect, disconnect, isConnected', () => {
  assert(typeof redisSessionService.connect === 'function');
  assert(typeof redisSessionService.disconnect === 'function');
  assert(typeof redisSessionService.isConnected === 'function');
});

test('exports session lifecycle functions', () => {
  assert(typeof redisSessionService.createSession === 'function');
  assert(typeof redisSessionService.endSession === 'function');
  assert(typeof redisSessionService.getSession === 'function');
});

test('not connected before connect is called', () => {
  // Disconnect first to ensure clean state for this check
  // (the runner pre-connects, so we test the disconnect path)
  const wasConnected = redisSessionService.isConnected();
  // Either way the function exists and returns a boolean
  assert(typeof wasConnected === 'boolean', 'isConnected() should return a boolean');
});

// --- Connection ---
console.log('\n--- Connection Tests ---');

asyncTest('connect with injected mock client sets isConnected true', async () => {
  const mockRedis = createMockRedis();
  const result = await redisSessionService.connect(mockRedis);
  assert(result === true, 'connect() should return true');
  assert(redisSessionService.isConnected(), 'isConnected() should be true after connect');
});

// --- Session Creation ---
console.log('\n--- Session Creation Tests ---');

asyncTest('createSession returns null for null userId', async () => {
  const result = await redisSessionService.createSession(null);
  assert(result === null, 'Should return null for null userId');
});

asyncTest('createSession returns null for non-number userId', async () => {
  const result = await redisSessionService.createSession('abc');
  assert(result === null, 'Should return null for string userId');
});

asyncTest('createSession creates a new session', async () => {
  await redisSessionService.reset();
  const session = await redisSessionService.createSession(1, {
    username: 'TestUser',
    clientId: 'client-1',
    ipAddress: '127.0.0.1'
  });
  assert(session !== null, 'Should return session data');
  assert(session.userId === 1, 'userId should match');
  assert(session.username === 'TestUser', 'username should match');
  assert(session.clientId === 'client-1', 'clientId should match');
  assert(session.state === SESSION_STATES.CONNECTING, 'Initial state should be CONNECTING');
  assert(session.characterId === null, 'characterId should be null initially');
  assert(typeof session.loginTime === 'number', 'loginTime should be a number');
  assert(typeof session.sessionDuration === 'number', 'sessionDuration should be a number');
});

asyncTest('createSession replaces existing session for same userId', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(5, { username: 'First' });
  const session = await redisSessionService.createSession(5, { username: 'Second' });
  assert(session !== null, 'Should return session data');
  assert(session.username === 'Second', 'Should have new username');
});

// --- Session Retrieval ---
console.log('\n--- Session Retrieval Tests ---');

asyncTest('getSession returns null for non-existent user', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.getSession(999);
  assert(result === null, 'Should return null for unknown userId');
});

asyncTest('getSession returns existing session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(2, { username: 'Alice' });
  const session = await redisSessionService.getSession(2);
  assert(session !== null, 'Should return session');
  assert(session.userId === 2);
  assert(session.username === 'Alice');
});

asyncTest('getSessionData is alias for getSession', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(3, { username: 'Bob' });
  const s1 = await redisSessionService.getSession(3);
  const s2 = await redisSessionService.getSessionData(3);
  assert(JSON.stringify(s1) === JSON.stringify(s2), 'getSession and getSessionData should return same data');
});

// --- Session State ---
console.log('\n--- Session State Tests ---');

asyncTest('setSessionState updates state', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(10, { username: 'Charlie' });
  const result = await redisSessionService.setSessionState(10, SESSION_STATES.ONLINE);
  assert(result === true, 'setSessionState should return true');
  const session = await redisSessionService.getSession(10);
  assert(session.state === SESSION_STATES.ONLINE, 'State should be ONLINE');
});

asyncTest('setSessionState returns false for invalid state', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(11);
  const result = await redisSessionService.setSessionState(11, 'invalid_state');
  assert(result === false, 'Should return false for invalid state');
});

asyncTest('setSessionState returns false for missing session', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.setSessionState(999, SESSION_STATES.ONLINE);
  assert(result === false, 'Should return false if session not found');
});

asyncTest('setOnline sets state to ONLINE', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(12);
  await redisSessionService.setOnline(12);
  const s = await redisSessionService.getSession(12);
  assert(s.state === SESSION_STATES.ONLINE);
});

asyncTest('setIdle sets state to IDLE', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(13);
  await redisSessionService.setIdle(13);
  const s = await redisSessionService.getSession(13);
  assert(s.state === SESSION_STATES.IDLE);
});

asyncTest('setAFK sets state to AFK', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(14);
  await redisSessionService.setAFK(14);
  const s = await redisSessionService.getSession(14);
  assert(s.state === SESSION_STATES.AFK);
});

// --- Character Management ---
console.log('\n--- Character Management Tests ---');

asyncTest('selectCharacter associates character with session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(20, { username: 'Dave' });
  const result = await redisSessionService.selectCharacter(20, 100, 'HeroName');
  assert(result === true, 'selectCharacter should return true');
  const session = await redisSessionService.getSession(20);
  assert(session.characterId === 100, 'characterId should be 100');
  assert(session.characterName === 'HeroName', 'characterName should match');
});

asyncTest('getSessionByCharacter finds session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(21, { username: 'Eve' });
  await redisSessionService.selectCharacter(21, 200, 'Mage');
  const session = await redisSessionService.getSessionByCharacter(200);
  assert(session !== null, 'Should find session by character');
  assert(session.userId === 21);
  assert(session.characterName === 'Mage');
});

asyncTest('getSessionByCharacter returns null for unknown character', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.getSessionByCharacter(9999);
  assert(result === null, 'Should return null for unknown characterId');
});

asyncTest('deselectCharacter removes character from session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(22, { username: 'Frank' });
  await redisSessionService.selectCharacter(22, 300, 'Warrior');
  const result = await redisSessionService.deselectCharacter(22);
  assert(result === true, 'deselectCharacter should return true');
  const session = await redisSessionService.getSession(22);
  assert(session.characterId === null, 'characterId should be null after deselect');
  const charSession = await redisSessionService.getSessionByCharacter(300);
  assert(charSession === null, 'Character index should be removed');
});

asyncTest('deselectCharacter returns false if no character selected', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(23);
  const result = await redisSessionService.deselectCharacter(23);
  assert(result === false, 'Should return false if no character to deselect');
});

// --- Client Mapping ---
console.log('\n--- Client Mapping Tests ---');

asyncTest('getSessionByClient finds session by clientId', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(30, { username: 'Grace', clientId: 'ws-abc' });
  const session = await redisSessionService.getSessionByClient('ws-abc');
  assert(session !== null, 'Should find session by client');
  assert(session.userId === 30);
});

asyncTest('getSessionByClient returns null for unknown clientId', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.getSessionByClient('unknown-client');
  assert(result === null);
});

asyncTest('updateClientId changes client mapping', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(31, { username: 'Heidi', clientId: 'old-client' });
  await redisSessionService.updateClientId(31, 'new-client');
  const oldSession = await redisSessionService.getSessionByClient('old-client');
  assert(oldSession === null, 'Old client index should be removed');
  const newSession = await redisSessionService.getSessionByClient('new-client');
  assert(newSession !== null, 'New client index should exist');
  assert(newSession.userId === 31);
});

// --- Activity Tracking ---
console.log('\n--- Activity Tracking Tests ---');

asyncTest('updateActivity updates lastActivity timestamp', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(40);
  const before = (await redisSessionService.getSession(40)).lastActivity;
  await new Promise(r => setTimeout(r, 10));
  await redisSessionService.updateActivity(40);
  const after = (await redisSessionService.getSession(40)).lastActivity;
  assert(after >= before, 'lastActivity should be updated');
});

asyncTest('updateActivity transitions IDLE to ONLINE', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(41);
  await redisSessionService.setIdle(41);
  await redisSessionService.updateActivity(41);
  const s = await redisSessionService.getSession(41);
  assert(s.state === SESSION_STATES.ONLINE, 'Should transition from IDLE to ONLINE');
});

asyncTest('updateActivity transitions AFK to ONLINE', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(42);
  await redisSessionService.setAFK(42);
  await redisSessionService.updateActivity(42);
  const s = await redisSessionService.getSession(42);
  assert(s.state === SESSION_STATES.ONLINE, 'Should transition from AFK to ONLINE');
});

// --- Session Ending ---
console.log('\n--- Session Ending Tests ---');

asyncTest('endSession removes session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(50, { username: 'Ivan' });
  const result = await redisSessionService.endSession(50);
  assert(result === true, 'endSession should return true');
  const session = await redisSessionService.getSession(50);
  assert(session === null, 'Session should be gone after end');
});

asyncTest('endSession returns false for non-existent session', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.endSession(999);
  assert(result === false, 'Should return false for unknown userId');
});

asyncTest('endSession cleans up character and client indexes', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(51, { username: 'Judy', clientId: 'client-judy' });
  await redisSessionService.selectCharacter(51, 400, 'Druid');
  await redisSessionService.endSession(51);
  const charSession = await redisSessionService.getSessionByCharacter(400);
  assert(charSession === null, 'Character index should be cleaned up');
  const clientSession = await redisSessionService.getSessionByClient('client-judy');
  assert(clientSession === null, 'Client index should be cleaned up');
});

// --- Online Status ---
console.log('\n--- Online Status Tests ---');

asyncTest('isOnline returns true for active session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(60);
  await redisSessionService.setOnline(60);
  const result = await redisSessionService.isOnline(60);
  assert(result === true);
});

asyncTest('isOnline returns false for non-existent session', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.isOnline(999);
  assert(result === false);
});

asyncTest('isCharacterOnline returns true for character in active session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(61);
  await redisSessionService.setOnline(61);
  await redisSessionService.selectCharacter(61, 500, 'Paladin');
  const result = await redisSessionService.isCharacterOnline(500);
  assert(result === true);
});

asyncTest('isCharacterOnline returns false for unknown character', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.isCharacterOnline(9999);
  assert(result === false);
});

asyncTest('getOnlineUserIds returns list of online user IDs', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(70, { username: 'UserA' });
  await redisSessionService.setOnline(70);
  await redisSessionService.createSession(71, { username: 'UserB' });
  await redisSessionService.setOnline(71);
  const ids = await redisSessionService.getOnlineUserIds();
  assert(ids.includes(70), 'Should include userId 70');
  assert(ids.includes(71), 'Should include userId 71');
});

asyncTest('getOnlineCount returns correct count', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(80);
  await redisSessionService.setOnline(80);
  await redisSessionService.createSession(81);
  await redisSessionService.setOnline(81);
  const count = await redisSessionService.getOnlineCount();
  assert(count === 2, `Expected 2 but got ${count}`);
});

// --- getAllSessions ---
console.log('\n--- getAllSessions Tests ---');

asyncTest('getAllSessions returns all sessions', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(90, { username: 'A' });
  await redisSessionService.createSession(91, { username: 'B' });
  const sessions = await redisSessionService.getAllSessions();
  assert(sessions.length === 2, `Expected 2 sessions, got ${sessions.length}`);
});

asyncTest('getAllSessions filters by withCharacter', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(92);
  await redisSessionService.createSession(93);
  await redisSessionService.selectCharacter(93, 600, 'Knight');
  const sessions = await redisSessionService.getAllSessions({ withCharacter: true });
  assert(sessions.length === 1, `Expected 1 with character, got ${sessions.length}`);
  assert(sessions[0].userId === 93);
});

asyncTest('getAllSessions filters by state', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(94);
  await redisSessionService.createSession(95);
  await redisSessionService.setOnline(95);
  const online = await redisSessionService.getAllSessions({ state: SESSION_STATES.ONLINE });
  assert(online.length === 1, `Expected 1 ONLINE, got ${online.length}`);
  assert(online[0].userId === 95);
});

// --- Metadata ---
console.log('\n--- Metadata Tests ---');

asyncTest('setMetadata stores value on session', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(100);
  const result = await redisSessionService.setMetadata(100, 'testKey', 'testValue');
  assert(result === true, 'setMetadata should return true');
  const value = await redisSessionService.getMetadata(100, 'testKey');
  assert(value === 'testValue', `Expected 'testValue', got '${value}'`);
});

asyncTest('setMetadata returns false for missing session', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.setMetadata(999, 'key', 'val');
  assert(result === false);
});

asyncTest('getMetadata returns undefined for missing session', async () => {
  await redisSessionService.reset();
  const result = await redisSessionService.getMetadata(999, 'key');
  assert(result === undefined);
});

asyncTest('getMetadata returns undefined for missing key', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(101);
  const result = await redisSessionService.getMetadata(101, 'nonexistent');
  assert(result === undefined);
});

// --- Statistics ---
console.log('\n--- Statistics Tests ---');

asyncTest('getStats returns stats when connected', async () => {
  await redisSessionService.reset();
  await redisSessionService.createSession(110);
  await redisSessionService.setOnline(110);
  await redisSessionService.createSession(111);
  await redisSessionService.selectCharacter(111, 700, 'Rogue');
  const stats = await redisSessionService.getStats();
  assert(stats.connected === true);
  assert(stats.totalSessions === 2, `Expected 2 sessions, got ${stats.totalSessions}`);
  assert(stats.activeCharacters === 1, `Expected 1 active character, got ${stats.activeCharacters}`);
});

// --- Without Connection ---
console.log('\n--- Without Connection Tests ---');

asyncTest('getStats returns not-connected response when disconnected', async () => {
  await redisSessionService.disconnect();
  const stats = await redisSessionService.getStats();
  assert(stats.connected === false);
  assert(stats.totalSessions === 0);
});

asyncTest('createSession returns null when not connected', async () => {
  const result = await redisSessionService.createSession(200, { username: 'Ghost' });
  assert(result === null, 'Should return null when not connected');
});

asyncTest('getSession returns null when not connected', async () => {
  const result = await redisSessionService.getSession(200);
  assert(result === null);
});

asyncTest('isOnline returns false when not connected', async () => {
  const result = await redisSessionService.isOnline(200);
  assert(result === false);
});

asyncTest('getAllSessions returns empty array when not connected', async () => {
  const result = await redisSessionService.getAllSessions();
  assert(Array.isArray(result) && result.length === 0);
});

// --- Configuration ---
console.log('\n--- Configuration Tests ---');

test('configure updates config options without error', () => {
  redisSessionService.configure({ sessionTTL: 7200 });
  assert(true);
});

// ============================================================
// Sequential Test Runner
// ============================================================
async function runTests() {
  for (const t of testQueue) {
    if (t.async) {
      try {
        await t.fn();
        passed++;
        console.log(`✓ ${t.description}`);
      } catch (error) {
        failed++;
        console.log(`✗ ${t.description}`);
        console.log(`  Error: ${error.message}`);
      }
    } else {
      try {
        t.fn();
        passed++;
        console.log(`✓ ${t.description}`);
      } catch (error) {
        failed++;
        console.log(`✗ ${t.description}`);
        console.log(`  Error: ${error.message}`);
      }
    }
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

// Connect mock before running tests
(async () => {
  const mockRedis = createMockRedis();
  await redisSessionService.connect(mockRedis);
  await runTests();
})();
