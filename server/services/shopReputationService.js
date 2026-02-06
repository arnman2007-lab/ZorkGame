/**
 * Shop Reputation Service
 * Manages customer reputation with NPC shops for discounts and unlocking items
 * Tracks purchase history and calculates reputation tiers for discounts
 */

/**
 * Reputation result codes
 */
const REPUTATION_RESULTS = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  NPC_NOT_FOUND: 'npc_not_found',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  INVALID_NPC_ID: 'invalid_npc_id',
  INVALID_AMOUNT: 'invalid_amount',
  NO_REPUTATION: 'no_reputation',
  TIER_NOT_FOUND: 'tier_not_found',
  ALREADY_AT_MAX: 'already_at_max'
};

/**
 * Reputation events
 */
const REPUTATION_EVENTS = {
  REPUTATION_GAINED: 'reputation_gained',
  REPUTATION_LOST: 'reputation_lost',
  TIER_UP: 'reputation_tier_up',
  TIER_DOWN: 'reputation_tier_down',
  DISCOUNT_UNLOCKED: 'reputation_discount_unlocked',
  ITEM_UNLOCKED: 'reputation_item_unlocked',
  REPUTATION_RESET: 'reputation_reset'
};

/**
 * Default reputation tiers
 * Each tier has: name, minReputation, discount (percentage off buy price), sellBonus (percentage extra sell price)
 */
const DEFAULT_TIERS = [
  { name: 'stranger', minReputation: 0, discount: 0, sellBonus: 0 },
  { name: 'customer', minReputation: 100, discount: 2, sellBonus: 1 },
  { name: 'regular', minReputation: 500, discount: 5, sellBonus: 3 },
  { name: 'preferred', minReputation: 1500, discount: 10, sellBonus: 5 },
  { name: 'valued', minReputation: 5000, discount: 15, sellBonus: 8 },
  { name: 'honored', minReputation: 15000, discount: 20, sellBonus: 10 },
  { name: 'exalted', minReputation: 50000, discount: 25, sellBonus: 15 }
];

/**
 * In-memory storage for character-shop reputation
 * Map<characterId, Map<npcId, reputationData>>
 * @type {Map<number, Map<number, Object>>}
 */
const characterReputations = new Map();

/**
 * Per-shop custom tier configurations
 * Map<npcId, tiersArray>
 * @type {Map<number, Array>}
 */
const shopTierConfigs = new Map();

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  enabled: true,
  defaultTiers: DEFAULT_TIERS,
  reputationPerCopper: 0.01,        // Reputation gained per copper spent (buying)
  reputationPerCopperSold: 0.005,   // Reputation gained per copper earned (selling)
  bonusForFirstPurchase: 50,        // Bonus reputation for first purchase at a shop
  decayEnabled: false,              // Whether reputation decays over time
  decayRate: 0,                     // Reputation lost per day of inactivity
  decayGracePeriod: 30,             // Days before decay starts
  maxReputation: null,              // Max reputation cap (null = unlimited)
  minReputation: 0,                 // Min reputation floor
  trackPurchaseHistory: true,       // Track individual purchases
  maxHistoryEntries: 100            // Max history entries per character-shop pair
};

/**
 * Configure the reputation service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Emit a reputation event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[ShopReputation] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Validate character ID
 * @param {number} characterId - Character ID to validate
 * @returns {boolean} True if valid
 */
function isValidCharacterId(characterId) {
  return typeof characterId === 'number' && characterId > 0 && Number.isInteger(characterId);
}

/**
 * Validate NPC ID
 * @param {number} npcId - NPC ID to validate
 * @returns {boolean} True if valid
 */
function isValidNpcId(npcId) {
  return typeof npcId === 'number' && npcId > 0 && Number.isInteger(npcId);
}

/**
 * Create default reputation data for a character-shop pair
 * @returns {Object} Default reputation data
 */
function createDefaultReputation() {
  return {
    reputation: 0,
    totalSpent: 0,          // Total copper spent at shop
    totalEarned: 0,         // Total copper earned from selling
    purchaseCount: 0,       // Number of purchases
    saleCount: 0,           // Number of sales
    firstPurchaseAt: null,  // Timestamp of first purchase
    lastPurchaseAt: null,   // Timestamp of last purchase
    lastActivityAt: null,   // Timestamp of last activity (buy or sell)
    history: []             // Purchase/sale history
  };
}

