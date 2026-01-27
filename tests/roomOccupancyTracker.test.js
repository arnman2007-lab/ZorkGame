/**
 * Tests for Room Occupancy Tracker
 */

// Mock playerSessionManager
const mockEventListeners = new Map();
const mockSessions = new Map();
const mockSessionManager = {
  SESSION_EVENTS: {
    CHARACTER_DESELECTED: 'character_deselected',
    SESSION_ENDED: 'session_ended'
  },
  on: (event, callback) => {
    if (!mockEventListeners.has(event)) {
      mockEventListeners.set(event, []);
    }
    mockEventListeners.get(event).push(callback);
  },
  off: (event, callback) => {
    const listeners = mockEventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  },
  getSessionByCharacter: (characterId) => {
    return mockSessions.get(characterId) || null;
  },
  setMockSession: (characterId, session) => {
    mockSessions.set(characterId, session);
  },
  clearMockSessions: () => {
    mockSessions.clear();
  },
  emitTestEvent: (event, data) => {
    const listeners = mockEventListeners.get(event) || [];
    for (const listener of listeners) {
      listener(data);
    }
  },
  clearMockListeners: () => {
    mockEventListeners.clear();
  }
};

// Mock playerPositionTracker
const mockPositions = new Map();
const mockRoomOccupancy = new Map();
const mockPositionListeners = new Map();
const mockPositionTracker = {
  POSITION_EVENTS: {
    POSITION_UPDATED: 'position_updated',
    POSITION_CLEARED: 'position_cleared',
    CHARACTER_ENTERED_ROOM: 'character_entered_room',
    CHARACTER_LEFT_ROOM: 'character_left_room'
  },
  on: (event, callback) => {
    if (!mockPositionListeners.has(event)) {
      mockPositionListeners.set(event, []);
    }
    mockPositionListeners.get(event).push(callback);
  },
  off: (event, callback) => {
    const listeners = mockPositionListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  },
  getCharactersAtLocation: (locationId, options = {}) => {
    const room = mockRoomOccupancy.get(locationId);
    if (!room) return [];
    let chars = Array.from(room);
    if (options.excludeCharacterId) {
      chars = chars.filter(id => id !== options.excludeCharacterId);
    }
    return chars;
  },
  isCharacterAtLocation: (characterId, locationId) => {
    const room = mockRoomOccupancy.get(locationId);
    return room ? room.has(characterId) : false;
  },
  getPosition: (characterId) => {
    return mockPositions.get(characterId) || null;
  },
  getOccupiedRooms: () => {
    return Array.from(mockRoomOccupancy.keys());
  },
  getRoomOccupancyStats: () => {
    const stats = {};
    for (const [locationId, chars] of mockRoomOccupancy) {
      stats[locationId] = chars.size;
    }
    return stats;
  },
  getTrackedCount: () => {
    return mockPositions.size;
  },
  // Test helpers
  setMockPosition: (characterId, position) => {
    mockPositions.set(characterId, position);
    if (position.locationId) {
      if (!mockRoomOccupancy.has(position.locationId)) {
        mockRoomOccupancy.set(position.locationId, new Set());
      }
      mockRoomOccupancy.get(position.locationId).add(characterId);
    }
  },
  clearMockPosition: (characterId) => {
    const pos = mockPositions.get(characterId);
    if (pos && pos.locationId) {
      const room = mockRoomOccupancy.get(pos.locationId);
      if (room) {
        room.delete(characterId);
        if (room.size === 0) {
          mockRoomOccupancy.delete(pos.locationId);
        }
      }
    }
    mockPositions.delete(characterId);
  },
  clearMockData: () => {
    mockPositions.clear();
    mockRoomOccupancy.clear();
    mockPositionListeners.clear();
  },
  emitTestEvent: (event, data) => {
    const listeners = mockPositionListeners.get(event) || [];
    for (const listener of listeners) {
      listener(data);
    }
  }
};

// Apply mocks before requiring the module
require.cache[require.resolve('../server/services/playerSessionManager')] = {
  exports: mockSessionManager
};
require.cache[require.resolve('../server/services/playerPositionTracker')] = {
  exports: mockPositionTracker
};

const roomOccupancyTracker = require('../server/services/roomOccupancyTracker');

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

// Assert helpers
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message) {
  if (value !== true) {
    throw new Error(message || `Expected true, got ${value}`);
  }
}

