/**
 * Chain Quest Service
 * Manages sequential quest chains where completing one quest unlocks the next
 * Tracks chain progress, auto-unlocks subsequent quests, and handles chain events
 */

const questService = require('./questService');
const questAcceptanceService = require('./questAcceptanceService');
const questProgressService = require('./questProgressService');

/**
 * Chain quest result codes
 */
const CHAIN_QUEST_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_DATA: 'invalid_data',
  CHAIN_NOT_FOUND: 'chain_not_found',
  QUEST_NOT_FOUND: 'quest_not_found',
  CHAIN_ALREADY_EXISTS: 'chain_already_exists',
  NOT_IN_CHAIN: 'not_in_chain',
  CHAIN_ALREADY_COMPLETE: 'chain_already_complete'
};

/**
 * Chain quest events
 */
const CHAIN_QUEST_EVENTS = {
  CHAIN_STEP_COMPLETED: 'chain_step_completed',
  CHAIN_STEP_UNLOCKED: 'chain_step_unlocked',
  CHAIN_COMPLETED: 'chain_completed'
};

/**
 * Registered quest chains: Map<chainId, chainDefinition>
 * @type {Map<string, Object>}
 */
let chains = new Map();

/**
 * Character chain progress: Map<characterId_chainId, { currentStep, completedSteps[], startedAt, completedAt }>
 * @type {Map<string, Object>}
 */
let characterChainProgress = new Map();

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

let chainIdCounter = 0;

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function validateCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

function generateChainId() {
  return `chain_${++chainIdCounter}`;
}

function chainProgressKey(characterId, chainId) {
  return `${characterId}:${chainId}`;
}

// ==========================================
// Public API
// ==========================================

/**
 * Register event listener
 */
function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

/**
 * Remove event listener
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

/**
 * Create a quest chain (ordered sequence of quests)
 * @param {Object} data
 * @param {string} data.title - chain title
 * @param {string} data.description - chain description
 * @param {string[]} data.questIds - ordered array of quest IDs in chain
 * @param {boolean} [data.autoUnlock=true] - auto-accept next quest when previous completes
 * @returns {{ success: boolean, chain?, errorCode?, reason? }}
 */
function createChain(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, reason: 'Invalid data', errorCode: CHAIN_QUEST_RESULTS.INVALID_DATA };
  }

  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return { success: false, reason: 'Chain must have a title', errorCode: CHAIN_QUEST_RESULTS.INVALID_DATA };
  }

  if (!Array.isArray(data.questIds) || data.questIds.length < 2) {
    return { success: false, reason: 'Chain must have at least 2 quests', errorCode: CHAIN_QUEST_RESULTS.INVALID_DATA };
  }

  for (let i = 0; i < data.questIds.length; i++) {
    if (typeof data.questIds[i] !== 'string' || !data.questIds[i].trim()) {
      return { success: false, reason: `questIds[${i}] must be a non-empty string`, errorCode: CHAIN_QUEST_RESULTS.INVALID_DATA };
    }
  }

  // Validate all quests exist in registry
  for (const questId of data.questIds) {
    const q = questService.getQuestById(questId);
    if (!q.success) {
      return { success: false, reason: `Quest "${questId}" not found`, errorCode: CHAIN_QUEST_RESULTS.QUEST_NOT_FOUND };
    }
  }

  const chainId = generateChainId();
  const chain = {
    id: chainId,
    title: data.title.trim(),
    description: data.description || '',
    questIds: [...data.questIds],
    autoUnlock: data.autoUnlock !== false,
    createdAt: Date.now()
  };

  chains.set(chainId, chain);
  return { success: true, chain: { ...chain } };
}

/**
 * Get a chain definition by ID
 * @param {string} chainId
 * @returns {{ success: boolean, chain?, errorCode? }}
 */
function getChain(chainId) {
  const chain = chains.get(chainId);
  if (!chain) {
    return { success: false, reason: `Chain "${chainId}" not found`, errorCode: CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND };
  }
  return { success: true, chain: { ...chain } };
}

/**
 * Get all registered chains
 * @returns {Object[]}
 */
function getAllChains() {
  return [...chains.values()].map(c => ({ ...c }));
}

/**
 * Start a character on the first quest of a chain
 * @param {number} characterId
 * @param {string} chainId
 * @param {Object} [options={}] - options passed to acceptQuest
 * @returns {{ success: boolean, questId?, errorCode?, reason? }}
 */
function startChain(characterId, chainId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHAIN_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const chain = chains.get(chainId);
  if (!chain) {
    return { success: false, reason: `Chain "${chainId}" not found`, errorCode: CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND };
  }

  const key = chainProgressKey(characterId, chainId);
  if (characterChainProgress.has(key)) {
    const existing = characterChainProgress.get(key);
    if (existing.completedAt) {
      return { success: false, reason: 'Chain already completed', errorCode: CHAIN_QUEST_RESULTS.CHAIN_ALREADY_COMPLETE };
    }
  }

  const firstQuestId = chain.questIds[0];
  const acceptResult = questAcceptanceService.acceptQuest(characterId, firstQuestId, options);
  if (!acceptResult.success) {
    return { success: false, reason: acceptResult.error, errorCode: acceptResult.errorCode };
  }

  characterChainProgress.set(key, {
    chainId,
    characterId,
    currentStep: 0,
    completedSteps: [],
    startedAt: Date.now(),
    completedAt: null
  });

  return { success: true, chainId, questId: firstQuestId, step: 0, totalSteps: chain.questIds.length };
}

