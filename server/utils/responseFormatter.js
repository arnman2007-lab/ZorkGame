/**
 * API Response Formatter Utility
 * Provides standardized success/error response formats for the API
 */

/**
 * Standard response status codes
 */
const ResponseStatus = {
  SUCCESS: 'success',
  ERROR: 'error',
  FAIL: 'fail' // Client errors (4xx)
};

/**
 * Common error codes used across the API
 */
const ErrorCodes = {
  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',

  // Validation errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_INPUT: 'INVALID_INPUT',
  MISSING_FIELD: 'MISSING_FIELD',

  // Resource errors
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  CONFLICT: 'CONFLICT',

  // Server errors
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',

  // Rate limiting
  RATE_LIMITED: 'RATE_LIMITED',
  LIMIT_REACHED: 'LIMIT_REACHED',

  // Game-specific errors
  INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
  INVENTORY_FULL: 'INVENTORY_FULL',
  INVALID_ACTION: 'INVALID_ACTION',
  CHARACTER_NOT_FOUND: 'CHARACTER_NOT_FOUND',
  LOCATION_NOT_FOUND: 'LOCATION_NOT_FOUND'
};

/**
 * Format a successful response
 * @param {*} data - The data to include in the response
 * @param {Object} options - Optional response options
 * @param {string} options.message - Optional success message
 * @param {Object} options.meta - Optional metadata (pagination, etc.)
 * @returns {Object} Formatted success response
 */
function success(data, options = {}) {
  const response = {
    status: ResponseStatus.SUCCESS,
    data
  };

  if (options.message) {
    response.message = options.message;
  }

  if (options.meta) {
    response.meta = options.meta;
  }

  return response;
}

/**
 * Format an error response
 * @param {string} message - Error message
 * @param {Object} options - Optional error options
 * @param {string} options.code - Error code (defaults to 'ERROR')
 * @param {number} options.statusCode - HTTP status code (for reference, not included in response)
 * @param {Object} options.details - Additional error details
 * @param {string} options.requestId - Request ID for correlation
 * @returns {Object} Formatted error response
 */
function error(message, options = {}) {
  const statusCode = options.statusCode || 500;
  const status = statusCode >= 500 ? ResponseStatus.ERROR : ResponseStatus.FAIL;

  const response = {
    status,
    error: {
      message,
      code: options.code || 'ERROR'
    }
  };

  if (options.details) {
    response.error.details = options.details;
  }

  if (options.requestId) {
    response.error.requestId = options.requestId;
  }

  return response;
}

/**
 * Format a validation error response with field-specific errors
 * @param {Object} errors - Object with field names as keys and error messages as values
 * @param {string} message - Overall error message
 * @returns {Object} Formatted validation error response
 */
function validationError(errors, message = 'Validation failed') {
  return {
    status: ResponseStatus.FAIL,
    error: {
      message,
      code: ErrorCodes.VALIDATION_ERROR,
      details: errors
    }
  };
}

/**
 * Format a paginated response
 * @param {Array} data - Array of items for current page
 * @param {Object} pagination - Pagination information
 * @param {number} pagination.page - Current page number (1-indexed)
 * @param {number} pagination.limit - Items per page
 * @param {number} pagination.total - Total number of items
 * @returns {Object} Formatted paginated response
 */
function paginated(data, pagination) {
  const { page, limit, total } = pagination;
  const totalPages = Math.ceil(total / limit);

  return success(data, {
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    }
  });
}

/**
 * Express middleware helper to attach response formatters to res object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function responseFormatterMiddleware(req, res, next) {
  /**
   * Send a success response
   * @param {*} data - The data to send
   * @param {Object} options - Optional response options
   * @param {number} statusCode - HTTP status code (default 200)
   */
  res.success = function (data, options = {}, statusCode = 200) {
    return res.status(statusCode).json(success(data, options));
  };

  /**
   * Send a created response (201)
   * @param {*} data - The created resource data
   * @param {Object} options - Optional response options
   */
  res.created = function (data, options = {}) {
    return res.success(data, options, 201);
  };

  /**
   * Send an error response
   * @param {string} message - Error message
   * @param {Object} options - Optional error options
   * @param {number} statusCode - HTTP status code (default 500)
   */
  res.error = function (message, options = {}, statusCode = 500) {
    options.statusCode = statusCode;
    if (req.requestId) {
      options.requestId = req.requestId;
    }
    return res.status(statusCode).json(error(message, options));
  };

  /**
   * Send a validation error response (400)
   * @param {Object} errors - Field-specific errors
   * @param {string} message - Overall error message
   */
  res.validationError = function (errors, message) {
    const response = validationError(errors, message);
    if (req.requestId) {
      response.error.requestId = req.requestId;
    }
    return res.status(400).json(response);
  };

  /**
   * Send a not found error response (404)
   * @param {string} message - Error message
   */
  res.notFound = function (message = 'Resource not found') {
    return res.error(message, { code: ErrorCodes.NOT_FOUND }, 404);
  };

  /**
   * Send an unauthorized error response (401)
   * @param {string} message - Error message
   */
  res.unauthorized = function (message = 'Authentication required') {
    return res.error(message, { code: ErrorCodes.UNAUTHORIZED }, 401);
  };

  /**
   * Send a forbidden error response (403)
   * @param {string} message - Error message
   */
  res.forbidden = function (message = 'Access denied') {
    return res.error(message, { code: ErrorCodes.FORBIDDEN }, 403);
  };

  /**
   * Send a paginated response
   * @param {Array} data - Array of items
   * @param {Object} pagination - Pagination info (page, limit, total)
   */
  res.paginated = function (data, pagination) {
    return res.status(200).json(paginated(data, pagination));
  };

  next();
}

module.exports = {
  ResponseStatus,
  ErrorCodes,
  success,
  error,
  validationError,
  paginated,
  responseFormatterMiddleware
};
