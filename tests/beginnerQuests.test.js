/**
 * Beginner Quests Seed Tests
 * Validates quest definitions and helper functions without a DB connection.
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

const { QUESTS, VALID_QUEST_TYPES, getQuestByTitle, getQuestsByType, seedQuests } = require('../database/seeds/beginnerQuests');

async function runTests() {
  console.log('\nBeginner Quests Seed Tests');
  console.log('==========================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('QUESTS is an array', () => {
    assertTrue(Array.isArray(QUESTS), 'QUESTS should be an array');
  });
  test('QUESTS contains exactly 5 quests', () => {
    assertEqual(QUESTS.length, 5, `should have 5 quests, got ${QUESTS.length}`);
  });
  test('VALID_QUEST_TYPES is an array', () => {
    assertTrue(Array.isArray(VALID_QUEST_TYPES), 'VALID_QUEST_TYPES should be an array');
  });
  test('getQuestByTitle is a function', () => {
    assertEqual(typeof getQuestByTitle, 'function', 'getQuestByTitle should be a function');
  });
  test('getQuestsByType is a function', () => {
    assertEqual(typeof getQuestsByType, 'function', 'getQuestsByType should be a function');
  });
  test('seedQuests is a function', () => {
    assertEqual(typeof seedQuests, 'function', 'seedQuests should be a function');
  });

  // --- Quest data structure ---
  console.log('\nQuest data structure');
  test('every quest has a non-empty title', () => {
    for (const quest of QUESTS) {
      if (!quest.title || typeof quest.title !== 'string' || !quest.title.trim()) {
        throw new Error(`Quest missing valid title: ${JSON.stringify(quest)}`);
      }
    }
  });
  test('every quest has a non-empty description (min 30 chars)', () => {
    for (const quest of QUESTS) {
      if (!quest.description || typeof quest.description !== 'string' || quest.description.trim().length < 30) {
        throw new Error(`Quest "${quest.title}" missing valid description`);
      }
    }
  });
  test('every quest has a valid type', () => {
    for (const quest of QUESTS) {
      if (!VALID_QUEST_TYPES.includes(quest.type)) {
        throw new Error(`Quest "${quest.title}" has invalid type: "${quest.type}"`);
      }
    }
  });
  test('all quest titles are unique', () => {
    const titles = QUESTS.map(q => q.title.toLowerCase());
    const unique = new Set(titles);
    if (unique.size !== titles.length) {
      throw new Error('Duplicate quest titles found');
    }
  });
  test('every quest has a repeatable boolean', () => {
    for (const quest of QUESTS) {
      if (typeof quest.repeatable !== 'boolean') {
        throw new Error(`Quest "${quest.title}" repeatable should be a boolean`);
      }
    }
  });
  test('all beginner quests are non-repeatable', () => {
    for (const quest of QUESTS) {
      if (quest.repeatable) {
        throw new Error(`Quest "${quest.title}" should not be repeatable`);
      }
    }
  });
  test('every quest has a numeric sortOrder', () => {
    for (const quest of QUESTS) {
      if (typeof quest.sortOrder !== 'number') {
        throw new Error(`Quest "${quest.title}" sortOrder should be a number`);
      }
    }
  });
  test('sortOrders are unique', () => {
    const orders = QUESTS.map(q => q.sortOrder);
    const unique = new Set(orders);
    if (unique.size !== orders.length) {
      throw new Error('Duplicate sortOrders found');
    }
  });

  // --- Objectives ---
  console.log('\nObjectives');
  test('every quest has at least one objective', () => {
    for (const quest of QUESTS) {
      if (!Array.isArray(quest.objectives) || quest.objectives.length === 0) {
        throw new Error(`Quest "${quest.title}" must have at least one objective`);
      }
    }
  });
  test('every objective has a valid type', () => {
    for (const quest of QUESTS) {
      for (const obj of quest.objectives) {
        if (!VALID_QUEST_TYPES.includes(obj.type)) {
          throw new Error(`Quest "${quest.title}" objective has invalid type: "${obj.type}"`);
        }
      }
    }
  });
  test('every objective has a non-empty description', () => {
    for (const quest of QUESTS) {
      for (const obj of quest.objectives) {
        if (!obj.description || typeof obj.description !== 'string' || !obj.description.trim()) {
          throw new Error(`Quest "${quest.title}" objective missing description`);
        }
      }
    }
  });
  test('every objective has a positive required count', () => {
    for (const quest of QUESTS) {
      for (const obj of quest.objectives) {
        if (!Number.isInteger(obj.required) || obj.required <= 0) {
          throw new Error(`Quest "${quest.title}" objective required count must be a positive integer`);
        }
      }
    }
  });
  test('every objective has a target string or null', () => {
    for (const quest of QUESTS) {
      for (const obj of quest.objectives) {
        if (obj.target !== null && typeof obj.target !== 'string') {
          throw new Error(`Quest "${quest.title}" objective target must be a string or null`);
        }
      }
    }
  });

  // --- Rewards ---
  console.log('\nRewards');
  test('every quest has a rewards object', () => {
    for (const quest of QUESTS) {
      if (!quest.rewards || typeof quest.rewards !== 'object' || Array.isArray(quest.rewards)) {
        throw new Error(`Quest "${quest.title}" rewards should be an object`);
      }
    }
  });
  test('every quest reward has a non-negative experience value', () => {
    for (const quest of QUESTS) {
      if (!Number.isInteger(quest.rewards.experience) || quest.rewards.experience < 0) {
        throw new Error(`Quest "${quest.title}" rewards.experience must be a non-negative integer`);
      }
    }
  });
  test('every quest reward has a currency object with copper/silver/gold', () => {
    for (const quest of QUESTS) {
      const { currency } = quest.rewards;
      if (!currency || typeof currency !== 'object') {
        throw new Error(`Quest "${quest.title}" rewards.currency must be an object`);
      }
      if (typeof currency.copper !== 'number' || currency.copper < 0) {
        throw new Error(`Quest "${quest.title}" rewards.currency.copper must be a non-negative number`);
      }
      if (typeof currency.silver !== 'number' || currency.silver < 0) {
        throw new Error(`Quest "${quest.title}" rewards.currency.silver must be a non-negative number`);
      }
      if (typeof currency.gold !== 'number' || currency.gold < 0) {
        throw new Error(`Quest "${quest.title}" rewards.currency.gold must be a non-negative number`);
      }
    }
  });
  test('every quest reward items is an array', () => {
    for (const quest of QUESTS) {
      if (!Array.isArray(quest.rewards.items)) {
        throw new Error(`Quest "${quest.title}" rewards.items must be an array`);
      }
    }
  });
  test('reward items have name and positive quantity', () => {
    for (const quest of QUESTS) {
      for (const item of quest.rewards.items) {
        if (!item.name || typeof item.name !== 'string') {
          throw new Error(`Quest "${quest.title}" reward item missing name`);
        }
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new Error(`Quest "${quest.title}" reward item "${item.name}" quantity must be a positive integer`);
        }
      }
    }
  });

  // --- Requirements ---
  console.log('\nRequirements');
  test('every quest has a requirements object', () => {
    for (const quest of QUESTS) {
      if (!quest.requirements || typeof quest.requirements !== 'object' || Array.isArray(quest.requirements)) {
        throw new Error(`Quest "${quest.title}" requirements should be an object`);
      }
    }
  });
  test('every quest minLevel is a positive integer', () => {
    for (const quest of QUESTS) {
      const { minLevel } = quest.requirements;
      if (!Number.isInteger(minLevel) || minLevel < 1) {
        throw new Error(`Quest "${quest.title}" requirements.minLevel must be a positive integer`);
      }
    }
  });
  test('every quest prerequisiteQuestNames is an array', () => {
    for (const quest of QUESTS) {
      if (!Array.isArray(quest.requirements.prerequisiteQuestNames)) {
        throw new Error(`Quest "${quest.title}" requirements.prerequisiteQuestNames must be an array`);
      }
    }
  });
  test('prerequisiteQuestNames reference existing quest titles', () => {
    const titles = new Set(QUESTS.map(q => q.title));
    for (const quest of QUESTS) {
      for (const prereq of quest.requirements.prerequisiteQuestNames) {
        if (!titles.has(prereq)) {
          throw new Error(`Quest "${quest.title}" references unknown prerequisite: "${prereq}"`);
        }
      }
    }
  });

  // --- NPC hints ---
  console.log('\nNPC hints');
  test('every quest has a giverNpcHint string', () => {
    for (const quest of QUESTS) {
      if (!quest.giverNpcHint || typeof quest.giverNpcHint !== 'string' || !quest.giverNpcHint.trim()) {
        throw new Error(`Quest "${quest.title}" missing giverNpcHint`);
      }
    }
  });
  test('every quest has a completionNpcHint string', () => {
    for (const quest of QUESTS) {
      if (!quest.completionNpcHint || typeof quest.completionNpcHint !== 'string' || !quest.completionNpcHint.trim()) {
        throw new Error(`Quest "${quest.title}" missing completionNpcHint`);
      }
    }
  });

  // --- Quest type counts ---
  console.log('\nQuest type counts');
  const killQuests = QUESTS.filter(q => q.type === 'kill');
  const collectQuests = QUESTS.filter(q => q.type === 'collect');
  const deliverQuests = QUESTS.filter(q => q.type === 'deliver');
  const exploreQuests = QUESTS.filter(q => q.type === 'explore');

  test('at least 2 kill quests', () => {
    assertTrue(killQuests.length >= 2, `should have at least 2 kill quests, got ${killQuests.length}`);
  });
  test('at least 1 collect quest', () => {
    assertTrue(collectQuests.length >= 1, `should have at least 1 collect quest, got ${collectQuests.length}`);
  });
  test('at least 1 deliver quest', () => {
    assertTrue(deliverQuests.length >= 1, `should have at least 1 deliver quest, got ${deliverQuests.length}`);
  });
  test('at least 1 explore quest', () => {
    assertTrue(exploreQuests.length >= 1, `should have at least 1 explore quest, got ${exploreQuests.length}`);
  });

  // --- Specific quest checks ---
  console.log('\nSpecific quests');
  const healingHerbs = QUESTS.find(q => q.title === 'The Healing Herbs');
  test('The Healing Herbs quest exists', () => {
    assertTrue(healingHerbs !== undefined, 'The Healing Herbs quest should exist');
  });
  test('The Healing Herbs is a collect quest', () => {
    assertEqual(healingHerbs.type, 'collect', 'The Healing Herbs should be type collect');
  });
  test('The Healing Herbs requires 5 silverleaf herbs', () => {
    const obj = healingHerbs.objectives[0];
    assertEqual(obj.target, 'silverleaf_herb', 'target should be silverleaf_herb');
    assertEqual(obj.required, 5, 'required should be 5');
  });
  test('The Healing Herbs given by brother_aldric', () => {
    assertEqual(healingHerbs.giverNpcHint, 'brother_aldric', 'giver should be brother_aldric');
  });

  const wolfHunt = QUESTS.find(q => q.title === 'Wolf Hunt');
  test('Wolf Hunt quest exists', () => {
    assertTrue(wolfHunt !== undefined, 'Wolf Hunt quest should exist');
  });
  test('Wolf Hunt is a kill quest', () => {
    assertEqual(wolfHunt.type, 'kill', 'Wolf Hunt should be type kill');
  });
  test('Wolf Hunt requires killing 3 wolves', () => {
    const obj = wolfHunt.objectives[0];
    assertEqual(obj.target, 'wolf', 'target should be wolf');
    assertEqual(obj.required, 3, 'required should be 3');
  });

  const banditBounty = QUESTS.find(q => q.title === 'Bandit Bounty');
  test('Bandit Bounty quest exists', () => {
    assertTrue(banditBounty !== undefined, 'Bandit Bounty quest should exist');
  });
  test('Bandit Bounty requires level 2', () => {
    assertEqual(banditBounty.requirements.minLevel, 2, 'Bandit Bounty minLevel should be 2');
  });
  test('Bandit Bounty has Wolf Hunt as prerequisite', () => {
    assertTrue(
      banditBounty.requirements.prerequisiteQuestNames.includes('Wolf Hunt'),
      'Bandit Bounty should require Wolf Hunt'
    );
  });

  const breadDelivery = QUESTS.find(q => q.title === 'Bread Delivery');
  test('Bread Delivery quest exists', () => {
    assertTrue(breadDelivery !== undefined, 'Bread Delivery quest should exist');
  });
  test('Bread Delivery completion NPC is innkeeper_helga', () => {
    assertEqual(breadDelivery.completionNpcHint, 'innkeeper_helga', 'completion NPC should be innkeeper_helga');
  });
  test('Bread Delivery giver is old_tobias', () => {
    assertEqual(breadDelivery.giverNpcHint, 'old_tobias', 'giver should be old_tobias');
  });

  const exploreThornwick = QUESTS.find(q => q.title === 'Explore Thornwick');
  test('Explore Thornwick quest exists', () => {
    assertTrue(exploreThornwick !== undefined, 'Explore Thornwick quest should exist');
  });
  test('Explore Thornwick requires visiting 3 locations', () => {
    const obj = exploreThornwick.objectives[0];
    assertEqual(obj.required, 3, 'required should be 3');
  });

  // --- getQuestByTitle ---
  console.log('\ngetQuestByTitle');
  test('getQuestByTitle returns Wolf Hunt by exact title', () => {
    const result = getQuestByTitle('Wolf Hunt');
    assertTrue(result !== null, 'should find Wolf Hunt');
    assertEqual(result.title, 'Wolf Hunt', 'should return Wolf Hunt');
  });
  test('getQuestByTitle is case-insensitive', () => {
    const result = getQuestByTitle('wolf hunt');
    assertTrue(result !== null, 'should find Wolf Hunt case-insensitively');
  });
  test('getQuestByTitle trims whitespace', () => {
    const result = getQuestByTitle('  Bread Delivery  ');
    assertTrue(result !== null, 'should find Bread Delivery with whitespace');
  });
  test('getQuestByTitle returns null for unknown quest', () => {
    assertNull(getQuestByTitle('Slay the Dragon'), 'should return null for unknown quest');
  });
  test('getQuestByTitle returns null for empty string', () => {
    assertNull(getQuestByTitle(''), 'should return null for empty string');
  });
  test('getQuestByTitle returns null for null input', () => {
    assertNull(getQuestByTitle(null), 'should return null for null input');
  });
  test('getQuestByTitle returns null for non-string input', () => {
    assertNull(getQuestByTitle(42), 'should return null for number input');
  });

  // --- getQuestsByType ---
  console.log('\ngetQuestsByType');
  test('getQuestsByType("kill") returns only kill quests', () => {
    const result = getQuestsByType('kill');
    assertTrue(result.length > 0, 'should return kill quests');
    for (const q of result) {
      assertEqual(q.type, 'kill', `all results should be kill type, got ${q.type}`);
    }
  });
  test('getQuestsByType("collect") returns only collect quests', () => {
    const result = getQuestsByType('collect');
    assertTrue(result.length > 0, 'should return collect quests');
    for (const q of result) {
      assertEqual(q.type, 'collect', `all results should be collect type, got ${q.type}`);
    }
  });
  test('getQuestsByType returns empty array for unknown type', () => {
    const result = getQuestsByType('teleport');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });
  test('getQuestsByType returns empty array for null input', () => {
    const result = getQuestsByType(null);
    assertEqual(result.length, 0, 'should return empty array for null input');
  });

  // --- seedQuests mock DB ---
  console.log('\nseedQuests mock DB');
  test('seedQuests calls db.query for each quest', async () => {
    const calls = [];
    const mockDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedQuests(mockDb);
    assertEqual(calls.length, QUESTS.length, `should call db.query ${QUESTS.length} times`);
    assertEqual(result.total, QUESTS.length, 'total should equal number of quests');
    assertEqual(result.inserted, QUESTS.length, 'all rows should be inserted in fresh DB');
    assertEqual(result.updated, 0, 'no rows should be updated in fresh DB');
  });

  test('seedQuests counts updated rows (affectedRows === 2)', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedQuests(mockDb);
    assertEqual(result.updated, QUESTS.length, 'all rows should be updated');
    assertEqual(result.inserted, 0, 'no rows should be inserted');
  });

  test('seedQuests passes JSON-stringified requirements to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedQuests(mockDb);
    const reqJson = capturedParams[2];
    const parsed = JSON.parse(reqJson);
    assertTrue(typeof parsed === 'object' && !Array.isArray(parsed), 'requirements_json should be a valid JSON object');
    assertTrue(Array.isArray(parsed.objectives), 'requirements_json should have objectives array');
  });

  test('seedQuests passes JSON-stringified rewards to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedQuests(mockDb);
    const rewardsJson = capturedParams[3];
    const parsed = JSON.parse(rewardsJson);
    assertTrue(typeof parsed === 'object' && !Array.isArray(parsed), 'rewards_json should be a valid JSON object');
    assertTrue(typeof parsed.experience === 'number', 'rewards_json should have experience field');
  });

  test('seedQuests uses npcIdMap when provided', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const npcIdMap = {
      brother_aldric: 3,
      captain_sylara: 2,
      old_tobias: 4,
      innkeeper_helga: 5,
      elder_marcus: 1
    };
    await seedQuests(mockDb, npcIdMap);
    // First quest (The Healing Herbs) should have brother_aldric = 3 in requirements_json
    const firstReqJson = JSON.parse(capturedParams[0][2]);
    assertEqual(firstReqJson.giverNpcId, 3, 'The Healing Herbs giverNpcId should be 3');
    assertEqual(firstReqJson.completionNpcId, 3, 'The Healing Herbs completionNpcId should be 3');
  });

  test('seedQuests defaults NPC IDs to null when hint missing from map', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedQuests(mockDb, {}); // empty map
    const firstReqJson = JSON.parse(capturedParams[0][2]);
    assertNull(firstReqJson.giverNpcId, 'giverNpcId should default to null when hint missing');
    assertNull(firstReqJson.completionNpcId, 'completionNpcId should default to null when hint missing');
  });

  test('seedQuests SQL includes ON DUPLICATE KEY UPDATE', async () => {
    let capturedSql = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedSql) capturedSql = sql;
        return { affectedRows: 1 };
      }
    };
    await seedQuests(mockDb);
    assertTrue(capturedSql.includes('ON DUPLICATE KEY UPDATE'), 'SQL should include ON DUPLICATE KEY UPDATE');
  });

  test('seedQuests passes 0 for repeatable field', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedQuests(mockDb);
    // All quests are non-repeatable, so repeatable param should be 0
    for (let i = 0; i < capturedParams.length; i++) {
      assertEqual(capturedParams[i][4], 0, `Quest ${i + 1} repeatable param should be 0`);
    }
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
