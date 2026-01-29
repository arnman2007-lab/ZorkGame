/**
 * Tests for Turn Order Calculator
 * Tests for combat turn order based on speed/agility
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

  test('turnOrderCalculator exports INITIATIVE_METHODS constant', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    assert.strictEqual(typeof calculator.INITIATIVE_METHODS, 'object');
    assert.strictEqual(calculator.INITIATIVE_METHODS.SPEED_BASED, 'speed_based');
    assert.strictEqual(calculator.INITIATIVE_METHODS.AGILITY_BASED, 'agility_based');
    assert.strictEqual(calculator.INITIATIVE_METHODS.COMBINED, 'combined');
    assert.strictEqual(calculator.INITIATIVE_METHODS.RANDOM_WEIGHTED, 'random_weighted');
  }),

  // ============================================
  // calculateRawInitiative Tests
  // ============================================

  test('calculateRawInitiative returns initiative based on speed (default method)', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 8 } };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 10);
  }),

  test('calculateRawInitiative returns initiative based on agility when specified', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 15 } };
    const initiative = calculator.calculateRawInitiative(
      participant,
      calculator.INITIATIVE_METHODS.AGILITY_BASED
    );

    assert.strictEqual(initiative, 15);
  }),

  test('calculateRawInitiative returns combined speed and agility average', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 20 } };
    const initiative = calculator.calculateRawInitiative(
      participant,
      calculator.INITIATIVE_METHODS.COMBINED
    );

    assert.strictEqual(initiative, 15);
  }),

  test('calculateRawInitiative applies level bonus', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 }, level: 10 };
    const initiative = calculator.calculateRawInitiative(participant);

    // 10 (speed) + 10 * 0.5 (level bonus) = 15
    assert.strictEqual(initiative, 15);
  }),

  test('calculateRawInitiative handles missing stats with defaults', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: {} };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 5); // Default speed
  }),

  test('calculateRawInitiative handles null stats', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = {};
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 5); // Default speed
  }),

  test('calculateRawInitiative clamps to max initiative', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 200 }, level: 100 };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 100); // Max initiative
  }),

  test('calculateRawInitiative clamps to min initiative', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 0 } };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 1); // Min initiative
  }),

  test('calculateRawInitiative with random weighted method produces variance', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 10 } };
    const results = new Set();

    for (let i = 0; i < 100; i++) {
      const init = calculator.calculateRawInitiative(
        participant,
        calculator.INITIATIVE_METHODS.RANDOM_WEIGHTED
      );
      results.add(init.toFixed(2));
    }

    assert.ok(results.size > 1, 'Should have variance in random weighted method');
  }),

  test('calculateRawInitiative falls back to speed when agility is missing', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 12 } };
    const initiative = calculator.calculateRawInitiative(
      participant,
      calculator.INITIATIVE_METHODS.AGILITY_BASED
    );

    assert.strictEqual(initiative, 12);
  }),

  // ============================================
  // calculateInitiative Tests
  // ============================================

  test('calculateInitiative returns full initiative breakdown', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 8 }, level: 5 };
    const result = calculator.calculateInitiative(participant);

    assert.ok(result.baseInitiative !== undefined, 'Should have baseInitiative');
    assert.ok(result.finalInitiative !== undefined, 'Should have finalInitiative');
    assert.ok(Array.isArray(result.modifiers), 'Should have modifiers array');
    assert.ok(result.stats !== undefined, 'Should have stats');
    assert.ok(result.method !== undefined, 'Should have method');
    assert.strictEqual(result.stats.speed, 10);
    assert.strictEqual(result.stats.agility, 8);
    assert.strictEqual(result.stats.level, 5);
  }),

  test('calculateInitiative applies initiator bonus', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 } };
    const withBonus = calculator.calculateInitiative(participant, { isInitiator: true });
    const withoutBonus = calculator.calculateInitiative(participant, { isInitiator: false });

    assert.ok(withBonus.finalInitiative > withoutBonus.finalInitiative, 'Initiator should have higher initiative');

    const hasInitiatorMod = withBonus.modifiers.some(m => m.type === 'initiator_bonus');
    assert.ok(hasInitiatorMod, 'Should have initiator_bonus modifier');
  }),

  test('calculateInitiative applies status effect modifiers', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 } };
    const result = calculator.calculateInitiative(participant, {
      statusModifiers: [
        { value: 5, description: 'Haste spell' },
        { value: -2, description: 'Slow debuff' }
      ]
    });

    const hasHaste = result.modifiers.some(m => m.type === 'status_effect' && m.value === 5);
    const hasSlow = result.modifiers.some(m => m.type === 'status_effect' && m.value === -2);

    assert.ok(hasHaste, 'Should have haste modifier');
    assert.ok(hasSlow, 'Should have slow modifier');
  }),

  test('calculateInitiative applies equipment bonus', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 } };
    const result = calculator.calculateInitiative(participant, { equipmentBonus: 3 });

    const hasEquipmentMod = result.modifiers.some(m => m.type === 'equipment' && m.value === 3);
    assert.ok(hasEquipmentMod, 'Should have equipment modifier');
    assert.ok(result.finalInitiative > result.baseInitiative, 'Final should be higher than base');
  }),

  test('calculateInitiative uses specified method', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10, agility: 20 } };

    const speedBased = calculator.calculateInitiative(participant, {
      method: calculator.INITIATIVE_METHODS.SPEED_BASED
    });

    const agilityBased = calculator.calculateInitiative(participant, {
      method: calculator.INITIATIVE_METHODS.AGILITY_BASED
    });

    assert.strictEqual(speedBased.method, 'speed_based');
    assert.strictEqual(agilityBased.method, 'agility_based');
    assert.ok(agilityBased.finalInitiative > speedBased.finalInitiative, 'Agility-based should be higher');
  }),

  // ============================================
  // determineTurnOrder Tests
  // ============================================

  test('determineTurnOrder determines faster participant goes first', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'FastPlayer',
        stats: { speed: 15 },
        level: 1
      },
      npc: {
        npcName: 'SlowGoblin',
        stats: { speed: 5 }
      }
    };

    const result = calculator.determineTurnOrder(combat, { playerInitiated: false });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.firstTurn, 'player');
    assert.ok(
      result.player.initiative.finalInitiative > result.npc.initiative.finalInitiative,
      'Player initiative should be higher'
    );
  }),

  test('determineTurnOrder determines NPC goes first when faster', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'SlowPlayer',
        stats: { speed: 5 },
        level: 1
      },
      npc: {
        npcName: 'FastWolf',
        stats: { speed: 20 }
      }
    };

    const result = calculator.determineTurnOrder(combat, { playerInitiated: false });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.firstTurn, 'npc');
  }),

  test('determineTurnOrder applies initiator bonus to player by default', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'Player',
        stats: { speed: 10 },
        level: 1
      },
      npc: {
        npcName: 'Goblin',
        stats: { speed: 10 }
      }
    };

    const result = calculator.determineTurnOrder(combat);

    assert.strictEqual(result.success, true);
    const hasInitiatorMod = result.player.initiative.modifiers.some(m => m.type === 'initiator_bonus');
    assert.ok(hasInitiatorMod, 'Player should have initiator bonus');
  }),

  test('determineTurnOrder uses tie-break rule when initiatives are equal', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'Player',
        stats: { speed: 10 }
        // No level to avoid level bonus
      },
      npc: {
        npcName: 'Goblin',
        stats: { speed: 10 }
      }
    };

    // No initiator bonus to create tie
    const result = calculator.determineTurnOrder(combat, {
      playerInitiated: false,
      npcInitiated: false
    });

    assert.strictEqual(result.tieBreak, true);
    // Default tie-break favors player
    assert.strictEqual(result.firstTurn, 'player');
  }),

  test('determineTurnOrder returns error for invalid combat data', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const result = calculator.determineTurnOrder(null);
    assert.strictEqual(result.success, false);
    assert.ok(result.error !== undefined, 'Should have error message');
  }),

  test('determineTurnOrder returns error for missing player', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const result = calculator.determineTurnOrder({ player: null });
    assert.strictEqual(result.success, false);
  }),

  test('determineTurnOrder includes summary message', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'Hero',
        stats: { speed: 15 },
        level: 1
      },
      npc: {
        npcName: 'Goblin',
        stats: { speed: 8 }
      }
    };

    const result = calculator.determineTurnOrder(combat);

    assert.ok(result.summary !== undefined, 'Should have summary');
    assert.ok(result.summary.includes('Hero'), 'Summary should include player name');
    assert.ok(result.summary.includes('Goblin'), 'Summary should include NPC name');
  }),

  test('determineTurnOrder includes both participants initiative data', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: {
        characterName: 'Hero',
        stats: { speed: 12 },
        level: 5
      },
      npc: {
        npcName: 'Troll',
        stats: { speed: 8 }
      }
    };

    const result = calculator.determineTurnOrder(combat);

    assert.ok(result.player !== undefined, 'Should have player data');
    assert.strictEqual(result.player.name, 'Hero');
    assert.ok(result.player.initiative !== undefined, 'Should have player initiative');

    assert.ok(result.npc !== undefined, 'Should have NPC data');
    assert.strictEqual(result.npc.name, 'Troll');
    assert.ok(result.npc.initiative !== undefined, 'Should have NPC initiative');
  }),

  // ============================================
  // determineTurnOrderById Tests
  // ============================================

  test('determineTurnOrderById returns error for non-existent combat', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    const combatService = require('../server/services/combatInitiationService');
    calculator.reset();
    combatService.reset();

    const result = calculator.determineTurnOrderById('fake_combat_id');

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'COMBAT_NOT_FOUND');
  }),

  // ============================================
  // applyTurnOrder Tests
  // ============================================

  test('applyTurnOrder returns error for non-existent combat', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    const combatService = require('../server/services/combatInitiationService');
    calculator.reset();
    combatService.reset();

    const result = calculator.applyTurnOrder('fake_combat_id');

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'COMBAT_NOT_FOUND');
  }),

  // ============================================
  // compareInitiative Tests
  // ============================================

  test('compareInitiative returns -1 when first participant is faster', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const p1 = { stats: { speed: 15 } };
    const p2 = { stats: { speed: 10 } };

    assert.strictEqual(calculator.compareInitiative(p1, p2), -1);
  }),

  test('compareInitiative returns 1 when second participant is faster', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const p1 = { stats: { speed: 5 } };
    const p2 = { stats: { speed: 10 } };

    assert.strictEqual(calculator.compareInitiative(p1, p2), 1);
  }),

  test('compareInitiative returns 0 when tied', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const p1 = { stats: { speed: 10 } };
    const p2 = { stats: { speed: 10 } };

    assert.strictEqual(calculator.compareInitiative(p1, p2), 0);
  }),

  // ============================================
  // sortByInitiative Tests
  // ============================================

  test('sortByInitiative sorts participants by initiative descending', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participants = [
      { name: 'Slow', stats: { speed: 5 } },
      { name: 'Fast', stats: { speed: 20 } },
      { name: 'Medium', stats: { speed: 10 } }
    ];

    const sorted = calculator.sortByInitiative(participants);

    assert.strictEqual(sorted[0].participant.name, 'Fast');
    assert.strictEqual(sorted[1].participant.name, 'Medium');
    assert.strictEqual(sorted[2].participant.name, 'Slow');
  }),

  test('sortByInitiative includes initiative data for each participant', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participants = [
      { name: 'Fighter', stats: { speed: 12 }, level: 5 }
    ];

    const sorted = calculator.sortByInitiative(participants);

    assert.ok(sorted[0].initiative !== undefined, 'Should have initiative data');
    assert.ok(sorted[0].initiative.finalInitiative > 0, 'Initiative should be positive');
  }),

  // ============================================
  // getRequiredInitiativeToGoFirst Tests
  // ============================================

  test('getRequiredInitiativeToGoFirst calculates required speed to beat opponent', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const opponent = { stats: { speed: 15 } };
    const result = calculator.getRequiredInitiativeToGoFirst(opponent);

    assert.strictEqual(result.opponentInitiative, 15);
    assert.ok(result.requiredSpeed > 15, 'Required speed should be higher than opponent');
    assert.ok(result.message !== undefined, 'Should have message');
  }),

  test('getRequiredInitiativeToGoFirst accounts for level bonus', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const opponent = { stats: { speed: 10 }, level: 10 };
    const result = calculator.getRequiredInitiativeToGoFirst(opponent);

    // Opponent has 10 + (10 * 0.5) = 15 initiative
    assert.ok(result.requiredSpeed > 15, 'Required speed should account for level bonus');
  }),

  // ============================================
  // generateTurnOrderSummary Tests
  // ============================================

  test('generateTurnOrderSummary generates summary when player goes first', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: { characterName: 'Hero' },
      npc: { npcName: 'Goblin' }
    };

    const summary = calculator.generateTurnOrderSummary(
      combat,
      'player',
      { finalInitiative: 15 },
      { finalInitiative: 10 },
      false
    );

    assert.ok(summary.includes('Hero'), 'Summary should include player name');
    assert.ok(summary.includes('15.0'), 'Summary should include player initiative');
    assert.ok(summary.includes('Goblin'), 'Summary should include NPC name');
    assert.ok(summary.includes('10.0'), 'Summary should include NPC initiative');
    assert.ok(summary.includes('first'), 'Summary should mention first');
  }),

  test('generateTurnOrderSummary generates summary when NPC goes first', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: { characterName: 'Hero' },
      npc: { npcName: 'Dragon' }
    };

    const summary = calculator.generateTurnOrderSummary(
      combat,
      'npc',
      { finalInitiative: 8 },
      { finalInitiative: 25 },
      false
    );

    assert.ok(summary.includes('Dragon'), 'Summary should include NPC name');
    assert.ok(summary.includes('faster'), 'Summary should mention faster');
    assert.ok(summary.includes('first'), 'Summary should mention first');
  }),

  test('generateTurnOrderSummary generates tie-break summary', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const combat = {
      player: { characterName: 'Hero' },
      npc: { npcName: 'Skeleton' }
    };

    const summary = calculator.generateTurnOrderSummary(
      combat,
      'player',
      { finalInitiative: 10 },
      { finalInitiative: 10 },
      true
    );

    assert.ok(summary.includes('tied'), 'Summary should mention tied');
    assert.ok(summary.includes('Hero'), 'Summary should include player name');
    assert.ok(summary.includes('first'), 'Summary should mention first');
  }),

  // ============================================
  // formatInitiativeDisplay Tests
  // ============================================

  test('formatInitiativeDisplay formats basic initiative', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const initiativeResult = {
      finalInitiative: 15.5,
      modifiers: []
    };

    const display = calculator.formatInitiativeDisplay(initiativeResult);
    assert.ok(display.includes('Initiative: 15.5'), 'Display should include initiative value');
  }),

  test('formatInitiativeDisplay includes modifiers in display', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const initiativeResult = {
      finalInitiative: 18,
      modifiers: [
        { value: 2, description: 'Combat initiator bonus' },
        { value: 3, description: 'Equipment bonus' }
      ]
    };

    const display = calculator.formatInitiativeDisplay(initiativeResult);
    assert.ok(display.includes('Modifiers:'), 'Display should include modifiers section');
    assert.ok(display.includes('+2.0'), 'Display should include positive modifier');
    assert.ok(display.includes('Combat initiator bonus'), 'Display should include modifier description');
    assert.ok(display.includes('+3.0'), 'Display should include second modifier');
  }),

  test('formatInitiativeDisplay shows negative modifiers correctly', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const initiativeResult = {
      finalInitiative: 8,
      modifiers: [
        { value: -3, description: 'Slow debuff' }
      ]
    };

    const display = calculator.formatInitiativeDisplay(initiativeResult);
    assert.ok(display.includes('-3.0'), 'Display should include negative modifier');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('getConfig returns default configuration', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const config = calculator.getConfig();

    assert.ok(config.method !== undefined, 'Config should have method');
    assert.strictEqual(config.tieBreakFavorsPlayer, true);
    assert.ok(config.initiatorBonus !== undefined, 'Config should have initiatorBonus');
    assert.ok(config.levelBonus !== undefined, 'Config should have levelBonus');
  }),

  test('setConfig updates configuration', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    calculator.setConfig({
      tieBreakFavorsPlayer: false,
      initiatorBonus: 5
    });

    const config = calculator.getConfig();
    assert.strictEqual(config.tieBreakFavorsPlayer, false);
    assert.strictEqual(config.initiatorBonus, 5);

    calculator.reset();
  }),

  test('setConfig change affects turn order', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    calculator.setConfig({ tieBreakFavorsPlayer: false });

    const combat = {
      player: {
        characterName: 'Player',
        stats: { speed: 10 }
      },
      npc: {
        npcName: 'Goblin',
        stats: { speed: 10 }
      }
    };

    const result = calculator.determineTurnOrder(combat, {
      playerInitiated: false,
      npcInitiated: false
    });

    assert.strictEqual(result.tieBreak, true);
    assert.strictEqual(result.firstTurn, 'npc'); // Now favors NPC on tie

    calculator.reset();
  }),

  // ============================================
  // getStats Tests
  // ============================================

  test('getStats returns statistics', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const stats = calculator.getStats();

    assert.ok(stats.defaultMethod !== undefined, 'Stats should have defaultMethod');
    assert.ok(stats.tieBreakFavorsPlayer !== undefined, 'Stats should have tieBreakFavorsPlayer');
    assert.ok(stats.initiatorBonus !== undefined, 'Stats should have initiatorBonus');
    assert.ok(stats.levelBonus !== undefined, 'Stats should have levelBonus');
    assert.ok(Array.isArray(stats.availableMethods), 'Stats should have availableMethods array');
    assert.ok(stats.availableMethods.includes('speed_based'), 'Should include speed_based method');
  }),

  // ============================================
  // reset Tests
  // ============================================

  test('reset restores configuration to defaults', async () => {
    const calculator = require('../server/services/turnOrderCalculator');

    calculator.setConfig({
      method: 'agility_based',
      tieBreakFavorsPlayer: false,
      initiatorBonus: 10
    });

    calculator.reset();

    const config = calculator.getConfig();
    assert.strictEqual(config.method, 'speed_based');
    assert.strictEqual(config.tieBreakFavorsPlayer, true);
    assert.strictEqual(config.initiatorBonus, 2);
  }),

  // ============================================
  // Edge Cases Tests
  // ============================================

  test('handles zero speed gracefully', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 0 } };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 1); // Min initiative
  }),

  test('handles negative stats', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: -5 } };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 1); // Min initiative
  }),

  test('handles extremely high stats', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 1000 }, level: 100 };
    const initiative = calculator.calculateRawInitiative(participant);

    assert.strictEqual(initiative, 100); // Max initiative
  }),

  test('handles undefined options', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 } };
    const result = calculator.calculateInitiative(participant, undefined);

    assert.ok(result.finalInitiative !== undefined, 'Should handle undefined options');
  }),

  test('handles empty modifiers array', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    const participant = { stats: { speed: 10 } };
    const result = calculator.calculateInitiative(participant, {
      statusModifiers: []
    });

    assert.strictEqual(result.modifiers.length, 0);
  }),

  // ============================================
  // Integration Tests
  // ============================================

  test('works with combat participant structure from combatInitiationService', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    // Simulate the structure from combatInitiationService
    const combat = {
      player: {
        characterId: 1,
        characterName: 'TestHero',
        type: 'player',
        level: 5,
        currentHealth: 100,
        maxHealth: 100,
        currentMana: 50,
        maxMana: 50,
        stats: {
          attack: 10,
          defense: 5,
          speed: 8
        }
      },
      npc: {
        npcId: 1,
        npcName: 'TestGoblin',
        type: 'npc',
        currentHealth: 30,
        maxHealth: 30,
        stats: {
          attack: 5,
          defense: 2,
          speed: 6
        }
      }
    };

    const result = calculator.determineTurnOrder(combat);

    assert.strictEqual(result.success, true);
    assert.ok(result.player.initiative !== undefined, 'Should have player initiative');
    assert.ok(result.npc.initiative !== undefined, 'Should have NPC initiative');
    // Player should go first (higher speed + level bonus + initiator bonus)
    assert.strictEqual(result.firstTurn, 'player');
  }),

  test('calculates correct initiative for typical combat stats', async () => {
    const calculator = require('../server/services/turnOrderCalculator');
    calculator.reset();

    // Player: level 10, speed 12
    const player = {
      stats: { speed: 12 },
      level: 10
    };

    // Expected: 12 + (10 * 0.5) = 17 base, + 2 initiator = 19
    const playerInit = calculator.calculateInitiative(player, { isInitiator: true });
    assert.strictEqual(playerInit.finalInitiative, 19);

    // NPC: no level, speed 15
    const npc = {
      stats: { speed: 15 }
    };

    // Expected: 15 base, no bonuses = 15
    const npcInit = calculator.calculateInitiative(npc);
    assert.strictEqual(npcInit.finalInitiative, 15);
  })
];

// Run tests
async function runTests() {
  console.log('Turn Order Calculator Tests\n');
  console.log('='.repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('='.repeat(50));
  console.log(`\nResults: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
