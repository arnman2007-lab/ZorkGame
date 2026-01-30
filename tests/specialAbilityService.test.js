/**
 * Tests for Special Ability Service
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function asyncTest(name, fn) {
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      failures.push({ name, error: error.message });
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected defined value, got ${value}`);
  }
}

function assertContains(str, substring, message = '') {
  if (!str || !str.includes(substring)) {
    throw new Error(`${message} Expected "${str}" to contain "${substring}"`);
  }
}

function assertGreater(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} to be greater than ${expected}`);
  }
}

// ============================================
// Special Ability Service Tests
// ============================================

console.log('\n=== Special Ability Service Tests ===\n');

const specialAbilityService = require('../server/services/specialAbilityService');

// Test constants exports
test('exports ABILITY_TYPES constant', () => {
  assertDefined(specialAbilityService.ABILITY_TYPES);
  assertEqual(specialAbilityService.ABILITY_TYPES.DAMAGE, 'damage');
  assertEqual(specialAbilityService.ABILITY_TYPES.HEAL, 'heal');
  assertEqual(specialAbilityService.ABILITY_TYPES.BUFF, 'buff');
  assertEqual(specialAbilityService.ABILITY_TYPES.DEBUFF, 'debuff');
  assertEqual(specialAbilityService.ABILITY_TYPES.DAMAGE_OVER_TIME, 'dot');
  assertEqual(specialAbilityService.ABILITY_TYPES.HEAL_OVER_TIME, 'hot');
});

test('exports ABILITY_DAMAGE_TYPES constant', () => {
  assertDefined(specialAbilityService.ABILITY_DAMAGE_TYPES);
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.PHYSICAL, 'physical');
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.MAGICAL, 'magical');
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.FIRE, 'fire');
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.ICE, 'ice');
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.HOLY, 'holy');
  assertEqual(specialAbilityService.ABILITY_DAMAGE_TYPES.DARK, 'dark');
});

test('exports TARGET_TYPES constant', () => {
  assertDefined(specialAbilityService.TARGET_TYPES);
  assertEqual(specialAbilityService.TARGET_TYPES.SELF, 'self');
  assertEqual(specialAbilityService.TARGET_TYPES.ENEMY, 'enemy');
  assertEqual(specialAbilityService.TARGET_TYPES.ALLY, 'ally');
});

test('exports CLASS_ABILITIES constant with classes', () => {
  assertDefined(specialAbilityService.CLASS_ABILITIES);
  assertTrue(Object.keys(specialAbilityService.CLASS_ABILITIES).length > 0);
  assertDefined(specialAbilityService.CLASS_ABILITIES.Warrior);
  assertDefined(specialAbilityService.CLASS_ABILITIES.Mage);
  assertDefined(specialAbilityService.CLASS_ABILITIES.Rogue);
  assertDefined(specialAbilityService.CLASS_ABILITIES.Cleric);
});

// Test getClassAbilities
test('getClassAbilities returns abilities for Warrior', () => {
  const abilities = specialAbilityService.getClassAbilities('Warrior');
  assertTrue(Array.isArray(abilities));
  assertTrue(abilities.length >= 3, 'Warrior should have at least 3 abilities');
  assertTrue(abilities.some(a => a.name === 'Power Strike'));
  assertTrue(abilities.some(a => a.name === 'Battle Cry'));
});

test('getClassAbilities returns abilities for Mage', () => {
  const abilities = specialAbilityService.getClassAbilities('Mage');
  assertTrue(Array.isArray(abilities));
  assertTrue(abilities.length >= 3, 'Mage should have at least 3 abilities');
  assertTrue(abilities.some(a => a.name === 'Fireball'));
  assertTrue(abilities.some(a => a.name === 'Frost Nova'));
});

test('getClassAbilities returns abilities for case-insensitive class names', () => {
  const lower = specialAbilityService.getClassAbilities('warrior');
  const upper = specialAbilityService.getClassAbilities('WARRIOR');
  const mixed = specialAbilityService.getClassAbilities('WaRrIoR');

  assertEqual(lower.length, upper.length);
  assertEqual(lower.length, mixed.length);
  assertTrue(lower.length >= 3);
});

test('getClassAbilities returns empty array for invalid class', () => {
  const abilities = specialAbilityService.getClassAbilities('InvalidClass');
  assertTrue(Array.isArray(abilities));
  assertEqual(abilities.length, 0);
});

test('getClassAbilities returns empty array for null/undefined', () => {
  assertEqual(specialAbilityService.getClassAbilities(null).length, 0);
  assertEqual(specialAbilityService.getClassAbilities(undefined).length, 0);
  assertEqual(specialAbilityService.getClassAbilities('').length, 0);
});

// Test getAbilityById
test('getAbilityById returns ability for valid ID', () => {
  const ability = specialAbilityService.getAbilityById('warrior_power_strike');
  assertDefined(ability);
  assertEqual(ability.name, 'Power Strike');
  assertEqual(ability.className, 'Warrior');
});

test('getAbilityById returns ability for mage ability', () => {
  const ability = specialAbilityService.getAbilityById('mage_fireball');
  assertDefined(ability);
  assertEqual(ability.name, 'Fireball');
  assertEqual(ability.className, 'Mage');
  assertEqual(ability.damageType, 'fire');
});

test('getAbilityById returns null for invalid ID', () => {
  const ability = specialAbilityService.getAbilityById('invalid_ability_id');
  assertEqual(ability, null);
});

test('getAbilityById returns null for null/undefined', () => {
  assertEqual(specialAbilityService.getAbilityById(null), null);
  assertEqual(specialAbilityService.getAbilityById(undefined), null);
});

// Test getAbilityByName
test('getAbilityByName finds ability by exact name', () => {
  const ability = specialAbilityService.getAbilityByName('Warrior', 'Power Strike');
  assertDefined(ability);
  assertEqual(ability.id, 'warrior_power_strike');
});

test('getAbilityByName finds ability by partial name', () => {
  const ability = specialAbilityService.getAbilityByName('Warrior', 'power');
  assertDefined(ability);
  assertEqual(ability.name, 'Power Strike');
});

test('getAbilityByName is case-insensitive', () => {
  const ability1 = specialAbilityService.getAbilityByName('Warrior', 'POWER STRIKE');
  const ability2 = specialAbilityService.getAbilityByName('Warrior', 'power strike');
  assertDefined(ability1);
  assertDefined(ability2);
  assertEqual(ability1.id, ability2.id);
});

test('getAbilityByName returns null for wrong class', () => {
  const ability = specialAbilityService.getAbilityByName('Mage', 'Power Strike');
  assertEqual(ability, null);
});

test('getAbilityByName finds ability by ID as well', () => {
  const ability = specialAbilityService.getAbilityByName('Mage', 'fireball');
  assertDefined(ability);
  assertEqual(ability.name, 'Fireball');
});

// Test getAvailableAbilities
test('getAvailableAbilities returns only level-appropriate abilities', () => {
  const level1 = specialAbilityService.getAvailableAbilities('Warrior', 1);
  const level5 = specialAbilityService.getAvailableAbilities('Warrior', 5);
  const level10 = specialAbilityService.getAvailableAbilities('Warrior', 10);

  // At level 1, only level 1 abilities should be available
  assertTrue(level1.every(a => a.levelRequired <= 1));

  // At level 5, should have more abilities
  assertTrue(level5.length >= level1.length);
  assertTrue(level5.every(a => a.levelRequired <= 5));

  // At level 10, should have all abilities
  assertTrue(level10.length >= level5.length);
});

test('getAvailableAbilities defaults to level 1', () => {
  const abilities = specialAbilityService.getAvailableAbilities('Warrior');
  assertTrue(abilities.every(a => a.levelRequired <= 1));
});

// Test hasAbility
test('hasAbility returns true for valid class+ability+level', () => {
  assertTrue(specialAbilityService.hasAbility('Warrior', 'warrior_power_strike', 1));
  assertTrue(specialAbilityService.hasAbility('Mage', 'mage_fireball', 1));
});

test('hasAbility returns false for wrong class', () => {
  assertFalse(specialAbilityService.hasAbility('Mage', 'warrior_power_strike', 10));
});

test('hasAbility returns false for level too low', () => {
  // Battle Cry requires level 3
  assertFalse(specialAbilityService.hasAbility('Warrior', 'warrior_battle_cry', 1));
  assertTrue(specialAbilityService.hasAbility('Warrior', 'warrior_battle_cry', 3));
});

test('hasAbility returns false for invalid ability', () => {
  assertFalse(specialAbilityService.hasAbility('Warrior', 'invalid_ability', 10));
});

// Test cooldown management
test('getCooldown returns 0 for ability not on cooldown', () => {
  specialAbilityService.reset();
  const cd = specialAbilityService.getCooldown(123, 'warrior_power_strike');
  assertEqual(cd, 0);
});

test('setCooldown sets cooldown correctly', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 3);
  assertEqual(specialAbilityService.getCooldown(123, 'warrior_power_strike'), 3);
});

test('tickCooldowns reduces cooldowns by 1', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 3);
  specialAbilityService.setCooldown(123, 'warrior_battle_cry', 5);

  specialAbilityService.tickCooldowns(123);

  assertEqual(specialAbilityService.getCooldown(123, 'warrior_power_strike'), 2);
  assertEqual(specialAbilityService.getCooldown(123, 'warrior_battle_cry'), 4);
});

test('tickCooldowns does not go below 0', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 1);

  specialAbilityService.tickCooldowns(123);
  assertEqual(specialAbilityService.getCooldown(123, 'warrior_power_strike'), 0);

  specialAbilityService.tickCooldowns(123);
  assertEqual(specialAbilityService.getCooldown(123, 'warrior_power_strike'), 0);
});

test('clearCooldowns removes all cooldowns for character', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 3);
  specialAbilityService.setCooldown(123, 'warrior_battle_cry', 5);

  specialAbilityService.clearCooldowns(123);

  assertEqual(specialAbilityService.getCooldown(123, 'warrior_power_strike'), 0);
  assertEqual(specialAbilityService.getCooldown(123, 'warrior_battle_cry'), 0);
});

test('getAllCooldowns returns map of cooldowns', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 3);
  specialAbilityService.setCooldown(123, 'warrior_battle_cry', 5);

  const cooldowns = specialAbilityService.getAllCooldowns(123);

  assertEqual(cooldowns['warrior_power_strike'], 3);
  assertEqual(cooldowns['warrior_battle_cry'], 5);
});

test('getAllCooldowns excludes zero cooldowns', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 0);
  specialAbilityService.setCooldown(123, 'warrior_battle_cry', 5);

  const cooldowns = specialAbilityService.getAllCooldowns(123);

  assertFalse('warrior_power_strike' in cooldowns);
  assertEqual(cooldowns['warrior_battle_cry'], 5);
});

// Test active effects management
test('addActiveEffect adds effect to participant', () => {
  specialAbilityService.reset();

  const effect = {
    name: 'Test Buff',
    type: 'buff',
    attackBonus: 0.25,
    duration: 3
  };

  specialAbilityService.addActiveEffect('combat1', 'player', effect);

  const effects = specialAbilityService.getActiveEffects('combat1', 'player');
  assertEqual(effects.length, 1);
  assertEqual(effects[0].name, 'Test Buff');
  assertEqual(effects[0].turnsRemaining, 3);
});

test('getActiveEffects returns empty array for no effects', () => {
  specialAbilityService.reset();
  const effects = specialAbilityService.getActiveEffects('nonexistent', 'player');
  assertTrue(Array.isArray(effects));
  assertEqual(effects.length, 0);
});

test('getEffectModifiers calculates cumulative modifiers', () => {
  specialAbilityService.reset();

  // Add multiple effects
  specialAbilityService.addActiveEffect('combat1', 'player', {
    name: 'Buff 1',
    attackBonus: 0.20,
    duration: 2
  });

  specialAbilityService.addActiveEffect('combat1', 'player', {
    name: 'Buff 2',
    attackBonus: 0.10,
    defenseBonus: 0.15,
    duration: 2
  });

  const modifiers = specialAbilityService.getEffectModifiers('combat1', 'player');

  // Use tolerance for floating point comparison
  assertTrue(Math.abs(modifiers.attackBonus - 0.30) < 0.0001, `attackBonus should be ~0.30, got ${modifiers.attackBonus}`);
  assertTrue(Math.abs(modifiers.defenseBonus - 0.15) < 0.0001, `defenseBonus should be ~0.15, got ${modifiers.defenseBonus}`);
});

test('getEffectModifiers handles debuffs (reductions)', () => {
  specialAbilityService.reset();

  specialAbilityService.addActiveEffect('combat1', 'npc', {
    name: 'Debuff',
    attackReduction: 0.25,
    agilityReduction: 0.30,
    duration: 2
  });

  const modifiers = specialAbilityService.getEffectModifiers('combat1', 'npc');

  assertEqual(modifiers.attackBonus, -0.25);
  assertEqual(modifiers.agilityBonus, -0.30);
});

test('processEffectsOnTurnStart applies DoT damage', () => {
  specialAbilityService.reset();

  specialAbilityService.addActiveEffect('combat1', 'npc', {
    name: 'Poison',
    dotDamage: 10,
    duration: 3
  });

  const result = specialAbilityService.processEffectsOnTurnStart('combat1', 'npc');

  assertEqual(result.damage, 10);
  assertEqual(result.healing, 0);
  assertTrue(result.messages.some(m => m.includes('Poison')));
});

test('processEffectsOnTurnStart applies HoT healing', () => {
  specialAbilityService.reset();

  specialAbilityService.addActiveEffect('combat1', 'player', {
    name: 'Regeneration',
    hotHeal: 15,
    duration: 2
  });

  const result = specialAbilityService.processEffectsOnTurnStart('combat1', 'player');

  assertEqual(result.damage, 0);
  assertEqual(result.healing, 15);
  assertTrue(result.messages.some(m => m.includes('Regeneration')));
});

test('processEffectsOnTurnStart expires effects', () => {
  specialAbilityService.reset();

  specialAbilityService.addActiveEffect('combat1', 'player', {
    name: 'Short Buff',
    attackBonus: 0.10,
    duration: 1
  });

  // First tick - should still exist
  let effects = specialAbilityService.getActiveEffects('combat1', 'player');
  assertEqual(effects.length, 1);

  // Process turn - should expire
  const result = specialAbilityService.processEffectsOnTurnStart('combat1', 'player');
  assertEqual(result.expired.length, 1);
  assertEqual(result.expired[0].name, 'Short Buff');

  // Should be gone now
  effects = specialAbilityService.getActiveEffects('combat1', 'player');
  assertEqual(effects.length, 0);
});

test('clearCombatEffects removes all effects for combat', () => {
  specialAbilityService.reset();

  specialAbilityService.addActiveEffect('combat1', 'player', { name: 'Buff', duration: 3 });
  specialAbilityService.addActiveEffect('combat1', 'npc', { name: 'Debuff', duration: 3 });

  specialAbilityService.clearCombatEffects('combat1');

  assertEqual(specialAbilityService.getActiveEffects('combat1', 'player').length, 0);
  assertEqual(specialAbilityService.getActiveEffects('combat1', 'npc').length, 0);
});

// Test damage calculation
test('calculateAbilityDamage handles baseDamage', () => {
  const ability = {
    effects: { baseDamage: 25 }
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, {});
  assertEqual(damage, 25);
});

test('calculateAbilityDamage handles damageMultiplier', () => {
  const ability = {
    effects: { damageMultiplier: 1.5 }
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, { attack: 20 });
  assertEqual(damage, 30); // 20 * 1.5
});

test('calculateAbilityDamage handles intelligenceScaling', () => {
  const ability = {
    effects: { baseDamage: 10, intelligenceScaling: 0.5 }
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, { intelligence: 20 });
  assertEqual(damage, 20); // 10 + (20 * 0.5)
});

test('calculateAbilityDamage handles wisdomScaling', () => {
  const ability = {
    effects: { baseDamage: 15, wisdomScaling: 0.6 }
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, { wisdom: 25 });
  assertEqual(damage, 30); // 15 + (25 * 0.6)
});

test('calculateAbilityDamage handles multiple hits', () => {
  const ability = {
    effects: { damageMultiplier: 0.6, hits: 3 }
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, { attack: 20 });
  assertEqual(damage, 36); // (20 * 0.6) * 3
});

test('calculateAbilityDamage minimum is 1', () => {
  const ability = {
    effects: {}
  };

  const damage = specialAbilityService.calculateAbilityDamage(ability, {});
  assertEqual(damage, 1);
});

// Test healing calculation
test('calculateAbilityHealing handles baseHeal', () => {
  const ability = {
    effects: { baseHeal: 30 }
  };

  const healing = specialAbilityService.calculateAbilityHealing(ability, {});
  assertEqual(healing, 30);
});

test('calculateAbilityHealing handles wisdomScaling', () => {
  const ability = {
    effects: { baseHeal: 20, wisdomScaling: 0.5 }
  };

  const healing = specialAbilityService.calculateAbilityHealing(ability, { wisdom: 20 });
  assertEqual(healing, 30); // 20 + (20 * 0.5)
});

test('calculateAbilityHealing handles initialHeal for HoT', () => {
  const ability = {
    effects: { initialHeal: 15 }
  };

  const healing = specialAbilityService.calculateAbilityHealing(ability, {});
  assertEqual(healing, 15);
});

// Test formatting functions
test('formatAbility returns formatted string', () => {
  const ability = specialAbilityService.getAbilityById('warrior_power_strike');
  const formatted = specialAbilityService.formatAbility(ability);

  assertContains(formatted, 'Power Strike');
  assertContains(formatted, 'Mana:');
  assertContains(formatted, 'Cooldown:');
});

test('formatAbility shows cooldown status', () => {
  specialAbilityService.reset();
  specialAbilityService.setCooldown(123, 'warrior_power_strike', 2);

  const ability = specialAbilityService.getAbilityById('warrior_power_strike');
  const formatted = specialAbilityService.formatAbility(ability, 123);

  assertContains(formatted, 'ON COOLDOWN');
  assertContains(formatted, '2');
});

test('formatClassAbilities returns formatted list', () => {
  const formatted = specialAbilityService.formatClassAbilities('Warrior', 5, null);

  assertContains(formatted, 'Warrior');
  assertContains(formatted, 'Power Strike');
  assertContains(formatted, 'Battle Cry');
});

test('formatClassAbilities marks locked abilities', () => {
  const formatted = specialAbilityService.formatClassAbilities('Warrior', 1, null);

  // Shield Bash requires level 5, should be locked
  if (formatted.includes('Shield Bash')) {
    assertContains(formatted, '[LOCKED]');
  }
});

test('formatAbilityResult handles success result', () => {
  const result = {
    success: true,
    ability: { name: 'Fireball' },
    messages: ['You cast Fireball for 30 damage!'],
    manaCost: 20,
    cooldown: 1,
    damage: 30,
    targetHealth: 70,
    targetMaxHealth: 100
  };

  const formatted = specialAbilityService.formatAbilityResult(result);
  assertContains(formatted, 'Fireball');
  assertContains(formatted, '30');
});

test('formatAbilityResult handles error result', () => {
  const result = {
    success: false,
    error: 'Not enough mana'
  };

  const formatted = specialAbilityService.formatAbilityResult(result);
  assertContains(formatted, 'Not enough mana');
});

// Test utility functions
test('getClassesWithAbilities returns all classes', () => {
  const classes = specialAbilityService.getClassesWithAbilities();

  assertTrue(Array.isArray(classes));
  assertTrue(classes.length >= 8);
  assertTrue(classes.includes('Warrior'));
  assertTrue(classes.includes('Mage'));
  assertTrue(classes.includes('Rogue'));
  assertTrue(classes.includes('Cleric'));
});

test('classHasAbilities returns true for valid classes', () => {
  assertTrue(specialAbilityService.classHasAbilities('Warrior'));
  assertTrue(specialAbilityService.classHasAbilities('Mage'));
  assertTrue(specialAbilityService.classHasAbilities('warrior')); // case insensitive
});

test('classHasAbilities returns false for invalid classes', () => {
  assertFalse(specialAbilityService.classHasAbilities('InvalidClass'));
  assertFalse(specialAbilityService.classHasAbilities(''));
});

// Test all classes have abilities
test('all defined classes have at least 3 abilities', () => {
  const classes = specialAbilityService.getClassesWithAbilities();

  for (const className of classes) {
    const abilities = specialAbilityService.getClassAbilities(className);
    assertTrue(abilities.length >= 3, `${className} should have at least 3 abilities, got ${abilities.length}`);
  }
});

// Test ability structure
test('all abilities have required fields', () => {
  const classes = specialAbilityService.getClassesWithAbilities();

  for (const className of classes) {
    const abilities = specialAbilityService.getClassAbilities(className);

    for (const ability of abilities) {
      assertDefined(ability.id, `${className} ability missing id`);
      assertDefined(ability.name, `${className} ability missing name`);
      assertDefined(ability.description, `${className} ability missing description`);
      assertDefined(ability.type, `${ability.name} missing type`);
      assertDefined(ability.manaCost, `${ability.name} missing manaCost`);
      assertDefined(ability.cooldown, `${ability.name} missing cooldown`);
      assertDefined(ability.levelRequired, `${ability.name} missing levelRequired`);
      assertDefined(ability.effects, `${ability.name} missing effects`);
    }
  }
});

test('all damage abilities have damageType', () => {
  const classes = specialAbilityService.getClassesWithAbilities();

  for (const className of classes) {
    const abilities = specialAbilityService.getClassAbilities(className);

    for (const ability of abilities) {
      if (ability.type === specialAbilityService.ABILITY_TYPES.DAMAGE ||
          ability.type === specialAbilityService.ABILITY_TYPES.DAMAGE_OVER_TIME) {
        assertDefined(ability.damageType, `${ability.name} (damage) missing damageType`);
      }
    }
  }
});

// Test reset function
test('reset clears all state', () => {
  specialAbilityService.setCooldown(123, 'test', 5);
  specialAbilityService.addActiveEffect('combat1', 'player', { name: 'Test', duration: 3 });

  specialAbilityService.reset();

  assertEqual(specialAbilityService.getCooldown(123, 'test'), 0);
  assertEqual(specialAbilityService.getActiveEffects('combat1', 'player').length, 0);
});

// Final cleanup
specialAbilityService.reset();

// ============================================
// Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => {
    console.log(`  - ${f.name}: ${f.error}`);
  });
  process.exit(1);
}

console.log('\nAll tests passed!');
process.exit(0);
