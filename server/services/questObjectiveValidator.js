/**
 * Quest Objective Validator
 * Validates whether game events satisfy quest objective requirements
 * Provides type-specific validation for kill, collect, deliver, explore, escort objectives
 */

/**
 * Validation result codes
 */
const VALIDATOR_RESULTS = {
  VALID: 'valid',
  INVALID_OBJECTIVE: 'invalid_objective',
  INVALID_EVENT: 'invalid_event',
  TYPE_MISMATCH: 'type_mismatch',
  TARGET_MISMATCH: 'target_mismatch',
  OBJECTIVE_COMPLETE: 'objective_complete',
  INVALID_AMOUNT: 'invalid_amount'
};

/**
 * Objective type-specific validation rules
 * Each validator receives (objective, event) and returns { valid, reason? }
 */
const OBJECTIVE_VALIDATORS = {
  kill: validateKillObjective,
  collect: validateCollectObjective,
  deliver: validateDeliverObjective,
  explore: validateExploreObjective,
  escort: validateEscortObjective,
  chain: validateChainObjective
};

// ==========================================
// Type-specific validators
// ==========================================

/**
 * Validate a kill objective against a kill event
 * @param {Object} objective - { type, target, required, current, completed }
 * @param {Object} event - { type, target, amount?, enemyLevel?, enemyType? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateKillObjective(objective, event) {
  if (event.type !== 'kill') {
    return { valid: false, reason: `Event type '${event.type}' does not match kill objective` };
  }

  // If objective has a target, event target must match (case-insensitive)
  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Kill event missing target' };
    }
    if (objective.target.toLowerCase() !== event.target.toLowerCase()) {
      return { valid: false, reason: `Target '${event.target}' does not match required target '${objective.target}'` };
    }
  }

  return { valid: true };
}

/**
 * Validate a collect objective against a collect event
 * @param {Object} objective
 * @param {Object} event - { type, target, itemId?, amount? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateCollectObjective(objective, event) {
  if (event.type !== 'collect') {
    return { valid: false, reason: `Event type '${event.type}' does not match collect objective` };
  }

  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Collect event missing target' };
    }
    if (objective.target.toLowerCase() !== event.target.toLowerCase()) {
      return { valid: false, reason: `Item '${event.target}' does not match required item '${objective.target}'` };
    }
  }

  return { valid: true };
}

/**
 * Validate a deliver objective against a deliver event
 * @param {Object} objective
 * @param {Object} event - { type, target, npcId?, locationId? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateDeliverObjective(objective, event) {
  if (event.type !== 'deliver') {
    return { valid: false, reason: `Event type '${event.type}' does not match deliver objective` };
  }

  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Deliver event missing target' };
    }
    if (objective.target.toLowerCase() !== event.target.toLowerCase()) {
      return { valid: false, reason: `Delivery target '${event.target}' does not match required target '${objective.target}'` };
    }
  }

  return { valid: true };
}

/**
 * Validate an explore objective against an explore event
 * @param {Object} objective
 * @param {Object} event - { type, target, locationId?, locationName? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateExploreObjective(objective, event) {
  if (event.type !== 'explore') {
    return { valid: false, reason: `Event type '${event.type}' does not match explore objective` };
  }

  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Explore event missing target location' };
    }
    if (objective.target.toLowerCase() !== event.target.toLowerCase()) {
      return { valid: false, reason: `Location '${event.target}' does not match required location '${objective.target}'` };
    }
  }

  return { valid: true };
}

/**
 * Validate an escort objective against an escort event
 * @param {Object} objective
 * @param {Object} event - { type, target, npcId?, phase? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateEscortObjective(objective, event) {
  if (event.type !== 'escort') {
    return { valid: false, reason: `Event type '${event.type}' does not match escort objective` };
  }

  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Escort event missing target NPC' };
    }
    if (objective.target.toLowerCase() !== event.target.toLowerCase()) {
      return { valid: false, reason: `NPC '${event.target}' does not match required NPC '${objective.target}'` };
    }
  }

  return { valid: true };
}

/**
 * Validate a chain objective (depends on completing a previous quest)
 * @param {Object} objective
 * @param {Object} event - { type, target, questId? }
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateChainObjective(objective, event) {
  if (event.type !== 'chain') {
    return { valid: false, reason: `Event type '${event.type}' does not match chain objective` };
  }

  if (objective.target !== null && objective.target !== undefined) {
    if (!event.target) {
      return { valid: false, reason: 'Chain event missing target quest' };
    }
    if (objective.target !== event.target) {
      return { valid: false, reason: `Quest '${event.target}' does not match required quest '${objective.target}'` };
    }
  }

  return { valid: true };
}

// ==========================================
// Public API
// ==========================================

/**
 * Validate whether a game event counts toward a specific objective
 * @param {Object} objective - { id, type, target, required, current, completed, description }
 * @param {Object} event - { type, target, amount? }
 * @returns {Object} { valid, reason?, effectiveAmount }
 */
