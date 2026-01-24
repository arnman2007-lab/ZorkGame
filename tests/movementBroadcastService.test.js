/**
 * Movement Broadcast Service Tests
 */

const movementBroadcastService = require('../server/services/movementBroadcastService');

// Simple test framework
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, message = '') {
  if (!actual) {
    throw new Error(`${message} Expected truthy value, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy value, got ${actual}`);
  }
}

function assertDeepEqual(actual, expected, message = '') {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertContains(str, substr, message = '') {
  if (!str || !str.includes(substr)) {
    throw new Error(`${message} Expected "${str}" to contain "${substr}"`);
  }
}

// Mock WebSocket server
function createMockWSS() {
  const sentMessages = [];
  return {
    sendToClient: (clientId, message) => {
      sentMessages.push({ clientId, message });
      return true;
    },
    getSentMessages: () => sentMessages,
    clearMessages: () => { sentMessages.length = 0; }
  };
}

// Tests
console.log('\nMovement Broadcast Service Tests\n');

console.log('Module Structure:');

test('exports MESSAGE_TYPES constant', () => {
  assertTrue(movementBroadcastService.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof movementBroadcastService.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES contains expected types', () => {
  const types = movementBroadcastService.MESSAGE_TYPES;
  assertEqual(types.PLAYER_ARRIVED, 'player_arrived');
  assertEqual(types.PLAYER_DEPARTED, 'player_departed');
  assertEqual(types.PLAYER_TELEPORTED_IN, 'player_teleported_in');
  assertEqual(types.PLAYER_TELEPORTED_OUT, 'player_teleported_out');
  assertEqual(types.PLAYER_USED_PORTAL, 'player_used_portal');
  assertEqual(types.PLAYER_USED_CONNECTION, 'player_used_connection');
});

test('exports setWebSocketServer function', () => {
  assertEqual(typeof movementBroadcastService.setWebSocketServer, 'function');
});

test('exports getWebSocketServer function', () => {
  assertEqual(typeof movementBroadcastService.getWebSocketServer, 'function');
});

test('exports registerCharacter function', () => {
  assertEqual(typeof movementBroadcastService.registerCharacter, 'function');
});

test('exports unregisterCharacter function', () => {
  assertEqual(typeof movementBroadcastService.unregisterCharacter, 'function');
});

test('exports unregisterClient function', () => {
  assertEqual(typeof movementBroadcastService.unregisterClient, 'function');
});

test('exports getClientIdForCharacter function', () => {
  assertEqual(typeof movementBroadcastService.getClientIdForCharacter, 'function');
});

test('exports getCharacterIdForClient function', () => {
  assertEqual(typeof movementBroadcastService.getCharacterIdForClient, 'function');
});

test('exports addClientToLocation function', () => {
  assertEqual(typeof movementBroadcastService.addClientToLocation, 'function');
});

test('exports getClientsAtLocation function', () => {
  assertEqual(typeof movementBroadcastService.getClientsAtLocation, 'function');
});

test('exports broadcastToLocation function', () => {
  assertEqual(typeof movementBroadcastService.broadcastToLocation, 'function');
});

test('exports broadcastMovement function', () => {
  assertEqual(typeof movementBroadcastService.broadcastMovement, 'function');
});

test('exports message creator functions', () => {
  assertEqual(typeof movementBroadcastService.createDepartureMessage, 'function');
  assertEqual(typeof movementBroadcastService.createArrivalMessage, 'function');
  assertEqual(typeof movementBroadcastService.createTeleportMessage, 'function');
  assertEqual(typeof movementBroadcastService.createPortalMessage, 'function');
  assertEqual(typeof movementBroadcastService.createSpecialConnectionMessage, 'function');
});

test('exports getStats function', () => {
  assertEqual(typeof movementBroadcastService.getStats, 'function');
});

test('exports reset function', () => {
  assertEqual(typeof movementBroadcastService.reset, 'function');
});

console.log('\nWebSocket Server Configuration:');

test('setWebSocketServer and getWebSocketServer work correctly', () => {
  movementBroadcastService.reset();
  assertEqual(movementBroadcastService.getWebSocketServer(), null);

  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);
  assertEqual(movementBroadcastService.getWebSocketServer(), mockWSS);

  movementBroadcastService.reset();
});

console.log('\nCharacter Registration:');

test('registerCharacter creates character-to-client mapping', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc');

  assertEqual(movementBroadcastService.getClientIdForCharacter(123), 'client_abc');
});

