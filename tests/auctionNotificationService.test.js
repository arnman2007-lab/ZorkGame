/**
 * Tests for Auction Notification Service
 */

const auctionNotificationService = require('../server/services/auctionNotificationService');

const {
  NOTIFICATION_TYPES,
  DEFAULT_CONFIG,
  configure,
  getConfig,
  resetConfig,
  setWebSocketServer,
  getWebSocketServer,
  registerCharacter,
  unregisterCharacter,
  getClientIdForCharacter,
  isCharacterOnline,
  sendNotification,
  queueNotification,
  deliverPendingNotifications,
  getPendingNotifications,
  clearPendingNotifications,
  createAuctionWonNotification,
  createAuctionSoldNotification,
  createOutbidNotification,
  createAuctionExpiredNotification,
  createAuctionCancelledNotification,
  notifyAuctionWinner,
  notifyAuctionSeller,
  notifyOutbidPlayer,
  notifyAuctionExpired,
  notifyAuctionCancelled,
  notifyAuctionComplete,
  notifyBidPlaced,
  getStats,
  reset
} = auctionNotificationService;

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

function assertIncludes(str, substr, message = '') {
  if (!str.includes(substr)) {
    throw new Error(`${message} Expected "${str}" to include "${substr}"`);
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

// Reset before each test suite
function beforeEach() {
  reset();
}

console.log('\n=== Auction Notification Service Tests ===\n');

// --- Constants Tests ---
console.log('Constants:');

test('NOTIFICATION_TYPES has required types', () => {
  assertNotNull(NOTIFICATION_TYPES.AUCTION_WON, 'Missing AUCTION_WON');
  assertNotNull(NOTIFICATION_TYPES.AUCTION_SOLD, 'Missing AUCTION_SOLD');
  assertNotNull(NOTIFICATION_TYPES.AUCTION_OUTBID, 'Missing AUCTION_OUTBID');
  assertNotNull(NOTIFICATION_TYPES.AUCTION_EXPIRED, 'Missing AUCTION_EXPIRED');
  assertNotNull(NOTIFICATION_TYPES.AUCTION_CANCELLED, 'Missing AUCTION_CANCELLED');
});

test('DEFAULT_CONFIG has expected defaults', () => {
  assertEqual(DEFAULT_CONFIG.maxPendingNotifications, 100, 'maxPendingNotifications');
  assertTrue(DEFAULT_CONFIG.enabled, 'enabled');
});

// --- Configuration Tests ---
console.log('\nConfiguration:');

test('configure updates config', () => {
  beforeEach();
  configure({ maxPendingNotifications: 50 });
  const cfg = getConfig();
  assertEqual(cfg.maxPendingNotifications, 50, 'maxPendingNotifications');
});

test('resetConfig restores defaults', () => {
  beforeEach();
  configure({ maxPendingNotifications: 50, enabled: false });
  resetConfig();
  const cfg = getConfig();
  assertEqual(cfg.maxPendingNotifications, 100, 'maxPendingNotifications');
  assertTrue(cfg.enabled, 'enabled');
});

test('getConfig returns a copy', () => {
  beforeEach();
  const cfg1 = getConfig();
  cfg1.maxPendingNotifications = 999;
  const cfg2 = getConfig();
  assertEqual(cfg2.maxPendingNotifications, 100, 'Should not mutate');
});

// --- WebSocket Server Tests ---
console.log('\nWebSocket Server:');

test('setWebSocketServer and getWebSocketServer work', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  assertEqual(getWebSocketServer(), mockWss, 'Should return same WSS');
});

test('reset clears WebSocket server', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  reset();
  assertEqual(getWebSocketServer(), null, 'WSS should be null after reset');
});

// --- Character Registration Tests ---
console.log('\nCharacter Registration:');

test('registerCharacter stores character-client mapping', () => {
  beforeEach();
  registerCharacter(1, 'client-1');
  assertEqual(getClientIdForCharacter(1), 'client-1', 'Should return client ID');
});

test('unregisterCharacter removes mapping', () => {
  beforeEach();
  registerCharacter(1, 'client-1');
  unregisterCharacter(1);
  assertEqual(getClientIdForCharacter(1), null, 'Should return null after unregister');
});

test('isCharacterOnline returns correct status', () => {
  beforeEach();
  assertFalse(isCharacterOnline(1), 'Should be offline initially');
  registerCharacter(1, 'client-1');
  assertTrue(isCharacterOnline(1), 'Should be online after register');
  unregisterCharacter(1);
  assertFalse(isCharacterOnline(1), 'Should be offline after unregister');
});

