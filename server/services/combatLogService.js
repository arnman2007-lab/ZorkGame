/**
 * Combat Log Service
 * Provides persistent combat log storage and retrieval for player review
 * Stores combat history per character for post-combat analysis
 */

const combatStateManager = require('./combatStateManager');
const combatInitiationService = require('./combatInitiationService');

/**
 * Combat log entry types
 */
const LOG_ENTRY_TYPES = {
  COMBAT_START: 'combat_start',
  COMBAT_END: 'combat_end',
  ATTACK: 'attack',
  DEFEND: 'defend',
  FLEE: 'flee',
  FLEE_FAIL: 'flee_fail',
  ABILITY_USE: 'ability_use',
  ITEM_USE: 'item_use',
  DAMAGE_DEALT: 'damage_dealt',
  DAMAGE_RECEIVED: 'damage_received',
  HEAL: 'heal',
  BUFF_APPLIED: 'buff_applied',
  DEBUFF_APPLIED: 'debuff_applied',
  EFFECT_EXPIRED: 'effect_expired',
  TURN_START: 'turn_start',
  NPC_ACTION: 'npc_action',
  CRITICAL_HIT: 'critical_hit',
  MISS: 'miss',
  DODGE: 'dodge',
  BLOCK: 'block'
};

/**
 * Combat outcome types
 */
const COMBAT_OUTCOMES = {
  VICTORY: 'victory',
  DEFEAT: 'defeat',
  FLED: 'fled',
  TIMEOUT: 'timeout',
  DISCONNECT: 'disconnect',
  UNKNOWN: 'unknown'
};

/**
 * Maximum combat logs to store per character
 */
const MAX_LOGS_PER_CHARACTER = 50;

/**
 * Maximum entries per combat log
 */
const MAX_ENTRIES_PER_COMBAT = 500;

/**
 * Combat log storage - maps characterId to array of combat logs
 * @type {Map<number, Array<Object>>}
 */
const combatLogs = new Map();

/**
 * Active combat log storage - maps combatId to current combat log
 * @type {Map<string, Object>}
 */
const activeCombatLogs = new Map();

/**
 * Create a new combat log for an active combat
 * @param {string} combatId - Combat ID
 * @param {number} characterId - Character ID
 * @param {Object} combatInfo - Combat information
 * @returns {Object} Created combat log
 */
function createCombatLog(combatId, characterId, combatInfo) {
  const log = {
    combatId,
    characterId,
    playerName: combatInfo.playerName || 'Unknown',
    opponentName: combatInfo.opponentName || 'Unknown',
    opponentType: combatInfo.opponentType || 'npc',
    locationId: combatInfo.locationId || null,
    locationName: combatInfo.locationName || 'Unknown Location',
    startedAt: Date.now(),
    endedAt: null,
    outcome: null,
    totalTurns: 0,
    damageDealt: 0,
    damageReceived: 0,
    healingDone: 0,
    abilitiesUsed: 0,
    itemsUsed: 0,
    entries: []
  };

  activeCombatLogs.set(combatId, log);

  // Add combat start entry
  addEntry(combatId, {
    type: LOG_ENTRY_TYPES.COMBAT_START,
    message: `Combat started with ${combatInfo.opponentName}`,
    playerHealth: combatInfo.playerHealth,
    playerMaxHealth: combatInfo.playerMaxHealth,
    opponentHealth: combatInfo.opponentHealth,
    opponentMaxHealth: combatInfo.opponentMaxHealth
  });

  return log;
}

/**
 * Get active combat log by combat ID
 * @param {string} combatId - Combat ID
 * @returns {Object|null} Combat log or null
 */
function getActiveCombatLog(combatId) {
  return activeCombatLogs.get(combatId) || null;
}

/**
 * Add an entry to an active combat log
 * @param {string} combatId - Combat ID
 * @param {Object} entry - Log entry
 * @returns {Object} Result
 */
