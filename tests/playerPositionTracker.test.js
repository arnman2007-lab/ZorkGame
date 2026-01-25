/**
 * Tests for Player Position Tracker
 */

// We need to mock playerSessionManager before requiring playerPositionTracker
const mockEventListeners = new Map();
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

// Mock the module
require.cache[require.resolve('../server/services/playerSessionManager')] = {
  exports: mockSessionManager
};

const playerPositionTracker = require('../server/services/playerPositionTracker');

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

// Test suite
console.log('=== Player Position Tracker Tests ===\n');

// Test group: Module exports
test('exports POSITION_EVENTS constants', () => {
  assertTrue(typeof playerPositionTracker.POSITION_EVENTS === 'object');
  assertEqual(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, 'position_updated');
  assertEqual(playerPositionTracker.POSITION_EVENTS.POSITION_CLEARED, 'position_cleared');
  assertEqual(playerPositionTracker.POSITION_EVENTS.CHARACTER_ENTERED_ROOM, 'character_entered_room');
  assertEqual(playerPositionTracker.POSITION_EVENTS.CHARACTER_LEFT_ROOM, 'character_left_room');
});

test('exports configure function', () => {
  assertTrue(typeof playerPositionTracker.configure === 'function');
});

test('exports reset function', () => {
  assertTrue(typeof playerPositionTracker.reset === 'function');
});

test('exports getConfig function', () => {
  assertTrue(typeof playerPositionTracker.getConfig === 'function');
});

test('exports setPosition function', () => {
  assertTrue(typeof playerPositionTracker.setPosition === 'function');
});

test('exports updateFromMoveResult function', () => {
  assertTrue(typeof playerPositionTracker.updateFromMoveResult === 'function');
});

test('exports getPosition function', () => {
  assertTrue(typeof playerPositionTracker.getPosition === 'function');
});

test('exports hasPosition function', () => {
  assertTrue(typeof playerPositionTracker.hasPosition === 'function');
});

test('exports clearPosition function', () => {
  assertTrue(typeof playerPositionTracker.clearPosition === 'function');
});

test('exports syncFromDatabase function', () => {
  assertTrue(typeof playerPositionTracker.syncFromDatabase === 'function');
});

test('exports getCharactersAtLocation function', () => {
  assertTrue(typeof playerPositionTracker.getCharactersAtLocation === 'function');
});

test('exports getPositionsAtLocation function', () => {
  assertTrue(typeof playerPositionTracker.getPositionsAtLocation === 'function');
});

test('exports getCharacterCountAtLocation function', () => {
  assertTrue(typeof playerPositionTracker.getCharacterCountAtLocation === 'function');
});

test('exports isCharacterAtLocation function', () => {
  assertTrue(typeof playerPositionTracker.isCharacterAtLocation === 'function');
});

test('exports getOccupiedRooms function', () => {
  assertTrue(typeof playerPositionTracker.getOccupiedRooms === 'function');
});

test('exports getRoomOccupancyStats function', () => {
  assertTrue(typeof playerPositionTracker.getRoomOccupancyStats === 'function');
});

test('exports getAllPositions function', () => {
  assertTrue(typeof playerPositionTracker.getAllPositions === 'function');
});

test('exports getTrackedCount function', () => {
  assertTrue(typeof playerPositionTracker.getTrackedCount === 'function');
});

test('exports on function', () => {
  assertTrue(typeof playerPositionTracker.on === 'function');
});

test('exports off function', () => {
  assertTrue(typeof playerPositionTracker.off === 'function');
});

test('exports getStats function', () => {
  assertTrue(typeof playerPositionTracker.getStats === 'function');
});

test('exports initSessionIntegration function', () => {
  assertTrue(typeof playerPositionTracker.initSessionIntegration === 'function');
});

// Test group: Configuration
test('getConfig returns default configuration', () => {
  playerPositionTracker.reset();
  const config = playerPositionTracker.getConfig();
  assertTrue(config.trackRoomOccupancy === true);
  assertTrue(config.logEvents === false);
});

test('configure updates configuration', () => {
  playerPositionTracker.reset();
  playerPositionTracker.configure({ logEvents: true });
  const config = playerPositionTracker.getConfig();
  assertTrue(config.logEvents === true);
});

test('reset clears configuration to defaults', () => {
  playerPositionTracker.configure({ logEvents: true, trackRoomOccupancy: false });
  playerPositionTracker.reset();
  const config = playerPositionTracker.getConfig();
  assertTrue(config.trackRoomOccupancy === true);
  assertTrue(config.logEvents === false);
});

