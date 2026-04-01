/**
 * Shop Inventory Service
 * Manages NPC shop inventories including stock levels, pricing, and availability
 * Handles the shop_inventory_json field from the npcs table
 */

/**
 * Shop inventory result codes
 */
const SHOP_RESULTS = {
  SUCCESS: 'success',
  NPC_NOT_FOUND: 'npc_not_found',
  NOT_A_SHOP: 'not_a_shop',
  ITEM_NOT_FOUND: 'item_not_found',
  ITEM_NOT_IN_SHOP: 'item_not_in_shop',
  OUT_OF_STOCK: 'out_of_stock',
  INVALID_QUANTITY: 'invalid_quantity',
  INVALID_NPC_ID: 'invalid_npc_id',
  INVALID_ITEM_ID: 'invalid_item_id',
  INVALID_PRICE: 'invalid_price',
  SHOP_CLOSED: 'shop_closed'
};

/**
 * Shop inventory events
 */
const SHOP_EVENTS = {
  ITEM_ADDED: 'shop_item_added',
  ITEM_REMOVED: 'shop_item_removed',
  STOCK_UPDATED: 'shop_stock_updated',
  PRICE_UPDATED: 'shop_price_updated',
  SHOP_RESTOCKED: 'shop_restocked',
  ITEM_PURCHASED: 'shop_item_purchased',
  ITEM_SOLD_TO_SHOP: 'shop_item_sold_to_shop'
};

/**
 * In-memory storage for shop inventories
 * Map<npcId, shopInventory>
 * In production, this syncs with database shop_inventory_json
 * @type {Map<number, Object>}
 */
const shopInventories = new Map();

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Configuration
 */
let config = {
  defaultBuyMultiplier: 1.0,      // Price multiplier for buying from shop
  defaultSellMultiplier: 0.5,    // Price multiplier for selling to shop (50% of base value)
  maxStockPerItem: 999,          // Maximum stock per item
  enableStockLimits: true,       // Whether to track stock quantities
  unlimitedStockDefault: false,  // Default stock behavior for new items
  restockAmount: 10,             // Default restock quantity
  enableReputation: false        // Enable reputation-based discounts (future)
};

/**
 * Configure the shop inventory service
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
 * Emit a shop event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[ShopInventory] Event listener error:`, error);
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
 * Create a default shop inventory structure
 * @returns {Object} Default shop inventory
 */
function createDefaultShopInventory() {
  return {
    isShop: true,
    shopName: null,
    shopType: 'general',       // general, weapons, armor, magic, etc.
    isOpen: true,
    buyMultiplier: config.defaultBuyMultiplier,
    sellMultiplier: config.defaultSellMultiplier,
    items: [],                  // Array of shop items
    currency: 0,                // Shop's available currency for buying from players
    maxCurrency: null,          // Max currency shop can hold (null = unlimited)
    lastRestocked: null,
    restockInterval: null       // Milliseconds between restocks (null = manual only)
  };
}

/**
 * Create a shop item entry
 * @param {number} itemId - Item ID
 * @param {Object} options - Item options
 * @returns {Object} Shop item entry
 */
