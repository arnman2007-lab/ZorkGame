/**
 * Tests for Combat Log Service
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

function assertUndefined(value, message = '') {
  if (value !== undefined && value !== null) {
    throw new Error(`${message} Expected undefined/null, got ${value}`);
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

// ============================================
// Combat Log Service Tests
// ============================================

console.log('\n=== Combat Log Service Tests ===\n');

const combatLogService = require('../server/services/combatLogService');

// Reset before tests
combatLogService.reset();

// Test constants exports
test('exports LOG_ENTRY_TYPES constant', () => {
  assertDefined(combatLogService.LOG_ENTRY_TYPES);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.COMBAT_START);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.COMBAT_END);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.ATTACK);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.DEFEND);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.FLEE);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.ABILITY_USE);
  assertDefined(combatLogService.LOG_ENTRY_TYPES.ITEM_USE);
});

test('exports COMBAT_OUTCOMES constant', () => {
  assertDefined(combatLogService.COMBAT_OUTCOMES);
  assertEqual(combatLogService.COMBAT_OUTCOMES.VICTORY, 'victory');
  assertEqual(combatLogService.COMBAT_OUTCOMES.DEFEAT, 'defeat');
  assertEqual(combatLogService.COMBAT_OUTCOMES.FLED, 'fled');
  assertEqual(combatLogService.COMBAT_OUTCOMES.TIMEOUT, 'timeout');
});

test('exports MAX_LOGS_PER_CHARACTER constant', () => {
  assertDefined(combatLogService.MAX_LOGS_PER_CHARACTER);
  assertGreaterThan(combatLogService.MAX_LOGS_PER_CHARACTER, 0);
});

test('exports MAX_ENTRIES_PER_COMBAT constant', () => {
  assertDefined(combatLogService.MAX_ENTRIES_PER_COMBAT);
  assertGreaterThan(combatLogService.MAX_ENTRIES_PER_COMBAT, 0);
});

// Test createCombatLog
test('createCombatLog creates a new combat log', () => {
  combatLogService.reset();

  const combatId = 'test-combat-1';
  const characterId = 1;
  const combatInfo = {
    playerName: 'TestPlayer',
    opponentName: 'Goblin',
    opponentType: 'npc',
    locationId: 1,
    locationName: 'Forest',
    playerHealth: 100,
    playerMaxHealth: 100,
    opponentHealth: 50,
    opponentMaxHealth: 50
  };

  const log = combatLogService.createCombatLog(combatId, characterId, combatInfo);

  assertDefined(log);
  assertEqual(log.combatId, combatId);
  assertEqual(log.characterId, characterId);
  assertEqual(log.playerName, 'TestPlayer');
  assertEqual(log.opponentName, 'Goblin');
  assertDefined(log.startedAt);
  assertUndefined(log.endedAt);
  assertTrue(Array.isArray(log.entries));
  assertGreaterThan(log.entries.length, 0); // Should have combat_start entry
});

test('createCombatLog adds initial combat_start entry', () => {
  combatLogService.reset();

  const log = combatLogService.createCombatLog('test-combat-2', 2, {
    playerName: 'Hero',
    opponentName: 'Dragon'
  });

  assertEqual(log.entries.length, 1);
  assertEqual(log.entries[0].type, combatLogService.LOG_ENTRY_TYPES.COMBAT_START);
  assertContains(log.entries[0].message, 'Dragon');
});

// Test getActiveCombatLog
test('getActiveCombatLog returns active log', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('active-1', 3, {
    playerName: 'Player',
    opponentName: 'Wolf'
  });

  const log = combatLogService.getActiveCombatLog('active-1');
  assertDefined(log);
  assertEqual(log.combatId, 'active-1');
});

test('getActiveCombatLog returns null for non-existent log', () => {
  const log = combatLogService.getActiveCombatLog('non-existent');
  assertEqual(log, null);
});

// Test addEntry
test('addEntry adds entry to active combat log', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('entry-test', 4, {
    playerName: 'Player',
    opponentName: 'Skeleton'
  });

  const result = combatLogService.addEntry('entry-test', {
    type: combatLogService.LOG_ENTRY_TYPES.ATTACK,
    message: 'Player attacks Skeleton!'
  });

  assertTrue(result.success);
  assertDefined(result.entryId);

  const log = combatLogService.getActiveCombatLog('entry-test');
  assertEqual(log.entries.length, 2); // Start + attack
});

test('addEntry fails for non-existent combat', () => {
  const result = combatLogService.addEntry('non-existent', {
    type: 'attack',
    message: 'Test'
  });

  assertFalse(result.success);
  assertEqual(result.errorCode, 'LOG_NOT_FOUND');
});

test('addEntry updates aggregate damage stats', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('damage-test', 5, {
    playerName: 'Player',
    opponentName: 'Orc'
  });

  combatLogService.addEntry('damage-test', {
    type: combatLogService.LOG_ENTRY_TYPES.ATTACK,
    damageDealt: 25
  });

  combatLogService.addEntry('damage-test', {
    type: combatLogService.LOG_ENTRY_TYPES.ATTACK,
    damageDealt: 15
  });

  const log = combatLogService.getActiveCombatLog('damage-test');
  assertEqual(log.damageDealt, 40);
});

// Test logAttack
test('logAttack logs a normal hit', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('attack-test', 6, {
    playerName: 'Knight',
    opponentName: 'Goblin'
  });

  const result = combatLogService.logAttack('attack-test', {
    attackerName: 'Knight',
    defenderName: 'Goblin',
    damage: 20,
    hitResult: 'hit',
    isPlayerAttack: true
  });

  assertTrue(result.success);

  const log = combatLogService.getActiveCombatLog('attack-test');
  const attackEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.ATTACK);
  assertDefined(attackEntry);
  assertContains(attackEntry.message, '20');
  assertEqual(log.damageDealt, 20);
});

test('logAttack logs a critical hit', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('crit-test', 7, {
    playerName: 'Rogue',
    opponentName: 'Guard'
  });

  combatLogService.logAttack('crit-test', {
    attackerName: 'Rogue',
    defenderName: 'Guard',
    damage: 50,
    hitResult: 'critical',
    isPlayerAttack: true
  });

  const log = combatLogService.getActiveCombatLog('crit-test');
  const critEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.CRITICAL_HIT);
  assertDefined(critEntry);
  assertContains(critEntry.message, 'CRITICAL');
});

test('logAttack logs a miss', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('miss-test', 8, {
    playerName: 'Archer',
    opponentName: 'Bandit'
  });

  combatLogService.logAttack('miss-test', {
    attackerName: 'Archer',
    defenderName: 'Bandit',
    damage: 0,
    hitResult: 'miss',
    isPlayerAttack: true
  });

  const log = combatLogService.getActiveCombatLog('miss-test');
  const missEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.MISS);
  assertDefined(missEntry);
  assertContains(missEntry.message, 'misses');
});

test('logAttack tracks received damage for NPC attacks', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('npc-attack', 9, {
    playerName: 'Mage',
    opponentName: 'Troll'
  });

  combatLogService.logAttack('npc-attack', {
    attackerName: 'Troll',
    defenderName: 'Mage',
    damage: 30,
    hitResult: 'hit',
    isPlayerAttack: false
  });

  const log = combatLogService.getActiveCombatLog('npc-attack');
  assertEqual(log.damageReceived, 30);
  assertEqual(log.damageDealt, 0);
});

// Test logDefend
test('logDefend logs a defend action', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('defend-test', 10, {
    playerName: 'Warrior',
    opponentName: 'Bear'
  });

  const result = combatLogService.logDefend('defend-test', {
    defenderName: 'Warrior',
    defenseType: 'defend',
    damageReduction: 10
  });

  assertTrue(result.success);

  const log = combatLogService.getActiveCombatLog('defend-test');
  const defendEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.DEFEND);
  assertDefined(defendEntry);
  assertContains(defendEntry.message, 'defensive stance');
});

test('logDefend handles block defense type', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('block-test', 11, {
    playerName: 'Paladin',
    opponentName: 'Zombie'
  });

  combatLogService.logDefend('block-test', {
    defenderName: 'Paladin',
    defenseType: 'block'
  });

  const log = combatLogService.getActiveCombatLog('block-test');
  const defendEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.DEFEND);
  assertContains(defendEntry.message, 'shield');
});

// Test logFlee
test('logFlee logs a successful flee', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('flee-success', 12, {
    playerName: 'Thief',
    opponentName: 'Guard'
  });

  const result = combatLogService.logFlee('flee-success', {
    characterName: 'Thief',
    success: true,
    direction: 'north'
  });

  assertTrue(result.success);

  const log = combatLogService.getActiveCombatLog('flee-success');
  const fleeEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.FLEE);
  assertDefined(fleeEntry);
  assertContains(fleeEntry.message, 'north');
});

test('logFlee logs a failed flee', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('flee-fail', 13, {
    playerName: 'Scout',
    opponentName: 'Wolf Pack'
  });

  combatLogService.logFlee('flee-fail', {
    characterName: 'Scout',
    success: false
  });

  const log = combatLogService.getActiveCombatLog('flee-fail');
  const fleeEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.FLEE_FAIL);
  assertDefined(fleeEntry);
  assertContains(fleeEntry.message, 'fails');
});

// Test logAbilityUse
test('logAbilityUse logs ability with damage', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('ability-test', 14, {
    playerName: 'Mage',
    opponentName: 'Imp'
  });

  const result = combatLogService.logAbilityUse('ability-test', {
    casterName: 'Mage',
    targetName: 'Imp',
    abilityName: 'Fireball',
    damage: 45,
    manaCost: 20
  });

  assertTrue(result.success);

  const log = combatLogService.getActiveCombatLog('ability-test');
  const abilityEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.ABILITY_USE);
  assertDefined(abilityEntry);
  assertContains(abilityEntry.message, 'Fireball');
  assertContains(abilityEntry.message, '45');
  assertEqual(log.abilitiesUsed, 1);
});

test('logAbilityUse logs healing ability', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('heal-test', 15, {
    playerName: 'Cleric',
    opponentName: 'Undead'
  });

  combatLogService.logAbilityUse('heal-test', {
    casterName: 'Cleric',
    targetName: 'Cleric',
    abilityName: 'Heal',
    healing: 30,
    manaCost: 15
  });

  const log = combatLogService.getActiveCombatLog('heal-test');
  const healEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.ABILITY_USE);
  assertContains(healEntry.message, '30');
  assertEqual(log.healingDone, 30);
});

// Test logItemUse
test('logItemUse logs item usage', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('item-test', 16, {
    playerName: 'Fighter',
    opponentName: 'Ogre'
  });

  const result = combatLogService.logItemUse('item-test', {
    userName: 'Fighter',
    itemName: 'Health Potion',
    healing: 50
  });

  assertTrue(result.success);

  const log = combatLogService.getActiveCombatLog('item-test');
  const itemEntry = log.entries.find(e => e.type === combatLogService.LOG_ENTRY_TYPES.ITEM_USE);
  assertDefined(itemEntry);
  assertContains(itemEntry.message, 'Health Potion');
  assertEqual(log.itemsUsed, 1);
});

// Test logTurnStart
test('logTurnStart logs turn and increments counter', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('turn-test', 17, {
    playerName: 'Hero',
    opponentName: 'Villain'
  });

  const log1 = combatLogService.getActiveCombatLog('turn-test');
  assertEqual(log1.totalTurns, 0);

  combatLogService.logTurnStart('turn-test', {
    turnNumber: 1,
    activeParticipant: 'Hero',
    isPlayerTurn: true
  });

  const log2 = combatLogService.getActiveCombatLog('turn-test');
  assertEqual(log2.totalTurns, 1);
});

// Test finalizeCombatLog
test('finalizeCombatLog stores log in character history', () => {
  combatLogService.reset();

  const characterId = 18;
  combatLogService.createCombatLog('finalize-test', characterId, {
    playerName: 'Victor',
    opponentName: 'Boss'
  });

  combatLogService.logAttack('finalize-test', {
    attackerName: 'Victor',
    defenderName: 'Boss',
    damage: 100,
    hitResult: 'hit',
    isPlayerAttack: true
  });

  const result = combatLogService.finalizeCombatLog('finalize-test', 'player_victory', {
    playerHealth: 80,
    opponentHealth: 0
  });

  assertTrue(result.success);
  assertEqual(result.outcome, combatLogService.COMBAT_OUTCOMES.VICTORY);

  const logs = combatLogService.getCharacterCombatLogs(characterId);
  assertEqual(logs.length, 1);
  assertEqual(logs[0].outcome, combatLogService.COMBAT_OUTCOMES.VICTORY);
});

test('finalizeCombatLog handles defeat outcome', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('defeat-test', 19, {
    playerName: 'Loser',
    opponentName: 'Champion'
  });

  const result = combatLogService.finalizeCombatLog('defeat-test', 'player_defeated');

  assertEqual(result.outcome, combatLogService.COMBAT_OUTCOMES.DEFEAT);
});

test('finalizeCombatLog handles fled outcome', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('fled-test', 20, {
    playerName: 'Runner',
    opponentName: 'Dragon'
  });

  const result = combatLogService.finalizeCombatLog('fled-test', 'player_fled');

  assertEqual(result.outcome, combatLogService.COMBAT_OUTCOMES.FLED);
});

test('finalizeCombatLog removes from active logs', () => {
  combatLogService.reset();

  combatLogService.createCombatLog('remove-test', 21, {
    playerName: 'Test',
    opponentName: 'Test2'
  });

  assertDefined(combatLogService.getActiveCombatLog('remove-test'));

  combatLogService.finalizeCombatLog('remove-test', 'player_victory');

  assertEqual(combatLogService.getActiveCombatLog('remove-test'), null);
});

// Test getCharacterCombatLogs
test('getCharacterCombatLogs returns empty array for no logs', () => {
  combatLogService.reset();

  const logs = combatLogService.getCharacterCombatLogs(999);
  assertTrue(Array.isArray(logs));
  assertEqual(logs.length, 0);
});

test('getCharacterCombatLogs returns logs in reverse chronological order', () => {
  combatLogService.reset();

  const characterId = 22;

  // Create and finalize first log
  combatLogService.createCombatLog('order-1', characterId, {
    playerName: 'Player',
    opponentName: 'First'
  });
  combatLogService.finalizeCombatLog('order-1', 'player_victory');

  // Create and finalize second log
  combatLogService.createCombatLog('order-2', characterId, {
    playerName: 'Player',
    opponentName: 'Second'
  });
  combatLogService.finalizeCombatLog('order-2', 'player_victory');

  const logs = combatLogService.getCharacterCombatLogs(characterId);
  assertEqual(logs.length, 2);
  assertEqual(logs[0].opponentName, 'Second'); // Most recent first
  assertEqual(logs[1].opponentName, 'First');
});

test('getCharacterCombatLogs respects limit parameter', () => {
  combatLogService.reset();

  const characterId = 23;

  for (let i = 1; i <= 5; i++) {
    combatLogService.createCombatLog(`limit-${i}`, characterId, {
      playerName: 'Player',
      opponentName: `Enemy ${i}`
    });
    combatLogService.finalizeCombatLog(`limit-${i}`, 'player_victory');
  }

  const logs = combatLogService.getCharacterCombatLogs(characterId, 3);
  assertEqual(logs.length, 3);
});

// Test getCombatLogByIndex
test('getCombatLogByIndex returns correct log', () => {
  combatLogService.reset();

  const characterId = 24;

  combatLogService.createCombatLog('index-1', characterId, {
    playerName: 'Player',
    opponentName: 'First'
  });
  combatLogService.finalizeCombatLog('index-1', 'player_victory');

  combatLogService.createCombatLog('index-2', characterId, {
    playerName: 'Player',
    opponentName: 'Second'
  });
  combatLogService.finalizeCombatLog('index-2', 'player_victory');

  const log = combatLogService.getCombatLogByIndex(characterId, 1);
  assertEqual(log.opponentName, 'First'); // Second oldest (index 1)
});

test('getCombatLogByIndex returns null for invalid index', () => {
  combatLogService.reset();

  const log = combatLogService.getCombatLogByIndex(999, 0);
  assertEqual(log, null);
});

// Test getMostRecentCombatLog
test('getMostRecentCombatLog returns most recent log', () => {
  combatLogService.reset();

  const characterId = 25;

  combatLogService.createCombatLog('recent-1', characterId, {
    playerName: 'Player',
    opponentName: 'Old'
  });
  combatLogService.finalizeCombatLog('recent-1', 'player_victory');

  combatLogService.createCombatLog('recent-2', characterId, {
    playerName: 'Player',
    opponentName: 'New'
  });
  combatLogService.finalizeCombatLog('recent-2', 'player_victory');

  const log = combatLogService.getMostRecentCombatLog(characterId);
  assertEqual(log.opponentName, 'New');
});

// Test getCombatLogEntries
test('getCombatLogEntries returns entries', () => {
  combatLogService.reset();

  const characterId = 26;

  combatLogService.createCombatLog('entries-test', characterId, {
    playerName: 'Player',
    opponentName: 'Enemy'
  });

  combatLogService.logAttack('entries-test', {
    attackerName: 'Player',
    defenderName: 'Enemy',
    damage: 10,
    hitResult: 'hit',
    isPlayerAttack: true
  });

  combatLogService.finalizeCombatLog('entries-test', 'player_victory');

  const entries = combatLogService.getCombatLogEntries(characterId, 0);
  assertGreaterThan(entries.length, 1); // At least start and attack
});

// Test getCharacterCombatStats
test('getCharacterCombatStats returns zeroed stats for no logs', () => {
  combatLogService.reset();

  const stats = combatLogService.getCharacterCombatStats(999);
  assertEqual(stats.totalCombats, 0);
  assertEqual(stats.victories, 0);
  assertEqual(stats.winRate, 0);
});

test('getCharacterCombatStats calculates statistics correctly', () => {
  combatLogService.reset();

  const characterId = 27;

  // 2 victories
  for (let i = 0; i < 2; i++) {
    combatLogService.createCombatLog(`stat-v-${i}`, characterId, {
      playerName: 'Player',
      opponentName: 'Weak Enemy'
    });
    combatLogService.logAttack(`stat-v-${i}`, {
      attackerName: 'Player',
      defenderName: 'Weak Enemy',
      damage: 50,
      hitResult: 'hit',
      isPlayerAttack: true
    });
    combatLogService.finalizeCombatLog(`stat-v-${i}`, 'player_victory');
  }

  // 1 defeat
  combatLogService.createCombatLog('stat-d-1', characterId, {
    playerName: 'Player',
    opponentName: 'Strong Enemy'
  });
  combatLogService.logAttack('stat-d-1', {
    attackerName: 'Strong Enemy',
    defenderName: 'Player',
    damage: 100,
    hitResult: 'hit',
    isPlayerAttack: false
  });
  combatLogService.finalizeCombatLog('stat-d-1', 'player_defeated');

  // 1 fled
  combatLogService.createCombatLog('stat-f-1', characterId, {
    playerName: 'Player',
    opponentName: 'Scary Enemy'
  });
  combatLogService.finalizeCombatLog('stat-f-1', 'player_fled');

  const stats = combatLogService.getCharacterCombatStats(characterId);

  assertEqual(stats.totalCombats, 4);
  assertEqual(stats.victories, 2);
  assertEqual(stats.defeats, 1);
  assertEqual(stats.fled, 1);
  assertEqual(stats.winRate, 50); // 2/4 = 50%
  assertEqual(stats.totalDamageDealt, 100); // 50 * 2
  assertEqual(stats.totalDamageReceived, 100);
});

// Test formatCombatLog
test('formatCombatLog returns formatted string', () => {
  combatLogService.reset();

  const characterId = 28;

  combatLogService.createCombatLog('format-test', characterId, {
    playerName: 'Player',
    opponentName: 'Goblin King'
  });
  combatLogService.finalizeCombatLog('format-test', 'player_victory');

  const log = combatLogService.getMostRecentCombatLog(characterId);
  const formatted = combatLogService.formatCombatLog(log);

  assertDefined(formatted);
  assertContains(formatted, 'Goblin King');
  assertContains(formatted, 'Victory');
});

test('formatCombatLog includes entries when detailed', () => {
  combatLogService.reset();

  const characterId = 29;

  combatLogService.createCombatLog('detail-test', characterId, {
    playerName: 'Player',
    opponentName: 'Troll'
  });
  combatLogService.logAttack('detail-test', {
    attackerName: 'Player',
    defenderName: 'Troll',
    damage: 25,
    hitResult: 'hit',
    isPlayerAttack: true
  });
  combatLogService.finalizeCombatLog('detail-test', 'player_victory');

  const log = combatLogService.getMostRecentCombatLog(characterId);
  const formatted = combatLogService.formatCombatLog(log, true);

  assertContains(formatted, 'Combat Log Entries');
  assertContains(formatted, '25');
});

test('formatCombatLog handles null log', () => {
  const formatted = combatLogService.formatCombatLog(null);
  assertContains(formatted, 'No combat log found');
});

// Test formatCombatLogList
test('formatCombatLogList returns formatted list', () => {
  combatLogService.reset();

  const characterId = 30;

  for (let i = 1; i <= 3; i++) {
    combatLogService.createCombatLog(`list-${i}`, characterId, {
      playerName: 'Player',
      opponentName: `Enemy ${i}`
    });
    combatLogService.finalizeCombatLog(`list-${i}`, 'player_victory');
  }

  const logs = combatLogService.getCharacterCombatLogs(characterId);
  const formatted = combatLogService.formatCombatLogList(logs);

  assertContains(formatted, 'Combat History');
  assertContains(formatted, 'Enemy 1');
  assertContains(formatted, 'Enemy 2');
  assertContains(formatted, 'Enemy 3');
});

test('formatCombatLogList handles empty list', () => {
  const formatted = combatLogService.formatCombatLogList([]);
  assertContains(formatted, 'No combat history');
});

// Test formatCombatStats
test('formatCombatStats returns formatted statistics', () => {
  combatLogService.reset();

  const stats = {
    totalCombats: 10,
    victories: 7,
    defeats: 2,
    fled: 1,
    winRate: 70,
    totalDamageDealt: 1500,
    totalDamageReceived: 800,
    totalHealingDone: 200,
    totalAbilitiesUsed: 25,
    totalItemsUsed: 5,
    averageCombatDuration: 30000
  };

  const formatted = combatLogService.formatCombatStats(stats);

  assertContains(formatted, 'Combat Statistics');
  assertContains(formatted, '10');
  assertContains(formatted, '70%');
});

// Test clearCharacterCombatLogs
test('clearCharacterCombatLogs clears logs', () => {
  combatLogService.reset();

  const characterId = 31;

  combatLogService.createCombatLog('clear-test', characterId, {
    playerName: 'Player',
    opponentName: 'Enemy'
  });
  combatLogService.finalizeCombatLog('clear-test', 'player_victory');

  assertEqual(combatLogService.getCharacterCombatLogs(characterId).length, 1);

  const result = combatLogService.clearCharacterCombatLogs(characterId);
  assertTrue(result.success);
  assertTrue(result.logsCleared);

  assertEqual(combatLogService.getCharacterCombatLogs(characterId).length, 0);
});

test('clearCharacterCombatLogs handles no logs', () => {
  combatLogService.reset();

  const result = combatLogService.clearCharacterCombatLogs(999);
  assertTrue(result.success);
  assertFalse(result.logsCleared);
});

// Test getStats
test('getStats returns service statistics', () => {
  combatLogService.reset();

  const stats = combatLogService.getStats();

  assertDefined(stats);
  assertDefined(stats.charactersWithLogs);
  assertDefined(stats.activeCombatLogs);
  assertDefined(stats.totalStoredLogs);
  assertDefined(stats.maxLogsPerCharacter);
});

// Test reset
test('reset clears all data', () => {
  // Create some data
  combatLogService.createCombatLog('reset-test', 100, {
    playerName: 'Player',
    opponentName: 'Enemy'
  });

  // Reset
  combatLogService.reset();

  // Verify empty
  const stats = combatLogService.getStats();
  assertEqual(stats.charactersWithLogs, 0);
  assertEqual(stats.activeCombatLogs, 0);
  assertEqual(stats.totalStoredLogs, 0);
});

// Test MAX_LOGS_PER_CHARACTER enforcement
test('enforces maximum logs per character', () => {
  combatLogService.reset();

  const characterId = 32;
  const maxLogs = combatLogService.MAX_LOGS_PER_CHARACTER;

  // Create more logs than the limit
  for (let i = 0; i < maxLogs + 10; i++) {
    combatLogService.createCombatLog(`max-test-${i}`, characterId, {
      playerName: 'Player',
      opponentName: `Enemy ${i}`
    });
    combatLogService.finalizeCombatLog(`max-test-${i}`, 'player_victory');
  }

  const logs = combatLogService.getCharacterCombatLogs(characterId);
  assertEqual(logs.length, maxLogs);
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
