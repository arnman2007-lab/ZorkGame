/**
 * Tests for Movement Command Parser
 */

const movementParser = require('../server/utils/movementParser');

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

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Deep equality check
function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object') return false;
  if (a === null || b === null) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!keysB.includes(key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }

  return true;
}

console.log('\n=== Movement Parser Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('movementParser module exports parseMovementCommand function', () => {
  assert(typeof movementParser.parseMovementCommand === 'function');
});

test('movementParser module exports isMovementCommand function', () => {
  assert(typeof movementParser.isMovementCommand === 'function');
});

test('movementParser module exports getDirection function', () => {
  assert(typeof movementParser.getDirection === 'function');
});

test('movementParser module exports normalizeDirection function', () => {
  assert(typeof movementParser.normalizeDirection === 'function');
});

test('movementParser module exports isValidDirection function', () => {
  assert(typeof movementParser.isValidDirection === 'function');
});

test('movementParser module exports getDirectionDisplayName function', () => {
  assert(typeof movementParser.getDirectionDisplayName === 'function');
});

test('movementParser module exports getDirectionOffset function', () => {
  assert(typeof movementParser.getDirectionOffset === 'function');
});

test('movementParser module exports getOppositeDirection function', () => {
  assert(typeof movementParser.getOppositeDirection === 'function');
});

test('movementParser module exports calculateNewCoordinates function', () => {
  assert(typeof movementParser.calculateNewCoordinates === 'function');
});

test('movementParser module exports findClosestDirection function', () => {
  assert(typeof movementParser.findClosestDirection === 'function');
});

test('movementParser module exports DIRECTION_ALIASES constant', () => {
  assert(typeof movementParser.DIRECTION_ALIASES === 'object');
});

test('movementParser module exports CANONICAL_DIRECTIONS constant', () => {
  assert(Array.isArray(movementParser.CANONICAL_DIRECTIONS));
});

test('movementParser module exports DIRECTION_DISPLAY_NAMES constant', () => {
  assert(typeof movementParser.DIRECTION_DISPLAY_NAMES === 'object');
});

test('movementParser module exports DIRECTION_OFFSETS constant', () => {
  assert(typeof movementParser.DIRECTION_OFFSETS === 'object');
});

test('movementParser module exports OPPOSITE_DIRECTIONS constant', () => {
  assert(typeof movementParser.OPPOSITE_DIRECTIONS === 'object');
});

test('movementParser module exports MOVEMENT_PREFIXES constant', () => {
  assert(Array.isArray(movementParser.MOVEMENT_PREFIXES));
});

// ==========================================
// parseMovementCommand Tests - Cardinal Directions
// ==========================================

console.log('\n--- parseMovementCommand Cardinal Direction Tests ---');

test('parseMovementCommand parses "n" as north', () => {
  const result = movementParser.parseMovementCommand('n');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
  assert(result.displayName === 'North');
});

test('parseMovementCommand parses "s" as south', () => {
  const result = movementParser.parseMovementCommand('s');
  assert(result.isMovement === true);
  assert(result.direction === 's');
  assert(result.displayName === 'South');
});

test('parseMovementCommand parses "e" as east', () => {
  const result = movementParser.parseMovementCommand('e');
  assert(result.isMovement === true);
  assert(result.direction === 'e');
  assert(result.displayName === 'East');
});

test('parseMovementCommand parses "w" as west', () => {
  const result = movementParser.parseMovementCommand('w');
  assert(result.isMovement === true);
  assert(result.direction === 'w');
  assert(result.displayName === 'West');
});

