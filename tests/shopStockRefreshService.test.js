/**
 * Tests for Shop Stock Refresh Service
 */

const shopInventoryService = require('../server/services/shopInventoryService');
const shopStockRefreshService = require('../server/services/shopStockRefreshService');

const {
  RESTOCK_INTERVALS,
  REFRESH_RESULTS,
  REFRESH_EVENTS,
  configure,
  getConfig,
  setShopSchedule,
  getShopSchedule,
  removeShopSchedule,
  getAllSchedules,
  getEffectiveInterval,
  isShopDueForRestock,
  refreshShop,
  runRefreshCycle,
  startScheduler,
  stopScheduler,
  isSchedulerRunning,
  getShopsDueForRestock,
  getNextRestockTime,
  getStats,
  parseInterval,
  formatInterval,
  on,
  off,
  reset
} = shopStockRefreshService;

// ============================================================================
// Test Framework
// ============================================================================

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
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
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
    throw new Error(`${message} Expected non-null value, got ${value}`);
  }
}

function assertNull(value, message = '') {
  if (value !== null && value !== undefined) {
    throw new Error(`${message} Expected null/undefined, got ${value}`);
  }
}

// ============================================================================
// Test Helpers
// ============================================================================

function createTestShop(npcId, options = {}) {
  const shopData = {
    isShop: true,
    shopName: options.shopName || `Test Shop ${npcId}`,
    shopType: options.shopType || 'general',
    isOpen: options.isOpen !== undefined ? options.isOpen : true,
    buyMultiplier: options.buyMultiplier || 1.0,
    sellMultiplier: options.sellMultiplier || 0.5,
    currency: options.currency !== undefined ? options.currency : 10000,
    maxCurrency: options.maxCurrency !== undefined ? options.maxCurrency : 50000,
    lastRestocked: options.lastRestocked !== undefined ? options.lastRestocked : null,
    restockInterval: options.restockInterval !== undefined ? options.restockInterval : null,
    items: options.items || [
      { itemId: 1, basePrice: 100, stock: 5, maxStock: 20, restockQuantity: 5, category: 'weapons' },
      { itemId: 2, basePrice: 200, stock: 3, maxStock: 15, restockQuantity: 3, category: 'armor' },
      { itemId: 3, basePrice: 50, stock: 10, maxStock: 50, restockQuantity: 10, category: 'potions' }
    ]
  };
  shopInventoryService.loadShopInventory(npcId, shopData);
  return shopData;
}

function resetAll() {
  shopStockRefreshService.reset();
  shopInventoryService.reset();
}

// ============================================================================
// Tests
// ============================================================================

console.log('\n=== Shop Stock Refresh Service Tests ===\n');

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
console.log('--- Constants ---');

test('RESTOCK_INTERVALS has expected named intervals', () => {
  assertEqual(RESTOCK_INTERVALS.HOURLY, 3600000, 'HOURLY');
  assertEqual(RESTOCK_INTERVALS.DAILY, 86400000, 'DAILY');
  assertEqual(RESTOCK_INTERVALS.TWICE_DAILY, 43200000, 'TWICE_DAILY');
  assertEqual(RESTOCK_INTERVALS.WEEKLY, 604800000, 'WEEKLY');
  assertEqual(RESTOCK_INTERVALS.BIWEEKLY, 1209600000, 'BIWEEKLY');
  assertEqual(RESTOCK_INTERVALS.MONTHLY, 2592000000, 'MONTHLY');
});

test('REFRESH_RESULTS has expected codes', () => {
  assertNotNull(REFRESH_RESULTS.SUCCESS);
  assertNotNull(REFRESH_RESULTS.NO_SHOPS);
  assertNotNull(REFRESH_RESULTS.NOT_RUNNING);
  assertNotNull(REFRESH_RESULTS.ALREADY_RUNNING);
  assertNotNull(REFRESH_RESULTS.INVALID_INTERVAL);
  assertNotNull(REFRESH_RESULTS.SHOP_NOT_FOUND);
  assertNotNull(REFRESH_RESULTS.NOT_DUE);
  assertNotNull(REFRESH_RESULTS.INVALID_NPC_ID);
  assertNotNull(REFRESH_RESULTS.REFRESH_DISABLED);
});

test('REFRESH_EVENTS has expected event names', () => {
  assertNotNull(REFRESH_EVENTS.CYCLE_STARTED);
  assertNotNull(REFRESH_EVENTS.CYCLE_COMPLETED);
  assertNotNull(REFRESH_EVENTS.SHOP_REFRESHED);
  assertNotNull(REFRESH_EVENTS.SHOP_SKIPPED);
  assertNotNull(REFRESH_EVENTS.CURRENCY_REFRESHED);
  assertNotNull(REFRESH_EVENTS.SCHEDULER_STARTED);
  assertNotNull(REFRESH_EVENTS.SCHEDULER_STOPPED);
  assertNotNull(REFRESH_EVENTS.ERROR);
});

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
console.log('\n--- Configuration ---');

