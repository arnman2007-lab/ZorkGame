/**
 * Tests for Party Experience Service
 * Tests for experience sharing among party members
 */

const assert = require('assert');

// Test counter
let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports SHARING_MODES constant', async () => {
    const service = require('../server/services/partyExperienceService');
    assert.strictEqual(typeof service.SHARING_MODES, 'object');
    assert.strictEqual(service.SHARING_MODES.EQUAL, 'equal');
    assert.strictEqual(service.SHARING_MODES.PROXIMITY, 'proximity');
    assert.strictEqual(service.SHARING_MODES.CONTRIBUTION, 'contribution');
  }),

  test('exports SHARING_RESULTS constant', async () => {
    const service = require('../server/services/partyExperienceService');
    assert.strictEqual(typeof service.SHARING_RESULTS, 'object');
    assert.strictEqual(service.SHARING_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.SHARING_RESULTS.NOT_IN_PARTY, 'not_in_party');
    assert.strictEqual(service.SHARING_RESULTS.PARTY_NOT_FOUND, 'party_not_found');
    assert.strictEqual(service.SHARING_RESULTS.INVALID_CHARACTER, 'invalid_character');
    assert.strictEqual(service.SHARING_RESULTS.INVALID_EXPERIENCE, 'invalid_experience');
    assert.strictEqual(service.SHARING_RESULTS.NO_ELIGIBLE_MEMBERS, 'no_eligible_members');
    assert.strictEqual(service.SHARING_RESULTS.DATABASE_ERROR, 'database_error');
  }),

  test('exports DEFAULT_CONFIG constant', async () => {
    const service = require('../server/services/partyExperienceService');
    assert.strictEqual(typeof service.DEFAULT_CONFIG, 'object');
    assert.strictEqual(service.DEFAULT_CONFIG.sharingMode, 'equal');
    assert.strictEqual(service.DEFAULT_CONFIG.partyBonusPerMember, 0.10);
    assert.strictEqual(service.DEFAULT_CONFIG.maxPartyBonus, 0.50);
    assert.strictEqual(service.DEFAULT_CONFIG.minSharePercentage, 0.10);
  }),

  // ============================================
  // Function Export Tests
  // ============================================

  test('exports all required functions', async () => {
    const service = require('../server/services/partyExperienceService');
    assert.strictEqual(typeof service.configure, 'function');
    assert.strictEqual(typeof service.getConfig, 'function');
    assert.strictEqual(typeof service.resetConfig, 'function');
    assert.strictEqual(typeof service.calculatePartyBonus, 'function');
    assert.strictEqual(typeof service.calculateLevelShareModifier, 'function');
    assert.strictEqual(typeof service.calculateExperienceShares, 'function');
    assert.strictEqual(typeof service.distributePartyExperience, 'function');
    assert.strictEqual(typeof service.awardSoloExperience, 'function');
    assert.strictEqual(typeof service.getPartyMembersWithLevels, 'function');
    assert.strictEqual(typeof service.formatDistributionMessage, 'function');
    assert.strictEqual(typeof service.formatDistributionCompact, 'function');
    assert.strictEqual(typeof service.previewDistribution, 'function');
    assert.strictEqual(typeof service.reset, 'function');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure updates config values', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    service.configure({ partyBonusPerMember: 0.15 });
    const config = service.getConfig();

    assert.strictEqual(config.partyBonusPerMember, 0.15);
    assert.strictEqual(config.maxPartyBonus, 0.50); // unchanged

    service.resetConfig();
  }),

  test('getConfig returns copy of config', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const config = service.getConfig();
    config.partyBonusPerMember = 999;

    const freshConfig = service.getConfig();
    assert.strictEqual(freshConfig.partyBonusPerMember, 0.10);
  }),

  test('resetConfig restores defaults', async () => {
    const service = require('../server/services/partyExperienceService');

    service.configure({ partyBonusPerMember: 0.99 });
    service.resetConfig();

    const config = service.getConfig();
    assert.strictEqual(config.partyBonusPerMember, 0.10);
  }),

  // ============================================
  // Party Bonus Calculation Tests
  // ============================================

  test('calculatePartyBonus returns 1.0 for solo player', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    assert.strictEqual(service.calculatePartyBonus(1), 1.0);
    assert.strictEqual(service.calculatePartyBonus(0), 1.0);
    assert.strictEqual(service.calculatePartyBonus(null), 1.0);
  }),

  test('calculatePartyBonus adds 10% per additional member', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    assert.strictEqual(service.calculatePartyBonus(2), 1.1);
    assert.strictEqual(service.calculatePartyBonus(3), 1.2);
    assert.strictEqual(service.calculatePartyBonus(4), 1.3);
    assert.strictEqual(service.calculatePartyBonus(5), 1.4);
  }),

  test('calculatePartyBonus caps at maxPartyBonus', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    // With 0.10 per member and 0.50 max, 6 members = 0.50 (capped)
    assert.strictEqual(service.calculatePartyBonus(6), 1.5);
    assert.strictEqual(service.calculatePartyBonus(10), 1.5); // Still capped
  }),

  // ============================================
  // Level Share Modifier Tests
  // ============================================

  test('calculateLevelShareModifier returns 1.0 for same level', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    assert.strictEqual(service.calculateLevelShareModifier(10, 10), 1.0);
    assert.strictEqual(service.calculateLevelShareModifier(1, 1), 1.0);
  }),

  test('calculateLevelShareModifier returns 1.0 within threshold', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    // Default threshold is 5
    assert.strictEqual(service.calculateLevelShareModifier(10, 15), 1.0);
    assert.strictEqual(service.calculateLevelShareModifier(15, 10), 1.0);
    assert.strictEqual(service.calculateLevelShareModifier(10, 14), 1.0);
  }),

  test('calculateLevelShareModifier applies penalty beyond threshold', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    // 6 levels apart = 1 level beyond threshold = 10% penalty
    const result = service.calculateLevelShareModifier(10, 16);
    assert.strictEqual(result, 0.9);

    // 7 levels apart = 2 levels beyond threshold = 20% penalty
    const result2 = service.calculateLevelShareModifier(10, 17);
    assert.strictEqual(result2, 0.8);
  }),

  test('calculateLevelShareModifier returns 0 beyond max difference', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    // Default max is 10 levels
    assert.strictEqual(service.calculateLevelShareModifier(1, 12), 0.0);
    assert.strictEqual(service.calculateLevelShareModifier(20, 31), 0.0);
  }),

  test('calculateLevelShareModifier handles null/undefined', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    assert.strictEqual(service.calculateLevelShareModifier(null, 10), 1.0);
    assert.strictEqual(service.calculateLevelShareModifier(10, null), 1.0);
    assert.strictEqual(service.calculateLevelShareModifier(undefined, undefined), 1.0);
  }),

  // ============================================
  // Experience Share Calculation Tests
  // ============================================

  test('calculateExperienceShares fails with invalid experience', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const members = [{ characterId: 1, level: 10 }];

    const result = service.calculateExperienceShares(0, members);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.SHARING_RESULTS.INVALID_EXPERIENCE);

    const result2 = service.calculateExperienceShares(-100, members);
    assert.strictEqual(result2.success, false);
  }),

  test('calculateExperienceShares fails with no members', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const result = service.calculateExperienceShares(100, []);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.SHARING_RESULTS.NO_ELIGIBLE_MEMBERS);

    const result2 = service.calculateExperienceShares(100, null);
    assert.strictEqual(result2.success, false);
  }),

  test('calculateExperienceShares distributes equally in equal mode', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const members = [
      { characterId: 1, characterName: 'Alice', level: 10 },
      { characterId: 2, characterName: 'Bob', level: 10 }
    ];

    const result = service.calculateExperienceShares(100, members, {
      sourceCharacterId: 1,
      sourceLevel: 10
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.partySize, 2);
    assert.strictEqual(result.partyBonus, 1.1); // 10% bonus for 2 members
    assert.strictEqual(result.bonusExperience, 110); // 100 * 1.1
    assert.strictEqual(result.shares.length, 2);

    // Each member gets equal share
    assert.strictEqual(result.shares[0].sharePercentage, 50);
    assert.strictEqual(result.shares[1].sharePercentage, 50);
    assert.strictEqual(result.shares[0].experience, 55);
    assert.strictEqual(result.shares[1].experience, 55);
  }),

  test('calculateExperienceShares marks source character', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const members = [
      { characterId: 1, characterName: 'Alice', level: 10 },
      { characterId: 2, characterName: 'Bob', level: 10 }
    ];

    const result = service.calculateExperienceShares(100, members, {
      sourceCharacterId: 1,
      sourceLevel: 10
    });

    assert.strictEqual(result.shares[0].isSource, true);
    assert.strictEqual(result.shares[1].isSource, false);
  }),

  test('calculateExperienceShares applies level penalty to lower members', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const members = [
      { characterId: 1, characterName: 'Alice', level: 20 },
      { characterId: 2, characterName: 'Bob', level: 12 } // 8 levels below, 3 beyond threshold
    ];

    const result = service.calculateExperienceShares(100, members, {
      sourceCharacterId: 1,
      sourceLevel: 20
    });

    assert.strictEqual(result.success, true);

    // Alice at same level gets full share
    assert.strictEqual(result.shares[0].levelModifier, 1.0);

    // Bob 8 levels away (3 beyond 5 threshold) = 30% penalty = 0.7 modifier
    assert.strictEqual(result.shares[1].levelModifier, 0.7);

    // Verify exp calculation
    // 100 base * 1.1 party bonus = 110 bonus exp
    // Each gets 50% share = 55 base
    // Alice: 55 * 1.0 = 55
    // Bob: 55 * 0.7 = 38 (floor)
    assert.strictEqual(result.shares[0].experience, 55);
    assert.strictEqual(result.shares[1].experience, 38);
  }),

  test('calculateExperienceShares uses contributions in contribution mode', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();
    service.configure({ sharingMode: service.SHARING_MODES.CONTRIBUTION });

    const members = [
      { characterId: 1, characterName: 'Alice', level: 10 },
      { characterId: 2, characterName: 'Bob', level: 10 }
    ];

    const result = service.calculateExperienceShares(100, members, {
      sourceCharacterId: 1,
      sourceLevel: 10,
      contributions: {
        1: 0.7, // Alice did 70%
        2: 0.3  // Bob did 30%
      }
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.sharingMode, 'contribution');

    // 100 * 1.1 = 110 bonus exp
    // Alice: 110 * 0.7 = 77
    // Bob: 110 * 0.3 = 33
    assert.strictEqual(result.shares[0].experience, 77);
    assert.strictEqual(result.shares[1].experience, 33);

    service.resetConfig();
  }),

  test('calculateExperienceShares ensures minimum 1 exp for eligible members', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const members = [
      { characterId: 1, characterName: 'Alice', level: 10 },
      { characterId: 2, characterName: 'Bob', level: 10 },
      { characterId: 3, characterName: 'Carol', level: 10 },
      { characterId: 4, characterName: 'Dave', level: 10 },
      { characterId: 5, characterName: 'Eve', level: 10 },
      { characterId: 6, characterName: 'Frank', level: 10 }
    ];

    // Small amount divided by many
    const result = service.calculateExperienceShares(5, members, {
      sourceCharacterId: 1,
      sourceLevel: 10
    });

    assert.strictEqual(result.success, true);

    // With 5 base * 1.5 party bonus = 7 exp / 6 members = ~1 each
    for (const share of result.shares) {
      assert.ok(share.experience >= 1, `${share.characterName} should get at least 1 exp`);
    }
  }),

  // ============================================
  // Preview Distribution Tests
  // ============================================

  test('previewDistribution shows solo distribution when not in party', async () => {
    const service = require('../server/services/partyExperienceService');
    const partyService = require('../server/services/partyService');
    service.resetConfig();
    partyService.reset();

    const result = service.previewDistribution(1, 100);

    assert.strictEqual(result.inParty, false);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.experience, 100);
    assert.strictEqual(result.partyBonus, 1.0);
    assert.strictEqual(result.shares.length, 1);
    assert.strictEqual(result.shares[0].experience, 100);
  }),

  test('previewDistribution shows party distribution when in party', async () => {
    const service = require('../server/services/partyExperienceService');
    const partyService = require('../server/services/partyService');
    service.resetConfig();
    partyService.reset();
    partyService.configure({ requireOnline: false });

    // Create a party
    const createResult = partyService.createParty(1, {
      name: 'Test Party',
      leaderData: { name: 'Alice' }
    });

    assert.strictEqual(createResult.success, true);

    // Add a member directly
    partyService._registerTestParty({
      id: createResult.partyId,
      name: 'Test Party',
      state: 'active',
      leader: { characterId: 1, characterName: 'Alice' },
      members: [
        { characterId: 1, characterName: 'Alice', isLeader: true },
        { characterId: 2, characterName: 'Bob', isLeader: false }
      ],
      maxSize: 6,
      log: []
    });

    const result = service.previewDistribution(1, 100);

    assert.strictEqual(result.inParty, true);
    assert.strictEqual(result.partyId, createResult.partyId);
    assert.strictEqual(result.partyName, 'Test Party');
    assert.strictEqual(result.partySize, 2);
    assert.ok(result.partyBonus >= 1.0);

    partyService.reset();
  }),

  // ============================================
  // Formatting Tests
  // ============================================

  test('formatDistributionMessage formats party experience', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const calculation = {
      partySize: 3,
      partyBonus: 1.2,
      shares: []
    };

    const results = [
      { characterName: 'Alice', experience: 40, success: true, isSource: true },
      { characterName: 'Bob', experience: 40, success: true, isSource: false },
      { characterName: 'Carol', experience: 40, success: true, isSource: false }
    ];

    const message = service.formatDistributionMessage(calculation, results);

    assert.ok(message.includes('PARTY EXPERIENCE'));
    assert.ok(message.includes('+20%'));
    assert.ok(message.includes('3 members'));
    assert.ok(message.includes('Alice'));
    assert.ok(message.includes('Bob'));
    assert.ok(message.includes('Carol'));
    assert.ok(message.includes('+40 XP'));
  }),

  test('formatDistributionMessage handles empty input', async () => {
    const service = require('../server/services/partyExperienceService');

    assert.strictEqual(service.formatDistributionMessage(null, null), '');
    assert.strictEqual(service.formatDistributionMessage({}, []), '');
  }),

  test('formatDistributionCompact shows source player share', async () => {
    const service = require('../server/services/partyExperienceService');
    service.resetConfig();

    const result = {
      success: true,
      memberCount: 3,
      results: [
        { characterName: 'Alice', experience: 40, success: true, isSource: true },
        { characterName: 'Bob', experience: 40, success: true, isSource: false }
      ]
    };

    const message = service.formatDistributionCompact(result);

    assert.ok(message.includes('+40 XP'));
    assert.ok(message.includes('Party: 3'));
  }),

  test('formatDistributionCompact handles failed distribution', async () => {
    const service = require('../server/services/partyExperienceService');

    const result = { success: false };
    assert.strictEqual(service.formatDistributionCompact(result), '');
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears configuration', async () => {
    const service = require('../server/services/partyExperienceService');

    service.configure({ partyBonusPerMember: 0.99 });
    service.reset();

    const config = service.getConfig();
    assert.strictEqual(config.partyBonusPerMember, 0.10);
  })
];

// Run all tests
async function runTests() {
  console.log('Party Experience Service Tests\n');
  console.log('='.repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('='.repeat(50));
  console.log(`\nResults: ${passed} passed, ${failed} failed`);

  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

runTests();
