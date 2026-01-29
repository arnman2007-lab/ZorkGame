/**
 * Turn Order Calculator
 * Calculates combat turn order based on speed/agility stats
 * Provides initiative system for turn-based combat
 */

const combatInitiationService = require('./combatInitiationService');

/**
 * Initiative calculation methods
 */
const INITIATIVE_METHODS = {
  SPEED_BASED: 'speed_based',        // Pure speed comparison
  AGILITY_BASED: 'agility_based',    // Pure agility comparison
  COMBINED: 'combined',              // Speed + Agility average
  RANDOM_WEIGHTED: 'random_weighted' // Random with speed/agility weighting
};

/**
 * Default configuration for turn order calculation
 */
const TURN_ORDER_CONFIG = {
  method: INITIATIVE_METHODS.SPEED_BASED,
  tieBreakFavorsPlayer: true,        // If tied, player goes first
  randomVariance: 0.2,               // +/- 20% variance for random method
  minInitiative: 1,
  maxInitiative: 100,
  levelBonus: 0.5,                   // Bonus per level (0.5 initiative per level)
  initiatorBonus: 2                  // Bonus for initiating combat
};

/**
 * Calculate raw initiative value for a participant
 * @param {Object} participant - Participant data (player or npc)
 * @param {string} method - Initiative calculation method
 * @param {Object} options - Additional options
 * @returns {number} Raw initiative value
 */
function calculateRawInitiative(participant, method = INITIATIVE_METHODS.SPEED_BASED, options = {}) {
  const stats = participant.stats || {};
  const speed = stats.speed !== undefined ? stats.speed : 5;
  const agility = stats.agility !== undefined ? stats.agility : (stats.speed !== undefined ? stats.speed : 5); // Fall back to speed if no agility

  let initiative;

  switch (method) {
    case INITIATIVE_METHODS.SPEED_BASED:
      initiative = speed;
      break;

    case INITIATIVE_METHODS.AGILITY_BASED:
      initiative = agility;
      break;

    case INITIATIVE_METHODS.COMBINED:
      initiative = (speed + agility) / 2;
      break;

    case INITIATIVE_METHODS.RANDOM_WEIGHTED: {
      const baseInitiative = (speed + agility) / 2;
      const variance = TURN_ORDER_CONFIG.randomVariance;
      const randomFactor = 1 + (Math.random() * 2 - 1) * variance; // 0.8 to 1.2
      initiative = baseInitiative * randomFactor;
      break;
    }

    default:
      initiative = speed;
  }

  // Apply level bonus if participant has a level
  if (participant.level && options.includeLevelBonus !== false) {
    initiative += participant.level * TURN_ORDER_CONFIG.levelBonus;
  }

  // Clamp to valid range
  return Math.max(
    TURN_ORDER_CONFIG.minInitiative,
    Math.min(TURN_ORDER_CONFIG.maxInitiative, initiative)
  );
}

/**
 * Calculate initiative for a combat participant with all modifiers
 * @param {Object} participant - Participant data
 * @param {Object} options - Calculation options
 * @returns {Object} Initiative result with breakdown
 */
function calculateInitiative(participant, options = {}) {
  const method = options.method || TURN_ORDER_CONFIG.method;
  const stats = participant.stats || {};

  // Calculate base initiative
  const baseInitiative = calculateRawInitiative(participant, method, options);

  // Track modifiers
  const modifiers = [];
  let finalInitiative = baseInitiative;

  // Initiator bonus
  if (options.isInitiator) {
    finalInitiative += TURN_ORDER_CONFIG.initiatorBonus;
    modifiers.push({
      type: 'initiator_bonus',
      value: TURN_ORDER_CONFIG.initiatorBonus,
      description: 'Combat initiator bonus'
    });
  }

  // Status effect modifiers (for future expansion)
  if (options.statusModifiers) {
    for (const modifier of options.statusModifiers) {
      finalInitiative += modifier.value;
      modifiers.push({
        type: 'status_effect',
        value: modifier.value,
        description: modifier.description
      });
    }
  }

  // Equipment modifiers (for future expansion)
  if (options.equipmentBonus) {
    finalInitiative += options.equipmentBonus;
    modifiers.push({
      type: 'equipment',
      value: options.equipmentBonus,
      description: 'Equipment bonus'
    });
  }

  // Clamp final value
  finalInitiative = Math.max(
    TURN_ORDER_CONFIG.minInitiative,
    Math.min(TURN_ORDER_CONFIG.maxInitiative, finalInitiative)
  );

  return {
    baseInitiative,
    finalInitiative,
    modifiers,
    stats: {
      speed: stats.speed || 5,
      agility: stats.agility || stats.speed || 5,
      level: participant.level || 1
    },
    method
  };
}

/**
 * Determine turn order for a combat
 * @param {Object} combat - Combat instance
 * @param {Object} options - Options including method and initiator info
 * @returns {Object} Turn order result
 */