function createShopItem(itemId, options = {}) {
  return {
    itemId,
    basePrice: options.basePrice || 0,      // Base price in copper
    buyPrice: options.buyPrice || null,     // Override buy price (null = use basePrice * multiplier)
    sellPrice: options.sellPrice || null,   // Override sell price (null = use basePrice * sell multiplier)
    stock: options.stock !== undefined ? options.stock : (config.unlimitedStockDefault ? -1 : 10),
    maxStock: options.maxStock || config.maxStockPerItem,
    unlimitedStock: options.unlimitedStock || false,
    restockQuantity: options.restockQuantity || config.restockAmount,
    restockThreshold: options.restockThreshold !== undefined ? options.restockThreshold : 3,
    pendingRestock: false,
    category: options.category || null,
    requiresLevel: options.requiresLevel || 0,
    requiresReputation: options.requiresReputation || 0,
    hidden: options.hidden || false,        // Hidden items not shown in list but can be bought
    disabled: options.disabled || false     // Disabled items cannot be bought
  };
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
 * Validate item ID
 * @param {number} itemId - Item ID to validate
 * @returns {boolean} True if valid
 */
function isValidItemId(itemId) {
  return typeof itemId === 'number' && itemId > 0 && Number.isInteger(itemId);
}

/**
 * Load shop inventory from NPC data (from database JSON)
 * @param {number} npcId - NPC ID
 * @param {Object|string} shopData - Shop inventory JSON data
 * @returns {Object} Result with shop inventory
 */
function loadShopInventory(npcId, shopData) {
  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: SHOP_RESULTS.INVALID_NPC_ID
    };
  }

  let inventory;

  // Parse JSON if string
  if (typeof shopData === 'string') {
    try {
      inventory = JSON.parse(shopData);
    } catch (e) {
      // Invalid JSON, treat as no shop
      return {
        success: false,
        error: 'Invalid shop inventory JSON',
        errorCode: SHOP_RESULTS.NOT_A_SHOP
      };
    }
  } else if (shopData && typeof shopData === 'object') {
    inventory = shopData;
  } else {
    // No shop data - not a shop NPC
    return {
      success: false,
      error: 'NPC is not a shop',
      errorCode: SHOP_RESULTS.NOT_A_SHOP
    };
  }

  // Ensure inventory has required structure
  const normalizedInventory = {
    ...createDefaultShopInventory(),
    ...inventory,
    items: (inventory.items || []).map(item => ({
      ...createShopItem(item.itemId),
      ...item
    }))
  };

  shopInventories.set(npcId, normalizedInventory);

  return {
    success: true,
    npcId,
    inventory: normalizedInventory,
    itemCount: normalizedInventory.items.length
  };
}

/**
 * Get shop inventory for an NPC
 * @param {number} npcId - NPC ID
 * @returns {Object|null} Shop inventory or null if not loaded/not a shop
 */
function getShopInventory(npcId) {
  return shopInventories.get(npcId) || null;
}

/**
 * Check if an NPC has a shop
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if NPC has a loaded shop
 */
function hasShop(npcId) {
  const inventory = shopInventories.get(npcId);
  return inventory !== null && inventory !== undefined && inventory.isShop === true;
}

/**
 * Check if shop is open
 * @param {number} npcId - NPC ID
 * @returns {Object} { isOpen, reason }
 */
function isShopOpen(npcId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return { isOpen: false, reason: 'Shop not found' };
  }

  if (!inventory.isShop) {
    return { isOpen: false, reason: 'NPC is not a shop' };
  }

  if (!inventory.isOpen) {
    return { isOpen: false, reason: 'Shop is currently closed' };
  }

  return { isOpen: true, reason: null };
}

/**
 * Set shop open/closed status
 * @param {number} npcId - NPC ID
 * @param {boolean} isOpen - Open status
 * @returns {Object} Result
 */
function setShopOpen(npcId, isOpen) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  inventory.isOpen = Boolean(isOpen);

  return {
    success: true,
    npcId,
    isOpen: inventory.isOpen
  };
}

/**
 * Get all items in a shop
 * @param {number} npcId - NPC ID
 * @param {Object} options - Filter options
 * @param {boolean} [options.includeHidden] - Include hidden items
 * @param {boolean} [options.includeDisabled] - Include disabled items
 * @param {boolean} [options.includeOutOfStock] - Include out-of-stock items
 * @param {string} [options.category] - Filter by category
 * @returns {Object} Result with items list
 */
