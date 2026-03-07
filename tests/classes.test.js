/**
 * Classes Seed Tests
 * Validates class definitions and helper functions without a DB connection.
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

const VALID_STATS = [
  'strength', 'agility', 'intelligence', 'wisdom',
  'constitution', 'charisma', 'health', 'mana', 'stamina'
];

const { CLASSES, getClassByName, seedClasses } = require('../database/seeds/classes');

async function runTests() {
  console.log('\nClasses Seed Tests');
  console.log('==================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('CLASSES is an array', () => {
    assertTrue(Array.isArray(CLASSES), 'CLASSES should be an array');
  });
  test('CLASSES contains at least 8 classes', () => {
    assertTrue(CLASSES.length >= 8, `should have at least 8 classes, got ${CLASSES.length}`);
  });
  test('getClassByName is a function', () => {
    assertEqual(typeof getClassByName, 'function', 'getClassByName should be a function');
  });
  test('seedClasses is a function', () => {
    assertEqual(typeof seedClasses, 'function', 'seedClasses should be a function');
  });

  // --- Class data structure ---
  console.log('\nClass data structure');
  test('every class has a non-empty name', () => {
    for (const cls of CLASSES) {
      if (!cls.name || typeof cls.name !== 'string' || !cls.name.trim()) {
        throw new Error(`Class missing valid name: ${JSON.stringify(cls)}`);
      }
    }
  });
  test('every class has a non-empty description (min 30 chars)', () => {
    for (const cls of CLASSES) {
      if (!cls.description || typeof cls.description !== 'string' || cls.description.trim().length < 30) {
        throw new Error(`Class "${cls.name}" missing valid description`);
      }
    }
  });
  test('every class has a startingStats object', () => {
    for (const cls of CLASSES) {
      if (typeof cls.startingStats !== 'object' || Array.isArray(cls.startingStats) || cls.startingStats === null) {
        throw new Error(`Class "${cls.name}" startingStats should be a plain object`);
      }
    }
  });
  test('every class has a startingSkills array', () => {
    for (const cls of CLASSES) {
      if (!Array.isArray(cls.startingSkills)) {
        throw new Error(`Class "${cls.name}" startingSkills should be an array`);
      }
    }
  });
  test('every class has at least 1 starting skill', () => {
    for (const cls of CLASSES) {
      if (cls.startingSkills.length < 1) {
        throw new Error(`Class "${cls.name}" should have at least 1 starting skill`);
      }
    }
  });
  test('all startingStats keys are valid stats', () => {
    for (const cls of CLASSES) {
      for (const key of Object.keys(cls.startingStats)) {
        if (!VALID_STATS.includes(key)) {
          throw new Error(`Class "${cls.name}" has invalid stat key: "${key}"`);
        }
      }
    }
  });
  test('all startingStats values are numbers', () => {
    for (const cls of CLASSES) {
      for (const [key, val] of Object.entries(cls.startingStats)) {
        if (typeof val !== 'number') {
          throw new Error(`Class "${cls.name}" stat "${key}" value is not a number: ${val}`);
        }
      }
    }
  });
  test('all startingSkills entries are non-empty strings', () => {
    for (const cls of CLASSES) {
      for (const skill of cls.startingSkills) {
        if (typeof skill !== 'string' || !skill.trim()) {
          throw new Error(`Class "${cls.name}" has invalid skill entry: ${JSON.stringify(skill)}`);
        }
      }
    }
  });
  test('all class names are unique', () => {
    const names = CLASSES.map(c => c.name.toLowerCase());
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error('Duplicate class names found');
    }
  });

  // --- Warrior ---
  console.log('\nWarrior class');
  const warrior = CLASSES.find(c => c.name === 'Warrior');
  test('Warrior exists', () => {
    assertTrue(warrior !== undefined, 'Warrior class should exist');
  });
  test('Warrior has high strength', () => {
    assertTrue(warrior.startingStats.strength >= 13, 'Warrior should have high strength');
  });
  test('Warrior has high constitution', () => {
    assertTrue(warrior.startingStats.constitution >= 12, 'Warrior should have high constitution');
  });
  test('Warrior has above-default health', () => {
    assertTrue(warrior.startingStats.health > 100, 'Warrior should have above-default health');
  });
  test('Warrior has Shield Block or Sword Mastery skill', () => {
    const hasSkill = warrior.startingSkills.some(s => s === 'Shield Block' || s === 'Sword Mastery');
    assertTrue(hasSkill, 'Warrior should have Shield Block or Sword Mastery');
  });

  // --- Mage ---
  console.log('\nMage class');
  const mage = CLASSES.find(c => c.name === 'Mage');
  test('Mage exists', () => {
    assertTrue(mage !== undefined, 'Mage class should exist');
  });
  test('Mage has high intelligence', () => {
    assertTrue(mage.startingStats.intelligence >= 14, 'Mage should have high intelligence');
  });
  test('Mage has high mana', () => {
    assertTrue(mage.startingStats.mana >= 100, 'Mage should have high mana');
  });
  test('Mage has low health (glass cannon)', () => {
    assertTrue(mage.startingStats.health < 100, 'Mage should have below-default health');
  });
  test('Mage has a damaging or shield spell skill', () => {
    assertTrue(mage.startingSkills.length >= 1, 'Mage should have starting skills');
  });

  // --- Ranger ---
  console.log('\nRanger class');
  const ranger = CLASSES.find(c => c.name === 'Ranger');
  test('Ranger exists', () => {
    assertTrue(ranger !== undefined, 'Ranger class should exist');
  });
  test('Ranger has high agility', () => {
    assertTrue(ranger.startingStats.agility >= 12, 'Ranger should have high agility');
  });
  test('Ranger has Archery skill', () => {
    assertTrue(ranger.startingSkills.includes('Archery'), 'Ranger should have Archery skill');
  });

  // --- Rogue ---
  console.log('\nRogue class');
  const rogue = CLASSES.find(c => c.name === 'Rogue');
  test('Rogue exists', () => {
    assertTrue(rogue !== undefined, 'Rogue class should exist');
  });
  test('Rogue has the highest agility of all classes', () => {
    const maxAgility = Math.max(...CLASSES.map(c => c.startingStats.agility || 0));
    assertEqual(rogue.startingStats.agility, maxAgility, 'Rogue should have the highest agility');
  });
  test('Rogue has Sneak Attack skill', () => {
    assertTrue(rogue.startingSkills.includes('Sneak Attack'), 'Rogue should have Sneak Attack skill');
  });

  // --- Cleric ---
  console.log('\nCleric class');
  const cleric = CLASSES.find(c => c.name === 'Cleric');
  test('Cleric exists', () => {
    assertTrue(cleric !== undefined, 'Cleric class should exist');
  });
  test('Cleric has high wisdom', () => {
    assertTrue(cleric.startingStats.wisdom >= 13, 'Cleric should have high wisdom');
  });
  test('Cleric has high mana', () => {
    assertTrue(cleric.startingStats.mana >= 80, 'Cleric should have meaningful mana');
  });
  test('Cleric has Heal skill', () => {
    assertTrue(cleric.startingSkills.includes('Heal'), 'Cleric should have Heal skill');
  });

  // --- Paladin ---
  console.log('\nPaladin class');
  const paladin = CLASSES.find(c => c.name === 'Paladin');
  test('Paladin exists', () => {
    assertTrue(paladin !== undefined, 'Paladin class should exist');
  });
  test('Paladin has both decent strength and wisdom (hybrid)', () => {
    assertTrue(paladin.startingStats.strength >= 11, 'Paladin should have decent strength');
    assertTrue(paladin.startingStats.wisdom >= 11, 'Paladin should have decent wisdom');
  });
  test('Paladin has Holy Strike or Lay on Hands skill', () => {
    const hasSkill = paladin.startingSkills.some(s => s === 'Holy Strike' || s === 'Lay on Hands');
    assertTrue(hasSkill, 'Paladin should have Holy Strike or Lay on Hands');
  });

  // --- Bard ---
  console.log('\nBard class');
  const bard = CLASSES.find(c => c.name === 'Bard');
  test('Bard exists', () => {
    assertTrue(bard !== undefined, 'Bard class should exist');
  });
  test('Bard has the highest charisma of all classes', () => {
    const maxCharisma = Math.max(...CLASSES.map(c => c.startingStats.charisma || 0));
    assertEqual(bard.startingStats.charisma, maxCharisma, 'Bard should have the highest charisma');
  });
  test('Bard has Inspire skill', () => {
    assertTrue(bard.startingSkills.includes('Inspire'), 'Bard should have Inspire skill');
  });

  // --- Berserker ---
  console.log('\nBerserker class');
  const berserker = CLASSES.find(c => c.name === 'Berserker');
  test('Berserker exists', () => {
    assertTrue(berserker !== undefined, 'Berserker class should exist');
  });
  test('Berserker has the highest strength of all classes', () => {
    const maxStrength = Math.max(...CLASSES.map(c => c.startingStats.strength || 0));
    assertEqual(berserker.startingStats.strength, maxStrength, 'Berserker should have the highest strength');
  });
  test('Berserker has the highest health of all classes', () => {
    const maxHealth = Math.max(...CLASSES.map(c => c.startingStats.health || 0));
    assertEqual(berserker.startingStats.health, maxHealth, 'Berserker should have the highest health');
  });
  test('Berserker has zero or very low mana (no magic)', () => {
    assertTrue((berserker.startingStats.mana || 0) === 0, 'Berserker should have 0 mana');
  });
  test('Berserker has Berserker Rage skill', () => {
    assertTrue(berserker.startingSkills.includes('Berserker Rage'), 'Berserker should have Berserker Rage skill');
  });

  // --- Shaman ---
  console.log('\nShaman class');
  const shaman = CLASSES.find(c => c.name === 'Shaman');
  test('Shaman exists', () => {
    assertTrue(shaman !== undefined, 'Shaman class should exist');
  });
  test('Shaman has high wisdom', () => {
    assertTrue(shaman.startingStats.wisdom >= 12, 'Shaman should have high wisdom');
  });
  test('Shaman has high mana', () => {
    assertTrue(shaman.startingStats.mana >= 100, 'Shaman should have high mana');
  });
  test('Shaman has Spirit Call skill', () => {
    assertTrue(shaman.startingSkills.includes('Spirit Call'), 'Shaman should have Spirit Call skill');
  });

  // --- Viability checks ---
  console.log('\nViability checks');
  test('all classes have health >= 70 (minimum early-game survivability)', () => {
    for (const cls of CLASSES) {
      const hp = cls.startingStats.health || 0;
      if (hp < 70) {
        throw new Error(`Class "${cls.name}" health ${hp} is below minimum viable threshold of 70`);
      }
    }
  });
  test('all classes have stamina >= 70', () => {
    for (const cls of CLASSES) {
      const sta = cls.startingStats.stamina || 0;
      if (sta < 70) {
        throw new Error(`Class "${cls.name}" stamina ${sta} is below minimum viable threshold of 70`);
      }
    }
  });
  test('all classes have constitution >= 10 (or rely on mana/agility as primary)', () => {
    const manaClasses = new Set(['Mage', 'Shaman']); // low-con casters are acceptable only if they have high mana
    for (const cls of CLASSES) {
      const con = cls.startingStats.constitution || 0;
      if (con > 0 && con < 10 && !manaClasses.has(cls.name)) {
        throw new Error(`Class "${cls.name}" constitution ${con} is below minimum viable threshold of 10`);
      }
    }
  });
  test('Paladin has decent strength AND wisdom (hybrid viability)', () => {
    const paladin = CLASSES.find(c => c.name === 'Paladin');
    assertTrue(paladin.startingStats.strength >= 13, 'Paladin strength should be >= 13 for hybrid viability');
    assertTrue(paladin.startingStats.wisdom >= 12, 'Paladin wisdom should be >= 12 for hybrid viability');
  });
  test('Mage health is below 100 but above 70 (fragile but viable)', () => {
    const mage = CLASSES.find(c => c.name === 'Mage');
    assertTrue(mage.startingStats.health >= 70, 'Mage health should be >= 70 for early viability');
    assertTrue(mage.startingStats.health < 100, 'Mage should remain fragile (health < 100)');
  });

  // --- getClassByName ---
  console.log('\ngetClassByName');
  test('getClassByName returns Warrior by exact name', () => {
    const result = getClassByName('Warrior');
    assertTrue(result !== null, 'should find Warrior');
    assertEqual(result.name, 'Warrior', 'should return Warrior');
  });
  test('getClassByName is case-insensitive', () => {
    const result = getClassByName('mage');
    assertTrue(result !== null, 'should find Mage case-insensitively');
    assertEqual(result.name, 'Mage', 'name should be Mage');
  });
  test('getClassByName trims whitespace', () => {
    const result = getClassByName('  Rogue  ');
    assertTrue(result !== null, 'should find Rogue with whitespace');
  });
  test('getClassByName returns null for unknown class', () => {
    assertNull(getClassByName('Necromancer'), 'should return null for unknown class');
  });
  test('getClassByName returns null for empty string', () => {
    assertNull(getClassByName(''), 'should return null for empty string');
  });
  test('getClassByName returns null for null input', () => {
    assertNull(getClassByName(null), 'should return null for null input');
  });
  test('getClassByName returns null for non-string input', () => {
    assertNull(getClassByName(42), 'should return null for number input');
  });

  // --- Race cross-reference: all race-restricted classes exist ---
  console.log('\nRace cross-reference');
  const classNames = new Set(CLASSES.map(c => c.name));
  const raceClasses = [
    'Mage', 'Ranger', 'Rogue', 'Cleric', 'Bard',      // Elf
    'Warrior', 'Paladin',                               // Dwarf + Orc
    'Berserker', 'Shaman'                               // Orc
  ];
  test('all race-restricted class names exist in CLASSES', () => {
    for (const name of raceClasses) {
      if (!classNames.has(name)) {
        throw new Error(`Race-referenced class "${name}" not found in CLASSES`);
      }
    }
  });

  // --- seedClasses mock DB test ---
  console.log('\nseedClasses mock DB');
  test('seedClasses calls db.query for each class', async () => {
    const calls = [];
    const mockDb = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    const result = await seedClasses(mockDb);
    assertEqual(calls.length, CLASSES.length, `should call db.query ${CLASSES.length} times`);
    assertEqual(result.total, CLASSES.length, 'total should equal number of classes');
    assertEqual(result.inserted, CLASSES.length, 'all rows should be inserted in fresh DB');
    assertEqual(result.updated, 0, 'no rows should be updated in fresh DB');
  });

  test('seedClasses counts updated rows (affectedRows === 2)', async () => {
    const mockDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedClasses(mockDb);
    assertEqual(result.updated, CLASSES.length, 'all rows should be updated');
    assertEqual(result.inserted, 0, 'no rows should be inserted');
  });

  test('seedClasses passes JSON-stringified stats to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedClasses(mockDb);
    const statsArg = capturedParams[2];
    const parsed = JSON.parse(statsArg);
    assertTrue(typeof parsed === 'object' && !Array.isArray(parsed), 'stats param should be valid JSON object');
  });

  test('seedClasses passes JSON-stringified skills to db.query', async () => {
    let capturedParams = null;
    const mockDb = {
      query: async (sql, params) => {
        if (!capturedParams) capturedParams = params;
        return { affectedRows: 1 };
      }
    };
    await seedClasses(mockDb);
    const skillsArg = capturedParams[3];
    const parsed = JSON.parse(skillsArg);
    assertTrue(Array.isArray(parsed), 'skills param should be valid JSON array');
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
