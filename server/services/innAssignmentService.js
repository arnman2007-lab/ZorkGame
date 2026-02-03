/**
 * Inn Assignment Service
 * Manages custom respawn point assignment at inns
 * Characters can rent rooms at inns to set their respawn location
 */

const db = require('../database');
const locationService = require('./locationService');

/**
 * Inn assignment result codes
 */
const INN_RESULT_CODES = {
  SUCCESS: 'success',
  CHARACTER_NOT_FOUND: 'character_not_found',
  LOCATION_NOT_FOUND: 'location_not_found',
  NOT_AN_INN: 'not_an_inn',
  NOT_A_SAFE_ZONE: 'not_a_safe_zone',
  ALREADY_ASSIGNED: 'already_assigned',
  NO_ACTIVE_ASSIGNMENT: 'no_active_assignment',
  INVALID_CHARACTER_ID: 'invalid_character_id',
  INVALID_LOCATION_ID: 'invalid_location_id',
  NOT_AUTHORIZED: 'not_authorized',
  DATABASE_ERROR: 'database_error',
  RENT_EXPIRED: 'rent_expired'
};

/**
 * Inn event types
 */
const INN_EVENTS = {
  INN_ASSIGNED: 'inn_assigned',
  INN_UNASSIGNED: 'inn_unassigned',
  RENT_EXPIRED: 'rent_expired'
};

/**
 * Default rent duration in hours (0 = unlimited)
 */
const DEFAULT_RENT_DURATION_HOURS = 0;

/**
 * Event listeners for inn events
 * @type {Map<string, Array<Function>>}
 */
const innEventListeners = new Map();

/**
 * Emit an inn event
 * @param {string} event - Event type
 * @param {Object} data - Event data
 */
function emitInnEvent(event, data) {
  const listeners = innEventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (error) {
      console.error(`[InnAssignment] Event listener error:`, error);
    }
  }
}

/**
 * Register an inn event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function
 */
function onInnEvent(event, callback) {
  if (!innEventListeners.has(event)) {
    innEventListeners.set(event, []);
  }
  innEventListeners.get(event).push(callback);
}

/**
 * Remove an inn event listener
 * @param {string} event - Event type
 * @param {Function} callback - Callback function to remove
 */
function offInnEvent(event, callback) {
  const listeners = innEventListeners.get(event);
  if (listeners) {
    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }
}

/**
 * Check if a character exists
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacter(characterId) {
  return await db.queryOne(
    `SELECT id, user_id, name FROM characters WHERE id = ?`,
    [characterId]
  );
}

/**
 * Check if a location is a valid inn (safe zone)
 * @param {number} locationId - Location ID
 * @returns {Promise<Object|null>} Location data or null
 */
