/**
 * Production Environment Configuration Service
 *
 * Validates production-specific environment variables, exposes a typed
 * config object with sensible production defaults, and emits warnings
 * for insecure settings when NODE_ENV=production.
 */

const { getEnv, getEnvInt, getEnvBool } = require('../config');

// Production-required variables (in addition to the core required set)
const PRODUCTION_REQUIRED = [
  'DB_PASSWORD',
  'REDIS_PASSWORD',
  'CORS_ORIGIN'
];

// Variables that should not use their default/placeholder values in production
const INSECURE_DEFAULTS = {
  JWT_SECRET: ['change_this_to_a_secure_random_string', 'CHANGE_ME_64_char_random_hex', 'secret'],
  DB_PASSWORD: ['', 'password', 'CHANGE_ME_strong_password'],
  REDIS_PASSWORD: ['', 'password', 'CHANGE_ME_redis_password']
};

/**
 * Returns true when running in production.
 */
function isProduction() {
  return (process.env.NODE_ENV || getEnv('NODE_ENV', 'development')) === 'production';
}

/**
 * Validates production-specific required variables.
 * @returns {{ valid: boolean, missing: string[] }}
 */
function validateProductionEnv() {
  if (!isProduction()) {
    return { valid: true, missing: [] };
  }

  const missing = PRODUCTION_REQUIRED.filter(key => !process.env[key]);
  return { valid: missing.length === 0, missing };
}

/**
 * Returns a list of insecure variable warnings for production.
 * @returns {string[]} Array of warning messages
 */
function getSecurityWarnings() {
  if (!isProduction()) {
    return [];
  }

  const warnings = [];

  for (const [key, badValues] of Object.entries(INSECURE_DEFAULTS)) {
    const value = (process.env[key] || '').trim().toLowerCase();
    if (badValues.some(bad => bad.toLowerCase() === value || value === '')) {
      warnings.push(`${key} is using an insecure or default value in production`);
    }
  }

  // Warn if JWT secret is shorter than 32 characters
  const jwtSecret = process.env.JWT_SECRET || '';
  if (jwtSecret.length < 32) {
    warnings.push('JWT_SECRET is too short for production (minimum 32 characters recommended)');
  }

  // Warn if HTTPS is disabled in production
  const httpsEnabled = (process.env.HTTPS_ENABLED || 'false').toLowerCase() === 'true';
  if (!httpsEnabled) {
    warnings.push('HTTPS_ENABLED is false — production deployments should use HTTPS');
  }

  return warnings;
}

/**
 * Builds and returns the production configuration object.
 * Does not throw — call validateProductionEnv() separately if you need hard failures.
 * @returns {Object} Production configuration
 */
function getProductionConfig() {
  return {
    server: {
      port: getEnvInt('PORT', 3000),
      env: getEnv('NODE_ENV', 'development'),
      trustProxy: getEnvBool('TRUST_PROXY', false),
      compressionEnabled: getEnvBool('COMPRESSION_ENABLED', true)
    },

    database: {
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || '',
      password: process.env.DB_PASSWORD || '',
      name: process.env.DB_NAME || '',
      connectionLimit: getEnvInt('DB_CONNECTION_LIMIT', 10)
    },

    auth: {
      jwtSecret: process.env.JWT_SECRET || '',
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
      sessionSecure: getEnvBool('SESSION_SECURE', true)
    },

    redis: {
      host: process.env.REDIS_HOST || '127.0.0.1',
      port: getEnvInt('REDIS_PORT', 6379),
      password: process.env.REDIS_PASSWORD || ''
    },

    ssl: {
      enabled: getEnvBool('HTTPS_ENABLED', false),
      certPath: process.env.SSL_CERT_PATH || '',
      keyPath: process.env.SSL_KEY_PATH || ''
    },

    cors: {
      // Returns an array of allowed origins (split on comma)
      origins: (process.env.CORS_ORIGIN || '')
        .split(',')
        .map(o => o.trim())
        .filter(Boolean)
    },

    rateLimit: {
      windowMs: getEnvInt('RATE_LIMIT_WINDOW_MS', 60000),
      maxRequests: getEnvInt('RATE_LIMIT_MAX_REQUESTS', 100)
    },

    logging: {
      level: process.env.LOG_LEVEL || 'warn'
    },

    game: {
      maxCharactersPerAccount: getEnvInt('MAX_CHARACTERS_PER_ACCOUNT', 5),
      debug: getEnvBool('DEBUG', false)
    }
  };
}

module.exports = {
  isProduction,
  validateProductionEnv,
  getSecurityWarnings,
  getProductionConfig,
  PRODUCTION_REQUIRED,
  INSECURE_DEFAULTS
};
