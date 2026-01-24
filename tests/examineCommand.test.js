/**
 * Tests for Examine Command
 */

const examineCommand = require('../server/commands/examineCommand');

// Track test results
let passed = 0;
let failed = 0;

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
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Examine Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('examineCommand module exports isExamineCommand function', () => {
  assert(typeof examineCommand.isExamineCommand === 'function');
});

test('examineCommand module exports parseExamineCommand function', () => {
  assert(typeof examineCommand.parseExamineCommand === 'function');
});

test('examineCommand module exports executeExamine function', () => {
  assert(typeof examineCommand.executeExamine === 'function');
});

test('examineCommand module exports executeExamineCommand function', () => {
  assert(typeof examineCommand.executeExamineCommand === 'function');
});

test('examineCommand module exports formatExamineResult function', () => {
  assert(typeof examineCommand.formatExamineResult === 'function');
});

test('examineCommand module exports getExamineAliases function', () => {
  assert(typeof examineCommand.getExamineAliases === 'function');
});

test('examineCommand module exports getExaminePrefixes function', () => {
  assert(typeof examineCommand.getExaminePrefixes === 'function');
});

test('examineCommand module exports addExamineAlias function', () => {
  assert(typeof examineCommand.addExamineAlias === 'function');
});

test('examineCommand module exports addExaminePrefix function', () => {
  assert(typeof examineCommand.addExaminePrefix === 'function');
});

test('examineCommand module exports EXAMINE_ALIASES constant', () => {
  assert(Array.isArray(examineCommand.EXAMINE_ALIASES));
});

test('examineCommand module exports EXAMINE_PREFIXES constant', () => {
  assert(Array.isArray(examineCommand.EXAMINE_PREFIXES));
});

test('examineCommand module exports TARGET_TYPES constant', () => {
  assert(typeof examineCommand.TARGET_TYPES === 'object');
});

test('examineCommand module exports formatItemDescription function', () => {
  assert(typeof examineCommand.formatItemDescription === 'function');
});

test('examineCommand module exports formatNpcDescription function', () => {
  assert(typeof examineCommand.formatNpcDescription === 'function');
});

test('examineCommand module exports formatPlayerDescription function', () => {
  assert(typeof examineCommand.formatPlayerDescription === 'function');
});

test('examineCommand module exports formatExitDescription function', () => {
  assert(typeof examineCommand.formatExitDescription === 'function');
});

test('examineCommand module exports formatPortalDescription function', () => {
  assert(typeof examineCommand.formatPortalDescription === 'function');
});

test('examineCommand module exports formatSpecialConnectionDescription function', () => {
  assert(typeof examineCommand.formatSpecialConnectionDescription === 'function');
});

test('examineCommand module exports formatSelfDescription function', () => {
  assert(typeof examineCommand.formatSelfDescription === 'function');
});

test('examineCommand module exports formatCurrency function', () => {
  assert(typeof examineCommand.formatCurrency === 'function');
});

test('examineCommand module exports isTargetSelf function', () => {
  assert(typeof examineCommand.isTargetSelf === 'function');
});

// ==========================================
// isExamineCommand Tests
// ==========================================

console.log('\n--- isExamineCommand Tests ---');

test('isExamineCommand returns true for "examine sword"', () => {
  assert(examineCommand.isExamineCommand('examine sword') === true);
});

test('isExamineCommand returns true for "ex sword"', () => {
  assert(examineCommand.isExamineCommand('ex sword') === true);
});

test('isExamineCommand returns true for "x sword"', () => {
  assert(examineCommand.isExamineCommand('x sword') === true);
});

test('isExamineCommand returns true for "inspect sword"', () => {
  assert(examineCommand.isExamineCommand('inspect sword') === true);
});

test('isExamineCommand returns true for "study sword"', () => {
  assert(examineCommand.isExamineCommand('study sword') === true);
});

test('isExamineCommand returns true for "check sword"', () => {
  assert(examineCommand.isExamineCommand('check sword') === true);
});