async function getInnLocation(locationId) {
  const location = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone
     FROM locations WHERE id = ?`,
    [locationId]
  );

  if (!location) {
    return null;
  }

  return {
    id: location.id,
    mapId: location.map_id,
    x: location.x_coord,
    y: location.y_coord,
    title: location.title,
    description: location.description,
    isSafeZone: Boolean(location.is_safe_zone)
  };
}

/**
 * Get a character's current active inn assignment
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Inn assignment or null
 */
async function getActiveInnAssignment(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return null;
  }

  try {
    const assignment = await db.queryOne(
      `SELECT ci.id, ci.character_id, ci.location_id, ci.is_active,
              ci.rent_expires_at, ci.assigned_at,
              l.title, l.map_id, l.x_coord, l.y_coord, l.is_safe_zone
       FROM character_inns ci
       JOIN locations l ON ci.location_id = l.id
       WHERE ci.character_id = ? AND ci.is_active = TRUE
       ORDER BY ci.assigned_at DESC
       LIMIT 1`,
      [characterId]
    );

    if (!assignment) {
      return null;
    }

    // Check if rent has expired
    if (assignment.rent_expires_at && new Date(assignment.rent_expires_at) < new Date()) {
      // Rent has expired, deactivate the assignment
      await deactivateAssignment(assignment.id);
      emitInnEvent(INN_EVENTS.RENT_EXPIRED, {
        characterId,
        assignmentId: assignment.id,
        locationTitle: assignment.title
      });
      return null;
    }

    return {
      id: assignment.id,
      characterId: assignment.character_id,
      locationId: assignment.location_id,
      isActive: Boolean(assignment.is_active),
      rentExpiresAt: assignment.rent_expires_at,
      assignedAt: assignment.assigned_at,
      location: {
        id: assignment.location_id,
        title: assignment.title,
        mapId: assignment.map_id,
        x: assignment.x_coord,
        y: assignment.y_coord,
        isSafeZone: Boolean(assignment.is_safe_zone)
      }
    };
  } catch (error) {
    // Table might not exist yet
    return null;
  }
}

/**
 * Deactivate an inn assignment
 * @param {number} assignmentId - Assignment ID
 * @returns {Promise<boolean>} True if successful
 */
async function deactivateAssignment(assignmentId) {
  try {
    await db.query(
      `UPDATE character_inns SET is_active = FALSE WHERE id = ?`,
      [assignmentId]
    );
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Deactivate all inn assignments for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<number>} Number of assignments deactivated
 */
async function deactivateAllAssignments(characterId) {
  try {
    const result = await db.query(
      `UPDATE character_inns SET is_active = FALSE WHERE character_id = ? AND is_active = TRUE`,
      [characterId]
    );
    return result.affectedRows || 0;
  } catch (error) {
    return 0;
  }
}

/**
 * Assign a character to an inn
 * @param {number} characterId - Character ID
 * @param {number} locationId - Inn location ID
 * @param {Object} options - Assignment options
 * @param {number} options.userId - User ID for authorization check
 * @param {number} options.rentDurationHours - Duration of rent in hours (0 = unlimited)
 * @param {boolean} options.requireSafeZone - Require the location to be a safe zone (default: true)
 * @returns {Promise<Object>} Assignment result
 */
async function assignInn(characterId, locationId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: INN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Validate location ID
  if (!locationId || typeof locationId !== 'number' || locationId <= 0) {
    return {
      success: false,
      error: 'Invalid location ID',
      errorCode: INN_RESULT_CODES.INVALID_LOCATION_ID
    };
  }

  // Get character data
  const character = await getCharacter(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: INN_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Check authorization
  if (options.userId && character.user_id !== options.userId) {
    return {
      success: false,
      error: 'Not authorized to assign inn for this character',
      errorCode: INN_RESULT_CODES.NOT_AUTHORIZED
    };
  }

  // Get location data
  const location = await getInnLocation(locationId);
  if (!location) {
    return {
      success: false,
      error: 'Location not found',
      errorCode: INN_RESULT_CODES.LOCATION_NOT_FOUND
    };
  }

  // Check if location is a safe zone (unless disabled)
  const requireSafeZone = options.requireSafeZone !== false;
  if (requireSafeZone && !location.isSafeZone) {
    return {
      success: false,
      error: 'Location is not a safe zone. Inns must be in safe zones.',
      errorCode: INN_RESULT_CODES.NOT_A_SAFE_ZONE
    };
  }

  // Check if already assigned to this inn
  const currentAssignment = await getActiveInnAssignment(characterId);
  if (currentAssignment && currentAssignment.locationId === locationId) {
    return {
      success: false,
      error: 'Character is already assigned to this inn',
      errorCode: INN_RESULT_CODES.ALREADY_ASSIGNED,
      assignment: currentAssignment
    };
  }

  try {
    // Deactivate any existing assignments
    const deactivatedCount = await deactivateAllAssignments(characterId);

    // Calculate rent expiration if duration provided
    let rentExpiresAt = null;
    const rentDurationHours = options.rentDurationHours ?? DEFAULT_RENT_DURATION_HOURS;
    if (rentDurationHours > 0) {
      const expirationDate = new Date();
      expirationDate.setHours(expirationDate.getHours() + rentDurationHours);
      rentExpiresAt = expirationDate;
    }

    // Create new assignment
    const result = await db.query(
      `INSERT INTO character_inns (character_id, location_id, is_active, rent_expires_at)
       VALUES (?, ?, TRUE, ?)`,
      [characterId, locationId, rentExpiresAt]
    );

    if (!result.insertId) {
      return {
        success: false,
        error: 'Failed to create inn assignment',
        errorCode: INN_RESULT_CODES.DATABASE_ERROR
      };
    }

    const assignment = {
      id: result.insertId,
      characterId,
      locationId,
      isActive: true,
      rentExpiresAt,
      assignedAt: new Date(),
      location
    };

    // Emit event
    emitInnEvent(INN_EVENTS.INN_ASSIGNED, {
      characterId,
      characterName: character.name,
      assignmentId: result.insertId,
      locationId,
      locationTitle: location.title,
      rentExpiresAt,
      previousAssignmentsDeactivated: deactivatedCount
    });

    return {
      success: true,
      resultCode: INN_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      assignment,
      previousAssignmentsDeactivated: deactivatedCount,
      message: `${character.name} has rented a room at ${location.title}.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Database error while assigning inn',
      errorCode: INN_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Unassign a character from their current inn
 * @param {number} characterId - Character ID
 * @param {Object} options - Options
 * @param {number} options.userId - User ID for authorization check
 * @returns {Promise<Object>} Unassign result
 */
async function unassignInn(characterId, options = {}) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: INN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  // Get character data
  const character = await getCharacter(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: INN_RESULT_CODES.CHARACTER_NOT_FOUND
    };
  }

  // Check authorization
  if (options.userId && character.user_id !== options.userId) {
    return {
      success: false,
      error: 'Not authorized to unassign inn for this character',
      errorCode: INN_RESULT_CODES.NOT_AUTHORIZED
    };
  }

  // Get current assignment
  const currentAssignment = await getActiveInnAssignment(characterId);
  if (!currentAssignment) {
    return {
      success: false,
      error: 'Character has no active inn assignment',
      errorCode: INN_RESULT_CODES.NO_ACTIVE_ASSIGNMENT
    };
  }

  try {
    // Deactivate the assignment
    await deactivateAssignment(currentAssignment.id);

    // Emit event
    emitInnEvent(INN_EVENTS.INN_UNASSIGNED, {
      characterId,
      characterName: character.name,
      assignmentId: currentAssignment.id,
      locationId: currentAssignment.locationId,
      locationTitle: currentAssignment.location.title
    });

    return {
      success: true,
      resultCode: INN_RESULT_CODES.SUCCESS,
      characterId,
      characterName: character.name,
      previousAssignment: currentAssignment,
      message: `${character.name} has checked out of ${currentAssignment.location.title}.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Database error while unassigning inn',
      errorCode: INN_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Get all inn assignments for a character (including inactive ones)
 * @param {number} characterId - Character ID
 * @param {Object} options - Options
 * @param {boolean} options.activeOnly - Only return active assignments (default: false)
 * @param {number} options.limit - Limit number of results
 * @returns {Promise<Array>} Array of assignment objects
 */
async function getInnAssignmentHistory(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return [];
  }

  try {
    let whereClause = 'ci.character_id = ?';
    const params = [characterId];

    if (options.activeOnly) {
      whereClause += ' AND ci.is_active = TRUE';
    }

    let limitClause = '';
    if (options.limit && typeof options.limit === 'number' && options.limit > 0) {
      limitClause = ` LIMIT ${options.limit}`;
    }

    const assignments = await db.query(
      `SELECT ci.id, ci.character_id, ci.location_id, ci.is_active,
              ci.rent_expires_at, ci.assigned_at,
              l.title, l.map_id, l.x_coord, l.y_coord, l.is_safe_zone
       FROM character_inns ci
       JOIN locations l ON ci.location_id = l.id
       WHERE ${whereClause}
       ORDER BY ci.assigned_at DESC
       ${limitClause}`,
      params
    );

    return assignments.map(a => ({
      id: a.id,
      characterId: a.character_id,
      locationId: a.location_id,
      isActive: Boolean(a.is_active),
      rentExpiresAt: a.rent_expires_at,
      assignedAt: a.assigned_at,
      location: {
        id: a.location_id,
        title: a.title,
        mapId: a.map_id,
        x: a.x_coord,
        y: a.y_coord,
        isSafeZone: Boolean(a.is_safe_zone)
      }
    }));
  } catch (error) {
    return [];
  }
}

/**
 * Check if a character has an active inn assignment
 * @param {number} characterId - Character ID
 * @returns {Promise<boolean>} True if character has an active inn
 */
async function hasActiveInn(characterId) {
  const assignment = await getActiveInnAssignment(characterId);
  return assignment !== null;
}

/**
 * Get all characters assigned to a specific inn location
 * @param {number} locationId - Location ID
 * @returns {Promise<Array>} Array of character assignment info
 */
async function getCharactersAtInn(locationId) {
  if (!locationId || typeof locationId !== 'number' || locationId <= 0) {
    return [];
  }

  try {
    const characters = await db.query(
      `SELECT ci.id as assignment_id, ci.character_id, ci.rent_expires_at, ci.assigned_at,
              c.name as character_name, c.level, c.race, c.class
       FROM character_inns ci
       JOIN characters c ON ci.character_id = c.id
       WHERE ci.location_id = ? AND ci.is_active = TRUE
       ORDER BY ci.assigned_at ASC`,
      [locationId]
    );

    return characters.map(c => ({
      assignmentId: c.assignment_id,
      characterId: c.character_id,
      characterName: c.character_name,
      level: c.level,
      race: c.race,
      class: c.class,
      rentExpiresAt: c.rent_expires_at,
      assignedAt: c.assigned_at
    }));
  } catch (error) {
    return [];
  }
}

/**
 * Extend rent for an existing inn assignment
 * @param {number} characterId - Character ID
 * @param {number} additionalHours - Hours to add to current expiration
 * @returns {Promise<Object>} Extension result
 */
async function extendRent(characterId, additionalHours) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: INN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  if (!additionalHours || typeof additionalHours !== 'number' || additionalHours <= 0) {
    return {
      success: false,
      error: 'Invalid duration',
      errorCode: 'invalid_duration'
    };
  }

  const assignment = await getActiveInnAssignment(characterId);
  if (!assignment) {
    return {
      success: false,
      error: 'No active inn assignment found',
      errorCode: INN_RESULT_CODES.NO_ACTIVE_ASSIGNMENT
    };
  }

  try {
    // Calculate new expiration
    const baseDate = assignment.rentExpiresAt ? new Date(assignment.rentExpiresAt) : new Date();
    const newExpiration = new Date(baseDate.getTime() + (additionalHours * 60 * 60 * 1000));

    await db.query(
      `UPDATE character_inns SET rent_expires_at = ? WHERE id = ?`,
      [newExpiration, assignment.id]
    );

    return {
      success: true,
      resultCode: INN_RESULT_CODES.SUCCESS,
      characterId,
      assignmentId: assignment.id,
      previousExpiration: assignment.rentExpiresAt,
      newExpiration,
      hoursAdded: additionalHours,
      message: `Rent extended by ${additionalHours} hours at ${assignment.location.title}.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Database error while extending rent',
      errorCode: INN_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Make rent unlimited (remove expiration)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function makeRentUnlimited(characterId) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: INN_RESULT_CODES.INVALID_CHARACTER_ID
    };
  }

  const assignment = await getActiveInnAssignment(characterId);
  if (!assignment) {
    return {
      success: false,
      error: 'No active inn assignment found',
      errorCode: INN_RESULT_CODES.NO_ACTIVE_ASSIGNMENT
    };
  }

  try {
    await db.query(
      `UPDATE character_inns SET rent_expires_at = NULL WHERE id = ?`,
      [assignment.id]
    );

    return {
      success: true,
      resultCode: INN_RESULT_CODES.SUCCESS,
      characterId,
      assignmentId: assignment.id,
      previousExpiration: assignment.rentExpiresAt,
      message: `Rent at ${assignment.location.title} is now unlimited.`
    };
  } catch (error) {
    return {
      success: false,
      error: 'Database error while updating rent',
      errorCode: INN_RESULT_CODES.DATABASE_ERROR,
      details: error.message
    };
  }
}

