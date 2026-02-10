/**
 * Skill Validation Service Tests
 * Tests skill level requirement validation
 */

// Simple test runner
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

// Import the service
const skillValidationService = require('../server/services/skillValidationService');

// ============================================
// Constants Tests
// ============================================

console.log('\n=== Constants Tests ===');

test('VALIDATION_RESULT should have all result types', () => {
  const results = skillValidationService.VALIDATION_RESULT;
  assertEqual(results.SUCCESS, 'success');
  assertEqual(results.SKILL_TOO_LOW, 'skill_too_low');
  assertEqual(results.SKILL_NOT_FOUND, 'skill_not_found');
  assertEqual(results.INVALID_REQUIREMENT, 'invalid_requirement');
});

test('REQUIREMENT_TYPE should have all types', () => {
  const types = skillValidationService.REQUIREMENT_TYPE;
  assertEqual(types.ALL, 'all');
  assertEqual(types.ANY, 'any');
});

// ============================================
// validateSkillRequirement Tests (sync validation of inputs)
// ============================================

console.log('\n=== Input Validation Tests ===');

test('validateSkillRequirement should be a function', () => {
  assertEqual(typeof skillValidationService.validateSkillRequirement, 'function');
});

test('meetsSkillRequirement should be a function', () => {
  assertEqual(typeof skillValidationService.meetsSkillRequirement, 'function');
});

test('validateSkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.validateSkillRequirements, 'function');
});

test('meetsAllSkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.meetsAllSkillRequirements, 'function');
});

test('meetsAnySkillRequirement should be a function', () => {
  assertEqual(typeof skillValidationService.meetsAnySkillRequirement, 'function');
});

// ============================================
// Context Validation Functions Tests
// ============================================

console.log('\n=== Context Validation Functions Tests ===');

test('validateItemSkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.validateItemSkillRequirements, 'function');
});

test('validateRecipeSkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.validateRecipeSkillRequirements, 'function');
});

test('validateConnectionSkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.validateConnectionSkillRequirements, 'function');
});

test('validateAbilitySkillRequirements should be a function', () => {
  assertEqual(typeof skillValidationService.validateAbilitySkillRequirements, 'function');
});

// ============================================
// Utility Functions Tests
// ============================================

console.log('\n=== Utility Functions Tests ===');

test('formatRequirement should format a requirement', () => {
  const req = { displayName: 'Swords', requiredLevel: 10 };
  const result = skillValidationService.formatRequirement(req);
  assert(result.includes('Swords'), 'Should include skill name');
  assert(result.includes('10'), 'Should include level');
});

test('formatRequirement should handle skillName fallback', () => {
  const req = { skillName: 'swords', level: 5 };
  const result = skillValidationService.formatRequirement(req);
  assert(result.includes('swords'), 'Should include skill name');
  assert(result.includes('5'), 'Should include level');
});

test('formatRequirement should handle null', () => {
  const result = skillValidationService.formatRequirement(null);
  assert(result.includes('Unknown'), 'Should return unknown');
});

test('formatRequirement should handle undefined', () => {
  const result = skillValidationService.formatRequirement(undefined);
  assert(result.includes('Unknown'), 'Should return unknown');
});

test('formatRequirements should format empty array', () => {
  const result = skillValidationService.formatRequirements([]);
  assertEqual(result, 'No skill requirements');
});

test('formatRequirements should format single requirement', () => {
  const result = skillValidationService.formatRequirements([
    { displayName: 'Swords', requiredLevel: 10 }
  ]);
  assert(result.includes('Requires'), 'Should include Requires');
  assert(result.includes('Swords'), 'Should include skill name');
  assert(result.includes('10'), 'Should include level');
});