test('getConfig returns default configuration', () => {
  resetAll();
  const cfg = getConfig();
  assertTrue(cfg.enabled, 'enabled');
  assertEqual(cfg.defaultRestockInterval, RESTOCK_INTERVALS.DAILY, 'defaultRestockInterval');
  assertEqual(cfg.checkInterval, 60000, 'checkInterval');
  assertTrue(cfg.restockCurrency, 'restockCurrency');
  assertEqual(cfg.currencyRefreshPercent, 100, 'currencyRefreshPercent');
  assertFalse(cfg.fullRestock, 'fullRestock');
  assertFalse(cfg.logRefreshes, 'logRefreshes');
  assertEqual(cfg.maxShopsPerCycle, 0, 'maxShopsPerCycle');
});

test('configure updates configuration', () => {
  resetAll();
  configure({ defaultRestockInterval: RESTOCK_INTERVALS.WEEKLY, fullRestock: true, logRefreshes: true });
  const cfg = getConfig();
  assertEqual(cfg.defaultRestockInterval, RESTOCK_INTERVALS.WEEKLY, 'defaultRestockInterval');
  assertTrue(cfg.fullRestock, 'fullRestock');
  assertTrue(cfg.logRefreshes, 'logRefreshes');
  // Other values unchanged
  assertTrue(cfg.enabled, 'enabled unchanged');
});

test('configure preserves unset values', () => {
  resetAll();
  configure({ maxShopsPerCycle: 5 });
  const cfg = getConfig();
  assertEqual(cfg.maxShopsPerCycle, 5, 'updated value');
  assertTrue(cfg.enabled, 'preserved enabled');
  assertEqual(cfg.defaultRestockInterval, RESTOCK_INTERVALS.DAILY, 'preserved interval');
});

// ---------------------------------------------------------------------------
// parseInterval
// ---------------------------------------------------------------------------
console.log('\n--- parseInterval ---');

test('parseInterval handles named intervals', () => {
  assertEqual(parseInterval('hourly'), RESTOCK_INTERVALS.HOURLY, 'hourly');
  assertEqual(parseInterval('daily'), RESTOCK_INTERVALS.DAILY, 'daily');
  assertEqual(parseInterval('weekly'), RESTOCK_INTERVALS.WEEKLY, 'weekly');
  assertEqual(parseInterval('biweekly'), RESTOCK_INTERVALS.BIWEEKLY, 'biweekly');
  assertEqual(parseInterval('monthly'), RESTOCK_INTERVALS.MONTHLY, 'monthly');
  assertEqual(parseInterval('twice-daily'), RESTOCK_INTERVALS.TWICE_DAILY, 'twice-daily');
  assertEqual(parseInterval('twice_daily'), RESTOCK_INTERVALS.TWICE_DAILY, 'twice_daily');
  assertEqual(parseInterval('twicedaily'), RESTOCK_INTERVALS.TWICE_DAILY, 'twicedaily');
});

test('parseInterval is case-insensitive', () => {
  assertEqual(parseInterval('DAILY'), RESTOCK_INTERVALS.DAILY, 'DAILY');
  assertEqual(parseInterval('Weekly'), RESTOCK_INTERVALS.WEEKLY, 'Weekly');
  assertEqual(parseInterval('  daily  '), RESTOCK_INTERVALS.DAILY, 'trimmed');
});

test('parseInterval handles numeric with units', () => {
  assertEqual(parseInterval('1000ms'), 1000, '1000ms');
  assertEqual(parseInterval('30s'), 30000, '30s');
  assertEqual(parseInterval('5m'), 300000, '5m');
  assertEqual(parseInterval('12h'), 43200000, '12h');
  assertEqual(parseInterval('7d'), 604800000, '7d');
  assertEqual(parseInterval('2w'), 1209600000, '2w');
});

test('parseInterval handles plain numbers as milliseconds', () => {
  assertEqual(parseInterval('60000'), 60000, '60000');
  assertEqual(parseInterval('1'), 1, '1');
});

test('parseInterval returns null for invalid input', () => {
  assertNull(parseInterval(''), 'empty string');
  assertNull(parseInterval('abc'), 'abc');
  assertNull(parseInterval(null), 'null');
  assertNull(parseInterval(123), 'number type');
  assertNull(parseInterval('0'), 'zero');
  assertNull(parseInterval('-1'), 'negative');
});

// ---------------------------------------------------------------------------
// formatInterval
// ---------------------------------------------------------------------------
console.log('\n--- formatInterval ---');

test('formatInterval formats weeks', () => {
  assertEqual(formatInterval(RESTOCK_INTERVALS.WEEKLY), '1 week', '1 week');
  assertEqual(formatInterval(RESTOCK_INTERVALS.BIWEEKLY), '2 weeks', '2 weeks');
  assertEqual(formatInterval(RESTOCK_INTERVALS.WEEKLY + RESTOCK_INTERVALS.DAILY), '1w 1d', '1w 1d');
});

test('formatInterval formats days', () => {
  assertEqual(formatInterval(RESTOCK_INTERVALS.DAILY), '1 day', '1 day');
  assertEqual(formatInterval(3 * RESTOCK_INTERVALS.DAILY), '3 days', '3 days');
  assertEqual(formatInterval(RESTOCK_INTERVALS.DAILY + 2 * RESTOCK_INTERVALS.HOURLY), '1d 2h', '1d 2h');
});