test('isExamineCommand returns true for "EXAMINE sword" (case insensitive)', () => {
  assert(examineCommand.isExamineCommand('EXAMINE sword') === true);
});

test('isExamineCommand returns true for "Examine SWORD" (mixed case)', () => {
  assert(examineCommand.isExamineCommand('Examine SWORD') === true);
});

test('isExamineCommand returns true for "  examine sword  " (with whitespace)', () => {
  assert(examineCommand.isExamineCommand('  examine sword  ') === true);
});

test('isExamineCommand returns true for "look at sword"', () => {
  assert(examineCommand.isExamineCommand('look at sword') === true);
});

test('isExamineCommand returns true for "look in chest"', () => {
  assert(examineCommand.isExamineCommand('look in chest') === true);
});

test('isExamineCommand returns true for "look inside bag"', () => {
  assert(examineCommand.isExamineCommand('look inside bag') === true);
});

test('isExamineCommand returns true for "look on table"', () => {
  assert(examineCommand.isExamineCommand('look on table') === true);
});

test('isExamineCommand returns true for "look under bed"', () => {
  assert(examineCommand.isExamineCommand('look under bed') === true);
});

test('isExamineCommand returns true for "look behind curtain"', () => {
  assert(examineCommand.isExamineCommand('look behind curtain') === true);
});

test('isExamineCommand returns true for "look through window"', () => {
  assert(examineCommand.isExamineCommand('look through window') === true);
});

test('isExamineCommand returns true for "examine" (no target, but is examine attempt)', () => {
  assert(examineCommand.isExamineCommand('examine') === true);
});

test('isExamineCommand returns true for "x" (shorthand, no target)', () => {
  assert(examineCommand.isExamineCommand('x') === true);
});

test('isExamineCommand returns false for "north"', () => {
  assert(examineCommand.isExamineCommand('north') === false);
});

test('isExamineCommand returns false for "go north"', () => {
  assert(examineCommand.isExamineCommand('go north') === false);
});

test('isExamineCommand returns false for "take sword"', () => {
  assert(examineCommand.isExamineCommand('take sword') === false);
});

test('isExamineCommand returns false for "attack goblin"', () => {
  assert(examineCommand.isExamineCommand('attack goblin') === false);
});

test('isExamineCommand returns false for "look" (room look, not examine)', () => {
  assert(examineCommand.isExamineCommand('look') === false);
});

test('isExamineCommand returns false for "look around" (room look)', () => {
  assert(examineCommand.isExamineCommand('look around') === false);
});

test('isExamineCommand returns false for empty string', () => {
  assert(examineCommand.isExamineCommand('') === false);
});

test('isExamineCommand returns false for null', () => {
  assert(examineCommand.isExamineCommand(null) === false);
});

test('isExamineCommand returns false for undefined', () => {
  assert(examineCommand.isExamineCommand(undefined) === false);
});

test('isExamineCommand returns false for number', () => {
  assert(examineCommand.isExamineCommand(123) === false);
});

// ==========================================
// parseExamineCommand Tests
// ==========================================

console.log('\n--- parseExamineCommand Tests ---');

test('parseExamineCommand returns isExamine: true for "examine sword"', () => {
  const result = examineCommand.parseExamineCommand('examine sword');
  assert(result.isExamine === true);
});

test('parseExamineCommand returns hasTarget: true for "examine sword"', () => {
  const result = examineCommand.parseExamineCommand('examine sword');
  assert(result.hasTarget === true);
  assert(result.target === 'sword');
});

test('parseExamineCommand returns target for "examine rusty old sword"', () => {
  const result = examineCommand.parseExamineCommand('examine rusty old sword');
  assert(result.target === 'rusty old sword');
});

test('parseExamineCommand returns isExamine: true for "x goblin"', () => {
  const result = examineCommand.parseExamineCommand('x goblin');
  assert(result.isExamine === true);
  assert(result.target === 'goblin');
});

