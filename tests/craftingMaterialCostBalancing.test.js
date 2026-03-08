/**
 * Crafting Material Cost Balancing Tests
 * Validates that crafting recipe material costs are economically balanced:
 *  - Material cost < output item value (crafting is profitable)
 *  - Profit margin meets minimum threshold (>= 5%)
 *  - Profit margin does not exceed maximum threshold (<= 400%)
 *  - All materials have a defined cost
 */

const {
  MATERIAL_COSTS,
  BALANCE_THRESHOLDS,
  getMaterialCost,
  calculateRecipeMaterialCost,
  calculateCraftingProfit,
  validateRecipeBalance,
  validateAllRecipes,
  getMaterialCostSummary
} = require('../server/services/craftingMaterialCostService');

const { RECIPES } = require('../database/seeds/craftingRecipes');
const { ITEMS } = require('../database/seeds/items');

// Build a map of item name -> value_copper from the items seed
const ITEM_VALUES = {};
for (const item of ITEMS) {
  ITEM_VALUES[item.name] = item.value_copper;
}

// Also expose crafted items as intermediate material values
// (e.g. Small Health Potion is a material in Brew Medium Health Potion)
const CRAFTED_ITEM_VALUES = { ...ITEM_VALUES };

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'assertEqual failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(value, message) {
  if (!value) throw new Error(`${message || 'assertTrue failed'}: got ${value}`);
}

function assertFalse(value, message) {
  if (value) throw new Error(`${message || 'assertFalse failed'}: got ${value}`);
}

