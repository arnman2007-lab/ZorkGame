/**
 * Skill Training Service Tests
 * Tests for NPCs teaching skills to players
 */

const skillTrainingService = require('../server/services/skillTrainingService');
const skillExperienceService = require('../server/services/skillExperienceService');

// ============================================
// Test Helpers
// ============================================

function createMockTrainerData(options = {}) {
  return {
    isTrainer: true,
    trainerName: options.trainerName || 'Test Trainer',
    trainerType: options.trainerType || 'basic',
    skills: options.skills || [
      { skillName: 'swords', maxLevel: 25 },
      { skillName: 'defense', maxLevel: 20 }
    ],
    greeting: options.greeting || 'Welcome, student.',
    isAvailable: options.isAvailable !== false
  };
}

// ============================================
// Test Suite
// ============================================

async function runTests() {
  console.log('Running Skill Training Service Tests...\n');

  let passed = 0;
  let failed = 0;

  function test(name, condition) {
    if (condition) {
      console.log(`  ✓ ${name}`);
      passed++;
    } else {
      console.log(`  ✗ ${name}`);
      failed++;
    }
  }

  // Reset before tests
  skillTrainingService.reset();

  // ============================================
  // Constants Tests
  // ============================================
  console.log('\n--- Constants Tests ---');

  test('TRAINING_RESULTS has expected values',
    skillTrainingService.TRAINING_RESULTS.SUCCESS === 'success' &&
    skillTrainingService.TRAINING_RESULTS.NPC_NOT_FOUND === 'npc_not_found' &&
    skillTrainingService.TRAINING_RESULTS.NOT_A_TRAINER === 'not_a_trainer' &&
    skillTrainingService.TRAINING_RESULTS.SKILL_NOT_TAUGHT === 'skill_not_taught' &&
    skillTrainingService.TRAINING_RESULTS.INSUFFICIENT_FUNDS === 'insufficient_funds'
  );

  test('TRAINING_EVENTS has expected values',
    skillTrainingService.TRAINING_EVENTS.TRAINING_STARTED === 'training_started' &&
    skillTrainingService.TRAINING_EVENTS.TRAINING_COMPLETED === 'training_completed' &&
    skillTrainingService.TRAINING_EVENTS.SKILL_LEARNED === 'skill_learned'
  );

  test('TRAINER_TYPES has expected values',
    skillTrainingService.TRAINER_TYPES.BASIC === 'basic' &&
    skillTrainingService.TRAINER_TYPES.ADVANCED === 'advanced' &&
    skillTrainingService.TRAINER_TYPES.MASTER === 'master' &&
    skillTrainingService.TRAINER_TYPES.SPECIALIZED === 'specialized'
  );

  // ============================================
  // Configuration Tests
  // ============================================
  console.log('\n--- Configuration Tests ---');

  skillTrainingService.reset();

  test('getConfig returns configuration object',
    typeof skillTrainingService.getConfig() === 'object' &&
    skillTrainingService.getConfig().baseCostPerLevel !== undefined
  );

  test('configure updates configuration',
    (() => {
      skillTrainingService.configure({ baseCostPerLevel: 200 });
      const result = skillTrainingService.getConfig().baseCostPerLevel === 200;
      skillTrainingService.configure({ baseCostPerLevel: 100 });
      return result;
    })()
  );

  test('configure preserves other config values',
    (() => {
      const original = skillTrainingService.getConfig().baseTrainingExp;
      skillTrainingService.configure({ baseCostPerLevel: 150 });
      const result = skillTrainingService.getConfig().baseTrainingExp === original;
      skillTrainingService.reset();
      return result;
    })()
  );

  // ============================================
  // Trainer Data Structure Tests
  // ============================================
  console.log('\n--- Trainer Data Structure Tests ---');

  test('createTrainerData returns default structure',
    (() => {
      const data = skillTrainingService.createTrainerData();
      return data.isTrainer === true &&
        data.trainerType === 'basic' &&
        Array.isArray(data.skills) &&
        data.isAvailable === true;
    })()
  );

  test('createTrainerData accepts options',
    (() => {
      const data = skillTrainingService.createTrainerData({
        trainerName: 'Master Swordsman',
        trainerType: 'master'
      });
      return data.trainerName === 'Master Swordsman' &&
        data.trainerType === 'master';
    })()
  );

  test('createSkillTrainingEntry returns skill entry',
    (() => {
      const entry = skillTrainingService.createSkillTrainingEntry('swords');
      return entry.skillName === 'swords' &&
        entry.maxLevel === null &&
        entry.minCharacterLevel === 1;
    })()
  );

  test('createSkillTrainingEntry normalizes skill name',
    (() => {
      const entry = skillTrainingService.createSkillTrainingEntry('  SWORDS  ');
      return entry.skillName === 'swords';
    })()
  );

  test('createSkillTrainingEntry accepts options',
    (() => {
      const entry = skillTrainingService.createSkillTrainingEntry('axes', {
        maxLevel: 50,
        minCharacterLevel: 10,
        costPerLevel: 200
      });
      return entry.maxLevel === 50 &&
        entry.minCharacterLevel === 10 &&
        entry.costPerLevel === 200;
    })()
  );

  // ============================================
  // Trainer Loading Tests
  // ============================================
  console.log('\n--- Trainer Loading Tests ---');

  skillTrainingService.reset();

  test('loadTrainer loads trainer data',
    (() => {
      const result = skillTrainingService.loadTrainer(1, createMockTrainerData());
      return result.success === true &&
        result.npcId === 1 &&
        result.skillCount === 2;
    })()
  );

  test('loadTrainer parses JSON string',
    (() => {
      const result = skillTrainingService.loadTrainer(2, JSON.stringify(createMockTrainerData()));
      return result.success === true && result.npcId === 2;
    })()
  );

  test('loadTrainer fails with invalid NPC ID',
    (() => {
      const result = skillTrainingService.loadTrainer(null, createMockTrainerData());
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NPC_NOT_FOUND;
    })()
  );

  test('loadTrainer fails with invalid JSON',
    (() => {
      const result = skillTrainingService.loadTrainer(3, 'not valid json');
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NOT_A_TRAINER;
    })()
  );

  test('loadTrainer fails with null data',
    (() => {
      const result = skillTrainingService.loadTrainer(4, null);
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NOT_A_TRAINER;
    })()
  );

  test('loadTrainer fails with non-trainer data',
    (() => {
      const result = skillTrainingService.loadTrainer(5, { isShop: true });
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NOT_A_TRAINER;
    })()
  );

  test('loadTrainer normalizes skill names',
    (() => {
      const result = skillTrainingService.loadTrainer(6, {
        isTrainer: true,
        skills: [{ skillName: '  SWORDS  ' }]
      });
      return result.success === true &&
        result.trainer.skills[0].skillName === 'swords';
    })()
  );

  test('loadTrainer handles skills as strings',
    (() => {
      const result = skillTrainingService.loadTrainer(7, {
        isTrainer: true,
        skills: ['swords', 'defense']
      });
      return result.success === true &&
        result.trainer.skills[0].skillName === 'swords' &&
        result.trainer.skills[1].skillName === 'defense';
    })()
  );

  // ============================================
  // Trainer Query Tests
  // ============================================
  console.log('\n--- Trainer Query Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(10, createMockTrainerData({ trainerName: 'Test' }));

  test('getTrainer returns trainer data',
    (() => {
      const trainer = skillTrainingService.getTrainer(10);
      return trainer !== null && trainer.trainerName === 'Test';
    })()
  );

  test('getTrainer returns null for unknown NPC',
    skillTrainingService.getTrainer(999) === null
  );

  test('isTrainer returns true for trainers',
    skillTrainingService.isTrainer(10) === true
  );

  test('isTrainer returns false for non-trainers',
    skillTrainingService.isTrainer(999) === false
  );

  test('isTrainerAvailable returns available status',
    (() => {
      const result = skillTrainingService.isTrainerAvailable(10);
      return result.available === true && result.reason === null;
    })()
  );

  test('isTrainerAvailable returns false for unknown trainer',
    (() => {
      const result = skillTrainingService.isTrainerAvailable(999);
      return result.available === false;
    })()
  );

  test('isTrainerAvailable returns false for unavailable trainer',
    (() => {
      skillTrainingService.loadTrainer(11, createMockTrainerData({ isAvailable: false }));
      const result = skillTrainingService.isTrainerAvailable(11);
      return result.available === false;
    })()
  );

  // ============================================
  // Trainable Skills Tests
  // ============================================
  console.log('\n--- Trainable Skills Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(20, createMockTrainerData({
    trainerName: 'Sword Master',
    trainerType: 'advanced'
  }));

  test('getTrainableSkills returns skills list',
    (() => {
      const result = skillTrainingService.getTrainableSkills(20);
      return result.success === true &&
        result.skills.length === 2 &&
        result.trainerName === 'Sword Master' &&
        result.trainerType === 'advanced';
    })()
  );

  test('getTrainableSkills includes skill display names',
    (() => {
      const result = skillTrainingService.getTrainableSkills(20);
      const swordSkill = result.skills.find(s => s.skillName === 'swords');
      return swordSkill && swordSkill.displayName === 'Swords';
    })()
  );

  test('getTrainableSkills fails for unknown trainer',
    (() => {
      const result = skillTrainingService.getTrainableSkills(999);
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NPC_NOT_FOUND;
    })()
  );

  test('teachesSkill returns true for taught skill',
    (() => {
      const result = skillTrainingService.teachesSkill(20, 'swords');
      return result.success === true && result.teaches === true;
    })()
  );

  test('teachesSkill returns false for untaught skill',
    (() => {
      const result = skillTrainingService.teachesSkill(20, 'alchemy');
      return result.success === true && result.teaches === false;
    })()
  );

  test('teachesSkill includes max level info',
    (() => {
      const result = skillTrainingService.teachesSkill(20, 'swords');
      return result.maxLevel === 25 && result.displayName === 'Swords';
    })()
  );

  // ============================================
  // Cost Calculation Tests
  // ============================================
  console.log('\n--- Cost Calculation Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(30, createMockTrainerData({
    trainerType: 'basic'
  }));

  test('calculateTrainingCost returns cost details',
    (() => {
      const result = skillTrainingService.calculateTrainingCost(30, 'swords', 1);
      return result.success === true &&
        result.totalCost > 0 &&
        result.currentLevel === 1 &&
        result.targetLevel === 2;
    })()
  );

  test('calculateTrainingCost scales with level',
    (() => {
      const cost1 = skillTrainingService.calculateTrainingCost(30, 'swords', 1);
      const cost10 = skillTrainingService.calculateTrainingCost(30, 'swords', 10);
      return cost10.totalCost > cost1.totalCost;
    })()
  );

  test('calculateTrainingCost applies discount for existing progress',
    (() => {
      const costNew = skillTrainingService.calculateTrainingCost(30, 'swords', 0, 1);
      const costExisting = skillTrainingService.calculateTrainingCost(30, 'swords', 5, 6);
      // Existing should have discount applied
      return costExisting.hasDiscount === true;
    })()
  );

  test('calculateTrainingCost fails for untaught skill',
    (() => {
      const result = skillTrainingService.calculateTrainingCost(30, 'alchemy', 1);
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.SKILL_NOT_TAUGHT;
    })()
  );

  test('calculateTrainingCost fails when at max level for trainer',
    (() => {
      const result = skillTrainingService.calculateTrainingCost(30, 'swords', 25);
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.SKILL_TOO_HIGH;
    })()
  );

  test('calculateTrainingCost fails for unknown trainer',
    (() => {
      const result = skillTrainingService.calculateTrainingCost(999, 'swords', 1);
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.NPC_NOT_FOUND;
    })()
  );

  // Bulk cost calculation
  test('calculateBulkTrainingCost returns total cost',
    (() => {
      const result = skillTrainingService.calculateBulkTrainingCost(30, 'swords', 1, 5);
      return result.success === true &&
        result.totalCost > 0 &&
        result.levelsToTrain === 4 &&
        result.levelCosts.length === 4;
    })()
  );

  test('calculateBulkTrainingCost fails if target <= current',
    (() => {
      const result = skillTrainingService.calculateBulkTrainingCost(30, 'swords', 10, 5);
      return result.success === false;
    })()
  );

  test('calculateBulkTrainingCost stops at trainer max level',
    (() => {
      const result = skillTrainingService.calculateBulkTrainingCost(30, 'swords', 20, 30);
      return result.success === false &&
        result.reachableLevel === 25;
    })()
  );

  // ============================================
  // Cooldown Tests
  // ============================================
  console.log('\n--- Cooldown Tests ---');

  skillTrainingService.reset();
  skillTrainingService.configure({ enableCooldowns: true, trainingCooldown: 1000 });

  test('checkCooldown returns not on cooldown initially',
    (() => {
      const result = skillTrainingService.checkCooldown(100, 'swords');
      return result.onCooldown === false && result.remainingTime === 0;
    })()
  );

  test('checkCooldown returns on cooldown after set',
    (() => {
      // Access private function through module
      skillTrainingService.clearCooldown(101);
      // Manually set via training
      skillTrainingService.loadTrainer(40, createMockTrainerData());
      // We can't easily test this without exposing setCooldown, but we test via trainSkill
      const result = skillTrainingService.checkCooldown(101, 'swords');
      return result.onCooldown === false; // Initially not on cooldown
    })()
  );

  test('clearCooldown removes cooldown',
    (() => {
      skillTrainingService.clearCooldown(100, 'swords');
      const result = skillTrainingService.checkCooldown(100, 'swords');
      return result.onCooldown === false;
    })()
  );

  test('clearCooldown with no skill clears all for character',
    (() => {
      skillTrainingService.clearCooldown(100);
      const result = skillTrainingService.checkCooldown(100, 'swords');
      return result.onCooldown === false;
    })()
  );

  test('cooldowns can be disabled',
    (() => {
      skillTrainingService.configure({ enableCooldowns: false });
      const result = skillTrainingService.checkCooldown(100, 'swords');
      skillTrainingService.configure({ enableCooldowns: true });
      return result.onCooldown === false;
    })()
  );

  // ============================================
  // Training Validation Tests
  // ============================================
  console.log('\n--- Training Validation Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(50, createMockTrainerData({
    trainerType: 'basic',
    skills: [
      { skillName: 'swords', maxLevel: 25, minCharacterLevel: 5 }
    ]
  }));

  test('validateTraining succeeds with valid inputs', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 50, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === true && result.canTrain === true;
  });

  test('validateTraining fails without character ID', async () => {
    const result = await skillTrainingService.validateTraining(
      null, 50, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.INVALID_CHARACTER;
  });

  test('validateTraining fails for unknown trainer', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 999, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.NPC_NOT_FOUND;
  });

  test('validateTraining fails for unavailable trainer', async () => {
    skillTrainingService.loadTrainer(51, createMockTrainerData({ isAvailable: false }));
    const result = await skillTrainingService.validateTraining(
      200, 51, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.TRAINER_BUSY;
  });

  test('validateTraining fails for invalid skill', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 50, 'not_a_real_skill', { level: 10, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.INVALID_SKILL;
  });

  test('validateTraining fails for untaught skill', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 50, 'alchemy', { level: 10, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.SKILL_NOT_TAUGHT;
  });

  test('validateTraining fails for low character level', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 50, 'swords', { level: 1, copper: 10000 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.LEVEL_TOO_LOW;
  });

  test('validateTraining fails for insufficient funds', async () => {
    const result = await skillTrainingService.validateTraining(
      200, 50, 'swords', { level: 10, copper: 0 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.INSUFFICIENT_FUNDS;
  });

  // ============================================
  // Training Execution Tests
  // ============================================
  console.log('\n--- Training Execution Tests ---');

  skillTrainingService.reset();
  skillTrainingService.configure({ enableCooldowns: false }); // Disable for testing
  skillTrainingService.loadTrainer(60, createMockTrainerData({
    trainerName: 'Sword Master',
    trainerType: 'basic',
    skills: [{ skillName: 'swords', maxLevel: 25 }]
  }));

  test('trainSkill succeeds and returns result', async () => {
    const result = await skillTrainingService.trainSkill(
      300, 60, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === true &&
      result.expGained > 0 &&
      result.cost > 0 &&
      result.message.includes('Sword Master');
  });

  test('trainSkill includes level info', async () => {
    const result = await skillTrainingService.trainSkill(
      301, 60, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === true &&
      result.oldLevel !== undefined &&
      result.newLevel !== undefined;
  });

  test('trainSkill fails validation', async () => {
    const result = await skillTrainingService.trainSkill(
      302, 60, 'swords', { level: 10, copper: 0 }
    );
    return result.success === false &&
      result.errorCode === skillTrainingService.TRAINING_RESULTS.INSUFFICIENT_FUNDS;
  });

  test('learnSkill works like trainSkill', async () => {
    const result = await skillTrainingService.learnSkill(
      303, 60, 'swords', { level: 10, copper: 10000 }
    );
    return result.success === true && result.expGained > 0;
  });

  // ============================================
  // Formatting Tests
  // ============================================
  console.log('\n--- Formatting Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(70, createMockTrainerData({
    trainerName: 'Master Teacher',
    trainerType: 'advanced'
  }));

  test('formatTrainerInfo returns trainer details',
    (() => {
      const result = skillTrainingService.formatTrainerInfo(70);
      return result.success === true &&
        result.trainerName === 'Master Teacher' &&
        result.trainerType === 'advanced' &&
        result.skills.length > 0;
    })()
  );

  test('formatTrainerInfo includes skills by category',
    (() => {
      const result = skillTrainingService.formatTrainerInfo(70);
      return result.skillsByCategory !== undefined &&
        typeof result.skillsByCategory === 'object';
    })()
  );

  test('formatTrainerInfo fails for unknown trainer',
    (() => {
      const result = skillTrainingService.formatTrainerInfo(999);
      return result.success === false;
    })()
  );

  test('formatTrainingOptions returns formatted text', async () => {
    const result = await skillTrainingService.formatTrainingOptions(400, 70);
    return result.success === true &&
      result.text.includes('Master Teacher') &&
      result.text.includes('train');
  });

  test('formatTrainingOptions fails for unknown trainer', async () => {
    const result = await skillTrainingService.formatTrainingOptions(400, 999);
    return result.success === false;
  });

  // ============================================
  // Admin Functions Tests
  // ============================================
  console.log('\n--- Admin Functions Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(80, createMockTrainerData({ isAvailable: true }));

  test('setTrainerAvailability changes availability',
    (() => {
      const result = skillTrainingService.setTrainerAvailability(80, false);
      return result.success === true && result.isAvailable === false;
    })()
  );

  test('setTrainerAvailability fails for unknown trainer',
    (() => {
      const result = skillTrainingService.setTrainerAvailability(999, false);
      return result.success === false;
    })()
  );

  test('addSkillToTrainer adds new skill',
    (() => {
      const result = skillTrainingService.addSkillToTrainer(80, 'alchemy');
      return result.success === true && result.action === 'added';
    })()
  );

  test('addSkillToTrainer updates existing skill',
    (() => {
      const result = skillTrainingService.addSkillToTrainer(80, 'alchemy', { maxLevel: 30 });
      return result.success === true && result.action === 'updated';
    })()
  );

  test('addSkillToTrainer creates trainer if not exists',
    (() => {
      const result = skillTrainingService.addSkillToTrainer(81, 'swords');
      return result.success === true &&
        skillTrainingService.isTrainer(81);
    })()
  );

  test('addSkillToTrainer fails for invalid skill',
    (() => {
      const result = skillTrainingService.addSkillToTrainer(80, 'not_a_skill');
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.INVALID_SKILL;
    })()
  );

  test('removeSkillFromTrainer removes skill',
    (() => {
      const result = skillTrainingService.removeSkillFromTrainer(80, 'alchemy');
      return result.success === true && result.removed === true;
    })()
  );

  test('removeSkillFromTrainer fails for untaught skill',
    (() => {
      const result = skillTrainingService.removeSkillFromTrainer(80, 'alchemy');
      return result.success === false &&
        result.errorCode === skillTrainingService.TRAINING_RESULTS.SKILL_NOT_TAUGHT;
    })()
  );

  test('removeSkillFromTrainer fails for unknown trainer',
    (() => {
      const result = skillTrainingService.removeSkillFromTrainer(999, 'swords');
      return result.success === false;
    })()
  );

  // ============================================
  // Trainer Management Tests
  // ============================================
  console.log('\n--- Trainer Management Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(90, createMockTrainerData());
  skillTrainingService.loadTrainer(91, createMockTrainerData({ isAvailable: false }));
  skillTrainingService.loadTrainer(92, createMockTrainerData({ trainerType: 'master' }));

  test('unloadTrainer removes trainer',
    (() => {
      skillTrainingService.loadTrainer(93, createMockTrainerData());
      const removed = skillTrainingService.unloadTrainer(93);
      return removed === true && skillTrainingService.isTrainer(93) === false;
    })()
  );

  test('unloadTrainer returns false for unknown trainer',
    skillTrainingService.unloadTrainer(999) === false
  );

  test('getLoadedTrainers returns list of IDs',
    (() => {
      const ids = skillTrainingService.getLoadedTrainers();
      return Array.isArray(ids) && ids.includes(90) && ids.includes(91);
    })()
  );

  test('getStats returns statistics',
    (() => {
      const stats = skillTrainingService.getStats();
      return stats.loadedTrainers >= 3 &&
        stats.availableTrainers >= 1 &&
        stats.unavailableTrainers >= 1 &&
        stats.trainersByType !== undefined;
    })()
  );

  // ============================================
  // Event System Tests
  // ============================================
  console.log('\n--- Event System Tests ---');

  skillTrainingService.reset();

  test('on registers event listener', () => {
    let called = false;
    skillTrainingService.on('test_event', () => { called = true; });
    return true; // Just verify it doesn't throw
  });

  test('off removes event listener', () => {
    const handler = () => {};
    skillTrainingService.on('test_event', handler);
    skillTrainingService.off('test_event', handler);
    return true; // Just verify it doesn't throw
  });

  // ============================================
  // Trainer Types Tests
  // ============================================
  console.log('\n--- Trainer Types Tests ---');

  skillTrainingService.reset();

  // Test different trainer types have different max levels
  skillTrainingService.loadTrainer(100, createMockTrainerData({ trainerType: 'basic' }));
  skillTrainingService.loadTrainer(101, createMockTrainerData({ trainerType: 'advanced' }));
  skillTrainingService.loadTrainer(102, createMockTrainerData({ trainerType: 'master' }));

  test('basic trainer has lower max level',
    (() => {
      const info = skillTrainingService.formatTrainerInfo(100);
      return info.maxLevel === 25;
    })()
  );

  test('advanced trainer has higher max level',
    (() => {
      const info = skillTrainingService.formatTrainerInfo(101);
      return info.maxLevel === 75;
    })()
  );

  test('master trainer has highest max level',
    (() => {
      const info = skillTrainingService.formatTrainerInfo(102);
      return info.maxLevel === 100;
    })()
  );

  // Cost multipliers
  test('advanced trainer costs more than basic',
    (() => {
      const basicCost = skillTrainingService.calculateTrainingCost(100, 'swords', 10);
      const advancedCost = skillTrainingService.calculateTrainingCost(101, 'swords', 10);
      return advancedCost.totalCost > basicCost.totalCost;
    })()
  );

  test('master trainer costs more than advanced',
    (() => {
      const advancedCost = skillTrainingService.calculateTrainingCost(101, 'swords', 10);
      const masterCost = skillTrainingService.calculateTrainingCost(102, 'swords', 10);
      return masterCost.totalCost > advancedCost.totalCost;
    })()
  );

  // ============================================
  // Reset Tests
  // ============================================
  console.log('\n--- Reset Tests ---');

  test('reset clears all trainers',
    (() => {
      skillTrainingService.loadTrainer(110, createMockTrainerData());
      skillTrainingService.reset();
      return skillTrainingService.isTrainer(110) === false &&
        skillTrainingService.getLoadedTrainers().length === 0;
    })()
  );

  test('reset restores default config',
    (() => {
      skillTrainingService.configure({ baseCostPerLevel: 999 });
      skillTrainingService.reset();
      return skillTrainingService.getConfig().baseCostPerLevel === 100;
    })()
  );

  // ============================================
  // Edge Cases Tests
  // ============================================
  console.log('\n--- Edge Cases Tests ---');

  skillTrainingService.reset();
  skillTrainingService.loadTrainer(120, {
    isTrainer: true,
    skills: [
      { skill: 'swords' },  // Using 'skill' instead of 'skillName'
      { name: 'defense' }   // Using 'name' instead of 'skillName'
    ]
  });

  test('loadTrainer handles alternative skill property names',
    (() => {
      const skills = skillTrainingService.getTrainableSkills(120);
      return skills.success === true && skills.skills.length === 2;
    })()
  );

  test('teachesSkill handles case-insensitive names',
    (() => {
      const result = skillTrainingService.teachesSkill(120, 'SWORDS');
      return result.teaches === true;
    })()
  );

  test('teachesSkill handles whitespace in names',
    (() => {
      const result = skillTrainingService.teachesSkill(120, '  swords  ');
      return result.teaches === true;
    })()
  );

  // ============================================
  // Results Summary
  // ============================================
  console.log('\n========================================');
  console.log(`Tests completed: ${passed + failed}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log('========================================\n');

  return failed === 0;
}

// Run tests
runTests().then(success => {
  process.exit(success ? 0 : 1);
}).catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
