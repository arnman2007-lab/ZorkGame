/**
 * Achievement Reward Service
 * Parses and applies achievement rewards (titles, items, currency) when an
 * achievement is unlocked. Integrates with achievementUnlockChecker events.
 *
 * rewards_json format:
 * {
 *   "titles":   ["First Blood", "Veteran"],
 *   "items":    [{ "itemId": 1, "quantity": 2 }],
 *   "currency": { "copper": 500, "silver": 0, "gold": 0 }
 * }
 */

// ============================================
// Constants
// ============================================

const REWARD_TYPES = {
  TITLE:    'title',
  ITEM:     'item',
  CURRENCY: 'currency'
};

const EVENTS = {
  REWARDS_APPLIED: 'rewards_applied'
};

const CURRENCY_TYPES = ['copper', 'silver', 'gold'];

// ============================================
// In-Memory State
// ============================================

/** characterId -> Set<string> (earned titles) */
const characterTitles = new Map();

/** characterId -> { copper, silver, gold } */
const characterCurrency = new Map();

/** characterId -> [{ itemId, quantity }] */
const characterItems = new Map();

/** Event listeners */
const eventListeners = new Map();

// ============================================
// Internal Helpers
// ============================================

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function ensureCurrency(characterId) {
  if (!characterCurrency.has(characterId)) {
    characterCurrency.set(characterId, { copper: 0, silver: 0, gold: 0 });
  }
}

// ============================================
// Reward Parsers
// ============================================

/**
 * Parse rewards_json from an achievement object
 * @param {Object} achievement
 * @returns {{ titles: string[], items: Array<{itemId,quantity}>, currency: {copper,silver,gold} }}
 */
function parseRewards(achievement) {
  const raw = achievement && achievement.rewards_json;
  if (!raw) return { titles: [], items: [], currency: { copper: 0, silver: 0, gold: 0 } };

  const rewards = typeof raw === 'string' ? JSON.parse(raw) : raw;

  const titles = Array.isArray(rewards.titles)
    ? rewards.titles.filter(t => typeof t === 'string' && t.trim().length > 0)
    : [];

  const items = Array.isArray(rewards.items)
    ? rewards.items.filter(i => i && Number.isInteger(i.itemId) && i.itemId > 0)
      .map(i => ({ itemId: i.itemId, quantity: Number.isInteger(i.quantity) && i.quantity > 0 ? i.quantity : 1 }))
    : [];

  const rawCurrency = (rewards.currency && typeof rewards.currency === 'object') ? rewards.currency : {};
  const currency = {
    copper: Number.isInteger(rawCurrency.copper) && rawCurrency.copper > 0 ? rawCurrency.copper : 0,
    silver: Number.isInteger(rawCurrency.silver) && rawCurrency.silver > 0 ? rawCurrency.silver : 0,
    gold:   Number.isInteger(rawCurrency.gold)   && rawCurrency.gold   > 0 ? rawCurrency.gold   : 0
  };

  return { titles, items, currency };
}

// ============================================
// Reward Applicators
// ============================================

/**
 * Grant a title to a character
 * @param {number} characterId
 * @param {string} title
 * @returns {{ success: boolean, title?: string, alreadyHeld?: boolean, error?: string }}
 */
function grantTitle(characterId, title) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  if (typeof title !== 'string' || !title.trim()) return { success: false, error: 'invalid_title' };

  if (!characterTitles.has(characterId)) characterTitles.set(characterId, new Set());
  const titles = characterTitles.get(characterId);

  const normalized = title.trim();
  if (titles.has(normalized)) return { success: true, title: normalized, alreadyHeld: true };

  titles.add(normalized);
  return { success: true, title: normalized, alreadyHeld: false };
}

/**
 * Grant items to a character
 * @param {number} characterId
 * @param {{ itemId: number, quantity: number }} item
 * @returns {{ success: boolean, itemId?: number, quantity?: number, error?: string }}
 */
function grantItem(characterId, item) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  if (!item || !Number.isInteger(item.itemId) || item.itemId <= 0) return { success: false, error: 'invalid_item' };

  const quantity = Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1;

  if (!characterItems.has(characterId)) characterItems.set(characterId, []);
  characterItems.get(characterId).push({ itemId: item.itemId, quantity });

  return { success: true, itemId: item.itemId, quantity };
}

/**
 * Grant currency to a character
 * @param {number} characterId
 * @param {{ copper?: number, silver?: number, gold?: number }} currency
 * @returns {{ success: boolean, granted?: Object, totalCurrency?: Object, error?: string }}
 */