test('registerCharacter creates client-to-character mapping', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc');

  assertEqual(movementBroadcastService.getCharacterIdForClient('client_abc'), 123);
});

test('registerCharacter with locationId adds client to location', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc', 456);

  const clients = movementBroadcastService.getClientsAtLocation(456);
  assertTrue(clients.includes('client_abc'));
});

test('registerCharacter replaces existing character mapping', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_old');
  movementBroadcastService.registerCharacter(123, 'client_new');

  assertEqual(movementBroadcastService.getClientIdForCharacter(123), 'client_new');
  assertEqual(movementBroadcastService.getCharacterIdForClient('client_old'), null);
});

test('registerCharacter replaces existing client mapping', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(100, 'client_abc');
  movementBroadcastService.registerCharacter(200, 'client_abc');

  assertEqual(movementBroadcastService.getCharacterIdForClient('client_abc'), 200);
  assertEqual(movementBroadcastService.getClientIdForCharacter(100), null);
});

test('registerCharacter handles null/undefined inputs', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(null, 'client_abc');
  movementBroadcastService.registerCharacter(123, null);

  assertEqual(movementBroadcastService.getClientIdForCharacter(123), null);
  assertEqual(movementBroadcastService.getCharacterIdForClient('client_abc'), null);
});

test('unregisterCharacter removes mappings', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc', 456);
  movementBroadcastService.unregisterCharacter(123);

  assertEqual(movementBroadcastService.getClientIdForCharacter(123), null);
  assertEqual(movementBroadcastService.getCharacterIdForClient('client_abc'), null);
  assertFalse(movementBroadcastService.getClientsAtLocation(456).includes('client_abc'));
});

test('unregisterClient removes mappings', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc', 456);
  movementBroadcastService.unregisterClient('client_abc');

  assertEqual(movementBroadcastService.getClientIdForCharacter(123), null);
  assertEqual(movementBroadcastService.getCharacterIdForClient('client_abc'), null);
});

console.log('\nLocation Tracking:');

test('addClientToLocation adds client to location', () => {
  movementBroadcastService.reset();

  movementBroadcastService.addClientToLocation('client_abc', 100);

  const clients = movementBroadcastService.getClientsAtLocation(100);
  assertTrue(clients.includes('client_abc'));
});

test('addClientToLocation removes client from previous location', () => {
  movementBroadcastService.reset();

  movementBroadcastService.addClientToLocation('client_abc', 100);
  movementBroadcastService.addClientToLocation('client_abc', 200);

  assertFalse(movementBroadcastService.getClientsAtLocation(100).includes('client_abc'));
  assertTrue(movementBroadcastService.getClientsAtLocation(200).includes('client_abc'));
});

test('getClientsAtLocation returns empty array for unknown location', () => {
  movementBroadcastService.reset();

  const clients = movementBroadcastService.getClientsAtLocation(999);
  assertDeepEqual(clients, []);
});

test('getClientsAtLocation returns all clients at location', () => {
  movementBroadcastService.reset();

  movementBroadcastService.addClientToLocation('client_a', 100);
  movementBroadcastService.addClientToLocation('client_b', 100);
  movementBroadcastService.addClientToLocation('client_c', 100);

  const clients = movementBroadcastService.getClientsAtLocation(100);
  assertEqual(clients.length, 3);
  assertTrue(clients.includes('client_a'));
  assertTrue(clients.includes('client_b'));
  assertTrue(clients.includes('client_c'));
});

test('updateCharacterLocation updates client location', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(123, 'client_abc', 100);
  movementBroadcastService.updateCharacterLocation(123, 200);

  assertFalse(movementBroadcastService.getClientsAtLocation(100).includes('client_abc'));
  assertTrue(movementBroadcastService.getClientsAtLocation(200).includes('client_abc'));
});

console.log('\nMessage Creation:');

