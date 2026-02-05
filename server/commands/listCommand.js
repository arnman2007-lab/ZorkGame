/**
 * List Command
 * Parses and executes the "list" command to view shop items
 */

const shopInventoryService = require('../services/shopInventoryService');
const currencyService = require('../services/currencyService');

// List command aliases
const LIST_ALIASES = [
  'list',
  'browse',
  'shop',
  'wares',
  'stock',
  'merchandise',
  'goods',
  'buy list',
  'show wares',
  'show stock',
  'view shop',
  'view wares'
];

// List command prefixes for filtering
const LIST_PREFIXES = [
  'list ',
  'browse ',
  'shop '
];

/**
 * Check if input is a list command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a list command
 */
function isListCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for exact list aliases
  if (LIST_ALIASES.includes(normalized)) {
    return true;
  }

  // Check if it starts with a list prefix (for category filters)
  for (const prefix of LIST_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Parse a list command to determine options
 * @param {string} input - Player input string
 * @returns {Object} Parse result with category filter
 */
function parseListCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isList: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isList: false,
      error: 'Empty input'
    };
  }

  // Check for exact list aliases (show all items)
  if (LIST_ALIASES.includes(normalized)) {
    return {
      isList: true,
      category: null,
      originalInput: input
    };
  }

  // Check for prefixed list commands (with category filter)
  for (const prefix of LIST_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const category = normalized.slice(prefix.length).trim();

      if (category.length === 0) {
        return {
          isList: true,
          category: null,
          originalInput: input
        };
      }

      return {
        isList: true,
        category: category,
        originalInput: input
      };
    }
  }

  return {
    isList: false,
    originalInput: input
  };
}

/**
 * Execute the list command for a character at an NPC shop
 * @param {number} characterId - ID of the character
 * @param {number} npcId - ID of the NPC shop
 * @param {Object} [options] - Options
 * @param {string} [options.category] - Category filter
 * @param {Object} [options.itemLookup] - Item lookup function/map for getting item names
 * @returns {Promise<Object>} Result containing shop items
 */
async function executeList(characterId, npcId, options = {}) {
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

    // Get shop items
    const shopItemsOptions = {
      includeHidden: false,
      includeDisabled: false,
      includeOutOfStock: true, // Show out of stock items but indicate they're unavailable
      category: options.category || undefined
    };

    const shopResult = shopInventoryService.getShopItems(npcId, shopItemsOptions);

    if (!shopResult.success) {
      return {
        success: false,
        error: shopResult.error,
        errorCode: shopResult.errorCode
      };
    }

    // Enhance items with additional info (like item names from lookup)
    const items = shopResult.items.map(item => {
      const enhanced = {
        ...item,
        itemName: null
      };

      // Use item lookup if provided
      if (options.itemLookup) {
        if (typeof options.itemLookup === 'function') {
          enhanced.itemName = options.itemLookup(item.itemId);
        } else if (typeof options.itemLookup === 'object') {
          enhanced.itemName = options.itemLookup[item.itemId] || null;
        }
      }

      return enhanced;
    });

    // Get categories if no specific category filter
    let categories = [];
    if (!options.category) {
      const catResult = shopInventoryService.getShopCategories(npcId);
      if (catResult.success) {
        categories = catResult.categories;
      }
    }

    return {
      success: true,
      characterId,
      npcId,
      shopName: shopResult.shopName,
      shopType: shopResult.shopType,
      isOpen: shopResult.isOpen,
      items,
      itemCount: items.length,
      totalItems: shopResult.totalItems,
      category: options.category || null,
      categories
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while listing shop items',
      errorCode: 'LIST_ERROR'
    };
  }
}

/**
 * Execute the list command using parsed input
 * @param {number} characterId - ID of the character
 * @param {number} npcId - ID of the NPC shop
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Additional options
 * @returns {Promise<Object>} Result
 */
async function executeListCommand(characterId, npcId, input, options = {}) {
  const parsed = parseListCommand(input);

  if (!parsed.isList) {
    return {
      success: false,
      isListCommand: false,
      error: 'Not a list command',
      errorCode: 'NOT_LIST_COMMAND'
    };
  }

  const result = await executeList(characterId, npcId, {
    ...options,
    category: parsed.category
  });

  return {
    ...result,
    isListCommand: true
  };
}

/**
 * Format a single shop item for display
 * @param {Object} item - Shop item object
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted item string
 */
