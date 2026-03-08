/**
 * Crafting Material Cost Service
 * Defines base material costs and validates that crafting recipes are economically balanced.
 *
 * Balance rules:
 *  - Total material cost must be less than output item value (crafting yields profit)
 *  - Profit margin must be at least MIN_PROFIT_MARGIN_PERCENT
 *  - Profit margin must not exceed MAX_PROFIT_MARGIN_PERCENT (would trivialise the economy)
 *  - Every material must have a defined cost (at least 1 copper)
 */

/**
 * Base costs for raw crafting materials (in copper).
 * Intermediate crafted items use their item value_copper instead.
 */
const MATERIAL_COSTS = {
  'Healing Herb': 8,
  'Empty Vial': 5,
  'Arcane Crystal': 20,
  'Iron Ingot': 25,
  'Leather Strip': 10,
  'Hardwood Log': 8
};

/**
 * Balance thresholds for recipe validation.
 */
const BALANCE_THRESHOLDS = {
  minProfitMarginPercent: 5,    // Crafting must yield at least 5% profit margin
  maxProfitMarginPercent: 400,  // Crafting profit margin must not exceed 400%
  minMaterialCost: 1            // Every material must cost at least 1 copper
};

/**
 * Get the base cost of a single material unit.
 * Looks up raw materials in MATERIAL_COSTS; falls back to itemValues map for crafted items.
 *
 * @param {string} materialName
 * @param {Object} [itemValues={}] - Map of item name -> value_copper for crafted intermediate items
 * @returns {number|null} Cost in copper, or null if unknown
 */
function getMaterialCost(materialName, itemValues = {}) {
  if (!materialName || typeof materialName !== 'string') return null;
  if (MATERIAL_COSTS[materialName] !== undefined) return MATERIAL_COSTS[materialName];
  if (itemValues[materialName] !== undefined) return itemValues[materialName];
  return null;
}

/**
 * Calculate the total material cost for a recipe.
 *
 * @param {Object} recipe - Recipe object with materials array [{itemName, quantity}]
 * @param {Object} [itemValues={}] - Map of crafted item name -> value_copper
 * @returns {{ totalCost: number, breakdown: Array, unknownMaterials: Array }}
 */
function calculateRecipeMaterialCost(recipe, itemValues = {}) {
  let totalCost = 0;
  const breakdown = [];
  const unknownMaterials = [];

  for (const mat of recipe.materials) {
    const unitCost = getMaterialCost(mat.itemName, itemValues);
    if (unitCost === null) {
      unknownMaterials.push(mat.itemName);
      breakdown.push({ itemName: mat.itemName, quantity: mat.quantity, unitCost: null, lineCost: null });
    } else {
      const lineCost = unitCost * mat.quantity;
      totalCost += lineCost;
      breakdown.push({ itemName: mat.itemName, quantity: mat.quantity, unitCost, lineCost });
    }
  }

  return { totalCost, breakdown, unknownMaterials };
}

/**
 * Calculate the profit from crafting a recipe once.
 *
 * @param {Object} recipe
 * @param {number} outputItemValue - value_copper of the crafted item
 * @param {Object} [itemValues={}]
 * @returns {{ materialCost: number, outputValue: number, profit: number, profitMarginPercent: number }}
 */
function calculateCraftingProfit(recipe, outputItemValue, itemValues = {}) {
  const { totalCost } = calculateRecipeMaterialCost(recipe, itemValues);
  const profit = outputItemValue - totalCost;
  const profitMarginPercent = outputItemValue > 0
    ? Math.round((profit / outputItemValue) * 100 * 100) / 100
    : 0;

  return {
    materialCost: totalCost,
    outputValue: outputItemValue,
    profit,
    profitMarginPercent
  };
}

/**
 * Validate that a single recipe meets balance thresholds.
 *
 * @param {Object} recipe
 * @param {number} outputItemValue
 * @param {Object} [itemValues={}]
 * @returns {{ valid: boolean, errors: string[], details: Object }}
 */
function validateRecipeBalance(recipe, outputItemValue, itemValues = {}) {
  const errors = [];
  const { totalCost, breakdown, unknownMaterials } = calculateRecipeMaterialCost(recipe, itemValues);
  const profit = outputItemValue - totalCost;
  const profitMarginPercent = outputItemValue > 0
    ? (profit / outputItemValue) * 100
    : 0;

  // Unknown materials
  if (unknownMaterials.length > 0) {
    errors.push(`Unknown material costs: ${unknownMaterials.join(', ')}`);
  }

  // Material cost must be < output value
  if (totalCost >= outputItemValue) {
    errors.push(
      `Material cost (${totalCost} copper) >= output value (${outputItemValue} copper) — crafting is not profitable`
    );
  }

  // Profit margin must meet minimum
  if (profit >= 0 && profitMarginPercent < BALANCE_THRESHOLDS.minProfitMarginPercent) {
    errors.push(
      `Profit margin ${profitMarginPercent.toFixed(1)}% is below minimum ${BALANCE_THRESHOLDS.minProfitMarginPercent}%`
    );
  }

  // Profit margin must not exceed maximum
  if (profitMarginPercent > BALANCE_THRESHOLDS.maxProfitMarginPercent) {
    errors.push(
      `Profit margin ${profitMarginPercent.toFixed(1)}% exceeds maximum ${BALANCE_THRESHOLDS.maxProfitMarginPercent}%`
    );
  }

  // Each material must have a cost >= minMaterialCost
  for (const entry of breakdown) {
    if (entry.unitCost !== null && entry.unitCost < BALANCE_THRESHOLDS.minMaterialCost) {
      errors.push(`Material "${entry.itemName}" cost (${entry.unitCost}) is below minimum ${BALANCE_THRESHOLDS.minMaterialCost} copper`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    details: { totalCost, outputValue: outputItemValue, profit, profitMarginPercent: Math.round(profitMarginPercent * 100) / 100, breakdown }
  };
}

/**
 * Validate all recipes in an array.
 *
 * @param {Array} recipes - Array of recipe objects
 * @param {Object} itemValues - Map of output item name -> value_copper for each recipe output
 * @param {Object} [craftedItemValues={}] - Additional crafted-item values for intermediate materials
 * @returns {{ valid: boolean, results: Object, errors: string[] }}
 */
function validateAllRecipes(recipes, itemValues, craftedItemValues = {}) {
  const results = {};
  const allErrors = [];

  for (const recipe of recipes) {
    const outputValue = itemValues[recipe.outputItemName] || 0;
    const result = validateRecipeBalance(recipe, outputValue, craftedItemValues);
    results[recipe.name] = result;
    if (!result.valid) {
      allErrors.push(...result.errors.map(e => `[${recipe.name}] ${e}`));
    }
  }

  return {
    valid: allErrors.length === 0,
    results,
    errors: allErrors
  };
}

/**
 * Get a summary of all material costs.
 * @returns {Array<{ name: string, costCopper: number }>}
 */
function getMaterialCostSummary() {
  return Object.entries(MATERIAL_COSTS).map(([name, costCopper]) => ({ name, costCopper }));
}

module.exports = {
  MATERIAL_COSTS,
  BALANCE_THRESHOLDS,
  getMaterialCost,
  calculateRecipeMaterialCost,
  calculateCraftingProfit,
  validateRecipeBalance,
  validateAllRecipes,
  getMaterialCostSummary
};
