/**
 * Buy Command
 * Parses and executes the "buy" command to purchase items from NPC shops
 * Validates currency, stock availability, level requirements, and inventory space
 */

const shopInventoryService = require('../services/shopInventoryService');
const currencyService = require('../services/currencyService');
const characterStatService = require('../services/characterStatService');
const courierService = require('../services/courierService');

// Buy command aliases
const BUY_ALIASES = [
  'buy',
  'purchase',
  'acquire'
];

// Buy command prefixes (followed by item name/id and optional quantity)
const BUY_PREFIXES = [
  'buy ',
  'purchase ',
  'acquire '
];

/**
 * Check if input is a buy command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a buy command
 */
function isBuyCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Exact match on alias alone (no item specified yet)
  if (BUY_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a buy prefix
  for (const prefix of BUY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a buy command to extract item identifier and quantity
 * Supports formats:
 *   "buy <item>"
 *   "buy <item> <quantity>"
 *   "buy <quantity> <item>"
 *   "buy <item> x<quantity>"
 *   "buy #<itemId>"
 *   "buy #<itemId> <quantity>"
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parseBuyCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isBuy: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isBuy: false,
      error: 'Empty input'
    };
  }

  // Check if it's a buy command at all
  if (BUY_ALIASES.includes(normalized)) {
    // Just "buy" with no item specified
    return {
      isBuy: true,
      itemIdentifier: null,
      itemId: null,
      quantity: 1,
      error: 'No item specified. Usage: buy <item name> [quantity]',
      originalInput: input
    };
  }

  // Find which prefix matched
  let remainder = null;
  for (const prefix of BUY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      remainder = normalized.slice(prefix.length).trim();
      break;
    }
  }

  if (remainder === null) {
    return {
      isBuy: false,
      originalInput: input
    };
  }

  if (remainder.length === 0) {
    return {
      isBuy: true,
      itemIdentifier: null,
      itemId: null,
      quantity: 1,
      error: 'No item specified. Usage: buy <item name> [quantity]',
      originalInput: input
    };
  }

  // Parse item ID format: "#<number>"
  let itemId = null;
  let itemIdentifier = null;
  let quantity = 1;

  // Check for "#<id>" at the start
  const idMatch = remainder.match(/^#(\d+)/);
  if (idMatch) {
    itemId = parseInt(idMatch[1], 10);
    const afterId = remainder.slice(idMatch[0].length).trim();

    // Check for quantity after item id
    quantity = parseQuantityFromEnd(afterId);
    if (quantity === null) quantity = 1;

    return {
      isBuy: true,
      itemIdentifier: null,
      itemId,
      quantity,
      originalInput: input
    };
  }

  // Check for "x<number>" or just a trailing number as quantity
  // Format: "buy <item> x3" or "buy <item> 3"
  const xQuantityMatch = remainder.match(/\s+x(\d+)$/);
  if (xQuantityMatch) {
    quantity = parseInt(xQuantityMatch[1], 10);
    itemIdentifier = remainder.slice(0, -xQuantityMatch[0].length).trim();
  } else {
    // Check for trailing number: "buy sword 3"
    const trailingNumMatch = remainder.match(/\s+(\d+)$/);
    if (trailingNumMatch) {
      quantity = parseInt(trailingNumMatch[1], 10);
      itemIdentifier = remainder.slice(0, -trailingNumMatch[0].length).trim();
    } else {
      // Check for leading number: "buy 3 sword"
      const leadingNumMatch = remainder.match(/^(\d+)\s+/);
      if (leadingNumMatch) {
        quantity = parseInt(leadingNumMatch[1], 10);
        itemIdentifier = remainder.slice(leadingNumMatch[0].length).trim();
      } else {
        itemIdentifier = remainder;
      }
    }
  }

  // Validate quantity
  if (quantity <= 0 || !Number.isFinite(quantity)) {
    quantity = 1;
  }

  // If itemIdentifier is empty, no item specified
  if (!itemIdentifier || itemIdentifier.length === 0) {
    return {
      isBuy: true,
      itemIdentifier: null,
      itemId: null,
      quantity,
      error: 'No item specified. Usage: buy <item name> [quantity]',
      originalInput: input
    };
  }

  return {
    isBuy: true,
    itemIdentifier,
    itemId: null,
    quantity,
    originalInput: input
  };
}