test('formatRequirements should format multiple requirements with ALL', () => {
  const result = skillValidationService.formatRequirements([
    { displayName: 'Swords', requiredLevel: 10 },
    { displayName: 'Defense', requiredLevel: 5 }
  ], 'all');
  assert(result.includes('Swords'), 'Should include first skill');
  assert(result.includes('Defense'), 'Should include second skill');
  assert(result.includes(','), 'Should separate with comma');
});

test('formatRequirements should format multiple requirements with ANY', () => {
  const result = skillValidationService.formatRequirements([
    { displayName: 'Swords', requiredLevel: 10 },
    { displayName: 'Axes', requiredLevel: 10 }
  ], 'any');
  assert(result.includes('one of'), 'Should indicate any');
  assert(result.includes('OR'), 'Should have OR separator');
});

// ============================================
// validateRequirementDefinitions Tests
// ============================================

console.log('\n=== validateRequirementDefinitions Tests ===');

test('validateRequirementDefinitions should accept valid requirements', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'swords', level: 10 }
  ]);
  assertEqual(result.valid, true);
  assertEqual(result.invalidRequirements.length, 0);
});

test('validateRequirementDefinitions should reject non-array', () => {
  const result = skillValidationService.validateRequirementDefinitions('not an array');
  assertEqual(result.valid, false);
  assert(result.error.includes('array'), 'Should mention array');
});

test('validateRequirementDefinitions should reject null requirements', () => {
  const result = skillValidationService.validateRequirementDefinitions([null, { skillName: 'swords', level: 10 }]);
  assertEqual(result.valid, false);
  assertEqual(result.invalidRequirements.length, 1);
});

test('validateRequirementDefinitions should reject requirements without skill name', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { level: 10 }
  ]);
  assertEqual(result.valid, false);
  assert(result.invalidRequirements[0].error.includes('Missing skill name'), 'Should mention missing skill name');
});

test('validateRequirementDefinitions should reject unknown skills', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'unknown_skill_xyz', level: 10 }
  ]);
  assertEqual(result.valid, false);
  assert(result.invalidRequirements[0].error.includes('Unknown skill'), 'Should mention unknown skill');
});

test('validateRequirementDefinitions should accept skill alias', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skill: 'swords', level: 10 }
  ]);
  assertEqual(result.valid, true);
});

test('validateRequirementDefinitions should accept name alias', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { name: 'swords', level: 10 }
  ]);
  assertEqual(result.valid, true);
});

test('validateRequirementDefinitions should accept multiple valid requirements', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'swords', level: 10 },
    { skillName: 'defense', level: 5 },
    { skillName: 'blacksmithing', level: 15 }
  ]);
  assertEqual(result.valid, true);
  assertEqual(result.invalidRequirements.length, 0);
});

test('validateRequirementDefinitions should find multiple invalid requirements', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'unknown1', level: 10 },
    { skillName: 'swords', level: 10 },
    { skillName: 'unknown2', level: 5 }
  ]);
  assertEqual(result.valid, false);
  assertEqual(result.invalidRequirements.length, 2);
});

test('validateRequirementDefinitions should accept empty array', () => {
  const result = skillValidationService.validateRequirementDefinitions([]);
  assertEqual(result.valid, true);
});

test('validateRequirementDefinitions should reject invalid level format', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'swords', level: 'not a number' }
  ]);
  assertEqual(result.valid, false);
  assert(result.invalidRequirements[0].error.includes('Invalid level'), 'Should mention invalid level');
});

test('validateRequirementDefinitions should reject negative level', () => {
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'swords', level: -5 }
  ]);
  assertEqual(result.valid, false);
});

test('validateRequirementDefinitions should treat level 0 as no level specified', () => {
  // Level 0 is treated as undefined (no level requirement) - skips level validation
  const result = skillValidationService.validateRequirementDefinitions([
    { skillName: 'swords', level: 0 }
  ]);
  // Level 0 is falsy so it's treated as undefined (no level check)
  assertEqual(result.valid, true);
});

// ============================================
// Async Tests - With Mock Database
// ============================================