/**
 * Get or create reputation data for a character-shop pair
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Object} Reputation data
 */
function getOrCreateReputation(characterId, npcId) {
  if (!characterReputations.has(characterId)) {
    characterReputations.set(characterId, new Map());
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops.has(npcId)) {
    characterShops.set(npcId, createDefaultReputation());
  }

  return characterShops.get(npcId);
}

/**
 * Get reputation data for a character at a shop
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Object} Result with reputation data
 */
function getReputation(characterId, npcId) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || !characterShops.has(npcId)) {
    // Return default (0 reputation) rather than error
    const defaultData = createDefaultReputation();
    const tier = getTierForReputation(npcId, defaultData.reputation);

    return {
      success: true,
      characterId,
      npcId,
      ...defaultData,
      tier: tier.name,
      discount: tier.discount,
      sellBonus: tier.sellBonus,
      nextTier: getNextTier(npcId, defaultData.reputation)
    };
  }

  const data = characterShops.get(npcId);
  const tier = getTierForReputation(npcId, data.reputation);

  return {
    success: true,
    characterId,
    npcId,
    ...data,
    tier: tier.name,
    discount: tier.discount,
    sellBonus: tier.sellBonus,
    nextTier: getNextTier(npcId, data.reputation)
  };
}

/**
 * Get the tier configuration for a shop (custom or default)
 * @param {number} npcId - NPC ID
 * @returns {Array} Tier array
 */
function getShopTiers(npcId) {
  return shopTierConfigs.get(npcId) || config.defaultTiers;
}

/**
 * Set custom tier configuration for a shop
 * @param {number} npcId - NPC ID
 * @param {Array} tiers - Custom tier array
 * @returns {Object} Result
 */
function setShopTiers(npcId, tiers) {
  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (!Array.isArray(tiers) || tiers.length === 0) {
    return {
      success: false,
      error: 'Tiers must be a non-empty array',
      errorCode: REPUTATION_RESULTS.TIER_NOT_FOUND
    };
  }

  // Validate and normalize tiers
  const normalizedTiers = tiers.map(tier => ({
    name: tier.name || 'unknown',
    minReputation: tier.minReputation || 0,
    discount: tier.discount || 0,
    sellBonus: tier.sellBonus || 0
  })).sort((a, b) => a.minReputation - b.minReputation);

  shopTierConfigs.set(npcId, normalizedTiers);

  return {
    success: true,
    npcId,
    tiers: normalizedTiers
  };
}

/**
 * Remove custom tier configuration for a shop (use default)
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if removed
 */
function clearShopTiers(npcId) {
  return shopTierConfigs.delete(npcId);
}

/**
 * Get the tier for a given reputation amount
 * @param {number} npcId - NPC ID
 * @param {number} reputation - Reputation amount
 * @returns {Object} Tier object
 */
function getTierForReputation(npcId, reputation) {
  const tiers = getShopTiers(npcId);

  // Find highest tier where minReputation <= reputation
  let currentTier = tiers[0];

  for (const tier of tiers) {
    if (reputation >= tier.minReputation) {
      currentTier = tier;
    } else {
      break;
    }
  }

  return currentTier;
}

/**
 * Get the next tier to reach
 * @param {number} npcId - NPC ID
 * @param {number} reputation - Current reputation
 * @returns {Object|null} Next tier info or null if at max
 */
function getNextTier(npcId, reputation) {
  const tiers = getShopTiers(npcId);

  for (const tier of tiers) {
    if (tier.minReputation > reputation) {
      return {
        name: tier.name,
        minReputation: tier.minReputation,
        reputationNeeded: tier.minReputation - reputation,
        discount: tier.discount,
        sellBonus: tier.sellBonus
      };
    }
  }

  return null; // Already at max tier
}

/**
 * Add reputation for a character at a shop
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} amount - Amount to add
 * @param {string} [reason] - Reason for reputation change
 * @returns {Object} Result with updated reputation
 */