/**
 * Clean up expired inn assignments
 * @returns {Promise<Object>} Cleanup result
 */
async function cleanupExpiredAssignments() {
  try {
    const result = await db.query(
      `UPDATE character_inns
       SET is_active = FALSE
       WHERE is_active = TRUE AND rent_expires_at IS NOT NULL AND rent_expires_at < NOW()`
    );

    return {
      success: true,
      deactivatedCount: result.affectedRows || 0
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get statistics about inn assignments
 * @returns {Promise<Object>} Statistics
 */
async function getInnStats() {
  try {
    const totalActive = await db.queryOne(
      `SELECT COUNT(*) as count FROM character_inns WHERE is_active = TRUE`
    );

    const totalExpiring = await db.queryOne(
      `SELECT COUNT(*) as count FROM character_inns
       WHERE is_active = TRUE AND rent_expires_at IS NOT NULL`
    );

    const totalUnlimited = await db.queryOne(
      `SELECT COUNT(*) as count FROM character_inns
       WHERE is_active = TRUE AND rent_expires_at IS NULL`
    );

    const popularInns = await db.query(
      `SELECT l.id, l.title, COUNT(ci.id) as guest_count
       FROM character_inns ci
       JOIN locations l ON ci.location_id = l.id
       WHERE ci.is_active = TRUE
       GROUP BY l.id, l.title
       ORDER BY guest_count DESC
       LIMIT 10`
    );

    return {
      totalActiveAssignments: totalActive ? totalActive.count : 0,
      expiringAssignments: totalExpiring ? totalExpiring.count : 0,
      unlimitedAssignments: totalUnlimited ? totalUnlimited.count : 0,
      popularInns: popularInns.map(inn => ({
        locationId: inn.id,
        title: inn.title,
        guestCount: inn.guest_count
      }))
    };
  } catch (error) {
    return {
      totalActiveAssignments: 0,
      expiringAssignments: 0,
      unlimitedAssignments: 0,
      popularInns: [],
      error: 'Failed to retrieve statistics'
    };
  }
}

/**
 * Format inn assignment for display
 * @param {Object} assignment - Assignment object
 * @returns {string} Formatted inn assignment
 */
function formatInnAssignment(assignment) {
  if (!assignment) {
    return 'No inn assigned. You will respawn at the nearest safe zone.';
  }

  const lines = [];
  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║          YOUR INN ASSIGNMENT           ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Location: ${assignment.location.title.substring(0, 26).padEnd(26)} ║`);
  lines.push(`║  Coordinates: (${assignment.location.x}, ${assignment.location.y})`.padEnd(41) + `║`);

  if (assignment.rentExpiresAt) {
    const expDate = new Date(assignment.rentExpiresAt);
    const now = new Date();
    const hoursRemaining = Math.max(0, Math.floor((expDate - now) / (1000 * 60 * 60)));
    lines.push(`║  Rent expires: ${hoursRemaining} hours remaining`.padEnd(41) + `║`);
  } else {
    lines.push(`║  Rent: Unlimited                       ║`);
  }

  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  You will respawn here upon death.     ║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Format compact inn assignment message
 * @param {Object} assignment - Assignment object
 * @returns {string} Compact formatted message
 */
function formatInnAssignmentCompact(assignment) {
  if (!assignment) {
    return 'No inn assigned.';
  }

  let message = `Your inn: ${assignment.location.title}`;

  if (assignment.rentExpiresAt) {
    const expDate = new Date(assignment.rentExpiresAt);
    const now = new Date();
    const hoursRemaining = Math.max(0, Math.floor((expDate - now) / (1000 * 60 * 60)));
    message += ` (${hoursRemaining}h remaining)`;
  }

  return message;
}

/**
 * Reset service state (for testing)
 */
function reset() {
  innEventListeners.clear();
}

module.exports = {
  // Constants
  INN_RESULT_CODES,
  INN_EVENTS,
  DEFAULT_RENT_DURATION_HOURS,

  // Core functions
  assignInn,
  unassignInn,
  getActiveInnAssignment,
  hasActiveInn,

  // Query functions
  getInnAssignmentHistory,
  getCharactersAtInn,
  getInnLocation,

  // Rent management
  extendRent,
  makeRentUnlimited,
  cleanupExpiredAssignments,

  // Statistics
  getInnStats,

  // Event handling
  onInnEvent,
  offInnEvent,

  // Formatting
  formatInnAssignment,
  formatInnAssignmentCompact,

  // Utilities
  reset
};
