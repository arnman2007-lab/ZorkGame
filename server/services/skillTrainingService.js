/**
 * Skill Training Service
 * Handles NPCs teaching skills to players
 * Manages training costs, requirements, and skill level advancement through training
 */

const skillExperienceService = require('./skillExperienceService');

// ============================================
// Constants
// ============================================

// Training result codes
const TRAINING_RESULTS = {
  SUCCESS: 'success',
  NPC_NOT_FOUND: 'npc_not_found',
  NOT_A_TRAINER: 'not_a_trainer',
  SKILL_NOT_TAUGHT: 'skill_not_taught',
  INSUFFICIENT_FUNDS: 'insufficient_funds',
  SKILL_TOO_HIGH: 'skill_too_high',
  SKILL_AT_MAX: 'skill_at_max',
  LEVEL_TOO_LOW: 'level_too_low',
  INVALID_CHARACTER: 'invalid_character',
  INVALID_SKILL: 'invalid_skill',
  REPUTATION_TOO_LOW: 'reputation_too_low',
  TRAINER_BUSY: 'trainer_busy',
  COOLDOWN_ACTIVE: 'cooldown_active'
};

// Training events
const TRAINING_EVENTS = {
  TRAINING_STARTED: 'training_started',
  TRAINING_COMPLETED: 'training_completed',
  TRAINING_FAILED: 'training_failed',
  SKILL_LEARNED: 'skill_learned',
  SKILL_IMPROVED: 'skill_improved'
};

// Trainer types
const TRAINER_TYPES = {
  BASIC: 'basic',       // Can train skills up to Apprentice (level 25)
  ADVANCED: 'advanced', // Can train skills up to Expert (level 75)
  MASTER: 'master',     // Can train skills up to Master (level 100)
  SPECIALIZED: 'specialized' // Only trains specific skills but to higher levels
};

// ============================================
// In-Memory Storage
// ============================================

/**
 * Loaded trainers from NPC data
 * Map<npcId, trainerData>
 * @type {Map<number, Object>}
 */
const trainers = new Map();

/**
 * Training cooldowns per character
 * Map<characterId, Map<skillName, lastTrainedTimestamp>>
 * @type {Map<number, Map<string, number>>}
 */
const trainingCooldowns = new Map();

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

// ============================================
// Configuration
// ============================================

let config = {
  // Base cost per skill level (copper)
  baseCostPerLevel: 100,
  // Cost multiplier per trainer tier
  costMultiplier: {
    basic: 1.0,
    advanced: 1.5,
    master: 2.0,
    specialized: 1.25
  },
  // Maximum level each trainer type can teach to
  maxLevelByType: {
    basic: 25,
    advanced: 75,
    master: 100,
    specialized: 50
  },
  // Cooldown between training sessions (milliseconds)
  trainingCooldown: 60000, // 1 minute
  // Whether to enable training cooldowns
  enableCooldowns: true,
  // Base experience gained from training
  baseTrainingExp: 50,
  // Discount for training skills you already have some progress in
  existingSkillDiscount: 0.1 // 10% discount
};

/**
 * Configure the skill training service
 * @param {Object} options - Configuration options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

// ============================================
// Event System
// ============================================

/**
 * Emit a training event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[SkillTraining] Event listener error:`, error);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

// ============================================
// Trainer Data Structure
// ============================================

/**
 * Create default trainer data structure
 * @param {Object} options - Trainer options
 * @returns {Object} Trainer data
 */
function createTrainerData(options = {}) {
  return {
    isTrainer: true,
    trainerName: options.trainerName || null,
    trainerType: options.trainerType || TRAINER_TYPES.BASIC,
    skills: options.skills || [],  // Array of skill training entries
    greeting: options.greeting || "Greetings, adventurer. I can teach you a thing or two.",
    busyMessage: options.busyMessage || "I'm occupied at the moment. Please wait.",
    requiresReputation: options.requiresReputation || 0,
    isAvailable: options.isAvailable !== false // Default to true
  };
}