function validateObjective(objective, event) {
  if (!objective || typeof objective !== 'object') {
    return { valid: false, reason: 'Invalid objective', errorCode: VALIDATOR_RESULTS.INVALID_OBJECTIVE };
  }

  if (!event || typeof event !== 'object') {
    return { valid: false, reason: 'Invalid event', errorCode: VALIDATOR_RESULTS.INVALID_EVENT };
  }

  if (objective.completed) {
    return { valid: false, reason: 'Objective is already completed', errorCode: VALIDATOR_RESULTS.OBJECTIVE_COMPLETE };
  }

  const amount = (Number.isInteger(event.amount) && event.amount > 0) ? event.amount : 1;

  const validator = OBJECTIVE_VALIDATORS[objective.type];
  if (!validator) {
    return { valid: false, reason: `No validator for objective type '${objective.type}'`, errorCode: VALIDATOR_RESULTS.INVALID_OBJECTIVE };
  }

  const result = validator(objective, event);

  if (!result.valid) {
    return { valid: false, reason: result.reason, errorCode: VALIDATOR_RESULTS.TYPE_MISMATCH };
  }

  return { valid: true, effectiveAmount: amount };
}

/**
 * Validate an event against all objectives in an active quest
 * @param {Object} activeQuest - { questId, objectives[] }
 * @param {Object} event - { type, target, amount? }
 * @returns {Array} matches - array of { objectiveId, effectiveAmount } for valid matches
 */
function validateQuestEvent(activeQuest, event) {
  if (!activeQuest || !Array.isArray(activeQuest.objectives)) {
    return [];
  }

  const matches = [];
  for (const objective of activeQuest.objectives) {
    const result = validateObjective(objective, event);
    if (result.valid) {
      matches.push({ objectiveId: objective.id, effectiveAmount: result.effectiveAmount });
    }
  }
  return matches;
}

/**
 * Check if an objective type is supported
 * @param {string} type
 * @returns {boolean}
 */
function isSupportedObjectiveType(type) {
  return type in OBJECTIVE_VALIDATORS;
}

/**
 * Get all supported objective types
 * @returns {string[]}
 */
function getSupportedObjectiveTypes() {
  return Object.keys(OBJECTIVE_VALIDATORS);
}

/**
 * Validate a kill event against a kill objective with type check
 * @param {Object} objective
 * @param {string} enemyName
 * @param {number} [amount=1]
 * @returns {Object} { valid, effectiveAmount?, reason? }
 */
function validateKillEvent(objective, enemyName, amount = 1) {
  return validateObjective(objective, { type: 'kill', target: enemyName, amount });
}

/**
 * Validate a collect event against a collect objective
 * @param {Object} objective
 * @param {string} itemName
 * @param {number} [amount=1]
 * @returns {Object} { valid, effectiveAmount?, reason? }
 */
function validateCollectEvent(objective, itemName, amount = 1) {
  return validateObjective(objective, { type: 'collect', target: itemName, amount });
}

/**
 * Validate an explore event against an explore objective
 * @param {Object} objective
 * @param {string} locationName
 * @returns {Object} { valid, effectiveAmount?, reason? }
 */
function validateExploreEvent(objective, locationName) {
  return validateObjective(objective, { type: 'explore', target: locationName, amount: 1 });
}

/**
 * Validate a deliver event against a deliver objective
 * @param {Object} objective
 * @param {string} deliveryTarget
 * @returns {Object} { valid, effectiveAmount?, reason? }
 */
function validateDeliverEvent(objective, deliveryTarget) {
  return validateObjective(objective, { type: 'deliver', target: deliveryTarget, amount: 1 });
}

module.exports = {
  // Constants
  VALIDATOR_RESULTS,

  // Core
  validateObjective,
  validateQuestEvent,

  // Convenience validators
  validateKillEvent,
  validateCollectEvent,
  validateExploreEvent,
  validateDeliverEvent,

  // Utilities
  isSupportedObjectiveType,
  getSupportedObjectiveTypes
};