function addEntry(combatId, entry) {
  const log = activeCombatLogs.get(combatId);
  if (!log) {
    return {
      success: false,
      error: 'Combat log not found',
      errorCode: 'LOG_NOT_FOUND'
    };
  }

  // Enforce max entries limit
  if (log.entries.length >= MAX_ENTRIES_PER_COMBAT) {
    return {
      success: false,
      error: 'Combat log entry limit reached',
      errorCode: 'ENTRY_LIMIT_REACHED'
    };
  }

  const logEntry = {
    id: log.entries.length + 1,
    timestamp: Date.now(),
    turn: log.totalTurns,
    type: entry.type || 'unknown',
    message: entry.message || '',
    ...entry
  };

  // Remove duplicate type if it was spread from entry
  if (logEntry.type === entry.type) {
    delete logEntry.type;
    logEntry.type = entry.type;
  }

  log.entries.push(logEntry);

  // Update aggregate stats
  if (entry.damageDealt) {
    log.damageDealt += entry.damageDealt;
  }
  if (entry.damageReceived) {
    log.damageReceived += entry.damageReceived;
  }
  if (entry.healing) {
    log.healingDone += entry.healing;
  }
  if (entry.type === LOG_ENTRY_TYPES.ABILITY_USE) {
    log.abilitiesUsed++;
  }
  if (entry.type === LOG_ENTRY_TYPES.ITEM_USE) {
    log.itemsUsed++;
  }
  if (entry.type === LOG_ENTRY_TYPES.TURN_START) {
    log.totalTurns++;
  }

  return {
    success: true,
    entryId: logEntry.id,
    combatId
  };
}

/**
 * Log an attack action
 * @param {string} combatId - Combat ID
 * @param {Object} attackData - Attack data
 * @returns {Object} Result
 */
function logAttack(combatId, attackData) {
  const {
    attackerName,
    defenderName,
    damage,
    hitResult,
    isPlayerAttack,
    weaponName,
    damageBreakdown
  } = attackData;

  let type = LOG_ENTRY_TYPES.ATTACK;
  let message = `${attackerName} attacks ${defenderName}`;

  if (hitResult === 'miss') {
    type = LOG_ENTRY_TYPES.MISS;
    message = `${attackerName} misses ${defenderName}!`;
  } else if (hitResult === 'dodged') {
    type = LOG_ENTRY_TYPES.DODGE;
    message = `${defenderName} dodges ${attackerName}'s attack!`;
  } else if (hitResult === 'blocked') {
    type = LOG_ENTRY_TYPES.BLOCK;
    message = `${defenderName} blocks! ${attackerName} deals ${damage} damage.`;
  } else if (hitResult === 'critical') {
    type = LOG_ENTRY_TYPES.CRITICAL_HIT;
    message = `CRITICAL HIT! ${attackerName} deals ${damage} damage to ${defenderName}!`;
  } else {
    message = `${attackerName} hits ${defenderName} for ${damage} damage.`;
  }

  const entry = {
    type,
    message,
    attackerName,
    defenderName,
    damage: damage || 0,
    hitResult: hitResult || 'hit',
    isPlayerAttack: !!isPlayerAttack,
    weaponName: weaponName || null
  };

  if (isPlayerAttack) {
    entry.damageDealt = damage || 0;
  } else {
    entry.damageReceived = damage || 0;
  }

  if (damageBreakdown) {
    entry.damageBreakdown = damageBreakdown;
  }

  return addEntry(combatId, entry);
}

/**
 * Log a defend action
 * @param {string} combatId - Combat ID
 * @param {Object} defendData - Defend data
 * @returns {Object} Result
 */
function logDefend(combatId, defendData) {
  const { defenderName, defenseType, damageReduction } = defendData;

  let message = `${defenderName} takes a defensive stance.`;
  if (defenseType === 'block') {
    message = `${defenderName} raises their shield to block.`;
  } else if (defenseType === 'dodge') {
    message = `${defenderName} prepares to dodge.`;
  } else if (defenseType === 'parry') {
    message = `${defenderName} readies a parry.`;
  }

  return addEntry(combatId, {
    type: LOG_ENTRY_TYPES.DEFEND,
    message,
    defenderName,
    defenseType: defenseType || 'defend',
    damageReduction: damageReduction || 0
  });
}

/**
 * Log a flee attempt
 * @param {string} combatId - Combat ID
 * @param {Object} fleeData - Flee data
 * @returns {Object} Result
 */
function logFlee(combatId, fleeData) {
  const { characterName, success, direction } = fleeData;

  const type = success ? LOG_ENTRY_TYPES.FLEE : LOG_ENTRY_TYPES.FLEE_FAIL;
  let message;

  if (success) {
    message = direction
      ? `${characterName} flees to the ${direction}!`
      : `${characterName} successfully flees from combat!`;
  } else {
    message = `${characterName} attempts to flee but fails!`;
  }

  return addEntry(combatId, {
    type,
    message,
    characterName,
    success,
    direction: direction || null
  });
}