/**
 * Create a skill training entry
 * @param {string} skillName - Skill name
 * @param {Object} options - Skill training options
 * @returns {Object} Skill training entry
 */
function createSkillTrainingEntry(skillName, options = {}) {
  return {
    skillName: skillName.toLowerCase().trim(),
    maxLevel: options.maxLevel || null, // null = use trainer type default
    baseCost: options.baseCost || null, // null = use calculated cost
    costPerLevel: options.costPerLevel || null, // null = use config default
    minCharacterLevel: options.minCharacterLevel || 1,
    requiresSkillLevel: options.requiresSkillLevel || 0, // Must have at least this level to train further
    expPerTraining: options.expPerTraining || null, // null = use config default
    description: options.description || null
  };
}

// ============================================
// Trainer Management
// ============================================

/**
 * Load trainer data from NPC's dialogue_json or a dedicated training_json field
 * @param {number} npcId - NPC ID
 * @param {Object|string} trainerData - Trainer data (from JSON)
 * @returns {Object} Result with loaded trainer
 */
function loadTrainer(npcId, trainerData) {
  if (!npcId || typeof npcId !== 'number') {
    return {
      success: false,
      error: 'Invalid NPC ID',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND
    };
  }

  let data;
  if (typeof trainerData === 'string') {
    try {
      data = JSON.parse(trainerData);
    } catch (e) {
      return {
        success: false,
        error: 'Invalid trainer data JSON',
        errorCode: TRAINING_RESULTS.NOT_A_TRAINER
      };
    }
  } else if (trainerData && typeof trainerData === 'object') {
    data = trainerData;
  } else {
    return {
      success: false,
      error: 'NPC is not a trainer',
      errorCode: TRAINING_RESULTS.NOT_A_TRAINER
    };
  }

  // Check if this is trainer data
  if (!data.isTrainer && !data.skills) {
    return {
      success: false,
      error: 'NPC is not a trainer',
      errorCode: TRAINING_RESULTS.NOT_A_TRAINER
    };
  }

  // Normalize trainer data
  const normalizedData = {
    ...createTrainerData(),
    ...data,
    skills: (data.skills || []).map(skill => {
      if (typeof skill === 'string') {
        return createSkillTrainingEntry(skill);
      }
      return {
        ...createSkillTrainingEntry(skill.skillName || skill.skill || skill.name),
        ...skill,
        skillName: (skill.skillName || skill.skill || skill.name || '').toLowerCase().trim()
      };
    })
  };

  trainers.set(npcId, normalizedData);

  return {
    success: true,
    npcId,
    trainer: normalizedData,
    skillCount: normalizedData.skills.length
  };
}

/**
 * Get trainer data for an NPC
 * @param {number} npcId - NPC ID
 * @returns {Object|null} Trainer data or null
 */
function getTrainer(npcId) {
  return trainers.get(npcId) || null;
}

/**
 * Check if an NPC is a trainer
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if NPC is a trainer
 */
function isTrainer(npcId) {
  const trainer = trainers.get(npcId);
  return trainer !== null && trainer !== undefined && trainer.isTrainer === true;
}

/**
 * Check if trainer is available
 * @param {number} npcId - NPC ID
 * @returns {Object} { available, reason }
 */
function isTrainerAvailable(npcId) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return { available: false, reason: 'Trainer not found' };
  }

  if (!trainer.isTrainer) {
    return { available: false, reason: 'NPC is not a trainer' };
  }

  if (!trainer.isAvailable) {
    return { available: false, reason: trainer.busyMessage || 'Trainer is busy' };
  }

  return { available: true, reason: null };
}

/**
 * Get list of skills a trainer can teach
 * @param {number} npcId - NPC ID
 * @returns {Object} Result with skills list
 */