function getShopItems(npcId, options = {}) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND,
      items: []
    };
  }

  if (!inventory.isShop) {
    return {
      success: false,
      error: 'NPC is not a shop',
      errorCode: SHOP_RESULTS.NOT_A_SHOP,
      items: []
    };
  }

  let items = [...inventory.items];

  // Apply filters
  if (!options.includeHidden) {
    items = items.filter(item => !item.hidden);
  }

  if (!options.includeDisabled) {
    items = items.filter(item => !item.disabled);
  }

  if (!options.includeOutOfStock) {
    items = items.filter(item => item.unlimitedStock || item.stock > 0);
  }

  if (options.category) {
    items = items.filter(item => item.category === options.category);
  }

  // Calculate effective prices
  items = items.map(item => ({
    ...item,
    effectiveBuyPrice: calculateBuyPrice(inventory, item),
    effectiveSellPrice: calculateSellPrice(inventory, item),
    inStock: item.unlimitedStock || item.stock > 0
  }));

  return {
    success: true,
    npcId,
    shopName: inventory.shopName,
    shopType: inventory.shopType,
    isOpen: inventory.isOpen,
    items,
    itemCount: items.length,
    totalItems: inventory.items.length
  };
}

/**
 * Get a specific item from shop inventory
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @returns {Object} Result with item data
 */
function getShopItem(npcId, itemId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  if (!inventory.isShop) {
    return {
      success: false,
      error: 'NPC is not a shop',
      errorCode: SHOP_RESULTS.NOT_A_SHOP
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  return {
    success: true,
    npcId,
    item: {
      ...item,
      effectiveBuyPrice: calculateBuyPrice(inventory, item),
      effectiveSellPrice: calculateSellPrice(inventory, item),
      inStock: item.unlimitedStock || item.stock > 0
    }
  };
}

/**
 * Calculate buy price for an item (price player pays)
 * @param {Object} inventory - Shop inventory
 * @param {Object} item - Shop item
 * @param {Object} [options] - Options (reputation, etc.)
 * @returns {number} Buy price in copper
 */
function calculateBuyPrice(inventory, item, options = {}) {
  // Use override price if set
  if (item.buyPrice !== null && item.buyPrice !== undefined) {
    return Math.floor(item.buyPrice);
  }

  // Calculate from base price and multiplier
  const multiplier = inventory.buyMultiplier || config.defaultBuyMultiplier;
  return Math.floor(item.basePrice * multiplier);
}

/**
 * Calculate sell price for an item (price shop pays player)
 * @param {Object} inventory - Shop inventory
 * @param {Object} item - Shop item
 * @param {Object} [options] - Options (reputation, etc.)
 * @returns {number} Sell price in copper
 */
function calculateSellPrice(inventory, item, options = {}) {
  // Use override price if set
  if (item.sellPrice !== null && item.sellPrice !== undefined) {
    return Math.floor(item.sellPrice);
  }

  // Calculate from base price and multiplier
  const multiplier = inventory.sellMultiplier || config.defaultSellMultiplier;
  return Math.floor(item.basePrice * multiplier);
}

/**
 * Calculate sell price for an arbitrary item (not in shop's inventory)
 * Used when player wants to sell an item the shop doesn't stock
 * @param {number} npcId - NPC ID
 * @param {number} baseValueCopper - Item's base value in copper
 * @returns {Object} Result with sell price
 */
function calculateSellPriceForItem(npcId, baseValueCopper) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const multiplier = inventory.sellMultiplier || config.defaultSellMultiplier;
  const sellPrice = Math.floor(baseValueCopper * multiplier);

  return {
    success: true,
    npcId,
    baseValue: baseValueCopper,
    sellPrice,
    multiplier
  };
}

/**
 * Add an item to shop inventory
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {Object} options - Item options (basePrice, stock, etc.)
 * @returns {Object} Result
 */
function addItemToShop(npcId, itemId, options = {}) {
  if (!isValidNpcId(npcId)) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: SHOP_RESULTS.INVALID_NPC_ID
    };
  }

  if (!isValidItemId(itemId)) {
    return {
      success: false,
      error: 'Invalid item ID',
      errorCode: SHOP_RESULTS.INVALID_ITEM_ID
    };
  }

  let inventory = shopInventories.get(npcId);

  // Create new shop if doesn't exist
  if (!inventory) {
    inventory = createDefaultShopInventory();
    shopInventories.set(npcId, inventory);
  }

  // Check if item already exists
  const existingIndex = inventory.items.findIndex(i => i.itemId === itemId);

  if (existingIndex !== -1) {
    // Update existing item
    inventory.items[existingIndex] = {
      ...inventory.items[existingIndex],
      ...options,
      itemId
    };

    return {
      success: true,
      npcId,
      itemId,
      action: 'updated',
      item: inventory.items[existingIndex]
    };
  }

  // Add new item
  const shopItem = createShopItem(itemId, options);
  inventory.items.push(shopItem);

  emitEvent(SHOP_EVENTS.ITEM_ADDED, {
    npcId,
    itemId,
    item: shopItem
  });

  return {
    success: true,
    npcId,
    itemId,
    action: 'added',
    item: shopItem
  };
}