test('formatInterval formats hours', () => {
  assertEqual(formatInterval(RESTOCK_INTERVALS.HOURLY), '1 hour', '1 hour');
  assertEqual(formatInterval(6 * RESTOCK_INTERVALS.HOURLY), '6 hours', '6 hours');
  assertEqual(formatInterval(RESTOCK_INTERVALS.HOURLY + 30 * 60 * 1000), '1h 30m', '1h 30m');
});

test('formatInterval formats minutes', () => {
  assertEqual(formatInterval(60 * 1000), '1 minute', '1 minute');
  assertEqual(formatInterval(45 * 60 * 1000), '45 minutes', '45 minutes');
});

test('formatInterval formats seconds', () => {
  assertEqual(formatInterval(1000), '1 second', '1 second');
  assertEqual(formatInterval(30 * 1000), '30 seconds', '30 seconds');
});

test('formatInterval handles milliseconds', () => {
  assertEqual(formatInterval(500), '500ms', '500ms');
});

test('formatInterval handles invalid input', () => {
  assertEqual(formatInterval(0), 'never', 'zero');
  assertEqual(formatInterval(-1), 'never', 'negative');
  assertEqual(formatInterval('abc'), 'never', 'string');
});

// ---------------------------------------------------------------------------
// Schedule Management
// ---------------------------------------------------------------------------
console.log('\n--- Schedule Management ---');

test('setShopSchedule creates a schedule', () => {
  resetAll();
  const result = setShopSchedule(1, { interval: RESTOCK_INTERVALS.DAILY });
  assertTrue(result.success, 'success');
  assertEqual(result.npcId, 1, 'npcId');
  assertEqual(result.schedule.interval, RESTOCK_INTERVALS.DAILY, 'interval');
  assertTrue(result.schedule.enabled, 'enabled default');
});

test('setShopSchedule updates existing schedule', () => {
  resetAll();
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.DAILY });
  setShopSchedule(1, { fullRestock: true });
  const schedule = getShopSchedule(1);
  assertEqual(schedule.interval, RESTOCK_INTERVALS.DAILY, 'interval preserved');
  assertTrue(schedule.fullRestock, 'fullRestock added');
});

test('setShopSchedule validates NPC ID', () => {
  resetAll();
  const result1 = setShopSchedule(0, { interval: RESTOCK_INTERVALS.DAILY });
  assertFalse(result1.success, 'zero NPC ID');
  assertEqual(result1.errorCode, REFRESH_RESULTS.INVALID_NPC_ID, 'errorCode');

  const result2 = setShopSchedule(-1, { interval: RESTOCK_INTERVALS.DAILY });
  assertFalse(result2.success, 'negative NPC ID');

  const result3 = setShopSchedule(null, { interval: RESTOCK_INTERVALS.DAILY });
  assertFalse(result3.success, 'null NPC ID');
});

test('setShopSchedule validates interval', () => {
  resetAll();
  const result1 = setShopSchedule(1, { interval: -1 });
  assertFalse(result1.success, 'negative interval');
  assertEqual(result1.errorCode, REFRESH_RESULTS.INVALID_INTERVAL, 'errorCode');

  const result2 = setShopSchedule(1, { interval: 0 });
  assertFalse(result2.success, 'zero interval');

  const result3 = setShopSchedule(1, { interval: 'abc' });
  assertFalse(result3.success, 'string interval');
});

test('setShopSchedule allows null interval (to clear override)', () => {
  resetAll();
  const result = setShopSchedule(1, { interval: null });
  assertTrue(result.success, 'null interval allowed');
});

test('setShopSchedule with enabled=false disables schedule', () => {
  resetAll();
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.DAILY, enabled: false });
  const schedule = getShopSchedule(1);
  assertFalse(schedule.enabled, 'disabled');
});

test('getShopSchedule returns null for unknown NPC', () => {
  resetAll();
  assertNull(getShopSchedule(999), 'non-existent');
});

test('removeShopSchedule removes a schedule', () => {
  resetAll();
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.DAILY });
  assertTrue(removeShopSchedule(1), 'removed');
  assertNull(getShopSchedule(1), 'gone');
});

test('removeShopSchedule returns false for non-existent', () => {
  resetAll();
  assertFalse(removeShopSchedule(999), 'not found');
});

test('getAllSchedules returns all schedules', () => {
  resetAll();
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.DAILY });
  setShopSchedule(2, { interval: RESTOCK_INTERVALS.WEEKLY });
  const schedules = getAllSchedules();
  assertEqual(schedules.length, 2, 'count');
});

test('getAllSchedules returns empty array when no schedules', () => {
  resetAll();
  const schedules = getAllSchedules();
  assertEqual(schedules.length, 0, 'empty');
});

// ---------------------------------------------------------------------------
// getEffectiveInterval
// ---------------------------------------------------------------------------
console.log('\n--- getEffectiveInterval ---');

