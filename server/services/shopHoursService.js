/**
 * Shop Hours Service
 * Manages time-based shop hours for different shop types.
 * Each shop type has defined open periods; the service integrates with
 * timeOfDayService to provide real-time open/closed status and events.
 */

const timeSvc = require('./timeOfDayService');

// Time periods (mirrors timeOfDayService TIME_PERIODS)
const TIME_PERIODS = {
  MIDNIGHT:  'midnight',
  DAWN:      'dawn',
  MORNING:   'morning',
  AFTERNOON: 'afternoon',
  EVENING:   'evening',
  NIGHT:     'night'
};

// Shop type identifiers
const SHOP_TYPES = {
  GENERAL_STORE: 'general_store',
  BLACKSMITH:    'blacksmith',
  ALCHEMIST:     'alchemist',
  BANK:          'bank',
  TAVERN:        'tavern',
  MAGIC_SHOP:    'magic_shop',
  FOOD_VENDOR:   'food_vendor',
  HERBALIST:     'herbalist'
};

// Shop hours events
const SHOP_EVENTS = {
  SHOP_OPENED: 'shop_opened',
  SHOP_CLOSED: 'shop_closed'
};

/**
 * Shop hours definition per shop type.
 * openPeriods: array of TIME_PERIODS during which the shop is open.
 * openMessage: displayed when the shop opens.
 * closeMessage: displayed when the shop closes.
 * closedMessage: displayed when player tries to enter a closed shop.
 */
const SHOP_HOURS = {
  [SHOP_TYPES.GENERAL_STORE]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON],
    openMessage:    'The general store opens its doors for the day.',
    closeMessage:   'The general store closes up for the evening.',
    closedMessage:  'The general store is closed. It opens in the morning.'
  },
  [SHOP_TYPES.BLACKSMITH]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON],
    openMessage:    'The blacksmith lights the forge and opens for business.',
    closeMessage:   'The blacksmith banks the forge and closes for the night.',
    closedMessage:  'The forge is cold. The blacksmith opens in the morning.'
  },
  [SHOP_TYPES.ALCHEMIST]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON, TIME_PERIODS.EVENING],
    openMessage:    'The alchemist unlocks the shop and hangs out the open sign.',
    closeMessage:   'The alchemist closes the shop and returns to experiments.',
    closedMessage:  'The alchemist shop is closed. It opens in the morning.'
  },
  [SHOP_TYPES.BANK]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON],
    openMessage:    'The bank opens its vault for the day.',
    closeMessage:   'The bank closes and seals the vault for the night.',
    closedMessage:  'The bank is closed. Banking hours are morning through afternoon.'
  },
  [SHOP_TYPES.TAVERN]: {
    openPeriods: [TIME_PERIODS.AFTERNOON, TIME_PERIODS.EVENING, TIME_PERIODS.NIGHT],
    openMessage:    'The tavern opens its doors as the afternoon crowd arrives.',
    closeMessage:   'The tavern calls last orders and closes for the night.',
    closedMessage:  'The tavern is not yet open. It opens in the afternoon.'
  },
  [SHOP_TYPES.MAGIC_SHOP]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON],
    openMessage:    'Arcane runes on the magic shop door glow green — it is open.',
    closeMessage:   'The magic shop runes dim to red. It is closed.',
    closedMessage:  'The magic shop is closed. Arcane hours are morning through afternoon.'
  },
  [SHOP_TYPES.FOOD_VENDOR]: {
    openPeriods: [TIME_PERIODS.DAWN, TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON, TIME_PERIODS.EVENING],
    openMessage:    'The food vendor sets up their stall as dawn breaks.',
    closeMessage:   'The food vendor packs up the stall for the night.',
    closedMessage:  'The food vendor\'s stall is empty. They open at dawn.'
  },
  [SHOP_TYPES.HERBALIST]: {
    openPeriods: [TIME_PERIODS.MORNING, TIME_PERIODS.AFTERNOON],
    openMessage:    'The herbalist arranges fresh herbs and opens the shop.',
    closeMessage:   'The herbalist closes and tends to the herb garden.',
    closedMessage:  'The herbalist is closed. They open in the morning.'
  }
};

// Period open order for computing "hours until open"
const PERIOD_ORDER = [
  TIME_PERIODS.MIDNIGHT,
  TIME_PERIODS.DAWN,
  TIME_PERIODS.MORNING,
  TIME_PERIODS.AFTERNOON,
  TIME_PERIODS.EVENING,
  TIME_PERIODS.NIGHT
];