function getTrainableSkills(npcId) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND,
      skills: []
    };
  }

  if (!trainer.isTrainer) {
    return {
      success: false,
      error: 'NPC is not a trainer',
      errorCode: TRAINING_RESULTS.NOT_A_TRAINER,
      skills: []
    };
  }

  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;

  const skills = trainer.skills.map(skill => {
    const skillInfo = skillExperienceService.getSkillInfo(skill.skillName);
    const maxLevel = skill.maxLevel || trainerMaxLevel;

    return {
      skillName: skill.skillName,
      displayName: skillInfo?.displayName || skill.skillName,
      category: skillInfo?.category || 'utility',
      maxLevel,
      minCharacterLevel: skill.minCharacterLevel || 1,
      requiresSkillLevel: skill.requiresSkillLevel || 0,
      description: skill.description || `Training in ${skillInfo?.displayName || skill.skillName}`
    };
  });

  return {
    success: true,
    npcId,
    trainerName: trainer.trainerName,
    trainerType: trainer.trainerType,
    skills,
    greeting: trainer.greeting
  };
}

/**
 * Check if a trainer teaches a specific skill
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @returns {Object} Result with skill info
 */
function teachesSkill(npcId, skillName) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND,
      teaches: false
    };
  }

  const normalizedName = skillName.toLowerCase().trim();
  const skillEntry = trainer.skills.find(s => s.skillName === normalizedName);

  if (!skillEntry) {
    return {
      success: true,
      npcId,
      skillName: normalizedName,
      teaches: false
    };
  }

  const skillInfo = skillExperienceService.getSkillInfo(normalizedName);
  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;

  return {
    success: true,
    npcId,
    skillName: normalizedName,
    teaches: true,
    displayName: skillInfo?.displayName || normalizedName,
    maxLevel: skillEntry.maxLevel || trainerMaxLevel,
    minCharacterLevel: skillEntry.minCharacterLevel || 1,
    requiresSkillLevel: skillEntry.requiresSkillLevel || 0
  };
}

// ============================================
// Training Cost Calculation
// ============================================

/**
 * Calculate training cost for a skill
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {number} currentLevel - Character's current skill level
 * @param {number} targetLevel - Target skill level (default: currentLevel + 1)
 * @returns {Object} Cost calculation result
 */
function calculateTrainingCost(npcId, skillName, currentLevel, targetLevel = null) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND
    };
  }

  const normalizedName = skillName.toLowerCase().trim();
  const skillEntry = trainer.skills.find(s => s.skillName === normalizedName);

  if (!skillEntry) {
    return {
      success: false,
      error: 'Trainer does not teach this skill',
      errorCode: TRAINING_RESULTS.SKILL_NOT_TAUGHT
    };
  }

  // Default target is next level
  const target = targetLevel || (currentLevel + 1);

  // Get max level for this trainer/skill
  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;
  const maxLevel = skillEntry.maxLevel || trainerMaxLevel;

  if (currentLevel >= maxLevel) {
    return {
      success: false,
      error: `Cannot train ${skillExperienceService.getSkillInfo(normalizedName)?.displayName || normalizedName} beyond level ${maxLevel} with this trainer`,
      errorCode: TRAINING_RESULTS.SKILL_TOO_HIGH,
      currentLevel,
      maxLevel
    };
  }

  if (currentLevel >= skillExperienceService.EXP_CURVE.maxLevel) {
    return {
      success: false,
      error: 'Skill is already at maximum level',
      errorCode: TRAINING_RESULTS.SKILL_AT_MAX,
      currentLevel
    };
  }

  // Calculate base cost
  const costPerLevel = skillEntry.costPerLevel || config.baseCostPerLevel;
  const typeMultiplier = config.costMultiplier[trainer.trainerType] || 1.0;

  // Cost scales with level: higher levels cost more
  // Formula: baseCost * level * typeMultiplier
  let baseCost = skillEntry.baseCost || 0;
  let levelCost = costPerLevel * target * typeMultiplier;

  // Apply discount for existing skill progress
  if (currentLevel > 0) {
    levelCost = Math.floor(levelCost * (1 - config.existingSkillDiscount));
  }

  const totalCost = Math.floor(baseCost + levelCost);

  return {
    success: true,
    npcId,
    skillName: normalizedName,
    displayName: skillExperienceService.getSkillInfo(normalizedName)?.displayName || normalizedName,
    currentLevel,
    targetLevel: Math.min(target, maxLevel),
    maxLevel,
    baseCost,
    levelCost: Math.floor(levelCost),
    totalCost,
    typeMultiplier,
    hasDiscount: currentLevel > 0
  };
}