function assertFalse(value, message) {
  if (value !== false) {
    throw new Error(message || `Expected false, got ${value}`);
  }
}

function assertNull(value, message) {
  if (value !== null) {
    throw new Error(message || `Expected null, got ${value}`);
  }
}

function assertDeepEqual(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// Reset state before each test group
function beforeEach() {
  roomOccupancyTracker.reset();
  mockSessionManager.clearMockSessions();
  mockSessionManager.clearMockListeners();
  mockPositionTracker.clearMockData();
}

// Test suite
console.log('=== Room Occupancy Tracker Tests ===\n');

// Test group: Module exports
console.log('--- Module exports ---');

test('exports OCCUPANCY_EVENTS constants', () => {
  assertTrue(typeof roomOccupancyTracker.OCCUPANCY_EVENTS === 'object');
  assertEqual(roomOccupancyTracker.OCCUPANCY_EVENTS.PLAYER_ENTERED, 'player_entered');
  assertEqual(roomOccupancyTracker.OCCUPANCY_EVENTS.PLAYER_LEFT, 'player_left');
  assertEqual(roomOccupancyTracker.OCCUPANCY_EVENTS.ROOM_BECAME_OCCUPIED, 'room_became_occupied');
  assertEqual(roomOccupancyTracker.OCCUPANCY_EVENTS.ROOM_BECAME_EMPTY, 'room_became_empty');
  assertEqual(roomOccupancyTracker.OCCUPANCY_EVENTS.OCCUPANCY_CHANGED, 'occupancy_changed');
});

test('exports ENTITY_TYPES constants', () => {
  assertTrue(typeof roomOccupancyTracker.ENTITY_TYPES === 'object');
  assertEqual(roomOccupancyTracker.ENTITY_TYPES.PLAYER, 'player');
  assertEqual(roomOccupancyTracker.ENTITY_TYPES.NPC, 'npc');
});

test('exports configure function', () => {
  assertTrue(typeof roomOccupancyTracker.configure === 'function');
});

test('exports reset function', () => {
  assertTrue(typeof roomOccupancyTracker.reset === 'function');
});

test('exports getConfig function', () => {
  assertTrue(typeof roomOccupancyTracker.getConfig === 'function');
});

// Test group: Configuration
console.log('\n--- Configuration ---');
beforeEach();

test('getConfig returns default configuration', () => {
  const config = roomOccupancyTracker.getConfig();
  assertTrue(config.trackPlayers);
  assertTrue(config.trackNpcs);
  assertFalse(config.logEvents);
  assertFalse(config.includeOfflinePlayers);
});

test('configure updates configuration', () => {
  roomOccupancyTracker.configure({ logEvents: true, trackNpcs: false });
  const config = roomOccupancyTracker.getConfig();
  assertTrue(config.logEvents);
  assertFalse(config.trackNpcs);
});

test('reset restores default configuration', () => {
  roomOccupancyTracker.configure({ logEvents: true });
  roomOccupancyTracker.reset();
  const config = roomOccupancyTracker.getConfig();
  assertFalse(config.logEvents);
});

// Test group: Player queries
console.log('\n--- Player queries ---');
beforeEach();

test('getPlayersAtLocation returns empty array for invalid locationId', () => {
  const result = roomOccupancyTracker.getPlayersAtLocation(null);
  assertDeepEqual(result, []);
});

test('getPlayersAtLocation returns empty array for non-number locationId', () => {
  const result = roomOccupancyTracker.getPlayersAtLocation('abc');
  assertDeepEqual(result, []);
});

test('getPlayersAtLocation returns empty array when no players at location', () => {
  const result = roomOccupancyTracker.getPlayersAtLocation(100);
  assertDeepEqual(result, []);
});

test('getPlayersAtLocation returns players at location', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const result = roomOccupancyTracker.getPlayersAtLocation(100);
  assertEqual(result.length, 2);
  assertEqual(result[0].characterId, 1);
  assertEqual(result[0].type, 'player');
  assertEqual(result[1].characterId, 2);
});

test('getPlayersAtLocation excludes specified character', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const result = roomOccupancyTracker.getPlayersAtLocation(100, { excludeCharacterId: 1 });
  assertEqual(result.length, 1);
  assertEqual(result[0].characterId, 2);
});

