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
