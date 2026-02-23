/**
 * Tests for Stat Point Allocation Service (Pure Functions)
 * Tests: isValidStat, normalizeStat, validateAllocation, calculateRespecCost,
 *        getBuildTemplates, getBuildTemplate, getStatInfo, getAllStats,
 *        formatCurrency, generateStatBar, capitalize, formatAllocationResult,
 *        formatStatStatus, formatRespecResult, getConfig
 */

const svc = require('../server/services/statPointAllocationService');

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

console.log('\n=== Stat Point Allocation Service Tests ===\n');

// ==========================================
// isValidStat
// ==========================================
console.log('--- isValidStat Tests ---');

test('returns true for valid stats', () => {
  assert(svc.isValidStat('strength'));
  assert(svc.isValidStat('agility'));
  assert(svc.isValidStat('intelligence'));
  assert(svc.isValidStat('wisdom'));
  assert(svc.isValidStat('constitution'));
  assert(svc.isValidStat('charisma'));
});

test('returns true for uppercase valid stats', () => {
  assert(svc.isValidStat('STRENGTH'));
  assert(svc.isValidStat('Agility'));
});

test('returns false for invalid stats', () => {
  assert(!svc.isValidStat('power'));
  assert(!svc.isValidStat('luck'));
  assert(!svc.isValidStat(''));
  assert(!svc.isValidStat(null));
  assert(!svc.isValidStat(undefined));
  assert(!svc.isValidStat(42));
});

// ==========================================
// normalizeStat
// ==========================================
console.log('\n--- normalizeStat Tests ---');

test('normalizes full stat names', () => {
  assertEqual(svc.normalizeStat('strength'), 'strength');
  assertEqual(svc.normalizeStat('STRENGTH'), 'strength');
  assertEqual(svc.normalizeStat('Strength'), 'strength');
});

test('normalizes abbreviations', () => {
  assertEqual(svc.normalizeStat('str'), 'strength');
  assertEqual(svc.normalizeStat('STR'), 'strength');
  assertEqual(svc.normalizeStat('agi'), 'agility');
  assertEqual(svc.normalizeStat('int'), 'intelligence');
  assertEqual(svc.normalizeStat('wis'), 'wisdom');
  assertEqual(svc.normalizeStat('con'), 'constitution');
  assertEqual(svc.normalizeStat('cha'), 'charisma');
});

test('normalizes partial matches (3+ chars)', () => {
  assertEqual(svc.normalizeStat('stre'), 'strength');
  assertEqual(svc.normalizeStat('intel'), 'intelligence');
  assertEqual(svc.normalizeStat('const'), 'constitution');
});

test('returns null for invalid stats', () => {
  assertEqual(svc.normalizeStat('power'), null);
  assertEqual(svc.normalizeStat(''), null);
  assertEqual(svc.normalizeStat(null), null);
});

// ==========================================
// validateAllocation
// ==========================================
console.log('\n--- validateAllocation Tests ---');

const mockChar = {
  stat_points: 10,
  allocated_stats_json: JSON.stringify({ strength: 5 })
};

test('validates correct allocation', () => {
  const r = svc.validateAllocation(mockChar, 'strength', 5);
  assert(r.valid);
  assertEqual(r.normalizedStat, 'strength');
});

test('rejects invalid stat name', () => {
  const r = svc.validateAllocation(mockChar, 'power', 5);
  assert(!r.valid);
  assert(r.errors.some(e => e.includes('Invalid stat')));
});

test('rejects negative points', () => {
  const r = svc.validateAllocation(mockChar, 'strength', -1);
  assert(!r.valid);
  assert(r.errors.some(e => e.includes('positive integer')));
});

test('rejects insufficient points', () => {
  const r = svc.validateAllocation(mockChar, 'strength', 20);
  assert(!r.valid);
  assert(r.errors.some(e => e.includes('Not enough stat points')));
});

test('rejects if would exceed stat cap', () => {
  const charNearCap = {
    stat_points: 50,
    allocated_stats_json: JSON.stringify({ strength: 190 })
  };
  const r = svc.validateAllocation(charNearCap, 'strength', 20);
  assert(!r.valid);
  assert(r.errors.some(e => e.includes('Cannot exceed')));
});

test('accepts abbreviations in validateAllocation', () => {
  const r = svc.validateAllocation(mockChar, 'str', 3);
  assert(r.valid);
  assertEqual(r.normalizedStat, 'strength');
});

// ==========================================
// calculateRespecCost
// ==========================================
console.log('\n--- calculateRespecCost Tests ---');

