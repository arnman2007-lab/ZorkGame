/**
 * NPC Reputation Tracking Service
 * Tracks relationship standing between characters and NPCs/factions.
 * Reputation affects dialogue options, shop prices, and NPC behavior.
 */

// Reputation standing tiers and their numeric ranges
const STANDING = {
  HATED:    'hated',    // < -750
  HOSTILE:  'hostile',  // -750 to -500
  UNFRIENDLY: 'unfriendly', // -500 to -100
  NEUTRAL:  'neutral',  // -100 to 100
  FRIENDLY: 'friendly', // 100 to 500
  HONORED:  'honored',  // 500 to 750
  REVERED:  'revered',  // 750 to 900
  EXALTED:  'exalted'   // > 900
};

// Numeric thresholds for each standing tier (min value to qualify)
// Ranges: exalted 900+, revered 750-899, honored 500-749, friendly 100-499,
//         neutral -99 to 99, unfriendly -499 to -100, hostile -749 to -500, hated <= -750
const STANDING_THRESHOLDS = [
  { standing: STANDING.EXALTED,     min: 900 },
  { standing: STANDING.REVERED,     min: 750 },
  { standing: STANDING.HONORED,     min: 500 },
  { standing: STANDING.FRIENDLY,    min: 100 },
  { standing: STANDING.NEUTRAL,     min: -99 },
  { standing: STANDING.UNFRIENDLY,  min: -499 },
  { standing: STANDING.HOSTILE,     min: -749 },
  { standing: STANDING.HATED,       min: -Infinity }
];

const MIN_REPUTATION = -1000;
const MAX_REPUTATION = 1000;

// Reputation change reasons
const CHANGE_REASON = {
  QUEST_COMPLETE: 'quest_complete',
  QUEST_ABANDON: 'quest_abandon',
  TRADE: 'trade',
  COMBAT_WIN: 'combat_win',
  COMBAT_LOSS: 'combat_loss',
  GIFT: 'gift',
  THEFT: 'theft',
  DIALOGUE: 'dialogue',
  ADMIN: 'admin'
};

// Reputation events
const REPUTATION_EVENTS = {
  REPUTATION_CHANGED: 'reputation_changed',
  STANDING_CHANGED: 'standing_changed',
  FACTION_REPUTATION_CHANGED: 'faction_reputation_changed'
};

/**
 * Reputation storage: `${characterId}:${npcId}` -> number
 * @type {Map<string, number>}
 */
let npcReputations = new Map();

/**
 * Faction reputation: `${characterId}:${factionId}` -> number
 * @type {Map<string, number>}
 */
let factionReputations = new Map();

/**
 * NPC faction membership: npcId -> factionId
 * @type {Map<string, string>}
 */
let npcFactions = new Map();

/**
 * Reputation change history: `${characterId}:${npcId}` -> Array<{amount, reason, timestamp}>
 * @type {Map<string, Array>}
 */
let reputationHistory = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const listener of listeners) {
      try { listener(data); } catch (e) { /* ignore */ }
    }
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getNpcKey(characterId, npcId) {
  return `${characterId}:${npcId}`;
}

function getFactionKey(characterId, factionId) {
  return `${characterId}:${factionId}`;
}

/**
 * Determine standing tier from numeric reputation value
 * @param {number} value
 * @returns {string} STANDING constant
 */
function getStanding(value) {
  for (const tier of STANDING_THRESHOLDS) {
    if (value >= tier.min) return tier.standing;
  }
  return STANDING.HATED;
}

// ==========================================
// NPC faction registration
// ==========================================

/**
 * Register an NPC as belonging to a faction
 * @param {string} npcId
 * @param {string} factionId
 */
function registerNpcFaction(npcId, factionId) {
  if (!npcId || !factionId) return false;
  npcFactions.set(npcId, factionId);
  return true;
}

/**
 * Get the faction an NPC belongs to
 * @param {string} npcId
 * @returns {string|null}
 */