/**
 * Remove an item from shop inventory
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @returns {Object} Result
 */
function removeItemFromShop(npcId, itemId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const index = inventory.items.findIndex(i => i.itemId === itemId);

  if (index === -1) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  const removedItem = inventory.items.splice(index, 1)[0];

  emitEvent(SHOP_EVENTS.ITEM_REMOVED, {
    npcId,
    itemId,
    item: removedItem
  });

  return {
    success: true,
    npcId,
    itemId,
    removedItem
  };
}

/**
 * Update stock for an item
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} quantity - Quantity to add (negative to reduce)
 * @returns {Object} Result
 */
function updateStock(npcId, itemId, quantity) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  if (item.unlimitedStock) {
    return {
      success: true,
      npcId,
      itemId,
      previousStock: -1,
      newStock: -1,
      unlimited: true,
      message: 'Item has unlimited stock'
    };
  }

  const previousStock = item.stock;
  item.stock = Math.max(0, Math.min(item.maxStock, item.stock + quantity));

  emitEvent(SHOP_EVENTS.STOCK_UPDATED, {
    npcId,
    itemId,
    previousStock,
    newStock: item.stock,
    change: quantity
  });

  return {
    success: true,
    npcId,
    itemId,
    previousStock,
    newStock: item.stock,
    change: item.stock - previousStock
  };
}

/**
 * Set stock for an item (absolute value)
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} stock - New stock value
 * @returns {Object} Result
 */
function setStock(npcId, itemId, stock) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  if (item.unlimitedStock) {
    return {
      success: true,
      npcId,
      itemId,
      stock: -1,
      unlimited: true,
      message: 'Item has unlimited stock'
    };
  }

  const previousStock = item.stock;
  item.stock = Math.max(0, Math.min(item.maxStock, stock));

  return {
    success: true,
    npcId,
    itemId,
    previousStock,
    newStock: item.stock
  };
}

/**
 * Check stock availability
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} quantity - Quantity needed
 * @returns {Object} Result with availability info
 */
function checkStock(npcId, itemId, quantity = 1) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND,
      available: false
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP,
      available: false
    };
  }

  if (item.disabled) {
    return {
      success: true,
      npcId,
      itemId,
      available: false,
      reason: 'Item is disabled',
      stock: item.stock,
      unlimited: item.unlimitedStock
    };
  }

  if (item.unlimitedStock) {
    return {
      success: true,
      npcId,
      itemId,
      available: true,
      stock: -1,
      unlimited: true,
      canBuy: quantity
    };
  }

  const available = item.stock >= quantity;

  return {
    success: true,
    npcId,
    itemId,
    available,
    stock: item.stock,
    unlimited: false,
    canBuy: Math.min(item.stock, quantity),
    shortfall: available ? 0 : quantity - item.stock
  };
}

/**
 * Update item price
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {Object} prices - Price options { basePrice, buyPrice, sellPrice }
 * @returns {Object} Result
 */
