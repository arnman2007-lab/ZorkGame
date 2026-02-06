/**
 * Tests for Auction Service
 */

const auctionService = require('../server/services/auctionService');

const {
  AUCTION_RESULT_CODES,
  AUCTION_STATUS,
  DEFAULT_CONFIG,
  configure,
  getConfig,
  resetConfig,
  validateAmount,
  validateCharacterId,
  calculateListingFee,
  calculateExpiration,
  createListing,
  getListing,
  getListingsBySeller,
  getActiveListingCount,
  cancelListing
} = auctionService;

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

async function testAsync(name, fn) {
  try {
    await fn();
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

function assertNull(value, message = '') {
  if (value !== null && value !== undefined) {
    throw new Error(`${message} Expected null, got ${value}`);
  }
}

// Reset before each test suite
function beforeEach() {
  resetConfig();
}

console.log('\n=== Auction Service Tests ===\n');

// ==========================================
// Configuration Tests
// ==========================================
console.log('Configuration Tests:');

test('DEFAULT_CONFIG has expected values', () => {
  beforeEach();
  assertEqual(DEFAULT_CONFIG.minStartingBid, 1);
  assertEqual(DEFAULT_CONFIG.maxDurationHours, 168);
  assertEqual(DEFAULT_CONFIG.minDurationHours, 1);
  assertEqual(DEFAULT_CONFIG.defaultDurationHours, 24);
  assertEqual(DEFAULT_CONFIG.maxActiveListingsPerCharacter, 25);
  assertEqual(DEFAULT_CONFIG.listingFeePercent, 5);
  assertEqual(DEFAULT_CONFIG.minListingFee, 1);
  assertEqual(DEFAULT_CONFIG.enabled, true);
});

test('configure updates settings', () => {
  beforeEach();
  configure({ maxActiveListingsPerCharacter: 50 });
  const config = getConfig();
  assertEqual(config.maxActiveListingsPerCharacter, 50);
});

test('getConfig returns copy of config', () => {
  beforeEach();
  const config1 = getConfig();
  config1.listingFeePercent = 999;
  const config2 = getConfig();
  assertEqual(config2.listingFeePercent, 5);
});

test('resetConfig restores defaults', () => {
  beforeEach();
  configure({ listingFeePercent: 10 });
  resetConfig();
  const config = getConfig();
  assertEqual(config.listingFeePercent, 5);
});

// ==========================================
// Validation Tests
// ==========================================
console.log('\nValidation Tests:');

test('validateAmount accepts valid amount', () => {
  const result = validateAmount(100);
  assertTrue(result.valid);
  assertNull(result.error);
});

test('validateAmount rejects non-number', () => {
  const result = validateAmount('100');
  assertFalse(result.valid);
  assertTrue(result.error.includes('must be a number'));
});

test('validateAmount rejects NaN', () => {
  const result = validateAmount(NaN);
  assertFalse(result.valid);
  assertTrue(result.error.includes('must be a number'));
});

test('validateAmount rejects Infinity', () => {
  const result = validateAmount(Infinity);
  assertFalse(result.valid);
  assertTrue(result.error.includes('must be finite'));
});

test('validateAmount rejects negative', () => {
  const result = validateAmount(-1);
  assertFalse(result.valid);
  assertTrue(result.error.includes('cannot be negative'));
});

test('validateAmount accepts zero', () => {
  const result = validateAmount(0);
  assertTrue(result.valid);
});

test('validateAmount rejects float', () => {
  const result = validateAmount(10.5);
  assertFalse(result.valid);
  assertTrue(result.error.includes('whole number'));
});

test('validateAmount uses custom field name', () => {
  const result = validateAmount('x', 'Buyout');
  assertFalse(result.valid);
  assertTrue(result.error.includes('Buyout'));
});

test('validateCharacterId accepts valid ID', () => {
  const result = validateCharacterId(1);
  assertTrue(result.valid);
  assertNull(result.error);
});

test('validateCharacterId rejects non-number', () => {
  const result = validateCharacterId('1');
  assertFalse(result.valid);
  assertTrue(result.error.includes('must be a number'));
});

test('validateCharacterId rejects zero', () => {
  const result = validateCharacterId(0);
  assertFalse(result.valid);
  assertTrue(result.error.includes('positive integer'));
});

test('validateCharacterId rejects negative', () => {
  const result = validateCharacterId(-1);
  assertFalse(result.valid);
  assertTrue(result.error.includes('positive integer'));
});

test('validateCharacterId rejects float', () => {
  const result = validateCharacterId(1.5);
  assertFalse(result.valid);
  assertTrue(result.error.includes('positive integer'));
});

// ==========================================
// Fee Calculation Tests
// ==========================================
console.log('\nFee Calculation Tests:');

test('calculateListingFee applies percentage', () => {
  beforeEach();
  const fee = calculateListingFee(1000);
  assertEqual(fee, 50); // 5% of 1000
});

test('calculateListingFee returns minimum fee for small bids', () => {
  beforeEach();
  const fee = calculateListingFee(10);
  assertEqual(fee, 1); // 5% of 10 = 0.5, rounds to 0, so returns minimum of 1
});

test('calculateListingFee floors fractional fees', () => {
  beforeEach();
  const fee = calculateListingFee(123);
  assertEqual(fee, 6); // 5% of 123 = 6.15, floors to 6
});

test('calculateListingFee respects configured percentage', () => {
  beforeEach();
  configure({ listingFeePercent: 10 });
  const fee = calculateListingFee(1000);
  assertEqual(fee, 100); // 10% of 1000
});

test('calculateListingFee respects configured minimum', () => {
  beforeEach();
  configure({ minListingFee: 100 });
  const fee = calculateListingFee(100);
  assertEqual(fee, 100); // 5% of 100 = 5, but minimum is 100
});

// ==========================================
// Expiration Calculation Tests
// ==========================================
console.log('\nExpiration Calculation Tests:');

test('calculateExpiration returns Date object', () => {
  const expiration = calculateExpiration(24);
  assertTrue(expiration instanceof Date);
});

test('calculateExpiration adds correct hours', () => {
  const before = Date.now();
  const expiration = calculateExpiration(24);
  const after = Date.now();

  const minExpected = before + 24 * 60 * 60 * 1000;
  const maxExpected = after + 24 * 60 * 60 * 1000;

  assertTrue(expiration.getTime() >= minExpected);
  assertTrue(expiration.getTime() <= maxExpected);
});

test('calculateExpiration handles 1 hour', () => {
  const before = Date.now();
  const expiration = calculateExpiration(1);
  const expectedMin = before + 1 * 60 * 60 * 1000;
  assertTrue(expiration.getTime() >= expectedMin);
});

test('calculateExpiration handles 168 hours (1 week)', () => {
  const before = Date.now();
  const expiration = calculateExpiration(168);
  const expectedMin = before + 168 * 60 * 60 * 1000;
  assertTrue(expiration.getTime() >= expectedMin);
});

// ==========================================
// Constants Tests
// ==========================================
console.log('\nConstants Tests:');

test('AUCTION_RESULT_CODES has expected values', () => {
  assertEqual(AUCTION_RESULT_CODES.SUCCESS, 'success');
  assertEqual(AUCTION_RESULT_CODES.INVALID_CHARACTER, 'invalid_character');
  assertEqual(AUCTION_RESULT_CODES.INVALID_ITEM, 'invalid_item');
  assertEqual(AUCTION_RESULT_CODES.INVALID_AMOUNT, 'invalid_amount');
  assertEqual(AUCTION_RESULT_CODES.INVALID_DURATION, 'invalid_duration');
  assertEqual(AUCTION_RESULT_CODES.INSUFFICIENT_QUANTITY, 'insufficient_quantity');
  assertEqual(AUCTION_RESULT_CODES.ITEM_NOT_FOUND, 'item_not_found');
  assertEqual(AUCTION_RESULT_CODES.ITEM_EQUIPPED, 'item_equipped');
  assertEqual(AUCTION_RESULT_CODES.DATABASE_ERROR, 'database_error');
  assertEqual(AUCTION_RESULT_CODES.NOT_AUTHORIZED, 'not_authorized');
  assertEqual(AUCTION_RESULT_CODES.AUCTION_NOT_FOUND, 'auction_not_found');
});

test('AUCTION_STATUS has expected values', () => {
  assertEqual(AUCTION_STATUS.ACTIVE, 'active');
  assertEqual(AUCTION_STATUS.SOLD, 'sold');
  assertEqual(AUCTION_STATUS.EXPIRED, 'expired');
  assertEqual(AUCTION_STATUS.CANCELLED, 'cancelled');
});

// ==========================================
// createListing Validation Tests (no DB)
// ==========================================
console.log('\ncreateListingValidation Tests:');

testAsync('createListing rejects invalid seller ID', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 'invalid',
    inventoryId: 1,
    startingBidCopper: 100
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_CHARACTER);
});

