/**
 * Tests for Skills Command
 */

const skillsCommand = require('../server/commands/skillsCommand');
const skillExperienceService = require('../server/services/skillExperienceService');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
  asyncTests.push(promise);
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Skills Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isSkillsCommand function', () => {
  assert(typeof skillsCommand.isSkillsCommand === 'function');
});

test('module exports parseSkillsCommand function', () => {
  assert(typeof skillsCommand.parseSkillsCommand === 'function');
});

test('module exports executeSkills function', () => {
  assert(typeof skillsCommand.executeSkills === 'function');
});

test('module exports executeSkillsCommand function', () => {
  assert(typeof skillsCommand.executeSkillsCommand === 'function');
});

test('module exports executeAllSkills function', () => {
  assert(typeof skillsCommand.executeAllSkills === 'function');
});

test('module exports executeCategorySkills function', () => {
  assert(typeof skillsCommand.executeCategorySkills === 'function');
});

test('module exports executeSkillDetail function', () => {
  assert(typeof skillsCommand.executeSkillDetail === 'function');
});

test('module exports formatSkillsResult function', () => {
  assert(typeof skillsCommand.formatSkillsResult === 'function');
});

test('module exports formatSkillLine function', () => {
  assert(typeof skillsCommand.formatSkillLine === 'function');
});

test('module exports getSkillsAliases function', () => {
  assert(typeof skillsCommand.getSkillsAliases === 'function');
});

test('module exports getSkillsPrefixes function', () => {
  assert(typeof skillsCommand.getSkillsPrefixes === 'function');
});

test('module exports getCategoryAliases function', () => {
  assert(typeof skillsCommand.getCategoryAliases === 'function');
});

test('module exports SKILLS_ALIASES array', () => {
  assert(Array.isArray(skillsCommand.SKILLS_ALIASES));
  assert(skillsCommand.SKILLS_ALIASES.length > 0);
});

test('module exports SKILLS_PREFIXES array', () => {
  assert(Array.isArray(skillsCommand.SKILLS_PREFIXES));
  assert(skillsCommand.SKILLS_PREFIXES.length > 0);
});

test('module exports SUBCOMMAND_TYPES object', () => {
  assert(typeof skillsCommand.SUBCOMMAND_TYPES === 'object');
  assert(skillsCommand.SUBCOMMAND_TYPES.ALL === 'all');
  assert(skillsCommand.SUBCOMMAND_TYPES.CATEGORY === 'category');
  assert(skillsCommand.SUBCOMMAND_TYPES.DETAIL === 'detail');
});

test('module exports CATEGORY_ALIASES object', () => {
  assert(typeof skillsCommand.CATEGORY_ALIASES === 'object');
});

// ==========================================
// isSkillsCommand Tests
// ==========================================

console.log('\n--- isSkillsCommand Tests ---');

test('recognizes "skills" command', () => {
  assert(skillsCommand.isSkillsCommand('skills') === true);
});

test('recognizes "skill" command', () => {
  assert(skillsCommand.isSkillsCommand('skill') === true);
});

test('recognizes "abilities" command', () => {
  assert(skillsCommand.isSkillsCommand('abilities') === true);
});

test('recognizes "talents" command', () => {
  assert(skillsCommand.isSkillsCommand('talents') === true);
});

test('recognizes "proficiencies" command', () => {
  assert(skillsCommand.isSkillsCommand('proficiencies') === true);
});

test('recognizes "stats skills" command', () => {
  assert(skillsCommand.isSkillsCommand('stats skills') === true);
});

test('recognizes "check skills" command', () => {
  assert(skillsCommand.isSkillsCommand('check skills') === true);
});

test('recognizes "view skills" command', () => {
  assert(skillsCommand.isSkillsCommand('view skills') === true);
});

test('recognizes skills with prefix (category)', () => {
  assert(skillsCommand.isSkillsCommand('skills combat') === true);
  assert(skillsCommand.isSkillsCommand('skills crafting') === true);
});

