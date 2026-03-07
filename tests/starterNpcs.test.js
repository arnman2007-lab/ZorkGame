/**
 * Starter NPCs Seed Tests
 * Validates NPC definitions and helper functions without a DB connection.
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

const { NPCS, VALID_NPC_TYPES, getNpcByName, getNpcsByType, seedNpcs } = require('../database/seeds/starterNpcs');

async function runTests() {
  console.log('\nStarter NPCs Seed Tests');
  console.log('=======================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('NPCS is an array', () => {
    assertTrue(Array.isArray(NPCS), 'NPCS should be an array');
  });
  test('NPCS contains exactly 10 NPCs', () => {
    assertEqual(NPCS.length, 10, `should have 10 NPCs, got ${NPCS.length}`);
  });
  test('VALID_NPC_TYPES is an array', () => {
    assertTrue(Array.isArray(VALID_NPC_TYPES), 'VALID_NPC_TYPES should be an array');
  });
  test('getNpcByName is a function', () => {
    assertEqual(typeof getNpcByName, 'function', 'getNpcByName should be a function');
  });
  test('getNpcsByType is a function', () => {
    assertEqual(typeof getNpcsByType, 'function', 'getNpcsByType should be a function');
  });
  test('seedNpcs is a function', () => {
    assertEqual(typeof seedNpcs, 'function', 'seedNpcs should be a function');
  });

  // --- NPC data structure ---
  console.log('\nNPC data structure');
  test('every NPC has a non-empty name', () => {
    for (const npc of NPCS) {
      if (!npc.name || typeof npc.name !== 'string' || !npc.name.trim()) {
        throw new Error(`NPC missing valid name: ${JSON.stringify(npc)}`);
      }
    }
  });
  test('every NPC has a non-empty description (min 30 chars)', () => {
    for (const npc of NPCS) {
      if (!npc.description || typeof npc.description !== 'string' || npc.description.trim().length < 30) {
        throw new Error(`NPC "${npc.name}" missing valid description`);
      }
    }
  });
  test('every NPC has a valid npc_type', () => {
    for (const npc of NPCS) {
      if (!VALID_NPC_TYPES.includes(npc.npc_type)) {
        throw new Error(`NPC "${npc.name}" has invalid type: "${npc.npc_type}"`);
      }
    }
  });
  test('every NPC has a location_hint string', () => {
    for (const npc of NPCS) {
      if (!npc.location_hint || typeof npc.location_hint !== 'string' || !npc.location_hint.trim()) {
        throw new Error(`NPC "${npc.name}" missing location_hint`);
      }
    }
  });
  test('every NPC has is_hostile boolean', () => {
    for (const npc of NPCS) {
      if (typeof npc.is_hostile !== 'boolean') {
        throw new Error(`NPC "${npc.name}" is_hostile should be a boolean`);
      }
    }
  });
  test('all starter NPCs are non-hostile', () => {
    for (const npc of NPCS) {
      if (npc.is_hostile) {
        throw new Error(`NPC "${npc.name}" should not be hostile`);
      }
    }
  });
  test('all NPC names are unique', () => {
    const names = NPCS.map(n => n.name.toLowerCase());
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error('Duplicate NPC names found');
    }
  });

  // --- Dialogue structure ---
  console.log('\nDialogue structure');
  test('every NPC has a dialogue object', () => {
    for (const npc of NPCS) {
      if (!npc.dialogue || typeof npc.dialogue !== 'object' || Array.isArray(npc.dialogue)) {
        throw new Error(`NPC "${npc.name}" missing dialogue object`);
      }
    }
  });
  test('every NPC dialogue has a rootNodeId', () => {
    for (const npc of NPCS) {
      if (!npc.dialogue.rootNodeId || typeof npc.dialogue.rootNodeId !== 'string') {
        throw new Error(`NPC "${npc.name}" dialogue missing rootNodeId`);
      }
    }
  });
  test('every NPC dialogue has a nodes object', () => {
    for (const npc of NPCS) {
      if (!npc.dialogue.nodes || typeof npc.dialogue.nodes !== 'object' || Array.isArray(npc.dialogue.nodes)) {
        throw new Error(`NPC "${npc.name}" dialogue missing nodes object`);
      }
    }
  });
  test('every NPC dialogue has at least 2 nodes', () => {
    for (const npc of NPCS) {
      const nodeCount = Object.keys(npc.dialogue.nodes).length;
      if (nodeCount < 2) {
        throw new Error(`NPC "${npc.name}" dialogue should have at least 2 nodes, got ${nodeCount}`);
      }
    }
  });
  test('every NPC dialogue rootNodeId points to an existing node', () => {
    for (const npc of NPCS) {
      const { rootNodeId, nodes } = npc.dialogue;
      if (!nodes[rootNodeId]) {
        throw new Error(`NPC "${npc.name}" rootNodeId "${rootNodeId}" not found in nodes`);
      }
    }
  });
  test('every dialogue node has text and choices array', () => {
    for (const npc of NPCS) {
      for (const [nodeId, node] of Object.entries(npc.dialogue.nodes)) {
        if (!node.text || typeof node.text !== 'string') {
          throw new Error(`NPC "${npc.name}" node "${nodeId}" missing text`);
        }
        if (!Array.isArray(node.choices)) {
          throw new Error(`NPC "${npc.name}" node "${nodeId}" choices should be an array`);
        }
      }
    }
  });
  test('every dialogue choice has id, text, and nextNodeId', () => {
    for (const npc of NPCS) {
      for (const [nodeId, node] of Object.entries(npc.dialogue.nodes)) {
        for (const choice of node.choices) {
          if (!choice.id || typeof choice.id !== 'string') {
            throw new Error(`NPC "${npc.name}" node "${nodeId}" choice missing id`);
          }
          if (!choice.text || typeof choice.text !== 'string') {
            throw new Error(`NPC "${npc.name}" node "${nodeId}" choice missing text`);
          }
          if (!Object.prototype.hasOwnProperty.call(choice, 'nextNodeId')) {
            throw new Error(`NPC "${npc.name}" node "${nodeId}" choice missing nextNodeId`);
          }
        }
      }
    }
  });
  test('dialogue nextNodeIds point to existing nodes or null', () => {
    for (const npc of NPCS) {
      const { nodes } = npc.dialogue;
      for (const [nodeId, node] of Object.entries(nodes)) {
        for (const choice of node.choices) {
          if (choice.nextNodeId !== null && !nodes[choice.nextNodeId]) {
            throw new Error(`NPC "${npc.name}" node "${nodeId}" choice points to missing node "${choice.nextNodeId}"`);
          }
        }
      }
    }
  });

  // --- Shop inventory structure ---
  console.log('\nShop inventory');
  test('shop_inventory is an object or null for each NPC', () => {
    for (const npc of NPCS) {
      if (npc.shop_inventory !== null &&
          (typeof npc.shop_inventory !== 'object' || Array.isArray(npc.shop_inventory))) {
        throw new Error(`NPC "${npc.name}" shop_inventory should be an object or null`);
      }
    }
  });
  test('merchant and innkeeper NPCs have shop inventories', () => {
    for (const npc of NPCS) {
      if (npc.npc_type === 'merchant' || npc.npc_type === 'innkeeper') {
        if (!npc.shop_inventory || !Array.isArray(npc.shop_inventory.items)) {
          throw new Error(`NPC "${npc.name}" (${npc.npc_type}) should have a shop_inventory with items array`);
        }
      }
    }
  });
  test('shop inventory items have name, quantity, and price_copper', () => {
    for (const npc of NPCS) {
      if (!npc.shop_inventory) continue;
      for (const item of npc.shop_inventory.items) {
        if (!item.name || typeof item.name !== 'string') {
          throw new Error(`NPC "${npc.name}" shop item missing name`);
        }
        if (typeof item.quantity !== 'number' || item.quantity < 1) {
          throw new Error(`NPC "${npc.name}" shop item "${item.name}" should have a positive quantity`);
        }
        if (typeof item.price_copper !== 'number' || item.price_copper < 0) {
          throw new Error(`NPC "${npc.name}" shop item "${item.name}" should have a non-negative price_copper`);
        }
      }
    }
  });
  test('quest_giver NPCs have no shop inventory', () => {
    for (const npc of NPCS) {
      if (npc.npc_type === 'quest_giver' && npc.shop_inventory !== null) {
        throw new Error(`NPC "${npc.name}" (quest_giver) should not have a shop_inventory`);
      }
    }
  });

  // --- Type counts ---
  console.log('\nType counts');
  const questGivers = NPCS.filter(n => n.npc_type === 'quest_giver');
  const merchants = NPCS.filter(n => n.npc_type === 'merchant');
  const innkeepers = NPCS.filter(n => n.npc_type === 'innkeeper');
  const trainers = NPCS.filter(n => n.npc_type === 'trainer');

  test('at least 3 quest givers', () => {
    assertTrue(questGivers.length >= 3, `should have at least 3 quest givers, got ${questGivers.length}`);
  });
  test('at least 3 merchants', () => {
    assertTrue(merchants.length >= 3, `should have at least 3 merchants, got ${merchants.length}`);
  });
  test('at least 1 innkeeper', () => {
    assertTrue(innkeepers.length >= 1, `should have at least 1 innkeeper, got ${innkeepers.length}`);
  });
  test('at least 2 trainers', () => {
    assertTrue(trainers.length >= 2, `should have at least 2 trainers, got ${trainers.length}`);
  });

  // --- Specific NPC checks ---
  console.log('\nSpecific NPCs');
  const elderMarcus = NPCS.find(n => n.name === 'Elder Marcus');
  test('Elder Marcus exists', () => {
    assertTrue(elderMarcus !== undefined, 'Elder Marcus should exist');
  });
  test('Elder Marcus is a quest giver', () => {
    assertEqual(elderMarcus.npc_type, 'quest_giver', 'Elder Marcus should be type quest_giver');
  });

  const gareth = NPCS.find(n => n.name === 'Gareth the Smith');
  test('Gareth the Smith exists', () => {
    assertTrue(gareth !== undefined, 'Gareth the Smith should exist');
  });
  test('Gareth the Smith is a merchant', () => {
    assertEqual(gareth.npc_type, 'merchant', 'Gareth the Smith should be type merchant');
  });
  test('Gareth the Smith sells weapons', () => {
    const hasWeapon = gareth.shop_inventory.items.some(i => i.name === 'Rusty Sword' || i.name === 'Iron Dagger');
    assertTrue(hasWeapon, 'Gareth should sell at least one weapon');
  });

  const mira = NPCS.find(n => n.name === 'Mira Brightleaf');
  test('Mira Brightleaf exists', () => {
    assertTrue(mira !== undefined, 'Mira Brightleaf should exist');
  });
  test('Mira Brightleaf sells potions', () => {
    const hasPotion = mira.shop_inventory.items.some(i => i.name.includes('Potion'));
    assertTrue(hasPotion, 'Mira should sell at least one potion');
  });

  const helga = NPCS.find(n => n.name === 'Innkeeper Helga');
  test('Innkeeper Helga exists', () => {
    assertTrue(helga !== undefined, 'Innkeeper Helga should exist');
  });
  test('Innkeeper Helga is an innkeeper', () => {
    assertEqual(helga.npc_type, 'innkeeper', 'Innkeeper Helga should be type innkeeper');
  });

  const captainSylara = NPCS.find(n => n.name === 'Captain Sylara');
  test('Captain Sylara exists', () => {
    assertTrue(captainSylara !== undefined, 'Captain Sylara should exist');
  });
  test('Captain Sylara dialogue has greeting and work offer nodes', () => {
    assertTrue(!!captainSylara.dialogue.nodes.greeting, 'Captain Sylara should have greeting node');
    assertTrue(!!captainSylara.dialogue.nodes.work_offer, 'Captain Sylara should have work_offer node');
  });

  // --- getNpcByName ---
  console.log('\ngetNpcByName');
  test('getNpcByName returns Elder Marcus by exact name', () => {
    const result = getNpcByName('Elder Marcus');
    assertTrue(result !== null, 'should find Elder Marcus');
    assertEqual(result.name, 'Elder Marcus', 'should return Elder Marcus');
  });
  test('getNpcByName is case-insensitive', () => {
    const result = getNpcByName('innkeeper helga');
    assertTrue(result !== null, 'should find Innkeeper Helga case-insensitively');
    assertEqual(result.name, 'Innkeeper Helga', 'name should be Innkeeper Helga');
  });
  test('getNpcByName trims whitespace', () => {
    const result = getNpcByName('  Old Tobias  ');
    assertTrue(result !== null, 'should find Old Tobias with whitespace');
  });
  test('getNpcByName returns null for unknown NPC', () => {
    assertNull(getNpcByName('Gandalf'), 'should return null for unknown NPC');
  });
  test('getNpcByName returns null for empty string', () => {
    assertNull(getNpcByName(''), 'should return null for empty string');
  });
  test('getNpcByName returns null for null input', () => {
    assertNull(getNpcByName(null), 'should return null for null input');
  });
  test('getNpcByName returns null for non-string input', () => {
    assertNull(getNpcByName(42), 'should return null for number input');
  });

  // --- getNpcsByType ---
  console.log('\ngetNpcsByType');
  test('getNpcsByType("quest_giver") returns only quest givers', () => {
    const result = getNpcsByType('quest_giver');
    assertTrue(result.length > 0, 'should return quest givers');
    for (const npc of result) {
      assertEqual(npc.npc_type, 'quest_giver', `all results should be quest_givers, got ${npc.npc_type}`);
    }
  });
  test('getNpcsByType("merchant") returns only merchants', () => {
    const result = getNpcsByType('merchant');
    assertTrue(result.length > 0, 'should return merchants');
    for (const npc of result) {
      assertEqual(npc.npc_type, 'merchant', `all results should be merchants, got ${npc.npc_type}`);
    }
  });
  test('getNpcsByType("trainer") returns only trainers', () => {
    const result = getNpcsByType('trainer');
    assertTrue(result.length > 0, 'should return trainers');
    for (const npc of result) {
      assertEqual(npc.npc_type, 'trainer', `all results should be trainers, got ${npc.npc_type}`);
    }
  });
  test('getNpcsByType returns empty array for unknown type', () => {
    const result = getNpcsByType('dragon');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });
  test('getNpcsByType returns empty array for null input', () => {
    const result = getNpcsByType(null);
    assertEqual(result.length, 0, 'should return empty array for null input');
  });

  // --- seedNpcs mock DB ---
  console.log('\nseedNpcs mock DB');
  test('seedNpcs calls db.query for each NPC', async () => {
    const calls = [];
    const mockDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedNpcs(mockDb);
    assertEqual(calls.length, NPCS.length, `should call db.query ${NPCS.length} times`);
    assertEqual(result.total, NPCS.length, 'total should equal number of NPCs');
    assertEqual(result.inserted, NPCS.length, 'all rows should be inserted in fresh DB');
    assertEqual(result.updated, 0, 'no rows should be updated in fresh DB');
  });

  test('seedNpcs counts updated rows (affectedRows === 2)', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedNpcs(mockDb);
    assertEqual(result.updated, NPCS.length, 'all rows should be updated');
    assertEqual(result.inserted, 0, 'no rows should be inserted');
  });

  test('seedNpcs uses locationIdMap when provided', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    const locationIdMap = {
      town_square: 5,
      guard_post: 10,
      temple: 15,
      blacksmith: 20,
      alchemist_shop: 25,
      general_store: 30,
      inn_entrance: 35,
      training_yard: 40,
      library: 45,
      stables: 50
    };
    await seedNpcs(mockDb, locationIdMap);
    // First NPC (Elder Marcus) has location_hint 'town_square' -> should map to 5
    assertEqual(capturedParams[0][0], 5, 'Elder Marcus location_id should be 5 from locationIdMap');
  });

  test('seedNpcs defaults location_id to 1 when hint missing from map', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedNpcs(mockDb, {}); // empty map
    assertEqual(capturedParams[0][0], 1, 'location_id should default to 1 when hint is missing');
  });

  test('seedNpcs passes JSON-stringified dialogue to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedNpcs(mockDb);
    const dialogueArg = capturedParams[3];
    const parsed = JSON.parse(dialogueArg);
    assertTrue(typeof parsed === 'object' && !Array.isArray(parsed), 'dialogue param should be valid JSON object');
    assertTrue(!!parsed.rootNodeId, 'dialogue JSON should have rootNodeId');
  });

  test('seedNpcs passes null shop_inventory for non-merchant NPCs', async () => {
    const capturedParams = [];
    const mockDb = {
      query: async (sql, params) => {
        capturedParams.push(params);
        return { affectedRows: 1 };
      }
    };
    await seedNpcs(mockDb);
    // Elder Marcus is first NPC and has no shop inventory
    assertEqual(capturedParams[0][4], null, 'Elder Marcus shop_inventory_json should be null');
  });

  test('seedNpcs SQL includes ON DUPLICATE KEY UPDATE', async () => {
    let capturedSql = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedSql) capturedSql = sql;
        return { affectedRows: 1 };
      }
    };
    await seedNpcs(mockDb);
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
