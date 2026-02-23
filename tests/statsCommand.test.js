/**
 * Tests for Stats Command (Parsing)
 * Tests: isStatsCommand, parseStatsCommand, parseAllocationArgs, SUBCOMMAND_TYPES
 */

const statsCommand = require('../server/commands/statsCommand');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

console.log('\n=== Stats Command Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports SUBCOMMAND_TYPES', () => {
  const t = statsCommand.SUBCOMMAND_TYPES;
  assert(t.VIEW === 'view');
  assert(t.ALLOCATE === 'allocate');
  assert(t.RESPEC === 'respec');
  assert(t.PREVIEW === 'preview');
  assert(t.TEMPLATE === 'template');
  assert(t.EFFECTIVE === 'effective');
  assert(t.HELP === 'help');
});

test('exports required functions', () => {
  const fns = ['isStatsCommand', 'parseStatsCommand', 'parseAllocationArgs',
    'executeStatsCommand', 'executeHelp', 'formatStatsResult',
    'formatHelpResult', 'formatPreviewResult', 'formatTemplateResult', 'formatEffectiveResult'];
  for (const fn of fns) {
    assert(typeof statsCommand[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// isStatsCommand
// ==========================================
console.log('\n--- isStatsCommand Tests ---');

test('recognizes stats viewing commands', () => {
  assert(statsCommand.isStatsCommand('stats'));
  assert(statsCommand.isStatsCommand('stat'));
  assert(statsCommand.isStatsCommand('attributes'));
  assert(statsCommand.isStatsCommand('attrs'));
  assert(statsCommand.isStatsCommand('my stats'));
});

test('recognizes allocate commands', () => {
  assert(statsCommand.isStatsCommand('allocate'));
  assert(statsCommand.isStatsCommand('alloc'));
  assert(statsCommand.isStatsCommand('spend'));
  assert(statsCommand.isStatsCommand('allocate strength 5'));
});

test('recognizes respec commands', () => {
  assert(statsCommand.isStatsCommand('respec'));
  assert(statsCommand.isStatsCommand('reset'));
  assert(statsCommand.isStatsCommand('reset stats'));
});

test('is case insensitive', () => {
  assert(statsCommand.isStatsCommand('STATS'));
  assert(statsCommand.isStatsCommand('Allocate'));
  assert(statsCommand.isStatsCommand('RESPEC'));
});

test('rejects non-stats commands', () => {
  assert(!statsCommand.isStatsCommand('inventory'));
  assert(!statsCommand.isStatsCommand('look'));
  assert(!statsCommand.isStatsCommand('attack'));
  assert(!statsCommand.isStatsCommand(''));
  assert(!statsCommand.isStatsCommand(null));
});

test('recognizes stats prefix commands', () => {
  assert(statsCommand.isStatsCommand('stats help'));
  assert(statsCommand.isStatsCommand('stats effective'));
  assert(statsCommand.isStatsCommand('stats strength'));
});

test('recognizes allocate with args', () => {
  assert(statsCommand.isStatsCommand('allocate str 5'));
  assert(statsCommand.isStatsCommand('spend strength 3'));
  assert(statsCommand.isStatsCommand('add agi'));
});

// ==========================================
// parseStatsCommand
// ==========================================
console.log('\n--- parseStatsCommand Tests ---');

test('parses "stats" as VIEW', () => {
  const r = statsCommand.parseStatsCommand('stats');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.VIEW);
});

test('parses "attributes" as VIEW', () => {
  const r = statsCommand.parseStatsCommand('attributes');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.VIEW);
});

test('parses "respec" as RESPEC', () => {
  const r = statsCommand.parseStatsCommand('respec');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.RESPEC);
});

test('parses "reset" as RESPEC', () => {
  const r = statsCommand.parseStatsCommand('reset');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.RESPEC);
});

test('parses "allocate" alone as HELP', () => {
  const r = statsCommand.parseStatsCommand('allocate');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.HELP);
  assertEqual(r.helpType, 'allocate');
});

test('parses "stats help" as HELP', () => {
  const r = statsCommand.parseStatsCommand('stats help');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.HELP);
});

test('parses "stats effective" as EFFECTIVE', () => {
  const r = statsCommand.parseStatsCommand('stats effective');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.EFFECTIVE);
});

test('parses "stats full" as EFFECTIVE', () => {
  const r = statsCommand.parseStatsCommand('stats full');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.EFFECTIVE);
});

test('parses "stats respec" as RESPEC', () => {
  const r = statsCommand.parseStatsCommand('stats respec');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.RESPEC);
});

test('parses "stats templates" as TEMPLATE show', () => {
  const r = statsCommand.parseStatsCommand('stats templates');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
  assert(r.showTemplates);
});

test('parses "stats template warrior" as TEMPLATE with name', () => {
  const r = statsCommand.parseStatsCommand('stats template warrior');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
  assertEqual(r.templateName, 'warrior');
});

test('parses "stats preview str 5" as PREVIEW', () => {
  const r = statsCommand.parseStatsCommand('stats preview str 5');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.PREVIEW);
  assert(r.allocations !== null);
});

test('parses "stats strength" as VIEW with viewStat', () => {
  const r = statsCommand.parseStatsCommand('stats strength');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.VIEW);
  assertEqual(r.viewStat, 'strength');
});

test('parses "stats str" as VIEW with viewStat', () => {
  const r = statsCommand.parseStatsCommand('stats str');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.VIEW);
  assertEqual(r.viewStat, 'strength');
});

test('parses "allocate str 5" as ALLOCATE', () => {
  const r = statsCommand.parseStatsCommand('allocate str 5');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.ALLOCATE);
  assert(r.allocations.strength === 5 || r.singlePoints === 5);
});

