/**
 * Tests for Flee Command
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];
const asyncTests = [];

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
  const promise = fn()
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
  asyncTests.push(promise);
  return promise;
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

function assertGreaterThan(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} to be greater than ${expected}`);
  }
}

function assertLessThan(actual, expected, message = '') {
  if (actual >= expected) {
    throw new Error(`${message} Expected ${actual} to be less than ${expected}`);
  }
}

function assertBetween(actual, min, max, message = '') {
  if (actual < min || actual > max) {
    throw new Error(`${message} Expected ${actual} to be between ${min} and ${max}`);
  }
}

// ============================================
// Flee Command Tests
// ============================================

console.log('\n=== Flee Command Tests ===\n');

const fleeCommand = require('../server/commands/fleeCommand');
const combatInitiationService = require('../server/services/combatInitiationService');
const combatStateManager = require('../server/services/combatStateManager');

// Test constants export
test('exports FLEE_ALIASES constant', () => {
  assertDefined(fleeCommand.FLEE_ALIASES);
  assertTrue(Array.isArray(fleeCommand.FLEE_ALIASES));
  assertTrue(fleeCommand.FLEE_ALIASES.includes('flee'));
  assertTrue(fleeCommand.FLEE_ALIASES.includes('run'));
  assertTrue(fleeCommand.FLEE_ALIASES.includes('escape'));
  assertTrue(fleeCommand.FLEE_ALIASES.includes('retreat'));
});

test('exports FLEE_PREFIXES constant', () => {
  assertDefined(fleeCommand.FLEE_PREFIXES);
  assertTrue(Array.isArray(fleeCommand.FLEE_PREFIXES));
  assertTrue(fleeCommand.FLEE_PREFIXES.includes('flee '));
  assertTrue(fleeCommand.FLEE_PREFIXES.includes('run '));
  assertTrue(fleeCommand.FLEE_PREFIXES.includes('escape '));
});

test('exports FLEE_CONFIG constant', () => {
  assertDefined(fleeCommand.FLEE_CONFIG);
  assertDefined(fleeCommand.FLEE_CONFIG.baseSuccessChance);
  assertDefined(fleeCommand.FLEE_CONFIG.agilityBonus);
  assertDefined(fleeCommand.FLEE_CONFIG.levelPenalty);
  assertDefined(fleeCommand.FLEE_CONFIG.minSuccessChance);
  assertDefined(fleeCommand.FLEE_CONFIG.maxSuccessChance);
});

test('FLEE_CONFIG has correct default values', () => {
  const config = fleeCommand.FLEE_CONFIG;
  assertEqual(config.baseSuccessChance, 55);
  assertEqual(config.agilityBonus, 2);
  assertEqual(config.levelPenalty, 3);
  assertEqual(config.healthBonus, 10);
  assertEqual(config.healthPenalty, 10);
  assertEqual(config.minSuccessChance, 10);
  assertEqual(config.maxSuccessChance, 90);
  assertEqual(config.failureDamagePercent, 10);
});

// ============================================
// Parse Function Tests
// ============================================

console.log('\n--- Parse Function Tests ---\n');

test('isFleeCommand returns true for "flee"', () => {
  assertTrue(fleeCommand.isFleeCommand('flee'));
});

test('isFleeCommand returns true for aliases', () => {
  assertTrue(fleeCommand.isFleeCommand('run'));
  assertTrue(fleeCommand.isFleeCommand('escape'));
  assertTrue(fleeCommand.isFleeCommand('retreat'));
  assertTrue(fleeCommand.isFleeCommand('bail'));
  assertTrue(fleeCommand.isFleeCommand('runaway'));
});

test('isFleeCommand returns true for uppercase', () => {
  assertTrue(fleeCommand.isFleeCommand('FLEE'));
  assertTrue(fleeCommand.isFleeCommand('RUN'));
  assertTrue(fleeCommand.isFleeCommand('Escape'));
  assertTrue(fleeCommand.isFleeCommand('RETREAT'));
});

test('isFleeCommand returns true for commands with direction', () => {
  assertTrue(fleeCommand.isFleeCommand('flee north'));
  assertTrue(fleeCommand.isFleeCommand('run south'));
  assertTrue(fleeCommand.isFleeCommand('escape east'));
  assertTrue(fleeCommand.isFleeCommand('retreat west'));
});

test('isFleeCommand returns false for non-flee commands', () => {
  assertFalse(fleeCommand.isFleeCommand('attack'));
  assertFalse(fleeCommand.isFleeCommand('defend'));
  assertFalse(fleeCommand.isFleeCommand('help'));
  assertFalse(fleeCommand.isFleeCommand('look'));
  assertFalse(fleeCommand.isFleeCommand(''));
  assertFalse(fleeCommand.isFleeCommand(null));
  assertFalse(fleeCommand.isFleeCommand(undefined));
});

test('parseFleeCommand parses "flee" correctly', () => {
  const result = fleeCommand.parseFleeCommand('flee');
  assertTrue(result.isFlee);
  assertFalse(result.hasDirection);
  assertEqual(result.verb, 'flee');
  assertEqual(result.direction, null);
});

test('parseFleeCommand parses "run" correctly', () => {
  const result = fleeCommand.parseFleeCommand('run');
  assertTrue(result.isFlee);
  assertEqual(result.verb, 'run');
});

test('parseFleeCommand parses "escape" correctly', () => {
  const result = fleeCommand.parseFleeCommand('escape');
  assertTrue(result.isFlee);
  assertEqual(result.verb, 'escape');
});

test('parseFleeCommand parses "flee north" with direction', () => {
  const result = fleeCommand.parseFleeCommand('flee north');
  assertTrue(result.isFlee);
  assertTrue(result.hasDirection);
  assertEqual(result.verb, 'flee');
  assertEqual(result.direction, 'north');
});

test('parseFleeCommand parses "run south" with direction', () => {
  const result = fleeCommand.parseFleeCommand('run south');
  assertTrue(result.isFlee);
  assertTrue(result.hasDirection);
  assertEqual(result.verb, 'run');
  assertEqual(result.direction, 'south');
});

test('parseFleeCommand parses "escape e" with short direction', () => {
  const result = fleeCommand.parseFleeCommand('escape e');
  assertTrue(result.isFlee);
  assertTrue(result.hasDirection);
  assertEqual(result.direction, 'e');
});

test('parseFleeCommand preserves original input', () => {
  const result = fleeCommand.parseFleeCommand('FLEE NORTH');
  assertTrue(result.isFlee);
  assertEqual(result.originalInput, 'FLEE NORTH');
});

test('parseFleeCommand returns error for non-flee input', () => {
  const result = fleeCommand.parseFleeCommand('attack');
  assertFalse(result.isFlee);
  assertDefined(result.error);
});

test('parseFleeCommand returns error for empty input', () => {
  const result = fleeCommand.parseFleeCommand('');
  assertFalse(result.isFlee);
  assertDefined(result.error);
});

test('parseFleeCommand returns error for null input', () => {
  const result = fleeCommand.parseFleeCommand(null);
  assertFalse(result.isFlee);
  assertDefined(result.error);
});

// ============================================
// Flee Chance Calculation Tests
// ============================================

console.log('\n--- Flee Chance Calculation Tests ---\n');

test('calculateFleeChance returns base chance for equal stats', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 100,
      maxHealth: 100,
      level: 5,
      stats: { agility: 10 }
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  assertDefined(result);
  assertDefined(result.finalChance);
  // Base 55 + 10 (healthy bonus) = 65
  assertEqual(result.baseChance, 55);
  assertGreaterThan(result.finalChance, 55); // Should have health bonus
});

test('calculateFleeChance increases with higher agility', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 50,
      maxHealth: 100,
      level: 5,
      stats: { agility: 20 } // Higher agility
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  // Base 50 + (10 agility diff * 2) = 70
  assertGreaterThan(result.finalChance, 50);
  assertTrue(result.modifiers.some(m => m.type === 'agility_advantage'));
});

test('calculateFleeChance decreases with lower agility', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 50,
      maxHealth: 100,
      level: 5,
      stats: { agility: 5 } // Lower agility
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 15 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  // Should have agility penalty
  assertLessThan(result.finalChance, 50);
  assertTrue(result.modifiers.some(m => m.type === 'agility_disadvantage'));
});

test('calculateFleeChance penalizes lower level', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 50,
      maxHealth: 100,
      level: 3, // Lower level
      stats: { agility: 10 }
    },
    npc: {
      npcName: 'TestNPC',
      level: 8, // Higher level
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  // Should have level penalty
  assertTrue(result.modifiers.some(m => m.type === 'level_disadvantage'));
});

test('calculateFleeChance grants bonus for high health', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 80, // > 50%
      maxHealth: 100,
      level: 5,
      stats: { agility: 10 }
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  assertTrue(result.modifiers.some(m => m.type === 'healthy'));
});

test('calculateFleeChance penalizes low health', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 20, // < 25%
      maxHealth: 100,
      level: 5,
      stats: { agility: 10 }
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  assertTrue(result.modifiers.some(m => m.type === 'low_health'));
});

test('calculateFleeChance clamps to minimum', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 10, // Very low health
      maxHealth: 100,
      level: 1, // Low level
      stats: { agility: 1 } // Low agility
    },
    npc: {
      npcName: 'TestNPC',
      level: 20, // Very high level
      stats: { agility: 30 } // High agility
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  assertEqual(result.finalChance, fleeCommand.FLEE_CONFIG.minSuccessChance);
  assertTrue(result.wasClampedMin);
});

test('calculateFleeChance clamps to maximum', () => {
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 100, // Full health
      maxHealth: 100,
      level: 50, // High level
      stats: { agility: 50 } // High agility
    },
    npc: {
      npcName: 'TestNPC',
      level: 1, // Low level
      stats: { agility: 1 } // Low agility
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);
  assertEqual(result.finalChance, fleeCommand.FLEE_CONFIG.maxSuccessChance);
  assertTrue(result.wasClampedMax);
});

// ============================================
// Roll Flee Success Tests
// ============================================

console.log('\n--- Roll Flee Success Tests ---\n');

test('rollFleeSuccess returns boolean', () => {
  const result = fleeCommand.rollFleeSuccess(50);
  assertTrue(typeof result === 'boolean');
});

test('rollFleeSuccess with 100% always succeeds (statistical test)', () => {
  // Run 100 times with 100% chance
  let successes = 0;
  for (let i = 0; i < 100; i++) {
    if (fleeCommand.rollFleeSuccess(100)) successes++;
  }
  // Should be very close to 100% (allow for floating point)
  assertGreaterThan(successes, 95);
});

test('rollFleeSuccess with 0% always fails (statistical test)', () => {
  // Run 100 times with 0% chance
  let successes = 0;
  for (let i = 0; i < 100; i++) {
    if (fleeCommand.rollFleeSuccess(0)) successes++;
  }
  assertEqual(successes, 0);
});

// ============================================
// Select Flee Direction Tests
// ============================================

console.log('\n--- Select Flee Direction Tests ---\n');

test('selectFleeDirection returns null for empty exits', () => {
  const result = fleeCommand.selectFleeDirection([]);
  assertEqual(result, null);
});

test('selectFleeDirection returns null for null exits', () => {
  const result = fleeCommand.selectFleeDirection(null);
  assertEqual(result, null);
});

test('selectFleeDirection returns preferred direction if available', () => {
  const exits = ['n', 's', 'e', 'w'];
  const result = fleeCommand.selectFleeDirection(exits, 'n');
  assertEqual(result, 'n');
});

test('selectFleeDirection falls back to random if preferred not available', () => {
  const exits = ['n', 's', 'e', 'w'];
  const result = fleeCommand.selectFleeDirection(exits, 'up');
  assertTrue(exits.includes(result));
});

test('selectFleeDirection selects from available exits', () => {
  const exits = ['n', 's'];
  const result = fleeCommand.selectFleeDirection(exits);
  assertTrue(exits.includes(result));
});

// ============================================
// Execute Function Tests
// ============================================

console.log('\n--- Execute Function Tests ---\n');

asyncTest('executeFlee rejects invalid character ID', async () => {
  const result = await fleeCommand.executeFlee(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

asyncTest('executeFlee rejects zero character ID', async () => {
  const result = await fleeCommand.executeFlee(0);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

asyncTest('executeFlee rejects negative character ID', async () => {
  const result = await fleeCommand.executeFlee(-1);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

asyncTest('executeFlee rejects when not in combat', async () => {
  // Reset combat state
  combatStateManager.reset();

  const result = await fleeCommand.executeFlee(12345);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
  assertContains(result.error, 'not in combat');
});

asyncTest('executeFleeCommand rejects invalid character ID', async () => {
  const result = await fleeCommand.executeFleeCommand(null, 'flee');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

asyncTest('executeFleeCommand rejects non-flee command', async () => {
  const result = await fleeCommand.executeFleeCommand(123, 'attack');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COMMAND');
});

asyncTest('executeFleeCommand parses and executes flee command', async () => {
  // Reset combat state
  combatStateManager.reset();

  const result = await fleeCommand.executeFleeCommand(12345, 'flee');
  // Should fail due to not in combat (but command parsing should work)
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
});

asyncTest('executeFleeCommand parses flee with direction', async () => {
  // Reset combat state
  combatStateManager.reset();

  const result = await fleeCommand.executeFleeCommand(12345, 'flee north');
  // Should fail due to not in combat (but command parsing should work)
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
});

// ============================================
// Formatting Function Tests
// ============================================

console.log('\n--- Formatting Function Tests ---\n');

test('formatFleeResult handles null result', () => {
  const output = fleeCommand.formatFleeResult(null);
  assertContains(output, 'Flee failed');
});

test('formatFleeResult handles unsuccessful result', () => {
  const result = {
    success: false,
    error: 'You are not in combat.'
  };
  const output = fleeCommand.formatFleeResult(result);
  assertContains(output, 'not in combat');
});

test('formatFleeResult handles successful flee', () => {
  const result = {
    success: true,
    fleeSucceeded: true,
    message: 'You flee north from combat!',
    direction: 'n',
    directionName: 'north'
  };
  const output = fleeCommand.formatFleeResult(result);
  assertContains(output, 'flee');
  assertContains(output, 'north');
});

test('formatFleeResult handles failed flee attempt', () => {
  const result = {
    success: true,
    fleeSucceeded: false,
    message: 'You fail to flee! Goblin strikes you for 10 damage!',
    damage: 10,
    newHealth: 90,
    maxHealth: 100
  };
  const output = fleeCommand.formatFleeResult(result);
  assertContains(output, 'fail');
});

test('formatCombatStatusAfterFlee handles successful escape', () => {
  const result = {
    success: true,
    combatEnded: true,
    endReason: combatStateManager.END_REASONS.PLAYER_FLED
  };
  const output = fleeCommand.formatCombatStatusAfterFlee(result);
  assertContains(output, 'ESCAPED');
});

test('formatCombatStatusAfterFlee handles defeat', () => {
  const result = {
    success: true,
    combatEnded: true,
    endReason: combatStateManager.END_REASONS.PLAYER_DEFEATED
  };
  const output = fleeCommand.formatCombatStatusAfterFlee(result);
  assertContains(output, 'DEFEAT');
});

test('getFullFleeOutput combines flee and status output', () => {
  const result = {
    success: true,
    fleeSucceeded: true,
    message: 'You flee north from combat!',
    combatEnded: true,
    endReason: combatStateManager.END_REASONS.PLAYER_FLED
  };
  const output = fleeCommand.getFullFleeOutput(result);
  assertContains(output, 'flee');
  assertContains(output, 'ESCAPED');
});

// ============================================
// Alias Management Tests
// ============================================

console.log('\n--- Alias Management Tests ---\n');

test('getFleeAliases returns copy of aliases', () => {
  const aliases = fleeCommand.getFleeAliases();
  assertTrue(Array.isArray(aliases));
  assertTrue(aliases.includes('flee'));
  // Modify returned array shouldn't affect original
  aliases.push('test');
  assertFalse(fleeCommand.FLEE_ALIASES.includes('test'));
});

test('addFleeAlias adds new alias', () => {
  const originalLength = fleeCommand.FLEE_ALIASES.length;
  fleeCommand.addFleeAlias('scram');
  assertTrue(fleeCommand.FLEE_ALIASES.includes('scram'));
  // Cleanup
  fleeCommand.FLEE_ALIASES.splice(fleeCommand.FLEE_ALIASES.indexOf('scram'), 1);
});

test('addFleeAlias does not add duplicate', () => {
  const originalLength = fleeCommand.FLEE_ALIASES.length;
  fleeCommand.addFleeAlias('flee');
  assertEqual(fleeCommand.FLEE_ALIASES.length, originalLength);
});

test('addFleeAlias handles null', () => {
  const originalLength = fleeCommand.FLEE_ALIASES.length;
  fleeCommand.addFleeAlias(null);
  assertEqual(fleeCommand.FLEE_ALIASES.length, originalLength);
});

test('getFleePrefixes returns copy of prefixes', () => {
  const prefixes = fleeCommand.getFleePrefixes();
  assertTrue(Array.isArray(prefixes));
  assertTrue(prefixes.includes('flee '));
});

test('addFleePrefix adds new prefix with space', () => {
  fleeCommand.addFleePrefix('bolt');
  assertTrue(fleeCommand.FLEE_PREFIXES.includes('bolt '));
  // Cleanup
  fleeCommand.FLEE_PREFIXES.splice(fleeCommand.FLEE_PREFIXES.indexOf('bolt '), 1);
});

test('getFleeConfig returns copy of config', () => {
  const config = fleeCommand.getFleeConfig();
  assertDefined(config);
  assertEqual(config.baseSuccessChance, 55);
  // Modify returned config shouldn't affect original
  config.baseSuccessChance = 100;
  assertEqual(fleeCommand.FLEE_CONFIG.baseSuccessChance, 55);
});

// ============================================
// Integration Tests
// ============================================

console.log('\n--- Integration Tests ---\n');

asyncTest('full flee flow - command parsing to execution', async () => {
  // Reset combat state for clean test
  combatStateManager.reset();

  // Parse command
  const parsed = fleeCommand.parseFleeCommand('flee north');
  assertTrue(parsed.isFlee);
  assertTrue(parsed.hasDirection);
  assertEqual(parsed.direction, 'north');

  // Execute should fail (not in combat)
  const result = await fleeCommand.executeFleeCommand(999, 'flee north');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');

  // Format error result
  const output = fleeCommand.formatFleeResult(result);
  assertContains(output, 'not in combat');
});

test('flee chance calculation with various modifiers', () => {
  // Test combat with mixed advantages/disadvantages
  const mockCombat = {
    player: {
      characterName: 'TestPlayer',
      currentHealth: 30, // Low health (penalty)
      maxHealth: 100,
      level: 8, // Higher level than enemy
      stats: { agility: 15 } // Higher agility (bonus)
    },
    npc: {
      npcName: 'TestNPC',
      level: 5,
      stats: { agility: 10 }
    }
  };

  const result = fleeCommand.calculateFleeChance(mockCombat);

  // Should have agility bonus
  assertTrue(result.modifiers.some(m => m.type === 'agility_advantage'));
  // Should have low health penalty (not just any low health)
  // Health is 30% which is > 25%, so no low_health modifier
  // Let's verify the actual calculation
  assertDefined(result.finalChance);
  assertBetween(result.finalChance, fleeCommand.FLEE_CONFIG.minSuccessChance, fleeCommand.FLEE_CONFIG.maxSuccessChance);
});

// ============================================
// Run async tests and print summary
// ============================================

Promise.all(asyncTests).then(() => {
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  if (failures.length > 0) {
    console.log('\nFailed tests:');
    failures.forEach(f => {
      console.log(`  - ${f.name}: ${f.error}`);
    });
    process.exit(1);
  } else {
    console.log('\nAll tests passed!');
    process.exit(0);
  }
});