// First hour of each period
const PERIOD_START_HOURS = {
  [TIME_PERIODS.MIDNIGHT]:  0,
  [TIME_PERIODS.DAWN]:      4,
  [TIME_PERIODS.MORNING]:   6,
  [TIME_PERIODS.AFTERNOON]: 12,
  [TIME_PERIODS.EVENING]:   18,
  [TIME_PERIODS.NIGHT]:     22
};

// Shop hours change listeners: [{cb, shopTypes}]
let shopHoursListeners = [];

// ==========================================
// Internal helpers
// ==========================================

function _getOpenPeriods(shopType) {
  const def = SHOP_HOURS[shopType];
  return def ? def.openPeriods : [];
}

function _wasOpenInPeriod(shopType, period) {
  return _getOpenPeriods(shopType).includes(period);
}

function _fireEvent(event, shopType) {
  shopHoursListeners.forEach(({ cb }) => {
    try { cb({ event, shopType }); } catch (_) { /* ignore */ }
  });
}

// ==========================================
// Event integration with timeOfDayService
// ==========================================

function _handlePeriodChanged({ oldPeriod, newPeriod }) {
  if (!oldPeriod || !newPeriod) return;
  for (const shopType of Object.values(SHOP_TYPES)) {
    const wasOpen = _wasOpenInPeriod(shopType, oldPeriod);
    const isNowOpen = _wasOpenInPeriod(shopType, newPeriod);
    if (!wasOpen && isNowOpen) {
      _fireEvent(SHOP_EVENTS.SHOP_OPENED, shopType);
    } else if (wasOpen && !isNowOpen) {
      _fireEvent(SHOP_EVENTS.SHOP_CLOSED, shopType);
    }
  }
}

timeSvc.on('period_changed', _handlePeriodChanged);

// ==========================================
// Public API — status checks
// ==========================================

/**
 * Check if a shop type is open during a given period.
 * @param {string} shopType
 * @param {string} period - TIME_PERIODS constant
 * @returns {boolean}
 */
function isShopOpen(shopType, period) {
  return _wasOpenInPeriod(shopType, period);
}

/**
 * Check if a shop type is open right now (uses current game time).
 * @param {string} shopType
 * @returns {boolean}
 */
function isShopOpenNow(shopType) {
  return isShopOpen(shopType, timeSvc.getCurrentPeriod());
}

/**
 * Get all shop types that are currently open.
 * @returns {string[]}
 */
function getOpenShopsNow() {
  const period = timeSvc.getCurrentPeriod();
  return Object.values(SHOP_TYPES).filter(t => isShopOpen(t, period));
}

/**
 * Get all shop types that are currently closed.
 * @returns {string[]}
 */
function getClosedShopsNow() {
  const period = timeSvc.getCurrentPeriod();
  return Object.values(SHOP_TYPES).filter(t => !isShopOpen(t, period));
}

// ==========================================
// Public API — timing helpers
// ==========================================

/**
 * Get the in-game hours until a shop next opens (0 if already open).
 * @param {string} shopType
 * @returns {number} hours, or -1 if shop type unknown
 */
function getHoursUntilOpen(shopType) {
  const def = SHOP_HOURS[shopType];
  if (!def) return -1;

  const currentPeriod = timeSvc.getCurrentPeriod();
  if (def.openPeriods.includes(currentPeriod)) return 0;

  const currentHour = timeSvc.getCurrentTime().hour;

  // Find the next open period's start hour, wrapping around midnight
  let minHoursAway = Infinity;
  for (const openPeriod of def.openPeriods) {
    const startHour = PERIOD_START_HOURS[openPeriod];
    let hoursAway = startHour - currentHour;
    if (hoursAway <= 0) hoursAway += 24;
    if (hoursAway < minHoursAway) minHoursAway = hoursAway;
  }

  return minHoursAway === Infinity ? -1 : minHoursAway;
}

/**
 * Get the in-game hours until a shop closes (0 if already closed, -1 if unknown).
 * @param {string} shopType
 * @returns {number}
 */