testAsync('createListing rejects negative seller ID', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: -1,
    inventoryId: 1,
    startingBidCopper: 100
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_CHARACTER);
});

testAsync('createListing rejects starting bid below minimum', async () => {
  beforeEach();
  configure({ minStartingBid: 10 });
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 5
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('at least 10'));
});

testAsync('createListing rejects invalid starting bid', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 'abc'
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
});

testAsync('createListing rejects negative starting bid', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: -100
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
});

testAsync('createListing rejects invalid buyout price', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    buyoutPriceCopper: 'invalid'
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
});

testAsync('createListing rejects buyout <= starting bid', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    buyoutPriceCopper: 100
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('greater than starting bid'));
});

testAsync('createListing rejects buyout < starting bid', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    buyoutPriceCopper: 50
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
});

testAsync('createListing rejects invalid quantity', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    quantity: 0
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('positive integer'));
});

testAsync('createListing rejects negative quantity', async () => {
  beforeEach();
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    quantity: -1
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
});

testAsync('createListing rejects duration below minimum', async () => {
  beforeEach();
  configure({ minDurationHours: 1 });
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    durationHours: 0.5
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_DURATION);
});

testAsync('createListing rejects duration above maximum', async () => {
  beforeEach();
  configure({ maxDurationHours: 168 });
  const result = await createListing({
    sellerId: 1,
    inventoryId: 1,
    startingBidCopper: 100,
    durationHours: 200
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_DURATION);
});

// ==========================================
// createListing with Mock Database Tests
// ==========================================
console.log('\ncreateListingWithMockDB Tests:');

// Create mock database for testing
function createMockDb(options = {}) {
  const characters = options.characters || [];
  const inventory = options.inventory || [];
  const items = options.items || [];
  const listings = options.listings || [];
  let lastInsertId = options.lastInsertId || 1;

  return {
    queryOne: async (sql, params) => {
      if (sql.includes('FROM characters') && sql.includes('WHERE id')) {
        return characters.find(c => c.id === params[0]) || null;
      }
      if (sql.includes('COUNT(*)') && sql.includes('auction_listings')) {
        const count = listings.filter(l =>
          l.seller_id === params[0] && l.status === params[1]
        ).length;
        return { count };
      }
      if (sql.includes('FROM inventory') && sql.includes('WHERE inv.id')) {
        const inv = inventory.find(i => i.id === params[0] && i.character_id === params[1]);
        if (!inv) return null;
        const item = items.find(i => i.id === inv.item_id);
        if (!item) return null;
        return {
          ...inv,
          item_name: item.name,
          item_type: item.type
        };
      }
      if (sql.includes('FROM auction_listings') && sql.includes('WHERE al.id')) {
        const listing = listings.find(l => l.id === params[0]);
        if (!listing) return null;
        const item = items.find(i => i.id === listing.item_id);
        const seller = characters.find(c => c.id === listing.seller_id);
        const bidder = listing.current_bidder_id
          ? characters.find(c => c.id === listing.current_bidder_id)
          : null;
        return {
          ...listing,
          item_name: item?.name,
          item_type: item?.type,
          item_description: item?.description,
          seller_name: seller?.name,
          bidder_name: bidder?.name
        };
      }
      return null;
    },
    query: async (sql, params) => {
      if (sql === 'START TRANSACTION' || sql === 'COMMIT' || sql === 'ROLLBACK') {
        return;
      }
      if (sql.includes('DELETE FROM inventory')) {
        const idx = inventory.findIndex(i => i.id === params[0]);
        if (idx >= 0) inventory.splice(idx, 1);
        return;
      }
      if (sql.includes('UPDATE inventory SET quantity')) {
        const inv = inventory.find(i => i.id === params[1]);
        if (inv) inv.quantity -= params[0];
        return;
      }
      if (sql.includes('INSERT INTO auction_listings')) {
        const newListing = {
          id: lastInsertId++,
          seller_id: params[0],
          item_id: params[1],
          quantity: params[2],
          starting_bid_copper: params[3],
          buyout_price_copper: params[4],
          status: params[5],
          expires_at: params[6]
        };
        listings.push(newListing);
        return { insertId: newListing.id };
      }
      if (sql.includes('UPDATE auction_listings SET status')) {
        const listing = listings.find(l => l.id === params[1]);
        if (listing) listing.status = params[0];
        return;
      }
      if (sql.includes('FROM auction_listings') && sql.includes('WHERE al.seller_id')) {
        return listings
          .filter(l => l.seller_id === params[0])
          .map(l => {
            const item = items.find(i => i.id === l.item_id);
            const bidder = l.current_bidder_id
              ? characters.find(c => c.id === l.current_bidder_id)
              : null;
            return {
              ...l,
              item_name: item?.name,
              item_type: item?.type,
              bidder_name: bidder?.name
            };
          });
      }
      return [];
    }
  };
}

testAsync('createListing rejects non-existent character', async () => {
  beforeEach();
  const mockDb = createMockDb({ characters: [] });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_CHARACTER);
  assertTrue(result.error.includes('not found'));
});

