/**
 * Client-side races API handler.
 * Isomorphic: works in browser (window global) and Node.js (module.exports) for testing.
 */

const RacesApi = (() => {
  const DEFAULT_API_URL = '/api/races';

  /**
   * Fetch all available races.
   * @param {{ fetchFn?: Function, apiUrl?: string }} options - for dependency injection in tests
   * @returns {Promise<{ success: boolean, networkError: boolean, message: string, data: object|null, status: number }>}
   */
  async function getRaces(options = {}) {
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
        message: (data && data.message) ? data.message : 'Failed to load races. Please try again.',
        data,
        status: response.status,
      };
    }

    return {
      success: true,
      networkError: false,
      message: (data && data.message) ? data.message : 'Races loaded.',
      data,
      status: response.status,
    };
  }

  return { getRaces };
})();

// Node.js export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RacesApi;
}