/**
 * Process a chain step completion - called when a chain quest is completed
 * If autoUnlock is true, automatically accepts the next quest in chain
 * @param {number} characterId
 * @param {string} chainId
 * @param {string} completedQuestId
 * @param {Object} [options={}] - options for accepting next quest
 * @returns {{ success: boolean, chainCompleted?, nextQuestId?, errorCode?, reason? }}
 */
function advanceChain(characterId, chainId, completedQuestId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHAIN_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const chain = chains.get(chainId);
  if (!chain) {
    return { success: false, reason: `Chain "${chainId}" not found`, errorCode: CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND };
  }

  const key = chainProgressKey(characterId, chainId);
  const progress = characterChainProgress.get(key);
  if (!progress) {
    return { success: false, reason: 'Character has not started this chain', errorCode: CHAIN_QUEST_RESULTS.NOT_IN_CHAIN };
  }

  if (progress.completedAt) {
    return { success: false, reason: 'Chain already completed', errorCode: CHAIN_QUEST_RESULTS.CHAIN_ALREADY_COMPLETE };
  }

  const completedStep = chain.questIds.indexOf(completedQuestId);
  if (completedStep === -1) {
    return { success: false, reason: `Quest "${completedQuestId}" is not part of this chain`, errorCode: CHAIN_QUEST_RESULTS.NOT_IN_CHAIN };
  }

  // Record completed step
  if (!progress.completedSteps.includes(completedStep)) {
    progress.completedSteps.push(completedStep);
  }
  progress.currentStep = completedStep + 1;

  emitEvent(CHAIN_QUEST_EVENTS.CHAIN_STEP_COMPLETED, {
    characterId, chainId, chainTitle: chain.title,
    completedStep, completedQuestId,
    totalSteps: chain.questIds.length
  });

  // Check if chain is complete
  if (progress.currentStep >= chain.questIds.length) {
    progress.completedAt = Date.now();
    emitEvent(CHAIN_QUEST_EVENTS.CHAIN_COMPLETED, {
      characterId, chainId, chainTitle: chain.title,
      totalSteps: chain.questIds.length
    });
    return { success: true, chainCompleted: true, nextQuestId: null };
  }

  // Unlock next quest
  const nextQuestId = chain.questIds[progress.currentStep];

  if (chain.autoUnlock) {
    const acceptResult = questAcceptanceService.acceptQuest(characterId, nextQuestId, options);
    if (acceptResult.success) {
      emitEvent(CHAIN_QUEST_EVENTS.CHAIN_STEP_UNLOCKED, {
        characterId, chainId, chainTitle: chain.title,
        nextStep: progress.currentStep, nextQuestId
      });
    }
  } else {
    emitEvent(CHAIN_QUEST_EVENTS.CHAIN_STEP_UNLOCKED, {
      characterId, chainId, chainTitle: chain.title,
      nextStep: progress.currentStep, nextQuestId
    });
  }

  return {
    success: true,
    chainCompleted: false,
    nextQuestId,
    currentStep: progress.currentStep,
    totalSteps: chain.questIds.length
  };
}

/**
 * Get chain progress for a character
 * @param {number} characterId
 * @param {string} chainId
 * @returns {{ success: boolean, progress?, errorCode? }}
 */
function getChainProgress(characterId, chainId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, reason: 'Invalid character ID', errorCode: CHAIN_QUEST_RESULTS.INVALID_CHARACTER };
  }

  const chain = chains.get(chainId);
  if (!chain) {
    return { success: false, reason: `Chain "${chainId}" not found`, errorCode: CHAIN_QUEST_RESULTS.CHAIN_NOT_FOUND };
  }

  const key = chainProgressKey(characterId, chainId);
  const progress = characterChainProgress.get(key);
  if (!progress) {
    return {
      success: true,
      progress: { started: false, currentStep: -1, completedSteps: [], totalSteps: chain.questIds.length, isComplete: false }
    };
  }

  return {
    success: true,
    progress: {
      started: true,
      chainId,
      currentStep: progress.currentStep,
      completedSteps: [...progress.completedSteps],
      totalSteps: chain.questIds.length,
      isComplete: !!progress.completedAt,
      startedAt: progress.startedAt,
      completedAt: progress.completedAt || null,
      currentQuestId: progress.completedAt ? null : (chain.questIds[progress.currentStep] || null)
    }
  };
}

/**
 * Check if a character has completed a chain
 * @param {number} characterId
 * @param {string} chainId
 * @returns {boolean}
 */
function hasCompletedChain(characterId, chainId) {
  if (!validateCharacterId(characterId)) return false;
  const key = chainProgressKey(characterId, chainId);
  const progress = characterChainProgress.get(key);
  return !!(progress && progress.completedAt);
}

/**
 * Reset all state (for testing)
 */
function reset() {
  chains.clear();
  characterChainProgress.clear();
  eventListeners.clear();
  chainIdCounter = 0;
}

module.exports = {
  // Constants
  CHAIN_QUEST_RESULTS,
  CHAIN_QUEST_EVENTS,

  // Events
  on,
  off,

  // Chain management
  createChain,
  getChain,
  getAllChains,

  // Character progress
  startChain,
  advanceChain,
  getChainProgress,
  hasCompletedChain,

  // Testing
  reset
};