function getHoursUntilClose(shopType) {
  const def = SHOP_HOURS[shopType];
  if (!def) return -1;

  const currentPeriod = timeSvc.getCurrentPeriod();
  if (!def.openPeriods.includes(currentPeriod)) return 0;

  const currentHour = timeSvc.getCurrentTime().hour;

  // Find the end of the last consecutive open period from now
  // Walk through PERIOD_ORDER starting at current period, find where it stops
  const currentIdx = PERIOD_ORDER.indexOf(currentPeriod);
  let lastOpenIdx = currentIdx;
  let checked = 0;
  while (checked < PERIOD_ORDER.length) {
    const nextIdx = (lastOpenIdx + 1) % PERIOD_ORDER.length;
    if (def.openPeriods.includes(PERIOD_ORDER[nextIdx])) {
      lastOpenIdx = nextIdx;
    } else {
      break;
    }
    checked++;
  }

  // Close hour = start of the period AFTER the last open period
  const closeIdx = (lastOpenIdx + 1) % PERIOD_ORDER.length;
  const closeHour = PERIOD_START_HOURS[PERIOD_ORDER[closeIdx]];
  let hoursAway = closeHour - currentHour;
  if (hoursAway <= 0) hoursAway += 24;
  return hoursAway;
}

/**
 * Get the open periods for a shop type.
 * @param {string} shopType
 * @returns {string[]|null}
 */
function getOpenPeriods(shopType) {
  const def = SHOP_HOURS[shopType];
  return def ? [...def.openPeriods] : null;
}

/**
 * Get all registered shop types.
 * @returns {string[]}
 */
function getAllShopTypes() {
  return Object.values(SHOP_TYPES);
}

// ==========================================
// Public API — formatting
// ==========================================

/**
 * Format a player-facing status string for a shop.
 * @param {string} shopType
 * @returns {string}
 */
function formatShopStatus(shopType) {
  const def = SHOP_HOURS[shopType];
  if (!def) return 'Unknown shop type.';

  const open = isShopOpenNow(shopType);
  if (open) {
    const hoursLeft = getHoursUntilClose(shopType);
    if (hoursLeft > 0) {
      return `The ${shopType.replace(/_/g, ' ')} is open. Closes in ${hoursLeft} hour${hoursLeft !== 1 ? 's' : ''}.`;
    }
    return `The ${shopType.replace(/_/g, ' ')} is open.`;
  }

  const hoursLeft = getHoursUntilOpen(shopType);
  if (hoursLeft > 0) {
    return `${def.closedMessage} Opens in ${hoursLeft} hour${hoursLeft !== 1 ? 's' : ''}.`;
  }
  return def.closedMessage;
}

/**
 * Get the open/close announcement message for a shop (e.g. to broadcast to players).
 * @param {string} shopType
 * @param {'open'|'close'} transition
 * @returns {string|null}
 */
function getShopAnnouncement(shopType, transition) {
  const def = SHOP_HOURS[shopType];
  if (!def) return null;
  if (transition === 'open') return def.openMessage;
  if (transition === 'close') return def.closeMessage;
  return null;
}

// ==========================================
// Public API — events
// ==========================================

/**
 * Subscribe to shop open/close events.
 * Callback receives { event: 'shop_opened'|'shop_closed', shopType }.
 * @param {Function} cb
 */
function onShopHoursChange(cb) {
  if (typeof cb === 'function') shopHoursListeners.push({ cb });
}

/**
 * Remove a shop hours change listener.
 * @param {Function} cb
 */
function offShopHoursChange(cb) {
  shopHoursListeners = shopHoursListeners.filter(l => l.cb !== cb);
}

// ==========================================
// Reset (for testing)
// ==========================================

/**
 * Reset all state. Call timeSvc.reset() BEFORE this.
 */
function reset() {
  shopHoursListeners = [];
  timeSvc.off('period_changed', _handlePeriodChanged);
  timeSvc.on('period_changed', _handlePeriodChanged);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  SHOP_TYPES,
  SHOP_HOURS,
  SHOP_EVENTS,
  TIME_PERIODS,
  PERIOD_START_HOURS,
  // Status checks
  isShopOpen,
  isShopOpenNow,
  getOpenShopsNow,
  getClosedShopsNow,
  // Timing helpers
  getHoursUntilOpen,
  getHoursUntilClose,
  getOpenPeriods,
  getAllShopTypes,
  // Formatting
  formatShopStatus,
  getShopAnnouncement,
  // Events
  onShopHoursChange,
  offShopHoursChange,
  // Testing
  reset
};
