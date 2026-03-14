/**
 * Tests for shopHoursService
 */

const assert = require('assert');
const timeSvc = require('../server/services/timeOfDayService');
const svc = require('../server/services/shopHoursService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function beforeEach() {
  timeSvc.reset();
  svc.reset();
}

// ==========================================
// SHOP_TYPES constants
// ==========================================

console.log('\nSHOP_TYPES');

test('exports SHOP_TYPES with expected keys', () => {
  beforeEach();
  const { SHOP_TYPES } = svc;
  assert.strictEqual(SHOP_TYPES.GENERAL_STORE, 'general_store');
  assert.strictEqual(SHOP_TYPES.BLACKSMITH,    'blacksmith');
  assert.strictEqual(SHOP_TYPES.ALCHEMIST,     'alchemist');
  assert.strictEqual(SHOP_TYPES.BANK,          'bank');
  assert.strictEqual(SHOP_TYPES.TAVERN,        'tavern');
  assert.strictEqual(SHOP_TYPES.MAGIC_SHOP,    'magic_shop');
  assert.strictEqual(SHOP_TYPES.FOOD_VENDOR,   'food_vendor');
  assert.strictEqual(SHOP_TYPES.HERBALIST,     'herbalist');
});

test('getAllShopTypes returns all 8 types', () => {
  beforeEach();
  const types = svc.getAllShopTypes();
  assert.strictEqual(types.length, 8);
  assert.ok(types.includes('general_store'));
  assert.ok(types.includes('tavern'));
});

// ==========================================
// SHOP_HOURS definitions
// ==========================================

console.log('\nSHOP_HOURS definitions');

test('every shop type has openPeriods, openMessage, closeMessage, closedMessage', () => {
  beforeEach();
  for (const shopType of svc.getAllShopTypes()) {
    const def = svc.SHOP_HOURS[shopType];
    assert.ok(def, `${shopType} missing from SHOP_HOURS`);
    assert.ok(Array.isArray(def.openPeriods), `${shopType} openPeriods not array`);
    assert.ok(def.openPeriods.length > 0, `${shopType} has no open periods`);
    assert.ok(typeof def.openMessage   === 'string', `${shopType} missing openMessage`);
    assert.ok(typeof def.closeMessage  === 'string', `${shopType} missing closeMessage`);
    assert.ok(typeof def.closedMessage === 'string', `${shopType} missing closedMessage`);
  }
});

test('general_store is open morning and afternoon only', () => {
  beforeEach();
  const periods = svc.getOpenPeriods('general_store');
  assert.deepStrictEqual(periods.sort(), ['afternoon', 'morning'].sort());
});

test('tavern is open afternoon, evening, night', () => {
  beforeEach();
  const periods = svc.getOpenPeriods('tavern');
  assert.deepStrictEqual(periods.sort(), ['afternoon', 'evening', 'night'].sort());
});

test('alchemist is open morning, afternoon, evening', () => {
  beforeEach();
  const periods = svc.getOpenPeriods('alchemist');
  assert.deepStrictEqual(periods.sort(), ['afternoon', 'evening', 'morning'].sort());
});

test('food_vendor is open dawn, morning, afternoon, evening', () => {
  beforeEach();
  const periods = svc.getOpenPeriods('food_vendor');
  assert.deepStrictEqual(periods.sort(), ['afternoon', 'dawn', 'evening', 'morning'].sort());
});

test('getOpenPeriods returns null for unknown shop type', () => {
  beforeEach();
  const result = svc.getOpenPeriods('nonexistent_shop');
  assert.strictEqual(result, null);
});

// ==========================================
// isShopOpen (static period check)
// ==========================================

console.log('\nisShopOpen');

test('general_store open during morning', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'morning'), true);
});

test('general_store open during afternoon', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'afternoon'), true);
});

test('general_store closed during evening', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'evening'), false);
});

test('general_store closed during night', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'night'), false);
});

test('general_store closed during midnight', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'midnight'), false);
});