test('parses "allocate all constitution" as ALLOCATE with allocateAll', () => {
  const r = statsCommand.parseStatsCommand('allocate all constitution');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.ALLOCATE);
  assert(r.allocateAll);
  assertEqual(r.stat, 'constitution');
});

test('parses "allocate template warrior" as TEMPLATE', () => {
  const r = statsCommand.parseStatsCommand('allocate template warrior');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.TEMPLATE);
  assertEqual(r.templateName, 'warrior');
  assert(r.applyTemplate);
});

test('returns false for non-stats input', () => {
  const r = statsCommand.parseStatsCommand('inventory');
  assert(!r.isStats);
});

test('returns false for empty input', () => {
  const r = statsCommand.parseStatsCommand('');
  assert(!r.isStats);
});

test('returns false for null input', () => {
  const r = statsCommand.parseStatsCommand(null);
  assert(!r.isStats);
});

test('is case insensitive', () => {
  const r = statsCommand.parseStatsCommand('STATS');
  assert(r.isStats);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.VIEW);
});

// ==========================================
// parseAllocationArgs
// ==========================================
console.log('\n--- parseAllocationArgs Tests ---');

test('parses "str 5"', () => {
  const r = statsCommand.parseAllocationArgs('str 5');
  assert(!r.error);
  assertEqual(r.parsed.strength, 5);
  assertEqual(r.singleStat, 'strength');
  assertEqual(r.singlePoints, 5);
});

test('parses "strength 3"', () => {
  const r = statsCommand.parseAllocationArgs('strength 3');
  assert(!r.error);
  assertEqual(r.parsed.strength, 3);
});

test('parses just stat name (defaults to 1)', () => {
  const r = statsCommand.parseAllocationArgs('str');
  assert(!r.error);
  assertEqual(r.parsed.strength, 1);
  assertEqual(r.singlePoints, 1);
});

test('parses multiple stats "str 3 agi 2"', () => {
  const r = statsCommand.parseAllocationArgs('str 3 agi 2');
  assert(!r.error);
  assertEqual(r.parsed.strength, 3);
  assertEqual(r.parsed.agility, 2);
  // singleStat is null when multiple stats
  assertEqual(r.singleStat, null);
});

test('parses "5 str" format', () => {
  const r = statsCommand.parseAllocationArgs('5 str');
  assert(!r.error);
  assertEqual(r.parsed.strength, 5);
});

test('returns error for empty input', () => {
  const r = statsCommand.parseAllocationArgs('');
  assert(r.error);
});

test('returns error for invalid stat', () => {
  const r = statsCommand.parseAllocationArgs('power 5');
  assert(r.error);
  assert(r.error.includes('power'));
});

test('parses "con 10" correctly', () => {
  const r = statsCommand.parseAllocationArgs('con 10');
  assert(!r.error);
  assertEqual(r.parsed.constitution, 10);
});

// ==========================================
// executeHelp (pure sync function)
// ==========================================
console.log('\n--- executeHelp Tests ---');

test('executeHelp returns success', () => {
  const r = statsCommand.executeHelp({ helpType: 'general' });
  assert(r.success);
  assert(r.isStatsCommand);
  assertEqual(r.subcommand, statsCommand.SUBCOMMAND_TYPES.HELP);
});

test('executeHelp with allocate helpType', () => {
  const r = statsCommand.executeHelp({ helpType: 'allocate' });
  assert(r.success);
  assertEqual(r.helpType, 'allocate');
});

test('executeHelp with unknownArg', () => {
  const r = statsCommand.executeHelp({ unknownArg: 'blah' });
  assert(r.success);
  assertEqual(r.unknownArg, 'blah');
});

// ==========================================
// formatHelpResult
// ==========================================
console.log('\n--- formatHelpResult Tests ---');

test('formats general help', () => {
  const result = { success: true, subcommand: 'help', helpType: 'general' };
  const formatted = statsCommand.formatHelpResult(result);
  assert(formatted.includes('Stats Commands'));
  assert(formatted.includes('allocate'));
  assert(formatted.includes('respec'));
});

test('formats allocate help', () => {
  const result = { success: true, subcommand: 'help', helpType: 'allocate' };
  const formatted = statsCommand.formatHelpResult(result);
  assert(formatted.includes('Stat Allocation Help'));
  assert(formatted.includes('allocate'));
});

test('includes unknown arg in help', () => {
  const result = { success: true, subcommand: 'help', unknownArg: 'foobar' };
  const formatted = statsCommand.formatHelpResult(result);
  assert(formatted.includes('foobar'));
});

// ==========================================
// formatTemplateResult
// ==========================================
console.log('\n--- formatTemplateResult Tests ---');

test('formats template list', () => {
  const result = {
    success: true,
    subcommand: 'template',
    showTemplates: true,
    templates: {
      warrior: { name: 'Warrior', description: 'Melee fighter', distribution: { strength: 3, constitution: 2, agility: 1 } }
    }
  };
  const formatted = statsCommand.formatTemplateResult(result);
  assert(formatted.includes('Build Templates'));
  assert(formatted.includes('Warrior'));
});

test('formats single template info', () => {
  const result = {
    success: true,
    subcommand: 'template',
    showTemplateInfo: true,
    template: { name: 'Warrior', description: 'Melee fighter', distribution: { strength: 3, constitution: 2, agility: 1 } }
  };
  const formatted = statsCommand.formatTemplateResult(result);
  assert(formatted.includes('Warrior Build'));
  assert(formatted.includes('Strength'));
});

test('formats template failure', () => {
  const result = { success: false, error: 'Unknown template' };
  const formatted = statsCommand.formatTemplateResult(result);
  assert(formatted.includes('Unknown template'));
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
