/**
 * Defend Command
 * Parses and executes defend commands during combat
 * Defending increases dodge/block chances for incoming attacks
 */

const combatInitiationService = require('../services/combatInitiationService');
const combatStateManager = require('../services/combatStateManager');

// ============================================
// Constants
// ============================================

// Defend command aliases
const DEFEND_ALIASES = [
  'defend',
  'def',
  'd',
  'block',
  'guard',
  'brace',
  'parry'
];

// Defense action types
const DEFENSE_ACTIONS = {
  DEFEND: 'defend',       // General defense - boosts dodge and defense
  DODGE: 'dodge',         // Focus on dodging - higher dodge chance, lower defense
  BLOCK: 'block',         // Focus on blocking - requires shield, reduces damage
  PARRY: 'parry'          // Attempt to parry - chance to counter attack (future)
};

// Defense bonuses configuration
const DEFENSE_CONFIG = {
  // Standard defend bonuses
  defend: {
    dodgeBonus: 15,       // +15% dodge chance
    defenseModifier: 0.5, // +50% defense
    blockBonus: 10,       // +10% block chance if has shield
    damageReduction: 0.25 // 25% damage reduction if hit
  },
  // Focus on dodging
  dodge: {
    dodgeBonus: 30,       // +30% dodge chance
    defenseModifier: 0,   // No defense bonus
    blockBonus: 0,        // No block bonus
    damageReduction: 0    // No damage reduction
  },
  // Focus on blocking (requires shield)
  block: {
    dodgeBonus: 0,        // No dodge bonus
    defenseModifier: 0.25, // +25% defense
    blockBonus: 25,       // +25% block chance
    damageReduction: 0.5  // 50% damage reduction if blocked
  },
  // Parry attempt (future - may allow counter)
  parry: {
    dodgeBonus: 5,        // +5% dodge chance
    defenseModifier: 0,   // No defense bonus
    blockBonus: 0,        // No block bonus
    damageReduction: 0,   // No damage reduction
    parryChance: 20       // 20% chance to parry and counter
  }
};

// ============================================
// Parse Functions
// ============================================

/**
 * Check if input is a defend command
 * @param {string} input - Player input
 * @returns {boolean} True if defend command
 */
function isDefendCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  const words = normalized.split(/\s+/);
  const firstWord = words[0];

  return DEFEND_ALIASES.includes(firstWord);
}

/**
 * Parse a defend command
 * @param {string} input - Player input
 * @returns {Object} Parse result
 */
function parseDefendCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isDefend: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isDefend: false,
      error: 'Empty input'
    };
  }

  const words = normalized.split(/\s+/);
  const firstWord = words[0];

  if (!DEFEND_ALIASES.includes(firstWord)) {
    return {
      isDefend: false,
      error: 'Not a defend command'
    };
  }

  // Determine defense action type from command
  let action = DEFENSE_ACTIONS.DEFEND;

  if (firstWord === 'dodge') {
    action = DEFENSE_ACTIONS.DODGE;
  } else if (firstWord === 'block') {
    action = DEFENSE_ACTIONS.BLOCK;
  } else if (firstWord === 'parry') {
    action = DEFENSE_ACTIONS.PARRY;
  } else if (words.length > 1) {
    // Check for "defend dodge", "defend block", etc.
    const secondWord = words[1];
    if (secondWord === 'dodge' || secondWord === 'evade') {
      action = DEFENSE_ACTIONS.DODGE;
    } else if (secondWord === 'block' || secondWord === 'shield') {
      action = DEFENSE_ACTIONS.BLOCK;
    } else if (secondWord === 'parry' || secondWord === 'counter') {
      action = DEFENSE_ACTIONS.PARRY;
    }
  }

  return {
    isDefend: true,
    action,
    verb: firstWord,
    originalInput: input
  };
}

// ============================================
// Execute Functions
// ============================================

/**
 * Execute a defend action during combat
 * @param {number} characterId - Character ID
 * @param {Object} options - Defend options
 * @returns {Object} Defend result
 */