function addReputation(characterId, npcId, amount, reason = null) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (typeof amount !== 'number' || isNaN(amount)) {
    return {
      success: false,
      error: 'Invalid amount',
      errorCode: REPUTATION_RESULTS.INVALID_AMOUNT
    };
  }

  const data = getOrCreateReputation(characterId, npcId);
  const previousReputation = data.reputation;
  const previousTier = getTierForReputation(npcId, previousReputation);

  // Apply amount (can be negative)
  data.reputation += amount;

  // Apply caps
  if (config.maxReputation !== null) {
    data.reputation = Math.min(data.reputation, config.maxReputation);
  }
  data.reputation = Math.max(data.reputation, config.minReputation);

  data.lastActivityAt = Date.now();

  const newTier = getTierForReputation(npcId, data.reputation);
  const tierChanged = previousTier.name !== newTier.name;

  // Emit events
  if (amount > 0) {
    emitEvent(REPUTATION_EVENTS.REPUTATION_GAINED, {
      characterId,
      npcId,
      amount,
      reason,
      previousReputation,
      newReputation: data.reputation
    });
  } else if (amount < 0) {
    emitEvent(REPUTATION_EVENTS.REPUTATION_LOST, {
      characterId,
      npcId,
      amount: Math.abs(amount),
      reason,
      previousReputation,
      newReputation: data.reputation
    });
  }

  if (tierChanged) {
    const tierUp = newTier.minReputation > previousTier.minReputation;
    emitEvent(tierUp ? REPUTATION_EVENTS.TIER_UP : REPUTATION_EVENTS.TIER_DOWN, {
      characterId,
      npcId,
      previousTier: previousTier.name,
      newTier: newTier.name,
      previousDiscount: previousTier.discount,
      newDiscount: newTier.discount
    });

    if (tierUp && newTier.discount > previousTier.discount) {
      emitEvent(REPUTATION_EVENTS.DISCOUNT_UNLOCKED, {
        characterId,
        npcId,
        tier: newTier.name,
        discount: newTier.discount
      });
    }
  }

  return {
    success: true,
    characterId,
    npcId,
    previousReputation,
    newReputation: data.reputation,
    change: data.reputation - previousReputation,
    tier: newTier.name,
    discount: newTier.discount,
    sellBonus: newTier.sellBonus,
    tierChanged,
    previousTier: tierChanged ? previousTier.name : null,
    nextTier: getNextTier(npcId, data.reputation)
  };
}

/**
 * Set reputation to a specific value
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} amount - Reputation value to set
 * @returns {Object} Result
 */
function setReputation(characterId, npcId, amount) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (typeof amount !== 'number' || isNaN(amount) || amount < 0) {
    return {
      success: false,
      error: 'Invalid amount',
      errorCode: REPUTATION_RESULTS.INVALID_AMOUNT
    };
  }

  const data = getOrCreateReputation(characterId, npcId);
  const previousReputation = data.reputation;

  // Apply caps
  let newReputation = amount;
  if (config.maxReputation !== null) {
    newReputation = Math.min(newReputation, config.maxReputation);
  }
  newReputation = Math.max(newReputation, config.minReputation);

  data.reputation = newReputation;
  data.lastActivityAt = Date.now();

  const tier = getTierForReputation(npcId, data.reputation);

  return {
    success: true,
    characterId,
    npcId,
    previousReputation,
    newReputation: data.reputation,
    tier: tier.name,
    discount: tier.discount,
    sellBonus: tier.sellBonus
  };
}

/**
 * Record a purchase for reputation tracking
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} amountSpent - Amount spent in copper
 * @param {Object} [details] - Additional purchase details
 * @returns {Object} Result with reputation change
 */
function recordPurchase(characterId, npcId, amountSpent, details = {}) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (typeof amountSpent !== 'number' || amountSpent <= 0) {
    return {
      success: false,
      error: 'Invalid amount',
      errorCode: REPUTATION_RESULTS.INVALID_AMOUNT
    };
  }

  const data = getOrCreateReputation(characterId, npcId);
  const isFirstPurchase = data.purchaseCount === 0;
  const now = Date.now();

  // Update stats
  data.totalSpent += amountSpent;
  data.purchaseCount++;
  if (!data.firstPurchaseAt) {
    data.firstPurchaseAt = now;
  }
  data.lastPurchaseAt = now;
  data.lastActivityAt = now;

  // Track history
  if (config.trackPurchaseHistory) {
    data.history.push({
      type: 'purchase',
      amount: amountSpent,
      itemId: details.itemId || null,
      itemName: details.itemName || null,
      quantity: details.quantity || 1,
      timestamp: now
    });

    // Trim history if too long
    if (data.history.length > config.maxHistoryEntries) {
      data.history = data.history.slice(-config.maxHistoryEntries);
    }
  }

  // Calculate reputation gain
  let reputationGain = Math.floor(amountSpent * config.reputationPerCopper);

  if (isFirstPurchase) {
    reputationGain += config.bonusForFirstPurchase;
  }

  // Apply reputation
  const result = addReputation(characterId, npcId, reputationGain, 'purchase');

  return {
    ...result,
    purchaseRecorded: true,
    amountSpent,
    reputationGained: reputationGain,
    isFirstPurchase,
    totalSpent: data.totalSpent,
    purchaseCount: data.purchaseCount
  };
}

