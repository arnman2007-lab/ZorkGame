/**
 * Tests for Respawn Command
 * Tests the respawn command parsing and execution
 */

const assert = require('assert');

// Mock respawn service
let mockRespawnCharacterResult = null;
let mockRespawnPreviewResult = null;

const mockRespawnService = {
  respawnCharacter: async (characterId, userId, options) => mockRespawnCharacterResult,
  getRespawnPreview: async (characterId) => mockRespawnPreviewResult,
  RESPAWN_RESULT_CODES: {
    SUCCESS: 'success',
    CHARACTER_NOT_FOUND: 'character_not_found',
    CHARACTER_NOT_DEAD: 'character_not_dead',
    NO_RESPAWN_LOCATION: 'no_respawn_location',
    NOT_AUTHORIZED: 'not_authorized'
  }
};

// Mock death handler service
let mockIsCharacterDead = false;
let mockDeathStatus = 'You are alive.';

const mockDeathHandlerService = {
  isCharacterDead: (characterId) => mockIsCharacterDead,
  formatDeathStatus: (characterId) => mockDeathStatus
};

// Replace requires with mocks before loading command
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../services/respawnService') {
    return mockRespawnService;
  }
  if (id === '../services/deathHandlerService') {
    return mockDeathHandlerService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the command
const respawnCommand = require('../server/commands/respawnCommand');

// Restore original require after loading
Module.prototype.require = originalRequire;

// Reset all mocks before each test
function resetMocks() {
  mockRespawnCharacterResult = null;
  mockRespawnPreviewResult = null;
  mockIsCharacterDead = false;
  mockDeathStatus = 'You are alive.';
}

// Test utilities
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  resetMocks();
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  resetMocks();
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// ============================================
// Test Suite
// ============================================

console.log('\n📋 Respawn Command Tests\n');

// isRespawnCommand Tests
console.log('isRespawnCommand:');

test('should return true for "respawn"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('respawn'), true);
});

test('should return true for "revive"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('revive'), true);
});

test('should return true for "res"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('res'), true);
});

test('should return true for "rez"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('rez'), true);
});

test('should return true for "return"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('return'), true);
});

test('should return true for "come back"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('come back'), true);
});

test('should return true for "return to life"', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('return to life'), true);
});

test('should be case insensitive', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('RESPAWN'), true);
  assert.strictEqual(respawnCommand.isRespawnCommand('Respawn'), true);
  assert.strictEqual(respawnCommand.isRespawnCommand('ReSpAwN'), true);
});

test('should handle whitespace', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('  respawn  '), true);
  assert.strictEqual(respawnCommand.isRespawnCommand('\trespawn\t'), true);
});

test('should return false for null input', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand(null), false);
});

test('should return false for undefined input', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand(undefined), false);
});

test('should return false for empty string', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand(''), false);
});

test('should return false for non-respawn commands', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('attack'), false);
  assert.strictEqual(respawnCommand.isRespawnCommand('look'), false);
  assert.strictEqual(respawnCommand.isRespawnCommand('move north'), false);
});

test('should return false for partial matches', () => {
  assert.strictEqual(respawnCommand.isRespawnCommand('respawning'), false);
  assert.strictEqual(respawnCommand.isRespawnCommand('do respawn'), false);
});

// parseRespawnCommand Tests
console.log('\nparseRespawnCommand:');

test('should parse valid respawn command', () => {
  const result = respawnCommand.parseRespawnCommand('respawn');

  assert.strictEqual(result.isRespawn, true);
  assert.strictEqual(result.originalInput, 'respawn');
});

test('should parse respawn with different case', () => {
  const result = respawnCommand.parseRespawnCommand('RESPAWN');

  assert.strictEqual(result.isRespawn, true);
});

test('should return isRespawn false for invalid input', () => {
  const result = respawnCommand.parseRespawnCommand('attack');

  assert.strictEqual(result.isRespawn, false);
  assert.strictEqual(result.originalInput, 'attack');
});