test('recognizes skills with prefix (skill name)', () => {
  assert(skillsCommand.isSkillsCommand('skills swords') === true);
  assert(skillsCommand.isSkillsCommand('skill mining') === true);
});

test('is case insensitive', () => {
  assert(skillsCommand.isSkillsCommand('SKILLS') === true);
  assert(skillsCommand.isSkillsCommand('Skills') === true);
  assert(skillsCommand.isSkillsCommand('ABILITIES') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(skillsCommand.isSkillsCommand('  skills  ') === true);
  assert(skillsCommand.isSkillsCommand(' abilities ') === true);
});

test('rejects null input', () => {
  assert(skillsCommand.isSkillsCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(skillsCommand.isSkillsCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(skillsCommand.isSkillsCommand('') === false);
});

test('rejects non-string input', () => {
  assert(skillsCommand.isSkillsCommand(123) === false);
  assert(skillsCommand.isSkillsCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(skillsCommand.isSkillsCommand('look') === false);
  assert(skillsCommand.isSkillsCommand('inventory') === false);
  assert(skillsCommand.isSkillsCommand('attack') === false);
  assert(skillsCommand.isSkillsCommand('money') === false);
});

// ==========================================
// parseSkillsCommand Tests
// ==========================================

console.log('\n--- parseSkillsCommand Tests ---');

test('parses "skills" correctly (show all)', () => {
  const result = skillsCommand.parseSkillsCommand('skills');
  assert(result.isSkills === true);
  assert(result.subcommand === 'all');
  assert(result.originalInput === 'skills');
});

test('parses "skill" correctly (show all)', () => {
  const result = skillsCommand.parseSkillsCommand('skill');
  assert(result.isSkills === true);
  assert(result.subcommand === 'all');
});

test('parses "abilities" correctly (show all)', () => {
  const result = skillsCommand.parseSkillsCommand('abilities');
  assert(result.isSkills === true);
  assert(result.subcommand === 'all');
});

test('parses "skills all" correctly', () => {
  const result = skillsCommand.parseSkillsCommand('skills all');
  assert(result.isSkills === true);
  assert(result.subcommand === 'all');
});

test('parses "skills list" correctly', () => {
  const result = skillsCommand.parseSkillsCommand('skills list');
  assert(result.isSkills === true);
  assert(result.subcommand === 'all');
});

test('parses category filter "skills combat"', () => {
  const result = skillsCommand.parseSkillsCommand('skills combat');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'combat');
});

test('parses category filter "skills crafting"', () => {
  const result = skillsCommand.parseSkillsCommand('skills crafting');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'crafting');
});

test('parses category filter "skills gathering"', () => {
  const result = skillsCommand.parseSkillsCommand('skills gathering');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'gathering');
});

test('parses category filter "skills magic"', () => {
  const result = skillsCommand.parseSkillsCommand('skills magic');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'magic');
});

test('parses category filter "skills utility"', () => {
  const result = skillsCommand.parseSkillsCommand('skills utility');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'utility');
});

test('parses category alias "skills weapons"', () => {
  const result = skillsCommand.parseSkillsCommand('skills weapons');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'combat');
});

test('parses category alias "skills professions"', () => {
  const result = skillsCommand.parseSkillsCommand('skills professions');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'crafting');
});

test('parses skill detail "skills swords"', () => {
  const result = skillsCommand.parseSkillsCommand('skills swords');
  assert(result.isSkills === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'swords');
});

test('parses skill detail "skills mining"', () => {
  const result = skillsCommand.parseSkillsCommand('skills mining');
  assert(result.isSkills === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'mining');
});

test('parses skill detail "skills fire_magic"', () => {
  const result = skillsCommand.parseSkillsCommand('skills fire_magic');
  assert(result.isSkills === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'fire_magic');
});

test('parses multi-word skill "skills two handed swords"', () => {
  const result = skillsCommand.parseSkillsCommand('skills two handed swords');
  assert(result.isSkills === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'two_handed_swords');
});

