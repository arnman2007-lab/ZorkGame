/**
 * Tests for Combat Log Command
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

function assertIncludes(arr, value, message = '') {
  if (!arr || !arr.includes(value)) {
    throw new Error(`${message} Expected array to include "${value}"`);
  }
}

// ============================================
// Combat Log Command Tests
// ============================================

console.log('\n=== Combat Log Command Tests ===\n');

const combatLogCommand = require('../server/commands/combatLogCommand');
const combatLogService = require('../server/services/combatLogService');

// Reset service before tests
combatLogService.reset();

// Test constants exports
test('exports COMBAT_LOG_ALIASES constant', () => {
  assertDefined(combatLogCommand.COMBAT_LOG_ALIASES);
  assertTrue(Array.isArray(combatLogCommand.COMBAT_LOG_ALIASES));
  assertIncludes(combatLogCommand.COMBAT_LOG_ALIASES, 'combatlog');
  assertIncludes(combatLogCommand.COMBAT_LOG_ALIASES, 'clog');
  assertIncludes(combatLogCommand.COMBAT_LOG_ALIASES, 'battles');
});

test('exports COMBAT_STATS_ALIASES constant', () => {
  assertDefined(combatLogCommand.COMBAT_STATS_ALIASES);
  assertTrue(Array.isArray(combatLogCommand.COMBAT_STATS_ALIASES));
  assertIncludes(combatLogCommand.COMBAT_STATS_ALIASES, 'combatstats');
  assertIncludes(combatLogCommand.COMBAT_STATS_ALIASES, 'cstats');
});

test('exports SUBCOMMAND_TYPES constant', () => {
  assertDefined(combatLogCommand.SUBCOMMAND_TYPES);
  assertEqual(combatLogCommand.SUBCOMMAND_TYPES.LIST, 'list');
  assertEqual(combatLogCommand.SUBCOMMAND_TYPES.VIEW, 'view');
  assertEqual(combatLogCommand.SUBCOMMAND_TYPES.STATS, 'stats');
});

// Test isCombatLogCommand
test('isCombatLogCommand returns true for "combatlog"', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('combatlog'));
});

test('isCombatLogCommand returns true for "clog"', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('clog'));
});

test('isCombatLogCommand returns true for "battles"', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('battles'));
});

test('isCombatLogCommand returns true for "combatstats"', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('combatstats'));
});

test('isCombatLogCommand returns true for "combatlog 1"', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('combatlog 1'));
});

test('isCombatLogCommand returns false for "attack"', () => {
  assertFalse(combatLogCommand.isCombatLogCommand('attack'));
});

test('isCombatLogCommand returns false for null', () => {
  assertFalse(combatLogCommand.isCombatLogCommand(null));
});

test('isCombatLogCommand returns false for empty string', () => {
  assertFalse(combatLogCommand.isCombatLogCommand(''));
});

test('isCombatLogCommand is case insensitive', () => {
  assertTrue(combatLogCommand.isCombatLogCommand('COMBATLOG'));
  assertTrue(combatLogCommand.isCombatLogCommand('CombatLog'));
});

// Test parseCombatLogCommand - LIST subcommand
test('parseCombatLogCommand parses "combatlog" as list', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LIST);
});

test('parseCombatLogCommand parses "combatlog list" as list', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog list');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LIST);
});

test('parseCombatLogCommand parses "clog history" as list', () => {
  const result = combatLogCommand.parseCombatLogCommand('clog history');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LIST);
});

// Test parseCombatLogCommand - VIEW subcommand
test('parseCombatLogCommand parses "combatlog 1" as view', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog 1');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.VIEW);
  assertEqual(result.logIndex, 0); // 1-based to 0-based
});

test('parseCombatLogCommand parses "combatlog 5" with correct index', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog 5');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.VIEW);
  assertEqual(result.logIndex, 4);
});

test('parseCombatLogCommand parses "combatlog 1 detailed"', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog 1 detailed');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.VIEW);
  assertTrue(result.detailed);
});

test('parseCombatLogCommand parses "combatlog 2 full"', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog 2 full');
  assertTrue(result.isValid);
  assertTrue(result.detailed);
});

// Test parseCombatLogCommand - STATS subcommand
test('parseCombatLogCommand parses "combatlog stats" as stats', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog stats');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.STATS);
});

test('parseCombatLogCommand parses "combatstats" as stats', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatstats');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.STATS);
});

test('parseCombatLogCommand parses "cstats" as stats', () => {
  const result = combatLogCommand.parseCombatLogCommand('cstats');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.STATS);
});

// Test parseCombatLogCommand - LAST subcommand
test('parseCombatLogCommand parses "combatlog last" as last', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog last');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LAST);
});

test('parseCombatLogCommand parses "combatlog recent" as last', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog recent');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LAST);
});

test('parseCombatLogCommand parses "combatlog last detailed"', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog last detailed');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.LAST);
  assertTrue(result.detailed);
});

// Test parseCombatLogCommand - ENTRIES subcommand
test('parseCombatLogCommand parses "combatlog entries 1"', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog entries 1');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.ENTRIES);
  assertEqual(result.logIndex, 0);
});

// Test parseCombatLogCommand - CLEAR subcommand
test('parseCombatLogCommand parses "combatlog clear"', () => {
  const result = combatLogCommand.parseCombatLogCommand('combatlog clear');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.CLEAR);
});

// Test parseCombatLogCommand - Invalid input
test('parseCombatLogCommand returns invalid for null', () => {
  const result = combatLogCommand.parseCombatLogCommand(null);
  assertFalse(result.isValid);
});

test('parseCombatLogCommand returns invalid for non-combatlog command', () => {
  const result = combatLogCommand.parseCombatLogCommand('attack goblin');
  assertFalse(result.isValid);
});

// Test executeCombatLogList
test('executeCombatLogList returns success with no logs', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogList(1);
  assertTrue(result.success);
  assertFalse(result.hasLogs);
  assertDefined(result.displayText);
});

test('executeCombatLogList returns logs when available', () => {
  combatLogService.reset();

  // Create test log
  combatLogService.createCombatLog('list-test', 1, {
    playerName: 'TestPlayer',
    opponentName: 'Goblin'
  });
  combatLogService.finalizeCombatLog('list-test', 'player_victory');

  const result = combatLogCommand.executeCombatLogList(1);
  assertTrue(result.success);
  assertTrue(result.hasLogs);
  assertEqual(result.logCount, 1);
  assertContains(result.displayText, 'Goblin');
});

test('executeCombatLogList fails for invalid character ID', () => {
  const result = combatLogCommand.executeCombatLogList(0);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeCombatLogList fails for null character ID', () => {
  const result = combatLogCommand.executeCombatLogList(null);
  assertFalse(result.success);
});

// Test executeCombatLogView
test('executeCombatLogView returns log details', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('view-test', 2, {
    playerName: 'Hero',
    opponentName: 'Dragon'
  });
  combatLogService.finalizeCombatLog('view-test', 'player_victory');

  const result = combatLogCommand.executeCombatLogView(2, 0);
  assertTrue(result.success);
  assertDefined(result.log);
  assertContains(result.displayText, 'Dragon');
});

test('executeCombatLogView returns detailed log when requested', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('view-detail', 3, {
    playerName: 'Hero',
    opponentName: 'Troll'
  });
  combatLogService.logAttack('view-detail', {
    attackerName: 'Hero',
    defenderName: 'Troll',
    damage: 25,
    hitResult: 'hit',
    isPlayerAttack: true
  });
  combatLogService.finalizeCombatLog('view-detail', 'player_victory');

  const result = combatLogCommand.executeCombatLogView(3, 0, true);
  assertTrue(result.success);
  assertTrue(result.detailed);
  assertContains(result.displayText, 'Combat Log Entries');
});

test('executeCombatLogView fails for non-existent log', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogView(999, 0);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'LOG_NOT_FOUND');
});

test('executeCombatLogView fails for invalid character ID', () => {
  const result = combatLogCommand.executeCombatLogView(-1, 0);
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

// Test executeCombatLogEntries
test('executeCombatLogEntries returns entries', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('entries-test', 4, {
    playerName: 'Fighter',
    opponentName: 'Orc'
  });
  combatLogService.logAttack('entries-test', {
    attackerName: 'Fighter',
    defenderName: 'Orc',
    damage: 15,
    hitResult: 'hit',
    isPlayerAttack: true
  });
  combatLogService.finalizeCombatLog('entries-test', 'player_victory');

  const result = combatLogCommand.executeCombatLogEntries(4, 0);
  assertTrue(result.success);
  assertTrue(result.hasEntries);
  assertDefined(result.entries);
});

test('executeCombatLogEntries fails for non-existent log', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogEntries(999, 0);
  assertFalse(result.success);
});

// Test executeCombatStats
test('executeCombatStats returns stats with no history', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatStats(5);
  assertTrue(result.success);
  assertFalse(result.hasStats);
});

test('executeCombatStats returns stats with history', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('stats-test', 6, {
    playerName: 'Warrior',
    opponentName: 'Skeleton'
  });
  combatLogService.finalizeCombatLog('stats-test', 'player_victory');

  const result = combatLogCommand.executeCombatStats(6);
  assertTrue(result.success);
  assertTrue(result.hasStats);
  assertDefined(result.stats);
  assertEqual(result.stats.totalCombats, 1);
  assertEqual(result.stats.victories, 1);
});

test('executeCombatStats fails for invalid character ID', () => {
  const result = combatLogCommand.executeCombatStats(0);
  assertFalse(result.success);
});

// Test executeCombatLogClear
test('executeCombatLogClear clears logs', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('clear-test', 7, {
    playerName: 'Player',
    opponentName: 'Enemy'
  });
  combatLogService.finalizeCombatLog('clear-test', 'player_victory');

  const result = combatLogCommand.executeCombatLogClear(7);
  assertTrue(result.success);
  assertTrue(result.logsCleared);

  // Verify cleared
  const logs = combatLogService.getCharacterCombatLogs(7);
  assertEqual(logs.length, 0);
});

test('executeCombatLogClear handles no logs', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogClear(999);
  assertTrue(result.success);
  assertFalse(result.logsCleared);
});

// Test executeCombatLogLast
test('executeCombatLogLast returns most recent log', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('last-1', 8, {
    playerName: 'Player',
    opponentName: 'Old Enemy'
  });
  combatLogService.finalizeCombatLog('last-1', 'player_victory');

  combatLogService.createCombatLog('last-2', 8, {
    playerName: 'Player',
    opponentName: 'New Enemy'
  });
  combatLogService.finalizeCombatLog('last-2', 'player_victory');

  const result = combatLogCommand.executeCombatLogLast(8);
  assertTrue(result.success);
  assertContains(result.displayText, 'New Enemy');
});

// Test executeCombatLogCommand - integrated parsing and execution
test('executeCombatLogCommand executes "combatlog"', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogCommand(9, 'combatlog');
  assertTrue(result.success);
});

test('executeCombatLogCommand executes "combatlog stats"', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogCommand(10, 'combatlog stats');
  assertTrue(result.success);
});

test('executeCombatLogCommand executes "clog"', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogCommand(11, 'clog');
  assertTrue(result.success);
});

test('executeCombatLogCommand executes "combatstats"', () => {
  combatLogService.reset();

  const result = combatLogCommand.executeCombatLogCommand(12, 'combatstats');
  assertTrue(result.success);
});

test('executeCombatLogCommand executes "combatlog 1" with log', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('cmd-view', 13, {
    playerName: 'Player',
    opponentName: 'Boss'
  });
  combatLogService.finalizeCombatLog('cmd-view', 'player_victory');

  const result = combatLogCommand.executeCombatLogCommand(13, 'combatlog 1');
  assertTrue(result.success);
  assertContains(result.displayText, 'Boss');
});

test('executeCombatLogCommand executes "combatlog clear"', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('cmd-clear', 14, {
    playerName: 'Player',
    opponentName: 'Enemy'
  });
  combatLogService.finalizeCombatLog('cmd-clear', 'player_victory');

  const result = combatLogCommand.executeCombatLogCommand(14, 'combatlog clear');
  assertTrue(result.success);
  assertTrue(result.logsCleared);
});

test('executeCombatLogCommand fails for invalid character ID', () => {
  const result = combatLogCommand.executeCombatLogCommand(0, 'combatlog');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('executeCombatLogCommand fails for invalid command', () => {
  const result = combatLogCommand.executeCombatLogCommand(15, 'attack goblin');
  assertFalse(result.success);
  assertEqual(result.errorCode, 'INVALID_COMMAND');
});

// Test getHelpText
test('getHelpText returns help text', () => {
  const help = combatLogCommand.getHelpText();
  assertDefined(help);
  assertContains(help, 'combatlog');
  assertContains(help, 'stats');
});

// Test getAllAliases
test('getAllAliases returns all aliases', () => {
  const aliases = combatLogCommand.getAllAliases();
  assertTrue(Array.isArray(aliases));
  assertIncludes(aliases, 'combatlog');
  assertIncludes(aliases, 'clog');
  assertIncludes(aliases, 'combatstats');
});

// Test case insensitivity in execution
test('executeCombatLogCommand is case insensitive', () => {
  combatLogService.reset();

  const result1 = combatLogCommand.executeCombatLogCommand(16, 'COMBATLOG');
  assertTrue(result1.success);

  const result2 = combatLogCommand.executeCombatLogCommand(17, 'CombatLog Stats');
  assertTrue(result2.success);
});

// Test edge cases
test('parseCombatLogCommand handles extra whitespace', () => {
  const result = combatLogCommand.parseCombatLogCommand('  combatlog   stats  ');
  assertTrue(result.isValid);
  assertEqual(result.subcommand, combatLogCommand.SUBCOMMAND_TYPES.STATS);
});

test('executeCombatLogView shows correct log number in message', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('num-test', 18, {
    playerName: 'Player',
    opponentName: 'Monster'
  });
  combatLogService.finalizeCombatLog('num-test', 'player_victory');

  const result = combatLogCommand.executeCombatLogView(18, 0);
  assertEqual(result.logIndex, 1); // Should be 1-based for display
});

// ============================================
// Print Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failures.length > 0) {
  console.log('\nFailures:');
  failures.forEach(f => {
    console.log(`  - ${f.name}: ${f.error}`);
  });
  process.exit(1);
} else {
  console.log('\nAll tests passed!');
  process.exit(0);
}
