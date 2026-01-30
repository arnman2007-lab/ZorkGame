/**
 * Combat Result Broadcaster Tests
 */

const combatResultBroadcaster = require('../server/services/combatResultBroadcaster');
const movementBroadcastService = require('../server/services/movementBroadcastService');

// Simple test framework
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, message = '') {
  if (!actual) {
    throw new Error(`${message} Expected truthy value, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy value, got ${actual}`);
  }
}

function assertContains(str, substr, message = '') {
  if (!str || !str.includes(substr)) {
    throw new Error(`${message} Expected "${str}" to contain "${substr}"`);
  }
}

function assertNotNull(actual, message = '') {
  if (actual === null || actual === undefined) {
    throw new Error(`${message} Expected non-null value, got ${actual}`);
  }
}

// Mock WebSocket server
function createMockWSS() {
  const sentMessages = [];
  return {
    sendToClient: (clientId, message) => {
      sentMessages.push({ clientId, message });
      return true;
    },
    getSentMessages: () => sentMessages,
    clearMessages: () => { sentMessages.length = 0; }
  };
}

// Mock combat object
function createMockCombat(options = {}) {
  return {
    id: options.id || 'combat_123',
    locationId: options.locationId || 1,
    state: options.state || 'active',
    turn: options.turn || 1,
    currentTurn: options.currentTurn || 'player',
    initiator: options.initiator || 'player',
    player: {
      characterId: options.characterId || 100,
      characterName: options.characterName || 'TestPlayer',
      currentHealth: options.playerHealth || 100,
      maxHealth: options.playerMaxHealth || 100,
      stats: options.playerStats || { attack: 10, defense: 5 }
    },
    npc: {
      npcId: options.npcId || 200,
      npcName: options.npcName || 'Goblin',
      currentHealth: options.npcHealth || 50,
      maxHealth: options.npcMaxHealth || 50,
      stats: options.npcStats || { attack: 8, defense: 3 }
    },
    log: options.log || [],
    startedAt: options.startedAt || Date.now()
  };
}

// Tests
console.log('\nCombat Result Broadcaster Tests\n');

console.log('Module Structure:');

test('exports MESSAGE_TYPES constant', () => {
  assertTrue(combatResultBroadcaster.MESSAGE_TYPES, 'MESSAGE_TYPES should exist');
  assertEqual(typeof combatResultBroadcaster.MESSAGE_TYPES, 'object');
});

test('MESSAGE_TYPES contains expected types', () => {
  const types = combatResultBroadcaster.MESSAGE_TYPES;
  assertEqual(types.COMBAT_STARTED, 'combat_started');
  assertEqual(types.COMBAT_ENDED, 'combat_ended');
  assertEqual(types.ATTACK_RESULT, 'attack_result');
  assertEqual(types.DEFEND_ACTION, 'defend_action');
  assertEqual(types.FLEE_ATTEMPT, 'flee_attempt');
  assertEqual(types.DAMAGE_DEALT, 'damage_dealt');
  assertEqual(types.HEALTH_CHANGED, 'health_changed');
  assertEqual(types.TURN_CHANGED, 'turn_changed');
  assertEqual(types.SKILL_USED, 'skill_used');
  assertEqual(types.ITEM_USED, 'item_used');
  assertEqual(types.COMBAT_LOG_ENTRY, 'combat_log_entry');
});

test('exports COMBAT_ROLES constant', () => {
  assertTrue(combatResultBroadcaster.COMBAT_ROLES, 'COMBAT_ROLES should exist');
  assertEqual(combatResultBroadcaster.COMBAT_ROLES.ATTACKER, 'attacker');
  assertEqual(combatResultBroadcaster.COMBAT_ROLES.DEFENDER, 'defender');
  assertEqual(combatResultBroadcaster.COMBAT_ROLES.OBSERVER, 'observer');
});

test('exports configure function', () => {
  assertEqual(typeof combatResultBroadcaster.configure, 'function');
});

