/**
 * Movement Command Parser
 * Parses player input for movement commands (n/s/e/w/ne/nw/se/sw/up/down)
 */

// Direction aliases - maps various inputs to canonical direction codes
const DIRECTION_ALIASES = {
  // Cardinal directions - short forms
  n: 'n',
  s: 's',
  e: 'e',
  w: 'w',

  // Cardinal directions - full words
  north: 'n',
  south: 's',
  east: 'e',
  west: 'w',

  // Diagonal directions - short forms
  ne: 'ne',
  nw: 'nw',
  se: 'se',
  sw: 'sw',

  // Diagonal directions - full words
  northeast: 'ne',
  northwest: 'nw',
  southeast: 'se',
  southwest: 'sw',

  // Diagonal directions - hyphenated forms
  'north-east': 'ne',
  'north-west': 'nw',
  'south-east': 'se',
  'south-west': 'sw',

  // Vertical directions
  u: 'up',
  d: 'down',
  up: 'up',
  down: 'down',

  // Alternative vertical
  climb: 'up',
  descend: 'down',
  ascend: 'up'
};

// Movement command prefixes that indicate movement intent
const MOVEMENT_PREFIXES = [
  'go',
  'walk',
  'move',
  'travel',
  'head',
  'run'
];

// Canonical directions (the normalized output)
const CANONICAL_DIRECTIONS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'up', 'down'];

// Direction display names for user-friendly output
const DIRECTION_DISPLAY_NAMES = {
  n: 'North',
  s: 'South',
  e: 'East',
  w: 'West',
  ne: 'Northeast',
  nw: 'Northwest',
  se: 'Southeast',
  sw: 'Southwest',
  up: 'Up',
  down: 'Down'
};

// Direction offsets for coordinate changes
const DIRECTION_OFFSETS = {
  n: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  e: { dx: 1, dy: 0 },
  w: { dx: -1, dy: 0 },
  ne: { dx: 1, dy: -1 },
  nw: { dx: -1, dy: -1 },
  se: { dx: 1, dy: 1 },
  sw: { dx: -1, dy: 1 },
  up: { dx: 0, dy: 0 },   // Vertical movement doesn't change x/y
  down: { dx: 0, dy: 0 }
};

// Opposite directions for reverse movement
const OPPOSITE_DIRECTIONS = {
  n: 's',
  s: 'n',
  e: 'w',
  w: 'e',
  ne: 'sw',
  nw: 'se',
  se: 'nw',
  sw: 'ne',
  up: 'down',
  down: 'up'
};

/**
 * Parse a player input for movement commands
 * @param {string} input - Player input string
 * @returns {Object} Parse result with direction, original input, and metadata
 */
function parseMovementCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isMovement: false,
      error: 'Invalid input'
    };
  }

  const normalizedInput = input.toLowerCase().trim();

  if (normalizedInput.length === 0) {
    return {
      isMovement: false,
      error: 'Empty input'
    };
  }

  // Split input into words
  const words = normalizedInput.split(/\s+/);

  // Case 1: Single word that's a direction alias
  if (words.length === 1) {
    const direction = DIRECTION_ALIASES[words[0]];
    if (direction) {
      return {
        isMovement: true,
        direction,
        displayName: DIRECTION_DISPLAY_NAMES[direction],
        originalInput: input,
        offset: DIRECTION_OFFSETS[direction]
      };
    }
    // Not a recognized direction
    return {
      isMovement: false,
      originalInput: input,
      suggestion: findClosestDirection(words[0])
    };
  }

  // Case 2: Multiple words - check for movement prefix + direction
  if (words.length >= 2) {
    const firstWord = words[0];
    const secondWord = words[1];

    // Check if first word is a movement prefix
    if (MOVEMENT_PREFIXES.includes(firstWord)) {
      // Try to parse the rest as a direction
      const remainingInput = words.slice(1).join(' ');
      const direction = DIRECTION_ALIASES[remainingInput] || DIRECTION_ALIASES[secondWord];

      if (direction) {
        return {
          isMovement: true,
          direction,
          displayName: DIRECTION_DISPLAY_NAMES[direction],
          originalInput: input,
          prefix: firstWord,
          offset: DIRECTION_OFFSETS[direction]
        };
      }
    }

    // Check if the combined words form a direction (e.g., "north east")
    const combinedWords = words.join('');
    const combinedWithHyphen = words.join('-');

    const combinedDirection = DIRECTION_ALIASES[combinedWords] ||
                              DIRECTION_ALIASES[combinedWithHyphen];
    if (combinedDirection) {
      return {
        isMovement: true,
        direction: combinedDirection,
        displayName: DIRECTION_DISPLAY_NAMES[combinedDirection],
        originalInput: input,
        offset: DIRECTION_OFFSETS[combinedDirection]
      };
    }
  }

  // Not a movement command
  return {
    isMovement: false,
    originalInput: input
  };
}

