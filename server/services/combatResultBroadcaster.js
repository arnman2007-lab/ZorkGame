/**
 * Combat Result Broadcaster
 * Handles broadcasting combat events to all players in the room
 * Notifies observers of combat actions, damage, and results
 */

const movementBroadcastService = require('./movementBroadcastService');

/**
 * Message types for combat broadcasts
 */
const MESSAGE_TYPES = {
  COMBAT_STARTED: 'combat_started',
  COMBAT_ENDED: 'combat_ended',
  ATTACK_RESULT: 'attack_result',
  DEFEND_ACTION: 'defend_action',
  FLEE_ATTEMPT: 'flee_attempt',
  DAMAGE_DEALT: 'damage_dealt',
  HEALTH_CHANGED: 'health_changed',
  TURN_CHANGED: 'turn_changed',
  SKILL_USED: 'skill_used',
  ITEM_USED: 'item_used',
  COMBAT_LOG_ENTRY: 'combat_log_entry'
};

/**
 * Combat role types for broadcasts
 */
const COMBAT_ROLES = {
  ATTACKER: 'attacker',
  DEFENDER: 'defender',
  OBSERVER: 'observer'
};

/**
 * Configuration for broadcast behavior
 */
let config = {
  broadcastToRoom: true,
  includeDetailedDamage: true,
  includeSkillInfo: true,
  logBroadcasts: false
};

/**
 * Statistics tracking
 */
let stats = {
  totalBroadcasts: 0,
  broadcastsByType: {},
  lastBroadcastTime: null
};

/**
 * Configure the broadcaster
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset configuration and stats
 */
function reset() {
  config = {
    broadcastToRoom: true,
    includeDetailedDamage: true,
    includeSkillInfo: true,
    logBroadcasts: false
  };
  stats = {
    totalBroadcasts: 0,
    broadcastsByType: {},
    lastBroadcastTime: null
  };
}

/**
 * Get broadcaster statistics
 * @returns {Object} Statistics
 */
function getStats() {
  return { ...stats };
}

/**
 * Track a broadcast for statistics
 * @param {string} type - Message type
 */
function trackBroadcast(type) {
  stats.totalBroadcasts++;
  stats.broadcastsByType[type] = (stats.broadcastsByType[type] || 0) + 1;
  stats.lastBroadcastTime = Date.now();
}

/**
 * Log a broadcast if logging is enabled
 * @param {string} type - Message type
 * @param {Object} message - Message data
 */
function logBroadcast(type, message) {
  if (config.logBroadcasts) {
    console.log(`[CombatBroadcast] ${type}:`, JSON.stringify(message, null, 2));
  }
}

/**
 * Broadcast a message to a location
 * @param {number} locationId - Location ID
 * @param {Object} message - Message to broadcast
 * @param {string|null} excludeClientId - Client ID to exclude
 * @returns {Object} Broadcast result
 */
function broadcastToLocation(locationId, message, excludeClientId = null) {
  if (!config.broadcastToRoom || !locationId) {
    return { broadcasted: false, reason: 'Broadcasting disabled or no location' };
  }

  logBroadcast(message.type, message);
  trackBroadcast(message.type);

  movementBroadcastService.broadcastToLocation(locationId, message, excludeClientId);

  return {
    broadcasted: true,
    locationId,
    messageType: message.type,
    timestamp: Date.now()
  };
}

/**
 * Create a combat started message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.attacker - Attacker info { characterId, characterName }
 * @param {Object} params.defender - Defender info { npcId, npcName } or { characterId, characterName }
 * @param {string} params.initiatorType - 'player' or 'npc'
 * @returns {Object} Formatted combat started message
 */
