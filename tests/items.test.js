/**
 * Items Seed Tests
 * Validates item definitions and helper functions without a DB connection.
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

const { ITEMS, VALID_TYPES, getItemByName, getItemsByType, seedItems } = require('../database/seeds/items');

async function runTests() {
  console.log('\nItems Seed Tests');
  console.log('================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('ITEMS is an array', () => {
    assertTrue(Array.isArray(ITEMS), 'ITEMS should be an array');
  });
  test('ITEMS contains exactly 20 items', () => {
    assertEqual(ITEMS.length, 20, `should have 20 items, got ${ITEMS.length}`);
  });
  test('VALID_TYPES is an array', () => {
    assertTrue(Array.isArray(VALID_TYPES), 'VALID_TYPES should be an array');
  });
  test('getItemByName is a function', () => {
    assertEqual(typeof getItemByName, 'function', 'getItemByName should be a function');
  });
  test('getItemsByType is a function', () => {
    assertEqual(typeof getItemsByType, 'function', 'getItemsByType should be a function');
  });
  test('seedItems is a function', () => {
    assertEqual(typeof seedItems, 'function', 'seedItems should be a function');
  });

  // --- Item data structure ---
  console.log('\nItem data structure');
  test('every item has a non-empty name', () => {
    for (const item of ITEMS) {
      if (!item.name || typeof item.name !== 'string' || !item.name.trim()) {
        throw new Error(`Item missing valid name: ${JSON.stringify(item)}`);
      }
    }
  });
  test('every item has a non-empty description (min 30 chars)', () => {
    for (const item of ITEMS) {
      if (!item.description || typeof item.description !== 'string' || item.description.trim().length < 30) {
        throw new Error(`Item "${item.name}" missing valid description`);
      }
    }
  });
  test('every item has a valid type', () => {
    for (const item of ITEMS) {
      if (!VALID_TYPES.includes(item.type)) {
        throw new Error(`Item "${item.name}" has invalid type: "${item.type}"`);
      }
    }
  });
  test('every item has a positive numeric weight', () => {
    for (const item of ITEMS) {
      if (typeof item.weight !== 'number' || item.weight <= 0) {
        throw new Error(`Item "${item.name}" weight should be a positive number, got: ${item.weight}`);
      }
    }
  });
  test('every item has a non-negative integer value_copper', () => {
    for (const item of ITEMS) {
      if (typeof item.value_copper !== 'number' || item.value_copper < 0 || !Number.isInteger(item.value_copper)) {
        throw new Error(`Item "${item.name}" value_copper should be a non-negative integer, got: ${item.value_copper}`);
      }
    }
  });
  test('every item has a stats object', () => {
    for (const item of ITEMS) {
      if (typeof item.stats !== 'object' || Array.isArray(item.stats) || item.stats === null) {
        throw new Error(`Item "${item.name}" stats should be a plain object`);
      }
    }
  });
  test('all item names are unique', () => {
    const names = ITEMS.map(i => i.name.toLowerCase());
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error('Duplicate item names found');
    }
  });

  // --- Type counts ---
  console.log('\nType counts');
  const weapons = ITEMS.filter(i => i.type === 'weapon');
  const armor = ITEMS.filter(i => i.type === 'armor');
  const consumables = ITEMS.filter(i => i.type === 'consumable');

  test('at least 5 weapons', () => {
    assertTrue(weapons.length >= 5, `should have at least 5 weapons, got ${weapons.length}`);
  });
  test('at least 5 armor pieces', () => {
    assertTrue(armor.length >= 5, `should have at least 5 armor pieces, got ${armor.length}`);
  });
  test('at least 4 consumables', () => {
    assertTrue(consumables.length >= 4, `should have at least 4 consumables, got ${consumables.length}`);
  });

  // --- Weapon stats ---
  console.log('\nWeapon stats');
  test('all weapons have damage_min and damage_max', () => {
    for (const item of weapons) {
      if (typeof item.stats.damage_min !== 'number' || typeof item.stats.damage_max !== 'number') {
        throw new Error(`Weapon "${item.name}" missing damage_min or damage_max`);
      }
    }
  });
  test('all weapons have damage_min <= damage_max', () => {
    for (const item of weapons) {
      if (item.stats.damage_min > item.stats.damage_max) {
        throw new Error(`Weapon "${item.name}" damage_min > damage_max`);
      }
    }
  });
  test('all weapons have positive speed', () => {
    for (const item of weapons) {
      if (typeof item.stats.speed !== 'number' || item.stats.speed <= 0) {
        throw new Error(`Weapon "${item.name}" should have positive speed`);
      }
    }
  });
  test('all weapons have a required_strength stat', () => {
    for (const item of weapons) {
      if (typeof item.stats.required_strength !== 'number') {
        throw new Error(`Weapon "${item.name}" missing required_strength`);
      }
    }
  });

  // --- Armor stats ---
  console.log('\nArmor stats');
  test('all armor pieces have a numeric defense', () => {
    for (const item of armor) {
      if (typeof item.stats.defense !== 'number' || item.stats.defense < 0) {
        throw new Error(`Armor "${item.name}" should have a non-negative numeric defense`);
      }
    }
  });
  test('all armor pieces have a slot', () => {
    for (const item of armor) {
      if (!item.stats.slot || typeof item.stats.slot !== 'string') {
        throw new Error(`Armor "${item.name}" missing slot`);
      }
    }
  });
  test('all armor pieces have a type (light/medium/heavy)', () => {
    const validArmorTypes = ['light', 'medium', 'heavy'];
    for (const item of armor) {
      if (!validArmorTypes.includes(item.stats.type)) {
        throw new Error(`Armor "${item.name}" has invalid armor type: "${item.stats.type}"`);
      }
    }
  });

  // --- Consumable stats ---
  console.log('\nConsumable stats');
  test('all consumables have an effect string', () => {
    for (const item of consumables) {
      if (!item.stats.effect || typeof item.stats.effect !== 'string') {
        throw new Error(`Consumable "${item.name}" missing effect`);
      }
    }
  });
  test('all consumables have a numeric amount', () => {
    for (const item of consumables) {
      if (typeof item.stats.amount !== 'number') {
        throw new Error(`Consumable "${item.name}" missing numeric amount`);
      }
    }
  });

  // --- Specific item checks ---
  console.log('\nSpecific items');
  const rustySword = ITEMS.find(i => i.name === 'Rusty Sword');
  test('Rusty Sword exists', () => {
    assertTrue(rustySword !== undefined, 'Rusty Sword should exist');
  });
  test('Rusty Sword is a weapon', () => {
    assertEqual(rustySword.type, 'weapon', 'Rusty Sword should be type weapon');
  });

  const smallHealthPotion = ITEMS.find(i => i.name === 'Small Health Potion');
  test('Small Health Potion exists', () => {
    assertTrue(smallHealthPotion !== undefined, 'Small Health Potion should exist');
  });
  test('Small Health Potion has heal effect', () => {
    assertEqual(smallHealthPotion.stats.effect, 'heal', 'Small Health Potion effect should be heal');
  });

  const mediumHealthPotion = ITEMS.find(i => i.name === 'Medium Health Potion');
  test('Medium Health Potion heals more than Small Health Potion', () => {
    assertTrue(
      mediumHealthPotion.stats.amount > smallHealthPotion.stats.amount,
      'Medium Health Potion should heal more than Small'
    );
  });

  const leatherTunic = ITEMS.find(i => i.name === 'Leather Tunic');
  test('Leather Tunic exists', () => {
    assertTrue(leatherTunic !== undefined, 'Leather Tunic should exist');
  });
  test('Leather Tunic is light armor', () => {
    assertEqual(leatherTunic.stats.type, 'light', 'Leather Tunic should be light armor');
  });

  const ironChainmail = ITEMS.find(i => i.name === 'Iron Chainmail');
  test('Iron Chainmail has higher defense than Leather Tunic', () => {
    assertTrue(
      ironChainmail.stats.defense > leatherTunic.stats.defense,
      'Iron Chainmail should have higher defense than Leather Tunic'
    );
  });

  const antidote = ITEMS.find(i => i.name === 'Antidote');
  test('Antidote exists', () => {
    assertTrue(antidote !== undefined, 'Antidote should exist');
  });
  test('Antidote cures poison', () => {
    assertEqual(antidote.stats.effect, 'cure_poison', 'Antidote effect should be cure_poison');
  });

  // --- getItemByName ---
  console.log('\ngetItemByName');
  test('getItemByName returns Rusty Sword by exact name', () => {
    const result = getItemByName('Rusty Sword');
    assertTrue(result !== null, 'should find Rusty Sword');
    assertEqual(result.name, 'Rusty Sword', 'should return Rusty Sword');
  });
  test('getItemByName is case-insensitive', () => {
    const result = getItemByName('iron dagger');
    assertTrue(result !== null, 'should find Iron Dagger case-insensitively');
    assertEqual(result.name, 'Iron Dagger', 'name should be Iron Dagger');
  });
  test('getItemByName trims whitespace', () => {
    const result = getItemByName('  Bread  ');
    assertTrue(result !== null, 'should find Bread with whitespace');
  });
  test('getItemByName returns null for unknown item', () => {
    assertNull(getItemByName('Excalibur'), 'should return null for unknown item');
  });
  test('getItemByName returns null for empty string', () => {
    assertNull(getItemByName(''), 'should return null for empty string');
  });
  test('getItemByName returns null for null input', () => {
    assertNull(getItemByName(null), 'should return null for null input');
  });
  test('getItemByName returns null for non-string input', () => {
    assertNull(getItemByName(42), 'should return null for number input');
  });

  // --- getItemsByType ---
  console.log('\ngetItemsByType');
  test('getItemsByType("weapon") returns only weapons', () => {
    const result = getItemsByType('weapon');
    assertTrue(result.length > 0, 'should return weapons');
    for (const item of result) {
      assertEqual(item.type, 'weapon', `all results should be weapons, got ${item.type}`);
    }
  });
  test('getItemsByType("armor") returns only armor', () => {
    const result = getItemsByType('armor');
    assertTrue(result.length > 0, 'should return armor');
    for (const item of result) {
      assertEqual(item.type, 'armor', `all results should be armor, got ${item.type}`);
    }
  });
  test('getItemsByType("consumable") returns only consumables', () => {
    const result = getItemsByType('consumable');
    assertTrue(result.length > 0, 'should return consumables');
    for (const item of result) {
      assertEqual(item.type, 'consumable', `all results should be consumables, got ${item.type}`);
    }
  });
  test('getItemsByType returns empty array for unknown type', () => {
    const result = getItemsByType('potion');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });
  test('getItemsByType returns empty array for null input', () => {
    const result = getItemsByType(null);
    assertEqual(result.length, 0, 'should return empty array for null input');
  });

  // --- seedItems mock DB ---
  console.log('\nseedItems mock DB');
  test('seedItems calls db.query for each item', async () => {
    const calls = [];
    const mockDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedItems(mockDb);
    assertEqual(calls.length, ITEMS.length, `should call db.query ${ITEMS.length} times`);
    assertEqual(result.total, ITEMS.length, 'total should equal number of items');
    assertEqual(result.inserted, ITEMS.length, 'all rows should be inserted in fresh DB');
    assertEqual(result.updated, 0, 'no rows should be updated in fresh DB');
  });

  test('seedItems counts updated rows (affectedRows === 2)', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedItems(mockDb);
    assertEqual(result.updated, ITEMS.length, 'all rows should be updated');
    assertEqual(result.inserted, 0, 'no rows should be inserted');
  });

  test('seedItems passes JSON-stringified stats to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedItems(mockDb);
    const statsArg = capturedParams[5];
    const parsed = JSON.parse(statsArg);
    assertTrue(typeof parsed === 'object' && !Array.isArray(parsed), 'stats param should be valid JSON object');
  });

  test('seedItems SQL includes ON DUPLICATE KEY UPDATE', async () => {
    let capturedSql = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedSql) capturedSql = sql;
        return { affectedRows: 1 };
      }
    };
    await seedItems(mockDb);
    assertTrue(capturedSql.includes('ON DUPLICATE KEY UPDATE'), 'SQL should include ON DUPLICATE KEY UPDATE');
  });

  // --- Summary ---
  console.log(`\n=== Results: ${testsPassed} passed, ${testsFailed} failed ===\n`);
  if (testsFailed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