test('getEffectiveInterval uses custom schedule first', () => {
  resetAll();
  createTestShop(1, { restockInterval: RESTOCK_INTERVALS.WEEKLY });
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.HOURLY });
  assertEqual(getEffectiveInterval(1), RESTOCK_INTERVALS.HOURLY, 'custom schedule');
});

test('getEffectiveInterval uses shop restockInterval second', () => {
  resetAll();
  createTestShop(1, { restockInterval: RESTOCK_INTERVALS.WEEKLY });
  assertEqual(getEffectiveInterval(1), RESTOCK_INTERVALS.WEEKLY, 'shop interval');
});

test('getEffectiveInterval uses global default third', () => {
  resetAll();
  createTestShop(1, { restockInterval: null });
  configure({ defaultRestockInterval: RESTOCK_INTERVALS.DAILY });
  assertEqual(getEffectiveInterval(1), RESTOCK_INTERVALS.DAILY, 'global default');
});

test('getEffectiveInterval ignores disabled custom schedule', () => {
  resetAll();
  createTestShop(1, { restockInterval: RESTOCK_INTERVALS.WEEKLY });
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.HOURLY, enabled: false });
  assertEqual(getEffectiveInterval(1), RESTOCK_INTERVALS.WEEKLY, 'falls back to shop interval');
});

// ---------------------------------------------------------------------------
// isShopDueForRestock
// ---------------------------------------------------------------------------
console.log('\n--- isShopDueForRestock ---');

test('isShopDueForRestock returns isDue=true for shop never restocked', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = isShopDueForRestock(1);
  assertTrue(result.isDue, 'isDue');
  assertEqual(result.npcId, 1, 'npcId');
});

test('isShopDueForRestock returns isDue=true when past interval', () => {
  resetAll();
  const now = Date.now();
  const twoDaysAgo = now - 2 * RESTOCK_INTERVALS.DAILY;
  createTestShop(1, { lastRestocked: twoDaysAgo, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = isShopDueForRestock(1, now);
  assertTrue(result.isDue, 'isDue');
  assertEqual(result.timeUntilRestock, 0, 'timeUntilRestock');
});

test('isShopDueForRestock returns isDue=false when not past interval', () => {
  resetAll();
  const now = Date.now();
  const oneHourAgo = now - RESTOCK_INTERVALS.HOURLY;
  createTestShop(1, { lastRestocked: oneHourAgo, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = isShopDueForRestock(1, now);
  assertFalse(result.isDue, 'not due');
  assertTrue(result.timeUntilRestock > 0, 'time until restock > 0');
});

test('isShopDueForRestock returns error for non-existent shop', () => {
  resetAll();
  const result = isShopDueForRestock(999);
  assertFalse(result.isDue, 'not due');
  assertEqual(result.errorCode, REFRESH_RESULTS.SHOP_NOT_FOUND, 'errorCode');
});

test('isShopDueForRestock respects disabled schedule', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  setShopSchedule(1, { enabled: false });
  const result = isShopDueForRestock(1);
  assertFalse(result.isDue, 'not due when disabled');
});

test('isShopDueForRestock returns correct nextRestockAt', () => {
  resetAll();
  const now = Date.now();
  const oneHourAgo = now - RESTOCK_INTERVALS.HOURLY;
  createTestShop(1, { lastRestocked: oneHourAgo, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = isShopDueForRestock(1, now);
  assertEqual(result.nextRestockAt, oneHourAgo + RESTOCK_INTERVALS.DAILY, 'nextRestockAt');
  assertEqual(result.interval, RESTOCK_INTERVALS.DAILY, 'interval');
});

// ---------------------------------------------------------------------------
// refreshShop
// ---------------------------------------------------------------------------
console.log('\n--- refreshShop ---');

test('refreshShop restocks a due shop', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = refreshShop(1);
  assertTrue(result.success, 'success');
  assertTrue(result.refreshed, 'refreshed');
  assertEqual(result.npcId, 1, 'npcId');
  assertTrue(result.itemsRestocked >= 0, 'itemsRestocked');
  assertNotNull(result.lastRestocked, 'lastRestocked updated');
});

test('refreshShop skips shop not due for restock', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = refreshShop(1);
  assertTrue(result.success, 'success');
  assertFalse(result.refreshed, 'not refreshed');
  assertEqual(result.errorCode, REFRESH_RESULTS.NOT_DUE, 'errorCode');
});

test('refreshShop with force=true ignores due check', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = refreshShop(1, { force: true });
  assertTrue(result.success, 'success');
  assertTrue(result.refreshed, 'refreshed despite not due');
});

test('refreshShop fails for invalid NPC ID', () => {
  resetAll();
  const result = refreshShop(0);
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.INVALID_NPC_ID, 'errorCode');
});

test('refreshShop fails for non-existent shop', () => {
  resetAll();
  const result = refreshShop(999);
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.SHOP_NOT_FOUND, 'errorCode');
});

test('refreshShop fails when service disabled (without force)', () => {
  resetAll();
  configure({ enabled: false });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = refreshShop(1);
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.REFRESH_DISABLED, 'errorCode');
});