/**
 * Record a sale for reputation tracking
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} amountEarned - Amount earned in copper
 * @param {Object} [details] - Additional sale details
 * @returns {Object} Result with reputation change
 */
function recordSale(characterId, npcId, amountEarned, details = {}) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (typeof amountEarned !== 'number' || amountEarned <= 0) {
    return {
      success: false,
      error: 'Invalid amount',
      errorCode: REPUTATION_RESULTS.INVALID_AMOUNT
    };
  }

  const data = getOrCreateReputation(characterId, npcId);
  const now = Date.now();

  // Update stats
  data.totalEarned += amountEarned;
  data.saleCount++;
  data.lastActivityAt = now;

  // Track history
  if (config.trackPurchaseHistory) {
    data.history.push({
      type: 'sale',
      amount: amountEarned,
      itemId: details.itemId || null,
      itemName: details.itemName || null,
      quantity: details.quantity || 1,
      timestamp: now
    });

    // Trim history
    if (data.history.length > config.maxHistoryEntries) {
      data.history = data.history.slice(-config.maxHistoryEntries);
    }
  }

  // Calculate reputation gain (less than buying)
  const reputationGain = Math.floor(amountEarned * config.reputationPerCopperSold);

  // Apply reputation
  const result = addReputation(characterId, npcId, reputationGain, 'sale');

  return {
    ...result,
    saleRecorded: true,
    amountEarned,
    reputationGained: reputationGain,
    totalEarned: data.totalEarned,
    saleCount: data.saleCount
  };
}

/**
 * Calculate discounted buy price based on reputation
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} basePrice - Original price in copper
 * @returns {Object} Result with discounted price
 */
function calculateDiscountedPrice(characterId, npcId, basePrice) {
  if (!config.enabled) {
    return {
      success: true,
      originalPrice: basePrice,
      discountedPrice: basePrice,
      discount: 0,
      discountAmount: 0,
      tier: 'disabled'
    };
  }

  const repData = getReputation(characterId, npcId);

  if (!repData.success) {
    return {
      success: true,
      originalPrice: basePrice,
      discountedPrice: basePrice,
      discount: 0,
      discountAmount: 0,
      tier: 'stranger'
    };
  }

  const discountPercent = repData.discount || 0;
  const discountAmount = Math.floor(basePrice * (discountPercent / 100));
  const discountedPrice = basePrice - discountAmount;

  return {
    success: true,
    originalPrice: basePrice,
    discountedPrice: Math.max(1, discountedPrice), // Minimum 1 copper
    discount: discountPercent,
    discountAmount,
    tier: repData.tier,
    reputation: repData.reputation
  };
}

/**
 * Calculate sell price bonus based on reputation
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} basePrice - Base sell price in copper
 * @returns {Object} Result with bonus price
 */
function calculateSellBonus(characterId, npcId, basePrice) {
  if (!config.enabled) {
    return {
      success: true,
      originalPrice: basePrice,
      bonusPrice: basePrice,
      sellBonus: 0,
      bonusAmount: 0,
      tier: 'disabled'
    };
  }

  const repData = getReputation(characterId, npcId);

  if (!repData.success) {
    return {
      success: true,
      originalPrice: basePrice,
      bonusPrice: basePrice,
      sellBonus: 0,
      bonusAmount: 0,
      tier: 'stranger'
    };
  }

  const sellBonusPercent = repData.sellBonus || 0;
  const bonusAmount = Math.floor(basePrice * (sellBonusPercent / 100));
  const bonusPrice = basePrice + bonusAmount;

  return {
    success: true,
    originalPrice: basePrice,
    bonusPrice,
    sellBonus: sellBonusPercent,
    bonusAmount,
    tier: repData.tier,
    reputation: repData.reputation
  };
}