test('registerCharacter replaces existing mapping', () => {
  beforeEach();
  registerCharacter(1, 'client-1');
  registerCharacter(1, 'client-2');
  assertEqual(getClientIdForCharacter(1), 'client-2', 'Should have new client ID');
});

// --- Notification Sending Tests ---
console.log('\nNotification Sending:');

test('sendNotification delivers to online character', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'client-1');

  const notification = { type: 'test', message: 'Hello' };
  const result = sendNotification(1, notification);

  assertTrue(result.success, 'Should succeed');
  assertTrue(result.delivered, 'Should be delivered');
  assertEqual(mockWss.getSentMessages().length, 1, 'Should have sent 1 message');
  assertEqual(mockWss.getSentMessages()[0].clientId, 'client-1', 'To correct client');
});

test('sendNotification queues for offline character', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  // Character not registered (offline)

  const notification = { type: 'test', message: 'Hello' };
  const result = sendNotification(1, notification);

  assertTrue(result.success, 'Should succeed');
  assertFalse(result.delivered, 'Should not be delivered');
  assertTrue(result.queued, 'Should be queued');
  assertEqual(mockWss.getSentMessages().length, 0, 'No messages sent');
  assertEqual(getPendingNotifications(1).length, 1, 'Should have pending notification');
});

test('sendNotification fails if disabled', () => {
  beforeEach();
  configure({ enabled: false });
  const result = sendNotification(1, { type: 'test' });
  assertFalse(result.success, 'Should fail');
  assertIncludes(result.error, 'disabled', 'Error should mention disabled');
});

test('sendNotification fails with invalid params', () => {
  beforeEach();
  let result = sendNotification(null, { type: 'test' });
  assertFalse(result.success, 'Should fail with null characterId');

  result = sendNotification(1, null);
  assertFalse(result.success, 'Should fail with null notification');
});

// --- Pending Notifications Tests ---
console.log('\nPending Notifications:');

test('queueNotification stores notifications', () => {
  beforeEach();
  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 2, 'Should have 2 notifications');
  assertEqual(pending[0].type, 'test1', 'First notification');
  assertEqual(pending[1].type, 'test2', 'Second notification');
});

test('queueNotification adds timestamp if missing', () => {
  beforeEach();
  queueNotification(1, { type: 'test' });

  const pending = getPendingNotifications(1);
  assertNotNull(pending[0].timestamp, 'Should have timestamp');
});

test('queueNotification respects max limit', () => {
  beforeEach();
  configure({ maxPendingNotifications: 3 });

  queueNotification(1, { type: 'n1' });
  queueNotification(1, { type: 'n2' });
  queueNotification(1, { type: 'n3' });
  queueNotification(1, { type: 'n4' });

  const pending = getPendingNotifications(1);
  assertEqual(pending.length, 3, 'Should have max 3 notifications');
  assertEqual(pending[0].type, 'n2', 'Oldest should be removed');
  assertEqual(pending[2].type, 'n4', 'Newest should be last');
});

test('clearPendingNotifications removes all for character', () => {
  beforeEach();
  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });
  queueNotification(2, { type: 'test3' });

  clearPendingNotifications(1);

  assertEqual(getPendingNotifications(1).length, 0, 'Character 1 should be empty');
  assertEqual(getPendingNotifications(2).length, 1, 'Character 2 should still have notification');
});

test('deliverPendingNotifications sends and clears', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);

  // Queue notifications while offline
  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });

  // Character comes online
  registerCharacter(1, 'client-1');

  // Note: registerCharacter auto-delivers, so clear and re-queue for explicit test
  mockWss.clearSentMessages();
  clearPendingNotifications(1);
  queueNotification(1, { type: 'test1' });
  queueNotification(1, { type: 'test2' });

  const delivered = deliverPendingNotifications(1);

  assertEqual(delivered, 2, 'Should deliver 2 notifications');
  assertEqual(mockWss.getSentMessages().length, 2, 'Should have sent 2 messages');
  assertEqual(getPendingNotifications(1).length, 0, 'Queue should be empty');
});

test('registerCharacter delivers pending notifications', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);

  // Queue while offline
  queueNotification(1, { type: 'pending1' });
  queueNotification(1, { type: 'pending2' });

  // Come online
  registerCharacter(1, 'client-1');

  assertEqual(mockWss.getSentMessages().length, 2, 'Should auto-deliver pending');
  assertEqual(getPendingNotifications(1).length, 0, 'Queue should be empty');
});

// --- Notification Creator Tests ---
console.log('\nNotification Creators:');