test('refreshShop with force=true works even when service disabled', () => {
  resetAll();
  configure({ enabled: false });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = refreshShop(1, { force: true });
  assertTrue(result.success, 'success');
  assertTrue(result.refreshed, 'refreshed');
});

test('refreshShop restocks items incrementally by default', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [
      { itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }
    ]
  });
  const result = refreshShop(1);
  assertTrue(result.success, 'success');
  // Check that stock was increased (incremental, not full)
  const itemResult = shopInventoryService.getShopItem(1, 1);
  assertEqual(itemResult.item.stock, 5, 'incremental restock to 5');
});

test('refreshShop with fullRestock=true restocks to max', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [
      { itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }
    ]
  });
  const result = refreshShop(1, { force: true, fullRestock: true });
  assertTrue(result.success, 'success');
  assertTrue(result.fullRestock, 'fullRestock flag');
  const itemResult = shopInventoryService.getShopItem(1, 1);
  assertEqual(itemResult.item.stock, 20, 'full restock to maxStock');
});

test('refreshShop refreshes currency when maxCurrency is set', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 1000,
    maxCurrency: 50000
  });
  const result = refreshShop(1);
  assertTrue(result.success, 'success');
  assertTrue(result.currencyRefreshed, 'currency refreshed');
  assertEqual(result.previousCurrency, 1000, 'previous currency');
  assertEqual(result.newCurrency, 50000, 'new currency = maxCurrency');
});

test('refreshShop respects currencyRefreshPercent', () => {
  resetAll();
  configure({ currencyRefreshPercent: 50 });
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 0,
    maxCurrency: 10000
  });
  const result = refreshShop(1);
  assertTrue(result.currencyRefreshed, 'currency refreshed');
  assertEqual(result.newCurrency, 5000, 'currency at 50% of max');
});

test('refreshShop does not reduce currency even if percent is lower', () => {
  resetAll();
  configure({ currencyRefreshPercent: 50 });
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 8000,
    maxCurrency: 10000
  });
  const result = refreshShop(1);
  assertFalse(result.currencyRefreshed, 'currency not refreshed (already above target)');
});

test('refreshShop skips currency refresh when maxCurrency is null', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 100,
    maxCurrency: null
  });
  const result = refreshShop(1);
  assertFalse(result.currencyRefreshed, 'currency not refreshed');
});

test('refreshShop skips currency refresh when restockCurrency is false', () => {
  resetAll();
  configure({ restockCurrency: false });
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 100,
    maxCurrency: 50000
  });
  const result = refreshShop(1);
  assertFalse(result.currencyRefreshed, 'currency not refreshed');
});

test('refreshShop uses schedule overrides for restock options', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [
      { itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }
    ]
  });
  setShopSchedule(1, { fullRestock: true });
  const result = refreshShop(1);
  assertTrue(result.success, 'success');
  const itemResult = shopInventoryService.getShopItem(1, 1);
  assertEqual(itemResult.item.stock, 20, 'full restock from schedule override');
});

test('refreshShop option overrides schedule overrides', () => {
  resetAll();
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [
      { itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }
    ]
  });
  setShopSchedule(1, { fullRestock: true });
  // Direct option should override schedule
  const result = refreshShop(1, { force: true, fullRestock: false });
  assertTrue(result.success, 'success');
  const itemResult = shopInventoryService.getShopItem(1, 1);
  assertEqual(itemResult.item.stock, 5, 'incremental restock from direct option override');
});

test('refreshShop emits SHOP_REFRESHED event', () => {
  resetAll();
  let eventData = null;
  on(REFRESH_EVENTS.SHOP_REFRESHED, (data) => { eventData = data; });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  refreshShop(1);
  assertNotNull(eventData, 'event emitted');
  assertEqual(eventData.npcId, 1, 'event npcId');
  assertTrue(eventData.refreshed, 'event refreshed');
});

test('refreshShop emits SHOP_SKIPPED event when not due', () => {
  resetAll();
  let eventData = null;
  on(REFRESH_EVENTS.SHOP_SKIPPED, (data) => { eventData = data; });
  createTestShop(1, { lastRestocked: Date.now(), restockInterval: RESTOCK_INTERVALS.DAILY });
  refreshShop(1);
  assertNotNull(eventData, 'skip event emitted');
  assertEqual(eventData.npcId, 1, 'event npcId');
});

// ---------------------------------------------------------------------------
// runRefreshCycle
// ---------------------------------------------------------------------------
console.log('\n--- runRefreshCycle ---');

test('runRefreshCycle restocks due shops', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = runRefreshCycle();
  assertTrue(result.success, 'success');
  assertEqual(result.shopsChecked, 2, 'shopsChecked');
  assertEqual(result.shopsRefreshed, 2, 'shopsRefreshed');
  assertEqual(result.shopsSkipped, 0, 'shopsSkipped');
});

test('runRefreshCycle skips shops not due', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = runRefreshCycle({ now });
  assertEqual(result.shopsRefreshed, 1, 'only one refreshed');
  assertEqual(result.shopsSkipped, 1, 'one skipped');
});