/**
 * Check if a character meets reputation requirement for an item
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} requiredReputation - Required reputation
 * @returns {Object} Result with access info
 */
function meetsReputationRequirement(characterId, npcId, requiredReputation) {
  if (!config.enabled || requiredReputation <= 0) {
    return {
      success: true,
      meetsRequirement: true,
      currentReputation: 0,
      requiredReputation,
      shortfall: 0
    };
  }

  const repData = getReputation(characterId, npcId);
  const currentRep = repData.success ? repData.reputation : 0;
  const meetsReq = currentRep >= requiredReputation;

  return {
    success: true,
    meetsRequirement: meetsReq,
    currentReputation: currentRep,
    requiredReputation,
    shortfall: meetsReq ? 0 : requiredReputation - currentRep,
    tier: repData.success ? repData.tier : 'stranger'
  };
}

/**
 * Get all reputations for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Result with all shop reputations
 */
function getCharacterReputations(characterId) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID,
      shops: []
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || characterShops.size === 0) {
    return {
      success: true,
      characterId,
      shops: [],
      shopCount: 0
    };
  }

  const shops = [];

  for (const [npcId, data] of characterShops) {
    const tier = getTierForReputation(npcId, data.reputation);
    shops.push({
      npcId,
      reputation: data.reputation,
      tier: tier.name,
      discount: tier.discount,
      sellBonus: tier.sellBonus,
      totalSpent: data.totalSpent,
      totalEarned: data.totalEarned,
      purchaseCount: data.purchaseCount,
      saleCount: data.saleCount,
      lastActivityAt: data.lastActivityAt
    });
  }

  // Sort by reputation descending
  shops.sort((a, b) => b.reputation - a.reputation);

  return {
    success: true,
    characterId,
    shops,
    shopCount: shops.length
  };
}

/**
 * Get purchase history for a character at a shop
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {number} [limit] - Number of entries to return
 * @returns {Object} Result with history
 */
function getPurchaseHistory(characterId, npcId, limit = null) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID,
      history: []
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID,
      history: []
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || !characterShops.has(npcId)) {
    return {
      success: true,
      characterId,
      npcId,
      history: [],
      historyCount: 0
    };
  }

  const data = characterShops.get(npcId);
  let history = [...data.history];

  // Sort by timestamp descending (most recent first)
  history.sort((a, b) => b.timestamp - a.timestamp);

  // Apply limit
  if (limit && limit > 0) {
    history = history.slice(0, limit);
  }

  return {
    success: true,
    characterId,
    npcId,
    history,
    historyCount: data.history.length
  };
}

/**
 * Reset reputation for a character at a shop
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Object} Result
 */
function resetReputation(characterId, npcId) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || !characterShops.has(npcId)) {
    return {
      success: true,
      characterId,
      npcId,
      message: 'No reputation to reset'
    };
  }

  const previousData = characterShops.get(npcId);
  characterShops.delete(npcId);

  emitEvent(REPUTATION_EVENTS.REPUTATION_RESET, {
    characterId,
    npcId,
    previousReputation: previousData.reputation
  });

  return {
    success: true,
    characterId,
    npcId,
    previousReputation: previousData.reputation,
    message: 'Reputation reset'
  };
}

/**
 * Reset all reputations for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function resetAllReputations(characterId) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || characterShops.size === 0) {
    return {
      success: true,
      characterId,
      shopsReset: 0,
      message: 'No reputations to reset'
    };
  }

  const shopsReset = characterShops.size;
  characterReputations.delete(characterId);

  return {
    success: true,
    characterId,
    shopsReset,
    message: `Reset reputation at ${shopsReset} shops`
  };
}

/**
 * Load reputation data (from database)
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {Object} data - Reputation data to load
 * @returns {Object} Result
 */
function loadReputation(characterId, npcId, data) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: REPUTATION_RESULTS.INVALID_NPC_ID
    };
  }

  if (!characterReputations.has(characterId)) {
    characterReputations.set(characterId, new Map());
  }

  const normalizedData = {
    ...createDefaultReputation(),
    ...data
  };

  characterReputations.get(characterId).set(npcId, normalizedData);

  const tier = getTierForReputation(npcId, normalizedData.reputation);

  return {
    success: true,
    characterId,
    npcId,
    reputation: normalizedData.reputation,
    tier: tier.name
  };
}