test('general_store closed during dawn', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('general_store', 'dawn'), false);
});

test('tavern closed during morning', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('tavern', 'morning'), false);
});

test('tavern open during evening', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('tavern', 'evening'), true);
});

test('tavern open during night', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('tavern', 'night'), true);
});

test('bank open only morning and afternoon', () => {
  beforeEach();
  assert.strictEqual(svc.isShopOpen('bank', 'morning'),   true);
  assert.strictEqual(svc.isShopOpen('bank', 'afternoon'), true);
  assert.strictEqual(svc.isShopOpen('bank', 'evening'),   false);
  assert.strictEqual(svc.isShopOpen('bank', 'night'),     false);
  assert.strictEqual(svc.isShopOpen('bank', 'midnight'),  false);
  assert.strictEqual(svc.isShopOpen('bank', 'dawn'),      false);
});

// ==========================================
// isShopOpenNow (current time)
// ==========================================

console.log('\nisShopOpenNow');

test('general_store open when time is 9 AM (morning)', () => {
  beforeEach();
  timeSvc.setTime(9, 0);
  assert.strictEqual(svc.isShopOpenNow('general_store'), true);
});

test('general_store open when time is 14:00 (afternoon)', () => {
  beforeEach();
  timeSvc.setTime(14, 0);
  assert.strictEqual(svc.isShopOpenNow('general_store'), true);
});

test('general_store closed when time is 20:00 (evening)', () => {
  beforeEach();
  timeSvc.setTime(20, 0);
  assert.strictEqual(svc.isShopOpenNow('general_store'), false);
});

test('general_store closed when time is 2:00 (midnight)', () => {
  beforeEach();
  timeSvc.setTime(2, 0);
  assert.strictEqual(svc.isShopOpenNow('general_store'), false);
});

test('tavern open at 22:00 (night)', () => {
  beforeEach();
  timeSvc.setTime(22, 0);
  assert.strictEqual(svc.isShopOpenNow('tavern'), true);
});

test('tavern closed at 9:00 (morning)', () => {
  beforeEach();
  timeSvc.setTime(9, 0);
  assert.strictEqual(svc.isShopOpenNow('tavern'), false);
});

test('food_vendor open at dawn (4:00)', () => {
  beforeEach();
  timeSvc.setTime(4, 0);
  assert.strictEqual(svc.isShopOpenNow('food_vendor'), true);
});

test('food_vendor closed at midnight (0:00)', () => {
  beforeEach();
  timeSvc.setTime(0, 0);
  assert.strictEqual(svc.isShopOpenNow('food_vendor'), false);
});

// ==========================================
// getOpenShopsNow / getClosedShopsNow
// ==========================================

console.log('\ngetOpenShopsNow / getClosedShopsNow');

test('at 9 AM: general_store, blacksmith, alchemist, bank, magic_shop, food_vendor, herbalist open; tavern closed', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  const open = svc.getOpenShopsNow();
  const closed = svc.getClosedShopsNow();
  assert.ok(open.includes('general_store'));
  assert.ok(open.includes('blacksmith'));
  assert.ok(open.includes('bank'));
  assert.ok(open.includes('alchemist'));
  assert.ok(open.includes('magic_shop'));
  assert.ok(open.includes('food_vendor'));
  assert.ok(open.includes('herbalist'));
  assert.ok(!open.includes('tavern'));
  assert.ok(closed.includes('tavern'));
});

test('at 22:00 (night): only tavern and alchemist closed, tavern open', () => {
  beforeEach();
  timeSvc.setTime(22, 0); // night
  const open = svc.getOpenShopsNow();
  assert.ok(open.includes('tavern'));
  assert.ok(!open.includes('general_store'));
  assert.ok(!open.includes('bank'));
});

test('at 2:00 (midnight): all shops closed', () => {
  beforeEach();
  timeSvc.setTime(2, 0); // midnight
  const open = svc.getOpenShopsNow();
  assert.strictEqual(open.length, 0);
});

