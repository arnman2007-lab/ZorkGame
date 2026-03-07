/**
 * Races Seed Tests
 * Validates race definitions and helper functions without a DB connection.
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

const { RACES, getRaceByName, seedRaces } = require('../database/seeds/races');

async function runTests() {
  console.log('\nRaces Seed Tests');
  console.log('================');

  // --- Module exports ---
  console.log('\nModule exports');
  test('RACES is an array', () => {
    assertTrue(Array.isArray(RACES), 'RACES should be an array');
  });
  test('RACES contains exactly 5 races', () => {
    assertEqual(RACES.length, 5, 'should have 5 races');
  });
  test('getRaceByName is a function', () => {
    assertEqual(typeof getRaceByName, 'function', 'getRaceByName should be a function');
  });
  test('seedRaces is a function', () => {
    assertEqual(typeof seedRaces, 'function', 'seedRaces should be a function');
  });

  // --- Race data structure ---
  console.log('\nRace data structure');
  test('every race has a non-empty name', () => {
    for (const race of RACES) {
      if (!race.name || typeof race.name !== 'string' || !race.name.trim()) {
        throw new Error(`Race missing valid name: ${JSON.stringify(race)}`);
      }
    }
  });
  test('every race has a non-empty description', () => {
    for (const race of RACES) {
      if (!race.description || typeof race.description !== 'string' || race.description.trim().length < 10) {
        throw new Error(`Race "${race.name}" missing valid description`);
      }
    }
  });
  test('every race has a statBonuses object', () => {
    for (const race of RACES) {
      if (typeof race.statBonuses !== 'object' || Array.isArray(race.statBonuses) || race.statBonuses === null) {
        throw new Error(`Race "${race.name}" statBonuses should be a plain object`);
      }
    }
  });
  test('every race has an availableClasses array', () => {
    for (const race of RACES) {
      if (!Array.isArray(race.availableClasses)) {
        throw new Error(`Race "${race.name}" availableClasses should be an array`);
      }
    }
  });
  test('all statBonus keys are valid stats', () => {
    for (const race of RACES) {
      for (const key of Object.keys(race.statBonuses)) {
        if (!VALID_STATS.includes(key)) {
          throw new Error(`Race "${race.name}" has invalid stat bonus key: "${key}"`);
        }
      }
    }
  });
  test('all statBonus values are numbers', () => {
    for (const race of RACES) {
      for (const [key, val] of Object.entries(race.statBonuses)) {
        if (typeof val !== 'number') {
          throw new Error(`Race "${race.name}" stat "${key}" value is not a number: ${val}`);
        }
      }
    }
  });
  test('all availableClasses entries are non-empty strings', () => {
    for (const race of RACES) {
      for (const cls of race.availableClasses) {
        if (typeof cls !== 'string' || !cls.trim()) {
          throw new Error(`Race "${race.name}" has invalid availableClasses entry: ${JSON.stringify(cls)}`);
        }
      }
    }
  });
  test('all race names are unique', () => {
    const names = RACES.map(r => r.name.toLowerCase());
    const unique = new Set(names);
    if (unique.size !== names.length) {
      throw new Error('Duplicate race names found');
    }
  });

  // --- Human ---
  console.log('\nHuman race');
  const human = RACES.find(r => r.name === 'Human');
  test('Human exists', () => {
    assertTrue(human !== undefined, 'Human race should exist');
  });
  test('Human has no stat bonuses (balanced)', () => {
    assertEqual(Object.keys(human.statBonuses).length, 0, 'Human should have no stat bonuses');
  });
  test('Human has no class restrictions', () => {
    assertEqual(human.availableClasses.length, 0, 'Human availableClasses should be empty (no restrictions)');
  });

  // --- Elf ---
  console.log('\nElf race');
  const elf = RACES.find(r => r.name === 'Elf');
  test('Elf exists', () => {
    assertTrue(elf !== undefined, 'Elf race should exist');
  });
  test('Elf has positive agility bonus', () => {
    assertTrue(elf.statBonuses.agility > 0, 'Elf should have positive agility bonus');
  });
  test('Elf has positive intelligence bonus', () => {
    assertTrue(elf.statBonuses.intelligence > 0, 'Elf should have positive intelligence bonus');
  });
  test('Elf has negative constitution (glass cannon trade-off)', () => {
    assertTrue(elf.statBonuses.constitution < 0, 'Elf should have negative constitution');
  });
  test('Elf has class restrictions', () => {
    assertTrue(elf.availableClasses.length > 0, 'Elf should have class restrictions');
  });
  test('Elf can play Mage', () => {
    assertTrue(elf.availableClasses.includes('Mage'), 'Elf should be able to play Mage');
  });
  test('Elf can play Ranger', () => {
    assertTrue(elf.availableClasses.includes('Ranger'), 'Elf should be able to play Ranger');
  });

  // --- Dwarf ---
  console.log('\nDwarf race');
  const dwarf = RACES.find(r => r.name === 'Dwarf');
  test('Dwarf exists', () => {
    assertTrue(dwarf !== undefined, 'Dwarf race should exist');
  });
  test('Dwarf has positive strength bonus', () => {
    assertTrue(dwarf.statBonuses.strength > 0, 'Dwarf should have positive strength bonus');
  });
  test('Dwarf has positive constitution bonus', () => {
    assertTrue(dwarf.statBonuses.constitution > 0, 'Dwarf should have positive constitution bonus');
  });
  test('Dwarf has negative agility (slow but sturdy)', () => {
    assertTrue(dwarf.statBonuses.agility < 0, 'Dwarf should have negative agility');
  });
  test('Dwarf can play Warrior', () => {
    assertTrue(dwarf.availableClasses.includes('Warrior'), 'Dwarf should be able to play Warrior');
  });

  // --- Halfling ---
  console.log('\nHalfling race');
  const halfling = RACES.find(r => r.name === 'Halfling');
  test('Halfling exists', () => {
    assertTrue(halfling !== undefined, 'Halfling race should exist');
  });
  test('Halfling has positive agility bonus', () => {
    assertTrue(halfling.statBonuses.agility > 0, 'Halfling should have positive agility bonus');
  });
  test('Halfling has positive charisma bonus', () => {
    assertTrue(halfling.statBonuses.charisma > 0, 'Halfling should have positive charisma bonus');
  });
  test('Halfling has negative strength', () => {
    assertTrue(halfling.statBonuses.strength < 0, 'Halfling should have negative strength');
  });
  test('Halfling can play Rogue', () => {
    assertTrue(halfling.availableClasses.includes('Rogue'), 'Halfling should be able to play Rogue');
  });

  // --- Orc ---
  console.log('\nOrc race');
  const orc = RACES.find(r => r.name === 'Orc');
  test('Orc exists', () => {
    assertTrue(orc !== undefined, 'Orc race should exist');
  });
  test('Orc has the highest strength bonus of all races', () => {
    const maxStrength = Math.max(...RACES.map(r => r.statBonuses.strength || 0));
    assertEqual(orc.statBonuses.strength, maxStrength, 'Orc should have the highest strength');
  });
  test('Orc has a health bonus', () => {
    assertTrue(orc.statBonuses.health > 0, 'Orc should have positive health bonus');
  });
  test('Orc has negative intelligence', () => {
    assertTrue(orc.statBonuses.intelligence < 0, 'Orc should have negative intelligence');
  });
  test('Orc has negative charisma', () => {
    assertTrue(orc.statBonuses.charisma < 0, 'Orc should have negative charisma');
  });
  test('Orc can play Warrior', () => {
    assertTrue(orc.availableClasses.includes('Warrior'), 'Orc should be able to play Warrior');
  });

  // --- Balance check ---
  console.log('\nBalance check');
  const PRIMARY_STATS = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];
  test('each non-Human race has a net primary stat bonus of exactly +2', () => {
    const nonHuman = RACES.filter(r => r.name !== 'Human');
    for (const race of nonHuman) {
      const net = PRIMARY_STATS.reduce((sum, stat) => sum + (race.statBonuses[stat] || 0), 0);
      if (net !== 2) {
        throw new Error(`Race "${race.name}" has net primary stat bonus of ${net}, expected 2`);
      }
    }
  });
  test('each non-Human race has at least one negative primary stat (trade-off)', () => {
    const nonHuman = RACES.filter(r => r.name !== 'Human');
    for (const race of nonHuman) {
      const hasNegative = PRIMARY_STATS.some(stat => (race.statBonuses[stat] || 0) < 0);
      if (!hasNegative) {
        throw new Error(`Race "${race.name}" has no negative primary stat penalties`);
      }
    }
  });
  test('Human has no stat bonuses (neutral baseline)', () => {
    const human = RACES.find(r => r.name === 'Human');
    const totalBonus = Object.values(human.statBonuses).reduce((s, v) => s + v, 0);
    if (totalBonus !== 0) {
      throw new Error(`Human should have 0 total bonus but has ${totalBonus}`);
    }
  });

  // --- getRaceByName ---
  console.log('\ngetRaceByName');
  test('getRaceByName returns Human by exact name', () => {
    const result = getRaceByName('Human');
    assertTrue(result !== null, 'should find Human');
    assertEqual(result.name, 'Human', 'should return Human');
  });
  test('getRaceByName is case-insensitive', () => {
    const result = getRaceByName('elf');
    assertTrue(result !== null, 'should find Elf case-insensitively');
    assertEqual(result.name, 'Elf', 'name should be Elf');
  });
  test('getRaceByName trims whitespace', () => {
    const result = getRaceByName('  Dwarf  ');
    assertTrue(result !== null, 'should find Dwarf with whitespace');
  });
  test('getRaceByName returns null for unknown race', () => {
    assertNull(getRaceByName('Vampire'), 'should return null for unknown race');
  });
  test('getRaceByName returns null for empty string', () => {
    assertNull(getRaceByName(''), 'should return null for empty string');
  });
  test('getRaceByName returns null for null input', () => {
    assertNull(getRaceByName(null), 'should return null for null input');
  });
  test('getRaceByName returns null for non-string input', () => {
    assertNull(getRaceByName(42), 'should return null for number input');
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