test('createDepartureMessage with direction', () => {
  const msg = movementBroadcastService.createDepartureMessage({
    characterName: 'Gandalf',
    characterId: 1,
    direction: 'n',
    directionDisplayName: 'North'
  });

  assertEqual(msg.type, 'player_departed');
  assertEqual(msg.characterId, 1);
  assertEqual(msg.characterName, 'Gandalf');
  assertEqual(msg.direction, 'n');
  assertContains(msg.displayText, 'Gandalf left heading North');
  assertTrue(msg.timestamp > 0);
});

test('createDepartureMessage with locationTitle', () => {
  const msg = movementBroadcastService.createDepartureMessage({
    characterName: 'Frodo',
    characterId: 2,
    locationTitle: 'The Shire'
  });

  assertContains(msg.displayText, 'Frodo left towards The Shire');
});

test('createDepartureMessage without direction or location', () => {
  const msg = movementBroadcastService.createDepartureMessage({
    characterName: 'Sam',
    characterId: 3
  });

  assertEqual(msg.displayText, 'Sam left.');
});

test('createArrivalMessage with direction', () => {
  const msg = movementBroadcastService.createArrivalMessage({
    characterName: 'Aragorn',
    characterId: 1,
    direction: 'n'
  });

  assertEqual(msg.type, 'player_arrived');
  // Moving north means arriving from the south
  assertContains(msg.displayText, 'Aragorn arrived from the south');
});

test('createArrivalMessage with locationTitle', () => {
  const msg = movementBroadcastService.createArrivalMessage({
    characterName: 'Legolas',
    characterId: 2,
    locationTitle: 'Mirkwood'
  });

  assertContains(msg.displayText, 'Legolas arrived from Mirkwood');
});

test('createArrivalMessage without direction or location', () => {
  const msg = movementBroadcastService.createArrivalMessage({
    characterName: 'Gimli',
    characterId: 3
  });

  assertEqual(msg.displayText, 'Gimli arrived.');
});

test('createArrivalMessage handles all directions correctly', () => {
  const directions = {
    'n': 'the south', 's': 'the north', 'e': 'the west', 'w': 'the east',
    'ne': 'the southwest', 'nw': 'the southeast', 'se': 'the northwest', 'sw': 'the northeast',
    'up': 'below', 'down': 'above'
  };

  for (const [dir, fromDir] of Object.entries(directions)) {
    const msg = movementBroadcastService.createArrivalMessage({
      characterName: 'Test',
      characterId: 1,
      direction: dir
    });
    assertContains(msg.displayText, fromDir, `Direction ${dir} should result in "from ${fromDir}"`);
  }
});

test('createTeleportMessage for arrival', () => {
  const msg = movementBroadcastService.createTeleportMessage({
    characterName: 'Gandalf',
    characterId: 1,
    isArrival: true
  });

  assertEqual(msg.type, 'player_teleported_in');
  assertContains(msg.displayText, 'appeared in a flash of light');
});

test('createTeleportMessage for departure', () => {
  const msg = movementBroadcastService.createTeleportMessage({
    characterName: 'Gandalf',
    characterId: 1,
    isArrival: false
  });

  assertEqual(msg.type, 'player_teleported_out');
  assertContains(msg.displayText, 'vanished in a flash of light');
});

test('createPortalMessage for arrival', () => {
  const msg = movementBroadcastService.createPortalMessage({
    characterName: 'Frodo',
    characterId: 1,
    portalName: 'The Black Gate',
    isArrival: true
  });

  assertEqual(msg.type, 'player_used_portal');
  assertContains(msg.displayText, 'stepped out of The Black Gate');
});

test('createPortalMessage for departure', () => {
  const msg = movementBroadcastService.createPortalMessage({
    characterName: 'Sam',
    characterId: 2,
    portalName: 'The Mirror of Galadriel',
    isArrival: false
  });

  assertContains(msg.displayText, 'stepped into The Mirror of Galadriel');
});

test('createPortalMessage without portal name', () => {
  const msg = movementBroadcastService.createPortalMessage({
    characterName: 'Pippin',
    characterId: 3,
    isArrival: true
  });

  assertContains(msg.displayText, 'a portal');
});