testAsync('createListing rejects unauthorized user', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 999 }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.NOT_AUTHORIZED);
});

testAsync('createListing rejects when max listings reached', async () => {
  // Don't call beforeEach() - instead set a very low limit right before the test
  // and generate more listings than the default (25) to ensure the test passes
  // regardless of race conditions with config resets
  configure({ maxActiveListingsPerCharacter: 2 });

  // Generate more active listings than even the default max (25)
  const listings = [];
  for (let i = 1; i <= 30; i++) {
    listings.push({ id: i, seller_id: 1, item_id: 10, status: 'active' });
  }

  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 5, equipped: false }],
    items: [{ id: 10, name: 'Sword', type: 'weapon' }],
    listings: listings
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('Maximum'));
});

testAsync('createListing rejects non-existent inventory item', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: []
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 999,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.ITEM_NOT_FOUND);
});

testAsync('createListing rejects equipped item', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 1, equipped: true }],
    items: [{ id: 10, name: 'Sword', type: 'weapon' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.ITEM_EQUIPPED);
  assertTrue(result.error.includes('unequip'));
});

testAsync('createListing rejects insufficient quantity', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 5, equipped: false }],
    items: [{ id: 10, name: 'Potion', type: 'consumable' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      quantity: 10,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INSUFFICIENT_QUANTITY);
  assertTrue(result.error.includes('5'));
  assertTrue(result.error.includes('10'));
});