function getNpcFaction(npcId) {
  return npcFactions.get(npcId) || null;
}

// ==========================================
// NPC reputation
// ==========================================

/**
 * Get reputation value with a specific NPC
 * @param {string} characterId
 * @param {string} npcId
 * @returns {number}
 */
function getNpcReputation(characterId, npcId) {
  return npcReputations.get(getNpcKey(characterId, npcId)) || 0;
}

/**
 * Set reputation with a specific NPC (absolute value)
 * @param {string} characterId
 * @param {string} npcId
 * @param {number} value
 * @returns {{success: boolean, error?: string, value: number, standing: string}}
 */
function setNpcReputation(characterId, npcId, value) {
  if (!characterId) return { success: false, error: 'characterId is required' };
  if (!npcId) return { success: false, error: 'npcId is required' };
  if (typeof value !== 'number' || isNaN(value)) {
    return { success: false, error: 'value must be a number' };
  }

  const oldValue = getNpcReputation(characterId, npcId);
  const newValue = clamp(value, MIN_REPUTATION, MAX_REPUTATION);
  const oldStanding = getStanding(oldValue);
  const newStanding = getStanding(newValue);

  npcReputations.set(getNpcKey(characterId, npcId), newValue);

  emitEvent(REPUTATION_EVENTS.REPUTATION_CHANGED, {
    characterId, npcId, oldValue, newValue, standing: newStanding
  });

  if (oldStanding !== newStanding) {
    emitEvent(REPUTATION_EVENTS.STANDING_CHANGED, {
      characterId, npcId, oldStanding, newStanding
    });
  }

  return { success: true, value: newValue, standing: newStanding };
}

/**
 * Adjust reputation with a specific NPC by a delta amount
 * @param {string} characterId
 * @param {string} npcId
 * @param {number} amount - positive to increase, negative to decrease
 * @param {string} reason - CHANGE_REASON constant
 * @returns {{success: boolean, error?: string, oldValue: number, newValue: number, oldStanding: string, newStanding: string, standingChanged: boolean}}
 */
function adjustNpcReputation(characterId, npcId, amount, reason = CHANGE_REASON.ADMIN) {
  if (!characterId) return { success: false, error: 'characterId is required' };
  if (!npcId) return { success: false, error: 'npcId is required' };
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { success: false, error: 'amount must be a number' };
  }

  const oldValue = getNpcReputation(characterId, npcId);
  const newValue = clamp(oldValue + amount, MIN_REPUTATION, MAX_REPUTATION);
  const oldStanding = getStanding(oldValue);
  const newStanding = getStanding(newValue);
  const standingChanged = oldStanding !== newStanding;

  npcReputations.set(getNpcKey(characterId, npcId), newValue);

  // Record history
  const histKey = getNpcKey(characterId, npcId);
  if (!reputationHistory.has(histKey)) reputationHistory.set(histKey, []);
  reputationHistory.get(histKey).push({ amount, reason, timestamp: Date.now(), oldValue, newValue });

  emitEvent(REPUTATION_EVENTS.REPUTATION_CHANGED, {
    characterId, npcId, oldValue, newValue, amount, reason, standing: newStanding
  });

  if (standingChanged) {
    emitEvent(REPUTATION_EVENTS.STANDING_CHANGED, {
      characterId, npcId, oldStanding, newStanding
    });
  }

  // If NPC belongs to a faction, also adjust faction reputation (at reduced rate)
  const factionId = getNpcFaction(npcId);
  if (factionId) {
    const factionAmount = Math.round(amount * 0.25); // 25% bleed-through
    if (factionAmount !== 0) {
      adjustFactionReputation(characterId, factionId, factionAmount, reason);
    }
  }

  return { success: true, oldValue, newValue, oldStanding, newStanding, standingChanged };
}

// ==========================================
// Faction reputation
// ==========================================