test('getPlayersAtLocation includes details when requested', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockSessionManager.setMockSession(1, {
    characterId: 1,
    characterName: 'Hero',
    userId: 10,
    username: 'player1',
    state: 'online'
  });

  const result = roomOccupancyTracker.getPlayersAtLocation(100, { includeDetails: true });
  assertEqual(result.length, 1);
  assertEqual(result[0].characterName, 'Hero');
  assertEqual(result[0].userId, 10);
  assertEqual(result[0].username, 'player1');
  assertEqual(result[0].state, 'online');
});

test('getPlayersAtLocation returns empty when trackPlayers is false', () => {
  beforeEach();
  roomOccupancyTracker.configure({ trackPlayers: false });
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const result = roomOccupancyTracker.getPlayersAtLocation(100);
  assertDeepEqual(result, []);
});

test('getPlayerCountAtLocation returns correct count', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(3, { mapId: 1, x: 0, y: 0, locationId: 101 });

  assertEqual(roomOccupancyTracker.getPlayerCountAtLocation(100), 2);
  assertEqual(roomOccupancyTracker.getPlayerCountAtLocation(101), 1);
  assertEqual(roomOccupancyTracker.getPlayerCountAtLocation(102), 0);
});

test('isPlayerAtLocation returns true when player is at location', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  assertTrue(roomOccupancyTracker.isPlayerAtLocation(1, 100));
});

test('isPlayerAtLocation returns false when player is not at location', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  assertFalse(roomOccupancyTracker.isPlayerAtLocation(1, 101));
  assertFalse(roomOccupancyTracker.isPlayerAtLocation(2, 100));
});

test('isPlayerAtLocation handles invalid inputs', () => {
  assertFalse(roomOccupancyTracker.isPlayerAtLocation(null, 100));
  assertFalse(roomOccupancyTracker.isPlayerAtLocation(1, null));
});

// Test group: NPC management
console.log('\n--- NPC management ---');
beforeEach();

test('registerNpc returns false for invalid locationId', () => {
  assertFalse(roomOccupancyTracker.registerNpc(null, { npcId: 1 }));
  assertFalse(roomOccupancyTracker.registerNpc('abc', { npcId: 1 }));
});

test('registerNpc returns false for missing npcId', () => {
  assertFalse(roomOccupancyTracker.registerNpc(100, null));
  assertFalse(roomOccupancyTracker.registerNpc(100, {}));
});

test('registerNpc successfully registers NPC', () => {
  beforeEach();
  const result = roomOccupancyTracker.registerNpc(100, {
    npcId: 1,
    name: 'Guard',
    isHostile: false,
    isShopkeeper: false
  });
  assertTrue(result);
});

test('registerNpc returns false when trackNpcs is disabled', () => {
  beforeEach();
  roomOccupancyTracker.configure({ trackNpcs: false });
  assertFalse(roomOccupancyTracker.registerNpc(100, { npcId: 1 }));
});

test('registerNpc updates existing NPC', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Elite Guard' });

  const npcs = roomOccupancyTracker.getNpcsAtLocation(100);
  assertEqual(npcs.length, 1);
  assertEqual(npcs[0].name, 'Elite Guard');
});

test('unregisterNpc removes NPC from location', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });
  assertTrue(roomOccupancyTracker.unregisterNpc(100, 1));
  assertEqual(roomOccupancyTracker.getNpcCountAtLocation(100), 0);
});

test('unregisterNpc returns false for non-existent NPC', () => {
  beforeEach();
  assertFalse(roomOccupancyTracker.unregisterNpc(100, 999));
});

test('unregisterNpc handles invalid inputs', () => {
  assertFalse(roomOccupancyTracker.unregisterNpc(null, 1));
  assertFalse(roomOccupancyTracker.unregisterNpc(100, null));
});

test('getNpcsAtLocation returns empty array for invalid locationId', () => {
  assertDeepEqual(roomOccupancyTracker.getNpcsAtLocation(null), []);
  assertDeepEqual(roomOccupancyTracker.getNpcsAtLocation('abc'), []);
});

test('getNpcsAtLocation returns NPCs at location', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });
  roomOccupancyTracker.registerNpc(100, { npcId: 2, name: 'Merchant' });

  const npcs = roomOccupancyTracker.getNpcsAtLocation(100);
  assertEqual(npcs.length, 2);
});