test('parseMovementCommand parses "north" as north', () => {
  const result = movementParser.parseMovementCommand('north');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('parseMovementCommand parses "south" as south', () => {
  const result = movementParser.parseMovementCommand('south');
  assert(result.isMovement === true);
  assert(result.direction === 's');
});

test('parseMovementCommand parses "east" as east', () => {
  const result = movementParser.parseMovementCommand('east');
  assert(result.isMovement === true);
  assert(result.direction === 'e');
});

test('parseMovementCommand parses "west" as west', () => {
  const result = movementParser.parseMovementCommand('west');
  assert(result.isMovement === true);
  assert(result.direction === 'w');
});

// ==========================================
// parseMovementCommand Tests - Diagonal Directions
// ==========================================

console.log('\n--- parseMovementCommand Diagonal Direction Tests ---');

test('parseMovementCommand parses "ne" as northeast', () => {
  const result = movementParser.parseMovementCommand('ne');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
  assert(result.displayName === 'Northeast');
});

test('parseMovementCommand parses "nw" as northwest', () => {
  const result = movementParser.parseMovementCommand('nw');
  assert(result.isMovement === true);
  assert(result.direction === 'nw');
  assert(result.displayName === 'Northwest');
});

test('parseMovementCommand parses "se" as southeast', () => {
  const result = movementParser.parseMovementCommand('se');
  assert(result.isMovement === true);
  assert(result.direction === 'se');
  assert(result.displayName === 'Southeast');
});

test('parseMovementCommand parses "sw" as southwest', () => {
  const result = movementParser.parseMovementCommand('sw');
  assert(result.isMovement === true);
  assert(result.direction === 'sw');
  assert(result.displayName === 'Southwest');
});

test('parseMovementCommand parses "northeast" as northeast', () => {
  const result = movementParser.parseMovementCommand('northeast');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
});

test('parseMovementCommand parses "northwest" as northwest', () => {
  const result = movementParser.parseMovementCommand('northwest');
  assert(result.isMovement === true);
  assert(result.direction === 'nw');
});

test('parseMovementCommand parses "southeast" as southeast', () => {
  const result = movementParser.parseMovementCommand('southeast');
  assert(result.isMovement === true);
  assert(result.direction === 'se');
});

test('parseMovementCommand parses "southwest" as southwest', () => {
  const result = movementParser.parseMovementCommand('southwest');
  assert(result.isMovement === true);
  assert(result.direction === 'sw');
});

test('parseMovementCommand parses "north-east" as northeast', () => {
  const result = movementParser.parseMovementCommand('north-east');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
});

test('parseMovementCommand parses "south-west" as southwest', () => {
  const result = movementParser.parseMovementCommand('south-west');
  assert(result.isMovement === true);
  assert(result.direction === 'sw');
});

// ==========================================
// parseMovementCommand Tests - Vertical Directions
// ==========================================

console.log('\n--- parseMovementCommand Vertical Direction Tests ---');

test('parseMovementCommand parses "u" as up', () => {
  const result = movementParser.parseMovementCommand('u');
  assert(result.isMovement === true);
  assert(result.direction === 'up');
  assert(result.displayName === 'Up');
});

test('parseMovementCommand parses "d" as down', () => {
  const result = movementParser.parseMovementCommand('d');
  assert(result.isMovement === true);
  assert(result.direction === 'down');
  assert(result.displayName === 'Down');
});

test('parseMovementCommand parses "up" as up', () => {
  const result = movementParser.parseMovementCommand('up');
  assert(result.isMovement === true);
  assert(result.direction === 'up');
});

test('parseMovementCommand parses "down" as down', () => {
  const result = movementParser.parseMovementCommand('down');
  assert(result.isMovement === true);
  assert(result.direction === 'down');
});

test('parseMovementCommand parses "climb" as up', () => {
  const result = movementParser.parseMovementCommand('climb');
  assert(result.isMovement === true);
  assert(result.direction === 'up');
});

test('parseMovementCommand parses "descend" as down', () => {
  const result = movementParser.parseMovementCommand('descend');
  assert(result.isMovement === true);
  assert(result.direction === 'down');
});

test('parseMovementCommand parses "ascend" as up', () => {
  const result = movementParser.parseMovementCommand('ascend');
  assert(result.isMovement === true);
  assert(result.direction === 'up');
});

// ==========================================
// parseMovementCommand Tests - Movement Prefixes
// ==========================================

console.log('\n--- parseMovementCommand Movement Prefix Tests ---');

test('parseMovementCommand parses "go north" as north with prefix', () => {
  const result = movementParser.parseMovementCommand('go north');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
  assert(result.prefix === 'go');
});

test('parseMovementCommand parses "walk south" as south with prefix', () => {
  const result = movementParser.parseMovementCommand('walk south');
  assert(result.isMovement === true);
  assert(result.direction === 's');
  assert(result.prefix === 'walk');
});

test('parseMovementCommand parses "move east" as east with prefix', () => {
  const result = movementParser.parseMovementCommand('move east');
  assert(result.isMovement === true);
  assert(result.direction === 'e');
  assert(result.prefix === 'move');
});

test('parseMovementCommand parses "travel west" as west with prefix', () => {
  const result = movementParser.parseMovementCommand('travel west');
  assert(result.isMovement === true);
  assert(result.direction === 'w');
  assert(result.prefix === 'travel');
});

test('parseMovementCommand parses "head ne" as northeast with prefix', () => {
  const result = movementParser.parseMovementCommand('head ne');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
  assert(result.prefix === 'head');
});

test('parseMovementCommand parses "run northwest" as northwest with prefix', () => {
  const result = movementParser.parseMovementCommand('run northwest');
  assert(result.isMovement === true);
  assert(result.direction === 'nw');
  assert(result.prefix === 'run');
});

test('parseMovementCommand parses "go up" as up with prefix', () => {
  const result = movementParser.parseMovementCommand('go up');
  assert(result.isMovement === true);
  assert(result.direction === 'up');
  assert(result.prefix === 'go');
});

// ==========================================
// parseMovementCommand Tests - Case Insensitivity
// ==========================================

console.log('\n--- parseMovementCommand Case Insensitivity Tests ---');

test('parseMovementCommand is case insensitive for "N"', () => {
  const result = movementParser.parseMovementCommand('N');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('parseMovementCommand is case insensitive for "NORTH"', () => {
  const result = movementParser.parseMovementCommand('NORTH');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('parseMovementCommand is case insensitive for "NorthEast"', () => {
  const result = movementParser.parseMovementCommand('NorthEast');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
});

test('parseMovementCommand is case insensitive for "GO SOUTH"', () => {
  const result = movementParser.parseMovementCommand('GO SOUTH');
  assert(result.isMovement === true);
  assert(result.direction === 's');
});

// ==========================================
// parseMovementCommand Tests - Whitespace Handling
// ==========================================

console.log('\n--- parseMovementCommand Whitespace Handling Tests ---');

test('parseMovementCommand handles leading whitespace', () => {
  const result = movementParser.parseMovementCommand('  north');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('parseMovementCommand handles trailing whitespace', () => {
  const result = movementParser.parseMovementCommand('north  ');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('parseMovementCommand handles multiple spaces between words', () => {
  const result = movementParser.parseMovementCommand('go   north');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

// ==========================================
// parseMovementCommand Tests - Invalid Input
// ==========================================

console.log('\n--- parseMovementCommand Invalid Input Tests ---');

test('parseMovementCommand returns isMovement false for null', () => {
  const result = movementParser.parseMovementCommand(null);
  assert(result.isMovement === false);
  assert(result.error === 'Invalid input');
});

test('parseMovementCommand returns isMovement false for undefined', () => {
  const result = movementParser.parseMovementCommand(undefined);
  assert(result.isMovement === false);
  assert(result.error === 'Invalid input');
});

test('parseMovementCommand returns isMovement false for number', () => {
  const result = movementParser.parseMovementCommand(123);
  assert(result.isMovement === false);
  assert(result.error === 'Invalid input');
});

test('parseMovementCommand returns isMovement false for empty string', () => {
  const result = movementParser.parseMovementCommand('');
  assert(result.isMovement === false);
  assert(result.error === 'Empty input');
});

test('parseMovementCommand returns isMovement false for whitespace only', () => {
  const result = movementParser.parseMovementCommand('   ');
  assert(result.isMovement === false);
  assert(result.error === 'Empty input');
});

test('parseMovementCommand returns isMovement false for unknown command', () => {
  const result = movementParser.parseMovementCommand('attack');
  assert(result.isMovement === false);
});

test('parseMovementCommand returns isMovement false for gibberish', () => {
  const result = movementParser.parseMovementCommand('asdfgh');
  assert(result.isMovement === false);
});

// ==========================================
// parseMovementCommand Tests - Offset Values
// ==========================================

console.log('\n--- parseMovementCommand Offset Value Tests ---');

test('parseMovementCommand includes correct offset for north', () => {
  const result = movementParser.parseMovementCommand('n');
  assert(result.offset.dx === 0);
  assert(result.offset.dy === -1);
});

test('parseMovementCommand includes correct offset for south', () => {
  const result = movementParser.parseMovementCommand('s');
  assert(result.offset.dx === 0);
  assert(result.offset.dy === 1);
});

test('parseMovementCommand includes correct offset for east', () => {
  const result = movementParser.parseMovementCommand('e');
  assert(result.offset.dx === 1);
  assert(result.offset.dy === 0);
});

test('parseMovementCommand includes correct offset for west', () => {
  const result = movementParser.parseMovementCommand('w');
  assert(result.offset.dx === -1);
  assert(result.offset.dy === 0);
});

test('parseMovementCommand includes correct offset for northeast', () => {
  const result = movementParser.parseMovementCommand('ne');
  assert(result.offset.dx === 1);
  assert(result.offset.dy === -1);
});

test('parseMovementCommand includes correct offset for up', () => {
  const result = movementParser.parseMovementCommand('up');
  assert(result.offset.dx === 0);
  assert(result.offset.dy === 0);
});

// ==========================================
// isMovementCommand Tests
// ==========================================

console.log('\n--- isMovementCommand Tests ---');

test('isMovementCommand returns true for valid direction', () => {
  assert(movementParser.isMovementCommand('north') === true);
});

test('isMovementCommand returns true for direction with prefix', () => {
  assert(movementParser.isMovementCommand('go north') === true);
});

test('isMovementCommand returns false for non-movement input', () => {
  assert(movementParser.isMovementCommand('look') === false);
});

test('isMovementCommand returns false for invalid input', () => {
  assert(movementParser.isMovementCommand(null) === false);
});

// ==========================================
// getDirection Tests
// ==========================================

console.log('\n--- getDirection Tests ---');

test('getDirection returns direction for valid input', () => {
  assert(movementParser.getDirection('north') === 'n');
});

test('getDirection returns null for non-movement input', () => {
  assert(movementParser.getDirection('look') === null);
});

test('getDirection returns direction for prefixed input', () => {
  assert(movementParser.getDirection('go east') === 'e');
});

// ==========================================
// normalizeDirection Tests
// ==========================================

console.log('\n--- normalizeDirection Tests ---');

test('normalizeDirection normalizes "north" to "n"', () => {
  assert(movementParser.normalizeDirection('north') === 'n');
});

test('normalizeDirection normalizes "SOUTH" to "s"', () => {
  assert(movementParser.normalizeDirection('SOUTH') === 's');
});

test('normalizeDirection normalizes "northeast" to "ne"', () => {
  assert(movementParser.normalizeDirection('northeast') === 'ne');
});

test('normalizeDirection returns null for invalid direction', () => {
  assert(movementParser.normalizeDirection('invalid') === null);
});

test('normalizeDirection returns null for null input', () => {
  assert(movementParser.normalizeDirection(null) === null);
});

// ==========================================
// isValidDirection Tests
// ==========================================

console.log('\n--- isValidDirection Tests ---');

test('isValidDirection returns true for canonical direction', () => {
  assert(movementParser.isValidDirection('n') === true);
});

test('isValidDirection returns true for direction alias', () => {
  assert(movementParser.isValidDirection('north') === true);
});

test('isValidDirection returns false for invalid direction', () => {
  assert(movementParser.isValidDirection('invalid') === false);
});

test('isValidDirection returns false for null', () => {
  assert(movementParser.isValidDirection(null) === false);
});

// ==========================================
// getDirectionDisplayName Tests
// ==========================================

console.log('\n--- getDirectionDisplayName Tests ---');

test('getDirectionDisplayName returns "North" for "n"', () => {
  assert(movementParser.getDirectionDisplayName('n') === 'North');
});

test('getDirectionDisplayName returns "Southeast" for "se"', () => {
  assert(movementParser.getDirectionDisplayName('se') === 'Southeast');
});

test('getDirectionDisplayName returns display name for alias', () => {
  assert(movementParser.getDirectionDisplayName('north') === 'North');
});

test('getDirectionDisplayName returns empty string for invalid', () => {
  assert(movementParser.getDirectionDisplayName('invalid') === '');
});

// ==========================================
// getDirectionOffset Tests
// ==========================================

console.log('\n--- getDirectionOffset Tests ---');

test('getDirectionOffset returns correct offset for north', () => {
  const offset = movementParser.getDirectionOffset('n');
  assert(offset.dx === 0);
  assert(offset.dy === -1);
});

test('getDirectionOffset returns correct offset for southeast', () => {
  const offset = movementParser.getDirectionOffset('se');
  assert(offset.dx === 1);
  assert(offset.dy === 1);
});

test('getDirectionOffset returns null for invalid direction', () => {
  assert(movementParser.getDirectionOffset('invalid') === null);
});

test('getDirectionOffset works with aliases', () => {
  const offset = movementParser.getDirectionOffset('west');
  assert(offset.dx === -1);
  assert(offset.dy === 0);
});

// ==========================================
// getOppositeDirection Tests
// ==========================================

console.log('\n--- getOppositeDirection Tests ---');

test('getOppositeDirection returns "s" for "n"', () => {
  assert(movementParser.getOppositeDirection('n') === 's');
});

test('getOppositeDirection returns "sw" for "ne"', () => {
  assert(movementParser.getOppositeDirection('ne') === 'sw');
});

test('getOppositeDirection returns "down" for "up"', () => {
  assert(movementParser.getOppositeDirection('up') === 'down');
});

test('getOppositeDirection works with aliases', () => {
  assert(movementParser.getOppositeDirection('north') === 's');
});

test('getOppositeDirection returns null for invalid', () => {
  assert(movementParser.getOppositeDirection('invalid') === null);
});

// ==========================================
// calculateNewCoordinates Tests
// ==========================================

console.log('\n--- calculateNewCoordinates Tests ---');

test('calculateNewCoordinates calculates north movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'n');
  assert(result.x === 5);
  assert(result.y === 4);
});

test('calculateNewCoordinates calculates south movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 's');
  assert(result.x === 5);
  assert(result.y === 6);
});

test('calculateNewCoordinates calculates east movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'e');
  assert(result.x === 6);
  assert(result.y === 5);
});

test('calculateNewCoordinates calculates west movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'w');
  assert(result.x === 4);
  assert(result.y === 5);
});

test('calculateNewCoordinates calculates northeast movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'ne');
  assert(result.x === 6);
  assert(result.y === 4);
});

test('calculateNewCoordinates calculates southwest movement', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'sw');
  assert(result.x === 4);
  assert(result.y === 6);
});

test('calculateNewCoordinates returns same coords for up/down', () => {
  const result = movementParser.calculateNewCoordinates(5, 5, 'up');
  assert(result.x === 5);
  assert(result.y === 5);
});

test('calculateNewCoordinates returns null for invalid direction', () => {
  assert(movementParser.calculateNewCoordinates(5, 5, 'invalid') === null);
});

test('calculateNewCoordinates returns null for non-number x', () => {
  assert(movementParser.calculateNewCoordinates('5', 5, 'n') === null);
});

test('calculateNewCoordinates returns null for non-number y', () => {
  assert(movementParser.calculateNewCoordinates(5, '5', 'n') === null);
});

test('calculateNewCoordinates handles origin (0,0)', () => {
  const result = movementParser.calculateNewCoordinates(0, 0, 'n');
  assert(result.x === 0);
  assert(result.y === -1);
});

test('calculateNewCoordinates handles negative coordinates', () => {
  const result = movementParser.calculateNewCoordinates(-5, -5, 'sw');
  assert(result.x === -6);
  assert(result.y === -4);
});

// ==========================================
// findClosestDirection Tests
// ==========================================

console.log('\n--- findClosestDirection Tests ---');

test('findClosestDirection suggests "n" for "norh" typo', () => {
  const suggestion = movementParser.findClosestDirection('norh');
  assert(suggestion === 'n');
});

test('findClosestDirection suggests "s" for "sout" typo', () => {
  const suggestion = movementParser.findClosestDirection('sout');
  assert(suggestion === 's');
});

test('findClosestDirection suggests "e" for "eas" partial', () => {
  const suggestion = movementParser.findClosestDirection('eas');
  assert(suggestion === 'e');
});

test('findClosestDirection returns null for completely unrelated input', () => {
  const suggestion = movementParser.findClosestDirection('attack');
  assert(suggestion === null);
});

test('findClosestDirection returns null for null input', () => {
  assert(movementParser.findClosestDirection(null) === null);
});

// ==========================================
// List Getter Tests
// ==========================================

console.log('\n--- List Getter Tests ---');

test('getAllDirectionAliases returns array of aliases', () => {
  const aliases = movementParser.getAllDirectionAliases();
  assert(Array.isArray(aliases));
  assert(aliases.includes('n'));
  assert(aliases.includes('north'));
  assert(aliases.includes('northeast'));
});

test('getCanonicalDirections returns canonical directions', () => {
  const dirs = movementParser.getCanonicalDirections();
  assert(Array.isArray(dirs));
  assert(dirs.length === 10);
  assert(dirs.includes('n'));
  assert(dirs.includes('ne'));
  assert(dirs.includes('up'));
});

test('getMovementPrefixes returns movement prefixes', () => {
  const prefixes = movementParser.getMovementPrefixes();
  assert(Array.isArray(prefixes));
  assert(prefixes.includes('go'));
  assert(prefixes.includes('walk'));
  assert(prefixes.includes('move'));
});

// ==========================================
// Customization Tests
// ==========================================

console.log('\n--- Customization Tests ---');

test('addDirectionAlias adds a new alias', () => {
  const added = movementParser.addDirectionAlias('northward', 'n');
  assert(added === true);
  assert(movementParser.normalizeDirection('northward') === 'n');
  // Clean up
  movementParser.removeDirectionAlias('northward');
});

test('addDirectionAlias rejects invalid canonical direction', () => {
  const added = movementParser.addDirectionAlias('test', 'invalid');
  assert(added === false);
});

test('addDirectionAlias rejects null alias', () => {
  const added = movementParser.addDirectionAlias(null, 'n');
  assert(added === false);
});

test('removeDirectionAlias removes custom alias', () => {
  movementParser.addDirectionAlias('testdir', 'n');
  const removed = movementParser.removeDirectionAlias('testdir');
  assert(removed === true);
  assert(movementParser.normalizeDirection('testdir') === null);
});

test('removeDirectionAlias cannot remove canonical direction', () => {
  const removed = movementParser.removeDirectionAlias('n');
  assert(removed === false);
  assert(movementParser.normalizeDirection('n') === 'n');
});

test('addMovementPrefix adds a new prefix', () => {
  const added = movementParser.addMovementPrefix('sprint');
  assert(added === true);
  const result = movementParser.parseMovementCommand('sprint north');
  assert(result.isMovement === true);
  assert(result.direction === 'n');
});

test('addMovementPrefix rejects duplicate prefix', () => {
  const added = movementParser.addMovementPrefix('go');
  assert(added === false);
});

// ==========================================
// Prefix Handling Tests
// ==========================================

console.log('\n--- Prefix Handling Tests ---');

test('hasMovementPrefix returns true for prefixed input', () => {
  assert(movementParser.hasMovementPrefix('go north') === true);
});

test('hasMovementPrefix returns false for non-prefixed input', () => {
  assert(movementParser.hasMovementPrefix('north') === false);
});

test('hasMovementPrefix returns false for null', () => {
  assert(movementParser.hasMovementPrefix(null) === false);
});

test('stripMovementPrefix removes prefix', () => {
  assert(movementParser.stripMovementPrefix('go north') === 'north');
});

test('stripMovementPrefix returns input if no prefix', () => {
  assert(movementParser.stripMovementPrefix('north') === 'north');
});

test('stripMovementPrefix returns empty string for null', () => {
  assert(movementParser.stripMovementPrefix(null) === '');
});

// ==========================================
// Edge Cases
// ==========================================

console.log('\n--- Edge Case Tests ---');

test('parseMovementCommand handles space-separated diagonals "north east"', () => {
  const result = movementParser.parseMovementCommand('north east');
  assert(result.isMovement === true);
  assert(result.direction === 'ne');
});

test('parseMovementCommand preserves originalInput', () => {
  const result = movementParser.parseMovementCommand('  NORTH  ');
  assert(result.originalInput === '  NORTH  ');
});

test('CANONICAL_DIRECTIONS contains all 10 directions', () => {
  const dirs = movementParser.CANONICAL_DIRECTIONS;
  assert(dirs.length === 10);
  assert(dirs.includes('n'));
  assert(dirs.includes('s'));
  assert(dirs.includes('e'));
  assert(dirs.includes('w'));
  assert(dirs.includes('ne'));
  assert(dirs.includes('nw'));
  assert(dirs.includes('se'));
  assert(dirs.includes('sw'));
  assert(dirs.includes('up'));
  assert(dirs.includes('down'));
});

test('DIRECTION_OFFSETS has all 10 directions', () => {
  const offsets = movementParser.DIRECTION_OFFSETS;
  assert(Object.keys(offsets).length === 10);
});

test('OPPOSITE_DIRECTIONS has all 10 directions', () => {
  const opposites = movementParser.OPPOSITE_DIRECTIONS;
  assert(Object.keys(opposites).length === 10);
});

// ==========================================
// Test Summary
// ==========================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

process.exit(failed > 0 ? 1 : 0);