test('should return error for null input', () => {
  const result = respawnCommand.parseRespawnCommand(null);

  assert.strictEqual(result.isRespawn, false);
  assert(result.error, 'Should have error message');
});

test('should return error for empty string', () => {
  const result = respawnCommand.parseRespawnCommand('');

  assert.strictEqual(result.isRespawn, false);
  assert(result.error, 'Should have error message');
});

// executeRespawn Tests
console.log('\nexecuteRespawn:');

testAsync('should reject invalid character ID', async () => {
  const result = await respawnCommand.executeRespawn(null, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
});

testAsync('should return friendly message if not dead', async () => {
  mockIsCharacterDead = false;

  const result = await respawnCommand.executeRespawn(1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, 'NOT_DEAD');
  assert(result.displayText.includes('alive'), 'Should mention being alive');
});

testAsync('should return success result on successful respawn', async () => {
  mockIsCharacterDead = true;
  mockRespawnCharacterResult = {
    success: true,
    characterId: 1,
    characterName: 'TestChar',
    level: 5,
    location: { id: 1, title: 'Town Square', mapId: 1, x: 0, y: 0 },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: { cause: 'combat', killerName: 'Goblin', timeDeadMs: 30000 }
  };

  const result = await respawnCommand.executeRespawn(1, 1);

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.characterId, 1);
  assert.strictEqual(result.characterName, 'TestChar');
  assert.strictEqual(result.location.title, 'Town Square');
  assert(result.displayText, 'Should have display text');
});

testAsync('should include formatted display text on success', async () => {
  mockIsCharacterDead = true;
  mockRespawnCharacterResult = {
    success: true,
    characterId: 1,
    characterName: 'TestChar',
    level: 5,
    location: { id: 1, title: 'Town Square', mapId: 1, x: 0, y: 0 },
    respawnType: 'assigned_inn',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: null
  };

  const result = await respawnCommand.executeRespawn(1, 1);

  assert(result.displayText.includes('YOU HAVE RESPAWNED'));
  assert(result.displayText.includes('Town Square'));
  assert(result.displayText.includes('assigned inn'));
});

testAsync('should handle respawn service error', async () => {
  mockIsCharacterDead = true;
  mockRespawnCharacterResult = {
    success: false,
    error: 'No respawn location found',
    errorCode: 'no_respawn_location'
  };

  const result = await respawnCommand.executeRespawn(1, 1);

  assert.strictEqual(result.success, false);
  assert(result.displayText.includes('Respawn failed'));
});

// executeRespawnCommand Tests
console.log('\nexecuteRespawnCommand:');

testAsync('should execute valid respawn command', async () => {
  mockIsCharacterDead = true;
  mockRespawnCharacterResult = {
    success: true,
    characterId: 1,
    characterName: 'TestChar',
    level: 5,
    location: { id: 1, title: 'Town Square', mapId: 1, x: 0, y: 0 },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100
  };

  const result = await respawnCommand.executeRespawnCommand(1, 1, 'respawn');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.isRespawnCommand, true);
});

testAsync('should reject non-respawn command', async () => {
  const result = await respawnCommand.executeRespawnCommand(1, 1, 'attack');

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.isRespawnCommand, false);
  assert.strictEqual(result.errorCode, 'NOT_RESPAWN_COMMAND');
});

testAsync('should work with aliases', async () => {
  mockIsCharacterDead = true;
  mockRespawnCharacterResult = {
    success: true,
    characterId: 1,
    characterName: 'TestChar',
    level: 5,
    location: { id: 1, title: 'Town Square', mapId: 1, x: 0, y: 0 },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100
  };

  const result = await respawnCommand.executeRespawnCommand(1, 1, 'rez');

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.isRespawnCommand, true);
});

// getRespawnPreview Tests
console.log('\ngetRespawnPreview:');

testAsync('should return error if not dead', async () => {
  mockIsCharacterDead = false;

  const result = await respawnCommand.getRespawnPreview(1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, 'NOT_DEAD');
});