/**
 * Log an ability use
 * @param {string} combatId - Combat ID
 * @param {Object} abilityData - Ability data
 * @returns {Object} Result
 */
function logAbilityUse(combatId, abilityData) {
  const {
    casterName,
    targetName,
    abilityName,
    damage,
    healing,
    effect,
    manaCost
  } = abilityData;

  let message = `${casterName} uses ${abilityName}`;
  if (targetName && targetName !== casterName) {
    message += ` on ${targetName}`;
  }
  message += '!';

  if (damage) {
    message += ` Deals ${damage} damage.`;
  }
  if (healing) {
    message += ` Restores ${healing} health.`;
  }

  return addEntry(combatId, {
    type: LOG_ENTRY_TYPES.ABILITY_USE,
    message,
    casterName,
    targetName: targetName || casterName,
    abilityName,
    damage: damage || 0,
    healing: healing || 0,
    effect: effect || null,
    manaCost: manaCost || 0,
    damageDealt: damage || 0
  });
}

/**
 * Log an item use
 * @param {string} combatId - Combat ID
 * @param {Object} itemData - Item data
 * @returns {Object} Result
 */
function logItemUse(combatId, itemData) {
  const {
    userName,
    targetName,
    itemName,
    healing,
    manaRestored,
    effect
  } = itemData;

  let message = `${userName} uses ${itemName}`;
  if (targetName && targetName !== userName) {
    message += ` on ${targetName}`;
  }
  message += '.';

  if (healing) {
    message += ` Restores ${healing} health.`;
  }
  if (manaRestored) {
    message += ` Restores ${manaRestored} mana.`;
  }

  return addEntry(combatId, {
    type: LOG_ENTRY_TYPES.ITEM_USE,
    message,
    userName,
    targetName: targetName || userName,
    itemName,
    healing: healing || 0,
    manaRestored: manaRestored || 0,
    effect: effect || null
  });
}

/**
 * Log NPC action
 * @param {string} combatId - Combat ID
 * @param {Object} actionData - Action data
 * @returns {Object} Result
 */
function logNpcAction(combatId, actionData) {
  const { npcName, actionType, targetName, damage, message: customMessage } = actionData;

  let message = customMessage || `${npcName} takes an action.`;

  return addEntry(combatId, {
    type: LOG_ENTRY_TYPES.NPC_ACTION,
    message,
    npcName,
    actionType: actionType || 'attack',
    targetName: targetName || null,
    damage: damage || 0,
    damageReceived: damage || 0
  });
}

/**
 * Log turn start
 * @param {string} combatId - Combat ID
 * @param {Object} turnData - Turn data
 * @returns {Object} Result
 */
function logTurnStart(combatId, turnData) {
  const { turnNumber, activeParticipant, isPlayerTurn } = turnData;

  const message = isPlayerTurn
    ? `Turn ${turnNumber}: Your turn.`
    : `Turn ${turnNumber}: ${activeParticipant}'s turn.`;

  return addEntry(combatId, {
    type: LOG_ENTRY_TYPES.TURN_START,
    message,
    turnNumber,
    activeParticipant,
    isPlayerTurn
  });
}

/**
 * Finalize a combat log when combat ends
 * @param {string} combatId - Combat ID
 * @param {string} outcome - Combat outcome
 * @param {Object} endData - End data
 * @returns {Object} Result
 */