// Test group: setPosition
test('setPosition requires valid characterId', () => {
  playerPositionTracker.reset();

  let result = playerPositionTracker.setPosition(null, { mapId: 1, x: 0, y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');

  result = playerPositionTracker.setPosition('invalid', { mapId: 1, x: 0, y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');

  result = playerPositionTracker.setPosition(undefined, { mapId: 1, x: 0, y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('setPosition requires valid position data object', () => {
  playerPositionTracker.reset();

  let result = playerPositionTracker.setPosition(1, null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_POSITION');

  result = playerPositionTracker.setPosition(1, 'invalid');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_POSITION');
});

test('setPosition requires mapId, x, and y as numbers', () => {
  playerPositionTracker.reset();

  let result = playerPositionTracker.setPosition(1, { mapId: '1', x: 0, y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COORDINATES');

  result = playerPositionTracker.setPosition(1, { mapId: 1, x: '0', y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COORDINATES');

  result = playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: '0' });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COORDINATES');
});

test('setPosition stores position correctly', () => {
  playerPositionTracker.reset();

  const result = playerPositionTracker.setPosition(1, {
    mapId: 1,
    x: 5,
    y: 10,
    locationId: 100,
    locationTitle: 'Town Square'
  });

  assertTrue(result.success);
  assertEqual(result.characterId, 1);
  assertEqual(result.position.mapId, 1);
  assertEqual(result.position.x, 5);
  assertEqual(result.position.y, 10);
  assertEqual(result.position.locationId, 100);
  assertEqual(result.position.locationTitle, 'Town Square');
  assertTrue(typeof result.position.updatedAt === 'number');
});

test('setPosition works without optional fields', () => {
  playerPositionTracker.reset();

  const result = playerPositionTracker.setPosition(1, {
    mapId: 1,
    x: 5,
    y: 10
  });

  assertTrue(result.success);
  assertEqual(result.position.locationId, null);
  assertEqual(result.position.locationTitle, null);
});

test('setPosition updates existing position', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 1 });
  const result = playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10, locationId: 2 });

  assertTrue(result.success);
  assertEqual(result.position.x, 5);
  assertEqual(result.position.y, 10);
  assertEqual(result.position.locationId, 2);
});

// Test group: getPosition
test('getPosition returns null for invalid characterId', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getPosition(null), null);
  assertEqual(playerPositionTracker.getPosition('invalid'), null);
  assertEqual(playerPositionTracker.getPosition(undefined), null);
});

test('getPosition returns null for non-tracked character', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getPosition(999), null);
});

test('getPosition returns position data for tracked character', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, {
    mapId: 1,
    x: 5,
    y: 10,
    locationId: 100
  });

  const position = playerPositionTracker.getPosition(1);
  assert(position !== null, 'Position should not be null');
  assertEqual(position.characterId, 1);
  assertEqual(position.mapId, 1);
  assertEqual(position.x, 5);
  assertEqual(position.y, 10);
  assertEqual(position.locationId, 100);
});

test('getPosition returns a copy of position data', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10 });

  const position1 = playerPositionTracker.getPosition(1);
  const position2 = playerPositionTracker.getPosition(1);

  assert(position1 !== position2, 'Should return copies, not same reference');
  assertEqual(position1.x, position2.x);
});

// Test group: hasPosition
test('hasPosition returns false for non-tracked character', () => {
  playerPositionTracker.reset();
  assertFalse(playerPositionTracker.hasPosition(999));
});

test('hasPosition returns true for tracked character', () => {
  playerPositionTracker.reset();
  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0 });
  assertTrue(playerPositionTracker.hasPosition(1));
});

// Test group: clearPosition
test('clearPosition returns false for invalid characterId', () => {
  playerPositionTracker.reset();
  assertFalse(playerPositionTracker.clearPosition(null));
  assertFalse(playerPositionTracker.clearPosition('invalid'));
});

test('clearPosition returns false for non-tracked character', () => {
  playerPositionTracker.reset();
  assertFalse(playerPositionTracker.clearPosition(999));
});

test('clearPosition removes position from tracking', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertTrue(playerPositionTracker.hasPosition(1));

  const result = playerPositionTracker.clearPosition(1);
  assertTrue(result);
  assertFalse(playerPositionTracker.hasPosition(1));
  assertEqual(playerPositionTracker.getPosition(1), null);
});

