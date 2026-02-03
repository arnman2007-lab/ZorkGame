/**
 * Tests for Death Handler Service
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

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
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
// Death Handler Service Tests
// ============================================

console.log('\n=== Death Handler Service Tests ===\n');

const deathHandlerService = require('../server/services/deathHandlerService');
const combatInitiationService = require('../server/services/combatInitiationService');
const combatStateManager = require('../server/services/combatStateManager');

// Reset before tests
deathHandlerService.reset();
combatStateManager.reset();

// ============================================
// Constants Tests
// ============================================

console.log('\n--- Constants Tests ---\n');

test('DEATH_RESULT_CODES should be defined', () => {
  assertDefined(deathHandlerService.DEATH_RESULT_CODES);
  assertEqual(deathHandlerService.DEATH_RESULT_CODES.SUCCESS, 'success');
  assertEqual(deathHandlerService.DEATH_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
  assertEqual(deathHandlerService.DEATH_RESULT_CODES.ALREADY_DEAD, 'already_dead');
  assertEqual(deathHandlerService.DEATH_RESULT_CODES.INVALID_CHARACTER_ID, 'invalid_character_id');
});

test('DEATH_CAUSES should be defined', () => {
  assertDefined(deathHandlerService.DEATH_CAUSES);
  assertEqual(deathHandlerService.DEATH_CAUSES.COMBAT, 'combat');
  assertEqual(deathHandlerService.DEATH_CAUSES.FALL, 'fall');
  assertEqual(deathHandlerService.DEATH_CAUSES.ENVIRONMENTAL, 'environmental');
  assertEqual(deathHandlerService.DEATH_CAUSES.POISON, 'poison');
  assertEqual(deathHandlerService.DEATH_CAUSES.ADMIN, 'admin');
  assertEqual(deathHandlerService.DEATH_CAUSES.UNKNOWN, 'unknown');
});

test('DEATH_EVENTS should be defined', () => {
  assertDefined(deathHandlerService.DEATH_EVENTS);
  assertEqual(deathHandlerService.DEATH_EVENTS.PLAYER_DIED, 'player_died');
  assertEqual(deathHandlerService.DEATH_EVENTS.DEATH_PROCESSED, 'death_processed');
  assertEqual(deathHandlerService.DEATH_EVENTS.INVENTORY_SAVED, 'inventory_saved');
  assertEqual(deathHandlerService.DEATH_EVENTS.COMBAT_CLEANED, 'combat_cleaned');
});

// ============================================
// isCharacterDead Tests
// ============================================

console.log('\n--- isCharacterDead Tests ---\n');

test('isCharacterDead should return false for alive character', () => {
  deathHandlerService.reset();
  assertFalse(deathHandlerService.isCharacterDead(999));
});

test('isCharacterDead should return false for non-existent character', () => {
  assertFalse(deathHandlerService.isCharacterDead(0));
  assertFalse(deathHandlerService.isCharacterDead(-1));
});

// ============================================
// getDeathData Tests
// ============================================

console.log('\n--- getDeathData Tests ---\n');

test('getDeathData should return null for alive character', () => {
  deathHandlerService.reset();
  const data = deathHandlerService.getDeathData(999);
  assertEqual(data, null);
});

// ============================================
// removeFromCombat Tests
// ============================================

console.log('\n--- removeFromCombat Tests ---\n');

test('removeFromCombat should return wasInCombat: false when not in combat', () => {
  combatStateManager.reset();
  const result = deathHandlerService.removeFromCombat(999);
  assertFalse(result.wasInCombat);
  assertContains(result.message, 'not in combat');
});

test('removeFromCombat should end combat when character is in combat', () => {
  combatStateManager.reset();

  // Create a mock combat
  const mockCombat = {
    id: 'test_combat_death_1',
    state: 'active',
    locationId: 1,
    turn: 1,
    currentTurn: 'player',
    player: {
      characterId: 100,
      characterName: 'TestHero',
      currentHealth: 0,
      maxHealth: 100
    },
    npc: {
      npcId: 200,
      npcName: 'TestGoblin',
      currentHealth: 50,
      maxHealth: 50
    },
    log: [],
    startedAt: Date.now()
  };

  combatInitiationService._registerTestCombat(mockCombat);

  const result = deathHandlerService.removeFromCombat(100);
  assertTrue(result.wasInCombat);
  assertEqual(result.combatId, 'test_combat_death_1');
  assertEqual(result.npcName, 'TestGoblin');
});

// ============================================
// handleDeath Validation Tests
// ============================================

console.log('\n--- handleDeath Validation Tests ---\n');

testAsync('handleDeath should reject invalid character ID (null)', async () => {
  const result = await deathHandlerService.handleDeath(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathHandlerService.DEATH_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('handleDeath should reject invalid character ID (0)', async () => {
  const result = await deathHandlerService.handleDeath(0);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathHandlerService.DEATH_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('handleDeath should reject invalid character ID (negative)', async () => {
  const result = await deathHandlerService.handleDeath(-1);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathHandlerService.DEATH_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('handleDeath should reject invalid character ID (string)', async () => {
  const result = await deathHandlerService.handleDeath('abc');
  assertFalse(result.success);
  assertEqual(result.errorCode, deathHandlerService.DEATH_RESULT_CODES.INVALID_CHARACTER_ID);
});

// ============================================
// formatDeathMessage Tests
// ============================================

console.log('\n--- formatDeathMessage Tests ---\n');

test('formatDeathMessage should format combat death with killer', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.COMBAT,
    'Goblin King'
  );
  assertContains(message, 'Hero');
  assertContains(message, 'slain');
  assertContains(message, 'Goblin King');
});

test('formatDeathMessage should format combat death without killer', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.COMBAT
  );
  assertContains(message, 'Hero');
  assertContains(message, 'fallen in battle');
});

test('formatDeathMessage should format fall death', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.FALL
  );
  assertContains(message, 'Hero');
  assertContains(message, 'fell');
});

test('formatDeathMessage should format environmental death', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.ENVIRONMENTAL
  );
  assertContains(message, 'Hero');
  assertContains(message, 'environment');
});

test('formatDeathMessage should format poison death', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.POISON
  );
  assertContains(message, 'Hero');
  assertContains(message, 'poison');
});

test('formatDeathMessage should format admin death', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.ADMIN
  );
  assertContains(message, 'Hero');
  assertContains(message, 'gods');
});

test('formatDeathMessage should format unknown death', () => {
  const message = deathHandlerService.formatDeathMessage(
    'Hero',
    deathHandlerService.DEATH_CAUSES.UNKNOWN
  );
  assertContains(message, 'Hero');
  assertContains(message, 'died');
});

// ============================================
// formatDeathStatus Tests
// ============================================

console.log('\n--- formatDeathStatus Tests ---\n');

test('formatDeathStatus should return alive message for non-dead character', () => {
  deathHandlerService.reset();
  const status = deathHandlerService.formatDeathStatus(999);
  assertContains(status, 'alive');
});

// ============================================
// Event Listener Tests
// ============================================

console.log('\n--- Event Listener Tests ---\n');

test('onDeathEvent should register event listener', () => {
  deathHandlerService.reset();
  let eventFired = false;

  deathHandlerService.onDeathEvent(
    deathHandlerService.DEATH_EVENTS.PLAYER_DIED,
    () => { eventFired = true; }
  );

  // Stats should show listener registered
  const stats = deathHandlerService.getStats();
  assertEqual(stats.eventListeners, 1);
});

test('offDeathEvent should remove event listener', () => {
  deathHandlerService.reset();

  const listener = () => {};
  deathHandlerService.onDeathEvent(deathHandlerService.DEATH_EVENTS.PLAYER_DIED, listener);

  let stats = deathHandlerService.getStats();
  assertEqual(stats.eventListeners, 1);

  deathHandlerService.offDeathEvent(deathHandlerService.DEATH_EVENTS.PLAYER_DIED, listener);

  stats = deathHandlerService.getStats();
  assertEqual(stats.eventListeners, 0);
});

// ============================================
// clearDeathState Tests
// ============================================

console.log('\n--- clearDeathState Tests ---\n');

test('clearDeathState should return error for non-dead character', () => {
  deathHandlerService.reset();
  const result = deathHandlerService.clearDeathState(999);
  assertFalse(result.success);
  assertFalse(result.wasInDeadState);
});

// ============================================
// Query Function Tests
// ============================================

console.log('\n--- Query Function Tests ---\n');

test('getAllDeadCharacters should return empty array initially', () => {
  deathHandlerService.reset();
  const dead = deathHandlerService.getAllDeadCharacters();
  assertEqual(dead.length, 0);
});

test('getDeadCharacterCount should return 0 initially', () => {
  deathHandlerService.reset();
  const count = deathHandlerService.getDeadCharacterCount();
  assertEqual(count, 0);
});

// ============================================
// getStats Tests
// ============================================

console.log('\n--- getStats Tests ---\n');

test('getStats should return statistics object', () => {
  deathHandlerService.reset();
  const stats = deathHandlerService.getStats();

  assertDefined(stats);
  assertEqual(stats.deadCharacters, 0);
  assertEqual(stats.eventListeners, 0);
});

// ============================================
// reset Tests
// ============================================

console.log('\n--- reset Tests ---\n');

test('reset should clear all state', () => {
  // Add a listener first
  deathHandlerService.onDeathEvent('test', () => {});

  // Reset
  deathHandlerService.reset();

  const stats = deathHandlerService.getStats();
  assertEqual(stats.deadCharacters, 0);
  assertEqual(stats.eventListeners, 0);
});

// ============================================
// saveInventoryState Tests (requires mock db)
// ============================================

console.log('\n--- saveInventoryState Tests ---\n');

// Note: Full database tests would require mocking the db module
// These tests verify the function structure and error handling

test('saveInventoryState function should be exported', () => {
  assertDefined(deathHandlerService.saveInventoryState);
  assertEqual(typeof deathHandlerService.saveInventoryState, 'function');
});

// ============================================
// Integration with Combat System Tests
// ============================================

console.log('\n--- Combat Integration Tests ---\n');

test('handleCombatDeath function should be exported', () => {
  assertDefined(deathHandlerService.handleCombatDeath);
  assertEqual(typeof deathHandlerService.handleCombatDeath, 'function');
});

test('registerCombatEventListeners function should be exported', () => {
  assertDefined(deathHandlerService.registerCombatEventListeners);
  assertEqual(typeof deathHandlerService.registerCombatEventListeners, 'function');
});

// ============================================
// Module Export Tests
// ============================================

console.log('\n--- Module Export Tests ---\n');

test('module should export all required constants', () => {
  assertDefined(deathHandlerService.DEATH_RESULT_CODES);
  assertDefined(deathHandlerService.DEATH_CAUSES);
  assertDefined(deathHandlerService.DEATH_EVENTS);
});

test('module should export all core functions', () => {
  assertDefined(deathHandlerService.handleDeath);
  assertDefined(deathHandlerService.handleCombatDeath);
  assertDefined(deathHandlerService.removeFromCombat);
  assertDefined(deathHandlerService.saveInventoryState);
  assertDefined(deathHandlerService.clearDeathState);
});

test('module should export all query functions', () => {
  assertDefined(deathHandlerService.isCharacterDead);
  assertDefined(deathHandlerService.getDeathData);
  assertDefined(deathHandlerService.getAllDeadCharacters);
  assertDefined(deathHandlerService.getDeadCharacterCount);
});

test('module should export event handling functions', () => {
  assertDefined(deathHandlerService.onDeathEvent);
  assertDefined(deathHandlerService.offDeathEvent);
});

test('module should export formatting functions', () => {
  assertDefined(deathHandlerService.formatDeathMessage);
  assertDefined(deathHandlerService.formatDeathStatus);
});

test('module should export utility functions', () => {
  assertDefined(deathHandlerService.getStats);
  assertDefined(deathHandlerService.reset);
  assertDefined(deathHandlerService.registerCombatEventListeners);
});

// ============================================
// Test Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
  process.exit(1);
} else {
  console.log('\nAll tests passed!');
  process.exit(0);
}
