/**
 * JWT Token Storage utility.
 * Handles saving and retrieving JWT tokens from localStorage.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const TokenStorage = (() => {
  const ACCESS_TOKEN_KEY = 'zork_access_token';
  const REFRESH_TOKEN_KEY = 'zork_refresh_token';

  /**
   * Get the storage backend (localStorage in browser, injected store in tests).
   * @param {Object} [options] - Optional options object
   * @param {Object} [options.storage] - Custom storage backend (for testing)
   * @returns {Storage|Object|null}
   */
  function getStorage(options = {}) {
    if (options.storage) return options.storage;
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  /**
   * Save JWT tokens to storage.
   * @param {string} accessToken - JWT access token
   * @param {string|null} [refreshToken] - Optional JWT refresh token
   * @param {Object} [options] - Options (storage: custom backend for testing)
   * @returns {{ success: boolean, error: string|null }}
   */
  function saveTokens(accessToken, refreshToken = null, options = {}) {
    if (!accessToken || typeof accessToken !== 'string') {
      return { success: false, error: 'Access token must be a non-empty string' };
    }

    const storage = getStorage(options);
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
   * Retrieve the stored access token.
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

  return { saveTokens, getToken, getRefreshToken, hasToken, clearTokens };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TokenStorage;
}