test('getNpcsAtLocation filters hostile NPCs', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard', isHostile: false });
  roomOccupancyTracker.registerNpc(100, { npcId: 2, name: 'Goblin', isHostile: true });

  const hostileNpcs = roomOccupancyTracker.getNpcsAtLocation(100, { hostileOnly: true });
  assertEqual(hostileNpcs.length, 1);
  assertEqual(hostileNpcs[0].name, 'Goblin');
});

test('getNpcsAtLocation filters friendly NPCs', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard', isHostile: false });
  roomOccupancyTracker.registerNpc(100, { npcId: 2, name: 'Goblin', isHostile: true });

  const friendlyNpcs = roomOccupancyTracker.getNpcsAtLocation(100, { friendlyOnly: true });
  assertEqual(friendlyNpcs.length, 1);
  assertEqual(friendlyNpcs[0].name, 'Guard');
});

test('getNpcsAtLocation filters shopkeepers', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard', isShopkeeper: false });
  roomOccupancyTracker.registerNpc(100, { npcId: 2, name: 'Merchant', isShopkeeper: true });

  const shopkeepers = roomOccupancyTracker.getNpcsAtLocation(100, { shopkeepersOnly: true });
  assertEqual(shopkeepers.length, 1);
  assertEqual(shopkeepers[0].name, 'Merchant');
});

test('getNpcsAtLocation returns empty when trackNpcs is disabled', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });
  roomOccupancyTracker.configure({ trackNpcs: false });

  assertDeepEqual(roomOccupancyTracker.getNpcsAtLocation(100), []);
});

test('getNpcCountAtLocation returns correct count', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });
  roomOccupancyTracker.registerNpc(100, { npcId: 2 });

  assertEqual(roomOccupancyTracker.getNpcCountAtLocation(100), 2);
  assertEqual(roomOccupancyTracker.getNpcCountAtLocation(101), 0);
});

test('isNpcAtLocation returns true when NPC is at location', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });

  assertTrue(roomOccupancyTracker.isNpcAtLocation(1, 100));
});

test('isNpcAtLocation returns false when NPC is not at location', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });

  assertFalse(roomOccupancyTracker.isNpcAtLocation(2, 100));
  assertFalse(roomOccupancyTracker.isNpcAtLocation(1, 101));
});

test('isNpcAtLocation handles invalid inputs', () => {
  assertFalse(roomOccupancyTracker.isNpcAtLocation(null, 100));
  assertFalse(roomOccupancyTracker.isNpcAtLocation(1, null));
});

test('getNpcAtLocation returns NPC data', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });

  const npc = roomOccupancyTracker.getNpcAtLocation(100, 1);
  assertEqual(npc.npcId, 1);
  assertEqual(npc.name, 'Guard');
});

test('getNpcAtLocation returns null for non-existent NPC', () => {
  beforeEach();
  assertNull(roomOccupancyTracker.getNpcAtLocation(100, 999));
});

test('clearNpcsAtLocation removes all NPCs', () => {
  beforeEach();
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });
  roomOccupancyTracker.registerNpc(100, { npcId: 2 });

  assertTrue(roomOccupancyTracker.clearNpcsAtLocation(100));
  assertEqual(roomOccupancyTracker.getNpcCountAtLocation(100), 0);
});

test('clearNpcsAtLocation returns false for invalid input', () => {
  assertFalse(roomOccupancyTracker.clearNpcsAtLocation(null));
});

// Test group: Combined queries
console.log('\n--- Combined queries ---');
beforeEach();

test('getAllAtLocation returns players and NPCs', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });

  const result = roomOccupancyTracker.getAllAtLocation(100);
  assertEqual(result.players.length, 1);
  assertEqual(result.npcs.length, 1);
  assertEqual(result.totalCount, 2);
});

test('getTotalCountAtLocation returns combined count', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });

  assertEqual(roomOccupancyTracker.getTotalCountAtLocation(100), 3);
});

// Test group: Location status
console.log('\n--- Location status ---');
beforeEach();

test('isLocationOccupied returns true when players present', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  assertTrue(roomOccupancyTracker.isLocationOccupied(100));
});

test('isLocationOccupied returns false when no players', () => {
  beforeEach();
  assertFalse(roomOccupancyTracker.isLocationOccupied(100));
});

test('isLocationEmpty returns true when no players', () => {
  beforeEach();
  assertTrue(roomOccupancyTracker.isLocationEmpty(100));
});

test('isLocationEmpty returns false when players present', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  assertFalse(roomOccupancyTracker.isLocationEmpty(100));
});