test('clearPosition removes character from room occupancy', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 1);

  playerPositionTracker.clearPosition(1);
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 0);
});

// Test group: Room occupancy
test('setPosition adds character to room occupancy when locationId provided', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const chars = playerPositionTracker.getCharactersAtLocation(100);
  assertEqual(chars.length, 1);
  assertEqual(chars[0], 1);
});

test('setPosition updates room occupancy when location changes', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 1);
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(200), 0);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 5, locationId: 200 });
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 0);
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(200), 1);
});

test('multiple characters can be at same location', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(3, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const chars = playerPositionTracker.getCharactersAtLocation(100);
  assertEqual(chars.length, 3);
  assert(chars.includes(1), 'Should include character 1');
  assert(chars.includes(2), 'Should include character 2');
  assert(chars.includes(3), 'Should include character 3');
});

test('getCharactersAtLocation supports excludeCharacterId option', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(3, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const chars = playerPositionTracker.getCharactersAtLocation(100, { excludeCharacterId: 2 });
  assertEqual(chars.length, 2);
  assert(chars.includes(1), 'Should include character 1');
  assert(!chars.includes(2), 'Should not include character 2');
  assert(chars.includes(3), 'Should include character 3');
});

test('getCharactersAtLocation returns empty array for invalid locationId', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getCharactersAtLocation(null).length, 0);
  assertEqual(playerPositionTracker.getCharactersAtLocation('invalid').length, 0);
});

test('getCharactersAtLocation returns empty array for unoccupied location', () => {
  playerPositionTracker.reset();
  assertEqual(playerPositionTracker.getCharactersAtLocation(999).length, 0);
});

test('getPositionsAtLocation returns position data for all characters', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });

  const positions = playerPositionTracker.getPositionsAtLocation(100);
  assertEqual(positions.length, 2);
  assert(positions.some(p => p.characterId === 1), 'Should include character 1');
  assert(positions.some(p => p.characterId === 2), 'Should include character 2');
});

test('getCharacterCountAtLocation returns correct count', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 0);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 1);

  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertEqual(playerPositionTracker.getCharacterCountAtLocation(100), 2);
});

test('isCharacterAtLocation returns correct result', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  assertTrue(playerPositionTracker.isCharacterAtLocation(1, 100));
  assertFalse(playerPositionTracker.isCharacterAtLocation(1, 200));
  assertFalse(playerPositionTracker.isCharacterAtLocation(2, 100));
});

test('getOccupiedRooms returns list of occupied location IDs', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getOccupiedRooms().length, 0);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 5, y: 5, locationId: 200 });

  const rooms = playerPositionTracker.getOccupiedRooms();
  assertEqual(rooms.length, 2);
  assert(rooms.includes(100), 'Should include room 100');
  assert(rooms.includes(200), 'Should include room 200');
});

test('getRoomOccupancyStats returns occupancy by location', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(3, { mapId: 1, x: 5, y: 5, locationId: 200 });

  const stats = playerPositionTracker.getRoomOccupancyStats();
  assertEqual(stats[100], 2);
  assertEqual(stats[200], 1);
});

// Test group: Room occupancy disabled
test('room occupancy can be disabled via configuration', () => {
  playerPositionTracker.reset();
  playerPositionTracker.configure({ trackRoomOccupancy: false });

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  // Position should still be tracked
  assertTrue(playerPositionTracker.hasPosition(1));

  // But room occupancy should not be tracked
  assertEqual(playerPositionTracker.getOccupiedRooms().length, 0);
  assertEqual(playerPositionTracker.getCharactersAtLocation(100).length, 0);
});

// Test group: Bulk queries
test('getAllPositions returns all tracked positions', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getAllPositions().length, 0);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 5, y: 5 });
  playerPositionTracker.setPosition(3, { mapId: 2, x: 10, y: 10 });

  const positions = playerPositionTracker.getAllPositions();
  assertEqual(positions.length, 3);
});

test('getTrackedCount returns number of tracked positions', () => {
  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getTrackedCount(), 0);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0 });
  assertEqual(playerPositionTracker.getTrackedCount(), 1);

  playerPositionTracker.setPosition(2, { mapId: 1, x: 5, y: 5 });
  assertEqual(playerPositionTracker.getTrackedCount(), 2);

  playerPositionTracker.clearPosition(1);
  assertEqual(playerPositionTracker.getTrackedCount(), 1);
});

