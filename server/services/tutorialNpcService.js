/**
 * Tutorial NPC Service
 * Creates and manages the Tutorial Guide NPC's dialogue trees.
 * Provides step-by-step guided instructions for new players.
 *
 * Each tutorial step has its own dialogue tree so the NPC can give
 * context-appropriate guidance based on the player's current progress.
 */

const npcDialogueService = require('./npcDialogueService');
const { TUTORIAL_GUIDE_NPC_ID } = require('./tutorialQuestService');

/**
 * Dialogue IDs registered for each tutorial step (index 0 = step 1).
 * Populated after initializeTutorialNpcDialogues() is called.
 * @type {string[]}
 */
let stepDialogueIds = [];

/**
 * Dialogue ID for the post-tutorial completion dialogue.
 * @type {string|null}
 */
let completionDialogueId = null;

/**
 * Dialogue ID for the initial greeting (before any tutorial steps accepted).
 * @type {string|null}
 */
let greetingDialogueId = null;

// ==========================================
// Dialogue tree definitions per step
// ==========================================

function buildGreetingDialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'greet_root',
    nodes: [
      {
        id: 'greet_root',
        text: 'Greetings, adventurer! I am the Tutorial Guide. I will teach you the basics of survival in this world. Speak to me whenever you need guidance.',
        choices: [
          { id: 'ask_help', text: 'What should I do first?', nextNodeId: 'greet_advice' },
          { id: 'farewell', text: 'I will return later.', nextNodeId: null }
        ]
      },
      {
        id: 'greet_advice',
        text: 'Start by exploring the starting town. Type "look" to observe your surroundings. Each room contains clues about the world. Find me again when you are ready for your first task!',
        choices: [
          { id: 'understood', text: 'I understand. I will look around.', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildStep1Dialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'step1_root',
    nodes: [
      {
        id: 'step1_root',
        text: 'Welcome, adventurer! Your first task is to explore the starting area. Type "look" to observe your surroundings and learn about the world around you.',
        choices: [
          { id: 'how_look', text: 'How do I use the look command?', nextNodeId: 'step1_look_help' },
          { id: 'ready', text: 'I am ready to begin!', nextNodeId: 'step1_encourage' }
        ]
      },
      {
        id: 'step1_look_help',
        text: 'Simply type "look" and press Enter. You will see the room title, a description, visible exits, items on the ground, and other players or NPCs nearby.',
        choices: [
          { id: 'got_it', text: 'Got it! I will try it now.', nextNodeId: null }
        ]
      },
      {
        id: 'step1_encourage',
        text: 'Excellent spirit! Explore the starting town and use the "look" command. The world is vast — every location has its own story. Return to me when you have looked around!',
        choices: [
          { id: 'begin', text: 'I will go explore now!', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildStep2Dialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'step2_root',
    nodes: [
      {
        id: 'step2_root',
        text: 'Well done on your first steps! Now, use the "examine" command to inspect objects or NPCs around you. You can learn a great deal by looking closely.',
        choices: [
          { id: 'how_examine', text: 'How does examine work?', nextNodeId: 'step2_examine_help' },
          { id: 'on_it', text: 'I will try examining something now.', nextNodeId: 'step2_tip' }
        ]
      },
      {
        id: 'step2_examine_help',
        text: 'Type "examine <target>" — for example, "examine barrel" or "examine innkeeper". Each object or NPC has unique details that may be important for quests or crafting.',
        choices: [
          { id: 'helpful', text: 'That is helpful, thank you!', nextNodeId: null }
        ]
      },
      {
        id: 'step2_tip',
        text: 'Try examining me! Type "examine tutorial guide". Examining NPCs can reveal information about their role, quests, and wares.',
        choices: [
          { id: 'will_do', text: 'I will try that right now!', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildStep3Dialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'step3_root',
    nodes: [
      {
        id: 'step3_root',
        text: 'An adventurer without equipment is in grave danger! A wooden sword has been left near the training post. Use the "take" command to pick it up.',
        choices: [
          { id: 'how_take', text: 'How do I pick up items?', nextNodeId: 'step3_take_help' },
          { id: 'find_sword', text: 'Where is the training post?', nextNodeId: 'step3_location' }
        ]
      },
      {
        id: 'step3_take_help',
        text: 'Type "take <item name>" to pick up items. For example, type "take wooden sword". Items you take go into your inventory. Type "inventory" to see what you are carrying.',
        choices: [
          { id: 'clear', text: 'Clear! I will go find the sword.', nextNodeId: null }
        ]
      },
      {
        id: 'step3_location',
        text: 'The training post is in the practice yard, just east of the town square. Head east and look for the wooden sword on the ground near the post.',
        choices: [
          { id: 'on_my_way', text: 'On my way!', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildStep4Dialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'step4_root',
    nodes: [
      {
        id: 'step4_root',
        text: 'Now for combat training! The practice yard has a training dummy waiting for you. Use the "attack" command to engage it in battle.',
        choices: [
          { id: 'how_attack', text: 'How does combat work?', nextNodeId: 'step4_combat_help' },
          { id: 'nervous', text: 'What if I lose?', nextNodeId: 'step4_reassure' }
        ]
      },
      {
        id: 'step4_combat_help',
        text: 'Type "attack <target>" to start combat. Once in combat, you take turns. You can "attack" to strike, "defend" to reduce incoming damage, "flee" to escape, or use special abilities if your class has them.',
        choices: [
          { id: 'understood', text: 'I think I understand. Let me try!', nextNodeId: null }
        ]
      },
      {
        id: 'step4_reassure',
        text: 'Fear not! The training dummy cannot truly harm you, and even if you fall in battle, you will respawn safely. Combat experience is the best teacher. Now go practice!',
        choices: [
          { id: 'brave_now', text: 'You have inspired me. I will fight!', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildStep5Dialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'step5_root',
    nodes: [
      {
        id: 'step5_root',
        text: 'You have come far, adventurer! Return your progress report to me and we will mark your tutorial complete. You have proven yourself ready for the wider world!',
        choices: [
          { id: 'deliver_report', text: 'Here is my progress report.', nextNodeId: 'step5_complete' },
          { id: 'recap', text: 'Can you recap what I have learned?', nextNodeId: 'step5_recap' }
        ]
      },
      {
        id: 'step5_recap',
        text: 'You have mastered: the "look" command to observe locations, "examine" to inspect objects and NPCs, "take" to collect items, and combat using "attack", "defend", and "flee". An excellent foundation!',
        choices: [
          { id: 'now_deliver', text: 'Here is my progress report.', nextNodeId: 'step5_complete' }
        ]
      },
      {
        id: 'step5_complete',
        text: 'Magnificent! You have completed the tutorial. Your adventure truly begins now. The world is vast — explore every corner, battle every foe, and may fortune guide your path!',
        choices: [
          { id: 'farewell_final', text: 'Thank you, Tutorial Guide. Farewell!', nextNodeId: null }
        ]
      }
    ]
  };
}

function buildCompletionDialogue() {
  return {
    npcId: TUTORIAL_GUIDE_NPC_ID,
    rootNodeId: 'done_root',
    nodes: [
      {
        id: 'done_root',
        text: 'Ah, a seasoned adventurer returns! You have completed the tutorial and proven yourself. If you ever need a reminder of the basic commands, I am always here.',
        choices: [
          { id: 'ask_commands', text: 'Remind me of the basic commands.', nextNodeId: 'done_commands' },
          { id: 'farewell', text: 'Just passing through. Farewell!', nextNodeId: null }
        ]
      },
      {
        id: 'done_commands',
        text: 'Of course! Key commands: "look" — observe your location. "examine <target>" — inspect objects/NPCs. "take/drop <item>" — manage items. "inventory" — view your pack. "attack <target>" — initiate combat. "skills" — view your abilities.',
        choices: [
          { id: 'thank_you', text: 'Thank you for the reminder!', nextNodeId: null }
        ]
      }
    ]
  };
}

// ==========================================
// Public API
// ==========================================

/**
 * Register all tutorial NPC dialogue trees with the dialogue service.
 * Must be called after tutorialQuestService.initializeTutorialChain().
 *
 * @returns {{ success: boolean, greetingDialogueId: string, stepDialogueIds: string[], completionDialogueId: string, error?: string }}
 */
function initializeTutorialNpcDialogues() {
  stepDialogueIds = [];
  greetingDialogueId = null;
  completionDialogueId = null;

  // Register greeting dialogue
  const greetResult = npcDialogueService.registerDialogue(buildGreetingDialogue());
  if (!greetResult.success) {
    return { success: false, greetingDialogueId: null, stepDialogueIds: [], completionDialogueId: null, error: `Failed to register greeting dialogue: ${greetResult.reason}` };
  }
  greetingDialogueId = greetResult.dialogue.id;

  // Register per-step dialogues
  const builders = [
    buildStep1Dialogue,
    buildStep2Dialogue,
    buildStep3Dialogue,
    buildStep4Dialogue,
    buildStep5Dialogue
  ];

  for (let i = 0; i < builders.length; i++) {
    const result = npcDialogueService.registerDialogue(builders[i]());
    if (!result.success) {
      return { success: false, greetingDialogueId, stepDialogueIds, completionDialogueId: null, error: `Failed to register step ${i + 1} dialogue: ${result.reason}` };
    }
    stepDialogueIds.push(result.dialogue.id);
  }

  // Register completion dialogue
  const completeResult = npcDialogueService.registerDialogue(buildCompletionDialogue());
  if (!completeResult.success) {
    return { success: false, greetingDialogueId, stepDialogueIds, completionDialogueId: null, error: `Failed to register completion dialogue: ${completeResult.reason}` };
  }
  completionDialogueId = completeResult.dialogue.id;

  return {
    success: true,
    greetingDialogueId,
    stepDialogueIds: [...stepDialogueIds],
    completionDialogueId
  };
}

/**
 * Get the appropriate dialogue ID for a player interacting with the tutorial NPC.
 * Selects dialogue based on how many tutorial steps the player has completed.
 *
 * @param {string[]} completedQuestIds - quest IDs the player has completed
 * @param {string[]} tutorialStepIds   - the registered tutorial step quest IDs in order
 * @returns {{ success: boolean, dialogueId?: string, phase?: string, error?: string }}
 *   phase: 'greeting' | 'step_1'..'step_5' | 'complete'
 */
function getDialogueForPlayer(completedQuestIds, tutorialStepIds) {
  if (stepDialogueIds.length === 0) {
    return { success: false, error: 'Tutorial NPC dialogues not initialized' };
  }

  const completed = new Set(completedQuestIds);

  // All steps complete → completion dialogue
  if (tutorialStepIds.length > 0 && tutorialStepIds.every(id => completed.has(id))) {
    return { success: true, dialogueId: completionDialogueId, phase: 'complete' };
  }

  // Find the first incomplete step
  for (let i = 0; i < tutorialStepIds.length; i++) {
    if (!completed.has(tutorialStepIds[i])) {
      return {
        success: true,
        dialogueId: stepDialogueIds[i],
        phase: `step_${i + 1}`
      };
    }
  }

  // No tutorial step IDs provided — show greeting
  return { success: true, dialogueId: greetingDialogueId, phase: 'greeting' };
}

/**
 * Get the greeting dialogue ID (used before the tutorial chain starts).
 * @returns {string|null}
 */
function getGreetingDialogueId() {
  return greetingDialogueId;
}

/**
 * Get all registered step dialogue IDs in order.
 * @returns {string[]}
 */
function getStepDialogueIds() {
  return [...stepDialogueIds];
}

/**
 * Get the completion dialogue ID.
 * @returns {string|null}
 */
function getCompletionDialogueId() {
  return completionDialogueId;
}

/**
 * Check whether dialogues have been initialized.
 * @returns {boolean}
 */
function isInitialized() {
  return stepDialogueIds.length > 0;
}

/**
 * Reset state (for testing).
 */
function reset() {
  stepDialogueIds = [];
  greetingDialogueId = null;
  completionDialogueId = null;
}

module.exports = {
  TUTORIAL_GUIDE_NPC_ID,
  initializeTutorialNpcDialogues,
  getDialogueForPlayer,
  getGreetingDialogueId,
  getStepDialogueIds,
  getCompletionDialogueId,
  isInitialized,
  reset
};