test('first respec is free', () => {
  const r = svc.calculateRespecCost(10, 0);
  assert(r.isFree);
  assertEqual(r.cost, 0);
  assert(r.freeRespecsRemaining > 0);
});

test('second respec has cost', () => {
  const r = svc.calculateRespecCost(10, 1);
  assert(!r.isFree);
  assert(r.cost > 0);
  assertEqual(r.freeRespecsRemaining, 0);
});

test('cost increases with level', () => {
  const r5 = svc.calculateRespecCost(5, 1);
  const r20 = svc.calculateRespecCost(20, 1);
  assert(r20.cost > r5.cost);
});

test('cost formatted properly', () => {
  const r = svc.calculateRespecCost(10, 1);
  assert(typeof r.formatted === 'string');
  assert(r.formatted.length > 0);
});

// ==========================================
// getBuildTemplates / getBuildTemplate
// ==========================================
console.log('\n--- Build Template Tests ---');

test('getBuildTemplates returns all templates', () => {
  const templates = svc.getBuildTemplates();
  assert(templates.warrior !== undefined);
  assert(templates.mage !== undefined);
  assert(templates.healer !== undefined);
  assert(templates.rogue !== undefined);
  assert(templates.tank !== undefined);
  assert(templates.balanced !== undefined);
});

test('getBuildTemplate returns specific template', () => {
  const t = svc.getBuildTemplate('warrior');
  assert(t !== null);
  assert(typeof t.name === 'string');
  assert(typeof t.description === 'string');
  assert(typeof t.distribution === 'object');
});

test('getBuildTemplate is case insensitive', () => {
  const t1 = svc.getBuildTemplate('WARRIOR');
  const t2 = svc.getBuildTemplate('warrior');
  assertEqual(t1.name, t2.name);
});

test('getBuildTemplate returns null for unknown template', () => {
  const t = svc.getBuildTemplate('nonexistent');
  assertEqual(t, null);
});

test('getBuildTemplate returns null for null input', () => {
  const t = svc.getBuildTemplate(null);
  assertEqual(t, null);
});

test('template distribution adds up reasonably', () => {
  const templates = svc.getBuildTemplates();
  for (const [name, template] of Object.entries(templates)) {
    const total = Object.values(template.distribution).reduce((s, v) => s + v, 0);
    assert(total > 0, `Template ${name} has empty distribution`);
  }
});

// ==========================================
// getStatInfo / getAllStats
// ==========================================
console.log('\n--- getStatInfo / getAllStats Tests ---');

test('getStatInfo returns full info for valid stat', () => {
  const info = svc.getStatInfo('strength');
  assert(info !== null);
  assertEqual(info.name, 'strength');
  assertEqual(info.displayName, 'Strength');
  assertEqual(info.abbreviation, 'STR');
  assert(typeof info.description === 'string');
  assert(info.maxPoints > 0);
});

test('getStatInfo works with abbreviation', () => {
  const info = svc.getStatInfo('str');
  assert(info !== null);
  assertEqual(info.name, 'strength');
});

test('getStatInfo returns null for invalid stat', () => {
  const info = svc.getStatInfo('power');
  assertEqual(info, null);
});

test('constitution has derived health bonus', () => {
  const info = svc.getStatInfo('constitution');
  assert(info.derivedBonuses !== null);
  assert(info.derivedBonuses.maxHealth > 0);
});

test('getAllStats returns array of all stats', () => {
  const stats = svc.getAllStats();
  assert(Array.isArray(stats));
  assertEqual(stats.length, 6);
  assert(stats.every(s => s.name && s.abbreviation));
});

// ==========================================
// formatCurrency
// ==========================================
console.log('\n--- formatCurrency Tests ---');

test('formats zero copper', () => {
  const r = svc.formatCurrency(0);
  assert(r.includes('copper'));
});

test('formats copper only', () => {
  const r = svc.formatCurrency(50);
  assert(r.includes('50 copper'));
  assert(!r.includes('silver'));
  assert(!r.includes('gold'));
});

test('formats silver and copper', () => {
  const r = svc.formatCurrency(150);
  assert(r.includes('silver'));
  assert(r.includes('copper'));
});

test('formats gold', () => {
  const r = svc.formatCurrency(10000);
  assert(r.includes('gold'));
});

test('formats full gold/silver/copper', () => {
  const r = svc.formatCurrency(12345);
  assert(r.includes('gold'));
  assert(r.includes('silver'));
  assert(r.includes('copper'));
});