testAsync('createListing succeeds with valid inputs', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 5, equipped: false, slot_position: 0 }],
    items: [{ id: 10, name: 'Sword', type: 'weapon' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      quantity: 1,
      startingBidCopper: 1000,
      buyoutPriceCopper: 5000,
      durationHours: 48
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertTrue(result.success);
  assertNotNull(result.listingId);
  assertEqual(result.sellerId, 1);
  assertEqual(result.sellerName, 'TestChar');
  assertEqual(result.itemId, 10);
  assertEqual(result.itemName, 'Sword');
  assertEqual(result.quantity, 1);
  assertEqual(result.startingBidCopper, 1000);
  assertEqual(result.buyoutPriceCopper, 5000);
  assertEqual(result.durationHours, 48);
  assertEqual(result.status, AUCTION_STATUS.ACTIVE);
  assertNotNull(result.expiresAt);
  assertNotNull(result.listingFee);
  assertEqual(result.listingFee, 50); // 5% of 1000
});

testAsync('createListing removes entire stack when quantity matches', async () => {
  beforeEach();
  const inventory = [{ id: 1, character_id: 1, item_id: 10, quantity: 5, equipped: false }];
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory,
    items: [{ id: 10, name: 'Potion', type: 'consumable' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      quantity: 5,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertTrue(result.success);
  assertEqual(inventory.length, 0); // Item should be removed
});

testAsync('createListing reduces stack when quantity is partial', async () => {
  beforeEach();
  const inventory = [{ id: 1, character_id: 1, item_id: 10, quantity: 5, equipped: false }];
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory,
    items: [{ id: 10, name: 'Potion', type: 'consumable' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      quantity: 3,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertTrue(result.success);
  assertEqual(inventory.length, 1);
  assertEqual(inventory[0].quantity, 2); // 5 - 3 = 2
});

testAsync('createListing uses default duration when not specified', async () => {
  beforeEach();
  configure({ defaultDurationHours: 24 });

  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 1, equipped: false }],
    items: [{ id: 10, name: 'Sword', type: 'weapon' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertTrue(result.success);
  assertEqual(result.durationHours, 24);
});

testAsync('createListing works without buyout price', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, user_id: 100, name: 'TestChar' }],
    inventory: [{ id: 1, character_id: 1, item_id: 10, quantity: 1, equipped: false }],
    items: [{ id: 10, name: 'Sword', type: 'weapon' }]
  });

  const result = await createListing(
    {
      sellerId: 1,
      inventoryId: 1,
      startingBidCopper: 100
    },
    { dbConnection: mockDb, userId: 100 }
  );

  assertTrue(result.success);
  assertNull(result.buyoutPriceCopper);
  assertNull(result.buyoutPriceFormatted);
});