// Mock the database to avoid actual DB calls
const mockDb = {
  queryOne: async () => null,
  query: async () => []
};

// Replace the db module in skillExperienceService for testing
const skillExperienceService = require('../server/services/skillExperienceService');

console.log('\n=== Async Validation Tests ===');

async function runAsyncTests() {
  // Test validateSkillRequirement with missing characterId
  await asyncTest('validateSkillRequirement returns error for missing characterId', async () => {
    const result = await skillValidationService.validateSkillRequirement(null, 'swords', 10);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
    assert(result.error.includes('Character ID'), 'Should mention character ID');
  });

  // Test validateSkillRequirement with missing skillName
  await asyncTest('validateSkillRequirement returns error for missing skillName', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, null, 10);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
    assert(result.error.includes('Skill name'), 'Should mention skill name');
  });

  // Test validateSkillRequirement with invalid skillName type
  await asyncTest('validateSkillRequirement returns error for non-string skillName', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 123, 10);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
  });

  // Test validateSkillRequirement with invalid requiredLevel
  await asyncTest('validateSkillRequirement returns error for invalid requiredLevel', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'swords', 'abc');
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
    assert(result.error.includes('positive number'), 'Should mention positive number');
  });

  // Test validateSkillRequirement with negative requiredLevel
  await asyncTest('validateSkillRequirement returns error for negative requiredLevel', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'swords', -5);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
  });

  // Test validateSkillRequirement with zero requiredLevel
  await asyncTest('validateSkillRequirement returns error for zero requiredLevel', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'swords', 0);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
  });

  // Test validateSkillRequirement with unknown skill
  await asyncTest('validateSkillRequirement returns skill_not_found for unknown skill', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'unknown_skill', 10);
    assertEqual(result.success, false);
    assertEqual(result.result, 'skill_not_found');
    assert(result.error.includes('Unknown skill'), 'Should mention unknown skill');
  });

  // Test validateSkillRequirements with empty array
  await asyncTest('validateSkillRequirements returns success for empty requirements', async () => {
    const result = await skillValidationService.validateSkillRequirements(1, []);
    assertEqual(result.success, true);
    assertEqual(result.result, 'success');
    assertEqual(result.met.length, 0);
    assertEqual(result.unmet.length, 0);
  });

  // Test validateSkillRequirements with missing characterId
  await asyncTest('validateSkillRequirements returns error for missing characterId', async () => {
    const result = await skillValidationService.validateSkillRequirements(null, [{ skillName: 'swords', level: 10 }]);
    assertEqual(result.success, false);
    assertEqual(result.result, 'invalid_requirement');
  });

  // Test validateItemSkillRequirements with null item
  await asyncTest('validateItemSkillRequirements returns error for null item', async () => {
    const result = await skillValidationService.validateItemSkillRequirements(1, null);
    assertEqual(result.success, false);
    assert(result.error.includes('Item is required'), 'Should mention item required');
  });

  // Test validateItemSkillRequirements with item with no requirements
  await asyncTest('validateItemSkillRequirements returns success for item without requirements', async () => {
    const item = { id: 1, name: 'Simple Sword', stats_json: {} };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    assertEqual(result.success, true);
    assert(result.message.includes('no skill requirements'), 'Should mention no requirements');
  });

  // Test validateItemSkillRequirements with item with string stats_json
  await asyncTest('validateItemSkillRequirements parses string stats_json', async () => {
    const item = { id: 1, name: 'Simple Sword', stats_json: '{}' };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    assertEqual(result.success, true);
  });

  // Test validateItemSkillRequirements with item with requiresSkill
  await asyncTest('validateItemSkillRequirements checks requiresSkill format', async () => {
    const item = {
      id: 1,
      name: 'Magic Staff',
      stats_json: { requiresSkill: 'staves', requiresSkillLevel: 10 }
    };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    // Will fail since character doesn't have skill (default level 1)
    assertEqual(result.success, false);
    assert(result.message.includes('Cannot use'), 'Should mention cannot use');
  });

  // Test validateItemSkillRequirements with skillRequirements array
  await asyncTest('validateItemSkillRequirements checks skillRequirements array', async () => {
    const item = {
      id: 1,
      name: 'Epic Armor',
      stats_json: {
        skillRequirements: [
          { skillName: 'defense', level: 25 }
        ]
      }
    };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    assertEqual(result.success, false);
    assertEqual(result.unmetCount, 1);
  });

  // Test validateRecipeSkillRequirements with null recipe
  await asyncTest('validateRecipeSkillRequirements returns error for null recipe', async () => {
    const result = await skillValidationService.validateRecipeSkillRequirements(1, null);
    assertEqual(result.success, false);
    assert(result.error.includes('Recipe is required'), 'Should mention recipe required');
  });

  // Test validateRecipeSkillRequirements with recipe with no requirements
  await asyncTest('validateRecipeSkillRequirements returns success for recipe without requirements', async () => {
    const recipe = { id: 1, name: 'Simple Potion', skill_required: null, materials_json: {} };
    const result = await skillValidationService.validateRecipeSkillRequirements(1, recipe);
    assertEqual(result.success, true);
  });

  // Test validateRecipeSkillRequirements with skill_required format skill:level
  await asyncTest('validateRecipeSkillRequirements parses skill:level format', async () => {
    const recipe = { id: 1, name: 'Iron Sword', skill_required: 'blacksmithing:15', materials_json: '{}' };
    const result = await skillValidationService.validateRecipeSkillRequirements(1, recipe);
    assertEqual(result.success, false);
    assertEqual(result.requirements.length, 1);
    assertEqual(result.requirements[0].requiredLevel, 15);
  });

  // Test validateRecipeSkillRequirements with skill_required format skill only
  await asyncTest('validateRecipeSkillRequirements parses skill only format (defaults to level 1)', async () => {
    const recipe = { id: 1, name: 'Basic Potion', skill_required: 'alchemy', materials_json: '{}' };
    const result = await skillValidationService.validateRecipeSkillRequirements(1, recipe);
    // Level 1 requirement, default skill is 1, should pass
    assertEqual(result.success, true);
  });

  // Test validateConnectionSkillRequirements with null connection
  await asyncTest('validateConnectionSkillRequirements returns error for null connection', async () => {
    const result = await skillValidationService.validateConnectionSkillRequirements(1, null);
    assertEqual(result.success, false);
    assert(result.error.includes('Connection is required'), 'Should mention connection required');
  });

  // Test validateConnectionSkillRequirements with connection without requirements
  await asyncTest('validateConnectionSkillRequirements returns success for connection without requirements', async () => {
    const connection = { id: 1, displayName: 'Open Door', keyword: 'door' };
    const result = await skillValidationService.validateConnectionSkillRequirements(1, connection);
    assertEqual(result.success, true);
  });

  // Test validateConnectionSkillRequirements with requiresSkill
  await asyncTest('validateConnectionSkillRequirements checks requiresSkill', async () => {
    const connection = { id: 1, displayName: 'Hidden Passage', keyword: 'passage', requiresSkill: 'stealth', requiresSkillLevel: 20 };
    const result = await skillValidationService.validateConnectionSkillRequirements(1, connection);
    assertEqual(result.success, false);
    assert(result.message.includes('Cannot use'), 'Should mention cannot use');
  });

  // Test validateAbilitySkillRequirements with null ability
  await asyncTest('validateAbilitySkillRequirements returns error for null ability', async () => {
    const result = await skillValidationService.validateAbilitySkillRequirements(1, null);
    assertEqual(result.success, false);
    assert(result.error.includes('Ability is required'), 'Should mention ability required');
  });

  // Test validateAbilitySkillRequirements with ability without requirements
  await asyncTest('validateAbilitySkillRequirements returns success for ability without requirements', async () => {
    const ability = { id: 1, name: 'Basic Strike' };
    const result = await skillValidationService.validateAbilitySkillRequirements(1, ability);
    assertEqual(result.success, true);
  });

  // Test validateAbilitySkillRequirements with requiresSkill
  await asyncTest('validateAbilitySkillRequirements checks requiresSkill', async () => {
    const ability = { id: 1, name: 'Fireball', requiresSkill: 'fire_magic', requiresSkillLevel: 30 };
    const result = await skillValidationService.validateAbilitySkillRequirements(1, ability);
    assertEqual(result.success, false);
  });

  // Test validateAbilitySkillRequirements with skillRequirements array
  await asyncTest('validateAbilitySkillRequirements checks skillRequirements array', async () => {
    const ability = {
      id: 1,
      name: 'Arcane Nova',
      skillRequirements: [
        { skillName: 'arcane_magic', level: 25 },
        { skillName: 'fire_magic', level: 15 }
      ]
    };
    const result = await skillValidationService.validateAbilitySkillRequirements(1, ability);
    assertEqual(result.success, false);
    assertEqual(result.unmetCount, 2);
  });

  // Test getMissingRequirements
  await asyncTest('getMissingRequirements returns empty for met requirements', async () => {
    // Level 1 requirement, default skill is 1
    const result = await skillValidationService.getMissingRequirements(1, [
      { skillName: 'swords', level: 1 }
    ]);
    assertEqual(result.length, 0);
  });

  // Test getMissingRequirements with unmet requirements
  await asyncTest('getMissingRequirements returns detailed info for unmet requirements', async () => {
    const result = await skillValidationService.getMissingRequirements(1, [
      { skillName: 'swords', level: 50 }
    ]);
    assertEqual(result.length, 1);
    assertEqual(result[0].skillName, 'swords');
    assertEqual(result[0].requiredLevel, 50);
    assertEqual(result[0].currentLevel, 1);
    assertEqual(result[0].deficit, 49);
    assert(result[0].suggestion.includes('Train'), 'Should have training suggestion');
  });

  // Test meetsSkillRequirement simple API
  await asyncTest('meetsSkillRequirement returns boolean for met requirement', async () => {
    const result = await skillValidationService.meetsSkillRequirement(1, 'swords', 1);
    assertEqual(result, true);
  });

  // Test meetsSkillRequirement simple API unmet
  await asyncTest('meetsSkillRequirement returns false for unmet requirement', async () => {
    const result = await skillValidationService.meetsSkillRequirement(1, 'swords', 50);
    assertEqual(result, false);
  });

  // Test meetsAllSkillRequirements
  await asyncTest('meetsAllSkillRequirements returns true when all met', async () => {
    const result = await skillValidationService.meetsAllSkillRequirements(1, [
      { skillName: 'swords', level: 1 },
      { skillName: 'defense', level: 1 }
    ]);
    assertEqual(result, true);
  });

  // Test meetsAllSkillRequirements with one unmet
  await asyncTest('meetsAllSkillRequirements returns false when one unmet', async () => {
    const result = await skillValidationService.meetsAllSkillRequirements(1, [
      { skillName: 'swords', level: 1 },
      { skillName: 'defense', level: 50 }
    ]);
    assertEqual(result, false);
  });

  // Test meetsAnySkillRequirement with one met
  await asyncTest('meetsAnySkillRequirement returns true when one met', async () => {
    const result = await skillValidationService.meetsAnySkillRequirement(1, [
      { skillName: 'swords', level: 1 },
      { skillName: 'defense', level: 50 }
    ]);
    assertEqual(result, true);
  });

  // Test meetsAnySkillRequirement with none met
  await asyncTest('meetsAnySkillRequirement returns false when none met', async () => {
    const result = await skillValidationService.meetsAnySkillRequirement(1, [
      { skillName: 'swords', level: 50 },
      { skillName: 'defense', level: 50 }
    ]);
    assertEqual(result, false);
  });

  // Test validateSkillRequirements with ANY type
  await asyncTest('validateSkillRequirements with ANY type succeeds if one requirement met', async () => {
    const result = await skillValidationService.validateSkillRequirements(1, [
      { skillName: 'swords', level: 1 },
      { skillName: 'swords', level: 100 }
    ], 'any');
    assertEqual(result.success, true);
    assertEqual(result.requirementType, 'any');
    assert(result.metCount >= 1, 'Should have at least one met');
  });

  // Test validateSkillRequirements with ALL type
  await asyncTest('validateSkillRequirements with ALL type fails if one requirement unmet', async () => {
    const result = await skillValidationService.validateSkillRequirements(1, [
      { skillName: 'swords', level: 1 },
      { skillName: 'swords', level: 100 }
    ], 'all');
    assertEqual(result.success, false);
    assertEqual(result.requirementType, 'all');
  });

  // Test validateSkillRequirement returns detailed info for success
  await asyncTest('validateSkillRequirement returns exceeded amount on success', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'swords', 1);
    assertEqual(result.success, true);
    assert(result.exceeded !== undefined, 'Should have exceeded property');
    assertEqual(result.exceeded, 0); // Level 1, requires 1, exceeded by 0
  });

  // Test validateSkillRequirement returns deficit on failure
  await asyncTest('validateSkillRequirement returns deficit on failure', async () => {
    const result = await skillValidationService.validateSkillRequirement(1, 'swords', 10);
    assertEqual(result.success, false);
    assertEqual(result.deficit, 9); // Requires 10, have 1
  });

  // Test handling of various requirement formats
  await asyncTest('validateSkillRequirements handles mixed requirement formats', async () => {
    const result = await skillValidationService.validateSkillRequirements(1, [
      { skillName: 'swords', level: 1 },
      { skill: 'axes', requiredLevel: 1 },
      { name: 'maces', minLevel: 1 }
    ]);
    // All at level 1 should pass
    assertEqual(result.success, true);
    assertEqual(result.totalRequirements, 3);
  });

  // Test skipping invalid requirement objects
  await asyncTest('validateSkillRequirements skips invalid requirement objects', async () => {
    const result = await skillValidationService.validateSkillRequirements(1, [
      null,
      undefined,
      'string',
      { skillName: 'swords', level: 1 }
    ]);
    // Should only process the valid one
    assertEqual(result.totalRequirements, 1);
    assertEqual(result.success, true);
  });

  // Test with invalid stats_json string
  await asyncTest('validateItemSkillRequirements handles invalid JSON string', async () => {
    const item = { id: 1, name: 'Broken Item', stats_json: 'not valid json' };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    assertEqual(result.success, true); // No requirements parsed
  });

  // Test requirements.skills format for items
  await asyncTest('validateItemSkillRequirements handles requirements.skills format', async () => {
    const item = {
      id: 1,
      name: 'Complex Item',
      stats_json: {
        requirements: {
          skills: [
            { skillName: 'blacksmithing', level: 20 }
          ]
        }
      }
    };
    const result = await skillValidationService.validateItemSkillRequirements(1, item);
    assertEqual(result.success, false);
    assertEqual(result.unmetCount, 1);
  });

  // Test connection with keyword fallback for displayName
  await asyncTest('validateConnectionSkillRequirements uses keyword as fallback displayName', async () => {
    const connection = { id: 1, keyword: 'secret', requiresSkill: 'perception', requiresSkillLevel: 10 };
    const result = await skillValidationService.validateConnectionSkillRequirements(1, connection);
    assert(result.connection.displayName === 'secret', 'Should use keyword as displayName');
  });
}

// Run async tests
runAsyncTests().then(() => {
  console.log(`\n=== Test Results ===`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total: ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    process.exit(1);
  }
});