/**
 * Calculate cost to train from current level to a target level
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {number} currentLevel - Current skill level
 * @param {number} targetLevel - Target skill level
 * @returns {Object} Total cost to reach target level
 */
function calculateBulkTrainingCost(npcId, skillName, currentLevel, targetLevel) {
  if (targetLevel <= currentLevel) {
    return {
      success: false,
      error: 'Target level must be higher than current level',
      totalCost: 0
    };
  }

  let totalCost = 0;
  const levelCosts = [];

  for (let level = currentLevel; level < targetLevel; level++) {
    const result = calculateTrainingCost(npcId, skillName, level, level + 1);

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        errorCode: result.errorCode,
        reachableLevel: level,
        totalCostToReachable: totalCost
      };
    }

    totalCost += result.totalCost;
    levelCosts.push({
      level: level + 1,
      cost: result.totalCost
    });
  }

  return {
    success: true,
    npcId,
    skillName,
    currentLevel,
    targetLevel,
    totalCost,
    levelCosts,
    levelsToTrain: targetLevel - currentLevel
  };
}

// ============================================
// Training Execution
// ============================================

/**
 * Check training cooldown for a character and skill
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 * @returns {Object} Cooldown status
 */
function checkCooldown(characterId, skillName) {
  if (!config.enableCooldowns) {
    return { onCooldown: false, remainingTime: 0 };
  }

  const characterCooldowns = trainingCooldowns.get(characterId);
  if (!characterCooldowns) {
    return { onCooldown: false, remainingTime: 0 };
  }

  const normalizedName = skillName.toLowerCase().trim();
  const lastTrained = characterCooldowns.get(normalizedName);

  if (!lastTrained) {
    return { onCooldown: false, remainingTime: 0 };
  }

  const elapsed = Date.now() - lastTrained;
  const remaining = config.trainingCooldown - elapsed;

  if (remaining <= 0) {
    characterCooldowns.delete(normalizedName);
    return { onCooldown: false, remainingTime: 0 };
  }

  return {
    onCooldown: true,
    remainingTime: remaining,
    remainingSeconds: Math.ceil(remaining / 1000)
  };
}

/**
 * Set training cooldown for a character and skill
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name
 */
function setCooldown(characterId, skillName) {
  if (!config.enableCooldowns) return;

  if (!trainingCooldowns.has(characterId)) {
    trainingCooldowns.set(characterId, new Map());
  }

  const normalizedName = skillName.toLowerCase().trim();
  trainingCooldowns.get(characterId).set(normalizedName, Date.now());
}

/**
 * Clear training cooldown for a character and skill
 * @param {number} characterId - Character ID
 * @param {string} skillName - Skill name (optional - clears all if not provided)
 */
function clearCooldown(characterId, skillName = null) {
  if (!trainingCooldowns.has(characterId)) return;

  if (skillName) {
    trainingCooldowns.get(characterId).delete(skillName.toLowerCase().trim());
  } else {
    trainingCooldowns.delete(characterId);
  }
}

/**
 * Validate training request (does not execute)
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {Object} characterData - Character data { level, copper }
 * @returns {Promise<Object>} Validation result
 */