test('parses unknown skill as detail with flag', () => {
  const result = skillsCommand.parseSkillsCommand('skills unknownskill');
  assert(result.isSkills === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'unknownskill');
  assert(result.unknownSkill === true);
});

test('parses case insensitive input', () => {
  const result = skillsCommand.parseSkillsCommand('SKILLS COMBAT');
  assert(result.isSkills === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'combat');
});

test('returns error for null input', () => {
  const result = skillsCommand.parseSkillsCommand(null);
  assert(result.isSkills === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = skillsCommand.parseSkillsCommand(undefined);
  assert(result.isSkills === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = skillsCommand.parseSkillsCommand('');
  assert(result.isSkills === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = skillsCommand.parseSkillsCommand('   ');
  assert(result.isSkills === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = skillsCommand.parseSkillsCommand('look');
  assert(result.isSkills === false);
  assert(result.originalInput === 'look');
});

// ==========================================
// executeSkills Tests
// ==========================================

console.log('\n--- executeSkills Tests ---');

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await skillsCommand.executeSkills(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await skillsCommand.executeSkills(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await skillsCommand.executeSkills(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await skillsCommand.executeSkills('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('executeAllSkills returns empty skills for character with no skills', async () => {
  // This will return empty because no DB connection, but should succeed
  const result = await skillsCommand.executeAllSkills(9999);
  assert(result.success === true);
  assert(result.subcommand === 'all');
  assert(result.totalSkills === 0);
  assert(Array.isArray(result.skills));
  assert(typeof result.skillsByCategory === 'object');
});

asyncTest('executeCategorySkills returns error for missing category', async () => {
  const result = await skillsCommand.executeCategorySkills(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeCategorySkills returns empty for category with no skills', async () => {
  const result = await skillsCommand.executeCategorySkills(9999, 'combat');
  assert(result.success === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'combat');
  assert(result.count === 0);
});

asyncTest('executeSkillDetail returns error for missing skill name', async () => {
  const result = await skillsCommand.executeSkillDetail(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'VALIDATION_ERROR');
});

asyncTest('executeSkillDetail returns error for unknown skill', async () => {
  const result = await skillsCommand.executeSkillDetail(1, 'unknownskill', true);
  assert(result.success === false);
  assert(result.errorCode === 'UNKNOWN_SKILL');
  assert(result.error.includes('Unknown skill'));
});

asyncTest('executeSkillDetail returns data for valid skill', async () => {
  const result = await skillsCommand.executeSkillDetail(9999, 'swords');
  assert(result.success === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'swords');
  assert(result.displayName === 'Swords');
  assert(result.category === 'combat');
  assert(result.skillLevel === 1); // Default for non-existent character
  assert(result.rank === 'NOVICE');
  assert(result.rankName === 'Novice');
  assert(typeof result.progress === 'object');
  assert(Array.isArray(result.rankThresholds));
});

asyncTest('executeSkillDetail shows all rank thresholds', async () => {
  const result = await skillsCommand.executeSkillDetail(9999, 'mining');
  assert(result.success === true);
  assert(result.rankThresholds.length === 6); // NOVICE, APPRENTICE, JOURNEYMAN, EXPERT, MASTER, GRANDMASTER

  const rankNames = result.rankThresholds.map(t => t.rank);
  assert(rankNames.includes('NOVICE'));
  assert(rankNames.includes('APPRENTICE'));
  assert(rankNames.includes('JOURNEYMAN'));
  assert(rankNames.includes('EXPERT'));
  assert(rankNames.includes('MASTER'));
  assert(rankNames.includes('GRANDMASTER'));
});

// ==========================================
// executeSkillsCommand Tests
// ==========================================

console.log('\n--- executeSkillsCommand Tests ---');

asyncTest('returns not skills command for unrecognized input', async () => {
  const result = await skillsCommand.executeSkillsCommand(1, 'look');
  assert(result.success === false);
  assert(result.isSkillsCommand === false);
  assert(result.errorCode === 'NOT_SKILLS_COMMAND');
});

asyncTest('executes skills command for "skills" input', async () => {
  const result = await skillsCommand.executeSkillsCommand(9999, 'skills');
  assert(result.success === true);
  assert(result.isSkillsCommand === true);
  assert(result.subcommand === 'all');
});

asyncTest('executes skills command for "abilities" input', async () => {
  const result = await skillsCommand.executeSkillsCommand(9999, 'abilities');
  assert(result.success === true);
  assert(result.isSkillsCommand === true);
  assert(result.subcommand === 'all');
});

asyncTest('executes category filter for "skills combat" input', async () => {
  const result = await skillsCommand.executeSkillsCommand(9999, 'skills combat');
  assert(result.success === true);
  assert(result.isSkillsCommand === true);
  assert(result.subcommand === 'category');
  assert(result.category === 'combat');
});

asyncTest('executes skill detail for "skills swords" input', async () => {
  const result = await skillsCommand.executeSkillsCommand(9999, 'skills swords');
  assert(result.success === true);
  assert(result.isSkillsCommand === true);
  assert(result.subcommand === 'detail');
  assert(result.skillName === 'swords');
});

asyncTest('passes through invalid character error', async () => {
  const result = await skillsCommand.executeSkillsCommand(0, 'skills');
  assert(result.success === false);
  assert(result.isSkillsCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatSkillLine Tests
// ==========================================

console.log('\n--- formatSkillLine Tests ---');

test('formats skill with progress bar', () => {
  const skill = {
    skillName: 'swords',
    displayName: 'Swords',
    skillLevel: 5,
    rankName: 'Novice',
    progress: {
      progressPercent: 50,
      isMaxLevel: false
    }
  };
  const result = skillsCommand.formatSkillLine(skill);
  assert(result.includes('Swords'));
  assert(result.includes('Level 5'));
  assert(result.includes('(Novice)'));
  assert(result.includes('50%'));
  assert(result.includes('['));
});

test('formats skill without progress when showProgress is false', () => {
  const skill = {
    skillName: 'mining',
    displayName: 'Mining',
    skillLevel: 10,
    rankName: 'Apprentice',
    progress: {
      progressPercent: 25,
      isMaxLevel: false
    }
  };
  const result = skillsCommand.formatSkillLine(skill, { showProgress: false });
  assert(result.includes('Mining'));
  assert(result.includes('Level 10'));
  assert(result.includes('(Apprentice)'));
  assert(!result.includes('25%'));
});

test('formats max level skill without progress bar', () => {
  const skill = {
    skillName: 'alchemy',
    displayName: 'Alchemy',
    skillLevel: 100,
    rankName: 'Grandmaster',
    progress: {
      progressPercent: 100,
      isMaxLevel: true
    }
  };
  const result = skillsCommand.formatSkillLine(skill);
  assert(result.includes('Alchemy'));
  assert(result.includes('Level 100'));
  assert(result.includes('(Grandmaster)'));
  // No progress bar for max level
  assert(!result.includes('100%'));
});

// ==========================================
// formatSkillsResult Tests
// ==========================================

console.log('\n--- formatSkillsResult Tests ---');

test('formats empty skills message', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'all',
    totalSkills: 0,
    skills: [],
    skillsByCategory: {}
  });
  assert(result.includes('Your Skills'));
  assert(result.includes('You have not developed any skills yet'));
});

test('formats all skills with categories', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'all',
    totalSkills: 2,
    skills: [
      { skillName: 'swords', displayName: 'Swords', skillLevel: 5, rankName: 'Novice', category: 'combat', progress: { progressPercent: 50, isMaxLevel: false } },
      { skillName: 'mining', displayName: 'Mining', skillLevel: 10, rankName: 'Apprentice', category: 'gathering', progress: { progressPercent: 25, isMaxLevel: false } }
    ],
    skillsByCategory: {
      combat: [{ skillName: 'swords', displayName: 'Swords', skillLevel: 5, rankName: 'Novice', progress: { progressPercent: 50, isMaxLevel: false } }],
      crafting: [],
      gathering: [{ skillName: 'mining', displayName: 'Mining', skillLevel: 10, rankName: 'Apprentice', progress: { progressPercent: 25, isMaxLevel: false } }],
      magic: [],
      utility: []
    }
  });
  assert(result.includes('Your Skills'));
  assert(result.includes('Combat Skills'));
  assert(result.includes('Swords'));
  assert(result.includes('Gathering Skills'));
  assert(result.includes('Mining'));
  assert(result.includes('Total Skills: 2'));
});

test('formats category skills', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'category',
    category: 'combat',
    categoryDisplayName: 'Combat',
    count: 1,
    skills: [
      { skillName: 'swords', displayName: 'Swords', skillLevel: 5, rankName: 'Novice', progress: { progressPercent: 50, isMaxLevel: false } }
    ]
  });
  assert(result.includes('Combat Skills'));
  assert(result.includes('Swords'));
  assert(result.includes('Total: 1 combat skill(s)'));
});

test('formats empty category message', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'category',
    category: 'magic',
    categoryDisplayName: 'Magic',
    count: 0,
    skills: []
  });
  assert(result.includes('Magic Skills'));
  assert(result.includes('You have no magic skills'));
});

