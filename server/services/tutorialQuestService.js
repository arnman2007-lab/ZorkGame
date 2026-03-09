/**
 * Tutorial Quest Service
 * Defines and registers a 5-step tutorial quest chain for new players.
 *
 * Steps:
 *   1. First Steps      - Explore the starting location
 *   2. Know Your Surroundings - Look around and examine something
 *   3. Gear Up          - Pick up your first item
 *   4. Brave the Wilds  - Defeat a training dummy (first combat)
 *   5. Ready for Adventure - Deliver report to the tutorial guide NPC
 */

const questService = require('./questService');

/**
 * Tutorial NPC IDs (placeholder values matching seeded data)
 */
const TUTORIAL_GUIDE_NPC_ID = 1;

/**
 * Ordered tutorial step definitions.
 * Each step references the previous step's registered questId as a prerequisite.
 */
const TUTORIAL_STEP_DEFINITIONS = [
  {
    title: 'Tutorial: First Steps',
    description: 'Welcome, adventurer! Begin your journey by exploring the starting area. Use the "look" command to observe your surroundings.',
    type: 'explore',
    objectives: [
      {
        type: 'explore',
        target: 'starting_town',
        required: 1,
        description: 'Visit the starting town and look around'
      }
    ],
    rewards: {
      experience: 50,
      currency: { copper: 10 },
      items: []
    },
    requirements: {
      minLevel: 1,
      prerequisiteQuests: []
    },
    giverNpcId: TUTORIAL_GUIDE_NPC_ID,
    completionNpcId: TUTORIAL_GUIDE_NPC_ID,
    repeatable: false,
    sortOrder: 1
  },
  {
    title: 'Tutorial: Know Your Surroundings',
    description: 'Use the "examine" command on an object or NPC nearby to learn more about the world around you.',
    type: 'explore',
    objectives: [
      {
        type: 'explore',
        target: 'examine_object',
        required: 1,
        description: 'Examine any object or NPC using the examine command'
      }
    ],
    rewards: {
      experience: 75,
      currency: { copper: 15 },
      items: []
    },
    requirements: {
      minLevel: 1,
      prerequisiteQuests: [] // filled in after step 1 is registered
    },
    giverNpcId: TUTORIAL_GUIDE_NPC_ID,
    completionNpcId: TUTORIAL_GUIDE_NPC_ID,
    repeatable: false,
    sortOrder: 2
  },
  {
    title: 'Tutorial: Gear Up',
    description: 'Every adventurer needs equipment. Pick up the wooden sword left near the training post.',
    type: 'collect',
    objectives: [
      {
        type: 'collect',
        target: 'wooden_sword',
        required: 1,
        description: 'Pick up the wooden sword'
      }
    ],
    rewards: {
      experience: 100,
      currency: { copper: 20 },
      items: []
    },
    requirements: {
      minLevel: 1,
      prerequisiteQuests: [] // filled in after step 2 is registered
    },
    giverNpcId: TUTORIAL_GUIDE_NPC_ID,
    completionNpcId: TUTORIAL_GUIDE_NPC_ID,
    repeatable: false,
    sortOrder: 3
  },
  {
    title: 'Tutorial: Brave the Wilds',
    description: 'Test your combat skills against the training dummy in the practice yard. Use the "attack" command to strike.',
    type: 'kill',
    objectives: [
      {
        type: 'kill',
        target: 'training_dummy',
        required: 1,
        description: 'Defeat the training dummy in the practice yard'
      }
    ],
    rewards: {
      experience: 150,
      currency: { copper: 30 },
      items: []
    },
    requirements: {
      minLevel: 1,
      prerequisiteQuests: [] // filled in after step 3 is registered
    },
    giverNpcId: TUTORIAL_GUIDE_NPC_ID,
    completionNpcId: TUTORIAL_GUIDE_NPC_ID,
    repeatable: false,
    sortOrder: 4
  },
  {
    title: 'Tutorial: Ready for Adventure',
    description: 'Return to the Tutorial Guide and report your progress. You have mastered the basics and are ready to explore the world!',
    type: 'deliver',
    objectives: [
      {
        type: 'deliver',
        target: 'tutorial_report',
        required: 1,
        description: 'Deliver your progress report to the Tutorial Guide'
      }
    ],
    rewards: {
      experience: 250,
      currency: { copper: 50, silver: 1 },
      items: []
    },
    requirements: {
      minLevel: 1,
      prerequisiteQuests: [] // filled in after step 4 is registered
    },
    giverNpcId: TUTORIAL_GUIDE_NPC_ID,
    completionNpcId: TUTORIAL_GUIDE_NPC_ID,
    repeatable: false,
    sortOrder: 5
  }
];