async function validateTraining(characterId, npcId, skillName, characterData = {}) {
  if (!characterId) {
    return {
      success: false,
      error: 'Character ID is required',
      errorCode: TRAINING_RESULTS.INVALID_CHARACTER
    };
  }

  const trainer = trainers.get(npcId);
  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND
    };
  }

  if (!trainer.isAvailable) {
    return {
      success: false,
      error: trainer.busyMessage || 'Trainer is currently busy',
      errorCode: TRAINING_RESULTS.TRAINER_BUSY
    };
  }

  const normalizedName = skillName.toLowerCase().trim();

  // Check if valid skill
  if (!skillExperienceService.isValidSkill(normalizedName)) {
    return {
      success: false,
      error: `Unknown skill: ${skillName}`,
      errorCode: TRAINING_RESULTS.INVALID_SKILL
    };
  }

  // Check if trainer teaches this skill
  const skillEntry = trainer.skills.find(s => s.skillName === normalizedName);
  if (!skillEntry) {
    return {
      success: false,
      error: `This trainer does not teach ${skillExperienceService.getSkillInfo(normalizedName)?.displayName || skillName}`,
      errorCode: TRAINING_RESULTS.SKILL_NOT_TAUGHT
    };
  }

  // Check character level requirement
  const characterLevel = characterData.level || 1;
  if (characterLevel < (skillEntry.minCharacterLevel || 1)) {
    return {
      success: false,
      error: `You must be at least level ${skillEntry.minCharacterLevel} to train this skill`,
      errorCode: TRAINING_RESULTS.LEVEL_TOO_LOW,
      requiredLevel: skillEntry.minCharacterLevel,
      currentLevel: characterLevel
    };
  }

  // Get character's current skill level
  const currentSkill = await skillExperienceService.getCharacterSkill(characterId, normalizedName);
  const currentLevel = currentSkill.skillLevel || 1;

  // Check skill level requirement
  if (currentLevel < (skillEntry.requiresSkillLevel || 0)) {
    return {
      success: false,
      error: `You need ${skillExperienceService.getSkillInfo(normalizedName)?.displayName || normalizedName} level ${skillEntry.requiresSkillLevel} before you can train further`,
      errorCode: TRAINING_RESULTS.SKILL_TOO_LOW,
      requiredSkillLevel: skillEntry.requiresSkillLevel,
      currentSkillLevel: currentLevel
    };
  }

  // Check if at max level for this trainer
  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;
  const maxLevel = skillEntry.maxLevel || trainerMaxLevel;

  if (currentLevel >= maxLevel) {
    return {
      success: false,
      error: `This trainer cannot teach you beyond level ${maxLevel}. Seek a more skilled trainer.`,
      errorCode: TRAINING_RESULTS.SKILL_TOO_HIGH,
      currentLevel,
      maxLevel
    };
  }

  // Check if at absolute max level
  if (currentLevel >= skillExperienceService.EXP_CURVE.maxLevel) {
    return {
      success: false,
      error: `Your ${skillExperienceService.getSkillInfo(normalizedName)?.displayName || normalizedName} skill has reached its maximum potential`,
      errorCode: TRAINING_RESULTS.SKILL_AT_MAX,
      currentLevel
    };
  }

  // Check cooldown
  const cooldown = checkCooldown(characterId, normalizedName);
  if (cooldown.onCooldown) {
    return {
      success: false,
      error: `You must wait ${cooldown.remainingSeconds} seconds before training again`,
      errorCode: TRAINING_RESULTS.COOLDOWN_ACTIVE,
      remainingSeconds: cooldown.remainingSeconds
    };
  }

  // Calculate cost
  const costResult = calculateTrainingCost(npcId, normalizedName, currentLevel);
  if (!costResult.success) {
    return costResult;
  }

  // Check funds
  const characterCopper = characterData.copper || 0;
  if (characterCopper < costResult.totalCost) {
    return {
      success: false,
      error: `Training costs ${costResult.totalCost} copper, but you only have ${characterCopper}`,
      errorCode: TRAINING_RESULTS.INSUFFICIENT_FUNDS,
      cost: costResult.totalCost,
      available: characterCopper
    };
  }

  // All checks passed
  return {
    success: true,
    canTrain: true,
    npcId,
    characterId,
    skillName: normalizedName,
    displayName: skillExperienceService.getSkillInfo(normalizedName)?.displayName || normalizedName,
    currentLevel,
    nextLevel: currentLevel + 1,
    maxLevel,
    cost: costResult.totalCost,
    trainerName: trainer.trainerName,
    trainerType: trainer.trainerType
  };
}