// ==========================================
// generateStatBar
// ==========================================
console.log('\n--- generateStatBar Tests ---');

test('generates a bar string', () => {
  const bar = svc.generateStatBar(50, 200);
  assert(typeof bar === 'string');
  assert(bar.startsWith('['));
  assert(bar.endsWith(']'));
});

test('full bar for max value', () => {
  const bar = svc.generateStatBar(200, 200);
  assert(!bar.includes('░'));
});

test('empty bar for zero value', () => {
  const bar = svc.generateStatBar(0, 200);
  assert(!bar.includes('█'));
});

test('respects width parameter', () => {
  const bar10 = svc.generateStatBar(100, 200, 10);
  const bar20 = svc.generateStatBar(100, 200, 20);
  assert(bar20.length > bar10.length);
});

// ==========================================
// capitalize
// ==========================================
console.log('\n--- capitalize Tests ---');

test('capitalizes first letter', () => {
  assertEqual(svc.capitalize('strength'), 'Strength');
  assertEqual(svc.capitalize('hello world'), 'Hello world');
});

test('handles empty string', () => {
  assertEqual(svc.capitalize(''), '');
  assertEqual(svc.capitalize(null), '');
});

// ==========================================
// getConfig
// ==========================================
console.log('\n--- getConfig Tests ---');

test('returns config object', () => {
  const c = svc.getConfig();
  assert(c.maxPointsPerStat > 0);
  assert(Array.isArray(c.allocatableStats));
  assertEqual(c.allocatableStats.length, 6);
  assert(typeof c.respec === 'object');
});

// ==========================================
// formatAllocationResult
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatAllocationResult for single stat', () => {
  const result = {
    success: true,
    stat: 'strength',
    statDisplayName: 'Strength',
    previousValue: 5,
    newValue: 8,
    pointsAllocated: 3,
    remainingPoints: 7,
    derivedStatChanges: { maxHealth: null, maxMana: null }
  };
  const formatted = svc.formatAllocationResult(result);
  assert(formatted.includes('Strength'));
  assert(formatted.includes('5') && formatted.includes('8'));
  assert(formatted.includes('Remaining points: 7'));
});

test('formatAllocationResult for failure', () => {
  const result = { success: false, error: 'Not enough points' };
  const formatted = svc.formatAllocationResult(result);
  assertEqual(formatted, 'Not enough points');
});

test('formatStatStatus for valid status', () => {
  const status = {
    success: true,
    characterName: 'Aldric',
    level: 10,
    race: 'human',
    class: 'warrior',
    unallocatedPoints: 5,
    allocatedStats: { strength: 10, agility: 5, intelligence: 0, wisdom: 0, constitution: 3, charisma: 0 },
    totalAllocated: 18,
    maxHealth: 150,
    maxMana: 50,
    statDetails: {
      strength: { allocated: 10, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 190, description: 'desc', abbreviation: 'STR' },
      agility: { allocated: 5, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 195, description: 'desc', abbreviation: 'AGI' },
      intelligence: { allocated: 0, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 200, description: 'desc', abbreviation: 'INT' },
      wisdom: { allocated: 0, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 200, description: 'desc', abbreviation: 'WIS' },
      constitution: { allocated: 3, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 197, description: 'desc', abbreviation: 'CON' },
      charisma: { allocated: 0, maxAllowable: 200, canAllocateMore: true, pointsUntilCap: 200, description: 'desc', abbreviation: 'CHA' }
    }
  };
  const formatted = svc.formatStatStatus(status);
  assert(formatted.includes('Aldric'));
  assert(formatted.includes('STR'));
});

test('formatStatStatus for failure', () => {
  const status = { success: false, error: 'Not found' };
  const formatted = svc.formatStatStatus(status);
  assertEqual(formatted, 'Not found');
});

test('formatRespecResult for success', () => {
  const result = {
    success: true,
    characterName: 'Aldric',
    pointsRefunded: 15,
    newStatPoints: 20,
    wasFree: true,
    respecCount: 1,
    derivedStatChanges: {
      maxHealth: { previous: 150, new: 100, change: -50 },
      maxMana: { previous: 80, new: 50, change: -30 }
    }
  };
  const formatted = svc.formatRespecResult(result);
  assert(formatted.includes('15 stat points'));
  assert(formatted.includes('20'));
  assert(formatted.includes('Free respec'));
});

test('formatRespecResult for failure', () => {
  const result = { success: false, error: 'Nothing to reset' };
  const formatted = svc.formatRespecResult(result);
  assertEqual(formatted, 'Nothing to reset');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