test('parseExamineCommand returns prefix: "at" for "look at sword"', () => {
  const result = examineCommand.parseExamineCommand('look at sword');
  assert(result.isExamine === true);
  assert(result.target === 'sword');
  assert(result.prefix === 'at');
});

test('parseExamineCommand returns prefix: "in" for "look in chest"', () => {
  const result = examineCommand.parseExamineCommand('look in chest');
  assert(result.isExamine === true);
  assert(result.target === 'chest');
  assert(result.prefix === 'in');
});

test('parseExamineCommand returns prefix: "inside" for "look inside bag"', () => {
  const result = examineCommand.parseExamineCommand('look inside bag');
  assert(result.isExamine === true);
  assert(result.target === 'bag');
  assert(result.prefix === 'inside');
});

test('parseExamineCommand returns prefix: "on" for "look on table"', () => {
  const result = examineCommand.parseExamineCommand('look on table');
  assert(result.target === 'table');
  assert(result.prefix === 'on');
});

test('parseExamineCommand returns prefix: "under" for "look under bed"', () => {
  const result = examineCommand.parseExamineCommand('look under bed');
  assert(result.target === 'bed');
  assert(result.prefix === 'under');
});

test('parseExamineCommand returns prefix: "behind" for "look behind curtain"', () => {
  const result = examineCommand.parseExamineCommand('look behind curtain');
  assert(result.target === 'curtain');
  assert(result.prefix === 'behind');
});

test('parseExamineCommand returns prefix: "through" for "look through window"', () => {
  const result = examineCommand.parseExamineCommand('look through window');
  assert(result.target === 'window');
  assert(result.prefix === 'through');
});

test('parseExamineCommand returns hasTarget: false for "examine" without target', () => {
  const result = examineCommand.parseExamineCommand('examine');
  assert(result.isExamine === true);
  assert(result.hasTarget === false);
  assert(result.error === 'What do you want to examine?');
});

test('parseExamineCommand returns hasTarget: false for "examine " with just trailing space', () => {
  const result = examineCommand.parseExamineCommand('examine ');
  assert(result.isExamine === true);
  assert(result.hasTarget === false);
});

test('parseExamineCommand returns hasTarget: false for "x" without target', () => {
  const result = examineCommand.parseExamineCommand('x');
  assert(result.isExamine === true);
  assert(result.hasTarget === false);
});

test('parseExamineCommand returns isExamine: false for "north"', () => {
  const result = examineCommand.parseExamineCommand('north');
  assert(result.isExamine === false);
});

test('parseExamineCommand returns isExamine: false for empty string', () => {
  const result = examineCommand.parseExamineCommand('');
  assert(result.isExamine === false);
});

test('parseExamineCommand returns isExamine: false for null', () => {
  const result = examineCommand.parseExamineCommand(null);
  assert(result.isExamine === false);
  assert(result.error === 'Invalid input');
});

test('parseExamineCommand returns isExamine: false for undefined', () => {
  const result = examineCommand.parseExamineCommand(undefined);
  assert(result.isExamine === false);
  assert(result.error === 'Invalid input');
});

test('parseExamineCommand preserves original input', () => {
  const result = examineCommand.parseExamineCommand('EXAMINE Sword');
  assert(result.originalInput === 'EXAMINE Sword');
});

// ==========================================
// TARGET_TYPES Tests
// ==========================================

console.log('\n--- TARGET_TYPES Tests ---');

test('TARGET_TYPES includes ITEM', () => {
  assert(examineCommand.TARGET_TYPES.ITEM === 'item');
});

test('TARGET_TYPES includes NPC', () => {
  assert(examineCommand.TARGET_TYPES.NPC === 'npc');
});

test('TARGET_TYPES includes PLAYER', () => {
  assert(examineCommand.TARGET_TYPES.PLAYER === 'player');
});

test('TARGET_TYPES includes EXIT', () => {
  assert(examineCommand.TARGET_TYPES.EXIT === 'exit');
});

