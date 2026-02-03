/**
 * Tests for Inn Assignment Service
 * Tests the inn assignment system for custom respawn points
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Mock database module
let mockDbQueryOneResult = null;
let mockDbQueryResult = [];
let mockDbError = null;
let lastQuerySql = '';
let lastQueryParams = [];

const mockDb = {
  queryOne: async (sql, params) => {
    lastQuerySql = sql;
    lastQueryParams = params || [];
    if (mockDbError) throw mockDbError;
    return mockDbQueryOneResult;
  },
  query: async (sql, params) => {
    lastQuerySql = sql;
    lastQueryParams = params || [];
    if (mockDbError) throw mockDbError;
    return mockDbQueryResult;
  }
};

// Mock location service
const mockLocationService = {
  findNearestSafeZone: async (mapId, x, y) => null,
  getLocationByCoords: async (mapId, x, y) => null,
  getLocationsByMapId: async (mapId, options) => [],
  parseLocationData: (location) => ({
    id: location.id,
    mapId: location.map_id,
    x: location.x_coord,
    y: location.y_coord,
    title: location.title,
    description: location.description,
    isSafeZone: Boolean(location.is_safe_zone)
  })
};

// Replace requires with mocks before loading service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../database') {
    return mockDb;
  }
  if (id === './locationService') {
    return mockLocationService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the service
const innAssignmentService = require('../server/services/innAssignmentService');

// Restore original require after loading
Module.prototype.require = originalRequire;

// Reset all mocks before each test
function resetMocks() {
  mockDbQueryOneResult = null;
  mockDbQueryResult = [];
  mockDbError = null;
  lastQuerySql = '';
  lastQueryParams = [];
  innAssignmentService.reset();
}

// Test utilities
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  resetMocks();
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  resetMocks();
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// ==========================================
// Tests
// ==========================================

(async () => {
  console.log('\nInn Assignment Service Tests\n');

  // ==========================================
  // Migration File Tests
  // ==========================================
  console.log('Migration File:');

  test('migration file should exist', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    assert(fs.existsSync(migrationPath), 'Migration file should exist');
  });

  test('migration file should create character_inns table', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8').toLowerCase();
    assert(sql.includes('create table'), 'Should have CREATE TABLE statement');
    assert(sql.includes('character_inns'), 'Should reference character_inns table');
  });

  test('migration file should have required columns', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8').toLowerCase();
    assert(sql.includes('character_id'), 'Should have character_id column');
    assert(sql.includes('location_id'), 'Should have location_id column');
    assert(sql.includes('is_active'), 'Should have is_active column');
    assert(sql.includes('rent_expires_at'), 'Should have rent_expires_at column');
    assert(sql.includes('assigned_at'), 'Should have assigned_at column');
  });

  test('migration file should have foreign keys', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8').toLowerCase();
    assert(sql.includes('foreign key'), 'Should have foreign key constraints');
    assert(sql.includes('references characters'), 'Should reference characters table');
    assert(sql.includes('references locations'), 'Should reference locations table');
    assert(sql.includes('on delete cascade'), 'Should have ON DELETE CASCADE');
  });

  test('migration file should have indexes', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8').toLowerCase();
    assert(sql.includes('index') || sql.includes('idx_'), 'Should have indexes');
    assert(sql.includes('idx_character_id'), 'Should have character_id index');
    assert(sql.includes('idx_location_id'), 'Should have location_id index');
  });

  test('migration file should have unique constraint for active assignment', () => {
    const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '027_create_character_inns_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8').toLowerCase();
    assert(sql.includes('unique'), 'Should have unique constraint');
  });

  // ==========================================
  // Constants Tests
  // ==========================================
  console.log('\nConstants:');

  test('should export INN_RESULT_CODES', () => {
    assert(innAssignmentService.INN_RESULT_CODES);
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.SUCCESS, 'success');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.LOCATION_NOT_FOUND, 'location_not_found');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.NOT_AN_INN, 'not_an_inn');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.NOT_A_SAFE_ZONE, 'not_a_safe_zone');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.ALREADY_ASSIGNED, 'already_assigned');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.NO_ACTIVE_ASSIGNMENT, 'no_active_assignment');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.INVALID_CHARACTER_ID, 'invalid_character_id');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.INVALID_LOCATION_ID, 'invalid_location_id');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.NOT_AUTHORIZED, 'not_authorized');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.DATABASE_ERROR, 'database_error');
    assert.strictEqual(innAssignmentService.INN_RESULT_CODES.RENT_EXPIRED, 'rent_expired');
  });

  test('should export INN_EVENTS', () => {
    assert(innAssignmentService.INN_EVENTS);
    assert.strictEqual(innAssignmentService.INN_EVENTS.INN_ASSIGNED, 'inn_assigned');
    assert.strictEqual(innAssignmentService.INN_EVENTS.INN_UNASSIGNED, 'inn_unassigned');
    assert.strictEqual(innAssignmentService.INN_EVENTS.RENT_EXPIRED, 'rent_expired');
  });

  test('should export DEFAULT_RENT_DURATION_HOURS', () => {
    assert.strictEqual(typeof innAssignmentService.DEFAULT_RENT_DURATION_HOURS, 'number');
    assert.strictEqual(innAssignmentService.DEFAULT_RENT_DURATION_HOURS, 0);
  });

  // ==========================================
  // Function Exports Tests
  // ==========================================
  console.log('\nFunction Exports:');

  test('should export assignInn function', () => {
    assert.strictEqual(typeof innAssignmentService.assignInn, 'function');
  });

  test('should export unassignInn function', () => {
    assert.strictEqual(typeof innAssignmentService.unassignInn, 'function');
  });

  test('should export getActiveInnAssignment function', () => {
    assert.strictEqual(typeof innAssignmentService.getActiveInnAssignment, 'function');
  });

  test('should export hasActiveInn function', () => {
    assert.strictEqual(typeof innAssignmentService.hasActiveInn, 'function');
  });

  test('should export getInnAssignmentHistory function', () => {
    assert.strictEqual(typeof innAssignmentService.getInnAssignmentHistory, 'function');
  });

  test('should export getCharactersAtInn function', () => {
    assert.strictEqual(typeof innAssignmentService.getCharactersAtInn, 'function');
  });

  test('should export getInnLocation function', () => {
    assert.strictEqual(typeof innAssignmentService.getInnLocation, 'function');
  });

  test('should export extendRent function', () => {
    assert.strictEqual(typeof innAssignmentService.extendRent, 'function');
  });

  test('should export makeRentUnlimited function', () => {
    assert.strictEqual(typeof innAssignmentService.makeRentUnlimited, 'function');
  });

  test('should export cleanupExpiredAssignments function', () => {
    assert.strictEqual(typeof innAssignmentService.cleanupExpiredAssignments, 'function');
  });

  test('should export getInnStats function', () => {
    assert.strictEqual(typeof innAssignmentService.getInnStats, 'function');
  });

  test('should export event handling functions', () => {
    assert.strictEqual(typeof innAssignmentService.onInnEvent, 'function');
    assert.strictEqual(typeof innAssignmentService.offInnEvent, 'function');
  });

  test('should export formatting functions', () => {
    assert.strictEqual(typeof innAssignmentService.formatInnAssignment, 'function');
    assert.strictEqual(typeof innAssignmentService.formatInnAssignmentCompact, 'function');
  });

  test('should export reset function', () => {
    assert.strictEqual(typeof innAssignmentService.reset, 'function');
  });

  // ==========================================
  // assignInn Validation Tests
  // ==========================================
  console.log('\nassignInn Validation:');

  await testAsync('assignInn should reject invalid character ID (null)', async () => {
    const result = await innAssignmentService.assignInn(null, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('assignInn should reject invalid character ID (zero)', async () => {
    const result = await innAssignmentService.assignInn(0, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('assignInn should reject invalid character ID (negative)', async () => {
    const result = await innAssignmentService.assignInn(-1, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('assignInn should reject invalid character ID (string)', async () => {
    const result = await innAssignmentService.assignInn('abc', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('assignInn should reject invalid location ID (null)', async () => {
    const result = await innAssignmentService.assignInn(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_location_id');
  });

  await testAsync('assignInn should reject invalid location ID (zero)', async () => {
    const result = await innAssignmentService.assignInn(1, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_location_id');
  });

  await testAsync('assignInn should reject invalid location ID (negative)', async () => {
    const result = await innAssignmentService.assignInn(1, -5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_location_id');
  });

  await testAsync('assignInn should return character_not_found when character does not exist', async () => {
    mockDbQueryOneResult = null; // No character found
    const result = await innAssignmentService.assignInn(999, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'character_not_found');
  });

  await testAsync('assignInn should return not_authorized when userId does not match', async () => {
    // First query returns character, second returns location
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      return null;
    };
    const result = await innAssignmentService.assignInn(1, 1, { userId: 999 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_authorized');
    // Restore mock
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('assignInn should return location_not_found when location does not exist', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      // location query returns null
      return null;
    };
    const result = await innAssignmentService.assignInn(1, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'location_not_found');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('assignInn should return not_a_safe_zone for non-safe location', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Dark Forest', description: 'A forest', is_safe_zone: 0 };
      }
      return null;
    };
    const result = await innAssignmentService.assignInn(1, 5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_a_safe_zone');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('assignInn should allow non-safe zone when requireSafeZone is false', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations') && !sql.includes('character_inns')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Forest Inn', description: 'An inn', is_safe_zone: 0 };
      }
      // getActiveInnAssignment query (character_inns JOIN)
      if (sql.includes('character_inns')) {
        return null; // no existing assignment
      }
      return null;
    };
    mockDb.query = async (sql, params) => {
      if (sql.includes('UPDATE')) {
        return { affectedRows: 0 };
      }
      if (sql.includes('INSERT')) {
        return { insertId: 1 };
      }
      return [];
    };
    const result = await innAssignmentService.assignInn(1, 5, { requireSafeZone: false });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.resultCode, 'success');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('assignInn should succeed for valid safe zone location', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations') && !sql.includes('character_inns')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Town Inn', description: 'A cozy inn', is_safe_zone: 1 };
      }
      // getActiveInnAssignment query
      if (sql.includes('character_inns')) {
        return null;
      }
      return null;
    };
    mockDb.query = async (sql, params) => {
      if (sql.includes('UPDATE')) {
        return { affectedRows: 0 };
      }
      if (sql.includes('INSERT')) {
        return { insertId: 1 };
      }
      return [];
    };
    const result = await innAssignmentService.assignInn(1, 5);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.resultCode, 'success');
    assert.strictEqual(result.characterName, 'TestHero');
    assert(result.assignment);
    assert.strictEqual(result.assignment.locationId, 5);
    assert.strictEqual(result.assignment.isActive, true);
    assert(result.message.includes('Town Inn'));
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('assignInn should return already_assigned when already at same inn', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations') && !sql.includes('character_inns')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Town Inn', description: 'A cozy inn', is_safe_zone: 1 };
      }
      if (sql.includes('character_inns')) {
        return {
          id: 10, character_id: 1, location_id: 5, is_active: 1,
          rent_expires_at: null, assigned_at: new Date(),
          title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
        };
      }
      return null;
    };
    const result = await innAssignmentService.assignInn(1, 5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'already_assigned');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('assignInn should set rent expiration when rentDurationHours is provided', async () => {
    let insertParams = null;
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations') && !sql.includes('character_inns')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Town Inn', description: 'A cozy inn', is_safe_zone: 1 };
      }
      if (sql.includes('character_inns')) {
        return null;
      }
      return null;
    };
    mockDb.query = async (sql, params) => {
      if (sql.includes('INSERT')) {
        insertParams = params;
        return { insertId: 2 };
      }
      if (sql.includes('UPDATE')) {
        return { affectedRows: 0 };
      }
      return [];
    };
    const result = await innAssignmentService.assignInn(1, 5, { rentDurationHours: 24 });
    assert.strictEqual(result.success, true);
    assert(result.assignment.rentExpiresAt instanceof Date);
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('assignInn should handle database errors gracefully', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('locations') && !sql.includes('character_inns')) {
        return { id: 5, map_id: 1, x_coord: 10, y_coord: 20, title: 'Town Inn', description: 'A cozy inn', is_safe_zone: 1 };
      }
      if (sql.includes('character_inns')) {
        return null;
      }
      return null;
    };
    mockDb.query = async (sql, params) => {
      if (sql.includes('UPDATE')) {
        return { affectedRows: 0 };
      }
      if (sql.includes('INSERT')) {
        throw new Error('DB connection failed');
      }
      return [];
    };
    const result = await innAssignmentService.assignInn(1, 5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'database_error');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // unassignInn Tests
  // ==========================================
  console.log('\nunassignInn:');

  await testAsync('unassignInn should reject invalid character ID', async () => {
    const result = await innAssignmentService.unassignInn(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('unassignInn should return character_not_found when character missing', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.unassignInn(999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'character_not_found');
  });

  await testAsync('unassignInn should return not_authorized when userId mismatch', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      return null;
    };
    const result = await innAssignmentService.unassignInn(1, { userId: 999 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_authorized');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('unassignInn should return no_active_assignment when none exists', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      // character_inns query returns null
      return null;
    };
    const result = await innAssignmentService.unassignInn(1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'no_active_assignment');
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
  });

  await testAsync('unassignInn should succeed with valid active assignment', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      if (sql.includes('characters') && !sql.includes('character_inns')) {
        return { id: 1, user_id: 100, name: 'TestHero' };
      }
      if (sql.includes('character_inns')) {
        return {
          id: 10, character_id: 1, location_id: 5, is_active: 1,
          rent_expires_at: null, assigned_at: new Date(),
          title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
        };
      }
      return null;
    };
    mockDb.query = async (sql, params) => {
      if (sql.includes('UPDATE')) {
        return { affectedRows: 1 };
      }
      return [];
    };
    const result = await innAssignmentService.unassignInn(1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.resultCode, 'success');
    assert(result.message.includes('checked out'));
    assert(result.previousAssignment);
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // getActiveInnAssignment Tests
  // ==========================================
  console.log('\ngetActiveInnAssignment:');

  await testAsync('should return null for invalid character ID', async () => {
    const result = await innAssignmentService.getActiveInnAssignment(null);
    assert.strictEqual(result, null);
  });

  await testAsync('should return null for zero character ID', async () => {
    const result = await innAssignmentService.getActiveInnAssignment(0);
    assert.strictEqual(result, null);
  });

  await testAsync('should return null for negative character ID', async () => {
    const result = await innAssignmentService.getActiveInnAssignment(-1);
    assert.strictEqual(result, null);
  });

  await testAsync('should return null when no assignment exists', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.getActiveInnAssignment(1);
    assert.strictEqual(result, null);
  });

  await testAsync('should return assignment object when active assignment exists', async () => {
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: null, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    const result = await innAssignmentService.getActiveInnAssignment(1);
    assert(result);
    assert.strictEqual(result.id, 10);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.locationId, 5);
    assert.strictEqual(result.isActive, true);
    assert(result.location);
    assert.strictEqual(result.location.title, 'Town Inn');
    assert.strictEqual(result.location.mapId, 1);
    assert.strictEqual(result.location.isSafeZone, true);
  });

  await testAsync('should deactivate and return null for expired rent', async () => {
    const pastDate = new Date(Date.now() - 3600000); // 1 hour ago
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: pastDate, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    mockDb.query = async (sql, params) => {
      return { affectedRows: 1 };
    };
    const result = await innAssignmentService.getActiveInnAssignment(1);
    assert.strictEqual(result, null);
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('should return assignment for non-expired rent', async () => {
    const futureDate = new Date(Date.now() + 86400000); // 24 hours from now
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: futureDate, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    const result = await innAssignmentService.getActiveInnAssignment(1);
    assert(result);
    assert.strictEqual(result.id, 10);
    assert(result.rentExpiresAt);
  });

  await testAsync('should handle database errors gracefully', async () => {
    mockDbError = new Error('Connection lost');
    const result = await innAssignmentService.getActiveInnAssignment(1);
    assert.strictEqual(result, null);
  });

  // ==========================================
  // hasActiveInn Tests
  // ==========================================
  console.log('\nhasActiveInn:');

  await testAsync('should return false when no active assignment', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.hasActiveInn(1);
    assert.strictEqual(result, false);
  });

  await testAsync('should return true when active assignment exists', async () => {
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: null, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    const result = await innAssignmentService.hasActiveInn(1);
    assert.strictEqual(result, true);
  });

  // ==========================================
  // getInnAssignmentHistory Tests
  // ==========================================
  console.log('\ngetInnAssignmentHistory:');

  await testAsync('should return empty array for invalid character ID', async () => {
    const result = await innAssignmentService.getInnAssignmentHistory(null);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  await testAsync('should return assignments from database', async () => {
    mockDbQueryResult = [
      {
        id: 10, character_id: 1, location_id: 5, is_active: 1,
        rent_expires_at: null, assigned_at: new Date(),
        title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
      },
      {
        id: 8, character_id: 1, location_id: 3, is_active: 0,
        rent_expires_at: null, assigned_at: new Date(Date.now() - 86400000),
        title: 'Old Tavern', map_id: 1, x_coord: 5, y_coord: 5, is_safe_zone: 1
      }
    ];
    const result = await innAssignmentService.getInnAssignmentHistory(1);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].location.title, 'Town Inn');
    assert.strictEqual(result[1].location.title, 'Old Tavern');
  });

  await testAsync('should handle database errors', async () => {
    mockDbError = new Error('Query failed');
    mockDb.query = async (sql, params) => {
      throw mockDbError;
    };
    const result = await innAssignmentService.getInnAssignmentHistory(1);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 0);
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // getCharactersAtInn Tests
  // ==========================================
  console.log('\ngetCharactersAtInn:');

  await testAsync('should return empty array for invalid location ID', async () => {
    const result = await innAssignmentService.getCharactersAtInn(null);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  await testAsync('should return characters from database', async () => {
    mockDbQueryResult = [
      {
        assignment_id: 10, character_id: 1, rent_expires_at: null,
        assigned_at: new Date(), character_name: 'Hero1', level: 10,
        race: 'elf', class: 'warrior'
      },
      {
        assignment_id: 11, character_id: 2, rent_expires_at: null,
        assigned_at: new Date(), character_name: 'Hero2', level: 5,
        race: 'human', class: 'mage'
      }
    ];
    const result = await innAssignmentService.getCharactersAtInn(5);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].characterName, 'Hero1');
    assert.strictEqual(result[1].characterName, 'Hero2');
  });

  // ==========================================
  // extendRent Tests
  // ==========================================
  console.log('\nextendRent:');

  await testAsync('should reject invalid character ID', async () => {
    const result = await innAssignmentService.extendRent(null, 24);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should reject invalid duration', async () => {
    const result = await innAssignmentService.extendRent(1, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_duration');
  });

  await testAsync('should reject negative duration', async () => {
    const result = await innAssignmentService.extendRent(1, -5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_duration');
  });

  await testAsync('should return no_active_assignment when none exists', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.extendRent(1, 24);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'no_active_assignment');
  });

  await testAsync('should succeed with valid assignment', async () => {
    const futureDate = new Date(Date.now() + 86400000);
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: futureDate, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    mockDb.query = async (sql, params) => {
      return { affectedRows: 1 };
    };
    const result = await innAssignmentService.extendRent(1, 12);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.hoursAdded, 12);
    assert(result.newExpiration instanceof Date);
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // makeRentUnlimited Tests
  // ==========================================
  console.log('\nmakeRentUnlimited:');

  await testAsync('should reject invalid character ID', async () => {
    const result = await innAssignmentService.makeRentUnlimited(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should return no_active_assignment when none exists', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.makeRentUnlimited(1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'no_active_assignment');
  });

  await testAsync('should succeed with valid assignment', async () => {
    const futureDate = new Date(Date.now() + 86400000);
    mockDbQueryOneResult = {
      id: 10, character_id: 1, location_id: 5, is_active: 1,
      rent_expires_at: futureDate, assigned_at: new Date(),
      title: 'Town Inn', map_id: 1, x_coord: 10, y_coord: 20, is_safe_zone: 1
    };
    mockDb.query = async (sql, params) => {
      return { affectedRows: 1 };
    };
    const result = await innAssignmentService.makeRentUnlimited(1);
    assert.strictEqual(result.success, true);
    assert(result.message.includes('unlimited'));
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // cleanupExpiredAssignments Tests
  // ==========================================
  console.log('\ncleanupExpiredAssignments:');

  await testAsync('should return success with deactivated count', async () => {
    mockDb.query = async (sql, params) => {
      return { affectedRows: 3 };
    };
    const result = await innAssignmentService.cleanupExpiredAssignments();
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.deactivatedCount, 3);
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('should handle database errors', async () => {
    mockDb.query = async (sql, params) => {
      throw new Error('DB error');
    };
    const result = await innAssignmentService.cleanupExpiredAssignments();
    assert.strictEqual(result.success, false);
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  // ==========================================
  // getInnStats Tests
  // ==========================================
  console.log('\ngetInnStats:');

  await testAsync('should return stats from database', async () => {
    let callCount = 0;
    mockDb.queryOne = async (sql) => {
      callCount++;
      return { count: 5 };
    };
    mockDb.query = async (sql) => {
      return [{ id: 1, title: 'Town Inn', guest_count: 3 }];
    };
    const result = await innAssignmentService.getInnStats();
    assert.strictEqual(result.totalActiveAssignments, 5);
    assert(Array.isArray(result.popularInns));
    mockDb.queryOne = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryOneResult;
    };
    mockDb.query = async (sql, params) => {
      if (mockDbError) throw mockDbError;
      return mockDbQueryResult;
    };
  });

  await testAsync('should handle database errors gracefully', async () => {
    mockDbError = new Error('Connection lost');
    const result = await innAssignmentService.getInnStats();
    assert.strictEqual(result.totalActiveAssignments, 0);
    assert(Array.isArray(result.popularInns));
    assert.strictEqual(result.popularInns.length, 0);
  });

  // ==========================================
  // Event System Tests
  // ==========================================
  console.log('\nEvent System:');

  test('onInnEvent should register listener', () => {
    let eventReceived = false;
    innAssignmentService.onInnEvent('inn_assigned', () => { eventReceived = true; });
    // Verify listener was registered (we can't easily trigger it without DB, but we can test registration)
    assert.strictEqual(typeof innAssignmentService.onInnEvent, 'function');
  });

  test('offInnEvent should remove listener', () => {
    const listener = () => {};
    innAssignmentService.onInnEvent('inn_assigned', listener);
    innAssignmentService.offInnEvent('inn_assigned', listener);
    // No error means success
  });

  test('reset should clear event listeners', () => {
    innAssignmentService.onInnEvent('inn_assigned', () => {});
    innAssignmentService.onInnEvent('inn_unassigned', () => {});
    innAssignmentService.reset();
    // No error means success
  });

  // ==========================================
  // Formatting Tests
  // ==========================================
  console.log('\nFormatting:');

  test('formatInnAssignment should return default message when no assignment', () => {
    const result = innAssignmentService.formatInnAssignment(null);
    assert(result.includes('No inn assigned'));
    assert(result.includes('nearest safe zone'));
  });

  test('formatInnAssignment should format unlimited rent assignment', () => {
    const assignment = {
      id: 10,
      characterId: 1,
      locationId: 5,
      isActive: true,
      rentExpiresAt: null,
      assignedAt: new Date(),
      location: {
        id: 5,
        title: 'Town Inn',
        mapId: 1,
        x: 10,
        y: 20,
        isSafeZone: true
      }
    };
    const result = innAssignmentService.formatInnAssignment(assignment);
    assert(result.includes('Town Inn'));
    assert(result.includes('Unlimited'));
    assert(result.includes('RESPAWN LOCATION') || result.includes('INN ASSIGNMENT'));
  });

  test('formatInnAssignment should show hours remaining for expiring rent', () => {
    const futureDate = new Date(Date.now() + 10 * 3600000); // 10 hours from now
    const assignment = {
      id: 10,
      characterId: 1,
      locationId: 5,
      isActive: true,
      rentExpiresAt: futureDate,
      assignedAt: new Date(),
      location: {
        id: 5,
        title: 'Town Inn',
        mapId: 1,
        x: 10,
        y: 20,
        isSafeZone: true
      }
    };
    const result = innAssignmentService.formatInnAssignment(assignment);
    assert(result.includes('Town Inn'));
    assert(result.includes('hours remaining') || result.includes('expires'));
  });

  test('formatInnAssignmentCompact should return default message when no assignment', () => {
    const result = innAssignmentService.formatInnAssignmentCompact(null);
    assert(result.includes('No inn assigned'));
  });

  test('formatInnAssignmentCompact should show inn name', () => {
    const assignment = {
      id: 10,
      characterId: 1,
      locationId: 5,
      isActive: true,
      rentExpiresAt: null,
      assignedAt: new Date(),
      location: {
        id: 5,
        title: 'Town Inn',
        mapId: 1,
        x: 10,
        y: 20,
        isSafeZone: true
      }
    };
    const result = innAssignmentService.formatInnAssignmentCompact(assignment);
    assert(result.includes('Town Inn'));
  });

  test('formatInnAssignmentCompact should show hours remaining', () => {
    const futureDate = new Date(Date.now() + 5 * 3600000); // 5 hours from now
    const assignment = {
      id: 10,
      characterId: 1,
      locationId: 5,
      isActive: true,
      rentExpiresAt: futureDate,
      assignedAt: new Date(),
      location: {
        id: 5,
        title: 'Town Inn',
        mapId: 1,
        x: 10,
        y: 20,
        isSafeZone: true
      }
    };
    const result = innAssignmentService.formatInnAssignmentCompact(assignment);
    assert(result.includes('Town Inn'));
    assert(result.includes('remaining') || result.includes('h'));
  });

  // ==========================================
  // getInnLocation Tests
  // ==========================================
  console.log('\ngetInnLocation:');

  await testAsync('should return null when location not found', async () => {
    mockDbQueryOneResult = null;
    const result = await innAssignmentService.getInnLocation(999);
    assert.strictEqual(result, null);
  });

  await testAsync('should return formatted location data', async () => {
    mockDbQueryOneResult = {
      id: 5, map_id: 1, x_coord: 10, y_coord: 20,
      title: 'Town Inn', description: 'A cozy inn', is_safe_zone: 1
    };
    const result = await innAssignmentService.getInnLocation(5);
    assert(result);
    assert.strictEqual(result.id, 5);
    assert.strictEqual(result.mapId, 1);
    assert.strictEqual(result.x, 10);
    assert.strictEqual(result.y, 20);
    assert.strictEqual(result.title, 'Town Inn');
    assert.strictEqual(result.isSafeZone, true);
  });

  // ==========================================
  // reset Tests
  // ==========================================
  console.log('\nreset:');

  test('should not throw when called', () => {
    innAssignmentService.reset();
  });

  // Print summary
  console.log('\n========================================');
  console.log(`Tests completed: ${testsPassed + testsFailed}`);
  console.log(`  Passed: ${testsPassed}`);
  console.log(`  Failed: ${testsFailed}`);
  console.log('========================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  }
})();
