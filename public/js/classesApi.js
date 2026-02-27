/**
 * Client-side classes API handler.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const ClassesApi = (() => {
  const DEFAULT_API_URL = '/api/classes';

  /**
   * Fetch all available classes.
   * @param {{ fetchFn?: Function, apiUrl?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function getClasses(options = {}) {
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

    let response;
    try {
      response = await fetchFn(apiUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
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
        message: (data && data.message) ? data.message : 'Failed to load classes. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Classes loaded.',
      data,
      status: response.status,
    };
  }

  /**
   * Fetch classes available for a specific race.
   * @param {string} raceName - The name of the race to filter classes by
   * @param {{ fetchFn?: Function, apiUrlBase?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function getClassesForRace(raceName, options = {}) {
    const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    const apiUrlBase = options.apiUrlBase || DEFAULT_API_URL;
    const apiUrl = apiUrlBase + '/for-race/' + encodeURIComponent(raceName);

    if (!fetchFn) {
      return {
        success: false,
        networkError: true,
        message: 'Fetch is not available.',
        data: null,
        status: 0,
      };
    }

    let response;
    try {
      response = await fetchFn(apiUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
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
        message: (data && data.message) ? data.message : 'Failed to load classes for race. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Classes loaded.',
      data,
      status: response.status,
    };
  }

  return { getClasses, getClassesForRace };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ClassesApi;
}