test('TARGET_TYPES includes PORTAL', () => {
  assert(examineCommand.TARGET_TYPES.PORTAL === 'portal');
});

test('TARGET_TYPES includes SPECIAL_CONNECTION', () => {
  assert(examineCommand.TARGET_TYPES.SPECIAL_CONNECTION === 'special_connection');
});

test('TARGET_TYPES includes SELF', () => {
  assert(examineCommand.TARGET_TYPES.SELF === 'self');
});

test('TARGET_TYPES includes UNKNOWN', () => {
  assert(examineCommand.TARGET_TYPES.UNKNOWN === 'unknown');
});

// ==========================================
// isTargetSelf Tests
// ==========================================

console.log('\n--- isTargetSelf Tests ---');

test('isTargetSelf returns true for "self"', () => {
  assert(examineCommand.isTargetSelf('self', 'TestCharacter') === true);
});

test('isTargetSelf returns true for "myself"', () => {
  assert(examineCommand.isTargetSelf('myself', 'TestCharacter') === true);
});

test('isTargetSelf returns true for "me"', () => {
  assert(examineCommand.isTargetSelf('me', 'TestCharacter') === true);
});

test('isTargetSelf returns true for character name', () => {
  assert(examineCommand.isTargetSelf('TestCharacter', 'TestCharacter') === true);
});

test('isTargetSelf is case insensitive', () => {
  assert(examineCommand.isTargetSelf('SELF', 'TestCharacter') === true);
  assert(examineCommand.isTargetSelf('testcharacter', 'TestCharacter') === true);
});

test('isTargetSelf returns false for other targets', () => {
  assert(examineCommand.isTargetSelf('sword', 'TestCharacter') === false);
  assert(examineCommand.isTargetSelf('goblin', 'TestCharacter') === false);
});

test('isTargetSelf handles null character name', () => {
  assert(examineCommand.isTargetSelf('self', null) === true);
  assert(examineCommand.isTargetSelf('sword', null) === false);
});

// ==========================================
// formatCurrency Tests
// ==========================================

console.log('\n--- formatCurrency Tests ---');

test('formatCurrency formats small copper amounts', () => {
  const result = examineCommand.formatCurrency(50);
  assert(result === '50 copper');
});

test('formatCurrency formats 99 copper', () => {
  const result = examineCommand.formatCurrency(99);
  assert(result === '99 copper');
});

test('formatCurrency formats 100 copper as 1 silver', () => {
  const result = examineCommand.formatCurrency(100);
  assert(result === '1 silver');
});

test('formatCurrency formats silver with remaining copper', () => {
  const result = examineCommand.formatCurrency(150);
  assert(result === '1 silver, 50 copper');
});

test('formatCurrency formats multiple silver', () => {
  const result = examineCommand.formatCurrency(500);
  assert(result === '5 silver');
});

test('formatCurrency formats 10000 copper as 1 gold', () => {
  const result = examineCommand.formatCurrency(10000);
  assert(result === '1 gold');
});

test('formatCurrency formats gold with silver', () => {
  const result = examineCommand.formatCurrency(15000);
  assert(result === '1 gold, 50 silver');
});

test('formatCurrency formats gold with silver and copper', () => {
  const result = examineCommand.formatCurrency(15050);
  assert(result === '1 gold, 50 silver, 50 copper');
});

test('formatCurrency formats large amounts', () => {
  const result = examineCommand.formatCurrency(123456);
  assert(result === '12 gold, 34 silver, 56 copper');
});

// ==========================================
// formatItemDescription Tests
// ==========================================

console.log('\n--- formatItemDescription Tests ---');

test('formatItemDescription includes item name', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 100 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Iron Sword'));
});

test('formatItemDescription includes item description', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 100 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('A sturdy blade.'));
});

test('formatItemDescription includes item type', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 100 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Type: weapon'));
});

test('formatItemDescription includes item weight', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 100 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Weight: 5.5 lbs'));
});