test('createAuctionWonNotification creates correct format', () => {
  beforeEach();
  const notification = createAuctionWonNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1,
    winningBidCopper: 100,
    sellerName: 'Seller',
    sellerId: 2,
    wasBuyout: false
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.AUCTION_WON, 'type');
  assertEqual(notification.listingId, 1, 'listingId');
  assertEqual(notification.itemName, 'Iron Sword', 'itemName');
  assertEqual(notification.quantity, 1, 'quantity');
  assertEqual(notification.winningBidCopper, 100, 'winningBidCopper');
  assertFalse(notification.wasBuyout, 'wasBuyout');
  assertIncludes(notification.displayText, 'won', 'Should say won');
  assertIncludes(notification.displayText, 'Iron Sword', 'Should include item name');
});

test('createAuctionWonNotification handles buyout', () => {
  beforeEach();
  const notification = createAuctionWonNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1,
    winningBidCopper: 100,
    sellerName: 'Seller',
    sellerId: 2,
    wasBuyout: true
  });

  assertTrue(notification.wasBuyout, 'wasBuyout');
  assertIncludes(notification.displayText, 'bought out', 'Should say bought out');
});

test('createAuctionWonNotification handles quantity > 1', () => {
  beforeEach();
  const notification = createAuctionWonNotification({
    listingId: 1,
    itemName: 'Health Potion',
    itemId: 10,
    quantity: 5,
    winningBidCopper: 100,
    sellerName: 'Seller',
    sellerId: 2
  });

  assertIncludes(notification.displayText, '5x', 'Should include quantity');
});

test('createAuctionSoldNotification creates correct format', () => {
  beforeEach();
  const notification = createAuctionSoldNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1,
    soldPriceCopper: 100,
    buyerName: 'Buyer',
    buyerId: 3,
    wasBuyout: false
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.AUCTION_SOLD, 'type');
  assertIncludes(notification.displayText, 'was sold', 'Should say was sold');
  assertIncludes(notification.displayText, 'Buyer', 'Should include buyer name');
});

test('createOutbidNotification creates correct format', () => {
  beforeEach();
  const notification = createOutbidNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1,
    previousBidCopper: 100,
    newBidCopper: 150,
    wasBuyout: false
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.AUCTION_OUTBID, 'type');
  assertIncludes(notification.displayText, 'outbid', 'Should say outbid');
  assertEqual(notification.previousBidCopper, 100, 'previousBidCopper');
  assertEqual(notification.newBidCopper, 150, 'newBidCopper');
});

test('createOutbidNotification handles buyout', () => {
  beforeEach();
  const notification = createOutbidNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1,
    previousBidCopper: 100,
    newBidCopper: 500,
    wasBuyout: true
  });

  assertIncludes(notification.displayText, 'bought out', 'Should mention buyout');
});

test('createAuctionExpiredNotification creates correct format', () => {
  beforeEach();
  const notification = createAuctionExpiredNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.AUCTION_EXPIRED, 'type');
  assertIncludes(notification.displayText, 'expired', 'Should say expired');
  assertIncludes(notification.displayText, 'no bids', 'Should mention no bids');
  assertIncludes(notification.displayText, 'returned', 'Should mention returned');
});

test('createAuctionCancelledNotification creates correct format', () => {
  beforeEach();
  const notification = createAuctionCancelledNotification({
    listingId: 1,
    itemName: 'Iron Sword',
    itemId: 10,
    quantity: 1
  });

  assertEqual(notification.type, NOTIFICATION_TYPES.AUCTION_CANCELLED, 'type');
  assertIncludes(notification.displayText, 'cancelled', 'Should say cancelled');
});

// --- High-Level Notification Functions Tests ---
console.log('\nHigh-Level Notification Functions:');

test('notifyAuctionWinner sends to winner', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'winner-client');

  const result = notifyAuctionWinner({
    winnerId: 1,
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    winningBidCopper: 500,
    sellerName: 'Seller',
    sellerId: 2
  });

  assertTrue(result.success, 'Should succeed');
  assertTrue(result.delivered, 'Should be delivered');
  assertEqual(mockWss.getSentMessages().length, 1, 'Should send 1 message');
  assertEqual(mockWss.getSentMessages()[0].message.type, NOTIFICATION_TYPES.AUCTION_WON, 'Correct type');
});

test('notifyAuctionSeller sends to seller', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(2, 'seller-client');

  const result = notifyAuctionSeller({
    sellerId: 2,
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    soldPriceCopper: 500,
    buyerName: 'Winner',
    buyerId: 1
  });

  assertTrue(result.success, 'Should succeed');
  assertEqual(mockWss.getSentMessages()[0].message.type, NOTIFICATION_TYPES.AUCTION_SOLD, 'Correct type');
});

