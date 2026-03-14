/**
 * Tests for Nighttime Difficulty Service
 * Verifies that NPC combat stats are correctly boosted during night periods.
 */

const assert = require('assert');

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

// Helper: set game time then run a test
function withTime(hour, fn) {
  const timeSvc = require('../server/services/timeOfDayService');
  timeSvc.setTime(hour, 0);
  return fn();
}

const tests = [
  // -----------------------------------------------
  // Module exports
  // -----------------------------------------------

  test('nighttimeDifficultyService exports expected functions', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    assert.strictEqual(typeof svc.NIGHT_DIFFICULTY, 'object');
    assert.strictEqual(typeof svc.getCurrentDifficulty, 'function');
    assert.strictEqual(typeof svc.isNightDifficultyActive, 'function');
    assert.strictEqual(typeof svc.getNpcAttackModifier, 'function');
    assert.strictEqual(typeof svc.getNpcDefenseModifier, 'function');
    assert.strictEqual(typeof svc.applyNightDifficultyToNpcAttack, 'function');
    assert.strictEqual(typeof svc.applyNightDifficultyToNpcDefense, 'function');
    assert.strictEqual(typeof svc.getNightDifficultyDescription, 'function');
  }),

  test('NIGHT_DIFFICULTY defines entries for all 6 time periods', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    const periods = ['midnight', 'dawn', 'morning', 'afternoon', 'evening', 'night'];
    for (const p of periods) {
      assert.ok(svc.NIGHT_DIFFICULTY[p], `Missing entry for period: ${p}`);
      assert.strictEqual(typeof svc.NIGHT_DIFFICULTY[p].attackMultiplier, 'number');
      assert.strictEqual(typeof svc.NIGHT_DIFFICULTY[p].defenseMultiplier, 'number');
    }
  }),

  // -----------------------------------------------
  // Daytime: no difficulty increase
  // -----------------------------------------------

  test('getCurrentDifficulty returns 1.0 multipliers during morning', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(8, () => {
      const diff = svc.getCurrentDifficulty();
      assert.strictEqual(diff.attackMultiplier, 1.0);
      assert.strictEqual(diff.defenseMultiplier, 1.0);
    });
  }),

  test('isNightDifficultyActive returns false during afternoon', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(14, () => {
      assert.strictEqual(svc.isNightDifficultyActive(), false);
    });
  }),

  test('getNightDifficultyDescription returns null during morning', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(10, () => {
      assert.strictEqual(svc.getNightDifficultyDescription(), null);
    });
  }),

  test('applyNightDifficultyToNpcAttack returns unchanged options at noon', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(12, () => {
      const options = { someOpt: true };
      const result = svc.applyNightDifficultyToNpcAttack(options);
      assert.strictEqual(result.someOpt, true);
      assert.strictEqual(result.attackModifier, undefined);
    });
  }),

  // -----------------------------------------------
  // Evening: mild difficulty increase
  // -----------------------------------------------

  test('getCurrentDifficulty returns elevated multipliers at evening (hour 20)', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(20, () => {
      const diff = svc.getCurrentDifficulty();
      assert.ok(diff.attackMultiplier > 1.0, 'Expected attack multiplier > 1.0 at evening');
      assert.ok(diff.defenseMultiplier >= 1.0, 'Expected defense multiplier >= 1.0 at evening');
    });
  }),

  test('isNightDifficultyActive returns true at evening', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(20, () => {
      assert.strictEqual(svc.isNightDifficultyActive(), true);
    });
  }),

  // -----------------------------------------------
  // Night: significant difficulty increase
  // -----------------------------------------------

  test('getCurrentDifficulty returns 1.3 attack multiplier at night (hour 22)', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const diff = svc.getCurrentDifficulty();
      assert.strictEqual(diff.attackMultiplier, 1.3);
      assert.strictEqual(diff.defenseMultiplier, 1.15);
    });
  }),

  test('getNpcAttackModifier returns 0.3 at night', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      assert.ok(Math.abs(svc.getNpcAttackModifier() - 0.3) < 0.001);
    });
  }),

  test('applyNightDifficultyToNpcAttack adds attackModifier at night', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const result = svc.applyNightDifficultyToNpcAttack({});
      assert.ok(result.attackModifier > 0, 'Expected attackModifier > 0');
      assert.ok(Math.abs(result.attackModifier - 0.3) < 0.001);
    });
  }),

  test('applyNightDifficultyToNpcAttack accumulates with existing modifier', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const result = svc.applyNightDifficultyToNpcAttack({ attackModifier: 0.1 });
      assert.ok(Math.abs(result.attackModifier - 0.4) < 0.001);
    });
  }),

  test('applyNightDifficultyToNpcDefense adds defenseModifier at night', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const result = svc.applyNightDifficultyToNpcDefense({});
      assert.ok(result.defenseModifier > 0, 'Expected defenseModifier > 0');
      assert.ok(Math.abs(result.defenseModifier - 0.15) < 0.001);
    });
  }),

  test('getNightDifficultyDescription returns non-null string at night', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const desc = svc.getNightDifficultyDescription();
      assert.strictEqual(typeof desc, 'string');
      assert.ok(desc.length > 0);
      assert.ok(desc.includes('night'), `Expected 'night' in description: ${desc}`);
    });
  }),

  // -----------------------------------------------
  // Midnight: highest difficulty
  // -----------------------------------------------

  test('getCurrentDifficulty returns 1.5 attack multiplier at midnight (hour 1)', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(1, () => {
      const diff = svc.getCurrentDifficulty();
      assert.strictEqual(diff.attackMultiplier, 1.5);
      assert.strictEqual(diff.defenseMultiplier, 1.25);
    });
  }),

  test('getNpcAttackModifier returns 0.5 at midnight', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(1, () => {
      assert.ok(Math.abs(svc.getNpcAttackModifier() - 0.5) < 0.001);
    });
  }),

  test('getNightDifficultyDescription mentions midnight', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(1, () => {
      const desc = svc.getNightDifficultyDescription();
      assert.ok(typeof desc === 'string' && desc.length > 0);
      assert.ok(desc.toLowerCase().includes('midnight'));
    });
  }),

  // -----------------------------------------------
  // Midnight > Night > Evening difficulty ordering
  // -----------------------------------------------

  test('midnight attack multiplier > night attack multiplier > evening', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    const midnightAtk = svc.NIGHT_DIFFICULTY.midnight.attackMultiplier;
    const nightAtk    = svc.NIGHT_DIFFICULTY.night.attackMultiplier;
    const eveningAtk  = svc.NIGHT_DIFFICULTY.evening.attackMultiplier;
    assert.ok(midnightAtk > nightAtk, 'midnight should be harder than night');
    assert.ok(nightAtk > eveningAtk,   'night should be harder than evening');
    assert.ok(eveningAtk > 1.0,        'evening should be harder than day');
  }),

  // -----------------------------------------------
  // Preserve existing options
  // -----------------------------------------------

  test('applyNightDifficultyToNpcAttack preserves other options', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const input = { weaponDamage: 10, damageType: 'physical', foo: 'bar' };
      const result = svc.applyNightDifficultyToNpcAttack(input);
      assert.strictEqual(result.weaponDamage, 10);
      assert.strictEqual(result.damageType, 'physical');
      assert.strictEqual(result.foo, 'bar');
    });
  }),

  test('applyNightDifficultyToNpcDefense preserves other options', async () => {
    const svc = require('../server/services/nighttimeDifficultyService');
    withTime(22, () => {
      const input = { hasShield: true, blockBonus: 5 };
      const result = svc.applyNightDifficultyToNpcDefense(input);
      assert.strictEqual(result.hasShield, true);
      assert.strictEqual(result.blockBonus, 5);
    });
  }),
];

// Run all tests
(async () => {
  for (const t of tests) {
    await t();
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})();
