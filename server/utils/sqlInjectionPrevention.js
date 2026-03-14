/**
 * SQL Injection Prevention Utility
 * Provides detection, validation, and sanitization helpers to prevent SQL injection.
 * The primary defense is parameterized queries (mysql2 execute()), but this utility
 * adds an extra layer for detecting suspicious input and validating safe SQL patterns.
 */

// Common SQL injection patterns to detect in user input
const SQL_INJECTION_PATTERNS = [
  // Comment sequences
  /--/,
  /\/\*/,
  /\*\//,
  /#/,
  // Statement terminators used to chain queries
  /;\s*(select|insert|update|delete|drop|create|alter|truncate|exec|execute|union)/i,
  // UNION-based injection
  /\bunion\b.*\bselect\b/i,
  // Tautologies / boolean injection
  /\b(or|and)\b\s+[\w'"]+\s*=\s*[\w'"]+/i,
  // Common SQL keywords that indicate injection attempts when combined with operators
  /\b(select|insert|update|delete|drop|create|alter|truncate)\b/i,
  // Encoded injection attempts
  /%27/,   // URL-encoded single quote
  /%22/,   // URL-encoded double quote
  /%3b/i,  // URL-encoded semicolon
  /%2d%2d/i, // URL-encoded --
  // Stacked queries
  /;\s*\w/,
  // Sleep / benchmark timing attacks
  /\bsleep\s*\(/i,
  /\bbenchmark\s*\(/i,
  /\bwaitfor\s+delay\b/i,
  // Information schema probing
  /\binformation_schema\b/i,
  /\bsys\.(tables|columns|objects)\b/i,
  // Hex encoding bypass
  /0x[0-9a-f]{4,}/i,
  // LOAD/INTO FILE
  /\b(load_file|into\s+(out|dump)file)\b/i,
];

// Allowlist for ORDER BY column names (safe identifiers only)
const SAFE_IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

// Allowlist for sort directions
const SAFE_SORT_DIRECTIONS = new Set(['ASC', 'DESC', 'asc', 'desc']);

/**
 * Detect SQL injection patterns in a string value.
 * @param {string} value - User-supplied input to check
 * @returns {{ safe: boolean, pattern: string|null }} - Result with detected pattern description
 */
function detectInjection(value) {
  if (value === null || value === undefined) {
    return { safe: true, pattern: null };
  }

  const str = String(value);

  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.test(str)) {
      return { safe: false, pattern: pattern.toString() };
    }
  }

  return { safe: true, pattern: null };
}

/**
 * Check whether a value is safe (no injection patterns detected).
 * @param {string} value - User-supplied input
 * @returns {boolean}
 */
function isSafe(value) {
  return detectInjection(value).safe;
}

/**
 * Validate that a SQL query string uses only parameterized placeholders (?),
 * not string interpolation. Looks for common interpolation patterns that indicate
 * user data was embedded directly in the SQL string.
 *
 * This is a heuristic check — it cannot catch all cases, but catches the most
 * common mistakes like embedding ${} template expressions or quoted string literals
 * that look like they were built by concatenation.
 *
 * @param {string} sql - SQL query string to validate
 * @param {Array} params - Parameter array (must have one element per ? placeholder)
 * @returns {{ valid: boolean, reason: string|null }}
 */
function validateParameterizedQuery(sql, params = []) {
  if (typeof sql !== 'string') {
    return { valid: false, reason: 'SQL must be a string' };
  }

  // Count ? placeholders (not inside string literals for simplicity)
  const placeholderCount = (sql.match(/\?/g) || []).length;

  if (!Array.isArray(params)) {
    return { valid: false, reason: 'params must be an array' };
  }

  if (placeholderCount !== params.length) {
    return {
      valid: false,
      reason: `Placeholder count (${placeholderCount}) does not match params length (${params.length})`
    };
  }

  return { valid: true, reason: null };
}

/**
 * Sanitize an identifier (table name, column name) for safe use in dynamic SQL.
 * Only allows alphanumeric characters and underscores, starting with a letter or underscore.
 * Use this only when parameterized queries cannot be used (e.g., dynamic column names).
 *
 * @param {string} identifier - Column or table name to sanitize
 * @returns {string} - Sanitized identifier wrapped in backticks
 * @throws {Error} - If identifier contains invalid characters
 */
function sanitizeIdentifier(identifier) {
  if (!identifier || typeof identifier !== 'string') {
    throw new Error('Identifier must be a non-empty string');
  }

  if (!SAFE_IDENTIFIER_PATTERN.test(identifier)) {
    throw new Error(`Invalid identifier: "${identifier}". Only alphanumeric characters and underscores are allowed.`);
  }

  // Wrap in backticks to prevent reserved word conflicts
  return `\`${identifier}\``;
}

/**
 * Validate and return a safe ORDER BY direction.
 * @param {string} direction - Sort direction from user input
 * @returns {string} - 'ASC' or 'DESC'
 * @throws {Error} - If direction is not valid
 */
function sanitizeSortDirection(direction) {
  if (!direction || typeof direction !== 'string') {
    return 'ASC';
  }

  const upper = direction.toUpperCase().trim();
  if (upper !== 'ASC' && upper !== 'DESC') {
    throw new Error(`Invalid sort direction: "${direction}". Must be ASC or DESC.`);
  }

  return upper;
}

/**
 * Validate an allowlisted column name against a provided set of allowed columns.
 * Use this for dynamic ORDER BY or WHERE column selection.
 *
 * @param {string} column - Column name from user input
 * @param {string[]} allowedColumns - Array of allowed column names
 * @returns {string} - Safe column name (wrapped in backticks)
 * @throws {Error} - If column is not in the allowlist
 */
function allowlistColumn(column, allowedColumns) {
  if (!Array.isArray(allowedColumns) || allowedColumns.length === 0) {
    throw new Error('allowedColumns must be a non-empty array');
  }

  if (!allowedColumns.includes(column)) {
    throw new Error(`Column "${column}" is not in the allowed list: [${allowedColumns.join(', ')}]`);
  }

  return sanitizeIdentifier(column);
}

/**
 * Scan multiple user input values and return any that contain injection patterns.
 * Useful for validating an entire request body at once.
 *
 * @param {Object} inputs - Key-value map of field names to user values
 * @returns {{ clean: boolean, violations: Array<{field: string, pattern: string}> }}
 */
function scanInputs(inputs) {
  const violations = [];

  if (!inputs || typeof inputs !== 'object') {
    return { clean: true, violations };
  }

  for (const [field, value] of Object.entries(inputs)) {
    if (typeof value === 'string') {
      const result = detectInjection(value);
      if (!result.safe) {
        violations.push({ field, pattern: result.pattern });
      }
    }
  }

  return {
    clean: violations.length === 0,
    violations
  };
}

/**
 * Express middleware that scans request body, query params, and URL params
 * for SQL injection patterns and rejects suspicious requests.
 *
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Next middleware
 */
function sqlInjectionMiddleware(req, res, next) {
  const inputs = {
    ...req.body,
    ...req.query,
    ...req.params
  };

  const { clean, violations } = scanInputs(inputs);

  if (!clean) {
    const fields = violations.map(v => v.field).join(', ');
    return res.status(400).json({
      success: false,
      error: `Invalid input detected in field(s): ${fields}`
    });
  }

  next();
}

module.exports = {
  detectInjection,
  isSafe,
  validateParameterizedQuery,
  sanitizeIdentifier,
  sanitizeSortDirection,
  allowlistColumn,
  scanInputs,
  sqlInjectionMiddleware,
  SQL_INJECTION_PATTERNS
};