/**
 * Export reputation data for a character (for database storage)
 * @param {number} characterId - Character ID
 * @returns {Object} Result with export data
 */
function exportCharacterReputations(characterId) {
  if (!isValidCharacterId(characterId)) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: REPUTATION_RESULTS.INVALID_CHARACTER_ID
    };
  }

  const characterShops = characterReputations.get(characterId);

  if (!characterShops || characterShops.size === 0) {
    return {
      success: true,
      characterId,
      data: {},
      shopCount: 0
    };
  }

  const data = {};

  for (const [npcId, repData] of characterShops) {
    data[npcId] = { ...repData };
  }

  return {
    success: true,
    characterId,
    data,
    shopCount: characterShops.size,
    json: JSON.stringify(data)
  };
}

/**
 * Get stats about the reputation system
 * @returns {Object} Stats
 */
function getStats() {
  let totalCharacters = 0;
  let totalReputationEntries = 0;
  let totalReputation = 0;
  let customTierShops = shopTierConfigs.size;

  for (const [, characterShops] of characterReputations) {
    totalCharacters++;
    totalReputationEntries += characterShops.size;

    for (const [, data] of characterShops) {
      totalReputation += data.reputation;
    }
  }

  return {
    enabled: config.enabled,
    totalCharacters,
    totalReputationEntries,
    totalReputation,
    averageReputation: totalReputationEntries > 0 ? Math.floor(totalReputation / totalReputationEntries) : 0,
    customTierShops,
    tierCount: config.defaultTiers.length
  };
}

/**
 * Format reputation for display
 * @param {number} reputation - Reputation amount
 * @returns {string} Formatted reputation
 */
function formatReputation(reputation) {
  if (reputation >= 1000000) {
    return `${(reputation / 1000000).toFixed(1)}M`;
  }
  if (reputation >= 1000) {
    return `${(reputation / 1000).toFixed(1)}K`;
  }
  return reputation.toString();
}

/**
 * Format tier info for display
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Object} Formatted tier info
 */
function formatTierInfo(characterId, npcId) {
  const repData = getReputation(characterId, npcId);

  if (!repData.success) {
    return {
      text: 'Stranger (0 rep)',
      tier: 'stranger',
      discount: '0%',
      sellBonus: '0%'
    };
  }

  const nextTierText = repData.nextTier
    ? ` (${formatReputation(repData.nextTier.reputationNeeded)} to ${repData.nextTier.name})`
    : ' (Max tier)';

  return {
    text: `${repData.tier} (${formatReputation(repData.reputation)} rep)${nextTierText}`,
    tier: repData.tier,
    discount: `${repData.discount}%`,
    sellBonus: `${repData.sellBonus}%`,
    reputation: repData.reputation,
    nextTier: repData.nextTier
  };
}

/**
 * Reset the reputation service (for testing)
 */
function reset() {
  characterReputations.clear();
  shopTierConfigs.clear();
  eventListeners.clear();

  config = {
    enabled: true,
    defaultTiers: DEFAULT_TIERS,
    reputationPerCopper: 0.01,
    reputationPerCopperSold: 0.005,
    bonusForFirstPurchase: 50,
    decayEnabled: false,
    decayRate: 0,
    decayGracePeriod: 30,
    maxReputation: null,
    minReputation: 0,
    trackPurchaseHistory: true,
    maxHistoryEntries: 100
  };
}

module.exports = {
  // Constants
  REPUTATION_RESULTS,
  REPUTATION_EVENTS,
  DEFAULT_TIERS,

  // Configuration
  configure,
  getConfig,

  // Reputation management
  getReputation,
  addReputation,
  setReputation,
  resetReputation,
  resetAllReputations,

  // Tier management
  getShopTiers,
  setShopTiers,
  clearShopTiers,
  getTierForReputation,
  getNextTier,

  // Transaction recording
  recordPurchase,
  recordSale,

  // Price calculations
  calculateDiscountedPrice,
  calculateSellBonus,
  meetsReputationRequirement,

  // Character data
  getCharacterReputations,
  getPurchaseHistory,
  loadReputation,
  exportCharacterReputations,

  // Events
  on,
  off,

  // Formatting
  formatReputation,
  formatTierInfo,

  // Utility
  getStats,
  reset
};