// Test group: updateFromMoveResult
test('updateFromMoveResult requires successful move result', () => {
  playerPositionTracker.reset();

  let result = playerPositionTracker.updateFromMoveResult(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_MOVE_RESULT');

  result = playerPositionTracker.updateFromMoveResult({ success: false });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_MOVE_RESULT');
});

test('updateFromMoveResult requires characterId and newPosition', () => {
  playerPositionTracker.reset();

  let result = playerPositionTracker.updateFromMoveResult({ success: true });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'MISSING_FIELDS');

  result = playerPositionTracker.updateFromMoveResult({ success: true, characterId: 1 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'MISSING_FIELDS');
});

test('updateFromMoveResult updates position from move result', () => {
  playerPositionTracker.reset();

  const moveResult = {
    success: true,
    characterId: 1,
    newPosition: {
      mapId: 1,
      x: 10,
      y: 20,
      locationId: 150,
      locationTitle: 'Forest Path'
    }
  };

  const result = playerPositionTracker.updateFromMoveResult(moveResult);
  assertTrue(result.success);

  const position = playerPositionTracker.getPosition(1);
  assertEqual(position.mapId, 1);
  assertEqual(position.x, 10);
  assertEqual(position.y, 20);
  assertEqual(position.locationId, 150);
  assertEqual(position.locationTitle, 'Forest Path');
});

// Test group: syncFromDatabase
test('syncFromDatabase requires valid characterId', () => {
  playerPositionTracker.reset();

  const result = playerPositionTracker.syncFromDatabase(null, { mapId: 1, x: 0, y: 0 });
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('syncFromDatabase requires valid dbPosition', () => {
  playerPositionTracker.reset();

  const result = playerPositionTracker.syncFromDatabase(1, null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_DB_POSITION');
});

test('syncFromDatabase sets position from database data', () => {
  playerPositionTracker.reset();

  const result = playerPositionTracker.syncFromDatabase(1, {
    mapId: 1,
    x: 5,
    y: 10,
    locationId: 100,
    locationTitle: 'Town Square'
  });

  assertTrue(result.success);

  const position = playerPositionTracker.getPosition(1);
  assertEqual(position.mapId, 1);
  assertEqual(position.x, 5);
  assertEqual(position.y, 10);
  assertEqual(position.locationId, 100);
});

// Test group: Event listeners
test('on registers event listener', () => {
  playerPositionTracker.reset();

  let eventData = null;
  const callback = (data) => { eventData = data; };

  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, callback);

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0 });

  assert(eventData !== null, 'Event should have been fired');
  assertEqual(eventData.characterId, 1);
});

test('off removes event listener', () => {
  playerPositionTracker.reset();

  let callCount = 0;
  const callback = () => { callCount++; };

  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, callback);
  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0 });
  assertEqual(callCount, 1);

  playerPositionTracker.off(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, callback);
  playerPositionTracker.setPosition(2, { mapId: 1, x: 5, y: 5 });
  assertEqual(callCount, 1); // Should not increase
});

test('POSITION_UPDATED event fires on setPosition', () => {
  playerPositionTracker.reset();

  let eventData = null;
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, (data) => {
    eventData = data;
  });

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10, locationId: 100 });

  assert(eventData !== null, 'Event should have been fired');
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.newPosition.x, 5);
  assertEqual(eventData.newPosition.y, 10);
  assertEqual(eventData.previousPosition, null);
});

test('POSITION_UPDATED event includes previous position', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  let eventData = null;
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.POSITION_UPDATED, (data) => {
    eventData = data;
  });

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10, locationId: 200 });

  assert(eventData !== null, 'Event should have been fired');
  assert(eventData.previousPosition !== null, 'Previous position should exist');
  assertEqual(eventData.previousPosition.x, 0);
  assertEqual(eventData.previousPosition.y, 0);
  assertEqual(eventData.previousPosition.locationId, 100);
});

test('POSITION_CLEARED event fires on clearPosition', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10, locationId: 100 });

  let eventData = null;
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.POSITION_CLEARED, (data) => {
    eventData = data;
  });

  playerPositionTracker.clearPosition(1);

  assert(eventData !== null, 'Event should have been fired');
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.lastPosition.x, 5);
  assertEqual(eventData.lastPosition.y, 10);
});