test('formatItemDescription includes item value', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 150 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Value: 1 silver, 50 copper'));
});

test('formatItemDescription shows quantity when > 1', () => {
  const item = { name: 'Health Potion', description: 'Heals wounds.', type: 'consumable', weight: 0.5, valueCopper: 50, quantity: 5 };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Quantity: 5'));
});

test('formatItemDescription shows equipped status', () => {
  const item = { name: 'Iron Sword', description: 'A sturdy blade.', type: 'weapon', weight: 5.5, valueCopper: 100, equipped: true };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('[EQUIPPED]'));
});

test('formatItemDescription shows stats', () => {
  const item = {
    name: 'Iron Sword',
    description: 'A sturdy blade.',
    type: 'weapon',
    weight: 5.5,
    valueCopper: 100,
    stats: { attack: 10, strength: 2 }
  };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('Stats:'));
  assert(result.includes('attack: +10'));
  assert(result.includes('strength: +2'));
});

test('formatItemDescription shows negative stats with minus sign', () => {
  const item = {
    name: 'Cursed Ring',
    description: 'A cursed item.',
    type: 'accessory',
    weight: 0.1,
    valueCopper: 1,
    stats: { luck: -5 }
  };
  const result = examineCommand.formatItemDescription(item);
  assert(result.includes('luck: -5'));
});

// ==========================================
// formatNpcDescription Tests
// ==========================================

console.log('\n--- formatNpcDescription Tests ---');

test('formatNpcDescription includes NPC name', () => {
  const npc = { name: 'Blacksmith', description: 'A burly man covered in soot.', isHostile: false };
  const result = examineCommand.formatNpcDescription(npc);
  assert(result.includes('Blacksmith'));
});

test('formatNpcDescription includes NPC description', () => {
  const npc = { name: 'Blacksmith', description: 'A burly man covered in soot.', isHostile: false };
  const result = examineCommand.formatNpcDescription(npc);
  assert(result.includes('A burly man covered in soot.'));
});

test('formatNpcDescription shows hostile indicator', () => {
  const npc = { name: 'Goblin', description: 'A small green creature.', isHostile: true };
  const result = examineCommand.formatNpcDescription(npc);
  assert(result.includes('hostile'));
});

test('formatNpcDescription shows shopkeeper hint', () => {
  const npc = { name: 'Merchant', description: 'A shrewd trader.', isHostile: false, isShopkeeper: true };
  const result = examineCommand.formatNpcDescription(npc);
  assert(result.includes('list'));
});

test('formatNpcDescription shows dialogue hint for friendly NPCs', () => {
  const npc = { name: 'Villager', description: 'A friendly person.', isHostile: false, hasDialogue: true };
  const result = examineCommand.formatNpcDescription(npc);
  assert(result.includes('talk'));
});

test('formatNpcDescription does not show dialogue hint for hostile NPCs', () => {
  const npc = { name: 'Goblin', description: 'A hostile creature.', isHostile: true, hasDialogue: true };
  const result = examineCommand.formatNpcDescription(npc);
  assert(!result.includes('talk'));
});

// ==========================================
// formatPlayerDescription Tests
// ==========================================

console.log('\n--- formatPlayerDescription Tests ---');

test('formatPlayerDescription includes player name', () => {
  const player = { name: 'Aragorn', level: 20, race: 'Human', class: 'Warrior' };
  const result = examineCommand.formatPlayerDescription(player);
  assert(result.includes('Aragorn'));
});

test('formatPlayerDescription includes level, race, and class', () => {
  const player = { name: 'Aragorn', level: 20, race: 'Human', class: 'Warrior' };
  const result = examineCommand.formatPlayerDescription(player);
  assert(result.includes('level 20'));
  assert(result.includes('Human'));
  assert(result.includes('Warrior'));
});

// ==========================================
// formatExitDescription Tests
// ==========================================

console.log('\n--- formatExitDescription Tests ---');

