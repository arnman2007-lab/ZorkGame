/**
 * Tests for Item Properties Parser
 * Tests parsing of item stats, effects, and requirements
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

  test('itemPropertiesParser exports STAT_TYPES constant', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(typeof parser.STAT_TYPES, 'object');
    assert.strictEqual(parser.STAT_TYPES.STRENGTH, 'strength');
    assert.strictEqual(parser.STAT_TYPES.AGILITY, 'agility');
    assert.strictEqual(parser.STAT_TYPES.INTELLIGENCE, 'intelligence');
    assert.strictEqual(parser.STAT_TYPES.HEALTH, 'health');
    assert.strictEqual(parser.STAT_TYPES.MANA, 'mana');
  }),

  test('itemPropertiesParser exports EFFECT_TYPES constant', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(typeof parser.EFFECT_TYPES, 'object');
    assert.strictEqual(parser.EFFECT_TYPES.BUFF, 'buff');
    assert.strictEqual(parser.EFFECT_TYPES.HEAL, 'heal');
    assert.strictEqual(parser.EFFECT_TYPES.DAMAGE, 'damage');
    assert.strictEqual(parser.EFFECT_TYPES.POISON, 'poison');
  }),

  test('itemPropertiesParser exports EFFECT_TRIGGERS constant', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(typeof parser.EFFECT_TRIGGERS, 'object');
    assert.strictEqual(parser.EFFECT_TRIGGERS.ON_EQUIP, 'onEquip');
    assert.strictEqual(parser.EFFECT_TRIGGERS.ON_USE, 'onUse');
    assert.strictEqual(parser.EFFECT_TRIGGERS.PASSIVE, 'passive');
  }),

  test('itemPropertiesParser exports DAMAGE_TYPES constant', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(typeof parser.DAMAGE_TYPES, 'object');
    assert.strictEqual(parser.DAMAGE_TYPES.PHYSICAL, 'physical');
    assert.strictEqual(parser.DAMAGE_TYPES.FIRE, 'fire');
    assert.strictEqual(parser.DAMAGE_TYPES.ICE, 'ice');
  }),

  test('itemPropertiesParser exports all functions', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(typeof parser.parseStats, 'function');
    assert.strictEqual(typeof parser.getStat, 'function');
    assert.strictEqual(typeof parser.combineStats, 'function');
    assert.strictEqual(typeof parser.parseEffect, 'function');
    assert.strictEqual(typeof parser.parseEffects, 'function');
    assert.strictEqual(typeof parser.getEffectsByTrigger, 'function');
    assert.strictEqual(typeof parser.hasEffectType, 'function');
    assert.strictEqual(typeof parser.parseRequirements, 'function');
    assert.strictEqual(typeof parser.checkRequirements, 'function');
    assert.strictEqual(typeof parser.hasRequirements, 'function');
    assert.strictEqual(typeof parser.parseItemProperties, 'function');
    assert.strictEqual(typeof parser.formatStats, 'function');
    assert.strictEqual(typeof parser.formatEffects, 'function');
    assert.strictEqual(typeof parser.formatRequirements, 'function');
  }),

  // ============================================
  // parseStats Tests
  // ============================================

  test('parseStats returns success for null input', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats(null);
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.stats, {});
    assert.strictEqual(result.errors.length, 0);
  }),

  test('parseStats returns success for undefined input', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats(undefined);
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.stats, {});
  }),

  test('parseStats parses valid stats object', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats({ strength: 5, agility: 3 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 5);
    assert.strictEqual(result.stats.agility, 3);
  }),

  test('parseStats parses JSON string', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats('{"strength": 10, "defense": 5}');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 10);
    assert.strictEqual(result.stats.defense, 5);
  }),

  test('parseStats fails for invalid JSON string', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats('not valid json');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errors.length > 0, true);
  }),

  test('parseStats normalizes stat names to lowercase', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats({ STRENGTH: 5, Agility: 3 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 5);
    assert.strictEqual(result.stats.agility, 3);
  }),

  test('parseStats warns about unknown stat types', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats({ unknownStat: 5 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.warnings.length > 0, true);
    assert.strictEqual(result.warnings[0].includes('unknownStat'), true);
  }),

  test('parseStats fails for non-numeric stat values', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats({ strength: 'five' });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errors.length > 0, true);
  }),

  test('parseStats allows negative stat values', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats({ strength: -5 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, -5);
  }),

  test('parseStats fails for arrays', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseStats([1, 2, 3]);
    assert.strictEqual(result.success, false);
  }),

  // ============================================
  // getStat Tests
  // ============================================

  test('getStat returns stat value', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const stats = { strength: 10, agility: 5 };
    assert.strictEqual(parser.getStat(stats, 'strength'), 10);
    assert.strictEqual(parser.getStat(stats, 'agility'), 5);
  }),

  test('getStat returns default value for missing stat', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const stats = { strength: 10 };
    assert.strictEqual(parser.getStat(stats, 'wisdom'), 0);
    assert.strictEqual(parser.getStat(stats, 'wisdom', 5), 5);
  }),

  test('getStat handles null stats object', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.getStat(null, 'strength'), 0);
    assert.strictEqual(parser.getStat(null, 'strength', 10), 10);
  }),

  test('getStat normalizes stat name', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const stats = { strength: 10 };
    assert.strictEqual(parser.getStat(stats, 'STRENGTH'), 10);
    assert.strictEqual(parser.getStat(stats, ' strength '), 10);
  }),

  // ============================================
  // combineStats Tests
  // ============================================

  test('combineStats combines multiple stat objects', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const stats1 = { strength: 5, agility: 3 };
    const stats2 = { strength: 2, wisdom: 4 };
    const combined = parser.combineStats(stats1, stats2);
    assert.strictEqual(combined.strength, 7);
    assert.strictEqual(combined.agility, 3);
    assert.strictEqual(combined.wisdom, 4);
  }),

  test('combineStats handles null/undefined inputs', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const stats1 = { strength: 5 };
    const combined = parser.combineStats(stats1, null, undefined, { agility: 3 });
    assert.strictEqual(combined.strength, 5);
    assert.strictEqual(combined.agility, 3);
  }),

  test('combineStats returns empty object for no inputs', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const combined = parser.combineStats();
    assert.deepStrictEqual(combined, {});
  }),

  // ============================================
  // parseEffect Tests
  // ============================================

  test('parseEffect parses valid buff effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'buff', stat: 'strength', value: 5 }, 'onEquip');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effect.type, 'buff');
    assert.strictEqual(result.effect.stat, 'strength');
    assert.strictEqual(result.effect.value, 5);
    assert.strictEqual(result.effect.trigger, 'onEquip');
  }),

  test('parseEffect parses heal effect with cooldown', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'heal', value: 50, cooldown: 300 }, 'onUse');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effect.type, 'heal');
    assert.strictEqual(result.effect.value, 50);
    assert.strictEqual(result.effect.cooldown, 300);
  }),

  test('parseEffect fails for null input', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect(null, 'onUse');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errors.length > 0, true);
  }),

  test('parseEffect fails for effect without type', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ value: 5 }, 'onUse');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errors.some(e => e.includes('type')), true);
  }),

  test('parseEffect warns about unknown effect type', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'unknownEffect', value: 5 }, 'onUse');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.warnings.length > 0, true);
  }),

  test('parseEffect parses damage effect with damage type', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'damage', value: 20, damageType: 'fire' }, 'onHit');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effect.type, 'damage');
    assert.strictEqual(result.effect.value, 20);
    assert.strictEqual(result.effect.damageType, 'fire');
  }),

  test('parseEffect parses effect with chance', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'stun', duration: 2, chance: 25 }, 'onHit');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effect.chance, 25);
  }),

  test('parseEffect fails for invalid chance value', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffect({ type: 'stun', chance: 150 }, 'onHit');
    assert.strictEqual(result.success, false);
  }),

  // ============================================
  // parseEffects Tests
  // ============================================

  test('parseEffects returns success for null input', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffects(null);
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.effects.onEquip, []);
    assert.deepStrictEqual(result.effects.onUse, []);
  }),

  test('parseEffects parses valid effects object', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effectsJson = {
      onEquip: [{ type: 'buff', stat: 'strength', value: 5 }],
      onUse: [{ type: 'heal', value: 50 }]
    };
    const result = parser.parseEffects(effectsJson);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effects.onEquip.length, 1);
    assert.strictEqual(result.effects.onUse.length, 1);
  }),

  test('parseEffects parses JSON string', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffects('{"onEquip": [{"type": "buff", "stat": "agility", "value": 3}]}');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effects.onEquip.length, 1);
    assert.strictEqual(result.effects.onEquip[0].stat, 'agility');
  }),

  test('parseEffects fails for invalid JSON string', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffects('invalid json');
    assert.strictEqual(result.success, false);
  }),

  test('parseEffects handles multiple effects per trigger', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effectsJson = {
      onEquip: [
        { type: 'buff', stat: 'strength', value: 5 },
        { type: 'buff', stat: 'agility', value: 3 }
      ]
    };
    const result = parser.parseEffects(effectsJson);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effects.onEquip.length, 2);
  }),

  test('parseEffects warns about unknown trigger', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseEffects({ unknownTrigger: [{ type: 'buff', value: 5 }] });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.warnings.length > 0, true);
  }),

  // ============================================
  // getEffectsByTrigger Tests
  // ============================================

  test('getEffectsByTrigger returns effects for trigger', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = {
      onEquip: [{ type: 'buff', value: 5 }],
      onUse: [{ type: 'heal', value: 50 }]
    };
    const onEquipEffects = parser.getEffectsByTrigger(effects, 'onEquip');
    assert.strictEqual(onEquipEffects.length, 1);
    assert.strictEqual(onEquipEffects[0].type, 'buff');
  }),

  test('getEffectsByTrigger returns empty array for missing trigger', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = { onEquip: [{ type: 'buff', value: 5 }] };
    const passiveEffects = parser.getEffectsByTrigger(effects, 'passive');
    assert.deepStrictEqual(passiveEffects, []);
  }),

  test('getEffectsByTrigger handles null effects', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.getEffectsByTrigger(null, 'onEquip');
    assert.deepStrictEqual(result, []);
  }),

  // ============================================
  // hasEffectType Tests
  // ============================================

  test('hasEffectType returns true when effect type exists', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = { onEquip: [{ type: 'buff', value: 5 }] };
    assert.strictEqual(parser.hasEffectType(effects, 'buff'), true);
  }),

  test('hasEffectType returns false when effect type missing', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = { onEquip: [{ type: 'buff', value: 5 }] };
    assert.strictEqual(parser.hasEffectType(effects, 'heal'), false);
  }),

  test('hasEffectType handles null effects', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasEffectType(null, 'buff'), false);
  }),

  // ============================================
  // parseRequirements Tests
  // ============================================

  test('parseRequirements returns success for null input', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements(null);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.requirements.level, null);
    assert.deepStrictEqual(result.requirements.classes, []);
  }),

  test('parseRequirements parses level requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ level: 10 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.requirements.level, 10);
  }),

  test('parseRequirements parses single class requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ class: 'warrior' });
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.requirements.classes, ['warrior']);
  }),

  test('parseRequirements parses multiple class requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ class: ['warrior', 'paladin'] });
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.requirements.classes, ['warrior', 'paladin']);
  }),

  test('parseRequirements parses race requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ race: ['human', 'elf'] });
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.requirements.races, ['human', 'elf']);
  }),

  test('parseRequirements parses skill requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({
      skills: [{ name: 'swordsmanship', level: 5 }]
    });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.requirements.skills.length, 1);
    assert.strictEqual(result.requirements.skills[0].name, 'swordsmanship');
    assert.strictEqual(result.requirements.skills[0].level, 5);
  }),

  test('parseRequirements parses stat requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ stats: { strength: 15 } });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.requirements.stats.strength, 15);
  }),

  test('parseRequirements parses quest requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ quest: 42 });
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.requirements.quests, [42]);
  }),

  test('parseRequirements parses JSON string', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements('{"level": 20, "class": "mage"}');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.requirements.level, 20);
    assert.deepStrictEqual(result.requirements.classes, ['mage']);
  }),

  test('parseRequirements fails for invalid level', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ level: -1 });
    assert.strictEqual(result.success, false);
  }),

  test('parseRequirements normalizes class names to lowercase', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseRequirements({ class: 'WARRIOR' });
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.requirements.classes, ['warrior']);
  }),

  // ============================================
  // checkRequirements Tests
  // ============================================

  test('checkRequirements returns canEquip true when no requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.checkRequirements({}, { level: 5 });
    assert.strictEqual(result.canEquip, true);
    assert.strictEqual(result.unmetRequirements.length, 0);
  }),

  test('checkRequirements checks level requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { level: 10 };

    const lowLevel = parser.checkRequirements(requirements, { level: 5 });
    assert.strictEqual(lowLevel.canEquip, false);
    assert.strictEqual(lowLevel.unmetRequirements.length > 0, true);

    const highLevel = parser.checkRequirements(requirements, { level: 15 });
    assert.strictEqual(highLevel.canEquip, true);
  }),

  test('checkRequirements checks class requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { classes: ['warrior', 'paladin'] };

    const warrior = parser.checkRequirements(requirements, { class: 'warrior' });
    assert.strictEqual(warrior.canEquip, true);

    const mage = parser.checkRequirements(requirements, { class: 'mage' });
    assert.strictEqual(mage.canEquip, false);
  }),

  test('checkRequirements checks race requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { races: ['elf', 'human'] };

    const elf = parser.checkRequirements(requirements, { race: 'elf' });
    assert.strictEqual(elf.canEquip, true);

    const orc = parser.checkRequirements(requirements, { race: 'orc' });
    assert.strictEqual(orc.canEquip, false);
  }),

  test('checkRequirements checks skill requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { skills: [{ name: 'swordsmanship', level: 5 }] };

    const hasSkill = parser.checkRequirements(requirements, {}, { skills: { swordsmanship: 10 } });
    assert.strictEqual(hasSkill.canEquip, true);

    const lowSkill = parser.checkRequirements(requirements, {}, { skills: { swordsmanship: 2 } });
    assert.strictEqual(lowSkill.canEquip, false);
  }),

  test('checkRequirements checks stat requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { stats: { strength: 15 } };

    const strongChar = parser.checkRequirements(requirements, { strength: 20 });
    assert.strictEqual(strongChar.canEquip, true);

    const weakChar = parser.checkRequirements(requirements, { strength: 10 });
    assert.strictEqual(weakChar.canEquip, false);
  }),

  test('checkRequirements checks quest requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = { quests: [42] };

    const completedQuest = parser.checkRequirements(requirements, {}, { completedQuests: [42, 43] });
    assert.strictEqual(completedQuest.canEquip, true);

    const notCompleted = parser.checkRequirements(requirements, {}, { completedQuests: [1, 2] });
    assert.strictEqual(notCompleted.canEquip, false);
  }),

  test('checkRequirements accumulates all unmet requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const requirements = {
      level: 20,
      classes: ['warrior'],
      stats: { strength: 25 }
    };

    const result = parser.checkRequirements(requirements, {
      level: 5,
      class: 'mage',
      strength: 10
    });

    assert.strictEqual(result.canEquip, false);
    assert.strictEqual(result.unmetRequirements.length, 3);
  }),

  test('checkRequirements handles null requirements', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.checkRequirements(null, { level: 10 });
    assert.strictEqual(result.canEquip, true);
  }),

  test('checkRequirements handles null character', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.checkRequirements({ level: 10 }, null);
    assert.strictEqual(result.canEquip, false);
  }),

  // ============================================
  // hasRequirements Tests
  // ============================================

  test('hasRequirements returns true when level required', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasRequirements({ level: 10 }), true);
  }),

  test('hasRequirements returns true when class required', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasRequirements({ classes: ['warrior'] }), true);
  }),

  test('hasRequirements returns false when empty', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasRequirements({}), false);
  }),

  test('hasRequirements returns false for null', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasRequirements(null), false);
  }),

  test('hasRequirements returns false when arrays are empty', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.strictEqual(parser.hasRequirements({ classes: [], races: [] }), false);
  }),

  // ============================================
  // parseItemProperties Tests
  // ============================================

  test('parseItemProperties parses complete item', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const item = {
      stats_json: { strength: 5, defense: 3 },
      effects_json: { onEquip: [{ type: 'buff', stat: 'agility', value: 2 }] },
      requirements_json: { level: 10, class: 'warrior' }
    };

    const result = parser.parseItemProperties(item);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 5);
    assert.strictEqual(result.effects.onEquip.length, 1);
    assert.strictEqual(result.requirements.level, 10);
  }),

  test('parseItemProperties handles missing properties', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const item = { stats_json: { strength: 5 } };

    const result = parser.parseItemProperties(item);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 5);
    assert.deepStrictEqual(result.effects.onEquip, []);
  }),

  test('parseItemProperties handles null item', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const result = parser.parseItemProperties(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errors.length > 0, true);
  }),

  test('parseItemProperties supports alternate property names', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const item = {
      stats: { strength: 5 },
      effects: { onUse: [{ type: 'heal', value: 50 }] },
      requirements: { level: 5 }
    };

    const result = parser.parseItemProperties(item);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.stats.strength, 5);
    assert.strictEqual(result.effects.onUse.length, 1);
    assert.strictEqual(result.requirements.level, 5);
  }),

  test('parseItemProperties accumulates all warnings and errors', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const item = {
      stats_json: { unknownStat1: 5 },
      effects_json: { onEquip: [{ type: 'unknownEffect', value: 5 }] },
      requirements_json: { stats: { unknownStat2: 10 } }
    };

    const result = parser.parseItemProperties(item);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.warnings.length >= 3, true);
  }),

  // ============================================
  // formatStats Tests
  // ============================================

  test('formatStats returns empty array for null', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.deepStrictEqual(parser.formatStats(null), []);
  }),

  test('formatStats returns empty array for empty object', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.deepStrictEqual(parser.formatStats({}), []);
  }),

  test('formatStats formats positive stats with plus sign', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatStats({ strength: 5 });
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('+5'), true);
  }),

  test('formatStats formats negative stats correctly', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatStats({ agility: -3 });
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('-3'), true);
  }),

  test('formatStats capitalizes stat names', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatStats({ critical_chance: 5 });
    assert.strictEqual(formatted[0].includes('Critical Chance'), true);
  }),

  // ============================================
  // formatEffects Tests
  // ============================================

  test('formatEffects returns empty array for null', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.deepStrictEqual(parser.formatEffects(null), []);
  }),

  test('formatEffects formats buff effects', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = {
      onEquip: [{ type: 'buff', stat: 'strength', value: 5 }]
    };
    const formatted = parser.formatEffects(effects);
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('When Equipped'), true);
  }),

  test('formatEffects includes chance in description', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const effects = {
      onHit: [{ type: 'stun', duration: 2, chance: 25 }]
    };
    const formatted = parser.formatEffects(effects);
    assert.strictEqual(formatted[0].includes('25% chance'), true);
  }),

  // ============================================
  // formatRequirements Tests
  // ============================================

  test('formatRequirements returns empty array for null', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    assert.deepStrictEqual(parser.formatRequirements(null), []);
  }),

  test('formatRequirements formats level requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatRequirements({ level: 10 });
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('Level 10'), true);
  }),

  test('formatRequirements formats class requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatRequirements({ classes: ['warrior', 'paladin'] });
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('Warrior'), true);
    assert.strictEqual(formatted[0].includes('Paladin'), true);
  }),

  test('formatRequirements formats skill requirement', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const formatted = parser.formatRequirements({
      skills: [{ name: 'swordsmanship', level: 5 }]
    });
    assert.strictEqual(formatted.length, 1);
    assert.strictEqual(formatted[0].includes('Swordsmanship'), true);
    assert.strictEqual(formatted[0].includes('5'), true);
  }),

  // ============================================
  // formatEffectDescription Tests
  // ============================================

  test('formatEffectDescription formats heal effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'heal', value: 50 });
    assert.strictEqual(desc, 'Restore 50 health');
  }),

  test('formatEffectDescription formats buff effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'buff', stat: 'strength', value: 5 });
    assert.strictEqual(desc, '+5 strength');
  }),

  test('formatEffectDescription formats buff with duration', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'buff', stat: 'agility', value: 10, duration: 60 });
    assert.strictEqual(desc, '+10 agility for 60s');
  }),

  test('formatEffectDescription formats damage effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'damage', value: 20, damageType: 'fire' });
    assert.strictEqual(desc, 'Deal 20 fire damage');
  }),

  test('formatEffectDescription formats poison effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'poison', value: 5, duration: 10 });
    assert.strictEqual(desc, '5 poison damage over 10s');
  }),

  test('formatEffectDescription formats stun effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'stun', duration: 3 });
    assert.strictEqual(desc, 'Stun for 3s');
  }),

  test('formatEffectDescription formats shield effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'shield', value: 100, duration: 30 });
    assert.strictEqual(desc, 'Absorb 100 damage for 30s');
  }),

  test('formatEffectDescription formats regen effect', async () => {
    const parser = require('../server/services/itemPropertiesParser');
    const desc = parser.formatEffectDescription({ type: 'regen', stat: 'health', value: 5, interval: 3 });
    assert.strictEqual(desc, 'Regenerate 5 health every 3s');
  })
];

// Run all tests
async function runTests() {
  console.log('Item Properties Parser Tests');
  console.log('============================\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n============================`);
  console.log(`Tests passed: ${passed}`);
  console.log(`Tests failed: ${failed}`);
  console.log(`Total tests: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
