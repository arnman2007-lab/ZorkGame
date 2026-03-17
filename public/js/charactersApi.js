/**
 * Client-side character API utilities.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const CharactersApi = (() => {
  const DEFAULT_API_URL = '/api/characters';

  /**
   * Fetch the character list for the authenticated user.
   * @param {string} token - JWT access token (Bearer)
   * @param {{ fetchFn?: Function, apiUrl?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function getCharacters(token, options = {}) {
    const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    const apiUrl = options.apiUrl || DEFAULT_API_URL;

    if (!fetchFn) {
      return {
        success: false,
        networkError: true,
        message: 'Fetch is not available.',
        data: null,
        status: 0,
      };
    }

    if (!token || typeof token !== 'string') {
      return {
        success: false,
        networkError: false,
        message: 'No authentication token provided.',
        data: null,
        status: 0,
      };
    }

    let response;
    try {
      response = await fetchFn(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
    } catch (err) {
      return {
        success: false,
        networkError: true,
        message: 'Network error. Please try again.',
        data: null,
        status: 0,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      data = {};
    }

    if (!response.ok) {
      return {
        success: false,
        networkError: false,
        message: (data && data.message) ? data.message : 'Failed to load characters. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Characters loaded.',
      data,
      status: response.status,
    };
  }

  /**
   * Create a new character for the authenticated user.
   * @param {string} token - JWT access token (Bearer)
   * @param {{ name: string, race: string, characterClass: string }} payload
   * @param {{ fetchFn?: Function, apiUrl?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function createCharacter(token, { name, race, characterClass }, options = {}) {
    const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    const apiUrl = options.apiUrl || DEFAULT_API_URL;

    if (!fetchFn) {
      return {
        success: false,
        networkError: true,
        message: 'Fetch is not available.',
        data: null,
        status: 0,
      };
    }

    if (!token || typeof token !== 'string') {
      return {
        success: false,
        networkError: false,
        message: 'No authentication token provided.',
        data: null,
        status: 0,
      };
    }

    const csrfToken = typeof document !== 'undefined'
      ? (document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/) || [])[1] || ''
      : '';

    let response;
    try {
      response = await fetchFn(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({ name, race, class: characterClass }),
      });
    } catch (err) {
      return {
        success: false,
        networkError: true,
        message: 'Network error. Please try again.',
        data: null,
        status: 0,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      data = {};
    }

    if (!response.ok) {
      return {
        success: false,
        networkError: false,
        message: (data && data.error && data.error.message) ? data.error.message : 'Failed to create character. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Character created successfully.',
      data,
      status: response.status,
    };
  }

  return { getCharacters, createCharacter };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharactersApi;
}