test('formatExitDescription includes direction', () => {
  const exit = { direction: 'n', targetTitle: 'Town Square' };
  const result = examineCommand.formatExitDescription(exit);
  assert(result.includes('North') || result.includes('north'));
});

test('formatExitDescription includes destination', () => {
  const exit = { direction: 'n', targetTitle: 'Town Square' };
  const result = examineCommand.formatExitDescription(exit);
  assert(result.includes('Town Square'));
});

test('formatExitDescription shows locked indicator when requires key', () => {
  const exit = { direction: 'n', targetTitle: 'Treasure Room', requiresKey: 1 };
  const result = examineCommand.formatExitDescription(exit);
  assert(result.includes('locked') || result.includes('key'));
});

// ==========================================
// formatPortalDescription Tests
// ==========================================

console.log('\n--- formatPortalDescription Tests ---');

test('formatPortalDescription includes portal name', () => {
  const portal = { name: 'Teleporter', description: 'A shimmering portal.', isActive: true };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('Teleporter'));
});

test('formatPortalDescription includes portal description', () => {
  const portal = { name: 'Teleporter', description: 'A shimmering portal.', isActive: true };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('A shimmering portal.'));
});

test('formatPortalDescription shows inactive status', () => {
  const portal = { name: 'Teleporter', isActive: false };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('inactive'));
});

test('formatPortalDescription shows level requirement', () => {
  const portal = { name: 'Teleporter', isActive: true, requiresLevel: 10 };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('level 10'));
});

test('formatPortalDescription shows item requirement', () => {
  const portal = { name: 'Teleporter', isActive: true, requiresItemId: 1 };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('item'));
});

test('formatPortalDescription shows quest requirement', () => {
  const portal = { name: 'Teleporter', isActive: true, requiresQuestId: 1 };
  const result = examineCommand.formatPortalDescription(portal);
  assert(result.includes('quest'));
});

// ==========================================
// formatSpecialConnectionDescription Tests
// ==========================================

console.log('\n--- formatSpecialConnectionDescription Tests ---');

test('formatSpecialConnectionDescription includes display name', () => {
  const connection = { displayName: 'Dark Cave', command: 'enter', keyword: 'cave' };
  const result = examineCommand.formatSpecialConnectionDescription(connection);
  assert(result.includes('Dark Cave'));
});

test('formatSpecialConnectionDescription includes description', () => {
  const connection = { displayName: 'Dark Cave', description: 'A dark opening.', command: 'enter', keyword: 'cave' };
  const result = examineCommand.formatSpecialConnectionDescription(connection);
  assert(result.includes('A dark opening.'));
});

test('formatSpecialConnectionDescription shows usage hint', () => {
  const connection = { displayName: 'Dark Cave', command: 'enter', keyword: 'cave' };
  const result = examineCommand.formatSpecialConnectionDescription(connection);
  assert(result.includes('enter cave'));
});

test('formatSpecialConnectionDescription shows skill requirement', () => {
  const connection = { displayName: 'Hidden Passage', command: 'crawl', keyword: 'passage', requiresSkill: 'stealth', requiresSkillLevel: 5 };
  const result = examineCommand.formatSpecialConnectionDescription(connection);
  assert(result.includes('stealth'));
  assert(result.includes('5'));
});

// ==========================================
// formatSelfDescription Tests
// ==========================================

console.log('\n--- formatSelfDescription Tests ---');

test('formatSelfDescription includes character name', () => {
  const character = { name: 'TestChar', level: 5, race: 'Elf', class: 'Mage', health: 100, mana: 50, exp: 500 };
  const result = examineCommand.formatSelfDescription(character);
  assert(result.includes('TestChar'));
});

test('formatSelfDescription includes level, race, class', () => {
  const character = { name: 'TestChar', level: 5, race: 'Elf', class: 'Mage', health: 100, mana: 50, exp: 500 };
  const result = examineCommand.formatSelfDescription(character);
  assert(result.includes('Level 5'));
  assert(result.includes('Elf'));
  assert(result.includes('Mage'));
});

