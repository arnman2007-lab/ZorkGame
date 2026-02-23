/**
 * Tests for Reputation Command
 * Tests: isReputationCommand, parseReputationCommand, executeViewAll, executeHelp,
 *        formatViewAllResult, formatHelpResult, formatNpcReputationResult,
 *        formatFactionReputationResult, SUBCOMMAND_TYPES
 */

const cmd = require('../server/commands/reputationCommand');
const reputationSvc = require('../server/services/npcReputationService');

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

console.log('\n=== Reputation Command Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports SUBCOMMAND_TYPES', () => {
  const t = cmd.SUBCOMMAND_TYPES;
  assertEqual(t.VIEW_ALL, 'view_all');
  assertEqual(t.VIEW_NPC, 'view_npc');
  assertEqual(t.VIEW_FACTION, 'view_faction');
  assertEqual(t.HELP, 'help');
});

test('exports required functions', () => {
  const fns = [
    'isReputationCommand', 'parseReputationCommand',
    'executeViewAll', 'executeHelp',
    'formatViewAllResult', 'formatNpcReputationResult',
    'formatFactionReputationResult', 'formatHelpResult'
  ];
  for (const fn of fns) {
    assert(typeof cmd[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// isReputationCommand
// ==========================================
console.log('\n--- isReputationCommand Tests ---');

test('recognizes "reputation"', () => {
  assert(cmd.isReputationCommand('reputation'));
});

test('recognizes "rep"', () => {
  assert(cmd.isReputationCommand('rep'));
});

test('recognizes "standing"', () => {
  assert(cmd.isReputationCommand('standing'));
});

test('recognizes "honor"', () => {
  assert(cmd.isReputationCommand('honor'));
});

test('recognizes "relations"', () => {
  assert(cmd.isReputationCommand('relations'));
});

test('is case insensitive', () => {
  assert(cmd.isReputationCommand('REPUTATION'));
  assert(cmd.isReputationCommand('Rep'));
  assert(cmd.isReputationCommand('STANDING'));
});

test('recognizes with arguments', () => {
  assert(cmd.isReputationCommand('reputation npc guard'));
  assert(cmd.isReputationCommand('rep help'));
});

test('rejects non-reputation commands', () => {
  assert(!cmd.isReputationCommand('inventory'));
  assert(!cmd.isReputationCommand('look'));
  assert(!cmd.isReputationCommand('attack'));
  assert(!cmd.isReputationCommand('stats'));
});

test('rejects empty input', () => {
  assert(!cmd.isReputationCommand(''));
  assert(!cmd.isReputationCommand(null));
  assert(!cmd.isReputationCommand(undefined));
});

// ==========================================
// parseReputationCommand
// ==========================================
console.log('\n--- parseReputationCommand Tests ---');

test('parses "reputation" as VIEW_ALL', () => {
  const r = cmd.parseReputationCommand('reputation');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
});

test('parses "rep" as VIEW_ALL', () => {
  const r = cmd.parseReputationCommand('rep');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
});

test('parses "standing" as VIEW_ALL', () => {
  const r = cmd.parseReputationCommand('standing');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
});

test('parses "reputation help" as HELP', () => {
  const r = cmd.parseReputationCommand('reputation help');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.HELP);
});

test('parses "rep help" as HELP', () => {
  const r = cmd.parseReputationCommand('rep help');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.HELP);
});

test('parses "reputation npc guard" as VIEW_NPC', () => {
  const r = cmd.parseReputationCommand('reputation npc guard');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_NPC);
  assertEqual(r.target, 'guard');
  assertEqual(r.targetType, 'npc');
});

test('parses "reputation npc town guard" as VIEW_NPC with multi-word name', () => {
  const r = cmd.parseReputationCommand('reputation npc town guard');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_NPC);
  assertEqual(r.target, 'town guard');
});

test('parses "reputation faction townguards" as VIEW_FACTION', () => {
  const r = cmd.parseReputationCommand('reputation faction townguards');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_FACTION);
  assertEqual(r.target, 'townguards');
  assertEqual(r.targetType, 'faction');
});

test('parses "reputation fac mages guild" as VIEW_FACTION', () => {
  const r = cmd.parseReputationCommand('reputation fac mages guild');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_FACTION);
  assertEqual(r.target, 'mages guild');
});

test('parses "reputation blacksmith" as VIEW_NPC with auto type', () => {
  const r = cmd.parseReputationCommand('reputation blacksmith');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_NPC);
  assertEqual(r.target, 'blacksmith');
  assertEqual(r.targetType, 'auto');
});

