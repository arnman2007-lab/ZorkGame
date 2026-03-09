/**
 * Tutorial Progress Tracking Service
 *
 * Provides a unified progress summary for a character's tutorial state.
 * Tracks per-character step completions in memory and computes summary metrics.
 *
 * Metrics returned by getProgress():
 *   - totalSteps         : total number of tutorial steps
 *   - stepsCompleted     : how many steps the character has completed
 *   - percentComplete    : 0-100 integer percentage
 *   - isComplete         : true when all steps done
 *   - currentStep        : next step number (1-based), or null when complete
 *   - currentStepTitle   : title of the next step, or null when complete
 *   - steps              : per-step status array
 *   - rewardClaimed      : whether the completion reward has been claimed
 */

const tutorialQuestService = require('./tutorialQuestService');
const tutorialCompletionRewardService = require('./tutorialCompletionRewardService');

// ==========================================
// State
// ==========================================

/**
 * Map of characterId -> Set<questId> for completed tutorial steps.
 * @type {Map<number, Set<string>>}
 */
let characterProgress = new Map();

// ==========================================
// Helpers
// ==========================================

/**
 * Validate that characterId is a positive integer.
 * @param {number} characterId
 * @returns {boolean}
 */
function isValidCharacterId(characterId) {
  return (
    characterId !== null &&
    characterId !== undefined &&
    typeof characterId === 'number' &&
    Number.isInteger(characterId) &&
    characterId > 0
  );
}

/**
 * Get the set of completed step quest IDs for a character.
 * Returns an empty Set if the character has no recorded progress.
 * @param {number} characterId
 * @returns {Set<string>}
 */
function getCompletedStepsForCharacter(characterId) {
  return characterProgress.get(characterId) || new Set();
}

// ==========================================
// Core Functions
// ==========================================

/**
 * Record that a character has completed a specific tutorial step.
 *
 * @param {number} characterId
 * @param {string} questId - the quest ID of the completed step
 * @returns {{ success: boolean, error?: string, characterId?: number, questId?: string }}
 */
function recordStepComplete(characterId, questId) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: 'Invalid characterId' };
  }
  if (!questId || typeof questId !== 'string' || questId.trim() === '') {
    return { success: false, error: 'Invalid questId' };
  }

  const stepIds = tutorialQuestService.getTutorialStepIds();
  if (stepIds.length === 0) {
    return { success: false, error: 'Tutorial chain not initialized' };
  }
  if (!stepIds.includes(questId)) {
    return { success: false, error: `questId "${questId}" is not a tutorial step` };
  }

  if (!characterProgress.has(characterId)) {
    characterProgress.set(characterId, new Set());
  }
  characterProgress.get(characterId).add(questId);

  return { success: true, characterId, questId };
}

/**
 * Get a full tutorial progress summary for a character.
 *
 * Optionally accepts an explicit list of completedQuestIds (e.g. loaded from DB).
 * If not provided, uses the in-memory recorded progress.
 *
 * @param {number} characterId
 * @param {Object} [options]
 * @param {string[]} [options.completedQuestIds] - override: quest IDs already completed (from DB)
 * @returns {{ success: boolean, progress?: Object, error?: string }}
 */
function getProgress(characterId, options = {}) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: 'Invalid characterId' };
  }

  const stepIds = tutorialQuestService.getTutorialStepIds();
  if (stepIds.length === 0) {
    return { success: false, error: 'Tutorial chain not initialized' };
  }

  // Resolve completed quest IDs: prefer explicit override, else in-memory
  let completedSet;
  if (options.completedQuestIds !== undefined) {
    if (!Array.isArray(options.completedQuestIds)) {
      return { success: false, error: 'completedQuestIds must be an array' };
    }
    completedSet = new Set(options.completedQuestIds);
    // Merge into in-memory store so subsequent calls without override reflect DB state
    if (!characterProgress.has(characterId)) {
      characterProgress.set(characterId, new Set());
    }
    for (const id of options.completedQuestIds) {
      if (stepIds.includes(id)) {
        characterProgress.get(characterId).add(id);
      }
    }
  } else {
    completedSet = getCompletedStepsForCharacter(characterId);
  }

  const totalSteps = stepIds.length;
  let stepsCompleted = 0;
  const stepsDetail = [];
  let firstIncompleteIndex = null;

  const stepsResult = tutorialQuestService.getTutorialSteps();

  for (let i = 0; i < stepIds.length; i++) {
    const id = stepIds[i];
    const done = completedSet.has(id);
    if (done) stepsCompleted++;
    else if (firstIncompleteIndex === null) firstIncompleteIndex = i;

    const questObj = stepsResult.success ? stepsResult.steps[i] : null;
    stepsDetail.push({
      stepNumber: i + 1,
      questId: id,
      title: questObj ? questObj.title : null,
      completed: done
    });
  }

  const isComplete = stepsCompleted === totalSteps;
  const percentComplete = totalSteps > 0 ? Math.round((stepsCompleted / totalSteps) * 100) : 0;

  let currentStep = null;
  let currentStepTitle = null;
  if (!isComplete && firstIncompleteIndex !== null) {
    currentStep = firstIncompleteIndex + 1;
    currentStepTitle = stepsDetail[firstIncompleteIndex].title;
  }

  const rewardClaimed = tutorialCompletionRewardService.hasClaimedReward(characterId);

  return {
    success: true,
    progress: {
      characterId,
      totalSteps,
      stepsCompleted,
      percentComplete,
      isComplete,
      currentStep,
      currentStepTitle,
      steps: stepsDetail,
      rewardClaimed
    }
  };
}

/**
 * Check whether a character has completed the full tutorial.
 *
 * @param {number} characterId
 * @param {Object} [options]
 * @param {string[]} [options.completedQuestIds]
 * @returns {boolean}
 */
function isTutorialComplete(characterId, options = {}) {
  if (!isValidCharacterId(characterId)) return false;

  const completedQuestIds = options.completedQuestIds !== undefined
    ? options.completedQuestIds
    : Array.from(getCompletedStepsForCharacter(characterId));

  return tutorialQuestService.isTutorialComplete(completedQuestIds);
}

/**
 * Get a human-readable progress summary string.
 *
 * @param {number} characterId
 * @param {Object} [options]
 * @param {string[]} [options.completedQuestIds]
 * @returns {string}
 */
function formatProgress(characterId, options = {}) {
  const result = getProgress(characterId, options);
  if (!result.success) return `Tutorial progress unavailable: ${result.error}`;

  const p = result.progress;
  if (p.isComplete) {
    const claimed = p.rewardClaimed ? ' (reward claimed)' : ' (reward not yet claimed)';
    return `Tutorial Complete! ${p.stepsCompleted}/${p.totalSteps} steps done${claimed}`;
  }
  const nextTitle = p.currentStepTitle ? ` - Next: ${p.currentStepTitle}` : '';
  return `Tutorial Progress: ${p.stepsCompleted}/${p.totalSteps} steps (${p.percentComplete}%)${nextTitle}`;
}

/**
 * Reset all tracked progress (for testing).
 */
function reset() {
  characterProgress = new Map();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  recordStepComplete,
  getProgress,
  isTutorialComplete,
  formatProgress,
  reset
};