/**
 * Parse a quantity from a string (helper)
 * @param {string} str - String that might contain a quantity
 * @returns {number|null} Parsed quantity or null
 */
function parseQuantityFromEnd(str) {
  if (!str || str.length === 0) return null;

  // "x3" format
  const xMatch = str.match(/^x(\d+)$/);
  if (xMatch) return parseInt(xMatch[1], 10);

  // Plain number
  const numMatch = str.match(/^(\d+)$/);
  if (numMatch) return parseInt(numMatch[1], 10);

  return null;
}

/**
 * Resolve an item identifier to an item ID in the shop
 * Supports item names (via itemLookup) and item IDs
 * @param {number} npcId - NPC shop ID
 * @param {Object} parsed - Parsed buy command result
 * @param {Object} options - Options including itemLookup
 * @returns {Object} Resolution result { success, itemId, shopItem, error }
 */
function resolveItem(npcId, parsed, options = {}) {
  // If we already have an itemId from parsing (#id format)
  if (parsed.itemId) {
    const shopItemResult = shopInventoryService.getShopItem(npcId, parsed.itemId);
    if (!shopItemResult.success) {
      return {
        success: false,
        error: `Item #${parsed.itemId} is not available in this shop.`,
        errorCode: 'ITEM_NOT_FOUND'
      };
    }
    return {
      success: true,
      itemId: parsed.itemId,
      shopItem: shopItemResult.item
    };
  }

  // Resolve by name using itemLookup
  if (!parsed.itemIdentifier) {
    return {
      success: false,
      error: 'No item specified.',
      errorCode: 'NO_ITEM'
    };
  }

  const identifier = parsed.itemIdentifier.toLowerCase();

  // Get all shop items
  const shopItems = shopInventoryService.getShopItems(npcId, {
    includeHidden: false,
    includeDisabled: false,
    includeOutOfStock: true
  });

  if (!shopItems.success) {
    return {
      success: false,
      error: shopItems.error,
      errorCode: shopItems.errorCode
    };
  }

  // Try to match by name using itemLookup
  if (options.itemLookup) {
    let matchedItem = null;
    let matchCount = 0;

    for (const item of shopItems.items) {
      let itemName = null;

      if (typeof options.itemLookup === 'function') {
        itemName = options.itemLookup(item.itemId);
      } else if (typeof options.itemLookup === 'object') {
        itemName = options.itemLookup[item.itemId];
      }

      if (itemName && itemName.toLowerCase() === identifier) {
        matchedItem = item;
        matchCount++;
      }
    }

    // Partial match if no exact match
    if (!matchedItem) {
      for (const item of shopItems.items) {
        let itemName = null;

        if (typeof options.itemLookup === 'function') {
          itemName = options.itemLookup(item.itemId);
        } else if (typeof options.itemLookup === 'object') {
          itemName = options.itemLookup[item.itemId];
        }

        if (itemName && itemName.toLowerCase().includes(identifier)) {
          matchedItem = item;
          matchCount++;
        }
      }
    }

    if (matchCount > 1) {
      return {
        success: false,
        error: `Multiple items match "${parsed.itemIdentifier}". Please be more specific.`,
        errorCode: 'AMBIGUOUS_ITEM'
      };
    }

    if (matchedItem) {
      return {
        success: true,
        itemId: matchedItem.itemId,
        shopItem: matchedItem
      };
    }
  }

  // Try matching by item ID directly if identifier is numeric
  const numericId = parseInt(identifier, 10);
  if (!isNaN(numericId) && String(numericId) === identifier) {
    const shopItemResult = shopInventoryService.getShopItem(npcId, numericId);
    if (shopItemResult.success) {
      return {
        success: true,
        itemId: numericId,
        shopItem: shopItemResult.item
      };
    }
  }

  return {
    success: false,
    error: `Item "${parsed.itemIdentifier}" not found in this shop.`,
    errorCode: 'ITEM_NOT_FOUND'
  };
}