test('runRefreshCycle returns NO_SHOPS when no shops loaded', () => {
  resetAll();
  const result = runRefreshCycle();
  assertTrue(result.success, 'success');
  assertEqual(result.shopsChecked, 0, 'shopsChecked');
  assertEqual(result.errorCode, REFRESH_RESULTS.NO_SHOPS, 'errorCode');
});

test('runRefreshCycle with force=true restocks all shops', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = runRefreshCycle({ force: true });
  assertEqual(result.shopsRefreshed, 2, 'all refreshed');
  assertEqual(result.shopsSkipped, 0, 'none skipped');
});

test('runRefreshCycle respects maxShopsPerCycle', () => {
  resetAll();
  configure({ maxShopsPerCycle: 1 });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(3, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = runRefreshCycle();
  assertEqual(result.shopsRefreshed, 1, 'only 1 refreshed');
});

test('runRefreshCycle increments cycle count', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  runRefreshCycle();
  runRefreshCycle({ force: true });
  const stats = getStats();
  assertEqual(stats.cycleCount, 2, 'cycle count');
});

test('runRefreshCycle tracks total shops refreshed', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  runRefreshCycle();
  const stats = getStats();
  assertEqual(stats.shopsRefreshedTotal, 2, 'total');
});

test('runRefreshCycle emits cycle events', () => {
  resetAll();
  let startEvent = null;
  let completeEvent = null;
  on(REFRESH_EVENTS.CYCLE_STARTED, (data) => { startEvent = data; });
  on(REFRESH_EVENTS.CYCLE_COMPLETED, (data) => { completeEvent = data; });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  runRefreshCycle();
  assertNotNull(startEvent, 'start event emitted');
  assertEqual(startEvent.shopCount, 1, 'start shopCount');
  assertNotNull(completeEvent, 'complete event emitted');
  assertEqual(completeEvent.shopsRefreshed, 1, 'complete shopsRefreshed');
});

test('runRefreshCycle results include per-shop details', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const result = runRefreshCycle();
  assertEqual(result.results.length, 1, 'results array length');
  assertTrue(result.results[0].success, 'first result success');
  assertTrue(result.results[0].refreshed, 'first result refreshed');
});

// ---------------------------------------------------------------------------
// Scheduler
// ---------------------------------------------------------------------------
console.log('\n--- Scheduler ---');

test('startScheduler starts the scheduler', () => {
  resetAll();
  const result = startScheduler({ checkInterval: 100000 });
  assertTrue(result.success, 'success');
  assertTrue(result.running, 'running');
  assertEqual(result.checkInterval, 100000, 'checkInterval');
  assertTrue(isSchedulerRunning(), 'isSchedulerRunning');
  stopScheduler(); // cleanup
});

test('startScheduler fails when already running', () => {
  resetAll();
  startScheduler({ checkInterval: 100000 });
  const result = startScheduler();
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.ALREADY_RUNNING, 'errorCode');
  stopScheduler(); // cleanup
});

test('startScheduler fails when service disabled', () => {
  resetAll();
  configure({ enabled: false });
  const result = startScheduler();
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.REFRESH_DISABLED, 'errorCode');
});

test('stopScheduler stops the scheduler', () => {
  resetAll();
  startScheduler({ checkInterval: 100000 });
  const result = stopScheduler();
  assertTrue(result.success, 'success');
  assertFalse(result.running, 'not running');
  assertFalse(isSchedulerRunning(), 'isSchedulerRunning');
});

test('stopScheduler fails when not running', () => {
  resetAll();
  const result = stopScheduler();
  assertFalse(result.success, 'failed');
  assertEqual(result.errorCode, REFRESH_RESULTS.NOT_RUNNING, 'errorCode');
});

test('stopScheduler returns cycle stats', () => {
  resetAll();
  startScheduler({ checkInterval: 100000 });
  const result = stopScheduler();
  assertEqual(result.cycleCount, 0, 'cycleCount');
  assertEqual(result.shopsRefreshedTotal, 0, 'shopsRefreshedTotal');
});

test('startScheduler emits SCHEDULER_STARTED event', () => {
  resetAll();
  let eventData = null;
  on(REFRESH_EVENTS.SCHEDULER_STARTED, (data) => { eventData = data; });
  startScheduler({ checkInterval: 100000 });
  assertNotNull(eventData, 'event emitted');
  assertEqual(eventData.checkInterval, 100000, 'checkInterval');
  stopScheduler(); // cleanup
});

test('stopScheduler emits SCHEDULER_STOPPED event', () => {
  resetAll();
  let eventData = null;
  on(REFRESH_EVENTS.SCHEDULER_STOPPED, (data) => { eventData = data; });
  startScheduler({ checkInterval: 100000 });
  stopScheduler();
  assertNotNull(eventData, 'event emitted');
});

test('isSchedulerRunning returns false initially', () => {
  resetAll();
  assertFalse(isSchedulerRunning(), 'not running');
});

// ---------------------------------------------------------------------------
// getShopsDueForRestock
// ---------------------------------------------------------------------------
console.log('\n--- getShopsDueForRestock ---');

