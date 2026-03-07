/**
 * Basic Enemies Seed Tests
 * Validates enemy definitions and helper functions without a DB connection.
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

const { ENEMIES, VALID_ENEMY_TYPES, getEnemyByName, getEnemiesByType, seedEnemies } = require('../database/seeds/enemies');

async function runTests() {
  console.log('\nBasic Enemies Seed Tests');
  console.log('========================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('ENEMIES is an array', () => {
    assertTrue(Array.isArray(ENEMIES), 'ENEMIES should be an array');
  });
  test('ENEMIES contains exactly 10 enemies', () => {
    assertEqual(ENEMIES.length, 10, `should have 10 enemies, got ${ENEMIES.length}`);
  });
  test('VALID_ENEMY_TYPES is an array', () => {
    assertTrue(Array.isArray(VALID_ENEMY_TYPES), 'VALID_ENEMY_TYPES should be an array');
  });
  test('VALID_ENEMY_TYPES includes beast, humanoid, undead', () => {
    assertTrue(VALID_ENEMY_TYPES.includes('beast'), 'should include beast');
    assertTrue(VALID_ENEMY_TYPES.includes('humanoid'), 'should include humanoid');
    assertTrue(VALID_ENEMY_TYPES.includes('undead'), 'should include undead');
  });
  test('getEnemyByName is a function', () => {
    assertEqual(typeof getEnemyByName, 'function', 'getEnemyByName should be a function');
  });
  test('getEnemiesByType is a function', () => {
    assertEqual(typeof getEnemiesByType, 'function', 'getEnemiesByType should be a function');
  });
  test('seedEnemies is a function', () => {
    assertEqual(typeof seedEnemies, 'function', 'seedEnemies should be a function');
  });

  // --- Enemy data structure ---
  console.log('\nEnemy data structure');
  test('every enemy has a non-empty name', () => {
    for (const enemy of ENEMIES) {
      if (!enemy.name || typeof enemy.name !== 'string' || !enemy.name.trim()) {
        throw new Error(`Enemy missing valid name: ${JSON.stringify(enemy)}`);
      }
    }
  });
  test('every enemy has a description (min 40 chars)', () => {
    for (const enemy of ENEMIES) {
      if (!enemy.description || typeof enemy.description !== 'string' || enemy.description.trim().length < 40) {
        throw new Error(`Enemy "${enemy.name}" missing valid description`);
      }
    }
  });
  test('every enemy has a valid enemy_type', () => {
    for (const enemy of ENEMIES) {
      if (!VALID_ENEMY_TYPES.includes(enemy.enemy_type)) {
        throw new Error(`Enemy "${enemy.name}" has invalid type: "${enemy.enemy_type}"`);
      }
    }
  });
  test('all enemy names are unique', () => {
    const names = ENEMIES.map(e => e.name.toLowerCase());
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error('Duplicate enemy names found');
    }
  });
  test('every enemy has is_hostile set to true', () => {
    for (const enemy of ENEMIES) {
      if (enemy.is_hostile !== true) {
        throw new Error(`Enemy "${enemy.name}" is_hostile should be true`);
      }
    }
  });
  test('every enemy has a location_hint string', () => {
    for (const enemy of ENEMIES) {
      if (!enemy.location_hint || typeof enemy.location_hint !== 'string' || !enemy.location_hint.trim()) {
        throw new Error(`Enemy "${enemy.name}" missing location_hint`);
      }
    }
  });

  // --- Combat stats ---
  console.log('\nCombat stats');
  test('every enemy has a combatStats object', () => {
    for (const enemy of ENEMIES) {
      if (!enemy.combatStats || typeof enemy.combatStats !== 'object' || Array.isArray(enemy.combatStats)) {
        throw new Error(`Enemy "${enemy.name}" missing combatStats object`);
      }
    }
  });
  test('every enemy combatStats has health > 0', () => {
    for (const enemy of ENEMIES) {
      if (!Number.isInteger(enemy.combatStats.health) || enemy.combatStats.health <= 0) {
        throw new Error(`Enemy "${enemy.name}" combatStats.health must be a positive integer`);
      }
    }
  });
  test('every enemy combatStats.health equals maxHealth', () => {
    for (const enemy of ENEMIES) {
      if (enemy.combatStats.health !== enemy.combatStats.maxHealth) {
        throw new Error(`Enemy "${enemy.name}" health (${enemy.combatStats.health}) should equal maxHealth (${enemy.combatStats.maxHealth})`);
      }
    }
  });
  test('every enemy combatStats has attack > 0', () => {
    for (const enemy of ENEMIES) {
      if (!Number.isInteger(enemy.combatStats.attack) || enemy.combatStats.attack <= 0) {
        throw new Error(`Enemy "${enemy.name}" combatStats.attack must be a positive integer`);
      }
    }
  });
  test('every enemy combatStats has defense >= 0', () => {
    for (const enemy of ENEMIES) {
      if (!Number.isInteger(enemy.combatStats.defense) || enemy.combatStats.defense < 0) {
        throw new Error(`Enemy "${enemy.name}" combatStats.defense must be a non-negative integer`);
      }
    }
  });
  test('every enemy combatStats has speed > 0', () => {
    for (const enemy of ENEMIES) {
      if (!Number.isInteger(enemy.combatStats.speed) || enemy.combatStats.speed <= 0) {
        throw new Error(`Enemy "${enemy.name}" combatStats.speed must be a positive integer`);
      }
    }
  });

  // --- XP and currency rewards ---
  console.log('\nRewards');
  test('every enemy has a positive experience_reward', () => {
    for (const enemy of ENEMIES) {
      if (!Number.isInteger(enemy.experience_reward) || enemy.experience_reward <= 0) {
        throw new Error(`Enemy "${enemy.name}" experience_reward must be a positive integer`);
      }
    }
  });
  test('every enemy has a currency_reward with min and max', () => {
    for (const enemy of ENEMIES) {
      const { currency_reward } = enemy;
      if (!currency_reward || typeof currency_reward !== 'object') {
        throw new Error(`Enemy "${enemy.name}" currency_reward must be an object`);
      }
      if (typeof currency_reward.min !== 'number' || currency_reward.min < 0) {
        throw new Error(`Enemy "${enemy.name}" currency_reward.min must be a non-negative number`);
      }
      if (typeof currency_reward.max !== 'number' || currency_reward.max < 0) {
        throw new Error(`Enemy "${enemy.name}" currency_reward.max must be a non-negative number`);
      }
      if (currency_reward.max < currency_reward.min) {
        throw new Error(`Enemy "${enemy.name}" currency_reward.max must be >= min`);
      }
    }
  });

  // --- Loot tables ---
  console.log('\nLoot tables');
  test('every enemy has a loot_table array', () => {
    for (const enemy of ENEMIES) {
      if (!Array.isArray(enemy.loot_table)) {
        throw new Error(`Enemy "${enemy.name}" loot_table must be an array`);
      }
    }
  });
  test('every loot entry has a non-empty itemName', () => {
    for (const enemy of ENEMIES) {
      for (const entry of enemy.loot_table) {
        if (!entry.itemName || typeof entry.itemName !== 'string' || !entry.itemName.trim()) {
          throw new Error(`Enemy "${enemy.name}" loot entry missing itemName`);
        }
      }
    }
  });
  test('every loot entry has dropChance between 1 and 100', () => {
    for (const enemy of ENEMIES) {
      for (const entry of enemy.loot_table) {
        if (typeof entry.dropChance !== 'number' || entry.dropChance < 1 || entry.dropChance > 100) {
          throw new Error(`Enemy "${enemy.name}" loot entry "${entry.itemName}" dropChance must be 1-100`);
        }
      }
    }
  });
  test('every loot entry has positive minQty and maxQty', () => {
    for (const enemy of ENEMIES) {
      for (const entry of enemy.loot_table) {
        if (!Number.isInteger(entry.minQty) || entry.minQty <= 0) {
          throw new Error(`Enemy "${enemy.name}" loot entry "${entry.itemName}" minQty must be a positive integer`);
        }
        if (!Number.isInteger(entry.maxQty) || entry.maxQty <= 0) {
          throw new Error(`Enemy "${enemy.name}" loot entry "${entry.itemName}" maxQty must be a positive integer`);
        }
        if (entry.maxQty < entry.minQty) {
          throw new Error(`Enemy "${enemy.name}" loot entry "${entry.itemName}" maxQty must be >= minQty`);
        }
      }
    }
  });

  // --- Enemy type counts ---
  console.log('\nEnemy type counts');
  const beasts = ENEMIES.filter(e => e.enemy_type === 'beast');
  const humanoids = ENEMIES.filter(e => e.enemy_type === 'humanoid');
  const undead = ENEMIES.filter(e => e.enemy_type === 'undead');

  test('at least 3 beast enemies', () => {
    assertTrue(beasts.length >= 3, `should have at least 3 beasts, got ${beasts.length}`);
  });
  test('at least 2 humanoid enemies', () => {
    assertTrue(humanoids.length >= 2, `should have at least 2 humanoids, got ${humanoids.length}`);
  });
  test('at least 1 undead enemy', () => {
    assertTrue(undead.length >= 1, `should have at least 1 undead, got ${undead.length}`);
  });

  // --- Specific enemy checks ---
  console.log('\nSpecific enemies');
  const wolf = ENEMIES.find(e => e.name === 'Forest Wolf');
  test('Forest Wolf exists', () => {
    assertTrue(wolf !== undefined, 'Forest Wolf should exist');
  });
  test('Forest Wolf is a beast', () => {
    assertEqual(wolf.enemy_type, 'beast', 'Forest Wolf should be a beast');
  });
  test('Forest Wolf has health 30', () => {
    assertEqual(wolf.combatStats.health, 30, 'Forest Wolf health should be 30');
  });
  test('Forest Wolf gives 25 XP', () => {
    assertEqual(wolf.experience_reward, 25, 'Forest Wolf should give 25 XP');
  });

  const bandit = ENEMIES.find(e => e.name === 'Bandit');
  test('Bandit exists', () => {
    assertTrue(bandit !== undefined, 'Bandit should exist');
  });
  test('Bandit is a humanoid', () => {
    assertEqual(bandit.enemy_type, 'humanoid', 'Bandit should be a humanoid');
  });
  test('Bandit has currency reward', () => {
    assertTrue(bandit.currency_reward.max > 0, 'Bandit should have a non-zero currency reward max');
  });

  const skeleton = ENEMIES.find(e => e.name === 'Skeleton Warrior');
  test('Skeleton Warrior exists', () => {
    assertTrue(skeleton !== undefined, 'Skeleton Warrior should exist');
  });
  test('Skeleton Warrior is undead', () => {
    assertEqual(skeleton.enemy_type, 'undead', 'Skeleton Warrior should be undead');
  });

  const captain = ENEMIES.find(e => e.name === 'Bandit Captain');
  test('Bandit Captain exists', () => {
    assertTrue(captain !== undefined, 'Bandit Captain should exist');
  });
  test('Bandit Captain has highest XP reward', () => {
    const maxXp = Math.max(...ENEMIES.map(e => e.experience_reward));
    assertEqual(captain.experience_reward, maxXp, 'Bandit Captain should have the highest XP reward');
  });
  test('Bandit Captain has most loot entries', () => {
    const mostLoot = Math.max(...ENEMIES.map(e => e.loot_table.length));
    assertTrue(captain.loot_table.length === mostLoot, 'Bandit Captain should have the most loot entries');
  });

  const rat = ENEMIES.find(e => e.name === 'Dungeon Rat');
  test('Dungeon Rat exists', () => {
    assertTrue(rat !== undefined, 'Dungeon Rat should exist');
  });
  test('Dungeon Rat has lowest health', () => {
    const minHealth = Math.min(...ENEMIES.map(e => e.combatStats.health));
    assertEqual(rat.combatStats.health, minHealth, 'Dungeon Rat should have the lowest health');
  });

  // --- getEnemyByName ---
  console.log('\ngetEnemyByName');
  test('getEnemyByName returns Forest Wolf by exact name', () => {
    const result = getEnemyByName('Forest Wolf');
    assertTrue(result !== null, 'should find Forest Wolf');
    assertEqual(result.name, 'Forest Wolf', 'should return Forest Wolf');
  });
  test('getEnemyByName is case-insensitive', () => {
    const result = getEnemyByName('forest wolf');
    assertTrue(result !== null, 'should find Forest Wolf case-insensitively');
  });
  test('getEnemyByName trims whitespace', () => {
    const result = getEnemyByName('  Bandit  ');
    assertTrue(result !== null, 'should find Bandit with whitespace');
  });
  test('getEnemyByName returns null for unknown enemy', () => {
    assertNull(getEnemyByName('Dragon'), 'should return null for unknown enemy');
  });
  test('getEnemyByName returns null for empty string', () => {
    assertNull(getEnemyByName(''), 'should return null for empty string');
  });
  test('getEnemyByName returns null for null input', () => {
    assertNull(getEnemyByName(null), 'should return null for null input');
  });
  test('getEnemyByName returns null for non-string input', () => {
    assertNull(getEnemyByName(42), 'should return null for number input');
  });

  // --- getEnemiesByType ---
  console.log('\ngetEnemiesByType');
  test('getEnemiesByType("beast") returns only beasts', () => {
    const result = getEnemiesByType('beast');
    assertTrue(result.length > 0, 'should return beast enemies');
    for (const e of result) {
      assertEqual(e.enemy_type, 'beast', `all results should be beast type, got ${e.enemy_type}`);
    }
  });
  test('getEnemiesByType("humanoid") returns only humanoids', () => {
    const result = getEnemiesByType('humanoid');
    assertTrue(result.length > 0, 'should return humanoid enemies');
    for (const e of result) {
      assertEqual(e.enemy_type, 'humanoid', `all results should be humanoid type, got ${e.enemy_type}`);
    }
  });
  test('getEnemiesByType("undead") returns only undead', () => {
    const result = getEnemiesByType('undead');
    assertTrue(result.length > 0, 'should return undead enemies');
    for (const e of result) {
      assertEqual(e.enemy_type, 'undead', `all results should be undead type, got ${e.enemy_type}`);
    }
  });
  test('getEnemiesByType returns empty array for unknown type', () => {
    const result = getEnemiesByType('dragon');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });
  test('getEnemiesByType returns empty array for null input', () => {
    const result = getEnemiesByType(null);
    assertEqual(result.length, 0, 'should return empty array for null input');
  });

  // --- seedEnemies mock DB ---
  console.log('\nseedEnemies mock DB');
  test('seedEnemies calls db.query for each enemy', async () => {
    const calls = [];
    const mockDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedEnemies(mockDb);
    assertEqual(calls.length, ENEMIES.length, `should call db.query ${ENEMIES.length} times`);
    assertEqual(result.total, ENEMIES.length, 'total should equal number of enemies');
    assertEqual(result.inserted, ENEMIES.length, 'all rows should be inserted in fresh DB');
    assertEqual(result.updated, 0, 'no rows should be updated in fresh DB');
  });

  test('seedEnemies counts updated rows (affectedRows === 2)', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedEnemies(mockDb);
    assertEqual(result.updated, ENEMIES.length, 'all rows should be updated');
    assertEqual(result.inserted, 0, 'no rows should be inserted');
  });

  test('seedEnemies passes is_hostile=1 to db.query', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb);
    for (let i = 0; i < capturedParams.length; i++) {
      assertEqual(capturedParams[i][5], 1, `Enemy ${i + 1} is_hostile param should be 1`);
    }
  });

  test('seedEnemies passes null for shop_inventory_json', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb);
    for (let i = 0; i < capturedParams.length; i++) {
      assertNull(capturedParams[i][4], `Enemy ${i + 1} shop_inventory_json param should be null`);
    }
  });

  test('seedEnemies embeds combatStats in dialogue_json', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb);
    const dialogueJson = JSON.parse(capturedParams[3]);
    assertTrue(typeof dialogueJson.combatStats === 'object', 'dialogue_json should have combatStats');
    assertTrue(typeof dialogueJson.combatStats.health === 'number', 'combatStats.health should be a number');
    assertTrue(typeof dialogueJson.combatStats.attack === 'number', 'combatStats.attack should be a number');
  });

  test('seedEnemies embeds experience_reward in dialogue_json', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb);
    const dialogueJson = JSON.parse(capturedParams[3]);
    assertTrue(typeof dialogueJson.experience_reward === 'number', 'dialogue_json should have experience_reward');
    assertTrue(dialogueJson.experience_reward > 0, 'experience_reward should be positive');
  });

  test('seedEnemies resolves item names to IDs via itemIdMap', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const itemIdMap = { 'Iron Dagger': 3, 'Bread': 20, 'Small Health Potion': 15, 'Antidote': 19 };
    await seedEnemies(mockDb, {}, itemIdMap);

    // Find the Goblin Scout (has Iron Dagger and Bread in loot)
    const goblinScoutIndex = ENEMIES.findIndex(e => e.name === 'Goblin Scout');
    const dialogueJson = JSON.parse(capturedParams[goblinScoutIndex][3]);
    const ironDaggerEntry = dialogueJson.loot_table.find(e => e.itemName === 'Iron Dagger');
    assertEqual(ironDaggerEntry.itemId, 3, 'Iron Dagger itemId should be 3');
  });

  test('seedEnemies sets itemId to null when not in itemIdMap', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb, {}, {}); // empty maps
    const dialogueJson = JSON.parse(capturedParams[3]);
    for (const entry of dialogueJson.loot_table) {
      assertNull(entry.itemId, `itemId should be null when not in itemIdMap for "${entry.itemName}"`);
    }
  });

  test('seedEnemies uses locationIdMap to set location_id', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const locationIdMap = { dungeon_level1: 7, forest_clearing: 3, cave_entrance: 9 };
    await seedEnemies(mockDb, locationIdMap);

    const dungeonRatIndex = ENEMIES.findIndex(e => e.name === 'Dungeon Rat');
    assertEqual(capturedParams[dungeonRatIndex][0], 7, 'Dungeon Rat location_id should be 7');
  });

  test('seedEnemies defaults location_id to 1 when hint missing', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb, {}); // empty map
    for (let i = 0; i < capturedParams.length; i++) {
      assertEqual(capturedParams[i][0], 1, `Enemy ${i + 1} location_id should default to 1`);
    }
  });

  test('seedEnemies SQL includes ON DUPLICATE KEY UPDATE', async () => {
    let capturedSql = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedSql) capturedSql = sql;
        return { affectedRows: 1 };
      }
    };
    await seedEnemies(mockDb);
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