test('exports getConfig function', () => {
  assertEqual(typeof combatResultBroadcaster.getConfig, 'function');
});

test('exports reset function', () => {
  assertEqual(typeof combatResultBroadcaster.reset, 'function');
});

test('exports getStats function', () => {
  assertEqual(typeof combatResultBroadcaster.getStats, 'function');
});

test('exports message creator functions', () => {
  assertEqual(typeof combatResultBroadcaster.createCombatStartedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createCombatEndedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createAttackResultMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createDefendActionMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createFleeAttemptMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createHealthChangedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createTurnChangedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createSkillUsedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createItemUsedMessage, 'function');
  assertEqual(typeof combatResultBroadcaster.createCombatLogEntryMessage, 'function');
});

test('exports high-level broadcast functions', () => {
  assertEqual(typeof combatResultBroadcaster.broadcastCombatStart, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastCombatEnd, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastAttackResult, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastDefendAction, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastFleeAttempt, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastHealthChange, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastTurnChange, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastSkillUsed, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastItemUsed, 'function');
  assertEqual(typeof combatResultBroadcaster.broadcastCombatLogEntry, 'function');
});

test('exports formatting utilities', () => {
  assertEqual(typeof combatResultBroadcaster.formatCombatSummary, 'function');
  assertEqual(typeof combatResultBroadcaster.formatParticipantDisplay, 'function');
});

console.log('\nConfiguration:');

test('getConfig returns default configuration', () => {
  combatResultBroadcaster.reset();
  const config = combatResultBroadcaster.getConfig();
  assertEqual(config.broadcastToRoom, true);
  assertEqual(config.includeDetailedDamage, true);
  assertEqual(config.includeSkillInfo, true);
  assertEqual(config.logBroadcasts, false);
});

test('configure updates configuration', () => {
  combatResultBroadcaster.reset();
  combatResultBroadcaster.configure({ logBroadcasts: true });
  const config = combatResultBroadcaster.getConfig();
  assertEqual(config.logBroadcasts, true);
});

test('reset restores default configuration', () => {
  combatResultBroadcaster.configure({ broadcastToRoom: false, logBroadcasts: true });
  combatResultBroadcaster.reset();
  const config = combatResultBroadcaster.getConfig();
  assertEqual(config.broadcastToRoom, true);
  assertEqual(config.logBroadcasts, false);
});

test('getStats returns statistics', () => {
  combatResultBroadcaster.reset();
  const stats = combatResultBroadcaster.getStats();
  assertEqual(stats.totalBroadcasts, 0);
  assertEqual(typeof stats.broadcastsByType, 'object');
  assertEqual(stats.lastBroadcastTime, null);
});

console.log('\nCombat Started Message:');

test('createCombatStartedMessage creates valid message', () => {
  const msg = combatResultBroadcaster.createCombatStartedMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    initiatorType: 'player'
  });

  assertEqual(msg.type, 'combat_started');
  assertEqual(msg.combatId, 'combat_1');
  assertEqual(msg.locationId, 1);
  assertEqual(msg.attacker.id, 100);
  assertEqual(msg.attacker.name, 'Hero');
  assertEqual(msg.attacker.isPlayer, true);
  assertEqual(msg.defender.id, 200);
  assertEqual(msg.defender.name, 'Goblin');
  assertEqual(msg.defender.isPlayer, false);
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'Goblin');
  assertContains(msg.displayText, 'combat');
  assertNotNull(msg.timestamp);
});

test('createCombatStartedMessage handles NPC initiator', () => {
  const msg = combatResultBroadcaster.createCombatStartedMessage({
    combatId: 'combat_2',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    initiatorType: 'npc'
  });

  assertContains(msg.displayText, 'attacks');
});

console.log('\nCombat Ended Message:');