/**
 * Execute the buy command
 * @param {number} characterId - ID of the character buying
 * @param {number} npcId - ID of the NPC shop
 * @param {Object} options - Options
 * @param {number} [options.itemId] - Item ID to buy
 * @param {string} [options.itemIdentifier] - Item name to buy
 * @param {number} [options.quantity=1] - Quantity to buy
 * @param {number} [options.playerCurrency] - Player's current currency in copper
 * @param {number} [options.playerLevel] - Player's current level
 * @param {Object} [options.itemLookup] - Item lookup function/map
 * @param {Function} [options.onCurrencyDeduct] - Callback to deduct currency from player
 * @param {Function} [options.onItemAdd] - Callback to add item to player inventory
 * @param {number} [options.inventorySpace] - Available inventory space (null = unlimited)
 * @returns {Promise<Object>} Purchase result
 */
async function executeBuy(characterId, npcId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: 'INVALID_NPC'
    };
  }

  try {
    // Check if shop exists and is open
    const shopStatus = shopInventoryService.isShopOpen(npcId);

    if (!shopStatus.isOpen) {
      return {
        success: false,
        error: shopStatus.reason || 'Shop is not available',
        errorCode: shopStatus.reason === 'Shop not found' ? 'SHOP_NOT_FOUND' :
                   shopStatus.reason === 'NPC is not a shop' ? 'NOT_A_SHOP' : 'SHOP_CLOSED'
      };
    }

    // Resolve the item
    const itemId = options.itemId;
    const quantity = options.quantity !== undefined && options.quantity !== null ? options.quantity : 1;

    if (quantity <= 0 || !Number.isInteger(quantity)) {
      return {
        success: false,
        error: 'Invalid quantity. Must be a positive integer.',
        errorCode: 'INVALID_QUANTITY'
      };
    }

    if (!itemId || typeof itemId !== 'number') {
      return {
        success: false,
        error: 'No item specified.',
        errorCode: 'NO_ITEM'
      };
    }

    // Get item from shop
    const shopItemResult = shopInventoryService.getShopItem(npcId, itemId);
    if (!shopItemResult.success) {
      return {
        success: false,
        error: `Item not found in this shop.`,
        errorCode: 'ITEM_NOT_FOUND'
      };
    }

    const shopItem = shopItemResult.item;

    // Check if item is disabled
    if (shopItem.disabled) {
      return {
        success: false,
        error: 'This item is not available for purchase.',
        errorCode: 'ITEM_DISABLED'
      };
    }

    // Check level requirement
    if (shopItem.requiresLevel > 0 && options.playerLevel !== undefined && options.playerLevel !== null) {
      if (options.playerLevel < shopItem.requiresLevel) {
        return {
          success: false,
          error: `You must be level ${shopItem.requiresLevel} to purchase this item. You are level ${options.playerLevel}.`,
          errorCode: 'LEVEL_TOO_LOW',
          requiredLevel: shopItem.requiresLevel,
          playerLevel: options.playerLevel
        };
      }
    }

    // Check stock
    const stockCheck = shopInventoryService.checkStock(npcId, itemId, quantity);
    if (!stockCheck.available) {
      if (stockCheck.stock === 0) {
        return {
          success: false,
          error: 'This item is out of stock.',
          errorCode: 'OUT_OF_STOCK'
        };
      }
      return {
        success: false,
        error: `Not enough stock. Only ${stockCheck.stock} available.`,
        errorCode: 'INSUFFICIENT_STOCK',
        available: stockCheck.stock,
        requested: quantity
      };
    }

    // Calculate total cost — apply Charisma-based discount if character has it
    const baseUnitPrice = shopItem.effectiveBuyPrice;
    const { buyMultiplier } = await characterStatService.getVendorPriceMultipliers(characterId);
    const unitPrice = Math.ceil(baseUnitPrice * buyMultiplier);
    const totalCost = unitPrice * quantity;

    // Validate currency
    if (options.playerCurrency !== undefined && options.playerCurrency !== null) {
      const affordCheck = currencyService.canAfford(options.playerCurrency, totalCost);

      if (!affordCheck.canAfford) {
        const costFormatted = formatPrice(totalCost);
        const playerFormatted = formatPrice(options.playerCurrency);
        const shortfallFormatted = formatPrice(affordCheck.shortfall);

        return {
          success: false,
          error: `You cannot afford this. Cost: ${costFormatted}. You have: ${playerFormatted}. You need ${shortfallFormatted} more.`,
          errorCode: 'INSUFFICIENT_FUNDS',
          totalCost,
          playerCurrency: options.playerCurrency,
          shortfall: affordCheck.shortfall
        };
      }
    }

    // Check inventory space
    if (options.inventorySpace !== undefined && options.inventorySpace !== null) {
      if (options.inventorySpace < quantity) {
        return {
          success: false,
          error: `Not enough inventory space. You need ${quantity} slot(s) but only have ${options.inventorySpace} available.`,
          errorCode: 'INVENTORY_FULL',
          slotsNeeded: quantity,
          slotsAvailable: options.inventorySpace
        };
      }
    }

    // Process the purchase in the shop (reduce stock, add to shop currency)
    const purchaseResult = shopInventoryService.processPurchase(npcId, itemId, quantity, {
      characterId
    });

    if (!purchaseResult.success) {
      return {
        success: false,
        error: purchaseResult.error || 'Purchase failed.',
        errorCode: purchaseResult.errorCode || 'PURCHASE_FAILED'
      };
    }

    // Check if this purchase dropped stock to the restock threshold — dispatch courier if so
    const updatedItem = shopInventoryService.getShopItem(npcId, itemId);
    if (updatedItem.success && !updatedItem.item.unlimitedStock) {
      courierService.checkAndDispatch(npcId, itemId, updatedItem.item.stock).catch(() => {});
    }

    // Execute callbacks for player-side effects
    if (options.onCurrencyDeduct && typeof options.onCurrencyDeduct === 'function') {
      try {
        await options.onCurrencyDeduct(characterId, totalCost);
      } catch (err) {
        // Log but don't fail - shop already processed
      }
    }

    if (options.onItemAdd && typeof options.onItemAdd === 'function') {
      try {
        await options.onItemAdd(characterId, itemId, quantity);
      } catch (err) {
        // Log but don't fail - shop already processed
      }
    }

    // Get item name for display
    let itemName = null;
    if (options.itemLookup) {
      if (typeof options.itemLookup === 'function') {
        itemName = options.itemLookup(itemId);
      } else if (typeof options.itemLookup === 'object') {
        itemName = options.itemLookup[itemId];
      }
    }

    return {
      success: true,
      characterId,
      npcId,
      itemId,
      itemName,
      quantity,
      unitPrice,
      totalCost,
      remainingStock: purchaseResult.remainingStock,
      unlimited: purchaseResult.unlimited || false
    };

  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while processing the purchase.',
      errorCode: 'BUY_ERROR'
    };
  }
}