test('formatSelfDescription includes health and mana', () => {
  const character = { name: 'TestChar', level: 5, race: 'Elf', class: 'Mage', health: 100, mana: 50, exp: 500 };
  const result = examineCommand.formatSelfDescription(character);
  assert(result.includes('Health: 100'));
  assert(result.includes('Mana: 50'));
});

test('formatSelfDescription includes stats', () => {
  const character = {
    name: 'TestChar', level: 5, race: 'Elf', class: 'Mage', health: 100, mana: 50, exp: 500,
    stats: { strength: 10, agility: 15, intelligence: 20 }
  };
  const result = examineCommand.formatSelfDescription(character);
  assert(result.includes('Strength: 10'));
  assert(result.includes('Agility: 15'));
  assert(result.includes('Intelligence: 20'));
});

// ==========================================
// executeExamine Validation Tests
// ==========================================

console.log('\n--- executeExamine Validation Tests ---');

const asyncTests = [];

asyncTests.push(asyncTest('executeExamine returns error for invalid characterId (null)', async () => {
  const result = await examineCommand.executeExamine(null, 'sword');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeExamine returns error for invalid characterId (undefined)', async () => {
  const result = await examineCommand.executeExamine(undefined, 'sword');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeExamine returns error for invalid characterId (string)', async () => {
  const result = await examineCommand.executeExamine('abc', 'sword');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeExamine returns error for invalid characterId (negative)', async () => {
  const result = await examineCommand.executeExamine(-1, 'sword');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeExamine returns error for invalid characterId (zero)', async () => {
  const result = await examineCommand.executeExamine(0, 'sword');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
}));

asyncTests.push(asyncTest('executeExamine returns error for no target (null)', async () => {
  const result = await examineCommand.executeExamine(1, null);
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
}));

asyncTests.push(asyncTest('executeExamine returns error for no target (empty string)', async () => {
  const result = await examineCommand.executeExamine(1, '');
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
}));

asyncTests.push(asyncTest('executeExamine returns error for no target (whitespace only)', async () => {
  const result = await examineCommand.executeExamine(1, '   ');
  assert(result.success === false);
  assert(result.errorCode === 'NO_TARGET');
}));

asyncTests.push(asyncTest('executeExamine handles valid inputs (will fail due to no DB)', async () => {
  // This will fail due to no DB, but should get past validation
  const result = await examineCommand.executeExamine(1, 'sword');
  assert(result.success === false);
  assert(['CHARACTER_NOT_FOUND', 'EXAMINE_ERROR'].includes(result.errorCode));
}));

// ==========================================
// executeExamineCommand Tests
// ==========================================

console.log('\n--- executeExamineCommand Tests ---');

asyncTests.push(asyncTest('executeExamineCommand returns isExamineCommand: false for non-examine input', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'north');
  assert(result.isExamineCommand === false);
  assert(result.errorCode === 'NOT_EXAMINE_COMMAND');
}));

asyncTests.push(asyncTest('executeExamineCommand returns isExamineCommand: true for "examine sword"', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'examine sword');
  assert(result.isExamineCommand === true);
}));

asyncTests.push(asyncTest('executeExamineCommand returns NO_TARGET for "examine" without target', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'examine');
  assert(result.isExamineCommand === true);
  assert(result.errorCode === 'NO_TARGET');
}));

asyncTests.push(asyncTest('executeExamineCommand includes parsedTarget', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'examine rusty sword');
  assert(result.parsedTarget === 'rusty sword');
}));

asyncTests.push(asyncTest('executeExamineCommand includes prefix for "look at" commands', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'look at sword');
  assert(result.prefix === 'at');
}));

asyncTests.push(asyncTest('executeExamineCommand includes originalInput', async () => {
  const result = await examineCommand.executeExamineCommand(1, 'EXAMINE Sword');
  assert(result.originalInput === 'EXAMINE Sword');
}));