// ==========================================
// getListing Tests
// ==========================================
console.log('\ngetListing Tests:');

testAsync('getListing returns listing details', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [
      { id: 1, name: 'Seller' },
      { id: 2, name: 'Bidder' }
    ],
    items: [{ id: 10, name: 'Sword', type: 'weapon', description: 'A sharp sword' }],
    listings: [{
      id: 1,
      seller_id: 1,
      item_id: 10,
      quantity: 1,
      starting_bid_copper: 100,
      current_bid_copper: 150,
      buyout_price_copper: 500,
      current_bidder_id: 2,
      status: 'active',
      expires_at: new Date(),
      created_at: new Date(),
      updated_at: new Date()
    }]
  });

  const result = await getListing(1, { dbConnection: mockDb });

  assertTrue(result.success);
  assertNotNull(result.listing);
  assertEqual(result.listing.id, 1);
  assertEqual(result.listing.sellerName, 'Seller');
  assertEqual(result.listing.itemName, 'Sword');
  assertEqual(result.listing.currentBidCopper, 150);
  assertEqual(result.listing.currentBidderName, 'Bidder');
});

testAsync('getListing returns error for non-existent listing', async () => {
  beforeEach();
  const mockDb = createMockDb({ listings: [] });

  const result = await getListing(999, { dbConnection: mockDb });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.AUCTION_NOT_FOUND);
});

