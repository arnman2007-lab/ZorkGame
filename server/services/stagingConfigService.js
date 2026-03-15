/**
 * Staging Environment Configuration Service
 *
 * Validates staging-specific environment variables, exposes a typed
 * config object, and emits warnings for misconfigured staging setups.
 */

const { getEnv, getEnvInt, getEnvBool } = require('../config');

// Staging-required variables (must be set explicitly for staging)
const STAGING_REQUIRED = [
  'DB_HOST',
  'DB_USER',
  'DB_NAME',
  'JWT_SECRET'
];

// Variables that should differ from production defaults in staging
const STAGING_SENSITIVE_DEFAULTS = {
  JWT_SECRET: ['change_this_to_a_secure_random_string', 'CHANGE_ME_64_char_random_hex', 'secret', ''],
  DB_PASSWORD: ['password', '']
};

/**
 * Returns true when running in staging.
 */
function isStaging() {
  return (process.env.NODE_ENV || '') === 'staging';
}

/**
 * Validates staging-specific required variables.
 * @returns {{ valid: boolean, missing: string[] }}
 */
function validateStagingEnv() {
  const missing = STAGING_REQUIRED.filter(key => !process.env[key]);
  return { valid: missing.length === 0, missing };
}

/**
 * Returns warnings for staging-specific insecure defaults.
 * @returns {string[]}
 */
function getStagingWarnings() {
  const warnings = [];

  for (const [key, badValues] of Object.entries(STAGING_SENSITIVE_DEFAULTS)) {
    const value = (process.env[key] || '').trim().toLowerCase();
    if (badValues.some(bad => bad.toLowerCase() === value)) {
      warnings.push(`${key} is using an insecure default value in staging`);
    }
  }

  if (process.env.STAGING_SEED_DB !== 'true' && process.env.STAGING_SEED_DB !== '1') {
    warnings.push('STAGING_SEED_DB is not set — test data may not be seeded');
  }

  return warnings;
}

/**
 * Loads and returns the staging configuration object.
 * @returns {Object}
 */
function loadStagingConfig() {
  // Read PORT directly (bypassing config.js optionalVariables default of 3000)
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

  return {
    env: 'staging',
    server: {
      port,
      host: getEnv('HOST', '127.0.0.1')
    },
    db: {
      host: getEnv('DB_HOST', 'localhost'),
      user: getEnv('DB_USER', 'zork_staging'),
      password: getEnv('DB_PASSWORD', ''),
      name: getEnv('DB_NAME', 'zork_staging')
    },
    auth: {
      jwtSecret: getEnv('JWT_SECRET', ''),
      jwtExpiresIn: getEnv('JWT_EXPIRES_IN', '1h')
    },
    staging: {
      seedDb: getEnvBool('STAGING_SEED_DB', false),
      resetOnDeploy: getEnvBool('STAGING_RESET_ON_DEPLOY', false),
      verboseLogging: getEnvBool('STAGING_VERBOSE_LOGGING', true),
      disableRateLimiting: getEnvBool('STAGING_DISABLE_RATE_LIMITING', false)
    },
    game: {
      maxCharactersPerAccount: getEnvInt('MAX_CHARACTERS_PER_ACCOUNT', 5)
    }
  };
}

/**
 * Returns whether the staging DB should be seeded on deploy.
 * @returns {boolean}
 */
function shouldSeedDatabase() {
  return getEnvBool('STAGING_SEED_DB', false);
}

/**
 * Returns whether the staging DB should be reset on deploy.
 * @returns {boolean}
 */
function shouldResetOnDeploy() {
  return getEnvBool('STAGING_RESET_ON_DEPLOY', false);
}

module.exports = {
  isStaging,
  validateStagingEnv,
  getStagingWarnings,
  loadStagingConfig,
  shouldSeedDatabase,
  shouldResetOnDeploy,
  STAGING_REQUIRED
};
