/**
 * Tests for Special Ability Command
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
// Special Ability Command Tests
// ============================================

console.log('\n=== Special Ability Command Tests ===\n');

const specialAbilityCommand = require('../server/commands/specialAbilityCommand');
const specialAbilityService = require('../server/services/specialAbilityService');

// Test constants exports
test('exports ABILITY_LIST_ALIASES constant', () => {
  assertDefined(specialAbilityCommand.ABILITY_LIST_ALIASES);
  assertTrue(Array.isArray(specialAbilityCommand.ABILITY_LIST_ALIASES));
  assertTrue(specialAbilityCommand.ABILITY_LIST_ALIASES.includes('abilities'));
  assertTrue(specialAbilityCommand.ABILITY_LIST_ALIASES.includes('skills'));
  assertTrue(specialAbilityCommand.ABILITY_LIST_ALIASES.includes('spells'));
});

test('exports ABILITY_USE_PREFIXES constant', () => {
  assertDefined(specialAbilityCommand.ABILITY_USE_PREFIXES);
  assertTrue(Array.isArray(specialAbilityCommand.ABILITY_USE_PREFIXES));
  assertTrue(specialAbilityCommand.ABILITY_USE_PREFIXES.includes('ability '));
  assertTrue(specialAbilityCommand.ABILITY_USE_PREFIXES.includes('cast '));
  assertTrue(specialAbilityCommand.ABILITY_USE_PREFIXES.includes('use ability '));
});

// Test isAbilityListCommand
test('isAbilityListCommand returns true for "abilities"', () => {
  assertTrue(specialAbilityCommand.isAbilityListCommand('abilities'));
});

test('isAbilityListCommand returns true for "skills"', () => {
  assertTrue(specialAbilityCommand.isAbilityListCommand('skills'));
});

test('isAbilityListCommand returns true for "spells"', () => {
  assertTrue(specialAbilityCommand.isAbilityListCommand('spells'));
});

test('isAbilityListCommand returns true for "specials"', () => {
  assertTrue(specialAbilityCommand.isAbilityListCommand('specials'));
});

test('isAbilityListCommand is case-insensitive', () => {
  assertTrue(specialAbilityCommand.isAbilityListCommand('ABILITIES'));
  assertTrue(specialAbilityCommand.isAbilityListCommand('Abilities'));
  assertTrue(specialAbilityCommand.isAbilityListCommand('aBiLiTiEs'));
});

test('isAbilityListCommand returns false for use commands', () => {
  assertFalse(specialAbilityCommand.isAbilityListCommand('ability fireball'));
  assertFalse(specialAbilityCommand.isAbilityListCommand('cast heal'));
});

test('isAbilityListCommand returns false for invalid input', () => {
  assertFalse(specialAbilityCommand.isAbilityListCommand(null));
  assertFalse(specialAbilityCommand.isAbilityListCommand(undefined));
  assertFalse(specialAbilityCommand.isAbilityListCommand(''));
  assertFalse(specialAbilityCommand.isAbilityListCommand('attack'));
});

// Test isAbilityUseCommand
test('isAbilityUseCommand returns true for "ability fireball"', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('ability fireball'));
});

test('isAbilityUseCommand returns true for "cast heal"', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('cast heal'));
});

test('isAbilityUseCommand returns true for "use ability power strike"', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('use ability power strike'));
});

test('isAbilityUseCommand returns true for "skill backstab"', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('skill backstab'));
});

test('isAbilityUseCommand returns true for "spell frost nova"', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('spell frost nova'));
});

test('isAbilityUseCommand returns true for "ab fireball" (short alias)', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('ab fireball'));
});

test('isAbilityUseCommand is case-insensitive', () => {
  assertTrue(specialAbilityCommand.isAbilityUseCommand('ABILITY FIREBALL'));
  assertTrue(specialAbilityCommand.isAbilityUseCommand('Cast Heal'));
  assertTrue(specialAbilityCommand.isAbilityUseCommand('SPELL Frost Nova'));
});

test('isAbilityUseCommand returns false for list commands', () => {
  assertFalse(specialAbilityCommand.isAbilityUseCommand('abilities'));
  assertFalse(specialAbilityCommand.isAbilityUseCommand('skills'));
});

test('isAbilityUseCommand returns false for invalid input', () => {
  assertFalse(specialAbilityCommand.isAbilityUseCommand(null));
  assertFalse(specialAbilityCommand.isAbilityUseCommand(undefined));
  assertFalse(specialAbilityCommand.isAbilityUseCommand(''));
  assertFalse(specialAbilityCommand.isAbilityUseCommand('attack goblin'));
});

// Test isAbilityCommand
test('isAbilityCommand returns true for list commands', () => {
  assertTrue(specialAbilityCommand.isAbilityCommand('abilities'));
  assertTrue(specialAbilityCommand.isAbilityCommand('skills'));
});

test('isAbilityCommand returns true for use commands', () => {
  assertTrue(specialAbilityCommand.isAbilityCommand('ability fireball'));
  assertTrue(specialAbilityCommand.isAbilityCommand('cast heal'));
});

test('isAbilityCommand returns false for other commands', () => {
  assertFalse(specialAbilityCommand.isAbilityCommand('attack'));
  assertFalse(specialAbilityCommand.isAbilityCommand('flee'));
  assertFalse(specialAbilityCommand.isAbilityCommand('defend'));
});

// Test parseAbilityCommand - list commands
test('parseAbilityCommand parses "abilities" as list command', () => {
  const result = specialAbilityCommand.parseAbilityCommand('abilities');

  assertTrue(result.isAbilityCommand);
  assertTrue(result.isListCommand);
  assertFalse(result.isUseCommand);
});

test('parseAbilityCommand parses "skills" as list command', () => {
  const result = specialAbilityCommand.parseAbilityCommand('skills');

  assertTrue(result.isAbilityCommand);
  assertTrue(result.isListCommand);
  assertFalse(result.isUseCommand);
});

// Test parseAbilityCommand - use commands
test('parseAbilityCommand parses "ability fireball" correctly', () => {
  const result = specialAbilityCommand.parseAbilityCommand('ability fireball');

  assertTrue(result.isAbilityCommand);
  assertFalse(result.isListCommand);
  assertTrue(result.isUseCommand);
  assertTrue(result.hasAbilityName);
  assertEqual(result.abilityName, 'fireball');
  assertEqual(result.verb, 'ability');
});

test('parseAbilityCommand parses "cast heal" correctly', () => {
  const result = specialAbilityCommand.parseAbilityCommand('cast heal');

  assertTrue(result.isAbilityCommand);
  assertTrue(result.isUseCommand);
  assertEqual(result.abilityName, 'heal');
  assertEqual(result.verb, 'cast');
});

test('parseAbilityCommand parses "use ability power strike" correctly', () => {
  const result = specialAbilityCommand.parseAbilityCommand('use ability power strike');

  assertTrue(result.isAbilityCommand);
  assertTrue(result.isUseCommand);
  assertEqual(result.abilityName, 'power strike');
  assertEqual(result.verb, 'use ability');
});

test('parseAbilityCommand handles ability name with spaces', () => {
  const result = specialAbilityCommand.parseAbilityCommand('cast frost nova');

  assertTrue(result.isAbilityCommand);
  assertEqual(result.abilityName, 'frost nova');
});

test('parseAbilityCommand handles "ability" without name', () => {
  const result = specialAbilityCommand.parseAbilityCommand('ability ');

  assertTrue(result.isAbilityCommand);
  assertTrue(result.isUseCommand);
  assertFalse(result.hasAbilityName);
  assertEqual(result.abilityName, null);
});

test('parseAbilityCommand trims whitespace from ability name', () => {
  const result = specialAbilityCommand.parseAbilityCommand('ability   fireball   ');

  assertTrue(result.isAbilityCommand);
  assertEqual(result.abilityName, 'fireball');
});

// Test parseAbilityCommand - invalid input
test('parseAbilityCommand returns error for invalid input', () => {
  const result = specialAbilityCommand.parseAbilityCommand('attack goblin');

  assertFalse(result.isAbilityCommand);
  assertDefined(result.error);
});

test('parseAbilityCommand returns error for null input', () => {
  const result = specialAbilityCommand.parseAbilityCommand(null);

  assertFalse(result.isAbilityCommand);
  assertEqual(result.error, 'Invalid input');
});

test('parseAbilityCommand returns error for empty input', () => {
  const result = specialAbilityCommand.parseAbilityCommand('');

  assertFalse(result.isAbilityCommand);
  assertEqual(result.error, 'Empty input');
});

// Test alias management
test('addListAlias adds new alias', () => {
  const initialCount = specialAbilityCommand.getListAliases().length;
  specialAbilityCommand.addListAlias('powers');

  assertTrue(specialAbilityCommand.getListAliases().includes('powers'));
  assertEqual(specialAbilityCommand.getListAliases().length, initialCount + 1);
});

test('addListAlias does not add duplicates', () => {
  const initialCount = specialAbilityCommand.getListAliases().length;
  specialAbilityCommand.addListAlias('abilities'); // Already exists

  assertEqual(specialAbilityCommand.getListAliases().length, initialCount);
});

test('addUsePrefix adds new prefix', () => {
  const initialCount = specialAbilityCommand.getUsePrefixes().length;
  specialAbilityCommand.addUsePrefix('invoke');

  assertTrue(specialAbilityCommand.getUsePrefixes().includes('invoke '));
  assertEqual(specialAbilityCommand.getUsePrefixes().length, initialCount + 1);
});

test('addUsePrefix normalizes prefix with trailing space', () => {
  specialAbilityCommand.addUsePrefix('channel');
  assertTrue(specialAbilityCommand.getUsePrefixes().includes('channel '));
});

test('getListAliases returns copy of aliases', () => {
  const aliases = specialAbilityCommand.getListAliases();
  const originalLength = aliases.length;

  aliases.push('test');
  assertEqual(specialAbilityCommand.getListAliases().length, originalLength);
});

test('getUsePrefixes returns copy of prefixes', () => {
  const prefixes = specialAbilityCommand.getUsePrefixes();
  const originalLength = prefixes.length;

  prefixes.push('test ');
  assertEqual(specialAbilityCommand.getUsePrefixes().length, originalLength);
});

// Test formatting functions
test('formatAbilityListResult returns error for failed result', () => {
  const result = { success: false, error: 'Class not found' };
  const formatted = specialAbilityCommand.formatAbilityListResult(result);

  assertEqual(formatted, 'Class not found');
});

test('formatAbilityListResult returns displayText for success', () => {
  const result = {
    success: true,
    displayText: 'Test display text'
  };
  const formatted = specialAbilityCommand.formatAbilityListResult(result);

  assertEqual(formatted, 'Test display text');
});

test('formatAbilityUseResult returns error for failed result', () => {
  const result = { success: false, error: 'Not enough mana' };
  const formatted = specialAbilityCommand.formatAbilityUseResult(result);

  assertEqual(formatted, 'Not enough mana');
});

test('formatAbilityUseResult returns displayText for success', () => {
  const result = {
    success: true,
    displayText: 'You cast Fireball!'
  };
  const formatted = specialAbilityCommand.formatAbilityUseResult(result);

  assertEqual(formatted, 'You cast Fireball!');
});

test('getFullAbilityOutput handles null result', () => {
  const output = specialAbilityCommand.getFullAbilityOutput(null);
  assertEqual(output, 'No result.');
});

test('getFullAbilityOutput uses displayText when available', () => {
  const result = {
    displayText: 'Display text here'
  };
  const output = specialAbilityCommand.getFullAbilityOutput(result);

  assertEqual(output, 'Display text here');
});

// Test all supported prefixes work
const allPrefixes = [
  'ability fireball',
  'use ability heal',
  'cast frost nova',
  'use skill backstab',
  'skill power strike',
  'spell arcane blast',
  'use spell smite',
  'special battle cry',
  'use special evasion',
  'ab life drain'
];

for (const command of allPrefixes) {
  test(`parseAbilityCommand handles "${command}"`, () => {
    const result = specialAbilityCommand.parseAbilityCommand(command);
    assertTrue(result.isAbilityCommand, `Should recognize "${command}" as ability command`);
    assertTrue(result.isUseCommand, `Should recognize "${command}" as use command`);
    assertTrue(result.hasAbilityName, `Should have ability name for "${command}"`);
  });
}

// Test exports
test('exports all required functions', () => {
  assertDefined(specialAbilityCommand.isAbilityListCommand);
  assertDefined(specialAbilityCommand.isAbilityUseCommand);
  assertDefined(specialAbilityCommand.isAbilityCommand);
  assertDefined(specialAbilityCommand.parseAbilityCommand);
  assertDefined(specialAbilityCommand.executeAbilityList);
  assertDefined(specialAbilityCommand.executeAbilityUse);
  assertDefined(specialAbilityCommand.executeAbilityCommand);
  assertDefined(specialAbilityCommand.getCharacterClassInfo);
  assertDefined(specialAbilityCommand.formatAbilityListResult);
  assertDefined(specialAbilityCommand.formatAbilityUseResult);
  assertDefined(specialAbilityCommand.getFullAbilityOutput);
  assertDefined(specialAbilityCommand.formatCombatStatusAfterAbility);
  assertDefined(specialAbilityCommand.addListAlias);
  assertDefined(specialAbilityCommand.addUsePrefix);
  assertDefined(specialAbilityCommand.getListAliases);
  assertDefined(specialAbilityCommand.getUsePrefixes);
});

// Cleanup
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