test('notifyOutbidPlayer sends to outbid player', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(3, 'outbid-client');

  const result = notifyOutbidPlayer({
    outbidPlayerId: 3,
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    previousBidCopper: 100,
    newBidCopper: 150
  });

  assertTrue(result.success, 'Should succeed');
  assertEqual(mockWss.getSentMessages()[0].message.type, NOTIFICATION_TYPES.AUCTION_OUTBID, 'Correct type');
});

test('notifyAuctionExpired sends to seller', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(2, 'seller-client');

  const result = notifyAuctionExpired({
    sellerId: 2,
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1
  });

  assertTrue(result.success, 'Should succeed');
  assertEqual(mockWss.getSentMessages()[0].message.type, NOTIFICATION_TYPES.AUCTION_EXPIRED, 'Correct type');
});

test('notifyAuctionCancelled sends to seller', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(2, 'seller-client');

  const result = notifyAuctionCancelled({
    sellerId: 2,
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1
  });

  assertTrue(result.success, 'Should succeed');
  assertEqual(mockWss.getSentMessages()[0].message.type, NOTIFICATION_TYPES.AUCTION_CANCELLED, 'Correct type');
});

test('notifyAuctionComplete sends to both winner and seller', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'winner-client');
  registerCharacter(2, 'seller-client');

  const results = notifyAuctionComplete({
    winnerId: 1,
    winnerName: 'Winner',
    sellerId: 2,
    sellerName: 'Seller',
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    winningBidCopper: 500,
    wasBuyout: false
  });

  assertNotNull(results.winner, 'Should have winner result');
  assertNotNull(results.seller, 'Should have seller result');
  assertTrue(results.winner.success, 'Winner notification should succeed');
  assertTrue(results.seller.success, 'Seller notification should succeed');
  assertEqual(mockWss.getSentMessages().length, 2, 'Should send 2 messages');
});

test('notifyAuctionComplete with buyout notifies previous bidder', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'winner-client');
  registerCharacter(2, 'seller-client');
  registerCharacter(3, 'outbid-client');

  const results = notifyAuctionComplete({
    winnerId: 1,
    winnerName: 'Winner',
    sellerId: 2,
    sellerName: 'Seller',
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    winningBidCopper: 500,
    wasBuyout: true,
    previousBidderId: 3,
    previousBidAmount: 200
  });

  assertNotNull(results.outbid, 'Should have outbid result');
  assertTrue(results.outbid.success, 'Outbid notification should succeed');
  assertEqual(mockWss.getSentMessages().length, 3, 'Should send 3 messages');
});

test('notifyBidPlaced notifies previous bidder', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(3, 'outbid-client');

  const results = notifyBidPlaced({
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    bidAmountCopper: 150,
    previousBidderId: 3,
    previousBidAmount: 100
  });

  assertNotNull(results.outbid, 'Should have outbid result');
  assertTrue(results.outbid.success, 'Outbid notification should succeed');
  assertEqual(mockWss.getSentMessages().length, 1, 'Should send 1 message');
});

test('notifyBidPlaced handles no previous bidder', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);

  const results = notifyBidPlaced({
    listingId: 10,
    itemName: 'Iron Sword',
    itemId: 100,
    quantity: 1,
    bidAmountCopper: 100
    // No previousBidderId
  });

  assertEqual(results.outbid, null, 'Should have null outbid result');
  assertEqual(mockWss.getSentMessages().length, 0, 'Should send no messages');
});

// --- Statistics Tests ---
console.log('\nStatistics:');

test('getStats returns correct counts', () => {
  beforeEach();
  registerCharacter(1, 'client-1');
  registerCharacter(2, 'client-2');
  queueNotification(3, { type: 'test1' });
  queueNotification(3, { type: 'test2' });
  queueNotification(4, { type: 'test3' });

  const stats = getStats();

  assertEqual(stats.registeredCharacters, 2, 'registeredCharacters');
  assertEqual(stats.playersWithPendingNotifications, 2, 'playersWithPendingNotifications');
  assertEqual(stats.totalPendingNotifications, 3, 'totalPendingNotifications');
  assertTrue(stats.enabled, 'enabled');
});

// --- Reset Tests ---
console.log('\nReset:');

test('reset clears all state', () => {
  beforeEach();
  const mockWss = createMockWss();
  setWebSocketServer(mockWss);
  registerCharacter(1, 'client-1');
  queueNotification(2, { type: 'test' });
  configure({ maxPendingNotifications: 50 });

  reset();

  assertEqual(getWebSocketServer(), null, 'WSS should be null');
  assertFalse(isCharacterOnline(1), 'Character should be offline');
  assertEqual(getPendingNotifications(2).length, 0, 'Pending should be empty');
  assertEqual(getConfig().maxPendingNotifications, 100, 'Config should be reset');
});

// Print summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