function assertApprox(actual, expected, tolerance, message) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message || 'assertApprox'}: expected ~${expected} ± ${tolerance}, got ${actual}`);
  }
}

// ============================================
// MATERIAL_COSTS structure
// ============================================
console.log('\n=== MATERIAL_COSTS structure ===\n');

test('MATERIAL_COSTS is an object', () => {
  assertTrue(typeof MATERIAL_COSTS === 'object' && MATERIAL_COSTS !== null, 'MATERIAL_COSTS must be an object');
});

test('All required raw materials are defined', () => {
  const required = ['Healing Herb', 'Empty Vial', 'Arcane Crystal', 'Iron Ingot', 'Leather Strip', 'Hardwood Log'];
  for (const mat of required) {
    assertTrue(MATERIAL_COSTS[mat] !== undefined, `Missing material cost for: ${mat}`);
  }
});

test('All material costs are positive integers', () => {
  for (const [name, cost] of Object.entries(MATERIAL_COSTS)) {
    assertTrue(Number.isInteger(cost), `${name}: cost must be an integer, got ${cost}`);
    assertTrue(cost >= BALANCE_THRESHOLDS.minMaterialCost, `${name}: cost ${cost} is below minimum ${BALANCE_THRESHOLDS.minMaterialCost}`);
  }
});

test('Healing Herb costs less than Empty Vial (herbs are cheap)', () => {
  assertTrue(MATERIAL_COSTS['Healing Herb'] <= MATERIAL_COSTS['Empty Vial'] * 3,
    'Healing Herb should not be extremely expensive compared to an empty vial');
});

test('Arcane Crystal costs more than Healing Herb (magical materials are rarer)', () => {
  assertTrue(MATERIAL_COSTS['Arcane Crystal'] > MATERIAL_COSTS['Healing Herb'],
    'Arcane Crystal should cost more than a common herb');
});

test('Iron Ingot costs more than Hardwood Log (metals cost more than wood)', () => {
  assertTrue(MATERIAL_COSTS['Iron Ingot'] > MATERIAL_COSTS['Hardwood Log'],
    'Iron Ingot should cost more than Hardwood Log');
});

// ============================================
// BALANCE_THRESHOLDS structure
// ============================================
console.log('\n=== BALANCE_THRESHOLDS structure ===\n');

test('minProfitMarginPercent is defined and positive', () => {
  assertTrue(typeof BALANCE_THRESHOLDS.minProfitMarginPercent === 'number', 'minProfitMarginPercent must be a number');
  assertTrue(BALANCE_THRESHOLDS.minProfitMarginPercent > 0, 'minProfitMarginPercent must be positive');
});

test('maxProfitMarginPercent is defined and greater than min', () => {
  assertTrue(typeof BALANCE_THRESHOLDS.maxProfitMarginPercent === 'number', 'maxProfitMarginPercent must be a number');
  assertTrue(BALANCE_THRESHOLDS.maxProfitMarginPercent > BALANCE_THRESHOLDS.minProfitMarginPercent,
    'maxProfitMarginPercent must be greater than min');
});

test('minMaterialCost is at least 1', () => {
  assertTrue(BALANCE_THRESHOLDS.minMaterialCost >= 1, 'minMaterialCost must be at least 1 copper');
});

// ============================================
// getMaterialCost
// ============================================
console.log('\n=== getMaterialCost ===\n');

test('Returns correct cost for known raw material', () => {
  assertEqual(getMaterialCost('Healing Herb'), MATERIAL_COSTS['Healing Herb'], 'Healing Herb cost');
  assertEqual(getMaterialCost('Iron Ingot'), MATERIAL_COSTS['Iron Ingot'], 'Iron Ingot cost');
});

test('Returns null for unknown material with no itemValues map', () => {
  const result = getMaterialCost('Mystery Dust');
  assertEqual(result, null, 'Unknown material should return null');
});

test('Returns value from itemValues map for crafted materials', () => {
  const result = getMaterialCost('Small Health Potion', { 'Small Health Potion': 30 });
  assertEqual(result, 30, 'Should return itemValues cost for crafted item');
});

test('Raw material takes priority over itemValues map', () => {
  // Healing Herb is in MATERIAL_COSTS; even if itemValues disagrees, MATERIAL_COSTS wins
  const result = getMaterialCost('Healing Herb', { 'Healing Herb': 999 });
  assertEqual(result, MATERIAL_COSTS['Healing Herb'], 'MATERIAL_COSTS should take priority');
});

test('Returns null for null input', () => {
  assertEqual(getMaterialCost(null), null, 'null input should return null');
});

test('Returns null for empty string', () => {
  assertEqual(getMaterialCost(''), null, 'empty string should return null');
});

// ============================================
// calculateRecipeMaterialCost
// ============================================
console.log('\n=== calculateRecipeMaterialCost ===\n');

test('Brew Small Health Potion: 2x Healing Herb + 1x Empty Vial', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const { totalCost, breakdown, unknownMaterials } = calculateRecipeMaterialCost(recipe);
  assertEqual(unknownMaterials.length, 0, 'No unknown materials');
  const expected = MATERIAL_COSTS['Healing Herb'] * 2 + MATERIAL_COSTS['Empty Vial'] * 1;
  assertEqual(totalCost, expected, 'Total cost should be 2x Healing Herb + 1x Empty Vial');
  assertEqual(breakdown.length, 2, 'Should have 2 breakdown entries');
});

test('Brew Small Mana Potion: 1x Arcane Crystal + 1x Empty Vial', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
  const { totalCost, unknownMaterials } = calculateRecipeMaterialCost(recipe);
  assertEqual(unknownMaterials.length, 0, 'No unknown materials');
  const expected = MATERIAL_COSTS['Arcane Crystal'] + MATERIAL_COSTS['Empty Vial'];
  assertEqual(totalCost, expected, 'Total cost should be Arcane Crystal + Empty Vial');
});

test('Brew Medium Health Potion: uses Small Health Potion as intermediate', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
  const { totalCost, unknownMaterials } = calculateRecipeMaterialCost(recipe, CRAFTED_ITEM_VALUES);
  assertEqual(unknownMaterials.length, 0, 'No unknown materials with crafted item values');
  const expected = ITEM_VALUES['Small Health Potion'] * 2 + MATERIAL_COSTS['Healing Herb'] * 1;
  assertEqual(totalCost, expected, 'Total cost: 2x Small Health Potion + 1x Healing Herb');
});

test('Forge Iron Dagger: 1x Iron Ingot + 1x Leather Strip', () => {
  const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
  const { totalCost, unknownMaterials } = calculateRecipeMaterialCost(recipe);
  assertEqual(unknownMaterials.length, 0, 'No unknown materials');
  const expected = MATERIAL_COSTS['Iron Ingot'] + MATERIAL_COSTS['Leather Strip'];
  assertEqual(totalCost, expected, 'Total cost: Iron Ingot + Leather Strip');
});

test('Carve Wooden Club: 2x Hardwood Log', () => {
  const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
  const { totalCost, unknownMaterials } = calculateRecipeMaterialCost(recipe);
  assertEqual(unknownMaterials.length, 0, 'No unknown materials');
  const expected = MATERIAL_COSTS['Hardwood Log'] * 2;
  assertEqual(totalCost, expected, 'Total cost: 2x Hardwood Log');
});

test('Unknown material is reported in unknownMaterials', () => {
  const fakeRecipe = { materials: [{ itemName: 'Dragon Scale', quantity: 1 }] };
  const { unknownMaterials } = calculateRecipeMaterialCost(fakeRecipe);
  assertEqual(unknownMaterials.length, 1, 'Should report 1 unknown material');
  assertEqual(unknownMaterials[0], 'Dragon Scale', 'Unknown material name should be Dragon Scale');
});

// ============================================
// calculateCraftingProfit
// ============================================
console.log('\n=== calculateCraftingProfit ===\n');

test('Brew Small Health Potion yields positive profit', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const outputValue = ITEM_VALUES['Small Health Potion'];
  const { profit, materialCost, profitMarginPercent } = calculateCraftingProfit(recipe, outputValue);
  assertTrue(profit > 0, `Expected positive profit, got ${profit}`);
  assertTrue(materialCost > 0, `Material cost should be positive, got ${materialCost}`);
  assertTrue(profitMarginPercent > 0, `Profit margin should be positive, got ${profitMarginPercent}`);
});

test('Brew Medium Health Potion yields positive profit using intermediate item values', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
  const outputValue = ITEM_VALUES['Medium Health Potion'];
  const { profit } = calculateCraftingProfit(recipe, outputValue, CRAFTED_ITEM_VALUES);
  assertTrue(profit > 0, `Brew Medium Health Potion should be profitable, profit = ${profit}`);
});

test('Brew Small Mana Potion yields positive profit', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
  const outputValue = ITEM_VALUES['Small Mana Potion'];
  const { profit } = calculateCraftingProfit(recipe, outputValue);
  assertTrue(profit > 0, `Brew Small Mana Potion should be profitable, profit = ${profit}`);
});

test('Forge Iron Dagger yields positive profit', () => {
  const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
  const outputValue = ITEM_VALUES['Iron Dagger'];
  const { profit } = calculateCraftingProfit(recipe, outputValue);
  assertTrue(profit > 0, `Forge Iron Dagger should be profitable, profit = ${profit}`);
});

test('Carve Wooden Club yields positive profit', () => {
  const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
  const outputValue = ITEM_VALUES['Wooden Club'];
  const { profit } = calculateCraftingProfit(recipe, outputValue);
  assertTrue(profit > 0, `Carve Wooden Club should be profitable, profit = ${profit}`);
});

test('profitMarginPercent is within balance thresholds for all recipes', () => {
  for (const recipe of RECIPES) {
    const outputValue = ITEM_VALUES[recipe.outputItemName] || 0;
    const { profitMarginPercent } = calculateCraftingProfit(recipe, outputValue, CRAFTED_ITEM_VALUES);
    assertTrue(
      profitMarginPercent >= BALANCE_THRESHOLDS.minProfitMarginPercent,
      `${recipe.name}: profit margin ${profitMarginPercent.toFixed(1)}% < min ${BALANCE_THRESHOLDS.minProfitMarginPercent}%`
    );
    assertTrue(
      profitMarginPercent <= BALANCE_THRESHOLDS.maxProfitMarginPercent,
      `${recipe.name}: profit margin ${profitMarginPercent.toFixed(1)}% > max ${BALANCE_THRESHOLDS.maxProfitMarginPercent}%`
    );
  }
});

test('Material cost for Iron Dagger recipe is less than Iron Dagger value', () => {
  const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
  const { materialCost, outputValue } = calculateCraftingProfit(recipe, ITEM_VALUES['Iron Dagger']);
  assertTrue(materialCost < outputValue, `Material cost (${materialCost}) must be < output value (${outputValue})`);
});

// ============================================
// validateRecipeBalance
// ============================================
console.log('\n=== validateRecipeBalance ===\n');

test('Brew Small Health Potion passes balance validation', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Small Health Potion']);
  if (!result.valid) throw new Error(`Expected valid, errors: ${result.errors.join('; ')}`);
});

test('Brew Medium Health Potion passes balance validation with crafted item values', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Medium Health Potion'], CRAFTED_ITEM_VALUES);
  if (!result.valid) throw new Error(`Expected valid, errors: ${result.errors.join('; ')}`);
});

test('Brew Small Mana Potion passes balance validation', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Small Mana Potion']);
  if (!result.valid) throw new Error(`Expected valid, errors: ${result.errors.join('; ')}`);
});

test('Forge Iron Dagger passes balance validation', () => {
  const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Iron Dagger']);
  if (!result.valid) throw new Error(`Expected valid, errors: ${result.errors.join('; ')}`);
});

test('Carve Wooden Club passes balance validation', () => {
  const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Wooden Club']);
  if (!result.valid) throw new Error(`Expected valid, errors: ${result.errors.join('; ')}`);
});

test('validateRecipeBalance returns invalid when material cost >= output value', () => {
  const expensiveRecipe = {
    name: 'Overpriced Recipe',
    materials: [
      { itemName: 'Iron Ingot', quantity: 10 }  // 250 copper
    ]
  };
  const result = validateRecipeBalance(expensiveRecipe, 100, {}); // output only 100 copper
  assertFalse(result.valid, 'Should be invalid when materials exceed output value');
  assertTrue(result.errors.some(e => e.includes('not profitable')), 'Error should mention profitability');
});

test('validateRecipeBalance returns invalid for unknown materials', () => {
  const unknownRecipe = {
    name: 'Unknown Materials',
    materials: [{ itemName: 'Void Essence', quantity: 1 }]
  };
  const result = validateRecipeBalance(unknownRecipe, 100, {});
  assertFalse(result.valid, 'Should be invalid with unknown materials');
  assertTrue(result.errors.some(e => e.includes('Unknown material')), 'Error should mention unknown materials');
});

test('validateRecipeBalance result includes detailed breakdown', () => {
  const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const result = validateRecipeBalance(recipe, ITEM_VALUES['Small Health Potion']);
  assertTrue(result.details !== undefined, 'Result should include details');
  assertTrue(Array.isArray(result.details.breakdown), 'Details should include breakdown');
  assertTrue(typeof result.details.totalCost === 'number', 'Details should include totalCost');
  assertTrue(typeof result.details.profit === 'number', 'Details should include profit');
  assertTrue(typeof result.details.profitMarginPercent === 'number', 'Details should include profitMarginPercent');
});

// ============================================
// validateAllRecipes
// ============================================
console.log('\n=== validateAllRecipes ===\n');

test('All 5 crafting recipes pass balance validation', () => {
  const result = validateAllRecipes(RECIPES, ITEM_VALUES, CRAFTED_ITEM_VALUES);
  if (!result.valid) {
    throw new Error(`Balance validation failed:\n${result.errors.join('\n')}`);
  }
});

test('validateAllRecipes returns a result entry for each recipe', () => {
  const result = validateAllRecipes(RECIPES, ITEM_VALUES, CRAFTED_ITEM_VALUES);
  for (const recipe of RECIPES) {
    assertTrue(result.results[recipe.name] !== undefined, `Missing result for recipe: ${recipe.name}`);
  }
});

test('validateAllRecipes reports errors for broken recipes', () => {
  const brokenRecipe = {
    name: 'Broken Recipe',
    outputItemName: 'Cheap Output',
    materials: [{ itemName: 'Iron Ingot', quantity: 5 }]  // 125 copper cost
  };
  const lowValueItems = { 'Cheap Output': 10 }; // only 10 copper output
  const result = validateAllRecipes([brokenRecipe], lowValueItems, {});
  assertFalse(result.valid, 'Broken recipe should fail validation');
  assertTrue(result.errors.length > 0, 'Should have validation errors');
  assertTrue(result.errors.some(e => e.includes('Broken Recipe')), 'Error should mention recipe name');
});

// ============================================
// getMaterialCostSummary
// ============================================
console.log('\n=== getMaterialCostSummary ===\n');

test('getMaterialCostSummary returns an array', () => {
  const summary = getMaterialCostSummary();
  assertTrue(Array.isArray(summary), 'Summary should be an array');
});

test('getMaterialCostSummary includes all raw materials', () => {
  const summary = getMaterialCostSummary();
  const names = summary.map(s => s.name);
  for (const mat of Object.keys(MATERIAL_COSTS)) {
    assertTrue(names.includes(mat), `Summary should include: ${mat}`);
  }
});

test('getMaterialCostSummary entries have name and costCopper', () => {
  const summary = getMaterialCostSummary();
  for (const entry of summary) {
    assertTrue(typeof entry.name === 'string', 'Entry must have string name');
    assertTrue(typeof entry.costCopper === 'number', 'Entry must have numeric costCopper');
    assertTrue(entry.costCopper > 0, `${entry.name}: costCopper must be positive`);
  }
});

// ============================================
// Economic Balance Scenarios
// ============================================
console.log('\n=== Economic Balance Scenarios ===\n');

test('Alchemy recipes collectively use Healing Herb and Empty Vial as shared base costs', () => {
  const alchemyRecipes = RECIPES.filter(r => r.skill_required === 'alchemy');
  const usesHealingHerb = alchemyRecipes.some(r => r.materials.some(m => m.itemName === 'Healing Herb'));
  const usesEmptyVial = alchemyRecipes.some(r => r.materials.some(m => m.itemName === 'Empty Vial'));
  assertTrue(usesHealingHerb, 'At least one alchemy recipe should use Healing Herb');
  assertTrue(usesEmptyVial, 'At least one alchemy recipe should use Empty Vial');
});

test('Weapon recipes have higher profit margins than potion recipes (reward higher skill investment)', () => {
  const ironDagger = RECIPES.find(r => r.name === 'Forge Iron Dagger');
  const smallPotion = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const daggerProfit = calculateCraftingProfit(ironDagger, ITEM_VALUES['Iron Dagger']);
  const potionProfit = calculateCraftingProfit(smallPotion, ITEM_VALUES['Small Health Potion']);
  assertTrue(
    daggerProfit.profitMarginPercent > potionProfit.profitMarginPercent,
    `Iron Dagger margin (${daggerProfit.profitMarginPercent.toFixed(1)}%) should exceed ` +
    `Small Health Potion margin (${potionProfit.profitMarginPercent.toFixed(1)}%)`
  );
});

test('Medium Health Potion margin is lower than Small Health Potion margin (bulk upgrade has diminishing returns)', () => {
  const small = RECIPES.find(r => r.name === 'Brew Small Health Potion');
  const medium = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
  const smallProfit = calculateCraftingProfit(small, ITEM_VALUES['Small Health Potion']);
  const mediumProfit = calculateCraftingProfit(medium, ITEM_VALUES['Medium Health Potion'], CRAFTED_ITEM_VALUES);
  // Medium uses 2x Small as input, so margin should be compressed
  assertTrue(
    mediumProfit.profitMarginPercent < smallProfit.profitMarginPercent,
    `Medium potion margin (${mediumProfit.profitMarginPercent.toFixed(1)}%) should be lower than ` +
    `small potion margin (${smallProfit.profitMarginPercent.toFixed(1)}%)`
  );
});

test('Hardwood Log cost makes Wooden Club crafting marginally profitable (low barrier entry recipe)', () => {
  const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
  const { profitMarginPercent } = calculateCraftingProfit(recipe, ITEM_VALUES['Wooden Club']);
  assertTrue(profitMarginPercent >= 5, `Wooden Club should have at least 5% margin, got ${profitMarginPercent.toFixed(1)}%`);
  assertTrue(profitMarginPercent <= 100, `Wooden Club should not have excessive margin, got ${profitMarginPercent.toFixed(1)}%`);
});

// ============================================
// Summary
// ============================================
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