/**
 * Get reputation with a faction
 * @param {string} characterId
 * @param {string} factionId
 * @returns {number}
 */
function getFactionReputation(characterId, factionId) {
  return factionReputations.get(getFactionKey(characterId, factionId)) || 0;
}

/**
 * Set faction reputation (absolute value)
 * @param {string} characterId
 * @param {string} factionId
 * @param {number} value
 * @returns {{success: boolean, error?: string, value: number, standing: string}}
 */
function setFactionReputation(characterId, factionId, value) {
  if (!characterId) return { success: false, error: 'characterId is required' };
  if (!factionId) return { success: false, error: 'factionId is required' };
  if (typeof value !== 'number' || isNaN(value)) {
    return { success: false, error: 'value must be a number' };
  }

  const oldValue = getFactionReputation(characterId, factionId);
  const newValue = clamp(value, MIN_REPUTATION, MAX_REPUTATION);
  const oldStanding = getStanding(oldValue);
  const newStanding = getStanding(newValue);

  factionReputations.set(getFactionKey(characterId, factionId), newValue);

  emitEvent(REPUTATION_EVENTS.FACTION_REPUTATION_CHANGED, {
    characterId, factionId, oldValue, newValue, standing: newStanding
  });

  if (oldStanding !== newStanding) {
    emitEvent(REPUTATION_EVENTS.STANDING_CHANGED, {
      characterId, factionId, oldStanding, newStanding
    });
  }

  return { success: true, value: newValue, standing: newStanding };
}

/**
 * Adjust faction reputation by a delta amount
 * @param {string} characterId
 * @param {string} factionId
 * @param {number} amount
 * @param {string} reason
 * @returns {{success: boolean, error?: string, oldValue: number, newValue: number, standingChanged: boolean}}
 */
function adjustFactionReputation(characterId, factionId, amount, reason = CHANGE_REASON.ADMIN) {
  if (!characterId) return { success: false, error: 'characterId is required' };
  if (!factionId) return { success: false, error: 'factionId is required' };
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { success: false, error: 'amount must be a number' };
  }

  const oldValue = getFactionReputation(characterId, factionId);
  const newValue = clamp(oldValue + amount, MIN_REPUTATION, MAX_REPUTATION);
  const oldStanding = getStanding(oldValue);
  const newStanding = getStanding(newValue);
  const standingChanged = oldStanding !== newStanding;

  factionReputations.set(getFactionKey(characterId, factionId), newValue);

  emitEvent(REPUTATION_EVENTS.FACTION_REPUTATION_CHANGED, {
    characterId, factionId, oldValue, newValue, amount, reason, standing: newStanding
  });

  if (standingChanged) {
    emitEvent(REPUTATION_EVENTS.STANDING_CHANGED, {
      characterId, factionId, oldStanding, newStanding
    });
  }

  return { success: true, oldValue, newValue, oldStanding, newStanding, standingChanged };
}

// ==========================================
// Standing queries
// ==========================================

/**
 * Get standing with an NPC
 * @param {string} characterId
 * @param {string} npcId
 * @returns {string} STANDING constant
 */
function getNpcStanding(characterId, npcId) {
  return getStanding(getNpcReputation(characterId, npcId));
}

/**
 * Get standing with a faction
 * @param {string} characterId
 * @param {string} factionId
 * @returns {string} STANDING constant
 */
function getFactionStanding(characterId, factionId) {
  return getStanding(getFactionReputation(characterId, factionId));
}

/**
 * Check if character is friendly or better with NPC
 * @param {string} characterId
 * @param {string} npcId
 * @returns {boolean}
 */
function isFriendly(characterId, npcId) {
  return getNpcReputation(characterId, npcId) >= 100;
}

/**
 * Check if character is hostile or worse with NPC
 * @param {string} characterId
 * @param {string} npcId
 * @returns {boolean}
 */
function isHostile(characterId, npcId) {
  return getNpcReputation(characterId, npcId) <= -500;
}