/**
 * Execute skill training
 * Validates requirements, deducts cost, and adds experience
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {Object} characterData - Character data { level, copper }
 * @param {Object} options - Training options
 * @returns {Promise<Object>} Training result
 */
async function trainSkill(characterId, npcId, skillName, characterData = {}, options = {}) {
  // Validate training
  const validation = await validateTraining(characterId, npcId, skillName, characterData);

  if (!validation.success) {
    emitEvent(TRAINING_EVENTS.TRAINING_FAILED, {
      characterId,
      npcId,
      skillName,
      error: validation.error,
      errorCode: validation.errorCode
    });
    return validation;
  }

  const normalizedName = skillName.toLowerCase().trim();
  const trainer = trainers.get(npcId);
  const skillEntry = trainer.skills.find(s => s.skillName === normalizedName);

  // Calculate experience to add
  const expToAdd = skillEntry.expPerTraining || config.baseTrainingExp;

  emitEvent(TRAINING_EVENTS.TRAINING_STARTED, {
    characterId,
    npcId,
    skillName: normalizedName,
    cost: validation.cost
  });

  // Add experience to skill
  const expResult = await skillExperienceService.addSkillExperience(
    characterId,
    normalizedName,
    expToAdd
  );

  if (!expResult.success) {
    emitEvent(TRAINING_EVENTS.TRAINING_FAILED, {
      characterId,
      npcId,
      skillName: normalizedName,
      error: expResult.error
    });

    return {
      success: false,
      error: `Training failed: ${expResult.error}`,
      errorCode: TRAINING_RESULTS.INVALID_SKILL
    };
  }

  // Set cooldown
  setCooldown(characterId, normalizedName);

  // Build result
  const result = {
    success: true,
    npcId,
    characterId,
    skillName: normalizedName,
    displayName: expResult.displayName,
    cost: validation.cost,
    expGained: expToAdd,
    oldLevel: expResult.oldLevel,
    newLevel: expResult.newLevel,
    leveledUp: expResult.leveledUp,
    levelsGained: expResult.levelsGained,
    oldRank: expResult.oldRank,
    newRank: expResult.newRank,
    rankChanged: expResult.rankChanged,
    trainerName: trainer.trainerName,
    progress: expResult.progress
  };

  // Generate training message
  const messages = [];
  messages.push(`${trainer.trainerName || 'The trainer'} teaches you about ${expResult.displayName}.`);
  messages.push(`You pay ${validation.cost} copper for the lesson.`);
  messages.push(`+${expToAdd} ${expResult.displayName} experience`);

  if (expResult.leveledUp) {
    messages.push(`Your ${expResult.displayName} skill has increased to level ${expResult.newLevel}!`);

    if (expResult.rankChanged) {
      messages.push(`You have achieved ${expResult.newRankName} rank in ${expResult.displayName}!`);
    }
  }

  result.message = messages.join('\n');

  // Emit appropriate event
  if (expResult.leveledUp) {
    emitEvent(TRAINING_EVENTS.SKILL_IMPROVED, result);
  } else {
    emitEvent(TRAINING_EVENTS.SKILL_LEARNED, result);
  }

  emitEvent(TRAINING_EVENTS.TRAINING_COMPLETED, result);

  return result;
}

/**
 * Learn a new skill from a trainer (for skills character doesn't have yet)
 * Same as trainSkill but semantically different
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {Object} characterData - Character data
 * @returns {Promise<Object>} Result
 */
async function learnSkill(characterId, npcId, skillName, characterData = {}) {
  // Learning a new skill is the same as training level 1
  const result = await trainSkill(characterId, npcId, skillName, characterData);

  if (result.success && result.oldLevel === 1 && result.newLevel === 1) {
    result.isNewSkill = true;
    result.message = result.message.replace(
      'teaches you about',
      'introduces you to the art of'
    );
  }

  return result;
}

// ============================================
// Trainer Info Formatting
// ============================================

/**
 * Format trainer info for display
 * @param {number} npcId - NPC ID
 * @returns {Object} Formatted trainer info
 */