test('createSpecialConnectionMessage for arrival', () => {
  const msg = movementBroadcastService.createSpecialConnectionMessage({
    characterName: 'Merry',
    characterId: 1,
    connectionDisplayName: 'a secret tunnel',
    isArrival: true
  });

  assertEqual(msg.type, 'player_used_connection');
  assertContains(msg.displayText, 'emerged from a secret tunnel');
});

test('createSpecialConnectionMessage for departure', () => {
  const msg = movementBroadcastService.createSpecialConnectionMessage({
    characterName: 'Pippin',
    characterId: 2,
    connectionDisplayName: 'the hidden door',
    isArrival: false
  });

  assertContains(msg.displayText, 'went through the hidden door');
});

console.log('\nBroadcasting:');

test('broadcastToLocation sends to all clients at location except excluded', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.addClientToLocation('client_a', 100);
  movementBroadcastService.addClientToLocation('client_b', 100);
  movementBroadcastService.addClientToLocation('client_c', 100);

  const message = { type: 'test', data: 'hello' };
  movementBroadcastService.broadcastToLocation(100, message, 'client_b');

  const sent = mockWSS.getSentMessages();
  assertEqual(sent.length, 2);
  assertTrue(sent.some(s => s.clientId === 'client_a'));
  assertTrue(sent.some(s => s.clientId === 'client_c'));
  assertFalse(sent.some(s => s.clientId === 'client_b'));
});

test('broadcastToLocation handles empty location', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.broadcastToLocation(999, { type: 'test' });

  assertEqual(mockWSS.getSentMessages().length, 0);
});

test('broadcastToLocation does nothing without WSS', () => {
  movementBroadcastService.reset();
  // No WSS set

  movementBroadcastService.addClientToLocation('client_a', 100);
  movementBroadcastService.broadcastToLocation(100, { type: 'test' });

  // Should not throw error
  assertTrue(true);
});

test('broadcastMovement returns false for invalid move result', () => {
  movementBroadcastService.reset();

  const result = movementBroadcastService.broadcastMovement(null);
  assertFalse(result.broadcasted);

  const result2 = movementBroadcastService.broadcastMovement({ success: false });
  assertFalse(result2.broadcasted);
});

test('broadcastMovement handles directional movement', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  // Setup: player1 in location 100, player2 in location 200
  movementBroadcastService.registerCharacter(1, 'client_player1', 100);
  movementBroadcastService.registerCharacter(2, 'client_player2', 100);
  movementBroadcastService.registerCharacter(3, 'client_player3', 200);

  // Player 1 moves from location 100 to 200
  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'Gandalf',
    direction: 'n',
    directionDisplayName: 'North',
    previousPosition: {
      locationId: 100,
      locationTitle: 'The Shire'
    },
    newPosition: {
      locationId: 200,
      locationTitle: 'Bree'
    }
  };

  const result = movementBroadcastService.broadcastMovement(moveResult);

  assertTrue(result.broadcasted);
  assertEqual(result.departureNotifications, 1); // player2 in location 100
  assertEqual(result.arrivalNotifications, 1); // player3 in location 200

  const sent = mockWSS.getSentMessages();
  assertEqual(sent.length, 2);

  // Check departure message to player2
  const departureMsg = sent.find(s => s.clientId === 'client_player2');
  assertTrue(departureMsg);
  assertEqual(departureMsg.message.type, 'player_departed');
  assertContains(departureMsg.message.displayText, 'Gandalf left heading North');

  // Check arrival message to player3
  const arrivalMsg = sent.find(s => s.clientId === 'client_player3');
  assertTrue(arrivalMsg);
  assertEqual(arrivalMsg.message.type, 'player_arrived');
  assertContains(arrivalMsg.message.displayText, 'Gandalf arrived from the south');
});

test('broadcastMovement handles teleport', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(1, 'client_player1', 100);
  movementBroadcastService.registerCharacter(2, 'client_watcher', 100);
  movementBroadcastService.registerCharacter(3, 'client_dest', 200);

  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'Gandalf',
    teleported: true,
    previousPosition: { locationId: 100, locationTitle: 'Origin' },
    newPosition: { locationId: 200, locationTitle: 'Destination' }
  };

  movementBroadcastService.broadcastMovement(moveResult);

  const sent = mockWSS.getSentMessages();
  const departureMsg = sent.find(s => s.clientId === 'client_watcher');
  assertTrue(departureMsg);
  assertEqual(departureMsg.message.type, 'player_teleported_out');

  const arrivalMsg = sent.find(s => s.clientId === 'client_dest');
  assertTrue(arrivalMsg);
  assertEqual(arrivalMsg.message.type, 'player_teleported_in');
});