test('open + closed lists cover all shop types', () => {
  beforeEach();
  timeSvc.setTime(9, 0);
  const open = svc.getOpenShopsNow();
  const closed = svc.getClosedShopsNow();
  const all = svc.getAllShopTypes();
  assert.strictEqual(open.length + closed.length, all.length);
});

// ==========================================
// getHoursUntilOpen
// ==========================================

console.log('\ngetHoursUntilOpen');

test('returns 0 when shop is already open', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  assert.strictEqual(svc.getHoursUntilOpen('general_store'), 0);
});

test('general_store at 22:00: 8 hours until morning (6 AM)', () => {
  beforeEach();
  timeSvc.setTime(22, 0); // night
  const hours = svc.getHoursUntilOpen('general_store');
  assert.strictEqual(hours, 8); // 22 -> 6 AM next day = 8 hours
});

test('tavern at 9:00 AM: 3 hours until afternoon (12 PM)', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  const hours = svc.getHoursUntilOpen('tavern');
  assert.strictEqual(hours, 3); // 9 -> 12
});

test('general_store at midnight (2 AM): 4 hours until morning (6 AM)', () => {
  beforeEach();
  timeSvc.setTime(2, 0); // midnight
  const hours = svc.getHoursUntilOpen('general_store');
  assert.strictEqual(hours, 4); // 2 -> 6
});

test('returns -1 for unknown shop type', () => {
  beforeEach();
  assert.strictEqual(svc.getHoursUntilOpen('unknown_shop'), -1);
});

// ==========================================
// getHoursUntilClose
// ==========================================

console.log('\ngetHoursUntilClose');

test('returns 0 when shop is already closed', () => {
  beforeEach();
  timeSvc.setTime(22, 0); // night — general_store closed
  assert.strictEqual(svc.getHoursUntilClose('general_store'), 0);
});

test('general_store at 9 AM: closes at 18 (start of evening) = 9 hours', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  const hours = svc.getHoursUntilClose('general_store');
  assert.strictEqual(hours, 9); // 9 -> 18
});

test('general_store at 14:00: closes at 18 = 4 hours', () => {
  beforeEach();
  timeSvc.setTime(14, 0); // afternoon
  const hours = svc.getHoursUntilClose('general_store');
  assert.strictEqual(hours, 4); // 14 -> 18
});

test('returns -1 for unknown shop type', () => {
  beforeEach();
  assert.strictEqual(svc.getHoursUntilClose('unknown_shop'), -1);
});

// ==========================================
// formatShopStatus
// ==========================================

console.log('\nformatShopStatus');

test('returns open string when shop is open', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  const status = svc.formatShopStatus('general_store');
  assert.ok(typeof status === 'string');
  assert.ok(status.toLowerCase().includes('open'));
});

test('returns closed string when shop is closed', () => {
  beforeEach();
  timeSvc.setTime(22, 0); // night
  const status = svc.formatShopStatus('general_store');
  assert.ok(typeof status === 'string');
  assert.ok(status.toLowerCase().includes('closed') || status.toLowerCase().includes('morning'));
});

test('includes hours until close when open', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning
  const status = svc.formatShopStatus('general_store');
  assert.ok(status.includes('hour'));
});

test('includes hours until open when closed', () => {
  beforeEach();
  timeSvc.setTime(22, 0); // night
  const status = svc.formatShopStatus('general_store');
  assert.ok(status.includes('hour'));
});

test('returns unknown message for invalid shop type', () => {
  beforeEach();
  const status = svc.formatShopStatus('not_a_shop');
  assert.ok(status.toLowerCase().includes('unknown'));
});

// ==========================================
// getShopAnnouncement
// ==========================================

console.log('\ngetShopAnnouncement');

test('returns openMessage on open transition', () => {
  beforeEach();
  const msg = svc.getShopAnnouncement('general_store', 'open');
  assert.ok(typeof msg === 'string');
  assert.ok(msg.length > 0);
});