test('createCombatEndedMessage creates player victory message', () => {
  const msg = combatResultBroadcaster.createCombatEndedMessage({
    combatId: 'combat_1',
    locationId: 1,
    reason: 'player_victory',
    winner: { characterId: 100, characterName: 'Hero' },
    loser: { npcId: 200, npcName: 'Goblin' }
  });

  assertEqual(msg.type, 'combat_ended');
  assertEqual(msg.reason, 'player_victory');
  assertEqual(msg.winner.id, 100);
  assertEqual(msg.loser.id, 200);
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'defeats');
  assertContains(msg.displayText, 'Goblin');
});

test('createCombatEndedMessage creates player defeated message', () => {
  const msg = combatResultBroadcaster.createCombatEndedMessage({
    combatId: 'combat_1',
    locationId: 1,
    reason: 'player_defeated',
    winner: { npcId: 200, npcName: 'Goblin' },
    loser: { characterId: 100, characterName: 'Hero' }
  });

  assertEqual(msg.reason, 'player_defeated');
  assertContains(msg.displayText, 'defeated');
});

test('createCombatEndedMessage creates player fled message', () => {
  const msg = combatResultBroadcaster.createCombatEndedMessage({
    combatId: 'combat_1',
    locationId: 1,
    reason: 'player_fled',
    loser: { characterId: 100, characterName: 'Hero' }
  });

  assertEqual(msg.reason, 'player_fled');
  assertContains(msg.displayText, 'flees');
});

test('createCombatEndedMessage creates timeout message', () => {
  const msg = combatResultBroadcaster.createCombatEndedMessage({
    combatId: 'combat_1',
    locationId: 1,
    reason: 'timeout'
  });

  assertEqual(msg.reason, 'timeout');
  assertContains(msg.displayText, 'inactivity');
});

console.log('\nAttack Result Message:');

test('createAttackResultMessage creates hit message', () => {
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'hit',
    damage: 15
  });

  assertEqual(msg.type, 'attack_result');
  assertEqual(msg.hitResult, 'hit');
  assertEqual(msg.damage, 15);
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'hits');
  assertContains(msg.displayText, 'Goblin');
  assertContains(msg.displayText, '15');
});

test('createAttackResultMessage creates critical hit message', () => {
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'critical',
    damage: 30
  });

  assertEqual(msg.hitResult, 'critical');
  assertContains(msg.displayText, 'CRITICAL');
});

test('createAttackResultMessage creates miss message', () => {
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'miss',
    damage: 0
  });

  assertEqual(msg.hitResult, 'miss');
  assertContains(msg.displayText, 'misses');
});

test('createAttackResultMessage creates dodged message', () => {
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'dodged',
    damage: 0
  });

  assertEqual(msg.hitResult, 'dodged');
  assertContains(msg.displayText, 'dodges');
});

test('createAttackResultMessage creates blocked message', () => {
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'blocked',
    damage: 5
  });

  assertEqual(msg.hitResult, 'blocked');
  assertContains(msg.displayText, 'blocks');
});

test('createAttackResultMessage includes damage breakdown when configured', () => {
  combatResultBroadcaster.reset();
  const msg = combatResultBroadcaster.createAttackResultMessage({
    combatId: 'combat_1',
    locationId: 1,
    attacker: { characterId: 100, characterName: 'Hero' },
    defender: { npcId: 200, npcName: 'Goblin' },
    hitResult: 'hit',
    damage: 15,
    attackDetails: {
      damageBreakdown: { base: 10, modifier: 5 }
    }
  });

  assertTrue(msg.damageBreakdown, 'Should include damage breakdown');
  assertEqual(msg.damageBreakdown.base, 10);
});

console.log('\nDefend Action Message:');

test('createDefendActionMessage creates defend message', () => {
  const msg = combatResultBroadcaster.createDefendActionMessage({
    combatId: 'combat_1',
    locationId: 1,
    defender: { characterId: 100, characterName: 'Hero' },
    defenseType: 'defend'
  });

  assertEqual(msg.type, 'defend_action');
  assertEqual(msg.defenseType, 'defend');
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'defensive stance');
});