function grantCurrency(characterId, currency) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  if (!currency || typeof currency !== 'object') return { success: false, error: 'invalid_currency' };

  ensureCurrency(characterId);
  const current = characterCurrency.get(characterId);
  const granted = { copper: 0, silver: 0, gold: 0 };

  for (const type of CURRENCY_TYPES) {
    const amount = currency[type];
    if (Number.isInteger(amount) && amount > 0) {
      current[type] += amount;
      granted[type] = amount;
    }
  }

  return { success: true, granted, totalCurrency: { ...current } };
}

// ============================================
// Public API
// ============================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Apply all rewards from an achievement to a character
 * @param {number} characterId
 * @param {Object} achievement - Achievement object with rewards_json
 * @returns {{ success: boolean, rewards?: Object, error?: string }}
 */
function applyRewards(characterId, achievement) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  if (!achievement) return { success: false, error: 'invalid_achievement' };

  const { titles, items, currency } = parseRewards(achievement);

  const grantedTitles   = [];
  const grantedItems    = [];
  let   grantedCurrency = null;

  for (const title of titles) {
    const r = grantTitle(characterId, title);
    if (r.success && !r.alreadyHeld) grantedTitles.push(title);
  }

  for (const item of items) {
    const r = grantItem(characterId, item);
    if (r.success) grantedItems.push({ itemId: r.itemId, quantity: r.quantity });
  }

  const hasCurrency = CURRENCY_TYPES.some(t => currency[t] > 0);
  if (hasCurrency) {
    const r = grantCurrency(characterId, currency);
    if (r.success) grantedCurrency = r.totalCurrency;
  }

  const rewards = {
    titles:   grantedTitles,
    items:    grantedItems,
    currency: grantedCurrency
  };

  emitEvent(EVENTS.REWARDS_APPLIED, { characterId, achievementId: achievement.id, rewards });

  return { success: true, rewards };
}

/**
 * Handle an achievement_unlocked event — look up achievement and apply its rewards.
 * Mirrors the pattern used by achievementPointService.handleAchievementUnlock.
 * @param {{ characterId: number, achievementId: string|number }} event
 * @param {Function} getAchievementFn - getAchievement(id) from achievementUnlockChecker
 * @returns {{ success: boolean, rewards?: Object, error?: string }}
 */
function handleAchievementUnlock(event, getAchievementFn) {
  if (!event || !validateCharacterId(event.characterId)) {
    return { success: false, error: 'invalid_event' };
  }

  const achievement = typeof getAchievementFn === 'function'
    ? getAchievementFn(event.achievementId)
    : null;

  if (!achievement) {
    return { success: true, rewards: { titles: [], items: [], currency: null } };
  }

  return applyRewards(event.characterId, achievement);
}

/**
 * Get all titles held by a character
 * @param {number} characterId
 * @returns {{ success: boolean, titles?: string[], error?: string }}
 */
function getCharacterTitles(characterId) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  const titles = characterTitles.get(characterId);
  return { success: true, titles: titles ? [...titles] : [] };
}

/**
 * Get currency totals for a character
 * @param {number} characterId
 * @returns {{ success: boolean, currency?: Object, error?: string }}
 */
function getCharacterCurrency(characterId) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  const currency = characterCurrency.get(characterId) || { copper: 0, silver: 0, gold: 0 };
  return { success: true, currency: { ...currency } };
}

/**
 * Get items granted to a character via achievements
 * @param {number} characterId
 * @returns {{ success: boolean, items?: Array, error?: string }}
 */
function getCharacterItems(characterId) {
  if (!validateCharacterId(characterId)) return { success: false, error: 'invalid_character' };
  const items = characterItems.get(characterId) || [];
  return { success: true, items: [...items] };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  characterTitles.clear();
  characterCurrency.clear();
  characterItems.clear();
  eventListeners.clear();
}

// ============================================
// Exports
// ============================================

module.exports = {
  REWARD_TYPES,
  EVENTS,
  CURRENCY_TYPES,

  // Events
  on,
  off,

  // Core
  parseRewards,
  applyRewards,
  handleAchievementUnlock,

  // Individual reward granters
  grantTitle,
  grantItem,
  grantCurrency,

  // Retrieval
  getCharacterTitles,
  getCharacterCurrency,
  getCharacterItems,

  // Testing
  reset
};
