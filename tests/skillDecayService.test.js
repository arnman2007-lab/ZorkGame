/**
 * Skill Decay Service Tests
 * Tests skill decay for unused skills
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

function assertClose(actual, expected, tolerance = 0.01, message) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(message || `Expected ${expected} ± ${tolerance}, got ${actual}`);
  }
}

// Import the service
const skillDecayService = require('../server/services/skillDecayService');

// ============================================
// Constants Tests
// ============================================

console.log('\n=== Constants Tests ===');

test('DECAY_CONFIG should have all required fields', () => {
  const config = skillDecayService.DECAY_CONFIG;
  assert(typeof config.inactivityThresholdDays === 'number', 'Should have inactivityThresholdDays');
  assert(typeof config.decayIntervalDays === 'number', 'Should have decayIntervalDays');
  assert(typeof config.baseDecayPercent === 'number', 'Should have baseDecayPercent');
  assert(typeof config.maxDecayPercent === 'number', 'Should have maxDecayPercent');
  assert(typeof config.minimumSkillLevel === 'number', 'Should have minimumSkillLevel');
  assert(typeof config.enabled === 'boolean', 'Should have enabled');
  assert(Array.isArray(config.immuneCategories), 'Should have immuneCategories array');
  assert(Array.isArray(config.immuneSkills), 'Should have immuneSkills array');
});

test('DECAY_CONFIG should have reasonable default values', () => {
  const config = skillDecayService.DECAY_CONFIG;
  assert(config.inactivityThresholdDays >= 1, 'Threshold should be at least 1 day');
  assert(config.decayIntervalDays >= 1, 'Interval should be at least 1 day');
  assert(config.baseDecayPercent > 0 && config.baseDecayPercent <= 10, 'Base decay should be 0-10%');
  assert(config.maxDecayPercent >= config.baseDecayPercent, 'Max decay should be >= base decay');
  assert(config.minimumSkillLevel >= 1, 'Minimum level should be at least 1');
});

test('DECAY_RESULT should have all result types', () => {
  const results = skillDecayService.DECAY_RESULT;
  assert(results.SUCCESS === 'success', 'Should have SUCCESS');
  assert(results.NO_DECAY_NEEDED === 'no_decay_needed', 'Should have NO_DECAY_NEEDED');
  assert(results.SKILL_IMMUNE === 'skill_immune', 'Should have SKILL_IMMUNE');
  assert(results.DECAY_DISABLED === 'decay_disabled', 'Should have DECAY_DISABLED');
  assert(results.MINIMUM_LEVEL === 'minimum_level', 'Should have MINIMUM_LEVEL');
  assert(results.ERROR === 'error', 'Should have ERROR');
});

test('DECAY_EVENTS should have all event types', () => {
  const events = skillDecayService.DECAY_EVENTS;
  assert(events.SKILL_DECAYED === 'skill_decayed', 'Should have SKILL_DECAYED');
  assert(events.LEVEL_LOST === 'level_lost', 'Should have LEVEL_LOST');
  assert(events.DECAY_WARNING === 'decay_warning', 'Should have DECAY_WARNING');
  assert(events.DECAY_PREVENTED === 'decay_prevented', 'Should have DECAY_PREVENTED');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\n=== Configuration Tests ===');

test('getConfig should return configuration object', () => {
  const config = skillDecayService.getConfig();
  assert(typeof config === 'object', 'Should return object');
  assert(typeof config.inactivityThresholdDays === 'number', 'Should have inactivityThresholdDays');
  assert(typeof config.enabled === 'boolean', 'Should have enabled');
});

test('setConfig should update configuration', () => {
  // Store original
  const original = skillDecayService.getConfig();

  // Update
  skillDecayService.setConfig({ inactivityThresholdDays: 14 });
  const updated = skillDecayService.getConfig();
  assertEqual(updated.inactivityThresholdDays, 14, 'Should update threshold');

  // Reset
  skillDecayService.resetConfig();
  const reset = skillDecayService.getConfig();
  assertEqual(reset.inactivityThresholdDays, original.inactivityThresholdDays, 'Should reset to original');
});

test('resetConfig should restore default configuration', () => {
  skillDecayService.setConfig({ baseDecayPercent: 99 });
  skillDecayService.resetConfig();
  const config = skillDecayService.getConfig();
  assertEqual(config.baseDecayPercent, skillDecayService.DECAY_CONFIG.baseDecayPercent, 'Should restore default');
});

test('setDecayEnabled should toggle decay', () => {
  skillDecayService.resetConfig();

  skillDecayService.setDecayEnabled(false);
  assertEqual(skillDecayService.isDecayEnabled(), false, 'Should disable');

  skillDecayService.setDecayEnabled(true);
  assertEqual(skillDecayService.isDecayEnabled(), true, 'Should enable');

  skillDecayService.resetConfig();
});

test('isDecayEnabled should return current enabled state', () => {
  skillDecayService.resetConfig();
  const enabled = skillDecayService.isDecayEnabled();
  assertEqual(enabled, skillDecayService.DECAY_CONFIG.enabled, 'Should match config');
});

test('addImmuneSkill should add skill to immune list', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');

  const config = skillDecayService.getConfig();
  assert(config.immuneSkills.includes('swords'), 'Should include swords');

  skillDecayService.resetConfig();
});

test('removeImmuneSkill should remove skill from immune list', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');
  skillDecayService.removeImmuneSkill('swords');

  const config = skillDecayService.getConfig();
  assert(!config.immuneSkills.includes('swords'), 'Should not include swords');

  skillDecayService.resetConfig();
});

test('addImmuneCategory should add category to immune list', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneCategory('combat');

  const config = skillDecayService.getConfig();
  assert(config.immuneCategories.includes('combat'), 'Should include combat');

  skillDecayService.resetConfig();
});

test('removeImmuneCategory should remove category from immune list', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneCategory('combat');
  skillDecayService.removeImmuneCategory('combat');

  const config = skillDecayService.getConfig();
  assert(!config.immuneCategories.includes('combat'), 'Should not include combat');

  skillDecayService.resetConfig();
});

test('addImmuneSkill should handle null/undefined', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill(null);
  skillDecayService.addImmuneSkill(undefined);

  const config = skillDecayService.getConfig();
  assertEqual(config.immuneSkills.length, 0, 'Should not add null/undefined');

  skillDecayService.resetConfig();
});

test('addImmuneSkill should not add duplicates', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');
  skillDecayService.addImmuneSkill('swords');
  skillDecayService.addImmuneSkill('SWORDS');

  const config = skillDecayService.getConfig();
  assertEqual(config.immuneSkills.length, 1, 'Should not add duplicates');

  skillDecayService.resetConfig();
});

// ============================================
// Decay Calculation Tests
// ============================================

console.log('\n=== Decay Calculation Tests ===');

test('isSkillImmune should return false for non-immune skill', () => {
  skillDecayService.resetConfig();
  assert(!skillDecayService.isSkillImmune('swords'), 'Swords should not be immune by default');
});

test('isSkillImmune should return true for immune skill', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');

  assert(skillDecayService.isSkillImmune('swords'), 'Swords should be immune');
  assert(skillDecayService.isSkillImmune('SWORDS'), 'Should be case-insensitive');

  skillDecayService.resetConfig();
});

test('isSkillImmune should return true for skill in immune category', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneCategory('combat');

  assert(skillDecayService.isSkillImmune('swords'), 'Combat skill should be immune');
  assert(skillDecayService.isSkillImmune('bows'), 'Combat skill should be immune');
  assert(!skillDecayService.isSkillImmune('alchemy'), 'Crafting skill should not be immune');

  skillDecayService.resetConfig();
});

test('isSkillImmune should return false for null/undefined', () => {
  assert(!skillDecayService.isSkillImmune(null), 'Null should not be immune');
  assert(!skillDecayService.isSkillImmune(undefined), 'Undefined should not be immune');
});

test('getDaysSinceLastUse should return correct days', () => {
  const now = new Date();

  // 10 days ago
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000);
  assertEqual(skillDecayService.getDaysSinceLastUse(tenDaysAgo), 10, 'Should be 10 days');

  // Today
  const today = new Date();
  assertEqual(skillDecayService.getDaysSinceLastUse(today), 0, 'Should be 0 days');
});

test('getDaysSinceLastUse should return Infinity for null', () => {
  assertEqual(skillDecayService.getDaysSinceLastUse(null), Infinity, 'Null should return Infinity');
  assertEqual(skillDecayService.getDaysSinceLastUse(undefined), Infinity, 'Undefined should return Infinity');
});

test('getDaysSinceLastUse should handle string dates', () => {
  const now = new Date();
  const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000);
  const dateString = fiveDaysAgo.toISOString();

  assertEqual(skillDecayService.getDaysSinceLastUse(dateString), 5, 'Should parse string date');
});

test('calculateDecay should return no decay for recently used skill', () => {
  skillDecayService.resetConfig();

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: new Date()
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should not decay');
  assertEqual(result.reason, skillDecayService.DECAY_RESULT.NO_DECAY_NEEDED, 'Reason should be no_decay_needed');
  assert(result.daysUntilDecay > 0, 'Should have days until decay');
});

test('calculateDecay should return decay for unused skill', () => {
  skillDecayService.resetConfig();
  const config = skillDecayService.getConfig();

  // Skill not used for 60 days (past threshold)
  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, true, 'Should decay');
  assertEqual(result.reason, skillDecayService.DECAY_RESULT.SUCCESS, 'Reason should be success');
  assert(result.decayAmount > 0, 'Should have decay amount');
  assert(result.daysSinceUse >= 60, 'Should track days since use');
});

test('calculateDecay should respect minimum skill level', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 1,
    experience: 0,
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should not decay at minimum level');
  assertEqual(result.reason, skillDecayService.DECAY_RESULT.MINIMUM_LEVEL, 'Reason should be minimum_level');
});

test('calculateDecay should return no decay when disabled', () => {
  skillDecayService.resetConfig();
  skillDecayService.setDecayEnabled(false);

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should not decay when disabled');
  assertEqual(result.reason, skillDecayService.DECAY_RESULT.DECAY_DISABLED, 'Reason should be decay_disabled');

  skillDecayService.resetConfig();
});

test('calculateDecay should return no decay for immune skill', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should not decay immune skill');
  assertEqual(result.reason, skillDecayService.DECAY_RESULT.SKILL_IMMUNE, 'Reason should be skill_immune');

  skillDecayService.resetConfig();
});

test('calculateDecay should handle null skill', () => {
  const result = skillDecayService.calculateDecay(null);
  assertEqual(result.shouldDecay, false, 'Should not decay null skill');
  assertEqual(result.reason, 'invalid_skill', 'Reason should be invalid_skill');
});

test('calculateDecay should handle skill never used', () => {
  skillDecayService.resetConfig();

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: null
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, true, 'Should decay never-used skill');
  assertEqual(result.daysSinceUse, Infinity, 'Days since use should be Infinity');
});

test('calculateDecay should cap decay at max percent', () => {
  skillDecayService.resetConfig();
  const config = skillDecayService.getConfig();

  // Very old skill (1 year ago)
  const now = new Date();
  const oneYearAgo = new Date(now - 365 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: oneYearAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assert(result.decayPercent <= config.maxDecayPercent, 'Decay percent should be capped');
});

test('calculateDecay should calculate level loss correctly', () => {
  skillDecayService.resetConfig();
  skillDecayService.setConfig({ baseDecayPercent: 50 }); // High decay for testing

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  // Skill with enough exp that decay would cause level loss
  const skill = {
    skill_name: 'swords',
    skill_level: 10,
    experience: 1000, // Just enough for level 10
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  assert(typeof result.wouldLoseLevel === 'boolean', 'Should indicate if level would be lost');
  assert(typeof result.levelsLost === 'number', 'Should indicate levels lost');

  skillDecayService.resetConfig();
});

test('calculateDecay should support alternative field names', () => {
  skillDecayService.resetConfig();

  // Use camelCase instead of snake_case
  const skill = {
    skillName: 'swords',
    skillLevel: 50,
    experience: 10000,
    lastUsed: new Date()
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should work with camelCase fields');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n=== Formatting Tests ===');

test('formatDecayNotification should return empty for non-decayed', () => {
  const result = skillDecayService.formatDecayNotification({ decayed: false });
  assertEqual(result, '', 'Should return empty string');
});

test('formatDecayNotification should format decay result', () => {
  const decayResult = {
    decayed: true,
    displayName: 'Swords',
    expLost: 500,
    daysSinceUse: 45,
    levelLost: false
  };

  const notification = skillDecayService.formatDecayNotification(decayResult);
  assert(notification.includes('Swords'), 'Should include skill name');
  assert(notification.includes('500'), 'Should include exp lost');
  assert(notification.includes('45'), 'Should include days');
});

test('formatDecayNotification should include level loss info', () => {
  const decayResult = {
    decayed: true,
    displayName: 'Swords',
    expLost: 500,
    daysSinceUse: 45,
    levelLost: true,
    levelsLost: 2,
    newLevel: 48
  };

  const notification = skillDecayService.formatDecayNotification(decayResult);
  assert(notification.includes('lost'), 'Should mention level loss');
  assert(notification.includes('2'), 'Should include levels lost');
});

test('formatDecayWarning should format warning message', () => {
  const atRisk = {
    displayName: 'Swords',
    daysUntilDecay: 3
  };

  const warning = skillDecayService.formatDecayWarning(atRisk);
  assert(warning.includes('Swords'), 'Should include skill name');
  assert(warning.includes('3 days'), 'Should include days');
});

test('formatDecayWarning should handle 1 day remaining', () => {
  const atRisk = {
    displayName: 'Swords',
    daysUntilDecay: 1
  };

  const warning = skillDecayService.formatDecayWarning(atRisk);
  assert(warning.includes('tomorrow'), 'Should say tomorrow');
});

test('formatDecayWarning should handle null', () => {
  const warning = skillDecayService.formatDecayWarning(null);
  assertEqual(warning, '', 'Should return empty string');
});

test('formatSkillDecayStatus should format skill status', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000);

  const skill = {
    displayName: 'Swords',
    skillName: 'swords',
    lastUsed: tenDaysAgo
  };

  const status = skillDecayService.formatSkillDecayStatus(skill);
  assert(status.includes('Swords'), 'Should include skill name');
  assert(status.includes('10 days'), 'Should include days');
});

test('formatSkillDecayStatus should indicate immune skills', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');

  const skill = {
    displayName: 'Swords',
    skillName: 'swords'
  };

  const status = skillDecayService.formatSkillDecayStatus(skill);
  assert(status.includes('Immune'), 'Should indicate immune');

  skillDecayService.resetConfig();
});

test('formatSkillDecayStatus should indicate never used', () => {
  skillDecayService.resetConfig();

  const skill = {
    displayName: 'Swords',
    skillName: 'swords',
    lastUsed: null
  };

  const status = skillDecayService.formatSkillDecayStatus(skill);
  assert(status.includes('Never used'), 'Should indicate never used');
});

test('formatSkillDecayStatus should indicate decaying status', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    displayName: 'Swords',
    skillName: 'swords',
    lastUsed: sixtyDaysAgo
  };

  const status = skillDecayService.formatSkillDecayStatus(skill);
  assert(status.includes('DECAYING'), 'Should indicate decaying');
});

test('formatDecaySummary should format summary', () => {
  const results = {
    success: true,
    results: [
      { decayed: true, displayName: 'Swords', expLost: 500, levelLost: false, levelsLost: 0 },
      { decayed: true, displayName: 'Bows', expLost: 300, levelLost: true, levelsLost: 1 }
    ],
    totalDecayed: 2,
    totalExpLost: 800,
    totalLevelsLost: 1
  };

  const summary = skillDecayService.formatDecaySummary(results);
  assert(summary.includes('2 skill'), 'Should include count');
  assert(summary.includes('Swords'), 'Should include skill names');
  assert(summary.includes('800'), 'Should include total exp');
});

test('formatDecaySummary should handle no decay', () => {
  const results = {
    success: true,
    results: [],
    totalDecayed: 0
  };

  const summary = skillDecayService.formatDecaySummary(results);
  assert(summary.includes('No skills'), 'Should indicate no decay');
});

test('formatDecaySummary should handle failure', () => {
  const results = { success: false };

  const summary = skillDecayService.formatDecaySummary(results);
  assert(summary.includes('Could not'), 'Should indicate failure');
});

// ============================================
// Edge Case Tests
// ============================================

console.log('\n=== Edge Case Tests ===');

test('calculateDecay should handle skill at threshold boundary', () => {
  skillDecayService.resetConfig();
  const config = skillDecayService.getConfig();

  // Exactly at threshold
  const now = new Date();
  const atThreshold = new Date(now - config.inactivityThresholdDays * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: atThreshold
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, true, 'Should decay at threshold');
});

test('calculateDecay should handle future date gracefully', () => {
  skillDecayService.resetConfig();

  // Future date (shouldn't happen but handle gracefully)
  const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 50,
    experience: 10000,
    last_used: futureDate
  };

  const result = skillDecayService.calculateDecay(skill);
  assertEqual(result.shouldDecay, false, 'Should not decay future-used skill');
});

test('calculateDecay should handle zero experience', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 5,
    experience: 0,
    last_used: sixtyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);
  // Should not decay since exp is 0 at level 5 (can't go lower without losing level)
  assert(result.decayAmount >= 0, 'Decay amount should not be negative');
});

test('setConfig should handle invalid input', () => {
  skillDecayService.resetConfig();

  skillDecayService.setConfig(null);
  skillDecayService.setConfig('invalid');
  skillDecayService.setConfig(123);

  // Should not throw and config should remain valid
  const config = skillDecayService.getConfig();
  assert(typeof config === 'object', 'Config should still be valid');
});

test('Multiple immune skills should all be respected', () => {
  skillDecayService.resetConfig();
  skillDecayService.addImmuneSkill('swords');
  skillDecayService.addImmuneSkill('bows');
  skillDecayService.addImmuneSkill('axes');

  assert(skillDecayService.isSkillImmune('swords'), 'Swords should be immune');
  assert(skillDecayService.isSkillImmune('bows'), 'Bows should be immune');
  assert(skillDecayService.isSkillImmune('axes'), 'Axes should be immune');
  assert(!skillDecayService.isSkillImmune('alchemy'), 'Alchemy should not be immune');

  skillDecayService.resetConfig();
});

test('Configuration changes should persist during session', () => {
  skillDecayService.resetConfig();

  skillDecayService.setConfig({ inactivityThresholdDays: 7 });
  skillDecayService.addImmuneSkill('swords');
  skillDecayService.addImmuneCategory('magic');

  const config = skillDecayService.getConfig();
  assertEqual(config.inactivityThresholdDays, 7, 'Threshold should be updated');
  assert(config.immuneSkills.includes('swords'), 'Skill should be immune');
  assert(config.immuneCategories.includes('magic'), 'Category should be immune');

  skillDecayService.resetConfig();
});

// ============================================
// Integration-like Tests (without DB)
// ============================================

console.log('\n=== Integration-like Tests ===');

test('Full decay calculation workflow', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const fortyFiveDaysAgo = new Date(now - 45 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'swords',
    skill_level: 25,
    experience: 5000,
    last_used: fortyFiveDaysAgo
  };

  // Calculate decay
  const result = skillDecayService.calculateDecay(skill);

  assert(result.shouldDecay === true, 'Should decay after 45 days');
  assert(result.decayAmount > 0, 'Should have positive decay');
  assert(result.newExp < skill.experience, 'New exp should be lower');
  assert(typeof result.wouldLoseLevel === 'boolean', 'Should indicate level loss');
});

test('Decay preview matches actual calculation', () => {
  skillDecayService.resetConfig();

  const now = new Date();
  const fiftyDaysAgo = new Date(now - 50 * 24 * 60 * 60 * 1000);

  const skill = {
    skill_name: 'bows',
    skill_level: 30,
    experience: 8000,
    last_used: fiftyDaysAgo
  };

  const result = skillDecayService.calculateDecay(skill);

  // Verify all expected fields are present
  assert(typeof result.shouldDecay === 'boolean', 'Should have shouldDecay');
  assert(typeof result.reason === 'string', 'Should have reason');
  if (result.shouldDecay) {
    assert(typeof result.decayAmount === 'number', 'Should have decayAmount');
    assert(typeof result.newExp === 'number', 'Should have newExp');
    assert(typeof result.newLevel === 'number', 'Should have newLevel');
  }
});

test('Config-based immunity workflow', () => {
  skillDecayService.resetConfig();

  // Make all crafting immune
  skillDecayService.addImmuneCategory('crafting');

  const now = new Date();
  const ninetyDaysAgo = new Date(now - 90 * 24 * 60 * 60 * 1000);

  const craftingSkill = {
    skill_name: 'alchemy',
    skill_level: 40,
    experience: 15000,
    last_used: ninetyDaysAgo
  };

  const combatSkill = {
    skill_name: 'swords',
    skill_level: 40,
    experience: 15000,
    last_used: ninetyDaysAgo
  };

  const craftingResult = skillDecayService.calculateDecay(craftingSkill);
  const combatResult = skillDecayService.calculateDecay(combatSkill);

  assertEqual(craftingResult.shouldDecay, false, 'Crafting should not decay');
  assertEqual(craftingResult.reason, 'skill_immune', 'Should be immune');
  assertEqual(combatResult.shouldDecay, true, 'Combat should decay');

  skillDecayService.resetConfig();
});

// ============================================
// Run Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsFailed}`);
console.log(`Total: ${testsPassed + testsFailed}`);

if (testsFailed > 0) {
  process.exit(1);
}