function updateItemPrice(npcId, itemId, prices = {}) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  const previousPrices = {
    basePrice: item.basePrice,
    buyPrice: item.buyPrice,
    sellPrice: item.sellPrice
  };

  if (prices.basePrice !== undefined) {
    if (typeof prices.basePrice !== 'number' || prices.basePrice < 0) {
      return {
        success: false,
        error: 'Invalid base price',
        errorCode: SHOP_RESULTS.INVALID_PRICE
      };
    }
    item.basePrice = prices.basePrice;
  }

  if (prices.buyPrice !== undefined) {
    item.buyPrice = prices.buyPrice === null ? null : Math.max(0, prices.buyPrice);
  }

  if (prices.sellPrice !== undefined) {
    item.sellPrice = prices.sellPrice === null ? null : Math.max(0, prices.sellPrice);
  }

  emitEvent(SHOP_EVENTS.PRICE_UPDATED, {
    npcId,
    itemId,
    previousPrices,
    newPrices: {
      basePrice: item.basePrice,
      buyPrice: item.buyPrice,
      sellPrice: item.sellPrice
    }
  });

  return {
    success: true,
    npcId,
    itemId,
    previousPrices,
    newPrices: {
      basePrice: item.basePrice,
      buyPrice: item.buyPrice,
      sellPrice: item.sellPrice,
      effectiveBuyPrice: calculateBuyPrice(inventory, item),
      effectiveSellPrice: calculateSellPrice(inventory, item)
    }
  };
}

/**
 * Restock all items in a shop
 * @param {number} npcId - NPC ID
 * @param {Object} options - Restock options
 * @param {boolean} [options.fullRestock] - Restock to max
 * @param {number} [options.amount] - Specific restock amount
 * @returns {Object} Result with restock summary
 */
function restockShop(npcId, options = {}) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const restockedItems = [];

  for (const item of inventory.items) {
    if (item.unlimitedStock) continue;

    const previousStock = item.stock;

    if (options.fullRestock) {
      item.stock = item.maxStock;
    } else {
      const restockAmount = options.amount || item.restockQuantity || config.restockAmount;
      item.stock = Math.min(item.maxStock, item.stock + restockAmount);
    }

    if (item.stock !== previousStock) {
      restockedItems.push({
        itemId: item.itemId,
        previousStock,
        newStock: item.stock,
        added: item.stock - previousStock
      });
    }
  }

  inventory.lastRestocked = Date.now();

  emitEvent(SHOP_EVENTS.SHOP_RESTOCKED, {
    npcId,
    itemsRestocked: restockedItems.length,
    restockedItems,
    fullRestock: options.fullRestock || false
  });

  return {
    success: true,
    npcId,
    itemsRestocked: restockedItems.length,
    restockedItems,
    lastRestocked: inventory.lastRestocked
  };
}

/**
 * Restock a specific item
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} [amount] - Restock amount (null for item's default)
 * @returns {Object} Result
 */
function restockItem(npcId, itemId, amount = null) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  if (item.unlimitedStock) {
    return {
      success: true,
      npcId,
      itemId,
      unlimited: true,
      message: 'Item has unlimited stock'
    };
  }

  const previousStock = item.stock;
  const restockAmount = amount || item.restockQuantity || config.restockAmount;
  item.stock = Math.min(item.maxStock, item.stock + restockAmount);

  return {
    success: true,
    npcId,
    itemId,
    previousStock,
    newStock: item.stock,
    added: item.stock - previousStock
  };
}

/**
 * Process a purchase from shop (reduce stock)
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} quantity - Quantity purchased
 * @param {Object} [purchaseInfo] - Additional purchase info
 * @returns {Object} Result with purchase details
 */