/**
 * Check if an input is a movement command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a movement command
 */
function isMovementCommand(input) {
  const result = parseMovementCommand(input);
  return result.isMovement;
}

/**
 * Get the direction from an input, or null if not a movement command
 * @param {string} input - Player input string
 * @returns {string|null} Direction code or null
 */
function getDirection(input) {
  const result = parseMovementCommand(input);
  return result.isMovement ? result.direction : null;
}

/**
 * Normalize a direction input to its canonical form
 * @param {string} direction - Direction input (can be alias or full name)
 * @returns {string|null} Canonical direction code or null if invalid
 */
function normalizeDirection(direction) {
  if (!direction || typeof direction !== 'string') {
    return null;
  }
  return DIRECTION_ALIASES[direction.toLowerCase().trim()] || null;
}

/**
 * Check if a direction is valid (canonical or alias)
 * @param {string} direction - Direction to validate
 * @returns {boolean} True if valid direction
 */
function isValidDirection(direction) {
  return normalizeDirection(direction) !== null;
}

/**
 * Get the display name for a direction
 * @param {string} direction - Direction code or alias
 * @returns {string} Display name or empty string if invalid
 */
function getDirectionDisplayName(direction) {
  const normalized = normalizeDirection(direction);
  return normalized ? DIRECTION_DISPLAY_NAMES[normalized] : '';
}

/**
 * Get the coordinate offset for a direction
 * @param {string} direction - Direction code or alias
 * @returns {Object|null} Offset object with dx and dy, or null if invalid
 */
function getDirectionOffset(direction) {
  const normalized = normalizeDirection(direction);
  return normalized ? { ...DIRECTION_OFFSETS[normalized] } : null;
}

/**
 * Get the opposite direction
 * @param {string} direction - Direction code or alias
 * @returns {string|null} Opposite direction code or null if invalid
 */
function getOppositeDirection(direction) {
  const normalized = normalizeDirection(direction);
  return normalized ? OPPOSITE_DIRECTIONS[normalized] : null;
}

/**
 * Calculate new coordinates after moving in a direction
 * @param {number} x - Current X coordinate
 * @param {number} y - Current Y coordinate
 * @param {string} direction - Direction to move
 * @returns {Object|null} New coordinates { x, y } or null if invalid direction
 */
function calculateNewCoordinates(x, y, direction) {
  if (typeof x !== 'number' || typeof y !== 'number') {
    return null;
  }

  const offset = getDirectionOffset(direction);
  if (!offset) {
    return null;
  }

  return {
    x: x + offset.dx,
    y: y + offset.dy
  };
}

/**
 * Find the closest matching direction for typo correction
 * @param {string} input - User input
 * @returns {string|null} Suggested direction or null
 */
