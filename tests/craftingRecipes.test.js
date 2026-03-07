/**
 * Crafting Recipes Seed Tests
 * Validates recipe definitions and helper functions without a DB connection.
 */

let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy value but got "${value}"`);
  }
}

function assertNull(value, message) {
  if (value !== null) {
    throw new Error(`${message}: expected null but got "${JSON.stringify(value)}"`);
  }
}

const {
  RECIPES,
  getRecipeByName,
  getRecipesBySkill,
  seedRecipes
} = require('../database/seeds/craftingRecipes');

async function runTests() {
  console.log('\nCrafting Recipes Seed Tests');
  console.log('===========================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('RECIPES is an array', () => {
    assertTrue(Array.isArray(RECIPES), 'RECIPES should be an array');
  });
  test('RECIPES contains exactly 5 recipes', () => {
    assertEqual(RECIPES.length, 5, `should have 5 recipes, got ${RECIPES.length}`);
  });
  test('getRecipeByName is a function', () => {
    assertEqual(typeof getRecipeByName, 'function', 'getRecipeByName should be a function');
  });
  test('getRecipesBySkill is a function', () => {
    assertEqual(typeof getRecipesBySkill, 'function', 'getRecipesBySkill should be a function');
  });
  test('seedRecipes is a function', () => {
    assertEqual(typeof seedRecipes, 'function', 'seedRecipes should be a function');
  });

  // --- Recipe data structure ---
  console.log('\nRecipe data structure');
  test('every recipe has a non-empty name', () => {
    for (const recipe of RECIPES) {
      if (!recipe.name || typeof recipe.name !== 'string' || !recipe.name.trim()) {
        throw new Error(`Recipe missing valid name: ${JSON.stringify(recipe)}`);
      }
    }
  });
  test('every recipe has a non-empty skill_required', () => {
    for (const recipe of RECIPES) {
      if (!recipe.skill_required || typeof recipe.skill_required !== 'string') {
        throw new Error(`Recipe "${recipe.name}" missing skill_required`);
      }
    }
  });
  test('every recipe has a non-empty outputItemName', () => {
    for (const recipe of RECIPES) {
      if (!recipe.outputItemName || typeof recipe.outputItemName !== 'string') {
        throw new Error(`Recipe "${recipe.name}" missing outputItemName`);
      }
    }
  });
  test('every recipe has output_quantity >= 1', () => {
    for (const recipe of RECIPES) {
      if (!Number.isInteger(recipe.output_quantity) || recipe.output_quantity < 1) {
        throw new Error(`Recipe "${recipe.name}" has invalid output_quantity: ${recipe.output_quantity}`);
      }
    }
  });
  test('every recipe has a materials array', () => {
    for (const recipe of RECIPES) {
      if (!Array.isArray(recipe.materials)) {
        throw new Error(`Recipe "${recipe.name}" materials should be an array`);
      }
    }
  });
  test('every recipe has at least one material', () => {
    for (const recipe of RECIPES) {
      if (recipe.materials.length < 1) {
        throw new Error(`Recipe "${recipe.name}" should have at least one material`);
      }
    }
  });
  test('every material has itemName and quantity', () => {
    for (const recipe of RECIPES) {
      for (const mat of recipe.materials) {
        if (!mat.itemName || typeof mat.itemName !== 'string') {
          throw new Error(`Recipe "${recipe.name}" material missing itemName`);
        }
        if (!Number.isInteger(mat.quantity) || mat.quantity < 1) {
          throw new Error(`Recipe "${recipe.name}" material "${mat.itemName}" has invalid quantity: ${mat.quantity}`);
        }
      }
    }
  });
  test('every recipe has a description', () => {
    for (const recipe of RECIPES) {
      if (!recipe.description || typeof recipe.description !== 'string' || !recipe.description.trim()) {
        throw new Error(`Recipe "${recipe.name}" missing description`);
      }
    }
  });
  test('every recipe has a skill_level_required >= 1', () => {
    for (const recipe of RECIPES) {
      if (!Number.isInteger(recipe.skill_level_required) || recipe.skill_level_required < 1) {
        throw new Error(`Recipe "${recipe.name}" has invalid skill_level_required: ${recipe.skill_level_required}`);
      }
    }
  });
  test('all recipe names are unique', () => {
    const names = RECIPES.map(r => r.name);
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error(`Duplicate recipe names found`);
    }
  });

  // --- Potion recipes ---
  console.log('\nPotion recipes');
  test('3 alchemy recipes exist', () => {
    const alchemy = RECIPES.filter(r => r.skill_required === 'alchemy');
    assertEqual(alchemy.length, 3, `should have 3 alchemy recipes, got ${alchemy.length}`);
  });
  test('Brew Small Health Potion exists', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    assertTrue(!!recipe, 'Brew Small Health Potion should exist');
  });
  test('Brew Small Health Potion outputs Small Health Potion', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    assertEqual(recipe.outputItemName, 'Small Health Potion', 'output should be Small Health Potion');
  });
  test('Brew Small Health Potion requires alchemy skill level 1', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    assertEqual(recipe.skill_level_required, 1, 'should require skill level 1');
  });
  test('Brew Small Health Potion has Healing Herb as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    const herb = recipe.materials.find(m => m.itemName === 'Healing Herb');
    assertTrue(!!herb, 'should require Healing Herb');
    assertTrue(herb.quantity >= 1, 'Healing Herb quantity should be >= 1');
  });
  test('Brew Small Health Potion has Empty Vial as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    const vial = recipe.materials.find(m => m.itemName === 'Empty Vial');
    assertTrue(!!vial, 'should require Empty Vial');
  });
  test('Brew Medium Health Potion exists', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
    assertTrue(!!recipe, 'Brew Medium Health Potion should exist');
  });
  test('Brew Medium Health Potion outputs Medium Health Potion', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
    assertEqual(recipe.outputItemName, 'Medium Health Potion', 'output should be Medium Health Potion');
  });
  test('Brew Medium Health Potion requires higher skill than Small Health Potion', () => {
    const small = RECIPES.find(r => r.name === 'Brew Small Health Potion');
    const medium = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
    assertTrue(medium.skill_level_required > small.skill_level_required,
      'medium potion should require higher skill level than small');
  });
  test('Brew Medium Health Potion uses Small Health Potion as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Medium Health Potion');
    const potion = recipe.materials.find(m => m.itemName === 'Small Health Potion');
    assertTrue(!!potion, 'should require Small Health Potion as material');
    assertTrue(potion.quantity >= 2, 'Small Health Potion quantity should be >= 2');
  });
  test('Brew Small Mana Potion exists', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
    assertTrue(!!recipe, 'Brew Small Mana Potion should exist');
  });
  test('Brew Small Mana Potion outputs Small Mana Potion', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
    assertEqual(recipe.outputItemName, 'Small Mana Potion', 'output should be Small Mana Potion');
  });
  test('Brew Small Mana Potion has Arcane Crystal as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Brew Small Mana Potion');
    const crystal = recipe.materials.find(m => m.itemName === 'Arcane Crystal');
    assertTrue(!!crystal, 'should require Arcane Crystal');
  });

  // --- Weapon recipes ---
  console.log('\nWeapon recipes');
  test('1 blacksmithing recipe exists', () => {
    const smith = RECIPES.filter(r => r.skill_required === 'blacksmithing');
    assertEqual(smith.length, 1, `should have 1 blacksmithing recipe, got ${smith.length}`);
  });
  test('1 woodworking recipe exists', () => {
    const wood = RECIPES.filter(r => r.skill_required === 'woodworking');
    assertEqual(wood.length, 1, `should have 1 woodworking recipe, got ${wood.length}`);
  });
  test('Forge Iron Dagger exists', () => {
    const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
    assertTrue(!!recipe, 'Forge Iron Dagger should exist');
  });
  test('Forge Iron Dagger outputs Iron Dagger', () => {
    const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
    assertEqual(recipe.outputItemName, 'Iron Dagger', 'output should be Iron Dagger');
  });
  test('Forge Iron Dagger requires blacksmithing skill', () => {
    const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
    assertEqual(recipe.skill_required, 'blacksmithing', 'should require blacksmithing');
  });
  test('Forge Iron Dagger requires Iron Ingot as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
    const ingot = recipe.materials.find(m => m.itemName === 'Iron Ingot');
    assertTrue(!!ingot, 'should require Iron Ingot');
  });
  test('Forge Iron Dagger requires Leather Strip as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Forge Iron Dagger');
    const leather = recipe.materials.find(m => m.itemName === 'Leather Strip');
    assertTrue(!!leather, 'should require Leather Strip');
  });
  test('Carve Wooden Club exists', () => {
    const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
    assertTrue(!!recipe, 'Carve Wooden Club should exist');
  });
  test('Carve Wooden Club outputs Wooden Club', () => {
    const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
    assertEqual(recipe.outputItemName, 'Wooden Club', 'output should be Wooden Club');
  });
  test('Carve Wooden Club requires woodworking skill', () => {
    const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
    assertEqual(recipe.skill_required, 'woodworking', 'should require woodworking');
  });
  test('Carve Wooden Club requires Hardwood Log as a material', () => {
    const recipe = RECIPES.find(r => r.name === 'Carve Wooden Club');
    const log = recipe.materials.find(m => m.itemName === 'Hardwood Log');
    assertTrue(!!log, 'should require Hardwood Log');
    assertTrue(log.quantity >= 2, 'Hardwood Log quantity should be >= 2');
  });

  // --- getRecipeByName ---
  console.log('\ngetRecipeByName');
  test('returns recipe by exact name', () => {
    const recipe = getRecipeByName('Brew Small Health Potion');
    assertTrue(!!recipe, 'should return recipe');
    assertEqual(recipe.name, 'Brew Small Health Potion', 'name should match');
  });
  test('returns recipe case-insensitively', () => {
    const recipe = getRecipeByName('brew small health potion');
    assertTrue(!!recipe, 'should return recipe case-insensitively');
  });
  test('returns recipe trimming whitespace', () => {
    const recipe = getRecipeByName('  Forge Iron Dagger  ');
    assertTrue(!!recipe, 'should return recipe with surrounding whitespace');
  });
  test('returns null for unknown recipe name', () => {
    const recipe = getRecipeByName('Super Magic Potion');
    assertNull(recipe, 'should return null for unknown name');
  });
  test('returns null for empty string', () => {
    const recipe = getRecipeByName('');
    assertNull(recipe, 'should return null for empty string');
  });
  test('returns null for null input', () => {
    const recipe = getRecipeByName(null);
    assertNull(recipe, 'should return null for null input');
  });

  // --- getRecipesBySkill ---
  console.log('\ngetRecipesBySkill');
  test('returns all alchemy recipes', () => {
    const recipes = getRecipesBySkill('alchemy');
    assertEqual(recipes.length, 3, `should return 3 alchemy recipes, got ${recipes.length}`);
  });
  test('returns blacksmithing recipes', () => {
    const recipes = getRecipesBySkill('blacksmithing');
    assertEqual(recipes.length, 1, `should return 1 blacksmithing recipe, got ${recipes.length}`);
  });
  test('returns woodworking recipes', () => {
    const recipes = getRecipesBySkill('woodworking');
    assertEqual(recipes.length, 1, `should return 1 woodworking recipe, got ${recipes.length}`);
  });
  test('returns empty array for unknown skill', () => {
    const recipes = getRecipesBySkill('cooking');
    assertTrue(Array.isArray(recipes), 'should return array');
    assertEqual(recipes.length, 0, 'should return empty array for unknown skill');
  });
  test('returns empty array for empty string', () => {
    const recipes = getRecipesBySkill('');
    assertEqual(recipes.length, 0, 'should return empty array for empty string');
  });
  test('returns empty array for null', () => {
    const recipes = getRecipesBySkill(null);
    assertTrue(Array.isArray(recipes), 'should return array');
    assertEqual(recipes.length, 0, 'should return empty array for null');
  });

  // --- seedRecipes mock DB ---
  console.log('\nseedRecipes (mock DB)');
  await testAsync('seedRecipes inserts all 5 recipes with empty itemIdMap', async () => {
    const queries = [];
    const mockDb = {
      query: async (sql, params) => {
        queries.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedRecipes(mockDb, {});
    assertEqual(result.total, 5, `total should be 5, got ${result.total}`);
    assertEqual(result.inserted, 5, `inserted should be 5, got ${result.inserted}`);
    assertEqual(result.updated, 0, `updated should be 0, got ${result.updated}`);
    assertEqual(queries.length, 5, `should execute 5 queries, got ${queries.length}`);
  });
  await testAsync('seedRecipes uses output_item_id 1 when itemIdMap is empty', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedRecipes(mockDb, {});
    for (const params of insertedParams) {
      assertEqual(params[3], 1, `output_item_id should default to 1 when not in map`);
    }
  });
  await testAsync('seedRecipes resolves output_item_id from itemIdMap', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const itemIdMap = {
      'Small Health Potion': 13,
      'Medium Health Potion': 14,
      'Small Mana Potion': 15,
      'Iron Dagger': 3,
      'Wooden Club': 2
    };
    await seedRecipes(mockDb, itemIdMap);
    // Recipe order: Small HP, Medium HP, Small MP, Iron Dagger, Wooden Club
    assertEqual(insertedParams[0][3], 13, 'Small Health Potion output_item_id should be 13');
    assertEqual(insertedParams[1][3], 14, 'Medium Health Potion output_item_id should be 14');
    assertEqual(insertedParams[2][3], 15, 'Small Mana Potion output_item_id should be 15');
    assertEqual(insertedParams[3][3], 3, 'Iron Dagger output_item_id should be 3');
    assertEqual(insertedParams[4][3], 2, 'Wooden Club output_item_id should be 2');
  });
  await testAsync('seedRecipes resolves material itemIds from itemIdMap', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const itemIdMap = {
      'Small Health Potion': 13,
      'Healing Herb': 99,
      'Empty Vial': 100
    };
    await seedRecipes(mockDb, itemIdMap);
    // First recipe: Brew Small Health Potion
    const materialsJson = insertedParams[0][2];
    const materials = JSON.parse(materialsJson);
    const herb = materials.find(m => m.itemName === 'Healing Herb');
    const vial = materials.find(m => m.itemName === 'Empty Vial');
    assertTrue(!!herb, 'Healing Herb should be in materials');
    assertEqual(herb.itemId, 99, 'Healing Herb itemId should be 99');
    assertTrue(!!vial, 'Empty Vial should be in materials');
    assertEqual(vial.itemId, 100, 'Empty Vial itemId should be 100');
  });
  await testAsync('seedRecipes sets null itemId for materials not in itemIdMap', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedRecipes(mockDb, {});
    const materialsJson = insertedParams[0][2];
    const materials = JSON.parse(materialsJson);
    for (const mat of materials) {
      assertNull(mat.itemId, `itemId should be null when not in map for ${mat.itemName}`);
    }
  });
  await testAsync('seedRecipes counts updated rows when affectedRows is 2', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedRecipes(mockDb, {});
    assertEqual(result.updated, 5, `updated should be 5, got ${result.updated}`);
    assertEqual(result.inserted, 0, `inserted should be 0, got ${result.inserted}`);
  });
  await testAsync('seedRecipes stores correct recipe name as first param', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedRecipes(mockDb, {});
    const expectedNames = [
      'Brew Small Health Potion',
      'Brew Medium Health Potion',
      'Brew Small Mana Potion',
      'Forge Iron Dagger',
      'Carve Wooden Club'
    ];
    for (let i = 0; i < expectedNames.length; i++) {
      assertEqual(insertedParams[i][0], expectedNames[i],
        `Recipe ${i} name should be "${expectedNames[i]}"`);
    }
  });
  await testAsync('seedRecipes stores correct skill_required as second param', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedRecipes(mockDb, {});
    assertEqual(insertedParams[0][1], 'alchemy', 'Small Health Potion should require alchemy');
    assertEqual(insertedParams[1][1], 'alchemy', 'Medium Health Potion should require alchemy');
    assertEqual(insertedParams[2][1], 'alchemy', 'Small Mana Potion should require alchemy');
    assertEqual(insertedParams[3][1], 'blacksmithing', 'Iron Dagger should require blacksmithing');
    assertEqual(insertedParams[4][1], 'woodworking', 'Wooden Club should require woodworking');
  });
  await testAsync('seedRecipes stores output_quantity as 1 for all recipes', async () => {
    const insertedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        insertedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedRecipes(mockDb, {});
    for (const params of insertedParams) {
      assertEqual(params[4], 1, 'output_quantity should be 1 for all recipes');
    }
  });

  // --- Summary ---
  console.log(`\n${'='.repeat(40)}`);
  console.log(`Tests passed: ${testsPassed}`);
  console.log(`Tests failed: ${testsFailed}`);

  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    for (const result of testResults.filter(r => !r.passed)) {
      console.log(`  - ${result.name}: ${result.error}`);
    }
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