/**
 * Check if NPC would attack character on sight
 * (hostile or worse standing)
 * @param {string} characterId
 * @param {string} npcId
 * @returns {boolean}
 */
function isKillOnSight(characterId, npcId) {
  return getNpcReputation(characterId, npcId) <= -750;
}

// ==========================================
// History
// ==========================================

/**
 * Get reputation change history for character-NPC pair
 * @param {string} characterId
 * @param {string} npcId
 * @param {number} limit - Max entries to return (default 20)
 * @returns {Array}
 */
function getReputationHistory(characterId, npcId, limit = 20) {
  const history = reputationHistory.get(getNpcKey(characterId, npcId)) || [];
  return history.slice(-limit);
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format reputation status for display
 * @param {string} characterId
 * @param {string} npcId
 * @param {string} npcName
 * @returns {string}
 */
function formatNpcReputation(characterId, npcId, npcName = 'NPC') {
  const value = getNpcReputation(characterId, npcId);
  const standing = getStanding(value);
  return `${npcName}: ${standing} (${value > 0 ? '+' : ''}${value})`;
}

/**
 * Format faction reputation status for display
 * @param {string} characterId
 * @param {string} factionId
 * @param {string} factionName
 * @returns {string}
 */
function formatFactionReputation(characterId, factionId, factionName = 'Faction') {
  const value = getFactionReputation(characterId, factionId);
  const standing = getStanding(value);
  return `${factionName}: ${standing} (${value > 0 ? '+' : ''}${value})`;
}

/**
 * Format full reputation summary
 * @param {string} characterId
 * @param {string} npcId
 * @param {string} npcName
 * @returns {string} multi-line summary
 */
function formatReputationSummary(characterId, npcId, npcName = 'NPC') {
  const value = getNpcReputation(characterId, npcId);
  const standing = getStanding(value);
  const faction = getNpcFaction(npcId);

  const lines = [
    `=== Reputation: ${npcName} ===`,
    `Standing: ${standing}`,
    `Value: ${value > 0 ? '+' : ''}${value} / ${MAX_REPUTATION}`
  ];

  if (faction) {
    const factionValue = getFactionReputation(characterId, faction);
    const factionStanding = getStanding(factionValue);
    lines.push(`Faction (${faction}): ${factionStanding} (${factionValue > 0 ? '+' : ''}${factionValue})`);
  }

  const effects = [];
  if (value >= 100) effects.push('Friendly prices at shops');
  if (value >= 500) effects.push('Access to special quests');
  if (value <= -100) effects.push('Unfavorable shop prices');
  if (value <= -500) effects.push('NPC may attack on sight');

  if (effects.length > 0) {
    lines.push('Effects:');
    effects.forEach(e => lines.push(`  - ${e}`));
  }

  return lines.join('\n');
}

// ==========================================
// Event system
// ==========================================

function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ==========================================
// State reset (for testing)
// ==========================================

function reset() {
  npcReputations.clear();
  factionReputations.clear();
  npcFactions.clear();
  reputationHistory.clear();
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  STANDING,
  STANDING_THRESHOLDS,
  CHANGE_REASON,
  REPUTATION_EVENTS,
  MIN_REPUTATION,
  MAX_REPUTATION,
  // Internal utility
  getStanding,
  // NPC factions
  registerNpcFaction,
  getNpcFaction,
  // NPC reputation
  getNpcReputation,
  setNpcReputation,
  adjustNpcReputation,
  // Faction reputation
  getFactionReputation,
  setFactionReputation,
  adjustFactionReputation,
  // Standing queries
  getNpcStanding,
  getFactionStanding,
  isFriendly,
  isHostile,
  isKillOnSight,
  // History
  getReputationHistory,
  // Formatting
  formatNpcReputation,
  formatFactionReputation,
  formatReputationSummary,
  // Events
  on,
  off,
  // Testing
  reset
};