test('formats skill detail', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'detail',
    skillName: 'swords',
    displayName: 'Swords',
    category: 'combat',
    skillLevel: 25,
    rank: 'JOURNEYMAN',
    rankName: 'Journeyman',
    isMaxLevel: false,
    progress: {
      progressPercent: 50,
      expInLevel: 500,
      expNeeded: 1000,
      expToNextLevel: 500
    },
    rankThresholds: [
      { rank: 'NOVICE', rankName: 'Novice', minLevel: 1, maxLevel: 9, isCurrentRank: false },
      { rank: 'APPRENTICE', rankName: 'Apprentice', minLevel: 10, maxLevel: 24, isCurrentRank: false },
      { rank: 'JOURNEYMAN', rankName: 'Journeyman', minLevel: 25, maxLevel: 49, isCurrentRank: true },
      { rank: 'EXPERT', rankName: 'Expert', minLevel: 50, maxLevel: 74, isCurrentRank: false },
      { rank: 'MASTER', rankName: 'Master', minLevel: 75, maxLevel: 99, isCurrentRank: false },
      { rank: 'GRANDMASTER', rankName: 'Grandmaster', minLevel: 100, maxLevel: 100, isCurrentRank: false }
    ]
  });
  assert(result.includes('Swords'));
  assert(result.includes('Level: 25'));
  assert(result.includes('Rank: Journeyman'));
  assert(result.includes('Category: combat'));
  assert(result.includes('Progress to Level 26'));
  assert(result.includes('Rank Progression'));
  assert(result.includes('Journeyman: Level 25-49 <--'));
});