function formatTrainerInfo(npcId) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found'
    };
  }

  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;
  const rankName = skillExperienceService.getRankDisplayName(
    skillExperienceService.getRankFromLevel(trainerMaxLevel)
  );

  const skills = trainer.skills.map(skill => {
    const info = skillExperienceService.getSkillInfo(skill.skillName);
    return {
      name: info?.displayName || skill.skillName,
      maxLevel: skill.maxLevel || trainerMaxLevel,
      category: info?.category || 'utility'
    };
  });

  // Group skills by category
  const skillsByCategory = {};
  for (const skill of skills) {
    if (!skillsByCategory[skill.category]) {
      skillsByCategory[skill.category] = [];
    }
    skillsByCategory[skill.category].push(skill);
  }

  return {
    success: true,
    npcId,
    trainerName: trainer.trainerName || 'Trainer',
    trainerType: trainer.trainerType,
    maxLevel: trainerMaxLevel,
    maxRank: rankName,
    greeting: trainer.greeting,
    isAvailable: trainer.isAvailable,
    skills,
    skillsByCategory,
    skillCount: skills.length
  };
}

/**
 * Format training options for display to player
 * @param {number} characterId - Character ID
 * @param {number} npcId - NPC ID
 * @returns {Promise<Object>} Formatted training options
 */
async function formatTrainingOptions(characterId, npcId) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      text: 'This person is not a trainer.'
    };
  }

  const lines = [];
  lines.push(`${trainer.trainerName || 'Trainer'} can teach you:`);
  lines.push('');

  const trainerMaxLevel = config.maxLevelByType[trainer.trainerType] || 25;

  for (const skillEntry of trainer.skills) {
    const info = skillExperienceService.getSkillInfo(skillEntry.skillName);
    const displayName = info?.displayName || skillEntry.skillName;
    const maxLevel = skillEntry.maxLevel || trainerMaxLevel;

    // Get character's current level
    const currentSkill = await skillExperienceService.getCharacterSkill(
      characterId,
      skillEntry.skillName
    );
    const currentLevel = currentSkill.skillLevel || 1;

    // Calculate cost
    let costText;
    if (currentLevel >= maxLevel) {
      costText = '(Max level reached)';
    } else {
      const costResult = calculateTrainingCost(npcId, skillEntry.skillName, currentLevel);
      costText = costResult.success ? `${costResult.totalCost} copper` : '(Unavailable)';
    }

    lines.push(`  ${displayName} (Level ${currentLevel}/${maxLevel}) - ${costText}`);
  }

  lines.push('');
  lines.push(`Use: train <skill name> to begin training`);

  return {
    success: true,
    npcId,
    trainerName: trainer.trainerName,
    text: lines.join('\n'),
    skills: trainer.skills.length
  };
}

// ============================================
// Admin Functions
// ============================================

/**
 * Set trainer availability
 * @param {number} npcId - NPC ID
 * @param {boolean} available - Whether trainer is available
 * @returns {Object} Result
 */
function setTrainerAvailability(npcId, available) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND
    };
  }

  trainer.isAvailable = Boolean(available);

  return {
    success: true,
    npcId,
    isAvailable: trainer.isAvailable
  };
}

/**
 * Add a skill to a trainer's repertoire
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @param {Object} options - Skill training options
 * @returns {Object} Result
 */
function addSkillToTrainer(npcId, skillName, options = {}) {
  let trainer = trainers.get(npcId);

  if (!trainer) {
    // Create a new trainer
    trainer = createTrainerData();
    trainers.set(npcId, trainer);
  }

  const normalizedName = skillName.toLowerCase().trim();

  // Check if valid skill
  if (!skillExperienceService.isValidSkill(normalizedName)) {
    return {
      success: false,
      error: `Unknown skill: ${skillName}`,
      errorCode: TRAINING_RESULTS.INVALID_SKILL
    };
  }

  // Check if already teaches this skill
  const existingIndex = trainer.skills.findIndex(s => s.skillName === normalizedName);

  if (existingIndex !== -1) {
    // Update existing
    trainer.skills[existingIndex] = {
      ...trainer.skills[existingIndex],
      ...options,
      skillName: normalizedName
    };

    return {
      success: true,
      npcId,
      skillName: normalizedName,
      action: 'updated'
    };
  }

  // Add new skill
  trainer.skills.push(createSkillTrainingEntry(normalizedName, options));

  return {
    success: true,
    npcId,
    skillName: normalizedName,
    action: 'added'
  };
}