function finalizeCombatLog(combatId, outcome, endData = {}) {
  const log = activeCombatLogs.get(combatId);
  if (!log) {
    return {
      success: false,
      error: 'Combat log not found',
      errorCode: 'LOG_NOT_FOUND'
    };
  }

  // Map end reason to outcome
  let mappedOutcome = COMBAT_OUTCOMES.UNKNOWN;
  if (outcome === 'player_victory') {
    mappedOutcome = COMBAT_OUTCOMES.VICTORY;
  } else if (outcome === 'player_defeated') {
    mappedOutcome = COMBAT_OUTCOMES.DEFEAT;
  } else if (outcome === 'player_fled') {
    mappedOutcome = COMBAT_OUTCOMES.FLED;
  } else if (outcome === 'timeout') {
    mappedOutcome = COMBAT_OUTCOMES.TIMEOUT;
  } else if (outcome === 'disconnect') {
    mappedOutcome = COMBAT_OUTCOMES.DISCONNECT;
  }

  log.endedAt = Date.now();
  log.outcome = mappedOutcome;
  log.duration = log.endedAt - log.startedAt;

  // Add combat end entry
  let endMessage = 'Combat ended.';
  if (mappedOutcome === COMBAT_OUTCOMES.VICTORY) {
    endMessage = `Victory! ${log.opponentName} has been defeated.`;
  } else if (mappedOutcome === COMBAT_OUTCOMES.DEFEAT) {
    endMessage = `Defeat. You were defeated by ${log.opponentName}.`;
  } else if (mappedOutcome === COMBAT_OUTCOMES.FLED) {
    endMessage = 'You fled from combat.';
  } else if (mappedOutcome === COMBAT_OUTCOMES.TIMEOUT) {
    endMessage = 'Combat timed out.';
  }

  addEntry(combatId, {
    type: LOG_ENTRY_TYPES.COMBAT_END,
    message: endMessage,
    outcome: mappedOutcome,
    finalPlayerHealth: endData.playerHealth,
    finalOpponentHealth: endData.opponentHealth,
    ...endData
  });

  // Store in character's history
  const characterId = log.characterId;
  if (!combatLogs.has(characterId)) {
    combatLogs.set(characterId, []);
  }

  const characterLogs = combatLogs.get(characterId);
  characterLogs.unshift({ ...log }); // Add to beginning (most recent first)

  // Enforce max logs limit
  while (characterLogs.length > MAX_LOGS_PER_CHARACTER) {
    characterLogs.pop();
  }

  // Remove from active logs
  activeCombatLogs.delete(combatId);

  return {
    success: true,
    combatId,
    characterId,
    outcome: mappedOutcome,
    duration: log.duration,
    totalTurns: log.totalTurns,
    damageDealt: log.damageDealt,
    damageReceived: log.damageReceived
  };
}

/**
 * Get combat logs for a character
 * @param {number} characterId - Character ID
 * @param {number} limit - Maximum logs to return (0 for all)
 * @returns {Array<Object>} Combat logs
 */
function getCharacterCombatLogs(characterId, limit = 0) {
  const logs = combatLogs.get(characterId) || [];
  if (limit > 0 && logs.length > limit) {
    return logs.slice(0, limit);
  }
  return [...logs];
}

/**
 * Get a specific combat log by index
 * @param {number} characterId - Character ID
 * @param {number} index - Log index (0 = most recent)
 * @returns {Object|null} Combat log or null
 */
function getCombatLogByIndex(characterId, index) {
  const logs = combatLogs.get(characterId);
  if (!logs || index < 0 || index >= logs.length) {
    return null;
  }
  return { ...logs[index] };
}

/**
 * Get the most recent combat log for a character
 * @param {number} characterId - Character ID
 * @returns {Object|null} Most recent combat log or null
 */
function getMostRecentCombatLog(characterId) {
  return getCombatLogByIndex(characterId, 0);
}

/**
 * Get combat log entries for a specific log
 * @param {number} characterId - Character ID
 * @param {number} logIndex - Log index
 * @param {number} limit - Maximum entries to return (0 for all)
 * @param {number} offset - Starting offset
 * @returns {Array<Object>} Log entries
 */
function getCombatLogEntries(characterId, logIndex, limit = 0, offset = 0) {
  const log = getCombatLogByIndex(characterId, logIndex);
  if (!log) {
    return [];
  }

  let entries = log.entries;
  if (offset > 0) {
    entries = entries.slice(offset);
  }
  if (limit > 0) {
    entries = entries.slice(0, limit);
  }

  return entries;
}

/**
 * Get combat statistics for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Combat statistics
 */