test('getShopsDueForRestock returns due shops', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(3, { lastRestocked: now - 2 * RESTOCK_INTERVALS.DAILY, restockInterval: RESTOCK_INTERVALS.DAILY });
  const due = getShopsDueForRestock(now);
  assertEqual(due.length, 2, 'two shops due (1 never restocked, 3 past interval)');
});

test('getShopsDueForRestock returns empty when no shops due', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: now, restockInterval: RESTOCK_INTERVALS.DAILY });
  const due = getShopsDueForRestock(now);
  assertEqual(due.length, 0, 'none due');
});

test('getShopsDueForRestock returns empty when no shops loaded', () => {
  resetAll();
  const due = getShopsDueForRestock();
  assertEqual(due.length, 0, 'empty');
});

// ---------------------------------------------------------------------------
// getNextRestockTime
// ---------------------------------------------------------------------------
console.log('\n--- getNextRestockTime ---');

test('getNextRestockTime returns earliest restock', () => {
  resetAll();
  const now = Date.now();
  createTestShop(1, { lastRestocked: now - 1 * RESTOCK_INTERVALS.HOURLY, restockInterval: RESTOCK_INTERVALS.DAILY });
  createTestShop(2, { lastRestocked: now - 6 * RESTOCK_INTERVALS.HOURLY, restockInterval: RESTOCK_INTERVALS.DAILY });
  const next = getNextRestockTime(now);
  assertNotNull(next, 'found');
  // Shop 2 was restocked longer ago, so it's closer to being due
  assertEqual(next.npcId, 2, 'shop 2 is next');
});

test('getNextRestockTime returns null when all are due', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  const next = getNextRestockTime();
  // Shop is already due, so it's filtered out (looking for upcoming, not already due)
  assertNull(next, 'null when all due');
});

test('getNextRestockTime returns null when no shops', () => {
  resetAll();
  const next = getNextRestockTime();
  assertNull(next, 'null');
});

// ---------------------------------------------------------------------------
// getStats
// ---------------------------------------------------------------------------
console.log('\n--- getStats ---');

test('getStats returns service statistics', () => {
  resetAll();
  const stats = getStats();
  assertTrue(stats.enabled, 'enabled');
  assertFalse(stats.schedulerRunning, 'not running');
  assertEqual(stats.cycleCount, 0, 'cycleCount');
  assertNull(stats.lastCycleTime, 'no last cycle');
  assertEqual(stats.shopsRefreshedTotal, 0, 'total refreshed');
  assertEqual(stats.customSchedules, 0, 'no schedules');
  assertEqual(stats.defaultRestockInterval, RESTOCK_INTERVALS.DAILY, 'default interval');
});

test('getStats reflects scheduler state after operations', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.HOURLY });
  runRefreshCycle();
  const stats = getStats();
  assertEqual(stats.cycleCount, 1, 'cycleCount');
  assertNotNull(stats.lastCycleTime, 'has last cycle time');
  assertEqual(stats.shopsRefreshedTotal, 1, 'total refreshed');
  assertEqual(stats.customSchedules, 1, 'one schedule');
});

// ---------------------------------------------------------------------------
// reset
// ---------------------------------------------------------------------------
console.log('\n--- reset ---');

test('reset clears all state', () => {
  resetAll();
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  setShopSchedule(1, { interval: RESTOCK_INTERVALS.HOURLY });
  configure({ fullRestock: true, logRefreshes: true });
  startScheduler({ checkInterval: 100000 });
  runRefreshCycle({ force: true });

  reset();

  assertFalse(isSchedulerRunning(), 'scheduler stopped');
  const stats = getStats();
  assertEqual(stats.cycleCount, 0, 'cycleCount reset');
  assertEqual(stats.shopsRefreshedTotal, 0, 'total reset');
  assertEqual(stats.customSchedules, 0, 'schedules cleared');
  const cfg = getConfig();
  assertFalse(cfg.fullRestock, 'config reset');
  assertFalse(cfg.logRefreshes, 'config reset');
});

test('reset stops running scheduler', () => {
  resetAll();
  startScheduler({ checkInterval: 100000 });
  assertTrue(isSchedulerRunning(), 'running before reset');
  reset();
  assertFalse(isSchedulerRunning(), 'stopped after reset');
});

// ---------------------------------------------------------------------------
// Event System
// ---------------------------------------------------------------------------
console.log('\n--- Event System ---');

test('on/off register and remove listeners', () => {
  resetAll();
  let count = 0;
  const listener = () => { count++; };
  on(REFRESH_EVENTS.SHOP_REFRESHED, listener);
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  refreshShop(1);
  assertEqual(count, 1, 'listener called');
  off(REFRESH_EVENTS.SHOP_REFRESHED, listener);
  refreshShop(1, { force: true });
  assertEqual(count, 1, 'listener not called after removal');
});

test('event listener errors do not break service', () => {
  resetAll();
  on(REFRESH_EVENTS.SHOP_REFRESHED, () => { throw new Error('listener error'); });
  createTestShop(1, { lastRestocked: null, restockInterval: RESTOCK_INTERVALS.DAILY });
  // Should not throw
  const result = refreshShop(1);
  assertTrue(result.success, 'success despite listener error');
});