/**
 * Remove a skill from a trainer's repertoire
 * @param {number} npcId - NPC ID
 * @param {string} skillName - Skill name
 * @returns {Object} Result
 */
function removeSkillFromTrainer(npcId, skillName) {
  const trainer = trainers.get(npcId);

  if (!trainer) {
    return {
      success: false,
      error: 'Trainer not found',
      errorCode: TRAINING_RESULTS.NPC_NOT_FOUND
    };
  }

  const normalizedName = skillName.toLowerCase().trim();
  const index = trainer.skills.findIndex(s => s.skillName === normalizedName);

  if (index === -1) {
    return {
      success: false,
      error: 'Trainer does not teach this skill',
      errorCode: TRAINING_RESULTS.SKILL_NOT_TAUGHT
    };
  }

  trainer.skills.splice(index, 1);

  return {
    success: true,
    npcId,
    skillName: normalizedName,
    removed: true
  };
}

/**
 * Unload a trainer from memory
 * @param {number} npcId - NPC ID
 * @returns {boolean} True if unloaded
 */
function unloadTrainer(npcId) {
  return trainers.delete(npcId);
}

/**
 * Get all loaded trainer NPC IDs
 * @returns {Array<number>} Array of NPC IDs
 */
function getLoadedTrainers() {
  return Array.from(trainers.keys());
}

/**
 * Get stats about loaded trainers
 * @returns {Object} Stats
 */
function getStats() {
  let totalSkills = 0;
  let availableTrainers = 0;

  const trainersByType = {
    basic: 0,
    advanced: 0,
    master: 0,
    specialized: 0
  };

  for (const trainer of trainers.values()) {
    totalSkills += trainer.skills.length;
    if (trainer.isAvailable) availableTrainers++;
    const type = trainer.trainerType || 'basic';
    trainersByType[type] = (trainersByType[type] || 0) + 1;
  }

  return {
    loadedTrainers: trainers.size,
    availableTrainers,
    unavailableTrainers: trainers.size - availableTrainers,
    totalSkillsTaught: totalSkills,
    trainersByType,
    cooldownsTracked: trainingCooldowns.size
  };
}

/**
 * Reset the skill training service (for testing)
 */
function reset() {
  trainers.clear();
  trainingCooldowns.clear();
  eventListeners.clear();

  config = {
    baseCostPerLevel: 100,
    costMultiplier: {
      basic: 1.0,
      advanced: 1.5,
      master: 2.0,
      specialized: 1.25
    },
    maxLevelByType: {
      basic: 25,
      advanced: 75,
      master: 100,
      specialized: 50
    },
    trainingCooldown: 60000,
    enableCooldowns: true,
    baseTrainingExp: 50,
    existingSkillDiscount: 0.1
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  TRAINING_RESULTS,
  TRAINING_EVENTS,
  TRAINER_TYPES,

  // Configuration
  configure,
  getConfig,

  // Trainer management
  loadTrainer,
  getTrainer,
  isTrainer,
  isTrainerAvailable,
  unloadTrainer,
  getLoadedTrainers,

  // Skill information
  getTrainableSkills,
  teachesSkill,

  // Cost calculation
  calculateTrainingCost,
  calculateBulkTrainingCost,

  // Training execution
  checkCooldown,
  clearCooldown,
  validateTraining,
  trainSkill,
  learnSkill,

  // Formatting
  formatTrainerInfo,
  formatTrainingOptions,

  // Admin functions
  setTrainerAvailability,
  addSkillToTrainer,
  removeSkillFromTrainer,

  // Events
  on,
  off,

  // Utility
  createTrainerData,
  createSkillTrainingEntry,
  getStats,
  reset
};