test('createDefendActionMessage creates dodge message', () => {
  const msg = combatResultBroadcaster.createDefendActionMessage({
    combatId: 'combat_1',
    locationId: 1,
    defender: { characterId: 100, characterName: 'Hero' },
    defenseType: 'dodge'
  });

  assertEqual(msg.defenseType, 'dodge');
  assertContains(msg.displayText, 'dodge');
});

test('createDefendActionMessage creates block message', () => {
  const msg = combatResultBroadcaster.createDefendActionMessage({
    combatId: 'combat_1',
    locationId: 1,
    defender: { characterId: 100, characterName: 'Hero' },
    defenseType: 'block'
  });

  assertEqual(msg.defenseType, 'block');
  assertContains(msg.displayText, 'shield');
});

test('createDefendActionMessage creates parry message', () => {
  const msg = combatResultBroadcaster.createDefendActionMessage({
    combatId: 'combat_1',
    locationId: 1,
    defender: { characterId: 100, characterName: 'Hero' },
    defenseType: 'parry'
  });

  assertEqual(msg.defenseType, 'parry');
  assertContains(msg.displayText, 'parry');
});

console.log('\nFlee Attempt Message:');

test('createFleeAttemptMessage creates successful flee message', () => {
  const msg = combatResultBroadcaster.createFleeAttemptMessage({
    combatId: 'combat_1',
    locationId: 1,
    fleer: { characterId: 100, characterName: 'Hero' },
    success: true,
    direction: 'north'
  });

  assertEqual(msg.type, 'flee_attempt');
  assertEqual(msg.success, true);
  assertEqual(msg.direction, 'north');
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'flees');
  assertContains(msg.displayText, 'north');
});

test('createFleeAttemptMessage creates failed flee message', () => {
  const msg = combatResultBroadcaster.createFleeAttemptMessage({
    combatId: 'combat_1',
    locationId: 1,
    fleer: { characterId: 100, characterName: 'Hero' },
    success: false
  });

  assertEqual(msg.success, false);
  assertContains(msg.displayText, 'fails');
});

console.log('\nHealth Changed Message:');

test('createHealthChangedMessage creates damage message', () => {
  const msg = combatResultBroadcaster.createHealthChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    participant: { characterId: 100, characterName: 'Hero' },
    previousHealth: 100,
    currentHealth: 85,
    maxHealth: 100,
    cause: 'damage'
  });

  assertEqual(msg.type, 'health_changed');
  assertEqual(msg.previousHealth, 100);
  assertEqual(msg.currentHealth, 85);
  assertEqual(msg.healthChange, -15);
  assertEqual(msg.healthPercent, 85);
  assertEqual(msg.healthStatus, 'healthy');
  assertContains(msg.displayText, 'takes');
  assertContains(msg.displayText, '15');
});

test('createHealthChangedMessage creates heal message', () => {
  const msg = combatResultBroadcaster.createHealthChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    participant: { characterId: 100, characterName: 'Hero' },
    previousHealth: 50,
    currentHealth: 75,
    maxHealth: 100,
    cause: 'heal'
  });

  assertEqual(msg.healthChange, 25);
  assertContains(msg.displayText, 'recovers');
});

test('createHealthChangedMessage calculates correct health status', () => {
  // Critical (0-20%)
  let msg = combatResultBroadcaster.createHealthChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    participant: { characterId: 100, characterName: 'Hero' },
    previousHealth: 30,
    currentHealth: 15,
    maxHealth: 100,
    cause: 'damage'
  });
  assertEqual(msg.healthStatus, 'critical');

  // Wounded (21-50%)
  msg = combatResultBroadcaster.createHealthChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    participant: { characterId: 100, characterName: 'Hero' },
    previousHealth: 60,
    currentHealth: 35,
    maxHealth: 100,
    cause: 'damage'
  });
  assertEqual(msg.healthStatus, 'wounded');

  // Injured (51-75%)
  msg = combatResultBroadcaster.createHealthChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    participant: { characterId: 100, characterName: 'Hero' },
    previousHealth: 80,
    currentHealth: 60,
    maxHealth: 100,
    cause: 'damage'
  });
  assertEqual(msg.healthStatus, 'injured');
});