test('returns closeMessage on close transition', () => {
  beforeEach();
  const msg = svc.getShopAnnouncement('general_store', 'close');
  assert.ok(typeof msg === 'string');
  assert.ok(msg.length > 0);
});

test('open and close messages are different', () => {
  beforeEach();
  const openMsg  = svc.getShopAnnouncement('tavern', 'open');
  const closeMsg = svc.getShopAnnouncement('tavern', 'close');
  assert.notStrictEqual(openMsg, closeMsg);
});

test('returns null for unknown shop type', () => {
  beforeEach();
  assert.strictEqual(svc.getShopAnnouncement('unknown', 'open'), null);
});

test('returns null for unknown transition', () => {
  beforeEach();
  assert.strictEqual(svc.getShopAnnouncement('general_store', 'reopen'), null);
});

// ==========================================
// onShopHoursChange / offShopHoursChange events
// ==========================================

console.log('\nonShopHoursChange events');

test('fires shop_opened event when shop transitions to open period', () => {
  beforeEach();
  timeSvc.setTime(2, 0); // midnight — all closed
  const events = [];
  svc.onShopHoursChange(e => events.push(e));
  timeSvc.setTime(6, 0); // morning — general_store, blacksmith, etc. open
  const openEvents = events.filter(e => e.event === 'shop_opened');
  assert.ok(openEvents.length > 0, 'expected shop_opened events');
  assert.ok(openEvents.some(e => e.shopType === 'general_store'));
});

test('fires shop_closed event when shop transitions to closed period', () => {
  beforeEach();
  timeSvc.setTime(14, 0); // afternoon — general_store open
  const events = [];
  svc.onShopHoursChange(e => events.push(e));
  timeSvc.setTime(18, 0); // evening — general_store closes
  const closedEvents = events.filter(e => e.event === 'shop_closed');
  assert.ok(closedEvents.length > 0, 'expected shop_closed events');
  assert.ok(closedEvents.some(e => e.shopType === 'general_store'));
});

test('does not fire for shops that stay open across period change', () => {
  beforeEach();
  timeSvc.setTime(9, 0); // morning — alchemist open
  const events = [];
  svc.onShopHoursChange(e => events.push(e));
  timeSvc.setTime(12, 0); // afternoon — alchemist still open
  const alchemistEvents = events.filter(e => e.shopType === 'alchemist');
  assert.strictEqual(alchemistEvents.length, 0);
});

test('offShopHoursChange removes listener', () => {
  beforeEach();
  timeSvc.setTime(2, 0); // midnight
  const events = [];
  const cb = e => events.push(e);
  svc.onShopHoursChange(cb);
  svc.offShopHoursChange(cb);
  timeSvc.setTime(6, 0); // morning
  assert.strictEqual(events.length, 0);
});

test('multiple listeners can be registered', () => {
  beforeEach();
  timeSvc.setTime(2, 0); // midnight
  const a = [];
  const b = [];
  svc.onShopHoursChange(e => a.push(e));
  svc.onShopHoursChange(e => b.push(e));
  timeSvc.setTime(6, 0); // morning
  assert.ok(a.length > 0);
  assert.ok(b.length > 0);
});

// ==========================================
// reset
// ==========================================

console.log('\nreset');

test('reset clears listeners so no events fire', () => {
  beforeEach();
  timeSvc.setTime(2, 0);
  const events = [];
  svc.onShopHoursChange(e => events.push(e));
  timeSvc.reset();
  svc.reset();
  timeSvc.setTime(6, 0);
  assert.strictEqual(events.length, 0);
});

test('reset re-registers period_changed listener for future use', () => {
  beforeEach();
  timeSvc.reset();
  svc.reset();
  timeSvc.setTime(2, 0);
  const events = [];
  svc.onShopHoursChange(e => events.push(e));
  timeSvc.setTime(6, 0);
  assert.ok(events.length > 0);
});

// ==========================================
// Summary
// ==========================================

console.log(`\nshopHoursService: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
