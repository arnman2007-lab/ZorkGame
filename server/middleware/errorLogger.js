/**
 * Error Logging Middleware
 * Provides centralized error handling and logging for Express
 */

/**
 * Log levels for different error types
 */
const LogLevel = {
  ERROR: 'ERROR',
  WARN: 'WARN',
  INFO: 'INFO'
};

/**
 * Default logger that writes to console
 * Can be replaced with a custom logger (e.g., Winston, Bunyan)
 */
const defaultLogger = {
  error: (message, meta = {}) => {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] [ERROR] ${message}`, meta);
  },
  warn: (message, meta = {}) => {
    const timestamp = new Date().toISOString();
    console.warn(`[${timestamp}] [WARN] ${message}`, meta);
  },
  info: (message, meta = {}) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [INFO] ${message}`, meta);
  }
};

/**
 * Currently active logger instance
 */
let logger = defaultLogger;

/**
 * Whether to include stack traces in error responses
 * Should be false in production
 */
let includeStackTrace = process.env.NODE_ENV !== 'production';

/**
 * Configure the error logger
 * @param {Object} options - Configuration options
 * @param {Object} options.logger - Custom logger instance with error, warn, info methods
 * @param {boolean} options.includeStackTrace - Whether to include stack traces in responses
 */
function configure(options = {}) {
  if (options.logger) {
    logger = options.logger;
  }
  if (typeof options.includeStackTrace === 'boolean') {
    includeStackTrace = options.includeStackTrace;
  }
}

/**
 * Reset to default configuration (useful for testing)
 */
function reset() {
  logger = defaultLogger;
  includeStackTrace = process.env.NODE_ENV !== 'production';
}

/**
 * Get the current logger instance
 * @returns {Object} The current logger
 */
function getLogger() {
  return logger;
}

/**
 * Request logging middleware
 * Logs incoming requests with method, URL, and timing
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function requestLogger(req, res, next) {
  const startTime = Date.now();
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Attach request ID for correlation
  req.requestId = requestId;

  // Log request on finish
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const meta = {
      requestId,
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('user-agent') || 'unknown'
    };

    if (res.statusCode >= 500) {
      logger.error(`${req.method} ${req.originalUrl || req.url} ${res.statusCode}`, meta);
    } else if (res.statusCode >= 400) {
      logger.warn(`${req.method} ${req.originalUrl || req.url} ${res.statusCode}`, meta);
    } else {
      logger.info(`${req.method} ${req.originalUrl || req.url} ${res.statusCode}`, meta);
    }
  });

  next();
}

/**
 * 404 Not Found handler
 * Middleware to catch requests that don't match any route
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl || req.url}`);
  error.statusCode = 404;
  error.code = 'NOT_FOUND';
  next(error);
}

/**
 * Error logging and response middleware
 * Must be registered AFTER all routes as Express error handler
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function errorHandler(err, req, res, next) {
  // Determine status code
  const statusCode = err.statusCode || err.status || 500;

  // Determine error code
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'ERROR');

  // Log the error
  const meta = {
    requestId: req.requestId,
    method: req.method,
    url: req.originalUrl || req.url,
    statusCode,
    code,
    stack: err.stack
  };

  if (statusCode >= 500) {
    logger.error(`${err.message}`, meta);
  } else {
    logger.warn(`${err.message}`, meta);
  }

  // Build error response
  const response = {
    error: {
      message: err.message || 'An unexpected error occurred',
      code,
      statusCode
    }
  };

  // Include stack trace in non-production environments
  if (includeStackTrace && err.stack) {
    response.error.stack = err.stack.split('\n');
  }

  // Include request ID for correlation
  if (req.requestId) {
    response.error.requestId = req.requestId;
  }

  // Send error response
  res.status(statusCode).json(response);
}

/**
 * Create a custom error with status code
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @param {string} code - Error code (e.g., 'VALIDATION_ERROR')
 * @returns {Error} Error object with statusCode and code properties
 */
function createError(message, statusCode = 500, code = 'ERROR') {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

/**
 * Async handler wrapper to catch errors in async route handlers
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Express middleware function
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  LogLevel,
  configure,
  reset,
  getLogger,
  requestLogger,
  notFoundHandler,
  errorHandler,
  createError,
  asyncHandler
};