test('CHARACTER_ENTERED_ROOM event fires when entering a new room', () => {
  playerPositionTracker.reset();

  let eventData = null;
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_ENTERED_ROOM, (data) => {
    eventData = data;
  });

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 10, locationId: 100, locationTitle: 'Town Square' });

  assert(eventData !== null, 'Event should have been fired');
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.locationId, 100);
  assertEqual(eventData.locationTitle, 'Town Square');
});

test('CHARACTER_LEFT_ROOM event fires when leaving a room', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  let eventData = null;
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_LEFT_ROOM, (data) => {
    eventData = data;
  });

  playerPositionTracker.setPosition(1, { mapId: 1, x: 5, y: 5, locationId: 200 });

  assert(eventData !== null, 'Event should have been fired');
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.locationId, 100);
});

test('no room events fire when staying in same room', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });

  let enteredCalled = false;
  let leftCalled = false;

  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_ENTERED_ROOM, () => {
    enteredCalled = true;
  });
  playerPositionTracker.on(playerPositionTracker.POSITION_EVENTS.CHARACTER_LEFT_ROOM, () => {
    leftCalled = true;
  });

  // Update position but stay in same room (same locationId)
  playerPositionTracker.setPosition(1, { mapId: 1, x: 1, y: 1, locationId: 100 });

  assertFalse(enteredCalled);
  assertFalse(leftCalled);
});

// Test group: Statistics
test('getStats returns tracker statistics', () => {
  playerPositionTracker.reset();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(3, { mapId: 1, x: 5, y: 5, locationId: 200 });

  const stats = playerPositionTracker.getStats();
  assertEqual(stats.trackedPositions, 3);
  assertEqual(stats.occupiedRooms, 2);
  assertEqual(stats.roomOccupancy[100], 2);
  assertEqual(stats.roomOccupancy[200], 1);
  assertTrue(stats.config.trackRoomOccupancy === true);
});

// Test group: Session integration
test('initSessionIntegration sets up session manager listeners', () => {
  playerPositionTracker.reset();
  mockSessionManager.clearMockListeners();

  playerPositionTracker.initSessionIntegration();

  // Verify listeners were registered
  assert(mockEventListeners.has('character_deselected'), 'Should listen for character_deselected');
  assert(mockEventListeners.has('session_ended'), 'Should listen for session_ended');
});

test('session CHARACTER_DESELECTED clears position', () => {
  playerPositionTracker.reset();
  mockSessionManager.clearMockListeners();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertTrue(playerPositionTracker.hasPosition(1));

  playerPositionTracker.initSessionIntegration();

  // Simulate character deselection
  mockSessionManager.emitTestEvent('character_deselected', { characterId: 1 });

  assertFalse(playerPositionTracker.hasPosition(1));
});

test('session SESSION_ENDED clears position', () => {
  playerPositionTracker.reset();
  mockSessionManager.clearMockListeners();

  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  assertTrue(playerPositionTracker.hasPosition(1));

  playerPositionTracker.initSessionIntegration();

  // Simulate session end
  mockSessionManager.emitTestEvent('session_ended', { characterId: 1, userId: 10 });

  assertFalse(playerPositionTracker.hasPosition(1));
});

test('session events without characterId do not cause errors', () => {
  playerPositionTracker.reset();
  mockSessionManager.clearMockListeners();

  playerPositionTracker.initSessionIntegration();

  // Should not throw
  mockSessionManager.emitTestEvent('character_deselected', {});
  mockSessionManager.emitTestEvent('session_ended', { userId: 10 });

  assert(true, 'No error was thrown'); // If we get here, no error was thrown
});

// Test group: Reset clears everything
test('reset clears all positions and room occupancy', () => {
  playerPositionTracker.setPosition(1, { mapId: 1, x: 0, y: 0, locationId: 100 });
  playerPositionTracker.setPosition(2, { mapId: 1, x: 5, y: 5, locationId: 200 });

  assert(playerPositionTracker.getTrackedCount() > 0, 'Should have tracked positions');
  assert(playerPositionTracker.getOccupiedRooms().length > 0, 'Should have occupied rooms');

  playerPositionTracker.reset();

  assertEqual(playerPositionTracker.getTrackedCount(), 0);
  assertEqual(playerPositionTracker.getOccupiedRooms().length, 0);
  assertEqual(playerPositionTracker.getAllPositions().length, 0);
});

// Final cleanup
playerPositionTracker.reset();
mockSessionManager.clearMockListeners();

console.log(`\n=== Player Position Tracker Tests Complete ===`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  process.exit(1);
}