console.log('\nTurn Changed Message:');

test('createTurnChangedMessage creates valid message', () => {
  const msg = combatResultBroadcaster.createTurnChangedMessage({
    combatId: 'combat_1',
    locationId: 1,
    turnNumber: 3,
    activeParticipant: { characterId: 100, characterName: 'Hero' }
  });

  assertEqual(msg.type, 'turn_changed');
  assertEqual(msg.turnNumber, 3);
  assertEqual(msg.activeParticipant.id, 100);
  assertEqual(msg.activeParticipant.isPlayer, true);
  assertContains(msg.displayText, 'Turn 3');
  assertContains(msg.displayText, 'Hero');
});

console.log('\nSkill Used Message:');

test('createSkillUsedMessage creates skill message with target', () => {
  const msg = combatResultBroadcaster.createSkillUsedMessage({
    combatId: 'combat_1',
    locationId: 1,
    user: { characterId: 100, characterName: 'Hero' },
    skillName: 'Power Strike',
    target: { npcId: 200, npcName: 'Goblin' },
    effect: { damage: 25 }
  });

  assertEqual(msg.type, 'skill_used');
  assertEqual(msg.skillName, 'Power Strike');
  assertEqual(msg.target.id, 200);
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'Power Strike');
  assertContains(msg.displayText, 'Goblin');
});

test('createSkillUsedMessage creates skill message without target', () => {
  const msg = combatResultBroadcaster.createSkillUsedMessage({
    combatId: 'combat_1',
    locationId: 1,
    user: { characterId: 100, characterName: 'Hero' },
    skillName: 'Battle Cry',
    effect: { buff: 'attack_up' }
  });

  assertEqual(msg.target, null);
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'Battle Cry');
});

console.log('\nItem Used Message:');

test('createItemUsedMessage creates item message with target', () => {
  const msg = combatResultBroadcaster.createItemUsedMessage({
    combatId: 'combat_1',
    locationId: 1,
    user: { characterId: 100, characterName: 'Hero' },
    item: { id: 50, name: 'Health Potion' },
    target: { characterId: 100, characterName: 'Hero' },
    effect: { heal: 30 }
  });

  assertEqual(msg.type, 'item_used');
  assertEqual(msg.item.id, 50);
  assertEqual(msg.item.name, 'Health Potion');
  assertContains(msg.displayText, 'Hero');
  assertContains(msg.displayText, 'Health Potion');
});

console.log('\nCombat Log Entry Message:');

test('createCombatLogEntryMessage creates valid message', () => {
  const msg = combatResultBroadcaster.createCombatLogEntryMessage({
    combatId: 'combat_1',
    locationId: 1,
    entryType: 'status_effect',
    displayText: 'Hero is poisoned!',
    data: { effect: 'poison', duration: 3 }
  });

  assertEqual(msg.type, 'combat_log_entry');
  assertEqual(msg.entryType, 'status_effect');
  assertEqual(msg.displayText, 'Hero is poisoned!');
  assertEqual(msg.data.effect, 'poison');
});

console.log('\nHigh-Level Broadcast Functions:');

test('broadcastCombatStart works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);
  movementBroadcastService.registerCharacter(101, 'client_observer', 1);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastCombatStart(combat);

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'combat_started');
});

test('broadcastCombatStart returns false for invalid combat', () => {
  combatResultBroadcaster.reset();
  const result = combatResultBroadcaster.broadcastCombatStart(null);
  assertEqual(result.broadcasted, false);
});

test('broadcastCombatEnd works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastCombatEnd(combat, 'player_victory');

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'combat_ended');
});

test('broadcastAttackResult works with valid combat and attack result', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const attackResult = {
    attackerType: 'player',
    hitResult: 'hit',
    damageDealt: 15
  };
  const result = combatResultBroadcaster.broadcastAttackResult(combat, attackResult);

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'attack_result');
});

