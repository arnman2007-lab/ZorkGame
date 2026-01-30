/**
 * Tests for Defend Command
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

// ============================================
// Defend Command Tests
// ============================================

console.log('\n=== Defend Command Tests ===\n');

const defendCommand = require('../server/commands/defendCommand');
const combatInitiationService = require('../server/services/combatInitiationService');
const combatStateManager = require('../server/services/combatStateManager');

// Test constants export
test('exports DEFEND_ALIASES constant', () => {
  assertDefined(defendCommand.DEFEND_ALIASES);
  assertTrue(Array.isArray(defendCommand.DEFEND_ALIASES));
  assertTrue(defendCommand.DEFEND_ALIASES.includes('defend'));
  assertTrue(defendCommand.DEFEND_ALIASES.includes('def'));
  assertTrue(defendCommand.DEFEND_ALIASES.includes('d'));
  assertTrue(defendCommand.DEFEND_ALIASES.includes('block'));
  assertTrue(defendCommand.DEFEND_ALIASES.includes('guard'));
});

test('exports DEFENSE_ACTIONS constant', () => {
  assertDefined(defendCommand.DEFENSE_ACTIONS);
  assertEqual(defendCommand.DEFENSE_ACTIONS.DEFEND, 'defend');
  assertEqual(defendCommand.DEFENSE_ACTIONS.DODGE, 'dodge');
  assertEqual(defendCommand.DEFENSE_ACTIONS.BLOCK, 'block');
  assertEqual(defendCommand.DEFENSE_ACTIONS.PARRY, 'parry');
});

test('exports DEFENSE_CONFIG constant', () => {
  assertDefined(defendCommand.DEFENSE_CONFIG);
  assertDefined(defendCommand.DEFENSE_CONFIG.defend);
  assertDefined(defendCommand.DEFENSE_CONFIG.dodge);
  assertDefined(defendCommand.DEFENSE_CONFIG.block);
  assertDefined(defendCommand.DEFENSE_CONFIG.parry);
});

test('DEFENSE_CONFIG has correct bonus values for defend', () => {
  const config = defendCommand.DEFENSE_CONFIG.defend;
  assertEqual(config.dodgeBonus, 15);
  assertEqual(config.defenseModifier, 0.5);
  assertEqual(config.blockBonus, 10);
  assertEqual(config.damageReduction, 0.25);
});

test('DEFENSE_CONFIG has correct bonus values for dodge', () => {
  const config = defendCommand.DEFENSE_CONFIG.dodge;
  assertEqual(config.dodgeBonus, 30);
  assertEqual(config.defenseModifier, 0);
  assertEqual(config.blockBonus, 0);
  assertEqual(config.damageReduction, 0);
});

test('DEFENSE_CONFIG has correct bonus values for block', () => {
  const config = defendCommand.DEFENSE_CONFIG.block;
  assertEqual(config.dodgeBonus, 0);
  assertEqual(config.defenseModifier, 0.25);
  assertEqual(config.blockBonus, 25);
  assertEqual(config.damageReduction, 0.5);
});

// ============================================
// Parse Function Tests
// ============================================

console.log('\n--- Parse Function Tests ---\n');

test('isDefendCommand returns true for "defend"', () => {
  assertTrue(defendCommand.isDefendCommand('defend'));
});

test('isDefendCommand returns true for aliases', () => {
  assertTrue(defendCommand.isDefendCommand('def'));
  assertTrue(defendCommand.isDefendCommand('d'));
  assertTrue(defendCommand.isDefendCommand('block'));
  assertTrue(defendCommand.isDefendCommand('guard'));
  assertTrue(defendCommand.isDefendCommand('brace'));
  assertTrue(defendCommand.isDefendCommand('parry'));
});

test('isDefendCommand returns true for uppercase', () => {
  assertTrue(defendCommand.isDefendCommand('DEFEND'));
  assertTrue(defendCommand.isDefendCommand('DEF'));
  assertTrue(defendCommand.isDefendCommand('Defend'));
});

test('isDefendCommand returns false for non-defend commands', () => {
  assertFalse(defendCommand.isDefendCommand('attack'));
  assertFalse(defendCommand.isDefendCommand('flee'));
  assertFalse(defendCommand.isDefendCommand('help'));
  assertFalse(defendCommand.isDefendCommand(''));
  assertFalse(defendCommand.isDefendCommand(null));
  assertFalse(defendCommand.isDefendCommand(undefined));
});

test('parseDefendCommand parses "defend" correctly', () => {
  const result = defendCommand.parseDefendCommand('defend');
  assertTrue(result.isDefend);
  assertEqual(result.action, 'defend');
  assertEqual(result.verb, 'defend');
});

test('parseDefendCommand parses "block" as block action', () => {
  const result = defendCommand.parseDefendCommand('block');
  assertTrue(result.isDefend);
  assertEqual(result.action, 'block');
});

test('parseDefendCommand parses "parry" as parry action', () => {
  const result = defendCommand.parseDefendCommand('parry');
  assertTrue(result.isDefend);
  assertEqual(result.action, 'parry');
});

test('parseDefendCommand parses "defend dodge" correctly', () => {
  const result = defendCommand.parseDefendCommand('defend dodge');
  assertTrue(result.isDefend);
  assertEqual(result.action, 'dodge');
});

test('parseDefendCommand parses "defend block" correctly', () => {
  const result = defendCommand.parseDefendCommand('defend block');
  assertTrue(result.isDefend);
  assertEqual(result.action, 'block');
});

test('parseDefendCommand returns error for invalid input', () => {
  const result = defendCommand.parseDefendCommand('attack');
  assertFalse(result.isDefend);
  assertDefined(result.error);
});

test('parseDefendCommand returns error for empty input', () => {
  const result = defendCommand.parseDefendCommand('');
  assertFalse(result.isDefend);
  assertDefined(result.error);
});

test('parseDefendCommand returns error for null input', () => {
  const result = defendCommand.parseDefendCommand(null);
  assertFalse(result.isDefend);
  assertDefined(result.error);
});

// ============================================
// Execute Function Tests
// ============================================

console.log('\n--- Execute Function Tests ---\n');

// Helper to set up a combat for testing
function setupTestCombat() {
  // Reset combat state
  combatInitiationService.reset();
  combatStateManager.reset();

  // Create a mock combat
  const combatId = `combat_${Date.now()}_test`;
  const combat = {
    id: combatId,
    state: combatStateManager.COMBAT_STATES.ACTIVE,
    locationId: 1,
    startedAt: Date.now(),
    turn: 1,
    currentTurn: 'player',
    player: {
      characterId: 1,
      characterName: 'TestPlayer',
      type: 'player',
      level: 5,
      currentHealth: 100,
      maxHealth: 100,
      currentMana: 50,
      maxMana: 50,
      stats: {
        attack: 15,
        defense: 10,
        strength: 12,
        agility: 10,
        speed: 10
      }
    },
    npc: {
      npcId: 1,
      npcName: 'Test Goblin',
      type: 'npc',
      currentHealth: 50,
      maxHealth: 50,
      stats: {
        attack: 10,
        defense: 5,
        strength: 8,
        agility: 8,
        speed: 8
      }
    },
    log: [],
    options: {}
  };

  // Register the test combat using the provided helper
  combatInitiationService._registerTestCombat(combat);

  return { combatId, combat };
}

test('executeDefend returns error for invalid character ID', () => {
  const result = defendCommand.executeDefend(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeDefend returns error for negative character ID', () => {
  const result = defendCommand.executeDefend(-1);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeDefend returns error for character not in combat', () => {
  combatInitiationService.reset();
  combatStateManager.reset();

  const result = defendCommand.executeDefend(999);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_IN_COMBAT');
});

test('executeDefend succeeds during player turn', () => {
  const { combatId, combat } = setupTestCombat();

  const result = defendCommand.executeDefend(1);
  assertTrue(result.success);
  assertEqual(result.combatId, combatId);
  assertEqual(result.action, 'defend');
  assertDefined(result.bonuses);
  assertContains(result.message, 'defensive stance');
});

test('executeDefend applies defense bonuses to combat', () => {
  const { combatId, combat } = setupTestCombat();

  const result = defendCommand.executeDefend(1, { action: 'dodge' });
  assertTrue(result.success);
  assertEqual(result.action, 'dodge');
  assertEqual(result.bonuses.dodgeBonus, 30);
});

test('executeDefend advances turn after defending', () => {
  const { combatId, combat } = setupTestCombat();

  // Before defend, it's player's turn
  assertEqual(combat.currentTurn, 'player');

  const result = defendCommand.executeDefend(1);
  assertTrue(result.success);

  // After defend, it should be NPC's turn
  const updatedCombat = combatInitiationService.getCombatById(combatId);
  assertEqual(updatedCombat.currentTurn, 'npc');
});

test('executeDefend fails when not player turn', () => {
  const { combatId, combat } = setupTestCombat();

  // Set turn to NPC
  combat.currentTurn = 'npc';

  const result = defendCommand.executeDefend(1);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'NOT_YOUR_TURN');
});

test('executeDefendCommand parses and executes correctly', () => {
  setupTestCombat();

  const result = defendCommand.executeDefendCommand(1, 'defend');
  assertTrue(result.success);
  assertEqual(result.action, 'defend');
});

test('executeDefendCommand handles dodge action', () => {
  setupTestCombat();

  const result = defendCommand.executeDefendCommand(1, 'defend dodge');
  assertTrue(result.success);
  assertEqual(result.action, 'dodge');
});

test('executeDefendCommand returns error for non-defend command', () => {
  setupTestCombat();

  const result = defendCommand.executeDefendCommand(1, 'attack');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COMMAND');
});

// ============================================
// Defense State Tests
// ============================================

console.log('\n--- Defense State Tests ---\n');

test('getDefenseState returns null when no defense active', () => {
  const { combatId } = setupTestCombat();

  const state = defendCommand.getDefenseState(combatId, 'player');
  assertEqual(state, null);
});

test('getDefenseState returns defense state after defending', () => {
  const { combatId, combat } = setupTestCombat();

  // Manually set defense state
  combat.defensiveStates = {
    player: {
      type: 'defend',
      bonuses: { dodgeBonus: 15 }
    }
  };

  const state = defendCommand.getDefenseState(combatId, 'player');
  assertDefined(state);
  assertEqual(state.type, 'defend');
  assertEqual(state.bonuses.dodgeBonus, 15);
});

test('clearDefenseState removes defense state', () => {
  const { combatId, combat } = setupTestCombat();

  // Set defense state
  combat.defensiveStates = {
    player: {
      type: 'defend',
      bonuses: { dodgeBonus: 15 }
    }
  };

  // Clear it
  defendCommand.clearDefenseState(combatId, 'player');

  // Verify it's gone
  const state = defendCommand.getDefenseState(combatId, 'player');
  assertEqual(state, null);
});

test('applyDefenseBonuses returns empty object for null state', () => {
  const bonuses = defendCommand.applyDefenseBonuses(null);
  assertEqual(Object.keys(bonuses).length, 0);
});

test('applyDefenseBonuses extracts bonuses from defense state', () => {
  const defenseState = {
    type: 'defend',
    bonuses: {
      dodgeBonus: 15,
      defenseModifier: 0.5,
      blockBonus: 10
    }
  };

  const bonuses = defendCommand.applyDefenseBonuses(defenseState);
  assertEqual(bonuses.dodgeBonus, 15);
  assertEqual(bonuses.defenseModifier, 0.5);
  assertEqual(bonuses.blockBonus, 10);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n--- Formatting Tests ---\n');

test('formatDefendResult returns error message on failure', () => {
  const result = { success: false, error: 'Not in combat' };
  const formatted = defendCommand.formatDefendResult(result);
  assertEqual(formatted, 'Not in combat');
});

test('formatDefendResult returns message and bonuses on success', () => {
  const result = {
    success: true,
    message: 'TestPlayer takes a defensive stance!',
    bonuses: {
      dodgeBonus: 15,
      defenseModifier: 0.5,
      blockBonus: 10,
      damageReduction: 0.25
    }
  };

  const formatted = defendCommand.formatDefendResult(result);
  assertContains(formatted, 'defensive stance');
  assertContains(formatted, '+15% dodge');
  assertContains(formatted, '+50% defense');
});

test('formatCombatStatusAfterDefend returns NPC message', () => {
  const { combatId, combat } = setupTestCombat();

  const result = {
    success: true,
    combatId
  };

  const formatted = defendCommand.formatCombatStatusAfterDefend(result);
  assertContains(formatted, 'Test Goblin');
  assertContains(formatted, 'prepares to attack');
});

test('getFullDefendOutput combines message and status', () => {
  const { combatId, combat } = setupTestCombat();

  const result = {
    success: true,
    combatId,
    message: 'TestPlayer takes a defensive stance!',
    bonuses: {
      dodgeBonus: 15
    }
  };

  const output = defendCommand.getFullDefendOutput(result);
  assertContains(output, 'defensive stance');
  assertContains(output, 'prepares to attack');
});

// ============================================
// Alias Management Tests
// ============================================

console.log('\n--- Alias Management Tests ---\n');

test('getDefendAliases returns copy of aliases', () => {
  const aliases = defendCommand.getDefendAliases();
  assertTrue(Array.isArray(aliases));
  assertTrue(aliases.includes('defend'));
});

test('addDefendAlias adds new alias', () => {
  const originalLength = defendCommand.getDefendAliases().length;

  defendCommand.addDefendAlias('shield');

  const newAliases = defendCommand.getDefendAliases();
  assertTrue(newAliases.includes('shield'));
});

test('addDefendAlias does not add duplicate', () => {
  const beforeLength = defendCommand.getDefendAliases().length;

  defendCommand.addDefendAlias('defend');

  const afterLength = defendCommand.getDefendAliases().length;
  assertEqual(afterLength, beforeLength);
});

test('getDefenseConfig returns copy of config', () => {
  const config = defendCommand.getDefenseConfig();
  assertDefined(config.defend);
  assertDefined(config.dodge);
  assertDefined(config.block);
  assertDefined(config.parry);
});

// ============================================
// Integration with Damage Calculation Tests
// ============================================

console.log('\n--- Integration Tests ---\n');

const damageCalculationService = require('../server/services/damageCalculationService');

test('defense bonuses affect dodge calculation', () => {
  // Test that dodge bonus increases dodge chance
  const defender = {
    stats: {
      agility: 10,
      dodgeChance: 5
    }
  };

  // Without bonus
  const baseDodge = damageCalculationService.calculateDodgeChance(defender.stats, {});

  // With bonus
  const boostedDodge = damageCalculationService.calculateDodgeChance(defender.stats, { dodgeBonus: 15 });

  assertTrue(boostedDodge > baseDodge, 'Dodge bonus should increase dodge chance');
  assertEqual(boostedDodge - baseDodge, 15, 'Dodge should increase by exact bonus amount');
});

test('defense bonuses affect defense calculation', () => {
  // Test that defense modifier increases effective defense
  const defender = {
    stats: {
      defense: 10,
      strength: 10
    }
  };

  // Without modifier
  const baseDefense = damageCalculationService.getEffectiveDefense(defender.stats, {});

  // With modifier (+50%)
  const boostedDefense = damageCalculationService.getEffectiveDefense(defender.stats, { defenseModifier: 0.5 });

  assertTrue(boostedDefense > baseDefense, 'Defense modifier should increase defense');
});

test('defense bonuses affect block calculation', () => {
  // Test that block bonus increases block chance
  const defender = {
    stats: {
      strength: 10,
      blockChance: 0
    }
  };

  // Without bonus (with shield)
  const baseBlock = damageCalculationService.calculateBlockChance(defender.stats, { hasShield: true });

  // With bonus
  const boostedBlock = damageCalculationService.calculateBlockChance(defender.stats, { hasShield: true, blockBonus: 10 });

  assertTrue(boostedBlock > baseBlock, 'Block bonus should increase block chance');
});

test('processAttack consumes defense state', () => {
  const { combatId, combat } = setupTestCombat();

  // Set player defending, then switch to NPC turn
  combat.defensiveStates = {
    player: {
      type: 'defend',
      bonuses: {
        dodgeBonus: 15,
        defenseModifier: 0.5
      }
    }
  };
  combat.currentTurn = 'npc';

  // NPC attacks player
  const result = damageCalculationService.processAttack(combatId, 'npc', {});

  assertTrue(result.success);
  assertTrue(result.defenseApplied, 'Defense should be applied');
  assertEqual(result.defenseType, 'defend');

  // Defense state should be consumed
  const remainingState = defendCommand.getDefenseState(combatId, 'player');
  assertEqual(remainingState, null, 'Defense state should be consumed after attack');
});

// ============================================
// Cleanup
// ============================================

// Reset combat state
combatInitiationService.reset();
combatStateManager.reset();

// ============================================
// Results
// ============================================

console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failures.length > 0) {
  console.log('\nFailures:');
  failures.forEach(f => {
    console.log(`  - ${f.name}: ${f.error}`);
  });
}

process.exit(failed > 0 ? 1 : 0);