// ==========================================
// formatExamineResult Tests
// ==========================================

console.log('\n--- formatExamineResult Tests ---');

test('formatExamineResult returns error message for failed result', () => {
  const result = { success: false, error: 'Target not found' };
  const formatted = examineCommand.formatExamineResult(result);
  assert(formatted === 'Target not found');
});

test('formatExamineResult returns default message for null result', () => {
  const formatted = examineCommand.formatExamineResult(null);
  assert(formatted === 'You see nothing special.');
});

test('formatExamineResult returns default message for undefined result', () => {
  const formatted = examineCommand.formatExamineResult(undefined);
  assert(formatted === 'You see nothing special.');
});

test('formatExamineResult returns description for successful result', () => {
  const result = {
    success: true,
    targetType: 'item',
    description: 'Iron Sword\nA sturdy blade.'
  };
  const formatted = examineCommand.formatExamineResult(result);
  assert(formatted === result.description);
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getExamineAliases returns array of aliases', () => {
  const aliases = examineCommand.getExamineAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('examine'));
  assert(aliases.includes('x'));
  assert(aliases.includes('inspect'));
});

test('getExaminePrefixes returns array of prefixes', () => {
  const prefixes = examineCommand.getExaminePrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('examine '));
  assert(prefixes.includes('look at '));
});

test('addExamineAlias adds new alias', () => {
  const result = examineCommand.addExamineAlias('scrutinize');
  assert(result === true);
  assert(examineCommand.isExamineCommand('scrutinize sword') === true);
});

test('addExamineAlias returns false for existing alias', () => {
  const result = examineCommand.addExamineAlias('examine');
  assert(result === false);
});

test('addExamineAlias returns false for invalid input (null)', () => {
  const result = examineCommand.addExamineAlias(null);
  assert(result === false);
});

test('addExamineAlias returns false for invalid input (empty string)', () => {
  const result = examineCommand.addExamineAlias('');
  assert(result === false);
});

test('addExamineAlias normalizes to lowercase', () => {
  const result = examineCommand.addExamineAlias('ANALYZE');
  assert(result === true);
  assert(examineCommand.isExamineCommand('analyze sword') === true);
  assert(examineCommand.isExamineCommand('ANALYZE sword') === true);
});

test('addExaminePrefix adds new prefix', () => {
  const result = examineCommand.addExaminePrefix('peer at');
  assert(result === true);
  assert(examineCommand.isExamineCommand('peer at dragon') === true);
});

test('addExaminePrefix returns false for invalid input (null)', () => {
  const result = examineCommand.addExaminePrefix(null);
  assert(result === false);
});

test('addExaminePrefix returns false for invalid input (empty)', () => {
  const result = examineCommand.addExaminePrefix('');
  assert(result === false);
});

test('addExaminePrefix ensures trailing space', () => {
  // Test with prefix without trailing space
  const result = examineCommand.addExaminePrefix('gaze at');
  assert(result === true);
  assert(examineCommand.isExamineCommand('gaze at something') === true);
});

// ==========================================
// Edge Cases
// ==========================================

console.log('\n--- Edge Cases ---');

test('parseExamineCommand handles extra whitespace in target', () => {
  const result = examineCommand.parseExamineCommand('examine   rusty   sword  ');
  assert(result.isExamine === true);
  assert(result.target === 'rusty   sword');
});

test('isExamineCommand handles tab characters', () => {
  assert(examineCommand.isExamineCommand('\texamine sword\t') === true);
});

test('parseExamineCommand handles newline in input', () => {
  const result = examineCommand.parseExamineCommand('examine sword\n');
  assert(result.isExamine === true);
  assert(result.hasTarget === true);
});

test('isExamineCommand does not match "examining"', () => {
  assert(examineCommand.isExamineCommand('examining') === false);
});

test('isExamineCommand does not match "examiner"', () => {
  assert(examineCommand.isExamineCommand('examiner') === false);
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
