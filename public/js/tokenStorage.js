/**
 * JWT Token Storage utility.
 * Handles saving and retrieving JWT tokens from localStorage or sessionStorage.
 * When rememberMe is true (default), tokens persist in localStorage across browser sessions.
 * When rememberMe is false, tokens are stored in sessionStorage and cleared on browser close.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const TokenStorage = (() => {
  const ACCESS_TOKEN_KEY = 'zork_access_token';
  const REFRESH_TOKEN_KEY = 'zork_refresh_token';
  const REMEMBER_ME_KEY = 'zork_remember_me';
  const SAVED_IDENTIFIER_KEY = 'zork_saved_identifier';

  /**
   * Get the storage backend.
   * @param {Object} [options]
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @param {boolean} [options.persistent] - If false, use sessionStorage; default true (localStorage)
   * @returns {Storage|Object|null}
   */
  function getStorage(options = {}) {
    if (options.storage) return options.storage;
    if (options.persistent === false) {
      if (typeof sessionStorage !== 'undefined') return sessionStorage;
      return null;
    }
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  /**
   * Get the persistent (localStorage) backend, used for remember-me metadata.
   * @param {Object} [options]
   * @returns {Storage|Object|null}
   */
  function getPersistentStorage(options = {}) {
    if (options.storage) return options.storage;
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  /**
   * Save JWT tokens to storage.
   * @param {string} accessToken - JWT access token
   * @param {string|null} [refreshToken] - Optional JWT refresh token
   * @param {Object} [options] - Options
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @param {boolean} [options.rememberMe] - If false, use sessionStorage (default: true)
   * @returns {{ success: boolean, error: string|null }}
   */
  function saveTokens(accessToken, refreshToken = null, options = {}) {
    if (!accessToken || typeof accessToken !== 'string') {
      return { success: false, error: 'Access token must be a non-empty string' };
    }

    const persistent = options.rememberMe !== false;
    const storage = getStorage({ ...options, persistent });
    if (!storage) {
      return { success: false, error: 'Storage is not available' };
    }

    try {
      storage.setItem(ACCESS_TOKEN_KEY, accessToken);
      if (refreshToken && typeof refreshToken === 'string') {
        storage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      }
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to save tokens' };
    }
  }

  /**
   * Retrieve the stored access token (checks localStorage then sessionStorage).
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {string|null}
   */
  function getToken(options = {}) {
    const storage = getStorage(options);
    if (!storage) return null;
    try {
      return storage.getItem(ACCESS_TOKEN_KEY);
    } catch (err) {
      return null;
    }
  }

  /**
   * Retrieve the stored refresh token.
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {string|null}
   */
  function getRefreshToken(options = {}) {
    const storage = getStorage(options);
    if (!storage) return null;
    try {
      return storage.getItem(REFRESH_TOKEN_KEY);
    } catch (err) {
      return null;
    }
  }

  /**
   * Check if an access token is stored.
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {boolean}
   */
  function hasToken(options = {}) {
    return getToken(options) !== null;
  }

  /**
   * Clear all stored tokens.
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {{ success: boolean, error: string|null }}
   */
  function clearTokens(options = {}) {
    const storage = getStorage(options);
    if (!storage) {
      return { success: false, error: 'Storage is not available' };
    }
    try {
      storage.removeItem(ACCESS_TOKEN_KEY);
      storage.removeItem(REFRESH_TOKEN_KEY);
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to clear tokens' };
    }
  }

  /**
   * Save the "remember me" preference and the identifier to localStorage.
   * @param {boolean} value - Whether to remember the user
   * @param {string} identifier - The username or email to save
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {{ success: boolean, error: string|null }}
   */
  function saveRememberMe(value, identifier, options = {}) {
    const storage = getPersistentStorage(options);
    if (!storage) {
      return { success: false, error: 'Storage is not available' };
    }
    try {
      storage.setItem(REMEMBER_ME_KEY, value ? '1' : '0');
      if (value && identifier && typeof identifier === 'string') {
        storage.setItem(SAVED_IDENTIFIER_KEY, identifier);
      } else {
        storage.removeItem(SAVED_IDENTIFIER_KEY);
      }
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to save remember me' };
    }
  }

  /**
   * Get the saved "remember me" preference.
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {boolean}
   */
  function getRememberMe(options = {}) {
    const storage = getPersistentStorage(options);
    if (!storage) return false;
    try {
      return storage.getItem(REMEMBER_ME_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  /**
   * Get the saved identifier (username or email) for "remember me" pre-fill.
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {string|null}
   */
  function getSavedIdentifier(options = {}) {
    const storage = getPersistentStorage(options);
    if (!storage) return null;
    try {
      return storage.getItem(SAVED_IDENTIFIER_KEY);
    } catch (err) {
      return null;
    }
  }

  return {
    saveTokens,
    getToken,
    getRefreshToken,
    hasToken,
    clearTokens,
    saveRememberMe,
    getRememberMe,
    getSavedIdentifier,
  };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TokenStorage;
}