// ==========================================
// getListingsBySeller Tests
// ==========================================
console.log('\ngetListingsBySeller Tests:');

testAsync('getListingsBySeller returns all listings for character', async () => {
  beforeEach();
  const mockDb = createMockDb({
    characters: [{ id: 1, name: 'Seller' }],
    items: [
      { id: 10, name: 'Sword', type: 'weapon' },
      { id: 11, name: 'Shield', type: 'armor' }
    ],
    listings: [
      { id: 1, seller_id: 1, item_id: 10, quantity: 1, status: 'active' },
      { id: 2, seller_id: 1, item_id: 11, quantity: 1, status: 'sold' },
      { id: 3, seller_id: 2, item_id: 10, quantity: 1, status: 'active' }
    ]
  });

  const result = await getListingsBySeller(1, { dbConnection: mockDb });

  assertTrue(result.success);
  assertEqual(result.count, 2);
  assertEqual(result.listings.length, 2);
});

testAsync('getListingsBySeller rejects invalid character ID', async () => {
  beforeEach();
  const result = await getListingsBySeller('invalid');

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_CHARACTER);
});

// ==========================================
// getActiveListingCount Tests
// ==========================================
console.log('\ngetActiveListingCount Tests:');

testAsync('getActiveListingCount returns correct count', async () => {
  beforeEach();
  const mockDb = createMockDb({
    listings: [
      { id: 1, seller_id: 1, status: 'active' },
      { id: 2, seller_id: 1, status: 'active' },
      { id: 3, seller_id: 1, status: 'sold' },
      { id: 4, seller_id: 2, status: 'active' }
    ]
  });

  const count = await getActiveListingCount(1, { dbConnection: mockDb });
  assertEqual(count, 2);
});

testAsync('getActiveListingCount returns 0 for no listings', async () => {
  beforeEach();
  const mockDb = createMockDb({ listings: [] });

  const count = await getActiveListingCount(1, { dbConnection: mockDb });
  assertEqual(count, 0);
});

// ==========================================
// cancelListing Tests
// ==========================================
console.log('\ncancelListing Tests:');

testAsync('cancelListing returns error for non-existent listing', async () => {
  beforeEach();
  const mockDb = createMockDb({ listings: [] });

  const result = await cancelListing(999, 1, { dbConnection: mockDb });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.AUCTION_NOT_FOUND);
});

testAsync('cancelListing rejects non-seller', async () => {
  beforeEach();
  const mockDb = createMockDb({
    items: [{ id: 10, name: 'Sword' }],
    listings: [{ id: 1, seller_id: 1, item_id: 10, status: 'active' }]
  });

  const result = await cancelListing(1, 2, { dbConnection: mockDb });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.NOT_AUTHORIZED);
});

testAsync('cancelListing rejects non-active listing', async () => {
  beforeEach();
  const mockDb = createMockDb({
    items: [{ id: 10, name: 'Sword' }],
    listings: [{ id: 1, seller_id: 1, item_id: 10, status: 'sold' }]
  });

  const result = await cancelListing(1, 1, { dbConnection: mockDb });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('sold'));
});

testAsync('cancelListing rejects listing with bids', async () => {
  beforeEach();
  const mockDb = createMockDb({
    items: [{ id: 10, name: 'Sword' }],
    listings: [{
      id: 1,
      seller_id: 1,
      item_id: 10,
      status: 'active',
      current_bid_copper: 150
    }]
  });

  const result = await cancelListing(1, 1, { dbConnection: mockDb });

  assertFalse(result.success);
  assertEqual(result.errorCode, AUCTION_RESULT_CODES.INVALID_AMOUNT);
  assertTrue(result.error.includes('bids'));
});

// ==========================================
// Summary
// ==========================================

// Wait for all async tests to complete
setTimeout(() => {
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}, 500);