test('is case insensitive', () => {
  const r = cmd.parseReputationCommand('REPUTATION');
  assert(r.isReputation);
  assertEqual(r.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
});

test('returns false for non-reputation input', () => {
  const r = cmd.parseReputationCommand('look north');
  assert(!r.isReputation);
});

test('returns false for empty input', () => {
  const r = cmd.parseReputationCommand('');
  assert(!r.isReputation);
});

test('returns false for null', () => {
  const r = cmd.parseReputationCommand(null);
  assert(!r.isReputation);
});

// ==========================================
// executeViewAll
// ==========================================
console.log('\n--- executeViewAll Tests ---');

test('returns success', () => {
  const result = cmd.executeViewAll('char1');
  assert(result.success);
  assertEqual(result.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
  assertEqual(result.characterId, 'char1');
});

test('includes standing tiers in result', () => {
  const result = cmd.executeViewAll('char1');
  assert(result.standingTiers !== undefined);
  assert(result.standingTiers.FRIENDLY === 'friendly');
  assert(result.standingTiers.HOSTILE === 'hostile');
});

// ==========================================
// executeHelp
// ==========================================
console.log('\n--- executeHelp Tests ---');

test('returns success', () => {
  const result = cmd.executeHelp();
  assert(result.success);
  assertEqual(result.subcommand, cmd.SUBCOMMAND_TYPES.HELP);
});

// ==========================================
// formatViewAllResult
// ==========================================
console.log('\n--- formatViewAllResult Tests ---');

test('formats empty reputation list', () => {
  const result = { success: true, subcommand: 'view_all' };
  const formatted = cmd.formatViewAllResult(result, []);
  assert(formatted.includes('Reputations'));
  assert(formatted.includes('no reputation'));
});

test('formats NPC reputations', () => {
  const result = { success: true };
  const repList = [
    { name: 'Blacksmith', type: 'npc', value: 300, standing: 'friendly' },
    { name: 'Guard', type: 'npc', value: -200, standing: 'unfriendly' }
  ];
  const formatted = cmd.formatViewAllResult(result, repList);
  assert(formatted.includes('Blacksmith'));
  assert(formatted.includes('friendly'));
  assert(formatted.includes('+300'));
  assert(formatted.includes('Guard'));
  assert(formatted.includes('-200'));
});

test('formats faction reputations', () => {
  const result = { success: true };
  const repList = [
    { name: 'Town Guards', type: 'faction', value: 500, standing: 'honored' }
  ];
  const formatted = cmd.formatViewAllResult(result, repList);
  assert(formatted.includes('Town Guards'));
  assert(formatted.includes('honored'));
  assert(formatted.includes('+500'));
  assert(formatted.includes('Factions'));
});

test('separates factions and NPCs in display', () => {
  const result = { success: true };
  const repList = [
    { name: 'NPC One', type: 'npc', value: 100, standing: 'friendly' },
    { name: 'Faction One', type: 'faction', value: 200, standing: 'friendly' }
  ];
  const formatted = cmd.formatViewAllResult(result, repList);
  assert(formatted.includes('Factions'));
  assert(formatted.includes('NPCs'));
});

test('returns error for failed result', () => {
  const result = { success: false, error: 'Not found' };
  const formatted = cmd.formatViewAllResult(result);
  assertEqual(formatted, 'Not found');
});

test('handles null result', () => {
  const formatted = cmd.formatViewAllResult(null);
  assert(formatted.includes('Failed'));
});

// ==========================================
// formatHelpResult
// ==========================================
console.log('\n--- formatHelpResult Tests ---');

test('includes command examples', () => {
  const formatted = cmd.formatHelpResult();
  assert(formatted.includes('reputation'));
  assert(formatted.includes('npc'));
  assert(formatted.includes('faction'));
  assert(formatted.includes('help'));
});

test('includes standing tier descriptions', () => {
  const formatted = cmd.formatHelpResult();
  assert(formatted.includes('Exalted'));
  assert(formatted.includes('Friendly'));
  assert(formatted.includes('Hostile'));
  assert(formatted.includes('Hated'));
});

test('includes reputation building tips', () => {
  const formatted = cmd.formatHelpResult();
  assert(formatted.includes('quest') || formatted.includes('trade'));
});

// ==========================================
// formatNpcReputationResult
// ==========================================
console.log('\n--- formatNpcReputationResult Tests ---');

test('formats NPC reputation with name', () => {
  reputationSvc.reset();
  reputationSvc.setNpcReputation('char1', 'npc1', 350);
  const formatted = cmd.formatNpcReputationResult('Blacksmith', 'char1', 'npc1');
  assert(formatted.includes('Blacksmith'));
  assert(formatted.includes('friendly'));
  assert(formatted.includes('350'));
});

test('uses npcReputationService formatReputationSummary', () => {
  reputationSvc.reset();
  reputationSvc.setNpcReputation('char1', 'npc2', 800);
  const formatted = cmd.formatNpcReputationResult('Sage', 'char1', 'npc2');
  assert(formatted.includes('Sage'));
  assert(formatted.includes('revered') || formatted.includes('800'));
});

// ==========================================
// formatFactionReputationResult
// ==========================================
console.log('\n--- formatFactionReputationResult Tests ---');

test('formats faction reputation', () => {
  reputationSvc.reset();
  reputationSvc.setFactionReputation('char1', 'faction1', 600);
  const formatted = cmd.formatFactionReputationResult('Mages Guild', 'char1', 'faction1');
  assert(formatted.includes('Mages Guild'));
  assert(formatted.includes('honored'));
  assert(formatted.includes('+600'));
});

test('formats zero faction reputation', () => {
  reputationSvc.reset();
  const formatted = cmd.formatFactionReputationResult('Unknown Faction', 'char1', 'no_faction');
  assert(formatted.includes('Unknown Faction'));
  assert(formatted.includes('neutral') || formatted.includes('0'));
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('parse and format reputation help flow', () => {
  const parsed = cmd.parseReputationCommand('rep help');
  assert(parsed.isReputation);
  assertEqual(parsed.subcommand, cmd.SUBCOMMAND_TYPES.HELP);
  const executed = cmd.executeHelp();
  assert(executed.success);
  const formatted = cmd.formatHelpResult();
  assert(formatted.length > 100);
});

test('parse and execute view all flow', () => {
  const parsed = cmd.parseReputationCommand('reputation');
  assert(parsed.isReputation);
  assertEqual(parsed.subcommand, cmd.SUBCOMMAND_TYPES.VIEW_ALL);
  const executed = cmd.executeViewAll('player1');
  assert(executed.success);
  assert(executed.characterId === 'player1');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