function processPurchase(npcId, itemId, quantity, purchaseInfo = {}) {
  if (quantity <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: SHOP_RESULTS.INVALID_QUANTITY
    };
  }

  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  if (!inventory.isOpen) {
    return {
      success: false,
      error: 'Shop is closed',
      errorCode: SHOP_RESULTS.SHOP_CLOSED
    };
  }

  const item = inventory.items.find(i => i.itemId === itemId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in shop',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  if (item.disabled) {
    return {
      success: false,
      error: 'Item is not available for purchase',
      errorCode: SHOP_RESULTS.ITEM_NOT_IN_SHOP
    };
  }

  // Check stock
  if (!item.unlimitedStock && item.stock < quantity) {
    return {
      success: false,
      error: 'Not enough stock',
      errorCode: SHOP_RESULTS.OUT_OF_STOCK,
      available: item.stock,
      requested: quantity
    };
  }

  const unitPrice = calculateBuyPrice(inventory, item);
  const totalPrice = unitPrice * quantity;

  // Reduce stock
  if (!item.unlimitedStock) {
    item.stock -= quantity;
  }

  // Add to shop's currency (from sale)
  inventory.currency += totalPrice;

  emitEvent(SHOP_EVENTS.ITEM_PURCHASED, {
    npcId,
    itemId,
    quantity,
    unitPrice,
    totalPrice,
    remainingStock: item.unlimitedStock ? -1 : item.stock,
    buyerCharacterId: purchaseInfo.characterId || null
  });

  return {
    success: true,
    npcId,
    itemId,
    quantity,
    unitPrice,
    totalPrice,
    remainingStock: item.unlimitedStock ? -1 : item.stock,
    unlimited: item.unlimitedStock
  };
}

/**
 * Process a sale to shop (increase stock, decrease shop currency)
 * @param {number} npcId - NPC ID
 * @param {number} itemId - Item ID
 * @param {number} quantity - Quantity being sold
 * @param {number} baseValueCopper - Item's base value in copper
 * @param {Object} [saleInfo] - Additional sale info
 * @returns {Object} Result with sale details
 */
function processSale(npcId, itemId, quantity, baseValueCopper, saleInfo = {}) {
  if (quantity <= 0) {
    return {
      success: false,
      error: 'Invalid quantity',
      errorCode: SHOP_RESULTS.INVALID_QUANTITY
    };
  }

  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  if (!inventory.isOpen) {
    return {
      success: false,
      error: 'Shop is closed',
      errorCode: SHOP_RESULTS.SHOP_CLOSED
    };
  }

  // Find item in shop or calculate generic sell price
  const item = inventory.items.find(i => i.itemId === itemId);

  let unitPrice;
  if (item) {
    unitPrice = calculateSellPrice(inventory, item);
  } else {
    // Generic sell price for items not in shop's inventory
    const multiplier = inventory.sellMultiplier || config.defaultSellMultiplier;
    unitPrice = Math.floor(baseValueCopper * multiplier);
  }

  const totalPrice = unitPrice * quantity;

  // Check if shop has enough currency (optional)
  if (inventory.currency < totalPrice) {
    return {
      success: false,
      error: 'Shop does not have enough currency',
      errorCode: SHOP_RESULTS.OUT_OF_STOCK,
      shopCurrency: inventory.currency,
      required: totalPrice
    };
  }

  // Update stock if item exists in shop
  if (item && !item.unlimitedStock) {
    item.stock = Math.min(item.maxStock, item.stock + quantity);
  }

  // Reduce shop's currency
  inventory.currency -= totalPrice;

  emitEvent(SHOP_EVENTS.ITEM_SOLD_TO_SHOP, {
    npcId,
    itemId,
    quantity,
    unitPrice,
    totalPrice,
    newStock: item ? (item.unlimitedStock ? -1 : item.stock) : null,
    sellerCharacterId: saleInfo.characterId || null
  });

  return {
    success: true,
    npcId,
    itemId,
    quantity,
    unitPrice,
    totalPrice,
    newStock: item ? (item.unlimitedStock ? -1 : item.stock) : null,
    shopCurrency: inventory.currency
  };
}

/**
 * Get shop currency (amount shop can pay for items)
 * @param {number} npcId - NPC ID
 * @returns {Object} Result with currency info
 */