function getCharacterCombatStats(characterId) {
  const logs = combatLogs.get(characterId) || [];

  if (logs.length === 0) {
    return {
      totalCombats: 0,
      victories: 0,
      defeats: 0,
      fled: 0,
      totalDamageDealt: 0,
      totalDamageReceived: 0,
      totalHealingDone: 0,
      totalAbilitiesUsed: 0,
      totalItemsUsed: 0,
      averageCombatDuration: 0,
      winRate: 0
    };
  }

  const stats = {
    totalCombats: logs.length,
    victories: 0,
    defeats: 0,
    fled: 0,
    timeouts: 0,
    totalDamageDealt: 0,
    totalDamageReceived: 0,
    totalHealingDone: 0,
    totalAbilitiesUsed: 0,
    totalItemsUsed: 0,
    totalTurns: 0,
    totalDuration: 0
  };

  for (const log of logs) {
    if (log.outcome === COMBAT_OUTCOMES.VICTORY) stats.victories++;
    else if (log.outcome === COMBAT_OUTCOMES.DEFEAT) stats.defeats++;
    else if (log.outcome === COMBAT_OUTCOMES.FLED) stats.fled++;
    else if (log.outcome === COMBAT_OUTCOMES.TIMEOUT) stats.timeouts++;

    stats.totalDamageDealt += log.damageDealt || 0;
    stats.totalDamageReceived += log.damageReceived || 0;
    stats.totalHealingDone += log.healingDone || 0;
    stats.totalAbilitiesUsed += log.abilitiesUsed || 0;
    stats.totalItemsUsed += log.itemsUsed || 0;
    stats.totalTurns += log.totalTurns || 0;
    stats.totalDuration += log.duration || 0;
  }

  stats.averageCombatDuration = Math.round(stats.totalDuration / logs.length);
  stats.averageTurns = Math.round(stats.totalTurns / logs.length);
  stats.winRate = Math.round((stats.victories / logs.length) * 100);

  return stats;
}

/**
 * Format a combat log for display
 * @param {Object} log - Combat log
 * @param {boolean} detailed - Include detailed entries
 * @returns {string} Formatted log
 */