test('CURRENCY_REFRESHED event contains expected data', () => {
  resetAll();
  let eventData = null;
  on(REFRESH_EVENTS.CURRENCY_REFRESHED, (data) => { eventData = data; });
  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 1000,
    maxCurrency: 50000
  });
  refreshShop(1);
  assertNotNull(eventData, 'event emitted');
  assertEqual(eventData.npcId, 1, 'npcId');
  assertEqual(eventData.previousCurrency, 1000, 'previousCurrency');
  assertEqual(eventData.newCurrency, 50000, 'newCurrency');
  assertEqual(eventData.maxCurrency, 50000, 'maxCurrency');
  assertEqual(eventData.refreshPercent, 100, 'refreshPercent');
});

// ---------------------------------------------------------------------------
// Integration: Multiple shops with different schedules
// ---------------------------------------------------------------------------
console.log('\n--- Integration ---');

test('different shops with different intervals restock correctly', () => {
  resetAll();
  const now = Date.now();

  // Shop 1: hourly interval, last restocked 2 hours ago -> DUE
  createTestShop(1, {
    lastRestocked: now - 2 * RESTOCK_INTERVALS.HOURLY,
    restockInterval: RESTOCK_INTERVALS.HOURLY,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 10, restockQuantity: 2 }]
  });

  // Shop 2: daily interval, last restocked 1 hour ago -> NOT DUE
  createTestShop(2, {
    lastRestocked: now - RESTOCK_INTERVALS.HOURLY,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 10, restockQuantity: 2 }]
  });

  // Shop 3: weekly interval, last restocked 8 days ago -> DUE
  createTestShop(3, {
    lastRestocked: now - 8 * RESTOCK_INTERVALS.DAILY,
    restockInterval: RESTOCK_INTERVALS.WEEKLY,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 10, restockQuantity: 2 }]
  });

  const result = runRefreshCycle({ now });
  assertEqual(result.shopsRefreshed, 2, '2 shops refreshed');
  assertEqual(result.shopsSkipped, 1, '1 shop skipped');

  // Verify stocks
  const item1 = shopInventoryService.getShopItem(1, 1);
  assertEqual(item1.item.stock, 2, 'shop 1 restocked');
  const item2 = shopInventoryService.getShopItem(2, 1);
  assertEqual(item2.item.stock, 0, 'shop 2 not restocked');
  const item3 = shopInventoryService.getShopItem(3, 1);
  assertEqual(item3.item.stock, 2, 'shop 3 restocked');
});

test('custom schedule overrides shop built-in interval', () => {
  resetAll();
  const now = Date.now();

  // Shop has daily interval but last restocked 30 minutes ago
  createTestShop(1, {
    lastRestocked: now - 30 * 60 * 1000,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 10, restockQuantity: 5 }]
  });

  // Without custom schedule: not due (30 min < 24 hours)
  const check1 = isShopDueForRestock(1, now);
  assertFalse(check1.isDue, 'not due with daily interval');

  // Set custom schedule to 15 minutes
  setShopSchedule(1, { interval: 15 * 60 * 1000 });

  // Now due (30 min > 15 min)
  const check2 = isShopDueForRestock(1, now);
  assertTrue(check2.isDue, 'due with 15min custom schedule');

  const result = refreshShop(1);
  assertTrue(result.refreshed, 'refreshed');
  const item = shopInventoryService.getShopItem(1, 1);
  assertEqual(item.item.stock, 5, 'restocked');
});

test('per-shop schedule options (fullRestock, currency) work correctly', () => {
  resetAll();

  createTestShop(1, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 0,
    maxCurrency: 10000,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }]
  });

  createTestShop(2, {
    lastRestocked: null,
    restockInterval: RESTOCK_INTERVALS.DAILY,
    currency: 0,
    maxCurrency: 10000,
    items: [{ itemId: 1, basePrice: 100, stock: 0, maxStock: 20, restockQuantity: 5 }]
  });

  // Shop 1: full restock, 50% currency
  setShopSchedule(1, { fullRestock: true, currencyRefreshPercent: 50 });

  // Shop 2: no custom schedule (uses defaults: incremental restock, 100% currency)

  runRefreshCycle();

  const item1 = shopInventoryService.getShopItem(1, 1);
  assertEqual(item1.item.stock, 20, 'shop 1 full restock');
  const currency1 = shopInventoryService.getShopCurrency(1);
  assertEqual(currency1.currency, 5000, 'shop 1 50% currency');

  const item2 = shopInventoryService.getShopItem(2, 1);
  assertEqual(item2.item.stock, 5, 'shop 2 incremental restock');
  const currency2 = shopInventoryService.getShopCurrency(2);
  assertEqual(currency2.currency, 10000, 'shop 2 100% currency');
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

// Ensure any started scheduler is stopped
if (isSchedulerRunning()) {
  stopScheduler();
}
// Final reset
resetAll();

console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests ===\n`);

if (failed > 0) {
  process.exit(1);
}
