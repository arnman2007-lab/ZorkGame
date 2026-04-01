/**
 * Sell Command
 * Parses and executes the "sell" command to sell items to NPC shops
 * Validates item ownership, calculates sell price, checks shop currency
 */

const shopInventoryService = require('../services/shopInventoryService');
const currencyService = require('../services/currencyService');
const characterStatService = require('../services/characterStatService');

// Sell command aliases
const SELL_ALIASES = [
  'sell',
  'vend',
  'pawn'
];

// Sell command prefixes (followed by item name/id and optional quantity)
const SELL_PREFIXES = [
  'sell ',
  'vend ',
  'pawn '
];

/**
 * Check if input is a sell command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a sell command
 */
function isSellCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Exact match on alias alone (no item specified yet)
  if (SELL_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a sell prefix
  for (const prefix of SELL_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a sell command to extract item identifier and quantity
 * Supports formats:
 *   "sell <item>"
 *   "sell <item> <quantity>"
 *   "sell <quantity> <item>"
 *   "sell <item> x<quantity>"
 *   "sell #<itemId>"
 *   "sell #<itemId> <quantity>"
 *   "sell all <item>"
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parseSellCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isSell: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isSell: false,
      error: 'Empty input'
    };
  }

  // Check if it's a sell command at all
  if (SELL_ALIASES.includes(normalized)) {
    // Just "sell" with no item specified
    return {
      isSell: true,
      itemIdentifier: null,
      itemId: null,
      quantity: 1,
      sellAll: false,
      error: 'No item specified. Usage: sell <item name> [quantity]',
      originalInput: input
    };
  }

  // Find which prefix matched
  let remainder = null;
  for (const prefix of SELL_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      remainder = normalized.slice(prefix.length).trim();
      break;
    }
  }

  if (remainder === null) {
    return {
      isSell: false,
      originalInput: input
    };
  }

  if (remainder.length === 0) {
    return {
      isSell: true,
      itemIdentifier: null,
      itemId: null,
      quantity: 1,
      sellAll: false,
      error: 'No item specified. Usage: sell <item name> [quantity]',
      originalInput: input
    };
  }

  // Parse item ID format: "#<number>"
  let itemId = null;
  let itemIdentifier = null;
  let quantity = 1;
  let sellAll = false;

  // Check for "all" keyword at the start
  const allMatch = remainder.match(/^all\s+/);
  if (allMatch) {
    sellAll = true;
    remainder = remainder.slice(allMatch[0].length).trim();
  }

  // Check for "#<id>" at the start
  const idMatch = remainder.match(/^#(\d+)/);
  if (idMatch) {
    itemId = parseInt(idMatch[1], 10);
    const afterId = remainder.slice(idMatch[0].length).trim();

    // Check for quantity after item id
    if (!sellAll) {
      quantity = parseQuantityFromEnd(afterId);
      if (quantity === null) quantity = 1;
    }

    return {
      isSell: true,
      itemIdentifier: null,
      itemId,
      quantity: sellAll ? -1 : quantity,
      sellAll,
      originalInput: input
    };
  }

  // Check for "x<number>" or just a trailing number as quantity
  if (!sellAll) {
    // Format: "sell <item> x3" or "sell <item> 3"
    const xQuantityMatch = remainder.match(/\s+x(\d+)$/);
    if (xQuantityMatch) {
      quantity = parseInt(xQuantityMatch[1], 10);
      itemIdentifier = remainder.slice(0, -xQuantityMatch[0].length).trim();
    } else {
      // Check for trailing number: "sell sword 3"
      const trailingNumMatch = remainder.match(/\s+(\d+)$/);
      if (trailingNumMatch) {
        quantity = parseInt(trailingNumMatch[1], 10);
        itemIdentifier = remainder.slice(0, -trailingNumMatch[0].length).trim();
      } else {
        // Check for leading number: "sell 3 sword"
        const leadingNumMatch = remainder.match(/^(\d+)\s+/);
        if (leadingNumMatch) {
          quantity = parseInt(leadingNumMatch[1], 10);
          itemIdentifier = remainder.slice(leadingNumMatch[0].length).trim();
        } else {
          itemIdentifier = remainder;
        }
      }
    }
  } else {
    itemIdentifier = remainder;
  }

  // Validate quantity
  if (!sellAll && (quantity <= 0 || !Number.isFinite(quantity))) {
    quantity = 1;
  }

  // If itemIdentifier is empty, no item specified
  if (!itemIdentifier || itemIdentifier.length === 0) {
    return {
      isSell: true,
      itemIdentifier: null,
      itemId: null,
      quantity: sellAll ? -1 : quantity,
      sellAll,
      error: 'No item specified. Usage: sell <item name> [quantity]',
      originalInput: input
    };
  }

  return {
    isSell: true,
    itemIdentifier,
    itemId: null,
    quantity: sellAll ? -1 : quantity,
    sellAll,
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
 * Resolve an item from the player's inventory for selling
 * Supports item names (via itemLookup) and item IDs
 * @param {Object} parsed - Parsed sell command result
 * @param {Object} options - Options including playerInventory, itemLookup
 * @returns {Object} Resolution result { success, itemId, itemName, availableQuantity, error }
 */
function resolveItemFromInventory(parsed, options = {}) {
  const playerInventory = options.playerInventory || [];

  // If we already have an itemId from parsing (#id format)
  if (parsed.itemId) {
    const invItem = playerInventory.find(i => i.itemId === parsed.itemId);
    if (!invItem) {
      return {
        success: false,
        error: `You don't have item #${parsed.itemId} in your inventory.`,
        errorCode: 'ITEM_NOT_IN_INVENTORY'
      };
    }

    let itemName = null;
    if (options.itemLookup) {
      if (typeof options.itemLookup === 'function') {
        itemName = options.itemLookup(parsed.itemId);
      } else if (typeof options.itemLookup === 'object') {
        itemName = options.itemLookup[parsed.itemId];
      }
    }

    return {
      success: true,
      itemId: parsed.itemId,
      itemName,
      availableQuantity: invItem.quantity || 1,
      inventoryItem: invItem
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

  if (!options.itemLookup) {
    return {
      success: false,
      error: 'Cannot resolve item by name without item lookup.',
      errorCode: 'NO_ITEM_LOOKUP'
    };
  }

  // Try exact match first, then partial
  let matchedItem = null;
  let matchCount = 0;

  for (const invItem of playerInventory) {
    let itemName = null;
    if (typeof options.itemLookup === 'function') {
      itemName = options.itemLookup(invItem.itemId);
    } else if (typeof options.itemLookup === 'object') {
      itemName = options.itemLookup[invItem.itemId];
    }

    if (itemName && itemName.toLowerCase() === identifier) {
      matchedItem = { ...invItem, resolvedName: itemName };
      matchCount++;
    }
  }

  // Partial match if no exact match
  if (!matchedItem) {
    matchCount = 0;
    for (const invItem of playerInventory) {
      let itemName = null;
      if (typeof options.itemLookup === 'function') {
        itemName = options.itemLookup(invItem.itemId);
      } else if (typeof options.itemLookup === 'object') {
        itemName = options.itemLookup[invItem.itemId];
      }

      if (itemName && itemName.toLowerCase().includes(identifier)) {
        matchedItem = { ...invItem, resolvedName: itemName };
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
      itemName: matchedItem.resolvedName,
      availableQuantity: matchedItem.quantity || 1,
      inventoryItem: matchedItem
    };
  }

  // Try matching by numeric ID if identifier is numeric
  const numericId = parseInt(identifier, 10);
  if (!isNaN(numericId) && String(numericId) === identifier) {
    const invItem = playerInventory.find(i => i.itemId === numericId);
    if (invItem) {
      let itemName = null;
      if (options.itemLookup) {
        if (typeof options.itemLookup === 'function') {
          itemName = options.itemLookup(numericId);
        } else if (typeof options.itemLookup === 'object') {
          itemName = options.itemLookup[numericId];
        }
      }
      return {
        success: true,
        itemId: numericId,
        itemName,
        availableQuantity: invItem.quantity || 1,
        inventoryItem: invItem
      };
    }
  }

  return {
    success: false,
    error: `Item "${parsed.itemIdentifier}" not found in your inventory.`,
    errorCode: 'ITEM_NOT_IN_INVENTORY'
  };
}

/**
 * Execute the sell command
 * @param {number} characterId - ID of the character selling
 * @param {number} npcId - ID of the NPC shop
 * @param {Object} options - Options
 * @param {number} [options.itemId] - Item ID to sell
 * @param {number} [options.quantity=1] - Quantity to sell
 * @param {boolean} [options.sellAll] - Sell all of this item
 * @param {number} [options.baseValue] - Item's base value in copper (for price calculation)
 * @param {Object} [options.itemLookup] - Item lookup function/map (for item names)
 * @param {Function} [options.onCurrencyAdd] - Callback to add currency to player
 * @param {Function} [options.onItemRemove] - Callback to remove item from player inventory
 * @param {number} [options.availableQuantity] - How many the player has (for sell all)
 * @returns {Promise<Object>} Sale result
 */
async function executeSell(characterId, npcId, options = {}) {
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

    const itemId = options.itemId;

    if (!itemId || typeof itemId !== 'number') {
      return {
        success: false,
        error: 'No item specified.',
        errorCode: 'NO_ITEM'
      };
    }

    // Determine quantity
    let quantity;
    if (options.sellAll && options.availableQuantity !== undefined && options.availableQuantity !== null) {
      quantity = options.availableQuantity;
    } else if (options.quantity !== undefined && options.quantity !== null) {
      quantity = options.quantity;
    } else {
      quantity = 1;
    }

    if (quantity <= 0 || !Number.isInteger(quantity)) {
      return {
        success: false,
        error: 'Invalid quantity. Must be a positive integer.',
        errorCode: 'INVALID_QUANTITY'
      };
    }

    // Check if player has enough of the item
    if (options.availableQuantity !== undefined && options.availableQuantity !== null) {
      if (options.availableQuantity < quantity) {
        return {
          success: false,
          error: `You only have ${options.availableQuantity} of this item.`,
          errorCode: 'INSUFFICIENT_QUANTITY',
          available: options.availableQuantity,
          requested: quantity
        };
      }
    }

    // Get base value for price calculation
    const baseValue = options.baseValue;

    if (baseValue === undefined || baseValue === null || typeof baseValue !== 'number' || baseValue < 0) {
      return {
        success: false,
        error: 'Cannot determine item value.',
        errorCode: 'NO_BASE_VALUE'
      };
    }

    // Calculate sell price using shop service
    // First check if item exists in shop inventory (may have specific sell price)
    const shopItemResult = shopInventoryService.getShopItem(npcId, itemId);
    let unitPrice;

    if (shopItemResult.success) {
      unitPrice = shopItemResult.item.effectiveSellPrice;
    } else {
      // Item not in shop's inventory, use generic sell price
      const priceResult = shopInventoryService.calculateSellPriceForItem(npcId, baseValue);
      if (!priceResult.success) {
        return {
          success: false,
          error: priceResult.error || 'Cannot calculate sell price.',
          errorCode: 'PRICE_ERROR'
        };
      }
      unitPrice = priceResult.sellPrice;
    }

    // Apply Charisma-based sell bonus if character has it
    const { sellMultiplier } = await characterStatService.getVendorPriceMultipliers(characterId);
    unitPrice = Math.floor(unitPrice * sellMultiplier);

    const totalPrice = unitPrice * quantity;

    // Check if item is worth nothing
    if (unitPrice <= 0) {
      return {
        success: false,
        error: 'This item has no sell value.',
        errorCode: 'NO_VALUE',
        unitPrice: 0,
        totalPrice: 0
      };
    }

    // Process the sale in the shop (increase stock, decrease shop currency)
    const saleResult = shopInventoryService.processSale(npcId, itemId, quantity, baseValue, {
      characterId
    });

    if (!saleResult.success) {
      if (saleResult.errorCode === 'out_of_stock') {
        // Shop doesn't have enough currency
        return {
          success: false,
          error: 'The shop does not have enough gold to buy this.',
          errorCode: 'SHOP_BROKE',
          shopCurrency: saleResult.shopCurrency,
          required: saleResult.required
        };
      }
      return {
        success: false,
        error: saleResult.error || 'Sale failed.',
        errorCode: saleResult.errorCode || 'SALE_FAILED'
      };
    }

    // Execute callbacks for player-side effects
    if (options.onCurrencyAdd && typeof options.onCurrencyAdd === 'function') {
      try {
        await options.onCurrencyAdd(characterId, totalPrice);
      } catch (err) {
        // Log but don't fail - shop already processed
      }
    }

    if (options.onItemRemove && typeof options.onItemRemove === 'function') {
      try {
        await options.onItemRemove(characterId, itemId, quantity);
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
      totalPrice,
      newShopStock: saleResult.newStock,
      shopCurrency: saleResult.shopCurrency
    };

  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while processing the sale.',
      errorCode: 'SELL_ERROR'
    };
  }
}

/**
 * Execute the sell command using parsed input
 * @param {number} characterId - ID of the character
 * @param {number} npcId - ID of the NPC shop
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options (playerInventory, itemLookup, etc.)
 * @returns {Promise<Object>} Result
 */
async function executeSellCommand(characterId, npcId, input, options = {}) {
  const parsed = parseSellCommand(input);

  if (!parsed.isSell) {
    return {
      success: false,
      isSellCommand: false,
      error: 'Not a sell command',
      errorCode: 'NOT_SELL_COMMAND'
    };
  }

  if (parsed.error) {
    return {
      success: false,
      isSellCommand: true,
      error: parsed.error,
      errorCode: 'PARSE_ERROR'
    };
  }

  // Resolve item from player's inventory
  const resolved = resolveItemFromInventory(parsed, options);

  if (!resolved.success) {
    return {
      success: false,
      isSellCommand: true,
      error: resolved.error,
      errorCode: resolved.errorCode
    };
  }

  // Get base value for the item
  let baseValue = null;
  if (options.getBaseValue && typeof options.getBaseValue === 'function') {
    baseValue = options.getBaseValue(resolved.itemId);
  } else if (options.baseValueLookup && typeof options.baseValueLookup === 'object') {
    baseValue = options.baseValueLookup[resolved.itemId];
  } else if (resolved.inventoryItem && resolved.inventoryItem.baseValue !== undefined) {
    baseValue = resolved.inventoryItem.baseValue;
  }

  if (baseValue === null || baseValue === undefined) {
    return {
      success: false,
      isSellCommand: true,
      error: 'Cannot determine item value.',
      errorCode: 'NO_BASE_VALUE'
    };
  }

  const sellQuantity = parsed.sellAll ? resolved.availableQuantity : parsed.quantity;

  const result = await executeSell(characterId, npcId, {
    ...options,
    itemId: resolved.itemId,
    quantity: sellQuantity,
    sellAll: parsed.sellAll,
    baseValue,
    availableQuantity: resolved.availableQuantity
  });

  return {
    ...result,
    isSellCommand: true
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
 * Format a sell result for text output
 * @param {Object} sellResult - Result from executeSell or executeSellCommand
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted text description
 */
function formatSellResult(sellResult, options = {}) {
  if (!sellResult) {
    return 'Sale failed.';
  }

  if (!sellResult.success) {
    return sellResult.error || 'Sale failed.';
  }

  const lines = [];

  const itemName = sellResult.itemName || `Item #${sellResult.itemId}`;
  const priceFormatted = formatPrice(sellResult.totalPrice);

  if (sellResult.quantity === 1) {
    lines.push(`You sold ${itemName} for ${priceFormatted}.`);
  } else {
    const unitFormatted = formatPrice(sellResult.unitPrice);
    lines.push(`You sold ${sellResult.quantity}x ${itemName} for ${priceFormatted} (${unitFormatted} each).`);
  }

  // Show new stock if item was added to shop inventory
  if (options.showStock && sellResult.newShopStock !== null && sellResult.newShopStock !== undefined && sellResult.newShopStock >= 0) {
    lines.push(`Shop now has ${sellResult.newShopStock} in stock.`);
  }

  return lines.join('\n');
}

/**
 * Get all sell command aliases
 * @returns {Array<string>} Array of sell command aliases
 */
function getSellAliases() {
  return [...SELL_ALIASES];
}

/**
 * Get all sell command prefixes
 * @returns {Array<string>} Array of sell command prefixes
 */
function getSellPrefixes() {
  return [...SELL_PREFIXES];
}

/**
 * Add a custom sell alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addSellAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!SELL_ALIASES.includes(normalized)) {
    SELL_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom sell prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addSellPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  const trimmed = normalized.trim();
  const withSpace = trimmed.endsWith(' ') ? trimmed : trimmed + ' ';
  if (!SELL_PREFIXES.includes(normalized) && !SELL_PREFIXES.includes(trimmed) && !SELL_PREFIXES.includes(withSpace)) {
    SELL_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isSellCommand,
  parseSellCommand,

  // Item resolution
  resolveItemFromInventory,

  // Execution functions
  executeSell,
  executeSellCommand,

  // Formatting
  formatSellResult,
  formatPrice,

  // Alias management
  getSellAliases,
  getSellPrefixes,
  addSellAlias,
  addSellPrefix,

  // Constants (for reference)
  SELL_ALIASES,
  SELL_PREFIXES
};