function getShopCurrency(npcId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  return {
    success: true,
    npcId,
    currency: inventory.currency,
    maxCurrency: inventory.maxCurrency
  };
}

/**
 * Set shop currency
 * @param {number} npcId - NPC ID
 * @param {number} amount - Amount to set
 * @returns {Object} Result
 */
function setShopCurrency(npcId, amount) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  const previousAmount = inventory.currency;
  inventory.currency = Math.max(0, amount);

  if (inventory.maxCurrency !== null) {
    inventory.currency = Math.min(inventory.currency, inventory.maxCurrency);
  }

  return {
    success: true,
    npcId,
    previousCurrency: previousAmount,
    newCurrency: inventory.currency
  };
}

/**
 * Get shop categories (unique categories from items)
 * @param {number} npcId - NPC ID
 * @returns {Object} Result with categories
 */
function getShopCategories(npcId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND,
      categories: []
    };
  }

  const categories = new Set();
  for (const item of inventory.items) {
    if (item.category) {
      categories.add(item.category);
    }
  }

  return {
    success: true,
    npcId,
    categories: Array.from(categories).sort()
  };
}

/**
 * Export shop inventory to JSON (for database storage)
 * @param {number} npcId - NPC ID
 * @returns {Object} Result with JSON data
 */
function exportShopInventory(npcId) {
  const inventory = shopInventories.get(npcId);

  if (!inventory) {
    return {
      success: false,
      error: 'Shop not found',
      errorCode: SHOP_RESULTS.NPC_NOT_FOUND
    };
  }

  return {
    success: true,
    npcId,
    json: JSON.stringify(inventory),
    data: { ...inventory }
  };
}

/**
 * Unload a shop inventory from memory
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if unloaded
 */
function unloadShop(npcId) {
  return shopInventories.delete(npcId);
}

/**
 * Get all loaded shop NPC IDs
 * @returns {Array<number>} Array of NPC IDs
 */
function getLoadedShops() {
  return Array.from(shopInventories.keys());
}

/**
 * Get stats about loaded shops
 * @returns {Object} Stats
 */
function getStats() {
  let totalItems = 0;
  let totalStock = 0;
  let openShops = 0;

  for (const inventory of shopInventories.values()) {
    totalItems += inventory.items.length;
    if (inventory.isOpen) openShops++;

    for (const item of inventory.items) {
      if (!item.unlimitedStock) {
        totalStock += item.stock;
      }
    }
  }

  return {
    loadedShops: shopInventories.size,
    openShops,
    closedShops: shopInventories.size - openShops,
    totalItems,
    totalStock
  };
}

/**
 * Reset the shop inventory service (for testing)
 */
function reset() {
  shopInventories.clear();
  eventListeners.clear();

  config = {
    defaultBuyMultiplier: 1.0,
    defaultSellMultiplier: 0.5,
    maxStockPerItem: 999,
    enableStockLimits: true,
    unlimitedStockDefault: false,
    restockAmount: 10,
    enableReputation: false
  };
}

module.exports = {
  // Constants
  SHOP_RESULTS,
  SHOP_EVENTS,

  // Configuration
  configure,
  getConfig,

  // Shop inventory management
  loadShopInventory,
  getShopInventory,
  hasShop,
  isShopOpen,
  setShopOpen,
  exportShopInventory,
  unloadShop,
  getLoadedShops,

  // Item management
  getShopItems,
  getShopItem,
  addItemToShop,
  removeItemFromShop,
  getShopCategories,

  // Stock management
  updateStock,
  setStock,
  checkStock,
  restockShop,
  restockItem,

  // Pricing
  calculateBuyPrice,
  calculateSellPrice,
  calculateSellPriceForItem,
  updateItemPrice,

  // Transactions
  processPurchase,
  processSale,
  getShopCurrency,
  setShopCurrency,

  // Events
  on,
  off,

  // Utility
  createDefaultShopInventory,
  createShopItem,
  getStats,
  reset
};