/**
 * Registered tutorial quest IDs in order [step1Id, step2Id, ...]
 * Populated after initializeTutorialChain() is called.
 * @type {string[]}
 */
let registeredStepIds = [];

/**
 * Register the tutorial quest chain with the quest service.
 * Each step is registered in order so that prerequisiteQuests can reference the previous step's ID.
 *
 * @returns {{ success: boolean, stepIds: string[], error?: string }}
 */
function initializeTutorialChain() {
  registeredStepIds = [];

  for (let i = 0; i < TUTORIAL_STEP_DEFINITIONS.length; i++) {
    // Clone the definition to avoid mutating the template
    const def = JSON.parse(JSON.stringify(TUTORIAL_STEP_DEFINITIONS[i]));

    // Wire prerequisite: step N requires step N-1 to be complete
    if (i > 0 && registeredStepIds.length >= i) {
      def.requirements.prerequisiteQuests = [registeredStepIds[i - 1]];
    }

    const result = questService.addQuest(def);
    if (!result.success) {
      return { success: false, stepIds: registeredStepIds, error: `Failed to register step ${i + 1}: ${result.error}` };
    }

    registeredStepIds.push(result.questId);
  }

  return { success: true, stepIds: [...registeredStepIds] };
}

/**
 * Get all registered tutorial step IDs in order.
 * Returns empty array if chain has not been initialized.
 * @returns {string[]}
 */
function getTutorialStepIds() {
  return [...registeredStepIds];
}

/**
 * Get the tutorial step definitions (read-only templates, without dynamic IDs).
 * Useful for inspection/testing.
 * @returns {Object[]}
 */
function getTutorialStepDefinitions() {
  return TUTORIAL_STEP_DEFINITIONS.map(d => ({ ...d }));
}

/**
 * Get all registered tutorial quest objects from the quest service.
 * @returns {{ success: boolean, steps: Object[], error?: string }}
 */
function getTutorialSteps() {
  if (registeredStepIds.length === 0) {
    return { success: false, steps: [], error: 'Tutorial chain not initialized' };
  }

  const steps = [];
  for (const id of registeredStepIds) {
    const result = questService.getQuestById(id);
    if (!result.success) {
      return { success: false, steps, error: `Quest step not found: ${id}` };
    }
    steps.push(result.quest);
  }

  return { success: true, steps };
}

/**
 * Check if a character has completed the entire tutorial chain.
 * @param {string[]} completedQuestIds - list of quest IDs the character has completed
 * @returns {boolean}
 */
function isTutorialComplete(completedQuestIds) {
  if (registeredStepIds.length === 0) return false;
  const completed = new Set(completedQuestIds);
  return registeredStepIds.every(id => completed.has(id));
}

/**
 * Get the next tutorial step available to a character.
 * @param {string[]} completedQuestIds
 * @returns {{ stepId: string|null, stepNumber: number|null, quest: Object|null }}
 */
function getNextTutorialStep(completedQuestIds) {
  if (registeredStepIds.length === 0) {
    return { stepId: null, stepNumber: null, quest: null };
  }

  const completed = new Set(completedQuestIds);
  for (let i = 0; i < registeredStepIds.length; i++) {
    if (!completed.has(registeredStepIds[i])) {
      const result = questService.getQuestById(registeredStepIds[i]);
      return {
        stepId: registeredStepIds[i],
        stepNumber: i + 1,
        quest: result.success ? result.quest : null
      };
    }
  }

  return { stepId: null, stepNumber: null, quest: null };
}

/**
 * Reset tutorial state (for testing)
 */
function reset() {
  registeredStepIds = [];
}

module.exports = {
  TUTORIAL_GUIDE_NPC_ID,
  initializeTutorialChain,
  getTutorialStepIds,
  getTutorialStepDefinitions,
  getTutorialSteps,
  isTutorialComplete,
  getNextTutorialStep,
  reset
};