function formatShopItem(item, options = {}) {
  const { showStock = true, showCategory = false, compact = false } = options;

  let line = '';

  // Item name or ID
  const name = item.itemName || `Item #${item.itemId}`;
  line += name;

  // Category
  if (showCategory && item.category) {
    line += ` [${item.category}]`;
  }

  // Price
  const priceFormatted = formatPrice(item.effectiveBuyPrice);
  line += ` - ${priceFormatted}`;

  // Stock info
  if (showStock) {
    if (item.unlimitedStock) {
      line += ' (unlimited)';
    } else if (!item.inStock || item.stock === 0) {
      line += ' (OUT OF STOCK)';
    } else if (!compact) {
      line += ` (${item.stock} in stock)`;
    }
  }

  // Level requirement
  if (item.requiresLevel > 0) {
    line += ` [Lvl ${item.requiresLevel}]`;
  }

  return line;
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

  // Try to use currencyService if available
  try {
    const result = currencyService.formatCurrency(copper);
    return result.formatted || `${copper}c`;
  } catch (e) {
    // Fallback formatting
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
 * Format list result for text output
 * @param {Object} listResult - Result from executeList
 * @param {Object} [options] - Formatting options
 * @returns {string} Formatted text description
 */
function formatListResult(listResult, options = {}) {
  if (!listResult || !listResult.success) {
    return listResult?.error || 'Could not list shop items.';
  }

  const { showStock = true, showCategory = false, groupByCategory = false } = options;
  const lines = [];

  // Shop header
  const shopName = listResult.shopName || 'Shop';
  lines.push(`=== ${shopName} ===`);
  lines.push('');

  // Category filter notice
  if (listResult.category) {
    lines.push(`Showing: ${listResult.category} items`);
    lines.push('');
  }

  if (listResult.itemCount === 0) {
    if (listResult.category) {
      lines.push(`No ${listResult.category} items available.`);
    } else {
      lines.push('This shop has no items for sale.');
    }
  } else if (groupByCategory && listResult.categories && listResult.categories.length > 1) {
    // Group items by category
    const itemsByCategory = {};
    const uncategorized = [];

    for (const item of listResult.items) {
      if (item.category) {
        if (!itemsByCategory[item.category]) {
          itemsByCategory[item.category] = [];
        }
        itemsByCategory[item.category].push(item);
      } else {
        uncategorized.push(item);
      }
    }

    // Show each category
    for (const category of listResult.categories) {
      const categoryItems = itemsByCategory[category] || [];
      if (categoryItems.length > 0) {
        lines.push(`-- ${category.charAt(0).toUpperCase() + category.slice(1)} --`);
        for (const item of categoryItems) {
          lines.push('  ' + formatShopItem(item, { showStock, showCategory: false }));
        }
        lines.push('');
      }
    }

    // Show uncategorized items
    if (uncategorized.length > 0) {
      lines.push('-- Other --');
      for (const item of uncategorized) {
        lines.push('  ' + formatShopItem(item, { showStock, showCategory: false }));
      }
      lines.push('');
    }
  } else {
    // Simple list
    for (const item of listResult.items) {
      lines.push('  ' + formatShopItem(item, { showStock, showCategory }));
    }
    lines.push('');
  }

  // Summary
  lines.push(`${listResult.itemCount} item(s) listed`);

  // Show available categories if not filtered
  if (!listResult.category && listResult.categories && listResult.categories.length > 0) {
    lines.push(`Categories: ${listResult.categories.join(', ')}`);
    lines.push('Use "list <category>" to filter by category.');
  }

  return lines.join('\n');
}

/**
 * Get all list command aliases
 * @returns {Array<string>} Array of list command aliases
 */
function getListAliases() {
  return [...LIST_ALIASES];
}

/**
 * Get all list command prefixes
 * @returns {Array<string>} Array of list command prefixes
 */
function getListPrefixes() {
  return [...LIST_PREFIXES];
}

/**
 * Add a custom list alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addListAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (!LIST_ALIASES.includes(normalized)) {
    LIST_ALIASES.push(normalized);
    return true;
  }
  return false;
}

/**
 * Add a custom list prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addListPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase();
  // Check both with and without trailing space to prevent duplicates
  const trimmed = normalized.trim();
  const withSpace = trimmed.endsWith(' ') ? trimmed : trimmed + ' ';
  if (!LIST_PREFIXES.includes(normalized) && !LIST_PREFIXES.includes(trimmed) && !LIST_PREFIXES.includes(withSpace)) {
    LIST_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isListCommand,
  parseListCommand,

  // Execution functions
  executeList,
  executeListCommand,

  // Formatting
  formatListResult,
  formatShopItem,
  formatPrice,

  // Alias management
  getListAliases,
  getListPrefixes,
  addListAlias,
  addListPrefix,

  // Constants (for reference)
  LIST_ALIASES,
  LIST_PREFIXES
};