testAsync('should return preview for dead character', async () => {
  mockIsCharacterDead = true;
  mockRespawnPreviewResult = {
    success: true,
    preview: true,
    characterId: 1,
    location: { id: 1, title: 'Town Square', mapId: 1, x: 0, y: 0 },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: { cause: 'combat', killerName: 'Skeleton', timeDeadMs: 45000 }
  };

  const result = await respawnCommand.getRespawnPreview(1);

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.preview, true);
  assert.strictEqual(result.location.title, 'Town Square');
  assert(result.displayText.includes('RESPAWN PREVIEW'));
});

testAsync('should handle preview service error', async () => {
  mockIsCharacterDead = true;
  mockRespawnPreviewResult = {
    success: false,
    error: 'No location found',
    errorCode: 'no_respawn_location'
  };

  const result = await respawnCommand.getRespawnPreview(1);

  assert.strictEqual(result.success, false);
  assert(result.displayText.includes('Cannot preview respawn'));
});

// Formatting Tests
console.log('\nFormatting Functions:');

test('should format respawn success with inn type', () => {
  const result = {
    location: { title: 'The Prancing Pony Inn' },
    respawnType: 'assigned_inn',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: null
  };

  const formatted = respawnCommand.formatRespawnSuccess(result);

  assert(formatted.includes('YOU HAVE RESPAWNED'));
  assert(formatted.includes('The Prancing Pony Inn'));
  assert(formatted.includes('assigned inn'));
  assert(formatted.includes('Health:'));
  assert(formatted.includes('Mana:'));
});

test('should format respawn success with safe zone type', () => {
  const result = {
    location: { title: 'Town Square' },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: null
  };

  const formatted = respawnCommand.formatRespawnSuccess(result);

  assert(formatted.includes('Nearest safe zone'));
});

test('should format respawn success with default spawn type', () => {
  const result = {
    location: { title: 'Starting Area' },
    respawnType: 'default_spawn',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: null
  };

  const formatted = respawnCommand.formatRespawnSuccess(result);

  assert(formatted.includes('Starting location'));
});

test('should include time dead in formatted output', () => {
  const result = {
    location: { title: 'Town Square' },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100,
    deathData: { timeDeadMs: 125000 } // 2 minutes 5 seconds
  };

  const formatted = respawnCommand.formatRespawnSuccess(result);

  assert(formatted.includes('dead for 2m 5s'));
});

test('should format respawn preview', () => {
  const preview = {
    location: { title: 'Town Square' },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100
  };

  const formatted = respawnCommand.formatRespawnPreview(preview);

  assert(formatted.includes('RESPAWN PREVIEW'));
  assert(formatted.includes('Town Square'));
  assert(formatted.includes('respawn'));
});

// Help Text Tests
console.log('\nHelp Text:');

test('should provide help text', () => {
  const help = respawnCommand.getHelpText();

  assert(help.includes('RESPAWN COMMAND'));
  assert(help.includes('respawn'));
  assert(help.includes('Aliases'));
  assert(help.includes('50%'));
  assert(help.includes('25%'));
});

// Alias Tests
console.log('\nAliases:');

test('should return all aliases', () => {
  const aliases = respawnCommand.getRespawnAliases();

  assert(Array.isArray(aliases));
  assert(aliases.includes('respawn'));
  assert(aliases.includes('revive'));
  assert(aliases.includes('res'));
  assert(aliases.includes('rez'));
  assert(aliases.includes('return'));
});

test('should return copy of aliases array', () => {
  const aliases1 = respawnCommand.getRespawnAliases();
  const aliases2 = respawnCommand.getRespawnAliases();

  assert.notStrictEqual(aliases1, aliases2, 'Should return new array each time');
  assert.deepStrictEqual(aliases1, aliases2, 'Arrays should have same content');
});

// ============================================
// Test Results
// ============================================

console.log('\n' + '='.repeat(50));
console.log(`Tests passed: ${testsPassed}`);
console.log(`Tests failed: ${testsFailed}`);
console.log('='.repeat(50));

// Exit with appropriate code
process.exit(testsFailed > 0 ? 1 : 0);
