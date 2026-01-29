/**
 * Tests for Item Use Service and Use Command
 * Tests for consuming potions, reading scrolls, and other usable items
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

  test('itemUseService exports USABLE_ITEM_TYPES constant', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(Array.isArray(service.USABLE_ITEM_TYPES), true);
    assert.strictEqual(service.USABLE_ITEM_TYPES.includes('consumable'), true);
    assert.strictEqual(service.USABLE_ITEM_TYPES.includes('potion'), true);
    assert.strictEqual(service.USABLE_ITEM_TYPES.includes('scroll'), true);
    assert.strictEqual(service.USABLE_ITEM_TYPES.includes('food'), true);
  }),

  test('itemUseService exports SINGLE_USE_TYPES constant', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(Array.isArray(service.SINGLE_USE_TYPES), true);
    assert.strictEqual(service.SINGLE_USE_TYPES.includes('potion'), true);
    assert.strictEqual(service.SINGLE_USE_TYPES.includes('scroll'), true);
    assert.strictEqual(service.SINGLE_USE_TYPES.includes('elixir'), true);
  }),

  test('itemUseService exports CHARGED_TYPES constant', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(Array.isArray(service.CHARGED_TYPES), true);
    assert.strictEqual(service.CHARGED_TYPES.includes('wand'), true);
    assert.strictEqual(service.CHARGED_TYPES.includes('staff'), true);
  }),

  test('itemUseService exports all required functions', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(typeof service.isUsableType, 'function');
    assert.strictEqual(typeof service.isSingleUseType, 'function');
    assert.strictEqual(typeof service.hasOnUseEffects, 'function');
    assert.strictEqual(typeof service.checkCooldown, 'function');
    assert.strictEqual(typeof service.setCooldown, 'function');
    assert.strictEqual(typeof service.clearCooldowns, 'function');
    assert.strictEqual(typeof service.findUsableItem, 'function');
    assert.strictEqual(typeof service.getItemByInventoryId, 'function');
    assert.strictEqual(typeof service.getUsableItems, 'function');
    assert.strictEqual(typeof service.applyEffect, 'function');
    assert.strictEqual(typeof service.applyAllEffects, 'function');
    assert.strictEqual(typeof service.canUseItem, 'function');
    assert.strictEqual(typeof service.useItem, 'function');
    assert.strictEqual(typeof service.useItemByName, 'function');
    assert.strictEqual(typeof service.consumeItem, 'function');
  }),

  // ============================================
  // isUsableType Tests
  // ============================================

  test('isUsableType returns true for consumable type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('consumable'), true);
  }),

  test('isUsableType returns true for potion type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('potion'), true);
  }),

  test('isUsableType returns true for scroll type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('scroll'), true);
  }),

  test('isUsableType returns true for food type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('food'), true);
  }),

  test('isUsableType returns true for drink type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('drink'), true);
  }),

  test('isUsableType returns false for weapon type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('weapon'), false);
  }),

  test('isUsableType returns false for armor type', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('armor'), false);
  }),

  test('isUsableType is case insensitive', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType('POTION'), true);
    assert.strictEqual(service.isUsableType('Scroll'), true);
    assert.strictEqual(service.isUsableType('FOOD'), true);
  }),

  test('isUsableType returns false for null', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType(null), false);
  }),

  test('isUsableType returns false for undefined', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType(undefined), false);
  }),

  test('isUsableType returns false for non-string', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isUsableType(123), false);
    assert.strictEqual(service.isUsableType({}), false);
  }),

  // ============================================
  // isSingleUseType Tests
  // ============================================

  test('isSingleUseType returns true for potion', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('potion'), true);
  }),

  test('isSingleUseType returns true for scroll', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('scroll'), true);
  }),

  test('isSingleUseType returns true for elixir', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('elixir'), true);
  }),

  test('isSingleUseType returns false for food', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('food'), false);
  }),

  test('isSingleUseType returns false for consumable', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('consumable'), false);
  }),

  test('isSingleUseType is case insensitive', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.isSingleUseType('POTION'), true);
    assert.strictEqual(service.isSingleUseType('Scroll'), true);
  }),

  // ============================================
  // hasOnUseEffects Tests
  // ============================================

  test('hasOnUseEffects returns true for effects with onUse array', async () => {
    const service = require('../server/services/itemUseService');
    const effects = {
      onUse: [{ type: 'heal', value: 50 }]
    };
    assert.strictEqual(service.hasOnUseEffects(effects), true);
  }),

  test('hasOnUseEffects returns false for empty onUse array', async () => {
    const service = require('../server/services/itemUseService');
    const effects = {
      onUse: []
    };
    assert.strictEqual(service.hasOnUseEffects(effects), false);
  }),

  test('hasOnUseEffects returns false for missing onUse', async () => {
    const service = require('../server/services/itemUseService');
    const effects = {
      onEquip: [{ type: 'buff', stat: 'strength', value: 5 }]
    };
    assert.strictEqual(service.hasOnUseEffects(effects), false);
  }),

  test('hasOnUseEffects returns false for null', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.hasOnUseEffects(null), false);
  }),

  test('hasOnUseEffects returns false for undefined', async () => {
    const service = require('../server/services/itemUseService');
    assert.strictEqual(service.hasOnUseEffects(undefined), false);
  }),

  // ============================================
  // Cooldown Tests
  // ============================================

  test('checkCooldown returns onCooldown false when no cooldown set', async () => {
    const service = require('../server/services/itemUseService');
    const result = service.checkCooldown(999, 999);
    assert.strictEqual(result.onCooldown, false);
    assert.strictEqual(result.remainingSeconds, 0);
  }),

  test('setCooldown and checkCooldown work together', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 998;
    const itemId = 997;

    // Set a 5 second cooldown
    service.setCooldown(characterId, itemId, 5);

    const result = service.checkCooldown(characterId, itemId);
    assert.strictEqual(result.onCooldown, true);
    assert.strictEqual(result.remainingSeconds > 0, true);
    assert.strictEqual(result.remainingSeconds <= 5, true);

    // Clean up
    service.clearCooldowns(characterId);
  }),

  test('clearCooldowns removes all cooldowns for character', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 996;

    service.setCooldown(characterId, 1, 60);
    service.setCooldown(characterId, 2, 60);
    service.setCooldown(characterId, 3, 60);

    service.clearCooldowns(characterId);

    assert.strictEqual(service.checkCooldown(characterId, 1).onCooldown, false);
    assert.strictEqual(service.checkCooldown(characterId, 2).onCooldown, false);
    assert.strictEqual(service.checkCooldown(characterId, 3).onCooldown, false);
  }),

  test('setCooldown with 0 or negative does not set cooldown', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 995;
    const itemId = 994;

    service.setCooldown(characterId, itemId, 0);
    assert.strictEqual(service.checkCooldown(characterId, itemId).onCooldown, false);

    service.setCooldown(characterId, itemId, -10);
    assert.strictEqual(service.checkCooldown(characterId, itemId).onCooldown, false);
  }),

  // ============================================
  // applyEffect Tests
  // ============================================

  test('applyEffect handles heal effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'heal', value: 30 };
    const character = { health: 50, max_health: 100 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.effectType, 'heal');
    assert.strictEqual(result.changes.length, 1);
    assert.strictEqual(result.changes[0].stat, 'health');
    assert.strictEqual(result.changes[0].from, 50);
    assert.strictEqual(result.changes[0].to, 80);
    assert.strictEqual(result.changes[0].change, 30);
  }),

  test('applyEffect heal does not exceed max health', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'heal', value: 100 };
    const character = { health: 80, max_health: 100 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.changes[0].to, 100);
    assert.strictEqual(result.changes[0].change, 20);
  }),

  test('applyEffect handles mana_restore effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'mana_restore', value: 25 };
    const character = { mana: 30, max_mana: 100 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.effectType, 'mana_restore');
    assert.strictEqual(result.changes[0].stat, 'mana');
    assert.strictEqual(result.changes[0].change, 25);
  }),

  test('applyEffect mana_restore does not exceed max mana', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'mana_restore', value: 100 };
    const character = { mana: 90, max_mana: 100 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.changes[0].to, 100);
    assert.strictEqual(result.changes[0].change, 10);
  }),

  test('applyEffect handles buff effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'buff', stat: 'strength', value: 10, duration: 60 };
    const character = { strength: 15 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.effectType, 'buff');
    assert.strictEqual(result.buffApplied, true);
    assert.strictEqual(result.changes[0].stat, 'strength');
    assert.strictEqual(result.changes[0].buffValue, 10);
    assert.strictEqual(result.changes[0].duration, 60);
  }),

  test('applyEffect handles debuff effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'debuff', stat: 'speed', value: 5, duration: 30 };
    const character = { speed: 20 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.effectType, 'debuff');
    assert.strictEqual(result.debuffApplied, true);
    assert.strictEqual(result.changes[0].buffValue, -5);
  }),

  test('applyEffect handles damage effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'damage', value: 15, damageType: 'fire' };
    const character = { health: 100 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.effectType, 'damage');
    assert.strictEqual(result.changes[0].change, -15);
    assert.strictEqual(result.changes[0].damageType, 'fire');
  }),

  test('applyEffect damage does not go below 0', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'damage', value: 50 };
    const character = { health: 20 };

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.changes[0].to, 0);
  }),

  test('applyEffect handles shield effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'shield', value: 50, duration: 120 };
    const character = {};

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.shieldApplied, true);
    assert.strictEqual(result.changes[0].value, 50);
    assert.strictEqual(result.changes[0].duration, 120);
  }),

  test('applyEffect handles regen effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'regen', stat: 'health', value: 5, interval: 3, duration: 60 };
    const character = {};

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.regenApplied, true);
    assert.strictEqual(result.changes[0].regenValue, 5);
    assert.strictEqual(result.changes[0].interval, 3);
  }),

  test('applyEffect handles poison effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'poison', value: 3, duration: 15 };
    const character = {};

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.dotApplied, true);
    assert.strictEqual(result.changes[0].dotValue, -3);
  }),

  test('applyEffect handles teleport effect', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'teleport', target: 'town_square' };
    const character = {};

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, true);
    assert.strictEqual(result.teleportApplied, true);
    assert.strictEqual(result.changes[0].destination, 'town_square');
  }),

  test('applyEffect handles unknown effect type', async () => {
    const service = require('../server/services/itemUseService');
    const effect = { type: 'unknown_effect_xyz', value: 10 };
    const character = {};

    const result = service.applyEffect(effect, character);
    assert.strictEqual(result.applied, false);
    assert.strictEqual(result.description.includes('Unknown effect type'), true);
  }),

  // ============================================
  // applyAllEffects Tests
  // ============================================

  test('applyAllEffects applies multiple effects', async () => {
    const service = require('../server/services/itemUseService');
    const effects = [
      { type: 'heal', value: 20 },
      { type: 'mana_restore', value: 15 }
    ];
    const character = { health: 50, mana: 30, max_health: 100, max_mana: 100 };

    const result = service.applyAllEffects(effects, character);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.effectsApplied.length, 2);
    assert.strictEqual(result.totalHealthChange, 20);
    assert.strictEqual(result.totalManaChange, 15);
  }),

  test('applyAllEffects tracks buffs', async () => {
    const service = require('../server/services/itemUseService');
    const effects = [
      { type: 'buff', stat: 'strength', value: 5, duration: 60 },
      { type: 'buff', stat: 'agility', value: 3, duration: 30 }
    ];
    const character = {};

    const result = service.applyAllEffects(effects, character);
    assert.strictEqual(result.buffsApplied.length, 2);
    assert.strictEqual(result.buffsApplied[0].stat, 'strength');
    assert.strictEqual(result.buffsApplied[1].stat, 'agility');
  }),

  test('applyAllEffects respects chance for effects', async () => {
    const service = require('../server/services/itemUseService');
    // With 0% chance, effect should never trigger
    const effects = [
      { type: 'heal', value: 50, chance: 0 }
    ];
    const character = { health: 50, max_health: 100 };

    const result = service.applyAllEffects(effects, character);
    assert.strictEqual(result.effectsApplied.length, 0);
    assert.strictEqual(result.totalHealthChange, 0);
  }),

  test('applyAllEffects 100% chance always triggers', async () => {
    const service = require('../server/services/itemUseService');
    const effects = [
      { type: 'heal', value: 25, chance: 100 }
    ];
    const character = { health: 50, max_health: 100 };

    const result = service.applyAllEffects(effects, character);
    assert.strictEqual(result.effectsApplied.length, 1);
    assert.strictEqual(result.totalHealthChange, 25);
  }),

  test('applyAllEffects generates descriptions', async () => {
    const service = require('../server/services/itemUseService');
    const effects = [
      { type: 'heal', value: 20 }
    ];
    const character = { health: 50, max_health: 100 };

    const result = service.applyAllEffects(effects, character);
    assert.strictEqual(result.descriptions.length > 0, true);
    assert.strictEqual(result.descriptions[0].includes('20'), true);
  }),

  // ============================================
  // canUseItem Tests
  // ============================================

  test('canUseItem returns canUse false for null item', async () => {
    const service = require('../server/services/itemUseService');
    const result = service.canUseItem(null, {});
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reasons.includes('Item not found'), true);
  }),

  test('canUseItem returns canUse false for equipped item', async () => {
    const service = require('../server/services/itemUseService');
    const item = { equipped: true, name: 'Test Potion', type: 'potion' };
    const result = service.canUseItem(item, {});
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reasons[0].includes('unequip'), true);
  }),

  test('canUseItem returns canUse false for non-usable type', async () => {
    const service = require('../server/services/itemUseService');
    const item = { equipped: false, name: 'Iron Sword', type: 'weapon', effectsJson: null };
    const result = service.canUseItem(item, {});
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reasons[0].includes('cannot be used'), true);
  }),

  test('canUseItem returns canUse true for potion type', async () => {
    const service = require('../server/services/itemUseService');
    const item = { equipped: false, name: 'Health Potion', type: 'potion', itemId: 1 };
    const character = { id: 1 };
    const result = service.canUseItem(item, character);
    assert.strictEqual(result.canUse, true);
    assert.strictEqual(result.reasons.length, 0);
  }),

  test('canUseItem returns canUse true for item with onUse effects', async () => {
    const service = require('../server/services/itemUseService');
    const effectsJson = JSON.stringify({
      onUse: [{ type: 'heal', value: 50 }]
    });
    const item = { equipped: false, name: 'Magic Ring', type: 'ring', effectsJson, itemId: 2 };
    const character = { id: 2 };
    const result = service.canUseItem(item, character);
    assert.strictEqual(result.canUse, true);
  }),

  test('canUseItem checks cooldown', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 900;
    const itemId = 901;

    // Set a cooldown
    service.setCooldown(characterId, itemId, 60);

    const item = { equipped: false, name: 'Test Potion', type: 'potion', itemId };
    const character = { id: characterId };
    const result = service.canUseItem(item, character);
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reasons[0].includes('cooldown'), true);

    // Clean up
    service.clearCooldowns(characterId);
  }),

  // ============================================
  // Use Command Tests
  // ============================================

  test('useCommand exports USE_ALIASES constant', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(Array.isArray(command.USE_ALIASES), true);
    assert.strictEqual(command.USE_ALIASES.includes('use'), true);
    assert.strictEqual(command.USE_ALIASES.includes('consume'), true);
    assert.strictEqual(command.USE_ALIASES.includes('drink'), true);
    assert.strictEqual(command.USE_ALIASES.includes('eat'), true);
    assert.strictEqual(command.USE_ALIASES.includes('read'), true);
  }),

  test('useCommand exports USE_PREFIXES constant', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(Array.isArray(command.USE_PREFIXES), true);
    assert.strictEqual(command.USE_PREFIXES.includes('use '), true);
    assert.strictEqual(command.USE_PREFIXES.includes('drink '), true);
  }),

  test('useCommand exports all required functions', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(typeof command.isUseCommand, 'function');
    assert.strictEqual(typeof command.parseUseCommand, 'function');
    assert.strictEqual(typeof command.parseQuantityFromTarget, 'function');
    assert.strictEqual(typeof command.executeUse, 'function');
    assert.strictEqual(typeof command.executeUseCommand, 'function');
    assert.strictEqual(typeof command.formatUseResult, 'function');
    assert.strictEqual(typeof command.formatUsableItemsList, 'function');
  }),

  // ============================================
  // isUseCommand Tests
  // ============================================

  test('isUseCommand returns true for "use potion"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('use potion'), true);
  }),

  test('isUseCommand returns true for "drink water"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('drink water'), true);
  }),

  test('isUseCommand returns true for "eat bread"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('eat bread'), true);
  }),

  test('isUseCommand returns true for "read scroll"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('read scroll'), true);
  }),

  test('isUseCommand returns true for "consume elixir"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('consume elixir'), true);
  }),

  test('isUseCommand returns true for bare "use"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('use'), true);
  }),

  test('isUseCommand returns false for "attack goblin"', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('attack goblin'), false);
  }),

  test('isUseCommand returns false for empty string', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand(''), false);
  }),

  test('isUseCommand returns false for null', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand(null), false);
  }),

  test('isUseCommand is case insensitive', async () => {
    const command = require('../server/commands/useCommand');
    assert.strictEqual(command.isUseCommand('USE POTION'), true);
    assert.strictEqual(command.isUseCommand('Drink Water'), true);
  }),

  // ============================================
  // parseUseCommand Tests
  // ============================================

  test('parseUseCommand parses "use health potion"', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('use health potion');
    assert.strictEqual(result.isUse, true);
    assert.strictEqual(result.hasTarget, true);
    assert.strictEqual(result.target, 'health potion');
    assert.strictEqual(result.verb, 'use');
  }),

  test('parseUseCommand parses "drink mana potion"', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('drink mana potion');
    assert.strictEqual(result.isUse, true);
    assert.strictEqual(result.hasTarget, true);
    assert.strictEqual(result.target, 'mana potion');
    assert.strictEqual(result.verb, 'drink');
  }),

  test('parseUseCommand handles bare "use" with error', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('use');
    assert.strictEqual(result.isUse, true);
    assert.strictEqual(result.hasTarget, false);
    assert.strictEqual(result.error, 'What do you want to use?');
  }),

  test('parseUseCommand handles quantity "use 3 potions"', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('use 3 potions');
    assert.strictEqual(result.isUse, true);
    assert.strictEqual(result.hasTarget, true);
    assert.strictEqual(result.target, 'potions');
    assert.strictEqual(result.quantity, 3);
  }),

  test('parseUseCommand returns isUse false for non-use command', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('look around');
    assert.strictEqual(result.isUse, false);
  }),

  test('parseUseCommand returns isUse false for null', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand(null);
    assert.strictEqual(result.isUse, false);
  }),

  test('parseUseCommand returns isUse false for empty string', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseUseCommand('');
    assert.strictEqual(result.isUse, false);
  }),

  // ============================================
  // parseQuantityFromTarget Tests
  // ============================================

  test('parseQuantityFromTarget parses "3 potions"', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseQuantityFromTarget('3 potions');
    assert.strictEqual(result.quantity, 3);
    assert.strictEqual(result.itemName, 'potions');
  }),

  test('parseQuantityFromTarget parses "10 health potions"', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseQuantityFromTarget('10 health potions');
    assert.strictEqual(result.quantity, 10);
    assert.strictEqual(result.itemName, 'health potions');
  }),

  test('parseQuantityFromTarget defaults to 1 for no number', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseQuantityFromTarget('healing potion');
    assert.strictEqual(result.quantity, 1);
    assert.strictEqual(result.itemName, 'healing potion');
  }),

  test('parseQuantityFromTarget handles single word', async () => {
    const command = require('../server/commands/useCommand');
    const result = command.parseQuantityFromTarget('potion');
    assert.strictEqual(result.quantity, 1);
    assert.strictEqual(result.itemName, 'potion');
  }),

  // ============================================
  // Format Functions Tests
  // ============================================

  test('formatUseResult formats success result', async () => {
    const command = require('../server/commands/useCommand');
    const result = {
      success: true,
      itemName: 'Health Potion',
      message: 'You use Health Potion. Restored 50 health.'
    };
    const formatted = command.formatUseResult(result);
    assert.strictEqual(formatted.includes('Health Potion'), true);
    assert.strictEqual(formatted.includes('50'), true);
  }),

  test('formatUseResult formats error result', async () => {
    const command = require('../server/commands/useCommand');
    const result = {
      success: false,
      error: 'Item not found'
    };
    const formatted = command.formatUseResult(result);
    assert.strictEqual(formatted, 'Item not found');
  }),

  test('formatUsableItemsList formats empty list', async () => {
    const command = require('../server/commands/useCommand');
    const formatted = command.formatUsableItemsList([]);
    assert.strictEqual(formatted, 'You have no usable items.');
  }),

  test('formatUsableItemsList formats items list', async () => {
    const command = require('../server/commands/useCommand');
    const items = [
      { name: 'Health Potion', quantity: 5, onCooldown: false },
      { name: 'Scroll of Fire', quantity: 1, onCooldown: true, cooldownRemaining: 30 }
    ];
    const formatted = command.formatUsableItemsList(items);
    assert.strictEqual(formatted.includes('Health Potion'), true);
    assert.strictEqual(formatted.includes('x5'), true);
    assert.strictEqual(formatted.includes('Scroll of Fire'), true);
    assert.strictEqual(formatted.includes('Cooldown'), true);
    assert.strictEqual(formatted.includes('30'), true);
  }),

  // ============================================
  // Alias Management Tests
  // ============================================

  test('addUseAlias adds new alias', async () => {
    const command = require('../server/commands/useCommand');
    const originalLength = command.getUseAliases().length;
    command.addUseAlias('activate');
    assert.strictEqual(command.getUseAliases().length, originalLength + 1);
    assert.strictEqual(command.getUseAliases().includes('activate'), true);
  }),

  test('addUseAlias does not add duplicate', async () => {
    const command = require('../server/commands/useCommand');
    const originalLength = command.getUseAliases().length;
    command.addUseAlias('use');
    assert.strictEqual(command.getUseAliases().length, originalLength);
  }),

  test('addUsePrefix adds new prefix', async () => {
    const command = require('../server/commands/useCommand');
    const originalLength = command.getUsePrefixes().length;
    command.addUsePrefix('activate');
    assert.strictEqual(command.getUsePrefixes().length, originalLength + 1);
    assert.strictEqual(command.getUsePrefixes().includes('activate '), true);
  }),

  test('getUseAliases returns copy of aliases', async () => {
    const command = require('../server/commands/useCommand');
    const aliases = command.getUseAliases();
    assert.strictEqual(Array.isArray(aliases), true);
    assert.strictEqual(aliases.includes('use'), true);
  }),

  test('getUsePrefixes returns copy of prefixes', async () => {
    const command = require('../server/commands/useCommand');
    const prefixes = command.getUsePrefixes();
    assert.strictEqual(Array.isArray(prefixes), true);
    assert.strictEqual(prefixes.includes('use '), true);
  }),

  // ============================================
  // getCooldownRemaining Test
  // ============================================

  test('getCooldownRemaining returns cooldown info', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 800;
    const itemId = 801;

    service.setCooldown(characterId, itemId, 30);
    const result = service.getCooldownRemaining(characterId, itemId);

    assert.strictEqual(result.onCooldown, true);
    assert.strictEqual(result.remainingSeconds > 0, true);

    service.clearCooldowns(characterId);
  }),

  test('clearItemCooldown clears specific cooldown', async () => {
    const service = require('../server/services/itemUseService');
    const characterId = 799;
    const itemId1 = 798;
    const itemId2 = 797;

    service.setCooldown(characterId, itemId1, 60);
    service.setCooldown(characterId, itemId2, 60);

    service.clearItemCooldown(characterId, itemId1);

    assert.strictEqual(service.checkCooldown(characterId, itemId1).onCooldown, false);
    assert.strictEqual(service.checkCooldown(characterId, itemId2).onCooldown, true);

    service.clearCooldowns(characterId);
  })
];

// Run tests
async function runTests() {
  console.log('Running Item Use Service and Use Command tests...\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