function determineTurnOrder(combat, options = {}) {
  if (!combat || !combat.player || !combat.npc) {
    return {
      success: false,
      error: 'Invalid combat data'
    };
  }

  const method = options.method || TURN_ORDER_CONFIG.method;

  // Calculate player initiative
  const playerInitiative = calculateInitiative(combat.player, {
    method,
    isInitiator: options.playerInitiated !== false, // Default: player initiated
    ...options.playerOptions
  });

  // Calculate NPC initiative
  const npcInitiative = calculateInitiative(combat.npc, {
    method,
    isInitiator: options.npcInitiated === true,
    ...options.npcOptions
  });

  // Determine who goes first
  let firstTurn;
  let tieBreak = false;

  if (playerInitiative.finalInitiative > npcInitiative.finalInitiative) {
    firstTurn = combatInitiationService.PARTICIPANT_TYPES.PLAYER;
  } else if (npcInitiative.finalInitiative > playerInitiative.finalInitiative) {
    firstTurn = combatInitiationService.PARTICIPANT_TYPES.NPC;
  } else {
    // Tie - use tie-break rule
    tieBreak = true;
    firstTurn = TURN_ORDER_CONFIG.tieBreakFavorsPlayer
      ? combatInitiationService.PARTICIPANT_TYPES.PLAYER
      : combatInitiationService.PARTICIPANT_TYPES.NPC;
  }

  return {
    success: true,
    firstTurn,
    tieBreak,
    player: {
      name: combat.player.characterName,
      initiative: playerInitiative
    },
    npc: {
      name: combat.npc.npcName,
      initiative: npcInitiative
    },
    method,
    summary: generateTurnOrderSummary(combat, firstTurn, playerInitiative, npcInitiative, tieBreak)
  };
}

/**
 * Determine turn order for a combat by ID
 * @param {string} combatId - Combat ID
 * @param {Object} options - Calculation options
 * @returns {Object} Turn order result
 */
function determineTurnOrderById(combatId, options = {}) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: 'COMBAT_NOT_FOUND'
    };
  }

  return determineTurnOrder(combat, options);
}

/**
 * Apply turn order to a combat (set currentTurn based on initiative)
 * @param {string} combatId - Combat ID
 * @param {Object} options - Calculation options
 * @returns {Object} Result with applied turn order
 */
function applyTurnOrder(combatId, options = {}) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: 'COMBAT_NOT_FOUND'
    };
  }

  const turnOrder = determineTurnOrder(combat, options);
  if (!turnOrder.success) {
    return turnOrder;
  }

  // Apply the turn order
  const previousTurn = combat.currentTurn;
  combat.currentTurn = turnOrder.firstTurn;

  // Add initiative info to combat for reference
  combat.initiative = {
    player: turnOrder.player.initiative.finalInitiative,
    npc: turnOrder.npc.initiative.finalInitiative,
    method: turnOrder.method,
    calculatedAt: Date.now()
  };

  // Add to combat log
  combat.log.push({
    turn: 0,
    action: 'initiative_roll',
    message: turnOrder.summary,
    timestamp: Date.now(),
    data: {
      playerInitiative: turnOrder.player.initiative.finalInitiative,
      npcInitiative: turnOrder.npc.initiative.finalInitiative,
      firstTurn: turnOrder.firstTurn,
      tieBreak: turnOrder.tieBreak
    }
  });

  return {
    success: true,
    combatId,
    previousTurn,
    newTurn: combat.currentTurn,
    turnOrder
  };
}

/**
 * Generate a human-readable summary of turn order determination
 * @param {Object} combat - Combat instance
 * @param {string} firstTurn - Who goes first
 * @param {Object} playerInit - Player initiative data
 * @param {Object} npcInit - NPC initiative data
 * @param {boolean} tieBreak - Whether tie-break was used
 * @returns {string} Summary message
 */
function generateTurnOrderSummary(combat, firstTurn, playerInit, npcInit, tieBreak) {
  const playerName = combat.player.characterName;
  const npcName = combat.npc.npcName;
  const playerValue = playerInit.finalInitiative.toFixed(1);
  const npcValue = npcInit.finalInitiative.toFixed(1);

  let summary;

  if (tieBreak) {
    summary = `Initiative tied at ${playerValue}! `;
    if (firstTurn === combatInitiationService.PARTICIPANT_TYPES.PLAYER) {
      summary += `${playerName} acts first (initiator advantage).`;
    } else {
      summary += `${npcName} acts first.`;
    }
  } else if (firstTurn === combatInitiationService.PARTICIPANT_TYPES.PLAYER) {
    summary = `${playerName} (${playerValue}) outpaces ${npcName} (${npcValue}) and strikes first!`;
  } else {
    summary = `${npcName} (${npcValue}) is faster than ${playerName} (${playerValue}) and attacks first!`;
  }

  return summary;
}

/**
 * Compare initiative between two participants
 * @param {Object} participant1 - First participant
 * @param {Object} participant2 - Second participant
 * @param {Object} options - Options
 * @returns {number} -1 if p1 faster, 1 if p2 faster, 0 if tie
 */
