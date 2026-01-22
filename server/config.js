/**
 * Environment configuration loader with validation
 * Loads and validates environment variables from .env file
 */

const path = require('path');

// Load dotenv before accessing process.env
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Define required environment variables
const requiredVariables = [
  'DB_HOST',
  'DB_USER',
  'DB_NAME',
  'JWT_SECRET'
];

// Define optional variables with defaults
const optionalVariables = {
  DB_PASSWORD: '',
  PORT: '3000',
  NODE_ENV: 'development',
  MAX_CHARACTERS_PER_ACCOUNT: '5'
};

/**
 * Validates that all required environment variables are set
 * @returns {Object} - { valid: boolean, missing: string[] }
 */
function validateEnv() {
  const missing = [];

  for (const variable of requiredVariables) {
    if (!process.env[variable]) {
      missing.push(variable);
    }
  }

  return {
    valid: missing.length === 0,
    missing
  };
}

/**
 * Gets an environment variable value with optional default
 * @param {string} key - Environment variable name
 * @param {string} defaultValue - Default value if not set
 * @returns {string} - Environment variable value or default
 */
function getEnv(key, defaultValue = undefined) {
  const value = process.env[key];
  if (value !== undefined) {
    return value;
  }
  if (defaultValue !== undefined) {
    return defaultValue;
  }
  if (optionalVariables[key] !== undefined) {
    return optionalVariables[key];
  }
  return undefined;
}

/**
 * Gets an environment variable as an integer
 * @param {string} key - Environment variable name
 * @param {number} defaultValue - Default value if not set or invalid
 * @returns {number} - Parsed integer value
 */
function getEnvInt(key, defaultValue = 0) {
  const value = getEnv(key);
  if (value === undefined) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Gets an environment variable as a boolean
 * @param {string} key - Environment variable name
 * @param {boolean} defaultValue - Default value if not set
 * @returns {boolean} - Boolean value
 */
function getEnvBool(key, defaultValue = false) {
  const value = getEnv(key);
  if (value === undefined) {
    return defaultValue;
  }
  return value.toLowerCase() === 'true' || value === '1';
}

/**
 * Loads and validates the configuration
 * Throws error if required variables are missing
 * @param {Object} options - Options
 * @param {boolean} options.exitOnError - Whether to exit process on validation failure (default: false)
 * @returns {Object} - Configuration object
 */
function loadConfig(options = {}) {
  const { exitOnError = false } = options;

  const validation = validateEnv();

  if (!validation.valid) {
    const message = `Missing required environment variables: ${validation.missing.join(', ')}`;

    if (exitOnError) {
      console.error(`Configuration Error: ${message}`);
      process.exit(1);
    }

    throw new Error(message);
  }

  return {
    // Database configuration
    db: {
      host: getEnv('DB_HOST'),
      user: getEnv('DB_USER'),
      password: getEnv('DB_PASSWORD'),
      name: getEnv('DB_NAME')
    },

    // Server configuration
    server: {
      port: getEnvInt('PORT', 3000),
      env: getEnv('NODE_ENV', 'development')
    },

    // Authentication configuration
    auth: {
      jwtSecret: getEnv('JWT_SECRET'),
      jwtExpiresIn: getEnv('JWT_EXPIRES_IN', '24h')
    },

    // Feature flags
    features: {
      debug: getEnvBool('DEBUG', false)
    },

    // Game configuration
    game: {
      maxCharactersPerAccount: getEnvInt('MAX_CHARACTERS_PER_ACCOUNT', 5)
    }
  };
}

/**
 * Gets the current configuration (lazy-loaded)
 * @returns {Object} - Configuration object
 */
let cachedConfig = null;

function getConfig() {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

/**
 * Resets the cached configuration (useful for testing)
 */
function resetConfig() {
  cachedConfig = null;
}

/**
 * Checks if we're in production environment
 * @returns {boolean}
 */
function isProduction() {
  return getEnv('NODE_ENV') === 'production';
}

/**
 * Checks if we're in development environment
 * @returns {boolean}
 */
function isDevelopment() {
  return getEnv('NODE_ENV') === 'development' || !getEnv('NODE_ENV');
}

/**
 * Checks if we're in test environment
 * @returns {boolean}
 */
function isTest() {
  return getEnv('NODE_ENV') === 'test';
}

module.exports = {
  validateEnv,
  getEnv,
  getEnvInt,
  getEnvBool,
  loadConfig,
  getConfig,
  resetConfig,
  isProduction,
  isDevelopment,
  isTest,
  requiredVariables,
  optionalVariables
};