function executeDefend(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Check if character is in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      success: false,
      error: 'You are not in combat.',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // Check combat state
  if (combat.state === combatStateManager.COMBAT_STATES.COMPLETED) {
    return {
      success: false,
      error: 'Combat has ended.',
      errorCode: 'COMBAT_ENDED'
    };
  }

  // Check if it's player's turn
  if (!combatStateManager.isPlayerTurn(combat.id, characterId)) {
    return {
      success: false,
      error: `It is not your turn. Waiting for ${combat.npc.npcName} to act.`,
      errorCode: 'NOT_YOUR_TURN'
    };
  }

  // Determine defense action
  const action = options.action || DEFENSE_ACTIONS.DEFEND;
  const bonuses = DEFENSE_CONFIG[action] || DEFENSE_CONFIG.defend;

  // Check if block action requires shield
  if (action === DEFENSE_ACTIONS.BLOCK) {
    const hasShield = options.hasShield || combat.player.stats?.hasShield || false;
    if (!hasShield) {
      // Can still block, but less effective
      bonuses.blockBonus = 5; // Reduced block without shield
    }
  }

  // Apply defensive stance to combat
  const defenseState = {
    type: action,
    bonuses: { ...bonuses },
    appliedAt: Date.now(),
    expiresAfterTurns: 1 // Defense lasts until next turn
  };

  // Store defense state in combat
  if (!combat.defensiveStates) {
    combat.defensiveStates = {};
  }
  combat.defensiveStates.player = defenseState;

  // Add to combat log
  const actionMessages = {
    [DEFENSE_ACTIONS.DEFEND]: `${combat.player.characterName} takes a defensive stance!`,
    [DEFENSE_ACTIONS.DODGE]: `${combat.player.characterName} prepares to dodge incoming attacks!`,
    [DEFENSE_ACTIONS.BLOCK]: `${combat.player.characterName} raises their guard to block!`,
    [DEFENSE_ACTIONS.PARRY]: `${combat.player.characterName} readies to parry the next attack!`
  };

  const message = actionMessages[action] || actionMessages[DEFENSE_ACTIONS.DEFEND];

  combatStateManager.addLogEntry(combat.id, {
    action: 'defend',
    defenseType: action,
    characterId,
    characterName: combat.player.characterName,
    bonuses: defenseState.bonuses,
    message
  });

  // Advance turn after defending
  combatStateManager.advanceTurn(combat.id);

  return {
    success: true,
    combatId: combat.id,
    action,
    bonuses: defenseState.bonuses,
    characterName: combat.player.characterName,
    message,
    combatEnded: false
  };
}

/**
 * Execute defend command (parses input and executes)
 * @param {number} characterId - Character ID
 * @param {string} input - Player input
 * @param {Object} options - Additional options
 * @returns {Object} Defend result
 */
function executeDefendCommand(characterId, input, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Parse the command
  const parsed = parseDefendCommand(input);

  if (!parsed.isDefend) {
    return {
      success: false,
      error: parsed.error || 'Not a defend command',
      errorCode: 'INVALID_COMMAND'
    };
  }

  // Execute defend with parsed action
  return executeDefend(characterId, {
    ...options,
    action: parsed.action
  });
}

/**
 * Get active defense state for a participant
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {Object|null} Defense state or null if none
 */
function getDefenseState(combatId, participantType) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat || !combat.defensiveStates) {
    return null;
  }

  return combat.defensiveStates[participantType] || null;
}

/**
 * Clear defense state after it's been used
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 */
function clearDefenseState(combatId, participantType) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat || !combat.defensiveStates) {
    return;
  }

  delete combat.defensiveStates[participantType];
}

/**
 * Apply defense bonuses to attack options
 * @param {Object} defenseState - Active defense state
 * @returns {Object} Modified attack options for defender
 */