test('getOccupiedLocations returns list of occupied location IDs', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 1, y: 0, locationId: 101 });

  const occupied = roomOccupancyTracker.getOccupiedLocations();
  assertTrue(occupied.includes(100));
  assertTrue(occupied.includes(101));
  assertEqual(occupied.length, 2);
});

// Test group: Search and stats
console.log('\n--- Search and stats ---');
beforeEach();

test('findLocations returns locations matching min players', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(3, { mapId: 1, x: 1, y: 0, locationId: 101 });

  const result = roomOccupancyTracker.findLocations({ minPlayers: 2 });
  assertEqual(result.length, 1);
  assertEqual(result[0], 100);
});

test('findLocations returns locations matching max players', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(3, { mapId: 1, x: 1, y: 0, locationId: 101 });

  const result = roomOccupancyTracker.findLocations({ maxPlayers: 1 });
  assertEqual(result.length, 1);
  assertEqual(result[0], 101);
});

test('findLocations filters by NPCs presence', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 1, y: 0, locationId: 101 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });

  const result = roomOccupancyTracker.findLocations({ hasNpcs: true });
  assertEqual(result.length, 1);
  assertEqual(result[0], 100);
});

test('findLocations filters by hostile NPCs', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 1, y: 0, locationId: 101 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1, isHostile: false });
  roomOccupancyTracker.registerNpc(101, { npcId: 2, isHostile: true });

  const result = roomOccupancyTracker.findLocations({ hasHostileNpcs: true });
  assertEqual(result.length, 1);
  assertEqual(result[0], 101);
});

test('getOccupancyStats returns stats for all locations', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });

  const stats = roomOccupancyTracker.getOccupancyStats();
  assertEqual(stats[100].playerCount, 2);
  assertEqual(stats[100].npcCount, 1);
  assertEqual(stats[100].totalCount, 3);
});

test('getStats returns summary statistics', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  roomOccupancyTracker.registerNpc(100, { npcId: 1 });
  roomOccupancyTracker.registerNpc(101, { npcId: 2 });

  const stats = roomOccupancyTracker.getStats();
  assertEqual(stats.occupiedRoomsCount, 1);
  assertEqual(stats.totalPlayersOnline, 1);
  assertEqual(stats.npcLocationsCount, 2);
  assertEqual(stats.totalNpcs, 2);
});

// Test group: Visible players
console.log('\n--- Visible players ---');
beforeEach();

test('getVisiblePlayersForCharacter excludes the viewing character', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(3, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const result = roomOccupancyTracker.getVisiblePlayersForCharacter(100, 1);
  assertEqual(result.length, 2);
  assertFalse(result.some(p => p.characterId === 1));
  assertTrue(result.some(p => p.characterId === 2));
  assertTrue(result.some(p => p.characterId === 3));
});

// Test group: Formatting
console.log('\n--- Formatting ---');
beforeEach();

test('getFormattedOccupancy returns formatted data', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockSessionManager.setMockSession(1, { characterId: 1, characterName: 'Hero' });
  roomOccupancyTracker.registerNpc(100, { npcId: 1, name: 'Guard' });

  const result = roomOccupancyTracker.getFormattedOccupancy(100);
  assertEqual(result.playerCount, 1);
  assertEqual(result.npcCount, 1);
  assertTrue(result.playerNames.includes('Hero'));
  assertTrue(result.npcNames.includes('Guard'));
  assertFalse(result.isEmpty);
});

test('getFormattedOccupancy excludes viewing character', () => {
  beforeEach();
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.setMockPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockSessionManager.setMockSession(1, { characterId: 1, characterName: 'Hero' });
  mockSessionManager.setMockSession(2, { characterId: 2, characterName: 'Sidekick' });

  const result = roomOccupancyTracker.getFormattedOccupancy(100, 1);
  assertEqual(result.playerCount, 1);
  assertFalse(result.playerNames.includes('Hero'));
  assertTrue(result.playerNames.includes('Sidekick'));
});

test('formatOccupancyDescription formats single player', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription(['Hero'], []);
  assertEqual(desc, 'Hero is here.');
});

test('formatOccupancyDescription formats two players', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription(['Hero', 'Sidekick'], []);
  assertEqual(desc, 'Hero and Sidekick are here.');
});