function formatCombatLog(log, detailed = false) {
  if (!log) {
    return 'No combat log found.';
  }

  const date = new Date(log.startedAt);
  const dateStr = date.toLocaleDateString();
  const timeStr = date.toLocaleTimeString();

  const durationSec = Math.round((log.duration || 0) / 1000);
  const durationMin = Math.floor(durationSec / 60);
  const durationRemainingSec = durationSec % 60;
  const durationStr = durationMin > 0
    ? `${durationMin}m ${durationRemainingSec}s`
    : `${durationSec}s`;

  let outcomeStr = log.outcome || 'Unknown';
  let outcomeIcon = '?';
  if (log.outcome === COMBAT_OUTCOMES.VICTORY) {
    outcomeStr = 'Victory';
    outcomeIcon = 'V';
  } else if (log.outcome === COMBAT_OUTCOMES.DEFEAT) {
    outcomeStr = 'Defeat';
    outcomeIcon = 'X';
  } else if (log.outcome === COMBAT_OUTCOMES.FLED) {
    outcomeStr = 'Fled';
    outcomeIcon = 'F';
  } else if (log.outcome === COMBAT_OUTCOMES.TIMEOUT) {
    outcomeStr = 'Timeout';
    outcomeIcon = 'T';
  }

  const lines = [
    `+------------------------------------------+`,
    `| Combat Log - ${dateStr} ${timeStr}`.padEnd(43) + '|',
    `+------------------------------------------+`,
    `| Opponent: ${log.opponentName}`.padEnd(43) + '|',
    `| Outcome: [${outcomeIcon}] ${outcomeStr}`.padEnd(43) + '|',
    `| Duration: ${durationStr} (${log.totalTurns} turns)`.padEnd(43) + '|',
    `+------------------------------------------+`,
    `| Damage Dealt: ${log.damageDealt}`.padEnd(43) + '|',
    `| Damage Received: ${log.damageReceived}`.padEnd(43) + '|',
    `| Healing Done: ${log.healingDone}`.padEnd(43) + '|',
    `| Abilities Used: ${log.abilitiesUsed}`.padEnd(43) + '|',
    `| Items Used: ${log.itemsUsed}`.padEnd(43) + '|',
    `+------------------------------------------+`
  ];

  if (detailed && log.entries && log.entries.length > 0) {
    lines.push('');
    lines.push('Combat Log Entries:');
    lines.push('-------------------');

    for (const entry of log.entries) {
      const turnPrefix = entry.turn > 0 ? `[T${entry.turn}] ` : '';
      lines.push(`${turnPrefix}${entry.message}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format combat log list for display
 * @param {Array<Object>} logs - Combat logs
 * @returns {string} Formatted list
 */
function formatCombatLogList(logs) {
  if (!logs || logs.length === 0) {
    return 'No combat history found.';
  }

  const lines = [
    '+--------------------------------------------------+',
    '|                  Combat History                  |',
    '+--------------------------------------------------+'
  ];

  logs.forEach((log, index) => {
    const date = new Date(log.startedAt);
    const dateStr = date.toLocaleDateString();

    let outcomeIcon = '?';
    if (log.outcome === COMBAT_OUTCOMES.VICTORY) outcomeIcon = 'V';
    else if (log.outcome === COMBAT_OUTCOMES.DEFEAT) outcomeIcon = 'X';
    else if (log.outcome === COMBAT_OUTCOMES.FLED) outcomeIcon = 'F';
    else if (log.outcome === COMBAT_OUTCOMES.TIMEOUT) outcomeIcon = 'T';

    const line = `| ${(index + 1).toString().padStart(2)}. [${outcomeIcon}] ${log.opponentName.substring(0, 20).padEnd(20)} ${dateStr}`.padEnd(51) + '|';
    lines.push(line);
  });

  lines.push('+--------------------------------------------------+');
  lines.push('Use "combatlog <number>" to view details.');

  return lines.join('\n');
}

/**
 * Format combat statistics for display
 * @param {Object} stats - Combat statistics
 * @returns {string} Formatted statistics
 */
function formatCombatStats(stats) {
  const lines = [
    '+------------------------------------------+',
    '|            Combat Statistics             |',
    '+------------------------------------------+',
    `| Total Combats: ${stats.totalCombats}`.padEnd(43) + '|',
    `| Victories: ${stats.victories} (${stats.winRate}%)`.padEnd(43) + '|',
    `| Defeats: ${stats.defeats}`.padEnd(43) + '|',
    `| Fled: ${stats.fled}`.padEnd(43) + '|',
    '+------------------------------------------+',
    `| Total Damage Dealt: ${stats.totalDamageDealt}`.padEnd(43) + '|',
    `| Total Damage Received: ${stats.totalDamageReceived}`.padEnd(43) + '|',
    `| Total Healing Done: ${stats.totalHealingDone}`.padEnd(43) + '|',
    '+------------------------------------------+',
    `| Abilities Used: ${stats.totalAbilitiesUsed}`.padEnd(43) + '|',
    `| Items Used: ${stats.totalItemsUsed}`.padEnd(43) + '|',
    `| Average Combat Duration: ${Math.round(stats.averageCombatDuration / 1000)}s`.padEnd(43) + '|',
    '+------------------------------------------+'
  ];

  return lines.join('\n');
}

/**
 * Clear combat logs for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function clearCharacterCombatLogs(characterId) {
  const hadLogs = combatLogs.has(characterId);
  combatLogs.delete(characterId);

  return {
    success: true,
    characterId,
    logsCleared: hadLogs
  };
}

/**
 * Get service statistics
 * @returns {Object} Service statistics
 */
function getStats() {
  let totalLogs = 0;
  let totalEntries = 0;

  for (const [, logs] of combatLogs) {
    totalLogs += logs.length;
    for (const log of logs) {
      totalEntries += log.entries ? log.entries.length : 0;
    }
  }

  return {
    charactersWithLogs: combatLogs.size,
    activeCombatLogs: activeCombatLogs.size,
    totalStoredLogs: totalLogs,
    totalStoredEntries: totalEntries,
    maxLogsPerCharacter: MAX_LOGS_PER_CHARACTER,
    maxEntriesPerCombat: MAX_ENTRIES_PER_COMBAT
  };
}

/**
 * Reset all combat log data
 * Used for testing
 */
function reset() {
  combatLogs.clear();
  activeCombatLogs.clear();
}

module.exports = {
  // Constants
  LOG_ENTRY_TYPES,
  COMBAT_OUTCOMES,
  MAX_LOGS_PER_CHARACTER,
  MAX_ENTRIES_PER_COMBAT,

  // Log creation and management
  createCombatLog,
  getActiveCombatLog,
  addEntry,
  finalizeCombatLog,

  // Specific log entry functions
  logAttack,
  logDefend,
  logFlee,
  logAbilityUse,
  logItemUse,
  logNpcAction,
  logTurnStart,

  // Log retrieval
  getCharacterCombatLogs,
  getCombatLogByIndex,
  getMostRecentCombatLog,
  getCombatLogEntries,

  // Statistics
  getCharacterCombatStats,

  // Formatting
  formatCombatLog,
  formatCombatLogList,
  formatCombatStats,

  // Management
  clearCharacterCombatLogs,
  getStats,
  reset
};