/**
 * Execute the buy command using parsed input
 * @param {number} characterId - ID of the character
 * @param {number} npcId - ID of the NPC shop
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options (playerCurrency, playerLevel, itemLookup, etc.)
 * @returns {Promise<Object>} Result
 */
async function executeBuyCommand(characterId, npcId, input, options = {}) {
  const parsed = parseBuyCommand(input);

  if (!parsed.isBuy) {
    return {
      success: false,
      isBuyCommand: false,
      error: 'Not a buy command',
      errorCode: 'NOT_BUY_COMMAND'
    };
  }

  if (parsed.error) {
    return {
      success: false,
      isBuyCommand: true,
      error: parsed.error,
      errorCode: 'PARSE_ERROR'
    };
  }

  // Resolve item from identifier/id
  const resolved = resolveItem(npcId, parsed, options);

  if (!resolved.success) {
    return {
      success: false,
      isBuyCommand: true,
      error: resolved.error,
      errorCode: resolved.errorCode
    };
  }

  const result = await executeBuy(characterId, npcId, {
    ...options,
    itemId: resolved.itemId,
    quantity: parsed.quantity
  });

  return {
    ...result,
    isBuyCommand: true
  };
}

/**
 * Format a price in copper to display string
 * @param {number} copper - Price in copper
 * @returns {string} Formatted price string
 */
