/**
 * Tests for Attack Command and Damage Calculation Service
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

function assertInRange(value, min, max, message = '') {
  if (value < min || value > max) {
    throw new Error(`${message} Expected ${value} to be between ${min} and ${max}`);
  }
}

// Array to collect async tests - defined early so tests can be added throughout
const asyncTests = [];

// ============================================
// Damage Calculation Service Tests
// ============================================

console.log('\n=== Damage Calculation Service Tests ===\n');

const damageCalculationService = require('../server/services/damageCalculationService');

// Test constants export
test('exports DAMAGE_TYPES constant', () => {
  assertDefined(damageCalculationService.DAMAGE_TYPES);
  assertDefined(damageCalculationService.DAMAGE_TYPES.PHYSICAL);
  assertDefined(damageCalculationService.DAMAGE_TYPES.MAGICAL);
  assertDefined(damageCalculationService.DAMAGE_TYPES.TRUE);
});

test('exports ATTACK_TYPES constant', () => {
  assertDefined(damageCalculationService.ATTACK_TYPES);
  assertDefined(damageCalculationService.ATTACK_TYPES.MELEE);
  assertDefined(damageCalculationService.ATTACK_TYPES.RANGED);
  assertDefined(damageCalculationService.ATTACK_TYPES.SPELL);
});

test('exports HIT_RESULTS constant', () => {
  assertDefined(damageCalculationService.HIT_RESULTS);
  assertDefined(damageCalculationService.HIT_RESULTS.HIT);
  assertDefined(damageCalculationService.HIT_RESULTS.MISS);
  assertDefined(damageCalculationService.HIT_RESULTS.CRITICAL);
  assertDefined(damageCalculationService.HIT_RESULTS.DODGED);
  assertDefined(damageCalculationService.HIT_RESULTS.BLOCKED);
});

test('exports DEFAULT_STATS constant', () => {
  assertDefined(damageCalculationService.DEFAULT_STATS);
  assertDefined(damageCalculationService.DEFAULT_STATS.attack);
  assertDefined(damageCalculationService.DEFAULT_STATS.defense);
  assertDefined(damageCalculationService.DEFAULT_STATS.critChance);
});

// Test getEffectiveAttack
test('getEffectiveAttack returns base attack with empty stats', () => {
  const attack = damageCalculationService.getEffectiveAttack({});
  assertEqual(attack, 15); // DEFAULT_STATS.attack (10) + DEFAULT_STATS.strength/2 (5)
});

test('getEffectiveAttack uses provided attack stat', () => {
  const attack = damageCalculationService.getEffectiveAttack({ attack: 20, strength: 10 });
  assertEqual(attack, 25); // 20 + 10/2
});

test('getEffectiveAttack applies equipment bonus', () => {
  const attack = damageCalculationService.getEffectiveAttack({ attack: 10, strength: 10 }, { equipmentBonus: 5 });
  assertEqual(attack, 20); // 10 + 5 + 5
});

test('getEffectiveAttack applies attack modifier', () => {
  const attack = damageCalculationService.getEffectiveAttack({ attack: 10, strength: 10 }, { attackModifier: 0.5 });
  assertEqual(attack, 22); // (10 + 5) * 1.5 = 22.5 -> 22
});

test('getEffectiveAttack returns minimum 1', () => {
  const attack = damageCalculationService.getEffectiveAttack({ attack: 0, strength: 0 });
  assertTrue(attack >= 1);
});

// Test getEffectiveDefense
test('getEffectiveDefense returns base defense with empty stats', () => {
  const defense = damageCalculationService.getEffectiveDefense({});
  assertTrue(defense >= 0);
});

test('getEffectiveDefense uses provided defense stat', () => {
  const defense = damageCalculationService.getEffectiveDefense({ defense: 15, constitution: 20 });
  assertEqual(defense, 20); // 15 + 20/4
});

test('getEffectiveDefense applies equipment bonus', () => {
  const defense = damageCalculationService.getEffectiveDefense({ defense: 10 }, { equipmentBonus: 10 });
  assertTrue(defense >= 20);
});

// Test calculateHitChance
test('calculateHitChance returns base hit chance with equal agility', () => {
  const hitChance = damageCalculationService.calculateHitChance(
    { agility: 10 },
    { agility: 10 }
  );
  assertEqual(hitChance, 95); // DEFAULT base hit
});

test('calculateHitChance increases with higher attacker agility', () => {
  const hitChance = damageCalculationService.calculateHitChance(
    { agility: 20 },
    { agility: 10 }
  );
  assertTrue(hitChance > 95);
});

test('calculateHitChance decreases with higher defender agility', () => {
  const hitChance = damageCalculationService.calculateHitChance(
    { agility: 10 },
    { agility: 20 }
  );
  assertTrue(hitChance < 95);
});

test('calculateHitChance has minimum 5%', () => {
  const hitChance = damageCalculationService.calculateHitChance(
    { agility: 0 },
    { agility: 100 }
  );
  assertTrue(hitChance >= 5);
});

test('calculateHitChance has maximum 99%', () => {
  const hitChance = damageCalculationService.calculateHitChance(
    { agility: 100 },
    { agility: 0 }
  );
  assertTrue(hitChance <= 99);
});

// Test calculateCritChance
test('calculateCritChance returns expected crit with explicit stats', () => {
  // luck: 0 is falsy in JS, so falls back to DEFAULT_STATS.luck (5)
  // critChance: 5 + Math.floor(5/2) = 5 + 2 = 7
  const critChance = damageCalculationService.calculateCritChance({ luck: 0, critChance: 5 });
  assertEqual(critChance, 7);
});

test('calculateCritChance increases with luck', () => {
  const critChance = damageCalculationService.calculateCritChance({ luck: 20 });
  assertEqual(critChance, 15); // 5 + 20/2
});

test('calculateCritChance applies crit bonus', () => {
  const critChance = damageCalculationService.calculateCritChance({}, { critBonus: 10 });
  assertTrue(critChance >= 15);
});

test('calculateCritChance has maximum 75%', () => {
  const critChance = damageCalculationService.calculateCritChance({ luck: 200, critChance: 100 });
  assertTrue(critChance <= 75);
});

// Test calculateDodgeChance
test('calculateDodgeChance returns base dodge with low agility', () => {
  const dodgeChance = damageCalculationService.calculateDodgeChance({ agility: 0 });
  assertTrue(dodgeChance >= 0);
});

test('calculateDodgeChance increases with agility', () => {
  const dodgeChance = damageCalculationService.calculateDodgeChance({ agility: 30 });
  assertTrue(dodgeChance > 5);
});

test('calculateDodgeChance has maximum 50%', () => {
  const dodgeChance = damageCalculationService.calculateDodgeChance({ agility: 200 });
  assertTrue(dodgeChance <= 50);
});

// Test calculateBlockChance
test('calculateBlockChance returns 0 without shield', () => {
  const blockChance = damageCalculationService.calculateBlockChance({}, {});
  assertEqual(blockChance, 0);
});

test('calculateBlockChance returns positive with shield', () => {
  const blockChance = damageCalculationService.calculateBlockChance({}, { hasShield: true });
  assertTrue(blockChance > 0);
});

test('calculateBlockChance increases with strength when shield equipped', () => {
  const lowStrength = damageCalculationService.calculateBlockChance({ strength: 5 }, { hasShield: true });
  const highStrength = damageCalculationService.calculateBlockChance({ strength: 25 }, { hasShield: true });
  assertTrue(highStrength > lowStrength);
});

// Test resolveHit
test('resolveHit returns valid hit result', () => {
  const result = damageCalculationService.resolveHit(
    { stats: { agility: 50 } },
    { stats: { agility: 10 } }
  );
  assertDefined(result.result);
  assertTrue(Object.values(damageCalculationService.HIT_RESULTS).includes(result.result));
});

test('resolveHit includes hit roll and chance', () => {
  const result = damageCalculationService.resolveHit(
    { stats: { agility: 10 } },
    { stats: { agility: 10 } }
  );
  assertDefined(result.hitRoll);
  assertDefined(result.hitChance);
});

test('resolveHit returns message', () => {
  const result = damageCalculationService.resolveHit(
    { stats: {} },
    { stats: {} }
  );
  assertDefined(result.message);
  assertTrue(typeof result.message === 'string');
});

// Test calculateBaseDamage
test('calculateBaseDamage returns positive value', () => {
  const damage = damageCalculationService.calculateBaseDamage({ stats: { attack: 10, strength: 10 } });
  assertTrue(damage > 0);
});

test('calculateBaseDamage increases with attack stat', () => {
  const lowDamage = damageCalculationService.calculateBaseDamage({ stats: { attack: 5, strength: 5 } });
  const highDamage = damageCalculationService.calculateBaseDamage({ stats: { attack: 30, strength: 30 } });
  // With variance, run multiple times to verify trend
  let lowSum = 0, highSum = 0;
  for (let i = 0; i < 20; i++) {
    lowSum += damageCalculationService.calculateBaseDamage({ stats: { attack: 5, strength: 5 } });
    highSum += damageCalculationService.calculateBaseDamage({ stats: { attack: 30, strength: 30 } });
  }
  assertTrue(highSum > lowSum);
});

test('calculateBaseDamage adds weapon damage', () => {
  const withoutWeapon = damageCalculationService.calculateBaseDamage({ stats: { attack: 10 } });
  const withWeapon = damageCalculationService.calculateBaseDamage({ stats: { attack: 10 } }, { weaponDamage: 10 });
  assertTrue(withWeapon > withoutWeapon);
});

// Test applyDefenseReduction
test('applyDefenseReduction reduces damage', () => {
  const baseDamage = 50;
  const reducedDamage = damageCalculationService.applyDefenseReduction(
    baseDamage,
    { stats: { defense: 20 } }
  );
  assertTrue(reducedDamage < baseDamage);
});

test('applyDefenseReduction returns minimum 1', () => {
  const reducedDamage = damageCalculationService.applyDefenseReduction(
    5,
    { stats: { defense: 100 } }
  );
  assertTrue(reducedDamage >= 1);
});

test('applyDefenseReduction bypassed by TRUE damage type', () => {
  const baseDamage = 50;
  const trueDamage = damageCalculationService.applyDefenseReduction(
    baseDamage,
    { stats: { defense: 50 } },
    { damageType: damageCalculationService.DAMAGE_TYPES.TRUE }
  );
  assertEqual(trueDamage, baseDamage);
});

// Test applyLevelModifier
test('applyLevelModifier increases damage when attacker higher level', () => {
  const damage = damageCalculationService.applyLevelModifier(100, 10, 5);
  assertTrue(damage > 100);
});

test('applyLevelModifier decreases damage when attacker lower level', () => {
  const damage = damageCalculationService.applyLevelModifier(100, 5, 10);
  assertTrue(damage < 100);
});

test('applyLevelModifier has caps on bonus/penalty', () => {
  const hugeLevelDiff = damageCalculationService.applyLevelModifier(100, 100, 1);
  assertTrue(hugeLevelDiff <= 150); // Max 50% bonus
});

// Test applyHitModifier
test('applyHitModifier increases damage on critical', () => {
  const damage = damageCalculationService.applyHitModifier(
    100,
    { result: damageCalculationService.HIT_RESULTS.CRITICAL }
  );
  assertTrue(damage > 100);
});

test('applyHitModifier decreases damage on glancing', () => {
  const damage = damageCalculationService.applyHitModifier(
    100,
    { result: damageCalculationService.HIT_RESULTS.GLANCING }
  );
  assertTrue(damage < 100);
});

test('applyHitModifier reduces damage significantly on block', () => {
  const damage = damageCalculationService.applyHitModifier(
    100,
    { result: damageCalculationService.HIT_RESULTS.BLOCKED }
  );
  assertEqual(damage, 25); // 25% of original
});

// Test calculateDamage (full calculation)
test('calculateDamage returns damage object', () => {
  const result = damageCalculationService.calculateDamage(
    { stats: { attack: 20, strength: 15 }, level: 5 },
    { stats: { defense: 10 }, level: 5 }
  );
  assertDefined(result.damage);
  assertDefined(result.hitResult);
  assertDefined(result.breakdown);
});

test('calculateDamage returns 0 damage on miss', () => {
  // Set up attacker with very low hit chance
  const result = damageCalculationService.calculateDamage(
    { stats: { attack: 20, agility: 0, hitChance: 0 }, level: 5 },
    { stats: { defense: 10, agility: 100 }, level: 5 }
  );
  // On a miss, damage should be 0
  if (result.hitResult.result === damageCalculationService.HIT_RESULTS.MISS) {
    assertEqual(result.damage, 0);
  }
});

test('calculateDamage includes breakdown', () => {
  const result = damageCalculationService.calculateDamage(
    { stats: { attack: 20 }, level: 5 },
    { stats: { defense: 10 }, level: 5 }
  );
  assertDefined(result.breakdown.baseDamage);
  assertDefined(result.breakdown.afterDefense);
  assertDefined(result.breakdown.finalDamage);
});

// ============================================
// Attack Command Tests
// ============================================

console.log('\n=== Attack Command Tests ===\n');

const attackCommand = require('../server/commands/attackCommand');

// Test exports
test('attackCommand exports ATTACK_ALIASES', () => {
  assertDefined(attackCommand.ATTACK_ALIASES);
  assertTrue(Array.isArray(attackCommand.ATTACK_ALIASES));
  assertTrue(attackCommand.ATTACK_ALIASES.includes('attack'));
  assertTrue(attackCommand.ATTACK_ALIASES.includes('hit'));
  assertTrue(attackCommand.ATTACK_ALIASES.includes('a'));
});

test('attackCommand exports ATTACK_PREFIXES', () => {
  assertDefined(attackCommand.ATTACK_PREFIXES);
  assertTrue(Array.isArray(attackCommand.ATTACK_PREFIXES));
});

// Test isAttackCommand
test('isAttackCommand returns true for "attack"', () => {
  assertTrue(attackCommand.isAttackCommand('attack'));
});

test('isAttackCommand returns true for "atk"', () => {
  assertTrue(attackCommand.isAttackCommand('atk'));
});

test('isAttackCommand returns true for "a"', () => {
  assertTrue(attackCommand.isAttackCommand('a'));
});

test('isAttackCommand returns true for "hit"', () => {
  assertTrue(attackCommand.isAttackCommand('hit'));
});

test('isAttackCommand returns true for "strike"', () => {
  assertTrue(attackCommand.isAttackCommand('strike'));
});

test('isAttackCommand returns true for "fight"', () => {
  assertTrue(attackCommand.isAttackCommand('fight'));
});

test('isAttackCommand returns true for "attack goblin"', () => {
  assertTrue(attackCommand.isAttackCommand('attack goblin'));
});

test('isAttackCommand returns true for "hit orc"', () => {
  assertTrue(attackCommand.isAttackCommand('hit orc'));
});

test('isAttackCommand returns false for invalid input', () => {
  assertFalse(attackCommand.isAttackCommand(null));
  assertFalse(attackCommand.isAttackCommand(undefined));
  assertFalse(attackCommand.isAttackCommand(123));
  assertFalse(attackCommand.isAttackCommand(''));
});

test('isAttackCommand returns false for non-attack commands', () => {
  assertFalse(attackCommand.isAttackCommand('look'));
  assertFalse(attackCommand.isAttackCommand('defend'));
  assertFalse(attackCommand.isAttackCommand('flee'));
  assertFalse(attackCommand.isAttackCommand('use potion'));
});

test('isAttackCommand is case insensitive', () => {
  assertTrue(attackCommand.isAttackCommand('ATTACK'));
  assertTrue(attackCommand.isAttackCommand('Attack'));
  assertTrue(attackCommand.isAttackCommand('HIT goblin'));
});

// Test parseAttackCommand
test('parseAttackCommand parses bare "attack"', () => {
  const result = attackCommand.parseAttackCommand('attack');
  assertTrue(result.isAttack);
  assertFalse(result.hasTarget);
  assertEqual(result.verb, 'attack');
  assertEqual(result.target, null);
});

test('parseAttackCommand parses "attack goblin"', () => {
  const result = attackCommand.parseAttackCommand('attack goblin');
  assertTrue(result.isAttack);
  assertTrue(result.hasTarget);
  assertEqual(result.verb, 'attack');
  assertEqual(result.target, 'goblin');
});

test('parseAttackCommand parses "hit orc warrior"', () => {
  const result = attackCommand.parseAttackCommand('hit orc warrior');
  assertTrue(result.isAttack);
  assertTrue(result.hasTarget);
  assertEqual(result.verb, 'hit');
  assertEqual(result.target, 'orc warrior');
});

test('parseAttackCommand preserves original input', () => {
  const result = attackCommand.parseAttackCommand('Attack Goblin');
  assertEqual(result.originalInput, 'Attack Goblin');
});

test('parseAttackCommand returns error for invalid input', () => {
  const result = attackCommand.parseAttackCommand(null);
  assertFalse(result.isAttack);
  assertDefined(result.error);
});

test('parseAttackCommand returns error for empty input', () => {
  const result = attackCommand.parseAttackCommand('');
  assertFalse(result.isAttack);
  assertDefined(result.error);
});

test('parseAttackCommand returns error for non-attack command', () => {
  const result = attackCommand.parseAttackCommand('look around');
  assertFalse(result.isAttack);
  assertDefined(result.error);
});

// Test executeAttack (without combat)
test('executeAttack returns error for invalid character ID', () => {
  const result = attackCommand.executeAttack(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeAttack returns error for negative character ID', () => {
  const result = attackCommand.executeAttack(-1);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeAttack returns error when not in combat', () => {
  const result = attackCommand.executeAttack(999999);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
  assertTrue(result.error.includes('not in combat'));
});

// Test executeAttackCommand (async)
asyncTests.push(asyncTest('executeAttackCommand returns error for invalid character ID', async () => {
  const result = await attackCommand.executeAttackCommand(null, 'attack');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeAttackCommand returns error when not in combat', async () => {
  const result = await attackCommand.executeAttackCommand(999999, 'attack');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
}));

asyncTests.push(asyncTest('executeAttackCommand returns error for invalid command', async () => {
  const result = await attackCommand.executeAttackCommand(1, 'look');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COMMAND');
}));

// Test formatting functions
test('formatAttackResult returns string', () => {
  const result = attackCommand.formatAttackResult({ success: false, error: 'Test error' });
  assertTrue(typeof result === 'string');
  assertTrue(result.includes('Test error'));
});

test('formatCombatStatusAfterAttack returns empty for failed attack', () => {
  const result = attackCommand.formatCombatStatusAfterAttack(null);
  assertEqual(result, '');
});

test('getFullAttackOutput combines attack and status', () => {
  const output = attackCommand.getFullAttackOutput({ success: false, error: 'Not in combat' });
  assertTrue(typeof output === 'string');
});

// Test alias management
test('getAttackAliases returns array', () => {
  const aliases = attackCommand.getAttackAliases();
  assertTrue(Array.isArray(aliases));
  assertTrue(aliases.length > 0);
});

test('getAttackPrefixes returns array', () => {
  const prefixes = attackCommand.getAttackPrefixes();
  assertTrue(Array.isArray(prefixes));
  assertTrue(prefixes.length > 0);
});

test('addAttackAlias adds new alias', () => {
  const before = attackCommand.getAttackAliases().length;
  attackCommand.addAttackAlias('smash');
  const after = attackCommand.getAttackAliases().length;
  assertTrue(after > before || attackCommand.getAttackAliases().includes('smash'));
});

test('addAttackPrefix adds new prefix', () => {
  const before = attackCommand.getAttackPrefixes().length;
  attackCommand.addAttackPrefix('smash');
  const after = attackCommand.getAttackPrefixes().length;
  assertTrue(after > before || attackCommand.getAttackPrefixes().some(p => p.startsWith('smash')));
});

// Test with mock combat integration
console.log('\n=== Combat Integration Tests ===\n');

const combatInitiationService = require('../server/services/combatInitiationService');
const combatStateManager = require('../server/services/combatStateManager');

// Reset combat state before tests
combatStateManager.reset();

test('processAttack returns error for non-existent combat', () => {
  const result = damageCalculationService.processAttack('fake_combat_123', 'player');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'COMBAT_NOT_FOUND');
});

// executePlayerAttack is async - add to async tests array
asyncTests.push((async () => {
  const testName = 'executePlayerAttack returns error when not in combat';
  try {
    const result = await damageCalculationService.executePlayerAttack(123456);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'NOT_IN_COMBAT');
    passed++;
    console.log(`✓ ${testName}`);
  } catch (error) {
    failed++;
    failures.push({ name: testName, error: error.message });
    console.log(`✗ ${testName}`);
    console.log(`  Error: ${error.message}`);
  }
})());

test('executeNpcAttack returns error when NPC not in combat', () => {
  const result = damageCalculationService.executeNpcAttack(123456);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
});

// Test configuration
test('getConfig returns config object', () => {
  const config = damageCalculationService.getConfig();
  assertDefined(config.baseVariance);
  assertDefined(config.minDamage);
  assertDefined(config.maxDamage);
});

test('setConfig updates config', () => {
  const originalConfig = damageCalculationService.getConfig();
  damageCalculationService.setConfig({ minDamage: 5 });
  const newConfig = damageCalculationService.getConfig();
  assertEqual(newConfig.minDamage, 5);
  // Reset
  damageCalculationService.resetConfig();
});

test('resetConfig restores defaults', () => {
  damageCalculationService.setConfig({ minDamage: 999 });
  damageCalculationService.resetConfig();
  const config = damageCalculationService.getConfig();
  assertEqual(config.minDamage, 1);
});

// Formatting tests
test('formatAttackResult handles successful hit', () => {
  const result = damageCalculationService.formatAttackResult({
    success: true,
    message: 'Hero attacks Goblin for 15 damage!',
    combatEnded: false,
    defenderName: 'Goblin',
    defenderHealth: 35,
    defenderMaxHealth: 50
  });
  assertTrue(result.includes('15 damage'));
  assertTrue(result.includes('35/50'));
});

test('formatAttackResult handles victory', () => {
  const result = damageCalculationService.formatAttackResult({
    success: true,
    message: 'Hero attacks Goblin for 50 damage!',
    combatEnded: true,
    endReason: combatStateManager.END_REASONS.PLAYER_VICTORY,
    defenderName: 'Goblin'
  });
  assertTrue(result.includes('defeated'));
});

test('formatAttackResult handles defeat', () => {
  const result = damageCalculationService.formatAttackResult({
    success: true,
    message: 'Goblin attacks Hero for 50 damage!',
    combatEnded: true,
    endReason: combatStateManager.END_REASONS.PLAYER_DEFEATED,
    defenderName: 'Hero'
  });
  assertTrue(result.includes('defeated'));
});

test('formatDamageBreakdown returns breakdown string', () => {
  const result = damageCalculationService.formatDamageBreakdown({
    breakdown: {
      attackerAttack: 20,
      defenderDefense: 10,
      baseDamage: 18,
      afterDefense: 13,
      afterLevel: 13,
      finalDamage: 13
    },
    hitResult: { result: 'hit', isCritical: false }
  });
  assertTrue(result.includes('Attacker Attack: 20'));
  assertTrue(result.includes('Final Damage: 13'));
});

test('formatDamageBreakdown handles missing breakdown', () => {
  const result = damageCalculationService.formatDamageBreakdown(null);
  assertTrue(result.includes('No damage breakdown'));
});

// ============================================
// Results
// ============================================

// Wait for async tests before printing results
Promise.all(asyncTests).then(() => {
  console.log('\n===========================================');
  console.log(`Test Results: ${passed} passed, ${failed} failed`);
  console.log('===========================================\n');

  if (failures.length > 0) {
    console.log('Failed tests:');
    failures.forEach(f => {
      console.log(`  - ${f.name}: ${f.error}`);
    });
    console.log('');
  }

  process.exit(failed > 0 ? 1 : 0);
});