test('formats mastered skill', () => {
  const result = skillsCommand.formatSkillsResult({
    success: true,
    subcommand: 'detail',
    skillName: 'swords',
    displayName: 'Swords',
    category: 'combat',
    skillLevel: 100,
    rank: 'GRANDMASTER',
    rankName: 'Grandmaster',
    isMaxLevel: true,
    progress: {
      progressPercent: 100,
      isMaxLevel: true
    },
    rankThresholds: []
  });
  assert(result.includes('Swords'));
  assert(result.includes('Level: 100'));
  assert(result.includes('MASTERED'));
  assert(result.includes('maximum level'));
});

test('formats error result', () => {
  const result = skillsCommand.formatSkillsResult({
    success: false,
    error: 'Character not found'
  });
  assert(result === 'Character not found');
});

test('formats null result', () => {
  const result = skillsCommand.formatSkillsResult(null);
  assert(result === 'Could not retrieve skills.');
});

test('formats undefined result', () => {
  const result = skillsCommand.formatSkillsResult(undefined);
  assert(result === 'Could not retrieve skills.');
});

// ==========================================
// getSkillsAliases Tests
// ==========================================

console.log('\n--- getSkillsAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = skillsCommand.getSkillsAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = skillsCommand.getSkillsAliases();
  aliases.push('fake');
  const aliases2 = skillsCommand.getSkillsAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = skillsCommand.getSkillsAliases();
  assert(aliases.includes('skills'));
  assert(aliases.includes('skill'));
  assert(aliases.includes('abilities'));
  assert(aliases.includes('talents'));
});

