/**
 * Tests for Equipment Service and Equip Command
 */

const equipmentService = require('../server/services/equipmentService');
const equipCommand = require('../server/commands/equipCommand');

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

// Assert equal
function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected} but got ${actual}`);
  }
}

// Assert includes
function assertIncludes(array, value, message) {
  if (!array.includes(value)) {
    throw new Error(message || `Expected array to include ${value}`);
  }
}

// Assert array length
function assertLength(array, length, message) {
  if (array.length !== length) {
    throw new Error(message || `Expected length ${length} but got ${array.length}`);
  }
}

console.log('\n=== Equipment Service & Command Tests ===\n');

// ==========================================
// Equipment Service Module Export Tests
// ==========================================

console.log('--- Equipment Service Module Export Tests ---');

test('equipmentService exports EQUIPMENT_SLOTS constant', () => {
  assert(typeof equipmentService.EQUIPMENT_SLOTS === 'object');
  assert(equipmentService.EQUIPMENT_SLOTS.MAIN_HAND === 'main_hand');
  assert(equipmentService.EQUIPMENT_SLOTS.OFF_HAND === 'off_hand');
  assert(equipmentService.EQUIPMENT_SLOTS.HEAD === 'head');
  assert(equipmentService.EQUIPMENT_SLOTS.CHEST === 'chest');
});

test('equipmentService exports SLOT_DISPLAY_NAMES constant', () => {
  assert(typeof equipmentService.SLOT_DISPLAY_NAMES === 'object');
  assertEqual(equipmentService.SLOT_DISPLAY_NAMES.main_hand, 'Main Hand');
  assertEqual(equipmentService.SLOT_DISPLAY_NAMES.head, 'Head');
});

test('equipmentService exports ITEM_TYPE_TO_SLOTS constant', () => {
  assert(typeof equipmentService.ITEM_TYPE_TO_SLOTS === 'object');
  assert(Array.isArray(equipmentService.ITEM_TYPE_TO_SLOTS.weapon));
  assertIncludes(equipmentService.ITEM_TYPE_TO_SLOTS.weapon, 'main_hand');
});

test('equipmentService exports TWO_HANDED_TYPES constant', () => {
  assert(Array.isArray(equipmentService.TWO_HANDED_TYPES));
  assertIncludes(equipmentService.TWO_HANDED_TYPES, 'staff');
  assertIncludes(equipmentService.TWO_HANDED_TYPES, 'bow');
});

test('equipmentService exports isValidSlot function', () => {
  assert(typeof equipmentService.isValidSlot === 'function');
});

test('equipmentService exports getSlotDisplayName function', () => {
  assert(typeof equipmentService.getSlotDisplayName === 'function');
});

test('equipmentService exports getSlotsForItemType function', () => {
  assert(typeof equipmentService.getSlotsForItemType === 'function');
});

test('equipmentService exports canEquipInSlot function', () => {
  assert(typeof equipmentService.canEquipInSlot === 'function');
});

test('equipmentService exports isTwoHanded function', () => {
  assert(typeof equipmentService.isTwoHanded === 'function');
});

test('equipmentService exports getItemInSlot function', () => {
  assert(typeof equipmentService.getItemInSlot === 'function');
});

test('equipmentService exports getAllEquippedItems function', () => {
  assert(typeof equipmentService.getAllEquippedItems === 'function');
});

test('equipmentService exports canEquipItem function', () => {
  assert(typeof equipmentService.canEquipItem === 'function');
});

test('equipmentService exports equipItem function', () => {
  assert(typeof equipmentService.equipItem === 'function');
});

test('equipmentService exports unequipItem function', () => {
  assert(typeof equipmentService.unequipItem === 'function');
});

test('equipmentService exports getEquipmentSummary function', () => {
  assert(typeof equipmentService.getEquipmentSummary === 'function');
});

test('equipmentService exports findEquippableItem function', () => {
  assert(typeof equipmentService.findEquippableItem === 'function');
});

test('equipmentService exports findEquippedItem function', () => {
  assert(typeof equipmentService.findEquippedItem === 'function');
});

// ==========================================
// isValidSlot Tests
// ==========================================

console.log('\n--- isValidSlot Tests ---');

test('isValidSlot returns true for valid slots', () => {
  assert(equipmentService.isValidSlot('main_hand') === true);
  assert(equipmentService.isValidSlot('off_hand') === true);
  assert(equipmentService.isValidSlot('head') === true);
  assert(equipmentService.isValidSlot('chest') === true);
  assert(equipmentService.isValidSlot('hands') === true);
  assert(equipmentService.isValidSlot('legs') === true);
  assert(equipmentService.isValidSlot('feet') === true);
  assert(equipmentService.isValidSlot('neck') === true);
  assert(equipmentService.isValidSlot('ring_1') === true);
  assert(equipmentService.isValidSlot('ring_2') === true);
  assert(equipmentService.isValidSlot('back') === true);
  assert(equipmentService.isValidSlot('waist') === true);
});

test('isValidSlot is case-insensitive', () => {
  assert(equipmentService.isValidSlot('MAIN_HAND') === true);
  assert(equipmentService.isValidSlot('Main_Hand') === true);
  assert(equipmentService.isValidSlot('HEAD') === true);
});

test('isValidSlot returns false for invalid slots', () => {
  assert(equipmentService.isValidSlot('invalid') === false);
  assert(equipmentService.isValidSlot('pocket') === false);
  assert(equipmentService.isValidSlot('earring') === false);
});

test('isValidSlot returns false for null/undefined', () => {
  assert(equipmentService.isValidSlot(null) === false);
  assert(equipmentService.isValidSlot(undefined) === false);
  assert(equipmentService.isValidSlot('') === false);
});

test('isValidSlot returns false for non-strings', () => {
  assert(equipmentService.isValidSlot(123) === false);
  assert(equipmentService.isValidSlot({}) === false);
  assert(equipmentService.isValidSlot([]) === false);
});

// ==========================================
// getSlotDisplayName Tests
// ==========================================

console.log('\n--- getSlotDisplayName Tests ---');

test('getSlotDisplayName returns correct display names', () => {
  assertEqual(equipmentService.getSlotDisplayName('main_hand'), 'Main Hand');
  assertEqual(equipmentService.getSlotDisplayName('off_hand'), 'Off Hand');
  assertEqual(equipmentService.getSlotDisplayName('head'), 'Head');
  assertEqual(equipmentService.getSlotDisplayName('ring_1'), 'Ring (Left)');
  assertEqual(equipmentService.getSlotDisplayName('ring_2'), 'Ring (Right)');
});

test('getSlotDisplayName returns slot name for unknown slots', () => {
  assertEqual(equipmentService.getSlotDisplayName('unknown'), 'unknown');
});

test('getSlotDisplayName returns Unknown for null/undefined', () => {
  assertEqual(equipmentService.getSlotDisplayName(null), 'Unknown');
  assertEqual(equipmentService.getSlotDisplayName(undefined), 'Unknown');
});

// ==========================================
// getSlotsForItemType Tests
// ==========================================

console.log('\n--- getSlotsForItemType Tests ---');

test('getSlotsForItemType returns correct slots for weapons', () => {
  const slots = equipmentService.getSlotsForItemType('weapon');
  assertIncludes(slots, 'main_hand');
  assertIncludes(slots, 'off_hand');
});

test('getSlotsForItemType returns correct slots for armor', () => {
  const slots = equipmentService.getSlotsForItemType('armor');
  assertIncludes(slots, 'chest');
});

test('getSlotsForItemType returns correct slots for rings', () => {
  const slots = equipmentService.getSlotsForItemType('ring');
  assertIncludes(slots, 'ring_1');
  assertIncludes(slots, 'ring_2');
});

test('getSlotsForItemType returns correct slots for shields', () => {
  const slots = equipmentService.getSlotsForItemType('shield');
  assertIncludes(slots, 'off_hand');
});

test('getSlotsForItemType is case-insensitive', () => {
  const slots = equipmentService.getSlotsForItemType('WEAPON');
  assertIncludes(slots, 'main_hand');
});

test('getSlotsForItemType returns empty array for non-equippable types', () => {
  const slots = equipmentService.getSlotsForItemType('potion');
  assertLength(slots, 0);
});

test('getSlotsForItemType returns empty array for null/undefined', () => {
  assertLength(equipmentService.getSlotsForItemType(null), 0);
  assertLength(equipmentService.getSlotsForItemType(undefined), 0);
});

// ==========================================
// canEquipInSlot Tests
// ==========================================

console.log('\n--- canEquipInSlot Tests ---');

test('canEquipInSlot returns true for valid combinations', () => {
  assert(equipmentService.canEquipInSlot('weapon', 'main_hand') === true);
  assert(equipmentService.canEquipInSlot('sword', 'main_hand') === true);
  assert(equipmentService.canEquipInSlot('shield', 'off_hand') === true);
  assert(equipmentService.canEquipInSlot('helmet', 'head') === true);
  assert(equipmentService.canEquipInSlot('armor', 'chest') === true);
  assert(equipmentService.canEquipInSlot('ring', 'ring_1') === true);
  assert(equipmentService.canEquipInSlot('ring', 'ring_2') === true);
});

test('canEquipInSlot returns false for invalid combinations', () => {
  assert(equipmentService.canEquipInSlot('helmet', 'chest') === false);
  assert(equipmentService.canEquipInSlot('armor', 'head') === false);
  assert(equipmentService.canEquipInSlot('shield', 'main_hand') === false);
  assert(equipmentService.canEquipInSlot('ring', 'head') === false);
});

test('canEquipInSlot returns false for non-equippable items', () => {
  assert(equipmentService.canEquipInSlot('potion', 'main_hand') === false);
  assert(equipmentService.canEquipInSlot('scroll', 'chest') === false);
});

// ==========================================
// isTwoHanded Tests
// ==========================================

console.log('\n--- isTwoHanded Tests ---');

test('isTwoHanded returns true for two-handed weapons', () => {
  assert(equipmentService.isTwoHanded('staff') === true);
  assert(equipmentService.isTwoHanded('bow') === true);
  assert(equipmentService.isTwoHanded('two_handed_sword') === true);
  assert(equipmentService.isTwoHanded('two_handed_axe') === true);
});

test('isTwoHanded returns false for one-handed weapons', () => {
  assert(equipmentService.isTwoHanded('sword') === false);
  assert(equipmentService.isTwoHanded('dagger') === false);
  assert(equipmentService.isTwoHanded('wand') === false);
});

test('isTwoHanded is case-insensitive', () => {
  assert(equipmentService.isTwoHanded('STAFF') === true);
  assert(equipmentService.isTwoHanded('Staff') === true);
});

test('isTwoHanded returns false for null/undefined', () => {
  assert(equipmentService.isTwoHanded(null) === false);
  assert(equipmentService.isTwoHanded(undefined) === false);
});

// ==========================================
// Equip Command Module Export Tests
// ==========================================

console.log('\n--- Equip Command Module Export Tests ---');

test('equipCommand exports EQUIP_ALIASES constant', () => {
  assert(Array.isArray(equipCommand.EQUIP_ALIASES));
  assertIncludes(equipCommand.EQUIP_ALIASES, 'equip');
  assertIncludes(equipCommand.EQUIP_ALIASES, 'wear');
  assertIncludes(equipCommand.EQUIP_ALIASES, 'wield');
});

test('equipCommand exports UNEQUIP_ALIASES constant', () => {
  assert(Array.isArray(equipCommand.UNEQUIP_ALIASES));
  assertIncludes(equipCommand.UNEQUIP_ALIASES, 'unequip');
  assertIncludes(equipCommand.UNEQUIP_ALIASES, 'remove');
});

test('equipCommand exports SLOT_ALIASES constant', () => {
  assert(typeof equipCommand.SLOT_ALIASES === 'object');
  assertEqual(equipCommand.SLOT_ALIASES['main hand'], 'main_hand');
  assertEqual(equipCommand.SLOT_ALIASES['helmet'], 'head');
});

test('equipCommand exports isEquipCommand function', () => {
  assert(typeof equipCommand.isEquipCommand === 'function');
});

test('equipCommand exports isUnequipCommand function', () => {
  assert(typeof equipCommand.isUnequipCommand === 'function');
});

test('equipCommand exports isEquipmentCommand function', () => {
  assert(typeof equipCommand.isEquipmentCommand === 'function');
});

test('equipCommand exports parseEquipCommand function', () => {
  assert(typeof equipCommand.parseEquipCommand === 'function');
});

test('equipCommand exports parseUnequipCommand function', () => {
  assert(typeof equipCommand.parseUnequipCommand === 'function');
});

test('equipCommand exports executeEquip function', () => {
  assert(typeof equipCommand.executeEquip === 'function');
});

test('equipCommand exports executeUnequip function', () => {
  assert(typeof equipCommand.executeUnequip === 'function');
});

test('equipCommand exports executeEquipmentCommand function', () => {
  assert(typeof equipCommand.executeEquipmentCommand === 'function');
});

test('equipCommand exports formatEquipResult function', () => {
  assert(typeof equipCommand.formatEquipResult === 'function');
});

test('equipCommand exports formatUnequipResult function', () => {
  assert(typeof equipCommand.formatUnequipResult === 'function');
});

test('equipCommand exports formatEquipmentSummary function', () => {
  assert(typeof equipCommand.formatEquipmentSummary === 'function');
});

// ==========================================
// isEquipCommand Tests
// ==========================================

console.log('\n--- isEquipCommand Tests ---');

test('isEquipCommand returns true for valid equip commands', () => {
  assert(equipCommand.isEquipCommand('equip sword') === true);
  assert(equipCommand.isEquipCommand('wear helmet') === true);
  assert(equipCommand.isEquipCommand('wield dagger') === true);
  assert(equipCommand.isEquipCommand('don armor') === true);
  assert(equipCommand.isEquipCommand('put on ring') === true);
});

test('isEquipCommand is case-insensitive', () => {
  assert(equipCommand.isEquipCommand('EQUIP sword') === true);
  assert(equipCommand.isEquipCommand('Equip SWORD') === true);
  assert(equipCommand.isEquipCommand('WEAR helmet') === true);
});

test('isEquipCommand returns true for bare equip alias', () => {
  assert(equipCommand.isEquipCommand('equip') === true);
  assert(equipCommand.isEquipCommand('wear') === true);
});

test('isEquipCommand returns false for unequip commands', () => {
  assert(equipCommand.isEquipCommand('unequip sword') === false);
  assert(equipCommand.isEquipCommand('remove helmet') === false);
});

test('isEquipCommand returns false for other commands', () => {
  assert(equipCommand.isEquipCommand('take sword') === false);
  assert(equipCommand.isEquipCommand('drop helmet') === false);
  assert(equipCommand.isEquipCommand('look') === false);
});

test('isEquipCommand returns false for null/undefined/empty', () => {
  assert(equipCommand.isEquipCommand(null) === false);
  assert(equipCommand.isEquipCommand(undefined) === false);
  assert(equipCommand.isEquipCommand('') === false);
});

// ==========================================
// isUnequipCommand Tests
// ==========================================

console.log('\n--- isUnequipCommand Tests ---');

test('isUnequipCommand returns true for valid unequip commands', () => {
  assert(equipCommand.isUnequipCommand('unequip sword') === true);
  assert(equipCommand.isUnequipCommand('remove helmet') === true);
  assert(equipCommand.isUnequipCommand('doff armor') === true);
  assert(equipCommand.isUnequipCommand('take off ring') === true);
});

test('isUnequipCommand is case-insensitive', () => {
  assert(equipCommand.isUnequipCommand('UNEQUIP sword') === true);
  assert(equipCommand.isUnequipCommand('REMOVE helmet') === true);
});

test('isUnequipCommand returns true for bare unequip alias', () => {
  assert(equipCommand.isUnequipCommand('unequip') === true);
  assert(equipCommand.isUnequipCommand('remove') === true);
});

test('isUnequipCommand returns false for equip commands', () => {
  assert(equipCommand.isUnequipCommand('equip sword') === false);
  assert(equipCommand.isUnequipCommand('wear helmet') === false);
});

test('isUnequipCommand returns false for null/undefined/empty', () => {
  assert(equipCommand.isUnequipCommand(null) === false);
  assert(equipCommand.isUnequipCommand(undefined) === false);
  assert(equipCommand.isUnequipCommand('') === false);
});

// ==========================================
// isEquipmentCommand Tests
// ==========================================

console.log('\n--- isEquipmentCommand Tests ---');

test('isEquipmentCommand returns true for equip commands', () => {
  assert(equipCommand.isEquipmentCommand('equip sword') === true);
  assert(equipCommand.isEquipmentCommand('wear helmet') === true);
});

test('isEquipmentCommand returns true for unequip commands', () => {
  assert(equipCommand.isEquipmentCommand('unequip sword') === true);
  assert(equipCommand.isEquipmentCommand('remove helmet') === true);
});

test('isEquipmentCommand returns false for other commands', () => {
  assert(equipCommand.isEquipmentCommand('take sword') === false);
  assert(equipCommand.isEquipmentCommand('look') === false);
});

// ==========================================
// parseEquipCommand Tests
// ==========================================

console.log('\n--- parseEquipCommand Tests ---');

test('parseEquipCommand parses simple equip commands', () => {
  const result = equipCommand.parseEquipCommand('equip sword');
  assert(result.isEquip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'sword');
});

test('parseEquipCommand parses wear commands', () => {
  const result = equipCommand.parseEquipCommand('wear helmet');
  assert(result.isEquip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'helmet');
});

test('parseEquipCommand parses wield commands', () => {
  const result = equipCommand.parseEquipCommand('wield dagger');
  assert(result.isEquip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'dagger');
});

test('parseEquipCommand handles multi-word item names', () => {
  const result = equipCommand.parseEquipCommand('equip iron sword');
  assert(result.isEquip === true);
  assertEqual(result.target, 'iron sword');
});

test('parseEquipCommand parses slot-specific commands', () => {
  const result = equipCommand.parseEquipCommand('equip sword in main hand');
  assert(result.isEquip === true);
  assertEqual(result.target, 'sword');
  assertEqual(result.targetSlot, 'main_hand');
});

test('parseEquipCommand parses ring slot commands', () => {
  const result = equipCommand.parseEquipCommand('equip ring on ring 1');
  assert(result.isEquip === true);
  assertEqual(result.target, 'ring');
  assertEqual(result.targetSlot, 'ring_1');
});

test('parseEquipCommand returns error for bare equip', () => {
  const result = equipCommand.parseEquipCommand('equip');
  assert(result.isEquip === true);
  assert(result.hasTarget === false);
  assert(result.error !== undefined);
});

test('parseEquipCommand returns isEquip false for non-equip commands', () => {
  const result = equipCommand.parseEquipCommand('take sword');
  assert(result.isEquip === false);
});

test('parseEquipCommand handles null/undefined/empty', () => {
  assert(equipCommand.parseEquipCommand(null).isEquip === false);
  assert(equipCommand.parseEquipCommand(undefined).isEquip === false);
  assert(equipCommand.parseEquipCommand('').isEquip === false);
});

// ==========================================
// parseUnequipCommand Tests
// ==========================================

console.log('\n--- parseUnequipCommand Tests ---');

test('parseUnequipCommand parses simple unequip commands', () => {
  const result = equipCommand.parseUnequipCommand('unequip sword');
  assert(result.isUnequip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'sword');
});

test('parseUnequipCommand parses remove commands', () => {
  const result = equipCommand.parseUnequipCommand('remove helmet');
  assert(result.isUnequip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'helmet');
});

test('parseUnequipCommand parses doff commands', () => {
  const result = equipCommand.parseUnequipCommand('doff armor');
  assert(result.isUnequip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'armor');
});

test('parseUnequipCommand parses take off commands', () => {
  const result = equipCommand.parseUnequipCommand('take off ring');
  assert(result.isUnequip === true);
  assert(result.hasTarget === true);
  assertEqual(result.target, 'ring');
});

test('parseUnequipCommand detects slot targets', () => {
  const result = equipCommand.parseUnequipCommand('unequip main hand');
  assert(result.isUnequip === true);
  assert(result.isSlotTarget === true);
  assertEqual(result.targetSlot, 'main_hand');
});

test('parseUnequipCommand detects head slot alias', () => {
  const result = equipCommand.parseUnequipCommand('remove helmet');
  assert(result.isUnequip === true);
  // Note: 'helmet' could be an item name or slot alias
  // When it's in SLOT_ALIASES, isSlotTarget will be true
  assertEqual(result.target, 'helmet');
});

test('parseUnequipCommand returns error for bare unequip', () => {
  const result = equipCommand.parseUnequipCommand('unequip');
  assert(result.isUnequip === true);
  assert(result.hasTarget === false);
  assert(result.error !== undefined);
});

test('parseUnequipCommand returns isUnequip false for non-unequip commands', () => {
  const result = equipCommand.parseUnequipCommand('equip sword');
  assert(result.isUnequip === false);
});

// ==========================================
// parseSlotFromTarget Tests
// ==========================================

console.log('\n--- parseSlotFromTarget Tests ---');

test('parseSlotFromTarget parses "item in slot" format', () => {
  const result = equipCommand.parseSlotFromTarget('sword in main hand');
  assertEqual(result.itemName, 'sword');
  assertEqual(result.slot, 'main_hand');
});

test('parseSlotFromTarget parses "item on slot" format', () => {
  const result = equipCommand.parseSlotFromTarget('ring on ring 1');
  assertEqual(result.itemName, 'ring');
  assertEqual(result.slot, 'ring_1');
});

test('parseSlotFromTarget parses "item to slot" format', () => {
  const result = equipCommand.parseSlotFromTarget('dagger to off hand');
  assertEqual(result.itemName, 'dagger');
  assertEqual(result.slot, 'off_hand');
});

test('parseSlotFromTarget returns null slot for no slot specifier', () => {
  const result = equipCommand.parseSlotFromTarget('iron sword');
  assertEqual(result.itemName, 'iron sword');
  assertEqual(result.slot, null);
});

test('parseSlotFromTarget returns null slot for unknown slot', () => {
  const result = equipCommand.parseSlotFromTarget('sword in pocket');
  // When slot is unknown, the whole string is treated as item name
  assertEqual(result.itemName, 'sword in pocket');
  assertEqual(result.slot, null);
});

// ==========================================
// Format Functions Tests
// ==========================================

console.log('\n--- Format Functions Tests ---');

test('formatEquipResult formats success message', () => {
  const result = {
    success: true,
    equipped: { itemName: 'Iron Sword' },
    message: 'You equip Iron Sword in Main Hand.'
  };
  const formatted = equipCommand.formatEquipResult(result);
  assert(formatted.includes('Iron Sword'));
});

test('formatEquipResult formats error message', () => {
  const result = {
    success: false,
    error: 'You cannot equip that item.'
  };
  const formatted = equipCommand.formatEquipResult(result);
  assert(formatted.includes('cannot equip'));
});

test('formatUnequipResult formats success message', () => {
  const result = {
    success: true,
    unequipped: { itemName: 'Iron Sword' },
    message: 'You unequip Iron Sword from Main Hand.'
  };
  const formatted = equipCommand.formatUnequipResult(result);
  assert(formatted.includes('Iron Sword'));
});

test('formatUnequipResult formats error message', () => {
  const result = {
    success: false,
    error: 'That item is not equipped.'
  };
  const formatted = equipCommand.formatUnequipResult(result);
  assert(formatted.includes('not equipped'));
});

test('formatEquipmentSummary formats equipment list', () => {
  const summary = {
    slotStatus: {
      main_hand: { displayName: 'Main Hand', equipped: 'Iron Sword', isEmpty: false },
      head: { displayName: 'Head', equipped: null, isEmpty: true }
    },
    formattedStats: ['+5 Attack', '+2 Strength']
  };
  const formatted = equipCommand.formatEquipmentSummary(summary);
  assert(formatted.includes('Equipment'));
  assert(formatted.includes('Main Hand'));
  assert(formatted.includes('Iron Sword'));
  assert(formatted.includes('(empty)'));
  assert(formatted.includes('Stat Bonuses'));
  assert(formatted.includes('+5 Attack'));
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getEquipAliases returns a copy of aliases', () => {
  const aliases = equipCommand.getEquipAliases();
  assert(Array.isArray(aliases));
  assertIncludes(aliases, 'equip');
  // Modify and check original is not affected
  aliases.push('test_alias');
  assert(!equipCommand.getEquipAliases().includes('test_alias'));
});

test('getUnequipAliases returns a copy of aliases', () => {
  const aliases = equipCommand.getUnequipAliases();
  assert(Array.isArray(aliases));
  assertIncludes(aliases, 'unequip');
});

test('getEquipPrefixes returns a copy of prefixes', () => {
  const prefixes = equipCommand.getEquipPrefixes();
  assert(Array.isArray(prefixes));
  assertIncludes(prefixes, 'equip ');
});

test('getUnequipPrefixes returns a copy of prefixes', () => {
  const prefixes = equipCommand.getUnequipPrefixes();
  assert(Array.isArray(prefixes));
  assertIncludes(prefixes, 'unequip ');
});

test('addEquipAlias adds new alias', () => {
  const originalLength = equipCommand.getEquipAliases().length;
  equipCommand.addEquipAlias('test_equip_alias');
  const newLength = equipCommand.getEquipAliases().length;
  assertEqual(newLength, originalLength + 1);
  assertIncludes(equipCommand.getEquipAliases(), 'test_equip_alias');
});

test('addEquipAlias does not add duplicates', () => {
  const originalLength = equipCommand.getEquipAliases().length;
  equipCommand.addEquipAlias('equip'); // Already exists
  const newLength = equipCommand.getEquipAliases().length;
  assertEqual(newLength, originalLength);
});

test('addUnequipAlias adds new alias', () => {
  const originalLength = equipCommand.getUnequipAliases().length;
  equipCommand.addUnequipAlias('test_unequip_alias');
  const newLength = equipCommand.getUnequipAliases().length;
  assertEqual(newLength, originalLength + 1);
});

// ==========================================
// Equipment Slots Coverage Tests
// ==========================================

console.log('\n--- Equipment Slots Coverage Tests ---');

test('all 12 equipment slots are defined', () => {
  const slots = Object.values(equipmentService.EQUIPMENT_SLOTS);
  assertEqual(slots.length, 12);
  assertIncludes(slots, 'main_hand');
  assertIncludes(slots, 'off_hand');
  assertIncludes(slots, 'head');
  assertIncludes(slots, 'chest');
  assertIncludes(slots, 'hands');
  assertIncludes(slots, 'legs');
  assertIncludes(slots, 'feet');
  assertIncludes(slots, 'neck');
  assertIncludes(slots, 'ring_1');
  assertIncludes(slots, 'ring_2');
  assertIncludes(slots, 'back');
  assertIncludes(slots, 'waist');
});

test('all slots have display names', () => {
  const slots = Object.values(equipmentService.EQUIPMENT_SLOTS);
  for (const slot of slots) {
    const displayName = equipmentService.getSlotDisplayName(slot);
    assert(displayName !== 'Unknown', `Slot ${slot} should have a display name`);
  }
});

test('item type to slot mappings cover common equipment', () => {
  // Weapons
  assert(equipmentService.getSlotsForItemType('weapon').length > 0);
  assert(equipmentService.getSlotsForItemType('sword').length > 0);
  assert(equipmentService.getSlotsForItemType('dagger').length > 0);

  // Armor
  assert(equipmentService.getSlotsForItemType('armor').length > 0);
  assert(equipmentService.getSlotsForItemType('helmet').length > 0);
  assert(equipmentService.getSlotsForItemType('boots').length > 0);
  assert(equipmentService.getSlotsForItemType('gloves').length > 0);

  // Accessories
  assert(equipmentService.getSlotsForItemType('ring').length > 0);
  assert(equipmentService.getSlotsForItemType('necklace').length > 0);
  assert(equipmentService.getSlotsForItemType('cloak').length > 0);
  assert(equipmentService.getSlotsForItemType('belt').length > 0);
});

// ==========================================
// Equipment Category Constants Tests
// ==========================================

console.log('\n--- Equipment Category Constants Tests ---');

test('equipmentService exports EQUIPMENT_CATEGORIES constant', () => {
  assert(typeof equipmentService.EQUIPMENT_CATEGORIES === 'object');
  assertEqual(equipmentService.EQUIPMENT_CATEGORIES.WEAPON, 'weapon');
  assertEqual(equipmentService.EQUIPMENT_CATEGORIES.ARMOR, 'armor');
  assertEqual(equipmentService.EQUIPMENT_CATEGORIES.ACCESSORY, 'accessory');
});

test('equipmentService exports SLOT_CATEGORIES constant', () => {
  assert(typeof equipmentService.SLOT_CATEGORIES === 'object');
  assertEqual(equipmentService.SLOT_CATEGORIES.main_hand, 'weapon');
  assertEqual(equipmentService.SLOT_CATEGORIES.chest, 'armor');
  assertEqual(equipmentService.SLOT_CATEGORIES.neck, 'accessory');
});

test('equipmentService exports ITEM_TYPE_CATEGORIES constant', () => {
  assert(typeof equipmentService.ITEM_TYPE_CATEGORIES === 'object');
  assertEqual(equipmentService.ITEM_TYPE_CATEGORIES.sword, 'weapon');
  assertEqual(equipmentService.ITEM_TYPE_CATEGORIES.armor, 'armor');
  assertEqual(equipmentService.ITEM_TYPE_CATEGORIES.ring, 'accessory');
});

test('equipmentService exports WEAPON_SUBTYPES constant', () => {
  assert(typeof equipmentService.WEAPON_SUBTYPES === 'object');
  assertEqual(equipmentService.WEAPON_SUBTYPES.MELEE, 'melee');
  assertEqual(equipmentService.WEAPON_SUBTYPES.RANGED, 'ranged');
  assertEqual(equipmentService.WEAPON_SUBTYPES.MAGIC, 'magic');
  assertEqual(equipmentService.WEAPON_SUBTYPES.SHIELD, 'shield');
});

test('equipmentService exports ARMOR_WEIGHT_CLASSES constant', () => {
  assert(typeof equipmentService.ARMOR_WEIGHT_CLASSES === 'object');
  assertEqual(equipmentService.ARMOR_WEIGHT_CLASSES.CLOTH, 'cloth');
  assertEqual(equipmentService.ARMOR_WEIGHT_CLASSES.LIGHT, 'light');
  assertEqual(equipmentService.ARMOR_WEIGHT_CLASSES.MEDIUM, 'medium');
  assertEqual(equipmentService.ARMOR_WEIGHT_CLASSES.HEAVY, 'heavy');
});

// ==========================================
// getSlotCategory Tests
// ==========================================

console.log('\n--- getSlotCategory Tests ---');

test('getSlotCategory returns weapon for weapon slots', () => {
  assertEqual(equipmentService.getSlotCategory('main_hand'), 'weapon');
  assertEqual(equipmentService.getSlotCategory('off_hand'), 'weapon');
});

test('getSlotCategory returns armor for armor slots', () => {
  assertEqual(equipmentService.getSlotCategory('head'), 'armor');
  assertEqual(equipmentService.getSlotCategory('chest'), 'armor');
  assertEqual(equipmentService.getSlotCategory('hands'), 'armor');
  assertEqual(equipmentService.getSlotCategory('legs'), 'armor');
  assertEqual(equipmentService.getSlotCategory('feet'), 'armor');
});

test('getSlotCategory returns accessory for accessory slots', () => {
  assertEqual(equipmentService.getSlotCategory('neck'), 'accessory');
  assertEqual(equipmentService.getSlotCategory('ring_1'), 'accessory');
  assertEqual(equipmentService.getSlotCategory('ring_2'), 'accessory');
  assertEqual(equipmentService.getSlotCategory('back'), 'accessory');
  assertEqual(equipmentService.getSlotCategory('waist'), 'accessory');
});

test('getSlotCategory is case-insensitive', () => {
  assertEqual(equipmentService.getSlotCategory('MAIN_HAND'), 'weapon');
  assertEqual(equipmentService.getSlotCategory('Main_Hand'), 'weapon');
});

test('getSlotCategory returns null for invalid slots', () => {
  assertEqual(equipmentService.getSlotCategory('invalid'), null);
  assertEqual(equipmentService.getSlotCategory(null), null);
  assertEqual(equipmentService.getSlotCategory(undefined), null);
});

// ==========================================
// getItemCategory Tests
// ==========================================

console.log('\n--- getItemCategory Tests ---');

test('getItemCategory returns weapon for weapon types', () => {
  assertEqual(equipmentService.getItemCategory('sword'), 'weapon');
  assertEqual(equipmentService.getItemCategory('dagger'), 'weapon');
  assertEqual(equipmentService.getItemCategory('bow'), 'weapon');
  assertEqual(equipmentService.getItemCategory('staff'), 'weapon');
  assertEqual(equipmentService.getItemCategory('shield'), 'weapon');
});

test('getItemCategory returns armor for armor types', () => {
  assertEqual(equipmentService.getItemCategory('armor'), 'armor');
  assertEqual(equipmentService.getItemCategory('helmet'), 'armor');
  assertEqual(equipmentService.getItemCategory('boots'), 'armor');
  assertEqual(equipmentService.getItemCategory('gloves'), 'armor');
  assertEqual(equipmentService.getItemCategory('robe'), 'armor');
});

test('getItemCategory returns accessory for accessory types', () => {
  assertEqual(equipmentService.getItemCategory('ring'), 'accessory');
  assertEqual(equipmentService.getItemCategory('necklace'), 'accessory');
  assertEqual(equipmentService.getItemCategory('amulet'), 'accessory');
  assertEqual(equipmentService.getItemCategory('cloak'), 'accessory');
  assertEqual(equipmentService.getItemCategory('belt'), 'accessory');
});

test('getItemCategory is case-insensitive', () => {
  assertEqual(equipmentService.getItemCategory('SWORD'), 'weapon');
  assertEqual(equipmentService.getItemCategory('Sword'), 'weapon');
});

test('getItemCategory returns null for non-equippable types', () => {
  assertEqual(equipmentService.getItemCategory('potion'), null);
  assertEqual(equipmentService.getItemCategory('scroll'), null);
  assertEqual(equipmentService.getItemCategory('food'), null);
  assertEqual(equipmentService.getItemCategory(null), null);
});

// ==========================================
// getWeaponSubtype Tests
// ==========================================

console.log('\n--- getWeaponSubtype Tests ---');

test('getWeaponSubtype returns melee for melee weapons', () => {
  assertEqual(equipmentService.getWeaponSubtype('sword'), 'melee');
  assertEqual(equipmentService.getWeaponSubtype('dagger'), 'melee');
  assertEqual(equipmentService.getWeaponSubtype('axe'), 'melee');
  assertEqual(equipmentService.getWeaponSubtype('mace'), 'melee');
});

test('getWeaponSubtype returns ranged for ranged weapons', () => {
  assertEqual(equipmentService.getWeaponSubtype('bow'), 'ranged');
});

test('getWeaponSubtype returns magic for magic weapons', () => {
  assertEqual(equipmentService.getWeaponSubtype('staff'), 'magic');
  assertEqual(equipmentService.getWeaponSubtype('wand'), 'magic');
});

test('getWeaponSubtype returns shield for shields', () => {
  assertEqual(equipmentService.getWeaponSubtype('shield'), 'shield');
});

test('getWeaponSubtype returns null for non-weapons', () => {
  assertEqual(equipmentService.getWeaponSubtype('armor'), null);
  assertEqual(equipmentService.getWeaponSubtype('ring'), null);
  assertEqual(equipmentService.getWeaponSubtype(null), null);
});

// ==========================================
// getArmorWeightClass Tests
// ==========================================

console.log('\n--- getArmorWeightClass Tests ---');

test('getArmorWeightClass returns cloth for cloth armor', () => {
  assertEqual(equipmentService.getArmorWeightClass('robe'), 'cloth');
  assertEqual(equipmentService.getArmorWeightClass('hood'), 'cloth');
  assertEqual(equipmentService.getArmorWeightClass('shoes'), 'cloth');
});

test('getArmorWeightClass returns light for light armor', () => {
  assertEqual(equipmentService.getArmorWeightClass('leather'), 'light');
  assertEqual(equipmentService.getArmorWeightClass('boots'), 'light');
  assertEqual(equipmentService.getArmorWeightClass('gloves'), 'light');
});

test('getArmorWeightClass returns medium for medium armor', () => {
  assertEqual(equipmentService.getArmorWeightClass('chainmail'), 'medium');
  assertEqual(equipmentService.getArmorWeightClass('helmet'), 'medium');
});

test('getArmorWeightClass returns heavy for heavy armor', () => {
  assertEqual(equipmentService.getArmorWeightClass('armor'), 'heavy');
  assertEqual(equipmentService.getArmorWeightClass('gauntlets'), 'heavy');
  assertEqual(equipmentService.getArmorWeightClass('greaves'), 'heavy');
});

test('getArmorWeightClass returns null for non-armor', () => {
  assertEqual(equipmentService.getArmorWeightClass('sword'), null);
  assertEqual(equipmentService.getArmorWeightClass('ring'), null);
  assertEqual(equipmentService.getArmorWeightClass(null), null);
});

// ==========================================
// isWeapon, isArmor, isAccessory Tests
// ==========================================

console.log('\n--- Category Check Functions Tests ---');

test('isWeapon returns true for weapon types', () => {
  assert(equipmentService.isWeapon('sword') === true);
  assert(equipmentService.isWeapon('dagger') === true);
  assert(equipmentService.isWeapon('bow') === true);
  assert(equipmentService.isWeapon('shield') === true);
});

test('isWeapon returns false for non-weapons', () => {
  assert(equipmentService.isWeapon('armor') === false);
  assert(equipmentService.isWeapon('ring') === false);
  assert(equipmentService.isWeapon('potion') === false);
});

test('isArmor returns true for armor types', () => {
  assert(equipmentService.isArmor('armor') === true);
  assert(equipmentService.isArmor('helmet') === true);
  assert(equipmentService.isArmor('boots') === true);
});

test('isArmor returns false for non-armor', () => {
  assert(equipmentService.isArmor('sword') === false);
  assert(equipmentService.isArmor('ring') === false);
  assert(equipmentService.isArmor('potion') === false);
});

test('isAccessory returns true for accessory types', () => {
  assert(equipmentService.isAccessory('ring') === true);
  assert(equipmentService.isAccessory('necklace') === true);
  assert(equipmentService.isAccessory('cloak') === true);
});

test('isAccessory returns false for non-accessories', () => {
  assert(equipmentService.isAccessory('sword') === false);
  assert(equipmentService.isAccessory('armor') === false);
  assert(equipmentService.isAccessory('potion') === false);
});

test('isEquippable returns true for equippable types', () => {
  assert(equipmentService.isEquippable('sword') === true);
  assert(equipmentService.isEquippable('armor') === true);
  assert(equipmentService.isEquippable('ring') === true);
});

test('isEquippable returns false for non-equippable types', () => {
  assert(equipmentService.isEquippable('potion') === false);
  assert(equipmentService.isEquippable('scroll') === false);
  assert(equipmentService.isEquippable(null) === false);
});

// ==========================================
// validateEquipmentSlot Tests
// ==========================================

console.log('\n--- validateEquipmentSlot Tests ---');

test('validateEquipmentSlot validates sword in main_hand', () => {
  const result = equipmentService.validateEquipmentSlot('sword', 'main_hand');
  assert(result.isValid === true);
  assertEqual(result.itemCategory, 'weapon');
  assertEqual(result.slotCategory, 'weapon');
});

test('validateEquipmentSlot validates armor in chest', () => {
  const result = equipmentService.validateEquipmentSlot('armor', 'chest');
  assert(result.isValid === true);
  assertEqual(result.itemCategory, 'armor');
  assertEqual(result.slotCategory, 'armor');
});

test('validateEquipmentSlot validates ring in ring_1 and ring_2', () => {
  const result1 = equipmentService.validateEquipmentSlot('ring', 'ring_1');
  assert(result1.isValid === true);

  const result2 = equipmentService.validateEquipmentSlot('ring', 'ring_2');
  assert(result2.isValid === true);
});

test('validateEquipmentSlot rejects helmet in chest slot', () => {
  const result = equipmentService.validateEquipmentSlot('helmet', 'chest');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'WRONG_SLOT');
  assert(result.error.includes('helmet'));
  assert(result.suggestion !== null);
});

test('validateEquipmentSlot rejects sword in head slot', () => {
  const result = equipmentService.validateEquipmentSlot('sword', 'head');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'WRONG_SLOT');
  assert(result.suggestion !== null);
});

test('validateEquipmentSlot rejects ring in main_hand slot', () => {
  const result = equipmentService.validateEquipmentSlot('ring', 'main_hand');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'WRONG_SLOT');
});

test('validateEquipmentSlot rejects non-equippable items', () => {
  const result = equipmentService.validateEquipmentSlot('potion', 'main_hand');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'NOT_EQUIPPABLE');
  assert(result.error.includes('cannot be equipped'));
});

test('validateEquipmentSlot rejects invalid slot names', () => {
  const result = equipmentService.validateEquipmentSlot('sword', 'pocket');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'UNKNOWN_SLOT');
});

test('validateEquipmentSlot handles null/undefined inputs', () => {
  let result = equipmentService.validateEquipmentSlot(null, 'main_hand');
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'INVALID_ITEM_TYPE');

  result = equipmentService.validateEquipmentSlot('sword', null);
  assert(result.isValid === false);
  assertEqual(result.errorCode, 'INVALID_SLOT');
});

test('validateEquipmentSlot is case-insensitive', () => {
  const result = equipmentService.validateEquipmentSlot('SWORD', 'MAIN_HAND');
  assert(result.isValid === true);
});

test('validateEquipmentSlot includes valid slots in result', () => {
  const result = equipmentService.validateEquipmentSlot('sword', 'main_hand');
  assert(Array.isArray(result.validSlots));
  assertIncludes(result.validSlots, 'main_hand');
  assertIncludes(result.validSlots, 'off_hand');
});

// ==========================================
// getSlotsForCategory Tests
// ==========================================

console.log('\n--- getSlotsForCategory Tests ---');

test('getSlotsForCategory returns weapon slots', () => {
  const slots = equipmentService.getSlotsForCategory('weapon');
  assertIncludes(slots, 'main_hand');
  assertIncludes(slots, 'off_hand');
  assertEqual(slots.length, 2);
});

test('getSlotsForCategory returns armor slots', () => {
  const slots = equipmentService.getSlotsForCategory('armor');
  assertIncludes(slots, 'head');
  assertIncludes(slots, 'chest');
  assertIncludes(slots, 'hands');
  assertIncludes(slots, 'legs');
  assertIncludes(slots, 'feet');
  assertEqual(slots.length, 5);
});

test('getSlotsForCategory returns accessory slots', () => {
  const slots = equipmentService.getSlotsForCategory('accessory');
  assertIncludes(slots, 'neck');
  assertIncludes(slots, 'ring_1');
  assertIncludes(slots, 'ring_2');
  assertIncludes(slots, 'back');
  assertIncludes(slots, 'waist');
  assertEqual(slots.length, 5);
});

test('getSlotsForCategory is case-insensitive', () => {
  const slots = equipmentService.getSlotsForCategory('WEAPON');
  assertIncludes(slots, 'main_hand');
});

test('getSlotsForCategory returns empty array for invalid category', () => {
  assertLength(equipmentService.getSlotsForCategory('invalid'), 0);
  assertLength(equipmentService.getSlotsForCategory(null), 0);
});

// ==========================================
// getItemTypesForCategory Tests
// ==========================================

console.log('\n--- getItemTypesForCategory Tests ---');

test('getItemTypesForCategory returns weapon types', () => {
  const types = equipmentService.getItemTypesForCategory('weapon');
  assertIncludes(types, 'sword');
  assertIncludes(types, 'dagger');
  assertIncludes(types, 'bow');
  assertIncludes(types, 'shield');
  assert(types.length > 5);
});

test('getItemTypesForCategory returns armor types', () => {
  const types = equipmentService.getItemTypesForCategory('armor');
  assertIncludes(types, 'armor');
  assertIncludes(types, 'helmet');
  assertIncludes(types, 'boots');
  assertIncludes(types, 'gloves');
  assert(types.length > 5);
});

test('getItemTypesForCategory returns accessory types', () => {
  const types = equipmentService.getItemTypesForCategory('accessory');
  assertIncludes(types, 'ring');
  assertIncludes(types, 'necklace');
  assertIncludes(types, 'cloak');
  assertIncludes(types, 'belt');
  assert(types.length > 5);
});

test('getItemTypesForCategory returns empty array for invalid category', () => {
  assertLength(equipmentService.getItemTypesForCategory('invalid'), 0);
  assertLength(equipmentService.getItemTypesForCategory(null), 0);
});

// ==========================================
// validateEquipmentSet Tests
// ==========================================

console.log('\n--- validateEquipmentSet Tests ---');

test('validateEquipmentSet validates empty set', () => {
  const result = equipmentService.validateEquipmentSet({});
  assert(result.isValid === true);
  assertLength(result.conflicts, 0);
});

test('validateEquipmentSet validates valid equipment set', () => {
  const result = equipmentService.validateEquipmentSet({
    main_hand: 'sword',
    chest: 'armor',
    head: 'helmet',
    ring_1: 'ring'
  });
  assert(result.isValid === true);
  assertLength(result.conflicts, 0);
});

test('validateEquipmentSet detects two-handed weapon conflict', () => {
  const result = equipmentService.validateEquipmentSet({
    main_hand: 'staff',
    off_hand: 'shield'
  });
  assert(result.isValid === false);
  assert(result.conflicts.length > 0);
  assertEqual(result.conflicts[0].type, 'TWO_HANDED_CONFLICT');
});

test('validateEquipmentSet detects invalid slot assignment', () => {
  const result = equipmentService.validateEquipmentSet({
    main_hand: 'helmet'  // helmet should not go in main_hand
  });
  assert(result.isValid === false);
  assert(result.conflicts.length > 0);
  assertEqual(result.conflicts[0].type, 'INVALID_SLOT');
});

test('validateEquipmentSet handles null input', () => {
  const result = equipmentService.validateEquipmentSet(null);
  assert(result.isValid === true);  // null is treated as empty, which is valid
});

// ==========================================
// getEquipmentSlotBreakdown Tests
// ==========================================

console.log('\n--- getEquipmentSlotBreakdown Tests ---');

test('getEquipmentSlotBreakdown returns all categories', () => {
  const breakdown = equipmentService.getEquipmentSlotBreakdown();
  assert(breakdown.weapon !== undefined);
  assert(breakdown.armor !== undefined);
  assert(breakdown.accessory !== undefined);
});

test('getEquipmentSlotBreakdown weapon category has correct slots', () => {
  const breakdown = equipmentService.getEquipmentSlotBreakdown();
  assertEqual(breakdown.weapon.category, 'weapon');
  assertEqual(breakdown.weapon.displayName, 'Weapon Slots');
  assert(breakdown.weapon.slots.length === 2);
  assert(breakdown.weapon.slots.some(s => s.slot === 'main_hand'));
  assert(breakdown.weapon.slots.some(s => s.slot === 'off_hand'));
});

test('getEquipmentSlotBreakdown armor category has correct slots', () => {
  const breakdown = equipmentService.getEquipmentSlotBreakdown();
  assertEqual(breakdown.armor.category, 'armor');
  assert(breakdown.armor.slots.length === 5);
  assert(breakdown.armor.slots.some(s => s.slot === 'head'));
  assert(breakdown.armor.slots.some(s => s.slot === 'chest'));
});

test('getEquipmentSlotBreakdown accessory category has correct slots', () => {
  const breakdown = equipmentService.getEquipmentSlotBreakdown();
  assertEqual(breakdown.accessory.category, 'accessory');
  assert(breakdown.accessory.slots.length === 5);
  assert(breakdown.accessory.slots.some(s => s.slot === 'ring_1'));
  assert(breakdown.accessory.slots.some(s => s.slot === 'neck'));
});

// ==========================================
// getSlotSuggestions Tests
// ==========================================

console.log('\n--- getSlotSuggestions Tests ---');

test('getSlotSuggestions returns suggestions for sword', () => {
  const suggestions = equipmentService.getSlotSuggestions('sword');
  assert(suggestions.length > 0);
  assert(suggestions.some(s => s.slot === 'main_hand'));
  assert(suggestions[0].displayName !== undefined);
});

test('getSlotSuggestions returns suggestions for ring', () => {
  const suggestions = equipmentService.getSlotSuggestions('ring');
  assertEqual(suggestions.length, 2);
  assert(suggestions.some(s => s.slot === 'ring_1'));
  assert(suggestions.some(s => s.slot === 'ring_2'));
});

test('getSlotSuggestions returns empty for non-equippable', () => {
  const suggestions = equipmentService.getSlotSuggestions('potion');
  assertLength(suggestions, 0);
});

// ==========================================
// Print Summary
// ==========================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  console.log('\n❌ Some tests failed');
  process.exit(1);
} else {
  console.log('\n✅ All tests passed');
  process.exit(0);
}