function applyDefenseBonuses(defenseState) {
  if (!defenseState || !defenseState.bonuses) {
    return {};
  }

  return {
    dodgeBonus: defenseState.bonuses.dodgeBonus || 0,
    defenseModifier: defenseState.bonuses.defenseModifier || 0,
    blockBonus: defenseState.bonuses.blockBonus || 0,
    damageReduction: defenseState.bonuses.damageReduction || 0
  };
}

/**
 * Check if defend action should expire
 * @param {Object} defenseState - Defense state
 * @param {number} currentTurn - Current turn number
 * @returns {boolean} True if should expire
 */
function shouldDefenseExpire(defenseState, currentTurn) {
  if (!defenseState) {
    return true;
  }

  // Defense expires after the specified number of turns
  // Since we advance turn immediately after defending, check if enough turns have passed
  return false; // Defense lasts until consumed by an attack
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format defend result for display
 * @param {Object} result - Defend result
 * @returns {string} Formatted message
 */
function formatDefendResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Defense failed.';
  }

  const lines = [result.message];

  // Add bonus information
  const bonuses = result.bonuses;
  const bonusDescriptions = [];

  if (bonuses.dodgeBonus > 0) {
    bonusDescriptions.push(`+${bonuses.dodgeBonus}% dodge chance`);
  }
  if (bonuses.defenseModifier > 0) {
    bonusDescriptions.push(`+${Math.round(bonuses.defenseModifier * 100)}% defense`);
  }
  if (bonuses.blockBonus > 0) {
    bonusDescriptions.push(`+${bonuses.blockBonus}% block chance`);
  }
  if (bonuses.damageReduction > 0) {
    bonusDescriptions.push(`${Math.round(bonuses.damageReduction * 100)}% damage reduction`);
  }

  if (bonusDescriptions.length > 0) {
    lines.push(`Bonuses: ${bonusDescriptions.join(', ')}`);
  }

  return lines.join('\n');
}

/**
 * Format combat status after defend
 * @param {Object} result - Defend result
 * @returns {string} Formatted combat status
 */
function formatCombatStatusAfterDefend(result) {
  if (!result || !result.success) {
    return '';
  }

  // Get combat for full status
  const combat = combatInitiationService.getCombatById(result.combatId);
  if (!combat) {
    return '';
  }

  return `\n${combat.npc.npcName} prepares to attack...`;
}

/**
 * Get detailed defend result with combat status
 * @param {Object} result - Defend result
 * @returns {string} Full formatted output
 */
function getFullDefendOutput(result) {
  const defendOutput = formatDefendResult(result);
  const statusOutput = formatCombatStatusAfterDefend(result);

  return defendOutput + statusOutput;
}

// ============================================
// Alias Management
// ============================================

/**
 * Add defend alias
 * @param {string} alias - Alias to add
 */
function addDefendAlias(alias) {
  if (alias && typeof alias === 'string' && !DEFEND_ALIASES.includes(alias.toLowerCase())) {
    DEFEND_ALIASES.push(alias.toLowerCase());
  }
}

/**
 * Get defend aliases
 * @returns {string[]} Defend aliases
 */
function getDefendAliases() {
  return [...DEFEND_ALIASES];
}

/**
 * Get defense config
 * @returns {Object} Defense configuration
 */
function getDefenseConfig() {
  return { ...DEFENSE_CONFIG };
}

module.exports = {
  // Constants
  DEFEND_ALIASES,
  DEFENSE_ACTIONS,
  DEFENSE_CONFIG,

  // Parse functions
  isDefendCommand,
  parseDefendCommand,

  // Execute functions
  executeDefend,
  executeDefendCommand,

  // Defense state functions
  getDefenseState,
  clearDefenseState,
  applyDefenseBonuses,
  shouldDefenseExpire,

  // Formatting functions
  formatDefendResult,
  formatCombatStatusAfterDefend,
  getFullDefendOutput,

  // Alias management
  addDefendAlias,
  getDefendAliases,
  getDefenseConfig
};