test('broadcastDefendAction works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastDefendAction(combat, 'player', 'defend');

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'defend_action');
});

test('broadcastFleeAttempt works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastFleeAttempt(combat, 'player', true, 'north');

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'flee_attempt');
});

test('broadcastHealthChange works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastHealthChange(combat, 'npc', 50, 35, 50, 'damage');

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'health_changed');
});

test('broadcastTurnChange works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastTurnChange(combat, 2, 'npc');

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'turn_changed');
});

test('broadcastSkillUsed works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastSkillUsed(combat, 'player', 'Fireball', 'npc', { damage: 40 });

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'skill_used');
});

test('broadcastItemUsed works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastItemUsed(combat, 'player', { id: 1, name: 'Potion' }, 'player', { heal: 25 });

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'item_used');
});

test('broadcastCombatLogEntry works with valid combat', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastCombatLogEntry(combat, 'info', 'Combat begins!', {});

  assertEqual(result.broadcasted, true);
  assertEqual(result.messageType, 'combat_log_entry');
});

console.log('\nStatistics Tracking:');

test('broadcasts are tracked in statistics', () => {
  combatResultBroadcaster.reset();
  movementBroadcastService.reset();
  const mockWSS = createMockWSS();
  movementBroadcastService.setWebSocketServer(mockWSS);

  const combat = createMockCombat();
  combatResultBroadcaster.broadcastCombatStart(combat);
  combatResultBroadcaster.broadcastAttackResult(combat, { attackerType: 'player', hitResult: 'hit', damageDealt: 10 });
  combatResultBroadcaster.broadcastCombatEnd(combat, 'player_victory');

  const stats = combatResultBroadcaster.getStats();
  assertEqual(stats.totalBroadcasts, 3);
  assertEqual(stats.broadcastsByType['combat_started'], 1);
  assertEqual(stats.broadcastsByType['attack_result'], 1);
  assertEqual(stats.broadcastsByType['combat_ended'], 1);
  assertNotNull(stats.lastBroadcastTime);
});

console.log('\nFormatting Utilities:');

test('formatCombatSummary formats multiple messages', () => {
  const messages = [
    { displayText: 'Hero attacks Goblin for 15 damage.' },
    { displayText: 'Goblin attacks Hero for 10 damage.' },
    { displayText: 'Hero defeats Goblin!' }
  ];

  const summary = combatResultBroadcaster.formatCombatSummary(messages);
  assertContains(summary, 'Hero attacks');
  assertContains(summary, 'Goblin attacks');
  assertContains(summary, 'defeats');
});

test('formatCombatSummary handles empty array', () => {
  const summary = combatResultBroadcaster.formatCombatSummary([]);
  assertEqual(summary, 'No combat events to display.');
});

test('formatParticipantDisplay formats player name', () => {
  const display = combatResultBroadcaster.formatParticipantDisplay({ characterName: 'Hero' });
  assertEqual(display, 'Hero');
});

test('formatParticipantDisplay formats with health', () => {
  const display = combatResultBroadcaster.formatParticipantDisplay(
    { characterName: 'Hero', currentHealth: 75, maxHealth: 100 },
    true
  );
  assertEqual(display, 'Hero (75% HP)');
});

console.log('\nBroadcast Disabled:');

test('broadcasts are not sent when disabled', () => {
  combatResultBroadcaster.reset();
  combatResultBroadcaster.configure({ broadcastToRoom: false });

  const combat = createMockCombat();
  const result = combatResultBroadcaster.broadcastCombatStart(combat);

  assertEqual(result.broadcasted, false);
  assertContains(result.reason, 'disabled');
});

// Cleanup
combatResultBroadcaster.reset();
movementBroadcastService.reset();

// Summary
console.log('\n' + '─'.repeat(50));
console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);
console.log('─'.repeat(50) + '\n');

process.exit(failed > 0 ? 1 : 0);