function compareInitiative(participant1, participant2, options = {}) {
  const init1 = calculateInitiative(participant1, options).finalInitiative;
  const init2 = calculateInitiative(participant2, options).finalInitiative;

  if (init1 > init2) return -1;
  if (init2 > init1) return 1;
  return 0;
}

/**
 * Sort participants by initiative (for multi-participant combat, future expansion)
 * @param {Array<Object>} participants - Array of participants
 * @param {Object} options - Options
 * @returns {Array<Object>} Sorted participants with initiative data
 */
function sortByInitiative(participants, options = {}) {
  return participants
    .map(p => ({
      participant: p,
      initiative: calculateInitiative(p, options)
    }))
    .sort((a, b) => b.initiative.finalInitiative - a.initiative.finalInitiative);
}

/**
 * Get initiative requirements for guaranteed first turn
 * @param {Object} opponent - Opponent to beat
 * @param {Object} options - Options
 * @returns {Object} Required stats to go first
 */
function getRequiredInitiativeToGoFirst(opponent, options = {}) {
  const opponentInit = calculateInitiative(opponent, options);
  const method = options.method || TURN_ORDER_CONFIG.method;

  // Calculate what speed would be needed
  let requiredSpeed;

  switch (method) {
    case INITIATIVE_METHODS.SPEED_BASED:
      requiredSpeed = Math.ceil(opponentInit.finalInitiative) + 1;
      break;

    case INITIATIVE_METHODS.AGILITY_BASED:
      requiredSpeed = Math.ceil(opponentInit.finalInitiative) + 1;
      break;

    case INITIATIVE_METHODS.COMBINED:
      requiredSpeed = Math.ceil(opponentInit.finalInitiative * 2) + 1;
      break;

    case INITIATIVE_METHODS.RANDOM_WEIGHTED:
      // Account for variance - need to beat even with bad luck
      const worstCase = opponentInit.finalInitiative * (1 + TURN_ORDER_CONFIG.randomVariance);
      requiredSpeed = Math.ceil(worstCase) + 1;
      break;

    default:
      requiredSpeed = Math.ceil(opponentInit.finalInitiative) + 1;
  }

  return {
    opponentInitiative: opponentInit.finalInitiative,
    requiredSpeed,
    method,
    message: `Need at least ${requiredSpeed} speed to reliably go first against this opponent.`
  };
}

/**
 * Get current configuration
 * @returns {Object} Current turn order configuration
 */
function getConfig() {
  return { ...TURN_ORDER_CONFIG };
}

/**
 * Update configuration
 * @param {Object} newConfig - New configuration values
 */
function setConfig(newConfig) {
  Object.assign(TURN_ORDER_CONFIG, newConfig);
}

/**
 * Format initiative display for UI
 * @param {Object} initiativeResult - Result from calculateInitiative
 * @returns {string} Formatted display string
 */
function formatInitiativeDisplay(initiativeResult) {
  const lines = [
    `Initiative: ${initiativeResult.finalInitiative.toFixed(1)}`
  ];

  if (initiativeResult.modifiers.length > 0) {
    lines.push('Modifiers:');
    for (const mod of initiativeResult.modifiers) {
      const sign = mod.value >= 0 ? '+' : '';
      lines.push(`  ${sign}${mod.value.toFixed(1)} (${mod.description})`);
    }
  }

  return lines.join('\n');
}

/**
 * Get statistics about initiative calculations
 * @returns {Object} Statistics
 */
function getStats() {
  return {
    defaultMethod: TURN_ORDER_CONFIG.method,
    tieBreakFavorsPlayer: TURN_ORDER_CONFIG.tieBreakFavorsPlayer,
    initiatorBonus: TURN_ORDER_CONFIG.initiatorBonus,
    levelBonus: TURN_ORDER_CONFIG.levelBonus,
    availableMethods: Object.values(INITIATIVE_METHODS)
  };
}

/**
 * Reset configuration to defaults
 */
function reset() {
  Object.assign(TURN_ORDER_CONFIG, {
    method: INITIATIVE_METHODS.SPEED_BASED,
    tieBreakFavorsPlayer: true,
    randomVariance: 0.2,
    minInitiative: 1,
    maxInitiative: 100,
    levelBonus: 0.5,
    initiatorBonus: 2
  });
}

module.exports = {
  // Constants
  INITIATIVE_METHODS,

  // Core calculation functions
  calculateRawInitiative,
  calculateInitiative,

  // Turn order determination
  determineTurnOrder,
  determineTurnOrderById,
  applyTurnOrder,

  // Comparison utilities
  compareInitiative,
  sortByInitiative,
  getRequiredInitiativeToGoFirst,

  // Display formatting
  generateTurnOrderSummary,
  formatInitiativeDisplay,

  // Configuration
  getConfig,
  setConfig,

  // Utilities
  getStats,
  reset
};