function formatPrice(copper) {
  if (copper === 0) {
    return 'Free';
  }

  try {
    const result = currencyService.formatCurrency(copper);
    return result.formatted || `${copper}c`;
  } catch (e) {
    const gold = Math.floor(copper / 10000);
    const silver = Math.floor((copper % 10000) / 100);
    const remainingCopper = copper % 100;

    const parts = [];
    if (gold > 0) parts.push(`${gold}g`);
    if (silver > 0) parts.push(`${silver}s`);
    if (remainingCopper > 0 || parts.length === 0) parts.push(`${remainingCopper}c`);

    return parts.join(' ');
  }
}

/**
 * Format a buy result for text output
 * @param {Object} buyResult - Result from executeBuy or executeBuyCommand
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted text description
 */
function formatBuyResult(buyResult, options = {}) {
  if (!buyResult) {
    return 'Purchase failed.';
  }

  if (!buyResult.success) {
    return buyResult.error || 'Purchase failed.';
  }

  const lines = [];

  const itemName = buyResult.itemName || `Item #${buyResult.itemId}`;
  const priceFormatted = formatPrice(buyResult.totalCost);

  if (buyResult.quantity === 1) {
    lines.push(`You purchased ${itemName} for ${priceFormatted}.`);
  } else {
    const unitFormatted = formatPrice(buyResult.unitPrice);
    lines.push(`You purchased ${buyResult.quantity}x ${itemName} for ${priceFormatted} (${unitFormatted} each).`);
  }

  // Show remaining stock if not unlimited
  if (!buyResult.unlimited && buyResult.remainingStock !== undefined && buyResult.remainingStock !== null) {
    if (buyResult.remainingStock === 0) {
      lines.push(`${itemName} is now out of stock.`);
    } else if (options.showStock) {
      lines.push(`${buyResult.remainingStock} remaining in stock.`);
    }
  }

  return lines.join('\n');
}

/**
 * Get all buy command aliases
 * @returns {Array<string>} Array of buy command aliases
 */
function getBuyAliases() {
  return [...BUY_ALIASES];
}

/**
 * Get all buy command prefixes
 * @returns {Array<string>} Array of buy command prefixes
 */
function getBuyPrefixes() {
  return [...BUY_PREFIXES];
}

/**
 * Add a custom buy alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addBuyAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!BUY_ALIASES.includes(normalized)) {
    BUY_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom buy prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addBuyPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  const trimmed = normalized.trim();
  const withSpace = trimmed.endsWith(' ') ? trimmed : trimmed + ' ';
  if (!BUY_PREFIXES.includes(normalized) && !BUY_PREFIXES.includes(trimmed) && !BUY_PREFIXES.includes(withSpace)) {
    BUY_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isBuyCommand,
  parseBuyCommand,

  // Item resolution
  resolveItem,

  // Execution functions
  executeBuy,
  executeBuyCommand,

  // Formatting
  formatBuyResult,
  formatPrice,

  // Alias management
  getBuyAliases,
  getBuyPrefixes,
  addBuyAlias,
  addBuyPrefix,

  // Constants (for reference)
  BUY_ALIASES,
  BUY_PREFIXES
};