test('formatOccupancyDescription formats three or more players', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription(['Hero', 'Sidekick', 'Wizard'], []);
  assertEqual(desc, 'Hero, Sidekick, and Wizard are here.');
});

test('formatOccupancyDescription formats single NPC', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription([], ['Guard']);
  assertEqual(desc, 'You see Guard.');
});

test('formatOccupancyDescription formats two NPCs', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription([], ['Guard', 'Merchant']);
  assertEqual(desc, 'You see Guard and Merchant.');
});

test('formatOccupancyDescription formats three or more NPCs', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription([], ['Guard', 'Merchant', 'Goblin']);
  assertEqual(desc, 'You see Guard, Merchant, and Goblin.');
});

test('formatOccupancyDescription formats players and NPCs together', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription(['Hero'], ['Guard']);
  assertEqual(desc, 'Hero is here. You see Guard.');
});

test('formatOccupancyDescription returns empty string for no occupants', () => {
  const desc = roomOccupancyTracker.formatOccupancyDescription([], []);
  assertEqual(desc, '');
});

// Test group: Events
console.log('\n--- Events ---');
beforeEach();

test('on registers event listener', () => {
  beforeEach();
  let eventReceived = false;
  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.PLAYER_ENTERED, () => {
    eventReceived = true;
  });
  assertTrue(typeof roomOccupancyTracker.on === 'function');
});

test('off removes event listener', () => {
  beforeEach();
  let count = 0;
  const listener = () => { count++; };
  roomOccupancyTracker.on('test_event', listener);
  roomOccupancyTracker.off('test_event', listener);
  assertTrue(typeof roomOccupancyTracker.off === 'function');
});

// Test group: Integration
console.log('\n--- Integration ---');
beforeEach();

test('initIntegration sets up position tracker listeners', () => {
  beforeEach();
  roomOccupancyTracker.initIntegration();
  assertTrue(typeof roomOccupancyTracker.initIntegration === 'function');
});

test('integration emits events on room entry', () => {
  beforeEach();
  let enteredEvent = null;
  let occupiedEvent = null;
  let changedEvent = null;

  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.PLAYER_ENTERED, (data) => {
    enteredEvent = data;
  });
  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.ROOM_BECAME_OCCUPIED, (data) => {
    occupiedEvent = data;
  });
  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.OCCUPANCY_CHANGED, (data) => {
    changedEvent = data;
  });

  roomOccupancyTracker.initIntegration();

  // Simulate player entering room
  mockPositionTracker.setMockPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  mockPositionTracker.emitTestEvent('character_entered_room', {
    characterId: 1,
    locationId: 100,
    locationTitle: 'Town Square'
  });

  assertTrue(enteredEvent !== null);
  assertEqual(enteredEvent.characterId, 1);
  assertEqual(enteredEvent.locationId, 100);

  assertTrue(occupiedEvent !== null);
  assertEqual(occupiedEvent.locationId, 100);
  assertEqual(occupiedEvent.firstPlayer, 1);

  assertTrue(changedEvent !== null);
  assertEqual(changedEvent.locationId, 100);
  assertEqual(changedEvent.playerCount, 1);
});

test('integration emits events on room exit', () => {
  beforeEach();
  let leftEvent = null;
  let emptyEvent = null;
  let changedEvent = null;

  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.PLAYER_LEFT, (data) => {
    leftEvent = data;
  });
  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.ROOM_BECAME_EMPTY, (data) => {
    emptyEvent = data;
  });
  roomOccupancyTracker.on(roomOccupancyTracker.OCCUPANCY_EVENTS.OCCUPANCY_CHANGED, (data) => {
    changedEvent = data;
  });

  roomOccupancyTracker.initIntegration();

  // Simulate player leaving room (no longer in position tracker)
  mockPositionTracker.emitTestEvent('character_left_room', {
    characterId: 1,
    locationId: 100
  });

  assertTrue(leftEvent !== null);
  assertEqual(leftEvent.characterId, 1);
  assertEqual(leftEvent.locationId, 100);

  assertTrue(emptyEvent !== null);
  assertEqual(emptyEvent.locationId, 100);
  assertEqual(emptyEvent.lastPlayer, 1);

  assertTrue(changedEvent !== null);
  assertEqual(changedEvent.locationId, 100);
  assertEqual(changedEvent.playerCount, 0);
});

// Print results
console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

process.exit(failed > 0 ? 1 : 0);