test('broadcastMovement handles portal usage', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(1, 'client_player1', 100);
  movementBroadcastService.registerCharacter(2, 'client_dest', 200);

  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'Frodo',
    usedPortal: true,
    portalName: 'Mystic Gateway',
    previousPosition: { locationId: 100 },
    newPosition: { locationId: 200 }
  };

  movementBroadcastService.broadcastMovement(moveResult);

  const sent = mockWSS.getSentMessages();
  const arrivalMsg = sent.find(s => s.clientId === 'client_dest');
  assertTrue(arrivalMsg);
  assertEqual(arrivalMsg.message.type, 'player_used_portal');
  assertContains(arrivalMsg.message.displayText, 'Mystic Gateway');
});

test('broadcastMovement handles special connection usage', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(1, 'client_player1', 100);
  movementBroadcastService.registerCharacter(2, 'client_dest', 200);

  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'Bilbo',
    usedSpecialConnection: true,
    connectionDisplayName: 'the hidden tunnel',
    previousPosition: { locationId: 100 },
    newPosition: { locationId: 200 }
  };

  movementBroadcastService.broadcastMovement(moveResult);

  const sent = mockWSS.getSentMessages();
  const arrivalMsg = sent.find(s => s.clientId === 'client_dest');
  assertTrue(arrivalMsg);
  assertEqual(arrivalMsg.message.type, 'player_used_connection');
  assertContains(arrivalMsg.message.displayText, 'hidden tunnel');
});

test('broadcastMovement updates character location tracking', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(1, 'client_player1', 100);

  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'TestPlayer',
    direction: 'n',
    directionDisplayName: 'North',
    previousPosition: { locationId: 100 },
    newPosition: { locationId: 200 }
  };

  movementBroadcastService.broadcastMovement(moveResult);

  // Character should now be tracked in location 200
  assertFalse(movementBroadcastService.getClientsAtLocation(100).includes('client_player1'));
  assertTrue(movementBroadcastService.getClientsAtLocation(200).includes('client_player1'));
});

test('broadcastMovement excludes moving player from notifications', () => {
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  movementBroadcastService.registerCharacter(1, 'client_mover', 100);

  const moveResult = {
    success: true,
    characterId: 1,
    characterName: 'Mover',
    direction: 'n',
    previousPosition: { locationId: 100 },
    newPosition: { locationId: 200 }
  };

  movementBroadcastService.broadcastMovement(moveResult);

  const sent = mockWSS.getSentMessages();
  assertFalse(sent.some(s => s.clientId === 'client_mover'));
});

console.log('\nStatistics:');

test('getStats returns correct counts', () => {
  movementBroadcastService.reset();

  movementBroadcastService.registerCharacter(1, 'client_a', 100);
  movementBroadcastService.registerCharacter(2, 'client_b', 100);
  movementBroadcastService.registerCharacter(3, 'client_c', 200);

  const stats = movementBroadcastService.getStats();

  assertEqual(stats.registeredCharacters, 3);
  assertEqual(stats.registeredClients, 3);
  assertEqual(stats.trackedLocations, 2);
  assertEqual(stats.totalClientsTracked, 3);
});

test('reset clears all data', () => {
  movementBroadcastService.registerCharacter(1, 'client_a', 100);
  movementBroadcastService.setWebSocketServer(createMockWSS());

  movementBroadcastService.reset();

  assertEqual(movementBroadcastService.getClientIdForCharacter(1), null);
  assertEqual(movementBroadcastService.getWebSocketServer(), null);

  const stats = movementBroadcastService.getStats();
  assertEqual(stats.registeredCharacters, 0);
  assertEqual(stats.registeredClients, 0);
});

// Clean up
movementBroadcastService.reset();

// Print summary
console.log(`\n${'='.repeat(50)}`);
console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