function createCombatStartedMessage({
  combatId,
  locationId,
  attacker,
  defender,
  initiatorType = 'player'
}) {
  const attackerName = attacker.characterName || attacker.npcName || 'Unknown';
  const defenderName = defender.npcName || defender.characterName || 'Unknown';

  let displayText;
  if (initiatorType === 'player') {
    displayText = `${attackerName} engages ${defenderName} in combat!`;
  } else {
    displayText = `${defenderName} attacks ${attackerName}!`;
  }

  return {
    type: MESSAGE_TYPES.COMBAT_STARTED,
    combatId,
    locationId,
    attacker: {
      id: attacker.characterId || attacker.npcId,
      name: attackerName,
      isPlayer: !!attacker.characterId
    },
    defender: {
      id: defender.npcId || defender.characterId,
      name: defenderName,
      isPlayer: !!defender.characterId
    },
    initiatorType,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a combat ended message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {string} params.reason - End reason
 * @param {Object} params.winner - Winner info (optional)
 * @param {Object} params.loser - Loser info (optional)
 * @param {Object} params.result - Additional result data
 * @returns {Object} Formatted combat ended message
 */
function createCombatEndedMessage({
  combatId,
  locationId,
  reason,
  winner = null,
  loser = null,
  result = {}
}) {
  let displayText;
  const winnerName = winner?.characterName || winner?.npcName || 'Unknown';
  const loserName = loser?.characterName || loser?.npcName || 'Unknown';

  switch (reason) {
    case 'player_victory':
      displayText = `${winnerName} defeats ${loserName}!`;
      break;
    case 'player_defeated':
      displayText = `${loserName} has been defeated by ${winnerName}!`;
      break;
    case 'player_fled':
      displayText = `${loserName} flees from combat!`;
      break;
    case 'npc_fled':
      displayText = `${loserName} retreats from combat!`;
      break;
    case 'timeout':
      displayText = 'Combat ends due to inactivity.';
      break;
    case 'disconnect':
      displayText = `${loserName} disconnected. Combat ends.`;
      break;
    default:
      displayText = 'Combat has ended.';
  }

  return {
    type: MESSAGE_TYPES.COMBAT_ENDED,
    combatId,
    locationId,
    reason,
    winner: winner ? {
      id: winner.characterId || winner.npcId,
      name: winnerName,
      isPlayer: !!winner.characterId
    } : null,
    loser: loser ? {
      id: loser.characterId || loser.npcId,
      name: loserName,
      isPlayer: !!loser.characterId
    } : null,
    result,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create an attack result message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.attacker - Attacker info
 * @param {Object} params.defender - Defender info
 * @param {string} params.hitResult - Hit result type (hit, miss, critical, etc.)
 * @param {number} params.damage - Damage dealt
 * @param {Object} params.attackDetails - Additional attack details
 * @returns {Object} Formatted attack result message
 */
function createAttackResultMessage({
  combatId,
  locationId,
  attacker,
  defender,
  hitResult,
  damage,
  attackDetails = {}
}) {
  const attackerName = attacker.characterName || attacker.npcName || 'Unknown';
  const defenderName = defender.npcName || defender.characterName || 'Unknown';

  let displayText;
  switch (hitResult) {
    case 'critical':
      displayText = `${attackerName} lands a CRITICAL HIT on ${defenderName} for ${damage} damage!`;
      break;
    case 'miss':
      displayText = `${attackerName} misses ${defenderName}!`;
      break;
    case 'dodged':
      displayText = `${defenderName} dodges ${attackerName}'s attack!`;
      break;
    case 'blocked':
      displayText = `${defenderName} blocks ${attackerName}'s attack for ${damage} damage!`;
      break;
    case 'glancing':
      displayText = `${attackerName} lands a glancing blow on ${defenderName} for ${damage} damage.`;
      break;
    case 'hit':
    default:
      displayText = `${attackerName} hits ${defenderName} for ${damage} damage.`;
  }

  const message = {
    type: MESSAGE_TYPES.ATTACK_RESULT,
    combatId,
    locationId,
    attacker: {
      id: attacker.characterId || attacker.npcId,
      name: attackerName,
      isPlayer: !!attacker.characterId
    },
    defender: {
      id: defender.npcId || defender.characterId,
      name: defenderName,
      isPlayer: !!defender.characterId
    },
    hitResult,
    damage,
    displayText,
    timestamp: Date.now()
  };

  // Include detailed damage breakdown if configured
  if (config.includeDetailedDamage && attackDetails.damageBreakdown) {
    message.damageBreakdown = attackDetails.damageBreakdown;
  }

  // Include skill info if configured
  if (config.includeSkillInfo && attackDetails.skillInfo) {
    message.skillInfo = attackDetails.skillInfo;
  }

  return message;
}

/**
 * Create a defend action message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.defender - Defender info
 * @param {string} params.defenseType - Defense type (defend, dodge, block, parry)
 * @returns {Object} Formatted defend action message
 */
function createDefendActionMessage({
  combatId,
  locationId,
  defender,
  defenseType = 'defend'
}) {
  const defenderName = defender.characterName || defender.npcName || 'Unknown';

  let displayText;
  switch (defenseType) {
    case 'dodge':
      displayText = `${defenderName} prepares to dodge.`;
      break;
    case 'block':
      displayText = `${defenderName} raises their shield to block.`;
      break;
    case 'parry':
      displayText = `${defenderName} readies a parry.`;
      break;
    case 'defend':
    default:
      displayText = `${defenderName} takes a defensive stance.`;
  }

  return {
    type: MESSAGE_TYPES.DEFEND_ACTION,
    combatId,
    locationId,
    defender: {
      id: defender.characterId || defender.npcId,
      name: defenderName,
      isPlayer: !!defender.characterId
    },
    defenseType,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a flee attempt message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.fleer - Character attempting to flee
 * @param {boolean} params.success - Whether flee was successful
 * @param {string} params.direction - Direction fled (if successful)
 * @returns {Object} Formatted flee attempt message
 */
function createFleeAttemptMessage({
  combatId,
  locationId,
  fleer,
  success,
  direction = null
}) {
  const fleerName = fleer.characterName || fleer.npcName || 'Unknown';

  let displayText;
  if (success) {
    if (direction) {
      displayText = `${fleerName} flees to the ${direction}!`;
    } else {
      displayText = `${fleerName} successfully flees from combat!`;
    }
  } else {
    displayText = `${fleerName} attempts to flee but fails!`;
  }

  return {
    type: MESSAGE_TYPES.FLEE_ATTEMPT,
    combatId,
    locationId,
    fleer: {
      id: fleer.characterId || fleer.npcId,
      name: fleerName,
      isPlayer: !!fleer.characterId
    },
    success,
    direction,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a health changed message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.participant - Participant whose health changed
 * @param {number} params.previousHealth - Previous health value
 * @param {number} params.currentHealth - Current health value
 * @param {number} params.maxHealth - Maximum health value
 * @param {string} params.cause - Cause of health change (damage, heal, etc.)
 * @returns {Object} Formatted health changed message
 */
function createHealthChangedMessage({
  combatId,
  locationId,
  participant,
  previousHealth,
  currentHealth,
  maxHealth,
  cause = 'damage'
}) {
  const name = participant.characterName || participant.npcName || 'Unknown';
  const healthChange = currentHealth - previousHealth;
  const healthPercent = Math.round((currentHealth / maxHealth) * 100);

  let displayText;
  if (healthChange < 0) {
    displayText = `${name} takes ${Math.abs(healthChange)} damage! (${currentHealth}/${maxHealth} HP)`;
  } else if (healthChange > 0) {
    displayText = `${name} recovers ${healthChange} health! (${currentHealth}/${maxHealth} HP)`;
  } else {
    displayText = `${name}'s health unchanged. (${currentHealth}/${maxHealth} HP)`;
  }

  // Add health status description
  let healthStatus;
  if (healthPercent <= 0) {
    healthStatus = 'defeated';
  } else if (healthPercent <= 20) {
    healthStatus = 'critical';
  } else if (healthPercent <= 50) {
    healthStatus = 'wounded';
  } else if (healthPercent <= 75) {
    healthStatus = 'injured';
  } else {
    healthStatus = 'healthy';
  }

  return {
    type: MESSAGE_TYPES.HEALTH_CHANGED,
    combatId,
    locationId,
    participant: {
      id: participant.characterId || participant.npcId,
      name,
      isPlayer: !!participant.characterId
    },
    previousHealth,
    currentHealth,
    maxHealth,
    healthChange,
    healthPercent,
    healthStatus,
    cause,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a turn changed message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {number} params.turnNumber - Current turn number
 * @param {Object} params.activeParticipant - Participant whose turn it is
 * @returns {Object} Formatted turn changed message
 */
function createTurnChangedMessage({
  combatId,
  locationId,
  turnNumber,
  activeParticipant
}) {
  const name = activeParticipant.characterName || activeParticipant.npcName || 'Unknown';
  const displayText = `Turn ${turnNumber}: ${name}'s turn.`;

  return {
    type: MESSAGE_TYPES.TURN_CHANGED,
    combatId,
    locationId,
    turnNumber,
    activeParticipant: {
      id: activeParticipant.characterId || activeParticipant.npcId,
      name,
      isPlayer: !!activeParticipant.characterId
    },
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a skill used message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.user - Skill user info
 * @param {string} params.skillName - Name of skill used
 * @param {Object} params.target - Skill target (optional)
 * @param {Object} params.effect - Skill effect data
 * @returns {Object} Formatted skill used message
 */
function createSkillUsedMessage({
  combatId,
  locationId,
  user,
  skillName,
  target = null,
  effect = {}
}) {
  const userName = user.characterName || user.npcName || 'Unknown';
  const targetName = target ? (target.characterName || target.npcName || 'Unknown') : null;

  let displayText;
  if (target) {
    displayText = `${userName} uses ${skillName} on ${targetName}!`;
  } else {
    displayText = `${userName} uses ${skillName}!`;
  }

  return {
    type: MESSAGE_TYPES.SKILL_USED,
    combatId,
    locationId,
    user: {
      id: user.characterId || user.npcId,
      name: userName,
      isPlayer: !!user.characterId
    },
    skillName,
    target: target ? {
      id: target.characterId || target.npcId,
      name: targetName,
      isPlayer: !!target.characterId
    } : null,
    effect,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create an item used message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {Object} params.user - Item user info
 * @param {Object} params.item - Item info { id, name }
 * @param {Object} params.target - Item target (optional)
 * @param {Object} params.effect - Item effect data
 * @returns {Object} Formatted item used message
 */
function createItemUsedMessage({
  combatId,
  locationId,
  user,
  item,
  target = null,
  effect = {}
}) {
  const userName = user.characterName || user.npcName || 'Unknown';
  const targetName = target ? (target.characterName || target.npcName) : null;

  let displayText;
  if (target && targetName !== userName) {
    displayText = `${userName} uses ${item.name} on ${targetName}!`;
  } else {
    displayText = `${userName} uses ${item.name}!`;
  }

  return {
    type: MESSAGE_TYPES.ITEM_USED,
    combatId,
    locationId,
    user: {
      id: user.characterId || user.npcId,
      name: userName,
      isPlayer: !!user.characterId
    },
    item: {
      id: item.id,
      name: item.name
    },
    target: target ? {
      id: target.characterId || target.npcId,
      name: targetName,
      isPlayer: !!target.characterId
    } : null,
    effect,
    displayText,
    timestamp: Date.now()
  };
}

/**
 * Create a generic combat log entry message
 * @param {Object} params - Message parameters
 * @param {string} params.combatId - Combat ID
 * @param {number} params.locationId - Location ID
 * @param {string} params.entryType - Type of log entry
 * @param {string} params.displayText - Text to display
 * @param {Object} params.data - Additional data
 * @returns {Object} Formatted combat log entry message
 */
function createCombatLogEntryMessage({
  combatId,
  locationId,
  entryType,
  displayText,
  data = {}
}) {
  return {
    type: MESSAGE_TYPES.COMBAT_LOG_ENTRY,
    combatId,
    locationId,
    entryType,
    displayText,
    data,
    timestamp: Date.now()
  };
}

// ============================================
// High-Level Broadcast Functions
// ============================================

/**
 * Broadcast combat start to room
 * @param {Object} combat - Combat object from combatInitiationService
 * @returns {Object} Broadcast result
 */
function broadcastCombatStart(combat) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const message = createCombatStartedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    attacker: {
      characterId: combat.player.characterId,
      characterName: combat.player.characterName
    },
    defender: {
      npcId: combat.npc.npcId,
      npcName: combat.npc.npcName
    },
    initiatorType: combat.initiator
  });

  // Don't exclude anyone - everyone should see combat start
  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast combat end to room
 * @param {Object} combat - Combat object
 * @param {string} reason - End reason
 * @param {Object} result - Additional result data
 * @returns {Object} Broadcast result
 */
function broadcastCombatEnd(combat, reason, result = {}) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  let winner = null;
  let loser = null;

  if (reason === 'player_victory') {
    winner = {
      characterId: combat.player.characterId,
      characterName: combat.player.characterName
    };
    loser = {
      npcId: combat.npc.npcId,
      npcName: combat.npc.npcName
    };
  } else if (reason === 'player_defeated' || reason === 'player_fled') {
    winner = {
      npcId: combat.npc.npcId,
      npcName: combat.npc.npcName
    };
    loser = {
      characterId: combat.player.characterId,
      characterName: combat.player.characterName
    };
  }

  const message = createCombatEndedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    reason,
    winner,
    loser,
    result
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast attack result to room
 * @param {Object} combat - Combat object
 * @param {Object} attackResult - Result from damage calculation
 * @returns {Object} Broadcast result
 */
function broadcastAttackResult(combat, attackResult) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const isPlayerAttack = attackResult.attackerType === 'player';

  const attacker = isPlayerAttack
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  const defender = isPlayerAttack
    ? { npcId: combat.npc.npcId, npcName: combat.npc.npcName }
    : { characterId: combat.player.characterId, characterName: combat.player.characterName };

  const message = createAttackResultMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    attacker,
    defender,
    hitResult: attackResult.hitResult || 'hit',
    damage: attackResult.damageDealt || 0,
    attackDetails: {
      damageBreakdown: attackResult.damageBreakdown,
      skillInfo: attackResult.skillInfo
    }
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast defend action to room
 * @param {Object} combat - Combat object
 * @param {string} participantType - 'player' or 'npc'
 * @param {string} defenseType - Defense type
 * @returns {Object} Broadcast result
 */
function broadcastDefendAction(combat, participantType, defenseType) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const defender = participantType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  const message = createDefendActionMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    defender,
    defenseType
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast flee attempt to room
 * @param {Object} combat - Combat object
 * @param {string} participantType - 'player' or 'npc'
 * @param {boolean} success - Whether flee was successful
 * @param {string} direction - Direction fled (if successful)
 * @returns {Object} Broadcast result
 */
function broadcastFleeAttempt(combat, participantType, success, direction = null) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const fleer = participantType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  const message = createFleeAttemptMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    fleer,
    success,
    direction
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast health change to room
 * @param {Object} combat - Combat object
 * @param {string} participantType - 'player' or 'npc'
 * @param {number} previousHealth - Previous health
 * @param {number} currentHealth - Current health
 * @param {number} maxHealth - Max health
 * @param {string} cause - Cause of change
 * @returns {Object} Broadcast result
 */
function broadcastHealthChange(combat, participantType, previousHealth, currentHealth, maxHealth, cause = 'damage') {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const participant = participantType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  const message = createHealthChangedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    participant,
    previousHealth,
    currentHealth,
    maxHealth,
    cause
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast turn change to room
 * @param {Object} combat - Combat object
 * @param {number} turnNumber - Current turn number
 * @param {string} activeParticipantType - 'player' or 'npc'
 * @returns {Object} Broadcast result
 */
function broadcastTurnChange(combat, turnNumber, activeParticipantType) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const activeParticipant = activeParticipantType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  const message = createTurnChangedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    turnNumber,
    activeParticipant
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast skill use to room
 * @param {Object} combat - Combat object
 * @param {string} userType - 'player' or 'npc'
 * @param {string} skillName - Name of skill used
 * @param {string} targetType - 'player', 'npc', or null
 * @param {Object} effect - Skill effect data
 * @returns {Object} Broadcast result
 */
function broadcastSkillUsed(combat, userType, skillName, targetType = null, effect = {}) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const user = userType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  let target = null;
  if (targetType === 'player') {
    target = { characterId: combat.player.characterId, characterName: combat.player.characterName };
  } else if (targetType === 'npc') {
    target = { npcId: combat.npc.npcId, npcName: combat.npc.npcName };
  }

  const message = createSkillUsedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    user,
    skillName,
    target,
    effect
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast item use to room
 * @param {Object} combat - Combat object
 * @param {string} userType - 'player' or 'npc'
 * @param {Object} item - Item info { id, name }
 * @param {string} targetType - 'player', 'npc', or null
 * @param {Object} effect - Item effect data
 * @returns {Object} Broadcast result
 */
function broadcastItemUsed(combat, userType, item, targetType = null, effect = {}) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const user = userType === 'player'
    ? { characterId: combat.player.characterId, characterName: combat.player.characterName }
    : { npcId: combat.npc.npcId, npcName: combat.npc.npcName };

  let target = null;
  if (targetType === 'player') {
    target = { characterId: combat.player.characterId, characterName: combat.player.characterName };
  } else if (targetType === 'npc') {
    target = { npcId: combat.npc.npcId, npcName: combat.npc.npcName };
  }

  const message = createItemUsedMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    user,
    item,
    target,
    effect
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Broadcast a generic combat log entry
 * @param {Object} combat - Combat object
 * @param {string} entryType - Type of entry
 * @param {string} displayText - Text to display
 * @param {Object} data - Additional data
 * @returns {Object} Broadcast result
 */
function broadcastCombatLogEntry(combat, entryType, displayText, data = {}) {
  if (!combat || !combat.locationId) {
    return { broadcasted: false, reason: 'Invalid combat or no location' };
  }

  const message = createCombatLogEntryMessage({
    combatId: combat.id,
    locationId: combat.locationId,
    entryType,
    displayText,
    data
  });

  return broadcastToLocation(combat.locationId, message);
}

/**
 * Format a combat event summary for display
 * @param {Array<Object>} messages - Array of combat messages
 * @returns {string} Formatted combat summary
 */
function formatCombatSummary(messages) {
  if (!messages || messages.length === 0) {
    return 'No combat events to display.';
  }

  const lines = messages.map(msg => msg.displayText).filter(Boolean);
  return lines.join('\n');
}

/**
 * Get display text for a combat participant
 * @param {Object} participant - Participant info
 * @param {boolean} includeHealth - Include health status
 * @returns {string} Formatted participant display
 */
function formatParticipantDisplay(participant, includeHealth = false) {
  const name = participant.characterName || participant.npcName || 'Unknown';

  if (!includeHealth) {
    return name;
  }

  const healthPercent = participant.maxHealth
    ? Math.round((participant.currentHealth / participant.maxHealth) * 100)
    : 100;

  return `${name} (${healthPercent}% HP)`;
}

module.exports = {
  // Constants
  MESSAGE_TYPES,
  COMBAT_ROLES,

  // Configuration
  configure,
  getConfig,
  reset,
  getStats,

  // Message creators
  createCombatStartedMessage,
  createCombatEndedMessage,
  createAttackResultMessage,
  createDefendActionMessage,
  createFleeAttemptMessage,
  createHealthChangedMessage,
  createTurnChangedMessage,
  createSkillUsedMessage,
  createItemUsedMessage,
  createCombatLogEntryMessage,

  // High-level broadcast functions
  broadcastCombatStart,
  broadcastCombatEnd,
  broadcastAttackResult,
  broadcastDefendAction,
  broadcastFleeAttempt,
  broadcastHealthChange,
  broadcastTurnChange,
  broadcastSkillUsed,
  broadcastItemUsed,
  broadcastCombatLogEntry,

  // Low-level broadcast
  broadcastToLocation,

  // Formatting utilities
  formatCombatSummary,
  formatParticipantDisplay
};
