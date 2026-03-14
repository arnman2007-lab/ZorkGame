/**
 * XSS Protection Utility
 * Provides detection, sanitization, and middleware helpers to prevent
 * Cross-Site Scripting (XSS) attacks in user input.
 *
 * Strategy:
 * - escapeHtml: encode HTML special characters for safe HTML rendering
 * - detectXss: identify known XSS patterns in raw input (defense-in-depth)
 * - sanitizeInput: escape a single string value
 * - sanitizeObject: recursively escape all string fields in an object
 * - xssMiddleware: Express middleware that sanitizes req.body, req.query, req.params
 */

// HTML special characters that must be encoded before inserting into HTML
const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

// Regex that matches any character requiring HTML encoding
const HTML_ESCAPE_REGEX = /[&<>"'`=/]/g;

// Known XSS attack patterns to detect in raw (un-encoded) input
const XSS_PATTERNS = [
  // Script tags (open or close)
  /<\s*script[\s>]/i,
  /<\s*\/\s*script\s*>/i,
  // javascript: URI scheme
  /javascript\s*:/i,
  // vbscript: URI scheme
  /vbscript\s*:/i,
  // data: URI (used to embed executable content)
  /data\s*:[^,]*base64/i,
  // Inline event handlers (onclick, onerror, onload, etc.)
  /\bon\w+\s*=/i,
  // <iframe>, <object>, <embed>, <applet>
  /<\s*(iframe|object|embed|applet|form|input|button|link|meta|base)[\s>]/i,
  // CSS expression() — IE-specific XSS vector
  /expression\s*\(/i,
  // HTML entities that decode to dangerous characters
  /&#[xX]?[0-9a-fA-F]+;/,
  // document.cookie / document.write access
  /document\s*\.\s*(cookie|write|location)/i,
  // window.location assignment
  /window\s*\.\s*location/i,
  // eval() call
  /\beval\s*\(/i,
  // setTimeout / setInterval with string argument (common XSS vector)
  /\b(setTimeout|setInterval)\s*\(\s*["']/i,
  // src= attribute pointing to external resources
  /\bsrc\s*=\s*["']?\s*https?:/i,
  // URL-encoded XSS: %3Cscript or %3E
  /%3[cCeE]/,
  // SVG onload/other event vectors
  /<\s*svg[\s>]/i,
  // img with onerror
  /<\s*img[^>]+\bon\w+\s*=/i,
];

/**
 * Escape HTML special characters in a string.
 * Safe to insert in HTML text nodes or attribute values.
 *
 * @param {string} str - Raw input string
 * @returns {string} - HTML-encoded string
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(HTML_ESCAPE_REGEX, ch => HTML_ESCAPE_MAP[ch]);
}

/**
 * Detect XSS patterns in a raw (un-encoded) input value.
 *
 * @param {string} value - User-supplied input to check
 * @returns {{ safe: boolean, pattern: string|null }} - Result with detected pattern description
 */
function detectXss(value) {
  if (value === null || value === undefined) {
    return { safe: true, pattern: null };
  }

  const str = String(value);

  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(str)) {
      return { safe: false, pattern: pattern.toString() };
    }
  }

  return { safe: true, pattern: null };
}

/**
 * Check whether a value contains no detected XSS patterns.
 *
 * @param {string} value - User-supplied input
 * @returns {boolean}
 */
function isXssSafe(value) {
  return detectXss(value).safe;
}

/**
 * Sanitize a single string value by escaping HTML special characters.
 * Non-string values are returned unchanged.
 *
 * @param {*} value - Value to sanitize
 * @returns {*} - Sanitized value
 */
function sanitizeInput(value) {
  if (typeof value !== 'string') return value;
  return escapeHtml(value);
}

/**
 * Recursively sanitize all string values in an object or array.
 * Returns a new object/array; does not mutate the input.
 *
 * @param {*} obj - Object, array, or primitive to sanitize
 * @returns {*} - Sanitized copy
 */
function sanitizeObject(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return escapeHtml(obj);
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = sanitizeObject(value);
  }
  return result;
}

/**
 * Scan multiple user input values for XSS patterns.
 * Returns a list of fields that triggered detection.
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
      const result = detectXss(value);
      if (!result.safe) {
        violations.push({ field, pattern: result.pattern });
      }
    }
  }

  return {
    clean: violations.length === 0,
    violations,
  };
}

/**
 * Express middleware that scans request body, query params, and URL params
 * for XSS patterns and rejects suspicious requests with a 400 response.
 *
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Next middleware
 */
function xssMiddleware(req, res, next) {
  const inputs = {
    ...req.body,
    ...req.query,
    ...req.params,
  };

  const { clean, violations } = scanInputs(inputs);

  if (!clean) {
    const fields = violations.map(v => v.field).join(', ');
    return res.status(400).json({
      success: false,
      error: `Potentially unsafe input detected in field(s): ${fields}`,
    });
  }

  next();
}

module.exports = {
  escapeHtml,
  detectXss,
  isXssSafe,
  sanitizeInput,
  sanitizeObject,
  scanInputs,
  xssMiddleware,
  XSS_PATTERNS,
  HTML_ESCAPE_MAP,
};