// ==========================================
// getSkillsPrefixes Tests
// ==========================================

console.log('\n--- getSkillsPrefixes Tests ---');

test('returns array of prefixes', () => {
  const prefixes = skillsCommand.getSkillsPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.length > 0);
});

test('includes expected prefixes', () => {
  const prefixes = skillsCommand.getSkillsPrefixes();
  assert(prefixes.includes('skills '));
  assert(prefixes.includes('skill '));
});

// ==========================================
// getCategoryAliases Tests
// ==========================================

console.log('\n--- getCategoryAliases Tests ---');

test('returns object of category aliases', () => {
  const aliases = skillsCommand.getCategoryAliases();
  assert(typeof aliases === 'object');
});

test('returns a copy (not reference to original)', () => {
  const aliases = skillsCommand.getCategoryAliases();
  aliases.fakecategory = 'fake';
  const aliases2 = skillsCommand.getCategoryAliases();
  assert(aliases2.fakecategory === undefined);
});

test('includes expected category aliases', () => {
  const aliases = skillsCommand.getCategoryAliases();
  assert(aliases.combat === 'combat');
  assert(aliases.crafting === 'crafting');
  assert(aliases.gathering === 'gathering');
  assert(aliases.magic === 'magic');
  assert(aliases.utility === 'utility');
  assert(aliases.weapons === 'combat');
  assert(aliases.professions === 'crafting');
});

// ==========================================
// addSkillsAlias Tests
// ==========================================

console.log('\n--- addSkillsAlias Tests ---');

test('adds new alias', () => {
  const before = skillsCommand.getSkillsAliases().length;
  const result = skillsCommand.addSkillsAlias('testskillalias123');
  assert(result === true);
  const after = skillsCommand.getSkillsAliases().length;
  assert(after === before + 1);
  assert(skillsCommand.getSkillsAliases().includes('testskillalias123'));
});

test('does not add duplicate alias', () => {
  skillsCommand.addSkillsAlias('duplicatealias');
  const before = skillsCommand.getSkillsAliases().length;
  const result = skillsCommand.addSkillsAlias('duplicatealias');
  assert(result === false);
  const after = skillsCommand.getSkillsAliases().length;
  assert(after === before);
});

test('rejects null alias', () => {
  const result = skillsCommand.addSkillsAlias(null);
  assert(result === false);
});

test('rejects non-string alias', () => {
  const result = skillsCommand.addSkillsAlias(123);
  assert(result === false);
});

// ==========================================
// addSkillsPrefix Tests
// ==========================================

console.log('\n--- addSkillsPrefix Tests ---');

test('adds new prefix', () => {
  const before = skillsCommand.getSkillsPrefixes().length;
  const result = skillsCommand.addSkillsPrefix('testprefix ');
  assert(result === true);
  const after = skillsCommand.getSkillsPrefixes().length;
  assert(after === before + 1);
});

test('does not add duplicate prefix', () => {
  skillsCommand.addSkillsPrefix('dupprefix ');
  const before = skillsCommand.getSkillsPrefixes().length;
  const result = skillsCommand.addSkillsPrefix('dupprefix ');
  assert(result === false);
  const after = skillsCommand.getSkillsPrefixes().length;
  assert(after === before);
});

test('rejects null prefix', () => {
  const result = skillsCommand.addSkillsPrefix(null);
  assert(result === false);
});

// ==========================================
// Run all async tests and report results
// ==========================================

Promise.all(asyncTests)
  .then(() => {
    console.log('\n=================================');
    console.log(`Tests: ${passed} passed, ${failed} failed`);
    console.log('=================================\n');
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test suite error:', error);
    process.exit(1);
  });