function findClosestDirection(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.toLowerCase().trim();

  // Check for partial matches at start of direction names
  const allAliases = Object.keys(DIRECTION_ALIASES);
  const partialMatches = allAliases.filter(alias =>
    alias.startsWith(normalized) || normalized.startsWith(alias.slice(0, 2))
  );

  if (partialMatches.length === 1) {
    return DIRECTION_ALIASES[partialMatches[0]];
  }

  // Use simple edit distance for close matches
  const maxDistance = 2;
  let bestMatch = null;
  let bestDistance = maxDistance + 1;

  for (const alias of allAliases) {
    const distance = levenshteinDistance(normalized, alias);
    if (distance <= maxDistance && distance < bestDistance) {
      bestDistance = distance;
      bestMatch = DIRECTION_ALIASES[alias];
    }
  }

  return bestMatch;
}

/**
 * Simple Levenshtein distance calculation for typo detection
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {number} Edit distance
 */
function levenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Get all valid direction aliases
 * @returns {Array} Array of all direction aliases
 */
function getAllDirectionAliases() {
  return Object.keys(DIRECTION_ALIASES);
}

/**
 * Get all canonical directions
 * @returns {Array} Array of canonical direction codes
 */
function getCanonicalDirections() {
  return [...CANONICAL_DIRECTIONS];
}

/**
 * Get all movement prefixes
 * @returns {Array} Array of movement prefix words
 */
function getMovementPrefixes() {
  return [...MOVEMENT_PREFIXES];
}

/**
 * Add a custom direction alias
 * @param {string} alias - New alias
 * @param {string} direction - Canonical direction it maps to
 * @returns {boolean} True if added successfully
 */
function addDirectionAlias(alias, direction) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  if (!CANONICAL_DIRECTIONS.includes(direction)) {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  DIRECTION_ALIASES[normalized] = direction;
  return true;
}

/**
 * Remove a custom direction alias
 * @param {string} alias - Alias to remove
 * @returns {boolean} True if removed successfully
 */
function removeDirectionAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();

  // Don't allow removing canonical directions
  if (CANONICAL_DIRECTIONS.includes(normalized)) {
    return false;
  }

  if (DIRECTION_ALIASES[normalized]) {
    delete DIRECTION_ALIASES[normalized];
    return true;
  }

  return false;
}

/**
 * Add a custom movement prefix
 * @param {string} prefix - New prefix word
 * @returns {boolean} True if added successfully
 */
function addMovementPrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  const normalized = prefix.toLowerCase().trim();
  if (!MOVEMENT_PREFIXES.includes(normalized)) {
    MOVEMENT_PREFIXES.push(normalized);
    return true;
  }

  return false;
}

/**
 * Check if input starts with a movement prefix
 * @param {string} input - Player input
 * @returns {boolean} True if starts with movement prefix
 */
function hasMovementPrefix(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  return MOVEMENT_PREFIXES.some(prefix => normalized.startsWith(prefix + ' '));
}

/**
 * Strip movement prefix from input
 * @param {string} input - Player input
 * @returns {string} Input with prefix removed
 */
function stripMovementPrefix(input) {
  if (!input || typeof input !== 'string') {
    return '';
  }

  const normalized = input.toLowerCase().trim();

  for (const prefix of MOVEMENT_PREFIXES) {
    if (normalized.startsWith(prefix + ' ')) {
      return normalized.slice(prefix.length + 1).trim();
    }
  }

  return normalized;
}

module.exports = {
  // Main parsing functions
  parseMovementCommand,
  isMovementCommand,
  getDirection,

  // Direction utilities
  normalizeDirection,
  isValidDirection,
  getDirectionDisplayName,
  getDirectionOffset,
  getOppositeDirection,
  calculateNewCoordinates,

  // Suggestion/correction
  findClosestDirection,

  // List getters
  getAllDirectionAliases,
  getCanonicalDirections,
  getMovementPrefixes,

  // Customization
  addDirectionAlias,
  removeDirectionAlias,
  addMovementPrefix,

  // Prefix handling
  hasMovementPrefix,
  stripMovementPrefix,

  // Constants (exported for reference)
  DIRECTION_ALIASES,
  CANONICAL_DIRECTIONS,
  DIRECTION_DISPLAY_NAMES,
  DIRECTION_OFFSETS,
  OPPOSITE_DIRECTIONS,
  MOVEMENT_PREFIXES
};
